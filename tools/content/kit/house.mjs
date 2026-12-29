// House interiors (kit-prop type `house`, docs/CONTENT_PIPELINE.md, "Kit props"; docs/coordination/2026-12-28-house-interiors.md): what furnished rooms
// still took from the old house pack: a desk and a floor lamp, two open shelves, two plants, a counter with its oven and larder, a slim fridge, a club
// chair with its sofa, a sofa with rolled arms, a bar stool, a bin with a lid, tables on turned feet and a chandelier with glass shades. Each has the size,
// the front (+z) and about the outline of the piece it can stand in for (tools/content/compare-pieces.mts). The lamps' glass glows steadily at night
// (`panes`: kit/lamps.mjs) and lights nothing round it. Nothing moves, nothing is written on them.
import { cross, norm, sub } from '../env/mesh.mjs';
import { noise3 } from '../env/noise.mjs';
import { rng } from '../env/rng.mjs';
import { Mesh, bare, box, clamp01, groundShade, hex, lathe, mix3, quadN, scale3, triN } from './geom.mjs';
import { woodTone } from './crate.mjs';
import { along, fill, sheet, skin, tube } from './vessel.mjs';
import { lit } from './roads.mjs';
import { apart, layerStep } from './coplanar.mjs';


const TAU = Math.PI * 2;
const WOOD = { jitter: 0.04, grime: 0.2, groundReach: 0.3 };

// ---------------------------------------------------------------- shared parts

/** Turned about any axis: `rows` [[radius, how far along `dir` from `o`] …], followed so that the outside lies to the left. Smooth, but for the rows in `hard`. */
export function spun(m, o, dir, rows, seg, colour, { hard = [], phase = 0 } = {}) {
  const d = norm(dir);
  const u = norm(cross(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], d));
  const v = cross(d, u);
  const P = rows.map(([r, t]) => Array.from({ length: seg }, (_, k) => { const a = phase + (k / seg) * TAU; return [0, 1, 2].map((i) => o[i] + d[i] * t + (u[i] * Math.cos(a) + v[i] * Math.sin(a)) * r); }));
  // (`skin` looks outward when its columns run counter-clockwise seen from the end the rows lead to.)
  skin(m, P.map((row) => [...row].reverse()), colour, { wrap: true, hard });
  return P;
}

/**
 * A stuffed block with rounded edges: from `lo` to `hi`, its edges drawn in by `r`. `bend(p)` moves its corners (a back that leans, an arm that slopes).
 * `under`: its underside is drawn too.
 */
export function pillow(m, lo, hi, r, colour, level, { bend = (p) => p, under = false } = {}) {
  const [cx, cz] = [(lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2];
  const [hx, hz, H] = [(hi[0] - lo[0]) / 2, (hi[2] - lo[2]) / 2, hi[1] - lo[1]];
  const n = [3, 2, 1][level];
  const ring = (y, i) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sz], k) => {
    const [ax, az] = [hx - i, hz - i];
    if (n === 1) return [bend([cx + sx * ax, y, cz + sz * az])];
    const q = Math.min(r * (n === 3 ? 1.5 : 1), ax * 0.9, az * 0.9);
    return Array.from({ length: n }, (_, j) => { const a = ((k + j / (n - 1)) * Math.PI) / 2; return bend([cx + sx * (ax - q) + Math.cos(a) * q, y, cz + sz * (az - q) + Math.sin(a) * q]); });
  });
  const e = Math.min(r, H * 0.45);
  const rows = level === 0 ? [[lo[1], e * 0.6], [lo[1] + e * 0.6, 0], [hi[1] - e, 0], [hi[1] - e * 0.3, e * 0.3], [hi[1], e]] : level === 1 ? [[lo[1], 0], [hi[1] - e, 0], [hi[1], e * 0.8]] : [[lo[1], 0], [hi[1], 0]];
  const P = rows.map(([y, i]) => ring(y, i));
  const flat = level === 2 ? { hard: rows.map((_, i) => i), seam: () => true } : {};
  skin(m, P, colour, { wrap: true, ...flat });
  const top = P[P.length - 1];
  sheet(m, top, norm(cross(sub(top[2 % top.length], top[0]), sub(top[1], top[0]))).map((v, i, a) => (a[1] < 0 ? -v : v)), colour);
  if (under) sheet(m, P[0], [0, -1, 0], colour);
}

/** Cloth or leather: paler above, darker towards the floor, a little uneven. */
export function covered(seed, c, k = 1) {
  const n = noise3(seed + 41);
  return (p, q) => scale3(c, k * groundShade(p[1], 0.35, 0.78) * (0.95 + 0.07 * n(p[0] * 5, p[1] * 5, p[2] * 5)) * (0.94 + 0.1 * clamp01(q[1])));
}

/** A front of a kitchen unit or a cupboard, `o` proud of the carcass at `z`, a dark line round it. */
function front(m, [x0, y0, x1, y1], z, o, colour, level) {
  if (level === 0) quadN(m, [x0 - 0.005, y0 - 0.005, z + 0.0015], [x1 + 0.005, y0 - 0.005, z + 0.0015], [x1 + 0.005, y1 + 0.005, z + 0.0015], [x0 - 0.005, y1 + 0.005, z + 0.0015], [0, 0, 1], (p) => scale3(typeof colour === 'function' ? colour(p, [0, 0, 1]) : colour, 0.32));
  if (level < 2) box(m, [x0, y0, z], [x1, y1, z + o], colour, ['nz']);
  else quadN(m, [x0, y0, z + o], [x1, y0, z + o], [x1, y1, z + o], [x0, y1, z + o], [0, 0, 1], colour);
}

/** A bar for a pull, from [x0, y0] to [x1, y1] in front of `z`, on two short feet. */
function pull(m, [x0, y0], [x1, y1], z, metal, level) {
  const [t, s] = [0.007, 0.03];
  const up = Math.abs(y1 - y0) > Math.abs(x1 - x0);
  box(m, [Math.min(x0, x1) - (up ? t : 0), Math.min(y0, y1) - (up ? 0 : t), z + s - t], [Math.max(x0, x1) + (up ? t : 0), Math.max(y0, y1) + (up ? 0 : t), z + s + t], (p, n) => scale3(metal, n[1] > 0.5 ? 1.15 : 0.95), level === 1 ? ['nz'] : []);
  if (level === 0) for (const e of [0.12, 0.88]) { const [x, y] = [x0 + (x1 - x0) * e, y0 + (y1 - y0) * e]; box(m, [x - 0.005, y - 0.005, z - 0.002], [x + 0.005, y + 0.005, z + s - t], scale3(metal, 0.8), ['nz', 'pz']); }
}

/** Painted metal or board: a shade darker at the floor, a little uneven. */
export function painted(seed, c, k = 1) {
  const n = noise3(seed + 7);
  return (p) => scale3(c, k * groundShade(p[1], 0.3, 0.84) * (0.97 + 0.05 * n(p[0] * 2.3, p[1] * 2.3, p[2] * 2.3)));
}

// ---------------------------------------------------------------- lamps

/** A desk lamp: a round foot, a bent neck, a bell shade that looks down and to the front, its glass inside. `look`: `paint`, `metal` (the neck), `glass`. */
export function deskLampMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [paint, metal, glass] = [hex(look.paint), hex(look.metal), hex(look.glass)];
  const seg = [16, 9, 6][level];
  const z0 = -0.085;
  spun(m, [0, 0, z0], [0, 1, 0], level === 0 ? [[0.088, 0], [0.09, 0.008], [0.082, 0.02], [0.024, 0.027], [0.013, 0.042], [0, 0.043]] : [[0.09, 0], [0.08, 0.02], [0, 0.034]], seg, (p, n) => scale3(paint, 0.95 + 0.15 * clamp01(n[1])), { hard: level === 0 ? [] : [1] });
  const neck = [[0, 0.03, z0], [0, 0.2, z0 - 0.004], [0, 0.31, z0 + 0.006], [0, 0.385, z0 + 0.04], [0, 0.42, z0 + 0.09]];
  tube(m, level === 0 ? neck : level === 1 ? [neck[0], neck[2], neck[4]] : [neck[0], neck[4]], 0.0085, [7, 4, 3][level], (p, n) => scale3(metal, 0.85 + 0.25 * clamp01(n[1] + 0.4)));
  // The shade: a bell, its mouth down and forward; inside pale, the glass a hand's width in.
  const [o, dir] = [[0, 0.436, 0.0], [0, -0.62, 0.78]];
  const out = level === 0 ? [[0.0, -0.028], [0.02, -0.026], [0.028, 0.004], [0.05, 0.035], [0.076, 0.085], [0.086, 0.142]] : level === 1 ? [[0.0, -0.026], [0.028, 0.0], [0.074, 0.08], [0.086, 0.142]] : [[0.018, -0.02], [0.086, 0.142]];
  spun(m, o, dir, out, seg, (p, n) => scale3(paint, 0.92 + 0.2 * clamp01(n[1])));
  if (level < 2) spun(m, o, dir, [[0.083, 0.139], [0.05, 0.072]], seg, () => mix3(glass, [1, 1, 1], 0.25));
  const at = level < 2 ? [0.052, 0.075] : [0.084, 0.138];
  const d = norm(dir);
  const u = [1, 0, 0];
  const v = cross(d, u);
  lit(m, Array.from({ length: Math.min(seg, 8) }, (_, k) => { const a = (k / Math.min(seg, 8)) * TAU; return [0, 1, 2].map((i) => o[i] + d[i] * at[1] + (u[i] * Math.cos(a) + v[i] * Math.sin(a)) * at[0]); }), d, glass, 1);
  if (level === 0) spun(m, [0, 0.42, z0 + 0.09], [0, 0.2, 1], [[0.013, -0.012], [0.013, 0.012]], 8, () => scale3(metal, 0.9));
  return fill(apart(m, layerStep(size, level)), size);
}

/** A floor lamp: a round foot, a thin pole, a shade open at both ends that glows, its pale glass seen from above. `look`: `foot`, `pole`, `shade`, `glass`. */
export function floorLampMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const h = size[1];
  const [foot, pole, shade, glass] = ['foot', 'pole', 'shade', 'glass'].map((k) => hex(look[k]));
  const seg = [18, 10, 6][level];
  spun(m, [0, 0, 0], [0, 1, 0], level === 0 ? [[0.138, 0], [0.14, 0.012], [0.128, 0.024], [0.03, 0.034], [0.014, 0.06], [0, 0.061]] : [[0.14, 0], [0.13, 0.022], [0, 0.04]], seg, (p, n) => scale3(foot, 0.92 + 0.16 * clamp01(n[1])));
  tube(m, [[0, 0.03, 0], [0, 1.44, 0]], 0.011, [8, 5, 3][level], () => pole);
  const [y0, y1, r0, r1] = [1.29, h, 0.147, 0.108];
  const ring = (r, y) => Array.from({ length: seg }, (_, k) => { const a = (k / seg) * TAU; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
  const [A, B] = [ring(r0, y0), ring(r1, y1)];
  // (The shade's cloth lets some of the light through; its inside is brighter.)
  for (let k = 0; k < seg; k++) {
    const j = (k + 1) % seg;
    const a = ((k + 0.5) / seg) * TAU;
    lit(m, [A[k], A[j], B[j], B[k]], [Math.cos(a), 0.12, Math.sin(a)], scale3(shade, k % 2 && level === 0 ? 0.96 : 1), 0.42);
  }
  if (level < 2) for (const [r, y, dy] of [[r0, y0, 0.012], [r1, y1, -0.012]]) { const [a, b] = [ring(r + 0.003, y), ring(r + 0.003, y + dy)]; for (let k = 0; k < seg; k++) { const j = (k + 1) % seg; const t = ((k + 0.5) / seg) * TAU; quadN(m, a[k], a[j], b[j], b[k], [Math.cos(t), 0, Math.sin(t)], scale3(shade, 0.72)); } }
  for (const [r, y, n] of [[r1 - 0.01, y1 - 0.03, 1], [r0 - 0.012, y0 + 0.03, -1]].slice(0, level === 2 ? 1 : 2)) lit(m, ring(r, y).filter((_, k) => level > 0 || k % 2 === 0), [0, n, 0], glass, 0.9);
  if (level < 2) for (const [r, y, q] of [[r0, y0, 0.03], [r1, y1, -0.03]]) { const [a, b] = [ring(r - 0.003, y), ring(r - 0.012, y + q)]; for (let k = 0; k < seg; k++) { const j = (k + 1) % seg; const t = ((k + 0.5) / seg) * TAU; quadN(m, a[k], a[j], b[j], b[k], [-Math.cos(t), 0, -Math.sin(t)], mix3(shade, glass, 0.6)); } }
  if (level === 0) for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU + 0.4; tube(m, [[0, 1.42, 0], [Math.cos(a) * 0.128, 1.44, Math.sin(a) * 0.128]], 0.003, 3, () => scale3(pole, 0.8)); }
  return fill(apart(m, layerStep(size, level)), size);
}

/** A chandelier: a plate at the ceiling, a turned stem, arms that swing down and up again, a glass shade open to the top on each. `g.arms`. `look`: `metal`, `glass`. */
export function glassChandelierMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [w, h] = size;
  const [metal, glass] = [hex(look.metal), hex(look.glass)];
  const col = (k = 1) => (p, n) => scale3(metal, k * (0.86 + 0.22 * clamp01(n[1] * 0.5 + 0.5)));
  const seg = [12, 7, 4][level];
  spun(m, [0, 0, 0], [0, 1, 0], level === 0
    ? [[0, 0.3], [0.025, 0.305], [0.045, 0.34], [0.075, 0.4], [0.085, 0.46], [0.07, 0.52], [0.03, 0.56], [0.022, 0.62], [0.036, 0.66], [0.022, 0.7], [0.02, 0.88], [0.04, 0.9], [0.24, 0.93], [0.25, 0.945], [0.25, h]]
    : level === 1 ? [[0, 0.3], [0.08, 0.42], [0.075, 0.5], [0.024, 0.58], [0.024, 0.9], [0.25, 0.94], [0.25, h]] : [[0, 0.3], [0.08, 0.45], [0.024, 0.6], [0.024, 0.92], [0.25, h]], seg, col());
  sheet(m, Array.from({ length: seg }, (_, k) => { const a = (k / seg) * TAU; return [Math.cos(a) * 0.25, h, Math.sin(a) * 0.25]; }), [0, 1, 0], scale3(metal, 0.8));
  const R = w / 2 - 0.15;
  for (let k = 0; k < g.arms; k++) {
    const a = (k / g.arms) * TAU + TAU / 12;
    const at = (d, y) => [Math.cos(a) * d, y, Math.sin(a) * d];
    const path = [[0.06, 0.46], [0.16, 0.4], [0.27, 0.2], [0.38, 0.07], [0.5, 0.045], [R - 0.02, 0.13], [R, 0.27]].map(([d, y]) => at(d, y));
    tube(m, level === 0 ? path.filter((_, i) => i !== 4) : level === 1 ? [path[0], path[2], path[4], path[6]] : [path[0], path[3], path[6]], 0.014, [5, 4, 3][level], col());
    const o = at(R, 0);
    // The cup, then the shade: glass, its rim turned out; a pale bulb inside.
    const cup = level === 0 ? [[0, 0.25], [0.03, 0.255], [0.052, 0.29], [0.05, 0.305]] : [[0.012, 0.25], [0.052, 0.3]];
    if (level < 2) spun(m, o, [0, 1, 0], cup, Math.max(6, seg - 3), col(0.95));
    const S = [10, 6, 4][level];
    const rows = level === 0 ? [[0.05, 0.295], [0.088, 0.36], [0.105, 0.44], [0.118, 0.5], [0.15, 0.56]] : [[0.05, 0.27], [0.105, 0.43], [0.15, 0.56]].filter((_, i) => level === 1 || i !== 1);
    const ring = ([r, y]) => Array.from({ length: S }, (_, j) => { const t = (j / S) * TAU + a; return [o[0] + Math.cos(t) * r, y, o[2] + Math.sin(t) * r]; });
    bare(m, () => { for (let i = 0; i + 1 < rows.length; i++) {
      const [A, B] = [ring(rows[i]), ring(rows[i + 1])];
      for (let j = 0; j < S; j++) { const q = (j + 1) % S; const t = ((j + 0.5) / S) * TAU + a; lit(m, [A[j], A[q], B[q], B[j]], norm([Math.cos(t), (rows[i][0] - rows[i + 1][0]) / (rows[i + 1][1] - rows[i][1]), Math.sin(t)]), scale3(glass, i ? 1 : 0.93), 0.55); }
    } });
    // Looking in from above: the lit floor of the shade, a little under its rim.
    const last = rows[rows.length - 1];
    bare(m, () => lit(m, ring([last[0] * 0.9, last[1] - 0.03]), [0, 1, 0], glass, 0.8));
  }
  return fill(apart(m, layerStep(size, level)), size);
}

// ---------------------------------------------------------------- shelves

/**
 * An open shelf of boards. `g`: `boards` [[x0, x1, y] …] (their upper sides), `ups` [[x, y0, y1] …] (uprights' middles), `t` (how thick), `closed` [[x0, x1, y0, y1] …] (bays
 * with a front), `things` [[x, y, 'books' | 'files' | 'box' | 'lying', how wide, how high] …]: the same in every look, since all looks share their boxes. `look`: `wood`, `tone`
 * ('paint': no grain), `things` (colours), `metal`. Collides as it is drawn, board by board: one sees and shoots through its open bays.
 */
export function openShelfMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const r = rng(seed);
  const [w, , d] = size;
  const Z = d / 2;
  const T = g.t / 2;
  const base = hex(look.wood);
  const boxes = [];
  const tone = (k, s) => (look.tone === 'paint' ? painted(seed + s, base, k) : woodTone(scale3(base, k), r, WOOD, seed + s));
  const draw = () => {
    for (const [i, [x, y0, y1]] of g.ups.entries()) { const c = tone(0.97, i); boxes.push([x - T, y0, -Z, x + T, y1, Z]); along(m, [0, 1, 0], () => box(m, [x - T, y0, -Z], [x + T, y1, Z], (p, n) => scale3(c(p), Math.abs(n[2]) > 0.5 ? 1.06 : 1), y0 <= 0 ? ['ny'] : [])); }
    for (const [i, [x0, x1, y]] of g.boards.entries()) {
      boxes.push([x0, y - g.t, -Z, x1, y, Z]);
      // (From afar every other board; nobody sees the low ones from below.)
      if (level === 2 && i % 2 && y < size[1] - 1e-6 && g.boards.length > 6) continue;
      const c = tone(1, 20 + i);
      const top = y >= size[1] - 1e-6;
      along(m, [1, 0, 0], () => box(m, [x0, y - g.t, -Z + (top ? 0 : 0.006)], [x1, y, Z - (top ? 0 : 0.008)], (p, n) => scale3(c(p), n[1] > 0.5 ? 1.05 : n[1] < -0.5 ? 0.7 : 1), level > 0 && y < 1.5 ? ['nx', 'px', 'ny'] : ['nx', 'px']));
    }
    for (const [i, [x0, x1, y0, y1]] of (g.closed ?? []).entries()) {
      const c = tone(1.02, 40 + i);
      boxes.push([x0, y0, -Z, x1, y1, Z]);
      box(m, [x0, y0, -Z + 0.02], [x1, y1, Z - 0.02], c, ['nx', 'px', 'ny', 'py']);
      front(m, [x0 + 0.012, y0 + 0.012, x1 - 0.012, y1 - 0.012], Z - 0.02, 0.012, (p) => scale3(c(p), 1.05), level);
      if (level < 2) pull(m, [(x0 + x1) / 2 - 0.06, y1 - 0.07], [(x0 + x1) / 2 + 0.06, y1 - 0.07], Z - 0.034, hex(look.metal ?? '#3a3c3f'), level);
    }
  };
  if (look.tone === 'paint') bare(m, draw); else draw();
  const C = look.things.map(hex);
  bare(m, () => {
    for (const [i, [x, y, kind, wide, high]] of (g.things ?? []).entries()) {
      // (Each has a chance of its own, so it keeps its colours at every level.)
      const r = rng(seed + 300 + i);
      const pick = () => scale3(C[r.int(0, C.length - 1)], 1 + r.jitter(0.1));
      boxes.push([x, y, -0.1, x + wide, y + high, Z - 0.02]);
      const c0 = pick();
      // (From afar one block: a box in its colour, books in the colours' middle.)
      if (level > 0) {
        const c = kind === 'box' ? c0 : scale3(C.reduce((q, v) => q.map((u, j) => u + v[j] / C.length), [0, 0, 0]), 0.9);
        if (level === 1) box(m, [x, y, -0.09], [x + wide, y + high * 0.94, Z - 0.03], c, ['ny']);
        continue;
      }
      if (kind === 'books' || kind === 'files') {
        const n = Math.max(2, Math.round(wide / (kind === 'files' ? 0.075 : 0.036)));
        const cuts = Array.from({ length: n + 1 }, (_, k) => (k === 0 ? 0 : k === n ? 1 : (k + r.range(-0.25, 0.25)) / n));
        for (let k = 0; k < n; k++) {
          const [h1, b] = kind === 'files' ? [high, -0.09] : [high * r.range(0.74, 1), r.range(-0.09, -0.03)];
          const c = pick();
          box(m, [x + cuts[k] * wide + 0.001, y, b], [x + cuts[k + 1] * wide - 0.001, y + h1, Z - 0.022 - (kind === 'files' ? 0 : r.range(0, 0.012))], (p, n1) => (n1[1] > 0.5 ? mix3(c, [0.85, 0.82, 0.74], 0.75) : c), ['ny']);
        }
      } else if (kind === 'box') {
        box(m, [x + 0.007, y, -0.093], [x + wide - 0.007, y + high - 0.045, Z - 0.028], c0, ['ny', 'py']);
        box(m, [x, y + high - 0.05, -0.1], [x + wide, y + high, Z - 0.02], (p, n) => scale3(c0, n[1] < -0.5 ? 0.6 : 1.12));
      } else {
        const n = 3;
        for (let k = 0; k < n; k++) { const c = pick(); const e = [r.range(0, 0.02), r.range(0, 0.02)]; box(m, [x + e[0], y + (k * high) / n, -0.09 + e[1]], [x + wide - e[1], y + ((k + 1) * high) / n - 0.002, 0.11 - e[0]], (p, n1) => (Math.abs(n1[0]) > 0.5 ? mix3(c, [0.85, 0.82, 0.74], 0.75) : c), ['ny']); }
      }
    }
  });
  return Object.assign(fill(apart(m, layerStep(size, level)), size), { boxes });
}

// ---------------------------------------------------------------- plants

/** A leaf on both faces along `spine` (points from its foot to its tip), as wide as `wide` at each, folded up by `fold`; `side` points across it. */
export function blade(m, spine, wide, side, fold, top, under, edge = null) {
  for (let i = 0; i + 1 < spine.length; i++) for (const s of [-1, 1]) {
    const at = (k, q = 1) => [0, 1, 2].map((j) => spine[k][j] + side[j] * wide[k] * s * q + fold[j] * wide[k] * q);
    let n = cross(sub(spine[i + 1], spine[i]), side.map((v, j) => v * s + fold[j]));
    if (n[0] * fold[0] + n[1] * fold[1] + n[2] * fold[2] < 0) n = n.map((v) => -v);
    for (const f of [1, -1]) {
      const want = n.map((v) => v * f);
      const c = f > 0 ? scale3(top, s > 0 ? 1 : 0.9) : under;
      const inner = edge ? 0.78 : 1;
      if (wide[i + 1] < 1e-4) triN(m, spine[i], at(i, inner), spine[i + 1], want, c); else if (wide[i] < 1e-4) triN(m, spine[i], at(i + 1, inner), spine[i + 1], want, c); else quadN(m, spine[i], at(i, inner), at(i + 1, inner), spine[i + 1], want, c);
      if (edge && wide[i] > 1e-4) { if (wide[i + 1] < 1e-4) triN(m, at(i, inner), at(i), spine[i + 1], want, edge); else quadN(m, at(i, inner), at(i), at(i + 1), at(i + 1, inner), want, edge); }
    }
  }
}

/** A tall slim plant in a tall pot. `g.plant`: 'cactus' (a ribbed column with spines), 'snake' (stiff upright leaves with pale edges), 'fig' (one stem, large leaves close to it). `look`: `pot`, `leaf`, `under`, `edge`, `stem`, `soil`. */
export function columnPlantMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const r = rng(seed);
  const [w, h] = size;
  const R = w / 2;
  const ph = 0.52;
  const seg = [18, 10, 6][level];
  const pot = hex(look.pot);
  const shade = (p) => scale3(pot, groundShade(p[1], 0.3, 0.78));
  lathe(m, level === 0 ? [[0.17, 0], [0.18, 0.012], [0.235, 0.2], [R - 0.012, ph - 0.09], [R, ph - 0.05], [R, ph - 0.008], [R - 0.012, ph], [R - 0.03, ph - 0.004], [R - 0.036, ph - 0.07]] : level === 1 ? [[0.175, 0], [R - 0.01, ph - 0.09], [R, ph], [R - 0.034, ph], [R - 0.036, ph - 0.06]] : [[0.175, 0], [R, ph]], seg, (p, n, b) => scale3(shade(p), level === 0 && b > 5 ? 0.8 : 1), { hard: level === 0 ? [4, 6, 7] : level === 1 ? [2, 3] : [] });
  const soil = level === 2 ? ph : ph - 0.05;
  sheet(m, Array.from({ length: seg }, (_, k) => { const a = (k / seg) * TAU; const q = level === 2 ? R : R - 0.034; return [Math.cos(a) * q, soil, Math.sin(a) * q]; }), [0, 1, 0], hex(look.soil ?? '#2c221a'));
  const [leaf, under] = [hex(look.leaf), hex(look.under ?? look.leaf)];
  if (g.plant === 'cactus') {
    const ribs = [9, 5, 3][level];
    const body = level === 0 ? [[0.13, soil - 0.02], [0.158, 0.62], [0.186, 0.82], [0.196, 1.0], [0.184, 1.17], [0.142, 1.3], [0.078, 1.375], [0.02, h - 0.004]] : level === 1 ? [[0.14, soil - 0.02], [0.19, 0.9], [0.17, 1.22], [0.09, 1.36], [0.015, h - 0.004]] : [[0.14, soil], [0.19, 0.92], [0.15, 1.27], [0.03, h]];
    const col = ribs * 2;
    const P = body.map(([q, y]) => Array.from({ length: col }, (_, k) => { const a = (k / col) * TAU; const s = q * (k % 2 ? 0.86 : 1.02); return [Math.cos(a) * s, y, -Math.sin(a) * s]; }).reverse());
    skin(m, P, (p) => { const q = Math.hypot(p[0], p[2]); const y = p[1]; const i = body.findIndex((b) => b[1] >= y - 1e-6); const rim = body[Math.max(0, i)][0]; return scale3(leaf, (q > rim * 0.95 ? 1.12 : 0.74) * (0.86 + 0.18 * clamp01((y - 0.5) / 0.8))); }, { wrap: true });
    sheet(m, P[P.length - 1], [0, 1, 0], scale3(leaf, 1.1));
    if (level === 0) bare(m, () => {
      for (let k = 0; k < ribs; k++) for (let j = 0; j < 7; j++) {
        const a = (k / ribs) * TAU;
        const y = 0.6 + j * 0.105 + (k % 2) * 0.045;
        const i = body.findIndex((b) => b[1] >= y);
        if (i < 1) continue;
        const [[q0, y0], [q1, y1]] = [body[i - 1], body[i]];
        const q = (q0 + ((q1 - q0) * (y - y0)) / (y1 - y0)) * 1.0;
        const o = [Math.cos(a) * q, y, Math.sin(a) * q];
        for (const t of [-0.6, 0.5]) { const e = [Math.cos(a + t * 0.5) * (q + 0.034), y + 0.016 * (t > 0 ? 1 : -0.4), Math.sin(a + t * 0.5) * (q + 0.034)]; for (const s of [1, -1]) triN(m, [o[0], y - 0.004, o[2]], [o[0], y + 0.004, o[2]], e, [Math.sin(a) * s, 0, -Math.cos(a) * s], hex('#d9cfa6')); }
      }
    });
  } else if (g.plant === 'snake') {
    const n = [15, 10, 6][level];
    const edge = level < 2 ? hex(look.edge ?? '#c9bf6a') : null;
    for (let k = 0; k < n; k++) {
      const t = k / (n - 1);
      const a = k * TAU * 0.381966 + 0.3;
      const [d0, d1] = [0.16 * Math.sqrt(t), 0.05 + 0.2 * Math.sqrt(t)];
      const top = h - 0.42 * t * t - r.range(0, 0.06) * (k ? 1 : 0);
      const twist = a + r.range(-0.5, 0.5);
      const side = [-Math.sin(twist), 0, Math.cos(twist)];
      const fold = [Math.cos(twist) * 0.35, 0, Math.sin(twist) * 0.35];
      const at = level === 0 ? [0, 0.3, 0.62, 0.86, 1] : [0, 0.6, 1];
      const spine = at.map((u) => { const q = d0 + (d1 - d0) * u ** 1.4; return [Math.cos(a) * q, soil - 0.01 + (top - soil + 0.01) * u, Math.sin(a) * q]; });
      const c = scale3(leaf, 1 + r.jitter(0.12));
      blade(m, spine, (level === 0 ? [0.022, 0.034, 0.036, 0.024, 0] : [0.026, 0.038, 0]).map((v) => v * (level === 2 ? 1.5 : 1)), side, fold, c, scale3(under, 0.9), edge);
    }
  } else {
    const stem = hex(look.stem ?? '#6a5238');
    tube(m, [[0.01, soil - 0.01, 0], [-0.02, 0.8, 0.015], [0.012, 1.08, -0.01], [0, h - 0.1, 0]], [0.02, 0.017, 0.014, 0.008], [6, 4, 3][level], () => stem);
    const n = [21, 14, 8][level];
    for (let k = 0; k < n; k++) {
      const t = k / (n - 1);
      const a = k * TAU * 0.381966;
      const y = 0.62 + (h - 0.74) * t;
      const long = 0.29 - 0.08 * t;
      const rise = 0.55 + 0.75 * t;
      const dir = [Math.cos(a), 0, Math.sin(a)];
      const side = [-dir[2], 0, dir[0]];
      const at = level === 0 ? [0, 0.16, 0.5, 0.82, 1] : [0, 0.5, 1];
      const spine = at.map((u) => [0, 1, 2].map((j) => dir[j] * (0.012 + long * Math.cos(rise) * u) + (j === 1 ? Math.min(h - 0.004, y + long * (Math.sin(rise) * u - 0.32 * u * u)) : 0)));
      const wide = (level === 0 ? [0, 0.05, 0.112, 0.092, 0] : [0, 0.118, 0]).map((v) => v * (1 - 0.25 * t) * (level === 2 ? 1.3 : 1));
      blade(m, spine, wide, side, [-dir[0] * 0.1, 0.24, -dir[2] * 0.1], scale3(leaf, 1 + r.jitter(0.14)), under);
    }
  }
  return fill(apart(m, layerStep(size, level)), size);
}

/** A low pot with broad, split leaves on long stalks. `look`: `pot`, `leaf`, `under`, `stem`, `soil`. */
export function leafyPlantMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const r = rng(seed);
  const [w, h, d] = size;
  const seg = [16, 9, 6][level];
  const pot = hex(look.pot);
  const ph = 0.32;
  lathe(m, level === 0 ? [[0.105, 0], [0.112, 0.01], [0.15, 0.2], [0.152, 0.245], [0.166, 0.25], [0.168, ph - 0.004], [0.162, ph], [0.146, ph - 0.004], [0.142, ph - 0.05]] : level === 1 ? [[0.108, 0], [0.152, 0.245], [0.168, ph], [0.145, ph], [0.142, ph - 0.05]] : [[0.108, 0], [0.165, ph]], seg, (p, n, b) => scale3(pot, groundShade(p[1], 0.2, 0.8) * (level === 0 && b > 6 ? 0.8 : 1)), { hard: level === 0 ? [3, 4, 6, 7] : level === 1 ? [2, 3] : [] });
  const soil = level === 2 ? ph : ph - 0.045;
  sheet(m, Array.from({ length: seg }, (_, k) => { const a = (k / seg) * TAU; const q = level === 2 ? 0.165 : 0.144; return [Math.cos(a) * q, soil, Math.sin(a) * q]; }), [0, 1, 0], hex(look.soil ?? '#2c221a'));
  const [leaf, under, stem] = [hex(look.leaf), hex(look.under), hex(look.stem ?? '#5d7440')];
  const n = [g.leaves, g.leaves, Math.ceil(g.leaves * 0.7)][level];
  for (let k = 0; k < n; k++) {
    const t = k / (n - 1);
    const a = k * TAU * 0.381966 + 0.5;
    const dir = [Math.cos(a), 0, Math.sin(a)];
    const side = [-dir[2], 0, dir[0]];
    // The low ones reach out, the last stand up.
    const [reach, y] = [0.29 - 0.2 * t, 0.5 + 0.33 * t + r.range(-0.03, 0.03)];
    const root = [dir[0] * 0.04, soil - 0.01, dir[2] * 0.04];
    const neck = [dir[0] * reach, y, dir[2] * reach];
    if (level < 2) tube(m, level === 0 ? [root, [dir[0] * reach * 0.45, soil + (y - soil) * 0.62, dir[2] * reach * 0.45], neck] : [root, neck], level === 0 ? [0.009, 0.008, 0.006] : 0.009, 3, () => scale3(stem, 1 + r.jitter(0.08)));
    // (From afar a flat stem, seen from both sides.)
    else for (const f of [1, -1]) triN(m, [root[0] - side[0] * 0.012, soil, root[2] - side[2] * 0.012], [root[0] + side[0] * 0.012, soil, root[2] + side[2] * 0.012], neck, [dir[0] * f, 0.2, dir[2] * f], stem);
    const long = 0.27 * (1 - 0.18 * t) * r.range(0.94, 1.06);
    const tip = 0.55 - 0.35 * t;
    const ax = norm([dir[0], -tip, dir[2]]);
    const up = norm(cross(ax, side).map((v, _, q) => (q[1] < 0 ? -v : v)));
    // Half a leaf, from its notch round to its tip: [along, across] shares, the splits run in towards the rib.
    const half = level === 0 ? [[-0.16, 0.13], [-0.1, 0.42], [0.18, 0.53], [0.2, 0.2], [0.36, 0.52], [0.47, 0.44], [0.48, 0.17], [0.66, 0.38], [0.7, 0.13], [1, 0]] : level === 1 ? [[-0.12, 0.3], [0.2, 0.52], [0.62, 0.4], [1, 0]] : [[-0.1, 0.3], [0.3, 0.52], [1, 0]];
    const c = scale3(leaf, 1 + r.jitter(0.14));
    const at = ([u, v], s) => [0, 1, 2].map((j) => neck[j] + ax[j] * u * long + side[j] * v * s * long * 1.05 + up[j] * (0.16 * v - 0.12 * u * u) * long);
    const rib = (u) => at([u, 0], 1);
    for (const s of [-1, 1]) for (let i = 0; i + 1 < half.length; i++) {
      const [p, q] = [half[i], half[i + 1]];
      const mid = rib(clamp01((p[0] + q[0]) / 2));
      for (const f of [1, -1]) triN(m, mid, at(p, s), at(q, s), up.map((v) => v * f), f > 0 ? scale3(c, s > 0 ? 1 : 0.9) : under);
      // (The rib's own strip between two such triangles.)
      if (i + 2 < half.length) { const next = rib(clamp01((q[0] + half[i + 2][0]) / 2)); for (const f of [1, -1]) triN(m, mid, at(q, s), next, up.map((v) => v * f), f > 0 ? scale3(c, s > 0 ? 0.96 : 0.87) : under); }
    }
  }
  return fill(apart(m, layerStep(size, level)), [w, h, d]);
}

// ---------------------------------------------------------------- kitchen

/** A narrow kitchen unit: a dark kick, a carcass, fronts, a worktop. `g`: `fronts` [[x0, y0, x1, y1] …], `pulls` [[[x, y], [x, y]] …], `top` [its lower side, how far the carcass's front stands back], `kick`. `look`: `door`, `top`, `metal`. */
export function kitchenUnitMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const door = painted(seed, hex(look.door));
  const [ty, back] = g.top;
  const zf = Z - back;
  if (level < 2) box(m, [-X + 0.004, 0, -Z], [X - 0.004, g.kick, zf - 0.05], (p) => scale3(door(p), 0.42), ['ny', 'py']);
  box(m, [-X + 0.002, level < 2 ? g.kick : 0, -Z], [X - 0.002, ty, zf], (p, n) => scale3(door(p), n[1] < -0.5 ? 0.5 : 0.9), level === 0 ? ['py'] : ['py', 'ny']);
  for (const f of g.fronts) front(m, f, zf, 0.016, (p) => door(p), level);
  if (level < 2) for (const [a, b] of g.pulls) pull(m, a, b, zf + 0.016, hex(look.metal), level);
  const top = painted(seed + 5, hex(look.top));
  if (g.cornice) box(m, [-X, ty, -Z], [X, h, Z], (p, n) => scale3(door(p), n[1] < -0.5 ? 0.6 : 1.04));
  else if (level === 0) {
    const e = 0.006;
    box(m, [-X, ty, -Z], [X, h - e, Z], (p, n) => scale3(top(p), n[1] < -0.5 ? 0.5 : 0.95), ['py']);
    sheet(m, [[-X, h - e, Z], [X, h - e, Z], [X, h, Z - e], [-X, h, Z - e]], [0, 1, 1], (p) => scale3(top(p), 1.12));
    sheet(m, [[-X, h, -Z], [X, h, -Z], [X, h, Z - e], [-X, h, Z - e]], [0, 1, 0], (p) => scale3(top(p), 1.05));
    for (const [z, x0, x1] of [[-Z, -X, X]]) quadN(m, [x0, h - e, z], [x1, h - e, z], [x1, h, z], [x0, h, z], [0, 0, -1], (p) => top(p));
    for (const s of [-1, 1]) sheet(m, [[s * X, h - e, -Z], [s * X, h - e, Z], [s * X, h, Z - e], [s * X, h, -Z]], [s, 0, 0], (p) => top(p));
  } else box(m, [-X, ty, -Z], [X, h, Z], (p, n) => scale3(top(p), n[1] < -0.5 ? 0.5 : 1));
  return fill(apart(m, layerStep(size, level)), size);
}

/** A slim cooker between two counters: a drawer, a door with a dark window, a strip of knobs, four plates on its top. `look`: `door`, `top`, `metal`, `glass`. */
export function slimOvenMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const door = painted(seed, hex(look.door));
  const [top, metal, glass] = [hex(look.top), hex(look.metal), hex(look.glass)];
  const zf = Z - 0.045;
  if (level < 2) box(m, [-X + 0.006, 0, -Z], [X - 0.006, 0.06, zf - 0.04], (p) => scale3(door(p), 0.4), ['ny', 'py']);
  box(m, [-X + 0.003, level < 2 ? 0.06 : 0, -Z], [X - 0.003, h - 0.03, zf], (p, n) => scale3(door(p), n[1] < -0.5 ? 0.5 : 0.9), level < 2 ? ['py'] : ['py', 'ny']);
  const F = [[-X + 0.012, 0.075, X - 0.012, 0.215], [-X + 0.012, 0.232, X - 0.012, 0.745]];
  for (const f of F) front(m, f, zf, 0.02, (p) => door(p), level);
  // The window, sunk in a dark rim; the strip of knobs over the door.
  const zd = zf + 0.02;
  quadN(m, [-0.2, 0.32, zd + 0.002], [0.2, 0.32, zd + 0.002], [0.2, 0.6, zd + 0.002], [-0.2, 0.6, zd + 0.002], [0, 0, 1], scale3(glass, 0.7));
  if (level < 2) {
    quadN(m, [-0.185, 0.335, zd + 0.004], [0.185, 0.335, zd + 0.004], [0.185, 0.585, zd + 0.004], [-0.185, 0.585, zd + 0.004], [0, 0, 1], (p) => scale3(glass, 1 + 1.6 * clamp01((p[1] - 0.335) / 0.25)));
    pull(m, [-0.2, 0.685], [0.2, 0.685], zd, metal, level);
    pull(m, [-0.09, 0.165], [0.09, 0.165], zd, metal, level);
    front(m, [-X + 0.012, 0.765, X - 0.012, h - 0.045], zf, 0.014, scale3(glass, 1.6), level);
    for (let k = 0; k < 5; k++) { const x = -0.2 + k * 0.1; spun(m, [x, 0.838, zf + 0.012], [0, 0, 1], level === 0 ? [[0.021, 0], [0.018, 0.022], [0.015, 0.025], [0, 0.025]] : [[0.02, 0], [0, 0.022]], [10, 5][level], () => metal, { hard: level === 0 ? [1, 2] : [] }); if (level === 0) box(m, [x - 0.0025, 0.838, zf + 0.0365], [x + 0.0025, 0.855, zf + 0.0385], glass, ['nz']); }
  }
  box(m, [-X, h - 0.03, -Z], [X, h - (level < 2 ? 0.012 : 0), Z], (p, n) => scale3(top, n[1] < -0.5 ? 0.5 : n[1] > 0.5 ? 1.04 : 0.95));
  if (level < 2) for (const [x, z, q] of [[-0.145, 0.13, 0.092], [0.145, 0.13, 0.075], [-0.145, -0.15, 0.075], [0.145, -0.15, 0.092]]) {
    const S = [16, 8][level];
    lathe(moved(m, x, z), level === 0 ? [[q, h - 0.012], [q, h - 0.003], [q - 0.008, h], [0.02, h - 0.001]] : [[q, h - 0.012], [q - 0.005, h]], S, () => scale3(glass, 1.25), { hard: level === 0 ? [1] : [] });
    sheet(m, Array.from({ length: S }, (_, k) => { const a = (k / S) * TAU; const e = level === 0 ? 0.02 : q - 0.005; return [x + Math.cos(a) * e, h - (level === 0 ? 0.001 : 0), z + Math.sin(a) * e]; }), [0, 1, 0], scale3(glass, 1.5));
    m.shift = null;
  }
  return fill(apart(m, layerStep(size, level)), size);
}

/** What is put on it next stands at (x, z): a view of the mesh whose corners are moved. */
function moved(m, x, z) {
  return new Proxy(m, { get: (t, k) => (k === 'vertex' ? (p, ...rest) => t.vertex([p[0] + x, p[1], p[2] + z], ...rest) : typeof t[k] === 'function' ? t[k].bind(t) : t[k]) });
}

/** A slim fridge with a freezer over it: two rounded doors, two bars, a grille at the floor, its coil at the back. `look`: `door`, `side`, `metal`. */
export function slimFridgeMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const [door, side] = [painted(seed, hex(look.door)), painted(seed + 3, hex(look.side ?? look.door), 0.94)];
  const metal = hex(look.metal);
  const zf = Z - 0.1;
  const zb = -Z + (level < 2 ? 0.03 : 0);
  box(m, [-X, level < 2 ? 0.02 : 0, zb], [X, h, zf], (p, n) => scale3(side(p), n[1] > 0.5 ? 1.05 : n[1] < -0.5 ? 0.4 : 1), level === 2 ? ['ny'] : []);
  const cut = g.split;
  for (const [y0, y1] of [[0.1, cut - 0.008], [cut + 0.008, h - 0.012]]) {
    if (level === 2) { box(m, [-X + 0.004, y0, zf], [X - 0.004, y1, Z - 0.032], (p) => door(p), ['nz']); continue; }
    // A door with its upright edges rounded.
    const [a, b] = [X - 0.004, 0.035];
    const outline = level === 0 ? [[-a, zf], [-a, Z - 0.032 - b], [-a + b * 0.3, Z - 0.032 - b * 0.3], [-a + b, Z - 0.032], [a - b, Z - 0.032], [a - b * 0.3, Z - 0.032 - b * 0.3], [a, Z - 0.032 - b], [a, zf]] : [[-a, zf], [-a, Z - 0.032 - b], [-a + b, Z - 0.032], [a - b, Z - 0.032], [a, Z - 0.032 - b], [a, zf]];
    const row = (y) => outline.map(([x, z]) => [x, y, z]);
    skin(m, [row(y0), row(y1)].map((q) => [...q].reverse()), (p) => door(p), { seam: (c) => level === 1 || c === 0 });
    for (const [y, n] of [[y0, -1], [y1, 1]]) sheet(m, row(y), [0, n, 0], (p) => scale3(door(p), n > 0 ? 1.04 : 0.6));
    if (level === 0) quadN(m, [-X + 0.012, y0 - 0.004, zf + 0.004], [X - 0.012, y0 - 0.004, zf + 0.004], [X - 0.012, y1 + 0.004, zf + 0.004], [-X + 0.012, y1 + 0.004, zf + 0.004], [0, 0, 1], scale3(metal, 0.25));
  }
  if (level < 2) {
    pull(m, [X - 0.08, cut - 0.5], [X - 0.08, cut - 0.06], Z - 0.0375, metal, level);
    pull(m, [X - 0.08, cut + 0.06], [X - 0.08, cut + 0.32], Z - 0.0375, metal, level);
    box(m, [-X + 0.02, 0.02, zf], [X - 0.02, 0.085, zf + 0.03], (p, n) => scale3(metal, 0.32), ['nz']);
    if (level === 0) for (let k = 0; k < 3; k++) quadN(m, [-X + 0.05, 0.036 + k * 0.016, zf + 0.0315], [X - 0.05, 0.036 + k * 0.016, zf + 0.0315], [X - 0.05, 0.043 + k * 0.016, zf + 0.0315], [-X + 0.05, 0.043 + k * 0.016, zf + 0.0315], [0, 0, 1], scale3(metal, 0.15));
    // The coil.
    box(m, [-X + 0.05, 0.12, -Z], [X - 0.05, h - 0.12, zb + 0.002], scale3(metal, 0.2), ['pz']);
    if (level === 0) for (let k = 0; k < 9; k++) { const y = 0.24 + k * 0.17; quadN(m, [-X + 0.07, y, -Z - 0.002], [X - 0.07, y, -Z - 0.002], [X - 0.07, y + 0.012, -Z - 0.002], [-X + 0.07, y + 0.012, -Z - 0.002], [0, 0, -1], scale3(metal, 0.42)); }
    for (const x of [-1, 1]) box(m, [x * (X - 0.06) - 0.025, 0, zf - 0.09], [x * (X - 0.06) + 0.025, 0.022, zf - 0.03], scale3(metal, 0.2), ['ny', 'py']);
    if (level === 0) for (const x of [-1, 1]) box(m, [x * (X - 0.06) - 0.025, 0, zb + 0.03], [x * (X - 0.06) + 0.025, 0.022, zb + 0.09], scale3(metal, 0.2), ['ny', 'py']);
  }
  return fill(apart(m, layerStep(size, level)), size);
}

// ---------------------------------------------------------------- soft seats

/**
 * A club chair, or a sofa of the same make: a shell with a leaning back and arms nearly as high, on four slanting legs, a cushion a place. `g`: `seats`.
 * `look`: `cover`, `cushion`, `leg`.
 */
export function clubSofaMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const cover = hex(look.cover);
  const soft = hex(look.cushion ?? look.cover);
  const col = covered(seed, cover);
  const [leg0, arm, ARM] = [0.2, 0.17, 0.995];
  {
    // The seat's frame, the back, the arms: a back that leans, arms that lean out and fall towards the front.
    pillow(m, [-X + 0.1, leg0, -Z + 0.12], [X - 0.1, 0.42, Z - 0.05], 0.05, (p, n) => scale3(col(p, n), 0.92), level, { under: level < 2 });
    pillow(m, [-X + 0.09, leg0 + 0.03, -Z + 0.14], [X - 0.09, h, -Z + 0.34], 0.07, col, level, { bend: ([x, y, z]) => { const t = (y - leg0) / (h - leg0); return [x * (1 + 0.055 * t), y - 0.03 * (Math.abs(x) / X) ** 4 * t, z - 0.14 * t]; } });
    for (const s of [-1, 1]) pillow(m, [s > 0 ? X - 0.1 - arm : -X + 0.1, leg0 + 0.03, -Z + 0.12], [s > 0 ? X - 0.1 : -X + 0.1 + arm, ARM, Z], 0.065, col, level, { bend: ([x, y, z]) => { const t = (y - leg0) / (ARM - leg0); const f = clamp01((z + Z - 0.2) / (d - 0.2)); return [x + s * 0.1 * t, y - 0.045 * f * f * t, z - (0.08 * (1 - f) + 0.008 * f) * t]; } });
    const [a, b] = [-X + 0.1 + arm + 0.03, X - 0.1 - arm - 0.03];
    const c = covered(seed + 9, soft, 1.06);
    const n = level === 2 ? 1 : g.seats;
    for (let k = 0; k < n; k++) {
      const [x0, x1] = [a + ((b - a) * k) / n + 0.004, a + ((b - a) * (k + 1)) / n - 0.004];
      pillow(m, [x0, 0.4, -Z + 0.3], [x1, 0.55, Z - 0.03], 0.055, c, level);
      if (level < 2) pillow(m, [x0 + 0.01, 0.53, -Z + 0.27], [x1 - 0.01, 0.93, -Z + 0.45], 0.06, c, level, { bend: ([x, y, z]) => [x, y, z - 0.16 * (y - 0.53)] });
    }
  }
  const wood = hex(look.leg);
  for (const x of [-1, 1]) for (const z of [-1, 1]) bare(m, () => tube(m, [[x * (X - 0.05), 0, z > 0 ? Z - 0.03 : -Z + 0.07], [x * (X - 0.19), leg0 + 0.03, z > 0 ? Z - 0.17 : -Z + 0.21]], [0.017, 0.029], [7, 4, 3][level], (p) => scale3(wood, 0.8 + 0.25 * clamp01(p[1] / 0.2)), { caps: level === 0 }));
  return fill(apart(m, layerStep(size, level)), size);
}

/** A sofa with rolled arms and a skirt to the floor. `g`: `seats`. `look`: `cover`, `cushion`, `trim` (the cord round the arms' ends). */
export function rolledSofaMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const cover = hex(look.cover);
  const col = covered(seed, cover);
  const c = covered(seed + 9, hex(look.cushion ?? look.cover), 1.06);
  const R = 0.145;
  const [ax, ay] = [X - R, 0.62];
  {
    // (From afar the frame stands further in behind the back, or the two fight over the picture: kit/coplanar.mjs.)
    pillow(m, [-X + 0.09, 0, -Z + (level ? 0.045 : 0.03)], [X - 0.09, 0.34, Z - 0.03], 0.02, (p, n) => scale3(col(p, n), 0.9), level);
    pillow(m, [-X + 0.12, 0.2, -Z], [X - 0.12, h, -Z + 0.27], 0.09, col, level, { bend: ([x, y, z]) => [x, y - 0.045 * clamp01((y - 0.6) / 0.4) * (x / X) ** 2, z + 0.02 * clamp01((0.6 - y) / 0.4)] });
    // The arms: a post with a roll along its top, a round end with a cord to the front.
    const seg = [14, 8, 5][level];
    for (const s of [-1, 1]) {
      box(m, [s * ax - 0.085, 0, -Z + 0.06], [s * ax + 0.085, ay, Z - 0.012], (p, n) => col(p, n), ['ny', 'py']);
      const rows = [[R, 0], [R, d - 0.05]];
      spun(m, [s * ax, ay, -Z + 0.05], [0, 0, 1], [...rows].map(([r, t]) => [r, t]), seg, col);
      for (const [z, n] of [[Z, 1], [-Z + 0.05, -1]]) sheet(m, Array.from({ length: seg }, (_, k) => { const a = (k / seg) * TAU; return [s * ax + Math.cos(a) * R, ay + Math.sin(a) * R, z]; }), [0, 0, n], (p) => scale3(col(p, [0, 0, n]), 0.96));
      if (level < 2) { const ring = Array.from({ length: seg }, (_, k) => { const a = (k / seg) * TAU; return [s * ax + Math.cos(a) * (R - 0.012), ay + Math.sin(a) * (R - 0.012), Z - 0.004]; }); if (level === 0) tube(m, ring, 0.0085, 4, () => hex(look.trim), { closed: true }); }
    }
    const [a, b] = [-ax + 0.075, ax - 0.075];
    const n = level === 2 ? 1 : g.seats;
    for (let k = 0; k < n; k++) {
      const [x0, x1] = [a + ((b - a) * k) / n + 0.004, a + ((b - a) * (k + 1)) / n - 0.004];
      pillow(m, [x0, 0.31, -Z + 0.22], [x1, 0.5, Z - 0.015], 0.06, c, level);
      if (level < 2) pillow(m, [x0 + 0.01, 0.48, -Z + 0.17], [x1 - 0.01, h - 0.07, -Z + 0.43], 0.08, c, level, { bend: ([x, y, z]) => [x, y, z - 0.14 * (y - 0.48)] });
    }
  }
  return fill(apart(m, layerStep(size, level)), size);
}

/** A high stool: four slim legs, two hoops round them, a round stuffed seat. `g.foot`: how far its feet stand out. `look`: `wood`, `hoop`, `seat`. */
export function barStoolMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const r = rng(seed);
  const h = size[1];
  const R = size[0] / 2;
  const seg = [16, 9, 6][level];
  // (Drawn for a stool 0.65 m high; a higher one keeps its seat's thickness.)
  const up = h - 0.65;
  const foot = g.foot ?? 0.148;
  const at = (k, y) => { const a = (k / 4) * TAU + TAU / 8; const q = foot - 0.045 * (y / (0.6 + up)); return [Math.cos(a) * q, y, Math.sin(a) * q]; };
  for (let k = 0; k < 4; k++) { const c = woodTone(hex(look.wood), r, WOOD, seed + k); along(m, [0, 1, 0], () => tube(m, [at(k, 0), at(k, 0.6 + up)], [0.011, 0.0145], [7, 4, 3][level], (p) => c(p), { caps: level === 0 })); }
  bare(m, () => {
    const hoop = hex(look.hoop);
    for (const y of level < 2 ? [0.23, 0.49 + up] : [0.23]) { const q = Math.hypot(at(0, y)[0], at(0, y)[2]) + 0.004; const S = [14, 8, 6][level]; tube(m, Array.from({ length: S }, (_, k) => { const a = (k / S) * TAU; return [Math.cos(a) * q, y, Math.sin(a) * q]; }), 0.0065, [5, 3, 3][level], (p, n) => scale3(hoop, 0.85 + 0.3 * clamp01(n[1])), { closed: true }); }
    const seat = covered(seed, hex(look.seat), 1.1);
    const wood = hex(look.wood);
    spun(m, [0, 0, 0], [0, 1, 0], level === 0 ? [[0, 0.585 + up], [R - 0.022, 0.585 + up], [R - 0.016, 0.606 + up], [R - 0.004, 0.612 + up], [R, 0.628 + up], [R - 0.012, 0.644 + up], [R - 0.05, h], [0, h - 0.004]] : level === 1 ? [[0, 0.585 + up], [R - 0.018, 0.586 + up], [R, 0.62 + up], [R - 0.03, h], [0, h]] : [[0, 0.585 + up], [R, 0.6 + up], [R - 0.02, h], [0, h]], seg, (p, n, b) => (b < (level === 0 ? 2 : 1) ? scale3(wood, n[1] < -0.5 ? 0.5 : 0.95) : seat(p, n)), { hard: level === 0 ? [1, 2] : [1] });
  });
  return fill(apart(m, layerStep(size, level)), size);
}

// ---------------------------------------------------------------- bin and tables

/** A round bin a metre high: a straight body with rolled bands, a domed lid with a grip. `look`: `paint`, `lid`, `metal`. */
export function roundBinMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [w, h] = size;
  const R = w / 2;
  const seg = [22, 12, 7][level];
  const [body, lid] = [painted(seed, hex(look.paint)), painted(seed + 3, hex(look.lid ?? look.paint), 1.05)];
  const rows = level === 0 ? [[R - 0.034, 0], [R - 0.012, 0.012], [R - 0.012, 0.05], [R - 0.03, 0.062], [R - 0.024, 0.4], [R - 0.014, 0.41], [R - 0.014, 0.428], [R - 0.024, 0.438], [R - 0.018, 0.8]] : level === 1 ? [[R - 0.02, 0], [R - 0.012, 0.05], [R - 0.03, 0.065], [R - 0.018, 0.8]] : [[R - 0.02, 0], [R - 0.018, 0.8]];
  spun(m, [0, 0, 0], [0, 1, 0], rows, seg, (p) => body(p), { hard: level === 0 ? [3, 4, 7] : [] });
  spun(m, [0, 0, 0], [0, 1, 0], level === 0 ? [[R - 0.03, 0.79], [R, 0.79], [R, 0.825], [R - 0.012, 0.84], [R - 0.075, 0.895], [0.14, 0.935], [0.06, 0.945], [0, 0.945]] : level === 1 ? [[R - 0.03, 0.79], [R, 0.79], [R - 0.01, 0.84], [0.14, 0.935], [0, 0.945]] : [[R, 0.79], [R - 0.01, 0.84], [0, 0.95]], seg, (p, n) => scale3(lid(p), n[1] < -0.5 ? 0.45 : 1), { hard: level === 0 ? [1, 2] : level === 1 ? [1] : [] });
  // (Unseen: a plain core, so that no sun gets in between the lid and the body, nor at the bands.)
  if (level === 0) spun(m, [0, 0, 0], [0, 1, 0], [[R - 0.055, 0.02], [R - 0.055, 0.86]], 12, () => scale3(hex(look.paint), 0.5));
  const metal = hex(look.metal);
  const grip = [[-0.075, 0.925, 0], [-0.062, 0.982, 0], [-0.03, h - 0.008, 0], [0.03, h - 0.008, 0], [0.062, 0.982, 0], [0.075, 0.925, 0]];
  if (level < 2) tube(m, level === 0 ? grip : [grip[0], grip[2], grip[3], grip[5]], 0.008, [6, 3][level], (p, n) => scale3(metal, 0.85 + 0.25 * clamp01(n[1])));
  else box(m, [-0.06, 0.92, -0.01], [0.06, h, 0.01], metal, ['ny']);
  return fill(apart(m, layerStep(size, level)), size);
}

/**
 * A table on turned feet. `g`: `feet` [[x] …] (where each column stands), `foot` [half its width in x, in z, how high], `top` (how thick), `apron` [how far its frame stands in, how deep it is], `oval` (true: a top longer than wide with
 * rounded ends), `boxes`. `look`: `wood`, `foot`.
 */
export function pedestalTableMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const r = rng(seed);
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const top = woodTone(hex(look.wood), r, WOOD, seed + 1);
  const leg = woodTone(hex(look.foot ?? look.wood), r, WOOD, seed + 2);
  const S = g.oval ? [28, 16, 10][level] : [24, 14, 8][level];
  const pow = g.oval ? 0.72 : 1;
  const ring = (y, i) => Array.from({ length: S }, (_, k) => { const a = (k / S) * TAU; const [c, s] = [Math.cos(a), Math.sin(a)]; return [Math.sign(c) * Math.abs(c) ** pow * (X - i), y, Math.sign(s) * Math.abs(s) ** pow * (Z - i)]; });
  const t = h - g.top;
  const rows = level === 0 ? [ring(t, 0.05), ring(t + 0.006, 0.018), ring(t + 0.014, 0.004), ring(t + 0.022, 0), ring(h - 0.006, 0), ring(h, 0.007)] : [ring(t, 0.012), ring(h - 0.008, 0), ring(h, 0.006)];
  along(m, [1, 0, 0], () => {
    skin(m, rows, (p) => top(p), { wrap: true, hard: rows.map((_, i) => i).filter((i) => i > 0) });
    sheet(m, rows[rows.length - 1], [0, 1, 0], (p) => scale3(top(p), 1.05));
    sheet(m, rows[0], [0, -1, 0], (p) => scale3(top(p), 0.5));
  });
  // The frame under the top.
  if (g.apron && level < 2) {
    const [inset, deep] = g.apron;
    skin(m, [ring(t - deep, inset + 0.006), ring(h - 0.01, inset)], (p) => scale3(top(p), 0.86), { wrap: true });
    sheet(m, ring(t - deep, inset + 0.006), [0, -1, 0], (p) => scale3(top(p), 0.45));
  }
  const [fx, fz, fh] = g.foot;
  const feet = () => {
  const seg = [14, 8, 5][level];
  for (const x of g.feet) {
    const q = Math.max(fx, fz);
    const [kx, kz] = [fx / q, fz / q];
    const prof = level === 0 ? [[q, 0], [q, fh * 0.16], [q * 0.93, fh * 0.28], [q * 0.8, fh * 0.45], [q * 0.66, fh * 0.55], [q * 0.6, fh * 0.75], [q * 0.4, fh], [q * 0.2, fh + 0.03]] : level === 1 ? [[q, 0], [q, fh * 0.2], [q * 0.66, fh * 0.55], [q * 0.2, fh + 0.03]] : [[q, 0], [q * 0.25, fh]];
    const P = prof.map(([a, y]) => Array.from({ length: seg }, (_, k) => { const b = (k / seg) * TAU + (seg % 2 ? 0 : TAU / seg / 2); return [x + Math.cos(b) * a * kx, y, -Math.sin(b) * a * kz]; }).reverse());
    skin(m, P, (p) => scale3(leg(p), 0.96), { wrap: true });
    const c = q * 0.2;
    const H = t - 0.004 - fh;
    const col = level === 0 ? [[c, fh], [c * 1.15, fh + H * 0.06], [c * 0.9, fh + H * 0.14], [c * 1.5, fh + H * 0.32], [c * 1.75, fh + H * 0.44], [c * 1.35, fh + H * 0.62], [c * 0.85, fh + H * 0.76], [c * 1.1, fh + H * 0.84], [c * 1.7, fh + H * 0.94], [c * 2.3, t + 0.004]] : level === 1 ? [[c, fh], [c * 1.75, fh + H * 0.42], [c * 0.85, fh + H * 0.78], [c * 2.3, t + 0.004]] : [[c * 1.3, fh - 0.02], [c * 1.3, t + 0.004]];
    spun(m, [x, 0, 0], [0, 1, 0], col, Math.max(5, seg - 2), (p) => leg(p));
  }
  if (g.feet.length > 1) box(m, [g.feet[0] + 0.05, 0.035, -0.045], [g.feet[g.feet.length - 1] - 0.05, 0.095, 0.045], (p, n) => scale3(leg(p), n[1] < -0.5 ? 0.5 : 0.95), ['nx', 'px']);
  };
  if (look.foot) bare(m, feet); else feet();
  return Object.assign(fill(apart(m, layerStep(size, level)), size), g.boxes ? { boxes: g.boxes } : {});
}
