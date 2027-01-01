/**
 * PROTECTED-RULE (owner, 27 Dec 2026): while a player is under spawn protection an enemy's hit neither shoves them nor
 * freezes, slows, burns or poisons them, whether it struck them or went off beside them. Everything else is as it was.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_ALT, BUTTON_FIRE, DEFAULT_TDM_RULES, DEFAULT_TEAMS, TICK_RATE, getWeapon, initPhysics, weaponCode, type MapEntity, type MatchRules } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { FROST_SOLID_HITS } from '../src/sim/frost.ts';
import type { Vec3 } from '../src/math.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const [A, B] = DEFAULT_TEAMS;
const mount = (model: string, x: number, z: number): MapEntity => ({ id: `m_${model}`, kind: 'mount', model, position: [x, 0, z], yaw: 0, faction: null, respawnSeconds: null }) as unknown as MapEntity;

/** One of each side in an open yard; `by` faces +x, `hit` stands `apart` m in front. */
function scene(o: { rules?: Partial<MatchRules>; entities?: MapEntity[]; apart?: number; mate?: boolean } = {}) {
  const tiles = [];
  for (let x = 0; x < 6; x++) for (let y = 0; y < 5; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[0, 0, 0]]);
  const m = new Match({ ...map, entities: [...map.entities, ...(o.entities ?? [])] }, { ...DEFAULT_TDM_RULES, respawnDelayTicks: 100_000, scoreLimit: 0, timeLimitSeconds: 0, ...o.rules }, 1);
  const i = m as Any;
  const by = m.addHuman('by', undefined, A!.id)!;
  const hit = m.addHuman('hit', undefined, o.mate ? A!.id : B!.id)!;
  let seq = 0;
  const step = (buttons = 0, pitch = 0) => {
    seq++;
    m.queueInputs(by.slot, [{ seq, forward: 0, right: 0, yaw: Math.PI / 2, pitch, buttons }]);
    m.queueInputs(hit.slot, [{ seq, forward: 0, right: 0, yaw: -Math.PI / 2, pitch: 0, buttons: 0 }]);
    hit.health = by.health = 100;
    return m.step();
  };
  for (let t = 0; t < 3; t++) step();
  const put = (c: Combatant, x: number) => void (c.move = { pos: { x, y: 0, z: 16 }, velY: 0, grounded: true });
  put(by, 8);
  put(hit, 8 + (o.apart ?? 4));
  by.shieldUntil = hit.shieldUntil = 0;
  const arm = (id: string) => {
    const def = getWeapon(id);
    by.weapons.clear();
    by.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: def.alt?.ammo ?? 9 } as Any);
    by.current = weaponCode(def);
  };
  const protect = (seconds = 60) => void (hit.shieldUntil = m.tick + Math.round(seconds * TICK_RATE));
  return { m, i, by, hit, step, arm, protect, put };
}
type Scene = ReturnType<typeof scene>;
const states = (c: Combatant) => ({ burn: c.burnTicks > 0, poison: c.poisonTicks > 0, slow: c.slowTicks > 0, frozen: c.frozenTicks > 0 || c.ice !== undefined, chill: c.chill > 0 });
const none = { burn: false, poison: false, slow: false, frozen: false, chill: false };
/** Pulls the trigger for up to `ticks`; what came of it: how fast `hit` was moved at most, and which states they had. */
function fire(s: Scene, ticks: number, button = BUTTON_FIRE, held = false) {
  let moved = 0;
  const had = { ...none };
  for (let t = 0; t < ticks; t++) {
    s.step(held ? (t < 40 ? button : 0) : t % 20 < 2 ? button : 0, -0.05);
    moved = Math.max(moved, Math.hypot(s.hit.move.vx ?? 0, s.hit.move.vz ?? 0), s.hit.move.velY);
    for (const [k, v] of Object.entries(states(s.hit))) if (v) had[k as keyof typeof had] = true;
  }
  return { moved, had, slowed: s.hit.impact };
}
const p = (x: number, y = 0.3): Vec3 => ({ x, y, z: 16 });

/** Every way an enemy's hit shoves: the shove comes without protection (so the case is one), and not with it. */
const SHOVES: [string, number, (s: Scene) => number][] = [
  ['a rifle round (its stopping power)', 4, (s) => (s.arm('core.rifle'), fire(s, 40).moved)],
  ["a hand cannon's round", 4, (s) => (s.arm('core.hand_cannon'), fire(s, 40).moved)],
  ["a railgun's round", 4, (s) => (s.arm('core.railgun'), fire(s, 60, BUTTON_FIRE, true).moved)],
  ['a baseball bat', 1.2, (s) => (s.arm('core.baseball_bat'), fire(s, 40).moved)],
  ['a kick', 1.2, (s) => { s.step(); s.i.strike(s.by, 'kick', s.m.tick); return Math.hypot(s.hit.move.vx ?? 0, s.hit.move.vz ?? 0); }],
  ['a blast beside them', 4, (s) => { s.i.splash(p(11), 5, 60, 20, s.by, 'core.disc_launcher', 1, 10); return Math.hypot(s.hit.move.vx ?? 0, s.hit.move.vz ?? 0); }],
  ['the Repulsion Cannon', 4, (s) => { s.arm('core.repulsion'); s.i.coneBlast(s.by, getWeapon('core.repulsion'), getWeapon('core.repulsion').cone, s.i.eyeOf(s.by), { x: 1, y: 0, z: 0 }); return Math.hypot(s.hit.move.vx ?? 0, s.hit.move.vz ?? 0); }],
  ["Disc Arena's disc", 4, (s) => { const spec = getWeapon('core.arena_disc').projectile!; s.hit.spawnedAt = -10_000; s.i.discHit(s.hit, { spec, owner: s.by.slot, by: s.by, side: s.by.faction, weapon: 'core.arena_disc', age: 1 }, { x: 1, y: 0, z: 0 }); return Math.hypot(s.hit.move.vx ?? 0, s.hit.move.vz ?? 0); }],
  ['an enemy in Overdrive running into them', 0.6, (s) => { s.by.power.overdrive = 600; s.i.overdriveBump(s.by); return Math.max(s.hit.move.vx ?? 0, s.hit.move.velY); }],
];
type State = keyof typeof none;
const STATES: [string, State, number, (s: Scene) => typeof none][] = [
  ['the Frost-Bore', 'chill', 12, (s) => (s.arm('core.frost_bore'), fire(s, 40).had)],
  ['the Goo Gun', 'slow', 4, (s) => (s.arm('core.goo_gun'), fire(s, 60).had)],
  ['the Hornet', 'poison', 4, (s) => (s.arm('core.hornet'), fire(s, 60).had)],
  ['the Flare Gun', 'burn', 4, (s) => (s.arm('core.flare_gun'), fire(s, 60).had)],
  ["the Freeze Ray's blast", 'frozen', 4, (s) => (s.arm('core.freeze_ray'), fire(s, 60, BUTTON_ALT).had)],
  ...(['fire', 'toxic', 'goo'] as const).map((kind): [string, State, number, (s: Scene) => typeof none] => [`a pool (${kind})`, ({ fire: 'burn', toxic: 'poison', goo: 'slow' } as const)[kind], 4, (s) => {
    s.i.zones.push({ kind, pos: { x: 12, y: 0, z: 16 }, radius: 3, start: s.m.tick, endTick: s.m.tick + 600, owner: s.by.slot, by: s.by, side: s.by.faction, weapon: 'core.goo_gun' });
    return fire(s, 5, 0).had;
  }]),
  ['a blast that chills', 'chill', 4, (s) => { s.i.splash(p(11), 5, 10, 5, s.by, 'core.freeze_ray', 1, 0, { kind: 'chill', seconds: 2, amount: 0.3 }); return states(s.hit); }],
];

describe("under spawn protection an enemy's hit", () => {
  for (const [what, apart, shove] of SHOVES) it(`does not shove: ${what}`, () => {
    expect(shove(scene({ apart })), 'without protection').toBeGreaterThan(0.2);
    const s = scene({ apart });
    s.protect();
    expect(shove(s)).toBe(0);
    expect(s.hit.move.pos.x).toBeCloseTo(8 + apart, 3);
    // (Nor does it slow their step: stopping power does both.)
    expect(s.hit.impact).toEqual(scene().hit.impact);
  });
  for (const [what, state, apart, put] of STATES) it(`puts nothing on them: ${what}`, () => {
    expect(put(scene({ apart }))[state], 'without protection').toBe(true);
    const s = scene({ apart });
    s.protect();
    expect(put(s)).toEqual(none);
    // Nothing comes later either, when it has run out.
    s.hit.shieldUntil = 0;
    s.i.zones.length = 0;
    s.i.projectiles.length = 0;
    expect(fire(s, 30, 0).had).toEqual(none);
  });
});

describe('run over', () => {
  /** An enemy's jeep, `driver` at its wheel, on top of them at speed. */
  const ram = (on: boolean, driver: 'enemy' | 'nobody') => {
    const s = scene({ entities: [mount('gun_jeep', 20, 16)] });
    const jeep = s.i.mounts[0];
    if (driver === 'enemy') {
      s.by.move = { pos: { x: 21, y: 0, z: 16 }, velY: 0, grounded: true };
      expect(s.i.enterMount(s.by)).toBe(true);
    }
    s.hit.move = { pos: { x: jeep.pos.x, y: jeep.pos.y, z: jeep.pos.z + 2 }, velY: 0, grounded: true };
    jeep.speed = 12;
    if (on) s.protect();
    s.i.runOver(jeep, driver === 'enemy' ? s.by : null);
    return { v: Math.hypot(s.hit.move.vx ?? 0, s.hit.move.vz ?? 0), up: s.hit.move.velY, health: s.hit.health };
  };
  it("by an enemy: thrown and hurt without protection, neither with it", () => {
    expect(ram(false, 'enemy').v).toBeGreaterThan(3);
    expect(ram(false, 'enemy').health).toBeLessThan(100);
    expect(ram(true, 'enemy')).toEqual({ v: 0, up: 0, health: 100 });
  });
  it('by a vehicle with nobody at the wheel: as before', () => {
    expect(ram(true, 'nobody')).toEqual(ram(false, 'nobody'));
    expect(ram(true, 'nobody').v).toBeGreaterThan(3);
  });
});

describe('an enemy in Overdrive against them', () => {
  it('no bump is told or credited, and the first touch after protection bumps', () => {
    const s = scene({ apart: 0.6 });
    s.by.power.overdrive = 600;
    s.protect();
    s.i.pendingEvents.length = 0;
    s.i.overdriveBump(s.by);
    expect(s.i.pendingEvents).toEqual([]);
    expect(s.hit.knockedBy ?? null).toBeNull();
    s.hit.shieldUntil = 0;
    s.i.overdriveBump(s.by);
    expect(s.i.pendingEvents.some((e: Any) => e.e === 'knock')).toBe(true);
  });
});

describe('when it starts and ends', () => {
  const chill = (s: Scene, amount = 0.3) => s.i.applyStatus(s.hit, { kind: 'chill', seconds: 2, amount }, s.by, 'core.freeze_ray');
  it('chill gathered over several hits: what fell under protection counts for nothing, before and after do', () => {
    const s = scene();
    chill(s);
    expect(s.hit.chill).toBeCloseTo(0.3);
    s.protect();
    for (let k = 0; k < 9; k++) chill(s);
    expect(s.hit.chill).toBeCloseTo(0.3);
    expect(s.hit.frozenTicks).toBe(0);
    s.hit.shieldUntil = 0;
    chill(s);
    expect(s.hit.chill).toBeCloseTo(0.6);
  });
  it('a Frost-Bore\'s blast half under protection: only the shards that came after count towards freezing solid', () => {
    const shards = (s: Scene, n: number) => { for (let k = 0; k < n; k++) s.i.applyStatus(s.hit, { kind: 'chill', seconds: 2, amount: 0.01, solid: true }, s.by, 'core.frost_bore', 7); };
    const plain = scene();
    shards(plain, FROST_SOLID_HITS - 1);
    expect(plain.hit.frozenTicks).toBe(0);
    shards(plain, 1);
    expect(plain.hit.frozenTicks).toBeGreaterThan(0);
    const s = scene();
    s.protect();
    shards(s, FROST_SOLID_HITS * 2);
    s.hit.shieldUntil = 0;
    shards(s, FROST_SOLID_HITS - 1);
    expect(s.hit.frozenTicks).toBe(0);
    shards(s, 1);
    expect(s.hit.frozenTicks).toBeGreaterThan(0);
  });
  it('what they had before it stays, and still wears off', () => {
    const s = scene();
    s.i.applyStatus(s.hit, { kind: 'slow', seconds: 1 }, s.by, 'core.goo_gun');
    s.protect();
    s.i.applyStatus(s.hit, { kind: 'slow', seconds: 9 }, s.by, 'core.goo_gun');
    expect(s.hit.slowTicks).toBe(TICK_RATE);
    for (let t = 0; t <= TICK_RATE; t++) s.step();
    expect(s.hit.slowTicks).toBe(0);
  });
  it('the tick it ends: damage, shove and state all get through together, and none the tick before', () => {
    for (const left of [1, 0]) {
      const s = scene();
      s.hit.shieldUntil = s.m.tick + left;
      const was = s.hit.health;
      s.i.splash(p(11), 5, 40, 20, s.by, 'core.flare_gun', 1, 8, { kind: 'burn', seconds: 3 });
      expect([s.hit.health < was, (s.hit.move.vx ?? 0) > 0, s.hit.burnTicks > 0], `${left} left`).toEqual(left ? [false, false, false] : [true, true, true]);
    }
  });
});

describe('unchanged', () => {
  it('their own blast still throws them, and burns them (rocket jump)', () => {
    const s = scene();
    s.protect();
    s.i.splash(p(12), 5, 40, 20, s.hit, 'core.blast_rockets', 0.5, 10, { kind: 'burn', seconds: 2 });
    expect(s.hit.move.velY).toBeGreaterThan(2);
    expect(s.hit.burnTicks).toBeGreaterThan(0);
  });
  it('the surroundings still do: a blast, a pool and a shove that are nobody\'s', () => {
    const s = scene();
    s.protect();
    s.i.splash(p(11), 5, 5, 5, null, 'core.barrel', 1, 10, { kind: 'burn', seconds: 2 });
    expect(s.hit.move.vx).toBeGreaterThan(1);
    expect(s.hit.burnTicks).toBeGreaterThan(0);
  });
  it("a teammate's blast throws them as it did, protected or not", () => {
    const thrown = [false, true].map((on) => {
      const s = scene({ mate: true });
      if (on) s.protect();
      s.i.splash(p(11), 5, 40, 20, s.by, 'core.disc_launcher', 1, 10);
      return s.hit.move.vx;
    });
    expect(thrown[0]).toBeGreaterThan(1);
    expect(thrown[1]).toBe(thrown[0]);
  });
  it("a pool whose maker has left the match is still an enemy's", () => {
    for (const on of [false, true]) {
      const s = scene();
      if (on) s.protect();
      s.i.zones.push({ kind: 'fire', pos: { x: 12, y: 0, z: 16 }, radius: 3, start: s.m.tick, endTick: s.m.tick + 600, owner: s.by.slot, by: s.by, side: s.by.faction, weapon: 'core.flare_gun' });
      s.m.remove(s.by.slot);
      for (let t = 0; t < 5; t++) s.m.step();
      expect(states(s.hit).burn).toBe(!on);
    }
  });
  it('the crew of a turret and of an open vehicle: nothing put on them under protection, as before without', () => {
    for (const model of ['turret_mg', 'gun_jeep']) for (const on of [false, true]) {
      const s = scene({ entities: [mount(model, 14, 16)] });
      const at = s.i.mounts[0].pos;
      s.hit.move = { pos: { x: at.x + 1, y: at.y, z: at.z }, velY: 0, grounded: true };
      expect(s.i.enterMount(s.hit)).toBe(true);
      if (on) s.protect();
      for (const kind of ['burn', 'poison', 'slow'] as const) s.i.applyStatus(s.hit, { kind, seconds: 3 }, s.by, 'core.flare_gun');
      expect([s.hit.burnTicks > 0, s.hit.poisonTicks > 0, s.hit.slowTicks > 0], `${model}, ${on ? 'protected' : 'not'}`).toEqual([!on, !on, !on]);
      expect(s.hit.mount).toBeDefined();
    }
  });
  it('protection lasts as long as it did under hits, and an attack ends it: the next hit shoves', () => {
    const s = scene();
    s.protect(2);
    const until = s.hit.shieldUntil;
    s.i.splash(p(11), 5, 40, 20, s.by, 'core.disc_launcher', 1, 10);
    expect(s.hit.shieldUntil).toBe(until);
    s.m.queueInputs(s.hit.slot, [{ seq: 5000, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: BUTTON_FIRE }]);
    s.m.step();
    expect(s.hit.shieldUntil).toBe(0);
    s.i.splash(p(11), 5, 40, 20, s.by, 'core.disc_launcher', 1, 10);
    expect(s.hit.move.vx).toBeGreaterThan(1);
  });
});
