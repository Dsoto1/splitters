// Oddments (kit-prop type `oddments`, docs/CONTENT_PIPELINE.md, "Kit props"; docs/coordination/2026-12-29-oddments.md): what no other family took over
// from the old packs: pipes in a transport rack, a tall bookcase, a fusion generator, two skips with a lid, a rack of canisters, a station table, a flag on
// a pole in a stone foot, a grave mound, a carved pumpkin and a round shield. Each has the size, the front and about the outline of the piece it can
// stand in for. Nothing is written on any of them.
import { noise3 } from '../env/noise.mjs';
import { rng as stream } from '../env/rng.mjs';
import { Mesh, box, clamp01, groundShade, hex, mix3, quadN, scale3, triN } from './geom.mjs';
import { along, fill, ringAt, sheet, skin, tube as shellTube } from './vessel.mjs';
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
function cut(m, pts, ax, a, b, colour, { ends = true, skip = [] } = {}) {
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
function block(m, x, z, c, y0, y1, colour, { lean = 0, top = true, topColour = colour } = {}) {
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
function drum(m, rows, seg, cx, cz, colour, { cap = true, phase = 0 } = {}) {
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

/** A fusion generator: a stepped plinth, a finned core between two leaning frames, a coil housing on either side with a lit window. */
export const generatorMesh = piece((m, seed, [w, h, d], g, look, level) => {
  const pale = paint(seed, hex(look.paint), { rust: look.rust ?? 0 });
  const frame = paint(seed + 1, hex(look.trim), { rust: look.rust ?? 0 });
  const dark = paint(seed + 2, hex(look.dark));
  const lit = hex(look.light);
  const [X, Z] = [w / 2, d / 2];
  block(m, X, Z, 0.14, 0, 0.6, pale);
  block(m, X - 0.13, Z - 0.13, 0.12, 0.6, 0.7, dark);
  const wedge = (z0, z1, y0, y1) => [[-z0, y0], [z0, y0], [z1, y1], [-z1, y1]];
  // The core, and the two frames over it.
  cut(m, wedge(1.12, 0.6, 0.7, 1.62), 0, -0.36, 0.36, pale, { ends: false, skip: [0] });
  for (const s of [-1, 1]) {
    const [a, b] = s > 0 ? [0.35, 0.7] : [-0.7, -0.35];
    cut(m, wedge(1.294, 0.66, 0.7, h), 0, a, b, frame, { skip: [0] });
    const [c, e] = s > 0 ? [0.7, 0.922] : [-0.922, -0.7];
    cut(m, wedge(0.75, 0.5, 0.7, 1.3), 0, c, e, pale, { skip: [0] });
    if (level < 2) {
      const x = s * 0.93;
      quadN(m, [x, 0.86, -0.36], [x, 0.86, 0.36], [x, 1.1, 0.3], [x, 1.1, -0.3], [s, 0, 0], lit);
      const vx = s * (X + 0.004);
      for (const z of level === 0 ? [-0.9, -0.45, 0, 0.45, 0.9] : [0]) {
        const q = level === 0 ? 0.16 : 1.1;
        quadN(m, [vx, 0.16, z - q], [vx, 0.16, z + q], [vx, 0.42, z + q], [vx, 0.42, z - q], [s, 0, 0], hex(look.dark));
      }
    }
  }
  if (level === 0) {
    // Fins over the core's slopes, a pipe along its top, bolts of the plinth.
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
      const k = (i + 0.5) / 6;
      const [z, y] = [s * (1.12 - 0.52 * k), 0.7 + 0.92 * k];
      box(m, [-0.33, y - 0.03, s > 0 ? z - 0.06 : z - 0.1], [0.33, y + 0.03, s > 0 ? z + 0.1 : z + 0.06], dark);
    }
    tube(m, [[0, 1.66, -0.6], [0, 1.66, 0.6]], 0.1, 8, frame, { caps: true });
    for (const s of [-1, 1]) for (const q of [-1, 1]) drum(m, [[0.05, 0.7], [0.05, 0.74]], 6, s * (X - 0.27), q * (Z - 0.27), frame);
  }
});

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

/** Four canisters on a low trolley between two bent rails. */
export const canisterRackMesh = piece((m, seed, [w, h, d], g, look, level) => {
  const pale = paint(seed, hex(look.paint));
  const rail = paint(seed + 1, hex(look.trim));
  const dark = paint(seed + 2, hex(look.dark));
  const [X, Z] = [w / 2, d / 2];
  box(m, [-X, 0.14, -Z], [X, 0.4, Z], pale, []);
  for (const s of [-1, 1]) box(m, [s > 0 ? 0.55 : -0.85, 0, 0.1 - Z], [s > 0 ? 0.85 : -0.55, 0.14, Z - 0.1], dark, ['py', 'ny']);
  const seg = [12, 6, 5][level];
  for (const x of [-0.44, 0.44]) for (const z of [-0.33, 0.33]) {
    const r = 0.27;
    const rows = level === 0 ? [[r - 0.04, 0.4], [r, 0.44], [r, 0.58], [r - 0.02, 0.6], [r - 0.02, 0.92], [r, 0.94], [r, 1.08], [r - 0.07, 1.16], [0.1, 1.16], [0.1, h]] : level === 1 ? [[r, 0.4], [r, 0.59], [r, 0.94], [r - 0.08, h]] : [[r, 0.4], [r, 1.05], [r - 0.08, h]];
    drum(m, rows, seg, x, z, (p, q, band = 0) => (level === 2 ? mix3(rail(p, q), pale(p, q), p[1] > 0.6 && p[1] < 1 ? 1 : 0.35) : (level === 1 ? band !== 1 : p[1] < 0.595 || p[1] > 0.93) ? rail(p, q) : pale(p, q)));
  }
  // The rails.
  const t = 0.075;
  for (const s of [-1, 1]) {
    const z = s * (Z - t);
    const y = 0.988 - t;
    const bend = level === 0 ? [[-X + t, 0.4, z], [-X + t, y - 0.2, z], [-X + t + 0.06, y - 0.06, z], [-X + t + 0.2, y, z]] : [[-X + t, 0.4, z], [-X + t, y - 0.12, z], [-X + t + 0.12, y, z]];
    const path = [...bend, ...bend.map(([a, b, c]) => [-a, b, c]).reverse()];
    tube(m, path, t, level === 0 ? 8 : 4, rail, { phase: Math.PI / 4 });
    if (level < 2) box(m, [-X + t, 0.6, z - 0.025], [X - t, 0.68, z + 0.025], pale, ['px', 'nx']);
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

/** A round shield of boards for a wall, its front to +z: an iron rim with rivets, a boss, iron straps. */
export const roundShieldMesh = piece((m, seed, [w, h, d], g, look, level) => {
  const R = w / 2;
  const n = noise3(seed);
  const wood = hex(look.wood);
  const field = hex(look.field);
  const iron = (k = 1) => (p) => scale3(hex(look.iron), k * (1 + 0.16 * n(p[0] * 8, p[1] * 8, p[2] * 8)));
  const seg = [28, 12, 8][level];
  const ring = (r, z) => Array.from({ length: seg }, (_, i) => { const a = (i / seg) * Math.PI * 2; return [Math.cos(a) * r, R + Math.sin(a) * r, z]; });
  const zb = -d / 2;
  const band = (A, B, want, c) => { for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; const mid = [A[i][0] + A[j][0], A[i][1] + A[j][1] - 2 * R, 0]; quadN(m, A[i], A[j], B[j], B[i], want(mid), c); } };
  const out = (p) => [p[0], p[1], 0];
  const inn = (p) => [-p[0], -p[1], 0.01];
  const fwd = () => [0, 0, 1];
  // Boards, front and back: strips across.
  const boards = [8, 1, 1][level];
  const rin = R * 0.88;
  for (const [z, s] of [[zb + 0.075, 1], [zb + 0.012, -1]]) for (let i = 0; i < boards; i++) {
    const [y0, y1] = [-rin + (2 * rin * i) / boards, -rin + (2 * rin * (i + 1)) / boards];
    const tone = 0.85 + 0.3 * clamp01(0.5 + n(i * 3.3, 1, 4));
    const c = s > 0 ? field : wood;
    if (level > 0) { sheet(m, ring(rin, z), [0, 0, s], c); break; }
    const X = (y) => Math.sqrt(Math.max(0, rin * rin - y * y));
    const pts = [];
    const cutN = 3;
    for (let k = 0; k <= cutN; k++) { const y = y0 + ((y1 - y0) * k) / cutN; pts.push([X(y), R + y, z]); }
    for (let k = cutN; k >= 0; k--) { const y = y0 + ((y1 - y0) * k) / cutN; pts.push([-X(y), R + y, z]); }
    along(m, [1, 0, 0], () => sheet(m, pts.filter((p, k) => k === 0 || Math.hypot(p[0] - pts[k - 1][0], p[1] - pts[k - 1][1]) > 1e-6), [0, 0, s], (p) => scale3(c, tone * (1 + 0.12 * n(p[0] * 3, p[1] * 20, 1)))));
  }
  // The rim.
  const zr = zb + 0.12;
  band(ring(R, zb), ring(R, zr - 0.02), out, iron(0.9));
  band(ring(R, zr - 0.02), ring(R * 0.96, zr), (p) => [p[0], p[1], 1], iron(1.1));
  band(ring(R * 0.96, zr), ring(R * 0.84, zr), fwd, iron(1));
  band(ring(R * 0.84, zr), ring(R * 0.84, zb + 0.07), inn, iron(0.7));
  band(ring(R, zb), ring(R * 0.85, zb), () => [0, 0, -1], iron(0.7));
  if (level === 0) band(ring(R * 0.85, zb), ring(R * 0.85, zb + 0.013), inn, iron(0.6));
  // The boss.
  const bs = [12, 6, 5][level];
  const b = level === 0 ? [[0.17, zb + 0.07], [0.165, zb + 0.095], [0.12, zb + 0.1], [0.105, zb + 0.16], [0.065, zb + 0.205], [0.012, d / 2]] : [[0.165, zb + 0.07], [0.12, zb + 0.1], [0.08, zb + 0.19], [0.012, d / 2]];
  for (let k = 0; k + 1 < b.length; k++) for (let i = 0; i < bs; i++) {
    const p = (q, e) => { const a = ((i + e) / bs) * Math.PI * 2; return [Math.cos(a) * b[q][0], R + Math.sin(a) * b[q][0], b[q][1]]; };
    const [A, B, C, D] = [p(k, 0), p(k, 1), p(k + 1, 1), p(k + 1, 0)];
    quadN(m, A, B, C, D, [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2 - R, 0.12], iron(1.05 + 0.1 * k));
  }
  if (level === 0) {
    for (let i = 0; i < 12; i++) {
      const a = ((i + 0.5) / 12) * Math.PI * 2;
      const [x, y] = [Math.cos(a) * R * 0.9, R + Math.sin(a) * R * 0.9];
      const q = Array.from({ length: 4 }, (_, k) => [x + Math.cos((k * Math.PI) / 2) * 0.017, y + Math.sin((k * Math.PI) / 2) * 0.017, zr + 0.002]);
      for (let k = 0; k < 4; k++) triN(m, q[k], q[(k + 1) % 4], [x, y, zr + 0.014], [q[k][0] + q[(k + 1) % 4][0] - 2 * x, q[k][1] + q[(k + 1) % 4][1] - 2 * y, 0.02], iron(1.4));
    }
  }
  // Two straps across the boards.
  if (level < 2) for (const [ux, uy] of [[1, 0], [0, 1]]) for (const s of [-1, 1]) {
    const [r0, r1, t, z] = [0.15, R * 0.86, 0.022, zb + 0.087];
    const q = (r, o) => [s * ux * r + uy * o, R + s * uy * r + ux * o, z];
    quadN(m, q(r0, -t), q(r1, -t), q(r1, t), q(r0, t), [0, 0, 1], iron(0.95));
  }
});
