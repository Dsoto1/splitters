// What hangs from eaves, beams and lines (kit-prop type `hanging`; docs/coordination/2026-12-30-hangings.md): an edge of palm leaves or thatch for a roof, a
// dyed cloth in folds, and a curtain of single vines. Each has its flat back on −z and its front on +z, the foot of its box at y 0, and fills its box: the
// middle of its top edge at the back is (0, height, −depth / 2). Nobody collides with them, nothing moves or glows.
import { cross, norm, sub } from '../env/mesh.mjs';
import { noise3 } from '../env/noise.mjs';
import { rng as stream } from '../env/rng.mjs';
import { box, clamp01, hex, mix3, quadN, scale3, triN } from './geom.mjs';
import { piece } from './oddments.mjs';

const lerp = (a, b, t) => a + (b - a) * t;
const rng = (seed) => { const s = stream(seed); return (a = 0, b = 1) => s.range(a, b); };

/**
 * A row of hanging leaves for the edge of a roof: a bound band at the top, three rows of long narrow leaves under it, the front two seen from outside, the
 * last from under the roof. Side by side the pieces join: in every other row the leaf at each end is one half of a leaf, cut in its middle, and the next
 * piece brings the other half. `g.leaves`: how many to a metre at each level; `g.drop`: [shortest, longest]. `look`: `leaf`, `dark` (at the band), `tip`, `band`.
 */
export const leafEdgeMesh = piece((m, seed, size, g, look, level) => {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const [leaf, dark, tip, band] = [look.leaf, look.dark, look.tip, look.band].map(hex);
  const rows = [[Z - 0.022, 1, 1, 1], [0, 1, 0.86, 1.12], [-Z + 0.01, -1, 0.72, 1]].slice(0, level === 2 ? 2 : 3); // [z, the side it is seen from, how light, how long]
  if (level === 2) rows[1] = [-Z + 0.01, -1, 0.72, 1];
  rows.forEach(([row, face, light, long], k) => {
    const n = w * (k && level < 2 ? 2 * Math.round(g.leaves[level] * 0.725) : g.leaves[level]); // (an even number to the metre; the rows behind have more and plainer leaves)
    const pitch = w / n;
    const r = rng(seed + 17 * k);
    const half = k % 2 === 1; // (this row stands half a leaf along)
    const ends = rng(g.ends + k); // both halves of a leaf cut at the end: one leaf, in either length and every look
    const joint = [ends(0.45, 0.8), ends(0.9, 1.05)];
    for (let i = 0; i < n + (half ? 1 : 0); i++) {
      const cut = half && (i === 0 || i === n);
      const x = -X + (i + (half ? 0 : 0.5)) * pitch;
      const [share, shade] = cut ? joint : [half && i === 2 ? 1 : r(0, 0.85), r(0.8, 1.15)]; // (one leaf to the foot of the box in either length, so both are drawn to one scale)
      const end = h - Math.min(h, lerp(g.drop[0], g.drop[1], share) * long);
      const z0 = row - face * (i % 2) * [0.006, 0.014, 0.02][level]; // (every other leaf lies behind its neighbours)
      const sway = cut ? 0 : r(-0.7, 0.7) * pitch;
      const out = face > 0 ? z0 + (k ? 0.03 : 0.022) : z0;
      const [a, b] = [pitch * 0.5, pitch * (level < 2 ? 0.46 : 0.6)]; // (half its width at the band and lower down)
      const turn = cut ? 0 : r(-0.35, 0.35) * pitch; // (it hangs a little turned)
      const keep = (v) => Math.min(X, Math.max(-X, v));
      const mid = lerp(h, end, 0.6);
      const c = (p) => { const t = clamp01((h - p[1]) / (h - end)); return scale3(mix3(mix3(dark, leaf, clamp01(t * 2.4)), tip, clamp01(t * 1.7 - 0.75)), shade * light); };
      // A fold along its middle: one half lighter than the other.
      const fold = 0.007 * face;
      if (k && level < 2) {
        const [l, q] = [cut && i === 0 ? 0 : 1, cut && i === n ? 0 : 1];
        const at = (o, y, e, z) => [keep(x + o + e), y, face > 0 ? z : z0];
        const [t0, t1, m0, m1] = [at(0, h - 0.05, -a * l, z0), at(0, h - 0.05, a * q, z0), at(sway * 0.4, mid, -b * l, out - turn), at(sway * 0.4, mid, b * q, out + turn)];
        quadN(m, t0, t1, m1, m0, [0, 0, face], c);
        triN(m, m0, m1, at(sway, end, 0, out), [0, 0, face], c);
        continue;
      }
      for (const s of [-1, 1]) {
        if (cut && s === (i === 0 ? -1 : 1)) continue;
        const col = (p) => scale3(c(p), s > 0 ? 1.1 : 0.86);
        const [p0, p1, p2] = [[x, h - 0.05, z0], [x + sway * 0.4, mid, out], [keep(x + sway), end, out]];
        const [q0, q1] = [[keep(x + s * a), h - 0.05, z0 - (face > 0 ? fold : 0)], [keep(x + sway * 0.4 + s * b), mid, out - (face > 0 ? fold : 0)]];
        if (level === 2) triN(m, q0, p0, p2, [0, 0, face], col);
        else { quadN(m, p0, q0, q1, p1, [0, 0, face], col); triN(m, p1, q1, p2, [0, 0, face], col); }
      }
    }
  });
  // The band the leaves are bound to, the same all along and at both ends.
  const yb = h - 0.07;
  // (Far off the leaves are few: what closes the gaps between them under the band.)
  if (level === 2) for (const f of [1, -1]) quadN(m, [-X, h - 0.24, f * (Z - 0.05)], [X, h - 0.24, f * (Z - 0.05)], [X, h - 0.05, f * (Z - 0.05)], [-X, h - 0.05, f * (Z - 0.05)], [0, 0, f], (p) => scale3(mix3(dark, leaf, p[1] < yb - 0.1 ? 0.4 : 0.1), f > 0 ? 0.9 : 0.65));
  const lit = (k) => (p) => scale3(band, k * (p[1] > h - 0.01 ? 1.1 : 0.85));
  quadN(m, [-X, yb, Z], [X, yb, Z], [X, h, Z - 0.02], [-X, h, Z - 0.02], [0, 0, 1], lit(1));
  quadN(m, [-X, h, -Z], [X, h, -Z], [X, h, Z - 0.02], [-X, h, Z - 0.02], [0, 1, 0], lit(1.05));
  quadN(m, [-X, yb, -Z], [X, yb, -Z], [X, yb, Z], [-X, yb, Z], [0, -1, 0], lit(0.5));
  quadN(m, [-X, yb, -Z], [X, yb, -Z], [X, h, -Z], [-X, h, -Z], [0, 0, -1], lit(0.7));
  // Cord round it, once in every 25 cm.
  if (level === 0) for (let i = 0; i < Math.round(w * 4); i++) {
    const x = -X + (i + 0.5) * 0.25;
    quadN(m, [x - 0.012, yb - 0.004, Z + 0.004], [x + 0.012, yb - 0.004, Z + 0.004], [x + 0.012, h, Z - 0.015], [x - 0.012, h, Z - 0.015], [0, 0, 1], scale3(dark, 0.8));
  }
});

/**
 * A plain dyed cloth hung by its top hem, in soft upright folds that open towards its foot. `g.folds`: how many; `g.rows`: where its lines of points lie at
 * each level, from the foot (0) to the top (1). Both sides lie in one sheet. `look`: `cloth`, `hem`, `cord`; with a `band` (a colour), a border of that
 * colour a hand's breadth over the foot with a row of teeth on it, as if the dye had been kept off it (BAND).
 */
/**
 * A banded cloth: its rows and the points of a fold at each level (fewer than a plain one's, so that it stays within the same budget), which gap between
 * two rows is the border and which its teeth (middle: border alone), and how pale the foot is far off, where there is no room for a band.
 */
const BAND = { rows: [[0, 0.055, 0.095, 0.165, 1], [0, 0.055, 0.13, 1], [0, 1]], per: [4, 2, 1], border: 1, teeth: [2, -1, -1], far: 0.15 };
export const dyeClothMesh = piece((m, seed, size, g, look, level) => {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const [cloth, hem, cord] = [look.cloth, look.hem, look.cord].map(hex);
  const r = rng(seed);
  const n1 = noise3(seed + 5);
  // Folds of unequal widths and depths: a crest, its sides, a hollow.
  const widths = Array.from({ length: g.folds }, () => r(0.75, 1.3));
  const deep = Array.from({ length: g.folds + 1 }, () => r(0.72, 1));
  const total = widths.reduce((a, b) => a + b, 0);
  const cols = [];
  const banded = look.band ? hex(look.band) : null;
  const per = banded ? BAND.per[level] : level === 0 ? 6 : 2;
  let at = 0;
  widths.forEach((f, i) => {
    for (let q = 0; q < per; q++) cols.push([(at + (f * q) / per) / total, Math.cos((q / per) * 2 * Math.PI) * deep[i]]);
    at += f;
  });
  cols.push([1, deep[g.folds]]);
  const plan = level === 2 ? [[0, 0], [1, 0]] : cols;
  const rows = banded ? BAND.rows[level] : g.rows[level];
  // Gathered at the hem, open at the foot; between the points it hangs from, the hem sinks a little.
  const point = ([u, f], t) => {
    const open = level === 2 ? 0 : 0.42 + 0.58 * clamp01((1 - t) * 1.6);
    const sag = 0.018 * Math.abs(Math.sin(u * Math.round(w * 2) * Math.PI)) * t ** 6;
    const foot = level === 2 ? 0 : 0.014 * (1 + n1(u * w * 2.2, 0.4, 2)) * (1 - t) ** 4;
    return [lerp(-X, X, u) + 0.012 * (1 - t) * n1(u * 5, 0, 7) * Math.min(1, u * 8, (1 - u) * 8), h * t - sag + foot, 0.008 + f * open * (Z - 0.022)];
  };
  const P = rows.map((t) => plan.map((c) => point(c, t)));
  // (A banded one at the middle level: up to the band it hangs straight from crest to crest, two gaps for the triangles of one.)
  const straight = banded && level === 1 ? 2 : -1;
  for (let j = 0; j <= straight; j++) for (let i = 1; i < plan.length; i += 2) P[j][i] = P[j][i - 1].map((v, x) => (v + P[j][i + 1][x]) / 2);
  // Rounded: each corner takes the mean of the faces round it.
  const N = P.map((row, j) => row.map((_, i) => {
    const [a, b, c, e] = [row[Math.max(0, i - 1)], row[Math.min(row.length - 1, i + 1)], P[Math.max(0, j - 1)][i], P[Math.min(P.length - 1, j + 1)][i]];
    return norm(cross(sub(b, a), sub(e, c)));
  }));
  const colour = (i, j, k, dye = null) => {
    const [, f] = plan[i];
    const t = rows[j];
    const hollow = level === 2 ? 0.94 : 0.8 + 0.24 * clamp01((f * k + 1) / 2); // (darker in its hollows, paler where the dye wore on the crests)
    const worn = 1 + 0.07 * n1(P[j][i][0] * 1.7, P[j][i][1] * 1.3, 3);
    const sewn = level < 2 && j === 0;
    return scale3(dye ?? (sewn ? hem : cloth), hollow * worn * (0.93 + 0.1 * t));
  };
  // What a point of a banded cloth is dyed: far off the border is a paler foot.
  const plain = (j) => (!banded || (level < 2 && j === 0) ? null : level === 2 && j === 0 ? mix3(cloth, banded, BAND.far) : cloth);
  for (const k of [1, -1]) {
    const id = P.map((row, j) => row.map((p, i) => m.vertex(p, scale3(N[j][i], k), [0, 0], colour(i, j, k, plain(j)))));
    for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < plan.length; i++) {
      const step = j < straight ? 2 : 1;
      if (i % step) continue;
      if (banded && level < 2 && (j === BAND.border || j === BAND.teeth[level])) {
        // The border, and the teeth on it: each cell cut from corner to corner, turn about, one half pale. (Points of their own: the colours meet in an edge.)
        const e = i + step;
        const [low, high] = i % 2 ? [[[i, j], [e, j], [i, j + 1]], [[e, j], [e, j + 1], [i, j + 1]]] : [[[i, j], [e, j], [e, j + 1]], [[i, j], [e, j + 1], [i, j + 1]]];
        for (const [half, dye] of [[low, banded], [high, j === BAND.border ? banded : cloth]]) {
          const t = half.map(([a, b]) => m.vertex(P[b][a], scale3(N[b][a], k), [0, 0], colour(a, b, k, dye)));
          m.tri(...(k > 0 ? t : [t[0], t[2], t[1]]));
        }
        continue;
      }
      const q = [id[j][i], id[j][i + step], id[j + 1][i + step], id[j + 1][i]];
      if (k > 0) m.quad(...q); else m.quad(q[0], q[3], q[2], q[1]); // (cut along the same diagonal as the front, or the back shows through at a fold's edge)
    }
  }
  // Loops of cord at the points it hangs from: they reach the wall, the cloth stays a finger's breadth clear of it (its hollows flickered through the wall's face).
  const loops = Math.round(w * 2);
  if (level < 2) for (let i = 0; i <= loops; i++) {
    const x = Math.min(X - 0.012, Math.max(0.012 - X, lerp(-X, X, i / loops)));
    box(m, [x - 0.012, h - 0.03, -Z], [x + 0.012, h, 0.004], cord, level ? ['nz', 'pz', 'ny'] : ['nz', 'pz']);
  }
});

/**
 * Single vines hanging side by side with room between them: a thin stem each, leaves in turn to either side, no net and nothing behind. `g.strands`: how many;
 * `g.leaves`: how many on the longest at each level. Two leaves in five are seen from behind. `look`: `stem`, `leaf`, `young`, `dark`.
 */
export const vineStrandsMesh = piece((m, seed, size, g, look, level) => {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const [stem, leaf, young, dark] = [look.stem, look.leaf, look.young, look.dark].map(hex);
  for (let i = 0; i < g.strands; i++) {
    const r = rng(seed + 131 * i);
    const x0 = lerp(-X, X, (i + 0.5 + r(-0.22, 0.22)) / g.strands);
    const z0 = lerp(-Z * 0.6, Z * 0.6, ((i * 2) % 5) / 4);
    const long = [1, 0.58, 0.82, 0.42, 0.93, 0.5, 0.74, 0.34][i % 8] * r(0.96, 1.01); // (each ends at a height of its own)
    const end = Math.max(0.07, h * (1 - long)); // (room for the last leaf)
    const [ph, sway, off] = [r(0, 6), r(0.015, 0.045), r(0, 0.9)];
    const on = (t) => [x0 + sway * Math.sin(ph + t * 5) * Math.min(1, t * 3), lerp(h, end, t), z0 * Math.min(1, 0.4 + t)];
    const shade = r(0.85, 1.12);
    const segs = [3, 2, 1][level];
    const wide = [0.007, 0.008, 0.01][level];
    for (let q = 0; q < segs; q++) {
      const [a, b] = [on(q / segs), on((q + 1) / segs)];
      const [wa, wb] = [wide * (1 - (0.6 * q) / segs), wide * (1 - (0.6 * (q + 1)) / segs)];
      for (const f of [1, -1]) quadN(m, [a[0] - wa, a[1], a[2]], [a[0] + wa, a[1], a[2]], [b[0] + wb, b[1], b[2]], [b[0] - wb, b[1], b[2]], [0, 0, f], scale3(stem, shade * (f > 0 ? 1 : 0.8)));
    }
    const n = Math.max(2, Math.round(g.leaves[level] * long));
    for (let q = 0; q < n; q++) {
      const t = clamp01((q + off + r(-0.35, 0.35)) / (n - 0.3) + 0.01) ** (level === 0 ? 1.45 : 1.2); // (close together at the top, fewer downwards)
      const o = on(t);
      const s = r() < (q % 2 ? 0.8 : 0.2) ? 1 : -1;
      const face = q % 5 === 1 || q % 5 === 3 ? -1 : 1;
      const size1 = [r(0.105, 0.15), r(0.15, 0.19), r(0.22, 0.27)][level] * (1 - 0.35 * t);
      const lean = r(0.25, 1.0); // (from straight down to out to the side)
      const [dx, dy] = [s * Math.sin(lean), -Math.cos(lean)];
      const [px, py] = [-dy, dx];
      const spread = size1 * (level === 0 ? 0.35 : 0.34);
      const clampAll = (p) => [Math.min(X, Math.max(-X, p[0])), Math.min(h, Math.max(0, p[1])), Math.min(Z, Math.max(-Z, p[2]))];
      const lift = face * r(0.015, 0.04);
      const root = clampAll(o);
      const tipAt = clampAll([o[0] + dx * size1, o[1] + dy * size1, o[2] + lift * 0.3]);
      // Half a leaf, from its root: round at the base, widest just under it, then drawn out to the tip; the halves fold up from the middle.
      const side = (k, along, wide) => clampAll([o[0] + dx * size1 * along + k * px * spread * wide, o[1] + dy * size1 * along + k * py * spread * wide, o[2] + lift * wide]);
      const c = scale3(mix3(mix3(leaf, dark, r(0, 0.45)), young, clamp01(t * 1.5 - 0.75)), shade);
      const col = (k) => (p) => scale3(c, (k > 0 ? 1.12 : 0.84) * (p === root ? 0.7 : 1));
      const round = level === 0 && t < 0.62; // (the small young leaves at the ends are plain)
      for (const k of [1, -1]) {
        if (round) triN(m, root, side(k, -0.07, 0.62), side(k, 0.17, 1), [0, 0, face], col(k));
        triN(m, root, side(k, round ? 0.17 : 0.24, 1), tipAt, [0, 0, face], col(k));
      }
    }
  }
});
