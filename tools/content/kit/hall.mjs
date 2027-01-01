// Hall and churchyard (kit-prop type `hall`, docs/CONTENT_PIPELINE.md, "Kit props"; docs/coordination/2026-12-28-hall-churchyard.md): what dungeons, manors,
// markets and graveyards still took from the old packs: a wall torch, a bench on stone legs, a short column, a bale of hay, a cross on its base, a round headstone, a tall cask, a
// bare tree, a fire bowl, a clustered pedestal, a hanging banner, a stone pillar, a trestle table, a carved chair, a broken headstone, a rack of swords, an open
// coffin and a desk computer. Each has the size, the front (+z) and about the outline of the piece it can stand in for (tools/content/compare-pieces.mts).
// Flames stand still and glow at night (`panes`: kit/lamps.mjs); the game's own burn round them (`flame`). Nothing is written on any of them.
import { cross, norm, sub } from '../env/mesh.mjs';
import { noise3 } from '../env/noise.mjs';
import { rng } from '../env/rng.mjs';
import { Mesh, bare, box, clamp01, groundShade, hex, mix3, quadN, scale3, triN } from './geom.mjs';
import { along, fan, fill, sheet, skin, tube } from './vessel.mjs';
import { painted, spun } from './house.mjs';
import { flame } from './supply.mjs';
import { lit } from './roads.mjs';
import { apart, layerStep } from './coplanar.mjs';

/** How far a layer stands off what is under it at the middle and the far level (m; kit/coplanar.mjs), but no more than a small thing bears. */
const step = (size, level) => Math.min(layerStep(size, level), 0.04 * Math.min(...size));
const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const done = (m, size, level, g) => Object.assign(fill(apart(m, step(size, level)), size), g.boxes ? { boxes: g.boxes } : {});

/** Weathered stone: patches paler and darker, dark at the ground, lichen on what looks up. */
function stonework(seed, c, { moss = null, much = 0.45, reach = 0.3 } = {}) {
  const n = noise3(seed + 11);
  return (p, q = [0, 0, 1]) => {
    const k = 1 + 0.13 * n(p[0] * 3.1, p[1] * 3.1, p[2] * 3.1) + 0.06 * n(p[0] * 13, p[1] * 13, p[2] * 13);
    const green = moss ? much * clamp01(q[1] * 1.2 + 0.1) * clamp01(0.35 + 1.1 * n(p[0] * 2.3, 7, p[2] * 2.3)) : 0;
    return scale3(mix3(c, moss ?? c, green), k * groundShade(p[1], reach, 0.72));
  };
}
/** Old wood: `tone` 0–1 between its two colours, grain along it. */
function timber(seed, wood, dark, reach = 0.25) {
  const n = noise3(seed + 5);
  return (p, tone = 0.3) => scale3(mix3(wood, dark, clamp01(tone + 0.4 * n(p[0] * 6, p[1] * 6, p[2] * 6))), groundShade(p[1], reach, 0.7));
}
/** A closed body from rings of points (counter-clockwise from above), every face flat, its top shut. */
function stacked(m, rings, colour, { bottom = false } = {}) {
  skin(m, rings, (p, n) => colour(p, n), { wrap: true, hard: rings.map((_, i) => i), seam: () => true });
  const top = rings[rings.length - 1];
  sheet(m, top, [0, 1, 0], (p) => colour(p, [0, 1, 0]));
  if (bottom) sheet(m, rings[0], [0, -1, 0], (p) => scale3(colour(p, [0, -1, 0]), 0.5));
}
/** A rectangle's corners at height y, half widths x and z round (cx, cz). */
const rect = (x, z, y, cx = 0, cz = 0) => [[cx + x, y, cz + z], [cx - x, y, cz + z], [cx - x, y, cz - z], [cx + x, y, cz - z]];
/** A regular polygon of `n` corners reaching `r` on its flats' corners, its first corner at `phase`. */
const poly = (n, r, y, phase = Math.PI / n) => Array.from({ length: n }, (_, k) => { const a = phase - (k / n) * TAU; return [Math.sin(a) * r, y, Math.cos(a) * r]; });

// ---------------------------------------------------------------- fire

/** An iron bracket on a wall plate (at −z), a cup with prongs, a torch burning in it. `look`: `iron`, `wood`, `rag`, `flame`, `heart`. */
export function wallTorchMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const r = rng(seed);
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const iron = hex(look.iron);
  const metal = (p, k = 1) => scale3(iron, k * (0.85 + 0.35 * clamp01(p[1] / h)));
  const zr = Z - X + 0.004;
  const seg = [9, 6, 4][level];
  // The plate and two struts out to the ring.
  box(m, [-0.035, 0.03, -Z], [0.035, 0.42, -Z + 0.012], (p, n) => metal(p, n[2] > 0.5 ? 1.1 : 0.85));
  if (level === 0) for (const y of [0.07, 0.38]) spun(m, [0, y, -Z + 0.011], [0, 0, 1], [[0.013, 0], [0.009, 0.007], [0, 0.008]], 6, () => scale3(iron, 1.5));
  const arms = level === 0 ? [[[0, 0.1, -Z + 0.01], [0, 0.13, lerp(-Z, zr, 0.45)], [0, 0.24, zr - 0.02]], [[0, 0.36, -Z + 0.01], [0, 0.385, lerp(-Z, zr, 0.5)], [0, 0.37, zr - 0.03]]] : level === 1 ? [[[0, 0.1, -Z + 0.01], [0, 0.24, zr - 0.02]], [[0, 0.37, -Z + 0.01], [0, 0.37, zr - 0.03]]] : [[[0, 0.2, -Z + 0.01], [0, 0.33, zr]]];
  for (const a of arms) tube(m, a, 0.0105, [6, 4, 3][level], (p) => metal(p));
  // The torch's stake through the ring, a cup under its head, prongs round it.
  tube(m, [[0, 0, zr], [0, 0.42, zr]], [0.013, 0.021], [7, 5, 3][level], (p) => scale3(hex(look.wood), 0.7 + 0.5 * clamp01(p[1] / 0.4)), { caps: level === 0 });
  spun(m, [0, 0.355, zr], [0, 1, 0], level === 0 ? [[0.024, 0], [0.05, 0.025], [0.064, 0.07], [0.068, 0.072], [0.068, 0.09], [0.058, 0.09]] : [[0.03, 0], [level === 2 ? X : 0.066, 0.09]], seg, (p) => metal(p), { hard: level === 0 ? [2, 3, 4] : [] });
  if (level < 2) for (let k = 0; k < (level === 0 ? 6 : 4); k++) { const a = (k / (level === 0 ? 6 : 4)) * TAU + 0.4; const at = (q, y) => [Math.cos(a) * q, y, zr + Math.sin(a) * q]; tube(m, level === 0 ? [at(0.064, 0.42), at(0.088, 0.49), at(0.0935, 0.545), at(0.082, 0.585)] : [at(0.064, 0.42), at(0.0935, 0.545)], level === 0 ? [0.007, 0.007, 0.006, 0.003] : 0.007, level === 0 ? 4 : 3, (p) => metal(p, 1.1)); }
  const coal = hex('#17130f');
  spun(m, [0, 0.4, zr], [0, 1, 0], level === 0 ? [[0.03, 0], [0.05, 0.035], [0.046, 0.08], [0.025, 0.105], [0, 0.11]] : [[0.045, 0], [0.045, 0.07], [0, 0.11]], seg, (p) => mix3(hex(look.rag), coal, clamp01((p[1] - 0.41) / 0.08)));
  flame(m, [0, 0.475, zr], h - 0.475, 0.12, [3, 2, 1][level], level, r, [hex(look.flame), hex(look.heart)]);
  return done(m, size, level, g);
}

/**
 * A wide iron fire bowl on four bent feet, four forged lugs to carry it by, coals and charred logs heaped in it, burning. `g.hold`: how the bowl is made: 'straps' (eight up its side to the
 * rolled rim), 'plates' (six riveted together) or 'cast' (a moulding round it, a ring in every lug). `g.boxes`. `look`: `iron`, `coal`, `ember`, `wood`, `flame`, `heart`.
 */
export function fireBowlMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const r = rng(seed);
  const [w, h] = size;
  const R = w / 2;
  const n1 = noise3(seed + 2);
  const iron = hex(look.iron);
  const metal = (p, n = [0, 1, 0]) => scale3(mix3(iron, hex('#5a3a26'), 0.35 * clamp01(0.3 + n1(p[0] * 3, p[1] * 5, p[2] * 3))), (0.8 + 0.25 * clamp01(n[1])) * groundShade(p[1], 0.3, 0.7));
  const seg = [24, 9, 8][level];
  const near = level === 0;
  const rim = 0.67;
  // The bowl, its rim turned out, its inside black.
  const rows = near ? [[R * 0.3, 0.13], [R * 0.62, 0.215], [R * 0.82, 0.38], [R * 0.9, rim - 0.08], [R * 0.945, rim - 0.055], [R * 0.945, rim - 0.01], [R * 0.91, rim + 0.012], [R * 0.875, rim - 0.01], [R * 0.78, 0.42]] : level === 1 ? [[R * 0.3, 0.14], [R * 0.84, 0.4], [R * 0.95, rim], [R * 0.84, rim - 0.02]] : [[R * 0.3, 0.14], [R * 0.95, rim]];
  const inner = near ? 6 : 1;
  spun(m, [0, 0, 0], [0, 1, 0], rows, seg, (p, n, b) => (b > inner ? scale3(iron, 0.4) : metal(p, n)), { hard: near ? [3, 7] : level === 1 ? [2] : [] });
  // Coals, heaped.
  const cr = [0.82, 0.86, 0.93][level] * R;
  const cy = [0.55, rim - 0.025, rim - 0.01][level];
  const [coal, ember] = [hex(look.coal), hex(look.ember)];
  const k = [18, 8, 8][level];
  const ring = (q, y) => Array.from({ length: k }, (_, i) => { const a = (i / k) * TAU; const f = 1 + 0.05 * n1(Math.cos(a) * 3, q * 5, Math.sin(a) * 3); return [Math.cos(a) * q * f, y, Math.sin(a) * q * f]; });
  if (level === 0) { const P = [ring(cr, cy), ring(cr * 0.6, cy + 0.12), ring(cr * 0.25, cy + 0.2)]; skin(m, P, (p) => scale3(coal, 0.8 + 0.7 * clamp01(0.5 + n1(p[0] * 6, 1, p[2] * 6))), { wrap: true, seam: () => true, hard: [0, 1, 2] }); fan(m, P[2], [0, 1, 0], coal, [0, cy + 0.22, 0]); }
  else fan(m, ring(cr, cy), [0, 1, 0], (p, n, mid) => (mid ? scale3(coal, 1.6) : coal), [0, cy + 0.16, 0]);
  if (level === 0) bare(m, () => { for (let i = 0; i < 12; i++) { const a = r.range(0, TAU); const q = Math.sqrt(r.range(0.25, 0.7)) * cr; const s = r.range(0.03, 0.07); const y = cy + 0.215 * (1 - q / cr) + 0.022; const o = [Math.cos(a) * q, y, Math.sin(a) * q]; lit(m, [[o[0] - s, y, o[2] - s * 0.5], [o[0] + s * 0.6, y + 0.006, o[2] - s], [o[0] + s, y, o[2] + s * 0.6], [o[0] - s * 0.4, y - 0.004, o[2] + s]], norm([Math.cos(a) * 0.25, 1, Math.sin(a) * 0.25]), ember, 0.6); } });
  // Charred logs laid crosswise, a crib a metre wide.
  const layers = [3, 2, 1][level];
  for (let i = 0; i < layers; i++) for (const k of level === 2 ? [-1, 1] : [-1, 0, 1]) {
    const q = 0.055 + [0.075, 0.1, 0.16][level] + cy + i * [0.138, 0.2, 0][level] + 0.06;
    const [o, e] = [k * 0.34 + r.jitter(0.025), 0.46 + r.jitter(0.035)];
    const [p0, p1] = i % 2 ? [[-e, q, o], [e, q, o + r.jitter(0.05)]] : [[o, q, -e], [o + r.jitter(0.05), q, e]];
    tube(m, [p0, p1], [0.078, 0.07][level] ?? 0.1, [6, 4, 3][level], (p) => mix3(mix3(hex(look.wood), coal, 0.45 + 0.4 * clamp01(n1(p[0] * 9, p[1] * 9, p[2] * 9))), ember, near ? 0.25 * clamp01(0.3 + n1(p[0] * 15, p[1] * 15, p[2] * 15)) : 0.1), { caps: near });
  }
  if (near) {
    // How it is made: [radius, height] up its side, a hair outside it.
    const side = [[0.45, 0.17], [0.62, 0.215], [0.82, 0.38], [0.9, rim - 0.08]];
    const at = (a, [q, y], k, t = 0) => [Math.cos(a) * (q * R + k) - Math.sin(a) * t, y - k * 0.6, Math.sin(a) * (q * R + k) + Math.cos(a) * t];
    const rivet = (a, q, t = 0) => { const n = norm([Math.cos(a), -0.45, Math.sin(a)]); spun(m, at(a, q, 0.006, t), n, [[0.024, 0], [0, 0.017]], 5, (p) => scale3(metal(p, n), 1.35)); };
    if (g.hold === 'cast') for (const [q, y] of [[0.855, 0.445]]) tube(m, Array.from({ length: seg }, (_, i) => { const a = (i / seg) * TAU; return [Math.cos(a) * q * R, y, Math.sin(a) * q * R]; }), 0.024, 4, (p, n) => scale3(metal(p, n), 1.15), { closed: true });
    else {
      const [count, half] = g.hold === 'plates' ? [6, 0.055] : [8, 0.042];
      for (let i = 0; i < count; i++) {
        const a = ((i + (g.hold === 'plates' ? 0.25 : 0.5)) / count) * TAU;
        skin(m, side.map((q) => [at(a, q, -0.004, half), at(a, q, 0.012, half * 0.88), at(a, q, 0.012, -half * 0.88), at(a, q, -0.004, -half)]).map((row) => [...row].reverse()), (p, n) => scale3(metal(p, n), 1.12), { seam: () => true });
        for (const k of g.hold === 'plates' ? [2, 3] : [3]) rivet(a, side[k], g.hold === 'plates' ? (k % 2 ? 0.024 : -0.024) : 0);
      }
    }
  }
  // Four lugs on the rim, forged to a round head and leaning out a little; four feet, bent, each on a pad.
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const at = (q, t, y) => [c * q - s * t, y, s * q + c * t];
    if (near) {
      const rows = [[0.835, 0.955, 0.25, rim - 0.12], [0.85, 0.97, 0.275, rim + 0.05], [0.872, 0.988, 0.275, rim + 0.27], [0.892, 1, 0.262, rim + 0.43], [0.912, 0.992, 0.2, rim + 0.515]];
      const e = 0.03;
      const F = rows.map(([q0, q1, t, y]) => [at(q0 * R + e, -t, y), at(q1 * R - e, -t, y), at(q1 * R, e - t, y), at(q1 * R, t - e, y), at(q1 * R - e, t, y), at(q0 * R + e, t, y), at(q0 * R, t - e, y), at(q0 * R, e - t, y)]);
      skin(m, F, (p, n) => metal(p, n), { wrap: true, seam: (k) => k === 0 || k === 4, hard: [4] });
      sheet(m, F[F.length - 1], [0, 1, 0], (p) => metal(p, [0, 1, 0]));
      sheet(m, F[0], [0, -1, 0], (p) => scale3(metal(p), 0.5));
      // A rib behind it, down to the coals.
      const rib = [[0.9, rim + 0.47], [0.79, rim + 0.41], [0.76, rim + 0.12], [0.69, rim - 0.06], [0.88, rim - 0.06]];
      for (const k of [-1, 1]) sheet(m, rib.map(([q, y]) => at(q * R, k * 0.05, y)), [-s * k, 0, c * k], (p) => metal(p));
      for (let q = 0; q < 3; q++) { const [A, B] = [rib[q], rib[q + 1]]; quadN(m, at(A[0] * R, -0.05, A[1]), at(A[0] * R, 0.05, A[1]), at(B[0] * R, 0.05, B[1]), at(B[0] * R, -0.05, B[1]), [-c, q ? 0 : 1, -s], (p) => scale3(metal(p), 1.15)); }
      const f = [c, -0.06, s];
      if (g.hold === 'cast') { const o = at(0.987 * R, 0, rim + 0.27); tube(m, Array.from({ length: 8 }, (_, k) => { const b = (k / 8) * TAU; return [o[0] - s * Math.cos(b) * 0.115, o[1] - 0.05 + Math.sin(b) * 0.115, o[2] + c * Math.cos(b) * 0.115]; }), 0.02, 3, (p) => scale3(metal(p), 1.25), { closed: true }); }
      else for (const [t, y] of [[-0.13, 0.02], [0.13, 0.02]]) spun(m, at(0.965 * R, t, rim + y), f, [[0.036, -0.012], [0, 0.02]], 6, (p) => scale3(metal(p), 1.3));
    } else {
      const F = [[0.78, 0.95, 0.27, rim - 0.12], [0.84, 1, 0.23, rim + 0.51]].map(([q0, q1, t, y]) => [at(q0 * R, -t, y), at(q1 * R, -t, y), at(q1 * R, t, y), at(q0 * R, t, y)]);
      skin(m, F, (p, n) => metal(p, n), { wrap: true, seam: () => true, hard: F.map((_, k) => k) });
      sheet(m, F[F.length - 1], [0, 1, 0], (p) => metal(p, [0, 1, 0]));
    }
    const b = a + Math.PI / 4;
    const leg = (q, y) => [Math.cos(b) * R * q, y, Math.sin(b) * R * q];
    if (near) { tube(m, [leg(0.625, 0.02), leg(0.615, 0.09), leg(0.66, 0.17), leg(0.6, 0.27)], [0.045, 0.04, 0.062, 0.085], 6, (p) => metal(p)); spun(m, leg(0.62, 0), [0, 1, 0], [[0.088, 0], [0.05, 0.04]], 7, (p) => metal(p)); }
    else tube(m, [leg(0.62, 0), leg(0.5, 0.24)], [0.05, 0.075], 3, (p) => metal(p));
  }
  // The low stone it stands over.
  const rock = hex('#77736a');
  spun(m, [0, 0, 0], [0, 1, 0], near ? [[0.57, 0], [0.585, 0.02], [0.585, 0.085], [0.56, 0.11], [0.5, 0.155]] : [[0.58, 0], [0.56, 0.15]], [14, 8, 6][level], (p) => scale3(rock, (0.82 + 0.3 * clamp01(0.5 + n1(p[0] * 7, p[1] * 9, p[2] * 7))) * groundShade(p[1], 0.1, 0.75)), { hard: near ? [1, 2, 3] : [] });
  const fire = [hex(look.flame), hex(look.heart)];
  flame(m, [0, cy + 0.2, 0], h - cy - 0.2, 0.62, [3, 2, 2][level], level, r, fire);
  if (level < 2) for (const [x, z, k] of level === 0 ? [[0.5, 0.2, 0.72], [-0.34, 0.42, 0.62], [-0.4, -0.36, 0.76], [0.28, -0.5, 0.56]] : [[0.42, -0.1, 0.7], [-0.42, 0.12, 0.72]]) flame(m, [x, cy + 0.06, z], (h - cy) * k, 0.4, [2, 1][level], level, r, fire);
  return done(m, size, level, g);
}

// ---------------------------------------------------------------- stone

/** A short round column on a square plinth, a simple capital, nicks at its edges. `look`: `stone`, `moss`. */
export function shortColumnMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [w, h] = size;
  const X = w / 2;
  const c = stonework(seed, hex(look.stone), { moss: hex(look.moss), much: 0.35 });
  const seg = [20, 10, 6][level];
  const block = (y0, y1, x, e = 0.008) => stacked(m, level === 0 ? [rect(x - e, x - e, y0), rect(x, x, y0 + e), rect(x, x, y1 - e), rect(x - e, x - e, y1)] : [rect(x, x, y0), rect(x, x, y1)], c, { bottom: y0 > 0.01 });
  block(0, 0.17, X);
  if (level < 2) block(0.17, 0.235, X * 0.9);
  block(h - 0.1, h, X);
  const rows = level === 0 ? [[X * 0.9, 0.235], [X * 0.92, 0.262], [X * 0.9, 0.29], [X * 0.84, 0.315], [X * 0.84, 0.35], [X * 0.79, 0.375], [X * 0.755, 0.75], [X * 0.68, h - 0.255], [X * 0.755, h - 0.245], [X * 0.755, h - 0.215], [X * 0.72, h - 0.205], [X * 0.86, h - 0.15], [X * 0.96, h - 0.1]] : level === 1 ? [[X * 0.9, 0.235], [X * 0.8, 0.36], [X * 0.69, h - 0.22], [X * 0.94, h - 0.1]] : [[X * 0.8, 0.17], [X * 0.71, h - 0.1]];
  const nick = noise3(seed + 31);
  spun(m, [0, 0, 0], [0, 1, 0], rows, seg, (p, n) => scale3(c(p, n), 0.93 + (level === 0 && nick(p[0] * 9, p[1] * 5, p[2] * 9) > 0.45 ? -0.12 : 0.05)), { hard: level === 0 ? [2, 4, 7, 9] : level === 1 ? [1, 2] : [] });
  return done(m, size, level, g);
}

/** A pedestal like a bundle of shafts: four half rounds round a square, on a moulded foot under a moulded slab. `g.boxes`. `look`: `stone`, `moss`. */
export function clusterPedestalMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [w, h] = size;
  const R = w / 2;
  const c = stonework(seed, hex(look.stone), { moss: hex(look.moss), much: 0.3 });
  // The outline: four lobes with a corner between two, `per` points to a lobe.
  const per = [7, 4, 3][level];
  const outline = (k, y) => {
    const out = [];
    for (let q = 0; q < 4; q++) {
      const a = -q * (TAU / 4);
      for (let i = 0; i < per; i++) { const t = lerp(1.25, -1.25, per === 1 ? 0.5 : i / (per - 1)); const [u, v] = [0.56 + 0.44 * Math.cos(t), 0.52 * Math.sin(t)]; out.push([(Math.sin(a) * u + Math.cos(a) * v) * R * k, y, (Math.cos(a) * u - Math.sin(a) * v) * R * k]); }
      const b = a - TAU / 8;
      if (level < 2) out.push([Math.sin(b) * 0.92 * R * k, y, Math.cos(b) * 0.92 * R * k]);
    }
    return out;
  };
  const rows = level === 0 ? [[1, 0], [1, 0.11], [0.97, 0.13], [0.97, 0.17], [0.86, 0.2], [0.8, 0.36], [0.83, 0.375], [0.83, 0.41], [0.76, 0.44], [0.74, h - 0.22], [0.78, h - 0.2], [0.8, h - 0.17], [0.94, h - 0.11], [1, h - 0.1], [1, h - 0.012], [0.985, h]] : level === 1 ? [[1, 0], [1, 0.14], [0.8, 0.2], [0.75, h - 0.2], [1, h - 0.1], [1, h]] : [[1, 0], [0.78, 0.16], [0.78, h - 0.16], [1, h]];
  const P = rows.map(([k, y]) => outline(k, y));
  const N = P[0].length;
  skin(m, P, (p, n) => c(p, n), { wrap: true, hard: rows.map((_, i) => i).filter((i) => level === 0 ? ![2, 4, 9, 11].includes(i) : true), seam: (k) => (level < 2 ? k % (per + 1) === (N - 1) % (per + 1) || true : true) && level > 0 });
  fan(m, P[P.length - 1], [0, 1, 0], (p) => c(p, [0, 1, 0]));
  if (level === 0) spun(m, [0, 0, 0], [0, 1, 0], [[R * 0.56, 0.02], [R * 0.56, h - 0.02]], 8, () => scale3(hex(look.stone), 0.5)); // (a core that keeps the sun out)
  return done(m, size, level, g);
}

/** An eight-sided stone pillar on a square foot: a collar low down, one under its head, a square head. `look`: `stone`, `moss`. */
export function stonePillarMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [w, h] = size;
  const X = w / 2;
  const c = stonework(seed, hex(look.stone), { moss: hex(look.moss), much: 0.4, reach: 0.5 });
  const E = 1 / Math.cos(Math.PI / 8);
  const oct = (k, y) => poly(8, X * k * E, y);
  const e = level === 0 ? 0.018 : 0;
  const cap = (y0, y1, k) => stacked(m, level === 0 ? [rect(X * k - e, X * k - e, y0), rect(X * k, X * k, y0 + e), rect(X * k, X * k, y1 - e), rect(X * k - e, X * k - e, y1)] : [rect(X * k, X * k, y0), rect(X * k, X * k, y1)], c, { bottom: y0 > 0 });
  cap(0, 0.42, 1);
  cap(h - 0.32, h, 1);
  const rows = level === 0 ? [[0.86, 0.42], [0.86, 0.5], [0.72, 0.6], [0.7, 0.98], [0.84, 1.02], [0.88, 1.06], [0.88, 1.18], [0.84, 1.22], [0.7, 1.26], [0.66, h - 0.46], [0.74, h - 0.43], [0.76, h - 0.39], [0.86, h - 0.32]] : level === 1 ? [[0.8, 0.42], [0.7, 1.0], [0.88, 1.06], [0.88, 1.2], [0.68, 1.26], [0.68, h - 0.42], [0.86, h - 0.32]] : [[0.74, 0.42], [0.7, h - 0.32]];
  // (Smooth where it widens again: at a hollow crease the shadows of two faces shrink apart and let the sun through.)
  const hollow = level === 0 ? [2, 3, 8, 9, 11] : [];
  skin(m, rows.map(([k, y]) => oct(k, y)), (p, n) => c(p, n), { wrap: true, seam: () => true, hard: rows.map((_, i) => i).filter((i) => !hollow.includes(i)) });
  // A core that keeps the sun out: at its creases the shadows of two faces shrink apart.
  if (level === 0) spun(m, [0, 0, 0], [0, 1, 0], [[X * 0.6, 0.03], [X * 0.6, h - 0.03]], 8, () => scale3(hex(look.stone), 0.5));
  // Joints between its drums.
  if (level === 0) for (const y of [1.72, 2.25]) { const [a, b] = [y, y + 0.012].map((q) => oct(lerp(0.7, 0.66, (q - 1.26) / (h - 0.46 - 1.26)) + 0.004 / X, q)); /* (4 mm proud of the shaft) */ skin(m, [a, b], () => scale3(hex(look.stone), 0.45), { wrap: true, seam: () => true }); }
  return done(m, size, level, g);
}

/**
 * A churchyard cross on a stepped base: worn steps, a block with chamfered corners and a niche sunk in its front under a gable, and a slender cross on a moulded neck. Settings `g`: `form`
 * ('flared' | 'budded': the arms end in three small lobes | 'ringed': a ring round the crossing), `boxes`. `look`: `stone`, `moss`, `niche`.
 */
export function crossStoneMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const near = level === 0;
  const c = stonework(seed, hex(look.stone), { moss: hex(look.moss) });
  const e = near ? 0.016 : 0;
  /** A rectangle with its corners cut by `k`. */
  const cham = (x, z, y, k) => [[x - k, z], [k - x, z], [-x, z - k], [-x, k - z], [k - x, -z], [x - k, -z], [x, k - z], [x, z - k]].map(([a, b]) => [a, y, b]);
  const stepUp = (x, z, y0, y1) => stacked(m, near ? [rect(x, z, y0), rect(x, z, y1 - e), rect(x - e * 0.45, z - e * 0.45, y1 - e * 0.35), rect(x - e * 1.4, z - e * 1.4, y1)] : [rect(x, z, y0), rect(x - 0.01, z - 0.01, y1)], c);
  stepUp(X, Z, 0, 0.13);
  if (level < 2) stepUp(X * 0.8, Z * 0.74, 0.13 - (near ? 0.004 : 0), 0.25);
  // The block: a plinth moulding, the die with cut corners, a cornice, and a roof that slopes up to the cross's neck.
  const [s0, s1, t0, t1] = [X * 0.565, X * 0.525, Z * 0.49, Z * 0.45];
  const y0 = level === 2 ? 0.13 : 0.246;
  const top = 0.71;
  if (near) {
    const k = 0.016;
    stacked(m, [cham(s0 + 0.012, t0 + 0.01, y0, k), cham(s0 + 0.012, t0 + 0.01, y0 + 0.026, k), cham(s0 - 0.006, t0 - 0.006, y0 + 0.044, k), cham(s1, t1, top - 0.062, k), cham(s1 + 0.016, t1 + 0.014, top - 0.04, k), cham(s1 + 0.016, t1 + 0.014, top - 0.016, k), cham(s1 * 0.5, t1 * 0.62, top + 0.044, 0.014), cham(0.05, 0.042, top + 0.062, 0.012)], c);
    // The niche: a pointed panel, its reveal in shade, its moulding proud of the face.
    const lip = 0.012;
    const zf = (y) => lerp(t0 - 0.006, t1, (y - y0 - 0.044) / (top - 0.062 - y0 - 0.044));
    const arch = (q, o) => [[-0.062 - q, 0.325 - q * 0.6], [0.062 + q, 0.325 - q * 0.6], [0.062 + q, 0.5], [0.05 + q * 0.95, 0.545 + q * 0.4], [0.026 + q * 0.6, 0.582 + q * 0.8], [0, 0.606 + q * 1.2], [-0.026 - q * 0.6, 0.582 + q * 0.8], [-0.05 - q * 0.95, 0.545 + q * 0.4], [-0.062 - q, 0.5]].map(([x, y]) => [x, y, zf(y) + o]);
    const [outer, crest, inner] = [arch(0.026, -0.001), arch(0.014, lip), arch(0, 0.0025)];
    for (const [P, Q, k2] of [[outer, crest, 1.06], [crest, inner, 0.62]]) for (let i = 0; i < P.length; i++) { const j = (i + 1) % P.length; const mid = [(P[i][0] + P[j][0]) / 2, (P[i][1] + P[j][1]) / 2 - 0.46]; const s = P === outer ? 1 : -1; quadN(m, P[i], P[j], Q[j], Q[i], [mid[0] * s, mid[1] * s, 0.12], (p, n) => scale3(c(p, n), k2)); }
    sheet(m, inner, [0, 0, 1], (p) => scale3(hex(look.niche), 0.85 + 0.3 * clamp01((0.6 - p[1]) / 0.28)));
  } else stacked(m, [rect(s0, t0, y0), rect(s1, t1, top - 0.02), rect(0.055, 0.045, top + 0.06)], c);
  // The cross.
  const cy = 0.99;
  const [aw, at, ad] = [0.047, X * 0.52, 0.049];
  if (level === 2) {
    box(m, [-aw * 1.12, top, -ad], [aw * 1.12, h, ad], (p, n) => c(p, n), ['ny']);
    box(m, [-at, cy - aw * 1.12, -ad * 0.65], [at, cy + aw * 1.12, ad * 0.65], (p, n) => c(p, n));
    return done(m, size, level, g);
  }
  /** A flat piece between z −k and k from its outline, its edge cut; `open`: sides that run into another. */
  const slab = (P, k, open = [], q = near ? 0.009 : 0) => {
    const N = P.length;
    const area = P.reduce((s, a, i) => { const b = P[(i + 1) % N]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);
    const O = area < 0 ? [...P].reverse() : P;
    const skip = area < 0 ? open.map((i) => (2 * N - 2 - i) % N) : open;
    const nor = O.map((a, i) => { const b = O[(i + 1) % N]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, (a[0] - b[0]) / l]; });
    // The outline drawn in by the cut (not at an open side).
    const I = O.map((a, i) => { const [f, g2] = [(i + N - 1) % N, i]; const [u, v] = [skip.includes(f) ? 0 : q, skip.includes(g2) ? 0 : q]; const [n, o] = [nor[f], nor[g2]]; const det = n[0] * o[1] - n[1] * o[0]; if (Math.abs(det) < 0.2) return [a[0] - o[0] * Math.max(u, v), a[1] - o[1] * Math.max(u, v)]; return [a[0] - (u * o[1] - v * n[1]) / det, a[1] - (v * n[0] - u * o[0]) / det]; });
    for (const s of [-1, 1]) {
      sheet(m, I.map(([x, y]) => [x, y, s * k]), [0, 0, s], (p) => c(p, [0, 0, s]));
      if (q) O.forEach((a, i) => { if (skip.includes(i)) return; const j = (i + 1) % N; const b = O[j]; quadN(m, [...a, s * (k - q)], [...b, s * (k - q)], [...I[j], s * k], [...I[i], s * k], [nor[i][0], nor[i][1], s], (p, n) => scale3(c(p, n), 1.06)); });
    }
    O.forEach((a, i) => { if (skip.includes(i)) return; const b = O[(i + 1) % N]; quadN(m, [...a, q - k], [...b, q - k], [...b, k - q], [...a, k - q], [...nor[i], 0], (p, n) => scale3(c(p, n), 0.94)); });
  };
  const f = !near || g.form === 'ringed' ? 0.012 : g.form === 'flared' ? 0.026 : 0;
  const end = g.form === 'budded' ? 0.05 : 0.055;
  // (Upright, head and arms are pieces of their own, each convex; where they meet nothing is drawn.)
  slab([[-aw - 0.006, top + 0.03], [aw + 0.006, top + 0.03], [aw, cy - aw], [-aw, cy - aw]], ad, [0, 2]);
  slab([[-aw, cy - aw], [aw, cy - aw], [aw, cy + aw], [-aw, cy + aw]], ad, [0, 1, 2, 3]);
  if (!near) {
    slab([[-aw, cy + aw], [aw, cy + aw], [aw + f, h], [-aw - f, h]], ad, [0]);
    for (const s of [-1, 1]) slab([[s * aw, cy - aw], [s * at, cy - aw - f], [s * at, cy + aw + f], [s * aw, cy + aw]], ad, [3]);
    return done(m, size, level, g);
  }
  slab([[-aw, cy + aw], [aw, cy + aw], [aw, h - end], [-aw, h - end]], ad, [0, 2]);
  for (const s of [-1, 1]) slab([[s * aw, cy - aw], [s * (at - end), cy - aw], [s * (at - end), cy + aw], [s * aw, cy + aw]], ad, [1, 3]);
  if (g.form === 'budded') {
    // Three lobes at every end.
    const lobe = (x, y, r2, k, turn = 0) => slab(Array.from({ length: 7 }, (_, i) => { const a = ((i + 0.5) / 7) * TAU + turn; return [x + Math.cos(a) * r2, y + Math.sin(a) * r2]; }), k, [], 0);
    for (const [dx, dy, reach] of [[0, 1, h - cy], [1, 0, at], [-1, 0, at]]) {
      const on = (u, v) => [dx * u + dy * v, cy + dy * u + dx * v];
      lobe(...on(reach - 0.032, 0), 0.0325, ad - 0.002);
      for (const v of [-1, 1]) lobe(...on(reach - end - 0.008, v * (aw + 0.004)), 0.027, ad - 0.005);
    }
    slab([[-aw, h - end], [aw, h - end], [aw * 0.5, h - end + 0.02], [-aw * 0.5, h - end + 0.02]], ad, [0]);
    for (const s of [-1, 1]) slab([[s * (at - end), cy - aw], [s * (at - end + 0.02), cy - aw * 0.5], [s * (at - end + 0.02), cy + aw * 0.5], [s * (at - end), cy + aw]], ad, [3]);
  } else {
    slab([[-aw, h - end], [aw, h - end], [aw + f, h], [-aw - f, h]], ad, [0]);
    for (const s of [-1, 1]) slab([[s * (at - end), cy - aw], [s * at, cy - aw - f], [s * at, cy + aw + f], [s * (at - end), cy + aw]], ad, [3]);
  }
  if (g.form === 'ringed') {
    // A ring through the four arms, a little thinner than they are.
    const [r0, r1, k] = [0.088, 0.122, ad * 0.62];
    for (let q = 0; q < 4; q++) {
      const from = (q * Math.PI) / 2 + 0.34;
      const P = Array.from({ length: 5 }, (_, i) => from + (i / 4) * (Math.PI / 2 - 0.68));
      const o = (r2, a, z) => [Math.cos(a) * r2, cy + Math.sin(a) * r2, z];
      for (let i = 0; i < 4; i++) {
        const [a, b] = [P[i], P[i + 1]];
        for (const s of [-1, 1]) quadN(m, o(r0, a, s * k), o(r0, b, s * k), o(r1, b, s * k), o(r1, a, s * k), [0, 0, s], (p, n) => c(p, n));
        quadN(m, o(r1, a, -k), o(r1, b, -k), o(r1, b, k), o(r1, a, k), [Math.cos((a + b) / 2), Math.sin((a + b) / 2), 0], (p, n) => scale3(c(p, n), 0.95));
        quadN(m, o(r0, a, -k), o(r0, b, -k), o(r0, b, k), o(r0, a, k), [-Math.cos((a + b) / 2), -Math.sin((a + b) / 2), 0], (p, n) => scale3(c(p, n), 0.75));
      }
    }
  }
  return done(m, size, level, g);
}

/** A headstone with a round head and small shoulders on a base, a moulding round its face; blank. `g.boxes`. `look`: `stone`, `moss`, `face` (inside the moulding). */
export function roundStoneMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const c = stonework(seed, hex(look.stone), { moss: hex(look.moss) });
  const e = level === 0 ? 0.014 : 0;
  stacked(m, level === 0 ? [rect(X, Z, 0), rect(X, Z, 0.17 - e), rect(X - e, Z - e, 0.17)] : [rect(X, Z, 0), rect(X - 0.008, Z - 0.008, 0.17)], c);
  // Its back and its face (the moulding stands 2 cm out from that).
  const [back, t] = [0.098, 0.082];
  // Half its width at each height, from the base to the crown.
  const arch = (r, y0, ry, n) => Array.from({ length: n }, (_, i) => { const a = ((i + 1) / n) * (Math.PI / 2); return [i === n - 1 ? 0 : Math.cos(a) * r, y0 + Math.sin(a) * ry]; });
  const P = level === 0 ? [[0.276, 0.17], [0.276, 0.5], [0.318, 0.525], [0.318, 0.6], [0.28, 0.625], ...arch(0.28, 0.625, h - 0.625, 7)] : level === 1 ? [[0.276, 0.17], [0.28, 0.625], ...arch(0.28, 0.625, h - 0.625, 4)] : [[0.276, 0.17], [0.28, 0.625], [0.19, 0.83], [0, h]];
  for (let i = 0; i + 1 < P.length; i++) {
    const [[xa, ya], [xb, yb]] = [P[i], P[i + 1]];
    for (const s of [1, -1]) {
      const z = s > 0 ? t : -back;
      sheet(m, xb ? [[-xa, ya, z], [xa, ya, z], [xb, yb, z], [-xb, yb, z]] : [[-xa, ya, z], [xa, ya, z], [0, yb, z]], [0, 0, s], (p) => c(p, [0, 0, s]));
      const n = [s * (yb - ya), xa - xb, 0];
      quadN(m, [s * xa, ya, -back], [s * xa, ya, t], [s * xb, yb, t], [s * xb, yb, -back], n, (p) => c(p, norm(n)));
    }
  }
  if (level === 0) {
    // The moulding: a band that follows the head, its face dressed smoother inside.
    const line = (k, o) => { const up = [[0.225 * k, 0.2 + (1 - k) * 0.2], [0.225 * k, 0.625], ...arch(0.225 * k, 0.625, (h - 0.625 - 0.045) * k, 5)]; return [...up, ...up.slice(0, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => [x, y, t + o]); };
    const [a, b] = [line(1, 0.02), line(0.8, 0.02)];
    for (let i = 0; i < a.length; i++) { const j = (i + 1) % a.length; quadN(m, a[i], a[j], b[j], b[i], [0, 0, 1], (p) => scale3(c(p), 1.2)); const n = [a[j][1] - a[i][1], a[i][0] - a[j][0], 0]; quadN(m, a[i], a[j], [a[j][0], a[j][1], t - 0.002], [a[i][0], a[i][1], t - 0.002], n, (p) => scale3(c(p), 0.86)); }
    for (let i = 0; i < a.length; i++) { const j = (i + 1) % a.length; const n = [a[i][1] - a[j][1], a[j][0] - a[i][0], 0]; quadN(m, b[i], b[j], [b[j][0], b[j][1], t + 0.003], [b[i][0], b[i][1], t + 0.003], n, (p) => scale3(c(p), 0.62)); }
    sheet(m, line(0.8, 0.003), [0, 0, 1], (p) => scale3(mix3(hex(look.face), c(p), 0.5), 0.8));
  }
  return done(m, size, level, g);
}

/** The stump of a headstone in its base, its break jagged, two lumps fallen before it. `g`: `edge` [[x, y] …] (the break, from +x to −x), `lumps` [[x, z, w, h, d, yaw] …], `boxes`. `look`: `stone`, `moss`, `fresh` (the broken face). */
export function brokenStoneMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const r = rng(seed);
  const c = stonework(seed, hex(look.stone), { moss: hex(look.moss) });
  const fresh = stonework(seed + 1, hex(look.fresh), {});
  const e = level === 0 ? 0.014 : 0;
  const [x0, x1, z0, z1, base] = g.base;
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const [X, Z] = [(x1 - x0) / 2, (z1 - z0) / 2];
  stacked(m, level === 0 ? [rect(X, Z, 0, cx, cz), rect(X, Z, base - e, cx, cz), rect(X - e, Z - e, base, cx, cz)] : [rect(X, Z, 0, cx, cz), rect(X - 0.008, Z - 0.008, base, cx, cz)], c);
  const [sx0, sx1, sz0, sz1] = g.slab;
  const edge = level === 0 ? g.edge : [[0, 1, 4, 6, 7], [0, 1, 4, 7]][level - 1].map((i) => g.edge[i]);
  const P = [[sx1, base], ...edge, [sx0, base]].filter((p, i, a) => i === 0 || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 1e-6);
  // Front and back as strips up to the break, the break between them.
  for (let i = 0; i + 1 < edge.length; i++) {
    const [a, b] = [edge[i], edge[i + 1]];
    for (const [z, s] of [[sz1, 1], [sz0, -1]]) quadN(m, [a[0], base, z], [b[0], base, z], [b[0], b[1], z], [a[0], a[1], z], [0, 0, s], (p) => c(p, [0, 0, s]));
    const n = [b[1] - a[1], a[0] - b[0], 0];
    const mid = level === 0 ? 0.02 * (i % 2 ? 1 : -1) : 0;
    const zm = (sz0 + sz1) / 2;
    if (level === 0) for (const [z, s] of [[sz1, 1], [sz0, -1]]) quadN(m, [a[0], a[1], z], [b[0], b[1], z], [b[0], b[1] + mid, zm], [a[0], a[1] - mid, zm], [n[0], n[1], s * 0.05], (p) => fresh(p, [0, 1, 0]));
    else quadN(m, [a[0], a[1], sz1], [b[0], b[1], sz1], [b[0], b[1], sz0], [a[0], a[1], sz0], n, (p) => fresh(p, [0, 1, 0]));
  }
  for (const [x, s, q] of [[sx1, 1, edge[0]], [sx0, -1, edge[edge.length - 1]]]) quadN(m, [x, base, sz0], [x, base, sz1], [q[0], q[1], sz1], [q[0], q[1], sz0], [s, 0, 0], (p) => c(p, [s, 0, 0]));
  // The fallen lumps.
  g.lumps.forEach(([x, z, w, h, d, yaw]) => {
    const [co, si] = [Math.cos(yaw), Math.sin(yaw)];
    const at = (u, y, v) => [x + u * co + v * si, y, z - u * si + v * co];
    const R = (k, y) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([u, v]) => at((u * w * k * (level === 0 ? r.range(0.88, 1) : 0.95)) / 2, y * (level === 0 ? r.range(0.9, 1) : 1), (v * d * k * (level === 0 ? r.range(0.88, 1) : 0.95)) / 2));
    const rings = [R(1, 0), R(0.9, h)];
    skin(m, rings, (p, n) => fresh(p, n), { wrap: true, seam: () => true });
    sheet(m, rings[1], [0, 1, 0], (p) => c(p, [0, 1, 0]));
  });
  return done(m, size, level, g);
}

// ---------------------------------------------------------------- wood, hay, cloth

/** A bench of planks on two stone legs, its back leaning. `g.boxes`. `look`: `wood`, `dark`, `stone`, `moss`, `iron`. */
export function backedBenchMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const r = rng(seed);
  const wood = timber(seed, hex(look.wood), hex(look.dark), 0.1);
  const stone = stonework(seed + 1, hex(look.stone), { moss: hex(look.moss), much: 0.3 });
  const iron = hex(look.iron);
  // A plank along x: its middle at (y, z), `wide` across `across` (a unit vector in y and z), `t` thick along `out`.
  const plank = (y, z, wide, t, [ay, az], k) => {
    const [oy, oz] = [az, -ay];
    const tone = r.range(0.1, 0.6);
    const at = (x, a, o) => [x, y + ay * a + oy * o, z + az * a + oz * o];
    const [a, o] = [wide / 2, t / 2];
    const xs = X - (level === 0 ? r.range(0, 0.012) : 0);
    along(m, [1, 0, 0], () => {
      for (const s of [1, -1]) quadN(m, at(-xs, -a, s * o), at(xs, -a, s * o), at(xs, a, s * o), at(-xs, a, s * o), [0, oy * s, oz * s], (p) => scale3(wood(p, tone), s > 0 ? 1.06 : 0.6));
      for (const s of [1, -1]) if (level < 2 || s > 0) quadN(m, at(-xs, s * a, -o), at(xs, s * a, -o), at(xs, s * a, o), at(-xs, s * a, o), [0, ay * s, az * s], (p) => scale3(wood(p, tone), s > 0 ? 1.04 : 0.7));
      for (const s of [1, -1]) quadN(m, at(s * xs, -a, -o), at(s * xs, a, -o), at(s * xs, a, o), at(s * xs, -a, o), [s, 0, 0], (p) => scale3(wood(p, tone), 0.85));
    });
    if (level === 0 && k) for (const s of [-1, 1]) for (const q of [-0.5, 0.5]) { const c = at(s * 0.54, q * wide * 0.5, o + 0.001); quadN(m, ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [c[0] + u * 0.008, c[1] + ay * v * 0.008, c[2] + az * v * 0.008]), [0, oy, oz], iron); }
  };
  const seat = 0.45;
  const n = [3, 2, 1][level];
  const span = 0.5;
  for (let i = 0; i < n; i++) plank(seat, 0.27 - (span / n) * (i + 0.5), span / n - (n > 1 ? 0.014 : 0), 0.05, [0, 1], true);
  // A rail under the seat in front and behind.
  if (level < 2) for (const z of [0.235, -0.19]) plank(0.376, z, 0.108, 0.04, [1, 0]);
  // The back: three boards (from afar one), leaning.
  const lean = norm([0, 0.96, -0.3]);
  const nb = [3, 2, 1][level];
  for (let i = 0; i < nb; i++) { const q = 0.545 + (0.468 / nb) * (i + 0.5); plank(q, -0.215 - (q - 0.5) * 0.31, 0.468 / nb - (nb > 1 ? 0.016 : 0), 0.045, [lean[1], lean[2]], true); }
  // The legs: a foot in front and one behind, an arch between them, a cheek that runs up over the seat and holds the back.
  bare(m, () => {
    for (const s of [-1, 1]) {
      const x = s * 0.55;
      const t = 0.064;
      // Its outline from the front of the foot over the seat, up the back, down and under the arch; its flat sides in convex parts.
      const top = seat - 0.026;
      const [O, parts, bare2] = level === 0
        ? [[[Z, 0], [Z, 0.06], [0.33, 0.12], [0.3, top], [-0.08, top], [-0.3, 0.93], [-Z + 0.005, 0.93], [-0.412, 0.46], [-0.38, 0.1], [-0.42, 0.05], [-0.42, 0], [-0.38, 0], [-0.24, 0], [-0.2, 0.14], [-0.1, 0.2], [0.08, 0.2], [0.18, 0.14], [0.22, 0], [0.33, 0]],
          [[0, 1, 2, 18], [18, 2, 16, 17], [2, 3, 15, 16], [3, 4, 14, 15], [14, 4, 7, 8, 13], [13, 8, 11, 12], [8, 9, 10, 11], [4, 5, 6, 7]], [3, 10, 11, 17, 18]]
        : [[[Z, 0], [0.3, top], [-0.08, top], [-0.3, 0.93], [-Z + 0.005, 0.93], [-0.42, 0], [-0.24, 0], [-0.01, 0.2], [0.22, 0]], [[0, 1, 7, 8], [1, 2, 7], [2, 5, 6, 7], [2, 3, 4, 5]], [1, 5, 8]];
      if (level < 2) {
        for (const q of [-1, 1]) for (const f of parts) sheet(m, f.map((i) => [x + q * t, O[i][1], O[i][0]]), [q, 0, 0], (p) => stone(p, [q, 0, 0]));
        O.forEach((a, i) => { if (bare2.includes(i)) return; const b = O[(i + 1) % O.length]; const nx = [0, a[0] - b[0], b[1] - a[1]]; quadN(m, [x - t, a[1], a[0]], [x + t, a[1], a[0]], [x + t, b[1], b[0]], [x - t, b[1], b[0]], nx, (p) => stone(p, norm(nx))); });
      } else { box(m, [x - t, 0, -0.4], [x + t, seat - 0.026, 0.38], (p, q) => stone(p, q), ['ny', 'py']); }
    }
  });
  return done(m, size, level, g);
}

/** A bale of hay, bound twice, its ends rough with cut straw. `look`: `hay`, `dark`, `twine`. */
export function hayBaleMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const r = rng(seed);
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const n1 = noise3(seed + 7);
  const [hay, dark] = [look.hay, look.dark].map(hex);
  const c = (p) => scale3(mix3(hay, dark, clamp01(0.3 + 0.55 * n1(p[0] * 9, p[1] * 17, p[2] * 17) + 0.25 * n1(p[0] * 2, p[1] * 3, p[2] * 3))), groundShade(p[1], 0.2, 0.72));
  const twine = [-0.4, 0.4].map((k) => k * X);
  // Cross sections along x: a rounded square, drawn in where the twine cuts, uneven in between.
  const E = level === 0 ? X - 0.035 : X;
  const xs = level === 0 ? [-E, -E + 0.035, twine[0] - 0.09, twine[0], twine[0] + 0.09, 0, twine[1] - 0.09, twine[1], twine[1] + 0.09, E - 0.035, E] : level === 1 ? [-X, twine[0], 0, twine[1], X] : [-X, X];
  // (Round the corner by twelve points; from afar a square with its corners cut, then a square.)
  const cut8 = [[0.74, 1], [1, 0.74], [1, -0.74], [0.74, -1], [-0.74, -1], [-1, -0.74], [-1, 0.74], [-0.74, 1]];
  const corners = level === 0 ? null : level === 1 ? cut8 : [[0.96, 0.98], [0.96, -0.98], [-0.96, -0.98], [-0.96, 0.98]];
  const ring = (x, i) => {
    const cut = twine.some((t) => Math.abs(t - x) < 1e-6) ? 0.93 : i === 0 || i === xs.length - 1 ? 0.93 : 1;
    if (corners) return corners.map(([s, q]) => [x, h / 2 + q * (h / 2) * (level === 1 ? cut : 1), s * Z * (level === 1 ? cut : 1)]);
    const N = 12;
    return Array.from({ length: N }, (_, k) => { const a = ((k + 0.5) / N) * TAU; const [s, q] = [Math.sin(a), Math.cos(a)]; const f = 1 / Math.max(Math.abs(s), Math.abs(q)); const round = lerp(1, f, 0.72); const j = 1 + 0.03 * n1(x * 5, s * 3, q * 3); return [x, h / 2 + q * round * (h / 2) * cut * j * 0.985, s * round * Z * cut * j * 0.985]; });
  };
  const P = xs.map(ring);
  // (Rows run along x here: turned so that they face outward.)
  skin(m, P.map((q) => [...q].reverse()), c, { wrap: true, hard: level === 0 ? [1, 9] : [] });
  for (const [q, s] of [[P[0], -1], [P[P.length - 1], 1]]) fan(m, q, [s, 0, 0], (p, n, mid) => scale3(c(p), mid ? 1.12 : 0.92));
  // The twine, round and round in its groove.
  if (level < 2) for (const t of twine) { const loop = ring(t, 1).map(([, y, z]) => [t, h / 2 + (y - h / 2) * 1.012, z * 1.012]); if (level === 0) tube(m, loop, 0.011, 4, () => hex(look.twine), { closed: true }); else skin(m, [-1, 1].map((o) => loop.map(([x, y, z]) => [x + o * 0.02, h / 2 + (y - h / 2) * 1.02, z * 1.02]).reverse()), () => hex(look.twine), { wrap: true }); }
  if (level === 0) {
    // Straws lying on its sides and its top, pale and dark.
    const lie = (o, u, v, n, L, a, k) => { const e = [0, 1, 2].map((i) => u[i] * Math.cos(a) + v[i] * Math.sin(a)); const f = [0, 1, 2].map((i) => u[i] * -Math.sin(a) + v[i] * Math.cos(a)); triN(m, o.map((q, i) => q - e[i] * L - f[i] * 0.006), o.map((q, i) => q - e[i] * L + f[i] * 0.006), o.map((q, i) => q + e[i] * L), n, scale3(k > 0.45 ? hay : dark, k > 0.45 ? 1.1 + k * 0.35 : 0.75)); };
    const reach = (x, s2, q2) => { const f = 1 / Math.max(Math.abs(s2), Math.abs(q2)); return lerp(1, f, 0.72) * 0.985 * (1 + 0.03 * n1(x * 5, s2 * 3, q2 * 3)); };
    const laid = [];
    for (let i = 0; i < 190; i++) {
      const x = r.range(-X * 0.9, X * 0.9);
      if (twine.some((t) => Math.abs(t - x) < 0.13)) continue;
      const face = i % 5;
      const a = r.jitter(0.9) + (r.range(0, 1) < 0.35 ? 1.4 : 0);
      const L = r.range(0.035, 0.085);
      const c0 = r.range(0, 1);
      const t = r.jitter(0.55);
      const s2 = face % 2 ? 1 : -1;
      const k = 1.012 * (face < 2 ? reach(x, Math.sin(t), Math.cos(t)) : reach(x, s2 * Math.cos(t), Math.sin(t)));
      // (None across another: two straws in one plane would flicker.)
      const at = face < 2 ? [x, 9, Math.sin(t) * k * Z] : [x, Math.sin(t) * k * (h / 2), s2 * 9];
      if ((face === 4 && i % 2) || laid.some((q) => Math.hypot(q[0] - at[0], q[1] - at[1], q[2] - at[2]) < L + q[3] + 0.01)) continue;
      laid.push([...at, L]);
      if (face < 2) lie([x, h / 2 + Math.cos(t) * k * (h / 2), Math.sin(t) * k * Z], [1, 0, 0], [0, 0, 1], [0, 1, 0], L, a, c0);
      else lie([x, h / 2 + Math.sin(t) * k * (h / 2), s2 * Math.cos(t) * k * Z], [1, 0, 0], [0, 1, 0], [0, 0, s2], L, a, c0);
    }
    // Straws that stick out of its ends.
    for (let i = 0; i < 40; i++) {
      const end = i % 2 ? 1 : -1;
      const a = r.range(0, TAU);
      const q = Math.sqrt(r.range(0.03, 0.9));
      const o = [end * (X - 0.045), h / 2 + Math.cos(a) * q * h * 0.42, Math.sin(a) * q * Z * 0.85];
      const dir = norm([end * 0.8, r.jitter(0.9), r.jitter(0.9)]);
      const L = r.range(0.06, 0.12);
      const sd = norm(cross(dir, [0.3, 1, 0.2]));
      const tip = o.map((v, k) => v + dir[k] * L);
      tip[0] = Math.max(-X, Math.min(X, tip[0]));
      const nn = cross(sd, dir);
      for (const f of [1, -1]) triN(m, o.map((v, k) => v - sd[k] * 0.005), o.map((v, k) => v + sd[k] * 0.005), tip, nn.map((v) => v * f), scale3(hay, r.range(0.95, 1.35)));
    }
  }
  return done(m, size, level, g);
}

/** A bare tree: a leaning trunk that forks, boughs that fork again. `g`: `limbs` [[[x, y, z, r] …] …] (the trunk first), `boxes`. `look`: `bark`, `dark`, `cut`. */
export function bareTreeMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const n1 = noise3(seed + 4);
  const [bark, dark] = [look.bark, look.dark].map(hex);
  const c = (p) => scale3(mix3(bark, dark, clamp01(0.4 + 0.8 * n1(p[0] * 9, p[1] * 1.6, p[2] * 9))), groundShade(p[1], 0.8, 0.66));
  g.limbs.forEach((L, i) => {
    const thin = i > (level === 0 ? 99 : level === 1 ? 7 : 4);
    if (thin) return;
    const path = level === 0 ? L : i === 0 ? (level === 1 ? [0, 2, 4, L.length - 1] : [0, 4, L.length - 1]).map((k) => L[k]) : [L[0], L[L.length - 1]];
    const sides = level === 0 ? (i === 0 ? 10 : i < 5 ? 7 : 5) : level === 1 ? (i === 0 ? 7 : 4) : i === 0 ? 5 : 3;
    tube(m, path.map((p) => p.slice(0, 3)), path.map((p) => p[3]), sides, c);
    // Its broken tip.
    if (level === 0) { const [a, b] = [path[path.length - 1], path[path.length - 2]]; const d = norm(sub(a.slice(0, 3), b.slice(0, 3))); spun(m, a.slice(0, 3), d, [[a[3], 0], [a[3] * 0.5, a[3] * 1.2], [0, a[3] * 1.9]], sides, () => scale3(hex(look.cut), 0.9)); }
  });
  // Its roots.
  if (level === 0) { const [x, , z, R] = g.limbs[0][0]; for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU + 0.4; tube(m, [[x + Math.cos(a) * R * 0.7, 0.24, z + Math.sin(a) * R * 0.7], [x + Math.cos(a) * R * 1.3, 0.07, z + Math.sin(a) * R * 1.3], [Math.max(-size[0] / 2, x + Math.cos(a) * R * 1.75), 0, Math.max(-size[2] / 2, z + Math.sin(a) * R * 1.75)]], [R * 0.4, R * 0.28, R * 0.1], 5, c); } }
  return done(m, size, level, g);
}

/** A long banner hung from a wooden bar (along z), its foot cut to a point, a paler border. `g.boxes`. `look`: `cloth`, `border`, `wood`, `metal`. */
export function hungBannerMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [, h, d] = size;
  const Z = d / 2;
  const n1 = noise3(seed + 8);
  const [cloth, border, wood, metal] = [look.cloth, look.border, look.wood, look.metal].map(hex);
  const [y1, y0] = [h - (level < 2 ? 0.17 : 0.1), 0.02]; // (No loops from afar: the cloth goes up to its bar.)
  const half = Z - 0.16;
  // How far the cloth stands off its plane: folds that grow downwards.
  const wave = (z, y) => (level ? 0 : 0.022 * Math.sin((z / half) * 4.4 + 0.6) * clamp01((y1 - y) / 1.1) + 0.01 * n1(z * 2, y * 1.5, 1));
  const foot = (z) => y0 + 0.42 * Math.abs(z / half);
  // Its two sides lie on each other: a round finds no way out of a sheet without a thickness and stops, as it did in the old banner (kit/vessel.mjs, `skin`).
  // A paler band is sewn round its foot and up its sides: its lines are lines of the cloth.
  const zs = level === 0 ? [-half, -half + 0.05, -half + 0.09, -half * 0.42, 0, half * 0.42, half - 0.09, half - 0.05, half] : [-half, 0, half];
  const up = level === 0 ? [0, 0.05, 0.12, 0.42, 0.75, 1.1, 1.5, 1.9] : level === 1 ? [0, 0.05, 0.12] : [0];
  const ys = (z) => [...up.map((u) => foot(z) + u), y1];
  const seams = level === 0 ? [1, 2, 6, 7] : [];
  for (const s of [1, -1]) {
    const P = Array.from({ length: up.length + 1 }, (_, k) => zs.map((z) => { const y = ys(z)[k]; return [wave(z, y), y, z]; }));
    skin(m, s > 0 ? P.map((q) => [...q].reverse()) : P, (p, n, band, strip) => scale3(level < 2 && (band === 1 || (level === 0 && band > 1 && (strip === 1 || strip === 6))) ? border : cloth, (0.9 + 0.12 * n1(p[0], p[1] * 2, p[2] * 5)) * (0.86 + 0.14 * clamp01(p[1] / 2))), { seam: (c) => seams.includes(c) });
  }
  // The bar, its knobs, the loops the cloth hangs from.
  tube(m, [[0, h - 0.07, -Z + 0.05], [0, h - 0.07, Z - 0.05]], 0.032, [9, 5, 4][level], (p) => scale3(wood, 0.9 + 0.2 * n1(p[0] * 30, p[1] * 30, p[2] * 4)), { caps: level > 0 });
  if (level === 0) for (const s of [-1, 1]) spun(m, [0, h - 0.07, s * (Z - 0.075)], [0, 0, s], [[0.034, 0], [0.056, 0.02], [0.06, 0.045], [0.03, 0.068], [0, 0.075]], 9, () => metal);
  const loops = level === 2 ? [] : [-0.8, -0.53, 0.53, 0.8];
  for (const k of loops) box(m, [-0.04, y1 - 0.02, k * half - 0.075], [0.04, h - 0.03, k * half + 0.075], (p) => scale3(cloth, p[1] > h - 0.1 ? 1.05 : 0.85), level ? ['ny', 'py', 'nz', 'pz'] : []);
  // The plate it hangs from, on a wooden block as broad as the old banner's head: what stops a round stays as it was.
  box(m, [-0.0895, h - 0.2, -0.25], [0.0895, h - 0.03, 0.25], (p) => scale3(wood, 0.95), []);
  box(m, [-0.0895, h - 0.03, -0.25], [0.0895, h, 0.25], metal, ['ny']);
  return done(m, size, level, g);
}

/** A trestle table: planks bound with an iron band at either end, two trestles, a stretcher wedged through them (along z). `g.boxes`. `look`: `wood`, `dark`, `iron`. */
export function trestleTableMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const r = rng(seed);
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const wood = timber(seed, hex(look.wood), hex(look.dark));
  const iron = hex(look.iron);
  const t = 0.07;
  const n = [5, 1, 1][level];
  along(m, [0, 0, 1], () => {
    for (let i = 0; i < n; i++) {
      const [a, b] = [lerp(-X + 0.01, X - 0.01, i / n) + (i ? 0.004 : 0), lerp(-X + 0.01, X - 0.01, (i + 1) / n) - (i < n - 1 ? 0.004 : 0)];
      const [tone, e] = [r.range(0.1, 0.6), level === 0 ? r.range(0, 0.012) : 0];
      box(m, [a, h - t, -Z + 0.01 + e], [b, h - 0.006, Z - 0.01 - e], (p, q) => scale3(wood(p, tone), q[1] > 0.5 ? 1.06 : q[1] < -0.5 ? 0.5 : 0.9), level ? ['py'] : []);
    }
  });
  if (level) {
    // (From afar the bands are painted into the top: no layer of their own.)
    const zs = [-Z + 0.01, -Z + 0.105, -Z + 0.215, Z - 0.215, Z - 0.105, Z - 0.01];
    for (let i = 0; i < 5; i++) { const top = [[X - 0.01, h - 0.006, zs[i]], [-X + 0.01, h - 0.006, zs[i]], [-X + 0.01, h - 0.006, zs[i + 1]], [X - 0.01, h - 0.006, zs[i + 1]]]; if (i % 2) bare(m, () => sheet(m, top, [0, 1, 0], scale3(iron, 1.15))); else along(m, [0, 0, 1], () => sheet(m, top, [0, 1, 0], (p) => scale3(wood(p, 0.35), 1.06))); }
  } else bare(m, () => { for (const s of [-1, 1]) { const z = s * (Z - 0.16); box(m, [-X, h - t - 0.008, z - 0.055], [X, h, z + 0.055], (p, q) => scale3(iron, q[1] > 0.5 ? 1.15 : 0.85)); for (const x of [-0.8, -0.4, 0, 0.4, 0.8]) spun(m, [x * X, h - 0.0065, z], [0, 1, 0], [[0.016, 0], [0.012, 0.005], [0, 0.0065]], 6, () => scale3(iron, 1.5)); } });
  for (const s of [-1, 1]) {
    const z = s * (Z - 0.17);
    // A foot, a post that narrows, a head under the planks.
    along(m, [1, 0, 0], () => {
      const foot = level === 0 ? [[-0.48, 0], [0.48, 0], [0.48, 0.05], [0.3, 0.12], [-0.3, 0.12], [-0.48, 0.05]] : [[-0.48, 0], [0.48, 0], [0.48, 0.07], [0.2, 0.12], [-0.2, 0.12], [-0.48, 0.07]].filter((_, i) => level === 1 || i !== 3);
      const head = [[-0.36, h - 0.17], [0.36, h - 0.17], [0.52, h - t], [-0.52, h - t]];
      for (const P of level === 2 ? [[[-0.48, 0], [0.48, 0], [0.48, 0.1], [-0.48, 0.1]]] : [foot, head]) { for (const q of [-1, 1]) sheet(m, P.map(([x, y]) => [x, y, z + q * 0.055]), [0, 0, q], (p) => wood(p, 0.45)); P.forEach((a, i) => { const b = P[(i + 1) % P.length]; if (a[1] === 0 && b[1] === 0) return; const nn = [b[1] - a[1], a[0] - b[0], 0]; quadN(m, [a[0], a[1], z - 0.055], [b[0], b[1], z - 0.055], [b[0], b[1], z + 0.055], [a[0], a[1], z + 0.055], nn, (p) => scale3(wood(p, 0.4), nn[1] > 0 ? 1.03 : 0.7)); }); }
    });
    along(m, [0, 1, 0], () => box(m, [-0.13, 0.1, z - 0.04], [0.13, h - 0.16, z + 0.04], (p) => wood(p, 0.35), ['ny', 'py']));
  }
  along(m, [0, 0, 1], () => box(m, [-0.035, 0.25, -Z + 0.08], [0.035, 0.37, Z - 0.08], (p, q) => scale3(wood(p, 0.5), q[1] < -0.5 ? 0.6 : 1), level ? ['ny'] : []));
  if (level === 0) for (const s of [-1, 1]) box(m, [-0.075, 0.285, s * (Z - 0.105) - 0.014], [0.075, 0.335, s * (Z - 0.105) + 0.014], (p) => wood(p, 0.15));
  return done(m, size, level, g);
}

/** A low carved chair cut from thick boards: a broad seat on stub legs, a back with rounded shoulders and a slot. `g.boxes`. `look`: `wood`, `dark`, `iron`. */
export function carvedChairMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const wood = timber(seed, hex(look.wood), hex(look.dark), 0.2);
  // A slab cut to an outline of [x, y] at z0 to z1, or lying ([x, z] at y0 to y1).
  const slab = (P, a, b, up, tone, skip = false) => {
    const at = up ? ([x, z], y) => [x, y, z] : ([x, y], z) => [x, y, z];
    for (const [q, s] of [[b, 1], [a, -1]]) if (!(skip && s < 0)) sheet(m, P.map((p) => at(p, q)), up ? [0, s, 0] : [0, 0, s], (p) => scale3(wood(p, tone), up ? (s > 0 ? 1.07 : 0.5) : 1));
    const [cx, cy] = [P.reduce((q, p) => q + p[0], 0) / P.length, P.reduce((q, p) => q + p[1], 0) / P.length];
    P.forEach((p, i) => { const q = P[(i + 1) % P.length]; const n = [q[1] - p[1], p[0] - q[0]]; const mid = [(p[0] + q[0]) / 2 - cx, (p[1] + q[1]) / 2 - cy]; const s = n[0] * mid[0] + n[1] * mid[1] < 0 ? -1 : 1; quadN(m, at(p, a), at(q, a), at(q, b), at(p, b), up ? [n[0] * s, 0, n[1] * s] : [n[0] * s, n[1] * s, 0], (c) => scale3(wood(c, tone), 0.9)); });
  };
  const round = (x0, x1, y0, y1, e, n) => { const out = []; for (const [cx, cy, a0] of [[x1 - e, y1 - e, 0], [x0 + e, y1 - e, 1], [x0 + e, y0 + e, 2], [x1 - e, y0 + e, 3]]) for (let i = 0; i <= n; i++) { const a = ((a0 + i / Math.max(1, n)) * Math.PI) / 2; out.push(n ? [cx + Math.cos(a) * e, cy + Math.sin(a) * e] : [cx + (a0 === 0 || a0 === 3 ? e : -e), cy + (a0 < 2 ? e : -e)]); } return n ? out : out.filter((_, i) => i % 1 === 0); };
  const k = [3, 1, 0][level];
  along(m, [1, 0, 0], () => slab(round(-X, X, -Z + 0.07, Z, 0.1, k), 0.36, 0.5, true, 0.25));
  // The back: a board on two cheeks, the gap between it and the seat.
  along(m, [1, 0, 0], () => slab(round(-X + 0.01, X - 0.01, 0.66, h, 0.11, k), -Z, -Z + 0.14, false, 0.35));
  along(m, [0, 1, 0], () => { for (const s of [-1, 1]) box(m, [s * 0.25 - 0.1, 0.36, -Z + (level === 2 ? 0.036 : 0.022)], [s * 0.25 + 0.1, 0.72, -Z + (level === 2 ? 0.104 : 0.118)], (p) => wood(p, 0.45), ['ny', 'py']); });
  // Four stub legs, splayed.
  along(m, [0, 1, 0], () => { for (const x of [-1, 1]) for (const z of [-1, 1]) { const [a, b] = [[x * (X - 0.1), 0, z > 0 ? Z - 0.1 : -Z + 0.13], [x * (X - 0.17), 0.37, z > 0 ? Z - 0.17 : -Z + 0.2]]; const q = 0.085; const R = (c, e) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([u, v]) => [c[0] + u * e, c[1], c[2] + v * e]); skin(m, [R(a, q * 0.85), R(b, q)], (p) => wood(p, 0.5), { wrap: true, seam: () => true }); } });
  if (level === 0) for (const x of [-0.25, 0.25]) for (const y of [0.76, 1.0]) spun(m, [x, y, -Z + 0.139], [0, 0, 1], [[0.02, 0], [0.014, 0.008], [0, 0.0105]], 7, () => hex(look.iron));
  return done(m, size, level, g);
}

/** A rack on the wall (at −z): two uprights with carved ends and four rails, three swords lying in it. `look`: `wood`, `dark`, `blade`, `hilt`, `grip`. */
export function swordRackMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const wood = timber(seed, hex(look.wood), hex(look.dark), 0.01);
  const [blade, hilt, grip] = [look.blade, look.hilt, look.grip].map(hex);
  const zb = -Z;
  for (const s of [-1, 1]) {
    const x = s * 0.29;
    along(m, [0, 1, 0], () => box(m, [x - 0.045, level === 0 ? 0.05 : 0, zb], [x + 0.045, h - (level === 0 ? 0.05 : 0), zb + 0.05], (p) => wood(p, 0.35), level ? [] : ['ny', 'py']));
    // Its ends curl forward.
    if (level === 0) for (const [y, u] of [[0.05, -1], [h - 0.05, 1]]) { const P = [[x - 0.045, y], [x + 0.045, y], [x + 0.03, y + u * 0.035], [x, y + u * 0.05], [x - 0.03, y + u * 0.035]]; for (const [z, q] of [[zb + 0.05, 1]]) sheet(m, P.map(([a, b]) => [a, b, z]), [0, 0, q], (p) => wood(p, 0.3)); P.forEach((a, i) => { if (!i) return; const b = P[(i + 1) % P.length]; quadN(m, [...a, zb], [...b, zb], [...b, zb + 0.05], [...a, zb + 0.05], [a[0] + b[0] - 2 * x, u * 0.05, 0], (p) => wood(p, 0.4)); }); }
  }
  const rails = level === 0 ? [0.16, 0.39, 0.62, 0.85] : level === 1 ? [0.16, 0.5, 0.85] : [0.5];
  along(m, [1, 0, 0], () => { for (const y of rails) box(m, [-0.42, y - 0.03, zb + 0.045], [0.42, y + 0.03, zb + 0.075], (p) => wood(p, 0.55), level ? ['ny'] : []); });
  // Three swords, each on two pegs, a little askew.
  const n = level === 2 ? 2 : 3;
  for (let i = 0; i < n; i++) {
    const y = [0.72, 0.49, 0.26][i];
    const tilt = [-0.05, 0.03, -0.02][i];
    const flip = i === 1 ? -1 : 1;
    const zc = Z - 0.045 - (i === 2 ? 0.01 : 0);
    const at = (u, v, q) => [flip * (u * Math.cos(tilt) - v * Math.sin(tilt)), y + u * Math.sin(tilt) + v * Math.cos(tilt), zc + q];
    if (level < 2) for (const x of [-0.29, 0.29]) box(m, [x - 0.014, y - 0.05 + flip * x * Math.tan(tilt), zb + 0.05], [x + 0.014, y - 0.024 + flip * x * Math.tan(tilt), Z - 0.005], (p) => wood(p, 0.7), ['nz']);
    bare(m, () => {
      const len = i === 0 ? X - 0.0 : X - 0.06;
      const b0 = -0.34;
      // The blade: a flat lozenge, its ridge in the middle, both faces.
      for (const q of [1, -1]) for (const s of [1, -1]) {
        quadN(m, at(b0, 0, q * 0.006), at(len - 0.09, 0, q * 0.006), at(len - 0.09, s * 0.02, 0), at(b0, s * 0.026, 0), [0, s * 0.4, q], (p) => scale3(blade, s > 0 ? 1.12 : 0.85));
        triN(m, at(len - 0.09, 0, q * 0.006), at(len, 0, 0), at(len - 0.09, s * 0.02, 0), [0, s * 0.4, q], scale3(blade, s > 0 ? 1.12 : 0.85));
      }
      // Guard, grip, pommel.
      const bar3 = (u0, u1, v, q, col) => { const c = [[u0, -v, -q], [u1, -v, -q], [u1, v, -q], [u0, v, -q], [u0, -v, q], [u1, -v, q], [u1, v, q], [u0, v, q]].map((p) => at(...p)); for (const [f, nn] of [[[4, 5, 6, 7], [0, 0, 1]], [[0, 1, 2, 3], [0, 0, -1]], [[3, 2, 6, 7], [0, 1, 0]], [[0, 1, 5, 4], [0, -1, 0]], [[1, 2, 6, 5], [flip, 0, 0]], [[0, 3, 7, 4], [-flip, 0, 0]]]) { if (level === 2 && nn[2] < 0) continue; quadN(m, ...f.map((k) => c[k]), nn, scale3(col, nn[1] > 0 ? 1.15 : 0.95)); } };
      bar3(b0 - 0.022, b0, level === 0 ? 0.1 : 0.09, level === 0 ? 0.012 : 0.025, hilt);
      bar3(-X + 0.05 + (i === 0 ? 0 : 0.06), b0 - 0.02, 0.013, 0.013, grip);
      if (level === 0) { spun(m, at(-X + 0.05 + (i === 0 ? 0 : 0.06), 0, 0), [-flip, 0, 0], [[0.012, -0.004], [0.026, 0.01], [0.026, 0.03], [0.014, 0.046], [0, 0.05]], 8, () => hilt); for (let k = 1; k < 4; k++) { const u = lerp(-X + 0.11, b0 - 0.02, k / 4); bar3(u - 0.004, u + 0.004, 0.0155, 0.0155, scale3(grip, 1.6)); } }
      else bar3(-X + (i === 0 ? 0 : 0.06), -X + 0.05 + (i === 0 ? 0 : 0.06), 0.025, 0.025, hilt);
    });
  }
  return done(m, size, level, g);
}

/** An old coffin without its lid: six-sided, boards broken away at the rim on one side, earth and dust in it, its lid's boards fallen in. `g`: `side` [[x, z] …] (its outline on the +x side, from the head at −z to the foot), `boxes`. `look`: `wood`, `dark`, `earth`, `iron`. */
export function openCoffinMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const r = rng(seed);
  const [, h] = size;
  const wood = timber(seed, hex(look.wood), hex(look.dark), 0.3);
  const earth = hex(look.earth);
  const n1 = noise3(seed + 6);
  // Counter-clockwise from above.
  const outline = [...g.side, ...[...g.side].reverse().map(([x, z]) => [-x, z])];
  const N = outline.length;
  const shrink = (k, t, y) => outline.map((_, i) => { const [p, a, b] = [outline[i], outline[(i + N - 1) % N], outline[(i + 1) % N]]; const na = norm([p[1] - a[1], 0, a[0] - p[0]]); const nb = norm([b[1] - p[1], 0, p[0] - b[0]]); const q = norm([na[0] + nb[0], 0, na[2] + nb[2]]); const l = t / Math.max(0.4, q[0] * na[0] + q[2] * na[2]); return [p[0] * k + q[0] * l, y, p[1] * k + q[2] * l]; });
  const T = 0.05;
  const inward = Math.hypot(shrink(1, T, 0)[0][0], shrink(1, T, 0)[0][2]) < Math.hypot(outline[0][0], outline[0][1]) ? T : -T;
  // The rim: whole at the head, broken down along both sides (a height for every `cut` of a wall).
  const cuts = [6, 2, 1][level];
  const walls = Array.from({ length: N }, (_, i) => i);
  const outer = shrink(0.965, 0, 0);
  const outTop = shrink(1, 0, h);
  const inn = shrink(1, inward, h);
  const innLow = shrink(0.965, inward, 0.1);
  const rimAt = (i, t) => { const z = lerp(outTop[i][2], outTop[(i + 1) % N][2], t); const x = lerp(outTop[i][0], outTop[(i + 1) % N][0], t); const bad = clamp01(0.55 + 0.9 * n1(x * 2.2, 3, z * 2.2)) * clamp01((z + 0.9) * 1.4) * clamp01((1.15 - z) * 3); return h - (level === 2 ? 0 : 0.2 * bad); };
  const mixp = (A, i, t, y) => { const [a, b] = [A[i], A[(i + 1) % N]]; return [lerp(a[0], b[0], t), y, lerp(a[2], b[2], t)]; };
  for (const i of walls) {
    const n = norm([outTop[(i + 1) % N][2] - outTop[i][2], 0, outTop[i][0] - outTop[(i + 1) % N][0]]);
    const s = n[0] * outTop[i][0] + n[2] * outTop[i][2] + n[0] * outTop[(i + 1) % N][0] + n[2] * outTop[(i + 1) % N][2] < 0 ? -1 : 1;
    const out = n.map((v) => v * s);
    const wallTone = r.range(0.15, 0.55);
    along(m, norm(sub(outTop[(i + 1) % N], outTop[i])), () => {
      for (let k = 0; k < cuts; k++) {
        const [t0, t1] = [k / cuts, (k + 1) / cuts];
        const [y0, y1] = [rimAt(i, t0), rimAt(i, t1)];
        const slope = (A, B, t, y) => { const f = y / h; const [a, b] = [mixp(A, i, t, 0), mixp(B, i, t, 0)]; return [lerp(a[0], b[0], f), y, lerp(a[2], b[2], f)]; };
        const O = (t, y) => slope(outer, outTop, t, y);
        const I = (t, y) => slope(innLow, inn, t, y);
        quadN(m, O(t0, 0), O(t1, 0), O(t1, y1), O(t0, y0), out, (p) => scale3(wood(p, wallTone), 1));
        if (level === 0) for (const y of [0.2, 0.4]) if (y < Math.min(y0, y1)) quadN(m, ...[[t0, y - 0.006], [t1, y - 0.006], [t1, y + 0.006], [t0, y + 0.006]].map(([t, q]) => O(t, q).map((v, a) => v + out[a] * 0.0015)), out, scale3(hex(look.dark), 0.4));
        quadN(m, I(t0, 0.1), I(t1, 0.1), I(t1, y1), I(t0, y0), out.map((v) => -v), (p) => scale3(wood(p, wallTone + 0.25), 0.62));
        quadN(m, O(t0, y0), O(t1, y1), I(t1, y1), I(t0, y0), [0, 1, 0], (p) => scale3(wood(p, 0.1), 1.15));
      }
    });
  }
  // Earth in it, higher towards the foot.
  const floor = innLow.map(([x, , z]) => [x * 1.005, 0.16 + 0.05 * clamp01((z + 0.4) / 1.4), z * 1.005]);
  bare(m, () => fan(m, floor, [0, 1, 0], (p) => scale3(earth, 0.75 + 0.4 * n1(p[0] * 7, 2, p[2] * 7)), [0, level === 2 ? 0.2 : 0.24, 0.15]));
  // Two boards of its lid fallen in.
  const boards = [2, 1, 0][level];
  for (let i = 0; i < boards; i++) {
    const [a, b] = i ? [[-0.32, 0.27, -0.75], [0.12, 0.31, 0.35]] : [[0.42, 0.36, -0.6], [0.16, 0.25, 0.95]];
    const L = norm(sub(b, a));
    const W = norm(cross([0, 1, 0], L));
    const U = cross(L, W);
    const at = (p, u, v) => p.map((q, k) => q + W[k] * u + U[k] * v);
    const tone = 0.2 + i * 0.3;
    along(m, L, () => { quadN(m, at(a, -0.11, 0.03), at(a, 0.11, 0.03), at(b, 0.11, 0.03), at(b, -0.11, 0.03), U, (p) => scale3(wood(p, tone), 1.05)); for (const s of [-1, 1]) quadN(m, at(a, s * 0.11, 0), at(a, s * 0.11, 0.03), at(b, s * 0.11, 0.03), at(b, s * 0.11, 0), W.map((v) => v * s), (p) => scale3(wood(p, tone), 0.7)); quadN(m, at(a, -0.11, 0), at(a, 0.11, 0), at(a, 0.11, 0.03), at(a, -0.11, 0.03), L.map((v) => -v), (p) => scale3(wood(p, 0), 1.1)); quadN(m, at(b, -0.11, 0), at(b, 0.11, 0), at(b, 0.11, 0.03), at(b, -0.11, 0.03), L, (p) => scale3(wood(p, 0), 1.1)); });
  }
  // Iron on its corners.
  if (level === 0) for (let i = 0; i < N; i++) for (const dir of [1, -1]) { const j = (i + dir + N) % N; const t = 0.07 / Math.hypot(outTop[j][0] - outTop[i][0], outTop[j][2] - outTop[i][2]); const P = (q, y) => { const f = y / h; const [a, b] = [outer, outTop].map((A) => [lerp(A[i][0], A[j][0], q), lerp(A[i][2], A[j][2], q)]); return [lerp(a[0], b[0], f), y, lerp(a[1], b[1], f)]; }; const n = norm([outTop[j][2] - outTop[i][2], 0, outTop[i][0] - outTop[j][0]]); const s = n[0] * outTop[i][0] + n[2] * outTop[i][2] < 0 ? -1 : 1; const o = n.map((v) => v * s * 0.004); quadN(m, ...[P(0, 0.05), P(t, 0.05), P(t, 0.34), P(0, 0.34)].map((p) => p.map((v, k) => v + o[k])), o, hex(look.iron)); }
  return done(m, size, level, g);
}

/** A desk computer: a deep screen on a foot, a keyboard before it, a mouse at its side. `look`: `case`, `dark`, `screen`, `glow`, `keys`. Nothing written: its screen shows a few plain bars. */
export function deskComputerMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [, h, d] = size;
  const Z = d / 2;
  const [SX, mx] = [0.235, -0.247];
  const body = painted(seed, hex(look.case));
  const c = (p, n) => scale3(body([p[0], 1, p[2]]), n[1] > 0.5 ? 1.08 : n[1] < -0.5 ? 0.6 : 1);
  const dark = hex(look.dark);
  const [zb, zs] = [-Z + 0.004, -0.02];
  // The foot, the neck, the screen's case narrowing backwards.
  const e = level === 0 ? 0.01 : 0;
  stacked(m, level === 0 ? [rect(0.12, 0.1, 0, 0, -0.1), rect(0.12, 0.1, 0.014, 0, -0.1), rect(0.09, 0.075, 0.026, 0, -0.1)] : [rect(0.12, 0.1, 0, 0, -0.1), rect(0.1, 0.085, 0.024, 0, -0.1)], c);
  if (level < 2) box(m, [-0.045, 0.02, -0.14], [0.045, 0.1, -0.06], c, ['ny', 'py']);
  const [sy, H] = [level === 2 ? 0.02 : 0.085, h];
  const face = (k, y0, y1, z) => [[SX * k, y0, z], [-SX * k, y0, z], [-SX * k, y1, z], [SX * k, y1, z]];
  const F = [face(0.66, sy + 0.05, H - 0.07, zb), face(0.72, sy + 0.04, H - 0.055, zb + 0.09), face(1, sy, H - e, zs - 0.045), face(1, sy, H, zs)];
  const G = level === 2 ? [F[0], F[2], F[3]] : F;
  for (let i = 0; i + 1 < G.length; i++) for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; const [a, b, p, q] = [G[i][k], G[i][j], G[i + 1][j], G[i + 1][k]]; const n = [[0, -1, 0], [-1, 0, 0], [0, 1, 0], [1, 0, 0]][k]; quadN(m, a, b, p, q, n, (v) => c(v, n)); }
  sheet(m, F[0], [0, 0, -1], (p) => scale3(c(p, [0, 0, -1]), 0.8));
  if (level === 0) for (let i = 0; i < 5; i++) box(m, [-0.1, sy + 0.12 + i * 0.028, -Z], [0.1, sy + 0.13 + i * 0.028, zb + 0.004], scale3(dark, 0.9), ['pz']);
  // The bezel and the glass, set in.
  const [bx, by0, by1] = [SX - 0.03, sy + 0.05, H - 0.03];
  const rim = [[SX, sy], [-SX, sy], [-SX, H], [SX, H]];
  const hole = [[bx, by0], [-bx, by0], [-bx, by1], [bx, by1]];
  for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; quadN(m, [...rim[k], zs], [...rim[j], zs], [...hole[j], zs], [...hole[k], zs], [0, 0, 1], (p) => c(p, [0, 0, 1])); if (level === 0) quadN(m, [...hole[k], zs], [...hole[j], zs], [...hole[j], zs - 0.014], [...hole[k], zs - 0.014], [[0, 1, 0], [1, 0, 0], [0, -1, 0], [-1, 0, 0]][k], scale3(hex(look.case), 0.5)); }
  const zg = level === 0 ? zs - 0.014 : zs - 0.001;
  bare(m, () => {
    lit(m, hole.map(([x, y]) => [x, y, zg]), [0, 0, 1], hex(look.screen), 0.35);
    if (level < 2) { const bars = [[0.06, 0.62], [0.17, 0.42], [0.28, 0.75], [0.39, 0.3], [0.58, 0.55], [0.69, 0.68], [0.8, 0.22]]; for (const [y, len] of bars) { const Y = lerp(by1 - 0.022, by0 + 0.02, y); const x0 = bx - 0.028; lit(m, [[x0, Y - 0.006, zg + 0.002], [x0 - len * (2 * bx - 0.056), Y - 0.006, zg + 0.002], [x0 - len * (2 * bx - 0.056), Y + 0.006, zg + 0.002], [x0, Y + 0.006, zg + 0.002]], [0, 0, 1], hex(look.glow), 0.7); } }
  });
  if (level === 0) { box(m, [-bx + 0.0, sy + 0.018, zs - 0.002], [-bx + 0.03, sy + 0.03, zs + 0.004], scale3(dark, 1.2), ['nz']); lit(m, [[-bx + 0.046, sy + 0.02, zs + 0.0015], [-bx + 0.054, sy + 0.02, zs + 0.0015], [-bx + 0.054, sy + 0.028, zs + 0.0015], [-bx + 0.046, sy + 0.028, zs + 0.0015]], [0, 0, 1], hex('#6fd08a'), 0.6); }
  // The keyboard, sloping, its keys in rows; the mouse.
  const [kx, kz0, kz1] = [0.2, 0.07, Z];
  const off = 0.03;
  const K = (x, z, o = 0) => [x + off, 0.012 + 0.018 * ((kz1 - z) / (kz1 - kz0)) + o, z];
  const top = [K(kx, kz1), K(-kx, kz1), K(-kx, kz0), K(kx, kz0)];
  sheet(m, top, [0, 1, 0.1], (p) => c(p, [0, 1, 0]));
  for (const [a, b, n] of [[0, 1, [0, 0, 1]], [1, 2, [-1, 0, 0]], [2, 3, [0, 0, -1]], [3, 0, [1, 0, 0]]]) quadN(m, top[a], top[b], [top[b][0], 0, top[b][2]], [top[a][0], 0, top[a][2]], n, (p) => scale3(hex(look.case), 0.8));
  if (level === 0) for (let row = 0; row < 5; row++) { const n = [13, 13, 12, 11, 5][row]; const z = lerp(kz0 + 0.018, kz1 - 0.012, (row + 0.5) / 5); for (let i = 0; i < n; i++) { const [a, b] = [lerp(-kx + 0.012, kx - 0.012, i / n), lerp(-kx + 0.012, kx - 0.012, (i + 1) / n)]; const wide = row === 4 && i === 2; if (row === 4 && (i === 1 || i === 3)) { /* the long key */ } const q = [K(b - 0.002, z + 0.0105, 0.005), K(a + 0.002, z + 0.0105, 0.005), K(a + 0.002, z - 0.0105, 0.005), K(b - 0.002, z - 0.0105, 0.005)]; sheet(m, q, [0, 1, 0.1], scale3(hex(look.keys), wide ? 1.08 : 1 - 0.05 * ((i + row) % 2))); quadN(m, q[0], q[1], [q[1][0], q[1][1] - 0.005, q[1][2]], [q[0][0], q[0][1] - 0.005, q[0][2]], [0, 0, 1], scale3(hex(look.keys), 0.6)); } }
  else if (level === 1) sheet(m, [K(kx - 0.012, kz1 - 0.012, 0.003), K(-kx + 0.012, kz1 - 0.012, 0.003), K(-kx + 0.012, kz0 + 0.012, 0.003), K(kx - 0.012, kz0 + 0.012, 0.003)], [0, 1, 0.1], hex(look.keys));
  if (level < 2) { box(m, [mx - 0.03, 0, 0.1], [mx + 0.03, 0.022, 0.2], c, ['ny']); if (level === 0) { quadN(m, [mx - 0.001, 0.0226, 0.1], [mx + 0.001, 0.0226, 0.1], [mx + 0.001, 0.0226, 0.14], [mx - 0.001, 0.0226, 0.14], [0, 1, 0], scale3(dark, 0.6)); tube(m, [[mx, 0.012, 0.1], [mx + 0.01, 0.006, 0.0], [-0.14, 0.006, -0.09]], 0.0035, 4, () => dark); } }
  else box(m, [mx - 0.03, 0, 0.12], [mx + 0.03, 0.02, 0.2], c, ['ny']);
  // The mouse lies to one side: the whole is moved so that it stands in the middle of its box.
  for (let i = 0; i < m.P.length; i += 3) m.P[i] += (SX - (0.03 - mx)) / -2;
  return done(m, size, level, g);
}
