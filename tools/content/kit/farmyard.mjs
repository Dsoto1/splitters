// A yard's larger pieces (kit-prop types `camp` and `barrier`, docs/CONTENT_PIPELINE.md, "Kit props"; docs/coordination/2027-01-01-last-old-pieces.md):
// a pile of logs, a hay cart under two hoops, a water wheel and a broad concrete road barrier. Each collides as the old piece it can stand in for does,
// and is drawn round those boxes.
import { noise3 } from '../env/noise.mjs';
import { rng } from '../env/rng.mjs';
import { bare, box, clamp01, groundShade, hex, mix3, quadN, scale3 } from './geom.mjs';
import { spun as turned } from './house.mjs';
import { piece } from './oddments.mjs';
import { concrete } from './roads.mjs';
import { along, sheet, skin, tube as shellTube } from './vessel.mjs';

const TAU = Math.PI * 2;
const fn = (c) => (typeof c === 'function' ? c : () => c);
/** `spun` and `tube` in one colour or a function of the place. */
const spun = (m, o, dir, rows, seg, c, opts) => turned(m, o, dir, rows, seg, fn(c), opts);
const tube = (m, path, r, sides, c, opts) => shellTube(m, path, r, sides, fn(c), opts);
/** Old wood: `tone` 0–1 between its two colours. */
function timber(seed, wood, dark, reach = 0.3) {
  const n = noise3(seed + 5);
  return (k = 1, tone = 0.3) => (p) => scale3(mix3(wood, dark, clamp01(tone + 0.4 * n(p[0] * 6, p[1] * 6, p[2] * 6))), k * groundShade(p[1], reach, 0.75));
}

/**
 * Logs in a pile, three under two, sawn ends to ±z. Settings `g`: `logs` [[x, y, radius] …], `knots` [[which, angle, z, reach] …], `boxes`. `look`:
 * `bark`, `dark` (its cracks), `cut`, `ring`, `moss`.
 */
export const logPileMesh = piece((m, seed, [, , d], g, look, level) => {
  const r = rng(seed);
  const n = noise3(seed + 2);
  const near = level === 0;
  const [bark, dark, cut, ring, moss] = [look.bark, look.dark, look.cut, look.ring, look.moss].map(hex);
  const seg = [16, 9, 6][level];
  const rows = [5, 2, 2][level];
  g.logs.forEach(([x, y, rad], i) => {
    const Z = d / 2 - (i === 0 ? 0 : r.range(0, 0.05));
    const Z0 = -d / 2 + (i === 1 ? 0 : r.range(0, 0.05));
    const shape = Array.from({ length: seg }, (_, k) => 1 - (near ? 0.035 * (k % 2) + 0.02 * r.next() : 0));
    const at = (k, t, q = 1) => { const a = (k / seg) * TAU + 0.2 * i; const f = rad * shape[k] * q * (near ? 1 - 0.018 * (1 + n(t * 3, k * 0.8, i * 7)) : 1); return [x + Math.cos(a) * f, y + Math.sin(a) * f, Z0 + (Z - Z0) * t]; };
    along(m, [0, 0, 1], () => skin(m, Array.from({ length: rows }, (_, j) => Array.from({ length: seg }, (_, k) => at(k, j / (rows - 1))).reverse()), (p, q, b, k) => {
      const crack = near ? 0.5 * (((k ?? 0) % 2) ? 1 : 0) : 0.2;
      const green = 0.55 * clamp01(q[1]) * clamp01(0.2 + 1.2 * n(p[0] * 2, 3, p[2] * 2));
      return scale3(mix3(mix3(bark, dark, clamp01(crack + 0.3 * n(p[0] * 9, p[1] * 9, p[2] * 3))), moss, green), groundShade(p[1], 0.5, 0.66));
    }, { wrap: true }));
    // The sawn ends: bark's edge, pale wood, darker heart, rings.
    for (const [t, s] of [[0, -1], [1, 1]]) {
      const R = (q) => Array.from({ length: seg }, (_, k) => { const p = at(k, t, q); return [p[0], p[1], p[2] + (near && q < 0.95 ? s * 0.004 : 0)]; });
      const k0 = 0.94 + r.jitter(0.08);
      if (!near) { sheet(m, R(1), [0, 0, s], (p) => scale3(mix3(cut, ring, 0.3), k0 * groundShade(p[1], 0.5, 0.8))); continue; }
      const qs = [1, 0.93, 0.66, 0.36];
      const tones = [mix3(bark, dark, 0.5), cut, mix3(cut, ring, 0.45), ring];
      for (let j = 0; j < 3; j++) { const [A, B] = [R(qs[j]), R(qs[j + 1])]; for (let k = 0; k < seg; k++) { const l = (k + 1) % seg; quadN(m, A[k], A[l], B[l], B[k], [0, 0, s], (p) => scale3(mix3(tones[j], tones[j + 1], j ? 0.35 : 0), k0 * (0.95 + 0.08 * n(p[0] * 14, p[1] * 14, i)))); } }
      sheet(m, R(0.36), [0, 0, s], scale3(tones[3], k0));
    }
  });
  // Stubs of boughs.
  for (const [i, a, z, out] of g.knots) {
    const [x, y, rad] = g.logs[i];
    const D = [Math.cos(a), Math.sin(a), 0];
    const k = rad * 0.9;
    spun(m, [x + D[0] * k, y + D[1] * k, z], D, [[0.11, 0], [0.075, (out - k) * 0.6], [0.065, out - k], [0.001, out - k]], [7, 5, 4][level], (p, q, b) => (b > 1 ? mix3(cut, ring, 0.5) : scale3(mix3(bark, dark, 0.3), groundShade(p[1], 0.5, 0.7))), { hard: [2] });
  }
});

/** A spoked wheel about the x axis at [x, y, z]: `r` outside, `t` thick across, `f` deep (felloe), an iron tyre; `out`: the side its hub stands out on. */
function wheel(m, [x, y, z], r, t, f, spokes, level, wood, iron, out) {
  const seg = [20, 12, 8][level];
  const near = level === 0;
  // (The tyre a hair proud of the wood.)
  spun(m, [x, y, z], [1, 0, 0], [[r, -t / 2], [r, t / 2]], seg, iron(1));
  for (const s of [-1, 1]) {
    const R = (q, e) => Array.from({ length: seg }, (_, k) => { const a = (k / seg) * TAU; return [x + s * (t / 2 + e), y + Math.cos(a) * q, z + Math.sin(a) * q]; });
    const [A, B, C] = [R(r, 0), R(r - 0.025, 0), R(r - f, 0)];
    for (let k = 0; k < seg; k++) { const l = (k + 1) % seg; if (near) quadN(m, A[k], A[l], B[l], B[k], [s, 0, 0], iron(1.15)); quadN(m, near ? B[k] : A[k], near ? B[l] : A[l], C[l], C[k], [s, 0, 0], wood(1.05, 0.25)); }
  }
  const inner = Array.from({ length: seg }, (_, k) => { const a = (k / seg) * TAU; return [Math.cos(a) * (r - f), Math.sin(a) * (r - f)]; });
  for (let k = 0; k < seg; k++) { const [a, b] = [inner[k], inner[(k + 1) % seg]]; quadN(m, [x - t / 2, y + a[0], z + a[1]], [x + t / 2, y + a[0], z + a[1]], [x + t / 2, y + b[0], z + b[1]], [x - t / 2, y + b[0], z + b[1]], [0, -a[0] - b[0], -a[1] - b[1]], wood(0.8, 0.4)); }
  for (let i = 0; i < spokes; i++) { const a = ((i + 0.5) / spokes) * TAU; const D = [0, Math.cos(a), Math.sin(a)]; const e = [x, y + D[1] * (r - f + 0.02), z + D[2] * (r - f + 0.02)]; along(m, D, () => tube(m, [[x, y + D[1] * 0.08, z + D[2] * 0.08], e], [[0.045, 0.045], [0.038, 0.034]], near ? 6 : 4, wood(1, 0.3), { up: [1, 0, 0], flat: !near, phase: near ? 0 : Math.PI / 4 })); }
  spun(m, [x, y, z], [out, 0, 0], near ? [[0.09, -0.13], [0.125, -0.1], [0.125, 0.11], [0.09, 0.14], [0.065, 0.143], [0.065, 0.16], [0.001, 0.16]] : [[0.11, -0.13], [0.11, 0.14], [0.001, 0.155]], [10, 6, 4][level], (p, n, b) => (near && b > 2 ? iron(1)(p) : wood(0.95, 0.45)(p)), { hard: near ? [3, 4, 5] : [1] });
}

/**
 * A two-wheeled hay cart, its shafts to −z, two bent hoops over the bed with a pole along each side, loose hay heaped on it. Settings `g`: `bed` [half its
 * width, z0, z1, floor, top of its boards], `wheel` [x, y, z, r], `hoops` [z …], `boxes`. `look`: `wood`, `dark`, `iron`, `hay`, `straw`.
 */
export const hayCartMesh = piece((m, seed, size, g, look, level) => {
  const near = level === 0;
  const r = rng(seed);
  const n = noise3(seed + 9);
  const W = timber(seed, hex(look.wood), hex(look.dark), 0.5);
  const ironC = hex(look.iron);
  const I = (k) => (p) => scale3(ironC, k * (0.9 + 0.2 * n(p[0] * 8, p[1] * 8, p[2] * 8)) * groundShade(p[1], 0.5, 0.75));
  const [bx, z0, z1, y0, y1] = g.bed;
  const X = size[0] / 2;
  const Z = size[2] / 2;
  // The floor boards, the frame under them, a cross beam at each end.
  const boards = [6, 1, 1][level];
  for (let i = 0; i < boards; i++) { const [a, b] = [-bx + (2 * bx * i) / boards, -bx + (2 * bx * (i + 1)) / boards - (near ? 0.008 : 0)]; const k = near ? 1 + r.jitter(0.12) : 1; along(m, [0, 0, 1], () => box(m, [a, y1 - 0.06, z0], [b, y1, z1], W(k, 0.25 + r.jitter(0.15)))); }
  along(m, [1, 0, 0], () => { for (const z of [z0 + 0.03, z1 - 0.17]) box(m, [-bx + 0.02, y0, z], [bx - 0.02, y1 - 0.055, z + 0.14], W(0.9, 0.45), ['py']); });
  // The shafts run on under the bed as its beams, bent up a little at their ends, a leg and a bar before it.
  for (const s of [-1, 1]) {
    const q = [[s * 0.6, y0 - 0.01, z1 - 0.08], [s * 0.6, y0 - 0.01, z0], [s * 0.6, y0 - 0.07, -1.45], [s * 0.57, y0 - 0.04, -Z + 0.001]];
    along(m, [0, 0, 1], () => tube(m, near ? q : [q[0], q[1], q[3]], near ? [[0.075, 0.085], [0.075, 0.085], [0.062, 0.07], [0.045, 0.05]] : 0.085, [8, 4, 4][level], W(1, 0.35), { caps: true, flat: !near, phase: near ? Math.PI / 8 : Math.PI / 4 }));
    along(m, [0, 1, 0], () => tube(m, [[s * 0.6, 0, -1.28], [s * 0.6, y0 - 0.04, -1.3]], [near ? 0.032 : 0.05, near ? 0.045 : 0.05], [6, 4, 3][level], W(0.9, 0.5), { caps: near }));
  }
  along(m, [1, 0, 0], () => box(m, [-0.62, y0 - 0.1, -1.37], [0.62, y0 - 0.03, -1.24], W(1.05, 0.3)));
  // Axle and wheels.
  const [wx, wy, wz, wr] = g.wheel;
  along(m, [1, 0, 0], () => box(m, [-wx, wy - 0.06, wz - 0.07], [wx, wy + 0.06, wz + 0.07], W(0.8, 0.55)));
  for (const s of [-1, 1]) { box(m, [s * 0.6 - 0.07, wy, wz - 0.12], [s * 0.6 + 0.07, y0, wz + 0.12], W(0.85, 0.5), ['py']); wheel(m, [s * wx, wy, wz], wr, g.wheel[4], 0.13, [10, 8, 4][level], level, W, I, s); }
  // The sides: two rails on four stakes a side.
  for (const s of [-1, 1]) {
    for (const y of [0.985, 1.22]) along(m, [0, 0, 1], () => box(m, [s * (bx - 0.055) - 0.025, y - 0.065, z0 + 0.04], [s * (bx - 0.055) + 0.025, y + 0.065, z1 - 0.04], W(1 + r.jitter(0.08), 0.3)));
    if (near) for (const z of [-0.35, 0.3, 0.95]) along(m, [0, 1, 0], () => box(m, [s * (bx - 0.11) - 0.025, y1 - 0.01, z - 0.035], [s * (bx - 0.11) + 0.025, 1.32, z + 0.035], W(0.95, 0.4)));
  }
  // The hoops: bent ash, iron-shod at the floor, a pole lashed along each shoulder.
  const arc = [6, 4, 3][level];
  for (const z of g.hoops) {
    const q = [[-bx + 0.1, y1, z], [-bx + 0.1, 1.55, z]];
    for (let i = 1; i < arc * 2; i++) { const a = Math.PI - (i / (arc * 2)) * Math.PI; q.push([Math.cos(a) * (bx - 0.1), 1.55 + Math.sin(a) ** 0.8 * (size[1] - 1.55 - 0.085), z]); }
    q.push([bx - 0.1, 1.55, z], [bx - 0.1, y1, z]);
    tube(m, q, q.map(([x, y]) => [0.085, 0.06 + 0.05 * clamp01((2 - y) / 0.3) * clamp01((Math.abs(x) - 0.4) / 0.2)]), [6, 4, 4][level], W(1.05, 0.25), { up: [0, 0, 1], flat: true, phase: level ? Math.PI / 4 : 0 });
    if (near) for (const s of [-1, 1]) box(m, [s * (bx - 0.1) - 0.082, y1 + 0.001, z - 0.122], [s * (bx - 0.1) + 0.082, y1 + 0.1, z + 0.122], I(1), ['ny']);
  }
  for (const s of [-1, 1]) {
    along(m, [0, 0, 1], () => tube(m, [[s * 0.63, 1.9, z0 - 0.035], [s * 0.63, 1.9, Z]], [0.088, 0.082], [7, 4, 4][level], W(1, 0.35), { caps: true, phase: level ? Math.PI / 4 : 0 }));
    if (near) for (const z of g.hoops) bare(m, () => tube(m, [[s * 0.63, 1.9, z - 0.05], [s * 0.63, 1.9, z + 0.05]], 0.1, 7, (p) => scale3(hex(look.straw), 0.8)));
  }
  // The hay: a heap with a broken outline, straws standing out of it.
  const [hay, straw] = [hex(look.hay), hex(look.straw)];
  const seg = [18, 10, 7][level];
  const H = [[1, 0], [1.01, 0.2], [0.88, 0.47], [0.62, 0.76], [0.32, 0.94]].filter((_, i) => level === 0 || i % 2 === 0);
  // (Tufts: the columns stand in and out by turns, the hollows darker, the grain running down the heap.)
  const hz = (i, k) => 1 + (near ? 0.07 * n(i * 3.1, k * 1.7, 4) + (i < 4 ? ((k + i) % 2 ? 0.04 : -0.035) : 0) : 0.02 * n(i * 3.1, k * 1.7, 4));
  const top = 1.94;
  const at = (k, [q, y], i) => { const a = (k / seg) * TAU; const [c, s] = [Math.cos(a), Math.sin(a)]; const e = (v, p) => Math.sign(v) * Math.abs(v) ** p; return [0.65 * q * hz(i, k) * e(c, 0.75), y1 - 0.02 + (top - y1) * y * (1 + (i ? 0.05 * n(k, i, 9) : 0)), 0.38 + 1.07 * q * hz(i, k) * e(s, 0.75)]; };
  const tone = (p, k = 1) => scale3(mix3(hay, straw, clamp01(0.45 + 0.7 * n(p[0] * 11, p[1] * 16, p[2] * 11))), k * (0.72 + 0.28 * clamp01((p[1] - y1) / 0.6)));
  const from = m.vertexCount;
  along(m, [0, 1, 0], () => {
    const P = H.map((h, i) => Array.from({ length: seg }, (_, k) => at(k, h, i)));
    skin(m, P, (p, q, b, k) => tone(p, near ? (((k ?? 0) + b) % 2 ? 1.12 : 0.74) : 0.93), { wrap: true });
    const last = P[P.length - 1]; const mid = [0.02, top + 0.005, 0.36];
    for (let k = 0; k < seg; k++) { const [a, b] = [last[k], last[(k + 1) % seg]]; sheet(m, [a, b, mid], [0, 1, 0], (p) => tone(p, 1.05)); }
  });
  // (The grain drawn close together across the stalks: straw, not boards.)
  for (let v = from; v < m.vertexCount; v++) { const q = m.laid?.get(v); if (q) m.laid.set(v, [q[0] * 1.7 + q[1] * 0.6, q[1] * 5]); }
  bare(m, () => {
    if (near) for (let i = 0; i < 32; i++) {
      const k = r.int ? r.int(0, seg - 1) : Math.floor(r.next() * seg); const h = Math.floor(r.next() * 4); const p = at(k, H[h], h);
      const o = [p[0] * 0.5, 0.25 + h * 0.3, (p[2] - 0.38) * 0.5]; const L = Math.hypot(...o); const w = r.range(0.1, 0.22);
      const e = p.map((v, j) => v + (o[j] / L) * w * 0.6 + r.jitter(0.07)); const b = [r.jitter(0.02), 0.012, r.jitter(0.02)];
      for (const s of [-1, 1]) sheet(m, [p.map((v, j) => v - b[j]), p.map((v, j) => v + b[j]), e], [s * 0.6, 0.5, s * 0.6], scale3(straw, 1.1));
    }
  });
});

/**
 * A water wheel standing free, its axle along x: two rings of felloes, floats between them, eight pairs of spokes. Settings `g`: `ring` [inner, outer
 * radius], `x` [inner, outer face of a ring], `floats` [how many, inner, outer radius], `spoke` (half its width), `axle` radius, `boxes`. `look`: `wood`,
 * `dark`, `wet`, `iron`.
 */
export const waterWheelMesh = piece((m, seed, size, g, look, level) => {
  const near = level === 0;
  const r = rng(seed);
  const n = noise3(seed + 9);
  const [wood, dark, wet, ironC] = [look.wood, look.dark, look.wet, look.iron].map(hex);
  const C = size[1] / 2;
  // Wet and green towards the rim that runs in the water.
  const W = (k = 1, tone = 0.3) => (p) => { const q = Math.hypot(p[1] - C, p[2]) / C; return scale3(mix3(mix3(wood, dark, clamp01(tone + 0.4 * n(p[0] * 4, p[1] * 4, p[2] * 4))), wet, 0.65 * clamp01((q - 0.62) * 2.4 + 0.5 * n(p[0] * 2, p[1] * 2, p[2] * 2))), k * groundShade(p[1], 0.8, 0.75)); };
  const I = (p) => scale3(ironC, 0.9 + 0.25 * n(p[0] * 7, p[1] * 7, p[2] * 7));
  const N = g.floats[0];
  const seg = [N * 2, N, N / 2][level];
  const pt = (a, q, x) => [x, C + Math.cos(a) * q, Math.sin(a) * q];
  const [q0, q1] = g.ring;
  const [x0, x1] = g.x;
  for (const s of [-1, 1]) for (let i = 0; i < seg; i++) {
    const [a, b] = [(i / seg) * TAU, ((i + 1) / seg) * TAU];
    const k = near ? 1 + (Math.floor(i / 2) % 2 ? 0.05 : -0.05) + r.jitter(0.05) : 1;
    const mid = (a + b) / 2;
    const c = W(k, 0.3);
    const way = [0, -Math.sin(mid), Math.cos(mid)];
    along(m, way, () => {
      for (const [x, d] of [[x0, -1], [x1, 1]]) quadN(m, pt(a, q0, s * x), pt(b, q0, s * x), pt(b, q1, s * x), pt(a, q1, s * x), [s * d, 0, 0], c);
      for (const [q, d] of [[q0, -1], [q1, 1]]) quadN(m, pt(a, q, s * x0), pt(b, q, s * x0), pt(b, q, s * x1), pt(a, q, s * x1), [0, Math.cos(mid) * d, Math.sin(mid) * d], W(k * (d > 0 ? 1.08 : 0.8), 0.4));
    });
    // An iron plate with two bolts over every other joint.
    if (near && i % 4 === 0) { const e = (da, q) => pt(a + da / q, q, s * (x1 + 0.012)); const qa = (q0 + q1) / 2; sheet(m, [e(-0.2, qa - 0.07), e(0.2, qa - 0.07), e(0.2, qa + 0.07), e(-0.2, qa + 0.07)], [s, 0, 0], I); for (const u of [-0.13, 0.13]) spun(m, e(u, qa), [s, 0, 0], [[0.03, 0], [0.022, 0.018], [0.001, 0.02]], 5, (p) => scale3(I(p), 1.2), { hard: [1] }); }
  }
  // A radial board: from radius p to q at angle a, x from u to v, `t` half its thickness.
  const board = (a, p, q, u, v, t, c, skip = []) => {
    const [T, D] = [[0, -Math.sin(a), Math.cos(a)], [0, Math.cos(a), Math.sin(a)]];
    const P = (x, l, e) => [x, C + D[1] * l + T[1] * e, D[2] * l + T[2] * e];
    for (const e of [-1, 1]) quadN(m, P(u, p, e * t), P(v, p, e * t), P(v, q, e * t), P(u, q, e * t), scale3(T, e), c);
    if (!skip.includes('x')) for (const [x, e] of [[u, -1], [v, 1]]) quadN(m, P(x, p, -t), P(x, p, t), P(x, q, t), P(x, q, -t), [e, 0, 0], c);
    if (!skip.includes('q')) quadN(m, P(u, q, -t), P(v, q, -t), P(v, q, t), P(u, q, t), D, c);
    if (!skip.includes('p')) quadN(m, P(u, p, -t), P(v, p, -t), P(v, p, t), P(u, p, t), scale3(D, -1), c);
  };
  for (let i = 0; i < (level === 2 ? N / 2 : N); i++) {
    const a = (i / (level === 2 ? N / 2 : N)) * TAU;
    along(m, [1, 0, 0], () => {
      if (near) { const h = (g.floats[1] + g.floats[2]) / 2; board(a, g.floats[1], h - 0.006, -x0 - 0.02, x0 + 0.02, 0.035, W(1 + r.jitter(0.12), 0.35), ['x']); board(a, h + 0.006, g.floats[2], -x1 + 0.03, x1 - 0.03, 0.035, W(1 + r.jitter(0.12), 0.4)); } else board(a, g.floats[1], g.floats[2], -x0 - 0.02, x0 + 0.02, 0.04, W(1, 0.38), ['x', ...(level === 2 ? ['p'] : [])]);
    });
  }
  const spokes = 8;
  const sx = [x0 + 0.03, x1 - 0.06];
  for (const s of [-1, 1]) for (let i = 0; i < spokes; i++) { const a = (i / spokes) * TAU; along(m, [0, Math.cos(a), Math.sin(a)], () => board(a, g.axle * 0.8, q0 + 0.03, Math.min(s * sx[0], s * sx[1]), Math.max(s * sx[0], s * sx[1]), g.spoke, W(1 + r.jitter(0.1), 0.3), ['p', 'q'])); }
  // The axle: eight-sided oak with iron hoops, a gudgeon at each end.
  const X = size[0] / 2;
  const ak = g.axle;
  const face = near ? 8 : 6;
  along(m, [1, 0, 0], () => spun(m, [0, C, 0], [1, 0, 0], [[0.001, -X + 0.09], [ak, -X + 0.09], [ak, X - 0.09], [0.001, X - 0.09]], face, W(0.95, 0.45), { hard: [1, 2], phase: Math.PI / 8 }));
  for (const s of [-1, 1]) { spun(m, [0, C, 0], [s, 0, 0], near ? [[0.13, X - 0.1], [0.13, X - 0.012], [0.118, X], [0.001, X]] : [[0.13, X - 0.1], [0.13, X], [0.001, X]], [10, 6, 4][level], I, { hard: near ? [1, 2] : [1] }); if (near) for (const x of [X - 0.22, x0 - 0.14]) spun(m, [0, C, 0], [s, 0, 0], [[ak - 0.02, x - 0.045], [ak + 0.02, x - 0.045], [ak + 0.02, x + 0.045], [ak - 0.02, x + 0.045]], 8, I, { hard: [1, 2], phase: Math.PI / 8 }); }
});

/**
 * A broad cast barrier along z: a stepped foot, a narrower wall over it, a reflecting band let into each face. Settings `g`: `side` [[half width, height] …]
 * from the ground up, `band` [y0, y1], `boxes`. `look`: `stone`, `band`, `dark`, `steel`.
 */
export const roadBlockMesh = piece((m, seed, [, h, d], g, look, level) => {
  const near = level === 0;
  const c = concrete(seed, look.stone);
  const [band, dark, steel] = [look.band, look.dark, look.steel].map(hex);
  const Z = d / 2;
  const e = near ? 0.03 : 0;
  const line = near ? g.side : g.side.filter((_, i) => g.keep.includes(i));
  // (`k`: how far its ends are drawn in, their long edges broken.)
  const row = ([x, y], s, k) => [s * (x - k), y, 0];
  for (const s of [-1, 1]) for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]];
    const nn = [s * (b[1] - a[1]), a[0] - b[0], 0];
    quadN(m, [s * a[0], a[1], -Z + e], [s * a[0], a[1], Z - e], [s * b[0], b[1], Z - e], [s * b[0], b[1], -Z + e], nn, c(nn[1] > 0.1 ? 1.08 : 1));
    if (near) for (const q of [-1, 1]) { const [A, B] = [row(a, s, e), row(b, s, e)]; quadN(m, [s * a[0], a[1], q * (Z - e)], [A[0], a[1], q * Z], [B[0], b[1], q * Z], [s * b[0], b[1], q * (Z - e)], [s, 0.2, q], c(1.06)); }
  }
  const top = line[line.length - 1];
  const h1 = top[1];
  quadN(m, [-top[0], h1, -Z + e], [top[0], h1, -Z + e], [top[0], h1, Z - e], [-top[0], h1, Z - e], [0, 1, 0], c(1.1));
  for (const q of [-1, 1]) {
    for (let i = 0; i + 1 < line.length; i++) { const [a, b] = [line[i], line[i + 1]]; quadN(m, [-a[0] + e, a[1], q * Z], [a[0] - e, a[1], q * Z], [b[0] - e, b[1], q * Z], [-b[0] + e, b[1], q * Z], [0, 0, q], c(0.94)); }
    if (near) quadN(m, [-top[0], h1, q * (Z - e)], [top[0], h1, q * (Z - e)], [top[0] - e, h1 - 0.001, q * Z], [-top[0] + e, h1 - 0.001, q * Z], [0, 1, q], c(1.1));
  }
  // The band: a dark groove with the reflecting strip in it, in lengths.
  const xAt = (y) => { const i = line.findIndex((q, k) => k + 1 < line.length && y >= q[1] && y <= line[k + 1][1]); const [a, b] = [line[i], line[i + 1]]; return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]); };
  if (level === 2) return;
  const [y0, y1] = g.band;
  const strip = (s, a, b, lo, hi, o, col) => quadN(m, [s * (xAt(lo) + o), lo, a], [s * (xAt(lo) + o), lo, b], [s * (xAt(hi) + o), hi, b], [s * (xAt(hi) + o), hi, a], [s, 0.05, 0], col);
  for (const s of [-1, 1]) {
    if (near) strip(s, -Z + 0.06, Z - 0.06, y0 - 0.018, y1 + 0.018, 0.004, scale3(dark, 1));
    const k = near ? 6 : 1;
    const run = 2 * (Z - 0.075);
    for (let i = 0; i < k; i++) strip(s, -Z + 0.075 + (run * i) / k, -Z + 0.075 + (run * (i + 1)) / k - (near ? 0.02 : 0), y0, y1, near ? 0.01 : 0.008, (p) => scale3(band, 0.92 + 0.16 * (i % 2)));
  }
  if (!near) return;
  // Slots for a fork lift, steel loops to lift it by, a tongue at one end and its groove at the other.
  for (const s of [-1, 1]) for (const z of [-0.42, 0.42]) { const x = s * (line[0][0] + 0.004); sheet(m, [[x, 0.004, z - 0.15], [x, 0.004, z + 0.15], [x, 0.1, z + 0.13], [x, 0.1, z - 0.13]], [s, 0, 0], scale3(dark, 0.7)); }
  for (const z of [-0.6, 0.6]) { spun(m, [0, h1, z], [0, 1, 0], [[0.085, 0], [0.085, 0.0035], [0.001, 0.0035]], 8, scale3(dark, 1.1), { hard: [1] }); tube(m, [[0, h1 - 0.02, z - 0.05], [0, h - 0.011, z - 0.035], [0, h - 0.011, z + 0.035], [0, h1 - 0.02, z + 0.05]], 0.011, 5, steel); }
  for (const q of [-1, 1]) sheet(m, [[-0.07, 0.12, q * (Z + 0.0035)], [0.07, 0.12, q * (Z + 0.0035)], [0.07, 0.95, q * (Z + 0.0035)], [-0.07, 0.95, q * (Z + 0.0035)]], [0, 0, q], (p) => scale3(c(0.5)(p), 0.8));
});
