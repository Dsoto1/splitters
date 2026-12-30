// Machine housings with eased edges (docs/CONTENT_PIPELINE.md, "Kit props"): an outline whose corners are rounded, and a body cut from it whose two rims
// are chamfered, so that it catches the light at its edges as pressed or cast metal does. Used by the station's computer bank, the fusion generator and the
// canister trolley.
import { quadN } from './geom.mjs';
import { sheet } from './vessel.mjs';

/** A flat outline with its corners rounded: `by[i]` the radius at corner i (0: sharp), `n` flats round each. The curve stays inside the outline. */
export function rounded(outline, by, n = 3) {
  const N = outline.length;
  return outline.flatMap((p, i) => {
    const r = by[i] ?? 0;
    if (!r) return [p];
    const [a, b] = [outline[(i + N - 1) % N], outline[(i + 1) % N]];
    const to = (q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); const k = Math.min(0.48, r / l); return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; };
    const [s, e] = [to(a), to(b)];
    return Array.from({ length: n + 1 }, (_, k) => { const t = k / n; return [0, 1].map((j) => s[j] * (1 - t) ** 2 + 2 * p[j] * t * (1 - t) + e[j] * t * t); });
  });
}

/** A convex outline drawn in by `e` all round (not at the edges `keep`). */
export function drawnIn(outline, e, keep = []) {
  const N = outline.length;
  const area = outline.reduce((s, p, i) => { const q = outline[(i + 1) % N]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
  const side = Math.sign(area);
  const nor = outline.map((p, i) => { const q = outline[(i + 1) % N]; const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(side * (q[1] - p[1])) / l, (side * (p[0] - q[0])) / l]; });
  return outline.map((p, i) => {
    const f = (i + N - 1) % N;
    const [u, v] = [keep.includes(f) ? 0 : e, keep.includes(i) ? 0 : e];
    const [n, o] = [nor[f], nor[i]];
    const det = n[0] * o[1] - n[1] * o[0];
    if (Math.abs(det) < 0.05) return [p[0] - o[0] * Math.max(u, v), p[1] - o[1] * Math.max(u, v)];
    return [p[0] - (u * o[1] - v * n[1]) / det, p[1] - (v * n[0] - u * o[0]) / det];
  });
}

/**
 * A body of one convex cross-section along x (`axis` 0: its points are [z, y]) or z (2: [x, y]) from `t0` to `t1`, its rims chamfered by `e`. `skip`: edges
 * that are not drawn (against something else: no chamfer there either), `ends` [the one at t0, the one at t1]. `edge`: the chamfer's colour.
 */
export function softPrism(m, axis, outline, t0, t1, e, colour, { skip = [], ends = [true, true], edge = colour } = {}) {
  const N = outline.length;
  const at = ([u, y], t) => (axis === 0 ? [t, y, u] : [u, y, t]);
  const area = outline.reduce((s, p, i) => { const q = outline[(i + 1) % N]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
  const inner = drawnIn(outline, e, skip);
  const [a, b] = [ends[0] ? t0 + e : t0, ends[1] ? t1 - e : t1];
  outline.forEach((p, i) => {
    if (skip.includes(i)) return;
    const q = outline[(i + 1) % N];
    const [nu, ny] = [(q[1] - p[1]) * Math.sign(area), (p[0] - q[0]) * Math.sign(area)];
    const l = Math.hypot(nu, ny) || 1;
    const n = (t) => (axis === 0 ? [t, ny / l, nu / l] : [nu / l, ny / l, t]);
    quadN(m, at(p, a), at(q, a), at(q, b), at(p, b), n(0), colour);
    const j = (i + 1) % N;
    if (ends[0]) quadN(m, at(p, a), at(q, a), at(inner[j], t0), at(inner[i], t0), n(-1), edge);
    if (ends[1]) quadN(m, at(p, b), at(q, b), at(inner[j], t1), at(inner[i], t1), n(1), edge);
  });
  for (const [t, s, on] of [[t0, -1, ends[0]], [t1, 1, ends[1]]]) if (on) sheet(m, inner.map((p) => at(p, t)), axis === 0 ? [s, 0, 0] : [0, 0, s], colour);
}
