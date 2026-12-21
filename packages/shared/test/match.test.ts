import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, BUTTON_FIRE, BUTTON_MELEE, BUTTON_USE, CORE_BOT_PROFILES, getWeapon, DEFAULT_DEATHMATCH_RULES, MAX_PLAYER_SLOTS, PLAYER, initPhysics, lookAngles, type GameEvent } from '../src/index.ts';
import { MAX_QUEUED_INPUTS, Match, initNavigation } from '../src/match.ts';
import { loadArena, makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const eye = (p: { x: number; y: number; z: number }) => ({ x: p.x, y: p.y + PLAYER.eyeHeight, z: p.z });
const chest = (p: { x: number; y: number; z: number }) => ({ x: p.x, y: p.y + 1.1, z: p.z });

function runTicks(match: Match, n: number, each?: () => void): GameEvent[] {
  const all: GameEvent[] = [];
  for (let i = 0; i < n; i++) {
    each?.();
    all.push(...match.step());
  }
  return all;
}

describe('Match', () => {
  it('lets a human shoot and kill another human, scoring the kill', () => {
    const map = makeMap([{ id: 'room', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }], [[-2, 0, -2], [2, 0, 2]]);
    const match = new Match(map, { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 10_000 });
    const a = match.addHuman('a')!;
    const b = match.addHuman('b')!;
    runTicks(match, 30); // settle onto the floor
    let seq = 0;
    const events = runTicks(match, 120, () => {
      const aim = lookAngles(eye(a.move.pos), chest(b.move.pos));
      // The pistol is semi-automatic: a click every other tick, as fast as anyone could tap.
      match.queueInputs(a.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: aim.yaw, pitch: aim.pitch, buttons: seq % 2 ? BUTTON_FIRE : 0 }]);
    });
    const pistol = getWeapon('core.pistol');
    const shots = events.filter((e) => e.e === 'shot');
    const hits = shots.filter((e) => e.e === 'shot' && e.hit[0] === b.slot);
    expect(hits.length).toBe(Math.ceil(PLAYER.maxHealth / pistol.damage));
    // Fire rate is limited by the weapon's interval, not by how fast the trigger is tapped.
    expect(shots.length).toBeLessThanOrEqual(Math.ceil(120 / pistol.fireIntervalTicks));
    expect(events).toContainEqual({ e: 'kill', killer: a.slot, victim: b.slot, weapon: 'core.pistol' });
    expect(a.kills).toBe(1);
    expect(b.deaths).toBe(1);
    expect(b.alive).toBe(false);
    expect(a.lastSeq).toBe(seq);
  });

  it('does not hit through walls', () => {
    const map = makeMap(
      [
        { id: 'room_a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 },
        { id: 'room_b', tile: 'core.room', x: 1, y: 0, z: 0, rotation: 0 },
      ],
      [[0, 0, 2], [8, 0, 2]],
    );
    const match = new Match(map);
    const a = match.addHuman('a')!;
    const b = match.addHuman('b')!;
    runTicks(match, 30);
    // A wall section stands between z=1.5..4 on the shared edge; the doorway is at |z| < 1.5.
    const aim = lookAngles(eye(a.move.pos), chest(b.move.pos));
    const events = runTicks(match, 60, () => match.queueInputs(a.slot, [{ seq: match.tick + 1, forward: 0, right: 0, yaw: aim.yaw, pitch: aim.pitch, buttons: BUTTON_FIRE }]));
    expect(events.some((e) => e.e === 'shot')).toBe(true);
    expect(events.some((e) => e.e === 'shot' && e.hit.some((h) => h !== null))).toBe(false);
    expect(b.health).toBe(PLAYER.maxHealth);
  });

  it('respawns the dead after the configured delay', () => {
    const map = makeMap([{ id: 'room', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }], [[-2, 0, -2], [2, 0, 2]]);
    const match = new Match(map, { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 30 });
    const a = match.addHuman('a')!;
    a.health = 1;
    const b = match.addHuman('b')!;
    runTicks(match, 20);
    const aim = lookAngles(eye(b.move.pos), chest(a.move.pos));
    match.queueInputs(b.slot, [{ seq: 1, forward: 0, right: 0, yaw: aim.yaw, pitch: aim.pitch, buttons: BUTTON_FIRE }]);
    a.health = 1;
    runTicks(match, 1);
    expect(a.alive).toBe(false);
    runTicks(match, 29);
    expect(a.alive).toBe(false);
    const ev = runTicks(match, 1);
    expect(a.alive).toBe(true);
    expect(ev).toContainEqual({ e: 'spawn', s: a.slot });
  });

  it('ends the round at the score limit and restarts after intermission', () => {
    const map = makeMap([{ id: 'room', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }], [[-2, 0, -2], [2, 0, 2]]);
    const match = new Match(map, { ...DEFAULT_DEATHMATCH_RULES, scoreLimit: 1, respawnDelayTicks: 5, intermissionTicks: 10 });
    const a = match.addHuman('a')!;
    const b = match.addHuman('b')!;
    runTicks(match, 20);
    b.health = 1;
    const aim = lookAngles(eye(a.move.pos), chest(b.move.pos));
    match.queueInputs(a.slot, [{ seq: 1, forward: 0, right: 0, yaw: aim.yaw, pitch: aim.pitch, buttons: BUTTON_FIRE }]);
    const ev = runTicks(match, 1);
    expect(ev).toContainEqual({ e: 'round_end', winner: a.slot });
    expect(match.phase).toBe('intermission');
    const later = runTicks(match, 10);
    expect(later).toContainEqual({ e: 'round_start' });
    expect(match.phase).toBe('playing');
    expect(a.kills).toBe(0);
    expect(b.alive).toBe(true);
  });

  it(`supports ${MAX_PLAYER_SLOTS} player slots and rejects one more`, () => {
    const match = new Match(loadArena());
    for (let i = 0; i < MAX_PLAYER_SLOTS; i++) expect(match.addBot(`bot${i}`, CORE_BOT_PROFILES[i % 4]!)).not.toBeNull();
    expect(match.addHuman('late')).toBeNull();
    match.remove(5);
    expect(match.addHuman('late')?.slot).toBe(5);
  });

  it('drops stale and duplicate input sequence numbers', () => {
    const match = new Match(makeMap([{ id: 'room', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }]));
    const a = match.addHuman('a')!;
    const inp = (seq: number) => ({ seq, forward: 1, right: 0, yaw: 0, pitch: 0, buttons: 0 });
    match.queueInputs(a.slot, [inp(1), inp(2), inp(2), inp(1), inp(3)]);
    expect(a.queue.map((i) => i.seq)).toEqual([1, 2, 3]);
  });

  it('keeps the burst of inputs a resent packet releases at 250 ms, and plays every one (net-report, G3)', () => {
    const match = new Match(makeMap([{ id: 'room', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }]));
    const a = match.addHuman('a')!;
    runTicks(match, 30);
    // A link held for a 250 ms round trip plus the resend's wait: about 20 ticks' inputs arrive together, with two
    // still waiting from before.
    const inp = (seq: number) => ({ seq, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: seq === 3 ? BUTTON_FIRE : 0 });
    match.queueInputs(a.slot, [inp(1), inp(2)]);
    match.queueInputs(a.slot, Array.from({ length: 20 }, (_, i) => inp(i + 3)));
    expect(a.queue.map((i) => i.seq)).toEqual(Array.from({ length: 22 }, (_, i) => i + 1));
    const events = runTicks(match, 15);
    expect(a.lastSeq).toBe(22);
    // The round in the oldest of them was fired, not dropped with it.
    expect(events.some((e) => e.e === 'shot' && e.s === a.slot)).toBe(true);
    // Past the cap the oldest still go: a player can't bank more than MAX_QUEUED_INPUTS.
    match.queueInputs(a.slot, Array.from({ length: MAX_QUEUED_INPUTS + 10 }, (_, i) => inp(i + 100)));
    expect(a.queue.length).toBe(MAX_QUEUED_INPUTS);
  });

  it('keeps a quick melee press that a backlog drops: the punch your screen showed lands (e2e arsenal, 2026-12-16)', () => {
    // A slow match (the loop runs behind real time: MatchHost's catch-up cap) while your page sends its inputs on time:
    // past MAX_QUEUED_INPUTS the oldest go, and a press of quick melee among them went with them. Your page had
    // already thrown the punch (first-person punches: 1) and the bot in front never took it (CI's arsenal flow).
    const map = makeMap([{ id: 'room', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }], [[0, 0, -1], [0, 0, 1]]);
    const match = new Match(map, { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 10_000 });
    const a = match.addHuman('a')!;
    const b = match.addHuman('b')!;
    runTicks(match, 30);
    a.move = { ...a.move, pos: { x: 0, y: a.move.pos.y, z: -0.65 }, vx: 0, vz: 0 };
    b.move = { ...b.move, pos: { x: 0, y: a.move.pos.y, z: 0.65 }, vx: 0, vz: 0 };
    b.shieldUntil = 0;
    a.shieldUntil = 0;
    const aim = lookAngles(eye(a.move.pos), chest(b.move.pos));
    const hp = b.health;
    const inp = (seq: number, buttons = 0) => ({ seq, forward: 0, right: 0, yaw: aim.yaw, pitch: aim.pitch, buttons });
    match.queueInputs(a.slot, [inp(1, BUTTON_MELEE), ...Array.from({ length: MAX_QUEUED_INPUTS + 10 }, (_, i) => inp(i + 2))]);
    expect(a.queue.length).toBe(MAX_QUEUED_INPUTS);
    const events = runTicks(match, 30);
    expect(events.some((e) => e.e === 'melee' && e.s === a.slot && e.hit === b.slot)).toBe(true);
    expect(b.health).toBeLessThan(hp);
  });

  it('keeps a press of Use that a backlog drops: E at an ammo box starts its hold (e2e classes, 2026-12-18)', () => {
    // E is sent once per press (BUTTON_USE in one input; BUTTON_USE_HOLD only while held). Past MAX_QUEUED_INPUTS the
    // oldest inputs go, and a press among them went too: the classes flow's E at the ammo box, four presses on a
    // slow page, never reached the match (no useTick, no hold, no note).
    const match = new Match(makeMap([{ id: 'room', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }]));
    const a = match.addHuman('a')!;
    runTicks(match, 30);
    const inp = (seq: number, buttons = 0) => ({ seq, forward: 0, right: 0, yaw: 0, pitch: 0, buttons });
    match.queueInputs(a.slot, [inp(1, BUTTON_USE), ...Array.from({ length: MAX_QUEUED_INPUTS + 10 }, (_, i) => inp(i + 2))]);
    expect(a.queue.length).toBe(MAX_QUEUED_INPUTS);
    const from = match.tick;
    runTicks(match, 1);
    expect(a.useTick).toBe(from + 1);
  });
});

describe('Player Bots', () => {
  it('find, chase and kill an idle human on the arena using the navmesh', () => {
    // A minute each on three seeds: how soon it comes on the player again after a kill swings with where they
    // respawn. Seeds 1-12, three profiles (2026-11-17): 80 kills before bots took a kill in after a beat (docs/BOTS.md,
    // "After a kill"; they used to chase the spot where the player fell), 79 after; seed 7 alone went 4 -> 1, 8 4 -> 6,
    // 12 4 -> 4.
    let all = 0;
    for (const seed of [7, 8, 12]) {
      const match = new Match(loadArena(), { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 60 }, seed);
      const human = match.addHuman('target')!;
      // The look each seed dealt before Character Select's rows were reordered (2026-11-29): the counts above are for
      // these bodies, not for whichever one the roster's order deals today.
      const look = ({ 7: 'core.baristaotter', 8: 'core.axolotl', 12: 'core.koala' } as Record<number, string>)[seed];
      const bot = match.addBot('hunter', CORE_BOT_PROFILES[0]!, BOT_DIFFICULTIES.hard, false, { look })!;
      let seq = 0;
      const events = runTicks(match, 60 * 60, () => match.queueInputs(human.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 }]));
      const kills = events.filter((e) => e.e === 'kill' && e.killer === bot.slot);
      expect(kills.length).toBeGreaterThanOrEqual(1);
      all += kills.length;
      expect(bot.bot!.stuckCount).toBeLessThan(10);
    }
    expect(all).toBeGreaterThanOrEqual(9);
  });

  it('run a 32-bot match without errors and keep everyone inside the map', () => {
    const match = new Match(loadArena(), DEFAULT_DEATHMATCH_RULES, 3);
    for (let i = 0; i < 32; i++) match.addBot(`bot${i}`, CORE_BOT_PROFILES[i % 4]!, BOT_DIFFICULTIES.normal);
    const events = runTicks(match, 60 * 20);
    expect(events.filter((e) => e.e === 'kill').length).toBeGreaterThan(10);
    expect(events.some((e) => e.e === 'kill' && e.weapon === 'core.fall')).toBe(false);
    for (const c of match.combatants()) expect(c.move.pos.y).toBeGreaterThan(-1);
  });
});
