// TOWER-BRACES: the jungle and the snow watchtower's "cross braces" were boards 7 m wide and 5 m tall, tilted: visual only, so shots and bodies went
// through them, and nobody could see through them. A watchtower is open between its posts: slim beams, above head height, as the medieval one has them.
import { describe, expect, it } from 'vitest';
import { boxQuat, buildMapDecor, buildMapGeometry, coreCatalog, type WorldBox } from '../src/index.ts';
import { makeMap } from './helpers.ts';

const TOWERS = ['jungle.watch_tower', 'snow.watchtower', 'medieval.watchtower'];
/** Whether the box covers the point (turned back into the box's own axes). */
function covers(b: WorldBox, x: number, y: number, z: number): boolean {
  const c = [0, 1, 2].map((i) => (b.min[i]! + b.max[i]!) / 2);
  const q = boxQuat(b.yaw, b.pitch, b.roll);
  const [px, py, pz] = [x - c[0]!, y - c[1]!, z - c[2]!];
  const [ux, uy, uz, w] = [-q.x, -q.y, -q.z, q.w];
  const [tx, ty, tz] = [2 * (uy * pz - uz * py), 2 * (uz * px - ux * pz), 2 * (ux * py - uy * px)];
  const p = [px + w * tx + (uy * tz - uz * ty), py + w * ty + (uz * tx - ux * tz), pz + w * tz + (ux * ty - uy * tx)];
  return p.every((v, i) => Math.abs(v) <= (b.max[i]! - b.min[i]!) / 2 + 1e-9);
}

describe('watchtowers are open between their posts', () => {
  for (const tile of TOWERS) {
    for (const side of [-1, 1]) {
      it(`${tile}, ${side < 0 ? 'north' : 'south'} side: what only looks solid covers little of it, and nothing up to 2.5 m over the ground`, () => {
        expect(coreCatalog.get(tile), tile).toBeDefined();
        const map = makeMap([{ id: 'tower', tile, x: 0, y: 0, z: 0, rotation: 0 }]);
        const seen = buildMapDecor(map).filter((b) => b.kind === 'trim');
        expect(seen.length).toBeGreaterThan(0);
        // The tower's cell is 8 m, its middle where its posts' middle is.
        const solid = buildMapGeometry(map);
        const xs = solid.flatMap((b) => [b.min[0], b.max[0]]);
        const zs = solid.flatMap((b) => [b.min[2], b.max[2]]);
        const [cx, cz] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
        let n = 0;
        let covered = 0;
        let low = 0;
        for (let y = 0.3; y < 6.6; y += 0.15) {
          for (let x = -3.2; x <= 3.2; x += 0.16) {
            n++;
            // Anywhere in the 60 cm round the side's plane (the posts' middle).
            const hit = [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3].some((d) => seen.some((b) => covers(b, cx + x, y, cz + side * 3.6 + d)));
            if (!hit) continue;
            covered++;
            if (y < 2.5) low++;
          }
        }
        expect(low).toBe(0);
        expect(covered / n).toBeLessThan(0.12);
      });
    }
  }
});
