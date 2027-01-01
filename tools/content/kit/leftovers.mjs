// The last few small things only old maps still take from the old packs (docs/CONTENT_PIPELINE.md, "Kit props";
// docs/coordination/2027-01-01-last-old-pieces.md): floor spikes, a raft, a wide stair, four painted floor marks, a jump pad and a bear trap. Kept plain.
// The stair's steps are its collision boxes, drawn. The marks are shapes, no lettering.
import { noise3 } from '../env/noise.mjs';
import { rng } from '../env/rng.mjs';
import { box, clamp01, groundShade, hex, mix3, quadN, scale3 } from './geom.mjs';
import { spun as turned } from './house.mjs';
import { paint, piece } from './oddments.mjs';
import { sheet, skin, tube as shellTube } from './vessel.mjs';

const TAU = Math.PI * 2;
const fn = (c) => (typeof c === 'function' ? c : () => c);
const spun = (m, o, dir, rows, seg, c, opts) => turned(m, o, dir, rows, seg, fn(c), opts);
const tube = (m, path, r, sides, c, opts) => shellTube(m, path, r, sides, fn(c), opts);

/** Iron spikes in rows on a low plate. Settings `g`: `rows` [near, middle, far]. `look`: `iron`, `tip`, `plate`. */
export const floorSpikesMesh = piece((m, seed, [w, h, d], g, look, level) => {
  const r = rng(seed);
  const [iron, tip] = [hex(look.iron), hex(look.tip)];
  const c = paint(seed, hex(look.plate), { rust: 0.5 });
  const [X, Z] = [w / 2, d / 2];
  box(m, [-X, 0, -Z], [X, 0.022, Z], c, ['ny']);
  const N = g.rows[level];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const at = (k) => -1 + (2 * (k + 0.5)) / N;
    const [x, z] = [at(i) * (X - 0.01) + r.jitter(0.008), at(j) * (Z - 0.01) + r.jitter(0.008)];
    const top = i === 0 && j === 0 ? h : h * r.range(0.9, 0.995);
    spun(m, [x, 0.021, z], [0, 1, 0], level === 0 ? [[0.021, 0], [0.016, h * 0.3], [0.0008, top - 0.021]] : [[level === 1 ? 0.021 : 0.026, 0], [0.0008, top - 0.021]], [6, 4, 3][level], (p) => mix3(iron, tip, clamp01(p[1] / h) ** 2));
  }
});

/**
 * A raft of rubber: a round tube bent up at both ends, a floor, two thwarts, a rope along its sides. Settings `g`: `tube` (its radius), `boxes`. `look`:
 * `rubber`, `strake`, `floor`, `rope`.
 */
export const raftMesh = piece((m, seed, [w, h, d], g, look, level) => {
  const near = level === 0;
  const [C, S, F] = [paint(seed, hex(look.rubber), { reach: 0.2 }), hex(look.strake), paint(seed + 1, hex(look.floor))];
  const q = g.tube;
  const [X, Z] = [w / 2 - q, d / 2 - q];
  const K = [28, 16, 10][level];
  const e = (v, p) => Math.sign(v) * Math.abs(v) ** p;
  const rise = (z) => (h - 2 * q) * clamp01((Math.abs(z) / Z - 0.42) / 0.58) ** 1.6;
  const at = (i) => { const a = (i / K) * TAU; const z = Z * e(Math.sin(a), 0.7); return [X * e(Math.cos(a), 0.55), q + rise(z), z]; };
  const path = Array.from({ length: K }, (_, i) => at(i));
  tube(m, path, q, [10, 7, 5][level], (p, n) => scale3(C(p), 0.9 + 0.15 * clamp01(n[1])), { closed: true });
  // A dark strake round its outside.
  if (level < 2) for (let i = 0; i < K; i++) {
    const out = (k) => { const [a, b] = [at((k + K - 1) % K), at((k + 1) % K)]; const [x, z] = [b[2] - a[2], a[0] - b[0]]; const l = Math.hypot(x, z); return [x / l, z / l]; };
    const P = (k, y) => { const [p, o] = [at(k % K), out(k % K)]; return [p[0] + o[0] * (q + 0.002), p[1] + y, p[2] + o[1] * (q + 0.002)]; };
    const n = out(i);
    quadN(m, P(i, -0.022), P(i + 1, -0.022), P(i + 1, 0.022), P(i, 0.022), [n[0], 0, n[1]], S);
  }
  // The floor, in strips that follow the tube's rise, and its underside.
  const rows = [8, 4, 2][level];
  for (let i = 0; i < rows; i++) {
    const zs = [-Z + (2 * Z * i) / rows, -Z + (2 * Z * (i + 1)) / rows];
    const half = (z) => X * Math.max(0.3, (1 - Math.abs(z / Z) ** (2 / 0.7)) ** (0.55 / 2));
    const P = (s, z, y) => [s * half(z), y + rise(z), z];
    for (const [y, n] of [[q * 0.75, 1], [q * 0.5, -1]]) quadN(m, P(-1, zs[0], y), P(1, zs[0], y), P(1, zs[1], y), P(-1, zs[1], y), [0, n, 0], (p) => scale3(F(p), n > 0 ? 0.95 + 0.08 * (i % 2) : 0.6));
  }
  for (const z of [-0.5, 0.5]) tube(m, [[-X, q * 1.35, z], [X, q * 1.35, z]], q * 0.72, [9, 6, 4][level], (p, n) => scale3(C(p), 0.85 + 0.15 * clamp01(n[1])));
  if (!near) return;
  for (const s of [-1, 1]) {
    // The rope in its bights, a patch where each is held, a dark pad between.
    for (let i = 0; i < 4; i++) { const z = (k) => -0.72 + (i + k) * 0.36; tube(m, [0, 0.25, 0.5, 0.75, 1].map((k) => [s * (X + q * 0.94), q * 1.45 - Math.sin(k * Math.PI) * 0.05 + rise(z(k)), z(k)]), 0.009, 4, hex(look.rope)); }
    for (let i = 0; i < 5; i++) { const z = -0.72 + i * 0.36; spun(m, [s * (X + q * 0.9), q * 1.42 + rise(z), z], [s, 0.45, 0], [[0.034, -0.008], [0.026, 0.008], [0.001, 0.01]], 7, S); }
  }
});

/**
 * A wide stair of steel: each step's riser and tread just where its box ends, a grip strip and a nosing on each, closed sides with a stringer. Settings `g`:
 * `boxes` (the steps). `look`: `tread`, `riser`, `side`, `grip`, `edge`.
 */
export const wideStairMesh = piece((m, seed, [w, h, d], g, look, level) => {
  const near = level === 0;
  const C = Object.fromEntries(['tread', 'riser', 'side', 'grip', 'edge'].map((k, i) => [k, paint(seed + i, hex(look[k]), { rust: 0.12 })]));
  const [X, Z] = [w / 2, d / 2];
  const B = g.boxes;
  B.forEach((b, i) => {
    const [z0, z1, y0, y1] = [b[2], i + 1 < B.length ? B[i + 1][2] : Z, i ? B[i - 1][4] : 0, b[4]];
    const tz = z1 - z0;
    quadN(m, [-X, y0, z0], [X, y0, z0], [X, y1, z0], [-X, y1, z0], [0, 0, -1], (p) => scale3(C.riser(p), near ? 0.8 + 0.3 * ((p[1] - y0) / (y1 - y0)) : 0.9));
    if (near) {
      // The tread in three: a bright nosing, the plate, the grip strip let into it.
      quadN(m, [-X, y1, z0], [X, y1, z0], [X, y1, z0 + 0.04], [-X, y1, z0 + 0.04], [0, 1, 0], C.edge);
      quadN(m, [-X, y1, z0 + 0.04], [X, y1, z0 + 0.04], [X, y1, z0 + 0.07], [-X, y1, z0 + 0.07], [0, 1, 0], C.tread);
      quadN(m, [-X, y1, z0 + 0.07], [X, y1, z0 + 0.07], [X, y1, z0 + 0.17], [-X, y1, z0 + 0.17], [0, 1, 0], C.grip);
      quadN(m, [-X, y1, z0 + 0.17], [X, y1, z0 + 0.17], [X, y1, z1], [-X, y1, z1], [0, 1, 0], C.tread);
      for (const s of [-1, 0, 1]) box(m, [s * (X * 0.64) - 0.5, y0 + 0.05, z0 - 0.0035], [s * (X * 0.64) + 0.5, y1 - 0.05, z0 + 0.01], (p) => scale3(C.riser(p), 1.12), ['pz']);
    } else if (level === 2) quadN(m, [-X, y1, z0], [X, y1, z0], [X, y1, z1], [-X, y1, z1], [0, 1, 0], (p) => mix3(C.tread(p), C.grip(p), 0.3));
    else { quadN(m, [-X, y1, z0], [X, y1, z0], [X, y1, z0 + tz * 0.35], [-X, y1, z0 + tz * 0.35], [0, 1, 0], (p) => mix3(C.edge(p), C.grip(p), 0.6)); quadN(m, [-X, y1, z0 + tz * 0.35], [X, y1, z0 + tz * 0.35], [X, y1, z1], [-X, y1, z1], [0, 1, 0], C.tread); }
    for (const s of [-1, 1]) quadN(m, [s * X, 0, z0], [s * X, 0, z1], [s * X, y1, z1], [s * X, y1, z0], [s, 0, 0], C.side);
    // The stringer's edge, a lighter band that climbs with the steps.
    if (near) for (const s of [-1, 1]) { const o = s * (X + 0.0035); quadN(m, [o, y1 - 0.06, z0 + 0.004], [o, y1 - 0.06, z1 - 0.004], [o, y1 - 0.004, z1 - 0.004], [o, y1 - 0.004, z0 + 0.004], [s, 0, 0], C.edge); }
  });
  quadN(m, [-X, 0, Z], [X, 0, Z], [X, h, Z], [-X, h, Z], [0, 0, 1], C.side);
});

/**
 * A mark painted on a thin floor plate. Settings `g`: `shape` ('warning' | 'emblem' | 'cross' | 'dashes'). `look`: `plate`, `paint`.
 */
export const floorMarkMesh = piece((m, seed, [w, h, d], g, look) => {
  const n = noise3(seed);
  const [plate, white] = [hex(look.plate), hex(look.paint)];
  // (Scuffed: the paint thins where feet go.)
  const P = (p) => scale3(mix3(white, plate, 0.28 * clamp01(0.2 + n(p[0] * 9, 1, p[2] * 9))), 1);
  const [X, Z] = [w / 2, d / 2];
  const c = 0.06 * Math.min(w, d);
  const y = h * 0.55;
  const O = [[X - c, Z], [c - X, Z], [-X, Z - c], [-X, c - Z], [c - X, -Z], [X - c, -Z], [X, c - Z], [X, Z - c]];
  sheet(m, O.map(([x, z]) => [x, y, z]), [0, 1, 0], (p) => scale3(plate, 0.95 + 0.15 * n(p[0] * 5, 2, p[2] * 5)));
  O.forEach((a, i) => { const b = O[(i + 1) % 8]; quadN(m, [a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], y, b[1]], [a[0], y, a[1]], [(a[0] + b[0]) / X, 0, (a[1] + b[1]) / Z], scale3(plate, 0.8)); });
  // A flat shape of the paint, corners in [-1, 1] of the plate; −z is its top.
  const shape = (pts) => sheet(m, pts.map(([x, z]) => [x * X, h, z * Z]), [0, 1, 0], P);
  const ring = (A, B) => A.forEach((a, i) => { const j = (i + 1) % A.length; shape([a, A[j], B[j], B[i]]); });
  if (g.shape === 'warning') {
    ring([[-0.12, -0.82], [0.12, -0.82], [0.82, 0.62], [0.7, 0.8], [-0.7, 0.8], [-0.82, 0.62]], [[-0.04, -0.58], [0.04, -0.58], [0.58, 0.54], [0.54, 0.58], [-0.54, 0.58], [-0.58, 0.54]]);
    shape([[-0.085, -0.25], [0.085, -0.25], [0.05, 0.22], [-0.05, 0.22]]);
    shape([[-0.075, 0.32], [0.075, 0.32], [0.075, 0.46], [-0.075, 0.46]]);
  } else if (g.shape === 'emblem') {
    // A peak over two waves in a ring: ours, nobody's sign.
    const k = (q) => Array.from({ length: 20 }, (_, i) => [Math.cos((i / 20) * TAU) * q * (Z / X), Math.sin((i / 20) * TAU) * q]);
    ring(k(0.9), k(0.79));
    const s = Z / X;
    shape([[-0.42 * s, 0.1], [0, -0.58], [0, -0.28], [-0.2 * s, 0.1]]); shape([[0.42 * s, 0.1], [0, -0.58], [0, -0.28], [0.2 * s, 0.1]]);
    for (const [z, u] of [[0.24, 0.52], [0.44, 0.4]]) { shape([[-u * s, z], [0, z + 0.06], [0, z + 0.16], [-u * s, z + 0.1]]); shape([[u * s, z], [0, z + 0.06], [0, z + 0.16], [u * s, z + 0.1]]); }
    for (const e of [-1, 1]) { shape([[e * 0.94, -0.06], [e * 0.94, 0.06], [e * 0.66, 0.06], [e * 0.66, -0.06]]); shape([[e * 0.94, -0.3], [e * 0.94, -0.22], [e * 0.72, -0.22], [e * 0.72, -0.3]]); shape([[e * 0.94, 0.22], [e * 0.94, 0.3], [e * 0.72, 0.3], [e * 0.72, 0.22]]); }
  } else if (g.shape === 'cross') {
    const [a, b] = [0.78, 0.2];
    shape([[-a, -a + b], [-a + b, -a], [0, -b], [-b, 0]]); shape([[a, -a + b], [a - b, -a], [0, -b], [b, 0]]); shape([[-a, a - b], [-a + b, a], [0, b], [-b, 0]]); shape([[a, a - b], [a - b, a], [0, b], [b, 0]]); shape([[-b, 0], [0, -b], [b, 0], [0, b]]);
  } else for (let i = 0; i < 6; i++) { const x = -0.86 + i * 0.3; shape([[x, 0.62], [x + 0.13, 0.62], [x + 0.25, -0.62], [x + 0.12, -0.62]]); }
});

/** A jump pad: a padded top on a coil over a round foot. `look`: `pad`, `steel`, `foot`, `band`. */
export const jumpPadMesh = piece((m, seed, [w, h], g, look, level) => {
  const near = level === 0;
  const R = w / 2;
  const [A, S, F] = [paint(seed, hex(look.pad)), paint(seed + 1, hex(look.steel)), paint(seed + 2, hex(look.foot), { rust: 0.2 })];
  const seg = [20, 10, 7][level];
  spun(m, [0, 0, 0], [0, 1, 0], near ? [[R * 0.82, 0], [R * 0.84, 0.02], [R * 0.84, 0.07], [R * 0.7, 0.11], [R * 0.45, 0.125], [0.001, 0.125]] : [[R * 0.84, 0], [R * 0.84, 0.07], [R * 0.5, 0.125], [0.001, 0.125]], seg, F, { hard: near ? [1, 2] : [1] });
  const turns = 3;
  const k = [30, 15, 0][level];
  if (k) tube(m, Array.from({ length: k + 1 }, (_, i) => { const a = (i / k) * turns * TAU; return [Math.cos(a) * R * 0.55, 0.13 + (i / k) * 0.17, Math.sin(a) * R * 0.55]; }), near ? 0.022 : 0.026, near ? 5 : 3, S);
  spun(m, [0, 0.1, 0], [0, 1, 0], [[R * (level === 2 ? 0.55 : 0.3), 0], [R * (level === 2 ? 0.55 : 0.3), 0.22]], near ? 10 : 6, (p) => scale3(S(p), 0.7));
  spun(m, [0, 0, 0], [0, 1, 0], near ? [[0.001, 0.305], [R * 0.86, 0.305], [R * 0.97, 0.33], [R, 0.37], [R, 0.42], [R * 0.95, 0.465], [R * 0.84, 0.488], [R * 0.5, h], [0.001, h]] : [[0.001, 0.305], [R * 0.9, 0.305], [R, 0.36], [R * 0.98, 0.45], [R * 0.82, 0.49], [0.001, h]], seg, (p, n, b) => { const q = Math.hypot(p[0], p[2]) / R; return b < 2 ? F(p) : near && p[1] > 0.48 && q > 0.35 && q < 0.6 ? scale3(hex(look.band), 0.95) : scale3(A(p), 0.9 + 0.12 * clamp01(n[1])); }, { hard: [1] });
  if (near) spun(m, [0, h - 0.004, 0], [0, 1, 0], [[R * 0.16, 0], [R * 0.13, 0.004], [0.001, 0.004]], 12, hex(look.band));
});

/** A bear trap, set: two toothed jaws lying open round a pan, a leaf spring at each side, a short chain. `look`: `iron`, `worn`, `pan`. */
export const bearTrapMesh = piece((m, seed, [w, h, d], g, look, level) => {
  const near = level === 0;
  const n = noise3(seed);
  const [iron, worn] = [hex(look.iron), hex(look.worn)];
  const I = (k = 1) => (p) => scale3(mix3(iron, worn, clamp01(0.3 + 0.8 * n(p[0] * 14, p[1] * 14, p[2] * 14))), k);
  const R = w / 2 - 0.012;
  const zc = d / 2 - w / 2;
  const K = [24, 12, 8][level];
  const pt = (a, q, y) => [Math.cos(a) * q, y, zc + Math.sin(a) * q];
  // The jaws: a flat hoop on edge, teeth along its top.
  for (let i = 0; i < K; i++) {
    const [a, b] = [(i / K) * TAU, ((i + 1) / K) * TAU];
    const N = [Math.cos((a + b) / 2), 0, Math.sin((a + b) / 2)];
    for (const [q, s] of [[R, 1], [R - 0.016, -1]]) quadN(m, pt(a, q, 0.035), pt(b, q, 0.035), pt(b, q, 0.085), pt(a, q, 0.085), scale3(N, s), I(s > 0 ? 1 : 0.8));
    quadN(m, pt(a, R, 0.085), pt(b, R, 0.085), pt(b, R - 0.016, 0.085), pt(a, R - 0.016, 0.085), [0, 1, 0], I(1.2));
    if (level < 2) { const c = (a + b) / 2; const q = R - 0.008; const t = (b - a) * 0.36; const tip = pt(c, q - 0.012, h); for (const s of [-1, 1]) sheet(m, [pt(c - t, q + s * 0.007, 0.084), pt(c + t, q + s * 0.007, 0.084), tip], scale3(N, s), I(1.25)); }
  }
  // The frame under them: a cross of flat bar, its pan, the springs.
  box(m, [-R, 0, zc - 0.018], [R, 0.014, zc + 0.018], I(0.85), ['ny']);
  box(m, [-0.016, 0.0145, zc - R], [0.016, 0.026, zc + R], I(0.8));
  spun(m, [0, 0.02, zc], [0, 1, 0], [[0.03, 0], [0.03, 0.045], [0.105, 0.05], [0.105, 0.06], [0.001, 0.062]], [14, 8, 5][level], (p, q, b) => scale3(hex(look.pan), b > 2 ? 1.1 : 0.7), { hard: [1, 2, 3] });
  for (const s of [-1, 1]) { const x = s * (R - 0.02); box(m, [x - 0.02, 0.012, zc - 0.05], [x + 0.02, 0.1, zc + 0.05], I(0.95), ['ny']); if (near) spun(m, [x + s * 0.021, 0.06, zc], [s, 0, 0], [[0.02, -0.002], [0.016, 0.008], [0.001, 0.01]], 7, I(1.3)); }
  // The chain, from the frame out to a ring.
  const zr = -d / 2 + 0.05;
  if (near) for (let i = 0; i < 3; i++) { const z = zc - R - 0.008 - i * 0.022; const f = i % 2; tube(m, Array.from({ length: 8 }, (_, k) => { const a = (k / 8) * TAU; return [f ? 0 : Math.cos(a) * 0.012, 0.02 + (f ? Math.cos(a) * 0.012 : 0), z + Math.sin(a) * 0.018]; }), 0.005, 4, I(1.1), { closed: true }); }
  tube(m, Array.from({ length: [12, 8, 6][level] }, (_, k, q = [12, 8, 6][level]) => [Math.cos((k / q) * TAU) * 0.042, 0.012, zr + Math.sin((k / q) * TAU) * 0.042]), 0.008, [6, 4, 3][level], I(1.1), { closed: true });
});
