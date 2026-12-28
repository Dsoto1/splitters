// The Row of Old Headstones (kit.monument.headstones, tools/content/kit/graves.mjs): three graves as one piece. Bodies
// of every size walk between its stones and past its ends and are caught nowhere; a stone hides and shields who
// crouches behind it, the gaps don't; and it does the same in every look and on a slope, where it stands sunk in the lawn.
// And the Old Stone Obelisk (kit.monument.obelisk) beside them: cover for one who stands behind it.
import { beforeAll, describe, expect, it } from 'vitest';
import { BODY_SIZES, PhysicsWorld, buildMapGeometry, emptyInput, getProp, initPhysics, propBoxes, stepMovement, type BodySize, type MapDocument, type MapEntity, type MoveState, type Vec3 } from '../src/index.ts';
import { NavWorld, initNavigation } from '../src/nav/index.ts';
import { makeMap } from './helpers.ts';

const ID = 'kit.monument.headstones';
const OBELISK = 'kit.monument.obelisk';
const SPRINT = 128;
const SIZES: BodySize[] = ['small', 'standard', 'large'];
/** The stones' middles along the row, and half the width of their bases. */
const STONES = [[-1.7, 0.42], [0.04, 0.37], [1.72, 0.4]] as const;
const GAPS = [0, 1].map((i) => (STONES[i]![0] + STONES[i]![1] + STONES[i + 1]![0] - STONES[i + 1]![1]) / 2);

/** A paved yard with one row (or another model) in its middle, `sunk` m deep in the ground. */
function yard(sunk = 0, model = ID): MapDocument {
  const tiles = [];
  for (let x = -2; x < 3; x++) for (let y = -2; y < 3; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles as never, [[-12, 0, -12], [12, 0, 12]]);
  return { ...map, entities: [...map.entities, { id: 'row', kind: 'prop', model, position: [0, -sunk, 0], yaw: 0, scale: 1, solid: true, tint: null } as unknown as MapEntity] };
}

const worlds = new Map<number, PhysicsWorld>();
beforeAll(async () => {
  await Promise.all([initPhysics(), initNavigation()]);
  for (const sunk of [0, 0.2]) worlds.set(sunk, new PhysicsWorld(buildMapGeometry(yard(sunk)), null));
});

/** Whether a body that runs from `a` to `b` (x, z) is there within `seconds`. */
function arrives(physics: PhysicsWorld, size: BodySize, a: readonly [number, number], b: readonly [number, number], seconds = 3): boolean {
  const collider = physics.createPlayerCollider();
  const { scale, speed } = BODY_SIZES[size];
  let s: MoveState = { pos: { x: a[0], y: 0.02, z: a[1] }, velY: 0, grounded: true };
  let there = false;
  for (let t = 0; t < seconds * 60 && !there; t++) {
    s = stepMovement(physics, collider, s, { ...emptyInput(t), forward: 1, yaw: Math.atan2(b[0] - s.pos.x, b[1] - s.pos.z), buttons: SPRINT }, speed, undefined, 1, { scale });
    there = Math.hypot(s.pos.x - b[0], s.pos.z - b[1]) < 0.25;
  }
  physics.removeCollider(collider);
  return there;
}

describe('a row of old headstones', () => {
  it('every body runs between its stones and past its ends, both ways, on the flat and where it stands sunk in a slope', () => {
    for (const [sunk, physics] of worlds)
      for (const size of SIZES)
        for (const dir of [1, -1])
          for (const x of [...GAPS, -2.12 - 0.5, 2.12 + 0.5]) expect(arrives(physics, size, [x, -2 * dir], [x, 2 * dir]), `${size} at ${x.toFixed(2)}, ${sunk} m deep`).toBe(true);
  });

  it('nobody who stands anywhere in the row is caught there', () => {
    const caught: string[] = [];
    for (const [sunk, physics] of worlds)
      for (const size of SIZES)
        for (const x of GAPS)
          for (const aside of [-0.08, 0, 0.08])
            if (![[x, 2.5], [x, -2.5]].some((to) => arrives(physics, size, [x + aside, 0], to as [number, number]))) caught.push(`${size} at ${(x + aside).toFixed(2)}, ${sunk} m deep`);
    expect(caught).toEqual([]);
  });

  it('a stone hides who crouches behind it, its gaps and the air over it don\'t', () => {
    const physics = worlds.get(0)!;
    const sees = (x: number, y: number) => physics.lineOfSight({ x, y, z: 4 }, { x, y, z: -4 });
    for (const [x] of STONES) for (const y of [0.1, 0.4, 0.8]) expect(sees(x, y), `stone at ${x}, ${y} m up`).toBe(false);
    for (const x of GAPS) for (const y of [0.1, 0.4, 0.8]) expect(sees(x, y), `gap at ${x}, ${y} m up`).toBe(true);
    for (const x of [...STONES.map((s) => s[0]), ...GAPS]) expect(sees(x, 1.3), `over ${x}`).toBe(true);
  });

  it('bots go between the stones of a row or round it, never the long way', () => {
    const map = yard();
    const nav = NavWorld.build([...buildMapGeometry(map), ...propBoxes(map)], null);
    for (const x of [-1.5, 0, 1.5]) {
      const way = nav.findPath({ x, y: 0.02, z: 3 }, { x, y: 0.02, z: -3 })!;
      expect(way.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - way[i]!.x, p.z - way[i]!.z), 0)).toBeLessThan(10);
    }
  });

  it('is one prop with nine solid parts, whatever its look', () => {
    expect(getProp(ID)!.boxes).toHaveLength(9);
    expect(propBoxes(yard()).filter((b) => b.max[1] <= 1.25 + 1e-6)).toHaveLength(9);
  });
});

describe('an old obelisk', () => {
  let physics: PhysicsWorld;
  beforeAll(() => {
    physics = new PhysicsWorld(buildMapGeometry(yard(0, OBELISK)), null);
  });

  it('hides who stands behind it from the feet to over the head, and nothing beside it', () => {
    const sees = (x: number, y: number) => physics.lineOfSight({ x, y, z: 4 }, { x, y, z: -4 });
    for (const y of [0.1, 0.35, 0.8, 1.25, 1.6, 2.1, 2.8]) expect(sees(0, y), `${y} m up`).toBe(false);
    for (const [x, y] of [[0, 3.25], [0.6, 0.1], [0.5, 0.35], [0.4, 0.8], [0.3, 1.6], [0.26, 2.5]] as const) expect(sees(x, y), `at ${x}, ${y} m up`).toBe(true);
  });

  it('every body passes close by it and walks away from every side of it', () => {
    for (const size of SIZES) {
      const r = 0.4 * BODY_SIZES[size].scale;
      for (const side of [1, -1]) expect(arrives(physics, size, [side * (0.6 + r), -2], [side * (0.6 + r), 2]), `${size} past it`).toBe(true);
      for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) expect(arrives(physics, size, [x * (0.57 + r), z * (0.57 + r)], [x * 3, z * 3]), `${size} away from it`).toBe(true);
    }
  });

  it('is one prop with seven solid parts', () => {
    expect(getProp(OBELISK)!.boxes).toHaveLength(7);
  });
});
