// Garden and ruins (kit-prop type `garden`, docs/CONTENT_PIPELINE.md, "Kit props"; docs/coordination/2026-12-28-garden-ruins.md): what parks, courts and
// ruins still took from the old packs: a rearing stag and a sitting fox carved in stone on a panelled plinth, five walls of large blocks (broken, whole,
// half as high, with a hole, with an arch), a round arch on two piers, a tall round column, a wall pier with a corbel, a rock spire, a timber support and a
// signpost with two blank arrows. Each has the size, the front and about the outline of the piece it can stand in for. Nothing is written on any of them.
import { cross, norm, sub } from '../env/mesh.mjs';
import { noise3 } from '../env/noise.mjs';
import { rng } from '../env/rng.mjs';
import { Mesh, clamp01, groundShade, hex, mix3, quadN, scale3 } from './geom.mjs';
import { along, fill, ringAt, sheet, skin, tube } from './vessel.mjs';
import { apart, layerStep } from './coplanar.mjs';

const lerp = (a, b, t) => a + (b - a) * t;
/** How far a layer stands off what is under it at the middle and the far level (m; kit/coplanar.mjs), but no more than a small thing bears. */
const step = (size, level) => Math.min(layerStep(size, level), 0.04 * Math.min(...size));
/**
 * A piece from what draws it, `draw(m, seed, size, g, look, level)`: drawn out to its box as its near level needs it, and the other levels by just as much,
 * so that nothing moves where one level takes over from another. `g.boxes`: what it collides as.
 */
const piece = (draw) => (seed, size, g, look, level) => {
  const made = (l) => { const m = new Mesh(); draw(m, seed, size, g, look, l); return m; };
  const m = made(level);
  const [lo, hi] = (level === 0 ? m : made(0)).bounds();
  apart(m, step(size, level)).bounds = () => [lo, hi];
  fill(m, size);
  delete m.bounds;
  // (Fewer sides reach a millimetre or two past it here and there.)
  const box = [size[0] / 2, size[1], size[2] / 2];
  if (level > 0) for (let i = 0; i < m.P.length; i++) m.P[i] = Math.min(box[i % 3], Math.max(i % 3 === 1 ? 0 : -box[i % 3], m.P[i]));
  return g.boxes ? Object.assign(m, { boxes: g.boxes }) : m;
};

/** Weathered stone: patches paler and darker, dark at the ground, moss on what looks up. */
export function stonework(seed, c, { moss = null, much = 0.45, reach = 0.4 } = {}) {
  const n = noise3(seed + 11);
  return (p, q = [0, 0, 1]) => {
    const k = 1 + 0.13 * n(p[0] * 3.1, p[1] * 3.1, p[2] * 3.1) + 0.06 * n(p[0] * 13, p[1] * 13, p[2] * 13);
    const green = moss ? much * clamp01(q[1] * 1.2 + 0.1) * clamp01(0.35 + 1.1 * n(p[0] * 2.3, 7, p[2] * 2.3)) : 0;
    return scale3(mix3(c, moss ?? c, green), k * groundShade(p[1], reach, 0.72));
  };
}
/** Old wood: `tone` 0–1 between its two colours. */
function timber(seed, wood, dark, reach = 0.3) {
  const n = noise3(seed + 5);
  return (p, tone = 0.3) => scale3(mix3(wood, dark, clamp01(tone + 0.4 * n(p[0] * 6, p[1] * 6, p[2] * 6))), groundShade(p[1], reach, 0.72));
}
/** A closed body from rings of points (counter-clockwise from above), every face flat, its top shut. */
export function stacked(m, rings, colour, { bottom = false, hollow = [] } = {}) {
  skin(m, rings, (p, n) => colour(p, n), { wrap: true, hard: rings.map((_, i) => i).filter((i) => !hollow.includes(i)), seam: () => true });
  const top = rings[rings.length - 1];
  sheet(m, top, [0, 1, 0], (p) => colour(p, [0, 1, 0]));
  if (bottom) sheet(m, rings[0], [0, -1, 0], (p) => scale3(colour(p, [0, -1, 0]), 0.55));
}
/** A rectangle's corners at height y, half widths x and z round (cx, cz). */
export const rect = (x, z, y, cx = 0, cz = 0) => [[cx + x, y, cz + z], [cx - x, y, cz + z], [cx - x, y, cz - z], [cx + x, y, cz - z]];
/** A plan's corners ([x, z], counter-clockwise from above as `rect` runs) at height y. */
export const at = (plan, y, k = 1, cx = 0, cz = 0) => plan.map(([x, z]) => [cx + x * k, y, cz + z * k]);

/**
 * A plain body inside a piece, 3 cm and more behind its faces, on the near level only: nobody sees it. The game's sun draws every face pulled in a little,
 * so two faces that meet in an inside corner (a moulding, a joint) let light through, a thin bright line in the piece's own shadow
 * (docs/coordination/2026-12-27-camp-kit/leaks.mjs); this stops it.
 */
export function core(m, rings, colour, level) {
  if (level === 0) skin(m, rings, (p, n) => scale3(colour(p, n), 0.4), { wrap: true, seam: () => true });
}

// ---------------------------------------------------------------- plinth

/** A moulded plinth with a sunk panel on each face, its top a slab `h` up; `R`: [half its width, half its depth] at the slab and the foot; round (cx, cz). */
function plinth(m, [X, Z], h, cx, cz, c, level) {
  const r = (kx, y) => rect(X * kx, Z * kx, y, cx, cz);
  if (level === 2) return stacked(m, [r(0.97, 0), r(0.86, h * 0.14), r(0.84, h * 0.86), r(1, h * 0.93), r(1, h)], c, { hollow: [1] });
  core(m, [r(0.68, 0), r(0.68, h * 0.97)], c, level);
  const [d0, d1] = [h * 0.16, h * 0.55];
  stacked(m, level === 0 ? [r(0.97, 0), r(0.97, h * 0.07), r(0.9, h * 0.09), r(0.9, h * 0.12), r(0.82, d0)] : [r(0.97, 0), r(0.95, h * 0.1), r(0.82, d0)], c);
  // The die: a frame round a panel 1.5 cm deep on each face.
  const [dx, dz] = [X * 0.82, Z * 0.82];
  for (const [ux, uz, nx, nz, half, out] of [[1, 0, 0, 1, dx, dz], [-1, 0, 0, -1, dx, dz], [0, 1, -1, 0, dz, dx], [0, -1, 1, 0, dz, dx]]) {
    const P = (u, y, k) => [cx + ux * u + nx * (out - k), y, cz + uz * u + nz * (out - k)];
    const n = [nx, 0, nz];
    if (level > 0) { quadN(m, P(-half, d0, 0), P(half, d0, 0), P(half, d1, 0), P(-half, d1, 0), n, (p) => c(p, n)); continue; }
    const [a, y0, y1, k] = [half * 0.72, lerp(d0, d1, 0.16), lerp(d0, d1, 0.84), 0.018];
    const O = [P(-half, d0, 0), P(half, d0, 0), P(half, d1, 0), P(-half, d1, 0)];
    const I = [P(-a, y0, 0), P(a, y0, 0), P(a, y1, 0), P(-a, y1, 0)];
    const S = [P(-a + k, y0 + k, k), P(a - k, y0 + k, k), P(a - k, y1 - k, k), P(-a + k, y1 - k, k)];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      quadN(m, O[i], O[j], I[j], I[i], n, (p) => c(p, n));
      const w = cross(sub(I[j], I[i]), sub(S[i], I[i]));
      const s = w[0] * nx + w[2] * nz < 0 ? -1 : 1;
      quadN(m, I[i], I[j], S[j], S[i], [w[0] * s, w[1] * s, w[2] * s], (p) => scale3(c(p, n), i === 2 ? 0.72 : 0.9));
    }
    quadN(m, S[0], S[1], S[2], S[3], n, (p) => scale3(c(p, n), 0.93));
  }
  // The mouldings over it: out, in again as a neck, out to the slab.
  stacked(m, level === 0
    ? [r(0.82, d1), r(0.94, h * 0.58), r(0.94, h * 0.63), r(0.86, h * 0.645), r(0.72, h * 0.72), r(0.72, h * 0.78), r(0.78, h * 0.86), r(0.92, h * 0.925), r(1, h * 0.94), r(1, h)]
    : [r(0.82, d1), r(0.94, h * 0.6), r(0.74, h * 0.72), r(0.78, h * 0.86), r(1, h * 0.94), r(1, h)], c, { hollow: level === 0 ? [4, 5, 6] : [2, 3] });
}

// ---------------------------------------------------------------- the carved animals

/** A limb or a body carved along a path: `rows` are [x, y, z, half across, half along `up`]; `sides` broad planes, both ends shut. */
function limb(m, rows, sides, colour, { up = [0, 1, 0], phase = Math.PI / sides, fat = 1, caps = true } = {}) {
  tube(m, rows.map((r) => r.slice(0, 3)), rows.map((r) => [r[3] * fat, (r[4] ?? r[3]) * fat]), sides, colour, { caps, up, phase, flat: true });
}
/** Every other row of a path at the middle level, its ends and `keep` rows between far off. */
const thin = (rows, level, keep = 1) => (level === 0 ? rows : rows.filter((_, i) => i === 0 || i === rows.length - 1 || (level === 1 ? i % 2 === 0 : Array.from({ length: keep }, (_, k) => Math.round(((k + 1) * (rows.length - 1)) / (keep + 1))).includes(i))));
/** A stone ear or tine: a small three-sided spike from `a` (half width w) to its tip `b`. */
const spike = (m, a, b, w, colour) => tube(m, [a, b], [w, 0.0015], 3, colour, { flat: true, up: [0, 0, 1] });

/**
 * A stag rearing over a panelled plinth, looking up to +x, its fore hooves in the air beyond the slab, a pair of antlers swept back: carved in broad
 * planes. `g.plinth`: [half width, half depth, height, x, z]. `g.boxes`. `look`: `stone`, `moss`.
 */
export const stagMesh = piece((m, seed, size, g, look, level) => {
  const c = stonework(seed, hex(look.stone), { moss: hex(look.moss), much: 0.3, reach: 0.6 });
  const [X, Z, h, px, pz] = g.plinth;
  plinth(m, [X, Z], h, px, pz, c, level);
  const pale = (p, n) => scale3(c(p, n), 1.06);
  const S = [8, 6, 5][level];
  const L = [6, 5, 3][level];
  const caps = level < 2;
  // Rump, belly, chest, shoulders: one body, steep as it rears.
  limb(m, thin([[-0.545, 1.6, 0, 0.055, 0.06], [-0.5, 1.63, 0, 0.115, 0.125], [-0.4, 1.68, 0, 0.142, 0.165], [-0.27, 1.745, 0, 0.135, 0.15], [-0.12, 1.82, 0, 0.128, 0.148], [0.03, 1.9, 0, 0.142, 0.178], [0.14, 1.97, 0, 0.132, 0.17], [0.22, 2.03, 0, 0.09, 0.115]], level, 2), S, c, { fat: 1.18, caps });
  // Neck and mane, head, muzzle, looking up.
  limb(m, thin([[0.06, 1.94, 0, 0.1, 0.135], [0.12, 2.05, 0, 0.092, 0.125], [0.17, 2.16, 0, 0.08, 0.105], [0.2, 2.27, 0, 0.07, 0.088], [0.23, 2.36, 0, 0.062, 0.07]], level), S, c, { up: [1, 0, 0], fat: 1.22, caps });
  limb(m, thin([[0.15, 2.375, 0, 0.045, 0.05], [0.21, 2.39, 0, 0.068, 0.07], [0.29, 2.405, 0, 0.056, 0.058], [0.38, 2.43, 0, 0.036, 0.038], [0.445, 2.45, 0, 0.03, 0.028]], level), L, c, { fat: 1.15, caps });
  if (level === 0) limb(m, [[0.31, 2.375, 0, 0.026, 0.014], [0.42, 2.405, 0, 0.019, 0.012]], 4, (p, n) => scale3(c(p, n), 0.86));
  // The hind legs: thigh, hock, hoof; one a step before the other.
  for (const [s, x, k] of [[1, 0, 0], [-1, 0.2, 1]]) {
    const z = s * 0.085;
    limb(m, thin([[-0.42 + x * 0.35, 1.68, z, 0.07, 0.125], [-0.42 + x * 0.55, 1.55, z * 1.1, 0.066, 0.1], [-0.41 + x * 0.85, 1.42, z * 1.12, 0.05, 0.062], [-0.47 + x * 1.05, 1.31, z * 1.1, 0.034, 0.042], [-0.55 + x * 1.35, 1.235, z * 1.08, 0.036, 0.044], [-0.525 + x * 1.4, 1.12, z * 1.05, 0.027, 0.03], [-0.505 + x * 1.42, 1.05, z * 1.05, 0.031, 0.034], [-0.485 + x * 1.42, 1.0, z * 1.05, 0.036, 0.044]], level), L, k ? c : pale, { up: [1, 0, 0], fat: 1.12, caps });
  }
  // The fore legs, lifted: one reaching out, one bent under.
  limb(m, thin([[0.13, 1.9, 0.09, 0.055, 0.085], [0.27, 1.935, 0.095, 0.046, 0.058], [0.42, 1.95, 0.095, 0.034, 0.038], [0.475, 1.915, 0.095, 0.035, 0.036], [0.55, 1.8, 0.09, 0.024, 0.026], [0.59, 1.735, 0.088, 0.027, 0.028], [0.645, 1.69, 0.086, 0.028, 0.034]], level), L, pale, { fat: 1.12, caps });
  limb(m, thin([[0.12, 1.86, -0.09, 0.055, 0.085], [0.25, 1.85, -0.095, 0.046, 0.056], [0.385, 1.85, -0.095, 0.034, 0.038], [0.42, 1.8, -0.095, 0.035, 0.034], [0.4, 1.67, -0.09, 0.024, 0.026], [0.39, 1.6, -0.088, 0.027, 0.028], [0.365, 1.54, -0.086, 0.028, 0.034]], level), L, c, { fat: 1.12, caps });
  // Tail, ears, antlers.
  if (level < 2) limb(m, [[-0.53, 1.66, 0, 0.035, 0.03], [-0.585, 1.64, 0, 0.03, 0.022], [-0.6, 1.57, 0, 0.012, 0.01]], 4, pale);
  for (const s of [-1, 1]) {
    if (level < 2) limb(m, [[0.165, 2.42, s * 0.055, 0.02, 0.014], [0.115, 2.44, s * 0.11, 0.026, 0.012], [0.075, 2.435, s * 0.15, 0.004, 0.003]], 4, c);
    const beam = [[0.18, 2.45, s * 0.035, 0.02], [0.11, 2.5, s * 0.1, 0.019], [-0.02, 2.5, s * 0.19, 0.018], [-0.17, 2.46, s * 0.27, 0.017], [-0.3, 2.45, s * 0.315, 0.013], [-0.375, 2.49, s * 0.325, 0.003]];
    limb(m, thin(beam, level), [5, 4, 3][level], c, { fat: 1.15, caps });
    if (level < 2) for (const [a, b, w] of [[[0.13, 2.49, s * 0.08], [0.24, 2.575, s * 0.14], 0.016], [[0.0, 2.505, s * 0.18], [0.075, 2.6, s * 0.255], 0.016], [[-0.12, 2.475, s * 0.25], [-0.075, 2.595, s * 0.335], 0.015], [[-0.24, 2.455, s * 0.3], [-0.235, 2.57, s * 0.357], 0.013]]) spike(m, a, b, w * (level ? 1.25 : 1), c);
  }
});

/** A fox sitting on a panelled plinth, looking up to +z, its brush laid round its feet to −x: carved in broad planes. `g.plinth`, `g.boxes`. `look`: `stone`, `moss`. */
export const foxMesh = piece((m, seed, size, g, look, level) => {
  const c = stonework(seed, hex(look.stone), { moss: hex(look.moss), much: 0.3, reach: 0.6 });
  const [X, Z, h, px, pz] = g.plinth;
  plinth(m, [X, Z], h, px, pz, c, level);
  const pale = (p, n) => scale3(c(p, n), 1.06);
  const S = [8, 6, 5][level];
  const L = [6, 5, 3][level];
  const caps = level < 2;
  const x0 = 0.03;
  // The body: from the rump up the back to the breast and the neck.
  limb(m, thin([[x0, h + 0.06, -0.25, 0.13, 0.05], [x0, h + 0.14, -0.215, 0.185, 0.115], [x0, h + 0.27, -0.135, 0.178, 0.165], [x0, h + 0.42, -0.04, 0.15, 0.15], [x0, h + 0.56, 0.05, 0.128, 0.135], [x0, h + 0.7, 0.115, 0.108, 0.12], [x0, h + 0.8, 0.15, 0.088, 0.1], [x0, h + 0.9, 0.185, 0.07, 0.08]], level, 2), S, c, { up: [0, 0, 1], fat: 1.14, caps });
  // The head: skull, cheeks, a slim muzzle, tilted up.
  limb(m, thin([[x0, h + 0.86, 0.1, 0.05, 0.05], [x0, h + 0.895, 0.155, 0.1, 0.082], [x0, h + 0.92, 0.225, 0.105, 0.075], [x0, h + 0.96, 0.3, 0.062, 0.05], [x0, h + 1.0, 0.39, 0.038, 0.034], [x0, h + 1.035, 0.47, 0.026, 0.024]], level, 2), S, pale, { fat: 1.18, caps });
  for (const s of [-1, 1]) {
    // Ears, tall and pointed.
    limb(m, [[x0 + s * 0.065, h + 0.93, 0.135, 0.05, 0.024], [x0 + s * 0.088, h + 1.02, 0.115, 0.038, 0.016], [x0 + s * 0.095, h + 1.1, 0.1, 0.002, 0.002]], level === 0 ? 4 : 3, c, { up: [0, 0, 1], caps: level === 0 });
    // Fore legs, straight; paws.
    const fx = x0 + s * 0.075;
    limb(m, thin([[fx * 1.02, h + 0.62, 0.11, 0.05, 0.065], [fx + s * 0.012, h + 0.42, 0.17, 0.045, 0.052], [fx + s * 0.014, h + 0.2, 0.205, 0.035, 0.038], [fx + s * 0.014, h + 0.06, 0.225, 0.036, 0.04], [fx + s * 0.014, h, 0.24, 0.04, 0.052]], level), L, s > 0 ? pale : c, { up: [0, 0, 1], fat: 1.12, caps });
    if (level < 2) limb(m, [[fx + s * 0.014, h + 0.02, 0.21, 0.035, 0.02], [fx + s * 0.014, h + 0.026, 0.3, 0.038, 0.026], [fx + s * 0.014, h + 0.014, 0.335, 0.02, 0.014]], 5, pale);
    // Haunches and hind paws.
    limb(m, thin([[x0 + s * 0.115, h + 0.35, -0.14, 0.05, 0.06], [x0 + s * 0.15, h + 0.24, -0.09, 0.075, 0.125], [x0 + s * 0.16, h + 0.12, -0.03, 0.07, 0.125], [x0 + s * 0.15, h + 0.03, 0.0, 0.05, 0.08]], level), L, c, { up: [0, 0, 1], caps });
    if (level < 2) limb(m, [[x0 + s * 0.165, h + 0.024, -0.02, 0.036, 0.024], [x0 + s * 0.165, h + 0.03, 0.12, 0.04, 0.03], [x0 + s * 0.16, h + 0.016, 0.165, 0.022, 0.016]], 5, pale);
  }
  // The brush: out behind, round its right side, over the slab's edge.
  limb(m, thin([[x0 - 0.02, h + 0.07, -0.29, 0.04, 0.05], [x0 - 0.15, h + 0.075, -0.4, 0.07, 0.065], [x0 - 0.29, h + 0.085, -0.36, 0.088, 0.08], [x0 - 0.36, h + 0.09, -0.2, 0.09, 0.085], [x0 - 0.35, h + 0.08, -0.02, 0.078, 0.075], [x0 - 0.3, h + 0.06, 0.13, 0.05, 0.05], [x0 - 0.25, h + 0.04, 0.23, 0.01, 0.01]], level, 2), S, pale, { caps });
});

// ---------------------------------------------------------------- ruins

/** Whether [x, y] lies in the outline `F`. */
const within = (F, x, y) => {
  let odd = false;
  for (let i = 0, k = F.length - 1; i < F.length; k = i++) if (F[i][1] > y !== F[k][1] > y && x < ((F[k][0] - F[i][0]) * (y - F[i][1])) / (F[k][1] - F[i][1]) + F[i][0]) odd = !odd;
  return odd;
};

/**
 * Dressed stones laid in a wall `Z` half as deep: each an outline [[x, y], …] seen from the front, its first corner one that sees all the others (it is
 * filled from there). On the near level their edges are broken, so that the joints show; what lies against another stone isn't drawn. Every stone is
 * pushed in or out a little (not far off) and has a tone of its own, the same on every level.
 */
function masonry(m, seed, stones, Z, colour, level, uneven = 0.022) {
  stones.forEach((outline, at0) => {
    const r = rng(seed * 31 + at0 * 7919);
    // (Far off all lie in one plane: there is no core behind the joints.)
    const [dz, tone, bevel] = [r.range(-0.028, 0.028) * (level === 2 ? 0 : 1), r.range(0.8, 1.14), r.range(0.028, 0.055)];
    const c = (p, n, k = 1) => scale3(colour(p, n), tone * k);
    const N = outline.length;
    const area = outline.reduce((q, p, i) => q + p[0] * outline[(i + 1) % N][1] - outline[(i + 1) % N][0] * p[1], 0);
    const w = area > 0 ? 1 : -1;
    // Each side's outward direction, and whether it lies open (seen from three places along it).
    const side = outline.map((p, i) => { const q = outline[(i + 1) % N]; const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(w * (q[1] - p[1])) / l, (-w * (q[0] - p[0])) / l]; });
    const shown = outline.map((p, i) => {
      const q = outline[(i + 1) % N];
      if (p[1] < 0.01 && q[1] < 0.01) return 0;
      const T = [0.02, 0.08, 0.2, 0.35, 0.5, 0.65, 0.8, 0.92, 0.98];
      return T.filter((t) => { const [x, y] = [lerp(p[0], q[0], t) + side[i][0] * 0.03, lerp(p[1], q[1], t) + side[i][1] * 0.03]; return !stones.some((o, k) => k !== at0 && within(o, x, y)); }).length / T.length;
    });
    // Drawn where any of it shows; moved only where no other stone touches it (or one would look through the joint).
    const open = shown.map((k) => k > 0.12);
    const free = shown.map((k) => k === 1);
    // Where it lies open it is a little out of true: never beyond its outline, and a corner at a joint slides along the joint.
    const F = outline.map((p, i) => {
      const k = [0, 1].map(() => r.range(0.2, 1) * uneven);
      const [u, v] = [side[(i + N - 1) % N], side[i]];
      const [a, b] = [free[(i + N - 1) % N] ? k[0] : 0, free[i] ? k[1] : 0];
      const det = u[0] * v[1] - u[1] * v[0];
      if (!a !== !b && Math.abs(det) > 0.3) return [p[0] - (a * v[1] - b * u[1]) / det, p[1] - (b * u[0] - a * v[0]) / det];
      return [p[0] - u[0] * a - v[0] * b, p[1] - u[1] * a - v[1] * b];
    });
    const e = level === 0 ? bevel : 0;
    const I = F.map((p, i) => { const [u, v] = [side[(i + N - 1) % N], side[i]]; const k = e / (1 + u[0] * v[0] + u[1] * v[1]); return [p[0] - (u[0] + v[0]) * k, p[1] - (u[1] + v[1]) * k]; });
    const back = e * 0.8;
    for (const s of [1, -1]) {
      const f = s * Z + dz;
      const n = [0, 0, s];
      const ids = I.map(([x, y]) => m.vertex([x, y, f], n, [0, 0], c([x, y, f], n)));
      for (let i = 1; i + 1 < N; i++) if (w * s > 0) m.tri(ids[0], ids[i], ids[i + 1]); else m.tri(ids[0], ids[i + 1], ids[i]);
      if (e) for (let i = 0; i < N; i++) {
        const q = (i + 1) % N;
        const nn = norm([side[i][0], side[i][1], s]);
        quadN(m, [...F[i], f - s * back], [...F[q], f - s * back], [...I[q], f], [...I[i], f], nn, (p) => c(p, nn, side[i][1] < -0.5 ? 0.7 : 0.88));
      }
    }
    // A dark core behind the joints: neighbours stand in or out by a little, and nobody looks through between them.
    const K = Z - Math.min(0.1, 0.6 * Z);
    if (level < 2) for (const s of [1, -1]) {
      const n = [0, 0, s];
      const ids = F.map(([x, y]) => m.vertex([x, y, s * K], n, [0, 0], c([x, y, 0], n, 0.4)));
      for (let i = 1; i + 1 < N; i++) if (w * s > 0) m.tri(ids[0], ids[i], ids[i + 1]); else m.tri(ids[0], ids[i + 1], ids[i]);
    }
    for (let i = 0; i < N; i++) {
      if (!open[i]) continue;
      const q = (i + 1) % N;
      const n = [side[i][0], side[i][1], 0];
      const [z0, z1] = [Z - back + dz, back - Z + dz];
      // (And the core's own end, 3 cm behind the open side: no sun between two stones there.)
      if (level === 0) { const [o, w2] = [0.03, K + 0.02]; const B = [F[i], F[q]].map(([x, y]) => [x - side[i][0] * o, y - side[i][1] * o]); quadN(m, [...B[0], w2], [...B[1], w2], [...B[1], -w2], [...B[0], -w2], n, (p) => c(p, n, 0.4)); }
      quadN(m, [...F[i], z0], [...F[q], z0], [...F[q], z1], [...F[i], z1], n, (p) => c(p, n, side[i][1] < -0.5 ? 0.62 : 0.94));
    }
  });
}
/** A block's outline from [x0, x1, y0, y1]. */
const slab = ([x0, x1, y0, y1]) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/**
 * A wall of large blocks, whole or broken off: `g.blocks` are [x0, x1, y0, y1] (m), `g.stones` stones of any outline (an arch's); `g.far` what stands for
 * them all far off. `g.boxes`. `look`: `stone`, `moss`.
 */
export const blockWallMesh = piece((m, seed, size, g, look, level) => {
  const c = stonework(seed, hex(look.stone), { moss: hex(look.moss), much: 0.55, reach: 0.7 });
  const Z = size[2] / 2 - 0.028;
  // Far off a course's touching blocks are one.
  const runs = [];
  for (const b of g.blocks ?? []) { const q = runs.find((o) => o[2] === b[2] && o[3] === b[3] && Math.abs(o[1] - b[0]) < 0.03); if (q) q[1] = b[1]; else runs.push([...b]); }
  masonry(m, seed, level === 2 ? [...runs.map(slab), ...(g.far ?? g.stones ?? [])] : [...(g.blocks ?? []).map(slab), ...(g.stones ?? [])], Z, c, level);
});

/**
 * A round arch of cut stones on two piers, an impost slab under each foot: `g.stones` are the arch's stones, `g.far` the same in fewer; `g.pier`:
 * [inner face, outer face, half depth, its height, half the opening at the slab]. `g.boxes`. `look`: `stone`, `moss`.
 */
export const roundArchMesh = piece((m, seed, size, g, look, level) => {
  const [w, , d] = size;
  const c = stonework(seed, hex(look.stone), { moss: hex(look.moss), much: 0.4, reach: 0.8 });
  const [x0, x1, z, top, xs] = g.pier;
  masonry(m, seed, level === 2 ? g.far : g.stones, 0.225, c, level, 0.004);
  for (const s of [-1, 1]) {
    // The pier's outline at height y between |x| = a and b, canted a little at its corners.
    const P = (y, a, b, hz, e = 0.06) => { const [lo, hi] = s > 0 ? [a, b] : [-b, -a]; const q = level === 2 ? 0 : e; const out = q ? [[hi, hz - q], [hi - q, hz], [lo + q, hz], [lo, hz - q], [lo, q - hz], [lo + q, -hz], [hi - q, -hz], [hi, q - hz]] : [[hi, hz], [lo, hz], [lo, -hz], [hi, -hz]]; return out.map(([x, k]) => [x, y, k]); };
    const Z = d / 2;
    const rows = level === 0
      ? [P(0, x0 - 0.02, x1 + 0.02, z + 0.02), P(0.34, x0 - 0.02, x1 + 0.02, z + 0.02), P(0.39, x0, x1, z), P(top - 0.72, x0, x1, z), P(top - 0.6, x0 - 0.08, x1, z), P(top - 0.52, x0 - 0.08, x1, z), P(top - 0.38, xs + 0.02, x1, z), P(top - 0.32, xs + 0.02, x1, z), P(top - 0.24, xs, x1 + 0.05, z + 0.05, 0.03), P(top - 0.14, xs, w / 2, Z, 0.012), P(top - 0.012, xs, w / 2, Z, 0.012), P(top, xs + 0.012, w / 2 - 0.012, Z - 0.012, 0.012)]
      : level === 1 ? [P(0, x0, x1, z), P(top - 0.7, x0, x1, z), P(top - 0.36, xs, x1, z), P(top - 0.14, xs, w / 2, Z, 0.02), P(top, xs, w / 2, Z, 0.02)] : [P(0, x0, x1, z), P(top - 0.6, x0, x1, z), P(top - 0.14, xs, w / 2, Z), P(top, xs, w / 2, Z)];
    stacked(m, rows, c, { hollow: level === 0 ? [3, 5, 7] : [1, 2] });
    if (level === 0) core(m, [P(0, x0 + 0.04, x1 - 0.04, z - 0.04), P(top - 0.04, x0 + 0.04, x1 - 0.04, z - 0.04)], c, level);
  }
});

/** A tall round column on a panelled base, its shaft in drums, a moulded head under a square slab. `g.boxes`. `look`: `stone`, `moss`. */
export const tallColumnMesh = piece((m, seed, size, g, look, level) => {
  const [w, h] = size;
  const X = w / 2;
  const c = stonework(seed, hex(look.stone), { moss: hex(look.moss), much: 0.4, reach: 0.8 });
  plinth(m, [X, X], 1.08, 0, 0, c, level);
  const seg = [16, 10, 6][level];
  const [y0, y1] = [1.08, h - 0.42];
  const R = (y) => lerp(0.292, 0.262, (y - y0) / (y1 - y0));
  const rows = [];
  if (level === 0) rows.push([0.36, y0], [0.372, y0 + 0.04], [0.36, y0 + 0.08], [0.325, y0 + 0.1], [0.34, y0 + 0.135], [0.325, y0 + 0.165], [R(y0 + 0.2), y0 + 0.2]);
  else rows.push([0.36, y0], [0.35, y0 + 0.1], [R(y0 + 0.2), y0 + 0.2]);
  // The drums: a joint cut in at each.
  const joints = [1.95, 2.62, 3.3, 3.95];
  const hard = rows.map((_, i) => i);
  if (level === 0) for (const y of joints) { hard.push(rows.length, rows.length + 1, rows.length + 2, rows.length + 3); rows.push([R(y), y - 0.016], [R(y) - 0.012, y - 0.008], [R(y) - 0.012, y + 0.008], [R(y), y + 0.016]); }
  hard.push(rows.length, rows.length + 1, rows.length + 2);
  if (level === 0) rows.push([R(y1), y1], [0.3, y1 + 0.025], [0.3, y1 + 0.06], [0.275, y1 + 0.075], [0.28, y1 + 0.16], [0.32, y1 + 0.22], [0.36, y1 + 0.26]);
  else rows.push([R(y1), y1], [0.29, y1 + 0.05], [0.36, y1 + 0.26]);
  const nick = noise3(seed + 31);
  skin(m, rows.map(([q, y]) => ringAt(q, y, seg)), (p, n) => scale3(c(p, n), level === 0 && nick(p[0] * 7, p[1] * 3, p[2] * 7) > 0.5 ? 0.84 : 1), { wrap: true, hard });
  core(m, [ringAt(0.225, 1.0, 10), ringAt(0.225, h - 0.1, 10)], c, level);
  const e = level === 0 ? 0.014 : 0;
  const q = X * 0.93;
  stacked(m, e ? [rect(q - e, q - e, h - 0.16), rect(q, q, h - 0.16 + e), rect(q, q, h - e), rect(q - e, q - e, h)] : [rect(q, q, h - 0.16), rect(q, q, h)], c, { bottom: true });
});

/** A pier that stands with its flat back (+x) against a wall and carries what is over it on a corbel stepping out to −x. `g.plan`, `g.boxes`. `look`: `stone`, `moss`. */
export const wallPierMesh = piece((m, seed, size, g, look, level) => {
  const [w, h, d] = size;
  const c = stonework(seed, hex(look.stone), { moss: hex(look.moss), much: 0.4, reach: 0.8 });
  // Its outline at height y: flat at the back `b`, canted to the front `f` (−x), half `z` wide.
  const P = (y, b = 0.34, f = -0.21, z = 0.3) => at([[b, z], [lerp(f, b, 0.42), z], [f, z * 0.55], [f, -z * 0.55], [lerp(f, b, 0.42), -z], [b, -z]], y);
  const [X, Z] = [w / 2, d / 2];
  const foot = [0.365, -0.235, 0.325];
  const head = [P(h - 0.72, 0.335, -0.205, 0.295), P(h - 0.68, 0.345, -0.24, 0.31), P(h - 0.62, 0.345, -0.24, 0.31), P(h - 0.45, 0.35, -0.42, 0.32), P(h - 0.38, 0.4, -0.45, 0.365), P(h - 0.24, 0.41, -0.46, 0.375), P(h - 0.18, X, -X, Z), P(h - 0.015, X, -X, Z), P(h, X - 0.015, 0.015 - X, Z - 0.015)];
  const rows = level === 0
    ? [P(0, ...foot), P(0.44, ...foot), P(0.5, 0.35, -0.22, 0.31), P(0.53), ...head]
    : level === 1 ? [P(0, ...foot), P(0.46, ...foot), P(0.53), P(h - 0.64), P(h - 0.42, 0.38, -0.44, 0.34), P(h - 0.2, X, -X, Z), P(h, X, -X, Z)] : [P(0, 0.35, -0.22, 0.31), P(h - 0.64), P(h - 0.2, X, -X, Z), P(h, X, -X, Z)];
  stacked(m, rows, c, { hollow: level === 0 ? [3, 4, 7] : level === 1 ? [2, 3] : [1] });
  // Joints between its stones.
  if (level === 0) for (const y of [1.15, 1.8, 2.45, 3.1, 3.7]) skin(m, [P(y, 0.344, -0.214, 0.304), P(y + 0.014, 0.344, -0.214, 0.304)], (p, n) => scale3(c(p, n), 0.62), { wrap: true, seam: () => true });
});

/** A rock spire that broke in steps: `g.prisms` are [plan corners [x, z]…, height, how much narrower its top is, lean x, lean z], the tallest first. `look`: `rock`, `moss`. */
export const rockSpireMesh = piece((m, seed, size, g, look, level) => {
  const n1 = noise3(seed + 3);
  const base = stonework(seed, hex(look.rock), { moss: hex(look.moss), much: 0.6, reach: 0.9 });
  const c = (p, n = [0, 0, 1]) => scale3(base(p, n), 0.92 + 0.1 * n1(p[0] * 1.3, p[1] * 4.2, p[2] * 1.3) + (n[1] > 0.5 ? 0.12 : 0));
  // (Farther off the lowest ledges go.)
  const list = level === 0 ? g.prisms : [...g.prisms].sort((a, b) => b[1] - a[1]).slice(0, level === 1 ? 6 : 4);
  for (const [plan, h, k, lx, lz] of list) {
    const cx = plan.reduce((s, p) => s + p[0] / plan.length, 0);
    const cz = plan.reduce((s, p) => s + p[1] / plan.length, 0);
    const ring = (t, extra = 0) => plan.map(([x, z], i) => { const q = 1 - k * t - extra; return [cx + (x - cx) * q + lx * t, h * t, cz + (z - cz) * q + lz * t + (level === 0 && t > 0 && t < 1 ? 0.03 * n1(i * 3.1, t * 5, cx) : 0)]; });
    const top = ring(1);
    // (Its top breaks off aslant.)
    top.forEach((p, i) => { p[1] = h - 0.05 * h * clamp01(0.5 + n1(i * 1.7, cx * 3, cz * 3)) * (h > 0.6 ? 0.5 : 1); });
    const rings = level === 0 ? [ring(0), ring(0.3), ring(0.62, 0.02), top] : [ring(0), top];
    skin(m, rings, (p, n) => c(p, n), { wrap: true, hard: rings.map((_, i) => i), seam: () => true });
    const mid = [0, 1, 2].map((i) => top.reduce((s, p) => s + p[i] / top.length, 0));
    for (let i = 0; i < top.length; i++) {
      const [a, b] = [top[i], top[(i + 1) % top.length]];
      const n = norm(cross(sub(b, mid), sub(a, mid)));
      const up = n[1] < 0 ? [-n[0], -n[1], -n[2]] : n;
      const ids = [mid, a, b].map((p) => m.vertex(p, up, [0, 0], c(p, up)));
      if (n[1] < 0) m.tri(ids[0], ids[1], ids[2]); else m.tri(ids[0], ids[2], ids[1]);
    }
  }
});

// ---------------------------------------------------------------- timber

/** A squared beam from a to b, `t` thick ([across, along up]), its edges dressed on the near level. */
function beam(m, a, b, t, colour, level, { up = [0, 1, 0], tone = 0.3, ends = true } = {}) {
  const d = norm(sub(b, a));
  along(m, d, () => {
    const [ru, rv] = [t[1] / 2, t[0] / 2];
    const s0 = Math.abs(up[0] * d[0] + up[1] * d[1] + up[2] * d[2]) > 0.95 ? [1, 0, 0] : up;
    const k = s0[0] * d[0] + s0[1] * d[1] + s0[2] * d[2];
    const u = norm([s0[0] - d[0] * k, s0[1] - d[1] * k, s0[2] - d[2] * k]);
    const v = cross(u, d);
    const e = level === 0 ? Math.min(t[0], t[1]) * 0.09 : 0;
    const plan = e ? [[ru, rv - e], [ru, -rv + e], [ru - e, -rv], [-ru + e, -rv], [-ru, -rv + e], [-ru, rv - e], [-ru + e, rv], [ru - e, rv]] : [[ru, rv], [ru, -rv], [-ru, -rv], [-ru, rv]];
    const ring = (q) => plan.map(([x, y]) => [0, 1, 2].map((i) => q[i] + u[i] * x + v[i] * y));
    const rings = [ring(a), ring(b)];
    const n0 = norm(cross(sub(rings[1][0], rings[0][0]), sub(rings[0][1], rings[0][0])));
    const mid = (s, t2) => { const w = [0, 1, 2].map((i) => (rings[0][s][i] + rings[0][t2][i]) / 2 - a[i]); return w[0] * n0[0] + w[1] * n0[1] + w[2] * n0[2]; };
    if (mid(0, 1) < 0) rings.forEach((q) => q.reverse());
    skin(m, rings, (p) => colour(p, tone), { wrap: true, seam: () => true });
    if (!ends) return;
    sheet(m, rings[0], [-d[0], -d[1], -d[2]], (p) => colour(p, tone + 0.25));
    sheet(m, rings[1], d, (p) => colour(p, tone + 0.25));
  });
}

/** Two posts, a beam between them held by head blocks, a brace in each corner, iron pegs. `g.boxes`. `look`: `wood`, `dark`, `iron`. */
export const timberSupportMesh = piece((m, seed, size, g, look, level) => {
  const [w, h, d] = size;
  const c = timber(seed, hex(look.wood), hex(look.dark));
  const X = 1.42;
  for (const s of [-1, 1]) {
    beam(m, [s * X, 0, 0], [s * X, h, 0], [0.36, 0.46], c, level, { up: [0, 0, 1], tone: 0.28 });
    // The head block, held round the post.
    beam(m, [s * (w / 2), h - 0.5, 0], [s * (w / 2 - 0.72), h - 0.5, 0], [level === 0 ? d - 0.024 : d, 0.56], c, level, { tone: 0.42 });
    beam(m, [s * (X - 0.08), h - 1.36, 0], [s * (X - 0.98), h - 0.52, 0], [0.24, 0.2], c, level, { up: [0, 0, 1], tone: 0.36, ends: level < 2 });
    if (level === 0) for (const z of [-1, 1]) for (const x of [-0.16, 0.16]) tube(m, [[s * X + x, h - 0.5, z * (d / 2 - 0.04)], [s * X + x, h - 0.5, z * (d / 2)]], 0.032, 6, (p) => scale3(hex(look.iron), 0.9), { caps: true });
  }
  beam(m, [-X, h - 0.5, 0], [X, h - 0.5, 0], [0.32, 0.38], c, level, { tone: 0.32, ends: false });
});

/** A post with two blank boards cut to arrows, one each way, nailed on its front (+z). `g.boxes`. `look`: `wood`, `dark`, `board`, `iron`. */
export const signpostMesh = piece((m, seed, size, g, look, level) => {
  const [w, h, d] = size;
  const post = timber(seed, hex(look.wood), hex(look.dark));
  const face = timber(seed + 7, hex(look.board), hex(look.dark), 0.01);
  const Z = -d / 2 + 0.07;
  beam(m, [0.02, 0, Z], [0, h, Z], [0.14, 0.14], post, level, { up: [0, 0, 1], tone: 0.4 });
  const r = rng(seed);
  // Each board: a plank with a point, `s` the side it points to, tilted a little.
  for (const [y, s, tilt, hh] of [[h - 0.31, 1, 0.05, 0.4], [h - 0.77, -1, -0.06, 0.4]]) {
    const L = w / 2;
    const cut = (z) => [[-L * 0.93, -hh / 2], [L * 0.62, -hh / 2 - 0.004], [L, 0], [L * 0.62, hh / 2 + 0.004], [-L * 0.93, hh / 2]].map(([x, v], i) => { const a = tilt * s; return [s * (x * Math.cos(a)), y + v + x * Math.sin(a) + (i === 0 || i === 4 ? 0.006 * (i ? 1 : -1) : 0), z]; });
    const [z0, z1] = [Z + 0.072, Z + (level === 0 ? 0.107 : 0.12)];
    along(m, [Math.cos(tilt), s * Math.sin(tilt) * s, 0], () => {
      const [front, back] = [cut(z1), cut(z0)];
      sheet(m, front, [0, 0, 1], (p) => face(p, 0.22));
      sheet(m, back, [0, 0, -1], (p) => face(p, 0.4));
      if (level < 2) for (let i = 0; i < 5; i++) {
        const q = (i + 1) % 5;
        const o = [(front[i][0] + front[q][0]) / 2 - s * L * 0.03, (front[i][1] + front[q][1]) / 2 - y, 0];
        quadN(m, front[i], front[q], back[q], back[i], norm(o), (p) => face(p, 0.55));
      }
      // A split along the grain and two nails.
      if (level === 0) {
        const v = r.range(-0.05, 0.05);
        const [x0, x1] = [-L * 0.93, -L * 0.35];
        quadN(m, ...[[x0, v], [x1, v + 0.002], [x1, v + 0.004], [x0, v + 0.01]].map(([x, q]) => [s * x, y + q + x * Math.sin(tilt * s), z1 + 0.003]), [0, 0, 1], () => scale3(hex(look.dark), 0.55));
      }
    });
    if (level === 0) for (const k of [-0.11, 0.11]) tube(m, [[0.005, y + k, z1 - 0.004], [0.005, y + k, z1 + 0.013]], 0.011, 5, () => hex(look.iron), { caps: true });
  }
});
