// Machines and stores of a space station, a lab or a server room (kit-prop type `station`, docs/CONTENT_PIPELINE.md, "The
// station"; 2026-12-28): a terminal on a stand, desks and consoles, a computer bank, a wall display, a table with a globe and
// one with a map, a power unit, a chair, chests, canisters, a barrel and an ore skip, each the size of the old pack's piece
// it is to follow. Painted shells over a dark frame; what the displays show are still shapes, no words, no marks. They glow
// steadily at night and in space (`panes`: kit/lamps.mjs, client content/lampPanes.ts), and never blink.
//
// Every piece says itself what it collides as (`boxes`), from the outlines it is drawn from: a shot is tested against the
// drawn faces inside a box, so no face may lie outside them all (sim/propShotShapes.ts; tools/content/outside-boxes.mjs).

import { rng } from '../env/rng.mjs';
import { noise3 } from '../env/noise.mjs';
import { cross, norm, sub } from '../env/mesh.mjs';
import { Mesh, bar, box, hex, mix3, quadN, scale3, triN } from './geom.mjs';
import { fill, sheet, tube } from './vessel.mjs';
import { paints, turned } from './train.mjs';
import { lit } from './roads.mjs';
import { prism } from './depot.mjs';
import { apart, layerStep } from './coplanar.mjs';


// ---------------------------------------------------------------- outlines and their boxes

/** What a bar along x of this convex outline ([z, y] …) collides as: `n` slabs one above the other, each as deep as the outline is anywhere in it. */
function slabs(outline, x0, x1, n = 1) {
  const ys = outline.map((p) => p[1]);
  const [lo, hi] = [Math.min(...ys), Math.max(...ys)];
  return Array.from({ length: n }, (_, k) => {
    const [a, b] = [lo + ((hi - lo) * k) / n, lo + ((hi - lo) * (k + 1)) / n];
    const zs = outline.filter((p) => p[1] >= a - 1e-9 && p[1] <= b + 1e-9).map((p) => p[0]);
    outline.forEach((p, i) => {
      const q = outline[(i + 1) % outline.length];
      for (const y of [a, b]) if ((p[1] - y) * (q[1] - y) < 0) zs.push(p[0] + ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]));
    });
    return [x0, a, Math.min(...zs), x1, b, Math.max(...zs)];
  });
}
/**
 * What an eight-cornered (`n` 8), twelve-cornered or round (0) part of half width `a` between two heights collides as: boxes
 * across each other whose corners stand on or outside what is drawn, never inside it (a shot is only looked for in a box).
 */
const CROSS = { 8: [[0.61, 1], [0.805, 0.805], [1, 0.61]], 12: [[0.518, 1.0353], [0.8967, 0.8967], [1.0353, 0.518]], 0: [[0.5, 1], [0.8661, 0.8661], [1, 0.5]] };
const round = (a, y0, y1, [x, z] = [0, 0], n = 8) => CROSS[n].map(([p, q]) => [x - p * a, y0, z - q * a, x + p * a, y1, z + q * a]);
/** Boxes kept inside the piece's size, to the millimetre. */
const within = (boxes, [w, h, d]) => boxes.map((b) => b.map((v, i) => { const lim = [w / 2, h, d / 2][i % 3]; return Math.round(Math.max(i % 3 === 1 ? 0 : -lim, Math.min(lim, v)) * 1000) / 1000; }));
const done = (m, size, boxes) => Object.assign(fill(m, size), { boxes: within(boxes, size) });
/** The piece as its mirror image, left for right (its boxes with it). */
const swapped = (m) => {
  for (let i = 0; i < m.P.length; i += 3) { m.P[i] = -m.P[i]; m.N[i] = -m.N[i]; }
  for (let i = 0; i < m.I.length; i += 3) [m.I[i + 1], m.I[i + 2]] = [m.I[i + 2], m.I[i + 1]];
  m.boxes = m.boxes.map(([a, b, c, d, e, f]) => [-d, b, c, -a, e, f]);
  return m;
};

// ---------------------------------------------------------------- flat work on a face

/** A face of a piece as a drawing board: `o` a corner of it, `u` and `v` the ways along it; it looks towards u × v. `(s, t, k)`: metres along both and out of it. */
function face(o, u, v) {
  const [a, b] = [norm(u), norm(v)];
  const n = cross(a, b);
  return Object.assign((s, t, k = 0) => [0, 1, 2].map((i) => o[i] + a[i] * s + b[i] * t + n[i] * k), { n });
}
/** A strip on a face, `k` out from it. */
const strip = (m, F, s0, t0, s1, t1, k, colour) => quadN(m, F(s0, t0, k), F(s1, t0, k), F(s1, t1, k), F(s0, t1, k), F.n, colour);
/** A strip of a display: its colour by day and its share of the glow. */
const glow = (m, F, s0, t0, s1, t1, k, tone, share) => lit(m, [F(s0, t0, k), F(s1, t0, k), F(s1, t1, k), F(s0, t1, k)], F.n, tone, share);
/** A raised plate with sloping edges on a face (a door, a panel, a key block): `b` its slope, `k` how far it stands out. */
function pad(m, F, s0, t0, s1, t1, k, b, colour, edge = colour) {
  const [lo, hi] = [[[s0, t0], [s1, t0], [s1, t1], [s0, t1]], [[s0 + b, t0 + b], [s1 - b, t0 + b], [s1 - b, t1 - b], [s0 + b, t1 - b]]];
  const out = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const at0 = F(0, 0);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const w = sub(F(out[i][0], out[i][1], 0.5), at0);
    quadN(m, F(...lo[i], 0), F(...lo[j], 0), F(...hi[j], k), F(...hi[i], k), w, edge);
  }
  strip(m, F, s0 + b, t0 + b, s1 - b, t1 - b, k, colour);
}
/** A row of slots (vents) up a face. */
const vents = (m, F, s0, s1, t0, t1, n, k, colour) => { for (let i = 0; i < n; i++) { const t = t0 + ((t1 - t0) * i) / n; strip(m, F, s0, t, s1, t + ((t1 - t0) / n) * 0.55, k, colour); } };

/**
 * A display on a face, `W` by `H` with its lower left corner at the face's own: a dark rim, glass with a faint light of its
 * own, and still shapes on it by `kind` (`bars`, `trace`, `rows`, `orbits`, `plan`, `cells`).
 */
function display(m, F, W, H, kind, look, seed, level, { rim = 0.03, share = 1 } = {}) {
  const dark = hex(look.dark ?? '#1d2126');
  const glass = hex(look.glass ?? '#0d2029');
  const ink = hex(look.ink ?? '#7fd0ea');
  const soft = mix3(glass, ink, 0.45);
  if (level === 2) { glow(m, F, 0, 0, W, H, 0.004, mix3(glass, ink, 0.22), 0.3 * share); return; }
  const k = 0.012;
  const R = [[0, 0], [W, 0], [W, H], [0, H]];
  const I = [[rim, rim], [W - rim, rim], [W - rim, H - rim], [rim, H - rim]];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quadN(m, F(...R[i], 0), F(...R[j], 0), F(...I[j], k), F(...I[i], k), F.n, scale3(dark, 1.15)); }
  glow(m, F, rim, rim, W - rim, H - rim, k - 0.004, glass, 0.12 * share);
  const [x0, x1, y0, y1] = [rim + W * 0.05, W - rim - W * 0.05, rim + H * 0.08, H - rim - H * 0.08];
  const [w, h] = [x1 - x0, y1 - y0];
  const put = (a, b, c, d, tone = ink, s = 1, up = 0) => glow(m, F, x0 + a * w, y0 + b * h, x0 + c * w, y0 + d * h, k + 0.001 + up, tone, s * share);
  if (level === 1) { put(0, 0.72, 0.6, 0.92, soft, 0.5); put(0, 0.05, 0.9, 0.4, soft, 0.4); return; }
  const r = rng(seed * 97 + 13);
  const mark = hex(look.mark ?? '#d9a54a');
  // A line across the head of every display, with a few cells at its end.
  put(0, 0.9, 0.34, 0.98, soft, 0.6);
  for (let q = 0; q < 3; q++) put(0.8 + q * 0.07, 0.9, 0.85 + q * 0.07, 0.98, q ? soft : ink, q ? 0.5 : 0.9);
  if (kind === 'bars') {
    const n = Math.max(5, Math.round(W / 0.09));
    for (let q = 0; q < n; q++) put(q / n, 0, (q + 0.62) / n, r.range(0.15, 0.78), q % 4 === 2 ? mark : ink, q % 4 === 2 ? 0 : 0.85);
  } else if (kind === 'trace') {
    let y = 0.4;
    const n = 9;
    for (let q = 0; q < n; q++) {
      const to = r.range(0.12, 0.74);
      put(q / n, y - 0.02, (q + 1) / n, y + 0.02);
      if (q + 1 < n) put((q + 1) / n - 0.008, Math.min(y, to) - 0.02, (q + 1) / n + 0.008, Math.max(y, to) + 0.02, ink, 1, 0.001);
      y = to;
    }
    for (const t of [0.02, 0.4, 0.8]) put(0, t, 1, t + 0.012, soft, 0.35, -0.001);
  } else if (kind === 'rows') {
    const n = Math.max(4, Math.round(H / 0.06));
    for (let q = 0; q < n; q++) { const t = 0.82 - (q * 0.84) / n; put(0, t - 0.4 / n, 0.06, t, q % 3 === 1 ? mark : ink, q % 3 === 1 ? 0 : 0.9); put(0.1, t - 0.4 / n, r.range(0.35, 0.98), t, soft, 0.55); }
  } else if (kind === 'cells') {
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) put(i / 5, j * 0.28, (i + 0.8) / 5, j * 0.28 + 0.21, r.range(0, 1) > 0.6 ? ink : soft, r.range(0, 1) > 0.6 ? 0.9 : 0.35);
  } else if (kind === 'plan') {
    // Rooms along a passage, seen from above.
    put(0, 0.36, 1, 0.42, ink, 0.9);
    let a = 0;
    while (a < 0.94) { const b = Math.min(1, a + r.range(0.14, 0.3)); put(a + 0.008, 0.46, b - 0.008, r.range(0.6, 0.82), soft, r.range(0, 1) > 0.7 ? 0.8 : 0.4); put(a + 0.008, r.range(0, 0.14), b - 0.008, 0.32, soft, r.range(0, 1) > 0.7 ? 0.8 : 0.4); a = b; }
  } else {
    // Orbits round a sun: rings of short straight pieces, a planet on each.
    const [cx, cy] = [(x0 + x1) / 2, y0 + h * 0.4];
    const R0 = Math.min(w * 0.48, h * 0.42);
    const dot = (px, py, q, tone, s) => lit(m, Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return F(px + Math.cos(a) * q, py + Math.sin(a) * q, k + 0.003); }), F.n, tone, s * share);
    dot(cx, cy, R0 * 0.16, ink, 1);
    for (const f of [0.42, 0.7, 1]) {
      const [q, e] = [R0 * f, 0.004 + R0 * 0.008];
      const stretch = Math.min(1.9, (w * 0.48) / R0);
      const at = (a, d) => F(cx + Math.cos(a) * (q + d) * stretch, cy + Math.sin(a) * (q + d), k + 0.001);
      for (let i = 0; i < 20; i++) { const [a, b] = [(i / 20) * Math.PI * 2, ((i + 1) / 20) * Math.PI * 2]; lit(m, [at(a, -e), at(b, -e), at(b, e), at(a, e)], F.n, soft, 0.6 * share); }
      const a = r.range(0, 6.28);
      dot(cx + Math.cos(a) * q * stretch, cy + Math.sin(a) * q, R0 * 0.07, f === 0.7 ? mark : ink, f === 0.7 ? 0 : 1);
    }
  }
}

/** A key block on a face: rows of keys, and a few lamps beside them. */
function keys(m, F, s0, t0, s1, t1, look, seed) {
  const dark = hex(look.dark ?? '#1d2126');
  const key = mix3(dark, hex('#c8ccd0'), 0.35);
  pad(m, F, s0, t0, s1, t1, 0.012, 0.008, scale3(dark, 1.1));
  const [W, H] = [s1 - s0, t1 - t0];
  const n = Math.max(3, Math.round((W * 0.72) / 0.055));
  const r = rng(seed * 31 + 7);
  for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) { const [a, b] = [s0 + W * 0.04 + ((W * 0.72) * i) / n, t0 + H * 0.14 + (H * 0.76 * j) / 3]; strip(m, F, a, b, a + ((W * 0.72) / n) * 0.78, b + (H * 0.76) / 3 * 0.72, 0.016, r.range(0, 1) > 0.88 ? hex(look.ink ?? '#7fd0ea') : key); }
  for (let j = 0; j < 3; j++) glow(m, F, s0 + W * 0.82, t0 + H * (0.16 + j * 0.27), s0 + W * 0.94, t0 + H * (0.32 + j * 0.27), 0.016, hex(look.ink ?? '#7fd0ea'), j === 1 ? 0.9 : 0.4);
}

/** The eight corners of a rectangle with cut corners, from half its width, half its depth and the cut. */
const cutRing = (hx, hz, c, y, [x, z] = [0, 0]) => [[hx, -hz + c], [hx, hz - c], [hx - c, hz], [-hx + c, hz], [-hx, hz - c], [-hx, -hz + c], [-hx + c, -hz], [hx - c, -hz]].map(([a, b]) => [x + a, y, z + b]);
/** The corners of an n-sided part whose flats stand `a` from the middle, one flat towards +z. */
const nGon = (n) => (a, y, [x, z] = [0, 0]) => Array.from({ length: n }, (_, i) => { const t = ((i + 0.5) / n) * Math.PI * 2; const r = a / Math.cos(Math.PI / n); return [x + Math.sin(t) * r, y, z + Math.cos(t) * r]; });
/** Flat faces between rings of corners one above the other (`colours` one for each pair, or one for all), closed on top. */
function rise(m, rings, colour, { top = true, foot = false } = {}) {
  const mid = (R) => R.reduce((s, p) => [s[0] + p[0] / R.length, s[1] + p[1] / R.length, s[2] + p[2] / R.length], [0, 0, 0]);
  const c = mid(rings[0]);
  // Where the outline folds inwards, the faces on both sides run on past the fold into the body (2.5 cm): two faces that only
  // meet there let the sun through between them (the shadow is drawn from faces pulled in a little).
  const steps = rings.map((R) => [Math.hypot(...[0, 2].map((k) => (R[0][k] + R[1][k]) / 2 - c[k])), R[0][1]]);
  const folds = rings.map((_, r) => {
    if (!r || r + 1 >= rings.length) return false;
    const [u, v, w] = [steps[r - 1], steps[r], steps[r + 1]];
    return (v[0] - u[0]) * (w[1] - v[1]) - (v[1] - u[1]) * (w[0] - v[0]) < -1e-6;
  });
  const past = (P, Q) => P.map((p, i) => { const d = sub(p, Q[i]); const l = Math.hypot(...d) || 1; return p.map((x, k) => x + (d[k] / l) * 0.025); });
  for (let r = 0; r + 1 < rings.length; r++) {
    const [A, B] = [folds[r] ? past(rings[r], rings[r + 1]) : rings[r], folds[r + 1] ? past(rings[r + 1], rings[r]) : rings[r + 1]];
    for (let i = 0; i < A.length; i++) {
      const j = (i + 1) % A.length;
      const e = sub(A[j], A[i]);
      const up = sub(mid([B[i], B[j]]), mid([A[i], A[j]]));
      let n = cross(e, up);
      const o = sub(mid([A[i], A[j]]), c);
      // Outward: away from the middle on the part's sides, up (or down) on a step.
      if (Math.hypot(n[0], n[2]) > 1e-6 ? n[0] * o[0] + n[2] * o[2] < 0 : n[1] * (Math.hypot(up[0], up[2]) && (up[0] * o[0] + up[2] * o[2] < 0) ? 1 : -1) < 0) n = n.map((v) => -v);
      quadN(m, A[i], A[j], B[j], B[i], n, Array.isArray(colour[0]) || typeof colour[0] === 'function' ? colour[r] : colour);
    }
  }
  const last = Array.isArray(colour[0]) || typeof colour[0] === 'function' ? colour[colour.length - 1] : colour;
  if (top) sheet(m, rings[rings.length - 1], [0, 1, 0], last);
  if (foot) sheet(m, rings[0], [0, -1, 0], last);
}

// ---------------------------------------------------------------- the terminal on its stand (its display towards +z)

/** `g`: `kind` of what it shows. */
export function terminalMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const [W, h, Z] = [size[0] / 2, size[1], size[2] / 2];
  const near = level === 0;
  const body = [[-0.255, 0.04], [0.2, 0.04], [0.2, 0.86], [0.06, 1.3], [-0.255, 1.3]];
  const foot = [[-Z, 0], [Z, 0], [Z, 0.025], [Z - 0.05, 0.05], [-Z, 0.05]];
  // The head leans back: its face, 7 cm of housing behind it.
  const [lo, hi] = [[0.169, 1.225], [-0.062, h]];
  const L = Math.hypot(hi[0] - lo[0], hi[1] - lo[1]);
  const t = 0.075;
  const back = ([z, y], k = t) => [z - ((hi[1] - lo[1]) / L) * k, y + ((hi[0] - lo[0]) / L) * k];
  const head = near ? [lo, hi, back(hi, t * 0.6), back([hi[0] + 0.04, hi[1] - 0.06]), back([lo[0] - 0.05, lo[1] + 0.078]), back(lo, t * 0.6)] : [lo, hi, back(hi), back(lo)];
  if (level === 2) {
    prism(m, 0, [[-Z, 0], [Z, 0], [0.18, 0.12], [0.06, 1.3], [-0.255, 1.3]], -0.25, 0.25, c.paint(0.96), { skip: [0] });
  } else {
    prism(m, 0, foot, -0.27, 0.27, c.iron(1), { skip: [0] });
    prism(m, 0, body, -0.25, 0.25, c.paint(1), { skip: [0] });
  }
  prism(m, 0, head, -W, W, c.iron(1.05), { skip: near ? [] : [] });
  const F = face([-W, lo[1], lo[0]], [1, 0, 0], [0, hi[1] - lo[1], hi[0] - lo[0]]);
  display(m, F, 2 * W, L, g.show ?? 'rows', look, seed, level, { rim: 0.035 });
  if (level < 2) {
    // A key shelf under the head, a door in the stand, a stripe of the piece's own colour.
    prism(m, 0, [[0.02, 0.985], [0.262, 0.955], [0.262, 0.985], [0.02, 1.075]], -0.215, 0.215, c.iron(1.1));
    const front = face([-0.25, 0.05, 0.2], [1, 0, 0], [0, 1, 0]);
    strip(m, front, 0.05, 0.72, 0.45, 0.76, 0.004, c.trim(1));
    if (near) {
      const shelf = face([-0.215, 0.985, 0.262], [1, 0, 0], [0, 0.09, -0.242]);
      keys(m, shelf, 0.02, 0.012, 0.41, 0.15, look, seed);
      pad(m, front, 0.05, 0.12, 0.45, 0.68, 0.014, 0.01, c.paint(1.04), c.paint(0.8));
      vents(m, front, 0.1, 0.4, 0.17, 0.33, 5, 0.0165, c.iron(0.7));
      strip(m, front, 0.37, 0.5, 0.41, 0.58, 0.0165, c.iron(0.8));
      for (const s of [-1, 1]) {
        const side = face([s * 0.25, 0.05, s * 0.2 - (s < 0 ? 0.055 : 0)], [0, 0, -s], [0, 1, 0]);
        vents(m, side, 0.1, 0.36, 0.82, 1.06, 5, 0.003, c.iron(0.75));
        strip(m, side, s > 0 ? 0.05 : 0.0, 0.06, s > 0 ? 0.42 : 0.37, 0.075, 0.003, c.iron(0.8));
      }
    }
  }
  const boxes = [[-0.27, 0, -Z, 0.27, 0.05, Z], ...slabs([[-0.255, 0.04], [0.214, 0.04], [0.214, 0.86], [-0.255, 0.86]], -0.254, 0.254, 1), ...slabs([[-0.255, 0.86], [0.2, 0.86], [0.06, 1.3], [-0.255, 1.3]], -0.254, 0.254, 3), [-0.215, 0.955, 0, 0.215, 1.075, 0.27], ...slabs(head, -W, W, 6)];
  return done(apart(m, layerStep(size, level)), size, boxes);
}

// ---------------------------------------------------------------- the desk terminal and the corner console (one sits at -z)

/**
 * A low console: a body whose front slopes back above a shelf. Straight along x, its back at +z, or (`corner`) with a second
 * arm along its left end, both backs outward. `g`: `body` and `shelf`, outlines [how far in from the back, height], `shows`.
 */
export function stationdeskMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const [W, Z] = [size[0] / 2, size[2] / 2];
  const near = level === 0;
  const S = g.body; // [[0,0],[knee,0],[knee,y1],[top,h],[0,h]]
  // One point of the outline along both arms: the far end of the first, the corner, the end of the second.
  const path = ([d, y], e = 0) => (g.corner ? [[W - e, y, Z - d], [-W + d, y, Z - d], [-W + d, y, -Z + e]] : [[W - e, y, Z - d], [-W + e, y, Z - d]]);
  // (`e`: how far short of the console's ends it stays, so that no two ends lie in one plane.)
  const run = (outline, colours, skip = [], e = 0) => {
    outline.forEach((p, i) => {
      if (skip.includes(i)) return;
      const q = outline[(i + 1) % outline.length];
      const [nd, ny] = [q[1] - p[1], p[0] - q[0]];
      const [A, B] = [path(p, e), path(q, e)];
      for (let k = 0; k + 1 < A.length; k++) quadN(m, A[k], A[k + 1], B[k + 1], B[k], k === 0 ? [0, ny, -nd] : [nd, ny, 0], Array.isArray(colours) ? colours[i] : colours);
    });
    const ends = [outline.map((p) => path(p, e)[0]), outline.map((p) => path(p, e).at(-1))];
    sheet(m, ends[0], [1, 0, 0], Array.isArray(colours) ? colours.at(-1) : colours);
    sheet(m, ends[1], g.corner ? [0, 0, -1] : [-1, 0, 0], Array.isArray(colours) ? colours.at(-1) : colours);
  };
  const [, knee, brow, crown] = S;
  run(S, [c.iron(1), c.iron(1.1), c.iron(1.05), c.paint(1.05), c.paint(1), c.paint(0.95)], [0]);
  if (level === 2) run([g.shelf[0], g.shelf[1], g.shelf[2], g.shelf[3]], c.paint(1), [3], 0.01);
  else run(g.shelf, c.paint(1.05), [g.shelf.length - 1], 0.01);
  // The displays on the slope, the keys on the shelf.
  const L = Math.hypot(crown[0] - brow[0], crown[1] - brow[1]);
  const arms = [face([W, brow[1], Z - brow[0]], [-1, 0, 0], [0, crown[1] - brow[1], brow[0] - crown[0]])];
  if (g.corner) arms.push(face([-W + brow[0], brow[1], Z], [0, 0, -1], [crown[0] - brow[0], crown[1] - brow[1], 0]));
  const [, tip, lip, root] = g.shelf;
  const deck = [face([W, lip[1], Z - lip[0]], [-1, 0, 0], [0, root[1] - lip[1], lip[0] - root[0]])];
  if (g.corner) deck.push(face([-W + lip[0], lip[1], Z], [0, 0, -1], [root[0] - lip[0], root[1] - lip[1], 0]));
  const D = Math.hypot(lip[0] - root[0], lip[1] - root[1]);
  g.shows.forEach((row, a) => row.forEach(([s, w, show], i) => {
    const [F, K] = [arms[a], deck[a]];
    const at = (t) => F(s, t);
    const P = Object.assign((x, y, k = 0) => F(s + x, L * 0.09 + y, k), { n: F.n });
    if (at) display(m, P, w, L * 0.82, show, look, seed + i + a * 5, level, { rim: 0.022 });
    if (near && i % 2 === 0) keys(m, K, s + w * 0.06, D * 0.1, s + w * 0.94, D * 0.72, look, seed + i);
  }));
  if (level < 2) {
    // The back: a stripe along it and, from close by, its panels' joints and vents.
    const backs = [[face([-W, 0, Z], [1, 0, 0], [0, 1, 0]), 2 * W]];
    if (g.corner) backs.push([face([-W, 0, -Z], [0, 0, 1], [0, 1, 0]), 2 * Z]);
    const h = size[1];
    for (const [F, len] of backs) {
      strip(m, F, 0.02, h * 0.78, len - 0.02, h * 0.83, 0.003, c.trim(1));
      strip(m, F, 0.0, 0, len, 0.07, 0.003, c.iron(0.95));
      if (!near) continue;
      const n = Math.round(len / 0.62);
      for (let i = 1; i < n; i++) strip(m, F, (len * i) / n - 0.004, 0.07, (len * i) / n + 0.004, h * 0.78, 0.003, c.iron(0.8));
      for (let i = 0; i < n; i++) if (i % 2 === 0) vents(m, F, (len * (i + 0.22)) / n, (len * (i + 0.78)) / n, 0.16, 0.34, 5, 0.003, c.iron(0.75));
    }
    // The feet under the shelf.
    for (const x of g.feet) { const [a, b] = [x - 0.03, x + 0.03]; prism(m, 0, [[Z - knee[0] + 0.02, 0], [Z - knee[0] + 0.02, g.shelf[0][1] + 0.02], [Z - tip[0] + 0.05, tip[1] + 0.02], [Z - knee[0] - 0.06, 0]], a, b, c.iron(1), { skip: [0] }); }
    if (g.corner) for (const z of g.feetZ) { const w = -W + knee[0]; prism(m, 2, [[w - 0.02, 0], [w - 0.02, g.shelf[0][1] + 0.02], [-W + tip[0] - 0.05, tip[1] + 0.02], [w + 0.06, 0]], z - 0.03, z + 0.03, c.iron(1), { skip: [0] }); }
  }
  const flip = (o) => o.map(([d, y]) => [Z - d, y]);
  const straight = [...slabs(flip([[0, 0], [knee[0], 0], [brow[0], brow[1]], [0, brow[1]]]), -W, W, 1), ...slabs(flip([[0, brow[1]], brow, crown, [0, crown[1]]]), -W, W, 3), ...slabs(flip(g.shelf), -W, W, 1), ...g.feet.map((x) => [x - 0.032, 0, Z - tip[0] + 0.04, x + 0.032, g.shelf[0][1] + 0.02, Z - knee[0]])];
  const turnedArm = g.corner ? [...slabs(flip([[0, 0], [knee[0], 0], [brow[0], brow[1]], [0, brow[1]]]), -W, W, 1), ...slabs(flip([[0, brow[1]], brow, crown, [0, crown[1]]]), -W, W, 3), ...slabs(flip(g.shelf), -W, W, 1)].map(([, y0, z0, , y1, z1]) => [-W + (Z - z1), y0, -Z, -W + (Z - z0), y1, Z]).concat(g.feetZ.map((z) => [-W + knee[0], 0, z - 0.032, -W + tip[0] - 0.04, g.shelf[0][1] + 0.02, z + 0.032])) : [];
  return g.corner ? swapped(done(apart(m, layerStep(size, level)), size, [...straight, ...turnedArm])) : done(apart(m, layerStep(size, level)), size, [...straight, ...turnedArm]);
}

// ---------------------------------------------------------------- the console one stands at, and the wide one (at +z)

/** A console on a foot: a display that leans back over a key shelf. */
export function standconsoleMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const [W, h, Z] = [size[0] / 2, size[1], size[2] / 2];
  const near = level === 0;
  const foot = [[-Z, 0], [0.22, 0], [0.22, 0.05], [0.17, 0.09], [-Z, 0.09]];
  const post = [[-0.33, 0.07], [0.12, 0.07], [0.0, 0.66], [-0.33, 0.66]];
  const lo = [0.115, 0.6];
  const hi = [-0.09, h];
  const head = near ? [[-Z, 0.66], [-0.33, 0.6], lo, hi, [-0.3, h], [-Z, h - 0.12]] : [[-Z, 0.6], lo, hi, [-Z, h]];
  const shelf = [[-0.02, 0.5], [Z, 0.455], [Z, 0.505], [-0.02, 0.65]];
  prism(m, 0, foot, -0.31, 0.31, c.iron(1), { skip: [0] });
  prism(m, 0, post, -0.22, 0.22, c.paint(0.96), { skip: [0, 2] });
  prism(m, 0, head, -W, W, c.paint(1.02));
  prism(m, 0, shelf, -0.31, 0.31, c.iron(1.1), { skip: [3] });
  const L = Math.hypot(hi[0] - lo[0], hi[1] - lo[1]);
  const F = face([-W + 0.03, lo[1], lo[0]], [1, 0, 0], [0, hi[1] - lo[1], hi[0] - lo[0]]);
  display(m, Object.assign((s, t, k = 0) => F(s, t + 0.085, k), { n: F.n }), 2 * W - 0.06, L - 0.115, g.show ?? 'trace', look, seed, level);
  if (level < 2) for (const s of [-1, 1]) { const side = face([s * W, 0.6, s * 0.1 - (s < 0 ? 0.3 : 0)], [0, 0, -s], [0, 1, 0]); strip(m, side, s > 0 ? 0.24 : 0.06, 0.12, s > 0 ? 0.3 : 0.12, 0.46, 0.003, c.trim(1)); }
  if (near) {
    const top = face([-0.31, shelf[2][1], shelf[2][0]], [1, 0, 0], [0, shelf[3][1] - shelf[2][1], shelf[3][0] - shelf[2][0]]);
    keys(m, top, 0.03, 0.03, 0.59, 0.25, look, seed);
    const front = face([-0.22, 0.07, 0.12], [1, 0, 0], [0, 0.59, -0.12]);
    vents(m, front, 0.08, 0.36, 0.1, 0.3, 5, 0.003, c.iron(0.75));
    const back = face([W, 0.66, -Z], [-1, 0, 0], [0, 1, 0]);
    vents(m, back, 0.12, 2 * W - 0.12, 0.08, 0.36, 7, 0.003, c.iron(0.75));
  }
  return done(apart(m, layerStep(size, level)), size, [...slabs(foot, -0.31, 0.31, 1), ...slabs(post, -0.225, 0.225, 2), ...slabs(head, -W, W, 5), ...slabs(shelf, -0.31, 0.31, 2)]);
}

/** A wide console: three displays side by side on a slab that leans back on two legs, a key shelf in front of it. */
export function wideconsoleMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const [W, h, Z] = [size[0] / 2, size[1], size[2] / 2];
  const near = level === 0;
  const [lo, hi] = [[0.5, 0.62], [-0.6, h]];
  const slab = near ? [[0.46, 0.5], [0.5, 0.52], lo, hi, [-Z, h - 0.02], [-Z, 1.17]] : [[0.5, 0.5], lo, hi, [-Z, h], [-Z, 1.17]];
  const leg = [[-0.56, 0], [0.16, 0], [0.16, 0.09], [-0.04, 0.84], [-0.42, 1.05]];
  const shelf = [[0.3, 0.5], [Z, 0.47], [Z, 0.53], [0.3, 0.72]];
  prism(m, 0, slab, -W, W, c.paint(1));
  for (const s of [-1, 1]) prism(m, 0, leg, s > 0 ? 0.53 : -0.78, s > 0 ? 0.78 : -0.53, c.iron(1), { skip: [0] });
  prism(m, 0, shelf, -0.65, 0.65, c.iron(1.1));
  const L = Math.hypot(hi[0] - lo[0], hi[1] - lo[1]);
  const F = face([-W, lo[1], lo[0]], [1, 0, 0], [0, hi[1] - lo[1], hi[0] - lo[0]]);
  const n = g.shows.length;
  const w = (2 * W - 0.08) / n;
  if (level === 2) display(m, Object.assign((s, t, k = 0) => F(s + 0.05, t + 0.3, k), { n: F.n }), 2 * W - 0.1, L - 0.36, 'rows', look, seed, 2);
  else g.shows.forEach((show, i) => display(m, Object.assign((s, t, k = 0) => F(0.04 + w * i + 0.01 + s, t + 0.3, k), { n: F.n }), w - 0.02, L - 0.36, show, look, seed + i, level));
  if (level < 2) {
    box(m, [-0.54, 0.24, -0.26], [0.54, 0.34, -0.16], c.iron(1.1), ['px', 'nx']);
    for (const s of [-1, 1]) { const e = face([s * W, 0, 0], [0, 0, -s], [0, 1, 0]); const at = (z, y) => e(-s * z, y, 0.003); quadN(m, at(0.3, 0.655), at(0.3, 0.7), at(-0.5, 1.185), at(-0.5, 1.13), e.n, c.trim(1)); }
  }
  if (near) {
    const top = face([-0.65, shelf[2][1], shelf[2][0]], [1, 0, 0], [0, shelf[3][1] - shelf[2][1], shelf[3][0] - shelf[2][0]]);
    keys(m, top, 0.06, 0.03, 0.62, 0.21, look, seed);
    keys(m, top, 0.68, 0.03, 1.24, 0.21, look, seed + 3);
    // Knobs between the keys and the displays.
    for (let i = 0; i < 9; i++) { const x = 0.2 + i * 0.21; pad(m, F, x, 0.235, x + 0.05, 0.28, 0.02, 0.01, i % 3 ? c.iron(1.3) : c.trim(1)); }
  }
  return done(apart(m, layerStep(size, level)), size, [...slabs(slab, -W, W, 7), ...slabs(leg, 0.53, 0.78, 4), ...slabs(leg, -0.78, -0.53, 4), ...slabs(shelf, -0.65, 0.65, 2), [-0.54, 0.24, -0.26, 0.54, 0.34, -0.16]]);
}

// ---------------------------------------------------------------- the computer bank and the wall display (at +z)

/** A computer bank: two racks that stand out in front and behind, a console between them, drawers at its ends. */
export function computerbankMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const [W, h, Z] = [size[0] / 2, size[1], size[2] / 2];
  const near = level === 0;
  const core = [[-0.9, 0], [0.68, 0], [0.68, 1.12], [0.3, 1.56], [0.12, 1.7], [-0.78, 1.7], [-0.9, 1.58]];
  const rack = [[-Z, 0], [1.0, 0], [1.0, 0.98], [0.32, 1.88], [0.18, h - 0.005], [-0.96, h - 0.005], [-Z, 1.72]];
  const hood = [[0.2, 0.86], [0.96, 0.86], [0.96, 0.95], [0.56, 1.6], [0.2, 1.6]];
  const shelf = [[0.6, 0.6], [Z, 0.63], [Z, 0.685], [0.6, 0.86]];
  const few = (o, keep) => (level === 2 ? keep.map((i) => o[i]) : o);
  prism(m, 0, few(core, [0, 1, 2, 4, 5, 6]), -W, W, c.paint(0.98), { skip: [0] });
  for (const s of [-1, 1]) prism(m, 0, few(rack, [0, 1, 2, 4, 5, 6]), s > 0 ? 0.8 : -1.2, s > 0 ? 1.2 : -0.8, c.iron(1.1), { skip: [0] });
  prism(m, 0, few(hood, [0, 1, 3, 4]), -0.68, 0.68, c.paint(1.04));
  if (level < 2) prism(m, 0, shelf, -0.62, 0.62, c.iron(1.1), { skip: [3] });
  else prism(m, 0, [shelf[0], shelf[1], shelf[3]], -0.62, 0.62, c.iron(1.1));
  const L = Math.hypot(0.4, 0.65);
  const F = face([-0.62, 0.95, 0.96], [1, 0, 0], [0, 0.65, -0.4]);
  display(m, Object.assign((s, t, k = 0) => F(s, t + 0.04, k), { n: F.n }), 1.24, L - 0.08, g.show ?? 'plan', look, seed, level);
  // The racks' fronts: units one above the other with their lamps, on the upright part and on the slope.
  const slope = Math.hypot(0.68, 0.9);
  for (const s of [-1, 1]) {
    const x = s > 0 ? 0.8 : -1.2;
    const up = face([x, 0, 1.0], [1, 0, 0], [0, 1, 0]);
    const lean = face([x, 0.98, 1.0], [1, 0, 0], [0, 0.9, -0.68]);
    if (level === 2) { glow(m, lean, 0.05, 0.1, 0.35, slope - 0.1, 0.004, mix3(hex(look.dark ?? '#1d2126'), hex(look.ink ?? '#7fd0ea'), 0.25), 0.25); continue; }
    const r = rng(seed * 7 + s);
    for (const [P, from, to] of [[up, 0.1, 0.94], [lean, 0.06, slope - 0.05]]) {
      const n = near ? 6 : 2;
      for (let i = 0; i < n; i++) {
        const [t0, t1] = [from + ((to - from) * i) / n + 0.012, from + ((to - from) * (i + 1)) / n - 0.012];
        if (near) pad(m, P, 0.03, t0, 0.37, t1, 0.012, 0.007, c.paint(i % 3 === 1 ? 0.8 : 1), c.iron(0.9));
        else strip(m, P, 0.03, t0, 0.37, t1, 0.004, c.paint(0.95));
        if (!near) { glow(m, P, 0.06, t0 + 0.05, 0.2, t0 + 0.09, 0.008, hex(look.ink ?? '#7fd0ea'), 0.6); continue; }
        const mid = (t0 + t1) / 2;
        for (let q = 0; q < 4; q++) glow(m, P, 0.06 + q * 0.035, mid - 0.01, 0.085 + q * 0.035, mid + 0.014, 0.0145, hex(look.ink ?? '#7fd0ea'), r.range(0, 1) > 0.4 ? 0.9 : 0.25);
        vents(m, P, 0.22, 0.34, t0 + 0.025, t1 - 0.02, 3, 0.0145, c.iron(0.75));
      }
    }
    // The racks' sides carry the stripe; a handle on each.
    if (near) strip(m, face([x + 0.17, h - 0.0035, -0.18], [1, 0, 0], [0, 0, -1]), 0, 0, 0.06, 0.44, 0.0035, c.trim(1));
  }
  if (level < 2) {
    for (const s of [-1, 1]) {
      const end = face([s > 0 ? 1.2 : -W, 0, 0.68], [1, 0, 0], [0, 1, 0]);
      strip(m, end, 0, 1.0, 0.3, 1.05, 0.003, c.trim(1));
      if (near) for (let i = 0; i < 4; i++) { pad(m, end, 0.02, 0.08 + i * 0.225, 0.28, 0.285 + i * 0.225, 0.012, 0.008, c.paint(1.03), c.iron(0.9)); strip(m, end, 0.1, 0.17 + i * 0.225, 0.2, 0.19 + i * 0.225, 0.0145, c.iron(0.8)); }
    }
    const under = face([-0.68, 0, 0.68], [1, 0, 0], [0, 1, 0]);
    if (near) vents(m, under, 0.1, 1.26, 0.12, 0.44, 7, 0.003, c.iron(0.75));
    const back = face([W, 0, -0.9], [-1, 0, 0], [0, 1, 0]);
    if (near) for (const [a, b] of [[0.04, 0.26], [0.76, 1.44], [1.56, 2.24], [2.74, 2.96]]) { pad(m, back, a, 0.12, b, 1.5, 0.012, 0.01, c.paint(0.96), c.iron(0.9)); vents(m, back, a + 0.04, b - 0.04, 0.95, 1.38, 7, 0.0145, c.iron(0.72)); }
    for (const s of [-1, 1]) { const x = s > 0 ? 1.2 : -0.8; const P = face([x, 0, -Z], [-1, 0, 0], [0, 1, 0]); if (near) { vents(m, P, 0.06, 0.34, 0.2, 0.9, 9, 0.003, c.iron(0.7)); vents(m, P, 0.06, 0.34, 1.0, 1.6, 8, 0.003, c.iron(0.7)); } else strip(m, P, 0.06, 0.2, 0.34, 1.6, 0.003, c.iron(0.85)); }
  }
  if (near) {
    const top = face([-0.62, shelf[2][1], shelf[2][0]], [1, 0, 0], [0, shelf[3][1] - shelf[2][1], shelf[3][0] - shelf[2][0]]);
    keys(m, top, 0.12, 0.04, 0.8, 0.26, look, seed);
    pad(m, top, 0.86, 0.05, 1.12, 0.25, 0.014, 0.01, c.trim(1), c.iron(1));
  }
  const both = (o, n) => [...slabs(o, 0.8, 1.2, n), ...slabs(o, -1.2, -0.8, n)];
  const upper = (o, y) => o.filter((p) => p[1] >= y);
  return done(apart(m, layerStep(size, level)), size, [[-W, 0, -0.915, W, 1.12, 0.695], ...slabs([[-0.9, 1.12], ...upper(core, 1.12).filter((p) => p[1] > 1.121), [0.68, 1.12]].sort(byAngle), -W, W, 4), ...both([[-Z, 0], [1.012, 0], [1.012, 0.98], [-Z, 0.98]], 1), ...both([[-Z, 0.98], [1.0, 0.98], [0.32, 1.88], [0.18, h], [-0.96, h], [-Z, 1.72]].map(([z, y]) => [z > 0.15 && y < h ? z + 0.012 : z, y]), 7), ...slabs(hood, -0.68, 0.68, 5), ...slabs(shelf, -0.62, 0.62, 2)]);
}
/** Round a convex outline's middle, so its points stand in order. */
function byAngle(a, b) { const [cz, cy] = [-0.1, 1.4]; return Math.atan2(a[1] - cy, a[0] - cz) - Math.atan2(b[1] - cy, b[0] - cz); }

/** A big display that leans out over whoever stands before it, on two feet that brace it from behind. */
export function walldisplayMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const [W, h, Z] = [size[0] / 2, size[1], size[2] / 2];
  const near = level === 0;
  const [lo, hi] = [[0.1, 0.34], [0.6, 1.76]];
  const slab = near ? [[-0.08, 0.3], [0.06, 0.28], lo, hi, [0.44, 1.9], [0.28, 1.9]] : [[-0.08, 0.28], lo, hi, [0.28, 1.9]];
  const hood = [[0.2, 1.74], [Z - 0.03, 1.76], [Z, 1.8], [Z, 1.86], [0.56, h], [0.2, h]];
  const brace = [[-Z, 0], [0.0, 0], [0.33, 1.6], [0.14, 1.78], [-0.24, 1.5], [-Z, 0.14]];
  const beam = [[-0.45, 0], [0.1, 0], [0.1, 0.2], [0.02, 0.26], [-0.45, 0.26]];
  prism(m, 0, slab, -W, W, c.paint(1));
  prism(m, 0, level === 2 ? [hood[0], hood[2], hood[3], hood[4], hood[5]] : hood, -W + 0.1, W - 0.1, c.iron(1.1));
  for (const s of [-1, 1]) prism(m, 0, brace, s > 0 ? 0.4 : -0.82, s > 0 ? 0.82 : -0.4, c.iron(1), { skip: [0] });
  prism(m, 0, beam, -W, W, c.iron(1.05), { skip: [0] });
  const L = Math.hypot(hi[0] - lo[0], hi[1] - lo[1]);
  const F = face([-W, lo[1], lo[0]], [1, 0, 0], [0, hi[1] - lo[1], hi[0] - lo[0]]);
  display(m, Object.assign((s, t, k = 0) => F(s + 0.06, t + 0.06, k), { n: F.n }), 2 * W - 0.12, L - 0.1, g.show ?? 'orbits', look, seed, level, { rim: 0.045 });
  if (level < 2) {
    const front = face([-W, 0, 0.1], [1, 0, 0], [0, 1, 0]);
    strip(m, front, 0.05, 0.11, 2 * W - 0.05, 0.15, 0.003, c.trim(1));
    if (near) {
      const back = face([W, 0.3, -0.08], [-1, 0, 0], [0, 1.6, 0.36]);
      for (const [a, b] of [[0.06, 0.44], [0.98, 1.62], [2.16, 2.54]]) { pad(m, back, a, 0.12, b, 1.5, 0.012, 0.01, c.paint(0.95), c.iron(0.9)); vents(m, back, a + 0.05, b - 0.05, 0.3, 0.72, 7, 0.0145, c.iron(0.72)); }
      for (const s of [-1, 1]) for (const z of [-0.7, -0.52]) turned(m, 'y', [s * 0.61, 0.14, z], [[0.03, z < -0.6 ? 0.1 : 0.2], [0.03, z < -0.6 ? 0.25 : 0.62], [0, z < -0.6 ? 0.25 : 0.62]].map(([r, t]) => [r, t - 0.1]), 6, c.steel(1));
    }
  }
  return done(apart(m, layerStep(size, level)), size, [...slabs(slab, -W, W, 9), ...slabs(hood, -W + 0.1, W - 0.1, 3), ...slabs(brace, 0.4, 0.82, 9), ...slabs(brace, -0.82, -0.4, 9), ...slabs(beam, -W, W, 1)]);
}

// ---------------------------------------------------------------- tables with something to look at

/** A ball of flat faces, `shade(p on the unit ball) → [colour, share of the glow]`. */
function ball(m, [x, y, z], r, seg, rows, shade) {
  const at = (i, j) => { const [a, b] = [(i / seg) * Math.PI * 2, (j / rows) * Math.PI - Math.PI / 2]; return [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)]; };
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) {
    const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
    const n = norm(q.reduce((s, p) => [s[0] + p[0], s[1] + p[1], s[2] + p[2]], [0, 0, 0]));
    const pts = (j === 0 ? [q[0], q[2], q[3]] : j === rows - 1 ? [q[0], q[1], q[2]] : q).map((p) => [x + p[0] * r, y + p[1] * r, z + p[2] * r]);
    lit(m, pts, n, ...shade(n));
  }
}

/** A table with a globe over it: an eight-cornered foot with a lit ring in its top, a planet on a pin, a moon's path round it. */
export function globetableMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const h = size[1];
  const near = level === 0;
  const oct = nGon(8);
  const A = size[0] / 2;
  const rows = near ? [[A, 0], [A, 0.1], [A - 0.03, 0.13], [0.7, 0.2], [0.66, 0.3], [0.63, 0.325]] : level === 1 ? [[A, 0], [A, 0.12], [0.66, 0.325]] : [[A, 0], [0.7, 0.325]];
  rise(m, rows.map(([a, y]) => oct(a, y)), near ? [c.iron(1), c.iron(1.1), c.paint(1), c.paint(1.05), c.paint(1.05)] : level === 1 ? [c.iron(1), c.paint(1)] : [c.paint(0.95)]);
  const ink = hex(look.ink ?? '#7fd0ea');
  const glass = hex(look.glass ?? '#0d2029');
  const dark = hex(look.dark ?? '#1d2126');
  const ring = (r0, r1, y, n, tone, s) => { for (let i = 0; i < n; i++) { const [a, b] = [(i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2]; const P = (t, r) => [Math.cos(t) * r, y, Math.sin(t) * r]; lit(m, r0 ? [P(a, r0), P(a, r1), P(b, r1), P(b, r0)] : [[0, y, 0], P(a, r1), P(b, r1)], [0, 1, 0], tone, s); } };
  if (level < 2) { ring(0, 0.5, 0.329, near ? 16 : 8, glass, 0.1); ring(0.4, 0.46, 0.333, near ? 16 : 8, ink, 1); }
  else ring(0, 0.45, 0.33, 6, mix3(glass, ink, 0.3), 0.35);
  if (near) {
    // The lamps that throw it, round the glass; the stand's feet; one side has its keys.
    for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * Math.PI * 2; const [x, z] = [Math.cos(a) * 0.57, Math.sin(a) * 0.57]; box(m, [x - 0.025, 0.31, z - 0.025], [x + 0.025, 0.35, z + 0.025], c.iron(1.3), ['ny']); }
    const front = face([-0.24, 0.13, A - 0.03], [1, 0, 0], [0, 0.07, -0.0825]);
    keys(m, front, 0.02, 0.008, 0.46, 0.1, look, seed);
  }
  const R = 0.3225;
  const cy = h - R;
  turned(m, 'y', [0, 0, 0], [[0.03, 0.32], [0.03, cy]], level === 2 ? 3 : 6, c.steel(0.9));
  const land = noise3(seed + 71);
  const [sea, soil, ice] = [hex(look.sea ?? '#18394a'), hex(look.land ?? '#4f8f86'), hex('#c6dbe2')];
  ball(m, [0, cy, 0], R, near ? 18 : level === 1 ? 10 : 6, near ? 10 : level === 1 ? 5 : 3, (n) => {
    if (Math.abs(n[1]) > 0.93) return [ice, 0.6];
    const v = land(n[0] * 1.7 + 5, n[1] * 1.7, n[2] * 1.7) + 0.45 * land(n[0] * 4, n[1] * 4 + 3, n[2] * 4);
    return v > 0.08 ? [scale3(soil, 0.9 + 0.5 * Math.min(0.5, v)), 0.55] : [sea, 0.16];
  });
  // The moon's path: a ring that leans, the moon on it.
  const lean = 0.42;
  const Q = (a, r) => { const [x, z] = [Math.cos(a) * r, Math.sin(a) * r]; return [x * Math.cos(lean), cy + x * Math.sin(lean) * 0.5, z]; };
  if (level < 2) {
    tube(m, Array.from({ length: near ? 24 : 12 }, (_, i) => Q((i / (near ? 24 : 12)) * Math.PI * 2, 0.52)), 0.007, 3, c.steel(1.1), { closed: true });
    if (near) for (const [a, e] of [[0.7, 1], [0.7 + Math.PI, -1]]) bar(m, Q(a, R - 0.02), Q(a, 0.52), 0.008, c.steel(1.1));
  }
  const moon = Q(0.7, 0.52);
  if (level < 2) ball(m, moon, 0.045, near ? 8 : 5, near ? 5 : 3, () => [mix3(dark, ice, 0.75), 0.35]);
  const globe = Array.from({ length: 5 }, (_, i) => { const [a, b] = [-R + (2 * R * i) / 5, -R + (2 * R * (i + 1)) / 5]; const y = a * b < 0 ? 0 : Math.min(Math.abs(a), Math.abs(b)); const r = Math.sqrt(R * R - y * y); return round(r, cy + a, cy + b, [0, 0], 0); }).flat();
  return done(apart(m, layerStep(size, level)), size, [...round(A, 0, 0.14), ...round(A - 0.04, 0.14, 0.24), ...round(0.7, 0.24, 0.352), [-0.03, 0.32, -0.03, 0.03, cy - R + 0.01, 0.03], ...globe, [moon[0] - 0.045, moon[1] - 0.045, moon[2] - 0.045, moon[0] + 0.045, moon[1] + 0.045, moon[2] + 0.045]]);
}

/** A table whose top is a map: a display lying flat, a model of a station standing on it, a key shelf at its front. */
export function maptableMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const [W, h, Z] = [size[0] / 2, size[1], size[2] / 2];
  const near = level === 0;
  const at = [0, -0.09];
  const D = Z - 0.09;
  const rows = near
    ? [[W, D, 0.2, 0], [W, D, 0.2, 0.07], [0.9, D - 0.09, 0.18, 0.12], [0.84, D - 0.13, 0.17, 0.48], [0.98, D - 0.02, 0.2, 0.58], [1.0, D, 0.2, 0.6], [1.0, D, 0.2, 0.67], [0.98, D - 0.02, 0.19, 0.69]]
    : level === 1 ? [[W, D, 0.2, 0], [W, D, 0.2, 0.08], [0.84, D - 0.13, 0.17, 0.48], [1.0, D, 0.2, 0.59], [1.0, D, 0.2, 0.69]] : [[W, D, 0.2, 0], [0.86, D - 0.12, 0.17, 0.4], [1.0, D, 0.2, 0.59], [1.0, D, 0.2, 0.69]];
  rise(m, rows.map(([a, b, k, y]) => cutRing(a, b, k, y, at)), near ? [c.iron(1), c.iron(1.1), c.paint(0.97), c.paint(1), c.iron(1.1), c.iron(1.1), c.iron(1.15)] : level === 1 ? [c.iron(1), c.paint(0.97), c.paint(1), c.iron(1.1)] : [c.paint(0.92), c.paint(1), c.iron(1.1)]);
  const F = face([-0.86, 0.69, at[1] + 0.44], [1, 0, 0], [0, 0, -1]);
  display(m, F, 1.72, 0.88, 'plan', look, seed, level, { rim: 0.03 });
  // The model: halls, a tower and two domes.
  const model = [[-0.24, -0.2, 0.0, 0.16, 0.86], [0.02, -0.29, 0.24, 0.0, 0.8], [-0.12, -0.24, 0.06, -0.02, h], [-0.225, 0.02, -0.08, 0.17, 0.78], [0.06, 0.04, 0.225, 0.18, 0.91]];
  const halls = level === 2 ? [model[0], model[2]] : model;
  halls.forEach(([x0, z0, x1, z1, y], i) => box(m, [x0, 0.688, z0], [x1, y, z1], i === 2 ? c.paint(1.12) : c.steel(1.1 - i * 0.05), ['ny']));
  if (near) {
    for (const [x0, z0, x1, z1, y] of model) { const T = face([x0, 0.69, z1], [1, 0, 0], [0, 1, 0]); const n = Math.max(1, Math.round((x1 - x0) / 0.06)); for (let i = 0; i < n; i++) glow(m, T, 0.012 + ((x1 - x0) * i) / n, (y - 0.69) * 0.55, 0.012 + ((x1 - x0) * i) / n + 0.025, (y - 0.69) * 0.75, 0.002, hex(look.ink ?? '#7fd0ea'), i % 3 ? 0.9 : 0.3); }
  }
  const shelf = [[0.38, 0.52], [Z, 0.55], [Z, 0.6], [0.38, 0.69]];
  prism(m, 0, shelf, -0.4, 0.4, c.iron(1.12), { skip: level === 2 ? [3] : [3] });
  if (near) {
    keys(m, face([-0.4, 0.6, Z], [1, 0, 0], [0, 0.09, -0.3]), 0.04, 0.02, 0.5, 0.16, look, seed);
    keys(m, face([-0.4, 0.6, Z], [1, 0, 0], [0, 0.09, -0.3]), 0.54, 0.02, 0.76, 0.16, look, seed + 1);
    const front = face([-0.7, 0.12, at[1] + D - 0.09], [1, 0, 0], [0, 0.36, -0.04]);
    strip(m, front, 0.02, 0.27, 1.38, 0.3, 0.003, c.trim(1));
    vents(m, front, 0.45, 0.95, 0.05, 0.22, 5, 0.003, c.iron(0.75));
  }
  const cuts = (hx, hz, k, y0, y1) => [[hx, hz - k], [hx - k, hz], [hx - k / 2, hz - k / 2]].map(([p, q]) => [-p, y0, at[1] - q, p, y1, at[1] + q]);
  return done(apart(m, layerStep(size, level)), size, [...cuts(W, D, 0.2, 0, 0.12), ...cuts(0.905, D - 0.085, 0.18, 0.12, 0.48), ...cuts(1.0, D, 0.2, 0.48, 0.705), ...slabs(shelf, -0.4, 0.4, 2), ...model.map(([x0, z0, x1, z1, y]) => [x0, 0.69, z0, x1, y, z1 + 0.003])]);
}

// ---------------------------------------------------------------- the power unit

/** A power unit on skids: a housing with louvres and a gauge panel, its cable coiled behind it. */
export function powerunitMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const [W, h, Z] = [size[0] / 2, size[1], size[2] / 2];
  const near = level === 0;
  const [x0, x1] = [-0.7, 0.6];
  const hull = near ? [[-0.44, 0.15], [0.66, 0.15], [0.66, 0.84], [0.62, 0.92], [0.5, h - 0.02], [0.42, h], [-0.2, h], [-0.3, h - 0.02], [-0.44, 0.88]] : [[-0.44, 0.15], [0.66, 0.15], [0.66, 0.88], [0.46, h], [-0.26, h], [-0.44, 0.88]];
  for (const z of [-0.5, 0.5]) prism(m, 0, [[z - 0.09, 0], [z + 0.09, 0], [z + 0.09, 0.09], [z - 0.09, 0.09]], -W, 0.87, c.iron(1), { skip: [0] });
  box(m, [-0.86, 0.085, -Z], [0.82, 0.21, Z], c.iron(1.1), level === 2 ? ['ny'] : []);
  prism(m, 0, hull, x0, x1, c.paint(1), { skip: [0] });
  if (level < 2) {
    const front = face([x0, 0.2, 0.66], [1, 0, 0], [0, 1, 0]);
    const end = face([x0, 0.2, -0.44], [0, 0, 1], [0, 1, 0]);
    strip(m, front, 0, 0.0, 1.3, 0.05, 0.003, c.trim(1));
    display(m, Object.assign((s, t, k = 0) => front(0.08 + s, 0.3 + t, k), { n: front.n }), 0.42, 0.27, 'bars', look, seed, level, { rim: 0.025 });
    if (near) {
      pad(m, front, 0.58, 0.1, 1.24, 0.58, 0.014, 0.012, c.iron(0.95), c.paint(0.8));
      vents(m, front, 0.62, 1.2, 0.14, 0.56, 8, 0.0165, c.paint(0.9));
      for (let i = 0; i < 4; i++) glow(m, front, 0.1 + i * 0.1, 0.16, 0.15 + i * 0.1, 0.21, 0.003, hex(look.ink ?? '#7fd0ea'), i === 1 ? 0.3 : 0.9);
      pad(m, end, 0.12, 0.1, 0.98, 0.6, 0.014, 0.012, c.paint(1.05), c.paint(0.8));
      vents(m, end, 0.2, 0.9, 0.18, 0.34, 4, 0.0165, c.iron(0.75));
      // Handles over its top.
      for (const x of [-0.5, 0.4]) tube(m, [[x, h - 0.05, -0.28], [x, h - 0.012, -0.16], [x, h - 0.012, 0.36], [x, h - 0.05, 0.5]], 0.012, 5, c.steel(1));
    } else strip(m, front, 0.62, 0.14, 1.2, 0.56, 0.004, c.iron(0.9));
  } else glow(m, face([x0, 0.2, 0.66], [1, 0, 0], [0, 1, 0]), 0.1, 0.32, 0.48, 0.55, 0.004, mix3(hex(look.dark ?? '#1d2126'), hex(look.ink ?? '#7fd0ea'), 0.25), 0.25);
  // The cable: loops on a hook on its back, their end plugged in low down.
  const [cx, cy, r] = [W - 0.42, 0.525, 0.385];
  const n = near ? 16 : level === 1 ? 10 : 7;
  for (const z of level === 2 ? [-0.65] : [-0.687, -0.619]) tube(m, Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, z]; }), level === 2 ? 0.06 : 0.035, near ? 6 : level === 1 ? 4 : 3, c.boiler(0.9), { closed: true, up: [0, 0, 1] });
  if (level < 2) {
    box(m, [cx - 0.05, cy + r - 0.09, -Z + 0.004], [cx + 0.05, cy + r - 0.034, -0.43], c.steel(1));
    if (near) { tube(m, [[cx - r, cy - 0.1, -0.619], [cx - r - 0.05, cy - 0.24, -0.58], [cx - r - 0.05, cy - 0.24, -0.43]], 0.03, 6, c.boiler(0.9)); turned(m, 'z', [cx - r - 0.05, cy - 0.24, 0], [[0, -0.5], [0.05, -0.5], [0.05, -0.43]], 8, c.trim(1)); }
  }
  // (The coil as square rings of boxes: what is drawn of it lies in them, the hole stays open to a shot.)
  const q = r + 0.04;
  return swapped(done(apart(m, layerStep(size, level)), size, [[-W, 0, -0.594, 0.877, 0.093, 0.594], [-0.863, 0.085, -Z, 0.826, 0.21, Z], ...slabs([[-0.456, 0.2], [0.678, 0.2], [0.678, 0.84], [-0.456, 0.84]], x0 - 0.016, x1 + 0.007, 1), ...slabs([[-0.44, 0.84], [0.66, 0.84], [0.62, 0.92], [0.5, h - 0.02], [0.42, h], [-0.2, h], [-0.3, h - 0.02], [-0.44, 0.88]], x0 - 0.004, x1 + 0.007, 3), ...CROSS[0].map(([a, b]) => [cx - q * a, cy - q * b, -Z, cx + q * a, cy + q * b, -0.58]), [cx - 0.05, cy + r - 0.09, -Z, cx + 0.05, cy + r - 0.034, -0.43]]));
}

// ---------------------------------------------------------------- the chair (its front towards +z)

/** A station chair: a foot, a column, a shell with cushions, arms. */
export function stationchairMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const [W, h, Z] = [size[0] / 2, size[1], size[2] / 2];
  const near = level === 0;
  const oct = nGon(8);
  const soft = hex(look.cloth ?? '#3b4248');
  const cloth = (k = 1) => (p) => scale3(soft, k * (0.8 + 0.2 * Math.min(1, p[1])));
  if (level === 2) box(m, [-0.2, 0, -0.18], [0.2, 0.05, 0.22], c.iron(1), ['ny']);
  else rise(m, [[0.235, 0], [0.235, 0.03], [0.09, 0.075]].map(([a, y]) => oct(a, y)), c.iron(1.05));
  turned(m, 'y', [0, 0, 0], [[0.05, 0.05], [0.05, 0.38]], near ? 8 : 4, c.steel(1));
  const seat = near ? [[-0.2, 0.38], [0.2, 0.36], [Z, 0.42], [Z, 0.46], [0.24, 0.49], [-0.2, 0.47]] : [[-0.2, 0.37], [0.2, 0.37], [Z, 0.43], [0.24, 0.49], [-0.2, 0.47]];
  // (From far off the cushions are the seat's and the back's own faces.)
  prism(m, 0, seat, -0.27, 0.27, c.paint(1), level === 2 ? { only: { 3: cloth(1.05) } } : {});
  const back = [[-0.235, 0.4], [-0.1, 0.42], [-0.13, 1.0], [-0.21, 1.0]];
  prism(m, 0, back.map(([z, y]) => [z, y]), -0.23, 0.23, c.paint(1), level === 2 ? { only: { 1: cloth(1) } } : {});
  prism(m, 0, near ? [[-0.24, 0.9], [-0.11, 0.9], [-0.1, 0.94], [-0.12, h - 0.01], [-0.15, h], [-Z, h - 0.03]] : [[-0.24, 0.9], [-0.1, 0.93], [-0.13, h], [-Z, h - 0.03]], -0.16, 0.16, c.paint(1.04));
  if (level < 2) {
    // Cushions of cloth on seat, back and head.
    const lap = face([-0.27, 0.47, 0.24], [1, 0, 0], [0, -0.02 + 0.001, -0.44]);
    pad(m, Object.assign((s, t, k = 0) => lap(s, t, k + 0.018), { n: lap.n }), 0.03, 0.015, 0.51, 0.33, 0.028, 0.02, cloth(1.05), cloth(0.8));
    const rest = face([-0.23, 0.42, -0.1], [1, 0, 0], [0, 0.58, -0.03]);
    pad(m, rest, 0.03, 0.12, 0.43, 0.46, 0.035, 0.022, cloth(1), cloth(0.8));
    if (near) { for (const t of [0.23, 0.34]) strip(m, rest, 0.052, t, 0.408, t + 0.006, 0.0365, cloth(0.6)); const nape = face([-0.16, 0.95, -0.1], [1, 0, 0], [0, 0.14, -0.018]); pad(m, nape, 0.02, 0.005, 0.3, 0.125, 0.02, 0.012, cloth(1.05), cloth(0.8)); }
    const spine = face([0.23, 0.42, -0.235], [-1, 0, 0], [0, 0.58, 0.025]);
    strip(m, spine, 0.2, 0.05, 0.26, 0.46, 0.003, c.trim(1));
  }
  // The arms: a pad on a bracket from under the seat.
  for (const s of [-1, 1]) {
    const x = s * (W - 0.0475);
    box(m, [x - 0.0475, 0.6, -0.17], [x + 0.0475, 0.645, 0.17], level === 2 ? cloth(1) : cloth(0.95), []);
    if (level < 2) { box(m, [Math.min(s * 0.24, x + s * 0.006), 0.4, -0.074], [Math.max(s * 0.24, x + s * 0.006), 0.43, 0.014], c.iron(1.1), [s > 0 ? 'nx' : 'px']); box(m, [x - 0.012, 0.41, -0.08], [x + 0.012, 0.61, 0.02], c.iron(1.1), ['py', 'ny']); }
    else box(m, [x - 0.012, 0.42, -0.08], [x + 0.012, 0.61, 0.02], c.iron(1.1), ['py']);
  }
  const arm = W;
  return done(apart(m, layerStep(size, level)), size, [...round(0.236, 0, 0.076), [-0.05, 0.05, -0.05, 0.05, 0.38, 0.05], ...slabs(seat, -0.27, 0.27, 1), [-0.24, 0.46, -0.21, 0.24, 0.502, 0.25], [-0.23, 0.4, -0.235, 0.23, 1.0, -0.062], [-0.16, 0.9, -Z, 0.16, h, -0.08], ...[-1, 1].flatMap((s) => { const [a, b] = [Math.min(s * arm, s * (arm - 0.095)), Math.max(s * arm, s * (arm - 0.095))]; const x = s * (W - 0.0475); return [[a, 0.6, -0.17, b, 0.645, 0.17], [x - 0.013, 0.4, -0.08, x + 0.013, 0.61, 0.02], [Math.min(s * 0.24, x), 0.4, -0.08, Math.max(s * 0.24, x), 0.43, 0.02]]; })]);
}

// ---------------------------------------------------------------- stores

/** A supply chest: a shell with a lid, straps round it, two latches, a handle at each end. */
export function supplychestMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const [W, h, Z] = [size[0] / 2, size[1], size[2] / 2];
  const near = level === 0;
  const [z, x] = [Z - 0.022, W - 0.022];
  const tub = near ? [[-z + 0.05, 0.02], [z - 0.05, 0.02], [z, 0.07], [z, 0.44], [-z, 0.44], [-z, 0.07]] : [[-z, 0.0], [z, 0.0], [z, 0.44], [-z, 0.44]];
  const lid = [[-z, 0.462], [z, 0.462], [z, 0.6], [z - 0.09, h - 0.012], [-z + 0.09, h - 0.012], [-z, 0.6]];
  if (level === 2) { prism(m, 0, [[-Z, 0], [Z, 0], [Z, 0.6], [Z - 0.1, h], [-Z + 0.1, h], [-Z, 0.6]], -W, W, c.paint(1), { skip: [0], only: { 3: c.paint(1.08) } }); glow(m, face([-W, 0, Z], [1, 0, 0], [0, 1, 0]), W - 0.2, 0.34, W - 0.06, 0.4, 0.003, hex(look.ink ?? '#7fd0ea'), 0.5); return done(apart(m, layerStep(size, level)), size, chestBoxes(size)); }
  prism(m, 0, tub, -x, x, c.paint(0.97), { skip: near ? [] : [0] });
  prism(m, 0, lid, -x, x, c.paint(1.04));
  box(m, [-x + 0.012, 0.43, -z + 0.012], [x - 0.012, 0.47, z - 0.012], c.iron(0.7), ['py', 'ny']);
  // Straps round it that stand proud, and the ends' caps.
  const hoop = (a, b, o, colour) => { const wide = [[-Z + o, 0], [Z - o, 0], [Z - o, 0.61], [Z - 0.095, h], [-Z + 0.095, h], [-Z + o, 0.61]]; prism(m, 0, wide, a, b, colour, { skip: near ? [] : [0] }); return o; };
  for (const s of [-1, 1]) { const at = s * W * 0.52; hoop(at - 0.05, at + 0.05, near ? 0.009 : 0, c.iron(1.1)); hoop(Math.min(s * W, s * (W - 0.07)), Math.max(s * W, s * (W - 0.07)), 0, c.iron(1.05)); }
  const front = face([-W, 0, z], [1, 0, 0], [0, 1, 0]);
  strip(m, front, W - 0.24, 0.1, W + 0.24, 0.3, 0.003, c.trim(1));
  if (!near) glow(m, front, W - 0.2, 0.345, W - 0.065, 0.38, 0.003, hex(look.ink ?? '#7fd0ea'), 0.5);
  if (near) {
    for (const s of [-1, 1]) { const at = W + s * W * 0.52; const F = face([-W, 0, Z], [1, 0, 0], [0, 1, 0]); strip(m, F, at - 0.04, 0.35, at + 0.04, 0.55, -0.0055, c.steel(0.55)); strip(m, F, at - 0.026, 0.37, at + 0.026, 0.53, -0.0005, c.steel(1.05)); }
    for (let i = 0; i < 3; i++) glow(m, front, W - 0.2 + i * 0.05, 0.345, W - 0.165 + i * 0.05, 0.38, 0.003, hex(look.ink ?? '#7fd0ea'), i ? 0.35 : 1);
    strip(m, front, W + 0.06, 0.335, W + 0.2, 0.39, 0.003, c.iron(0.8));
    for (const s of [-1, 1]) { const e = face([s * W, 0, s * 0.18], [0, 0, -s], [0, 1, 0]); strip(m, e, 0.06, 0.22, 0.3, 0.36, 0.002, c.iron(0.55)); strip(m, e, 0.06, 0.3, 0.3, 0.335, 0.005, c.steel(1)); }
    const top = face([-W, h - 0.012, 0.2], [1, 0, 0], [0, 0, -1]);
    for (const [a, b] of [[0.13, 0.28], [0.52, 0.98], [1.22, 1.37]]) for (let i = 0; i < 4; i++) strip(m, top, a, 0.05 + i * 0.085, b, 0.09 + i * 0.085, 0.003, c.paint(0.82));
  }
  return done(apart(m, layerStep(size, level)), size, chestBoxes(size));
}
const chestBoxes = ([w, h, d]) => [[-w / 2, 0, -d / 2, w / 2, 0.61, d / 2], ...slabs([[-d / 2, 0.6], [d / 2, 0.6], [d / 2 - 0.1 + 0.005, h], [-d / 2 + 0.1 - 0.005, h]], -w / 2, w / 2, 3)];

/**
 * A canister of `n` sides: `rows` [[how far its flats stand from the middle, height, which paint], …] from the ground up,
 * `gauge` [from, to] a lit level in a slot at its front, `posts` rails between two bands, `handle` a bail over its lid, `boxes` what it
 * collides as (without it: boxes round its own outline).
 */
export function canisterMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const ring = nGon(level === 2 ? Math.min(6, g.n) : g.n);
  const near = level === 0;
  const by = { paint: c.paint(1), iron: c.iron(1.1), trim: c.trim(1), steel: c.steel(1), lid: c.paint(1.06) };
  const rows = level === 0 ? g.rows : level === 1 ? g.rows.filter((r) => !r[3]) : g.rows.filter((r) => !r[3] && !r[4]);
  rise(m, rows.map(([a, y]) => ring(a, y)), rows.slice(1).map((r) => by[r[2]]));
  const A = Math.max(...g.rows.map((r) => r[0]));
  if (g.posts) {
    const [a, y0, y1, w] = g.posts;
    if (level < 2) for (let i = 0; i < 4; i++) { const t = (i + 0.5) * (Math.PI / 2); const [x, z] = [Math.sin(t) * a, Math.cos(t) * a]; const q = [Math.cos(t), -Math.sin(t)]; const o = [Math.sin(t), Math.cos(t)]; const P = (s, k, y) => [x + q[0] * s * w + o[0] * k, y, z + q[1] * s * w + o[1] * k]; for (const [p, s, n] of [[1, -1, o], [0, 0, null]]) if (n) { quadN(m, P(-1, 0.05, y0), P(1, 0.05, y0), P(1, 0.05, y1), P(-1, 0.05, y1), [o[0], 0, o[1]], by.iron); for (const e of [-1, 1]) quadN(m, P(e, 0, y0), P(e, 0.05, y0), P(e, 0.05, y1), P(e, 0, y1), [q[0] * e, 0, q[1] * e], by.iron); } }
  }
  if (g.gauge) {
    const [y0, y1, w, a] = g.gauge;
    const F = face([-w / 2, y0, a], [1, 0, 0], [0, 1, 0]);
    if (level < 2) pad(m, F, 0, 0, w, y1 - y0, g.gauge[4] ?? 0.014, 0.012, c.iron(0.8), c.iron(1.1));
    const k = (g.gauge[4] ?? 0.014) + 0.0025;
    const H = y1 - y0;
    if (near) { for (let i = 0; i < 6; i++) glow(m, F, w * 0.3, H * (0.1 + i * 0.135), w * 0.7, H * (0.2 + i * 0.135), k, i < 4 ? hex(look.ink ?? '#7fd0ea') : hex(look.glass ?? '#0d2029'), i < 4 ? 0.95 : 0.12); }
    else glow(m, F, w * 0.3, H * 0.1, w * 0.7, H * 0.65, k, hex(look.ink ?? '#7fd0ea'), 0.8);
  }
  const h = size[1];
  if (g.wheel && level < 2) {
    // A hand wheel and its valve on the lid.
    const y = g.wheel[0];
    turned(m, 'y', [0, 0, 0], [[0.05, y], [0.05, h - 0.03], [0, h - 0.03]], near ? 8 : 5, c.steel(1));
    tube(m, Array.from({ length: near ? 12 : 7 }, (_, i) => { const a = (i / (near ? 12 : 7)) * Math.PI * 2; return [Math.cos(a) * g.wheel[1], h - 0.018, Math.sin(a) * g.wheel[1]]; }), 0.018, near ? 5 : 3, by.trim, { closed: true });
    if (near) for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; bar(m, [Math.cos(a) * 0.03, h - 0.02, Math.sin(a) * 0.03], [Math.cos(a) * g.wheel[1], h - 0.02, Math.sin(a) * g.wheel[1]], 0.02, c.steel(1)); }
  }
  if (g.handle && level < 2) { const [r, y] = g.handle; tube(m, [[-r, y, 0], [-r, h - 0.04, 0], [-r + 0.03, h - 0.011, 0], [r - 0.03, h - 0.011, 0], [r, h - 0.04, 0], [r, y, 0]], 0.011, near ? 5 : 3, c.steel(1)); }
  if (near && g.hatch) for (const [s, u] of [[-1, 'back']]) if (u) { const F = face([0.16, 0, s * g.hatch[0]], [-1, 0, 0], [0, 1, 0]); pad(m, F, 0, g.hatch[1], 0.32, g.hatch[2], 0.012, 0.012, c.paint(0.9), c.iron(1)); }
  const boxes = [];
  // One set of boxes for each stretch between two heights, as wide as it is anywhere in it.
  for (let i = 0; i + 1 < g.rows.length; i++) { const [[a, y0], [b, y1]] = [g.rows[i], g.rows[i + 1]]; if (y1 - y0 > 1e-4) boxes.push({ a: Math.max(a, b), y0, y1 }); }
  const merged = [];
  for (const b of boxes) { const l = merged.at(-1); if (l && Math.abs(l.a - b.a) < 0.031) { l.a = Math.max(l.a, b.a); l.y1 = b.y1; } else merged.push({ ...b }); }
  const out = merged.flatMap((b) => round(b.a, b.y0, b.y1, [0, 0], g.n));
  if (g.posts) { const [a, y0, y1] = g.posts; const d = (a + 0.05) * 0.7072 + 0.045; out.push([-d, y0, -d, d, y1, d]); }
  if (g.gauge) { const [y0, y1, w, a, k = 0.014] = g.gauge; out.push([-w / 2, y0, 0, w / 2, y1, a + k + 0.004]); }
  if (g.hatch) out.push([-0.16, g.hatch[1], -g.hatch[0] - 0.014, 0.16, g.hatch[2], 0]);
  if (g.wheel) out.push(...round(g.wheel[1] + 0.018, h - 0.036, h, [0, 0], 0), [-0.05, g.wheel[0], -0.05, 0.05, h, 0.05]);
  if (g.handle) out.push([-g.handle[0] - 0.011, g.handle[1], -0.012, g.handle[0] + 0.011, h, 0.012]);
  return done(apart(m, layerStep(size, level)), size, g.boxes ?? out);
}

/** A cargo crate: a frame of rails round six panels, corner caps, a lit strip at its front. */
export function cargocrateMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const [W, h, Z] = [size[0] / 2, size[1], size[2] / 2];
  if (level === 2) { box(m, [-W, 0, -Z], [W, h, Z - 0.004], c.paint(0.97), ['ny']); glow(m, face([-W, 0, Z], [1, 0, 0], [0, 1, 0]), W - 0.16, h * 0.27, W + 0.16, h * 0.37, 0, hex(look.ink ?? '#7fd0ea'), 0.6); return done(apart(m, layerStep(size, level)), size, [[-W, 0, -Z, W, h, Z]]); }
  const near = level === 0;
  const [r, k] = [0.1, 0.03];
  // The body behind its frame, then on every side four rails that stand proud of it.
  const B = [[-W + k, k, -Z + k], [W - k, h - k, Z - k]];
  box(m, B[0], B[1], c.paint(1), ['ny']);
  const sides = [face([-W, 0, Z], [1, 0, 0], [0, 1, 0]), face([W, 0, -Z], [-1, 0, 0], [0, 1, 0]), face([W, 0, Z], [0, 0, -1], [0, 1, 0]), face([-W, 0, -Z], [0, 0, 1], [0, 1, 0]), face([-W, h, Z], [1, 0, 0], [0, 0, -1])];
  sides.forEach((F, i) => {
    const [a, b] = [i === 2 || i === 3 ? 2 * Z : 2 * W, i === 4 ? 2 * Z : h];
    const col = c.iron(1.1);
    const rails = [[0, 0, a, r], [0, b - r, a, b], [0, r, r, b - r], [a - r, r, a, b - r]];
    rails.forEach(([s0, t0, s1, t1], q) => {
      strip(m, F, s0, t0, s1, t1, 0, col);
      // The rail's inner edge down to the panel.
      const e = [[r, r, a - r, r, [0, 1]], [r, b - r, a - r, b - r, [0, -1]], [r, r, r, b - r, [1, 0]], [a - r, r, a - r, b - r, [-1, 0]]][q];
      const w = sub(F(e[4][0], e[4][1], 0), F(0, 0, 0));
      quadN(m, F(e[0], e[1], 0), F(e[2], e[3], 0), F(e[2], e[3], -k), F(e[0], e[1], -k), w, c.iron(0.85));
    });
    if (!near) { if (i === 0) glow(m, F, a / 2 - 0.14, b * 0.3, a / 2 + 0.14, b * 0.36, -k + 0.004, hex(look.ink ?? '#7fd0ea'), 0.75); if (i < 4) strip(m, F, a * 0.3, b * 0.42, a * 0.7, b * 0.58, -k + 0.004, c.trim(1)); return; }
    // The panel: a raised plate across it, a stripe, corner caps on the frame.
    pad(m, Object.assign((s, t, o = 0) => F(s, t, o - k), { n: F.n }), r + 0.06, r + 0.06, a - r - 0.06, b - r - 0.06, 0.016, 0.03, c.paint(1.05), c.paint(0.86));
    if (i < 4) strip(m, F, r + 0.12, b * 0.62, a - r - 0.12, b * 0.7, -k + 0.0185, c.trim(1));
    for (const s of [0, a - 0.16]) for (const t of [0, b - 0.16]) strip(m, F, s + 0.012, t + 0.012, s + 0.148, t + 0.148, 0.0025, c.steel(0.95));
    if (i === 0) { for (let q = 0; q < 4; q++) glow(m, F, a / 2 - 0.14 + q * 0.075, b * 0.3, a / 2 - 0.085 + q * 0.075, b * 0.36, -k + 0.0185, hex(look.ink ?? '#7fd0ea'), q === 2 ? 0.3 : 0.95); }
    if (i === 2 || i === 3) { strip(m, F, a / 2 - 0.17, b * 0.34, a / 2 + 0.17, b * 0.47, -k + 0.0185, c.iron(0.6)); strip(m, F, a / 2 - 0.17, b * 0.405, a / 2 + 0.17, b * 0.435, -k + 0.022, c.steel(1)); }
  });
  return done(apart(m, layerStep(size, level)), size, [[-W, 0, -Z, W, h, Z]]);
}

// ---------------------------------------------------------------- the ore skip

/** An ore skip on two skids: a tub that widens to its rim, ribs outside it, heaped with ore. `ore` in the look: its colour, `vein` what glints in it. */
export function oreskipMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const [W, h, Z] = [size[0] / 2, size[1], size[2] / 2];
  const near = level === 0;
  const rim = 0.92;
  // (The tub runs up into the rim's beam, the ore's edge into its inner side: nothing only meets there.)
  const R = [[0.46, 0.8, 0.1], [0.5735, Z - 0.0378, 0.835]];
  const quad4 = ([a, b, y]) => cutRing(a, b, 0.0001, y).filter((_, i) => i % 2 === 0).map(([x, , z]) => [Math.sign(x) * a, y, Math.sign(z) * b]);
  rise(m, [quad4(R[0]), quad4(R[1])], c.paint(1), { top: false, foot: level < 2 });
  // The rim: a hollow beam round it.
  const outer = [[W, Z, rim - 0.16], [W, Z, rim]].map(quad4);
  rise(m, outer, c.iron(1.1), { top: false });
  const [low, inn, deep] = [quad4([0.5, Z - 0.13, rim - 0.16]), quad4([W - 0.05, Z - 0.05, rim]), quad4([W - 0.05, Z - 0.05, rim - 0.155])];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quadN(m, outer[0][i], outer[0][j], low[j], low[i], [0, -1, 0], c.iron(0.9)); quadN(m, outer[1][i], outer[1][j], inn[j], inn[i], [0, 1, 0], c.iron(1.15)); const o = [inn[i][0] + inn[j][0], 0, inn[i][2] + inn[j][2]]; quadN(m, inn[i], inn[j], deep[j], deep[i], [-o[0], 0, -o[2]], c.iron(0.8)); }
  for (const s of [-1, 1]) { if (level === 2) box(m, [s * 0.36 - 0.06, 0, -0.78], [s * 0.36 + 0.06, 0.1, 0.78], c.iron(1), ['py', 'ny']); else prism(m, 2, [[s * 0.36 - 0.07, 0], [s * 0.36 + 0.07, 0], [s * 0.36 + 0.05, 0.12], [s * 0.36 - 0.05, 0.12]], -0.86, 0.86, c.iron(1)); }
  if (level < 2) {
    // Ribs up its long sides, a lug at each end.
    const ribs = near ? [-0.62, -0.2, 0.2, 0.62] : [-0.4, 0.4];
    const lean = (y) => 0.46 + ((y - 0.1) / 0.68) * 0.105;
    for (const s of [-1, 1]) for (const z of ribs) { const w = 0.035; const P = (y, o, e) => [s * (lean(y) + o), y, z + e * w]; quadN(m, P(0.12, 0.03, -1), P(0.12, 0.03, 1), P(0.79, 0.03, 1), P(0.79, 0.03, -1), [s, 0, 0], c.paint(0.92)); for (const e of [-1, 1]) quadN(m, P(0.12, 0, e), P(0.12, 0.03, e), P(0.79, 0.03, e), P(0.79, 0, e), [0, 0, e], c.paint(0.8)); quadN(m, P(0.12, 0, -1), P(0.12, 0, 1), P(0.12, 0.03, 1), P(0.12, 0.03, -1), [0, -1, 0], c.paint(0.7)); }
    if (near) for (const s of [-1, 1]) { const F = s > 0 ? face([-0.5, 0.1, 0.8], [1, 0, 0], [0, 0.68, Z - 0.85]) : face([0.5, 0.1, -0.8], [-1, 0, 0], [0, 0.68, -(Z - 0.85)]); strip(m, F, 0.16, 0.42, 0.84, 0.49, 0.003, c.trim(1)); pad(m, F, 0.42, 0.16, 0.58, 0.34, 0.02, 0.012, c.steel(1), c.iron(1)); }
  }
  // A lid under the ore: between its lumps' faces the sun would come through.
  if (level < 2) sheet(m, quad4([W - 0.03, Z - 0.03, 0.838]), [0, 1, 0], c.iron(0.6));
  // The ore: lumps of flat faces, highest in the middle.
  const [ore, vein] = [hex(look.ore ?? '#6d5244'), hex(look.vein ?? '#b98a5a')];
  const [bump, tint] = [noise3(seed + 5), noise3(seed + 9)];
  const [nx, nz] = near ? [7, 11] : level === 1 ? [3, 5] : [2, 2];
  const [bx, bz] = [W - 0.02, Z - 0.02];
  const P = (i, j) => {
    const [u, v] = [(i / nx) * 2 - 1, (j / nz) * 2 - 1];
    const edge = Math.min(1, 1.6 * Math.min(1 - Math.abs(u), 1 - Math.abs(v)) + 0.0);
    const inside = i > 0 && i < nx && j > 0 && j < nz;
    const jig = inside ? 0.05 : 0;
    return [u * bx + jig * bump(i * 3.1, 7, j * 2.7), rim - 0.1 + (h - rim + 0.1 - 0.03) * Math.sqrt(Math.max(0, edge)) + (inside ? 0.055 * bump(i * 1.9, 3, j * 2.3) : 0), v * bz + jig * bump(i * 2.3, 1, j * 3.7)];
  };
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)];
    const odd = (i + j) % 2;
    for (const [a, b, d] of odd ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]]) {
      const v = tint(i * 1.3 + a, 2, j * 1.7 + d);
      const tone = v > 0.42 ? vein : scale3(ore, 0.9 + 0.45 * v);
      triN(m, q[a], q[b], q[d], [0, 1, 0], tone);
    }
  }
  const lean = [];
  for (let i = 0; i < 3; i++) { const [y0, y1] = [0.1 + (0.68 * i) / 3, 0.1 + (0.68 * (i + 1)) / 3]; const f = (i + 1) / 3; lean.push([-(0.46 + 0.105 * f + 0.03), y0, -(0.8 + (Z - 0.85) * f + 0.012), 0.46 + 0.105 * f + 0.03, y1, 0.8 + (Z - 0.85) * f + 0.012]); }
  return done(apart(m, layerStep(size, level)), size, [[-0.43, 0, -0.86, 0.43, 0.12, 0.86], ...lean, [-W, rim - 0.16, -Z, W, rim, Z], [-W * 0.86, rim, -Z * 0.88, W * 0.86, rim + 0.17, Z * 0.88], [-W * 0.6, rim + 0.17, -Z * 0.7, W * 0.6, h, Z * 0.7]]);
}
