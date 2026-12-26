import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_RULES, TICK_RATE, getWeapon, initPhysics, loadMap, weaponCode, type GameEvent, type MapDocument, type MatchRules, type Vec3 } from '../src/index.ts';
import { BotBrain, Match, initNavigation, type Combatant, type MineView } from '../src/match.ts';
import { BUTTON_THROW } from '../src/sim/movement.ts';
import { THROWABLE_DEFS } from '../src/sim/weapons.ts';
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
  it('its own side\'s mine always, armed or still arming; not one off its way, nor one it stands in the reach of', () => {
    const b = brain();
    expect(b.mineAhead(view([mine(1, 0, 2.5, { ours: true })]), 0)?.id).toBe(1);
    expect(b.mineAhead(view([mine(1, 0, 2.5, { ours: true, armed: false })]), 0)?.id).toBe(1);
    // Off to the side of its way.
    expect(b.mineAhead(view([mine(1, 4, 2.5, { ours: true })]), 0)).toBeNull();
    // Already on it (it walks on out rather than freeze).
    expect(b.mineAhead(view([mine(1, 0, 0.8, { ours: true })]), 0)).toBeNull();
  });
});

describe('sliding into cover under fire', () => {
  /** A bot at (0, 0) sprinting to cover 6 m on along +z, just shot at: does it slide? (The dice always say yes.) */
  const slides = (mines: MineView[], prox: Any[] = [], going = 0) => {
    const b = brain();
    Object.assign(b, { moveX: Math.sin(going), moveZ: Math.cos(going) });
    Object.assign(b, { cover: { pos: at(0, 6), yaw: 0, peek: 0 }, underFireTick: 99, rng: () => 0, followPathTo: () => 0 });
    const v = view(mines);
    Object.assign(v.self, { grounded: true, sprinting: true, stamina: 1 });
    return b.inCover({ ...v, prox }, at(0, 30), undefined).stance === 1;
  };
  it('not over a mine it knows of: a slide neither stops nor turns', () => {
    expect(slides([])).toBe(true);
    // Its side's Gravity Inverter, short of the cover and just past it (a slide goes on for up to 6 m).
    expect(slides([mine(1, 0, 4, { ours: true })])).toBe(false);
    expect(slides([mine(1, 1.2, 7, { ours: true })])).toBe(false);
    // Its side's Rewind Mine, which lifts nobody and reaches 1.5 m; past its reach it slides.
    const rewind = { ours: true, lifts: false, rewinds: true, reach: 1.5 };
    expect(slides([mine(1, 0, 4, rewind)])).toBe(false);
    expect(slides([mine(1, 1.8, 4, rewind)])).toBe(false);
    expect(slides([mine(1, 2, 4, rewind)])).toBe(true);
    // Off to the side, behind it, a floor up, and an enemy's it hasn't noticed.
    expect(slides([mine(1, 3, 4, { ours: true })])).toBe(true);
    expect(slides([mine(1, 0, -2, { ours: true })])).toBe(true);
    expect(slides([mine(1, 0, 4, { ours: true, pos: { x: 0, y: 3, z: 4 } })])).toBe(true);
    expect(slides([mine(1, 0, 4)])).toBe(true);
    // It goes off the way it is moving, which a turn just taken lags behind: 40 degrees off, and still the other way.
    const [side, behind] = [mine(1, 2.6, 3.1, { ours: true }), mine(1, 0, -3.5, { ours: true })];
    expect([slides([side]), slides([side], [], 0.7)]).toEqual([true, false]);
    expect([slides([behind]), slides([behind], [], Math.PI)]).toEqual([true, false]);
    // A Proximity Mine that goes off for it.
    expect(slides([], [{ id: 9, pos: at(0, 4), reach: 1.5, blast: 5 }])).toBe(false);
    expect(slides([], [{ id: 9, pos: at(4, 4), reach: 1.5, blast: 5 }])).toBe(true);
  });
});

describe('a bot just outside a mine\'s reach', () => {
  it('is stopped from stepping onto it, not from walking away or past (MINE-ABOVE: two stood 39 s and 16 s in Neon Spire)', () => {
    const b = brain();
    const mine: MineView = { id: 1, pos: { x: 0, y: 0, z: 0 }, reach: 1.4, ours: true, armed: true, lifts: true, shootable: true } as MineView;
    // 1.5 m off: within its reach and the body's own radius (1.75 m), where every way was refused.
    const v: Any = { tick: 0, self: { slot: 4, pos: at(1.5, 0) }, mines: [mine] };
    expect(b.mineAhead(v, -Math.PI / 2)).toBe(mine);
    expect(b.mineAhead(v, -Math.PI / 4)).toBe(mine);
    expect(b.mineAhead(v, Math.PI / 2)).toBeNull();
    expect(b.mineAhead(v, Math.PI / 4)).toBeNull();
  });
});

describe('noticing an enemy\'s Gravity Inverter', () => {
  it('at once with nobody to fight; in a fight, a moment after it comes into sight (normal: 0.8 s)', () => {
    const calm = brain();
    calm.noteMines({ ...view([mine(1, 0, 8)]), tick: 100 });
    expect(calm.knownMines.has(1)).toBe(true);
    const busy = brain();
    busy.targetSlot = 2;
    busy.noteMines({ ...view([mine(1, 0, 8)]), tick: 100 });
    expect(busy.knownMines.has(1)).toBe(false);
    busy.noteMines({ ...view([mine(1, 0, 8)]), tick: 100 + Math.round(0.8 * TICK_RATE) - 1 });
    expect(busy.knownMines.has(1)).toBe(false);
    busy.noteMines({ ...view([mine(1, 0, 8)]), tick: 100 + Math.round(0.8 * TICK_RATE) });
    expect(busy.knownMines.has(1)).toBe(true);
    // Not in sight, nor close: not noticed, however long.
    const blind = brain();
    blind.noteMines({ ...view([mine(1, 0, 8)], false), tick: 100 });
    blind.noteMines({ ...view([mine(1, 0, 8)], false), tick: 400 });
    expect(blind.knownMines.has(1)).toBe(false);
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
    // (Proximity Mines aren't on the list: every armed one stays in every bot's hazards, as before.)
    match.destroy();
  });

  it('an armed Proximity Mine stays in every bot\'s hazards, as before, and off the Inverters\' list', () => {
    const { match, enemy, projectiles } = tdm(1);
    let seq = 0;
    enemy.throwable = { kind: 'mine', count: 1 };
    for (let t = 0; t < 120; t++) {
      match.queueInputs(enemy.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: Math.PI, pitch: -0.4, buttons: t < 2 ? BUTTON_THROW : 0 }]);
      match.step();
    }
    expect(projectiles()[0]?.stuck).toBe(true);
    const m = match as unknown as { plantedMines(): Planted[]; armedMines(): unknown[] };
    expect(m.plantedMines().length).toBe(0);
    expect(m.armedMines().length).toBe(1);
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

  /** Hemmed in by eight of an enemy's armed Gravity Inverters 3 m round it, nobody to fight, holding `gun`: seeds 1 and 2. */
  const hemmed = (gun: string) => {
    let popped = 0;
    let walkedOut = 0;
    for (const seed of [1, 2]) {
      const { match, enemy, bot, projectiles } = tdm(seed);
      give(bot, gun);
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
    return { popped, walkedOut };
  };

  it('a bot hemmed in by an enemy\'s Gravity Inverters it has seen shoots one and goes on its way', () => {
    const { popped, walkedOut } = hemmed('core.rifle');
    expect(popped).toBeGreaterThan(0);
    expect(walkedOut).toBeGreaterThan(0);
  });

  // The Sci-fi set's main gun, the Plasma Rifle, is a projectile gun, and its rounds pop a mine as a rifle's do
  // (Match.shootMines). Bots holding one stood in front of an Inverter until it went (the nightly's koth idle, 2026-12-19:
  // halcyon_station 7.0 -> 54.6 % idle out of a fight; docs/BOTS.md, "Mines").
  // The Railgun winds up first (its trigger held 24 ticks): a pull every other tick never fired it.
  it('so does one holding a gun that winds up (the Railgun)', () => {
    const { popped, walkedOut } = hemmed('core.railgun');
    expect(popped).toBeGreaterThan(0);
    expect(walkedOut).toBeGreaterThan(0);
  });

  it('so does one holding a projectile gun (the Plasma Rifle)', () => {
    const { popped, walkedOut } = hemmed('core.plasma');
    expect(popped).toBeGreaterThan(0);
    expect(walkedOut).toBeGreaterThan(0);
  });

  /**
   * A way that passes its own side's Gravity Inverter 2.2 m off, clear of it (1.75 m), and a teammate standing beside it on
   * the other side, whose nudge turns its step onto the mine: Neon Spire's stair, King of the Hill, seed 7, with rooftop
   * walls (24 December 2026: seven bots stood there for up to 90 s, their route's own heading clear of it on every tick).
   */
  const beside = (seconds: number, whose: 'ours' | 'enemy', mateLeaves = Infinity) => {
    const match = new Match(yard(), { ...DEFAULT_RULES['core.tdm'], teamSizes: [2, 2], scoreLimit: 0, timeLimitSeconds: 0 }, 1);
    const enemy = match.addHuman('enemy')!;
    const team = (match as Any).teams.map((t: Any) => t.id).find((t: string) => t !== enemy.faction);
    const bot = match.addBot('bot', { ...CORE_BOT_PROFILES[3]!, tags: [] }, BOT_DIFFICULTIES.hard, false, { team })!;
    const mate = match.addHuman('mate', undefined, team)!;
    for (let i = 0; i < 3; i++) match.step();
    give(bot, 'core.rifle');
    const by = whose === 'ours' ? mate : enemy;
    (match as Any).projectiles.push({ id: 9100, owner: by.slot, by, side: by.faction, spec: THROWABLE_DEFS.inverter.projectile, weapon: 'core.inverter', pos: { x: 12, y: 0, z: 5.8 }, vel: { x: 0, y: 0, z: 0 }, ticksLeft: 1e9, age: 0, stuck: true, armAt: 0 });
    bot.move = { ...bot.move, pos: at(4, 8), velY: 0 };
    const brain = bot.bot as Any;
    const act = brain.act;
    brain.act = function (v: Any, ...r: Any[]) {
      const f = this.followPathTo;
      this.followPathTo = (vv: Any) => f.call(this, vv, at(22, 8), false);
      try {
        return act.call(this, { ...v, others: [] }, ...r);
      } finally {
        delete this.followPathTo;
      }
    };
    const out = { there: Infinity, poppedAt: Infinity, stood: 0, lifted: false };
    for (let t = 0; t < TICK_RATE * seconds && out.there === Infinity; t++) {
      enemy.move = { ...enemy.move, pos: { x: 24, y: 0, z: 90 } };
      mate.move = { ...mate.move, pos: t < TICK_RATE * mateLeaves ? at(10.6, 9.3) : at(0, 18), velY: 0 };
      const x = bot.move.pos.x;
      match.step();
      if (Math.abs(bot.move.pos.x - x) < 0.002 && t > 30) out.stood++;
      out.lifted ||= !!bot.float;
      if (out.poppedAt === Infinity && !(match as Any).projectiles.some((p: Any) => p.id === 9100)) out.poppedAt = t / TICK_RATE;
      if (bot.move.pos.x > 20) out.there = t / TICK_RATE;
    }
    match.destroy();
    return out;
  };

  it('nudged by a teammate toward its own side\'s, off a way that is clear of it: after its wait it shoots it and goes on', () => {
    const r = beside(20, 'ours');
    expect(r.there).toBeLessThan(20);
    expect(r.lifted).toBe(false);
    // (Its side's keeps its 4 s: not shot at once.)
    expect(r.poppedAt).toBeGreaterThan(4);
  });

  it('an enemy\'s in the same place it shoots at once', () => {
    const r = beside(20, 'enemy');
    expect(r.poppedAt).toBeLessThan(4);
    expect(r.there).toBeLessThan(20);
  });

  it('the teammate gone before the wait is over, it walks on and leaves its side\'s where it is', () => {
    const r = beside(20, 'ours', 4);
    expect(r.stood).toBeGreaterThan(30);
    expect(r.there).toBeLessThan(20);
    expect(r.poppedAt).toBe(Infinity);
  });
});
