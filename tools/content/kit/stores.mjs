// Stores and yard pieces drawn again (KIT-REFRESH wave 4, docs/coordination/2026-12-29-kit-refresh.md): a post-and-rail fence (`railpanel`), a nightstand with
// a frame and panels (`framestand`), a moulded transit case (`transitcase`), a cargo box in a thin frame (`cargobox`), round vessels with rolled hoops (`hoopvessel`), a muck skip
// (`muckskip`) and a portal frame on cast piers (`portalframe`). Each fills the bounds of the first version and collides as it did (`boxes` in its settings).

import { noise3 } from '../env/noise.mjs';
import { rng } from '../env/rng.mjs';
import { apart, layerStep } from './coplanar.mjs';
import { woodTone } from './crate.mjs';
import { Mesh, bare, box, clamp01, hex, mix3, quadN, scale3, triN } from './geom.mjs';
import { prism } from './depot.mjs';
import { concrete } from './roads.mjs';
import { cutRing, face, glow, pad, rise, strip } from './station.mjs';
import { paints, turned } from './train.mjs';
import { along, fill, sheet, tube } from './vessel.mjs';

export const finish = (m, size, g, level) => Object.assign(fill(apart(m, layerStep(size, level)), size), g.boxes ? { boxes: g.boxes } : {});
const lerp = (a, b, t) => a + (b - a) * t;
const INK = '#7fd0ea';
/** A small flat head (a bolt, a nail) on a face. */
export const stud = (m, F, s, t, k, q, colour) => sheet(m, [[-1, -0.45], [-0.45, -1], [0.45, -1], [1, -0.45], [1, 0.45], [0.45, 1], [-0.45, 1], [-1, 0.45]].filter((_, i) => q > 0.012 || i % 2 === 0).map(([a, b]) => F(s + a * q, t + b * q, k)), F.n, colour);
/** Slanting stripes over a band of a face, from (s0, t0) to (s1, t1): `n` of them, cut to the band. */
function stripes(m, F, s0, t0, s1, t1, k, n, colour) {
  const [w, tilt] = [(s1 - s0) / n / 2, t1 - t0];
  for (let i = -Math.ceil(tilt / (2 * w)); i < n; i++) {
    const a = s0 + i * 2 * w;
    // Its four corners, then what of it lies between s0 and s1.
    let P = [[a, t0], [a + w, t0], [a + w + tilt, t1], [a + tilt, t1]];
    for (const [lim, sg] of [[s0, 1], [s1, -1]]) {
      P = P.flatMap((p, j) => {
        const q = P[(j + 1) % P.length];
        const [dp, dq] = [(p[0] - lim) * sg, (q[0] - lim) * sg];
        const cut = dp * dq < -1e-12 ? [[lim, lerp(p[1], q[1], dp / (dp - dq))]] : [];
        return dp >= -1e-9 ? [p, ...cut] : cut;
      });
    }
    if (P.length > 2) sheet(m, P.map(([x, y]) => F(x, y, k)), F.n, colour);
  }
}

// ---------------------------------------------------------------- the post-and-rail fence

/**
 * One bay of a post-and-rail fence along x: two squared posts with cut edges, rails that run on over their faces from end to end, bolted. Settings `g`: `post`, `rails`,
 * `rail` (a rail's height), `cut` ('sawn' | 'split': wavy, uneven rails | 'pole': half-round ones), `head` ('ridge' | 'slant'), `boxes`.
 */
export function railPanelMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const r = rng(seed);
  const [X, h, Z] = [size[0] / 2, size[1], size[2] / 2];
  const near = level === 0;
  const moss = look.moss ? hex(look.moss) : null;
  const n = noise3(seed);
  const tone = (base, k, s = 1) => { const t = woodTone(scale3(hex(base), s), r, look, seed + k); return moss ? (p) => mix3(t(p), moss, 0.4 * clamp01(1 - p[1] / 0.24) * clamp01(n(p[0] * 5, p[1] * 5, p[2] * 5) * 0.5 + 0.6)) : t; };
  const p = g.post;
  const deep = 0.034;
  const front = Z - 0.0025; // the posts' faces, the rails let into them
  const y0 = (k) => h * (0.28 + (0.56 * k) / (g.rails - 1));
  for (const s of [-1, 1]) {
    const cx = s * (X - p / 2);
    const col = tone(look.post ?? look.wood, 50 + s);
    along(m, [0, 1, 0], () => {
      if (!near) { box(m, [cx - p / 2, 0, -Z], [cx + p / 2, h, Z], col, ['ny']); return; }
      const e = 0.005;
      const ring = (y) => { const [a, b, c] = [p / 2, -Z, front]; return [[a, b + e], [a, c - e], [a - e, c], [-a + e, c], [-a, c - e], [-a, b + e], [-a + e, b], [a - e, b]].map(([x, z]) => [cx + x, typeof y === 'function' ? y(x, z) : y, z]); };
      const top = g.head === 'slant' ? (x, z) => h - 0.035 * clamp01((z + Z) / (2 * Z)) - 0.001 : (x) => h - 0.02 * (Math.abs(x) / (p / 2));
      const [A, B] = [ring(0), ring(top)];
      for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; quadN(m, A[i], A[j], B[j], B[i], [(A[i][0] + A[j][0]) / 2 - cx, 0, (A[i][2] + A[j][2]) / 2 - (front - Z) / 2], col); }
      const end = (q) => scale3(col(q), 1.12);
      if (g.head === 'slant') sheet(m, B, [0, 1, 0.3], end);
      else { const [f, b] = [[cx, h, front], [cx, h, -Z]]; sheet(m, [B[0], B[1], B[2], f, b, B[7]], [1, 2, 0], end); sheet(m, [B[4], B[5], B[6], b, f, B[3]], [-1, 2, 0], end); triN(m, B[2], B[3], f, [0, 0, 1], col); triN(m, B[6], B[7], b, [0, 0, -1], col); }
    });
  }
  const all = Array.from({ length: g.rails }, (_, k) => k);
  for (const k of all) {
    const col = tone(look.wood, 20 + k);
    const q = g.rail / 2;
    const y = y0(k);
    along(m, [1, 0, 0], () => {
      if (!near) { box(m, [-X + p, y - q, Z - deep], [X - p, y + q, Z], col, level === 2 ? ['nx', 'px', 'ny'] : ['nx', 'px']); return; }
      // Its outline at a few places along it: a sawn rail is straight, a split one wanders, a pole is round in front.
      const e0 = X - 0.002; // (its ends a hair inside the posts' outer sides, not in their plane)
      const cuts = g.cut === 'split' ? [-e0, -X * 0.42, X * 0.3, e0] : [-e0, e0];
      const at = cuts.map((x, i) => {
        const j = g.cut === 'split' ? () => r.range(0, 0.007) : () => 0.001;
        const [lo, hi] = [y - q + j(), y + q - j()];
        const [f, b] = [Z - (g.cut === 'split' && i % 3 ? r.range(0, 0.006) : 0), Z - deep];
        const e = g.cut === 'pole' ? 0.03 : g.cut === 'split' ? 0.018 : 0.007;
        const ez = g.cut === 'pole' ? 0.018 : e;
        return [[lo, b], [lo, f - ez], [lo + e, f], [hi - e, f], [hi, f - ez], [hi, b]].map(([v, w]) => [x, v, w]);
      });
      // (Its back only between the posts: a face inside a post would change what a round goes through.)
      const xb = X - p + 0.001;
      quadN(m, [-xb, y - q + 0.001, Z - deep], [xb, y - q + 0.001, Z - deep], [xb, y + q - 0.001, Z - deep], [-xb, y + q - 0.001, Z - deep], [0, 0, -1], (c) => scale3(col(c), 0.9));
      for (let i = 0; i + 1 < at.length; i++) for (let v = 0; v < 5; v++) { const w = (v + 1) % 6; const [a, b] = [at[i][v], at[i][w]]; quadN(m, a, b, at[i + 1][w], at[i + 1][v], [0, a[2] - b[2], b[1] - a[1]], (c, nn) => scale3(col(c), nn[1] > 0.6 ? 1.1 : nn[1] < -0.6 ? 0.7 : 1)); }
      for (const [i, s] of [[0, -1], [at.length - 1, 1]]) sheet(m, at[i], [s, 0, 0], (c) => scale3(col(c), 1.1));
    });
    // Two bolts a post, one above the other's line.
    if (near) bare(m, () => { const F = face([0, 0, Z], [1, 0, 0], [0, 1, 0]); for (const s of [-1, 1]) for (const e of g.cut === 'sawn' ? [-1, 1] : [0]) stud(m, F, s * (X - p / 2) + e * 0.015, y + e * 0.018, 0.0008, 0.0075, scale3(hex('#4b4a47'), 0.8)); });
  }
  return finish(m, size, g, level);
}

// ---------------------------------------------------------------- the nightstand

/**
 * A nightstand: four legs that run up as corner posts, panels let in between them, a drawer (or two) and a top that stands over it. Settings `g`: `body` [half width, underside],
 * `leg` [half its section above, at the floor], `top` [its thickness], `front` ('one' | 'two' | 'panel'), `foot` ('taper' | 'block'). Its front is at +z.
 */
export function frameStandMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const r = rng(seed);
  const own = { jitter: 0.04, grime: 0.2, groundReach: 0.3 };
  const [X, h] = [size[0] / 2, size[1]];
  const near = level === 0;
  const [b, under] = g.body;
  const T = h - g.top[0];
  const wood = woodTone(hex(look.wood), r, own, seed + 1);
  const upper = woodTone(hex(look.top ?? look.wood), r, own, seed + 2);
  const leg = woodTone(hex(look.leg ?? look.wood), r, own, seed + 3);
  const front = woodTone(hex(look.front ?? look.wood), r, own, seed + 20);
  // The top: its lower edge cut under, its upper one eased.
  const rows = near ? [[X - 0.018, T], [X, T + 0.014], [X, h - 0.007], [X - 0.007, h]] : [];
  if (near) rise(m, rows.map(([a, y]) => cutRing(a, a, 0.018, y)), upper, { foot: true });
  else box(m, [-X, T, -X], [X, h, X], upper);
  if (level === 2) {
    box(m, [-b, under, -b], [b, T, b], (p, n) => scale3((n[2] > 0.5 ? front : wood)(p), 0.98), ['py']);
    for (const s of [-1, 1]) for (const z of [-1, 1]) box(m, [s * (b - 0.023) - 0.023, 0, z * (b - 0.023) - 0.023], [s * (b - 0.023) + 0.023, under, z * (b - 0.023) + 0.023], leg, ['ny', 'py']);
    return finish(m, size, g, level);
  }
  const [k1, k0] = g.leg;
  const inn = near ? 0.012 : 0.004;
  // The case behind the posts: panels on three sides, dark behind the drawer.
  along(m, [1, 0, 0], () => box(m, [-b + inn, under + 0.012, -b + inn], [b - inn, T + 0.002, b - inn], (p, n) => scale3(wood(p), n[1] < -0.5 ? 0.5 : n[2] > 0.5 ? 0.3 : 0.92), ['py']));
  along(m, [0, 1, 0], () => { for (const s of [-1, 1]) for (const z of [-1, 1]) {
    // A post: square above, drawn in below the case on its two inner sides (or a block foot).
    const [cx, cz] = [s * b, z * b];
    const sq = (y, k) => [[0, 0], [-s * 2 * k, 0], [-s * 2 * k, -z * 2 * k], [0, -z * 2 * k]].map(([u, v]) => [cx + u, y, cz + v]);
    const Y = near && g.foot === 'block' ? [[0, k0 * 1.25], [0.05, k0 * 1.25], [0.065, k0 * 0.95], [under - 0.01, k1], [T + 0.002, k1]] : near ? [[0, k0], [under - 0.01, k1], [T + 0.002, k1]] : [[0, k0 * 1.15], [T + 0.002, k1]];
    for (let i = 0; i + 1 < Y.length; i++) { const [A, B] = [sq(...Y[i]), sq(...Y[i + 1])]; const mid = [cx - s * Y[i][1], 0, cz - z * Y[i][1]]; for (let q = 0; q < 4; q++) { const w = (q + 1) % 4; quadN(m, A[q], A[w], B[w], B[q], [(A[q][0] + A[w][0]) / 2 - mid[0], 0, (A[q][2] + A[w][2]) / 2 - mid[2]], leg); } }
  } });
  const F = face([-b, 0, b], [1, 0, 0], [0, 1, 0]);
  const [a0, a1, c0, c1] = [2 * k1 + 0.004, 2 * b - 2 * k1 - 0.004, under + 0.034, T - 0.018];
  const G = Object.assign((s, t, k = 0) => F(s, t, k - inn), { n: F.n });
  const pull = hex(look.pull);
  // A rail under the drawer, a rail over it, then the drawers.
  along(m, [1, 0, 0], () => { for (const [y0, y1] of [[under, c0 - 0.004], [c1 + 0.004, T]]) { strip(m, G, 2 * k1, y0, 2 * b - 2 * k1, y1, inn * 0.7, (p) => scale3(wood(p), 0.95)); if (near) quadN(m, G(2 * k1, y0, 0), G(2 * b - 2 * k1, y0, 0), G(2 * b - 2 * k1, y0, inn * 0.7), G(2 * k1, y0, inn * 0.7), [0, -1, 0], (p) => scale3(wood(p), 0.5)); } });
  const doors = g.front === 'two' ? [[a0, b - 0.003], [b + 0.003, a1]] : [[a0, a1]];
  for (const [u0, u1] of doors) {
    const mid = (u0 + u1) / 2;
    const yc = (c0 + c1) / 2;
    along(m, [1, 0, 0], () => {
      if (!near) { strip(m, G, u0, c0, u1, c1, inn * 0.9, front); return; }
      pad(m, G, u0, c0, u1, c1, inn * 0.9, 0.004, front, (p) => scale3(front(p), 0.7));
      if (g.front === 'panel') { // A field sunk in a frame.
        const e = 0.034;
        const O = Object.assign((s, t, k = 0) => G(s, t, inn * 0.9 + 0.0008 + k), { n: F.n });
        for (const [p0, q0, p1, q1, w] of [[u0 + e, c1 - e, u1 - e, c1 - e, 0.45], [u0 + e, c0 + e, u1 - e, c0 + e, 1.25], [u0 + e, c0 + e, u0 + e, c1 - e, 0.62], [u1 - e, c0 + e, u1 - e, c1 - e, 0.62]]) { const [dx, dy] = p0 === p1 ? [0.004, 0] : [0, 0.004]; strip(m, O, Math.min(p0, p1) - dx, Math.min(q0, q1) - dy, Math.max(p0, p1) + dx, Math.max(q0, q1) + dy, 0, (p) => scale3(front(p), w)); }
      }
    });
    bare(m, () => {
      const k = inn * 0.9;
      if (g.front === 'two') { // A short bar on two pins.
        const o = G(mid, yc, k);
        box(m, [o[0] - 0.045, o[1] - 0.006, o[2] + 0.014], [o[0] + 0.045, o[1] + 0.006, o[2] + 0.025], pull);
        if (near) for (const s of [-1, 1]) box(m, [o[0] + s * 0.034 - 0.005, o[1] - 0.005, o[2]], [o[0] + s * 0.034 + 0.005, o[1] + 0.005, o[2] + 0.015], scale3(pull, 0.8), ['nz', 'pz']);
      } else if (g.front === 'panel') { // A cup pull.
        const P = (a, t, q) => G(mid + a, yc + t, k + q);
        const arc = near ? [-1, -0.6, 0, 0.6, 1] : [-1, 0, 1];
        const [rim, back] = [arc.map((a) => P(a * 0.045, -0.012, 0.024 * Math.sqrt(1 - a * a * 0.96))), arc.map((a) => P(a * 0.045, 0.02 * Math.sqrt(1 - a * a * 0.9), 0.001))];
        for (let i = 0; i + 1 < arc.length; i++) quadN(m, rim[i], rim[i + 1], back[i + 1], back[i], [arc[i] + arc[i + 1], 1, 1], pull);
      } else turned(m, 'z', G(mid, yc, k), near ? [[0.011, 0], [0.009, 0.01], [0.02, 0.018], [0.021, 0.025], [0.012, 0.031], [0, 0.032]] : [[0.018, 0], [0.02, 0.025], [0, 0.031]], near ? 9 : 5, pull);
    });
  }
  return finish(m, size, g, level);
}

// ---------------------------------------------------------------- the transit case

/**
 * A moulded transit case: a tub and a lid with soft corners that meet in a pair of lips, ribs pressed into both, latches, a folding grip at each end, two runners. Settings `g`:
 * `seam` (where the lid begins), `ribs` (their middles, shares of half the width), `latches` (likewise), `mark` ('plate' | 'band' | 'corners': where the look's second colour sits), `boxes`.
 */
export function transitCaseMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const [W, h, Z] = [size[0] / 2, size[1], size[2] / 2];
  const ink = hex(look.ink ?? INK);
  const at = g.seam;
  if (level === 2) {
    prism(m, 0, [[-Z, 0], [Z, 0], [Z, 0.6], [Z - 0.1, h], [-Z + 0.1, h], [-Z, 0.6]], -W, W, c.paint(1), { skip: [0] });
    glow(m, face([-W, 0, Z], [1, 0, 0], [0, 1, 0]), W - 0.12, at + 0.05, W + 0.02, at + 0.085, 0.002, ink, 0.4);
    return finish(m, size, g, level);
  }
  const near = level === 0;
  const i = near ? 0.02 : 0.008;
  const cut = 0.04;
  const R = (o, y, q = cut) => cutRing(W - o, Z - o, q, y);
  // The lid's shoulder stays under the sloping boxes it collides with.
  const head = [[0.02, 0.05, 0.672], [0.035, 0.1, h - 0.006]].map(([x, z, y]) => cutRing(W - x, Z - z, cut * 0.9, y));
  if (near) {
    rise(m, [R(i + 0.015, 0.03), R(i, at - 0.035)], c.paint(0.97), { top: false, foot: true });
    rise(m, [R(i, at - 0.04), R(0.008, at - 0.032), R(0.008, at - 0.005), R(0.03, at - 0.004)], c.paint(1), { top: false });
    rise(m, [R(0.024, at - 0.02), R(0.024, at + 0.02)], c.iron(0.45), { top: false });
    rise(m, [R(0.024, at + 0.005), R(0.008, at + 0.005), R(0.008, at + 0.032), R(i, at + 0.038), R(i, 0.595), ...head], c.paint(1.05));
  } else {
    rise(m, [R(i, 0.03), R(i, at)], c.paint(0.97), { top: false, foot: true });
    rise(m, [R(i, at), R(i, 0.6), head[1]], c.paint(1.05));
    for (const [o, u, a] of [[[-W, 0, Z - i], [1, 0, 0], W], [[W, 0, -Z + i], [-1, 0, 0], W], [[W - i, 0, Z], [0, 0, -1], Z], [[-W + i, 0, -Z], [0, 0, 1], Z]]) strip(m, face(o, u, [0, 1, 0]), cut, at - 0.008, 2 * a - cut, at + 0.008, 0.003, c.iron(0.6));
  }
  for (const s of [-1, 1]) box(m, [s * W * 0.62 - 0.05, 0, -Z + 0.035], [s * W * 0.62 + 0.05, near ? 0.045 : 0.032, Z - 0.035], c.iron(1), near ? ['py'] : ['py', 'ny']);
  const sides = [[face([-W, 0, Z - i], [1, 0, 0], [0, 1, 0]), W], [face([W, 0, -Z + i], [-1, 0, 0], [0, 1, 0]), W]];
  sides.forEach(([F, a], q) => {
    if (near) for (const x of g.ribs) { pad(m, F, a + x * a - 0.03, 0.08, a + x * a + 0.03, at - 0.055, 0.011, 0.011, c.paint(1.02), c.paint(0.82)); }
    if (q === 0) for (const x of g.latches) {
      const s = a + x * a;
      if (!near) { strip(m, F, s - 0.04, at - 0.09, s + 0.04, at + 0.07, 0.004, c.steel(0.95)); continue; }
      pad(m, F, s - 0.045, at - 0.1, s + 0.045, at + 0.075, 0.0165, 0.006, c.steel(0.8), c.steel(0.5));
      pad(m, Object.assign((u, v, k = 0) => F(u, v, k + 0.0165), { n: F.n }), s - 0.028, at - 0.08, s + 0.028, at + 0.02, 0.0035, 0.006, c.steel(1.15), c.steel(0.7));
    } else for (const x of [-0.6, 0.6]) strip(m, F, a + x * a - 0.05, at - 0.05, a + x * a + 0.05, at + 0.05, near ? 0.0145 : 0.004, c.steel(0.7));
  });
  const [F] = sides[0];
  if (!near) glow(m, F, W - 0.105, at - 0.105, W - 0.025, at - 0.08, 0.004, ink, 0.6);
  if (near) {
    // Its plate with three lamps, and a grip in a dished field at each end.
    pad(m, F, W - 0.13, at - 0.19, W + 0.13, at - 0.06, 0.006, 0.005, c.iron(0.85), c.iron(0.6));
    for (let q = 0; q < 3; q++) glow(m, F, W - 0.105 + q * 0.03, at - 0.1, W - 0.085 + q * 0.03, at - 0.083, 0.0075, ink, q ? 0.3 : 0.9);
    for (const v of [0.13, 0.155]) strip(m, F, W - 0.105, at - v - 0.012, W + (v > 0.14 ? 0.03 : 0.1), at - v, 0.0075, c.steel(0.75));
    for (const s of [-1, 1]) {
      const e = face([s * (W - i), 0, s * 0.17], [0, 0, -s], [0, 1, 0]);
      pad(m, e, 0, 0.18, 0.34, 0.36, 0.004, 0.012, c.iron(0.5), c.paint(0.7));
      tube(m, [[0.05, 0.31], [0.06, 0.22], [0.28, 0.22], [0.29, 0.31]].map(([u, v]) => e(u, v, 0.012)), 0.0075, 4, c.steel(1.05));
    }
    // Ribs across the lid.
    const top = face([-W, h - 0.006, Z - 0.13], [1, 0, 0], [0, 0, -1]);
    for (const x of g.ribs) pad(m, top, W + x * W - 0.03, 0, W + x * W + 0.03, 2 * Z - 0.26, 0.006, 0.01, c.paint(1.1), c.paint(0.9));
  }
  if (g.mark === 'plate') strip(m, F, W + 0.16, at - 0.15, W + 0.26, at - 0.09, near ? 0.0035 : 0.003, c.trim(1));
  if (g.mark === 'band') for (const [E, a] of sides) strip(m, E, 0.06, 0.6 - 0.035, 2 * a - 0.06, 0.6 - 0.015, 0.003, c.trim(1));
  if (g.mark === 'corners') for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const o = [sx * (W - i), 0, sz * (Z - i - cut)]; const u = [-sx, 0, sz]; const E = sx * sz > 0 ? face(o, u, [0, 1, 0]) : face(o, u, [0, 1, 0]); const out = [sx, 0, sz]; const len = cut * Math.SQRT2; for (const [y0, y1] of [[0.09, at - 0.05], [at + 0.045, 0.59]]) { const P = (s, y) => { const p = E(s, y); return [p[0] + out[0] * 0.0022, p[1], p[2] + out[2] * 0.0022]; }; quadN(m, P(0.004, y0), P(len - 0.004, y0), P(len - 0.004, y1), P(0.004, y1), out, c.trim(1)); } }
  return finish(m, size, g, level);
}

// ---------------------------------------------------------------- the cargo box

/**
 * A cargo box: sheet sides with pressed fields between thin rails, cast corners, a lid on two latches, a grip at each side. Settings `g`: `field` ('swage': level grooves | 'ribs':
 * upright ones | 'plain'), `seam` (where the lid begins), `lamp` (a row of lamps on its plate).
 */
export function cargoBoxMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const [W, h, Z] = [size[0] / 2, size[1], size[2] / 2];
  const ink = hex(look.ink ?? INK);
  if (level === 2) {
    box(m, [-W, 0, -Z], [W, h, Z - 0.003], c.paint(0.98), ['ny']);
    glow(m, face([-W, 0, Z], [1, 0, 0], [0, 1, 0]), W - 0.13, 0.4, W + 0.13, 0.52, 0, hex(look.trim), 0.12);
    return finish(m, size, g, level);
  }
  const near = level === 0;
  const [k, cut, rail] = [0.012, 0.03, 0.05];
  const R = (o, y) => cutRing(W - o, Z - o, cut, y);
  const at = g.seam;
  // Sides, then the rails round its foot, its head and the seam of its lid.
  rise(m, [R(k, 0.02), R(k, h - 0.02)], c.paint(1), { top: false, foot: true });
  const hoop = (y0, y1, o, colour, top = false) => rise(m, near ? [R(k + 0.004, y0), R(o, y0 + 0.004), R(o, y1 - (top ? 0.014 : 0.004)), R(top ? o + 0.014 : k + 0.004, y1)] : [R(o, y0), R(o, y1)], colour, { top, foot: false });
  hoop(0, rail + 0.03, 0.004, c.iron(1.1));
  hoop(h - rail, h - (near ? 0.003 : 0), 0.004, c.paint(1.06), true); // (just under the cast corners' tops)
  if (near) {
    const lip = (P, tone) => rise(m, P.map(([o, y]) => R(o, at + y)), tone, { top: false });
    lip([[k + 0.004, -0.032], [0.005, -0.022], [0.005, -0.006], [k, -0.006]], c.paint(0.94));
    lip([[k - 0.002, -0.01], [k - 0.002, 0.01]], c.iron(0.5));
    lip([[k, 0.006], [0.005, 0.006], [0.005, 0.022], [k + 0.004, 0.032]], c.paint(1.05));
    pad(m, face([-W, h - 0.0085, Z], [1, 0, 0], [0, 0, -1]), 0.16, 0.16, 2 * W - 0.16, 2 * Z - 0.16, 0.0075, 0.02, c.paint(1.1), c.paint(0.88));
  }
  const [lo, hi] = [rail + 0.055, near ? at - 0.055 : h - rail - 0.02];
  const sides = [face([-W, 0, Z - k], [1, 0, 0], [0, 1, 0]), face([W, 0, -Z + k], [-1, 0, 0], [0, 1, 0]), face([W - k, 0, Z], [0, 0, -1], [0, 1, 0]), face([-W + k, 0, -Z], [0, 0, 1], [0, 1, 0])];
  sides.forEach((F, i) => {
    const a = i < 2 ? 2 * W : 2 * Z;
    if (!near) { strip(m, F, 0.02, at - 0.012, a - 0.02, at + 0.012, 0.003, c.iron(0.8)); if (i === 0) strip(m, F, a / 2 - 0.13, lo + 0.3, a / 2 + 0.13, lo + 0.42, 0.003, c.trim(1)); if (i === 0) glow(m, F, a / 2 - 0.1, lo + 0.365, a / 2 + 0.01, lo + 0.395, 0.007, ink, 0.6); return; }
    const grip = i > 1;
    // The pressed field, and what is pressed into it.
    pad(m, F, 0.085, lo, a - 0.085, hi, 0.005, 0.014, c.paint(1.02), c.paint(0.8));
    const G = Object.assign((u, v, o = 0) => F(u, v, o + 0.0051), { n: F.n });
    if (!grip && g.field === 'swage') for (const [t0, t1] of [[lo + 0.03, lo + 0.085], [lo + 0.125, lo + 0.18], [hi - 0.18, hi - 0.125], [hi - 0.085, hi - 0.03]]) pad(m, G, 0.12, t0, a - 0.12, t1, 0.006, 0.01, c.paint(1.06), c.paint(0.8));
    else if (!grip && g.field === 'ribs') for (const x of [0.15, 0.36, 0.64, 0.85]) pad(m, G, x * a - 0.027, lo + 0.03, x * a + 0.027, hi - 0.03, 0.006, 0.01, c.paint(1.06), c.paint(0.8));
    const over = 0.0055;
    if (!grip) { // Latches over the seam; the front's plate with its lamps and a stripe of the look's second colour.
      for (const x of [0.24, 0.76]) { pad(m, F, x * a - 0.035, at - 0.09, x * a + 0.035, at + 0.055, 0.0112, 0.004, c.steel(0.75), c.steel(0.5)); strip(m, F, x * a - 0.018, at - 0.075, x * a + 0.018, at + 0.012, 0.0118, c.steel(1.15)); }
      if (i === 0) {
        const y = (lo + hi) / 2;
        pad(m, F, a / 2 - 0.13, y - 0.065, a / 2 + 0.13, y + 0.065, over + 0.005, 0.004, c.trim(1), c.iron(0.7));
        strip(m, F, a / 2 - 0.11, y + 0.012, a / 2 + 0.11, y + 0.05, over + 0.0065, c.iron(0.8));
        for (let q = 0; q < 4; q++) glow(m, F, a / 2 - 0.1 + q * 0.034, y + 0.022, a / 2 - 0.078 + q * 0.034, y + 0.04, over + 0.0078, ink, q < 2 ? 0.85 : 0.2);
      }
    } else {
      const y = (lo + hi) / 2 + 0.07;
      pad(m, F, a / 2 - 0.15, y - 0.07, a / 2 + 0.15, y + 0.07, over + 0.002, 0.01, c.iron(0.5), c.paint(0.7));
      tube(m, [[-0.11, 0.035], [-0.11, -0.03], [0.11, -0.03], [0.11, 0.035]].map(([u, v]) => F(a / 2 + u, y + v, 0.0085)), 0.007, 4, c.steel(1.05));
    }
    // Pockets for a fork in the foot rail.
    for (const x of [0.3, 0.7]) strip(m, F, x * a - 0.09, 0.014, x * a + 0.09, 0.062, k - 0.0032, c.iron(0.4));
  });
  // Cast corners.
  if (near) for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const [y0, y1] of [[0, 0.1], [h - 0.1, h]]) {
    const q = 0.085;
    const o = [sx * W, sz * Z];
    const ring = (y, i) => [[0 + i, q], [q, q], [q, 0 + i], [0.026 + i, 0 + i], [0 + i, 0.026 + i]].map(([u, v]) => [o[0] - sx * u, y, o[1] - sz * v]);
    const top = y1 === h;
    const [A, B] = top ? [ring(y0, 0), ring(y1 - 0.012, 0)] : [ring(y0, 0), ring(y1, 0)];
    const put = (P, Q, up) => { for (const [i, j] of [[2, 3], [3, 4], [4, 0]]) { const mid = [(P[i][0] + P[j][0]) / 2 - (o[0] - sx * q), (P[i][2] + P[j][2]) / 2 - (o[1] - sz * q)]; quadN(m, P[i], P[j], Q[j], Q[i], [mid[0], up, mid[1]], c.steel(0.9)); } };
    put(A, B, 0);
    if (top) { const C = ring(h, 0.012); put(B, C, 0.05); sheet(m, C, [0, 1, 0], c.steel(1)); } else sheet(m, B, [0, 1, 0], c.steel(0.95));
  }
  return finish(m, size, g, level);
}

// ---------------------------------------------------------------- round vessels

/**
 * A round part from its outline `rows` [[half its width, height, colour of the band below], …] with `n` sides, a flat one to each side of the piece. Where the outline
 * folds inwards, the walls on both sides run on past the fold into the body: walls that only touch let the sun through between them (the shadow map draws every
 * face pulled in a little: packages/client/src/game/sunSkirts.ts). `ax`, `o`: its axis and where that starts, when it does not stand on the ground.
 */
export function hooped(m, rows, n, by, ax = 'y', o = [0, 0, 0]) {
  const out = 1 / Math.cos(Math.PI / n);
  const O = rows.map(([a, y]) => [a * out, y]);
  const fold = O.map((q, i) => i > 0 && i + 1 < O.length && (q[0] - O[i - 1][0]) * (O[i + 1][1] - q[1]) - (q[1] - O[i - 1][1]) * (O[i + 1][0] - q[0]) < -0.15 * Math.hypot(q[0] - O[i - 1][0], q[1] - O[i - 1][1]) * Math.hypot(O[i + 1][0] - q[0], O[i + 1][1] - q[1]));
  const past = (q, from) => { const d = [q[0] - from[0], q[1] - from[1]]; const l = Math.hypot(...d); return [q[0] + (d[0] / l) * 0.02, q[1] + (d[1] / l) * 0.02]; };
  for (let i = 0; i + 1 < O.length; i++) turned(m, ax, o, [fold[i] ? past(O[i], O[i + 1]) : O[i], fold[i + 1] ? past(O[i + 1], O[i]) : O[i + 1]], n, by[rows[i + 1][2]], { phase: Math.PI / n });
}

/**
 * A round vessel: `rows` [[radius, height, which paint, only near, not from far off], …] from the ground up, turned smooth, its hoops rolled out of the same sheet. Settings `g`: `sides`
 * [near, level 1, level 2], `gauge` [from, to, width, how far out its back lies, its depth] a level behind glass, `rails` [radius, from, to, 'grip' | 'stave'] four uprights between two hoops, `clamp` [radius,
 * height] bolts round its lid, `stripe` [radius, from, to], `wheel` [height, radius], `hatch` [how far out, from, to], `handle` [half its width, height], `boxes`.
 */
export function hoopVesselMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const h = size[1];
  const near = level === 0;
  const by = { paint: c.paint(1), hoop: c.paint(0.93), iron: c.iron(1.05), trim: c.trim(1), steel: c.steel(1), lid: c.paint(1.06) };
  const n = g.sides[level];
  const rows = g.rows.filter((r) => (near || !r[3]) && (level < 2 || !r[4]));
  hooped(m, rows, n, by);
  if (level === 2) {
    // Its lit gauge, just off the body as wide as it is there.
    const [y0, y1, w] = g.gauge;
    const wide = (y) => { const i = rows.findIndex((q, k) => k > 0 && q[1] >= y); const [p, q] = [rows[i - 1], rows[i]]; return lerp(p[0], q[0], (y - p[1]) / (q[1] - p[1] || 1)); };
    const a = Math.max(wide(y0), wide(y1), ...rows.filter((q) => q[1] > y0 && q[1] < y1).map((q) => q[0]));
    glow(m, face([-w / 2, 0, a], [1, 0, 0], [0, 1, 0]), w * 0.25, y0 + 0.03, w * 0.75, y1 - 0.03, 0.014, hex(look.ink ?? INK), 0.5);
    return finish(m, size, g, level);
  }
  const spoke = (t, a, y, s = 0) => [Math.sin(t) * a + Math.cos(t) * s, y, Math.cos(t) * a - Math.sin(t) * s];
  if (g.rails) {
    const [a, y0, y1, kind, gap = 0.05] = g.rails;
    for (let i = 0; i < 4; i++) {
      const t = (i + 0.5) * (Math.PI / 2);
      if (kind === 'grip') tube(m, near ? [[-0.02, y0], [gap, y0 + 0.05], [gap, y1 - 0.05], [-0.02, y1]].map(([o, y]) => spoke(t, a + o, y)) : [spoke(t, a + gap * 0.8, y0), spoke(t, a + gap * 0.8, y1)], 0.013, near ? 4 : 3, by.steel);
      else { const F = face(spoke(t, a, y0, -0.045), [Math.cos(t), 0, -Math.sin(t)], [0, 1, 0]); if (near) { pad(m, F, 0, 0, 0.09, y1 - y0, gap, 0.012, c.paint(0.98), c.paint(0.75)); for (const y of [0.05, y1 - y0 - 0.05]) stud(m, F, 0.045, y, gap + 0.0015, 0.013, c.steel(1)); } else pad(m, F, 0, 0, 0.09, y1 - y0, gap, 0.01, c.paint(0.98), c.paint(0.8)); }
    }
  }
  if (g.stripe) { // Slanting stripes round the body, one to each of its flat sides (a band farther off).
    const [a, y0, y1] = g.stripe;
    const w = 2 * a * Math.tan(Math.PI / n);
    for (let i = 0; i < n; i++) { const t = ((i + 1) / n) * Math.PI * 2; const F = face(spoke(t, a, 0, -w / 2), [Math.cos(t), 0, -Math.sin(t)], [0, 1, 0]); if (near) sheet(m, [[0, y0], [w * 0.5, y0], [w, y1], [w * 0.5, y1]].map(([u, v]) => F(u, v)), F.n, by.trim); else strip(m, F, 0, lerp(y0, y1, 0.25), w, lerp(y0, y1, 0.75), 0, by.trim); }
  }
  if (g.clamp && near) for (let i = 0; i < 6; i++) { const [a, y] = g.clamp; const p = spoke(((i + 0.5) / 6) * Math.PI * 2, a, y); turned(m, 'y', [p[0], y, p[2]], [[0.017, -0.01], [0.017, 0.012], [0, 0.014]], 5, by.steel); }
  if (g.gauge) {
    const [y0, y1, w, a, d = 0.014] = g.gauge;
    const F = face([-w / 2, y0, a], [1, 0, 0], [0, 1, 0]);
    const H = y1 - y0;
    pad(m, F, 0, 0, w, H, d, 0.01, c.iron(0.8), c.iron(1.1));
    const ink = hex(look.ink ?? INK);
    if (near) { strip(m, F, w * 0.36, H * 0.1, w * 0.64, H * 0.9, d + 0.001, hex(look.glass ?? '#0d2029')); glow(m, F, w * 0.4, H * 0.12, w * 0.6, H * 0.62, d + 0.002, ink, 0.8); for (let i = 0; i < 4; i++) strip(m, F, w * 0.7, H * (0.18 + i * 0.2), w * 0.84, H * (0.18 + i * 0.2) + 0.006, d + 0.001, c.steel(1)); } else glow(m, F, w * 0.36, H * 0.12, w * 0.64, H * 0.62, d + 0.002, ink, 0.7);
  }
  if (g.wheel) {
    const [y, R] = g.wheel;
    turned(m, 'y', [0, 0, 0], [[0.06, y], [0.045, y + 0.03], [0.022, y + 0.035], [0.022, h - 0.012], [0, h - 0.012]], near ? 8 : 5, by.steel);
    const q = near ? 12 : 6;
    tube(m, Array.from({ length: q }, (_, i) => { const a = (i / q) * Math.PI * 2; return [Math.cos(a) * R, h - 0.013, Math.sin(a) * R]; }), 0.013, near ? 4 : 3, by.trim, { closed: true });
    if (near) for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; tube(m, [[Math.cos(a) * 0.02, h - 0.03, Math.sin(a) * 0.02], [Math.cos(a) * R, h - 0.014, Math.sin(a) * R]], 0.008, 3, by.steel); }
  }
  if (g.handle) { const [r, y] = g.handle; tube(m, [[-r, y, 0], [-r, h - 0.045, 0], [-r + 0.03, h - 0.009, 0], [r - 0.03, h - 0.009, 0], [r, h - 0.045, 0], [r, y, 0]], 0.009, near ? 5 : 3, by.steel); }
  if (g.hatch && near) { const [a, y0, y1] = g.hatch; const F = face([0.16, 0, -a], [-1, 0, 0], [0, 1, 0]); pad(m, F, 0, y0, 0.32, y1, 0.012, 0.012, c.paint(0.95), c.paint(0.7)); for (const u of [0.03, 0.29]) for (const f of [0.08, 0.5, 0.92]) stud(m, F, u, lerp(y0, y1, f), 0.0135, 0.011, c.steel(1)); }
  return finish(m, size, g, level);
}

// ---------------------------------------------------------------- the muck skip

/**
 * A steel skip heaped with ore: plates that slope out from a flat bottom to a rolled rim, folded stiffeners, a lifting lug at each end, two channels under it for a fork. Settings `g`:
 * `rim`, `ribs` (their middles along it, near), `ends` ('hook' | 'plate' | 'bars'), `heap` ('lumps' | 'gravel'), `boxes`. `look`: `ore`, `vein`.
 */
export function muckSkipMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const [W, h, Z] = [size[0] / 2, size[1], size[2] / 2];
  const near = level === 0;
  const rim = g.rim;
  const foot = 0.1;
  // How far out the plates stand at a height.
  const up = (y) => (y - foot) / (rim - 0.05 - foot);
  const px = (y) => lerp(0.46, W - 0.018, up(y));
  const pz = (y) => lerp(0.8, Z - 0.03, up(y));
  const plan = (a, b, q, y) => (near ? cutRing(a, b, q, y) : [[a, y, -b], [a, y, b], [-a, y, b], [-a, y, -b]]);
  const ring = (y) => plan(px(y), pz(y), 0.03, y);
  rise(m, [ring(foot), ring(rim - 0.045)], c.paint(1), { top: false, foot: level < 2 });
  const R = (o, y) => plan(W - o, Z - o, 0.035, y);
  // (Its inner side, down behind the ore.)
  const [I0, I1] = [R(0.04, rim), R(0.045, rim - 0.12)];
  I0.forEach((p, i) => { const j = (i + 1) % I0.length; quadN(m, p, I0[j], I1[j], I1[i], [-(p[0] + I0[j][0]), 0, -(p[2] + I0[j][2])], c.paint(0.7)); });
  if (near) rise(m, [R(0.022, rim - 0.062), R(0.004, rim - 0.055), R(0, rim - 0.04), R(0, rim - 0.015), R(0.012, rim), R(0.04, rim)], c.paint(0.9), { top: false });
  else rise(m, [R(0, rim - 0.05), R(0, rim), R(0.04, rim)], c.paint(0.9), { top: false });
  for (const s of [-1, 1]) {
    if (level === 2) { box(m, [s * 0.36 - 0.06, 0, -0.78], [s * 0.36 + 0.06, foot + 0.01, 0.78], c.iron(1), ['py', 'ny']); continue; }
    // The channels: hollow, seen from the ends.
    const [a, b] = [s * 0.34 - 0.085, s * 0.34 + 0.085];
    box(m, [a, 0, -0.855], [b, foot + 0.015, 0.855], c.iron(1), ['py']);
    if (near) for (const z of [-1, 1]) { const F = face([z > 0 ? a : b, 0, z * 0.855], [z, 0, 0], [0, 1, 0]); strip(m, F, 0.014, 0.014, 0.156, foot - 0.006, 0.001, c.iron(0.25)); }
  }
  if (level < 2) {
    for (const s of [-1, 1]) for (const z of near ? g.ribs : [-0.45, 0.45]) { // Folded stiffeners down the long sides.
      const [y0, y1, w] = [foot + 0.02, rim - 0.055, 0.03];
      const P = (y, o, e) => [s * (px(y) + o), y, z + e];
      const o = near ? 0.026 : 0.02;
      quadN(m, P(y0, o * 0.6, -w * 0.6), P(y0, o * 0.6, w * 0.6), P(y1, o, w * 0.6), P(y1, o, -w * 0.6), [s, 0, 0], c.paint(1.05));
      for (const e of [-1, 1]) quadN(m, P(y0, -0.01, e * w), P(y0, o * 0.6, e * w * 0.6), P(y1, o, e * w * 0.6), P(y1, -0.01, e * w), [s * 0.4, 0, e], c.paint(0.78));
    }
    for (const s of near ? [-1, 1] : []) {
      const F = s > 0 ? face([-0.5, foot, pz(foot)], [1, 0, 0], [0, rim - 0.05 - foot, Z - 0.03 - 0.8]) : face([0.5, foot, -pz(foot)], [-1, 0, 0], [0, rim - 0.05 - foot, -(Z - 0.03 - 0.8)]);
      if (g.ends === 'bars') for (const t of [0.2, 0.42]) pad(m, F, 0.08, t, 0.92, t + 0.05, 0.022, 0.012, c.paint(1.04), c.paint(0.78));
      else for (const u of [0.14, 0.86]) pad(m, F, u - 0.028, 0.05, u + 0.028, 0.66, 0.02, 0.012, c.paint(1.04), c.paint(0.78));
      // The lug: a plate and a bar bent out of it; the second colour is a small plate beside it.
      if (g.ends !== 'plate') { pad(m, F, 0.42, 0.5, 0.58, 0.66, 0.01, 0.006, c.steel(0.75), c.iron(0.8)); tube(m, [[0.455, 0.63], [0.455, 0.54], [0.545, 0.54], [0.545, 0.63]].map(([u, v], i) => F(u, v, i % 3 ? 0.03 : 0.012)), 0.011, 5, c.steel(1)); }
      else { pad(m, F, 0.36, 0.3, 0.64, 0.56, 0.012, 0.006, c.steel(0.7), c.iron(0.7)); for (const [u, v] of [[0.39, 0.33], [0.61, 0.33], [0.39, 0.53], [0.61, 0.53]]) stud(m, F, u, v, 0.0135, 0.012, c.steel(1.1)); }
      strip(m, F, 0.2, 0.545, 0.33, 0.62, 0.003, c.trim(1));
    }
    if (!near) for (const s of [-1, 1]) { const F = s > 0 ? face([-0.5, foot, pz(foot)], [1, 0, 0], [0, 0.72, Z - 0.83]) : face([0.5, foot, -pz(foot)], [-1, 0, 0], [0, 0.72, -(Z - 0.83)]); strip(m, F, 0.42, 0.5, 0.58, 0.66, 0.004, c.steel(0.75)); }
    sheet(m, cutRing(W - 0.03, Z - 0.03, 0.03, rim - 0.084), [0, 1, 0], c.iron(0.6)); // (Under the ore: the sun would come through between its faces.)
  }
  // The ore: a heap of broken rock, its slope uneven, single lumps lying on it.
  const [ore, vein] = [hex(look.ore ?? '#6d5244'), hex(look.vein ?? '#b98a5a')];
  const [bump, tint] = [noise3(seed + 5), noise3(seed + 9)];
  const [nx, nz] = near ? [7, 12] : level === 1 ? [3, 5] : [2, 2];
  const [bx, bz] = [W - 0.03, Z - 0.03];
  const rough = near ? (g.heap === 'gravel' ? 0.035 : 0.06) : 0.04;
  const at = (i, j) => {
    const [u, v] = [(i / nx) * 2 - 1, (j / nz) * 2 - 1];
    const edge = Math.min(1, 1.6 * Math.min(1 - Math.abs(u), 1 - Math.abs(v)));
    const inside = i > 0 && i < nx && j > 0 && j < nz;
    const jig = inside ? 0.045 : 0;
    return [u * bx + jig * bump(i * 3.1, 7, j * 2.7), rim - 0.075 + (h - rim + 0.045) * Math.sqrt(Math.max(0, edge)) + (inside ? rough * bump(i * 1.9, 3, j * 2.3) : 0), v * bz + jig * bump(i * 2.3, 1, j * 3.7)];
  };
  const rock = (v) => mix3(scale3(ore, 0.85 + 0.35 * v), vein, clamp01((v - 0.35) * 1.4) * 0.45);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
    for (const [a, b, d] of (i + j) % 2 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]]) triN(m, q[a], q[b], q[d], [0, 1, 0], rock(tint(i * 1.3 + a, 2, j * 1.7 + d)));
  }
  if (near && g.heap === 'lumps') { const r = rng(seed + 77); for (let i = 0; i < 7; i++) {
    const [u, v] = [r.range(-0.55, 0.55), r.range(-0.75, 0.75)];
    const s = r.range(0.07, 0.11);
    const p = at(((u + 1) / 2) * nx, ((v + 1) / 2) * nz);
    const y = Math.min(p[1] - s * 0.2, h - 0.004 - s * 0.72);
    const turn = r.range(0, 6);
    const base = Array.from({ length: 5 }, (_, k) => { const a = turn + (k / 5) * Math.PI * 2; const q = s * r.range(0.8, 1.15); return [p[0] + Math.cos(a) * q, y, p[2] + Math.sin(a) * q]; });
    const crown = base.map(([x, , z]) => [p[0] + (x - p[0]) * 0.55, y + s * r.range(0.5, 0.7), p[2] + (z - p[2]) * 0.55]);
    const col = () => rock(r.range(-0.2, 0.8));
    for (let k = 0; k < 5; k++) { const j = (k + 1) % 5; quadN(m, base[k], base[j], crown[j], crown[k], [(base[k][0] + base[j][0]) / 2 - p[0], 0.05, (base[k][2] + base[j][2]) / 2 - p[2]], col()); triN(m, crown[k], crown[j], [p[0], y + s * 0.72, p[2]], [0, 1, 0], col()); }
  } }
  return finish(m, size, g, level);
}

// ---------------------------------------------------------------- the portal frame

/**
 * A square frame of welded box beams on four cast piers, as it keeps lorries off a pump or a pillar. Settings `g`: `pier` [half its width, its height], `post` half a post's width,
 * `beam` [its height, its thickness], `gusset` (its legs), `sign` ('slant' | 'bands' | 'plain': what the posts carry), `boxes`.
 */
export function portalFrameMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const [w, h] = size;
  const near = level === 0;
  const [f, top] = g.pier;
  const p = g.post;
  const at = w / 2 - f;
  const cast = concrete(seed, look.base)();
  const [tall, thick] = g.beam;
  const [y0, y1] = g.band;
  for (const x of [-at, at]) for (const z of [-at, at]) {
    const o = [x, z];
    if (!near) { box(m, [x - f, 0, z - f], [x + f, top, z + f], cast, ['ny']); box(m, [x - p, top - 0.01, z - p], [x + p, h, z + p], c.paint(1), ['ny']); }
    if (level === 2) continue;
    if (near) rise(m, [[f, 0], [f, top - 0.06], [f - 0.05, top - 0.012]].map(([a, y]) => cutRing(a, a, 0.035, y, o)), cast);
    // The post: welded, its edges cut, on a plate with four bolts.
    if (near) {
      rise(m, [cutRing(p, p, 0.022, top - 0.015, o), cutRing(p, p, 0.022, h, o)], c.paint(1));
      box(m, [x - p - 0.03, top - 0.014, z - p - 0.03], [x + p + 0.03, top + 0.012, z + p + 0.03], c.iron(1), ['ny']);
      for (const a of [-1, 1]) for (const b of [-1, 1]) quadN(m, ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [x + a * (p + 0.008) + i * 0.014, top + 0.0135, z + b * (p + 0.008) + j * 0.014]), [0, 1, 0], c.steel(1.1));
    }
    for (const [u, q] of [[[1, 0, 0], [-1, 1]], [[-1, 0, 0], [1, -1]], [[0, 0, -1], [1, 1]], [[0, 0, 1], [-1, -1]]]) {
      const F = face([x + q[0] * p, 0, z + q[1] * p], u, [0, 1, 0]);
      const [a, b] = [0.0225, 2 * p - 0.0225];
      if (g.sign === 'slant') { if (near) { strip(m, F, a, y0, b, y1, 0.0012, c.paint(1.05)); stripes(m, F, a, y0, b, y1, 0.0022, 1, c.trim(1)); } else strip(m, F, a, lerp(y0, y1, 0.25), b, lerp(y0, y1, 0.75), 0.003, c.trim(1)); }
      else if (g.sign === 'bands') for (const [t0, t1] of near ? [[y0, y0 + 0.07], [y1 - 0.07, y1]] : [[y0 + 0.05, y1 - 0.05]]) strip(m, F, a, t0, b, t1, near ? 0.0015 : 0.003, c.trim(1));
      else strip(m, F, a + 0.03, lerp(y0, y1, 0.3), b - 0.03, lerp(y0, y1, 0.7), near ? 0.0015 : 0.003, c.trim(1));
    }
  }
  const [r0, r1] = [h - tall, h - 0.008];
  const t = thick / 2;
  const e = 0.016;
  const cross = near ? [[-t + e, r0], [t - e, r0], [t, r0 + e], [t, r1 - e], [t - e, r1], [-t + e, r1], [-t, r1 - e], [-t, r0 + e]] : [[-t, r0], [t, r0], [t, r1], [-t, r1]];
  for (const s of [-at, at]) for (const ax of [0, 2]) {
    const P = (l, y, o) => (ax === 0 ? [l, y, s + o] : [s + o, y, l]);
    prism(m, ax, cross.map(([o, y]) => [s + o, y]), -at + p - 0.01, at - p + 0.01, c.paint(1.03), { ends: false });
    if (level === 2) continue;
    for (const q of [-1, 1]) {
      const l0 = q * (at - p);
      // A gusset: a thick plate in the corner, its long edge cut straight.
      const k = g.gusset;
      const T = thick * 0.3;
      const tri = near ? [[l0, r0 + 0.005], [l0 - q * k, r0 + 0.005], [l0 - q * k, r0 - 0.05], [l0 - q * 0.05, r0 - k], [l0, r0 - k]] : [[l0, r0], [l0 - q * k, r0], [l0, r0 - k]];
      for (const v of [-1, 1]) sheet(m, tri.map(([l, y]) => P(l, y, v * T)), P(0, 0, v * 9).map((x, i) => (i === (ax === 0 ? 2 : 0) ? v : 0)), c.paint(0.95));
      for (const [a, b] of near ? [[1, 2], [2, 3], [3, 4]] : [[1, 2]]) quadN(m, P(...tri[a], -T), P(...tri[b], -T), P(...tri[b], T), P(...tri[a], T), ax === 0 ? [-q, -1, 0] : [0, -1, -q], c.paint(0.72));
      // Where the beam is bolted to the post: a plate all round it.
      if (near) { const d = l0 - q * 0.02; box(m, P(Math.min(l0, d), r0 - 0.006, -t - 0.006), P(Math.max(l0, d), r1 + 0.006, t + 0.006), c.iron(1.1), [ax === 0 ? (q > 0 ? 'px' : 'nx') : q > 0 ? 'pz' : 'nz']); }
    }
  }
  return finish(m, size, g, level);
}
