// The Pool Hall's stair to a Pool Locker Wing's gallery (St. Jasper's step 183; owner, 31 December 2026): ten rises of 25 cm from the deck by the
// shallow end, room to stand all the way, a rail, a way through the half wall; a pool without it is as it was, and bots take it up and down.
import { beforeAll, describe, expect, it } from 'vitest';
import { PhysicsWorld, buildMapGeometry, initPhysics, loadMap, serializeMap, type MapDocument } from '../src/index.ts';
import { NavWorld, initNavigation } from '../src/nav/index.ts';
import { makeMap } from './helpers.ts';

beforeAll(async () => {
  await initPhysics();
  await initNavigation();
});

const pool = (gallery: string, rail: string): MapDocument => {
  const at = (id: string, piece: string, x: number, options: object) => ({ id, piece, x, y: 0, z: 0, rotation: 0, mirror: false, overrides: { options } });
  const r = loadMap(serializeMap({ ...makeMap([], [[-60, 0, -60]]), setPieces: [at('wing', 'setpiece.pool_locker_wing', 0, { ways: 'doors', rail }), at('pool', 'setpiece.pool_hall', 1, { entry: 'street', fit: 'matches', depth: 'ends', gallery })] } as unknown as MapDocument));
  if (!r.ok) throw new Error(r.issues.filter((i) => i.severity === 'error').map((i) => i.message).join('; '));
  return r.map;
};
const DOWN = { x: 0, y: -1, z: 0 };

describe('the stair from the pool to the gallery', () => {
  it('climbs from the deck to the gallery in ten rises of 25 cm, with 2 m of room over each', () => {
    const p = new PhysicsWorld(buildMapGeometry(pool('stair', 'gap')), null);
    const top = (z: number, from = 6.3) => from - p.raycastWorld({ x: 5, y: from, z }, DOWN, 8)!; // 1 m from the wall, mid stair
    const tops = [24.2, ...Array.from({ length: 9 }, (_, i) => 23.47 - i * 0.42), 19].map((z) => top(z));
    expect(tops[0]).toBeCloseTo(1.5, 1);
    for (let i = 1; i < tops.length; i++) expect(tops[i]! - tops[i - 1]!, `rise ${i}`).toBeCloseTo(0.25, 2);
    expect(tops.at(-1)).toBeCloseTo(4, 2);
    for (const [i, z] of [24.2, 23.47, 22.21, 20.95, 20.11, 19, 17.8].entries()) expect(p.raycastWorld({ x: 5, y: top(z) + 0.1, z }, { x: 0, y: 1, z: 0 }, 2) ?? 9, `room at ${i}`).toBeGreaterThan(1.99);
    // Over the open side a rail at chest height, and none in the way through the half wall.
    expect(p.raycastWorld({ x: 5, y: 4.95, z: 18.5 }, { x: 1, y: 0, z: 0 }, 1.5)).not.toBeNull();
    expect(p.raycastWorld({ x: 5, y: 4.5, z: 18.5 }, { x: -1, y: 0, z: 0 }, 2)).toBeNull();
    expect(p.raycastWorld({ x: 5, y: 4.5, z: 17 }, { x: -1, y: 0, z: 0 }, 2)).not.toBeNull();
    p.free();
  });
  it('is a way for bots, up and down', () => {
    const nav = NavWorld.build(buildMapGeometry(pool('stair', 'gap')));
    const [deck, gallery] = [{ x: 5, y: 1.5, z: 25.5 }, { x: 1, y: 4, z: 18.8 }];
    for (const [a, b] of [[deck, gallery], [gallery, deck]] as const) {
      const way = nav.findPath(a, b)!;
      expect(way).not.toBeNull();
      expect(way.slice(1).reduce((s: number, q, i) => s + Math.hypot(q.x - way[i]!.x, q.z - way[i]!.z), 0)).toBeLessThan(15);
      expect(Math.hypot(way.at(-1)!.x - b.x, way.at(-1)!.y - b.y, way.at(-1)!.z - b.z)).toBeLessThan(0.6);
    }
  });
});
