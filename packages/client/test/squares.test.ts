import { describe, expect, it } from 'vitest';
import { bySquare } from '../src/game/shadowCasters.ts';
import { spanOf, squareAlong, squareIn } from '../src/squares.ts';

/** Things every 7 m over a ground of `w` by `d`, its middle at `x`, `z`. */
const things = (w: number, d: number, x = 0, z = 0) => {
  const out: { x: number; z: number }[] = [];
  for (let a = 0; a <= w; a += 7) for (let b = 0; b <= d; b += 7) out.push({ x: x - w / 2 + a, z: z - d / 2 + b });
  return out;
};

describe('squares about the middle', () => {
  it('a map no wider than a square is one square, where the grid through 0 cut it in four', () => {
    const all = things(400, 300);
    expect(bySquare(all, 512).size).toBe(4);
    expect(bySquare(all, 512, spanOf(all)).size).toBe(1);
  });

  it('never takes more squares than the grid through 0, wherever the map lies', () => {
    for (const [w, d] of [[100, 60], [400, 300], [513, 511], [900, 1200]] as const)
      for (const [x, z] of [[0, 0], [130, -75], [5000, 5000]] as const)
        for (const size of [64, 128, 256, 512]) {
          const all = things(w, d, x, z);
          const squares = bySquare(all, size, spanOf(all));
          expect(squares.size).toBeLessThanOrEqual(bySquare(all, size).size);
          expect([...squares.values()].flat().length).toBe(all.length);
          for (const list of squares.values()) {
            const s = spanOf(list)!;
            expect(Math.max(s.x1 - s.x0, s.z1 - s.z0)).toBeLessThanOrEqual(size);
          }
        }
  });

  it('things at the very edge, all in one place, or none', () => {
    expect([-200, 0, 200].map((v) => squareAlong(v, -200, 200, 200))).toEqual([0, 1, 1]);
    expect(squareAlong(3, 3, 3, 64)).toBe(0);
    expect(spanOf([])).toBeNull();
    expect(squareIn(-1, 65, 64, null)).toBe('-1:1');
  });
});
