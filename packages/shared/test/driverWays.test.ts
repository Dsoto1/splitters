// BOT-DRIVER: a bot at the wheel goes round what stands in its way instead of getting out beside it. Counted on every map with vehicles (454 trips,
// 2026-12-27): 179 arrived, the rest left the vehicle in front of a post, a flower bed or a house and walked. Each case here is one of the causes, small.
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_DEATHMATCH_RULES, TICK_RATE, horizontalDistance, initPhysics, newTerrain, pathLength, type MapDocument, type MapEntity, type Vec3 } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import type { NavWorld } from '../src/nav/index.ts';
import { FitCheck, aimAlong, bumpedInto, freshDrive, nextPoint, openWay, roomTo, steer, type FitPhysics, type MountView } from '../src/bots/vehicles.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const START: Vec3 = { x: 20, y: 0, z: 6 };
const GOAL: Vec3 = { x: 20, y: 0, z: 96 };

const block = (id: string, x: number, z: number, w: number, h: number, d: number) => ({ id, kind: 'block', position: [x, 0, z], size: [w, h, d], material: 'concrete' }) as unknown as MapEntity;
const post = (x: number, z: number, d = 0.5) => block(`post_${x}_${z}`.replace(/\./g, 'p'), x, z, d, 5, d);

/** An open yard 104 m by 112 m with `things` in it, a `model` at its south end that looks north; `floats`: one put down on water. */
function yard(model: string, things: MapEntity[], floats = false): MapDocument {
  const tiles = [];
  for (let x = 0; x < 13; x++) for (let y = 0; y < 14; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[24, 0, 4], [20, 0, 100]]);
  const mount = { id: 'mount_0', kind: 'mount', position: [START.x, 0, START.z], model, yaw: 0, faction: null, respawnSeconds: null, ...(floats ? { onWater: true } : {}) } as unknown as MapEntity;
  return { ...map, entities: [...map.entities, ...things, mount] };
}

type Mount = { pos: Vec3; index: number; health: number; def: { health: number } };
/** What of a driver's head the tests look into. */
type Wheel = { roamGoal: Vec3 | null; path: Vec3[]; pathIndex: number };

/** A vehicle parked at (x, z). */
const parked = (model: string, x: number, z: number, yaw = 0) => ({ id: `parked_${x}_${z}`, kind: 'mount', position: [x, 0, z], model, yaw, faction: null, respawnSeconds: null }) as unknown as MapEntity;

/** A bot put at the wheel and sent to `goal`: when its vehicle came within 16 m of it (or -1), when it got out (or -1), how near the vehicle came, when the bot itself stood there, and the worst share of health lost by a vehicle on the way. */
function drive(map: MapDocument, seconds: number, goal = GOAL, each?: (t: number, brain: Wheel, m: Mount) => void) {
  const match = new Match(map, { ...DEFAULT_DEATHMATCH_RULES, scoreLimit: 0, respawnDelayTicks: 100_000 }, 2);
  const bot = match.addBot('bot', { ...CORE_BOT_PROFILES[3]!, exploration: 0, itemGreed: 0, tags: [] }, BOT_DIFFICULTIES.normal)! as Combatant;
  match.step();
  const { mounts } = match as unknown as { mounts: Mount[] };
  // (The one at the start: the map's others are numbered before it.)
  const m = mounts.find((x) => horizontalDistance(x.pos, START) < 1)!;
  bot.move = { pos: { x: m.pos.x + 2, y: 0, z: m.pos.z }, velY: 0, grounded: true };
  bot.bot!.onSpawn(0);
  expect((match as unknown as { enterMount(c: Combatant): boolean }).enterMount(bot)).toBe(true);
  const brain = bot.bot as unknown as Wheel;
  const r = { there: -1, outAt: -1, near: Infinity, onFoot: -1, hurt: 0 };
  for (let t = 0; t < TICK_RATE * seconds && r.onFoot < 0; t++) {
    brain.roamGoal = { ...goal };
    each?.(t, brain, m);
    match.step();
    if (!bot.mount && r.outAt < 0) r.outAt = t / TICK_RATE;
    r.near = Math.min(r.near, horizontalDistance(m.pos, goal));
    if (r.there < 0 && r.near < 16) r.there = t / TICK_RATE;
    if (horizontalDistance(bot.move.pos, goal) < 3) r.onFoot = t / TICK_RATE;
    for (const x of mounts) r.hurt = Math.max(r.hurt, 1 - x.health / x.def.health);
  }
  match.destroy();
  return r;
}

describe('a bot at the wheel with something in its way', () => {
  it.each([
    ['troop_buggy', 'a post close before its nose', [post(20, 11)]],
    ['hauler', 'a post close before its nose', [post(20, 11)]],
    ['gun_jeep', 'a post beside its line', [post(19, 13)]],
    ['troop_buggy', 'a wall close before its nose', [block('wall', 20, 12, 5, 4, 0.5)]],
    ['hauler', 'a wall close before its nose', [block('wall', 20, 12, 5, 4, 0.5)]],
  ])('the driver of a %s goes round %s', (model, _what, things) => {
    const r = drive(yard(model, things), 25);
    expect(r.there).toBeGreaterThan(0);
    expect(r.there).toBeLessThan(14);
  });

  it.each([['troop_buggy', 2.6], ['hauler', 3.4]] as const)('the driver of a %s finds its way round five trunks in a row', (model, gap) => {
    const r = drive(yard(model, Array.from({ length: 5 }, (_, i) => post(20 + (i - 2) * gap, 40, 0.6))), 25);
    expect(r.there).toBeGreaterThan(0);
    expect(r.there).toBeLessThan(11);
  });

  it.each([
    ['hover_bike', 'a rover parked across its way', [parked('armored_rover', 20, 34)]],
    ['gun_jeep', 'a tank parked across its way', [parked('tank', 20, 34, Math.PI / 2)]],
    ['troop_buggy', 'a sled lower than its own bonnet', [parked('snow_sled', 20, 34)]],
    ['hauler', 'three parked one behind the other', [parked('armored_rover', 20, 30), parked('tank', 20, 47), parked('gun_jeep', 20, 64)]],
  ])('the driver of a %s goes round %s, and into none', (model, _what, things) => {
    // (A ray from above took a car's roof for the ground: the way ran straight through it, and a hover bike blew up on a rover at 24 m/s.)
    const r = drive(yard(model, things), 25);
    expect(r.there).toBeGreaterThan(0);
    expect(r.there).toBeLessThan(12);
    expect(r.hurt).toBe(0);
  });

  it('the driver of a speeder brakes for a bend it cannot see round, with a tank parked beyond it', () => {
    // (North along a wall, east at its end. Flat out it turns in 18 m, and went into the tank 9 m on.)
    const r = drive(yard('speeder', [block('wall', 26, 30, 0.6, 4, 60), parked('tank', 24, 72)]), 25, { x: 90, y: 0, z: 62 });
    expect(r.there).toBeGreaterThan(0);
    expect(r.there).toBeLessThan(12);
    expect(r.hurt).toBe(0);
  });

  it.each(['gun_jeep', 'hauler'])('the driver of a %s leaves a road that led it into a house', (model) => {
    // (It backs out once, then goes its own way: there after 15 s at most. It drove into the house again and again.)
    const map = yard(model, [block('house', 23, 50, 12, 6, 8)]);
    const road = { id: 'road_1', name: 'Road', uses: ['road'], points: [[22, 0, 0], [22, 0, 50], [22, 0, 104]], closed: false, width: 10, style: 'dirt', lay: false } as unknown as NonNullable<MapDocument['paths']>[number];
    const r = drive({ ...map, paths: [road] }, 25);
    expect(r.there).toBeGreaterThan(0);
    expect(r.there).toBeLessThan(17);
  });

  it.each(['troop_buggy', 'hauler'])('sent into a hut, the driver of a %s drives up to it and walks in', (model) => {
    const hut = [block('w', 15, 92, 0.4, 3, 12), block('e', 25, 92, 0.4, 3, 12), block('n', 20, 98, 10, 3, 0.4), block('s1', 17, 86, 4, 3, 0.4), block('s2', 23, 86, 4, 3, 0.4)];
    const r = drive(yard(model, hut), 25, { x: 20, y: 0, z: 94 });
    expect(r.near).toBeLessThan(20);
    expect(r.outAt).toBeGreaterThan(2);
    expect(r.onFoot).toBeGreaterThan(0);
    expect(r.onFoot).toBeLessThan(11);
  });

  it('a driver whose own way has no room any more takes the one it has just found', () => {
    // (Put on a way through the post after a second, a little shorter than the one round it: at its next look it kept to that and dropped the other.)
    const [map, bend] = [yard('troop_buggy', [post(20, 62, 1)]), { x: 20, y: 0, z: 50 }];
    let ways = 0;
    const r = drive(map, 25, GOAL, (t, brain, m) => {
      if (t === TICK_RATE) [brain.path, brain.pathIndex] = [[{ ...m.pos }, bend, { ...GOAL }], 1];
      if (t > TICK_RATE && t < TICK_RATE * 3 && !brain.path.includes(bend)) ways++;
    });
    expect(ways).toBeGreaterThan(0);
    expect(r.there).toBeGreaterThan(0);
    expect(r.there).toBeLessThan(9);
  });

  it('a hovercraft on dry land goes round a wall it could only cross as the crow flies', () => {
    // (Its way round is more than half as long again: it went straight for the goal, as over water, and circled at the wall.)
    const r = drive(yard('speeder', [block('wall', 20, 50, 60, 4, 0.6)], true), 30, { x: 20, y: 0, z: 62 });
    expect(r.onFoot).toBeGreaterThan(0);
    expect(r.onFoot).toBeLessThan(20);
  });
});

/** `use` on `map` as a match has it: what stands on it, and its navmesh. */
function inMatch(map: MapDocument, use: (w: { physics: FitPhysics; nav: NavWorld; mounts: MountView[] }) => void): void {
  const match = new Match(map, { ...DEFAULT_DEATHMATCH_RULES, scoreLimit: 0 }, 2);
  match.step();
  use(match as unknown as Parameters<typeof use>[0]);
  match.destroy();
}

/** The yard without a vehicle in it, and the numbers of a buggy (footprint 2.34 m by 4.56 m) at its start. */
function look(things: MapEntity[], use: (w: { physics: FitPhysics }, m: Pick<MountView, 'pos' | 'yaw' | 'half' | 'routeHalfWidth'>) => void): void {
  const map = yard('troop_buggy', things);
  inMatch({ ...map, entities: map.entities.filter((e) => e.kind !== 'mount') }, (w) => use(w, { pos: START, yaw: 0, half: [1.17, 0.8, 2.28], routeHalfWidth: 1.11 }));
}

describe("a driver's look at its way", () => {
  it('names the thing that stands in it, not the middle of where it would have stood', () => {
    look([block('wall', 23, 40, 6.4, 4, 0.4), block('west', 14, 40, 8, 4, 0.4)], ({ physics }, m) => {
      // (A gap 1.8 m wide between two walls: from 18 to 19.8.)
      const check = new FitCheck(physics, m, [START, GOAL]);
      expect(check.run(Infinity)).toBe(false);
      expect(Math.abs(check.shut.at!.z - 40)).toBeLessThan(0.5);
      expect(check.shut.at!.x).toBeGreaterThan(19.7);
      expect(check.shut.along!).toBeGreaterThan(28);
      expect(check.shut.along!).toBeLessThan(36);
    });
  });

  it('gives the line it takes where that runs beside the way, and none where the way is free', () => {
    look([post(20.9, 40)], ({ physics }, m) => {
      const check = new FitCheck(physics, m, [START, GOAL]);
      expect(check.run(Infinity)).toBe(true);
      const beside = check.shut.line!.filter((p) => Math.abs(p.z - 40) < 2.5);
      expect(beside.length).toBeGreaterThan(0);
      for (const p of beside) expect(20.65 - p.x).toBeGreaterThan(1.17);
    });
    look([], ({ physics }, m) => {
      const check = new FitCheck(physics, m, [START, GOAL]);
      expect(check.run(Infinity)).toBe(true);
      expect(check.shut.line).toBeUndefined();
    });
  });

  it('is never blocked by the vehicle itself', () => {
    inMatch(yard('hauler', []), ({ physics, mounts }) => {
      // (A way that comes by where it stands: it has driven on since the check began.)
      const way = [{ x: 20, y: 0, z: -4 }, GOAL];
      const hauler = { half: [1.6, 1, 3.4] as [number, number, number], routeHalfWidth: 1.52 };
      expect(new FitCheck(physics, { ...hauler, body: mounts[0]!.body }, way).run(Infinity)).toBe(true);
      expect(new FitCheck(physics, hauler, way).run(Infinity)).toBe(false);
    });
  });

  it('finds what it has run into', () => {
    look([post(20.8, 9.2)], ({ physics }, m) => {
      const at = bumpedInto(physics, m);
      expect(horizontalDistance(at, { x: 20.8, y: 0, z: 9.2 })).toBeLessThan(0.6);
    });
  });
});

describe('a driver that missed a corner', () => {
  const at = (x: number, z: number, y = 0) => ({ pos: { x, y, z } });
  const corner = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 40 }, { x: 40, y: 0, z: 40 }];

  it('goes on along the way it is beside by now, not back to the corner', () => {
    // (12 m past the corner at (0, 40): the next leg is 6 m to its side.)
    expect(nextPoint(corner, 1, at(10, 46), () => true, () => true)).toBe(2);
    // On the way to it still: the corner.
    expect(nextPoint(corner, 1, at(0, 20), () => true, () => true)).toBe(1);
  });

  it('but not through a wall, nor to a leg on another level', () => {
    expect(nextPoint(corner, 1, at(10, 46), () => false, () => true)).toBe(1);
    expect(nextPoint(corner.map((p, i) => (i === 2 ? { ...p, y: 0 } : p)), 1, at(10, 46, 6), () => true, () => true)).toBe(1);
    // (Afloat, over a way on the bed, that is its level.)
    expect(nextPoint(corner.map((p) => ({ ...p, y: -4 })), 1, { ...at(10, 46), afloat: true }, () => true, () => true)).toBe(2);
  });
});

describe('a driver at a bend', () => {
  const way = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 40 }, { x: 40, y: 0, z: 40 }];
  const at = (x: number, z: number, speed = 20) => ({ pos: { x, y: 0, z }, speed }) as MountView;

  it('cuts it where its hull has room, and else goes up to the corner', () => {
    expect(nextPoint(way, 1, at(0, 35), () => true, () => true)).toBe(2);
    expect(nextPoint(way, 1, at(0, 35), () => true, () => false)).toBe(1);
    expect(nextPoint(way, 1, at(0, 38.5), () => true, () => false)).toBe(2);
  });

  it('steers for a place ahead on its way, from beside it too, and goes as fast as it sees', () => {
    // (0.7 s ahead: 14 m at 20 m/s.)
    expect(aimAlong(way, 1, at(3, 10), () => true)).toEqual({ to: { x: 0, y: 0, z: 24 }, keep: Infinity });
    expect(aimAlong(way, 1, at(0, 36), () => true).to).toEqual({ x: 10, y: 0, z: 40 });
    const blind = aimAlong(way, 1, at(0, 30), (to) => to.x === 0);
    expect(blind.to).toEqual({ x: 0, y: 0, z: 37 });
    expect(blind.keep).toBeCloseTo(10);
  });

  it('brakes when it goes faster than that', () => {
    const go = (speed: number) => steer(freshDrive(), 0, { ...at(0, 30, speed), yaw: 0 }, { x: 0, y: 0, z: 37 }, 100, 10).forward;
    expect([go(20), go(11), go(9)]).toEqual([-1, 0, 1]);
  });

  it('has room for its hull, not only for its middle', () => {
    look([post(21, 20, 0.8)], ({ physics }, m) => {
      expect(roomTo(physics, m, { x: 20, y: 0, z: 18 })).toBe(true);
      expect(roomTo(physics, m, { x: 20, y: 0, z: 24 })).toBe(false);
      expect(roomTo(physics, m, { x: 12, y: 0, z: 24 })).toBe(true);
    });
  });
});

/** Level ground with a ditch 4 m deep and 16 m wide across it, round x 0, its banks 27° steep. */
function ditch(): MapDocument {
  const terrain = newTerrain(120, 1);
  const [x0] = terrain.origin;
  for (let i = 0; i < terrain.heights.length; i++) terrain.heights[i] = Math.round(100 * Math.max(-4, Math.min(0, (Math.abs(x0 + (i % terrain.cols) * terrain.spacing) - 16) * 0.5)));
  const map = makeMap([], [[-50, 0, 0], [50, 0, 0]]);
  return { ...map, terrain };
}

describe('a way round a closed place', () => {
  const [from, to] = [{ x: -50, y: 0, z: 0 }, { x: 50, y: 0, z: 0 }];

  it('keeps off one at the bottom of a ditch it crosses on a long leg', () => {
    // (The leg's height there, from bank to bank, is 4 m over the ditch's bed: "another level".)
    inMatch(ditch(), ({ nav }) => {
      const at = { x: 0, y: -4, z: 0 };
      const way = nav.findPathClear(from, to, [{ pos: at, r: 3 }], 0, 0, false, false, 'shorter')!;
      expect(way).toBeTruthy();
      for (let i = 1; i < way.length; i++) {
        const [a, b] = [way[i - 1]!, way[i]!];
        const t = Math.max(0, Math.min(1, ((at.x - a.x) * (b.x - a.x) + (at.z - a.z) * (b.z - a.z)) / ((b.x - a.x) ** 2 + (b.z - a.z) ** 2)));
        expect(Math.hypot(a.x + (b.x - a.x) * t - at.x, a.z + (b.z - a.z) * t - at.z)).toBeGreaterThan(2.9);
      }
    });
  });

  it('is the shorter of its two searches', () => {
    // (Closing whole polygons shuts half a lawn for one post: 79 m where 32 do.)
    // (A wall with a gate 12 m wide in it, a post in the middle of the gate: that polygon shut, the way led round the wall.)
    inMatch(yard('troop_buggy', [block('wall_w', 4, 50, 20, 4, 0.6), block('wall_e', 46, 50, 40, 4, 0.6)]), ({ nav }) => {
      const shut = [{ pos: { x: 20, y: 0, z: 50 }, r: 2.2 }];
      const [shorter, first] = (['shorter', true] as const).map((between) => pathLength(nav.findPathClear(START, GOAL, shut, 0, 0, false, false, between)!));
      expect(shorter).toBeLessThan(horizontalDistance(START, GOAL) + 2);
      expect(first).toBeGreaterThan(shorter! + 5);
    });
  });
});

describe('a craft afloat', () => {
  it('is checked over the water, not along the bed', () => {
    // (A reef 3 m high on the bed of the ditch, 1 m under the craft's hull.)
    const map = ditch();
    const reef = { ...block('reef', 0, 10, 12, 3, 2), position: [0, -4, 10] } as unknown as MapEntity;
    inMatch({ ...map, entities: [...map.entities, reef] }, ({ physics }) => {
      const craft = { half: [1.2, 0.65, 2.1] as [number, number, number], routeHalfWidth: 1.14, pos: { x: 0, y: 0, z: -20 } };
      const way = [{ x: 0, y: -4, z: -20 }, { x: 0, y: -4, z: 40 }];
      expect(new FitCheck(physics, { ...craft, afloat: true }, way).run(Infinity)).toBe(true);
      expect(new FitCheck(physics, craft, way).run(Infinity)).toBe(false);
      expect(openWay(physics, craft, { x: 0, y: 0, z: 40 })).toBe(true);
    });
  });
});
