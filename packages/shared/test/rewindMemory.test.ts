/**
 * The Rewind Mine, step 1: the three-second memory, the free place, and going back (sim/rewind.ts, Match.rewind;
 * docs/weapons/2026-12-24-rewind-mine-plan.md). Cases named as there and in 2026-12-22-group2-choices.md. The mine
 * itself comes later: nothing in the game calls this yet.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, BUTTON_CROUCH, CORE_BOT_PROFILES, DEFAULT_TDM_RULES, THROWABLE_DEFS, getWeapon, initPhysics, weaponCode, type MapDocument, type MapEntity } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import type { Vec3 } from '../src/math.ts';
import { STANCES } from '../src/sim/constants.ts';
import { Past, REWIND_TICKS, settle, type PastPlace } from '../src/sim/rewind.ts';
import { EAST, twoRooms } from './kit20.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const rules = { ...DEFAULT_TDM_RULES, respawnDelayTicks: 100_000, scoreLimit: 0, timeLimitSeconds: 0 };
const v = (x: number, z: number, y = 0): Vec3 => ({ x, y, z });
const at = (c: Combatant) => ({ ...c.move.pos });

/** A 40 by 16 m walled yard, its only start point in the corner. */
const yard = (entities: MapEntity[] = []): MapDocument => {
  const tiles = [];
  for (let x = 0; x < 5; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[0, 0, 0]]);
  return { ...map, entities: [...map.entities, ...entities] };
};
const put = (c: Combatant, p: Vec3, more: Partial<Combatant['move']> = {}) => (c.move = { pos: { ...p }, velY: 0, grounded: true, ...more });
const steps = (m: Match, n: number) => {
  for (let i = 0; i < n; i++) m.step();
};
/** Ticks spent standing at each of these places, one after the other. */
const stand = (m: Match, c: Combatant, ...where: [ticks: number, p: Vec3, more?: Partial<Combatant['move']>][]) => {
  for (const [n, p, more] of where)
    for (let i = 0; i < n; i++) {
      put(c, p, more);
      m.step();
      put(c, p, more);
    }
};
/** The same written straight into their memory, for what can't be stood in by hand (a wall, a floor that goes). */
const remember = (c: Combatant, ...where: [ticks: number, p: Vec3, more?: Partial<Combatant['move']>, health?: number, seated?: boolean][]) => {
  const past = (c.past ??= new Past());
  for (const [n, p, more, health, seated] of where) for (let i = 0; i < n; i++) past.write({ pos: { ...p }, velY: 0, grounded: true, ...more }, health ?? 100, !!seated);
};
let seq = 0;
const hold = (m: Match, c: Combatant, ticks: number, buttons = 0, forward = 0, yaw = 0) => {
  for (let i = 0; i < ticks; i++) {
    m.queueInputs(c.slot, [{ seq: ++seq, buttons, forward, right: 0, yaw, pitch: 0 } as never]);
    m.step();
  }
};
function people(map = yard(), opts: ConstructorParameters<typeof Match>[3] = {}) {
  const m = new Match(map, rules, 1, opts);
  m.rewinds = true;
  const [me, b, c] = ['me', 'b', 'c'].map((n) => m.addHuman(n)!) as [Combatant, Combatant, Combatant];
  steps(m, 2);
  put(b, v(30, 2));
  put(c, v(30, 6));
  return { m, me, b, c };
}
/** A box of the level put there now (`from`, `to`: corners). */
const wall = (m: Match, from: Vec3, to: Vec3) => {
  const half = { x: (to.x - from.x) / 2, y: (to.y - from.y) / 2, z: (to.z - from.z) / 2 };
  const body = m.physics.createBox({ x: from.x + half.x, y: from.y + half.y, z: from.z + half.z }, half);
  m.physics.commit();
  return body;
};
/** Each of them on a mine at their feet, all in one tick. */
const back = (m: Match, ...who: Combatant[]) => m.rewind(new Map(who.map((c) => [c, at(c)])));
const A = v(6, 6);
const B = v(12, 6);
const HERE = v(20, 6);

describe('the memory', () => {
  it('goes back to the very end of the tick 3 s ago, to the millimetre, with the health of then (R1, R3)', () => {
    const { m, me } = people();
    const spot = (i: number) => v(6 + i * 0.037, 6.123);
    const track: { p: Vec3; h: number }[] = [];
    for (let i = 0; i < 200; i++) {
      put(me, spot(i));
      me.health = i % 90 === 0 ? 40 : 30 + (i % 60);
      m.step();
      track.push({ p: at(me), h: me.health });
    }
    me.health = 100;
    const [r] = back(m, me);
    const then = track[track.length - 180]!;
    expect(r!.to).toEqual(then.p);
    expect(at(me)).toEqual(then.p);
    expect(me.health).toBe(then.h);
    m.destroy();
  });

  it('wounded since: the health comes back; healed since: it goes again; the same: only the place changes (R1, R2, R3, R5)', () => {
    for (const [then, now] of [[100, 40], [40, 100], [70, 70]] as const) {
      const { m, me } = people();
      me.health = then;
      stand(m, me, [REWIND_TICKS, A]);
      put(me, HERE);
      me.health = now;
      back(m, me);
      expect(at(me)).toEqual(A);
      expect(me.health).toBe(then);
      m.destroy();
    }
  });

  it('never kills, and never gives more than their most of today (R4, R9)', () => {
    for (const [then, most, want] of [[1, 100, 1], [0.2, 100, 1], [150, 120, 120]] as const) {
      const { m, me } = people();
      remember(me, [REWIND_TICKS, A, {}, then]);
      me.health = 100;
      me.maxHealth = most;
      back(m, me);
      expect(me.health).toBe(want);
      expect(me.alive).toBe(true);
      m.destroy();
    }
  });

  it('alive for less than 3 s: the start of this life and its health (R19)', () => {
    const { m, me } = people();
    me.past!.clear();
    remember(me, [1, A, {}, 55], [30, B, {}, 80]);
    back(m, me);
    expect(at(me)).toEqual(A);
    expect(me.health).toBe(55);
    m.destroy();
  });

  it('is only kept where the match holds the mine', () => {
    const { m, me } = people();
    m.rewinds = false;
    me.past = undefined;
    stand(m, me, [5, A]);
    expect(me.past).toBeUndefined();
    expect(back(m, me)[0]!.to).toBeNull();
    expect(at(me)).toEqual(A);
    m.rewinds = true;
    stand(m, me, [5, B]);
    expect(me.past!.ticks).toBe(5);
    m.destroy();
  });

  it('begins anew with every spawn, a living player\'s too: nobody goes back into the life before (F15)', () => {
    const { m, me } = people();
    const spawn = () => (m as unknown as { spawn(c: Combatant): void }).spawn(me);
    stand(m, me, [REWIND_TICKS, A]);
    expect(me.alive).toBe(true);
    spawn();
    expect(me.past!.ticks).toBe(0);
    put(me, HERE);
    expect(back(m, me)[0]!.to).toBeNull();
    // Killed, back within 3 s: the start of the new life.
    stand(m, me, [REWIND_TICKS, A]);
    (m as unknown as { kill(a: Combatant, b: null, w: string): void }).kill(me, null, 'core.fire');
    steps(m, 5);
    expect(back(m, me)).toEqual([]);
    spawn();
    stand(m, me, [20, B]);
    put(me, HERE);
    back(m, me);
    expect(at(me)).toEqual(B);
    m.destroy();
  });

  it('a new round empties everybody\'s', () => {
    const { m, me, b } = people();
    stand(m, me, [REWIND_TICKS, A]);
    (m as unknown as { startRound(): void }).startRound();
    expect([me, b].map((c) => c.past!.ticks)).toEqual([0, 0]);
    m.destroy();
  });

  it('goes on while a bot plays an away player\'s body, and when they are back', () => {
    const { m, me } = people();
    stand(m, me, [REWIND_TICKS, A]);
    m.setAway(me.slot, { name: 'me', key: null, why: 'afk', until: null }, CORE_BOT_PROFILES[0]!, BOT_DIFFICULTIES.normal);
    stand(m, me, [60, B]);
    m.comeBack(me.slot);
    stand(m, me, [60, B]);
    put(me, HERE);
    back(m, me);
    expect(at(me)).toEqual(A);
    m.destroy();
  });
});

describe('what stays as it is', () => {
  it('ammunition, the gun, its reload, armour, burning, yaw; what ends: speed, the fall, the float, the reel (R6, R7, R8)', () => {
    const { m, me, b } = people();
    stand(m, me, [REWIND_TICKS, A]);
    const gun = getWeapon('core.rifle');
    me.weapons.set(weaponCode(gun), { def: gun, mag: 7, reserve: 31, alt: 0 });
    me.current = weaponCode(gun);
    me.reloadTicks = 40;
    me.armor = 33;
    me.burnTicks = 90;
    me.yaw = 1.25;
    me.glider = true;
    put(me, HERE, { vx: 9, vz: -4, velY: -12, grounded: false, stamina: 0.25, rest: 12, winded: true, jd: true, lean: 3 });
    me.fallPeak = 30;
    me.padFlight = true;
    me.float = { t: 3, total: 60, height: 2 };
    me.outsideTicks = 120;
    me.reel = { by: b.slot, left: 3, ticks: 20, last: { x: 20, z: 6 } } as Combatant['reel'];
    back(m, me);
    expect(me.weapons.get(me.current)).toMatchObject({ mag: 7, reserve: 31 });
    expect([me.current, me.reloadTicks, me.armor, me.burnTicks, me.yaw, me.glider]).toEqual([weaponCode(gun), 40, 33, 90, 1.25, true]);
    expect(me.move).toEqual({ pos: A, velY: 0, grounded: true, stamina: 0.25, rest: 12, winded: true, jd: true });
    expect([me.fallPeak, me.padFlight, me.float, me.reel, me.outsideTicks]).toEqual([undefined, false, undefined, undefined, 0]);
    // Its line ends on every screen.
    expect(m.step()).toContainEqual(expect.objectContaining({ e: 'reel', s: b.slot, t: me.slot, on: 0 }));
    m.destroy();
  });

  it('no fall damage from the height left behind', () => {
    const { m, me } = people();
    stand(m, me, [REWIND_TICKS, A]);
    put(me, v(20, 6, 9), { velY: -20, grounded: false });
    me.fallPeak = 25;
    me.health = 100;
    back(m, me);
    hold(m, me, 30);
    expect(me.health).toBe(100);
    expect(me.move.pos.y).toBeCloseTo(0, 1);
    m.destroy();
  });
});

describe('the free place', () => {
  /** 60 ticks each at A, B and just here: with `block` in the way at A, back to B (its oldest free place); without it to A. */
  const blocked = (name: string, block: (m: Match, others: [Combatant, Combatant]) => void, map?: () => MapDocument, a = A, opts?: ConstructorParameters<typeof Match>[3]) =>
    it(name, () => {
      for (const on of [false, true]) {
        const { m, me, b, c } = people(map?.(), opts);
        me.past!.clear();
        remember(me, [60, a, {}, 40], [60, B, {}, 60], [60, HERE, {}, 80]);
        put(me, HERE);
        if (on) block(m, [b, c]);
        back(m, me);
        expect(at(me), on ? 'blocked' : 'control').toEqual(on ? B : a);
        // The health is that of 3 s ago, whichever place it is.
        expect(me.health).toBe(40);
        m.destroy();
      }
    });

  const deploy = (m: Match, by: Combatant, p: Vec3, weapon: string, spec: unknown) =>
    (m as unknown as { deployCover(p: unknown, at: Vec3, cover: unknown): void }).deployCover({ by, side: by.faction, owner: by.slot, weapon, spec, vel: { x: 1, y: 0, z: 0 } }, p, (spec as { cover: unknown }).cover);
  const covers = (m: Match) => (m as unknown as { covers: { pos: Vec3; half: Vec3; yaw: number }[] }).covers;
  const FOAM = getWeapon('core.barrier_foam').projectile!;
  const BAGS = THROWABLE_DEFS.sandbag.projectile!;

  blocked('foam there now (R13)', (m, [b]) => {
    b.yaw = 0;
    deploy(m, b, v(A.x, A.z + 0.35), 'core.barrier_foam', FOAM);
    expect(covers(m)).toHaveLength(1);
  });
  blocked('sandbags there now (R13)', (m, [b]) => {
    b.yaw = 0;
    deploy(m, b, v(A.x, A.z + 0.35), 'sandbag', BAGS);
    expect(covers(m)).toHaveLength(1);
  });
  blocked('another body there now (R16)', (_, [b]) => put(b, v(A.x + 0.7, A.z)));
  it('a body\'s width beside them, over them or a dead one is not in the way (R16, controls)', () => {
    for (const [p, dead, big] of [[v(A.x + 0.81, A.z), false, 1], [v(A.x, A.z, 2), false, 1], [A, true, 1], [v(A.x + 0.9, A.z), false, 1.5]] as const) {
      const { m, me, b } = people();
      me.past!.clear();
      remember(me, [60, A], [60, B]);
      put(b, p);
      b.size = big;
      b.alive = !dead;
      put(me, HERE);
      back(m, me);
      expect(at(me)).toEqual(big > 1 ? B : A);
      m.destroy();
    }
  });

  const buggy = (x: number, z: number): MapEntity => ({ id: 'car', kind: 'mount', model: 'troop_buggy', position: [x, 0, z], yaw: 0, respawnSeconds: null }) as never;
  for (const drive of ['rigid', 'classic'] as const)
    it(`a vehicle stands there now, ${drive} driving (R14, R21)`, () => {
      for (const on of [false, true]) {
        const { m, me } = people(yard([on ? buggy(A.x, A.z) : buggy(30, 10)]), { drive } as never);
        const car = (m as unknown as { mounts: { rigid?: unknown }[] }).mounts[0]!;
        expect(!!car.rigid).toBe(drive === 'rigid');
        steps(m, 60);
        me.past!.clear();
        remember(me, [60, A], [60, B]);
        put(me, HERE);
        back(m, me);
        expect(at(me)).toEqual(on ? B : A);
        m.destroy();
      }
    });

  it('a seat, a ladder, a jump, a zipline or a canopy is no place to go back to (R17, R21)', () => {
    for (const [more, seated] of [[{}, true], [{ climb: true }, false], [{ grounded: false }, false], [{ zip: 0 }, false], [{ chute: 1, grounded: false }, false]] as const) {
      const { m, me } = people();
      me.past!.clear();
      remember(me, [60, A, more as never, 40, seated], [60, B, {}, 90]);
      put(me, HERE);
      back(m, me);
      expect(at(me)).toEqual(B);
      expect(me.health).toBe(40);
      m.destroy();
    }
  });

  it('never inside a door that has shut since; behind it is allowed (R15)', () => {
    const door = (startOpen: boolean): MapEntity => ({ id: 'door_1', kind: 'door', position: [4, 0, 0], yaw: EAST, startOpen, locked: false, auto: false }) as never;
    for (const open of [true, false]) {
      const { m, me, b, c } = people(twoRooms([door(open)]));
      put(b, v(10, 2));
      put(c, v(10, -2));
      const behind = v(6.5, 0);
      me.past!.clear();
      remember(me, [60, v(4, 0)], [60, behind]);
      put(me, v(-2, 0));
      back(m, me);
      expect(at(me)).toEqual(open ? v(4, 0) : behind);
      m.destroy();
    }
  });

  it('never into the air: the floor there has gone, or the lift has left; one a hand lower still counts (R17)', () => {
    for (const [top, want] of [[2, true], [1.8, true], [1.5, false], [null, false]] as const) {
      const { m, me } = people();
      const up = v(6, 6, 2);
      if (top !== null) wall(m, v(4, 4), v(8, 8, top));
      me.past!.clear();
      remember(me, [60, up], [60, B]);
      put(me, HERE);
      back(m, me);
      expect(at(me), `floor at ${top}`).toEqual(want ? up : B);
      m.destroy();
    }
  });

  it('on a ledge\'s rim, the body\'s middle past the edge, there is ground', () => {
    const { m, me } = people();
    wall(m, v(4, 4), v(8, 8, 2));
    const rim = v(8.2, 6, 2);
    me.past!.clear();
    remember(me, [60, rim], [60, B]);
    back(m, me);
    expect(at(me)).toEqual(rim);
    m.destroy();
  });

  it('a place inside a wall is never offered (O1)', () => {
    const { m, me } = people();
    wall(m, v(4, 4), v(8, 8, 4));
    me.past!.clear();
    remember(me, [60, A], [60, B]);
    back(m, me);
    expect(at(me)).toEqual(B);
    m.destroy();
  });

  it('a place out of play is skipped, for people and bots; not worked out yet counts as in play', () => {
    for (const [answer, want] of [[false, B], [null, A], [true, A]] as const) {
      const { m, me } = people();
      (m as unknown as { standsInPlay(p: Vec3): boolean | null }).standsInPlay = (p) => (p.x === A.x ? answer : true);
      me.past!.clear();
      remember(me, [60, A], [60, B]);
      put(me, HERE);
      back(m, me);
      expect(at(me)).toEqual(want);
      m.destroy();
    }
  });

  it('put back inside by the out-of-play watch: the places outside are skipped', () => {
    const map = yard();
    map.bounds = { min: [-4, -4], max: [25, 12], style: 'invisible', height: 8 } as never;
    const { m, me } = people(map);
    stand(m, me, [REWIND_TICKS - 1, v(30, 10)], [1, B]);
    put(me, HERE);
    back(m, me);
    expect(at(me)).toEqual(B);
    // Control: the same place without the map's edge short of it.
    const open = people();
    stand(open.m, open.me, [REWIND_TICKS - 1, v(30, 10)], [1, B]);
    put(open.me, HERE);
    back(open.m, open.me);
    expect(at(open.me)).toEqual(v(30, 10));
    m.destroy();
    open.m.destroy();
  });

  it('foam all round a free place doesn\'t rule it out; somebody standing in it does (A1)', () => {
    for (const taken of [false, true]) {
      const { m, me, b } = people();
      for (const [dx, dz, yaw] of [[0, 1.1, 0], [0, -1.1, Math.PI], [1.1, 0, EAST], [-1.1, 0, -EAST]] as const) {
        b.yaw = yaw;
        deploy(m, b, v(A.x + dx + Math.sin(yaw) * 0.35, A.z + dz + Math.cos(yaw) * 0.35), 'sandbag', BAGS);
      }
      expect(covers(m)).toHaveLength(4);
      me.past!.clear();
      remember(me, [60, A], [60, B]);
      if (taken) put(b, A);
      put(me, HERE);
      back(m, me);
      expect(at(me)).toEqual(taken ? B : A);
      m.destroy();
    }
  });

  it('no free place in the 3 s: nothing at all has changed (R18, N1)', () => {
    const { m, me } = people();
    me.past!.clear();
    remember(me, [120, A, {}, 40], [60, B, { grounded: false }, 60]);
    wall(m, v(4, 4), v(8, 8, 4));
    put(me, HERE, { vx: 3, velY: 1, grounded: false });
    me.float = { t: 3, total: 60, height: 2 };
    me.fallPeak = 7;
    const before = structuredClone({ move: me.move, float: me.float, fallPeak: me.fallPeak, health: me.health, armor: me.armor });
    expect(back(m, me)).toEqual([{ c: me, from: HERE, to: null }]);
    expect({ move: me.move, float: me.float, fallPeak: me.fallPeak, health: me.health, armor: me.armor }).toEqual(before);
    m.destroy();
  });

  it('a body of another size is asked for at its own size', () => {
    const { m, me } = people();
    // A gap 1 m wide: room for a standard body, none for a giant's.
    wall(m, v(4, 4), v(5.5, 8, 4));
    wall(m, v(6.5, 4), v(8, 8, 4));
    for (const [size, want] of [[1, A], [1.4, B]] as const) {
      me.size = size;
      me.past!.clear();
      remember(me, [60, A], [60, B]);
      put(me, HERE);
      back(m, me);
      expect(at(me)).toEqual(want);
    }
    m.destroy();
  });
});

describe('low places and water (owner, 2026-12-25)', () => {
  /** A slab over A, its underside `h` m up. */
  const slab = (m: Match, h: number) => wall(m, v(3, 3, h), v(9, 9, h + 0.5));

  for (const [name, stance, h] of [['crouched (P1)', 1, 1.4], ['prone (P2)', 2, 0.95]] as const)
    it(`${name} under a low ceiling: back there in that pose, down until there is room to rise (P5)`, () => {
      const { m, me } = people();
      slab(m, h);
      me.past!.clear();
      remember(me, [60, A, { stance }], [60, B]);
      put(me, HERE);
      back(m, me);
      expect(at(me)).toEqual(A);
      expect(me.move.stance).toBe(stance);
      // No key held for a second: still down, where they were put.
      hold(m, me, 60);
      expect(me.move.stance).toBeGreaterThanOrEqual(stance === 2 ? 2 : 1);
      expect(me.move.pos.y).toBeCloseTo(0, 1);
      expect(m.physics.headroom(me.move.pos, STANCES[me.move.stance!].height)).toBe(true);
      // Out from under it: up again.
      hold(m, me, 400, 0, 1, EAST);
      expect(me.move.pos.x).toBeGreaterThan(9);
      expect(me.move.stance).toBeUndefined();
      m.destroy();
    });

  it('crouched in the open: arrives crouched, then the keys decide (P3)', () => {
    for (const key of [0, BUTTON_CROUCH]) {
      const { m, me } = people();
      me.past!.clear();
      remember(me, [60, A, { stance: 1 }]);
      put(me, HERE);
      back(m, me);
      expect(me.move.stance).toBe(1);
      hold(m, me, 20, key);
      expect(me.move.stance).toBe(key ? 1 : undefined);
      m.destroy();
    }
  });

  it('something lower over it since: too low for that pose, so the next (P4)', () => {
    for (const [h, want] of [[1.4, A], [1, B]] as const) {
      const { m, me } = people();
      slab(m, h);
      me.past!.clear();
      remember(me, [60, A, { stance: 1 }], [60, B]);
      put(me, HERE);
      back(m, me);
      expect(at(me)).toEqual(want);
      m.destroy();
    }
  });

  const pool: MapEntity = { id: 'lake', kind: 'water', position: [8, 0, 6], size: [10, 2.5, 8], liquid: 'water' } as never;
  it('swam 3 s ago in water still deep enough: back in the water, swimming (W1)', () => {
    const { m, me } = people(yard([pool]));
    const deep = v(8, 6, 1);
    me.past!.clear();
    remember(me, [60, deep, { swim: true, grounded: false }], [60, HERE]);
    put(me, HERE);
    back(m, me);
    expect(at(me)).toEqual(deep);
    hold(m, me, 5);
    expect(me.move.swim).toBe(true);
    m.destroy();
  });

  it('the water no longer deep enough there: skipped (W2)', () => {
    const { m, me } = people(yard([pool]));
    const deep = v(8, 6, 1);
    me.past!.clear();
    remember(me, [60, deep, { swim: true, grounded: false }], [60, HERE]);
    for (const l of (m as unknown as { liquids: { max: Vec3 }[] }).liquids) l.max.y = 1.5;
    put(me, B);
    back(m, me);
    expect(at(me)).toEqual(HERE);
    m.destroy();
  });
});

describe('two at once (R12, N2)', () => {
  /** Both orders of asking, and each of the two in the lower slot. */
  const orders = (run: (m: Match, one: Combatant, two: Combatant, on: (x: Combatant[]) => Combatant[]) => void) => {
    for (const swap of [false, true])
      for (const back of [false, true]) {
        const { m, me, b } = people();
        me.past!.clear();
        b.past!.clear();
        run(m, swap ? b : me, swap ? me : b, (x) => (back ? [...x].reverse() : x));
        m.destroy();
      }
  };

  it('each to their own place, though each stood in the other\'s', () => {
    orders((m, one, two, on) => {
      remember(one, [60, A, {}, 30]);
      remember(two, [60, B, {}, 70]);
      put(one, B);
      put(two, A);
      back(m, ...on([one, two]));
      expect([at(one), at(two), one.health, two.health]).toEqual([A, B, 30, 70]);
    });
  });

  it('two mines in one tick are one going back: somebody on both moves once', () => {
    const { m, me, b } = people();
    me.past!.clear();
    b.past!.clear();
    remember(me, [60, A]);
    remember(b, [60, B]);
    expect(back(m, me, b, me)).toHaveLength(2);
    expect([at(me), at(b)]).toEqual([A, B]);
    m.destroy();
  });

  it('both from one place: the older memory of it goes first, then the lower slot; the other to the next one', () => {
    orders((m, one, two, on) => {
      remember(one, [70, A], [60, B]);
      remember(two, [60, A], [60, v(16, 6)]);
      back(m, ...on([one, two]));
      expect([at(one), at(two)]).toEqual([A, v(16, 6)]);
    });
    orders((m, one, two, on) => {
      for (const c of [one, two]) remember(c, [60, A], [60, B]);
      back(m, ...on([one, two]));
      const [low, high] = one.slot < two.slot ? [one, two] : [two, one];
      expect([at(low), at(high)]).toEqual([A, B]);
    });
  });

  it('one finds nowhere: they stay, in the way of the other, who still goes back (N2)', () => {
    orders((m, one, two, on) => {
      remember(one, [60, A, { grounded: false }]);
      remember(two, [60, HERE], [60, B]);
      put(one, HERE);
      put(two, v(24, 6));
      const out = new Map(back(m, ...on([one, two])).map((r) => [r.c, r.to]));
      expect(out.get(one)).toBeNull();
      expect(out.get(two)).toEqual(B);
      expect([at(one), at(two)]).toEqual([HERE, B]);
    });
  });

  it('the dead and those in a seat are left out', () => {
    const { m, me, b } = people();
    remember(me, [60, A]);
    me.alive = false;
    b.mount = { index: 0, seat: 0 };
    expect(back(m, me, b)).toEqual([]);
    b.mount = undefined;
    m.destroy();
  });

  it('settles every crowd: nobody shares a place, and it always ends', () => {
    let n = 7;
    const rnd = (k: number) => (n = (n * 48271) % 2147483647) % k;
    for (let round = 0; round < 300; round++) {
      const crowd = Array.from({ length: 6 }, (_, slot) => {
        const past = new Past();
        for (let i = 0; i < 1 + rnd(40); i++) past.write({ pos: v(rnd(5), 0), velY: 0, grounded: rnd(4) > 0 }, 100, false);
        return { slot, past, now: rnd(5) };
      });
      const free = (c: (typeof crowd)[0], p: PastPlace, staying: ReadonlySet<(typeof crowd)[0]>, given: ReadonlyMap<(typeof crowd)[0], PastPlace>) =>
        ![...staying].some((o) => o !== c && o.now === p.x) && ![...given].some(([o, q]) => o !== c && q.x === p.x);
      const a = settle(crowd, free);
      expect(new Map([...settle([...crowd].reverse(), free)].sort((x, y) => x[0].slot - y[0].slot))).toEqual(a);
      const taken = crowd.flatMap((c) => (a.get(c) ? [a.get(c)!.x] : []));
      expect(new Set(taken).size).toBe(taken.length);
      for (const c of crowd) if (!a.get(c)) expect(taken).not.toContain(c.now);
    }
  });
});
