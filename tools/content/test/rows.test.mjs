import { describe, expect, it } from 'vitest';
import { cutSoup, longer } from '../rows.mjs';

/** A closed slab from (x0, y0) to (x1, y1), its back at 0 and its front at `deep`, in `n` rows. */
function slab(x0, x1, y0, y1, deep, n = 1) {
  const [P, N, UV] = [[], [], []];
  const quad = (a, b, c, d, nrm) => { for (const p of [a, b, c, a, c, d]) { P.push(...p); N.push(...nrm); UV.push(p[0], p[1]); } };
  for (let i = 0; i < n; i++) {
    const [a, b] = [y0 + ((y1 - y0) * i) / n, y0 + ((y1 - y0) * (i + 1)) / n];
    quad([x0, a, deep], [x1, a, deep], [x1, b, deep], [x0, b, deep], [0, 0, 1]);
    quad([x1, a, 0], [x0, a, 0], [x0, b, 0], [x1, b, 0], [0, 0, -1]);
    quad([x1, a, deep], [x1, a, 0], [x1, b, 0], [x1, b, deep], [1, 0, 0]);
    quad([x0, a, 0], [x0, a, deep], [x0, b, deep], [x0, b, 0], [-1, 0, 0]);
  }
  quad([x0, y0, 0], [x1, y0, 0], [x1, y0, deep], [x0, y0, deep], [0, -1, 0]);
  quad([x0, y1, deep], [x1, y1, deep], [x1, y1, 0], [x0, y1, 0], [0, 1, 0]);
  return { P: Float32Array.from(P), N: Float32Array.from(N), UV: Float32Array.from(UV), idx: Uint32Array.from({ length: P.length / 3 }, (_, i) => i) };
}
const bounds = ({ P }, k) => { let [lo, hi] = [Infinity, -Infinity]; for (let i = k; i < P.length; i += 3) [lo, hi] = [Math.min(lo, P[i]), Math.max(hi, P[i])]; return [lo, hi]; };
/** Six times the volume inside (right only for a closed mesh, wherever the origin is). */
function volume({ P, idx }, o) {
  let v = 0;
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => [0, 1, 2].map((i) => P[idx[t + k] * 3 + i] - o[i]));
    v += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
  }
  return v / 6;
}

describe('rows: a model made longer by repeating its own rows', () => {
  it('a slab grows by whole rows, as thick and as wide as it was, and stays closed', () => {
    const made = longer(slab(-1, 1, 0, 3, 0.1, 3), { back: 0, paint: [0, 1], parts: [{ x: [-2, 2], from: 1.25, row: 1, times: 2 }] });
    expect(bounds(made, 1).map((v) => +v.toFixed(4))).toEqual([0, 5]);
    expect(bounds(made, 0)).toEqual([-1, 1]);
    for (const o of [[0, 0, 0], [7, -3, 5]]) expect(volume(made, o)).toBeCloseTo(2 * 5 * 0.1, 4);
  });

  it('a part taken apart is closed on its cut sides, grows by its own rows and moves sideways', () => {
    const parts = [{ x: [-0.5, 0.5], closed: true, from: 0.5, row: 1, times: 2 }, { x: [0.5, 2], shift: -0.2, closed: true, from: 0.5, row: 1, times: 1 }, { x: [-2, -0.5], shift: 0.2, closed: true, from: 0.5, row: 1, times: 1 }];
    const made = longer(slab(-1, 1, 0, 3, 0.1, 3), { back: 0, paint: [0, 1], parts });
    expect(bounds(made, 0).map((v) => +v.toFixed(4))).toEqual([-0.8, 0.8]);
    expect(bounds(made, 1).map((v) => +v.toFixed(4))).toEqual([0, 5]);
    for (const o of [[0, 0, 0], [7, -3, 5]]) expect(volume(made, o)).toBeCloseTo(0.1 * (5 + 2 * 0.5 * 4), 4);
  });

  it('the one plain slice is drawn longer, and a part keeps what overhangs its neighbour up high', () => {
    const parts = [{ x: [-0.5, 0.5], over: 0.05, above: 2, reach: 0.1, closed: true, plain: { from: 2.2, row: 0.2, by: 0.5 }, from: 0.5, row: 1, times: 1 }, { x: [0.5, 2], closed: true, from: 0.5, row: 1, times: 0 }, { x: [-2, -0.5], closed: true, from: 0.5, row: 1, times: 0 }];
    const made = longer(slab(-1, 1, 0, 3, 0.1, 3), { back: 0, paint: [0, 1], parts });
    expect(bounds(made, 1).map((v) => +v.toFixed(4))).toEqual([0, 4.5]);
    const high = [...made.idx].filter((v) => made.P[v * 3 + 1] > 3.2).map((v) => made.P[v * 3]);
    expect([Math.min(...high), Math.max(...high)].map((v) => +v.toFixed(3))).toEqual([-0.6, 0.6]);
  });

  it('a window is cut through, its rim closed, one pane in it', () => {
    const made = longer(slab(-1, 1, 0, 3, 0.1, 3), { back: 0, paint: [0, 1], glass: [0.9, 0.1], windows: [{ ring: [[-0.5, 2], [0.5, 2], [0.5, 2.6], [-0.5, 2.6]], z: 0.05, halo: 0.1 }], parts: [{ x: [-2, 2], from: 0.5, row: 1, times: 0 }] });
    const tris = Array.from({ length: made.idx.length / 3 }, (_, t) => [0, 1, 2].map((k) => Array.from(made.P.subarray(made.idx[t * 3 + k] * 3, made.idx[t * 3 + k] * 3 + 3))));
    const pane = tris.filter((c) => c.every((p) => Math.abs(p[2] - 0.05) < 1e-6));
    expect(pane.length).toBe(2);
    const solid = tris.filter((c) => !pane.includes(c)).flat();
    const shell = { P: Float32Array.from(solid.flat()), idx: Uint32Array.from({ length: solid.length }, (_, i) => i) };
    for (const o of [[0, 0, 0], [7, -3, 5]]) expect(volume(shell, o)).toBeCloseTo(0.1 * (6 - 0.6), 4);
  });

  it('a cut gives both sides the very same points', () => {
    const s = slab(0, 1, 0, 1, 0.1);
    const soup = new Float32Array(s.idx.length * 8);
    for (let i = 0; i < s.idx.length; i++) soup.set([...s.P.slice(i * 3, i * 3 + 3), ...s.N.slice(i * 3, i * 3 + 3), ...s.UV.slice(i * 2, i * 2 + 2)], i * 8);
    const { below, above, edges } = cutSoup(soup, 1, 0.3);
    const on = (a) => new Set(Array.from({ length: a.length / 8 }, (_, i) => a.subarray(i * 8, i * 8 + 3)).filter((p) => p[1] === Math.fround(0.3)).map((p) => `${p[0]},${p[2]}`));
    expect(on(below)).toEqual(on(above));
    expect(edges.length).toBe(8);
  });
});
