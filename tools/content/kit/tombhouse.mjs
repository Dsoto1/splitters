// A churchyard's larger stones (kit-prop type `hall`, docs/CONTENT_PIPELINE.md, "Kit props"; docs/coordination/2027-01-01-last-old-pieces.md): a small
// burial enclosure, four walls between corner piers with a pointed doorway and the sky over it, and a square pillar with a cross. Each collides as the old
// piece it can stand in for does, and is drawn round those boxes. Nothing is written on either.
import { rng } from '../env/rng.mjs';
import { box, hex, quadN, scale3 } from './geom.mjs';
import { rect, stacked, stonework } from './garden.mjs';
import { piece } from './oddments.mjs';

/** A rectangle's corners with the corners cut by `k`, counter-clockwise from above as `rect` runs. */
const cham = (x, z, y, k, cx = 0, cz = 0) => [[x - k, z], [k - x, z], [-x, z - k], [-x, k - z], [k - x, -z], [x - k, -z], [x, k - z], [x, z - k]].map(([a, b]) => [cx + a, y, cz + b]);

/** A wall's face laid in courses, each stone its own shade: `P(u, y)` places it; whole at the lighter levels. `hole` [half width, height]: left free round u = 0. */
function coursed(m, r, P, [u0, u1], [y0, y1], n, c, level, hole = null) {
  const q = (a, b, s, t, k) => quadN(m, P(a, s), P(b, s), P(b, t), P(a, t), n, (p) => scale3(c(p, n), k));
  const spans = (s) => (hole && s < hole[1] - 1e-6 ? [[u0, -hole[0]], [hole[0], u1]] : [[u0, u1]]);
  if (level > 0) {
    for (const [a, b] of spans(y0)) q(a, b, y0, hole ? hole[1] : y1, 1);
    if (hole) q(u0, u1, hole[1], y1, 1);
    return;
  }
  const beds = [];
  for (const [a, b] of hole ? [[y0, hole[1]], [hole[1], y1]] : [[y0, y1]]) { const k = Math.max(1, Math.round((b - a) / 0.46)); for (let i = 0; i < k; i++) beds.push([a + ((b - a) * i) / k, a + ((b - a) * (i + 1)) / k]); }
  beds.forEach(([s, t], row) => {
    for (const [a, b] of spans(s)) {
      const k = Math.max(1, Math.round((b - a) / 1.08));
      const cuts = [a, ...Array.from({ length: k }, (_, i) => a + ((b - a) * (i + (row % 2 ? 0.35 : 0.75) + r.jitter(0.1))) / k).filter((u) => u > a + 0.08 && u < b - 0.08), b];
      for (let i = 0; i + 1 < cuts.length; i++) q(cuts[i], cuts[i + 1], s, t, 0.97 + r.jitter(0.2));
    }
  });
}

/**
 * The burial enclosure, its doorway towards +z. Settings `g`: `walls` { x: [inner, outer], z: [inner, outer], top } (half widths of the room and of its
 * walls), `plinth` [how far it stands out, height], `pier` { at [x, z], foot [half x, half z, height], shaft [half x, half z] }, `door` { half, spring,
 * top, band }, `boxes`. `look`: `stone`, `trim` (piers, doorway and coping), `moss`, `much`.
 */
export const tombHouseMesh = piece((m, seed, [, h], g, look, level) => {
  const r = rng(seed);
  const near = level === 0;
  const moss = { moss: hex(look.moss), much: +(look.much ?? 0.45) };
  const [c, t] = [stonework(seed, hex(look.stone), moss), stonework(seed + 3, hex(look.trim), moss)];
  const { x: [xi, xo], z: [zi, zo], top } = g.walls;
  const [po, ph] = g.plinth;
  const { half, spring, top: dt, band } = g.door;
  const under = top - 0.1;
  const up = top - 0.02; // (the walls run on into their coping: it stands out past what a shot can strike)
  for (const s of [-1, 1]) {
    // The side walls, inside and out, then the front and the back.
    coursed(m, r, (u, y) => [s * xo, y, u], [-zi, zi], [ph, up], [s, 0, 0], c, level);
    coursed(m, r, (u, y) => [s * xi, y, u], [-zi, zi], [0, up], [-s, 0, 0], c, level);
    const hole = s > 0 ? [half + band * 0.5, dt + band * 0.4] : null;
    coursed(m, r, (u, y) => [u, y, s * zo], [-xi, xi], [s > 0 ? 0 : ph, up], [0, 0, s], c, level, hole);
    coursed(m, r, (u, y) => [u, y, s * zi], [-xi, xi], [0, up], [0, 0, -s], c, level, hole);
    // Their coping, a worn slab lying over both faces.
    const cap = (lo, hi) => stacked(m, near ? [rect(...hi, under, ...lo), rect(...hi, top - 0.035, ...lo), rect(hi[0] - 0.03, hi[1] - 0.03, top, ...lo)] : [rect(...hi, under, ...lo), rect(hi[0] - 0.01, hi[1] - 0.01, top, ...lo)], t, { bottom: near });
    cap([(s * (xi + xo)) / 2, 0], [(xo - xi) / 2 + 0.05, zi - 0.05]);
    cap([0, (s * (zi + zo)) / 2], [xi + 0.02, (zo - zi) / 2 + 0.05]);
    // Their foot, outside: a plinth with a sloped top; under the doorway there is none.
    const foot = (P, n, a, b) => {
      quadN(m, P(a, 0, po), P(b, 0, po), P(b, ph - 0.1, po), P(a, ph - 0.1, po), n, (p) => t(p, n));
      quadN(m, P(a, ph - 0.1, po), P(b, ph - 0.1, po), P(b, ph, 0), P(a, ph, 0), [n[0], 1, n[2]], (p) => t(p, [0, 1, 0]));
    };
    foot((u, y, k) => [s * (xo + k), y, u], [s, 0, 0], -zi, zi);
    if (s < 0) foot((u, y, k) => [u, y, s * (zo + k)], [0, 0, s], -xi, xi);
  }
  // The corner piers: an eight-sided foot, a shaft, a cap that sheds the rain.
  const { at: [px, pz], foot: [fx, fz, fh], shaft: [sx, sz] } = g.pier;
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const [X, Z] = [a * px, b * pz];
    const k = 0.2;
    stacked(m, near ? [cham(fx, fz, 0, k, X, Z), cham(fx, fz, 0.14, k, X, Z), cham(fx - 0.03, fz - 0.03, 0.17, k, X, Z), cham(fx - 0.03, fz - 0.03, fh - 0.2, k, X, Z), cham(fx, fz, fh - 0.17, k, X, Z), cham(fx, fz, fh - 0.09, k, X, Z), cham(sx + 0.02, sz + 0.02, fh, 0.05, X, Z)] : level === 1 ? [cham(fx, fz, 0, k, X, Z), cham(fx, fz, fh - 0.09, k, X, Z), cham(sx + 0.02, sz + 0.02, fh, 0.05, X, Z)] : [rect(fx * 0.95, fz * 0.95, 0, X, Z), rect(fx * 0.95, fz * 0.95, fh, X, Z)], t);
    const [cx, cz] = [X - a * 0.05, Z + b * 0.04];
    stacked(m, near ? [cham(sx, sz, fh - 0.02, 0.05, cx, cz), cham(sx, sz, h - 0.42, 0.05, cx, cz), cham(sx - 0.035, sz - 0.035, h - 0.38, 0.05, cx, cz), cham(sx - 0.035, sz - 0.035, h - 0.24, 0.05, cx, cz), cham(sx + 0.02, sz + 0.02, h - 0.2, 0.05, cx, cz), cham(sx + 0.02, sz + 0.02, h - 0.11, 0.05, cx, cz), cham(sx * 0.35, sz * 0.35, h, 0.03, cx, cz)] : [rect(sx, sz, fh - 0.02, cx, cz), rect(sx, sz, h - 0.11, cx, cz), rect(sx * 0.35, sz * 0.35, h, cx, cz)], t);
  }
  // The doorway: a pointed arch of dressed stone, proud of the wall on both sides, a keystone at its head.
  const rows = [[half, 0], [half, spring], [half * 0.87, spring + (dt - spring) * 0.45], [half * 0.52, spring + (dt - spring) * 0.82], [0, dt]].map(([x, y], i) => [[x, y], [[half + band, 0], [half + band, spring + 0.1], [half * 0.9 + band * 0.9, spring + 0.52], [half * 0.5 + band * 0.66, dt + band * 0.5], [0, dt + band * 1.2]][i]]);
  const line = level === 2 ? [rows[0], rows[1], rows[3], rows[4]] : rows;
  const [d0, d1] = [zi - 0.025, zo + 0.17];
  for (const s of [-1, 1]) for (let i = 0; i + 1 < line.length; i++) {
    const [[a, A], [b, B]] = [line[i], line[i + 1]];
    const k = near ? 1 + r.jitter(0.07) : 1;
    const col = (p, n) => scale3(t(p, n), k);
    for (const [z, n] of [[d0, -1], [d1, 1]]) quadN(m, [s * a[0], a[1], z], [s * A[0], A[1], z], [s * B[0], B[1], z], [s * b[0], b[1], z], [0, 0, n], col);
    quadN(m, [s * a[0], a[1], d0], [s * a[0], a[1], d1], [s * b[0], b[1], d1], [s * b[0], b[1], d0], [-s * (b[1] - a[1]), -(a[0] - b[0]), 0], (p, n) => scale3(col(p, n), 0.82));
    quadN(m, [s * A[0], A[1], d0], [s * A[0], A[1], d1], [s * B[0], B[1], d1], [s * B[0], B[1], d0], [s * (B[1] - A[1]), A[0] - B[0], 0], col);
  }
  if (level < 2) { const [a, b, y0, y1] = [0.13, 0.19, dt - 0.02, dt + band * 1.75]; const f = (z) => [[-a, y0, z], [a, y0, z], [b, y1, z], [-b, y1, z]]; const [B, F] = [f(d0 - 0.07), f(d1 + 0.08)]; quadN(m, ...F, [0, 0, 1], t); quadN(m, ...B, [0, 0, -1], t); [[0, 1, [0, -1, 0]], [1, 2, [1, 0, 0]], [2, 3, [0, 1, 0]], [3, 0, [-1, 0, 0]]].forEach(([i, j, n]) => quadN(m, B[i], B[j], F[j], F[i], n, t)); }
});

/**
 * A square pillar on a stepped foot, a moulded head over it and a small cross on top, its arms along x. Settings `g`: `shaft` (half its width), `cross`
 * [half across, half deep, height], `boxes`. `look`: `stone`, `moss`.
 */
export const crossPillarMesh = piece((m, seed, [w, h], g, look, level) => {
  const c = stonework(seed, hex(look.stone), { moss: hex(look.moss) });
  const near = level === 0;
  const X = w / 2;
  const k = near ? 0.045 : 0.05;
  const ring = (x, y, q = k) => (level === 2 ? rect(x, x, y) : cham(x, x, y, q));
  const [cx, cz, ch] = g.cross;
  const top = h - ch;
  const s = g.shaft;
  stacked(m, near ? [ring(X, 0, 0.09), ring(X, 0.155, 0.09), ring(X - 0.03, 0.2, 0.09), ring(0.305, 0.205, 0.07), ring(0.305, 0.3, 0.07)] : [ring(X, 0, 0.09), ring(X, 0.18, 0.09), ring(0.305, 0.205, 0.07)], c);
  stacked(m, near ? [ring(0.295, 0.3, 0.06), ring(0.29, 0.44, 0.06), ring(0.245, 0.57), ring(0.245, 0.605), ring(s, 0.625), ring(s, 1.56), ring(s + 0.012, 1.575), ring(0.25, 1.6), ring(0.25, 1.71), ring(s, 1.74), ring(s, 1.82), ring(0.246, 1.89), ring(0.246, 1.97), ring(s - 0.02, 2.04), ring(0.185, top - 0.02), ring(0.15, top + 0.005)] : level === 1 ? [ring(0.295, 0.2, 0.06), ring(0.29, 0.44, 0.06), ring(s, 0.6), ring(s + 0.01, 1.58), ring(0.25, 1.71), ring(s + 0.02, 1.8), ring(0.246, 1.97), ring(0.17, top)] : [ring(0.295, 0.2), ring(0.29, 0.44), ring(s, 0.6), ring(s + 0.01, 1.58), ring(0.25, 1.95), ring(0.17, top)], c);
  // A sunk panel with a pointed head on each face of the shaft.
  if (near) for (const [a, b] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
    const P = (u, y, o) => [b * u + a * o, y, a * u + b * o];
    const [O, I] = [[[-0.13, 0.72], [0.13, 0.72], [0.13, 1.3], [0, 1.5], [-0.13, 1.3]], [[-0.105, 0.745], [0.105, 0.745], [0.105, 1.29], [0, 1.455], [-0.105, 1.29]]];
    for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; quadN(m, P(...O[i], s + 0.004), P(...O[j], s + 0.004), P(...I[j], s + 0.014), P(...I[i], s + 0.014), [a, 0, b], (p) => scale3(c(p), i === 2 || i === 3 ? 1.12 : i === 0 ? 0.7 : 0.9)); }
    for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; const N = [[-0.09, 0.76], [0.09, 0.76], [0.09, 1.28], [0, 1.43], [-0.09, 1.28]]; quadN(m, P(...I[i], s + 0.014), P(...I[j], s + 0.014), P(...N[j], s + 0.003), P(...N[i], s + 0.003), [a, 0, b], (p) => scale3(c(p), i === 2 || i === 3 ? 0.66 : i === 0 ? 1.15 : 0.9)); }
  }
  // The cross, its ends a little broader.
  const [aw, y0] = [0.036, top + ch * 0.62];
  const d = [cz, cz, cz * 1.15][level];
  box(m, [-aw, top - 0.01, -d], [aw, h, d], (p, n) => c(p, n), ['ny']);
  for (const q of [-1, 1]) box(m, [Math.min(q * aw, q * cx), y0 - aw, -d], [Math.max(q * aw, q * cx), y0 + aw, d], (p, n) => c(p, n), [q > 0 ? 'nx' : 'px']);
  if (near) { for (const q of [-1, 1]) box(m, [Math.min(q * (cx - 0.03), q * (cx - 0.006)), y0 - aw - 0.012, -d - 0.006], [Math.max(q * (cx - 0.03), q * (cx - 0.006)), y0 + aw + 0.012, d + 0.006], (p, n) => c(p, n)); box(m, [-aw - 0.012, h - 0.036, -d - 0.006], [aw + 0.012, h - 0.01, d + 0.006], (p, n) => c(p, n)); }
});
