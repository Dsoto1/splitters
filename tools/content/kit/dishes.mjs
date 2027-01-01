// A station's outdoor gear (kit-prop type `station`, docs/CONTENT_PIPELINE.md, "Kit props"; docs/coordination/2027-01-01-last-old-pieces.md): two dish
// aerials from one builder, a transmitter on a skid and a slot vent. Each collides as the old piece it can stand in for does, and is drawn round those
// boxes. No marks, no writing, nothing blinks.
import { box, clamp01, hex, quadN, scale3 } from './geom.mjs';
import { rect, stacked } from './garden.mjs';
import { spun } from './house.mjs';
import { paint, piece } from './oddments.mjs';
import { sheet, tube } from './vessel.mjs';

const TAU = Math.PI * 2;
/** A rectangle with cut corners at height y round (cx, cz). */
const cham = (x, z, y, k, cx = 0, cz = 0) => [[x - k, z], [k - x, z], [-x, z - k], [-x, k - z], [k - x, -z], [x - k, -z], [x, k - z], [x, z - k]].map(([a, b]) => [cx + a, y, cz + b]);

/**
 * A dish on its mount, looking up and towards −z. Settings `g`: `dish` { at [y, z] (its rim's middle), look [y, z] (where it looks), r, deep, back (half
 * the width of its flat back), lip }, `feed` (how far its horn stands before its back), `ribs`, `mount` ('column' | 'feet'), `foot` [z of its middle, …
 * the mount's own], `boxes`. `look`: `dish`, `inside`, `mount`, `dark`, `mark` (the horn's cap).
 */
export const dishMesh = piece((m, seed, size, g, look, level) => {
  const near = level === 0;
  const [white, inner, steel, dark, mark] = [look.dish, look.inside, look.mount, look.dark, look.mark].map(hex);
  const [W, M, D] = [paint(seed, white, { rust: 0.12 }), paint(seed + 1, steel, { rust: 0.25 }), paint(seed + 2, dark)];
  const { at: [cy, cz], look: [ny, nz], r, deep, back, lip } = g.dish;
  const n = [0, ny, nz];
  const o = [0, cy, cz];
  // In the dish's own frame: `a` round it, `q` out from its axis, `t` along where it looks.
  const P = (a, q, t) => [Math.cos(a) * q, cy + n[1] * t + Math.sin(a) * q * -n[2], cz + n[2] * t + Math.sin(a) * q * n[1]];
  const bowl = (q) => -deep + deep * ((q - back) / (r - back)) ** 2 * Math.sign(q - back);
  const seg = [24, 9, 7][level];
  const steps = [[0.3, 0.6, 0.85], [0.55], []][level].map((k) => back + (r - back) * k);
  const wall = g.dish.thick;
  const out = [[back, -deep], ...steps.map((q) => [q, bowl(q)]), [r, 0]];
  const inn = [...(near ? [[r, lip]] : []), [r - lip, lip], ...[...steps].reverse().map((q) => [q - wall * 0.4, bowl(q) + wall]), [back, -deep + wall]];
  const rows = [...out, ...inn];
  spun(m, o, n, rows, seg, (p, q, b) => {
    if (b < out.length) return scale3(W(p), 0.9);
    const d = (p[1] - cy) * n[1] + (p[2] - cz) * n[2];
    const ring = Math.hypot(p[0], Math.sqrt(Math.max(0, (p[1] - cy) ** 2 + (p[2] - cz) ** 2 - d * d)));
    return scale3(inner, 0.84 + 0.16 * clamp01(ring / r));
  }, { hard: [0, out.length - 1, out.length, out.length + (near ? 1 : 0), rows.length - 1] });
  const ringAt = (q, t, k = seg) => Array.from({ length: k }, (_, i) => P((i / k) * TAU, q, t));
  sheet(m, ringAt(back, -deep), scale3(n, -1), (p) => scale3(M(p), 0.8));
  sheet(m, ringAt(back, -deep + wall), n, scale3(inner, 0.8));
  // Seams between its panels inside, ribs behind it.
  if (near) for (let i = 0; i < g.ribs; i++) {
    const a = ((i + 0.5) / g.ribs) * TAU;
    const side = [-Math.sin(a), Math.cos(a) * -n[2], Math.cos(a) * n[1]];
    const qs = [back, ...steps, r - lip * 1.2];
    for (let j = 0; j + 1 < qs.length; j++) {
      const f = (q, t, w) => P(a, q, t).map((v, k) => v + side[k] * w);
      const t = (q) => (q === back ? -deep : q > r - lip * 1.3 ? -0.02 : bowl(q));
      const [q0, q1] = [qs[j], qs[j + 1]];
      const h = (q) => 0.02 + 0.075 * (1 - (q - back) / (r - back));
      for (const s of [-1, 1]) quadN(m, f(q0, t(q0) + 0.01, s * 0.014), f(q1, t(q1) + 0.01, s * 0.014), f(q1, t(q1) - h(q1), s * 0.014), f(q0, t(q0) - h(q0), s * 0.014), scale3(side, s), (p) => scale3(M(p), 0.95));
      quadN(m, f(q0, t(q0) - h(q0), -0.014), f(q1, t(q1) - h(q1), -0.014), f(q1, t(q1) - h(q1), 0.014), f(q0, t(q0) - h(q0), 0.014), scale3(n, -1), (p) => scale3(M(p), 1.1));
      const u = (q) => (q === back ? -deep + wall : q > r - lip * 1.3 ? 0.008 : bowl(q) + wall) + 0.007;
      quadN(m, f(q0, u(q0), -0.008), f(q1, u(q1), -0.008), f(q1, u(q1), 0.008), f(q0, u(q0), 0.008), n, scale3(inner, 0.55));
    }
  }
  // The horn on its stem, three stays to it from the dish.
  const tip = -deep + g.feed;
  const k = g.horn;
  spun(m, o, n, near ? [[k * 1.9, -deep + wall - 0.01], [k * 1.6, -deep + wall + 0.06], [k * 0.55, -deep + wall + 0.1], [k * 0.5, tip - k * 3.4], [k, tip - k * 3], [k, tip - k * 0.5], [k * 0.72, tip], [0.002, tip]] : [[k * 0.7, -deep + wall - 0.01], [k, tip], [0.002, tip]], [10, 5, 3][level], (p, q, b) => (b >= (near ? 5 : 1) ? mark : scale3(M(p), 1.05)), { hard: near ? [1, 2, 4, 5, 6] : [1] });
  if (near) for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + Math.PI / 2; const q = steps[1]; tube(m, [P(a, q, bowl(q) + wall - 0.01), P(a, k * 0.7, tip - k * 2)], 0.013, 4, (p) => scale3(D(p), 1.3)); }
  const hub = P(0, 0, -deep);
  if (g.mount === 'column') {
    // A slab, a column that narrows upward, a fork that holds the dish's back by a drum.
    const [z, half, slab, w0, w1, top] = g.foot;
    stacked(m, near ? [rect(half, half, 0, 0, z), rect(half, half, slab - 0.05, 0, z), rect(half - 0.035, half - 0.035, slab, 0, z)] : [rect(half, half, 0, 0, z), rect(half - 0.01, half - 0.01, slab, 0, z)], (p, q) => scale3(D(p, q), 1.9));
    stacked(m, near ? [cham(w0, w0, slab - 0.01, 0.1, 0, z), cham(w0, w0, slab + 0.08, 0.1, 0, z), cham(w0 - 0.04, w0 - 0.04, slab + 0.12, 0.1, 0, z), cham(w1, w1, top - 0.13, 0.08, 0, z), cham(w1 + 0.05, w1 + 0.05, top - 0.1, 0.08, 0, z), cham(w1 + 0.05, w1 + 0.05, top, 0.08, 0, z)] : [rect(w0 * 0.97, w0 * 0.97, slab - 0.01, 0, z), rect(w1 * 0.97, w1 * 0.97, top, 0, z)], M);
    const a = w1 * 0.98;
    for (const s of [-1, 1]) {
      const X = [s * (a - 0.13), s * a];
      const line = [[z - 0.3, top - 0.02], [z + 0.3, top - 0.02], [hub[2] + 0.17, hub[1] + 0.1], [hub[2] + 0.02, hub[1] + 0.2], [hub[2] - 0.15, hub[1] + 0.06]];
      for (const x of X) sheet(m, line.map(([u, y]) => [x, y, u]), [x === X[1] ? s : -s, 0, 0], M);
      for (let i = 1; i < 5; i++) { const [p, q] = [line[i], line[(i + 1) % 5]]; const mid = [(p[0] + q[0]) / 2 - z, (p[1] + q[1]) / 2 - top - 0.2]; const f = [0, q[0] - p[0], p[1] - q[1]]; const e = f[1] * mid[1] + f[2] * mid[0] < 0 ? -1 : 1; quadN(m, [X[0], p[1], p[0]], [X[1], p[1], p[0]], [X[1], q[1], q[0]], [X[0], q[1], q[0]], scale3(f, e), (v) => scale3(M(v), 1.1)); }
      if (near) spun(m, [s * a, hub[1] + 0.02, hub[2] + 0.02], [s, 0, 0], [[0.09, -0.01], [0.09, 0.025], [0.05, 0.035], [0.002, 0.035]], 8, (p) => scale3(D(p), 1.4), { hard: [1, 2] });
    }
    spun(m, [0, hub[1] + 0.02, hub[2] + 0.02], [1, 0, 0], [[0.13, -a + 0.1], [0.13, a - 0.1]], [10, 6, 4][level], (p) => scale3(D(p), 1.2));
    if (near) {
      // A door in the column's side towards the back of the dish, a cable up from it.
      const at = (x, y, e) => [x, y, z + w0 - 0.035 + e - ((y - slab) / (top - slab)) * (w0 - w1)];
      const ring = (x, y0, y1, e) => [at(-x, y0, e), at(x, y0, e), at(x, y1, e), at(-x, y1, e)];
      const [A, B] = [ring(0.27, slab + 0.16, slab + 0.7, 0.002), ring(0.25, slab + 0.18, slab + 0.68, 0.016)];
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quadN(m, A[i], A[j], B[j], B[i], [[0, -1, 0.3], [1, 0, 0.3], [0, 1, 0.3], [-1, 0, 0.3]][i], (p) => scale3(M(p), 0.72)); }
      sheet(m, B, [0, 0.2, 1], (p) => scale3(M(p), 1.12));
      box(m, [0.17, slab + 0.4, at(0, slab + 0.46, 0.01)[2]], [0.2, slab + 0.5, at(0, slab + 0.4, 0.035)[2]], (p) => D(p), ['nz']);
      tube(m, [at(-0.34, slab + 0.05, 0.03), at(-0.34, top - 0.2, 0.03), [-0.2, hub[1] - 0.1, hub[2] + 0.26], [-0.06, hub[1], hub[2] + 0.05]], 0.022, 5, (p) => D(p));
    }
  } else {
    // Four splayed feet on a plate, a post with a joint at its head.
    const [z, pad, high, plate, post] = g.foot;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const [X, Z] = [sx * (size[0] * 0 + g.foot[5]), z + sz * g.foot[6]];
      stacked(m, near ? [cham(pad, pad, 0, 0.1, X, Z), cham(pad, pad, high * 0.45, 0.1, X, Z), cham(pad * 0.72, pad * 0.72, high * 0.7, 0.07, X, Z)] : [rect(pad * 0.94, pad * 0.94, 0, X, Z), rect(pad * 0.86, pad * 0.86, high * 0.6, X, Z)], (p, q) => scale3(D(p, q), 1.7));
      tube(m, [[X, high * 0.6, Z], [sx * 0.2, high * 0.78, z + sz * 0.2]], [[0.07, 0.13], [0.07, 0.15]], 4, M, { flat: true, phase: Math.PI / 4, caps: near });
      if (near) spun(m, [X, high * 0.68, Z], [0, 1, 0], [[0.045, 0], [0.045, 0.05], [0.002, 0.055]], 6, (p) => scale3(D(p), 1.5), { hard: [1] });
    }
    stacked(m, near ? [cham(plate, plate, 0.02, 0.12, 0, z), cham(plate, plate, high * 1.7, 0.12, 0, z), cham(plate - 0.06, plate - 0.06, high * 1.97, 0.1, 0, z)] : [rect(plate * 0.95, plate * 0.95, 0.02, 0, z), rect(plate * 0.9, plate * 0.9, high * 1.97, 0, z)], M);
    const head = [0, hub[1] + 0.04, hub[2] + 0.02];
    tube(m, [[0, high * 1.9, z], [0, head[1], head[2]]], [post, post * 0.92], [8, 5, 4][level], M, { caps: level < 2, phase: Math.PI / 8 });
    spun(m, head, [1, 0, 0], near ? [[0.05, -0.2], [0.11, -0.2], [0.11, 0.2], [0.05, 0.2]] : [[0.11, -0.2], [0.11, 0.2]], [8, 5, 4][level], (p) => scale3(D(p), 1.3), { hard: [1, 2] });
    if (near) { tube(m, [[0.1, high * 1.9, z + 0.18], [0.11, head[1] - 0.35, z + 0.2], [0.05, head[1] - 0.05, head[2] + 0.12]], 0.018, 5, (p) => D(p)); box(m, [-0.13, high * 2.2, z + post * 0.8], [0.13, high * 3.6, z + post + 0.07], (p) => scale3(M(p), 1.15), ['nz']); }
  }
});

/**
 * A transmitter on a skid: a tall cabinet, a low one with cooling fins, two whip aerials, cables between. Settings `g`: `deck` (the skid's height), `tall`,
 * `low` (boxes [x0, y0, z0, x1, y1, z1]), `whips` [[x, z, from, to, radius] …], `boxes`. `look`: `case`, `tall`, `deck`, `dark`, `light`.
 */
export const transmitterMesh = piece((m, seed, [w, , d], g, look, level) => {
  const near = level === 0;
  const [C, T, K, D] = [paint(seed, hex(look.case), { rust: 0.15 }), paint(seed + 1, hex(look.tall), { rust: 0.15 }), paint(seed + 2, hex(look.deck), { rust: 0.3 }), paint(seed + 3, hex(look.dark))];
  const [X, Z, y] = [w / 2, d / 2, g.deck];
  // The skid: two runners under a deck with a rounded edge; lifting eyes at its corners.
  stacked(m, near ? [rect(X - 0.02, Z - 0.02, 0), rect(X, Z, 0.02), rect(X, Z, y - 0.03), rect(X - 0.025, Z - 0.025, y)] : [rect(X, Z, 0), rect(X - 0.01, Z - 0.01, y)], K);
  if (near) for (const s of [-1, 1]) for (const x of [-0.5, 0.5]) { const z = s * Z; box(m, [x - 0.16, 0.05, Math.min(z, z - s * 0.01) - (s < 0 ? -0.001 : 0)], [x + 0.16, 0.12, Math.max(z, z - s * 0.01) - (s > 0 ? 0.001 : 0)], (p) => scale3(D(p), 0.5)); }
  const cabinet = ([x0, y0, z0, x1, y1, z1], c, k) => stacked(m, near ? [cham((x1 - x0) / 2, (z1 - z0) / 2, y0, k, (x0 + x1) / 2, (z0 + z1) / 2), cham((x1 - x0) / 2, (z1 - z0) / 2, y1 - k, k, (x0 + x1) / 2, (z0 + z1) / 2), cham((x1 - x0) / 2 - k, (z1 - z0) / 2 - k, y1, k * 0.6, (x0 + x1) / 2, (z0 + z1) / 2)] : [rect((x1 - x0) / 2, (z1 - z0) / 2, y0, (x0 + x1) / 2, (z0 + z1) / 2), rect((x1 - x0) / 2 - 0.01, (z1 - z0) / 2 - 0.01, y1, (x0 + x1) / 2, (z0 + z1) / 2)], c);
  const [t, l] = [g.tall, g.low];
  cabinet([t[0], y - 0.01, ...t.slice(2)], T, 0.05);
  cabinet([l[0], y - 0.01, ...l.slice(2)], C, 0.035);
  // A ridge over the tall cabinet, where its cooling sits.
  const [ry, rz] = g.ridge;
  cabinet([t[0] + 0.06, t[4] - 0.01, -rz, t[3] - 0.06, ry, rz], D, 0.02);
  for (const [x, z, a, b, r] of g.whips) {
    if (near) spun(m, [x, a, z], [0, 1, 0], [[r * 2.6, 0], [r * 2.6, 0.03], [r * 1.6, 0.045], [r * 1.9, 0.07], [r * 1.5, 0.095], [r, 0.11]], 7, (p) => scale3(D(p), 1.4), { hard: [1] });
    tube(m, [[x, a, z], [x, b, z]], [r, r * 0.55], [5, 4, 3][level], (p) => scale3(D(p), 1.1), { caps: level < 2 });
  }
  // Fins along the low cabinet, a pipe from each cabinet to the other.
  const fins = [7, 3, 0][level];
  for (let i = 0; i < fins; i++) { const z = l[2] + 0.14 + (i * (l[5] - l[2] - 0.28)) / (fins - 1); const e = near ? 0.014 : 0.05; box(m, [l[0] + 0.1, l[4] - 0.01, z - e], [l[0] + 0.5, l[4] + g.fin, z + e], (p) => scale3(C(p), 0.8), ['ny']); }
  for (const z of level === 2 ? [0] : [-0.17, 0.17]) tube(m, [[l[3] - 0.38, l[4] - 0.02, z], [l[3] - 0.38, l[4] + 0.06, z], [t[0] + 0.04, l[4] + 0.075, z]], near ? 0.032 : 0.04, [6, 4, 3][level], (p) => scale3(D(p), 1.2));
  if (!near) return;
  // The tall cabinet's fronts: a door with its handle and two gauges on +x, louvres on ±z.
  const x = t[3];
  box(m, [x - 0.005, y + 0.06, t[2] + 0.1], [x + 0.012, t[4] - 0.1, t[5] - 0.3], (p) => scale3(T(p), 1.12), ['nx']);
  box(m, [x + 0.011, y + 0.2, t[5] - 0.36], [x + 0.035, y + 0.32, t[5] - 0.33], (p) => D(p), ['nx']);
  for (const v of [0.12, 0.3]) spun(m, [x, y + v + 0.05, t[5] - 0.17], [1, 0, 0], [[0.06, -0.005], [0.06, 0.02], [0.046, 0.02], [0.046, 0.01], [0.001, 0.01]], 9, (p, q, b) => (b > 2 ? hex(look.light) : D(p)), { hard: [1, 2, 3] });
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const v = y + 0.1 + i * 0.075; const z = s > 0 ? t[5] : t[2]; quadN(m, [t[0] + 0.14, v, z + s * 0.022], [t[3] - 0.14, v, z + s * 0.022], [t[3] - 0.14, v + 0.05, z + s * 0.002], [t[0] + 0.14, v + 0.05, z + s * 0.002], [0, 0.4, s], (p) => scale3(T(p), 0.95)); quadN(m, [t[0] + 0.14, v, z + s * 0.022], [t[3] - 0.14, v, z + s * 0.022], [t[3] - 0.14, v, z + s * 0.001], [t[0] + 0.14, v, z + s * 0.001], [0, -1, 0], (p) => scale3(D(p), 0.6)); }
  // The low one's front: a row of sockets, one with its cable over the deck.
  for (const z of [-0.3, -0.1, 0.1, 0.3]) spun(m, [l[0], (y + l[4]) / 2 + 0.01, z], [-1, 0, 0], [[0.035, -0.005], [0.035, 0.018], [0.022, 0.018], [0.001, 0.006]], 7, (p, q, b) => scale3(D(p), b > 1 ? 0.5 : 1.4), { hard: [1, 2] });
});

/** A vent's long grille lying on y = 0, its slats across z. Settings `g`: `rim` (the frame's width), `slats` [near, middle, far]. `look`: `frame`, `slat`, `dark`. */
export const slotVentMesh = piece((m, seed, [w, h, d], g, look, level) => {
  const near = level === 0;
  const [F, S] = [paint(seed, hex(look.frame), { rust: 0.15 }), paint(seed + 1, hex(look.slat), { rust: 0.1 })];
  const [X, Z, r] = [w / 2, d / 2, g.rim];
  const ring = (k, y) => cham(X - k, Z - k, y, Math.max(0.006, 0.05 - k * 0.6));
  const rows = near ? [ring(0, 0), ring(0, h * 0.5), ring(0.014, h), ring(r, h), ring(r + 0.008, h * 0.3)] : [ring(0, 0), ring(0.01, h), ring(r, h), ring(r + 0.01, h * 0.3)];
  const out = near ? 3 : 2;
  for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k < 8; k++) {
    const j = (k + 1) % 8; const [a, b] = [rows[i][k], rows[i][j]]; const mid = [(a[0] + b[0]) / 2, (a[2] + b[2]) / 2];
    const nn = [b[2] - a[2], a[0] - b[0]]; const s = nn[0] * mid[0] + nn[1] * mid[1] < 0 ? -1 : 1; const side = [nn[0] * s, nn[1] * s]; const L = Math.hypot(...side);
    const flat = Math.abs(rows[i][k][1] - rows[i + 1][k][1]) < 1e-6;
    quadN(m, a, b, rows[i + 1][j], rows[i + 1][k], flat ? [0, 1, 0] : i >= out ? [-side[0] / L, 0.2, -side[1] / L] : [side[0] / L, 0.3, side[1] / L], i >= out ? (p) => scale3(F(p), 0.5) : F);
  }
  sheet(m, rows[rows.length - 1], [0, 1, 0], hex(look.dark));
  const n = g.slats[level];
  const [u, v, y0, y1] = [X - r - 0.012, Z - r - 0.004, h * 0.34, h * 0.9];
  for (let i = 0; i < n; i++) {
    const c = -u + ((i + 0.5) / n) * 2 * u;
    const e = (u / n) * 0.72;
    quadN(m, [c - e, y0, -v], [c - e, y0, v], [c + e, y1, v], [c + e, y1, -v], [-1, 1, 0], S);
    if (near) { quadN(m, [c + e, y1, -v], [c + e, y1, v], [c + e + 0.006, y1 - 0.008, v], [c + e + 0.006, y1 - 0.008, -v], [1, 1, 0], (p) => scale3(S(p), 1.3)); quadN(m, [c + e + 0.006, y1 - 0.008, -v], [c + e + 0.006, y1 - 0.008, v], [c - e + 0.012, y0, v], [c - e + 0.012, y0, -v], [1, -0.5, 0], (p) => scale3(S(p), 0.45)); }
  }
  if (near) for (const a of [-1, 1]) for (const b of [-0.5, 0.5]) spun(m, [a * (X - r * 0.5), h - 0.002, b * Z], [0, 1, 0], [[0.011, 0], [0.008, 0.006], [0.001, 0.006]], 6, (p) => scale3(F(p), 0.7), { hard: [1] });
});
