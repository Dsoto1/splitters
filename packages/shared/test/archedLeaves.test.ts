// The leaves of doors under an arch (the Arched door, the Chapel door round and pointed): open, a round went no further than
// the straight box over their curve, in empty air. What stops it is the leaf as it is drawn; shut they fill the doorway as ever.
import { beforeAll, describe, expect, it } from 'vitest';
import { PhysicsWorld, Scenario, TICK_RATE, buildMapGeometry, doorMotion, getProp, initPhysics, leafBox, localToWorld, type DoorParts, type MapEntity, type ScenarioActor } from '../src/index.ts';
import { EAST, loaded, twoRooms } from './kit20.ts';

beforeAll(() => initPhysics());

type Door = Extract<MapEntity, { kind: 'door' }>;
const D = { x: 4, y: 0, z: 0 };
const arc = (spring: number, h: number) => (u: number) => {
  const r = (1.5 * 1.5 + (h - spring) ** 2) / 3;
  return spring + Math.sqrt(r * r - (r - u) ** 2);
};
/** Each as it is drawn: how high its leaf stands `u` metres from its hinge (the kit's by tools/content/kit/doors.mjs headArc; the Arched door's eight planks by their steps). */
const LEAVES: readonly [string, Partial<Door>, (u: number) => number][] = [
  ['Chapel, round', { style: 'chapel' }, arc(1.7, 3.2)],
  ['Chapel, pointed', { style: 'chapel', parts: { top: 'pointed' } }, arc(1, 3.2)],
  ['Arched', { style: 'arched' }, (u) => 2.1 + Math.sqrt(1.5 ** 2 - (1.5 - (Math.floor(u / 0.1875) + 1) * 0.1875) ** 2)],
];

function setup(extra: Partial<Door>, open: number) {
  const e = { id: 'door_1', kind: 'door', position: [D.x, D.y, D.z], yaw: EAST, startOpen: open === 1, locked: false, auto: false, ...extra } as Door;
  const map = loaded(twoRooms([e]));
  const me: ScenarioActor = { slot: 0, alive: true, pos: { x: 2, y: 0, z: 0 }, team: 'tide' };
  const physics = new PhysicsWorld(buildMapGeometry(map));
  const tick = { n: 0 };
  const host = { get tick() { return tick.n; }, players: () => [me], actors: () => [me], teamOf: () => 'tide', hurt() {}, blast() {}, endRound() {}, encounter() {}, encounterAlive: () => 0, setPickupEnabled() {}, emit() {} };
  const scenario = new Scenario(map, physics, host);
  physics.commit();
  const press = (seconds: number) => {
    scenario.use(0, { x: 2, y: 1.6, z: 0 }, EAST, 0);
    for (let i = 0; i < Math.round(seconds * TICK_RATE); i++, tick.n++) scenario.step();
    return scenario.doorOpen('door_1')!;
  };
  /** Whether a round, and a look, go straight through leaf `k` (standing at `at` 0..1) `u` metres from its hinge, at height `y`. */
  const through = (k: number, at: number, u: number, y: number) => {
    const m = doorMotion(e)[k]!;
    const b = leafBox(m, D, EAST, at);
    const x = -m.way * (m.width / 2 - u);
    const [from, to] = [-0.4, 0.4].map((z) => localToWorld({ ...b.center, y: 0 }, b.yaw, x, y, z)) as [typeof D, typeof D];
    const dir = { x: (to.x - from.x) / 0.8, y: 0, z: (to.z - from.z) / 0.8 };
    return [physics.raycastHit(from, dir, 0.8) === null, physics.lineOfSight(from, to)];
  };
  return { press, through, physics };
}

describe('a leaf under an arch', () => {
  for (const [name, extra, top] of LEAVES) {
    it(`${name}: open, it stops rounds and looks where it is drawn and nowhere over its curve`, () => {
      const { through } = setup(extra, 1);
      const wrong: string[] = [];
      let [free, stopped] = [0, 0];
      // (From where the leaf stands clear of the wall it hangs in: half a metre on either side here.)
      for (const k of [0, 1]) for (let u = 0.55; u < 1.48; u += 0.09) for (let y = 0.1; y < 3.6; y += 0.07) {
        const h = top(u);
        // (The Arched door's steps: the body runs over their corners in a straight line, up to a step over the lower plank.)
        const step = extra.style === 'arched' ? top(Math.min(1.49, u + 0.1875)) - h : 0;
        if (y > h - 0.02 && y < h + step + 0.03) continue;
        const [shot, look] = through(k, 1, u, y);
        if (y > h) free++;
        else stopped++;
        if (shot !== y > h || look !== y > h) wrong.push(`leaf ${k}, ${u.toFixed(2)} from its hinge, ${y.toFixed(2)} up`);
      }
      expect(wrong).toEqual([]);
      expect(Math.min(free, stopped)).toBeGreaterThan(10);
    });

    it(`${name}: shut, it is the straight box it was, also after it was open; half open it has its curve`, () => {
      const { press, through } = setup(extra, 0);
      const corner = (at: number) => through(0, at, 0.85, top(1.49) - 0.04);
      expect(corner(0)).toEqual([false, false]);
      const half = press(0.78 * doorMotion({ ...extra })[0]!.seconds);
      expect(half).toBeGreaterThan(0.7);
      expect(half).toBeLessThan(1);
      expect(corner(half)).toEqual([true, true]);
      expect(through(0, half, 0.85, 2)).toEqual([false, false]);
      expect(press(3)).toBe(0);
      expect(corner(0)).toEqual([false, false]);
    });
  }

  it('a door without an arch has none, and the bodies the doors are measured by stay boxes', () => {
    const heads = (style: Door['style'], parts?: DoorParts) => doorMotion({ style, parts }).filter((m) => m.head).length;
    expect((['oak', 'dorm', 'entrance', 'painted', 'blast', 'saloon', 'vault'] as const).map((s) => heads(s))).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect([heads('arched'), heads('chapel'), heads('chapel', { top: 'pointed' })]).toEqual([2, 2, 2]);
  });
});

it('the curve is the kit’s: its leaves’ own boxes rise in even steps from where theirs springs', () => {
  for (const [model, parts] of [['kit.door.leaf_chapel', {}], ['kit.door.leaf_gothic', { top: 'pointed' }]] as const) {
    const [m] = doorMotion({ style: 'chapel', parts });
    const tops = getProp(model)!.boxes!.map((b) => b[4]).sort((a, b) => a - b);
    expect(tops.at(-1)).toBeCloseTo(m!.height, 3);
    expect(tops[0]! - (tops[1]! - tops[0]!), model).toBeCloseTo(m!.head![0]![1], 2);
  }
});
