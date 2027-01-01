// Oddments (kit-prop type `oddments`, docs/CONTENT_PIPELINE.md, "Kit props"; docs/coordination/2026-12-29-oddments.md): what no other family took over
// from the old packs: pipes in a transport rack, a tall bookcase, a fusion generator, two skips with a lid, a rack of canisters, a station table, a flag on
// a pole in a stone foot, a grave mound, a carved pumpkin and a round shield. Each has the size, the front and about the outline of the piece it can
// stand in for. Nothing is written on any of them.
import { noise3 } from '../env/noise.mjs';
import { rng as stream } from '../env/rng.mjs';
import { Mesh, bare, box, clamp01, groundShade, hex, mix3, quadN, scale3, triN } from './geom.mjs';
import { along, fan, fill, plan, ringAt, sheet, skin, tube as shellTube } from './vessel.mjs';
import { drawnIn, rounded, softPrism } from './soft.mjs';
import { apart, layerStep } from './coplanar.mjs';

/** How far a layer stands off what is under it at the middle and the far level (m; kit/coplanar.mjs), but no more than a small thing bears. */
const step = (size, level) => Math.min(layerStep(size, level), 0.04 * Math.min(...size));
/** A piece from what draws it, drawn out to its box as its near level needs it and the other levels by just as much. `g.boxes`: what it collides as. */
export const piece = (draw) => (seed, size, g, look, level) => {
  const made = (l) => { const m = new Mesh(); draw(m, seed, size, g, look, l); return m; };
  const m = made(level);
  const [lo, hi] = (level === 0 ? m : made(0)).bounds();
  apart(m, step(size, level)).bounds = () => [lo, hi];
  fill(m, size);
  delete m.bounds;
  const wall = [size[0] / 2, size[1], size[2] / 2];
  if (level > 0) for (let i = 0; i < m.P.length; i++) m.P[i] = Math.min(wall[i % 3], Math.max(i % 3 === 1 ? 0 : -wall[i % 3], m.P[i]));
  return g.boxes ? Object.assign(m, { boxes: g.boxes }) : m;
};

/** Random numbers from 0 to 1, the same for the same seed. */
const rng = (seed) => { const s = stream(seed); return () => s.range(0, 1); };

/** A round thing along a path, in one colour or a function of the place. */
const tube = (m, path, r, sides, c, o) => shellTube(m, path, r, sides, typeof c === 'function' ? c : () => c, o);

/** Painted metal: cloudy, dark at the ground, rust where it is worn (`rust` 0 to 1). */
export function paint(seed, c, { rust = 0, rusty = [0.13, 0.045, 0.02], reach = 0.3 } = {}) {
  const n = noise3(seed + 7);
  return (p, q = [0, 0, 1]) => {
    const k = 1 + 0.1 * n(p[0] * 2.7, p[1] * 2.7, p[2] * 2.7);
    const worn = rust * clamp01(1.6 * n(p[0] * 3.3, p[1] * 3.3 + 9, p[2] * 3.3) + 0.62 - p[1] * 0.95);
    return scale3(mix3(c, rusty, worn), k * groundShade(p[1], reach, 0.74) * (q[1] > 0.6 ? 1.08 : 1));
  };
}

/** A body cut from a flat outline: `pts` [[u, y], …] round it, from `a` to `b` along the axis `ax` (0: x, u is z; 2: z, u is x). Convex. */
export function cut(m, pts, ax, a, b, colour, { ends = true, skip = [] } = {}) {
  const P = (u, y, w) => (ax === 0 ? [w, y, u] : [u, y, w]);
  const mu = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const my = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  pts.forEach((p, i) => {
    if (skip.includes(i)) return;
    const q = pts[(i + 1) % pts.length];
    let [nu, ny] = [q[1] - p[1], p[0] - q[0]];
    if (nu * ((p[0] + q[0]) / 2 - mu) + ny * ((p[1] + q[1]) / 2 - my) < 0) [nu, ny] = [-nu, -ny];
    quadN(m, P(p[0], p[1], a), P(q[0], q[1], a), P(q[0], q[1], b), P(p[0], p[1], b), P(nu, ny, 0), colour);
  });
  if (ends) for (const [w, s] of [[a, -1], [b, 1]]) sheet(m, pts.map(([u, y]) => P(u, y, w)), P(0, 0, s), colour);
}

/** A slab on a plan with its corners cut off: half widths x and z, the cut `c`, from y0 to y1; `lean`: how much wider it is at the top. */
export function block(m, x, z, c, y0, y1, colour, { lean = 0, top = true, topColour = colour } = {}) {
  const plan = (k) => [[x + k, z - c], [x - c, z + k], [c - x, z + k], [-x - k, z - c], [-x - k, c - z], [c - x, -z - k], [x - c, -z - k], [x + k, c - z]];
  const ring = (k, y) => plan(k).map(([u, w]) => [u, y, w]).reverse();
  const [A, B] = [ring(0, y0), ring(lean, y1)];
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8;
    quadN(m, A[i], A[j], B[j], B[i], [(A[i][0] + A[j][0]) / 2 / x, 0, (A[i][2] + A[j][2]) / 2 / z], colour);
  }
  if (top) sheet(m, B, [0, 1, 0], topColour);
}

/** A round body standing up at (cx, cz): rows [[r, y], …]. */
export function drum(m, rows, seg, cx, cz, colour, { cap = true, phase = 0 } = {}) {
  const rings = rows.map(([r, y]) => ringAt(r, y, seg, phase).map((p) => [p[0] + cx, p[1], p[2] + cz]));
  skin(m, rings, colour, { wrap: true, hard: rows.map((_, i) => i) });
  if (cap) sheet(m, rings[rings.length - 1], [0, 1, 0], (p) => colour(p, [0, 1, 0], rows.length));
}

// ---------------------------------------------------------------- pipes in a rack

/** Six pipes, three across and two high, their red caps on, in a frame of angle iron with braces. */
export const pipeRackMesh = piece((m, seed, [w, h, d], g, look, level) => {
  const [X, Z] = [w / 2 - 0.06, d / 2];
  const iron = paint(seed, hex(look.frame), { rust: 0.35 });
  const pipe = paint(seed + 1, hex(look.pipe), { rust: 0.2 });
  const cap = hex(look.cap);
  const t = 0.045;
  const seg = [10, 6, 4][level];
  for (const y of [0.27, 0.65]) for (const z of [-0.355, 0, 0.355]) {
    tube(m, [[-X + 0.02, y, z], [X - 0.02, y, z]], 0.165, seg, pipe, { phase: Math.PI / seg });
    for (const s of [-1, 1]) {
      if (level === 2) { quadN(m, [s * w / 2, y - 0.13, z - 0.13], [s * w / 2, y - 0.13, z + 0.13], [s * w / 2, y + 0.13, z + 0.13], [s * w / 2, y + 0.13, z - 0.13], [s, 0, 0], cap); continue; }
      tube(m, [[s * (X - 0.02), y, z], [s * w / 2, y, z]], level === 0 ? [0.18, 0.17] : 0.175, seg, cap, { caps: true, phase: Math.PI / seg });
    }
  }
  const posts = level === 2 ? [-X + 0.1, X - 0.1] : [-X + 0.1, -X / 3, X / 3, X - 0.1];
  for (const s of [-1, 1]) {
    for (const y of [0, h - t]) box(m, [-X, y, s > 0 ? Z - t : -Z], [X, y + t, s > 0 ? Z : t - Z], iron);
    for (const x of posts) box(m, [x - t / 2, t, s > 0 ? Z - t : -Z], [x + t / 2, h - t, s > 0 ? Z : t - Z], iron, ['py', 'ny']);
    if (level < 2) for (let i = 0; i + 1 < posts.length; i++) {
      const [a, b] = i % 2 ? [h - t, t] : [t, h - t];
      tube(m, [[posts[i], a, s * (Z - t / 2)], [posts[i + 1], b, s * (Z - t / 2)]], 0.016, 4, iron);
    }
  }
  for (const x of posts) for (const y of level === 2 ? [h - t] : [0, 0.44, h - t]) box(m, [x - t / 2, y, t - Z], [x + t / 2, y + (y === 0.44 ? 0.03 : t), Z - t], iron, ['pz', 'nz']);
});

// ---------------------------------------------------------------- bookcase

/** A tall open bookcase: two sides, a back, a cornice, four shelves of books, some lying. */
export const oldBookcaseMesh = piece((m, seed, [w, h, d], g, look, level) => {
  const r = rng(seed);
  const n = noise3(seed + 3);
  const wood = hex(look.wood);
  const tone = (k) => (p) => scale3(wood, k * (1 + 0.16 * n(p[0] * 1.7, p[1] * 5, p[2] * 7)) * groundShade(p[1], 0.3, 0.78));
  const [X, Z] = [w / 2, d / 2];
  const t = 0.055;
  along(m, [0, 1, 0], () => {
    for (const s of [-1, 1]) box(m, [s > 0 ? X - t : -X, 0, -Z], [s > 0 ? X : t - X, h - 0.06, Z - 0.01], tone(1), ['ny', 'py']);
    box(m, [t - X, 0.08, -Z], [X - t, h - 0.06, 0.02 - Z], tone(0.62), ['ny', 'py', 'px', 'nx']);
  });
  const shelves = [0.08, 0.6, 1.1, 1.6];
  along(m, [1, 0, 0], () => {
    box(m, [-X, h - 0.06, -Z], [X, h, Z], tone(1.1), level === 2 ? ['ny'] : []);
    for (const y of shelves) box(m, [t - X, y, 0.02 - Z], [X - t, y + 0.035, Z - 0.03], tone(1.05), ['px', 'nx', 'nz']);
    if (level < 2) box(m, [t - X, 0, Z - 0.05], [X - t, 0.08, Z - 0.03], tone(0.8), ['ny', 'py', 'px', 'nx', 'nz']);
  });
  const inks = look.books.map(hex);
  const front = Z - 0.06;
  for (const y0 of shelves) {
    const y = y0 + 0.035;
    if (level === 2) {
      for (let i = 0; i < 4; i++) box(m, [t - X + 0.03 + i * 0.385, y, 0.11 - Z], [t - X + 0.4 + i * 0.385, y + 0.3 + r() * 0.05, front - 0.02], scale3(mix3(inks[Math.floor(r() * inks.length)], inks[0], 0.3), 0.9), ['ny', 'nz', 'px', 'nx']);
      continue;
    }
    let x = t - X + 0.03;
    const end = X - t - 0.05;
    while (x < end) {
      const lying = r() < 0.16 && end - x > 0.32;
      const bw = lying ? 0.27 : level === 0 ? 0.035 + r() * 0.035 : 0.16 + r() * 0.12;
      const x1 = Math.min(end, x + bw);
      const c = inks[Math.floor(r() * inks.length)];
      const deep = 0.02 - Z + 0.09;
      if (lying) {
        let yy = y;
        for (let k = 0; k < (level === 0 ? 3 : 1); k++) { const tk = level === 0 ? 0.045 + r() * 0.02 : 0.15; box(m, [x, yy, deep + r() * 0.03], [x1 - r() * 0.03, yy + tk, front - r() * 0.03], scale3(inks[(k + Math.floor(r() * 5)) % inks.length], 0.9), ['ny', 'nz']); yy += tk; }
      } else {
        const top = y + 0.26 + r() * 0.12;
        const f = front - r() * 0.035;
        box(m, [x, y, deep], [x1, top, f], (p, q) => scale3(q[1] > 0.5 ? mix3(c, [0.55, 0.5, 0.38], 0.7) : c, 0.9 + 0.2 * n(p[0] * 9, 1, 2)), ['ny', 'nz']);
      }
      x = x1 + (r() < 0.1 ? 0.09 : 0.004);
    }
  }
});

// ---------------------------------------------------------------- fusion generator

/**
 * A fusion generator: a plinth with louvres on a toe, a core between two leaning frames with rounded heads, a housing on either side with a lit window. `g.core`: 'fins' (rolled plates
 * across the core, a duct along its top), 'coils' (round windings, a cowl over them) or 'grille' (narrow bars under a flat cap).
 */
export const generatorMesh = piece((m, seed, [w, h, d], g, look, level) => {
  const near = level === 0;
  const pale = paint(seed, hex(look.paint), { rust: look.rust ?? 0 });
  const frame = paint(seed + 1, hex(look.trim), { rust: look.rust ?? 0 });
  const dark = paint(seed + 2, hex(look.dark));
  const lit = hex(look.light);
  const [X, Z] = [w / 2, d / 2];
  const wedge = (z0, z1, y0, y1) => [[-z0, y0], [z0, y0], [z1, y1], [-z1, y1]];
  if (near) {
    const ring = (y, i, r) => plan(y, X - i, i - Z, Z - i, r, 3);
    skin(m, [ring(0, 0.05, 0.12), ring(0.09, 0.05, 0.12), ring(0.12, 0, 0.16), ring(0.53, 0, 0.16), ring(0.585, 0.02, 0.15), ring(0.6, 0.06, 0.12)], (p, q, b) => (b === 0 ? dark(p, q) : pale(p, q)), { wrap: true, hard: [1, 2] });
    const deck = (y, i) => plan(y, X - 0.13 - i, i + 0.13 - Z, Z - 0.13 - i, 0.13, 3);
    sheet(m, ring(0.6, 0.06, 0.12), [0, 1, 0], pale);
    skin(m, [deck(0.598, 0), deck(0.68, 0), deck(0.7, 0.03)], dark, { wrap: true, hard: [1] });
    sheet(m, deck(0.7, 0.03), [0, 1, 0], dark);
  } else { block(m, X, Z, 0.14, 0, 0.6, pale); block(m, X - 0.13, Z - 0.13, 0.12, 0.6, 0.7, dark); }
  // The core, and the two frames over it, a sunk field and bolts down each of their slopes.
  cut(m, wedge(1.12, 0.6, 0.7, 1.62), 0, -0.36, 0.36, near ? (g.core === 'fins' ? pale : dark) : pale, { ends: false, skip: [0] });
  const [lean, head] = [rounded(wedge(1.294, 0.66, 0.7, h), [0, 0, 0.2, 0.2], near ? 3 : 1), rounded(wedge(0.75, 0.5, 0.7, 1.3), [0, 0, 0.12, 0.12], near ? 3 : 1)];
  for (const s of [-1, 1]) {
    const [a, b] = s > 0 ? [0.35, 0.7] : [-0.7, -0.35];
    const [c, e] = s > 0 ? [0.7, 0.922] : [-0.922, -0.7];
    if (!near) {
      cut(m, level === 2 ? wedge(1.294, 0.66, 0.7, h) : lean, 0, a, b, frame, { skip: [0] });
      cut(m, wedge(0.75, 0.5, 0.7, 1.3), 0, c, e, pale, { skip: [0] });
    } else {
      softPrism(m, 0, lean, a, b, 0.03, frame, { skip: [0] });
      softPrism(m, 0, head, c, e, 0.028, pale, { skip: [0], ends: [s < 0, s > 0] });
      for (const q of [-1, 1]) {
        const L = Math.hypot(0.634, h - 0.7);
        const F = (x, t, k) => [x, 0.7 + (t * (h - 0.7) - 0) / L + (k * 0.634) / L, q * (1.294 - (t * 0.634) / L + (k * (h - 0.7)) / L)];
        const out = [0, 0.5, q];
        const [x0, x1] = [a + 0.085, b - 0.085];
        quadN(m, F(x0, 0.16, 0.003), F(x1, 0.16, 0.003), F(x1, 0.86, 0.003), F(x0, 0.86, 0.003), out, (p, n) => scale3(frame(p, n), 0.72));
        for (const t of [0.08, 0.95]) drumOn(m, F((a + b) / 2, t, 0), out, 0.024, 0.014, 5, dark);
      }
    }
    if (level < 2) {
      const x = s * 0.922;
      if (near) {
        // The window: a dark frame proud of the housing, the light behind it.
        const [P, Q] = [rounded([[-0.4, 0.82], [0.4, 0.82], [0.33, 1.13], [-0.33, 1.13]], [0.06, 0.06, 0.06, 0.06], 2), drawnIn(rounded([[-0.4, 0.82], [0.4, 0.82], [0.33, 1.13], [-0.33, 1.13]], [0.06, 0.06, 0.06, 0.06], 2), 0.035)];
        P.forEach((p, i) => { const j = (i + 1) % P.length; quadN(m, [x, p[1], p[0]], [x, P[j][1], P[j][0]], [x + s * 0.0095, Q[j][1], Q[j][0]], [x + s * 0.0095, Q[i][1], Q[i][0]], [s, 0, 0], dark); });
        sheet(m, Q.map(([z, y]) => [x + s * 0.004, y, z]), [s, 0, 0], (p) => scale3(lit, 0.72 + 0.4 * clamp01((p[1] - 0.8) / 0.3)));
      } else quadN(m, [s * 0.93, 0.86, -0.36], [s * 0.93, 0.86, 0.36], [s * 0.93, 1.1, 0.3], [s * 0.93, 1.1, -0.3], [s, 0, 0], lit);
      const vx = s * (X + 0.004);
      for (const z of near ? [-0.9, -0.45, 0, 0.45, 0.9] : [0]) {
        const q = near ? 0.17 : 1.1;
        quadN(m, [near ? s * (X + 0.0015) : vx, 0.18, z - q], [near ? s * (X + 0.0015) : vx, 0.18, z + q], [near ? s * (X + 0.0015) : vx, 0.46, z + q], [near ? s * (X + 0.0015) : vx, 0.46, z - q], [s, 0, 0], hex(look.dark));
        // Louvres: slats that lean out at their foot.
        if (near) for (let i = 0; i < 4; i++) { const y = 0.2 + i * 0.065; quadN(m, [s * (X + 0.0125), y, z - q + 0.015], [s * (X + 0.0125), y, z + q - 0.015], [s * (X + 0.003), y + 0.05, z + q - 0.015], [s * (X + 0.003), y + 0.05, z - q + 0.015], [s, 0.3, 0], (p, n) => scale3(pale(p, n), 0.9)); }
      }
    }
  }
  if (!near) return;
  const on = (k, out = 0) => [1.12 - 0.52 * k + out * 0.871, 0.7 + 0.92 * k + out * 0.492];
  if (g.core === 'coils') {
    // Windings across the slopes, and a cowl along the top.
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const [z, y] = on((i + 0.6) / 7.6, 0.012); tube(m, [[-0.352, y, s * z], [0.352, y, s * z]], 0.056, 6, frame); }
    const cowl = Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * Math.PI; return [Math.cos(a) * 0.6, 1.6 + Math.sin(a) * 0.15]; });
    softPrism(m, 0, cowl, -0.3, 0.3, 0.02, pale, { skip: [6] });
  } else if (g.core === 'grille') {
    for (const s of [-1, 1]) { for (let i = 0; i < 9; i++) { const [z, y] = on((i + 0.6) / 9.4, 0.03); box(m, [-0.352, y - 0.02, s > 0 ? z - 0.09 : -z - 0.015], [0.352, y + 0.02, s > 0 ? z + 0.015 : 0.09 - z], pale, ['px', 'nx', s > 0 ? 'nz' : 'pz']); } tube(m, [[0, ...yz(on(0.02, 0.05), s)], [0, ...yz(on(0.98, 0.05), s)]], 0.022, 5, frame); }
    softPrism(m, 0, rounded([[-0.66, 1.6], [0.66, 1.6], [0.58, 1.74], [-0.58, 1.74]], [0, 0, 0.06, 0.06], 2), -0.33, 0.33, 0.02, dark, { skip: [0] });
  } else {
    // Plates across the slopes, thin at their edge, and a duct along the top in three collars.
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
      const [z, y] = on((i + 0.5) / 7);
      const [z0, z1, z2] = [z - 0.1, z + 0.075, z + 0.1].map((v) => v * s);
      const row = [[z0, y + 0.034], [z1, y + 0.028], [z2, y + 0.006], [z1, y - 0.016], [z0, y - 0.022]];
      for (let k = 0; k < 4; k++) quadN(m, [-0.352, row[k][1], row[k][0]], [0.352, row[k][1], row[k][0]], [0.352, row[k + 1][1], row[k + 1][0]], [-0.352, row[k + 1][1], row[k + 1][0]], [[0, 1, 0], [0, 1, s], [0, -1, s], [0, -1, 0]][k], (p, n) => scale3(dark(p, n), k === 1 ? 1.5 : 1.15));
    }
    tube(m, [[0, 1.66, -0.62], [0, 1.66, 0.62]], 0.1, 8, frame, { caps: true });
    for (const z of [-0.45, 0.45]) tube(m, [[0, 1.66, z - 0.03], [0, 1.66, z + 0.03]], 0.116, 8, dark, { caps: true });
  }
  for (const s of [-1, 1]) for (const q of [-1, 1]) drum(m, [[0.055, 0.7], [0.052, 0.722], [0.034, 0.724], [0.03, 0.75]], 6, s * (X - 0.27), q * (Z - 0.27), frame);
});
/** The height and the depth of a point [z, y] on the side `s`. */
const yz = ([z, y], s) => [y, s * z];
/** A bolt's head on a slope: at `o`, looking along `n`, radius `r`, `k` high. */
function drumOn(m, o, n, r, k, seg, colour) {
  const l = Math.hypot(...n);
  const N = n.map((v) => v / l);
  const V = [0, N[2], -N[1]]; // (Every slope here runs across x.)
  const at = (q, t) => Array.from({ length: seg }, (_, i) => { const a = (i / seg) * Math.PI * 2; return [0, 1, 2].map((j) => o[j] + N[j] * t + ((j === 0 ? Math.cos(a) : 0) + V[j] * Math.sin(a)) * q); });
  const [A, B] = [at(r, 0), at(r * 0.8, k)];
  for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; quadN(m, A[i], A[j], B[j], B[i], [0, 1, 2].map((c) => (A[i][c] + A[j][c]) / 2 - o[c]), colour); }
  sheet(m, B, N, colour);
}

// ---------------------------------------------------------------- skips

/** An old steel skip with a sloping corrugated lid: high at its back (+z), low in front, ribs and rust. */
export const slopedSkipMesh = piece((m, seed, [w, h, d], g, look, level) => {
  const body = paint(seed, hex(look.body), { rust: 1, rusty: [0.2, 0.075, 0.03], reach: 0.3 });
  const rib = paint(seed + 1, hex(look.rib), { rust: 0.5 });
  const lid = paint(seed + 2, hex(look.lid));
  const X = w / 2 - 0.03;
  const [zb, zf] = [d / 2, 0.075 - d / 2];
  const top = (z) => 0.86 + ((z - zf) / (zb - zf)) * (h - 0.06 - 0.86);
  const side = [[zf, 0.05], [zb - 0.03, 0.05], [zb - 0.03, top(zb - 0.03)], [zf, top(zf)]];
  const n0 = level === 0 ? 8 : 1;
  for (let i = 0; i < n0; i++) cut(m, side, 0, -X + (2 * X * i) / n0, -X + (2 * X * (i + 1)) / n0, body, { skip: level === 0 ? [1, 2, 3] : [2], ends: false });
  if (level === 0) for (const [z, y] of [[zb - 0.03, top(zb - 0.03)], [zf, top(zf)]]) for (let i = 0; i < n0; i++) for (let k = 0; k < 4; k++) {
    const [a, b, c, e] = [-X + (2 * X * i) / n0, -X + (2 * X * (i + 1)) / n0, 0.05 + ((y - 0.05) * k) / 4, 0.05 + ((y - 0.05) * (k + 1)) / 4];
    quadN(m, [a, c, z], [b, c, z], [b, e, z], [a, e, z], [0, 0, Math.sign(z)], body);
  }
  for (const s of [-1, 1]) {
    const nz = level === 0 ? 5 : 1;
    const ny = level === 0 ? 4 : 1;
    for (let i = 0; i < nz; i++) for (let k = 0; k < ny; k++) {
      const Q = (u, v) => { const z = zf + (zb - 0.03 - zf) * u; return [s * X, 0.05 + (top(z) - 0.05) * v, z]; };
      quadN(m, Q(i / nz, k / ny), Q((i + 1) / nz, k / ny), Q((i + 1) / nz, (k + 1) / ny), Q(i / nz, (k + 1) / ny), [s, 0, 0], body);
    }
  }
  // The lid, a little over the front; its waves run down the slope.
  const waves = [14, 5, 1][level];
  const L = (x, z, up) => [x, top(z) + up, z];
  const [z0, z1] = [-d / 2, d / 2];
  for (let i = 0; i < waves; i++) {
    const [a, b] = [-w / 2 + (w * i) / waves, -w / 2 + (w * (i + 1)) / waves];
    const [ua, ub] = level === 2 ? [0.05, 0.05] : [i % 2 ? 0.055 : 0.03, i % 2 ? 0.03 : 0.055];
    const c = (p, q) => scale3(lid(p, q), i % 2 ? 0.8 : 1.12);
    quadN(m, L(a, z0, ua), L(b, z0, ub), L(b, z1, ub), L(a, z1, ua), [0, 1, -0.4], c);
    quadN(m, L(a, z0, 0), L(b, z0, 0), L(b, z0, ub), L(a, z0, ua), [0, 0, -1], c);
    quadN(m, L(a, z1, 0), L(b, z1, 0), L(b, z1, ub), L(a, z1, ua), [0, 0, 1], c);
    if (level === 0) quadN(m, L(a, z0, 0), L(b, z0, 0), L(b, zf, 0), L(a, zf, 0), [0, -1, 0], scale3(hex(look.lid), 0.5));
  }
  for (const s of [-1, 1]) sheet(m, [L(s * w / 2, z0, 0), L(s * w / 2, z1, 0), L(s * w / 2, z1, 0.05), L(s * w / 2, z0, 0.05)], [s, 0, 0], lid);
  // Edges and ribs of angle iron.
  const e = 0.07;
  if (level < 2) for (const s of [-1, 1]) for (const z of [zf, zb - 0.03]) {
    const front = z === zf;
    box(m, [s > 0 ? X - e : -X - 0.02, 0, front ? z - 0.02 : z - e], [s > 0 ? X + 0.02 : e - X, top(z) - 0.02, front ? z + e : z + 0.02], rib, ['py', 'ny']);
  }
  if (level === 0) {
    for (const x of [0]) box(m, [x - 0.03, 0.05, zb - 0.03], [x + 0.03, h - 0.1, zb - 0.005], rib, ['nz', 'py', 'ny']);
    box(m, [-0.03, 0.05, zf - 0.025], [0.03, 0.8, zf], rib, ['pz', 'py', 'ny']);
    for (const s of [-1, 1]) box(m, [s * 0.4 - 0.13, 0.72, zf - 0.05], [s * 0.4 + 0.13, 0.76, zf], rib, ['pz']);
  }
  box(m, [-X + 0.05, 0, zf + 0.05], [X - 0.05, 0.05, zb - 0.08], scale3(hex(look.body), 0.3), ['py', 'ny']);
});

/** A town skip on its long side (z): a body wider at the top, two black lids falling to the front (+x), a pocket for the lorry's forks at either end. */
export const townSkipMesh = piece((m, seed, [w, h, d], g, look, level) => {
  const body = paint(seed, hex(look.body), { rust: 0.3, reach: 0.4 });
  const lid = paint(seed + 1, hex(look.lid));
  const zb = 1.1;
  const front = w / 2;
  const back = -w / 2;
  // [x at the back, x at the front] at a height.
  const at = (y) => [back + 0.3 - (y / 1.2) * 0.12, front - 0.24 + (y / 1.2) * 0.17];
  const [a0, b0] = at(0.06);
  const [a1, b1] = at(1.2);
  cut(m, [[a0, 0.06], [b0, 0.06], [b1, 1.06], [b1, 1.12], [a1, 1.26], [a1, 1.12]], 2, -zb, zb, body, { skip: [3] });
  box(m, [a0 + 0.08, 0, 0.1 - zb], [b0 - 0.08, 0.06, zb - 0.1], scale3(hex(look.body), 0.3), ['py', 'ny']);
  // A rim round the top, ribs down the front.
  if (level < 2) {
    box(m, [b1 - 0.02, 1.0, -zb - 0.03], [b1 + 0.045, 1.1, zb + 0.03], body);
    for (const z of level === 0 ? [-0.78, -0.26, 0.26, 0.78] : [-0.5, 0.5]) cut(m, [[b0, 0.12], [b0 + 0.04, 0.12], [b1 + 0.03, 1.0], [b1, 1.0]], 2, z - 0.035, z + 0.035, body, { skip: [3] });
  }
  // The lids: a flat back part and a slope, each with a raised field.
  const l = (z0, z1, k) => cut(m, [[back + 0.03, 1.28 + k], [back + 0.3, h - 0.03 + k], [front - 0.32, 1.27 + k], [front, 1.12 + k], [front, 1.08], [back + 0.03, 1.22]], 2, z0, z1, lid, { skip: [] });
  if (level === 2) l(-zb - 0.02, zb + 0.02, 0);
  else {
    l(-zb - 0.02, -0.02, 0); l(0.02, zb + 0.02, 0);
    for (const s of [-1, 1]) cut(m, [[back + 0.32, h - 0.03], [front - 0.36, 1.285], [front - 0.38, 1.315], [back + 0.34, h]], 2, s > 0 ? 0.14 : -zb + 0.1, s > 0 ? zb - 0.1 : -0.14, lid, { skip: [0] });
    for (const z of level === 0 ? [-0.7, 0.7] : []) { box(m, [back, 1.1, z - 0.1], [back + 0.16, 1.378, z + 0.1], lid); }
  }
  for (const s of [-1, 1]) {
    const [q0, q1] = s > 0 ? [zb, d / 2] : [-d / 2, -zb];
    box(m, [-0.45, 0.42, q0], [0.55, 0.7, q1], body, [s > 0 ? 'nz' : 'pz']);
    if (level === 0) for (const x of [-0.45, 0.55]) quadN(m, [x + Math.sign(x) * 0.002, 0.46, q0 + 0.03], [x + Math.sign(x) * 0.002, 0.46, q1 - 0.03], [x + Math.sign(x) * 0.002, 0.66, q1 - 0.03], [x + Math.sign(x) * 0.002, 0.66, q0 + 0.03], [Math.sign(x), 0, 0], [0.01, 0.01, 0.01]);
  }
  // A blank plate on the front.
  if (level < 2) quadN(m, [at(0.45)[1] + 0.012, 0.45, 0.3], [at(0.45)[1] + 0.012, 0.45, 0.72], [at(0.8)[1] + 0.012, 0.8, 0.72], [at(0.8)[1] + 0.012, 0.8, 0.3], [1, 0, 0], hex(look.plate));
});

// ---------------------------------------------------------------- canister rack

/**
 * Four canisters on a low trolley between two bent rails. `g.head`: 'valve' (a hand wheel on a neck), 'cap' (a screwed cap) or 'guard' (a collar with two openings round the valve);
 * `g.belt`: a strap round every pair.
 */
export const canisterRackMesh = piece((m, seed, [w, h, d], g, look, level) => {
  const near = level === 0;
  const pale = paint(seed, hex(look.paint));
  const rail = paint(seed + 1, hex(look.trim));
  const dark = paint(seed + 2, hex(look.dark));
  const [X, Z] = [w / 2, d / 2];
  if (near) {
    // A pressed deck: its edge rolled over, its floor sunk, two skids whose ends slope up.
    const ring = (y, i, r = 0.07) => plan(y, X - i, i - Z, Z - i, r, 3);
    skin(m, [ring(0.14, 0.03), ring(0.17, 0), ring(0.375, 0), ring(0.4, 0.022), ring(0.4, 0.05), ring(0.378, 0.062)], pale, { wrap: true, hard: [1, 4] });
    sheet(m, ring(0.378, 0.062), [0, 1, 0], (p, n) => scale3(pale(p, n), 0.8));
    sheet(m, ring(0.14, 0.03), [0, -1, 0], (p, n) => scale3(pale(p, n), 0.45));
    for (const s of [-1, 1]) softPrism(m, 0, [[0.16 - Z, 0], [Z - 0.16, 0], [Z - 0.08, 0.07], [Z - 0.08, 0.15], [0.08 - Z, 0.15], [0.08 - Z, 0.07]], s > 0 ? 0.55 : -0.85, s > 0 ? 0.85 : -0.55, 0.012, dark, { skip: [0, 3] });
  } else {
    box(m, [-X, 0.14, -Z], [X, 0.4, Z], pale, []);
    for (const s of [-1, 1]) box(m, [s > 0 ? 0.55 : -0.85, 0, 0.1 - Z], [s > 0 ? 0.85 : -0.55, 0.14, Z - 0.1], dark, ['py', 'ny']);
  }
  const seg = [12, 6, 5][level];
  const r = 0.318;
  // [radius, height, a crease there]; a band of colour at the foot and round the shoulder.
  const rows = near ? [[r, 0.375], [r, 0.55, 1], [r - 0.012, 0.565, 1], [r - 0.012, 0.86, 1], [r, 0.875, 1], [r, 1.03], [r - 0.035, 1.085], [0.12, 1.125, 1]] : level === 1 ? [[r, 0.4], [r, 0.59], [r, 1.03], [r - 0.1, h]] : [[r, 0.4], [r, 1.08], [r - 0.1, h]];
  for (const x of [-0.43, 0.43]) for (const z of [-0.372, 0.372]) {
    if (!near) { drum(m, rows, seg, x, z, (p, q, band = 0) => (level === 2 ? mix3(rail(p, q), pale(p, q), p[1] > 0.6 && p[1] < 1 ? 1 : 0.35) : band !== 1 ? rail(p, q) : pale(p, q))); continue; }
    const put = (R, n, colour, hard, top = true) => { const P = R.map(([q, y]) => ringAt(q, y, n, 0).map((p) => [p[0] + x, p[1], p[2] + z])); skin(m, P, colour, { wrap: true, hard }); if (top) sheet(m, P[P.length - 1], [0, 1, 0], (p) => colour(p, [0, 1, 0], 9)); };
    put(rows, seg, (p, q, b) => (b === 1 || b === 2 ? pale(p, q) : rail(p, q)), rows.flatMap((q, i) => (q[2] ? [i] : [])));
    if (g.head === 'cap') put([[0.1, 1.09], [0.1, 1.17], [0.082, h]], 8, dark, [0, 1, 2]);
    else {
      put([[0.045, 1.1], [0.045, 1.14], [0.028, 1.145], [0.028, 1.19]], 6, dark, [0, 1, 2]);
      if (g.head === 'guard') {
        // A collar in two halves, open to the front and the back.
        for (const s of [-1, 1]) {
          const arc = (q, y) => Array.from({ length: 5 }, (_, i) => { const a = -1.05 + (i / 4) * 2.1; return [x + s * Math.cos(a) * q, y, z + Math.sin(a) * q]; });
          const [A, B, C, D] = [arc(0.13, 1.08), arc(0.13, h), arc(0.112, h), arc(0.112, 1.08)];
          for (let i = 0; i < 4; i++) { const n = [(A[i][0] + A[i + 1][0]) / 2 - x, 0, (A[i][2] + A[i + 1][2]) / 2 - z]; quadN(m, A[i], A[i + 1], B[i + 1], B[i], n, rail); quadN(m, B[i], B[i + 1], C[i + 1], C[i], [0, 1, 0], rail); quadN(m, C[i], C[i + 1], D[i + 1], D[i], [-n[0], 0, -n[2]], (p, q) => scale3(rail(p, q), 0.6)); }
          for (const e of [0, 4]) quadN(m, A[e], B[e], C[e], D[e], [0, 0, e ? 1 : -1], rail);
        }
      } else {
        // A hand wheel.
        put([[0.074, 1.172], [0.086, 1.182], [0.074, 1.195], [0.03, h]], 8, rail, [0, 2], true);
      }
    }
  }
  // The rails, each on two flanged feet, with a flat stay between.
  const t = 0.07;
  for (const s of [-1, 1]) {
    const z = s * (Z - 0.075);
    const y = 0.988 - t;
    const bend = near ? [[-X + t, 0.39, z], [-X + t, y - 0.19, z], [-X + t + 0.045, y - 0.065, z], [-X + t + 0.17, y, z]] : [[-X + t, 0.4, z], [-X + t, y - 0.12, z], [-X + t + 0.12, y, z]];
    const path = [...bend, ...bend.map(([a, b, c]) => [-a, b, c]).reverse()];
    tube(m, path, t, near ? 7 : level === 1 ? 3 : 4, rail, { phase: level === 1 ? Math.PI / 6 : Math.PI / 4 });
    if (level < 2) box(m, [-X + t, 0.6, z - 0.025], [X - t, 0.68, z + 0.025], pale, near ? ['px', 'nx'] : ['px', 'nx', 'ny', 'py']);
    if (near && g.belt) {
      // A strap round both canisters of this side, drawn to the stay.
      const R = r + 0.006;
      for (const x of [-0.43, 0.43]) { const P = [0.72, 0.775].map((q) => ringAt(R, q, seg, 0).map((p) => [p[0] + x, p[1], p[2] + s * 0.372])); skin(m, P, dark, { wrap: true }); }
    }
  }
});

// ---------------------------------------------------------------- station table

/** A station's table on one foot: a top with its corners cut, a coloured edge round a pale field, a dark pedestal. */
export const stationTableMesh = piece((m, seed, [w, h, d], g, look, level) => {
  const dark = paint(seed, hex(look.dark));
  const edge = paint(seed + 1, hex(look.trim));
  const pale = paint(seed + 2, hex(look.paint));
  const [X, Z] = [w / 2, d / 2];
  block(m, X - 0.113, Z - 0.113, 0.16, 0, 0.26, dark, { lean: -0.03 });
  block(m, X - 0.21, Z - 0.21, 0.14, 0.26, 0.66, dark, { top: false });
  if (level < 2) for (const s of [-1, 1]) {
    quadN(m, [-0.75, 0.34, s * (Z - 0.205)], [0.75, 0.34, s * (Z - 0.205)], [0.75, 0.56, s * (Z - 0.205)], [-0.75, 0.56, s * (Z - 0.205)], [0, 0, s], scale3(hex(look.dark), 1.7));
    if (level === 0) for (const x of [-0.6, -0.2, 0.2, 0.6]) box(m, [x - 0.12, 0.4, s > 0 ? Z - 0.205 : -Z + 0.19], [x + 0.12, 0.5, s > 0 ? Z - 0.19 : -Z + 0.205], hex(look.light), [s > 0 ? 'nz' : 'pz']);
  }
  // Underside, edge, field.
  const under = [[X, Z - 0.2], [X - 0.2, Z], [0.2 - X, Z], [-X, Z - 0.2], [-X, 0.2 - Z], [0.2 - X, -Z], [X - 0.2, -Z], [X, 0.2 - Z]];
  sheet(m, under.map(([x, z]) => [x * 0.94, 0.66, z * 0.94]), [0, -1, 0], scale3(hex(look.dark), 0.6));
  if (level === 0) block(m, X * 0.94, Z * 0.94, 0.19, 0.66, 0.72, edge, { lean: 0.04, top: false });
  block(m, X, Z, 0.2, level === 0 ? 0.72 : 0.66, h - 0.012, edge);
  block(m, X - 0.1, Z - 0.1, 0.17, h - 0.012, h, pale);
});

// ---------------------------------------------------------------- flag

/** A flag on a wooden pole in a stone foot, the cloth toward -x, held by two iron bands; plain cloth with a border. */
export const poleFlagMesh = piece((m, seed, [w, h, d], g, look, level) => {
  const X = 0.895;
  const n = noise3(seed);
  const stone = hex(look.stone);
  const rock = (p) => scale3(stone, (1 + 0.16 * n(p[0] * 5, p[1] * 5, p[2] * 5)) * groundShade(p[1], 0.35, 0.72));
  const wood = hex(look.wood);
  const pole = (p) => scale3(wood, 1 + 0.2 * n(p[0] * 9, p[1] * 1.6, p[2] * 9));
  const iron = hex(look.iron);
  const seg = [8, 6, 4][level];
  drum(m, level === 2 ? [[0.25, 0], [0.18, 0.72]] : [[0.25, 0], [0.245, 0.1], [0.19, 0.66], [0.165, 0.72]], level === 2 ? 4 : 6, X, 0, rock, { phase: 0.3 });
  drum(m, [[0.085, 0.7], [0.075, 2.2], [0.06, h - 0.22]], seg, X, 0, pole, { cap: false });
  drum(m, level === 0 ? [[0.065, h - 0.24], [0.1, h - 0.2], [0.1, h - 0.14], [0.05, h - 0.08], [0.012, h]] : [[0.09, h - 0.22], [0.09, h - 0.12], [0.01, h]], seg, X, 0, () => iron);
  if (level < 2) for (const y of [2.32, 3.42]) drum(m, [[0.1, y], [0.1, y + 0.09]], seg, X, 0, () => scale3(iron, 1.2));
  // The cloth: a hoist line at the pole, waves that grow toward the fly, the lower corner hanging.
  const [cloth, border] = [hex(look.cloth), hex(look.border)];
  // (Rows and columns lie on the border's inner edge at every level, so that it stays where it is from far off.)
  const us = [[0, 0.09, 0.18, 0.27, 0.36, 0.45, 0.54, 0.63, 0.72, 0.81, 0.9, 1], [0, 0.22, 0.45, 0.68, 0.9, 1], [0, 0.45, 0.9, 1]][level];
  const vs = level === 0 ? [0, 0.18, 0.5, 0.82, 1] : [0, 0.18, 0.82, 1];
  const [nu, nv] = [us.length - 1, vs.length - 1];
  const [x0, x1] = [X - 0.06, -w / 2];
  const rows = Array.from({ length: nv + 1 }, (_, j) => Array.from({ length: nu + 1 }, (_, i) => {
    const [u, v] = [us[i], vs[j]];
    const swing = Math.sin(u * 7.2 + v * 0.8) * 0.36 * u + 0.05 * Math.sin(u * 15 + 2);
    return [x0 + (x1 - x0) * u * (1 - 0.03 * v), 2.36 + 1.14 * v - 0.2 * u * u - 0.05 * u * (1 - v), swing];
  }));
  const dye = (p, rim) => {
    const u = clamp01((x0 - p[0]) / (x0 - x1));
    return scale3(mix3(cloth, border, rim), 0.86 + 0.24 * clamp01(0.5 + 0.5 * Math.sin(u * 7.2 + 1.2)));
  };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) for (const s of [1, -1]) {
    const o = s * 0.004;
    const q = (a, b) => { const p = rows[a][b]; return [p[0], p[1], p[2] + o]; };
    const mid = q(j, i).map((c, k) => (c + q(j + 1, i + 1)[k]) / 2);
    quadN(m, q(j, i), q(j, i + 1), q(j + 1, i + 1), q(j + 1, i), [0, 0, s], scale3(dye(mid, j === 0 || j === nv - 1 || i === nu - 1 ? 1 : 0), s > 0 ? 1 : 0.86));
  }
});

// ---------------------------------------------------------------- grave mound

/** A mound of turned earth over a grave, long in z, clods along its edge. */
export const graveMoundMesh = piece((m, seed, [w, h, d], g, look, level) => {
  const n = noise3(seed);
  const r = rng(seed);
  const [X, Z] = [w / 2 - 0.12, d / 2 - 0.12];
  const [earth, dry, moss] = [hex(look.earth), hex(look.dry), hex(look.moss)];
  const c = (p, q = [0, 1, 0]) => {
    const k = clamp01(0.5 + 0.9 * n(p[0] * 2.3, 3, p[2] * 2.3));
    return scale3(mix3(mix3(earth, dry, k), moss, 0.55 * clamp01(1.3 * n(p[0] * 1.3, 8, p[2] * 1.3) + 0.1)), (0.85 + 0.25 * q[1]) * groundShade(p[1], 0.15, 0.75));
  };
  const seg = [22, 14, 8][level];
  const R = (a) => 1 + 0.09 * n(Math.cos(a) * 2, 1, Math.sin(a) * 2);
  const ring = (k, y) => Array.from({ length: seg }, (_, i) => {
    const a = -(i / seg) * Math.PI * 2;
    const [cs, sn] = [Math.cos(a), Math.sin(a)];
    // (Squarer than an oval.)
    const f = 1 / Math.max(0.0001, (Math.abs(cs) ** 2.8 + Math.abs(sn) ** 2.8) ** (1 / 2.8));
    const [x, z] = [cs * f * X * k * R(a), sn * f * Z * k * R(a)];
    return [x, Math.max(0, y + (y > 0.02 ? 0.045 * n(x * 2.6, 5, z * 2.6) : 0)), z];
  });
  const rows = level === 2 ? [[1, 0], [0.72, 0.24], [0.3, 0.33]] : [[1, 0], [0.92, 0.12], [0.74, 0.24], [0.46, 0.32], [0.2, 0.35]];
  const rings = rows.map(([k, y]) => ring(k, y).reverse());
  skin(m, rings, c, { wrap: true });
  const last = rings[rings.length - 1];
  const top = [0, h - 0.03, 0];
  for (let i = 0; i < seg; i++) triN(m, last[i], last[(i + 1) % seg], top, [0, 1, 0], c);
  // Clods.
  for (let i = 0; i < [16, 7, 0][level]; i++) {
    const a = r() * Math.PI * 2;
    const s = 0.07 + r() * 0.08;
    const [x, z] = [Math.cos(a) * X * 0.94, Math.sin(a) * Z * 0.94];
    const base = ringAt(s, 0, 5, r() * 3).map((p) => [p[0] + x, 0, p[2] + z]);
    const tip = [x + (r() - 0.5) * 0.04, s * 1.1, z + (r() - 0.5) * 0.04];
    for (let k = 0; k < 5; k++) { const [p, q] = [base[k], base[(k + 1) % 5]]; triN(m, p, q, tip, [(p[0] + q[0]) / 2 - x, s, (p[2] + q[2]) / 2 - z], scale3(c([x + k, 0.3, z]), 0.8 + 0.1 * k)); }
  }
});

// ---------------------------------------------------------------- pumpkin

/** A carved pumpkin, its face to +z: ribs, a bent stalk, two eyes, a nose and a jagged mouth with a low glow in them. */
export const pumpkinMesh = piece((m, seed, [w, h, d], g, look, level) => {
  const R = w / 2;
  const ribs = 10;
  const seg = [40, 20, 10][level];
  const n = noise3(seed);
  const [skinC, deep] = [hex(look.skin), hex(look.groove)];
  const H = h * 0.8;
  const rad = (a, t) => {
    const groove = level === 2 ? 0 : Math.abs(Math.sin((a * ribs) / 2)) ** 0.5;
    const k = Math.sin(Math.PI * (0.1 + 0.83 * t)) ** 0.62;
    return R * k * (level === 2 ? 0.97 : 0.89 + 0.11 * groove);
  };
  const ts = level === 0 ? [0, 0.1, 0.25, 0.45, 0.65, 0.82, 0.94, 1] : level === 1 ? [0, 0.2, 0.5, 0.8, 1] : [0, 0.4, 0.8, 1];
  // `a` runs from +z toward +x.
  const P = (a, t, out = 0) => { const r = rad(a, t) + out; return [Math.sin(a) * r, t * H, Math.cos(a) * r]; };
  const rings = ts.map((t) => Array.from({ length: seg }, (_, i) => P((-(i + 0.5) / seg) * Math.PI * 2, t)));
  const shade = (p) => {
    const a = Math.atan2(p[0], p[2]);
    const gr = Math.abs(Math.sin((a * ribs) / 2)) ** 0.7;
    return scale3(mix3(deep, skinC, level === 2 ? 0.8 : gr), (0.95 + 0.14 * n(p[0] * 7, p[1] * 7, p[2] * 7)) * groundShade(p[1], 0.12, 0.72));
  };
  skin(m, rings, shade, { wrap: true });
  sheet(m, rings[rings.length - 1], [0, 1, 0], scale3(deep, 0.9));
  // The stalk.
  const stalk = hex(look.stalk);
  tube(m, level === 2 ? [[0, H - 0.02, 0], [0.03, h - 0.01, 0]] : [[0, H - 0.02, 0], [0.005, H + 0.04, 0], [0.04, h - 0.015, 0.01]], level === 2 ? 0.04 : [0.055, 0.032, 0.036], level === 0 ? 7 : 4, stalk, { caps: true });
  // The face, flat pieces a little off the skin.
  if (level === 2) return;
  const glow = hex(look.glow);
  // (On the curve the ribs' backs make, so that no groove cuts through an eye.)
  const spot = ([a, t], out = 0.006) => { const r = R * Math.sin(Math.PI * (0.1 + 0.83 * t)) ** 0.62 + out; return [Math.sin(a) * r, t * H, Math.cos(a) * r]; };
  const flat = (pts, c = glow, o = 0.007) => {
    const Q = pts.map((p) => spot(p, o));
    const mid = Q.reduce((s, q) => s.map((v, k) => v + q[k] / Q.length), [0, 0, 0]);
    for (let i = 1; i + 1 < Q.length; i++) triN(m, Q[0], Q[i], Q[i + 1], [mid[0], 0.05, mid[2]], c);
  };
  for (const s of [-1, 1]) {
    flat([[s * 0.2, 0.58], [s * 0.42, 0.58], [s * 0.62, 0.6], [s * 0.42, 0.8]]);
  }
  flat([[-0.08, 0.47], [0, 0.47], [0.08, 0.47], [0, 0.56]]);
  // The mouth, in strips, with teeth left standing.
  const mouth = [[-0.72, 0.42, 0.4], [-0.5, 0.36, 0.26], [-0.3, 0.36, 0.2], [-0.29, 0.29, 0.2], [-0.12, 0.29, 0.18], [-0.11, 0.35, 0.18], [0.1, 0.35, 0.18], [0.11, 0.35, 0.25], [0.28, 0.35, 0.26], [0.29, 0.35, 0.2], [0.5, 0.36, 0.26], [0.72, 0.42, 0.4]];
  for (let i = 0; i + 1 < mouth.length; i++) flat([[mouth[i][0], mouth[i][1]], [mouth[i + 1][0], mouth[i + 1][1]], [mouth[i + 1][0], mouth[i + 1][2]], [mouth[i][0], mouth[i][2]]]);
});

// ---------------------------------------------------------------- round shield

/**
 * A round shield for a wall, its front to +z: boards jointed side by side and a little domed, a rim, a boss on a flange with rivets, its iron bare of the wood's grain. `g.rim`: 'iron'
 * (a rolled band with clips) or 'hide' (a raw hide edge, stitched); `g.bars`: 'cross' (four straps that widen towards the boss), 'two' (bars across the boards) or 'none'.
 */
export const roundShieldMesh = piece((m, seed, [w, , d], g, look, level) => {
  const R = w / 2;
  const near = level === 0;
  const n = noise3(seed);
  const wood = hex(look.wood);
  const field = hex(look.field);
  const metal = hex(look.iron);
  const iron = (k = 1) => (p) => scale3(metal, k * (1 + 0.14 * n(p[0] * 8, p[1] * 8, p[2] * 8)));
  const hide = hex(look.hide ?? '#8a7355');
  const seg = [24, 12, 8][level];
  const ring = (r, z, k = seg) => Array.from({ length: k }, (_, i) => { const a = (i / k) * Math.PI * 2; return [Math.cos(a) * r, R + Math.sin(a) * r, z]; });
  const zb = -d / 2;
  // The boards: each with its edges eased, higher towards the middle.
  const rin = R * 0.9;
  const dome = (y) => zb + 0.062 + 0.02 * Math.sqrt(Math.max(0, 1 - (y / R) ** 2));
  if (!near) sheet(m, ring(R * 0.88, zb + 0.075), [0, 0, 1], field);
  else {
    const boards = 7;
    const e = 0.006;
    for (let i = 0; i < boards; i++) {
      const [x0, x1] = [-rin + (2 * rin * i) / boards, -rin + (2 * rin * (i + 1)) / boards];
      const tone = 0.86 + 0.26 * clamp01(0.5 + n(i * 3.3, 1, 4));
      const Y = (x) => Math.sqrt(Math.max(0, rin * rin - x * x));
      const c = (p) => scale3(field, tone * (1 + 0.14 * n(p[0] * 24, p[1] * 3, 1)));
      const z = dome((x0 + x1) / 2);
      along(m, [0, 1, 0], () => {
        const xs = [x0 + e, (x0 + x1) / 2, x1 - e];
        sheet(m, [...xs.map((x) => [x, R - Y(x), z]), ...[...xs].reverse().map((x) => [x, R + Y(x), z])], [0, 0, 1], c);
        for (const [a, b, s] of [[x0, x0 + e, -1], [x1, x1 - e, 1]]) if (Math.abs(a) < rin - 0.001) quadN(m, [a, R - Y(b), zb + 0.054], [a, R + Y(b), zb + 0.054], [b, R + Y(b), z], [b, R - Y(b), z], [s, 0, 1], (p) => scale3(field, tone * 0.5));
      });
    }
  }
  along(m, [0, 1, 0], () => sheet(m, ring(R * 0.88, zb + 0.012, near ? 16 : seg), [0, 0, -1], wood));
  // The rim: a band rolled over the boards' edge.
  const zr = zb + 0.105;
  const isHide = g.rim === 'hide';
  const rows = near ? [[0.9, zb], [1, zb + 0.004], [1, zr - 0.03], [0.985, zr - 0.01], [0.955, zr], [isHide ? 0.9 : 0.885, zr - 0.004], [isHide ? 0.875 : 0.875, zr - 0.05]] : [[0.88, zb], [1, zb], [1, zr], [0.88, zr], [0.86, zb + 0.07]];
  const edge = () => skin(m, rows.map(([r, z]) => ring(r * R, z).reverse()), (p, q, b) => scale3(isHide ? hide : metal, (b === 0 ? 0.6 : b === rows.length - 2 ? 0.7 : 1) * (1 + 0.14 * n(p[0] * 9, p[1] * 9, p[2] * 9))), { wrap: true, hard: near ? [1] : [1, 2, 3] });
  bare(m, () => {
    edge();
    // The boss on its flange.
    const bs = [14, 6, 5][level];
    const top = d / 2;
    const b = near ? [[0.172, zb + 0.07], [0.172, zb + 0.094], [0.166, zb + 0.098], [0.112, zb + 0.1], [0.106, zb + 0.112], [0.1, zb + 0.145], [0.076, zb + 0.183], [0.036, zb + 0.206], [0.014, zb + 0.212], [0.012, top - 0.002]] : [[0.165, zb + 0.07], [0.12, zb + 0.1], [0.08, zb + 0.19]];
    skin(m, b.map(([r, z]) => ring(r, z, bs).reverse()), (p, q, k) => iron(near ? (k < 3 ? 0.95 : 1.12) : 1.1)(p), { wrap: true, hard: near ? [1, 3, 8] : [1] });
    fan(m, ring(b[b.length - 1][0], b[b.length - 1][1], bs), [0, 0, 1], iron(1.2), [0, R, top]);
    const stud = (r, a, z, s = 0.0125, c = iron(1.35)) => { const [x, y] = [Math.cos(a) * r, R + Math.sin(a) * r]; const q = Array.from({ length: 5 }, (_, k) => [x + Math.cos(k * 1.2566) * s, y + Math.sin(k * 1.2566) * s, z]); for (let k = 0; k < 5; k++) { const j = (k + 1) % 5; triN(m, q[k], q[j], [x, y, z + s * 0.8], [(q[k][0] + q[j][0]) / 2 - x, (q[k][1] + q[j][1]) / 2 - y, 0.01], c); } };
    if (near) for (let i = 0; i < 6; i++) stud(0.14, (i / 6) * Math.PI * 2 + 0.26, zb + 0.0985);
    // Straps.
    const strap = (a, r0, r1, t0, t1, z) => {
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const q = (r, o, k) => [c * r - s * o, R + s * r + c * o, k];
      quadN(m, q(r0, -t0, z), q(r1, -t1, z), q(r1, t1, z), q(r0, t0, z), [0, 0, 1], iron(0.98));
      if (near) for (const o of [-1, 1]) quadN(m, q(r0, o * t0, z), q(r1, o * t1, z), q(r1, o * (t1 + 0.004), z - 0.022), q(r0, o * (t0 + 0.004), z - 0.022), [-s * o, c * o, 0.2], iron(0.8));
    };
    if (g.bars === 'two') {
      // Two flat bars across the boards, bent over them.
      if (level < 2) for (const s of [-1, 1]) {
        const y = R + s * 0.22;
        const x = Math.sqrt((R * 0.88) ** 2 - 0.22 ** 2);
        const [z, t] = [zb + 0.09, 0.024];
        quadN(m, [-x, y - t, z], [x, y - t, z], [x, y + t, z], [-x, y + t, z], [0, 0, 1], iron(0.98));
        if (near) { for (const o of [-1, 1]) quadN(m, [-x, y + o * t, z], [x, y + o * t, z], [x, y + o * (t + 0.004), z - 0.026], [-x, y + o * (t + 0.004), z - 0.026], [0, o, 0.2], iron(0.8)); for (const u of [-0.22, 0, 0.22]) stud(Math.hypot(u, 0.22), Math.atan2(s * 0.22, u), z); }
      }
    } else if (g.bars !== 'none' && level < 2) for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2; strap(a, 0.15, R * 0.9, near ? 0.034 : 0.022, near ? 0.018 : 0.022, zb + 0.09); if (near) stud(R * 0.68, a, zb + 0.09); }
    if (near && !isHide) for (let i = 0; i < 12; i++) {
      // A clip over the band between the straps, a rivet in it.
      const a = ((i + 0.5) / 12) * Math.PI * 2;
      if (i % 3 !== 1) stud(R * 0.92, a, zr - 0.001);
      else { const [c, s] = [Math.cos(a), Math.sin(a)]; const q = (r, o, z) => [c * r - s * o, R + s * r + c * o, z]; quadN(m, q(R * 0.8, -0.022, zb + 0.09), q(R * 0.975, -0.028, zr + 0.004), q(R * 0.975, 0.028, zr + 0.004), q(R * 0.8, 0.022, zb + 0.09), [c * -0.1, s * -0.1, 1], iron(1.12)); for (const o of [-1, 1]) quadN(m, q(R * 0.8, o * 0.022, zb + 0.09), q(R * 0.975, o * 0.028, zr + 0.004), q(R * 0.975, o * 0.028, zr - 0.03), q(R * 0.8, o * 0.022, zb + 0.07), [-s * o, c * o, 0], iron(0.8)); stud(R * 0.86, a, zr); }
    }
    if (near && isHide) for (let i = 0; i < 20; i++) {
      // Stitches over the hide's edge.
      const a = ((i + 0.5) / 20) * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const q = (r, o, z) => [c * r - s * o, R + s * r + c * o, z];
      quadN(m, q(R * 0.862, -0.006, zr - 0.016), q(R * 0.95, 0.003, zr + 0.003), q(R * 0.95, 0.013, zr + 0.003), q(R * 0.862, 0.004, zr - 0.016), [0, 0, 1], scale3(hide, 0.42));
    }
  });

});
