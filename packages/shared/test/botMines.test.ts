import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_RULES, TICK_RATE, getWeapon, initPhysics, loadMap, weaponCode, type GameEvent, type MapDocument, type MatchRules, type Vec3 } from '../src/index.ts';
import { BotBrain, Match, initNavigation, type Combatant, type MineView } from '../src/match.ts';
import { BUTTON_THROW } from '../src/sim/movement.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/**
 * Bots and mines (docs/BOTS.md, "Mines"): a bot steps round its own side's armed mines, and an enemy's only once it has
 * seen one; an enemy's that one shot pops, in its way with nobody to fight, it shoots; carrying Gravity Inverters, it
 * drops one in the way of an enemy closing in.
 */

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const at = (x: number, z: number): Vec3 => ({ x, y: 0, z });
const mine = (id: number, x: number, z: number, o: Partial<MineView> = {}): MineView => ({ id, pos: at(x, z), reach: 1.4, armed: true, ours: false, shootable: true, lifts: true, ...o });

function brain(): Any {
  return new BotBrain(4, { ...CORE_BOT_PROFILES[3]!, tags: [] }, BOT_DIFFICULTIES.normal, 7) as Any;
}

/** A hand-made view: the bot at (0, 0) facing +z, the mines given, and a sight line that is clear or not. */
function view(mines: MineView[], clear = true): Any {
  return { tick: 100, self: { slot: 4, pos: at(0, 0), stance: 0, alive: true, health: 100 }, mines, physics: { lineOfSight: () => clear } };
}

describe('which mines a bot steps round', () => {
  it('its own side\'s armed mine always; not one still arming, nor one it stands in the reach of', () => {
    const b = brain();
    expect(b.mineAhead(view([mine(1, 0, 2.5, { ours: true })]), 0)?.id).toBe(1);
    expect(b.mineAhead(view([mine(1, 0, 2.5, { ours: true, armed: false })]), 0)).toBeNull();
    // Off to the side of its way.
    expect(b.mineAhead(view([mine(1, 4, 2.5, { ours: true })]), 0)).toBeNull();
    // Already on it (it walks on out rather than freeze).
    expect(b.mineAhead(view([mine(1, 0, 0.8, { ours: true })]), 0)).toBeNull();
  });

  it('an enemy\'s Proximity Mine it steps round unseen, as before (seen-only is the Inverter\'s)', () => {
    const b = brain();
    const v = view([mine(1, 0, 2.5, { lifts: false, reach: 2.2 })], false);
    b.noteMines(v);
    expect(b.mineAhead(v, 0)?.id).toBe(1);
    expect(b.knownMines.size).toBe(0);
  });

  it('an enemy\'s only once it has seen it: in sight within 15 m, or right by it', () => {
    const b = brain();
    const v = view([mine(1, 0, 2.5)], false);
    expect(b.mineAhead(v, 0)).toBeNull();
    // Hidden from it (no sight line) 2.5 m off: not seen yet.
    b.noteMines(v);
    expect(b.mineAhead(v, 0)).toBeNull();
    // In sight: seen, and stepped round from then on.
    b.noteMines(view([mine(1, 0, 2.5)], true));
    expect(b.mineAhead(v, 0)?.id).toBe(1);
    // Out of its reach of sight: not seen.
    const far = brain();
    far.noteMines(view([mine(2, 0, 20)], true));
    expect(far.knownMines.has(2)).toBe(false);
    // Right by it (under 2.5 m), seen whatever the sight line says.
    const close = brain();
    close.noteMines(view([mine(3, 0, 2)], false));
    expect(close.knownMines.has(3)).toBe(true);
    // Gone (set off or popped): forgotten.
    b.noteMines(view([], true));
    expect(b.knownMines.size).toBe(0);
  });
});

/** Open courtyard (x -4..28, z -4..20). */
function yard(): MapDocument {
  const tiles: MapDocument['classicStructure']['tiles'] = [];
  for (let x = 0; x < 4; x++) for (let z = 0; z < 3; z++) tiles.push({ id: `y${x}_${z}`, tile: 'core.yard', x, y: z, z: 0, rotation: 0 });
  const r = loadMap(makeMap(tiles, [[0, 0, 8], [20, 0, 8]]));
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
}

const give = (c: Combatant, id: string) => {
  const def = getWeapon(id);
  c.weapons.clear();
  c.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: 0 });
  c.current = weaponCode(def);
};

interface Planted {
  id: number;
  owner: number;
  pos: Vec3;
  stuck?: boolean;
  armAt?: number;
}

function tdm(seed: number) {
  const rules: MatchRules = { ...DEFAULT_RULES['core.tdm'], teamSizes: [2, 2], scoreLimit: 0, timeLimitSeconds: 0 };
  const match = new Match(yard(), rules, seed);
  const enemy = match.addHuman('enemy')!;
  const teams = (match as unknown as { teams: { id: string }[] }).teams.map((t) => t.id);
  const bot = match.addBot('bot', { ...CORE_BOT_PROFILES[3]!, accuracy: 60, tacticalAwareness: 90, tags: [] }, BOT_DIFFICULTIES.hard, false, { team: teams.find((t) => t !== enemy.faction)! })!;
  const projectiles = () => (match as unknown as { projectiles: Planted[] }).projectiles;
  return { match, enemy, bot, projectiles };
}

describe('bots and planted mines in a match', () => {
  it('the bots\' view marks its side\'s mines as its own and an enemy\'s not', () => {
    const { match, enemy, bot, projectiles } = tdm(1);
    let seq = 0;
    enemy.throwable = { kind: 'inverter', count: 1 };
    enemy.move = { ...enemy.move, pos: at(20, 2), velY: 0, grounded: true };
    for (let t = 0; t < 90; t++) {
      bot.move = { ...bot.move, pos: at(0, 16), velY: 0, grounded: true };
      match.queueInputs(enemy.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: Math.PI, pitch: -0.4, buttons: t < 2 ? BUTTON_THROW : 0 }]);
      match.step();
    }
    const p = projectiles()[0]!;
    expect(p.stuck).toBe(true);
    const m = match as unknown as { plantedMines(): Planted[]; minesFor(c: Combatant, l: Planted[]): MineView[] };
    const planted = m.plantedMines();
    expect(m.minesFor(bot, planted)[0]).toMatchObject({ id: p.id, ours: false, armed: true, shootable: true, lifts: true, reach: 1.4 });
    expect(m.minesFor(enemy, planted)[0]!.ours).toBe(true);
    match.destroy();
  });

  it('a bot carrying Gravity Inverters drops one in the way of an enemy running at it, and the enemy floats up', () => {
    let laid = 0;
    let lifted = 0;
    for (const seed of [1, 2, 3]) {
      const { match, enemy, bot } = tdm(seed);
      give(bot, 'core.pistol');
      bot.throwable = { kind: 'inverter', count: 2 };
      bot.move = { ...bot.move, pos: at(2, 8), velY: 0, grounded: true };
      enemy.move = { ...enemy.move, pos: at(16, 8), velY: 0, grounded: true };
      let seq = 0;
      for (let t = 0; t < TICK_RATE * 6; t++) {
        // The enemy runs straight at the bot (and never fires); neither gets hurt.
        const yaw = Math.atan2(bot.move.pos.x - enemy.move.pos.x, bot.move.pos.z - enemy.move.pos.z);
        match.queueInputs(enemy.slot, [{ seq: ++seq, forward: 1, right: 0, yaw, pitch: 0, buttons: 0 }]);
        enemy.health = enemy.maxHealth;
        bot.health = bot.maxHealth;
        for (const e of match.step() as GameEvent[]) if (e.e === 'float' && e.t.includes(enemy.slot)) lifted++;
      }
      laid += bot.bot!.invertersLaid;
      match.destroy();
    }
    expect(laid).toBeGreaterThan(0);
    expect(lifted).toBeGreaterThan(0);
  });

  it('holding a spot with nobody in sight, it lays one 4-6.5 m out toward where an enemy was last seen; not by a teammate', () => {
    const { match } = tdm(1);
    const physics = (match as unknown as { physics: unknown }).physics;
    const lay = (allies: { slot: number; pos: Vec3; alive: boolean }[]) => {
      const b = brain();
      b.lastKnown = { pos: at(24, 8), tick: 0 };
      const v: Any = { tick: 60, self: { slot: 4, pos: at(4, 8), stance: 0, alive: true, health: 100, grounded: true }, physics, throwable: 'inverter', throwables: 2, allies, mines: undefined };
      for (let i = 0; i < 20 && !b.throwPlan; i++) {
        b.nextThrow = 0;
        b.considerInverter(v, undefined, false, true);
      }
      return b;
    };
    const b = lay([]);
    expect(b.invertersLaid).toBe(1);
    // Thrown toward them (+x), not under its own feet.
    expect(Math.sin(b.throwPlan.yaw)).toBeGreaterThan(0.9);
    // Not holding a spot: none.
    const roaming = brain();
    roaming.lastKnown = { pos: at(24, 8), tick: 0 };
    for (let i = 0; i < 20; i++) roaming.considerInverter({ tick: 60, self: { slot: 4, pos: at(4, 8), stance: 0, alive: true, health: 100 }, physics, throwable: 'inverter', throwables: 2 }, undefined, false, false);
    expect(roaming.invertersLaid).toBe(0);
    // A teammate standing out there: none.
    expect(lay([{ slot: 5, pos: at(9.5, 8), alive: true }]).invertersLaid).toBe(0);
    match.destroy();
  });

  it('a bot hemmed in by an enemy\'s Gravity Inverters it has seen shoots one and goes on its way', () => {
    let popped = 0;
    let walkedOut = 0;
    for (const seed of [1, 2]) {
      const { match, enemy, bot, projectiles } = tdm(seed);
      give(bot, 'core.rifle');
      // One real planted Inverter, copied round the bot 3 m out, all armed; then their layer leaves.
      enemy.throwable = { kind: 'inverter', count: 1 };
      let seq = 0;
      for (let t = 0; t < 90; t++) {
        bot.move = { ...bot.move, pos: at(10, 8), velY: 0, grounded: true };
        match.queueInputs(enemy.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: 0, pitch: -0.4, buttons: t < 2 ? BUTTON_THROW : 0 }]);
        match.step();
      }
      const first = projectiles()[0]!;
      expect(first.stuck).toBe(true);
      const ring: Planted[] = [];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ring.push({ ...first, id: 9000 + i, pos: { x: 10 + Math.sin(a) * 3, y: first.pos.y, z: 8 + Math.cos(a) * 3 }, armAt: 0 });
      }
      projectiles().length = 0;
      projectiles().push(...ring);
      match.remove(enemy.slot);
      const start = { ...bot.move.pos };
      for (let t = 0; t < TICK_RATE * 15; t++) {
        bot.health = bot.maxHealth;
        match.step();
        if (Math.hypot(bot.move.pos.x - start.x, bot.move.pos.z - start.z) > 5) break;
      }
      popped += bot.bot!.minesPopped;
      // Out of the ring without floating up.
      if (Math.hypot(bot.move.pos.x - start.x, bot.move.pos.z - start.z) > 4 && !bot.float) walkedOut++;
      expect(projectiles().length).toBeLessThan(8);
      match.destroy();
    }
    expect(popped).toBeGreaterThan(0);
    expect(walkedOut).toBeGreaterThan(0);
  });
});
