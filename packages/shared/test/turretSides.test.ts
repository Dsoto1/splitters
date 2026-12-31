import { describe, expect, it } from 'vitest';
import { buildMapGeometry, builtInSetPieces, expandSetPieces, type MapDocument } from '../src/index.ts';
import { makeMap } from './helpers.ts';

/**
 * The round turret of the Hall Tower Front (St. Jasper's Aldergrove Hall) is a ring of sixteen flat stones. Each was 4 mm wider than its place, so
 * its end stood out past the next one: a hairline that caught the sun (docs/verify/2026-12-31-aldergrove-seam). Now they meet at their
 * outer corners, and behind those they overlap: nothing stands out, and nothing shows between two of them.
 */
const map: MapDocument = {
  ...makeMap([], [[60, 0, 60]]),
  setPieces: [{ id: 'p', piece: 'setpiece.stair_end_bay_tower', x: 0, y: 0, z: 0, rotation: 0, mirror: false, pack: 'collegiate', overrides: { options: { front: 'framed' } } }],
};
const near = (v: number, w: number) => Math.abs(v - w) < 0.02;
// The stones of the turret's shaft over the porch: 0.3 m deep, 6.7 m high, all round.
const stones = buildMapGeometry(expandSetPieces(map, builtInSetPieces()).map)
  .map((b) => ({ x: (b.min[0] + b.max[0]) / 2, z: (b.min[2] + b.max[2]) / 2, deep: (b.max[0] - b.min[0]) / 2, half: (b.max[2] - b.min[2]) / 2, high: b.max[1] - b.min[1], low: b.min[1], c: Math.cos(b.yaw ?? 0), s: Math.sin(b.yaw ?? 0) }))
  .filter((b) => near(b.low, 4) && near(b.high, 6.7) && near(b.deep, 0.15) && near(b.half, 0.26));
const middle = { x: stones.reduce((t, b) => t + b.x, 0) / stones.length, z: stones.reduce((t, b) => t + b.z, 0) / stones.length };
type Stone = (typeof stones)[number];
/** A place seen from a stone: `out` along its depth, away from the turret's middle; `along` its width. */
const from = (b: Stone, x: number, z: number) => {
  const [dx, dz] = [x - b.x, z - b.z];
  const away = Math.sign((b.x - middle.x) * b.c - (b.z - middle.z) * b.s);
  return { out: (dx * b.c - dz * b.s) * away, along: dx * b.s + dz * b.c };
};
const inside = (b: Stone, x: number, z: number) => Math.abs(from(b, x, z).out) <= b.deep + 1e-9 && Math.abs(from(b, x, z).along) <= b.half + 1e-9;
const angle = (b: Stone) => Math.atan2(b.z - middle.z, b.x - middle.x);

describe("the turret's sixteen sides", () => {
  it('are all there', () => expect(stones).toHaveLength(16));

  it('stand out past one another nowhere', () => {
    for (const b of stones)
      for (const n of stones) {
        if (n === b || Math.abs(from(n, b.x, b.z).along) > 0.7 || from(n, b.x, b.z).out < -0.5) continue;
        for (const [o, a] of [[1, 1], [1, -1]] as const) {
          // A corner of the outer face, in the world: out along the depth, sideways along the width.
          const away = Math.sign((b.x - middle.x) * b.c - (b.z - middle.z) * b.s);
          const [u, v] = [b.deep * o * away, b.half * a];
          const at = from(n, b.x + u * b.c + v * b.s, b.z - u * b.s + v * b.c);
          if (Math.abs(at.along) <= n.half + 0.01) expect(at.out - n.deep).toBeLessThan(0.0001);
        }
      }
  });

  it('leave no gap to look or shine through, straight or aslant', () => {
    for (const b of stones) {
      const joint = angle(b) + Math.PI / 16;
      for (const off of [0, 1e-6, -1e-6, 1e-4, -1e-4, 1e-3, -1e-3])
        for (const slant of [-1.2, -0.6, -0.2, 0, 0.2, 0.6, 1.2]) {
          // A line through the joint's outer corner, in steps of half a millimetre: some of it lies in stone.
          const [px, pz] = [middle.x + Math.cos(joint + off) * 1.32, middle.z + Math.sin(joint + off) * 1.32];
          const way = joint + slant;
          let stone = 0;
          for (let t = -0.4; t < 0.05; t += 0.0005) if (stones.some((n) => inside(n, px + Math.cos(way) * t, pz + Math.sin(way) * t))) stone++;
          expect(stone * 0.0005, `joint ${joint.toFixed(2)}, ${off}, ${slant}`).toBeGreaterThan(0.1);
        }
    }
  });
});
