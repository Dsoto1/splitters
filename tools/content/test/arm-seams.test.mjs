// The arms' seam lines (tools/content/arm-seams.mjs; owner, 2026-12-06: "thin blue lines on the back of the hand"):
// a hand triangle whose straightened border covers a sliver of the chart next door has its border corner moved in.
import { describe, expect, it } from 'vitest';
import { mendSeams } from '../arm-seams.mjs';

const SIZE = 64;
/** A map: skin (left of x = 32) and blue (right). */
function map() {
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) data.set(x < 32 ? [220, 160, 130, 255] : [20, 50, 160, 255], (y * SIZE + x) * 4);
  return data;
}

/**
 * Two charts: a hand quad (vertices 0-3) from x 8 to `edge`, its border corner 2 at (`tip`, 40), and the jeans quad
 * (4-7) from 32 to 56. In texels; returned as 0..1.
 */
function mesh(edge, tip) {
  const px = [
    [8, 8], [edge, 8], [tip, 40], [8, 40],
    [32, 8], [56, 8], [56, 40], [32, 40],
  ];
  const uv = new Float64Array(px.flat().map((v) => v / SIZE));
  const idx = [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7];
  return { uv, idx, arm: (v) => v < 4 };
}

/** The texels of the hand chart's triangles that are blue. */
function blueInHand(uv, idx, data) {
  let n = 0;
  for (const t of [0, 3]) {
    const p = [0, 1, 2].map((k) => [uv[idx[t + k] * 2] * SIZE, uv[idx[t + k] * 2 + 1] * SIZE]);
    const area = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (p[1][1] - p[0][1]);
    for (let y = 0; y < SIZE; y++)
      for (let x = 0; x < SIZE; x++) {
        const w = [0, 1, 2].map((k) => {
          const [a, b] = [p[(k + 1) % 3], p[(k + 2) % 3]];
          return ((b[0] - a[0]) * (y + 0.5 - a[1]) - (x + 0.5 - a[0]) * (b[1] - a[1])) / area;
        });
        if (w.every((v) => v >= 0) && data[(y * SIZE + x) * 4 + 2] > data[(y * SIZE + x) * 4]) n++;
      }
  }
  return n;
}

describe('arm seams', () => {
  it("pulls a hand corner out of the next chart's paint (a straightened border's sliver)", () => {
    const data = map();
    // The hand's border corner reaches 2 texels into the blue.
    const { uv, idx, arm } = mesh(31, 34);
    expect(blueInHand(uv, idx, data)).toBeGreaterThan(0);
    const r = mendSeams(SIZE, uv, idx, arm, data);
    expect(r.moved).toBeGreaterThan(0);
    expect(blueInHand(uv, idx, data)).toBe(0);
    // Only the border corner moved, and by no more than 4 texels; the jeans chart is untouched.
    expect(Math.hypot(uv[4] * SIZE - 34, uv[5] * SIZE - 40)).toBeLessThanOrEqual(4 + 1e-9);
    expect([...uv.slice(8)].map((v) => v * SIZE)).toEqual([32, 8, 56, 8, 56, 40, 32, 40]);
  });

  it('leaves a hand inside its own paint alone, and anything not on the arms', () => {
    const data = map();
    const inside = mesh(30, 30);
    const before = Float64Array.from(inside.uv);
    expect(mendSeams(SIZE, inside.uv, inside.idx, inside.arm, data).moved).toBe(0);
    expect([...inside.uv]).toEqual([...before]);
    const notArm = mesh(31, 34);
    expect(mendSeams(SIZE, notArm.uv, notArm.idx, () => false, data).moved).toBe(0);
  });
});
