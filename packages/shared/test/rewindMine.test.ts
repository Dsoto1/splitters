/**
 * The Rewind Mine, step 3: the mine itself (content/throwables.json `rewind`, Match.stepProjectiles and sendBack). What
 * going back does to somebody is in rewindMemory.test.ts and rewindObjectives.test.ts. Cases named as in
 * docs/weapons/2026-12-22-group2-choices.md and 2026-12-24-rewind-mine-plan.md (S and Z: what is on you, in you or yours).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_FIRE, BUTTON_THROW, handoffKey, parseCheckpoint, type MatchCheckpoint, DEFAULT_TDM_RULES, DEFAULT_TEAMS, THROWABLES, THROWABLE_DEFS, WEAPON_SET_DEFS, getItem, getWeapon, initPhysics, lookAngles, throwableWeaponId, weaponCode, type GameEvent, type MapEntity, type MatchRules } from '../src/index.ts';
import { BotFiller, Match, initNavigation, type Combatant } from '../src/match.ts';
import type { Vec3 } from '../src/math.ts';
import { PLAYER } from '../src/sim/constants.ts';
import { Past, REWIND_TICKS } from '../src/sim/rewind.ts';
import type { ProjectileSpec, ThrowableKind } from '../src/sim/weapons.ts';
import { setThrowablePool, setThrowables } from '../src/sim/weaponSets.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

type Shot = { id: number; owner: number; by: Combatant; side: string | null; spec: ProjectileSpec; weapon: string; pos: Vec3; vel: Vec3; ticksLeft: number; age: number; stuck?: boolean; armAt?: number; popped?: boolean; stuckTo?: Combatant; stuckOffset?: Vec3 };
type Inner = { projectiles: Shot[]; nextProjectileId: number; pickups: { item: unknown; pool?: unknown[] }[] };
const inner = (m: Match) => m as unknown as Inner;
type RewindEvent = Extract<GameEvent, { e: 'rewind' }>;

const rules: MatchRules = { ...DEFAULT_TDM_RULES, respawnDelayTicks: 100_000, scoreLimit: 0, timeLimitSeconds: 0 };
const [E, T] = DEFAULT_TEAMS;
const REWIND = THROWABLE_DEFS.rewind;
const v = (x: number, z: number, y = 0): Vec3 => ({ x, y, z });
const at = (c: Combatant) => ({ ...c.move.pos });
const A = v(6, 6);
const HERE = v(20, 6);

const yard = (entities: MapEntity[] = []) => {
  const tiles = [];
  for (let x = 0; x < 5; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[0, 0, 0]]);
  return { ...map, entities: [...map.entities, ...entities] };
};
const pickup = (item: string): MapEntity => ({ id: 'p1', kind: 'pickup', item, position: [34, 0, 14] }) as MapEntity;
const put = (c: Combatant, p: Vec3, more: Partial<Combatant['move']> = {}) => (c.move = { pos: { ...p }, velY: 0, grounded: true, ...more });
const run = (m: Match, n: number): GameEvent[] => {
  const out: GameEvent[] = [];
  for (let i = 0; i < n; i++) out.push(...m.step());
  return out;
};
const rewinds = (ev: GameEvent[]) => ev.filter((e): e is RewindEvent => e.e === 'rewind');
const remember = (c: Combatant, p: Vec3, health = 100, ticks = REWIND_TICKS) => {
  c.past = new Past();
  for (let i = 0; i < ticks; i++) c.past.write({ pos: { ...p }, velY: 0, grounded: true }, health, false);
};

/** `me` and `mate` for Embers, `foe` for Tide, everybody apart; each remembers 3 s at their own place along z 2. */
function people(match: Partial<MatchRules> = {}, map = yard()) {
  const m = new Match(map, { ...rules, ...match }, 1);
  const [me, mate, foe] = [E!, E!, T!].map((t, i) => m.addHuman(`p${i}`, undefined, t.id)!) as [Combatant, Combatant, Combatant];
  run(m, 2);
  m.rewinds = true;
  const was = new Map<Combatant, Vec3>();
  [me, mate, foe].forEach((c, i) => {
    const p = v(4 + i * 4, 2);
    was.set(c, p);
    put(c, v(30, 2 + i * 4));
    remember(c, p);
  });
  /** A mine of `by`'s lying at `p`, armed `inTicks` steps from now. */
  const plant = (by: Combatant, p: Vec3, inTicks = 0, kind: ThrowableKind = 'rewind'): Shot => {
    const shot: Shot = { id: inner(m).nextProjectileId++, owner: by.slot, by, side: by.faction, spec: THROWABLE_DEFS[kind].projectile, weapon: throwableWeaponId(kind), pos: { ...p, y: p.y + 0.02 }, vel: v(0, 0), ticksLeft: 5400, age: 100, stuck: true, armAt: m.tick + inTicks };
    inner(m).projectiles.push(shot);
    return shot;
  };
  const lying = (s: Shot) => inner(m).projectiles.includes(s);
  /** `me` throws at their feet, a little ahead. */
  let seq = 0;
  const act = (c: Combatant, more: object, ticks = 1): GameEvent[] => {
    const out: GameEvent[] = [];
    for (let i = 0; i < ticks; i++) {
      m.queueInputs(c.slot, [{ seq: ++seq, buttons: 0, forward: 0, right: 0, yaw: 0, pitch: 0, ...more } as never]);
      out.push(...m.step());
    }
    return out;
  };
  return { m, me, mate, foe, was, plant, lying, act };
}

describe('laid by hand', () => {
  it('thrown it lies where it lands, arms 1 s later, and takes one of the two', () => {
    const { m, me, act } = people();
    put(me, HERE);
    me.throwable = { kind: 'rewind', count: 2 };
    act(me, { pitch: -0.6, buttons: BUTTON_THROW });
    let landed = 0;
    for (let i = 0; i < 90 && !landed; i++) {
      act(me, { pitch: -0.6 });
      if (inner(m).projectiles[0]?.stuck) landed = m.tick;
    }
    const mine = inner(m).projectiles[0]!;
    expect(landed).toBeGreaterThan(0);
    expect(me.throwable).toEqual({ kind: 'rewind', count: 1 });
    expect(mine.pos.y).toBeLessThan(0.2);
    expect(mine.armAt! - landed).toBeGreaterThanOrEqual(59);
    expect(mine.armAt! - landed).toBeLessThanOrEqual(60);
    m.destroy();
  });

  it('does nothing while it arms, and goes off in the very tick it is armed, under somebody standing on it', () => {
    const { m, me, foe, was, plant, lying } = people();
    const mine = plant(me, HERE, 60);
    put(foe, HERE);
    for (let i = 0; i < 59; i++) {
      put(foe, HERE);
      expect(rewinds(m.step())).toEqual([]);
      remember(foe, was.get(foe)!);
    }
    expect(lying(mine)).toBe(true);
    put(foe, HERE);
    const ev = [...m.step(), ...m.step()];
    expect(rewinds(ev)).toHaveLength(1);
    expect(at(foe)).toEqual(was.get(foe));
    expect(lying(mine)).toBe(false);
    m.destroy();
  });

  it('two each: the third takes up that person\'s oldest without a word; everybody else\'s stay', () => {
    const { m, me, mate, plant, lying, act } = people();
    const theirs = [plant(mate, v(10, 12)), plant(mate, v(12, 12))];
    const other = plant(me, v(18, 12), 0, 'inverter');
    const mine = [plant(me, v(14, 12)), plant(me, v(16, 12))];
    put(me, HERE);
    me.throwable = { kind: 'rewind', count: 1 };
    const ev = act(me, { pitch: -0.6, buttons: BUTTON_THROW });
    // In the air it counts for nothing yet.
    expect(mine.map(lying)).toEqual([true, true]);
    ev.push(...act(me, { pitch: -0.6 }, 60));
    expect(mine.map(lying)).toEqual([false, true]);
    expect([...theirs, other].map(lying)).toEqual([true, true, true]);
    expect(inner(m).projectiles.filter((p) => p.by === me && p.spec.rewind)).toHaveLength(2);
    expect(rewinds(ev)).toEqual([]);
    m.destroy();
  });

  it('one still in the air counts for nothing: only what is down', () => {
    const { m, me, plant, lying, act } = people();
    const mine = plant(me, v(14, 12));
    put(me, HERE);
    Object.assign(plant(me, v(4, 14, 40)), { stuck: false, armAt: undefined });
    me.throwable = { kind: 'rewind', count: 1 };
    act(me, { pitch: -0.6, buttons: BUTTON_THROW });
    act(me, { pitch: -0.6 }, 45);
    expect(inner(m).projectiles.map((p) => !!p.stuck).sort()).toEqual([false, true, true]);
    expect(lying(mine)).toBe(true);
    m.destroy();
  });

  it('is not one of the armed mines that hurt', () => {
    const { m, me, plant } = people();
    plant(me, HERE);
    const hurting = plant(me, v(10, 12), 0, 'mine');
    expect((m as unknown as { armedMines(): { pos: Vec3 }[] }).armedMines().map((x) => x.pos)).toEqual([hurting.pos]);
    m.destroy();
  });

  it('lies for 90 s, then it is gone', () => {
    const { m, me, plant, lying } = people();
    const mine = plant(me, HERE);
    mine.ticksLeft = 3;
    run(m, 2);
    expect(lying(mine)).toBe(true);
    expect(rewinds(run(m, 1))).toEqual([]);
    expect(lying(mine)).toBe(false);
    m.destroy();
  });
});

describe('stepped on', () => {
  it('its layer, a teammate and an enemy all go back by the same rule, friendly fire on or off (R11)', () => {
    for (const friendlyFire of ['on', 'off'] as const)
      for (const who of ['me', 'mate', 'foe'] as const) {
        const s = people({ friendlyFire } as Partial<MatchRules>);
        const c = s[who];
        const mine = s.plant(s.me, HERE);
        put(c, HERE);
        c.health = 35;
        const [e, ...more] = rewinds(run(s.m, 1));
        expect(more).toEqual([]);
        const to = s.was.get(c)!;
        expect(e).toEqual({ e: 'rewind', s: s.me.slot, p: [20, 0.02, 6], t: [[c.slot, [20, expect.closeTo(0, 1), 6], [to.x, to.y, to.z]]] });
        expect(at(c)).toEqual(to);
        expect(c.health).toBe(100);
        expect(s.lying(mine)).toBe(false);
        s.m.destroy();
      }
  });

  it('within 1.5 m across, from a little under it to the knees; not from the floor above or below', () => {
    for (const [dx, dy, off] of [[1.45, 0, true], [1.55, 0, false], [0, 0.8, true], [0, 1.2, false], [0, -1, false]] as const) {
      const { m, me, foe, plant } = people();
      plant(me, v(HERE.x, HERE.z, -dy + 1));
      // (Asked of the rule itself, with nobody falling: the floor is at 0, so both are lifted by 1 m, held up by a box.)
      const half = v(2, 2, 0.5);
      m.physics.createBox({ x: HERE.x, y: 0.5, z: HERE.z }, half);
      m.physics.commit();
      put(foe, v(HERE.x + dx, HERE.z, 1));
      expect(rewinds(run(m, 1)).length, `${dx} m off, ${dy} m up`).toBe(off ? 1 : 0);
      m.destroy();
    }
  });

  it('not somebody dead, in a vehicle, in ice or on a zipline (R20)', () => {
    const cases: [string, (c: Combatant) => void][] = [
      ['dead', (c) => (c.alive = false)],
      ['in a vehicle', (c) => (c.mount = { id: 99 } as never)],
      ['in ice', (c) => (c.ice = 1)],
      ['on a zipline', (c) => (c.move.zip = 0)],
    ];
    for (const [name, set] of cases) {
      const { m, me, foe, plant, lying } = people();
      const mine = plant(me, HERE);
      put(foe, HERE);
      set(foe);
      (m as unknown as { stepProjectiles(): void }).stepProjectiles();
      expect(lying(mine), name).toBe(true);
      expect(at(foe), name).toEqual(HERE);
    }
  });

  it('two on it in one tick: each to their own place, one event, whatever the slots (R12)', () => {
    const { m, me, mate, foe, was, plant } = people();
    plant(mate, HERE);
    put(foe, v(20.5, 6));
    put(me, v(19.5, 6));
    const ev = rewinds(run(m, 1));
    expect(ev).toHaveLength(1);
    expect(ev[0]!.t.map((t) => t[0]).sort()).toEqual([me.slot, foe.slot].sort());
    expect([at(me), at(foe)]).toEqual([was.get(me), was.get(foe)]);
    m.destroy();
  });

  it('two mines under one person: both are used up, they go back once, and only the first says so', () => {
    const { m, me, foe, was, plant, lying } = people();
    const mines = [plant(me, HERE), plant(me, v(20.4, 6))];
    put(foe, v(20.2, 6));
    const ev = rewinds(run(m, 1));
    expect(mines.map(lying)).toEqual([false, false]);
    expect(ev.map((e) => e.t.length)).toEqual([1, 0]);
    expect(ev.every((e) => e.none === undefined && e.pop === undefined)).toBe(true);
    expect(at(foe)).toEqual(was.get(foe));
    m.destroy();
  });

  it('no free place in the 3 s: used up, the event says for whom, nothing else changes (R18)', () => {
    const { m, me, foe, was, plant, lying } = people();
    const mine = plant(me, HERE);
    const p = was.get(foe)!;
    m.physics.createBox({ x: p.x, y: 1, z: p.z }, { x: 1.5, y: 1, z: 1.5 });
    m.physics.commit();
    put(foe, HERE);
    foe.health = 35;
    const [e] = rewinds(run(m, 1));
    expect(e).toMatchObject({ t: [], none: [foe.slot] });
    expect(lying(mine)).toBe(false);
    expect([at(foe).x, at(foe).z, foe.health]).toEqual([HERE.x, HERE.z, 35]);
    m.destroy();
  });

  it('its layer has left and somebody new has the slot: it still works, and names nobody', () => {
    const { m, me, foe, was, plant } = people();
    plant(me, HERE);
    m.remove(me.slot);
    m.addHuman('new', undefined, E!.id);
    put(foe, HERE);
    expect(rewinds(run(m, 1))).toEqual([expect.objectContaining({ s: -1, t: [expect.anything()] })]);
    expect(at(foe)).toEqual(was.get(foe));
    m.destroy();
  });

  it('dying soon after, the kill and the assist are who hurt them, as without it (R10)', () => {
    const { m, me, mate, foe, plant } = people();
    const hurt = (c: Combatant, by: Combatant, d: number) => (m as unknown as { damage(c: Combatant, d: number, by: Combatant, w: string): void }).damage(c, d, by, 'core.pistol');
    hurt(foe, mate, 60);
    plant(me, HERE);
    put(foe, HERE);
    run(m, 1);
    expect(foe.health).toBe(100);
    hurt(foe, me, 100);
    const kill = run(m, 1).find((e) => e.e === 'kill');
    expect(kill).toMatchObject({ killer: me.slot, victim: foe.slot });
    expect(mate.assists).toBe(1);
    m.destroy();
  });

  it('back into a fire: it burns them there like anyone (R22)', () => {
    const { m, me, foe, was, plant } = people();
    const zone = (m as unknown as { addZone?: (...a: unknown[]) => void; zones: object[] }).zones;
    const p = was.get(foe)!;
    zone.push({ kind: 'fire', pos: { ...p }, radius: 2, owner: me.slot, by: me, side: me.faction, endTick: m.tick + 600 });
    plant(me, HERE);
    put(foe, HERE);
    run(m, 1);
    expect(at(foe)).toEqual(p);
    run(m, 60);
    expect(foe.health).toBeLessThan(100);
    m.destroy();
  });
});

describe('shot', () => {
  it('one hit breaks it, armed or not yet, and nobody goes anywhere', () => {
    for (const inTicks of [0, 600]) {
      const { m, me, foe, plant, lying, act } = people();
      const mine = plant(foe, HERE, inTicks);
      put(me, v(14, 6));
      const a = lookAngles({ x: 14, y: PLAYER.eyeHeight, z: 6 }, { x: 20, y: 0.12, z: 6 });
      act(me, { yaw: a.yaw, pitch: a.pitch }, 40);
      const ev = act(me, { yaw: a.yaw, pitch: a.pitch, buttons: BUTTON_FIRE }, 6);
      expect(lying(mine), `armed in ${inTicks}`).toBe(false);
      expect(rewinds(ev)).toEqual([{ e: 'rewind', s: foe.slot, p: [20, 0.02, 6], t: [], pop: 1 }]);
      expect(ev.some((e) => e.e === 'explode')).toBe(false);
      m.destroy();
    }
  });

  it('broken in the tick somebody stands on it: it breaks, they stay', () => {
    const { m, me, foe, plant } = people();
    plant(me, HERE).popped = true;
    put(foe, HERE);
    expect(rewinds(run(m, 1))).toEqual([expect.objectContaining({ pop: 1, t: [] })]);
    expect(at(foe).x).toBe(HERE.x);
    m.destroy();
  });
});

describe('what is on you, in you or yours', () => {
  const stick = (s: ReturnType<typeof people>, on: Combatant, by: Combatant, spec: ProjectileSpec, weapon: string, ticksLeft: number): Shot => {
    const shot: Shot = { id: inner(s.m).nextProjectileId++, owner: by.slot, by, side: by.faction, spec, weapon, pos: { ...on.move.pos, y: 1 }, vel: v(0, 0), ticksLeft, age: 100, stuckTo: on, stuckOffset: v(0.2, 0, 1) };
    inner(s.m).projectiles.push(shot);
    return shot;
  };

  it('a sticky grenade and a flare go with you, and the blast hurts the health you came back with (S1, S2, S4)', () => {
    for (const [spec, weapon] of [[THROWABLE_DEFS.sticky.projectile, throwableWeaponId('sticky')], [getWeapon('core.flare_gun').projectile!, 'core.flare_gun']] as const) {
      const s = people();
      put(s.foe, HERE);
      s.foe.health = 10;
      const stuck = stick(s, s.foe, s.me, spec, weapon, 20);
      s.plant(s.me, HERE);
      run(s.m, 2);
      const to = s.was.get(s.foe)!;
      expect(at(s.foe)).toEqual(to);
      expect(Math.hypot(stuck.pos.x - to.x, stuck.pos.z - to.z), weapon).toBeLessThan(0.5);
      s.m.destroy();
    }
  });

  it('a grenade on you whose fuse ends in that tick goes off where you stood, thrown before the mine or after (S3)', () => {
    for (const first of ['grenade', 'mine']) {
      const s = people();
      put(s.foe, HERE);
      put(s.mate, v(4, 12));
      const grenade = () => stick(s, s.foe, s.me, THROWABLE_DEFS.sticky.projectile, throwableWeaponId('sticky'), 1);
      if (first === 'grenade') grenade();
      s.plant(s.me, HERE);
      if (first === 'mine') grenade();
      s.foe.health = s.foe.maxHealth = 1000;
      const ev = run(s.m, 1);
      const boom = ev.find((e) => e.e === 'explode');
      expect(boom && 'p' in boom && boom.p, first).toEqual([expect.closeTo(20.2, 0), expect.anything(), expect.closeTo(6, 0)]);
      expect(at(s.foe), first).toEqual(s.was.get(s.foe));
      s.m.destroy();
    }
  });

  it('killed by a blast in that same tick: dead where they stood, the mine used up, nobody brought back', () => {
    for (const first of ['grenade', 'mine']) {
      const s = people();
      put(s.foe, HERE);
      s.foe.health = 5;
      const grenade = () => stick(s, s.foe, s.me, THROWABLE_DEFS.sticky.projectile, throwableWeaponId('sticky'), 1);
      if (first === 'grenade') grenade();
      const mine = s.plant(s.me, HERE);
      if (first === 'mine') grenade();
      const ev = run(s.m, 1);
      expect(s.foe.alive, first).toBe(false);
      expect(at(s.foe).x, first).toBeCloseTo(HERE.x, 0);
      expect(ev.filter((e) => e.e === 'kill'), first).toHaveLength(1);
      // (With the grenade first they are dead before the mine is looked at: it lies on for the next one.)
      expect(s.lying(mine), first).toBe(first === 'grenade');
      expect(rewinds(ev).flatMap((e) => [...e.t, ...(e.none ?? [])]), first).toEqual([]);
      s.m.destroy();
    }
  });

  it('reeled in by a harpoon: the line breaks, and everybody hears it (S6)', () => {
    const { m, me, foe, was, plant } = people();
    put(foe, HERE);
    foe.reel = { by: me.slot, left: 3, ticks: 20, last: { x: 20, z: 6 } } as Combatant['reel'];
    plant(me, HERE);
    const ev = run(m, 2);
    expect(foe.reel).toBeUndefined();
    expect(at(foe)).toEqual(was.get(foe));
    expect(ev).toContainEqual(expect.objectContaining({ e: 'reel', s: me.slot, t: foe.slot, on: 0 }));
    m.destroy();
  });

  it('a mine of yours stays where it is when you are sent back (S5)', () => {
    const { m, me, foe, plant, lying } = people();
    const other = plant(me, v(12, 12));
    plant(foe, HERE);
    put(me, HERE);
    run(m, 3);
    expect(lying(other)).toBe(true);
    expect(other.pos).toEqual({ x: 12, y: 0.02, z: 12 });
    m.destroy();
  });

  it('a spear you threw stays where it lies, your hands empty; back beside it you pick it up again (Z1, Z3)', () => {
    const def = getWeapon('core.spear');
    for (const near of [false, true]) {
      const s = people();
      const spear = s.plant(s.me, near ? v(4.6, 2) : v(30, 14));
      Object.assign(spear, { spec: { ...def.projectile!, retrievable: true }, weapon: def.id });
      s.me.weapons.set(weaponCode(def), { def, mag: 0, reserve: 0 } as never);
      s.plant(s.foe, HERE);
      put(s.me, HERE);
      run(s.m, 1);
      const left = () => s.me.weapons.get(weaponCode(def));
      expect(s.lying(spear)).toBe(true);
      expect(left()!.mag + left()!.reserve).toBe(0);
      run(s.m, 3);
      expect(s.lying(spear), near ? 'beside it' : 'far off').toBe(!near);
      expect(left()!.mag + left()!.reserve).toBe(near ? 1 : 0);
      s.m.destroy();
    }
  });
});

describe('the match keeps the memory only where the mine can turn up', () => {
  const start = (map = yard(), more: Partial<MatchRules> = {}) => {
    const m = new Match(map, { ...rules, ...more }, 1);
    const me = m.addHuman('me')!;
    run(m, 3);
    return { m, me };
  };

  it('no mine about: nobody\'s past is kept', () => {
    const { m, me } = start(yard([pickup('core.grenades')]));
    expect([m.rewinds, me.past]).toEqual([false, undefined]);
    m.destroy();
  });

  it('a pickup that gives it: from the first tick, also when the pickups are dealt again', () => {
    const { m, me } = start(yard([pickup('core.rewind_mines')]));
    expect(m.rewinds).toBe(true);
    expect(me.past).toBeDefined();
    m.destroy();
    const b = start(yard([pickup('core.grenades')]));
    inner(b.m).pickups[0]!.item = getItem('core.rewind_mines');
    (b.m as unknown as { repool(): void }).repool();
    expect(b.m.rewinds).toBe(true);
    b.m.destroy();
  });

  it('somebody holding one, however they came by it: from that tick on', () => {
    const { m, me } = start();
    me.throwable = { kind: 'rewind', count: 1 };
    run(m, 1);
    expect(m.rewinds).toBe(true);
    me.throwable = null;
    run(m, 5);
    // It may be in the air or on the floor by now.
    expect(m.rewinds).toBe(true);
    m.destroy();
  });

  it('picked up: two of them in the throwing hand', () => {
    const { m, me } = start(yard([pickup('core.rewind_mines')]));
    put(me, v(34, 14));
    m.queueInputs(me.slot, [{ seq: 1, buttons: 0, forward: 0, right: 0, yaw: 0, pitch: 0 } as never]);
    run(m, 2);
    expect(me.throwable).toEqual({ kind: 'rewind', count: 2 });
    m.destroy();
  });
});

describe('not dealt out yet', () => {
  it('no weapon set, random pickup or theme gives it', () => {
    const item = getItem('core.rewind_mines')!;
    expect(item.rolls).toBe(false);
    for (const set of Object.values(WEAPON_SET_DEFS)) {
      expect(setThrowables(set) ?? [], set.id).not.toContain('rewind');
      expect(setThrowablePool(set) ?? [], set.id).not.toContain(item);
    }
  });

  it('is what the owner approved: 1 s to arm, 1.5 m, two each, 3 s back, one hit, no blast', () => {
    expect(REWIND).toMatchObject({ max: 2, projectile: { mine: { armSeconds: 1, triggerRadius: 1.5 }, rewind: { seconds: 3, each: 2 }, shootable: true, splashDamage: 0, splashRadius: 0 } });
    expect(THROWABLES.indexOf('rewind')).toBe(15);
    expect(REWIND.projectile.rewind!.seconds * 60).toBe(REWIND_TICKS);
  });
});

describe('F19: another machine takes the match over', () => {
  it('who holds the mine still has it, a lying one is gone, and nobody goes back to a place from before', () => {
    const { m, me, foe, plant } = people();
    me.throwable = { kind: 'rewind', count: 2 };
    plant(me, v(10, 10), 9999);
    put(foe, A);
    run(m, REWIND_TICKS + 5);
    const players = m.checkpointPlayers((c) => handoffKey(`pk:p_somebody${c.slot}`), me.slot);
    const cp = parseCheckpoint(JSON.stringify({ v: 1, map: m.map.metadata.id, rules: m.rules, phase: m.phase, timeLeft: m.timeLeftSeconds(), fill: 3, skill: 'normal', players, banned: [] } satisfies MatchCheckpoint))!;
    m.destroy();
    const next = new Match(yard(), { ...cp.rules }, 7);
    const heir = new BotFiller(next).restore(cp, cp.fill, { name: me.name })!;
    expect(heir.throwable).toEqual({ kind: 'rewind', count: 2 });
    expect(inner(next).projectiles).toEqual([]);
    const armed = (p: Vec3): Shot => {
      const shot: Shot = { id: inner(next).nextProjectileId++, owner: heir.slot, by: heir, side: heir.faction, spec: REWIND.projectile, weapon: throwableWeaponId('rewind'), pos: { ...p, y: p.y + 0.02 }, vel: v(0, 0), ticksLeft: 5400, age: 100, stuck: true, armAt: next.tick };
      inner(next).projectiles.push(shot);
      return shot;
    };
    // The first moments of the new host: no memory reaches back 3 s, but one from here on does (oldest first).
    const here = at(heir);
    armed(here);
    const first = rewinds(next.step());
    expect(first).toHaveLength(1);
    expect(first[0]!.t).toEqual([]);
    expect(first[0]!.none).toEqual([heir.slot]);
    expect(at(heir).x).toBeCloseTo(here.x, 3);
    expect(next.rewinds).toBe(true);
    // (The bots standing in for the other two would shoot them.)
    for (const c of next.combatants()) if (c !== heir) next.remove(c.slot);
    for (let i = 0; i < REWIND_TICKS + 2; i++) {
      put(heir, i < 5 ? HERE : A);
      next.step();
    }
    armed(A);
    const later = rewinds(next.step());
    expect(later[0]!.t.map(([s, , to]) => [s, Math.round(to[0]), Math.round(to[2])])).toEqual([[heir.slot, HERE.x, HERE.z]]);
    next.destroy();
  });
});
