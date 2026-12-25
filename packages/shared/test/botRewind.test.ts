/**
 * Bots and the Rewind Mine (docs/BOTS.md, "The Rewind Mine"; plan: docs/weapons/2026-12-25-rewind-mine-bots-plan.md,
 * whose case numbers these are): sent back they think anew, one they know of they go round, and none is thrown as a grenade.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_RULES, getItem, getWeapon, initPhysics, loadMap, weaponCode, type MapDocument, type MapEntity, type Vec3 } from '../src/index.ts';
import { pickupNeed } from '../src/bots/brain.ts';
import { LAY_TICKS, PickupClaims } from '../src/bots/pickupClaims.ts';
import { Match, OUT_OF_BOUNDS, initNavigation } from '../src/match.ts';
import { TICK_RATE } from '../src/sim/constants.ts';
import { Past, REWIND_TICKS } from '../src/sim/rewind.ts';
import { THROWABLE_DEFS, type ThrowableKind } from '../src/sim/weapons.ts';
import { makeMap } from './helpers.ts';
import { block } from './kit20.ts';
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

function tiles(cells: [number, number][], entities: MapEntity[] = []): MapDocument {
  const map = makeMap(cells.map(([x, z]) => ({ id: `y${x}_${z}`, tile: 'core.yard', x, y: z, z: 0, rotation: 0 as const })), [[cells[0]![0] * 8, 0, cells[0]![1] * 8]]);
  const r = loadMap({ ...map, entities: [...map.entities, ...entities] });
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
}
const grid = (w: number, d: number): [number, number][] => Array.from({ length: w * d }, (_, i) => [i % w, Math.floor(i / w)]);
/** An L over nothing: 32 m along x, then 32 m along z at its end. The straight line between its ends has no floor. */
const ELL: [number, number][] = [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [4, 1], [4, 2], [4, 3], [4, 4]];
/** A lane of five tiles with a second way from end to end, 48 m off to the side. */
const LOOP: [number, number][] = [...Array.from({ length: 5 }, (_, x) => [[x, 0], [x, 6]] as [number, number][]).flat(), ...Array.from({ length: 5 }, (_, i) => [[0, i + 1], [4, i + 1]] as [number, number][]).flat()];
/** A lane 2.6 m wide: no room past a mine in its middle. */
const LANE = () => tiles(grid(5, 1), [block('northwall', [16, 0, 2.6], { size: [40, 3, 2.6] }), block('southwall', [16, 0, -2.6], { size: [40, 3, 2.6] })]);
/** A yard 40 m by 24 m, cut across at x = 16 by a wall that is open only at its far end (z above 16). */
const WALLED = () => tiles(grid(5, 3), [block('wall', [16, 0, 5], { size: [0.6, 4, 21] })]);

let nextId = 900000;
function plant(m: Any, by: Any, pos: Vec3, kind: ThrowableKind = 'rewind') {
  const p = { id: nextId++, owner: by.slot, by, side: by.faction, spec: THROWABLE_DEFS[kind].projectile, weapon: `core.${kind}`, pos: { ...pos }, vel: { x: 0, y: 0, z: 0 }, ticksLeft: 1e9, age: 0, stuck: true, armAt: 0 };
  m.projectiles.push(p);
  return p;
}
const hold = (c: Any, id: string) => {
  const def = getWeapon(id);
  c.weapons.clear();
  c.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: 0 });
  c.current = weaponCode(def);
};
const remember = (c: Any, pos: Vec3, health = 100, more: object = {}) => {
  c.past = new Past();
  for (let i = 0; i < REWIND_TICKS; i++) c.past.write({ pos: { ...pos }, velY: 0, grounded: true, ...more }, health, false);
};

/** A bot of Embers' walking from `from` to `goal`, nobody else near; `more` runs before each tick. */
function walk(map: MapDocument, from: Vec3, goal: Vec3, seconds: number, more?: (s: { m: Any; bot: Any; foe: Any; mate: Any; k: number }) => void, move: object = {}) {
  const m: Any = new Match(map, { ...DEFAULT_RULES['core.tdm'], teamSizes: [3, 3], scoreLimit: 0, timeLimitSeconds: 0 } as Any, 2);
  const foe = m.addHuman('far')!;
  const team = m.teams.map((x: Any) => x.id).find((x: string) => x !== foe.faction);
  const bot = m.addBot('bot', CORE_BOT_PROFILES[3]!, BOT_DIFFICULTIES.normal, true, { team });
  const mate = m.addHuman('mate', undefined, team)!;
  for (let i = 0; i < 3; i++) m.step();
  m.rewinds = true;
  hold(bot, 'core.rifle');
  bot.move = { pos: { ...from }, velY: 0, grounded: true, ...move };
  const brain = bot.bot;
  const act = brain.act;
  brain.act = function (v: Any, ...r: Any[]) {
    const f = this.followPathTo;
    this.followPathTo = (vv: Any) => f.call(this, vv, { ...goal }, false);
    try {
      return act.call(this, { ...v, others: [] }, ...r);
    } finally {
      delete this.followPathTo;
    }
  };
  const out = { there: Infinity, lowest: Infinity, sentBack: 0, track: [] as Vec3[] };
  for (let k = 0; k < 60 * seconds && out.there === Infinity; k++) {
    // (Out of the way, not falling.)
    for (const [c, x] of [[foe, -300], [mate, -320]] as const) c.move = { pos: { x, y: 60, z: -300 }, velY: 0, grounded: true };
    more?.({ m, bot, foe, mate, k });
    for (const e of m.step()) if (e.e === 'rewind') out.sentBack += e.t.filter((t: Any) => t[0] === bot.slot).length;
    out.track.push({ ...bot.move.pos });
    out.lowest = Math.min(out.lowest, bot.move.pos.y);
    if (Math.hypot(bot.move.pos.x - goal.x, bot.move.pos.z - goal.z) < 2) out.there = k / 60;
  }
  return { ...out, m, bot };
}

describe('sent back by a Rewind Mine, a bot thinks anew', () => {
  /** Sent back to `to` once it is past `when`; how long it takes from there, against the same walk begun there. */
  function backAndOn(map: () => MapDocument, from: Vec3, goal: Vec3, when: (p: Vec3) => boolean) {
    let at = -1;
    const r = walk(map(), from, goal, 40, ({ m, bot, k }) => {
      if (at >= 0 || !when(bot.move.pos)) return;
      at = k;
      remember(bot, from);
      m.rewind(new Map([[bot, { ...bot.move.pos }]]));
      expect(bot.move.pos.x).toBeCloseTo(from.x);
    });
    expect(at).toBeGreaterThan(0);
    const plain = walk(map(), from, goal, 40);
    expect(plain.there).toBeLessThan(30);
    return { ...r, again: r.there - at / 60, plain: plain.there };
  }

  it('B1: back round a corner, it is as quick as somebody who sets out from there', () => {
    const r = backAndOn(WALLED, { x: 2, y: 0, z: 0 }, { x: 30, y: 0, z: 0 }, (p) => p.x > 22);
    expect(r.again).toBeLessThan(r.plain + 1);
  });
  it('B2: with a drop between, it doesn\'t walk off the edge toward where it was going', () => {
    const r = backAndOn(() => tiles(ELL), { x: 4, y: 0, z: 0 }, { x: 32, y: 0, z: 32 }, (p) => p.z > 14);
    expect(r.lowest).toBeGreaterThan(-0.5);
    // (It comes back as tired as it was, so it jogs at first: 1.6 s of this.)
    expect(r.again).toBeLessThan(r.plain + 2.5);
  });
  it('B2: the same for one put back into play from outside the play area (stepOutOfBounds)', () => {
    const [from, goal] = [{ x: 4, y: 0, z: 0 }, { x: 32, y: 0, z: 32 }];
    let at = -1;
    const r = walk(tiles(ELL), from, goal, 40, ({ m, bot, k }) => {
      const out = bot.move.pos.z > 14 && at < 0;
      m.standsInPlay = () => !out;
      m.returnSpot = () => ({ ...from });
      if (out && !bot.outsideTicks) bot.outsideTicks = OUT_OF_BOUNDS.back * TICK_RATE - 1;
      if (at < 0 && k > 120 && bot.move.pos.x < 6) at = k;
    });
    expect(at).toBeGreaterThan(0);
    expect(r.there - at / 60).toBeLessThan(walk(tiles(ELL), from, goal, 40).there + 2.5);
  });
  it('B3: sent back by one mine it had not seen, it goes round the next on the same way', () => {
    let second = 0;
    const r = walk(tiles(grid(5, 3)), { x: 0, y: 0, z: 8 }, { x: 30, y: 0, z: 8 }, 30, ({ m, bot, foe, k }) => {
      if (k > 1 && m.tick % 2 === 0 && !second) remember(bot, { x: 0, y: 0, z: 8 });
      if (k === 0) {
        plant(m, foe, { x: 12, y: 0, z: 8 });
        // (Not seen: nothing in its list until it stands on it.)
        bot.bot.noteMines = () => {};
      }
      if (!second && bot.move.pos.x < 1 && k > 60) {
        delete bot.bot.noteMines;
        second = plant(m, foe, { x: 12, y: 0, z: 8 }).id;
      }
    });
    expect(second).toBeGreaterThan(0);
    expect(r.sentBack).toBe(1);
    expect(r.there).toBeLessThan(25);
  });
  it('B4: what it was in the middle of is dropped, what it knows stays', () => {
    const { m, bot } = walk(tiles(grid(5, 3)), { x: 0, y: 0, z: 8 }, { x: 30, y: 0, z: 8 }, 1);
    const b = bot.bot;
    const p = { x: 9, y: 0, z: 9 };
    Object.assign(b, {
      path: [p, p], pathIndex: 1, goal: p, via: p, lane: { goal: p, via: p }, route: { goal: p }, noPath: { goal: p, from: p, until: 1e9 }, shutIn: { goal: p, from: p, until: 1e9, doors: '' }, unreachable: { pos: p, until: 1e9 },
      sidestep: { pos: p, until: 1e9, down: true }, pressPlan: { stand: p, face: p, until: 1e9, door: {} }, escape: { across: p, goal: p, until: 1e9 }, link: {}, linkClock: {}, hullPass: {}, unwedge: {}, stepOff: {}, stuckCheck: { tick: 0, pos: p },
      cover: {}, throwPlan: {}, popPlan: {}, viaSearch: {}, noWayRound: {}, mineDetour: true, retreatGoal: { pos: p, until: 1e9 }, dodge: {}, plantUntil: 1e9, jumpNext: true, mountPlan: {},
    });
    b.stuckLog.push({ tick: 1, x: 0, z: 0 });
    const kept = { roamGoal: { ...p }, lastKnown: { pos: p, tick: 5 }, targetSlot: 3, state: 'advance' };
    Object.assign(b, kept);
    b.jams.push({ ...p, r: 1, until: 1e9 });
    b.knownMines.add(77);
    remember(bot, { x: 4, y: 0, z: 8 });
    m.rewind(new Map([[bot, { ...bot.move.pos }]]));
    const gone = ['goal', 'via', 'lane', 'route', 'noPath', 'shutIn', 'unreachable', 'sidestep', 'pressPlan', 'escape', 'link', 'linkClock', 'hullPass', 'unwedge', 'stepOff', 'stuckCheck', 'cover', 'throwPlan', 'popPlan', 'viaSearch', 'noWayRound', 'retreatGoal', 'dodge', 'mountPlan'];
    expect(gone.filter((k) => b[k] !== null)).toEqual([]);
    expect({ path: b.path, i: b.pathIndex, detour: b.mineDetour, log: b.stuckLog.length, plant: b.plantUntil, jump: b.jumpNext }).toEqual({ path: [], i: 0, detour: false, log: 0, plant: -1, jump: false });
    expect({ roamGoal: b.roamGoal, lastKnown: b.lastKnown, targetSlot: b.targetSlot, state: b.state }).toEqual(kept);
    expect([b.jams.length, b.knownMines.has(77)]).toEqual([1, true]);
  });
  it('B4: whoever is not sent back (no place for them) keeps their route', () => {
    const { m, bot } = walk(tiles(grid(5, 3)), { x: 0, y: 0, z: 8 }, { x: 30, y: 0, z: 8 }, 1);
    const path = bot.bot.path;
    expect(path.length).toBeGreaterThan(1);
    remember(bot, { x: 4, y: 0, z: 8 });
    m.freeAt = () => null;
    expect(m.rewind(new Map([[bot, { ...bot.move.pos }]]))[0]!.to).toBeNull();
    expect(bot.bot.path).toBe(path);
  });
  it.each([['crouched', 1, 1.4], ['prone', 2, 0.95]] as const)('B5: %s, back under a low ceiling: it stays down and finds its way out', (_name, stance, h) => {
    // A slab over x 0 to 8, its underside `h` m up.
    let done = -1;
    let stood = false;
    const r = walk(tiles(grid(5, 3), [block('lowroof', [4, h + 0.25, 8], { size: [8, 0.5, 8] })]), { x: 14, y: 0, z: 8 }, { x: 30, y: 0, z: 8 }, 40, ({ m, bot, k }) => {
      if (done >= 0) {
        if (bot.move.pos.x < 7.5 && Math.abs(bot.move.pos.z - 8) < 3.5 && (bot.move.stance ?? 0) < 1) stood = true;
        return;
      }
      if (bot.move.pos.x < 24) return;
      done = k;
      remember(bot, { x: 4, y: 0, z: 8 }, 100, { stance });
      m.rewind(new Map([[bot, { ...bot.move.pos }]]));
      expect(bot.move.pos.x).toBeCloseTo(4);
    });
    expect(done).toBeGreaterThan(0);
    expect(stood).toBe(false);
    expect(r.there - done / 60).toBeLessThan(20);
  });
});

describe('bots and a Rewind Mine on their way', () => {
  const A = { x: 0, y: 0, z: 8 };
  const B = { x: 30, y: 0, z: 8 };
  const MID = { x: 14, y: 0, z: 8 };
  /** A mine half way, whose it is; how near the bot came, whether it was sent back, whether the mine is gone. */
  function past(map: MapDocument, from: Vec3, to: Vec3, mid: Vec3, whose: 'foe' | 'mate', seconds: number, more?: (s: Any) => void) {
    let mine: Any;
    let near = Infinity;
    let goneAt = Infinity;
    let goneTick = -1;
    const r = walk(map, from, to, seconds, (s) => {
      mine ??= plant(s.m, s[whose], mid);
      const d = Math.hypot(s.bot.move.pos.x - mid.x, s.bot.move.pos.z - mid.z);
      if (s.m.projectiles.includes(mine)) near = Math.min(near, d);
      else if (goneTick < 0) {
        goneAt = d;
        goneTick = s.k;
      }
      if (s.k % 30 === 0) remember(s.bot, from);
      more?.({ ...s, mine });
    });
    return { ...r, near, goneAt, goneTick };
  }

  it.each(['foe', 'mate'] as const)('B7: with room, goes round one (%s), and leaves it', (whose) => {
    const r = past(tiles(grid(5, 3)), A, B, MID, whose, 20);
    expect(r.sentBack).toBe(0);
    expect(r.goneTick).toBe(-1);
    expect(r.near).toBeGreaterThan(1.8);
    expect(r.there).toBeLessThan(10);
  });
  it.each(['foe', 'mate'] as const)('B7: a lane 8 m wide: close past it (%s), without a stop', (whose) => {
    const r = past(tiles(grid(5, 1)), { ...A, z: 0 }, { ...B, z: 0 }, { ...MID, z: 0 }, whose, 20);
    expect(r.sentBack).toBe(0);
    expect(r.goneTick).toBe(-1);
    expect(r.there).toBeLessThan(9);
  });
  it('B7: takes a long way round rather than shoot it', () => {
    const r = past(tiles(LOOP), { x: 0, y: 0, z: 0 }, { x: 28, y: 0, z: 0 }, { x: 14, y: 0, z: 0 }, 'foe', 60);
    expect(r.sentBack).toBe(0);
    expect(r.goneTick).toBe(-1);
    expect(r.there).toBeLessThan(45);
  });
  it('B7: an enemy\'s it hasn\'t noticed, it walks onto', () => {
    const r = past(tiles(grid(5, 3)), A, B, MID, 'foe', 6, ({ bot }) => (bot.bot.noteMines = () => {}));
    expect(r.sentBack).toBe(1);
  });
  it('B8: the only way: an enemy\'s it shoots from outside its reach and walks on', () => {
    const r = past(LANE(), { ...A, z: 0 }, { ...B, z: 0 }, { ...MID, z: 0 }, 'foe', 20);
    expect(r.sentBack).toBe(0);
    expect(r.goneAt).toBeGreaterThan(1.8);
    expect(r.goneAt).toBeLessThan(15);
    expect(r.there).toBeLessThan(12);
  });
  it('B8: the only way: its own side\'s it shoots too, but only after it has stood there 4 s', () => {
    let stood = 0;
    let last = 0;
    const r = past(LANE(), { ...A, z: 0 }, { ...B, z: 0 }, { ...MID, z: 0 }, 'mate', 30, ({ m, bot, mine }) => {
      if (m.projectiles.includes(mine)) stood = Math.abs(bot.move.pos.x - last) < 0.02 ? stood + 1 : stood;
      last = bot.move.pos.x;
    });
    expect(r.sentBack).toBe(0);
    expect(r.goneAt).toBeGreaterThan(1.8);
    expect(stood).toBeGreaterThan(60 * 3.8);
    expect(r.there).toBeLessThan(16);
  });
  it('B8: not with a teammate on it: it waits until they are off', () => {
    let early = false;
    const r = past(LANE(), { ...A, z: 0 }, { ...B, z: 0 }, { ...MID, z: 0 }, 'foe', 25, ({ m, mate, mine, k }) => {
      // (At its edge: 1.7 m, just outside its reach.)
      if (k >= 360) return;
      mate.move = { pos: { x: MID.x + 1.7, y: 0, z: 0 }, velY: 0, grounded: true };
      if (!m.projectiles.includes(mine)) early = true;
    });
    expect(early).toBe(false);
    expect(r.there).toBeLessThan(25);
  });
});

describe('a bot holding Rewind Mines', () => {
  /** How often a bot whose enemy went out of sight `far` m off a moment ago plans a throw with `kind` in its hand. */
  function throws(kind: ThrowableKind, far: number) {
    const { m, bot } = walk(tiles(grid(5, 3)), { x: 4, y: 0, z: 8 }, { x: 30, y: 0, z: 8 }, 0.1);
    const b = bot.bot;
    let n = 0;
    for (let i = 0; i < 60; i++) {
      b.nextThrow = 0;
      b.throwPlan = null;
      const at = bot.move.pos;
      b.lastKnown = { pos: { x: at.x + far, y: at.y, z: at.z }, tick: 910 };
      const blind = new Proxy(m.physics, { get: (o: Any, k) => (k === 'lineOfSight' ? () => false : typeof o[k] === 'function' ? o[k].bind(o) : o[k]) });
      b.considerGrenade({ tick: 1000, self: { slot: bot.slot, pos: at, stance: 0, alive: true, health: 100 }, physics: blind, throwable: kind, throwables: 2 }, undefined);
      if (b.throwPlan) n++;
    }
    return n;
  }
  it('B6: doesn\'t throw one as a grenade', () => {
    expect(throws('frag', 7.8)).toBeGreaterThan(5);
    expect(throws('rewind', 7.2)).toBe(0);
    expect(throws('rewind', 7.8)).toBe(0);
  });
  it('B6: goes for a pickup of them as for any other throwable', () => {
    const need = (id: string) => pickupNeed(getItem(id)!.effect, { health: 100, armor: 0 } as Any, [], new Map(), 0, null);
    expect(need('core.inverter_mines')).toBeGreaterThan(0);
    expect(need('core.rewind_mines')).toBe(need('core.inverter_mines'));
  });

  /** An enemy running straight at a bot with two of them, from 14 m off; neither gets hurt. What was laid, who went back. */
  function chased(kind: ThrowableKind, seed: number, struck = false) {
    const m: Any = new Match(tiles(grid(5, 3)), { ...DEFAULT_RULES['core.tdm'], teamSizes: [2, 2], scoreLimit: 0, timeLimitSeconds: 0 } as Any, seed);
    const foe = m.addHuman('foe')!;
    const team = m.teams.map((x: Any) => x.id).find((x: string) => x !== foe.faction);
    const bot = m.addBot('bot', CORE_BOT_PROFILES[3]!, BOT_DIFFICULTIES.normal, true, { team });
    for (let i = 0; i < 3; i++) m.step();
    m.rewinds = true;
    hold(bot, 'core.pistol');
    bot.throwable = { kind, count: 2 };
    bot.move = { pos: { x: 2, y: 0, z: 8 }, velY: 0, grounded: true };
    foe.move = { pos: { x: 16, y: 0, z: 8 }, velY: 0, grounded: true };
    remember(foe, { x: 30, y: 0, z: 8 });
    let back = 0;
    for (let t = 0; t < TICK_RATE * 5; t++) {
      const yaw = Math.atan2(bot.move.pos.x - foe.move.pos.x, bot.move.pos.z - foe.move.pos.z);
      m.queueInputs(foe.slot, [{ seq: t + 1, forward: 1, right: 0, yaw, pitch: 0, buttons: 0 }]);
      foe.health = foe.maxHealth;
      bot.health = bot.maxHealth;
      // (Its shots count as hits only where the case says so.)
      m.assistHits.reset();
      if (struck) m.assistHits.hurt(bot.slot, foe.slot, m.tick);
      for (const e of m.step()) if (e.e === 'rewind') back += e.t.filter((x: Any) => x[0] === foe.slot).length;
    }
    return { laid: bot.bot.rewindsLaid, back };
  }
  const SEEDS = [1, 2, 3, 4];
  it('B9: chased, it lays one in their way, and the chaser goes back', () => {
    const r = SEEDS.map((s) => chased('rewind', s));
    expect(r.reduce((n, x) => n + x.laid, 0)).toBeGreaterThan(1);
    expect(r.reduce((n, x) => n + x.back, 0)).toBeGreaterThan(0);
  });
  it('B9: not for somebody it has just hurt: they would get that health back', () => {
    expect(SEEDS.map((s) => chased('rewind', s, true).laid)).toEqual([0, 0, 0, 0]);
  });

  /** The laying rule alone: a bot at (4, 8), what it sees and carries as given; the throw it plans, if any. */
  function lays(view: Any, o: { target?: Any; was?: number; holding?: boolean; running?: boolean; heard?: Vec3; slot?: number; tries?: number; roll?: number } = {}) {
    const { m, bot } = walk(tiles(grid(5, 3)), { x: 4, y: 0, z: 8 }, { x: 30, y: 0, z: 8 }, 0.1);
    const b = bot.bot;
    b.throwPlan = null;
    if (o.roll !== undefined) b.rng = () => o.roll;
    if (o.heard) b.lastKnown = { pos: o.heard, tick: 990 };
    let n = 0;
    for (let i = 0; i < (o.tries ?? 30) && !b.throwPlan; i++, n++) {
      b.nextThrow = 0;
      if (o.target) b.chase = { slot: o.target.slot, dist: o.was ?? 11, tick: 994 };
      b.considerInverter({ tick: 1000, self: { slot: o.slot ?? 4, pos: { x: 4, y: 0, z: 8 }, stance: 0, alive: true, health: 100, grounded: true }, physics: m.physics, throwable: 'rewind', throwables: 2, ...view }, o.target, false, !!o.holding, !!o.running);
    }
    return { plan: b.throwPlan, tries: n };
  }
  const foe = (x: number) => ({ slot: 9, pos: { x, y: 0, z: 8 }, alive: true });
  it('B9: on the run with a flag it always lays one, gained on or not', () => {
    expect(lays({}, { target: foe(14), was: 10, running: true, tries: 1, roll: 0.999 }).plan).not.toBeNull();
    expect(lays({}, { target: foe(14), was: 16, tries: 1, roll: 0.999 }).plan).toBeNull();
    // Without a flag, one that isn't closing in gets none.
    expect(lays({}, { target: foe(14), was: 10 }).plan).toBeNull();
  });
  it('B9: holding a spot, one 4 to 6.5 m out toward where an enemy was last seen', () => {
    const { plan } = lays({}, { holding: true, heard: { x: 24, y: 0, z: 8 } });
    expect(Math.sin(plan.yaw)).toBeGreaterThan(0.9);
    expect(lays({}, { heard: { x: 24, y: 0, z: 8 } }).plan).toBeNull();
  });
  it('B9: no third while its own two lie; a teammate\'s two don\'t count', () => {
    const two = (own: boolean) => [20, 26].map((x, id) => ({ id, pos: { x, y: 0, z: 2 }, reach: 1.5, armed: true, ours: true, shootable: true, lifts: false, rewinds: true, own }));
    const o = { holding: true, heard: { x: 24, y: 0, z: 8 } };
    expect(lays({ mines: two(true) }, o).plan).toBeNull();
    expect(lays({ mines: two(false) }, o).plan).not.toBeNull();
  });
  it('slides into cover under fire, but not over a mine it knows of (a slide neither stops nor turns)', () => {
    const { m, bot } = walk(tiles(grid(5, 3)), { x: 4, y: 0, z: 8 }, { x: 30, y: 0, z: 8 }, 0.1);
    const b = bot.bot;
    const slides = (view: Any) => {
      Object.assign(b, { cover: { pos: { x: 10, y: 0, z: 8 }, yaw: 0, peek: 0 }, slidFor: null, slideUntil: -1, underFireTick: 999, rng: () => 0, followPathTo: () => Math.PI / 2 });
      const o = b.inCover({ tick: 1000, self: { slot: 4, pos: { x: 4, y: 0, z: 8 }, alive: true, health: 100, grounded: true, sprinting: true, stamina: 1 }, physics: m.physics, ...view }, { x: 30, y: 0, z: 8 }, undefined);
      return o.stance === 1;
    };
    const at = (x: number, z: number, o: Any = {}) => ({ mines: [{ id: 5, pos: { x, y: 0, z }, reach: 1.5, armed: true, ours: true, shootable: true, lifts: false, rewinds: true, ...o }] });
    expect(slides({})).toBe(true);
    expect(slides(at(8.5, 8))).toBe(false);
    expect(slides(at(8.5, 8, { lifts: true, rewinds: false }))).toBe(false);
    // Beside the way, behind it, and an enemy's it hasn't seen: it slides.
    expect(slides(at(8.5, 11))).toBe(true);
    expect(slides(at(1.5, 8))).toBe(true);
    expect(slides(at(8.5, 8, { ours: false, id: 77 }))).toBe(true);
    // A Proximity Mine on the way.
    expect(slides({ prox: [{ id: 9, pos: { x: 8.5, y: 0, z: 8 }, reach: 1.5, blast: 5 }] })).toBe(false);
  });
  it('B10: two teammates deciding on one place at the same moment: one mine', () => {
    const claims = new PickupClaims();
    const o = { holding: true, heard: { x: 24, y: 0, z: 8 } };
    expect(lays({ plan: { claims } }, { ...o, slot: 4 }).plan).not.toBeNull();
    expect(lays({ plan: { claims } }, { ...o, slot: 5 }).plan).toBeNull();
    // The other side has a board of its own.
    expect(lays({ plan: { claims: new PickupClaims() } }, { ...o, slot: 6 }).plan).not.toBeNull();
    // Once the time is up (it lies there by then, on everybody's list), the place is free again.
    expect(claims.mineNear({ x: 10.5, y: 0, z: 8 }, 3, 5, 1000 + LAY_TICKS)).toBe(false);
  });
});
