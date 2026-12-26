/**
 * The EMP, step 1: the rule in the match (sim/emp.ts, Match.pulse). Nothing fires one yet: these set a burst off by
 * hand. Cases named as in docs/weapons/2026-12-22-group2-choices.md (T: what is caught; E: the display) and
 * 2026-12-26-emp-plan.md (Q: the answers).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  BUTTON_FIRE, BUTTON_JUMP, BUTTON_USE, DEFAULT_DEATHMATCH_RULES, DEFAULT_RULES, DEFAULT_TDM_RULES, DEFAULT_TEAMS, FLOAT, MOUNT_DEFS, MOUNT_FLAG_ARC, MOUNT_FLAG_CHARGING, MOUNT_FLAG_OFF, CORE_BOT_PROFILES,
  THROWABLE_DEFS, TICK_RATE, initPhysics, throwableWeaponId, type GameEvent, type MapDocument, type MapEntity, type MatchRules, type PlayerInput,
} from '../src/index.ts';
import type { MountView } from '../src/bots/vehicles.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import type { Vec3 } from '../src/math.ts';
import { EMP_START, type EmpSpec } from '../src/sim/emp.ts';
import type { ProjectileSpec, ThrowableKind } from '../src/sim/weapons.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const [E, T] = DEFAULT_TEAMS;
const VEHICLE = 4 * TICK_RATE;
const TURRET = 6 * TICK_RATE;
const MINE = 4 * TICK_RATE;
const DISPLAY = 3 * TICK_RATE;
const rules: MatchRules = { ...DEFAULT_TDM_RULES, respawnDelayTicks: 100_000, scoreLimit: 0, timeLimitSeconds: 0 };
const v = (x: number, z: number, y = 0): Vec3 => ({ x, y, z });

interface Shot { id: number; owner: number; by: Combatant; side: string | null; spec: ProjectileSpec; weapon: string; pos: Vec3; vel: Vec3; ticksLeft: number; age: number; stuck?: boolean; armAt?: number; popped?: boolean }
interface Rt {
  index: number; pos: Vec3; yaw: number; speed: number; slide: number; velY: number; health: number; alive: boolean; airborne: boolean; afloat: boolean; burning: boolean; seats: (number | null)[];
  guns: ({ heat?: number; shells?: number } | null)[]; stall: number; wedged?: unknown; wreckUntil: number; respawnAt: number; aimYaw: number; arc?: { charge: number; target: number | null; lockTicks: number; vent: number }; rigid?: { tipped: number; q: { x: number; y: number; z: number; w: number }; vel: Vec3; contact: number; hull: boolean };
}
interface Inner {
  tick: number; projectiles: Shot[]; nextProjectileId: number; mounts: Rt[]; covers: { hp?: number; health?: number }[]; phase: string;
  enterMount(c: Combatant): boolean; leaveMount(c: Combatant, moving: boolean): void; mountViews(a: readonly Combatant[]): MountView[]; damageMount(m: Rt, n: number, by: Combatant | null): void; spawn(c: Combatant): void; kill(c: Combatant, by: Combatant | null, w: string): void;
  endRound(): void; startRound(): void; actors(): Combatant[]; jamUntil: Map<string, number>; uavSide(c: Combatant): string; minesFor(c: Combatant, p: readonly Shot[]): { armed: boolean }[]; minedFor(c: Combatant): ((p: Vec3) => boolean) | undefined;
}
const inner = (m: Match) => m as unknown as Inner;
const rt = (m: Match, i = 0) => inner(m).mounts[i]!;
const put = (c: Combatant, p: Vec3) => (c.move = { pos: { ...p }, velY: 0, grounded: true });

type MountOver = { yaw?: number; faction?: string | null; respawnSeconds?: number | null; y?: number; onWater?: boolean };
const mount = (model: string, x: number, z: number, more: MountOver = {}): MapEntity => {
  const { y = 0, ...rest } = more;
  return { id: `m_${model}_${x}_${z}`, kind: 'mount', model, position: [x, y, z], yaw: 0, faction: null, respawnSeconds: null, ...rest } as MapEntity;
};
const wall = (x: number, z: number, size: [number, number, number]): MapEntity => ({ id: `w_${x}_${z}`, kind: 'block', position: [x, 0, z], size, yaw: 0, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 });

/** An open yard 64 × 48 m (x -4..60, z -4..44). */
function yard(entities: MapEntity[] = []): MapDocument {
  const tiles = [];
  for (let x = 0; x < 8; x++) for (let y = 0; y < 6; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[0, 0, 0]]);
  return { ...map, entities: [...map.entities, ...entities] };
}

const spec = (more: Partial<EmpSpec> = {}): ProjectileSpec => ({ speed: 25, gravity: 0, fuseSeconds: 3, splashRadius: 0, splashDamage: 0, splashEdgeDamage: 0, selfDamageScale: 1, visual: 'plasma', emp: { ...EMP_START, ...more } }) as ProjectileSpec;

/** `me` and `mate` for one side, `foe` for the other, far from each other and from the middle of the yard. */
function play(entities: MapEntity[] = [], over: Partial<MatchRules> = {}, sides = [E!.id, E!.id, T!.id]) {
  const m = new Match(yard(entities), { ...rules, ...over }, 1);
  const [me, mate, foe] = sides.map((s, i) => m.addHuman(`p${i}`, undefined, s)!) as [Combatant, Combatant, Combatant];
  let seq = 0;
  const held = new Map<Combatant, Partial<PlayerInput>>();
  /** `n` ticks, everybody's inputs flowing (`held`: what each holds). */
  const run = (n: number, each: (t: number, ev: GameEvent[]) => void = () => {}): GameEvent[] => {
    const out: GameEvent[] = [];
    for (let i = 0; i < n; i++) {
      seq++;
      for (const c of [me, mate, foe]) if (m.actor(c.slot) === c) m.queueInputs(c.slot, [{ seq, forward: 0, right: 0, yaw: c.yaw, pitch: c.pitch, buttons: 0, ...held.get(c) }]);
      const ev = m.step();
      out.push(...ev);
      each(i, ev);
    }
    return out;
  };
  run(2);
  [me, mate, foe].forEach((c, i) => put(c, v(56, 2 + i * 6)));
  run(1);
  /** An EMP of `by`'s that bursts at `p` in the next tick. */
  const orb = (p: Vec3, by: Combatant = me, more: Partial<EmpSpec> = {}, first = false): void => {
    const s: Shot = { id: inner(m).nextProjectileId++, owner: by.slot, by, side: by.faction, spec: spec(more), weapon: 'core.laser_rifle', pos: { ...p }, vel: v(0, 0), ticksLeft: 1, age: 0 };
    if (first) inner(m).projectiles.unshift(s);
    else inner(m).projectiles.push(s);
  };
  const burst = (p: Vec3, by: Combatant = me, more: Partial<EmpSpec> = {}): GameEvent[] => {
    orb(p, by, more);
    return run(1);
  };
  const plant = (by: Combatant, p: Vec3, kind: ThrowableKind, inTicks = 0, left = 100_000): Shot => {
    const s: Shot = { id: inner(m).nextProjectileId++, owner: by.slot, by, side: by.faction, spec: THROWABLE_DEFS[kind].projectile, weapon: throwableWeaponId(kind), pos: { ...p, y: p.y + 0.06 }, vel: v(0, 0), ticksLeft: left, age: 100, stuck: true, armAt: inner(m).tick + inTicks };
    inner(m).projectiles.push(s);
    return s;
  };
  const board = (c: Combatant, i = 0): void => {
    const p = rt(m, i).pos;
    put(c, v(p.x + 1, p.z, p.y));
    expect(inner(m).enterMount(c)).toBe(true);
  };
  const flags = (i = 0) => m.snapshot([]).mt![i]![8]!;
  const off = (i = 0) => (flags(i) & MOUNT_FLAG_OFF) !== 0;
  /** The tick this player's display comes back, as told to them alone; undefined: whole. */
  const dark = (c: Combatant): number | undefined => m.privateState(c.slot)?.eu;
  return { m, me, mate, foe, run, held, orb, burst, plant, lying: (s: Shot) => inner(m).projectiles.includes(s), board, flags, off, dark };
}
const emps = (ev: GameEvent[]) => ev.filter((e): e is Extract<GameEvent, { e: 'emp' }> => e.e === 'emp');
const fired = (ev: GameEvent[], s: number) => ev.filter((e) => (e.e === 'shot' || e.e === 'arc') && e.s === s).length;

it('the starting values: vehicles 4 s, turrets 6 s, mines 4 s and then arming, the display 3 s, 5 to a body', () => {
  expect(EMP_START).toEqual({ radius: 3, vehicle: 4, turret: 6, mine: 4, display: 3, damage: 5 });
});

describe('vehicles', () => {
  it("T1: anybody's: an enemy's, a teammate's and the shooter's own all stop for 4 s, then drive on", () => {
    const p = play([mount('gun_jeep', 10, 20), mount('gun_jeep', 15, 20), mount('gun_jeep', 20, 20)]);
    [p.me, p.mate, p.foe].forEach((c, i) => {
      p.board(c, i);
      p.held.set(c, { forward: 1, yaw: 0 });
    });
    p.run(3);
    const ev = p.burst(v(15, 20, 5), p.me, { radius: 9 });
    expect(emps(ev)).toHaveLength(1);
    expect(emps(ev)[0]!.m).toHaveLength(3);
    const from = [0, 1, 2].map((i) => rt(p.m, i).pos.z);
    p.run(VEHICLE - 1, () => {
      for (const i of [0, 1, 2]) expect(p.off(i)).toBe(true);
    });
    for (const i of [0, 1, 2]) {
      expect(Math.abs(rt(p.m, i).speed)).toBeLessThan(0.05);
      expect(rt(p.m, i).pos.z - from[i]!).toBeLessThan(1);
    }
    p.run(1);
    for (const i of [0, 1, 2]) expect(p.off(i)).toBe(false);
    p.run(TICK_RATE);
    for (const i of [0, 1, 2]) expect(rt(p.m, i).speed).toBeGreaterThan(2);
  });

  it('T5: hit at 0, 2 and 4 s: off for 8 s in all, not 12, without a tick of drive in between', () => {
    const p = play([mount('gun_jeep', 15, 20)]);
    p.board(p.foe);
    p.held.set(p.foe, { forward: 1, yaw: 0 });
    let steps = 0;
    // (The tick of the first burst still drove: that much rolls out, and nothing is ever added.)
    let was = Infinity;
    const watch = () => {
      steps++;
      expect(p.off()).toBe(true);
      expect(rt(p.m).speed).toBeLessThanOrEqual(was);
      was = rt(p.m).speed;
      if (steps > 3) expect(was).toBe(0);
    };
    for (let k = 0; k < 3; k++) {
      p.burst(v(15, 20, 1.5));
      if (k < 2) p.run(2 * TICK_RATE - 1, watch);
      else p.run(VEHICLE - 1, watch);
    }
    expect(steps).toBe(2 * (2 * TICK_RATE - 1) + VEHICLE - 1);
    p.run(1);
    expect(p.off()).toBe(false);
    p.run(20);
    expect(rt(p.m).speed).toBeGreaterThan(0.5);
  });

  it('T7: hit again in the very tick its time ends: not one tick of drive; hit twice in one tick: once', () => {
    const p = play([mount('gun_jeep', 15, 20)]);
    p.board(p.foe);
    p.held.set(p.foe, { forward: 1, yaw: 0 });
    p.orb(v(15, 20, 1.5), p.me);
    p.orb(v(15, 20, 1.5), p.mate);
    p.run(VEHICLE);
    expect(p.off()).toBe(true);
    p.burst(v(15, 20, 1.5));
    expect(rt(p.m).speed).toBe(0);
    p.run(VEHICLE - 1, () => {
      expect(p.off()).toBe(true);
      expect(rt(p.m).speed).toBe(0);
    });
    p.run(1);
    expect(p.off()).toBe(false);
  });

  it('T8: a teammate can keep their own tank down, 4 s a hit', () => {
    const p = play([mount('tank', 20, 20)]);
    p.board(p.mate);
    p.held.set(p.mate, { forward: 1, yaw: 0 });
    p.run(1);
    for (let k = 0; k < 3; k++) {
      p.burst(v(20, 16, 1), p.me);
      p.run(VEHICLE - 1, () => expect(p.off()).toBe(true));
    }
    expect(Math.abs(rt(p.m).speed)).toBeLessThan(0.1);
  });

  it('T15, T16, T17: out, in and across the seats while it is off: free to, and its time is its own', () => {
    const p = play([mount('gun_jeep', 15, 20)]);
    p.board(p.foe);
    p.run(2);
    p.burst(v(15, 20, 1.5));
    p.run(60);
    p.held.set(p.foe, { buttons: BUTTON_USE });
    p.run(1);
    p.held.delete(p.foe);
    p.run(1);
    expect(p.foe.mount).toBeUndefined();
    expect(p.off()).toBe(true);
    p.board(p.me);
    p.board(p.mate);
    p.held.set(p.me, { forward: 1, yaw: 0 });
    p.run(VEHICLE - 63, () => {
      expect(p.off()).toBe(true);
      expect(rt(p.m).speed).toBe(0);
    });
    p.run(2);
    expect(p.off()).toBe(false);
    p.run(20);
    expect(rt(p.m).speed).toBeGreaterThan(0.5);
  });

  it('T17: its gun is off with it, the rounds of a burst under way too; a rider\'s own gun fires', () => {
    const p = play([mount('gun_jeep', 15, 20)]);
    p.board(p.foe);
    p.board(p.me);
    const gunSeat = MOUNT_DEFS.gun_jeep.seats.findIndex((s) => s.weapon);
    expect(rt(p.m).seats[gunSeat]).toBe(p.me.slot);
    p.held.set(p.me, { buttons: BUTTON_FIRE });
    expect(fired(p.run(60), p.me.slot)).toBeGreaterThan(2);
    p.me.burstLeft = 2;
    p.me.burstTimer = 1;
    p.burst(v(15, 20, 1.5), p.foe);
    expect(fired(p.run(VEHICLE - 1), p.me.slot)).toBe(0);
    expect(rt(p.m).guns[gunSeat]!.heat ?? 0).toBe(0);
    p.run(1);
    expect(fired(p.run(40), p.me.slot)).toBeGreaterThan(0);

    const bus = Object.values(MOUNT_DEFS).find((d) => d.kind === 'vehicle' && !d.armour?.sealed && d.seats.some((s) => s.role === 'passenger') && !d.vehicle?.fly && !d.seats.some((s) => s.weapon))!;
    const q = play([mount(bus.id, 20, 20)]);
    q.board(q.foe);
    q.board(q.me);
    expect(bus.seats[q.me.mount!.seat]!.weapon).toBeUndefined();
    q.burst(v(20, 20, 3), q.mate, { radius: 6 });
    q.held.set(q.me, { buttons: BUTTON_FIRE });
    expect(q.off()).toBe(true);
    expect(fired(q.run(60), q.me.slot)).toBeGreaterThan(0);
  });

  it('T18: in the air it gets no drive, keeps its way and comes down as today, with a crash\'s harm as today', () => {
    const drop = (hit: boolean, model = 'gun_jeep') => {
      const p = play([mount(model, 15, 6)]);
      p.board(p.foe);
      p.run(2);
      const m = rt(p.m);
      m.pos = { x: 15, y: 18, z: 6 };
      m.speed = 12;
      m.airborne = true;
      m.velY = -20;
      p.held.set(p.foe, { forward: hit ? 1 : 0, right: hit ? 1 : 0, yaw: 0 });
      if (hit) p.burst(v(15, 6, 18.5));
      else p.run(1);
      const yaw = m.yaw;
      let landed = -1;
      p.run(140, (t) => {
        if (landed < 0 && !m.airborne) landed = t;
      });
      return { landed, z: m.pos.z, turned: m.yaw - yaw, health: m.health, full: MOUNT_DEFS[model as 'gun_jeep'].health };
    };
    const plain = drop(false);
    const off = drop(true);
    expect(plain.landed).toBeGreaterThan(20);
    expect(off.landed).toBe(plain.landed);
    expect(off.turned).toBe(0);
    expect(plain.health).toBeLessThan(plain.full);
    expect(off.health).toBe(plain.health);
    expect(off.z).toBeGreaterThan(12);
  });

  it('Q5: a flyer sinks as with nobody at the controls, and climbs again afterwards', () => {
    const p = play([mount('dropship', 20, 20)]);
    p.board(p.foe);
    p.held.set(p.foe, { buttons: BUTTON_JUMP });
    p.run(180);
    const m = rt(p.m);
    const high = m.pos.y;
    expect(high).toBeGreaterThan(4);
    const climb = MOUNT_DEFS.dropship.vehicle!.fly!.climb;
    p.burst({ ...m.pos, y: high + 1 }, p.me, { radius: 6 });
    expect(p.off()).toBe(true);
    p.run(60);
    expect(m.velY).toBeCloseTo(-climb * 0.5, 3);
    expect(m.pos.y).toBeLessThan(high);
    p.run(VEHICLE - 60);
    expect(p.off()).toBe(false);
    p.run(60);
    expect(m.velY).toBeGreaterThan(0);
  });

  it('Q6: on the ground it brakes as an empty one does, and its driver cannot steer: classic, hovering, on water, rigid', () => {
    for (const [model, water] of [['gun_jeep', false], ['speeder', false], ['speeder', true], ['tank', false], ['troop_buggy', false]] as const) {
      const surface = 1.5;
      const go = (how: 'emp' | 'empty') => {
        const pool: MapEntity[] = water ? [{ id: 'lake', kind: 'water', position: [28, 0, 20], size: [62, surface, 46], liquid: 'water' }] : [];
        const p = play([...pool, mount(model, 28, 2, water ? { y: surface - FLOAT.draft, onWater: true } : {})]);
        p.board(p.foe);
        p.held.set(p.foe, { forward: 1, yaw: 0 });
        p.run(110);
        const m = rt(p.m);
        const at = { ...m.pos };
        expect(m.speed, model).toBeGreaterThan(4);
        if (how === 'emp') {
          p.held.set(p.foe, { forward: 1, right: 1, yaw: 0 });
          p.burst({ x: at.x, y: at.y + 2.5, z: at.z }, p.me, { radius: 6 });
          expect(p.off()).toBe(true);
        } else {
          p.run(1);
          inner(p.m).leaveMount(p.foe, true);
          p.held.delete(p.foe);
        }
        p.run(VEHICLE - 1);
        return { went: Math.hypot(m.pos.x - at.x, m.pos.z - at.z), speed: Math.abs(m.speed), yaw: m.yaw, wedged: m.wedged, stall: m.stall, afloat: m.afloat };
      };
      const emp = go('emp');
      const empty = go('empty');
      const name = `${model}${water ? ' on water' : ''}`;
      expect(emp.speed, name).toBeLessThan(0.1);
      expect(Math.abs(emp.went - empty.went), name).toBeLessThan(0.8);
      expect(Math.abs(emp.yaw - empty.yaw), name).toBeLessThan(0.05);
      expect(emp.wedged, name).toBeUndefined();
      expect(emp.stall, name).toBe(0);
      expect(emp.afloat, name).toBe(water);
    }
  });

  it('a rigid one drives again afterwards, and one hit and hit again never counts as wedged', () => {
    const p = play([mount('tank', 28, 6)]);
    p.board(p.foe);
    p.held.set(p.foe, { forward: 1, yaw: 0 });
    p.run(3);
    for (let k = 0; k < 4; k++) {
      p.burst(v(28, 6, 3), p.me, { radius: 6 });
      p.run(VEHICLE - 1);
      expect(rt(p.m).wedged).toBeUndefined();
    }
    const z = rt(p.m).pos.z;
    p.run(120);
    expect(rt(p.m).pos.z).toBeGreaterThan(z + 1);
  });

  it('T19: destroyed while off, the new one runs', () => {
    const p = play([mount('gun_jeep', 15, 20, { respawnSeconds: 1 })]);
    p.burst(v(15, 20, 1.5));
    expect(p.off()).toBe(true);
    inner(p.m).damageMount(rt(p.m), 1e6, null);
    expect(rt(p.m).alive).toBe(false);
    expect(p.off()).toBe(false);
    p.run(TICK_RATE + 5);
    expect(rt(p.m).alive).toBe(true);
    expect(p.off()).toBe(false);
  });

  it('T23: the one who fired leaves: the times run on', () => {
    const p = play([mount('gun_jeep', 15, 20)]);
    p.burst(v(15, 20, 1.5), p.me);
    p.m.remove(p.me.slot);
    p.run(VEHICLE - 1, () => expect(p.off()).toBe(true));
    p.run(1);
    expect(p.off()).toBe(false);
  });
});

describe('turrets', () => {
  it("T2, T22: anybody's, manned and automatic, off for 6 s; the player at one may let go", () => {
    const p = play([mount('turret_mg', 10, 20, { faction: E!.id }), mount('turret_mg', 13, 20), mount('sentry', 16, 20, { faction: E!.id }), mount('sentry', 19, 20, { faction: T!.id })]);
    const n = inner(p.m).mounts.length;
    expect(n).toBe(4);
    p.board(p.foe, 1);
    p.held.set(p.foe, { buttons: BUTTON_FIRE });
    expect(fired(p.run(30), p.foe.slot)).toBeGreaterThan(0);
    p.burst(v(14.5, 20, 2), p.me, { radius: 9 });
    let shots = 0;
    p.run(TURRET - 1, (_, ev) => {
      for (let i = 0; i < n; i++) expect(p.off(i)).toBe(true);
      shots += fired(ev, p.foe.slot);
    });
    expect(shots).toBe(0);
    p.run(1);
    for (let i = 0; i < n; i++) expect(p.off(i)).toBe(false);
    expect(fired(p.run(30), p.foe.slot)).toBeGreaterThan(0);
    p.burst(v(14.5, 20, 2), p.me, { radius: 9 });
    p.held.set(p.foe, { buttons: 0 });
    p.run(1);
    p.held.set(p.foe, { buttons: BUTTON_USE });
    p.run(1);
    expect(p.foe.mount).toBeUndefined();
  });

  it('T6: hit again after 2 and 4 s: 6 s after the last, no shot in between; an automatic one neither turns nor fires', () => {
    const auto = Object.values(MOUNT_DEFS).find((d) => d.kind === 'sentry' && !d.sentry!.arc)!;
    const p = play([mount(auto.id, 20, 20, { yaw: Math.PI / 2 })]);
    put(p.foe, v(30, 20));
    p.foe.health = 1e6;
    let seen = 0;
    p.run(120, (_, ev) => (seen += fired(ev, -1)));
    expect(seen).toBeGreaterThan(0);
    p.burst(v(20, 20, 2));
    const yaw = rt(p.m).aimYaw;
    put(p.foe, v(20, 30));
    let shots = 0;
    const count = (_: number, ev: GameEvent[]) => (shots += fired(ev, -1));
    p.run(2 * TICK_RATE - 1, count);
    p.burst(v(20, 20, 2));
    p.run(2 * TICK_RATE - 1, count);
    p.burst(v(20, 20, 2));
    p.run(TURRET - 1, (t, ev) => {
      count(t, ev);
      expect(p.off()).toBe(true);
    });
    expect(shots).toBe(0);
    expect(rt(p.m).aimYaw).toBe(yaw);
    p.run(1);
    expect(p.off()).toBe(false);
    p.run(150, count);
    expect(shots).toBeGreaterThan(0);
  });

  it('T22: an arc turret loses its wind-up and its lock at once, and winds up in full afterwards', () => {
    const p = play([mount('sentry_arc', 20, 20, { yaw: Math.PI / 2 })]);
    const arc = MOUNT_DEFS.sentry_arc.sentry!.arc!;
    const windUp = Math.round(arc.windUpSeconds * TICK_RATE);
    for (const ticks of [windUp - 10, windUp + 20]) {
      put(p.foe, v(30, 20));
      p.foe.health = 1e6;
      p.run(ticks);
      expect(p.flags() & (MOUNT_FLAG_CHARGING | MOUNT_FLAG_ARC)).toBeTruthy();
      p.burst(v(20, 20, 3));
      p.run(1);
      const health = p.foe.health;
      p.run(TURRET - 2, (_, ev) => {
        expect(p.flags() & (MOUNT_FLAG_CHARGING | MOUNT_FLAG_ARC)).toBe(0);
        expect(fired(ev, -1)).toBe(0);
      });
      expect(p.foe.health).toBe(health);
      p.run(windUp);
      expect(p.foe.health).toBe(health);
      p.run(15);
      expect(p.foe.health).toBeLessThan(health);
      put(p.foe, v(56, 40));
      p.run(400);
    }
  });

  it("Q10: a sentry somebody built is off for 6 s too, a teammate's hit or an enemy's", () => {
    for (const by of ['mate', 'foe'] as const) {
      const p = play([], { classes: true } as Partial<MatchRules>);
      const built = (p.m as unknown as { buildSentry(c: Combatant, at: Vec3, yaw: number): boolean }).buildSentry(p.me, v(20, 20), 0);
      expect(built).toBe(true);
      p.burst(v(20, 20, 2), p[by]);
      p.run(TURRET - 1);
      expect(p.off()).toBe(true);
      p.run(1);
      expect(p.off()).toBe(false);
    }
  });
});

describe('mines', () => {
  const KINDS = ['mine', 'inverter', 'rewind'] as const;
  const armTicks = (k: ThrowableKind) => Math.round(THROWABLE_DEFS[k].projectile.mine!.armSeconds * TICK_RATE);
  const went = (ev: GameEvent[]) => ev.filter((e) => e.e === 'float' || e.e === 'rewind' || e.e === 'explode').length;

  for (const kind of KINDS) {
    it(`T3, T9, T11, T14: ${kind}: off 4 s, then its full arming time; whoever stands on it sets it off then, not before`, () => {
      for (const owner of ['me', 'mate', 'foe'] as const) {
        const p = play();
        const s = p.plant(p[owner], v(20, 20), kind);
        const ev = p.burst(v(20, 20, 1));
        expect(emps(ev)[0]!.n).toEqual([s.id]);
        expect(went(ev)).toBe(0);
        const victim = owner === 'foe' ? p.me : p.foe;
        put(victim, v(20, 20));
        const wait = MINE + armTicks(kind);
        p.run(wait - 1, (_, e) => expect(went(e)).toBe(0));
        expect(p.lying(s)).toBe(true);
        expect(s.by).toBe(p[owner]);
        expect(s.side).toBe(p[owner].faction);
        const boom = p.run(1);
        expect(went(boom)).toBe(1);
        expect(p.lying(s)).toBe(false);
      }
    });

    it(`T10: ${kind}: hit again while off or arming: from the start again, it doesn't add up`, () => {
      const p = play();
      const s = p.plant(p.me, v(20, 20), kind);
      p.burst(v(20, 20, 1));
      p.run(MINE + 20);
      p.burst(v(20, 20, 1));
      put(p.foe, v(20, 20));
      p.run(MINE + armTicks(kind) - 1, (_, e) => expect(went(e)).toBe(0));
      expect(p.lying(s)).toBe(true);
      expect(went(p.run(1))).toBe(1);
    });

    it(`T12: ${kind}: its own time stands still until it is armed again`, () => {
      const p = play();
      const s = p.plant(p.me, v(20, 20), kind, 0, 12);
      p.burst(v(20, 20, 1));
      const left = s.ticksLeft;
      p.run(MINE + armTicks(kind) - 1, (_, e) => expect(went(e)).toBe(0));
      expect(p.lying(s)).toBe(true);
      expect(s.ticksLeft).toBe(left);
      p.run(left);
      expect(p.lying(s)).toBe(false);
    });

    it(`T13: ${kind}: shot while it is off, it pops`, () => {
      const p = play();
      const s = p.plant(p.me, v(20, 20), kind);
      p.burst(v(20, 20, 1));
      s.popped = true;
      expect(went(p.run(1))).toBe(1);
      expect(p.lying(s)).toBe(false);
    });
  }

  it('the bots and the choice of a start see it as not armed, until it is', () => {
    const p = play();
    const s = p.plant(p.foe, v(20, 20), 'inverter');
    const armed = () => inner(p.m).minesFor(p.me, [s])[0]!.armed;
    const covered = () => inner(p.m).minedFor(p.me)?.(v(20, 20)) ?? false;
    expect([armed(), covered()]).toEqual([true, true]);
    p.burst(v(20, 20, 1));
    p.run(MINE + armTicks('inverter') - 1, () => expect([armed(), covered()]).toEqual([false, false]));
    p.run(1);
    expect([armed(), covered()]).toEqual([true, true]);
  });

  it('one still flying is not caught; one armed in the very tick of the burst goes off, whichever flew first', () => {
    for (const first of [true, false]) {
      const p = play();
      const s = p.plant(p.me, v(20, 20), 'mine', 1);
      put(p.foe, v(20, 20));
      p.orb(v(20, 20, 1), p.me, {}, first);
      expect(went(p.run(1))).toBe(1);
      expect(p.lying(s)).toBe(false);
    }
    const p = play();
    const s = p.plant(p.me, v(20, 20, 2), 'mine');
    s.stuck = false;
    s.armAt = undefined;
    expect(emps(p.burst(v(20, 20, 2)))[0]!.n).toEqual([]);
  });
});

describe('the reach', () => {
  it('T4: just inside and just outside of 3 m, and of 6 m', () => {
    for (const radius of [3, 6]) {
      for (const [by, hit] of [[-0.1, true], [0.1, false]] as const) {
        const p = play([mount('gun_jeep', 20, 10), mount('turret_mg', 20, 30)]);
        const half = (i: number) => Math.min((inner(p.m).mounts[i] as unknown as { def: { half: number[] } }).def.half[0]!, (inner(p.m).mounts[i] as unknown as { def: { half: number[] } }).def.half[2]!);
        const y = (i: number) => (inner(p.m).mounts[i] as unknown as { def: { half: number[] } }).def.half[1]!;
        const d = radius + by;
        p.burst(v(20 + d + half(0), 10, y(0)), p.me, { radius });
        p.burst(v(20 + d + half(1), 30, y(1)), p.me, { radius });
        expect([p.off(0), p.off(1)]).toEqual([hit, hit]);
        const s = p.plant(p.me, v(40, 20), 'mine');
        expect(emps(p.burst(v(40 + d, 20, 0.06), p.me, { radius }))[0]!.n).toEqual(hit ? [s.id] : []);
        put(p.foe, v(40, 30));
        const chest = p.foe.move.pos.y + 1;
        p.burst(v(40 + (hit ? d - 0.1 : d + 0.1), 30, chest), p.me, { radius });
        expect(p.dark(p.foe) !== undefined).toBe(hit);
      }
    }
  });

  it('Q3: not through a wall: vehicle, turret, mine and player behind one keep running; beside it they do not', () => {
    for (const covered of [true, false]) {
      const p = play([mount('gun_jeep', 20, 10), mount('turret_mg', 20, 30), ...(covered ? [wall(23, 20, [0.4, 5, 40])] : [])]);
      const s = p.plant(p.me, v(21, 20), 'mine');
      put(p.foe, v(21, 22));
      const reach = { radius: 6 };
      p.burst(v(24, 10, 1), p.me, reach);
      p.burst(v(24, 30, 1), p.me, reach);
      const ev = p.burst(v(24, 20, 1), p.me, reach);
      expect([p.off(0), p.off(1), emps(ev)[0]!.n.includes(s.id), p.dark(p.foe) !== undefined]).toEqual(Array(4).fill(!covered));
    }
  });

  it('what a blast would have hurt is unhurt: a vehicle, a breakable (a real blast breaks it), bags, barrels; nothing catches fire', () => {
    const crate = { ...wall(17, 20, [1, 1, 1]), id: 'crate', behaviour: 'breakable', health: 4 } as MapEntity;
    const p = play([mount('gun_jeep', 22, 20), crate]);
    const m = p.m as unknown as { splash(...a: unknown[]): void; scenario: { splash(...a: unknown[]): void }; ignite(...a: unknown[]): void; physics: { raycastHit(a: Vec3, d: Vec3, n: number): unknown; commit(): void } };
    const standing = () => {
      m.physics.commit();
      return !!m.physics.raycastHit(v(17, 25, 0.5), v(0, -1), 6);
    };
    const health = rt(p.m).health;
    const used: string[] = [];
    const [splash, ignite] = [m.splash.bind(p.m), m.ignite.bind(p.m)];
    m.splash = () => void used.push('splash');
    m.ignite = () => void used.push('ignite');
    p.burst(v(19, 20, 1), p.me, { radius: 6 });
    p.run(30);
    expect(used).toEqual([]);
    expect(p.off()).toBe(true);
    expect(rt(p.m).health).toBe(health);
    expect(standing()).toBe(true);
    [m.splash, m.ignite] = [splash, ignite];
    m.splash(v(19, 20, 1), 6, 60, 60, p.me, 'core.frag', 1);
    p.run(3);
    expect(standing()).toBe(false);
  });

  it('the event: place, radius, the mounts and mines caught; never the players', () => {
    const p = play([mount('gun_jeep', 20, 20)]);
    const s = p.plant(p.foe, v(20, 26), 'mine');
    put(p.foe, v(23, 24));
    const [e] = emps(p.burst(v(20, 24, 1.2), p.me, { radius: 6 }));
    expect(e).toEqual({ e: 'emp', s: p.me.slot, p: [20, 1.2, 24], r: 6, m: [rt(p.m).index], n: [s.id] });
    expect(p.dark(p.foe)).toBeDefined();
  });

  it('Q9: the transport plane is not touched; a track\'s own car stops and is not sent back to the pit for standing', () => {
    const p = play([mount('gun_jeep', 20, 20)]);
    const m = inner(p.m).mounts[0]! as Rt & { ambient?: boolean; route?: unknown };
    // (A track's car: its driver asks for full throttle every tick; over 8 s of standing is "stuck", and it goes home.)
    m.ambient = true;
    const car = { mount: 0, driver: { drive: () => ({ forward: 1, right: 0 }) }, stuck: 0 };
    const track = p.m as unknown as { ambient: unknown[]; road: unknown };
    track.ambient.push(car);
    track.road = { onRoad: () => true, nearest: () => ({ dist: 0 }), width: 10 };
    p.run(40);
    expect(m.speed).toBeGreaterThan(3);
    p.burst({ ...m.pos, y: 2 });
    // It brakes as an empty one does (10 m/s² and more), not at the easier rate of a car let roll.
    let ticks = 1;
    for (let v0 = m.speed; m.speed > 0 && ticks < 200; ticks++) {
      p.run(1);
      if (m.speed > 0) expect(v0 - m.speed).toBeGreaterThan(9.9 / TICK_RATE);
      v0 = m.speed;
    }
    for (let k = 0; k < 3; k++) {
      p.run(VEHICLE - 20);
      p.burst({ ...m.pos, y: 2 });
    }
    expect(m.speed).toBe(0);
    expect(m.pos.z).toBeGreaterThan(21);
    expect(car.stuck).toBe(0);
    track.ambient.length = 0;
    m.route = {};
    const fly = p.m as unknown as { flyPlane(m: unknown): void };
    fly.flyPlane = () => {};
    m.ambient = false;
    p.run(VEHICLE);
    expect(p.off()).toBe(false);
    p.burst({ ...m.pos, y: 2 });
    expect(p.off()).toBe(false);
  });
});

describe('the display', () => {
  it('E1, E2, E6: an enemy loses it for 3 s, told to them alone; teammates and the shooter keep theirs', () => {
    const p = play();
    [p.me, p.mate, p.foe].forEach((c, i) => put(c, v(19 + i, 20)));
    const t0 = inner(p.m).tick + 1;
    p.burst(v(20, 22, 1));
    expect(p.dark(p.foe)).toBe(t0 + DISPLAY);
    expect([p.dark(p.me), p.dark(p.mate)]).toEqual([undefined, undefined]);
    p.run(DISPLAY - 1);
    expect(inner(p.m).tick).toBe(t0 + 179);
    expect(p.dark(p.foe)).toBe(t0 + DISPLAY);
    p.run(1);
    expect(p.dark(p.foe)).toBeUndefined();
    p.run(1);
    expect(p.dark(p.foe)).toBeUndefined();
  });

  it('E4, E5: again after 1 s: 4 s in all, never back in between; twice in a tick: 3 s; in the very tick it ends: no gap', () => {
    const p = play();
    put(p.foe, v(20, 20));
    p.foe.health = 1e6;
    const hit = () => p.burst(v(20, 22, 1));
    hit();
    p.run(59, () => expect(p.dark(p.foe)).toBeDefined());
    hit();
    p.run(DISPLAY - 1, () => expect(p.dark(p.foe)).toBeDefined());
    p.run(1);
    expect(p.dark(p.foe)).toBeUndefined();
    p.orb(v(20, 22, 1), p.me);
    p.orb(v(20, 22, 1), p.mate);
    p.run(DISPLAY, () => expect(p.dark(p.foe)).toBeDefined());
    hit();
    expect(p.dark(p.foe)).toBe(inner(p.m).tick + DISPLAY);
  });

  it('both ways round: whoever has the lower slot, the enemy is the one who loses it', () => {
    for (const sides of [[E!.id, E!.id, T!.id], [T!.id, T!.id, E!.id]]) {
      const p = play([], {}, sides);
      put(p.me, v(20, 20));
      put(p.foe, v(21, 20));
      p.burst(v(20.5, 22, 1), p.foe);
      expect(p.dark(p.me)).toBeDefined();
      expect(p.dark(p.foe)).toBeUndefined();
    }
  });

  it('5 to a body, by today\'s rules: enemies yes, teammates only with friendly fire, yourself as with your own blast', () => {
    for (const friendlyFire of ['off', 'on'] as const) {
      const p = play([], { friendlyFire });
      [p.me, p.mate, p.foe].forEach((c, i) => put(c, v(19 + i, 20)));
      p.burst(v(20, 22, 1));
      expect(p.foe.health).toBe(95);
      expect(p.mate.health < 100).toBe(friendlyFire === 'on');
      expect(p.dark(p.mate)).toBeUndefined();
      expect(p.me.health).toBe(95);
    }
  });

  it('T20, T21: a driver: the vehicle 4 s, an enemy\'s own display 3 s, a teammate\'s not at all; shut in a tank too, unhurt', () => {
    for (const model of ['gun_jeep', 'tank'] as const) {
      for (const who of ['foe', 'mate'] as const) {
        const p = play([mount(model, 20, 20)]);
        p.board(p[who]);
        p.run(2);
        p.burst(v(20, 20 + MOUNT_DEFS[model].half[2] + 1, 1), p.me, { radius: model === 'tank' ? 3 : 6 });
        expect(p.off()).toBe(true);
        expect(p.dark(p[who]) !== undefined, `${model} ${who}`).toBe(who === 'foe');
        if (model === 'tank') expect(p[who].health).toBe(100);
        p.run(DISPLAY);
        expect(p.dark(p[who])).toBeUndefined();
        expect(p.off()).toBe(true);
      }
    }
  });

  it('Q7: somebody under spawn protection keeps theirs; their vehicle stops all the same', () => {
    const p = play([mount('gun_jeep', 20, 20)]);
    p.board(p.foe);
    p.run(1);
    (p.foe as Combatant & { shieldUntil?: number }).shieldUntil = inner(p.m).tick + 60;
    p.burst(v(20, 23, 2), p.me, { radius: 6 });
    expect(p.dark(p.foe)).toBeUndefined();
    expect(p.foe.health).toBe(100);
    expect(p.off()).toBe(true);
    // (The same burst once it has run out: jammed.)
    p.run(60);
    p.burst(v(20, 23, 2), p.me, { radius: 6 });
    expect(p.dark(p.foe)).toBeDefined();
  });

  it('E8: it ends with the life', () => {
    const p = play();
    put(p.foe, v(20, 20));
    p.burst(v(20, 22, 1));
    inner(p.m).kill(p.foe, null, 'core.respawn');
    expect(p.dark(p.foe)).toBeUndefined();
    inner(p.m).spawn(p.foe);
    expect(p.dark(p.foe)).toBeUndefined();
  });

  it('E10: whoever gets the slot next has a whole one', () => {
    const p = play();
    put(p.foe, v(20, 20));
    p.burst(v(20, 22, 1));
    const slot = p.foe.slot;
    p.m.remove(slot);
    const next = p.m.addHuman('next', undefined, T!.id)!;
    expect(next.slot).toBe(slot);
    p.run(1);
    expect(p.dark(next)).toBeUndefined();
  });

  it('E12: with a Counter-UAV each runs its own time', () => {
    const p = play();
    put(p.foe, v(20, 20));
    const side = inner(p.m).uavSide(p.me);
    const jam = (n: number) => inner(p.m).jamUntil.set(side, inner(p.m).tick + n);
    const jm = () => p.m.privateState(p.foe.slot)?.jm;
    jam(400);
    p.burst(v(20, 22, 1));
    p.run(DISPLAY);
    expect(p.dark(p.foe)).toBeUndefined();
    expect(jm()).toBeGreaterThan(0);
    jam(30);
    p.burst(v(20, 22, 1));
    p.run(40);
    expect(jm()).toBeUndefined();
    expect(p.dark(p.foe)).toBeDefined();
  });
});

describe('T24, E9: a round over, a round begun: everything runs', () => {
  const set = (over: Partial<MatchRules> = {}) => {
    const p = play([mount('gun_jeep', 20, 20), mount('turret_mg', 23, 20)], over);
    const s = p.plant(p.me, v(21, 22), 'mine');
    put(p.foe, v(22, 24));
    p.foe.health = 1e6;
    p.burst(v(21.5, 21, 2), p.me, { radius: 6 });
    expect([p.off(0), p.off(1), p.dark(p.foe) !== undefined]).toEqual([true, true, true]);
    return { ...p, s };
  };
  it('the match\'s end and the next one\'s start', () => {
    const p = set();
    inner(p.m).endRound();
    expect(p.dark(p.foe)).toBeUndefined();
    inner(p.m).startRound();
    expect([p.off(0), p.off(1), p.dark(p.foe)]).toEqual([false, false, undefined]);
  });
  it('a round inside a match (Elimination): the mines left lying are armed too', () => {
    const p = set({ ...DEFAULT_RULES['core.elim'], respawnDelayTicks: 100_000 } as Partial<MatchRules>);
    const mode = (p.m as unknown as { mode: { nextRound(): void } }).mode;
    mode.nextRound();
    expect([p.off(0), p.off(1), p.dark(p.foe)]).toEqual([false, false, undefined]);
    expect(p.s.armAt!).toBeLessThanOrEqual(inner(p.m).tick);
  });
});

describe('a bot in what has stopped', () => {
  const ride = (model = 'gun_jeep') => {
    const m = new Match(yard([mount(model, 20, 6)]), { ...DEFAULT_DEATHMATCH_RULES, scoreLimit: 0, respawnDelayTicks: 100_000 }, 4);
    const bot = m.addBot('b', Object.values(CORE_BOT_PROFILES)[0]!)!;
    const i = inner(m);
    m.step();
    m.step();
    put(bot, v(21, 6));
    expect(i.enterMount(bot)).toBe(true);
    const brain = (m as unknown as { brains?: Map<number, { roamGoal: Vec3 | null }> }).brains?.get(bot.slot) ?? (bot as unknown as { brain?: { roamGoal: Vec3 | null } }).brain;
    const emp = () => {
      const at = i.mounts[0]!.pos;
      i.projectiles.push({ id: i.nextProjectileId++, owner: bot.slot, by: bot, side: bot.faction, spec: spec({ radius: 6, damage: 0 }), weapon: 'core.laser_rifle', pos: { x: at.x, y: at.y + 2.5, z: at.z }, vel: v(0, 0), ticksLeft: 1, age: 0 });
    };
    return { m, bot, i, brain, emp };
  };
  it('stays seated through three hits in a row, and drives on afterwards', () => {
    const { m, bot, i, emp } = ride();
    for (let t = 0; t < 40; t++) m.step();
    expect(bot.mount).toBeDefined();
    for (let k = 0; k < 3; k++) {
      emp();
      for (let t = 0; t < VEHICLE; t++) {
        m.step();
        expect(bot.mount, `hit ${k}, tick ${t}`).toBeDefined();
      }
    }
    expect(i.mounts[0]!.wedged).toBeUndefined();
    const at = { ...i.mounts[0]!.pos };
    let far = 0;
    for (let t = 0; t < 180; t++) {
      m.step();
      far = Math.max(far, Math.hypot(i.mounts[0]!.pos.x - at.x, i.mounts[0]!.pos.z - at.z));
    }
    expect(far).toBeGreaterThan(3);
  });
  it('about to get out (it has arrived) when the EMP hits: it stays until the power is back, then gets out', () => {
    const leaves = (hitAt: number) => {
      const { m, bot, emp } = ride();
      for (let t = 0; t < 600; t++) {
        if (t === hitAt) emp();
        m.step();
        if (!bot.mount) return t;
      }
      return -1;
    };
    const plain = leaves(-1);
    expect(plain).toBeGreaterThan(40);
    const hit = plain - 5;
    const late = leaves(hit);
    expect(late).toBeGreaterThanOrEqual(hit + VEHICLE);
    expect(late).toBeLessThan(hit + VEHICLE + 90);
  });
  it('a bot riding along, its driver gone: at once without the EMP, else once the power is back', () => {
    const leaves = (off: boolean) => {
      const m = new Match(yard([mount('gun_jeep', 20, 20)]), rules, 4);
      const i = inner(m);
      const driver = m.addHuman('d', undefined, E!.id)!;
      const all = [0, 1].map((k) => m.addBot(`b${k}`, Object.values(CORE_BOT_PROFILES)[0]!)!);
      const bot = all.find((c) => c.faction === E!.id)!;
      for (const c of all) if (c !== bot) m.remove(c.slot);
      m.step();
      m.step();
      for (const c of [driver, bot]) {
        put(c, v(21, 20));
        expect(i.enterMount(c)).toBe(true);
      }
      for (let t = 0; t < 70; t++) m.step();
      expect(bot.mount).toBeDefined();
      if (off) i.projectiles.push({ id: i.nextProjectileId++, owner: driver.slot, by: driver, side: driver.faction, spec: spec({ radius: 6 }), weapon: 'core.laser_rifle', pos: v(20, 20, 3), vel: v(0, 0), ticksLeft: 1, age: 0 });
      m.step();
      i.leaveMount(driver, true);
      for (let t = 0; t < 400; t++) {
        if (!bot.mount) return t;
        m.step();
      }
      return -1;
    };
    const plain = leaves(false);
    expect(plain).toBeGreaterThanOrEqual(0);
    expect(plain).toBeLessThan(120);
    const late = leaves(true);
    expect(late).toBeGreaterThanOrEqual(VEHICLE - 1);
    expect(late).toBeLessThan(VEHICLE + 120);
  });
  it('gets out when it burns', () => {
    const { m, bot, i, emp } = ride();
    for (let t = 0; t < 70; t++) m.step();
    emp();
    for (let t = 0; t < 10; t++) m.step();
    expect(bot.mount).toBeDefined();
    i.mounts[0]!.burning = true;
    for (let t = 0; t < 90 && bot.mount; t++) m.step();
    expect(bot.mount).toBeUndefined();
  });
  it('one on its side or roof is not told as merely stopped: the usual rules hold', () => {
    const { m, i, emp } = ride('troop_buggy');
    emp();
    m.step();
    const seen = () => i.mountViews(i.actors())[0]!.stopped;
    expect(seen()).toBe(true);
    const r = i.mounts[0]!.rigid!;
    r.q = { x: 0, y: 0, z: 1, w: 0 };
    r.vel = v(0, 0);
    r.contact = 0;
    r.hull = true;
    expect(seen()).toBeUndefined();
  });
});

it("whoever sits in what is stopped is told its last tick off, to predict it by; nobody else, and nothing once it runs", () => {
  const p = play([mount('gun_jeep', 15, 20)]);
  p.board(p.foe);
  const told = (c: Combatant) => p.m.privateState(c.slot)?.eo;
  expect(told(p.foe)).toBeUndefined();
  p.burst(v(15, 20, 1.5));
  const last = p.m.tick + VEHICLE;
  expect(told(p.foe)).toBe(last);
  expect(told(p.me)).toBeUndefined();
  p.run(VEHICLE - 1);
  expect(p.m.tick).toBe(last - 1);
  expect(told(p.foe)).toBe(last);
  p.run(1);
  expect(told(p.foe)).toBeUndefined();
});

it('before the first tick nothing is off, for a snapshot or for a bot that looks at it', () => {
  const m = new Match(yard([mount('gun_jeep', 15, 20), mount('turret_mg', 25, 20)]), rules, 1);
  const c = m.addHuman('p', undefined, E!.id)!;
  expect(m.tick).toBe(0);
  expect(m.snapshot([]).mt!.map((x) => x[8]! & MOUNT_FLAG_OFF)).toEqual([0, 0]);
  expect(inner(m).mountViews(inner(m).actors()).map((x) => !!x.stopped)).toEqual([false, false]);
  expect([m.privateState(c.slot)?.eo, m.privateState(c.slot)?.eu]).toEqual([undefined, undefined]);
});
