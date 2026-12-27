/**
 * Bots and the EMP Pulse Disruptor (docs/BOTS.md, "The EMP"): fired at an enemy vehicle or turret and at a bunch of
 * enemies, never so that it catches itself or its own side; a normal gun otherwise; and out of a dead turret.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_TDM_RULES, DEFAULT_TEAMS, TICK_RATE, getWeapon, initPhysics, weaponCode, type GameEvent, type MapDocument, type MapEntity } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import type { Vec3 } from '../src/math.ts';
import { EmpUse, empCharge, empWorth, ownNearest, quitsDeadGun, wayClear, type EmpView } from '../src/bots/empUse.ts';
import type { CombatantView } from '../src/bots/brain.ts';
import type { MountView } from '../src/bots/vehicles.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const [E, T] = DEFAULT_TEAMS;
const EMP = getWeapon('core.emp');
const v = (x: number, z: number, y = 0): Vec3 => ({ x, y, z });
const mount = (model: string, x: number, z: number, more: Record<string, unknown> = {}): MapEntity =>
  ({ id: `m_${model}_${x}_${z}`, kind: 'mount', model, position: [x, 0, z], yaw: 0, faction: null, respawnSeconds: null, ...more }) as unknown as MapEntity;

/** An open yard 64 × 48 m (x -4..60, z -4..44). */
function yard(entities: MapEntity[] = []): MapDocument {
  const tiles = [];
  for (let x = 0; x < 8; x++) for (let y = 0; y < 6; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[0, 0, 0]]);
  return { ...map, entities: [...map.entities, ...entities] };
}
const arm = (c: Combatant, ...ids: string[]) => {
  c.weapons.clear();
  for (const id of ids) {
    const def = getWeapon(id);
    c.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: 0 } as Any);
  }
  c.current = weaponCode(getWeapon(ids[0]!));
};
const put = (c: Combatant, p: Vec3, yaw = 0) => {
  c.move = { pos: { ...p }, velY: 0, grounded: true };
  c.yaw = yaw;
};

/** A bot at (4, 20) facing +x with a rifle and an EMP; `foes` people of the other side stand (or sit) where they are put. */
function scene(o: { seed?: number; entities?: MapEntity[]; foes?: Vec3[]; mates?: Vec3[]; hard?: boolean; guns?: string[] } = {}) {
  const m = new Match(yard(o.entities), { ...DEFAULT_TDM_RULES, respawnDelayTicks: 100_000, scoreLimit: 0, timeLimitSeconds: 0 }, o.seed ?? 1);
  const i = m as Any;
  const foes = (o.foes ?? []).map((_, k) => m.addHuman(`f${k}`, undefined, T!.id)!);
  const mates = (o.mates ?? []).map((_, k) => m.addHuman(`m${k}`, undefined, E!.id)!);
  const bot = m.addBot('b', { ...CORE_BOT_PROFILES[3]!, accuracy: 80, tacticalAwareness: 95, reactionSpeed: 70, tags: [] }, BOT_DIFFICULTIES[o.hard === false ? 'easy' : 'hard'], false, { team: E!.id })!;
  let seq = 0;
  const all = [...foes, ...mates];
  const held = new Map<Combatant, Any>();
  const run = (n: number, until?: (ev: GameEvent[]) => boolean): GameEvent[] => {
    const out: GameEvent[] = [];
    for (let t = 0; t < n; t++) {
      seq++;
      for (const c of all) m.queueInputs(c.slot, [{ seq, forward: 0, right: 0, yaw: c.yaw, pitch: 0, buttons: 0, ...held.get(c) }]);
      for (const c of all) c.health = 100;
      bot.health = 100;
      const ev = m.step();
      out.push(...ev);
      if (until?.(ev)) break;
    }
    return out;
  };
  run(2);
  foes.forEach((c, k) => put(c, o.foes![k]!));
  mates.forEach((c, k) => put(c, o.mates![k]!));
  put(bot, v(4, 20), Math.PI / 2);
  (bot.bot as Any).yaw = Math.PI / 2;
  arm(bot, ...(o.guns ?? ['core.rifle', 'core.emp']));
  const board = (c: Combatant, k = 0): void => {
    const p = i.mounts[k].pos;
    put(c, v(p.x + 1, p.z, p.y));
    expect(i.enterMount(c)).toBe(true);
  };
  return { m, i, bot, foes, mates, run, held, board };
}
const bursts = (ev: GameEvent[]) => ev.filter((e): e is Extract<GameEvent, { e: 'emp' }> => e.e === 'emp');
const orbs = (s: ReturnType<typeof scene>, n: number) => {
  let out = 0;
  let last = 3;
  const e = [...s.bot.weapons.values()].find((w) => w.def.id === 'core.emp')!;
  const ev = s.run(n, () => {
    if (e.mag < last) out++;
    last = e.mag;
    return false;
  });
  return { out, ev };
};

describe('what it fires at', () => {
  it("an enemy's jeep: it draws the EMP, stops the jeep, and has its rifle out again after", () => {
    const s = scene({ entities: [mount('gun_jeep', 30, 20)], foes: [v(50, 40)] });
    s.board(s.foes[0]!);
    const ev = s.run(TICK_RATE * 8, (e) => bursts(e).length > 0);
    expect(bursts(ev)).toHaveLength(1);
    expect(bursts(ev)[0]!.m).toEqual([s.i.mounts[0].index]);
    s.run(TICK_RATE * 2);
    expect(s.bot.current).toBe(weaponCode(getWeapon('core.rifle')));
  });
  it('a turret with an enemy on it', () => {
    const s = scene({ entities: [mount('turret_mg', 30, 20, { yaw: -Math.PI / 2 })], foes: [v(50, 40)] });
    s.board(s.foes[0]!);
    const ev = s.run(TICK_RATE * 8, (e) => bursts(e).length > 0);
    expect(bursts(ev)[0]?.m).toEqual([s.i.mounts[0].index]);
  });
  it('three enemies in a bunch, once', () => {
    const s = scene({ foes: [v(26, 20), v(27.5, 21.5), v(27.5, 18.5)] });
    const { ev } = orbs(s, TICK_RATE * 9);
    expect(bursts(ev)).toHaveLength(1);
  });
  it('one enemy on foot: the rifle, all the time', () => {
    const s = scene({ foes: [v(26, 20)] });
    for (let t = 0; t < TICK_RATE * 6; t++) {
      s.run(1);
      expect(s.bot.current).toBe(weaponCode(getWeapon('core.rifle')));
    }
    expect((s.bot.weapons.get(weaponCode(EMP)) as Any).mag).toBe(3);
  });
  it("a jeep that stands stopped isn't fired at again until its power is nearly back", () => {
    const s = scene({ entities: [mount('gun_jeep', 30, 20)], foes: [v(50, 40)] });
    s.board(s.foes[0]!);
    const at: number[] = [];
    // (Kept where it sees the driver over the jeep's side.)
    for (let t = 0; t < TICK_RATE * 14; t++) {
      put(s.bot, v(6, 20), s.bot.yaw);
      if (bursts(s.run(1)).length) at.push(t);
    }
    expect(at.length).toBeGreaterThan(1);
    for (let k = 1; k < at.length; k++) expect(at[k]! - at[k - 1]!).toBeGreaterThan(TICK_RATE * 3);
  });
});

describe('never on its own', () => {
  it("the plane that brings everybody in: an EMP does nothing to it, so it isn't worth one", () => {
    const s = scene({ entities: [mount('gun_jeep', 30, 20)], foes: [v(50, 40)] });
    s.board(s.foes[0]!);
    const foe: CombatantView = { slot: s.foes[0]!.slot, pos: s.i.mounts[0].pos, alive: true, mounted: true } as Any;
    const worth = () => {
      const m: MountView = s.i.mountViews([])[0];
      return empWorth({ tick: 0, self: { slot: s.bot.slot, pos: v(4, 20) } as Any, others: [foe], mounts: [m], physics: null as Any }, v(4, 20, 1.6), EMP, foe, m, () => true, false);
    };
    expect(worth()?.why).toBe('vehicle');
    s.i.mounts[0].route = { points: [] };
    expect(worth()).toBeNull();
  });
  it("riding along with it in hand: its rifle, never the EMP from its own side's vehicle", () => {
    const s = scene({ entities: [mount('troop_buggy', 10, 20, { yaw: Math.PI / 2 })], mates: [v(50, 40)], foes: [v(32, 20)] });
    s.board(s.mates[0]!);
    arm(s.bot, 'core.emp', 'core.rifle');
    s.board(s.bot);
    expect(s.i.mounts[0].def.seats[s.bot.mount!.seat].role).toBe('passenger');
    const { out, ev } = orbs(s, TICK_RATE * 5);
    expect(out).toBe(0);
    expect(s.bot.mount, 'still aboard').toBeDefined();
    expect(ev.some((e) => e.e === 'shot' && e.s === s.bot.slot && e.w === 'core.rifle')).toBe(true);
  });
  it('a teammate at the wheel beside it: a shorter charge spares them, or no shot at all', () => {
    for (const x of [26, 25, 24]) {
      const s = scene({ entities: [mount('gun_jeep', 30, 20), mount('gun_jeep', x, 20 + (x === 26 ? 2.5 : 4))], foes: [v(50, 40)], mates: [v(50, 4)] });
      s.board(s.foes[0]!, 0);
      s.board(s.mates[0]!, 1);
      const ev = s.run(TICK_RATE * 9);
      for (const b of bursts(ev)) expect(b.m, `teammate's jeep at ${x}`).not.toContain(s.i.mounts[1].index);
    }
  });
  it('an enemy vehicle right in front of it: it is never in its own burst', () => {
    for (const x of [8, 11, 14]) {
      const s = scene({ entities: [mount('gun_jeep', x, 20)], foes: [v(50, 40)] });
      s.board(s.foes[0]!);
      const ev = s.run(TICK_RATE * 9, (e) => {
        for (const b of bursts(e)) expect(Math.hypot(b.p[0] - s.bot.move.pos.x, b.p[1] - 1.1 - s.bot.move.pos.y, b.p[2] - s.bot.move.pos.z), `jeep at ${x}`).toBeGreaterThan(b.r);
        return false;
      });
      expect(ev.length).toBeGreaterThan(0);
    }
  });
  it("its own side's vehicle driving across the line of fire: it waits till the way is clear", () => {
    // (The mate's jeep stands between, or comes across; the enemy's far enough behind it that a burst there spares both.)
    const jeep = (pos: Vec3, by: number, more: Partial<MountView> = {}): MountView => ({ index: by, kind: 'vehicle', pos, yaw: 0, alive: true, half: [1.2, 0.7, 2.1], seats: [{ role: 'driver', free: false, by }], ...more }) as Any;
    const c = (slot: number, pos: Vec3): CombatantView => ({ slot, pos, alive: true, health: 100, armor: 0 }) as Any;
    const view = (mate: MountView): EmpView => ({ tick: 0, self: c(1, v(0, 0)), others: [], allies: [c(1, v(0, 0)), c(2, mate.pos)], mounts: [mate], physics: null as Any });
    const eye = { x: 0, y: 1.6, z: 0 };
    const at = v(24, 0, 0.1);
    const speed = EMP.projectile!.speed;
    expect(wayClear(view(jeep(v(10, 0), 2)), eye, at, speed), 'in between').toBe(false);
    expect(wayClear(view(jeep(v(10, 12), 2)), eye, at, speed), 'beside it, standing').toBe(true);
    // Crossing at x 10, there when the orb is; and one that will long be past.
    const t = 10 / speed;
    expect(wayClear(view(jeep(v(10, -12 * t), 2, { speed: 12 })), eye, at, speed), 'crossing').toBe(false);
    expect(wayClear(view(jeep(v(10, 12 * t), 2, { speed: 12, reversing: true })), eye, at, speed), 'backing across').toBe(false);
    expect(wayClear(view(jeep(v(10, 6), 2, { speed: 12 })), eye, at, speed), 'driving off').toBe(true);
    expect(wayClear(view(jeep(v(10, 0), 9)), eye, at, speed), "an enemy's in between").toBe(true);
    // In a match: a mate's jeep a few metres to the side, always just about to cross, or standing there.
    const fired = (crossing: boolean) => {
      const m = scene({ entities: [mount('gun_jeep', 30, 20), mount('gun_jeep', 17, 14)], foes: [v(50, 40)], mates: [v(50, 4)] });
      m.board(m.foes[0]!, 0);
      m.board(m.mates[0]!, 1);
      const views = m.i.mountViews.bind(m.i);
      m.i.mountViews = (...args: Any[]) => views(...args).map((x: MountView) => (x.index === m.i.mounts[1].index ? { ...x, yaw: 0, speed: crossing ? 6 / (11 / speed) : 0 } : x));
      let n = 0;
      // (It would climb in beside its mate; and it is kept where it sees the driver over the jeep's side.)
      (m.bot.bot as Any).nextMountTick = Infinity;
      for (let t = 0; t < TICK_RATE * 9; t++) {
        put(m.bot, v(6, 20), m.bot.yaw);
        n += bursts(m.run(1)).length;
      }
      return n;
    };
    expect(fired(false)).toBeGreaterThan(0);
    expect(fired(true)).toBe(0);
  });
  it("stepping out from behind a corner: not before there is room beside the line, its next step would put the corner in it", () => {
    // (Seen in a match: the line from where it decided was free, the orb left from 10 cm further on and burst 1.4 m ahead of it.)
    const jeep = { index: 0, kind: 'vehicle', pos: v(26, 0), yaw: 0, alive: true, half: [1.2, 0.7, 2.1], seats: [{ role: 'driver', free: false, by: 9 }] } as Any as MountView;
    const me = { slot: 1, pos: v(0, 0), alive: true } as Any as CombatantView;
    const foe = { slot: 9, pos: v(26, 0), alive: true, mounted: true } as Any as CombatantView;
    const eye = { x: 0, y: 1.6, z: 0 };
    /** Lets go within 3 s, with a wall across at x 1.4 that ends `room` m beside the line? */
    const fires = (room: number): boolean => {
      const raycastHit = (o: Vec3, d: Vec3, max: number) => {
        const t = (1.4 - o.x) / d.x;
        return t >= 0 && t <= max && Math.sign(room) * (o.z + d.z * t) > Math.abs(room) ? { dist: t, handle: 1 } : null;
      };
      const use = new EmpUse(1);
      for (let tick = 0; tick < TICK_RATE * 3; tick++) {
        const view: EmpView = { tick, self: me, others: [foe], allies: [me], mounts: [jeep], physics: { raycastHit } as Any };
        const p = use.consider(view, eye, EMP, true, foe, jeep, () => true, false, { tactical: 1, reaction: 1 });
        const want = p && { yaw: Math.atan2(p.at.x, p.at.z), pitch: Math.atan2(p.at.y - eye.y, p.at.x) };
        use.trigger(view, eye, EMP, want, want?.yaw ?? 0, want?.pitch ?? 0, true);
        if (use.count.vehicle) return true;
      }
      return false;
    };
    expect(fires(0.8)).toBe(true);
    expect(fires(-0.8)).toBe(true);
    expect(fires(0.06)).toBe(false);
    expect(fires(-0.06)).toBe(false);
  });
  it('a vehicle end-on, the orb bursting on its nose well short of its middle: still not in its own burst', () => {
    let fired = 0;
    for (const [model, x, go] of [['gun_jeep', 14, 0], ['gun_jeep', 13, 0], ['gun_jeep', 16, 0], ['tank', 14, 1], ['tank', 18, 1]] as const) for (const seed of [1, 2, 3]) {
      const s = scene({ seed, entities: [mount(model, x, 20, { yaw: -Math.PI / 2 })], foes: [v(50, 40)] });
      s.board(s.foes[0]!);
      s.held.set(s.foes[0]!, { forward: go, yaw: -Math.PI / 2 });
      s.run(TICK_RATE * 6, (e) => {
        for (const b of bursts(e)) expect(Math.hypot(b.p[0] - s.bot.move.pos.x, b.p[1] - 1.1 - s.bot.move.pos.y, b.p[2] - s.bot.move.pos.z), `${model} at ${x}, seed ${seed}`).toBeGreaterThan(b.r);
        fired += bursts(e).length;
        return false;
      });
      s.m.destroy();
    }
    expect(fired).toBeGreaterThan(8);
  });
  it('the nearest of its own counts, and the charge stays a metre short of it', () => {
    const chest = { x: 0, y: 1.1, z: 0 };
    const c = (slot: number, pos: Vec3): CombatantView => ({ slot, pos, alive: true, health: 100, armor: 0 }) as Any;
    const jeep = (pos: Vec3, by: number): MountView => ({ index: 0, kind: 'vehicle', pos, yaw: 0, alive: true, half: [1, 0.8, 2], seats: [{ role: 'driver', free: false, by }] }) as Any;
    const view = (over: Partial<EmpView>): EmpView => ({ tick: 0, self: c(1, v(40, 0)), others: [], allies: [c(1, v(40, 0)), c(2, v(5, 0))], physics: null as Any, ...over });
    expect(ownNearest(view({}), chest)).toBeCloseTo(40);
    expect(ownNearest(view({ friendlyFire: true }), chest)).toBeCloseTo(5);
    expect(ownNearest(view({ mounts: [jeep(v(6, 0), 2)] }), chest)).toBeCloseTo(5, 1);
    expect(ownNearest(view({ mounts: [jeep(v(6, 0), 9)] }), chest)).toBeCloseTo(40);
    expect(ownNearest(view({ mines: [{ id: 1, pos: v(0, 3), reach: 1, armed: true, ours: true, shootable: true, lifts: false }] }), chest)).toBeLessThan(3.3);
    // One of its own on its way there: counted where it will be when the orb is.
    const coming = { ...jeep(v(0, -20), 2), speed: 15 };
    expect(ownNearest(view({ mounts: [coming] }), chest)).toBeGreaterThan(15);
    expect(ownNearest(view({ mounts: [coming] }), chest, 1.2)).toBeLessThan(4);
    expect(ownNearest(view({ mounts: [coming] }), chest, 3), 'it drives past in that time').toBeLessThan(4);
    expect(ownNearest(view({ mounts: [{ ...coming, reversing: true }] }), chest, 1.2)).toBeGreaterThan(15);
    expect(empCharge(EMP, 40)).toEqual({ ticks: 36, radius: 6 });
    expect(empCharge(EMP, 5.5)!.radius).toBeCloseTo(4.5, 1);
    expect(empCharge(EMP, 3.9)).toBeNull();
  });
});

describe('the tiers', () => {
  it('an easy bot takes longer to think of it, and fires no differently', () => {
    const first = (hard: boolean) => {
      let sum = 0;
      for (const seed of [1, 2, 3, 4, 5, 6]) {
        const s = scene({ seed, hard, entities: [mount('gun_jeep', 30, 20)], foes: [v(50, 40)] });
        s.board(s.foes[0]!);
        let t = 0;
        while (t < TICK_RATE * 20 && !bursts(s.run(1)).length) t++;
        sum += t;
      }
      return sum / 6;
    };
    const hard = first(true);
    expect(hard).toBeLessThan(TICK_RATE * 8);
    expect(first(false)).toBeGreaterThan(hard + TICK_RATE / 2);
  });
});

describe('hit by one', () => {
  const stop = (s: ReturnType<typeof scene>, k = 0) => (s.i.mounts[k].offUntil = s.i.tick + 6 * TICK_RATE);
  const onGun = () => {
    const s = scene({ entities: [mount('turret_mg', 10, 20, { yaw: Math.PI / 2 })], foes: [v(30, 20)], guns: ['core.rifle'] });
    s.board(s.bot);
    (s.bot.bot as Any).yaw = Math.PI / 2;
    return s;
  };
  it('a gunner whose turret is dead gets out and fights with its own gun', () => {
    const s = onGun();
    s.run(TICK_RATE * 2);
    expect(s.bot.mount).toBeDefined();
    stop(s);
    s.run(TICK_RATE * 2);
    expect(s.bot.mount).toBeUndefined();
    expect(s.run(TICK_RATE * 2).some((e) => e.e === 'shot' && e.s === s.bot.slot)).toBe(true);
  });
  it('nobody holds the trigger of a dead gun', () => {
    const s = onGun();
    s.run(TICK_RATE * 2);
    stop(s);
    s.i.mounts[0].offUntil = s.i.tick + TICK_RATE;
    for (let t = 0; t < TICK_RATE - 2; t++) {
      s.run(1);
      if (s.bot.mount) expect(s.bot.prevButtons & 2, `tick ${t}`).toBe(0);
    }
    expect(s.bot.mount, 'a second is worth the wait').toBeDefined();
  });
  it('a driver whose vehicle is off never starts backing it out as if stuck, and drives on after', () => {
    const s = scene({ entities: [mount('gun_jeep', 6, 20, { yaw: Math.PI / 2 })], guns: ['core.rifle'] });
    s.board(s.bot);
    const drive = () => (s.bot.bot as Any).drive;
    const jeep = s.i.mounts[0];
    s.bot.bot!.think = ((think) => (view: Any, ...rest: Any[]) => {
      (s.bot.bot as Any).roamGoal = v(52, 20);
      return (think as Any).call(s.bot.bot, view, ...rest);
    })(s.bot.bot!.think) as Any;
    for (let t = 0; t < TICK_RATE * 5 && jeep.speed < 3; t++) s.run(1);
    expect(jeep.speed, 'under way').toBeGreaterThan(3);
    expect(drive().unstick).toBe(0);
    // (Three hits, twelve seconds: four times what it gives a vehicle that gets nowhere.)
    for (let hit = 0; hit < 3; hit++) {
      jeep.offUntil = s.i.tick + 4 * TICK_RATE;
      for (let t = 0; t < 4 * TICK_RATE; t++) {
        s.run(1);
        expect(drive().unstick, `hit ${hit}, tick ${t}`).toBe(0);
        expect(drive().reverseUntil).toBeLessThanOrEqual(s.i.tick);
        expect(jeep.wedged).toBeUndefined();
        expect(s.bot.mount).toBeDefined();
      }
    }
    const from = { ...jeep.pos };
    s.run(TICK_RATE * 2);
    expect(drive().unstick).toBe(0);
    expect(jeep.pos.x - from.x).toBeGreaterThan(4);
  });
  it('the crew of an open vehicle: out with an enemy on foot close by, else it waits; a tank waits', () => {
    const m = (over: Partial<MountView>): MountView => ({ index: 0, kind: 'vehicle', pos: v(0, 0), yaw: 0, alive: true, offFor: 200, seats: [], ...over }) as Any;
    const foe = (x: number): CombatantView => ({ slot: 3, pos: v(x, 0), alive: true }) as Any;
    const seat = { role: 'driver' as const };
    expect(quitsDeadGun(m({}), seat, foe(10), 60, 15)).toBe(true);
    expect(quitsDeadGun(m({}), seat, foe(10), 5, 15)).toBe(false);
    expect(quitsDeadGun(m({}), seat, foe(35), 60, 15)).toBe(false);
    expect(quitsDeadGun(m({}), seat, undefined, 60, 15)).toBe(false);
    expect(quitsDeadGun(m({ sealed: true }), seat, foe(10), 60, 15)).toBe(false);
    expect(quitsDeadGun(m({ offFor: 40 }), seat, foe(10), 60, 15)).toBe(false);
    expect(quitsDeadGun(m({}), { role: 'passenger' }, foe(10), 60, 15)).toBe(false);
  });
});
