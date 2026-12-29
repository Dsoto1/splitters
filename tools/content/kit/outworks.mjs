// Road blocks, a churchyard and an outpost (kit-prop types `barrier`, `street`, `hall`, `station` and `hull`, docs/CONTENT_PIPELINE.md, "Kit props";
// docs/coordination/2026-12-29-ruins-2.md): a concrete road barrier with cut ends, a board on two trestles, a small roofless crypt, a slim column with a
// cross on it, a transmitter on its plate and wide stairs of 2 m. (The log stack is in camp.mjs.) Each has the size, the front (+z) and the collision
// boxes of the piece it can stand in for. Nothing is written on any of them.
import { noise3 } from '../env/noise.mjs';
import { rng as stream } from '../env/rng.mjs';
import { box, clamp01, groundShade, hex, mix3, quadN, scale3, triN } from './geom.mjs';
import { sheet, tube } from './vessel.mjs';
import { paint, piece } from './oddments.mjs';
import { core, rect, stacked, stonework } from './garden.mjs';
import { prism } from './depot.mjs';
import { within, without } from './flatwork.mjs';

const lerp = (a, b, t) => a + (b - a) * t;
const rng = (seed) => { const s = stream(seed); return (a = 0, b = 1) => s.range(a, b); };
/** A rectangle's plan at height y, half widths x and z round (cx, cz), its corners cut off by `c`. */
const cutRect = (x, z, y, c, cx = 0, cz = 0) => [[x, z - c], [x - c, z], [c - x, z], [-x, z - c], [-x, c - z], [c - x, -z], [x - c, -z], [x, c - z]].map(([u, w]) => [cx + u, y, cz + w]);

// ---------------------------------------------------------------- road blocks

/**
 * A cast road barrier along z, whole, its corners cut off: a foot, a slope, a wall that narrows to its top. `g.profile`: [[half its depth, height], …]
 * from the ground, `g.cut`: the corners; `g.slots`: [z, half as long, height] where a fork goes under it. `look`: `concrete`, `grime`, `paint` (over
 * the wall's upper part from `g.band` on, none: plain).
 */
export const roadBarrierMesh = piece((m, seed, size, g, look, level) => {
  const Z = size[2] / 2;
  const [n, rain] = [noise3(seed + 1), noise3(seed + 6)];
  const bare = hex(look.concrete);
  const coat = look.paint ? hex(look.paint) : null;
  const at = (y) => { const q = g.profile; let i = 0; while (i < q.length - 2 && y > q[i + 1][1]) i++; return lerp(q[i][0], q[i + 1][0], clamp01((y - q[i][1]) / (q[i + 1][1] - q[i][1]))); };
  const c = (p, q = [0, 0, 1]) => {
    const k = (1 + 0.08 * n(p[0] * 2.6, p[1] * 2.6, p[2] * 2.6) + 0.05 * n(p[0] * 10, p[1] * 10, p[2] * 10)) * (q[1] < 0.6 ? 1 - look.grime * 0.3 * clamp01(rain(p[0] * 6, 0.4, p[2] * 6) + 0.25) : 1.05) * groundShade(p[1], 0.3, 1 - look.grime * 0.6);
    return [bare, k];
  };
  const rows = level === 0 ? [[0, 0.012], [0.02, 0], [g.profile[1][1] - 0.012, 0], [g.profile[1][1] + 0.01, 0.004], [g.profile[2][1] - 0.012, 0], [g.profile[2][1] + 0.014, 0.002], [g.band - 0.012, 0], [g.band - 0.004, 0.008], [g.band + 0.004, 0.008], [g.band + 0.012, 0], [size[1] - 0.026, 0], [size[1] - 0.0025, 0.022]] : level === 1 ? [[0, 0], [g.profile[1][1], 0], [g.profile[2][1], 0], [g.band, 0], [size[1], 0]] : [[0, 0], [g.profile[1][1], 0], [g.profile[2][1], 0], [size[1], 0]];
  const wear = noise3(seed + 12);
  stacked(m, rows.map(([y, less]) => cutRect(at(y) - less, Z - less, y, g.cut)), (p, q) => {
    const [own, k] = c(p, q);
    if (level === 0 && Math.abs(p[1] - g.band) < 0.005) return scale3(own, k * 0.5);
    return scale3(coat && p[1] > g.band + (level ? -1e-6 : 0.004) ? mix3(coat, own, clamp01(0.12 + 0.6 * wear(p[0] * 4, p[1] * 5, p[2] * 4))) : own, k);
  });
  if (level > 0) return;
  // Where a fork goes under it, and the eyes a crane hooks into: dark, 2 mm before the face.
  const dark = hex('#24221f');
  for (const s of [-1, 1]) for (const [z, half, high] of g.slots) sheet(m, [[z - half, 0.004], [z + half, 0.004], [z + half, high - 0.03], [z + half - 0.03, high], [z - half + 0.03, high], [z - half, high - 0.03]].map(([u, y]) => [s * (at(0.1) + 0.002), y, u]), [s, 0, 0], dark);
  for (const z of [-0.5, 0.5]) sheet(m, Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return [Math.cos(a) * 0.035, size[1], z + Math.sin(a) * 0.035]; }), [0, 1, 0], dark);
});

/**
 * A striped board on two trestles: a hollow board of `g.board` [half long, y0, y1, half thick], at each end two stout legs `g.leg` [x0, x1, thick at the foot]
 * that spread from `g.apex` (half as deep as they are together at the top) to the piece's depth, a tie across them. `look`: `board`, `stripe`, `leg`, `rust`.
 */
export const boardBarrierMesh = piece((m, seed, size, g, look, level) => {
  const [, h, d] = size;
  const [board, stripe] = [look.board, look.stripe].map(hex);
  const steel = paint(seed + 4, hex(look.leg), { rust: look.rust });
  const grit = noise3(seed + 9);
  const tone = (c) => (p) => scale3(c, 0.92 + 0.1 * grit(p[0] * 5, p[1] * 5, p[2] * 5) - 0.12 * clamp01(grit(p[0] * 2 + 4, p[1] * 9, 3)));
  const [X, y0, y1, t] = g.board;
  // The board's two faces: slanting stripes, side by side, none over another.
  const cell = (2 * X) / g.stripes;
  const lean = (y1 - y0) * 0.75;
  for (const s of [-1, 1]) {
    if (level === 2) { quadN(m, [-X, y0, s * t], [X, y0, s * t], [X, y1, s * t], [-X, y1, s * t], [0, 0, s], tone(mix3(board, stripe, 0.42))); continue; }
    for (let i = -2; i < g.stripes * 2 + 2; i++) {
      const [a, b] = [-X + (i * cell) / 2, -X + ((i + 1) * cell) / 2];
      const poly = within([[a, y0], [b, y0], [b + lean, y1], [a + lean, y1]], [[-X, y0], [X, y0], [X, y1], [-X, y1]]);
      if (poly) sheet(m, poly.map(([x, y]) => [x, y, s * t]), [0, 0, s], tone(i % 2 ? stripe : board));
    }
  }
  const rim = tone(scale3(board, 0.85));
  for (const [y, s] of [[y0, -1], [y1, 1]]) quadN(m, [-X, y, -t], [X, y, -t], [X, y, t], [-X, y, t], [0, s, 0], rim);
  if (level < 2) for (const s of [-1, 1]) quadN(m, [s * X, y0, -t], [s * X, y1, -t], [s * X, y1, t], [s * X, y0, t], [s, 0, 0], rim);
  const [x0, x1, thick] = g.leg;
  for (const s of [-1, 1]) {
    const [a, b] = s > 0 ? [x0, x1] : [-x1, -x0];
    for (const k of [-1, 1]) {
      const [foot, top] = [k * (d / 2), k * g.apex];
      // (Upright inside as far as the foot's box goes, from there leaning in until the two meet in the middle.)
      const bar = [[foot - k * thick, 0.378], [0, g.meet], [0, h], [top, h], [foot, 0], [foot - k * thick, 0]];
      if (level === 0) {
        // The board's bolt, dark, before the face.
        prism(m, 0, bar, a, b, steel, { skip: [1] });
        const on = (y) => lerp(foot, top, y / h) + k * 0.0025;
        sheet(m, Array.from({ length: 6 }, (_, i) => { const q = (i / 6) * Math.PI * 2; const y = h - 0.16 + 0.018 * Math.sin(q); return [(a + b) / 2 + 0.018 * Math.cos(q), y, on(y)]; }), [0, 0.2, k], hex('#22242a'));
      } else prism(m, 0, bar, a, b, steel, { skip: level === 2 ? [1, 2, 4] : [1, 4] });
    }
    // The tie that keeps the legs from spreading.
    if (level < 2) { const w = d / 2 - thick; const x = (a + b) / 2; box(m, [x - 0.012, g.tie - 0.014, -w], [x + 0.012, g.tie + 0.014, w], steel, ['nz', 'pz']); }
  }
});

// ---------------------------------------------------------------- the churchyard

/** A face of dressed stone: courses of blocks, each of its own tone, with dark joints between, over `[u0, u1] × [y0, y1]` of a wall. `P(u, y)`: a place on it; `hole`: a convex opening. */
function courses(m, [u0, u1], [y0, y1], P, n, c, r, { rows, long, hole = null, level }) {
  const out = (poly, colour) => { for (const q of hole ? without([poly], [hole]) : [poly]) sheet(m, q.map(([u, y]) => P(u, y)), n, colour); };
  if (level > 0) return out([[u0, y0], [u1, y0], [u1, y1], [u0, y1]], (p) => c(p, n));
  const j = 0.011;
  const high = (y1 - y0) / rows;
  for (let i = 0; i < rows; i++) {
    const [a, b] = [y0 + i * high, y0 + (i + 1) * high];
    out([[u0, a], [u1, a], [u1, a + j], [u0, a + j]], (p) => scale3(c(p, n), 0.42));
    let at = u0;
    let next = u0 + long * (i % 2 ? 0.5 : 1) * r(0.8, 1.15);
    while (at < u1 - 1e-6) {
      const to = next > u1 - long * 0.35 ? u1 : next;
      const tone = r(0.78, 1.14);
      out([[at, a + j], [to - (to < u1 ? j : 0), a + j], [to - (to < u1 ? j : 0), b], [at, b]], (p) => scale3(c(p, n), tone));
      if (to < u1) out([[to - j, a + j], [to, a + j], [to, b], [to - j, b]], (p) => scale3(c(p, n), 0.42));
      at = to;
      next = to + long * r(0.8, 1.2);
    }
  }
}

/**
 * A small crypt without a roof: four walls of dressed stone on a plinth, a stout post on a block at each corner, a doorway with a round arch and its
 * keystone in front. `g.wall` [half across, half deep to the walls' outsides, thick, height]; `g.post` [x, z]; `g.door` [half wide, springing];
 * `g.arch` [half wide outside, z behind, z in front]; `g.boxes`. `look`: `stone`, `wall` (none: the same), `moss`.
 */
export const cryptMesh = piece((m, seed, size, g, look, level) => {
  const c = stonework(seed, hex(look.stone), { moss: hex(look.moss), much: look.much ?? 0.4, reach: 0.9 });
  const w0 = stonework(seed + 7, hex(look.wall ?? look.stone), { moss: hex(look.moss), much: look.much ?? 0.4, reach: 0.9 });
  const inside = (p, n) => scale3(w0(p, n), 0.86);
  const r = rng(seed);
  const [X, Z, t, H] = g.wall;
  const [w, spring] = g.door;
  const seg = [10, 6, 4][level];
  const arc = (R, k = 1) => Array.from({ length: seg + 1 }, (_, i) => { const a = (i / seg) * Math.PI; return [Math.cos(a) * R, spring + Math.sin(a) * R * k]; });
  const opening = [[-w, -1], [w, -1], ...arc(w)];
  const opt = { rows: g.rows, long: 0.8, level };
  const plain = { rows: g.rows, long: 9, level }; // (Inside only the courses show.)
  // The walls, outside and in; the front one has the doorway.
  for (const s of [-1, 1]) {
    const hole = s > 0 ? opening : null;
    courses(m, [-X, X], [0, H], (u, y) => [u, y, s * Z], [0, 0, s], w0, r, { ...opt, hole });
    courses(m, [t - X, X - t], [0, H], (u, y) => [u, y, s * (Z - t)], [0, 0, -s], inside, r, { ...plain, hole });
    courses(m, [-Z, Z], [0, H], (u, y) => [s * X, y, u], [s, 0, 0], w0, r, opt);
    courses(m, [t - Z, Z - t], [0, H], (u, y) => [s * (X - t), y, u], [-s, 0, 0], inside, r, plain);
    // Their tops, and the plinth along their feet.
    quadN(m, [-X, H, s * Z], [X, H, s * Z], [X, H, s * (Z - t)], [-X, H, s * (Z - t)], [0, 1, 0], c);
    quadN(m, [s * X, H, t - Z], [s * X, H, Z - t], [s * (X - t), H, Z - t], [s * (X - t), H, t - Z], [0, 1, 0], c);
    const [p, h0, h1] = g.plinth;
    const run = (P, a, b, n) => { quadN(m, P(a, 0, p), P(b, 0, p), P(b, h0, p), P(a, h0, p), n, c); quadN(m, P(a, h0, p), P(b, h0, p), P(b, h1, -0.02), P(a, h1, -0.02), [n[0], 1, n[2]], c); };
    run((u, y, o) => [s * (X + o), y, u], -Z, Z, [s, 0, 0]);
    if (s < 0) run((u, y, o) => [u, y, -(Z + o)], -X, X, [0, 0, -1]);
    else for (const [a, b] of [[-X, -g.arch[0] + 0.04], [g.arch[0] - 0.04, X]]) run((u, y, o) => [u, y, Z + o], a, b, [0, 0, 1]);
  }
  // The doorway: a band of voussoirs that stands out before and behind the wall, its keystone higher.
  const [R, back, front] = g.arch;
  const [I, O] = [arc(w), arc(R, g.rise)];
  const ring = [[w, 0], ...I, [-w, 0]].map((q, i, all) => [q, i === 0 ? [R, 0] : i === all.length - 1 ? [-R, 0] : O[i - 1]]);
  const tones = ring.map(() => r(0.84, 1.1));
  for (let i = 0; i + 1 < ring.length; i++) {
    const [[a, b], [a1, b1]] = [ring[i], ring[i + 1]];
    const col = (p, n) => scale3(c(p, n), level === 0 ? tones[i] : 1);
    const V = ([x, y], z) => [x, y, z];
    const mid = [(a[0] + a1[0]) / 2, (a[1] + a1[1]) / 2];
    const toward = i === 0 ? [-1, 0, 0] : i === ring.length - 2 ? [1, 0, 0] : [-mid[0], spring - mid[1], 0];
    for (const [z, s] of [[front, 1], [back, -1]]) quadN(m, V(a, z), V(b, z), V(b1, z), V(a1, z), [0, 0, s], (p) => col(p, [0, 0, s]));
    quadN(m, V(a, back), V(a1, back), V(a1, front), V(a, front), toward, (p) => scale3(col(p, toward), 0.9));
    quadN(m, V(b, back), V(b1, back), V(b1, front), V(b, front), toward.map((v) => -v), (p) => col(p, [0, 0.8, 0]));
  }
  const [ka, kb, k0, k1, kz] = g.key;
  prism(m, 2, [[-ka, k0], [ka, k0], [kb, k1 - 0.06], [kb - 0.06, k1], [0.06 - kb, k1], [-kb, k1 - 0.06]], kz[0], kz[1], c);
  // The corners.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const o = [sx * g.post[0], sz * g.post[1]];
    const oct = (a, y, cut = 0.45) => (level === 2 ? rect(a * 0.86, a * 0.86, y, ...o) : cutRect(a, a, y, a * cut, ...o));
    const A = size[0] / 2 - g.post[0];
    stacked(m, level === 0 ? [oct(A, 0, 0.36), oct(A, 0.78, 0.36), oct(A - 0.03, 0.8, 0.36), oct(A - 0.03, 0.82, 0.36), oct(A, 0.84, 0.36), oct(A, 0.94, 0.36), oct(A - 0.17, 1, 0.36)] : [oct(A, 0, 0.36), oct(A, 0.94, 0.36), oct(A - 0.17, 1, 0.36)], c);
    const [a0, a1] = g.shaft;
    stacked(m, level === 0 ? [oct(a0, 0.97), oct(a0 + 0.005, 1.72), oct(a0 - 0.012, 1.735), oct(a0 + 0.012, 1.75), oct(a0 + 0.02, 2.44), oct(a0 - 0.004, 2.455), oct(a0 + 0.02, 2.47), oct(a1 - 0.02, 2.94), oct(a1, 2.98), oct(a1, size[1])] : [oct(a0, 0.97), oct(a1, 2.9), oct(a1, size[1])], c);
  }
});

/** A slim square column with a cross on it: a foot in two steps, a shaft, a collar with a groove round it, a cap that draws in under the cross. `g.rows`: [[half width, height, cut], …]; `g.far`: which of them the lighter levels keep; `g.arm`: the cross. */
export const crossColumnMesh = piece((m, seed, size, g, look, level) => {
  const c = stonework(seed, hex(look.stone), { moss: hex(look.moss), much: look.much ?? 0.4, reach: 0.7 });
  const rows = level === 0 ? g.rows : g.far[level - 1].map((i) => g.rows[i]);
  const groove = new Set(g.rows.filter((q) => q[3]).map((q) => q[1]));
  stacked(m, rows.map(([a, y, k]) => cutRect(a, a, y, k)), (p, n) => scale3(c(p, n), level === 0 && groove.has(p[1]) ? 0.55 : 1));
  if (level === 0) core(m, [cutRect(0.15, 0.15, 0.05, 0.03), cutRect(0.15, 0.15, 1.9, 0.03)], c, level);
  // The cross: its arms widen a little to their ends.
  const [half, y0, lo, hi, deep] = g.arm;
  const top = size[1];
  const iron = (p) => scale3(hex(look.cross), 0.9 + 0.2 * clamp01((p[1] - y0) / 0.35));
  const [n, e] = [0.03, 0.038];
  const mid = (lo + hi) / 2;
  prism(m, 2, [[-e, y0], [e, y0], [n, mid], [e, top], [-e, top], [-n, mid]], -deep, deep, iron, { ends: false });
  for (const s of [-1, 1]) for (const [a, b] of [[y0, mid], [mid, top]]) sheet(m, a === y0 ? [[-e, a, s * deep], [e, a, s * deep], [n, b, s * deep], [-n, b, s * deep]] : [[-n, a, s * deep], [n, a, s * deep], [e, b, s * deep], [-e, b, s * deep]], [0, 0, s], iron);
  const d = deep * 0.82;
  for (const s of [-1, 1]) prism(m, 2, [[s * n * 0.9, lo + 0.008], [s * half, lo], [s * half, hi], [s * n * 0.9, hi - 0.008]], -d, d, iron, { skip: [3] });
});

// ---------------------------------------------------------------- the outpost

/**
 * A transmitter: a plate, a low housing with two ducts along it, a cab with a sloping front and a broader spine over it, two rods. The cab stands to +x.
 * `g.boxes`. `look`: `shell`, `accent`, `frame`, `mast`.
 */
export const transmitterMesh = piece((m, seed, size, g, look, level) => {
  const [X, h, Z] = [size[0] / 2, size[1], size[2] / 2];
  const [shell, accent, frame] = [look.shell, look.accent, look.frame].map((c, i) => paint(seed + i, hex(c), { rust: 0.05, reach: 0.25 }));
  const dark = hex('#22262b');
  const near = level === 0;
  // The plate, its edge bevelled near by.
  stacked(m, near ? [cutRect(X - 0.008, Z - 0.008, 0, 0.05), cutRect(X, Z, 0.012, 0.05), cutRect(X, Z, 0.107, 0.05), cutRect(X - 0.018, Z - 0.018, 0.125, 0.05)] : [cutRect(X, Z, 0, 0.05), cutRect(X, Z, 0.125, 0.05)], frame);
  // The low housing.
  const [a, b, dz, top] = g.deck;
  const cx = (a + b) / 2;
  const half = (b - a) / 2;
  const deck = (x, z, y, k) => cutRect(x, z, y, k, cx);
  stacked(m, near ? [deck(half, dz, 0.12, 0.03), deck(half, dz, top - 0.03, 0.03), deck(half - 0.025, dz - 0.025, top, 0.03)] : [deck(half, dz, 0.12, 0.03), deck(half, dz, top, 0.03)], shell);
  for (const s of [-1, 1]) {
    const [z0, z1] = [0.131, 0.25].map((z) => s * z);
    prism(m, 2, near ? [[a + 0.3, top - 0.01], [a + 0.34, 0.482], [a + 0.36, 0.498], [b + 0.12, 0.498], [b + 0.12, top - 0.01]] : [[a + 0.3, top - 0.01], [a + 0.35, 0.498], [b + 0.12, 0.498], [b + 0.12, top - 0.01]], Math.min(z0, z1), Math.max(z0, z1), frame, { skip: near ? [3, 4] : [2, 3] });
  }
  // The cab: two broad cheeks in the accent colour, a spine between them that stands out over both.
  for (const [w0, w1] of [[-g.cab[0], -g.spine], [g.spine, g.cab[0]]]) prism(m, 2, g.cheek, w0, w1, accent, { skip: [0] });
  prism(m, 2, g.ridge, -g.spine, g.spine, shell, { skip: [0] });
  // The rods, on sockets.
  const mast = paint(seed + 5, hex(look.mast), { rust: 0.08 });
  for (const [x, z, to, r0, r1] of g.rods) {
    box(m, [x - 0.0625, 0.12, z - 0.0625], [x + 0.0625, 0.25, z + 0.0625], frame, ['ny']);
    tube(m, near ? [[x, 0.24, z], [x, lerp(0.24, to, 0.5), z], [x, to, z]] : [[x, 0.24, z], [x, to, z]], near ? [r0, lerp(r0, r1, 0.5), r1] : [r0, r1], [7, 4, 3][level], mast, { caps: true });
    if (near) for (const k of [0.35, 0.62]) { const y = lerp(0.25, to, k); const q = lerp(r0, r1, k) + 0.008; tube(m, [[x, y - 0.014, z], [x, y + 0.014, z]], q, 7, () => scale3(hex(look.accent), 0.85), { caps: true }); }
  }
  if (!near) return;
  // A row of slots in the housing's front and back, a hatch in its end, a plain dark pane and three keys in the cab's slope. (2 mm before the faces.)
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const x = a + 0.12 + i * 0.075; sheet(m, [[x, 0.2], [x + 0.035, 0.2], [x + 0.035, 0.31], [x, 0.31]].map(([u, y]) => [u, y, s * (dz + 0.002)]), [0, 0, s], dark); }
  const F = a - 0.002;
  sheet(m, [[-0.2, 0.17], [0.2, 0.17], [0.2, 0.32], [-0.2, 0.32]].map(([z, y]) => [F, y, z]), [-1, 0, 0], (p) => scale3(shell(p, [1, 0, 0]), 0.62));
  const [p, q] = [g.ridge[2], g.ridge[3]];
  const n = [p[1] - q[1] > 0 ? 1 : q[1] - p[1], p[0] - q[0], 0];
  const L = Math.hypot(...n);
  const on = (t, z) => [lerp(p[0], q[0], t) + (n[0] / L) * 0.002, lerp(p[1], q[1], t) + (n[1] / L) * 0.002, z];
  sheet(m, [on(0.45, -0.09), on(0.45, 0.09), on(0.88, 0.09), on(0.88, -0.09)], n, hex('#1b3440'));
  for (const z of [-0.07, 0, 0.07]) sheet(m, [on(0.14, z - 0.02), on(0.14, z + 0.02), on(0.32, z + 0.02), on(0.32, z - 0.02)], n, scale3(hex(look.accent), 1.05));
});

/**
 * Wide stairs up a storey's half, their foot at −z and their head at +z: `g.steps` treads of one depth, closed under, a stringer at each side, a dull
 * strip up the middle. `g.boxes`: one for each tread, as people and bots climb them. `look`: `tread`, `riser`, `side`, `strip`.
 */
export const wideStairsMesh = piece((m, seed, size, g, look, level) => {
  const [X, h, Z] = [size[0] / 2, size[1], size[2] / 2];
  const N = g.steps;
  const run = (2 * Z) / N;
  const top = (i) => (i === N ? h : (h / N) * i - (i ? 0.0015 : 0)); // (A hair within the tread's box, never over it: a shot counts on faces inside.)
  const [tread, riser, side, strip] = [look.tread, look.riser, look.side, look.strip].map((c, i) => paint(seed + i, hex(c), { rust: 0.12, reach: 0.4 }));
  const near = level === 0;
  const S = g.strip;
  for (let i = 0; i < N; i++) {
    const [y0, y1, z0, z1] = [top(i), top(i + 1), -Z + i * run, -Z + (i + 1) * run];
    // (One tread runs under the next: no line of light in the corner between.)
    const under = near && i < N - 1 ? 0.03 : 0;
    const flat = (a, b, za, zb, y, c, k = 1) => quadN(m, [a, y, za], [b, y, za], [b, y, zb], [a, y, zb], [0, 1, 0], (p) => scale3(c(p, [0, 1, 0]), k));
    const up = (a, b, ya, yb, c, k = 1) => quadN(m, [a, ya, z0], [b, ya, z0], [b, yb, z0], [a, yb, z0], [0, 0, -1], (p) => scale3(c(p, [0, 0, -1]), k));
    if (!near) {
      for (const [a, b, c, d] of level === 1 ? [[-X, -S, tread, riser], [-S, S, strip, strip], [S, X, tread, riser]] : [[-X, X, tread, riser]]) { flat(a, b, z0, z1, y1, c); up(a, b, y0, y1, d, 0.75); }
      continue;
    }
    // Near by a tread has a worn nose, three ribs and a dark line at its back; its riser a dark gap under the nose.
    const nose = 0.05;
    for (const [a, b, c] of [[-X, -S, tread], [-S, S, strip], [S, X, tread]]) {
      flat(a, b, z0, z0 + nose, y1, c, 1.22);
      for (let k = 0; k < 3; k++) { const [q0, q1] = [k, k + 1].map((q) => z0 + nose + (q * (run - nose - 0.02)) / 3); flat(a, b, q0, q1 - 0.014, y1, c, 0.96 + 0.04 * (k % 2)); flat(a, b, q1 - 0.014, q1, y1, c, 0.6); }
      flat(a, b, z1 - 0.02, z1 + under, y1, c, 0.6);
      up(a, b, y0, y1 - 0.05, c === strip ? c : riser, 0.8);
      up(a, b, y1 - 0.05, y1 - 0.032, riser, 0.4);
      up(a, b, y1 - 0.032, y1, c, 1.1);
    }
  }
  // Its sides, closed: under every tread down to the ground; a paler stringer follows the steps near by.
  for (const s of [-1, 1]) for (let i = 0; i < N; i++) {
    const [y1, z0, z1] = [top(i + 1), -Z + i * run, -Z + (i + 1) * run];
    const wall = (ya, yb, k) => quadN(m, [s * X, ya, z0], [s * X, ya, z1], [s * X, yb, z1], [s * X, yb, z0], [s, 0, 0], (p) => scale3(side(p, [1, 0, 0]), k));
    if (!near) { wall(0, y1, 1); continue; }
    const low = Math.max(0, y1 - 0.2);
    wall(low, y1, 1.35);
    if (low > 0) { wall(Math.max(0, low - 0.02), low, 0.5); if (low > 0.021) wall(0, low - 0.02, 1); }
  }
  // (A plain face 2 cm behind each: no speck of light between two of its plates.)
  const deep = hex('#0c0d0e');
  for (const s of [-1, 1]) triN(m, [s * (X - 0.02), 0, -Z + 0.02], [s * (X - 0.02), 0, Z - 0.02], [s * (X - 0.02), h - h / N, Z - 0.02], [s, 0, 0], deep);
  if (near) quadN(m, [-X, 0, Z - 0.02], [X, 0, Z - 0.02], [X, h - 0.02, Z - 0.02], [-X, h - 0.02, Z - 0.02], [0, 0, 1], deep);
  // Its back: plates between dark joints.
  const back = (a, b, ya, yb, k) => quadN(m, [a, ya, Z], [b, ya, Z], [b, yb, Z], [a, yb, Z], [0, 0, 1], (p) => scale3(side(p, [0, 0, 1]), k));
  if (!near) back(-X, X, 0, h, 1);
  else for (let i = 0; i < 4; i++) {
    const [a, b] = [-X + (i * 2 * X) / 4, -X + ((i + 1) * 2 * X) / 4];
    back(a, b - 0.015, 0, 1, 1); back(a, b - 0.015, 1, 1.015, 0.5); back(a, b - 0.015, 1.015, h, 1.12); back(b - 0.015, b, 0, h, 0.5);
  }
});
