// Holding a target (core-feel review 2026-12-11, B2: bots lost and found the same target about twice a second;
// docs/BOTS.md "Holding a target"): a target out of sight for a moment stays the target, with its state and its
// reaction; the gun stays on where they were (nothing follows them through a wall) and holds its fire; smoke still
// hides; and a second sight line to the chest keeps someone it is tracking whose head is hidden.
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, BUTTON_CROUCH, CORE_BOT_PROFILES, DEFAULT_DEATHMATCH_RULES, THROWABLE_DEFS, TICK_RATE, angleDelta, initPhysics, loadMap, type MapDocument, type MapEntity, type ZoneSpec } from '../src/index.ts';
import { Match, initNavigation, type Combatant, type NoticeMeter } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const block = (id: string, position: [number, number, number], size: [number, number, number]): MapEntity =>
  ({ id, kind: 'block', position, size, yaw: 0, material: 'core.pbr_concrete', tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 5000 }) as MapEntity;

/** An open yard (x -4..44, z -4..20) with the given blocks in it. */
function yard(blocks: MapEntity[]): MapDocument {
  const tiles: MapDocument['classicStructure']['tiles'] = [];
  for (let x = 0; x < 6; x++) for (let z = 0; z < 3; z++) tiles.push({ id: `y${x}_${z}`, tile: 'core.yard', x, y: z, z: 0, rotation: 0 });
  const map = makeMap(tiles, [[0, 0, 12], [38, 0, 12]]);
  map.entities.push(...blocks);
  const r = loadMap(map);
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
}

interface Brain {
  yaw: number;
  pitch: number;
  target: number | null;
  state: string;
  notice: NoticeMeter;
  unseen: { pos: { x: number; y: number; z: number } } | null;
  visibleSince: Map<number, number>;
  reactAt: Map<number, number>;
  holdTicks: number;
  chestRays: number;
  chestSeen: number;
  heldLooks: number;
}

interface Step {
  /** Where the player is put this tick, and whether they crouch. */
  at: { x: number; z: number };
  crouch?: boolean;
}

/**
 * A bot pinned at (0, 12) facing down the yard (+x) and a player put where `where(t)` says each tick. Returns per
 * tick: the bot's target, state, yaw, whether it holds them unseen, and whether it fired.
 */
function play(blocks: MapEntity[], seed: number, ticks: number, where: (t: number, brain: Brain, match: Match) => Step, goal?: object) {
  const match = new Match(yard(blocks), { ...DEFAULT_DEATHMATCH_RULES, scoreLimit: 0, timeLimitSeconds: 0 }, seed);
  // (An objective to go for, as a mode would give it.)
  if (goal) (match as unknown as { botGoal: () => object }).botGoal = () => goal;
  const me = match.addHuman('player')! as Combatant;
  const bot = match.addBot('watcher', { ...CORE_BOT_PROFILES[1]!, tags: [] }, BOT_DIFFICULTIES.normal, false)! as Combatant;
  const brain = bot.bot! as unknown as Brain;
  brain.yaw = Math.PI / 2;
  brain.pitch = 0;
  const rows: { target: number | null; state: string; yaw: number; unseen: boolean; fired: boolean; since: number | undefined; at: { x: number; z: number } }[] = [];
  let seq = 0;
  for (let t = 0; t < ticks; t++) {
    const s = where(t, brain, match);
    me.move.pos = { x: s.at.x, y: 0, z: s.at.z };
    me.move.velY = 0;
    match.queueInputs(me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: -Math.PI / 2, pitch: 0, buttons: s.crouch ? BUTTON_CROUCH : 0 }]);
    bot.move = { pos: { x: 0, y: 0, z: 12 }, velY: 0, grounded: true };
    me.health = bot.health = 100;
    // (Known to it from the start: this is about keeping a contact, not making one.)
    brain.notice.full(me.slot, match.tick);
    const events = match.step() as { e: string; s?: number }[];
    rows.push({ target: brain.target, state: brain.state, yaw: brain.yaw, unseen: !!brain.unseen, fired: events.some((e) => e.e === 'shot' && e.s === bot.slot), since: brain.visibleSince.get(me.slot), at: s.at });
  }
  const out = { rows, slot: me.slot, hold: brain.holdTicks, chestRays: brain.chestRays, chestSeen: brain.chestSeen, heldLooks: brain.heldLooks };
  match.destroy();
  return out;
}

/** A wall along the yard (x 4..40, z 7..8): the open spot is (20, 12), behind it is z 4. */
const wall = () => [block('wall_a', [22, 0, 7.5], [36, 4, 1])];
const OPEN = { x: 20, z: 12 };
const yawTo = (p: { x: number; z: number }) => Math.atan2(p.x - 0, p.z - 12);
const SEEN = TICK_RATE * 3;

describe('holding a target through a moment out of sight', () => {
  it('a bot going for an objective does not hold: the target gone behind a wall is dropped at its next look, and it carries on', () => {
    // (Objective runners that held like everyone else took Bunker Cross's flags a fifth less often: docs/BOTS.md.)
    const push = { pos: { x: 38, y: 0, z: 12 }, radius: 0.5, push: true };
    for (const seed of [1, 2, 3]) {
      const r = play(wall(), seed, SEEN + TICK_RATE * 2, (t) => (t < SEEN ? { at: OPEN } : { at: { x: 20 + ((t - SEEN) * 6) / TICK_RATE, z: 4 } }), push);
      expect(r.rows[SEEN - 1]!.target).toBe(r.slot);
      const after = r.rows.slice(SEEN);
      expect(after.some((x) => x.unseen)).toBe(false);
      expect(r.heldLooks).toBe(0);
      // Gone within a look or two (8 ticks apart), not after half a second.
      expect(after.filter((x) => x.target === r.slot).length).toBeLessThanOrEqual(17);
    }
  }, 60_000);

  it('a target that steps behind a wall stays the target for 0.5-0.8 s, the gun on where they were: nothing follows them, and it holds its fire', () => {
    for (const seed of [1, 2, 3]) {
      // In the open for 3 s, then behind the wall, running along it (6 m/s).
      const r = play(wall(), seed, SEEN + TICK_RATE * 2, (t) => (t < SEEN ? { at: OPEN } : { at: { x: 20 + ((t - SEEN) * 6) / TICK_RATE, z: 4 } }));
      expect(r.rows[SEEN - 1]!.target).toBe(r.slot);
      expect(r.hold).toBeGreaterThanOrEqual(TICK_RATE * 0.5);
      expect(r.hold).toBeLessThanOrEqual(TICK_RATE * 0.8);
      const after = r.rows.slice(SEEN);
      const held = after.filter((x) => x.target === r.slot).length;
      const unseen = after.filter((x) => x.unseen);
      // Held about its hold time (a look every 8 ticks either side), then let go.
      expect(held).toBeGreaterThanOrEqual(TICK_RATE * 0.5 - 8);
      expect(held).toBeLessThanOrEqual(TICK_RATE * 0.8 + 16);
      expect(after[after.length - 1]!.target).toBe(null);
      expect(unseen.length).toBeGreaterThan(TICK_RATE * 0.3);
      // While it holds them unseen: no round fired, and the gun settles on where they were, never toward where they are.
      expect(unseen.some((x) => x.fired)).toBe(false);
      const was = yawTo(OPEN);
      for (const x of unseen.slice(12)) {
        expect(Math.abs(angleDelta(x.yaw, was))).toBeLessThan(0.06);
        expect(Math.abs(angleDelta(x.yaw, yawTo(x.at)))).toBeGreaterThan(0.1);
      }
      // Still fighting them for that moment: no change of state with the break.
      const states = new Set(unseen.map((x) => x.state));
      expect(states.size).toBe(1);
      expect(['engage', 'cover']).toContain([...states][0]);
    }
  }, 120_000);

  it('back in sight within the hold: the same target, the same sighting (its reaction kept), no change of state', () => {
    const gap = Math.round(TICK_RATE * 0.3);
    const r = play(wall(), 2, SEEN + gap + TICK_RATE, (t) => (t >= SEEN && t < SEEN + gap ? { at: { x: 20, z: 4 } } : { at: OPEN }));
    const since = r.rows[SEEN - 1]!.since;
    expect(since).toBeDefined();
    const after = r.rows.slice(SEEN - 1);
    expect(after.every((x) => x.target === r.slot)).toBe(true);
    expect(after.every((x) => x.since === since)).toBe(true);
    expect(new Set(after.map((x) => x.state)).size).toBe(1);
    expect(r.heldLooks).toBeGreaterThan(0);
    // And it fires again once they are back (not while they were gone).
    expect(after.filter((x) => x.unseen).some((x) => x.fired)).toBe(false);
    expect(after.slice(gap + 10).some((x) => x.fired)).toBe(true);
    // Not on the tick they show again: three quarters of its reaction first (RESIGHT), from the look that sees them.
    const back = r.rows.slice(SEEN + gap).findIndex((x) => x.fired);
    const p = CORE_BOT_PROFILES[1]!;
    const beat = 0.75 * (BOT_DIFFICULTIES.normal.reactionMs / 1000) * TICK_RATE * (1.5 - p.reactionSpeed / 100);
    expect(back).toBeGreaterThanOrEqual(Math.floor(beat));
    expect(back).toBeLessThan(TICK_RATE);
  }, 60_000);

  it('smoke still hides: a target a cloud closes over is held a moment, not fired at, and let go', () => {
    const smoke = (match: Match, at: { x: number; y: number; z: number }) =>
      (match as unknown as { spawnZone(spec: ZoneSpec, at: { x: number; y: number; z: number }, owner: number, weapon: string): void }).spawnZone(THROWABLE_DEFS.smoke.projectile.zone!, at, -1, 'core.smoke');
    let cloudAt = -1;
    const r = play([], 1, SEEN + TICK_RATE * 5, (t, _brain, match) => {
      if (t === SEEN) smoke(match, { x: 10, y: 1, z: 12 });
      return { at: OPEN };
    });
    // (The cloud takes a moment to billow out: from the first look that loses them.)
    cloudAt = r.rows.findIndex((x, i) => i >= SEEN && x.unseen);
    expect(cloudAt).toBeGreaterThan(0);
    const after = r.rows.slice(cloudAt);
    expect(after.filter((x) => x.unseen).some((x) => x.fired)).toBe(false);
    expect(after.filter((x) => x.target === r.slot).length).toBeLessThanOrEqual(TICK_RATE * 0.8 + 16);
    expect(after[after.length - 1]!.target).toBe(null);
    expect(after.slice(TICK_RATE).some((x) => x.fired)).toBe(false);
  }, 60_000);
});

describe('the second sight line, to the chest', () => {
  // A wall a metre in front of the player with a slit from 0.9 to 1.3 m: crouched, their eye shows through it;
  // standing, their eye is behind the wall above the slit and only the chest's line passes.
  const slit = () => [block('slit_low', [19, 0, 12], [0.2, 0.9, 6]), block('slit_high', [19, 1.3, 12], [0.2, 2.7, 6])];

  it('keeps someone it is tracking whose head goes out of sight while their chest shows', () => {
    const r = play(slit(), 1, SEEN + TICK_RATE * 2, (t) => ({ at: OPEN, crouch: t < SEEN }));
    expect(r.rows[SEEN - 1]!.target).toBe(r.slot);
    // Standing for 2 s (well past any hold): still its target, seen by the chest, not held unseen.
    const late = r.rows.slice(SEEN + TICK_RATE);
    expect(late.every((x) => x.target === r.slot)).toBe(true);
    expect(late.every((x) => !x.unseen)).toBe(true);
    expect(r.chestSeen).toBeGreaterThan(0);
  }, 60_000);

  it('does not make a contact: someone whose eye never showed is not seen by their chest', () => {
    const r = play(slit(), 1, TICK_RATE * 3, () => ({ at: OPEN }));
    expect(r.rows.every((x) => x.target === null)).toBe(true);
    expect(r.chestRays).toBe(0);
  }, 60_000);
});
