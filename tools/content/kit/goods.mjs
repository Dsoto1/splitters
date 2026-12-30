// Goods on a shelf (kit-prop families `shelf`, `appliance`, `shop`; docs/coordination/2026-12-29-kit-refresh.md): cartons, tins, bottles, jugs, jars and
// bags in rows the way a shop fills a shelf, two to four of one article side by side, more of them behind. Each article has a shape one can name and a
// plain label of a colour or two: no words, no brands.
//
// A row looks along ±z (`s`); what lies behind its first pieces is one low block of theirs, so a full shelf costs few triangles.

import { cross, norm, sub } from '../env/mesh.mjs';
import { rng } from '../env/rng.mjs';
import { bare, clamp01, dot3, hex, mix3, quadN, scale3 } from './geom.mjs';

const lerp = (p, q, t) => p + (q - p) * t;
const PALE = '#e4decd';

/** The articles, by shape: [body, label] each. */
const ARTICLES = {
  carton: [['#b98d52', '#7d5a30'], ['#a8432f', PALE], ['#3f6d9b', '#e0c25a'], ['#d8c9a0', '#8a3a2c'], ['#587a3e', PALE], ['#d9a429', '#7a3320'], ['#7d8f96', '#26364a'], ['#c9743a', PALE]],
  bag: [['#d9a429', '#a8302a'], ['#b8402c', '#e8c65a'], ['#3f8a8f', PALE], ['#ddd5c2', '#4f7a3f'], ['#6f4a80', '#e0c25a'], ['#5f8a44', PALE], ['#d0702a', '#5a2a1a']],
  tin: [['#b23a2f', PALE], ['#2f5f8a', PALE], ['#d8b83a', '#7a3320'], ['#3f7a4a', PALE], ['#d5cdb8', '#a8432f'], ['#8a4a2c', '#d8c9a0']],
  jar: [['#a8482c', PALE], ['#c98a2a', PALE], ['#6f7f3a', PALE], ['#7a2f3a', PALE], ['#d8c9a0', '#4a6f8a']],
  bottle: [['#3a5f36', '#ddd5c2'], ['#6a4426', '#d8b83a'], ['#3f6f8a', '#e4e8ea'], ['#a83a2a', PALE], ['#c98a2a', '#4a2f1a'], ['#8fa89a', '#2f5f8a']],
  jug: [['#cfd8da', '#2f5f8a'], ['#d8b83a', '#3f7a4a'], ['#4a7a9b', PALE], ['#b8543a', PALE]],
  drink: [['#a8322a', PALE], ['#2c5f98', PALE], ['#d9a02a', '#7a3320'], ['#3a7f48', '#e8d48a'], ['#dcd8cc', '#a8322a'], ['#5f3f78', '#e0c25a']],
  frozen: [['#2f64a0', PALE], ['#dcdcd2', '#2f64a0'], ['#a8362c', PALE], ['#3f8f94', PALE], ['#d8a02c', '#7a3320']],
  dairy: [['#e2e0d4', '#2f64a0'], ['#dbe6ec', '#5f9ab8'], ['#e0c25a', '#a8432f'], ['#8fb4cc', PALE], ['#e2e0d4', '#5f8a44']],
};
/** What a shelf of each kind holds: [shape, article list, width of a piece (m), its height as a part of the room], drawn in turn. */
const KINDS = {
  boxes: [['carton', 'carton', 0.19, 0.92], ['carton', 'carton', 0.27, 0.62], ['carton', 'carton', 0.23, 0.78]],
  bags: [['bag', 'bag', 0.29, 0.94], ['bag', 'bag', 0.24, 0.8], ['carton', 'carton', 0.2, 0.7], ['bag', 'bag', 0.27, 0.88]],
  tins: [['tin', 'tin', 0.18, 0.62], ['tin', 'tin', 0.2, 0.74], ['jar', 'jar', 0.2, 0.76], ['carton', 'tin', 0.27, 0.6], ['tin', 'tin', 0.17, 0.52]],
  bottles: [['carton', 'bottle', 0.29, 0.66], ['jug', 'jug', 0.29, 0.92], ['bottle', 'bottle', 0.225, 0.98], ['carton', 'bottle', 0.23, 0.86], ['jug', 'bottle', 0.3, 0.8]],
  drinks: [['carton', 'drink', 0.24, 0.5], ['tin', 'drink', 0.14, 0.42], ['bottle', 'drink', 0.175, 0.86], ['carton', 'drink', 0.17, 0.62]],
  frozen: [['bag', 'frozen', 0.22, 0.72], ['carton', 'frozen', 0.24, 0.5], ['carton', 'frozen', 0.18, 0.74]],
  dairy: [['jug', 'dairy', 0.2, 0.8], ['carton', 'dairy', 0.15, 0.72], ['tin', 'dairy', 0.15, 0.38]],
};
const MIXED = ['boxes', 'bags', 'tins', 'bottles'];

/** A quad of four points with a normal and a colour each, facing `out`. */
function smoothQuad(m, pts, ns, cols, out) {
  const n = cross(sub(pts[1], pts[0]), sub(pts[3], pts[0]));
  const id = pts.map((p, i) => m.vertex(p, ns[i], [0, 0], cols[i]));
  if (dot3(n, out) < 0) id.reverse();
  m.quad(...id);
}

/**
 * The front half of a turned thing at (x, y, z), seen from `s`·z: `rows` [[radius, height], …] from its foot up, a colour for each band, three faces
 * round (`cut`: smooth over the rows but for these). `top`: the colour of its lid.
 */
export function halfTurned(m, [x, y, z], s, rows, bands, top = null, strips = 3) {
  const slope = rows.slice(1).map(([r, h], k) => norm([h - rows[k][1], rows[k][0] - r, 0]));
  const ang = (i) => (i / strips) * Math.PI;
  const at = ([r, h], i) => [x + Math.cos(ang(i)) * r, y + h, z + s * Math.sin(ang(i)) * r];
  const nAt = (k, i) => [Math.cos(ang(i)) * slope[k][0], slope[k][1], s * Math.sin(ang(i)) * slope[k][0]];
  for (let k = 0; k + 1 < rows.length; k++)
    for (let i = 0; i < strips; i++) {
      const c = (j) => scale3(bands[k], 0.7 + 0.34 * Math.sin(ang(j)) + 0.06 * Math.cos(ang(j)));
      smoothQuad(m, [at(rows[k], i), at(rows[k], i + 1), at(rows[k + 1], i + 1), at(rows[k + 1], i)], [nAt(k, i), nAt(k, i + 1), nAt(k, i + 1), nAt(k, i)], [c(i), c(i + 1), c(i + 1), c(i)], nAt(k, i + 0.5));
    }
  if (!top) return;
  const rim = Array.from({ length: strips + 1 }, (_, i) => m.vertex(at(rows[rows.length - 1], i), [0, 1, 0], [0, 0], top));
  for (let i = 1; i < strips; i++) (s > 0 ? m.tri(rim[0], rim[i + 1], rim[i]) : m.tri(rim[0], rim[i], rim[i + 1]));
}

/** A crisp packet standing at (x, y): `w` wide, `h` high, its front bulging out from `z`, pressed flat at its head. */
function packet(m, x, y, z, s, w, h, c, label) {
  const X = [-1, 0, 1];
  const rows = [[0, 0.48, 0.01], [0.3, 0.5, 0.06], [0.88, 0.46, 0.008], [1, 0.46, 0.005]];
  const P = rows.map(([v, k, o]) => X.map((u) => [x + u * w * k, y + h * v, z + s * (u ? 0.003 : o)]));
  for (let r = 0; r + 1 < rows.length; r++)
    for (let i = 0; i < 2; i++) {
      const q = [P[r][i], P[r][i + 1], P[r + 1][i + 1], P[r + 1][i]];
      const k = r === rows.length - 2 ? 0.7 : i ? 0.86 : 1.04;
      quadN(m, ...q, [0, 0, s], scale3(c, r === 0 ? k * 0.86 : k));
    }
  // Its label, on the slope of its front.
  const L = [[-0.3, 0.42], [0.3, 0.42], [0.3, 0.72], [-0.3, 0.72]].map(([u, v]) => [x + u * w, y + h * v, z + s * (lerp(0.06, 0.008, (v - 0.3) / 0.58) + 0.003)]);
  quadN(m, ...L, [0, 0, s], label);
}

/**
 * One article, `n` side by side from `x0`, each `w` wide and `h` high: its front pieces before `zf`, the rest of the row back to `zb`. `level` 0 draws the
 * pieces, 1 a block in their colours; `open`: whether one sees the block's end on the left, on the right.
 */
export function run(m, shape, [body, label], n, x0, w, y, h, zb, zf, s, r, level = 0, open = [true, true]) {
  const x1 = x0 + n * w;
  const g = 0.006;
  const quad = (a, b, c, d, out, col) => quadN(m, a, b, c, d, out, col);
  const front = (u0, v0, u1, v1, z, col) => quad([u0, y + v0, z], [u1, y + v0, z], [u1, y + v1, z], [u0, y + v1, z], [0, 0, s], col);
  // (How deep a front piece is, and where the block behind it begins.)
  const thick = shape === 'carton' ? 0 : shape === 'bag' ? 0.065 : (w - 0.014) / 2;
  const zm = zf - s * thick;
  const hb = shape === 'carton' ? h : shape === 'bottle' ? h * 0.7 : shape === 'jug' ? h * 0.8 : h * 0.92;
  const low = level > 0 || shape === 'carton' ? body : scale3(shape === 'tin' ? mix3(body, hex('#a8adb0'), 0.4) : body, 0.5);
  quad([x0 + g, y + hb, zb], [x1 - g, y + hb, zb], [x1 - g, y + hb, zm], [x0 + g, y + hb, zm], [0, 1, 0], scale3(low, 1.04));
  for (const [x, o] of [[x0 + g, -1], [x1 - g, 1]]) if (shape === 'carton' || open[o < 0 ? 0 : 1]) quad([x, y, zb], [x, y, zm], [x, y + hb, zm], [x, y + hb, zb], [o, 0, 0], scale3(low, 0.62));
  if (level) {
    front(x0 + g, 0, x1 - g, hb, zm, mix3(body, label, 0.25));
    return;
  }
  if (shape === 'carton') {
    // Upright cartons: a front each with its label, a dark joint between two of them, a joint behind the first row.
    front(x0 + g, 0, x1 - g, h, zf, body);
    const [v0, v1, i] = r.next() < 0.5 ? [0.18, 0.62, 0.018] : [0.52, 0.86, 0.004];
    const L = zf + s * 0.003;
    for (let k = 0; k < n; k++) front(x0 + k * w + g + i, h * v0, x0 + (k + 1) * w - g - i, h * v1, L, label);
    for (let k = 1; k < n; k++) front(x0 + k * w - 0.004, 0, x0 + k * w + 0.004, h, zf + s * 0.005, scale3(body, 0.28));
    const zj = zf - s * Math.min(0.13, Math.abs(zf - zb) * 0.45);
    quad([x0 + g, y + h + 0.002, zj], [x1 - g, y + h + 0.002, zj], [x1 - g, y + h + 0.002, zj - s * 0.008], [x0 + g, y + h + 0.002, zj - s * 0.008], [0, 1, 0], scale3(body, 0.35));
    return;
  }
  for (let k = 0; k < n; k++) {
    const x = x0 + (k + 0.5) * w;
    const R = w / 2 - 0.007;
    if (shape === 'bag') packet(m, x, y, zm, s, w - 0.012, h * r.range(0.94, 1), body, label);
    else if (shape === 'tin') halfTurned(m, [x, y, zm], s, [[R, 0], [R, h]], [k % 2 ? scale3(body, 0.94) : body], hex('#b4b8ba'));
    else if (shape === 'jar') halfTurned(m, [x, y, zm], s, [[R, 0], [R, h * 0.8], [R * 0.82, h]], [body, label], label);
    else if (shape === 'jug') {
      halfTurned(m, [x, y, zm], s, [[R, 0], [R, h * 0.7], [R * 0.34, h]], [body, scale3(body, 0.92)], label);
      front(x - R * 0.42, h * 0.16, x + R * 0.42, h * 0.52, zm + s * (R * 0.87 + 0.003), label);
    } else {
      halfTurned(m, [x, y, zm], s, [[R, 0], [R, h * 0.56], [R * 0.36, h * 0.78]], [body, scale3(body, 0.9)]);
      halfTurned(m, [x, y, zm], s, [[R * 0.36, h * 0.78], [R * 0.33, h]], [mix3(body, label, 0.7)], label, 2);
      front(x - R * 0.42, h * 0.12, x + R * 0.42, h * 0.42, zm + s * (R * 0.87 + 0.003), label);
    }
  }
}

/**
 * A shelf's goods from `x0` to `x1`, standing at `y`, `room` high at most, from `zb` out to `zf` (seen from `s`·z). `kind`: `boxes`, `bags`, `tins`,
 * `bottles`, `drinks`, `frozen`, `dairy` or `mixed`; `fill` (0–1): how much of it is there; `turn`: which of the kind's articles comes first;
 * `divider`: a plate stands beside the first of them.
 * What stands there is the shelf's own draw (`seed`), the same at every level.
 */
export function stock(m, seed, { x0, x1, y, room, zb, zf, s = 1, kind = 'mixed', fill = 0.9, turn = 0, most = 4, divider = false }, level = 0) {
  bare(m, () => {
    const r = rng(seed);
    const kindOf = () => KINDS[kind] ?? KINDS[MIXED[r.int(0, MIXED.length - 1)]];
    let set = kindOf();
    let x = x0;
    let last = null;
    for (let k = turn; x1 - x > 0.09; k++) {
      if (!KINDS[kind] && k > turn) set = kindOf();
      let [shape, list, wide, tall] = set[k % set.length];
      // (What is too narrow for the next article gets one carton.)
      if (divider && x1 - x < wide * 0.88) [shape, list, wide] = ['carton', 'carton', x1 - x];
      const left = Math.floor((x1 - x) / wide + 0.12);
      let n = Math.min(left, r.int(2, most));
      if (left - n === 1 && n < most) n = left;
      if (n < 1) break;
      const w = left === n ? Math.min(wide * 1.2, (x1 - x) / n) : wide;
      const kinds = ARTICLES[list];
      let a = r.int(0, kinds.length - 1);
      if (a === last) a = (a + 1) % kinds.length;
      last = a;
      const [q, h, back] = [r.next(), room * tall * r.range(0.95, 1.02), r.next()];
      // Sold: some of the pieces, or the front ones, so that the rest stands farther back.
      // At a shelf's two ends something always stands, or a shot would find a corner open that was shut.
      const ends = divider && (k === turn || x1 - x - n * w < 0.12);
      const have = q < fill ? n : Math.max(ends ? 1 : 0, Math.round(n * r.range(0, 0.7)));
      const f = zf - s * (fill < 0.6 ? back * Math.abs(zf - zb) * 0.45 : back * 0.012);
      const own = rng(seed * 31 + k);
      if (have) run(m, shape, kinds[a].map((c) => hex(c)), have, x + (have < n && (ends ? k !== turn : back > 0.5) ? (n - have) * w : 0), w, y, Math.min(h, room), zb, f, s, own, level, have < n || fill < 0.6 ? [true, true] : [x === x0, x1 - x - n * w < 0.12]);
      x += n * w + 0.01;
      // A thin divider beside the first article: end on, a shelf is as full to a shot as it looks.
      if (divider && !level && k === turn && x < x1 - 0.1) for (const o of [-1, 1]) quadN(m, [x - 0.005 + o * 0.0015, y, zb], [x - 0.005 + o * 0.0015, y, zf - s * 0.012], [x - 0.005 + o * 0.0015, y + room * 0.86, zf - s * 0.012], [x - 0.005 + o * 0.0015, y + room * 0.86, zb], [o, 0, 0], hex('#b9bcb8'));
    }
  });
}

/** Lighter where the light falls from above, for the inside of a case: `k` at the top. */
export const litInside = (c, y0, y1, k = 1) => (p) => scale3(c, k * lerp(0.62, 1.05, clamp01((p[1] - y0) / (y1 - y0))));
