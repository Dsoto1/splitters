// The railway's working stock (kit-prop type `train`, docs/CONTENT_PIPELINE.md, "The railway"; 2026-12-28): a container
// wagon and a tank wagon on the flat wagon's trucks, small wagons for narrow track, a diesel shunter, a metro car and a tram.
// Like the rest of the family (train.mjs, wagons.mjs): wheels on y = 0, front towards -z, paint and rust as vertex colours,
// nothing glows, no marks, no text.

import { rng } from '../env/rng.mjs';
import { noise3 } from '../env/noise.mjs';
import { Mesh, bar, box, clamp01, hex, quadN, scale3 } from './geom.mjs';
import { along, fill, sheet, tube } from './vessel.mjs';
import { brakeWheel, couplers, paints, trucks, turned, turnRound, underframe, wheel } from './train.mjs';
import { heap } from './wagons.mjs';
import { apart } from './coplanar.mjs';

/** How far a layer stands off what is under it at the middle and the far level (m): the depth buffer tells no less apart from there (kit/coplanar.mjs). */
const APART = [0, 0.0085, 0.033];

const lohi = (p, q) => [p.map((k, i) => Math.min(k, q[i])), p.map((k, i) => Math.max(k, q[i]))];

/**
 * A flat piece on an upright wall that runs from `a` to `b` (both [x, z]), between the heights `y0` and `y1`, standing `o`
 * out from it: its face, and for `rim` (the sides to draw: t, b, 0 at `a`, 1 at `b`) what joins it to the wall.
 */
export function slab(m, a, b, y0, y1, colour, { o = 0, rim = '', deep = 0 } = {}) {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const L = Math.hypot(dx, dz);
  let n = [dz / L, -dx / L];
  if (n[0] * (a[0] + b[0]) + n[1] * (a[1] + b[1]) < 0) n = [-n[0], -n[1]];
  const at = (q, y, k) => [q[0] + n[0] * k, y, q[1] + n[1] * k];
  quadN(m, at(a, y0, o), at(b, y0, o), at(b, y1, o), at(a, y1, o), [n[0], 0, n[1]], colour);
  if (rim.includes('t')) quadN(m, at(a, y1, o), at(b, y1, o), at(b, y1, deep), at(a, y1, deep), [0, 1, 0], colour);
  if (rim.includes('b')) quadN(m, at(a, y0, o), at(b, y0, o), at(b, y0, deep), at(a, y0, deep), [0, -1, 0], colour);
  if (rim.includes('0')) quadN(m, at(a, y0, o), at(a, y1, o), at(a, y1, deep), at(a, y0, deep), [-dx, 0, -dz], colour);
  if (rim.includes('1')) quadN(m, at(b, y0, o), at(b, y1, o), at(b, y1, deep), at(b, y0, deep), [dx, 0, dz], colour);
}
/** The point a stretch `t` along the wall from `a` to `b`, in metres. */
const on = (a, b, t) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] + ((b[0] - a[0]) * t) / L, a[1] + ((b[1] - a[1]) * t) / L]; };
const paneOf = (look, k = 1) => { const pane = hex(look.glass ?? '#22343c'); return (y0, y1) => (p) => scale3(pane, k * (0.75 + 0.85 * clamp01((p[1] - y0) / (y1 - y0)))); };

/**
 * A container on a wagon: folded steel sides between corner posts, two doors with their locking bars at one end. `g`:
 * `deck` the wagon's top, `boxes` what it collides as.
 */
export function containercarMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const c = paints(seed, look);
  c.wheel = c.iron;
  const near = level === 0;
  const [W, D, X, top] = [w / 2, d / 2, 1.24, g.deck];
  const E = D - 0.28;
  underframe(m, c, level, { X, E, top });
  trucks(m, c, level, 2.35);
  couplers(m, c, level, { E, D });
  box(m, [-X - 0.02, top - 0.07, -E], [X + 0.02, top, E], c.iron(0.95), level === 2 ? ['ny'] : []);
  if (level < 2) brakeWheel(m, c, level, [0.95, top - 0.2, -E - 0.05], top + 0.62);

  const [B, L, y0, y1, P] = [W, E - 0.14, top + 0.03, h, 0.15];
  const skin = c.paint(1);
  if (level === 2) { box(m, [-B, y0, -L], [B, y1, L], skin, ['ny']); return Object.assign(fill(apart(turnRound(m), APART[level]), size), { boxes: g.boxes }); }
  // The frame: posts at the corners, rails along top and bottom.
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) box(m, ...lohi([s * B, y0, t * L], [s * (B - P), y1, t * (L - P)]), c.paint(0.95), ['ny']);
    for (const [a, b, k] of [[y0 + 0.02, y0 + 0.17, 0.9], [y1 - 0.13, y1 - 0.02, 1.02]]) {
      box(m, ...lohi([s * (B - 0.012), a, -L + P], [s * (B - 0.1), b, L - P]), c.paint(k), ['pz', 'nz']);
      box(m, ...lohi([-B + P, a, s * (L - 0.012)], [B - P, b, s * (L - 0.1)]), c.paint(k), ['px', 'nx']);
    }
    if (near) for (const t of [-1, 1]) for (const y of [y0 - 0.012, y1 - 0.128]) { // The castings it is lifted by.
      box(m, ...lohi([s * (B + 0.012), y, t * (L + 0.012)], [s * (B - 0.17), y + 0.142, t * (L - 0.17)]), c.iron(1.25));
      const [cx, cz] = [s * (B + 0.016), t * (L - 0.08)];
      quadN(m, [cx, y + 0.04, cz - 0.035], [cx, y + 0.04, cz + 0.035], [cx, y + 0.1, cz + 0.035], [cx, y + 0.1, cz - 0.035], [s, 0, 0], c.black);
    }
  }
  // Folded sheet between them: out, back, in, back.
  const [a, b] = [y0 + 0.17, y1 - 0.13];
  const folds = (len, n) => {
    const step = len / n;
    const line = [];
    for (let i = 0; i < n; i++) { const t = -len / 2 + i * step; line.push([t, 0], [t + step * 0.32, 0], [t + step * 0.5, 1], [t + step * 0.82, 1]); }
    line.push([len / 2, 0]);
    return line;
  };
  const sheeted = (put, out, line, lie) => { for (let i = 0; i + 1 < line.length; i++) { const [p, q] = [line[i], line[i + 1]]; quadN(m, put(p[0], a, p[1]), put(q[0], a, q[1]), put(q[0], b, q[1]), put(p[0], b, p[1]), out, c.paint(p[1] === q[1] ? (p[1] ? 0.94 : 1.03) : lie * (q[1] > p[1] ? 0.84 : 1.1))); } };
  for (const s of [-1, 1]) sheeted((t, y, k) => [s * (B - 0.03 - 0.045 * k), y, t], [s, 0, 0], folds(2 * (L - P), near ? 18 : 9), 1);
  sheeted((t, y, k) => [t, y, -(L - 0.03 - 0.045 * k)], [0, 0, -1], folds(2 * (B - P), near ? 9 : 4), 1);
  // The roof, its folds across.
  { const line = folds(2 * (L - 0.1), near ? 14 : 5); for (let i = 0; i + 1 < line.length; i++) { const [p, q] = [line[i], line[i + 1]]; const y = (k) => y1 - 0.022 - 0.03 * k; quadN(m, [-B + 0.1, y(p[1]), p[0]], [B - 0.1, y(p[1]), p[0]], [B - 0.1, y(q[1]), q[0]], [-B + 0.1, y(q[1]), q[0]], [0, 1, 0], c.paint(p[1] === q[1] ? 1 : 0.88)); } }
  // A plain box behind the folds: the sun's shadow map pulls their faces apart, and light would come through (leaks.mjs).
  if (near) box(m, [-B + 0.13, a - 0.02, -L + 0.13], [B - 0.13, y1 - 0.09, L - 0.13], c.paint(0.5), ['ny']);
  // The doors.
  const zd = L - 0.05;
  for (const s of [-1, 1]) {
    const [x0, x1] = [s * 0.012, s * (B - P)];
    quadN(m, [x0, a, zd], [x1, a, zd], [x1, b, zd], [x0, b, zd], [0, 0, 1], c.paint(1));
    if (near) {
      for (const y of [a + 0.55, a + 1.1, a + 1.65]) box(m, ...lohi([s * 0.06, y, zd], [s * (B - P - 0.06), y + 0.09, zd + 0.018]), c.paint(0.9), ['nz']);
      for (const y of [a + 0.18, a + 0.85, a + 1.5, b - 0.3]) box(m, ...lohi([s * (B - P - 0.12), y, zd + 0.004], [s * (B - 0.02), y + 0.12, L + 0.006]), c.iron(1.1), ['nz']);
    }
    for (const x of [0.28, 0.78]) {
      const t = near ? 0.036 : 0.055;
      bar(m, [s * x, a - 0.1, zd + 0.045], [s * x, b + 0.08, zd + 0.045], t, c.steel(1.05), { up: [0, 0, 1] });
      if (near) {
        for (const y of [a + 0.08, a + 0.75, a + 1.4, b - 0.12]) box(m, [s * x - 0.05, y, zd + 0.001], [s * x + 0.05, y + 0.07, zd + 0.07], c.steel(0.85), ['nz']);
        bar(m, [s * x, a + 0.6, zd + 0.075], [s * (x + 0.3), a + 0.58, zd + 0.075], 0.035, c.steel(1.1), { ends: true });
      }
    }
  }
  if (near) quadN(m, [-0.012, a, zd - 0.01], [0.012, a, zd - 0.01], [0.012, b, zd - 0.01], [-0.012, b, zd - 0.01], [0, 0, 1], c.black);
  return Object.assign(fill(apart(turnRound(m), APART[level]), size), { boxes: g.boxes });
}

/**
 * A tank wagon: a lying tank with domed ends on two saddles, a platform round the dome on top, a ladder up each side.
 * `g`: `deck` the frame's top, `tank` [height of its middle, radius], `boxes`.
 */
export function tankcarMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const c = paints(seed, look);
  c.wheel = c.iron;
  const near = level === 0;
  const [W, D, top] = [w / 2, d / 2, g.deck];
  const [E, X, [cy, R]] = [D - 0.28, 1.16, g.tank];
  underframe(m, c, level, { X, E, top, rods: false });
  trucks(m, c, level, 1.62);
  couplers(m, c, level, { E, D });
  if (level < 2) brakeWheel(m, c, level, [0.85, top - 0.2, -E - 0.05], top + 0.68);
  // Running boards along the sides.
  for (const s of [-1, 1]) {
    along(m, [0, 0, 1], () => box(m, ...lohi([s * (X + 0.01), top - 0.06, -E + 0.02], [s * W, top, E - 0.02]), c.steel(0.8), level === 2 ? ['ny', s > 0 ? 'nx' : 'px'] : [s > 0 ? 'nx' : 'px']));
    if (near) for (const z of [-2.1, -0.7, 0.7, 2.1]) bar(m, [s * (X + 0.01), top - 0.3, z], [s * (W - 0.04), top - 0.07, z], 0.05, c.iron(0.9), { up: [0, 0, 1] });
  }
  box(m, [-X + 0.01, top - 0.06, -E], [X - 0.01, top - 0.012, E], c.iron(0.7), ['ny', 'px', 'nx']);

  // The tank.
  const L = E - 0.12;
  const end = near ? [[0, 0], [0.45, 0.03], [0.75, 0.12], [0.93, 0.26], [1, 0.45]] : level === 1 ? [[0, 0], [0.7, 0.1], [1, 0.42]] : [[0, 0.06], [0.62, 0.06], [1, 0.42]];
  const rows = end.map(([k, t]) => [k * R, -L + t]);
  const bands = near ? [-1.5, 0, 1.5] : [];
  const from = rows.length;
  for (const z of bands) rows.push([R, z - 0.045], [R + 0.016, z - 0.045], [R + 0.016, z + 0.045], [R, z + 0.045]);
  rows.push(...[...end].reverse().map(([k, t]) => [k * R, L - t]));
  // (The paint is grimier below, and where it was filled it ran down the sides.)
  const run = noise3(seed + 31);
  const coat = (p) => { const spill = clamp01(1 - Math.abs(p[2]) / 0.5) * clamp01(0.55 + run(p[0] * 2, 0, p[2] * 9)) * (look.spill ?? 0); return scale3(c.paint(1)(p), (0.72 + 0.28 * clamp01((p[1] - (cy - R)) / (1.3 * R))) * (1 - 0.6 * spill)); };
  turned(m, 'z', [0, cy, 0], rows, [20, 12, 7][level], (p, n, i) => (near && i >= from && (i - from) % 4 === 1 && i < from + 12 ? c.trim(0.95)(p) : coat(p)), { phase: Math.PI / 2 });
  for (const z of [-1.5, 1.5]) {
    const half = R * 0.86;
    box(m, [-half, top - 0.012, z - 0.13], [half, cy - R * 0.5, z + 0.13], c.iron(0.95), ['ny', 'py']);
  }
  // On top: the dome, its lid and valves, the platform round it.
  const up = cy + R;
  turned(m, 'y', [0, 0, 0], near ? [[0.44, up - 0.12], [0.44, h - 0.11], [0.5, h - 0.11], [0.5, h - 0.06], [0.2, h - 0.03], [0, h - 0.03]] : [[0.44, up - 0.12], [0.44, h - 0.02], [0, h]], [16, 9, 6][level], (p, n, i) => (near && i > 1 ? c.iron(1.1)(p) : c.paint(0.95)(p)));
  if (near) {
    for (let k = 0; k < 6; k++) { const q = (k / 6) * Math.PI * 2 + 0.3; turned(m, 'y', [Math.cos(q) * 0.42, 0, Math.sin(q) * 0.42], [[0.035, h - 0.06], [0.035, h - 0.012], [0, h - 0.012]], 5, c.steel(1)); }
    turned(m, 'y', [0, 0, 0], [[0.09, h - 0.03], [0.09, h], [0, h]], 8, c.brass(1));
  }
  if (level < 2) {
    const py = up + 0.03;
    for (const s of [-1, 1]) {
      box(m, ...lohi([s * 0.46, py, -0.62], [s * 0.98, py + 0.035, 0.62]), c.steel(0.75));
      if (near) box(m, [-0.46, py + 0.001, Math.min(s * 0.46, s * 0.62)], [0.46, py + 0.034, Math.max(s * 0.46, s * 0.62)], c.steel(0.72), ['px', 'nx']);
      for (const z of [-0.5, 0.5]) bar(m, [s * 0.92, py, z], [s * R * 0.74, cy + R * 0.62, z], near ? 0.05 : 0.07, c.iron(0.9), { up: [0, 0, 1] });
      // The ladder: upright beside the tank, then leaning in to the platform.
      const line = [[W - 0.12, top], [R + 0.11, cy + 0.42], [0.985, py + 0.02]];
      if (near) {
        for (const z of [-0.2, 0.2]) for (let i = 0; i < 2; i++) bar(m, [s * line[i][0], line[i][1], z], [s * line[i + 1][0], line[i + 1][1], z], 0.036 - 0.003 * i, c.steel(0.95), { up: [0, 0, 1] });
        for (let y = top + 0.26; y < py; y += 0.27) { const i = y < line[1][1] ? 0 : 1; const t = (y - line[i][1]) / (line[i + 1][1] - line[i][1]); const x = s * (line[i][0] + (line[i + 1][0] - line[i][0]) * t); bar(m, [x, y, -0.2], [x, y, 0.2], 0.026, c.steel(1.05)); }
        // A rail along the tank to hold on to.
        const ry = cy + 0.5;
        const rx = Math.sqrt(R * R - 0.25) + 0.13;
        for (const t of [-1, 1]) bar(m, [s * rx, ry, t * 0.24], [s * rx, ry, t * 2.05], 0.028, c.steel(1), { ends: true });
        for (const z of [-1.95, 1.95]) bar(m, [s * (rx - 0.17), ry, z], [s * rx, ry, z], 0.03, c.steel(0.85));
      } else sheet(m, [[s * (W - 0.12), top, -0.2], [s * (W - 0.12), top, 0.2], [s * (R + 0.11), cy + 0.42, 0.2], [s * (R + 0.11), cy + 0.42, -0.2]], [s, 0.1, 0], c.steel(0.7));
    }
    // The drain below.
    turned(m, 'y', [0, 0, 0], [[0, 0.52], [0.09, 0.52], [0.09, 0.62], [0.13, 0.62], [0.13, top - 0.3]], near ? 9 : 5, c.iron(1));
  }
  return Object.assign(fill(apart(turnRound(m), APART[level]), size), { boxes: g.boxes });
}

/**
 * A small wagon for narrow track. `g`: `deck` its frame's top, `radius` of its wheels, `axles` how far from the middle
 * they stand, `load` 'tub' (a steel tub of coal), 'logs' or 'none' (a bare deck with four stakes), `rim` the tub's top,
 * `boxes`.
 */
export function lightwagonMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const r = rng(seed);
  const m = new Mesh();
  const c = paints(seed, look);
  c.wheel = c.iron;
  const near = level === 0;
  const [W, D, top] = [w / 2, d / 2, g.deck];
  const E = D - 0.2;
  const X = g.load === 'tub' ? 0.72 : g.load === 'logs' ? 0.98 : W - 0.045;
  const deep = g.sill ?? 0.2;
  // The frame: two sills, a beam and a coupler at each end.
  for (const s of [-1, 1]) {
    along(m, [0, 0, 1], () => box(m, ...lohi([s * X, top - deep, -E + 0.01], [s * (X - 0.1), top - 0.05, E - 0.01]), c.sill(1), near ? ['pz', 'nz'] : ['py', 'pz', 'nz', s > 0 ? 'nx' : 'px']));
    along(m, [1, 0, 0], () => box(m, [-X - 0.036, top - deep - 0.03, Math.min(s * (E - 0.02), s * (E + 0.07))], [X + 0.036, top - 0.014, Math.max(s * (E - 0.02), s * (E + 0.07))], c.sill(0.9), level === 2 ? ['ny'] : []));
    if (level < 2) {
      box(m, ...lohi([-0.05, top - 0.15, s * (E + 0.06)], [0.05, top - 0.06, s * (D - 0.07)]), c.iron(0.8), [s > 0 ? 'nz' : 'pz']);
      turned(m, 'y', [0, 0, s * (D - 0.07)], [[0, top - 0.18], [0.07, top - 0.18], [0.07, top - 0.03], [0, top - 0.03]], near ? 8 : 5, c.iron(0.95));
    }
  }
  const gauge = 0.5;
  for (const z of g.axles) {
    if (level < 2) bar(m, [-gauge, g.radius, z], [gauge, g.radius, z], 0.07, c.iron(0.6));
    for (const s of [-1, 1]) {
      wheel(m, s, gauge - 0.07, gauge + 0.05, z, g.radius, c, level, {});
      if (near) {
        // The axle box in its guard.
        box(m, ...lohi([s * (gauge + 0.08), g.radius - 0.07, z - 0.08], [s * (gauge + 0.17), g.radius + 0.08, z + 0.08]), c.iron(1.1));
        for (const q of [-1, 1]) bar(m, [s * (gauge + 0.12), g.radius + 0.02, z + q * 0.1], [s * (gauge + 0.12), top - deep + 0.02, z + q * 0.15], 0.045, c.iron(0.85), { up: [1, 0, 0] });
      }
    }
  }
  const planks = (x, k) => {
    const n = [Math.round((2 * E) / 0.24), 1, 1][level];
    for (let i = 0; i < n; i++) along(m, [1, 0, 0], () => { const q = near ? 0.006 : 0; const [a, b] = [-E + (2 * E * i) / n + q, -E + (2 * E * (i + 1)) / n - q]; const e = near ? r.range(0, 0.02) : 0; box(m, [-x + e, top - 0.05, a], [x - e, top - (near ? r.range(0, 0.01) : 0), b], c.plank(near ? r.range(0.05, 0.75) : 0.35, k), ['ny']); });
    if (near) quadN(m, [-x + 0.02, top - 0.047, -E], [x - 0.02, top - 0.047, -E], [x - 0.02, top - 0.047, E], [-x + 0.02, top - 0.047, E], [0, 1, 0], c.black);
  };
  const stake = (s, z, x, y1, t) => {
    along(m, [0, 1, 0], () => box(m, ...lohi([s * x, top - deep + 0.02, z - t], [s * (x + 0.07), y1, z + t]), c.plank(0.25, 1), ['ny']));
    if (near) box(m, ...lohi([s * (x - 0.002), top - deep + 0.05, z - t - 0.025], [s * (x + 0.082), top - 0.06, z + t + 0.025]), c.iron(1), [s > 0 ? 'nx' : 'px']);
  };

  if (g.load === 'tub') {
    // The tub: plates that widen towards the rim, ribs outside, an iron rim.
    const [low, high] = [[X - 0.02, E - 0.22], [W - 0.04, E - 0.02]];
    const mid = top + (g.rim - top) * 0.42;
    const ring = (y) => { const t = clamp01((y - top) / (mid - top)); return [low[0] + (high[0] - low[0]) * t, low[1] + (high[1] - low[1]) * t]; };
    box(m, [-low[0] + 0.02, top - 0.06, -low[1]], [low[0] - 0.02, top, low[1]], c.iron(0.6), ['py']);
    const heights = [top, mid, g.rim];
    for (let i = 0; i < 2; i++) {
      const [[x0, z0], [x1, z1]] = [ring(heights[i]), ring(heights[i + 1])];
      const [y0, y1] = [heights[i], heights[i + 1]];
      const [nx, nz] = [i ? 0 : -(x1 - x0) / (y1 - y0), i ? 0 : -(z1 - z0) / (y1 - y0)];
      for (const s of [-1, 1]) {
        quadN(m, [s * x0, y0, -z0], [s * x0, y0, z0], [s * x1, y1, z1], [s * x1, y1, -z1], [s, nx, 0], c.paint(i ? 1 : 0.86));
        quadN(m, [-x0, y0, s * z0], [x0, y0, s * z0], [x1, y1, s * z1], [-x1, y1, s * z1], [0, nz, s], c.paint(i ? 0.97 : 0.84));
        // Ribs.
        const o = 0.045;
        const rib = (at, wide) => { for (const q of [-1, 1]) quadN(m, at(y0, 0, q * wide), at(y1, 0, q * wide), at(y1, o, q * wide), at(y0, o, q * wide), at(0, 0, q).map((v, k) => v - at(0, 0, 0)[k]), c.paint(0.8)); quadN(m, at(y0, o, -wide), at(y0, o, wide), at(y1, o, wide), at(y1, o, -wide), at(0, 1, 0).map((v, k) => v - at(0, 0, 0)[k]), c.paint(1.06)); };
        if (near) for (const z of [-1.15, -0.38, 0.38, 1.15]) rib((y, k, q) => { const [x] = ring(y || y0); return [s * (x + k), y, z + q]; }, 0.04);
        else if (level === 1) for (const z of [-0.8, 0.8]) { const at = (y, q) => { const [x] = ring(y); return [s * (x + 0.03), y, z + q]; }; quadN(m, at(y0, -0.06), at(y0, 0.06), at(y1, 0.06), at(y1, -0.06), [s, nx, 0], c.paint(0.86)); }
      }
    }
    const [hx, hz] = high;
    for (const s of [-1, 1]) {
      box(m, ...lohi([s * W, g.rim - 0.05, -hz - 0.04], [s * (hx - 0.07), g.rim + 0.03, hz + 0.04]), c.iron(1.1), level === 2 ? ['ny'] : []);
      box(m, ...lohi([-hx + 0.07, g.rim - 0.05, s * (hz + 0.04)], [hx - 0.07, g.rim + 0.03, s * (hz - 0.07)]), c.iron(1.1), level === 2 ? ['ny', 'px', 'nx'] : ['px', 'nx']);
    }
    heap(m, r, seed, { hx: hx - 0.075, hz: hz - 0.075, rim: g.rim, h, net: [[5, 9], [3, 5], [2, 3]][level], stuff: hex(look.load ?? '#1d1c1e'), near, lumps: 0, lid: 0.07 });
  } else {
    planks(X + (g.load === 'logs' ? 0.02 : 0.03), 1);
    const posts = g.load === 'logs' ? [-1.75, 1.75] : [-E + 0.3, E - 0.3];
    for (const s of [-1, 1]) for (const z of posts) stake(s, z, g.load === 'logs' ? W - 0.08 : W - 0.07, h - (g.load === 'logs' ? 0.22 : 0), g.load === 'logs' ? 0.06 : 0.045);
    if (g.load === 'logs') {
      // Three logs, two on them, one on top; bolsters under them.
      for (const z of posts) box(m, [-W + 0.04, top - 0.004, z - 0.1], [W - 0.04, top + 0.06, z + 0.1], c.plank(0.8, 0.85), ['ny']);
      const R = (h - top - 0.06) / (2 + 4 * 0.866);
      const [bark, cut, n1] = [hex(look.bark ?? '#4b382a'), hex(look.cut ?? '#b08a5a'), noise3(seed + 11)];
      const seg = [11, 7, 5][level];
      const log = (x, y, k) => {
        const rad = R * (near ? r.range(0.93, 0.99) : 0.98);
        const [z0, z1] = [-(E - 0.05 - (near ? r.range(0, 0.25) : 0.12 + 0.03 * k)), E - 0.05 - (near ? r.range(0, 0.25) : 0.12 + 0.03 * k)];
        const rows = near ? [[0, z0], [rad, z0], [rad * r.range(0.96, 1.01), z0 * 0.4], [rad * r.range(0.95, 1), z1 * 0.5], [rad * 0.94, z1], [0, z1]] : [[0, z0], [rad, z0], [rad * 0.95, z1], [0, z1]];
        turned(m, 'z', [x, y, 0], rows, seg, (p, n, i) => (i === 0 || i === rows.length - 2 ? scale3(cut, 0.8 + 0.3 * clamp01(0.5 + n1(p[0] * 9, p[1] * 9, 0))) : scale3(bark, 0.75 + 0.5 * clamp01(0.5 + n1(p[0] * 6, p[1] * 6, p[2] * 1.3)))), { phase: Math.PI / 2 });
      };
      const y = top + 0.06 + R;
      [[-2, 0], [0, 0], [2, 0], [-1, 1], [1, 1], [0, 2]].forEach(([x, row], k) => log(x * R, y + row * R * 1.732, k));
      if (near) for (const z of [-1.05, 1.1]) { // Two chains over them.
        const over = [[X, top - 0.02], [2.9 * R, y + 0.52 * R], [0.9 * R, y + 3.98 * R], [0.4 * R, y + 4.4 * R]];
        tube(m, [...over, ...[...over].reverse().map(([x, q]) => [-x, q])].map(([x, q]) => [x, q, z]), 0.017, 4, c.steel(0.75), { flat: true });
      }
    }
  }
  return Object.assign(fill(apart(turnRound(m), APART[level]), size), { boxes: g.boxes });
}

/** Slanted warning stripes on a beam's face: from x0 to x1, y0 to y1 at z, `n` of them. */
function stripes(m, x0, x1, y0, y1, z, dir, n, light, dark) {
  const step = (x1 - x0) / n;
  const lean = y1 - y0;
  const cut = (x) => Math.max(x0, Math.min(x1, x));
  for (let i = -1; i <= n; i++) {
    const [a, b] = [x0 + i * step, x0 + (i + 1) * step];
    // (A slanted piece cut off at the beam's ends: its corners, in order.)
    const P = [[a, y0], [b, y0], [b + lean, y1], [a + lean, y1]];
    if (P[1][0] <= x0 && P[2][0] <= x0) continue;
    if (P[0][0] >= x1) continue;
    const yAt = (from, x) => y0 + clamp01((x - from) / lean) * lean;
    const pts = [];
    const add = (x, y) => { if (!pts.some((q) => Math.hypot(q[0] - x, q[1] - y) < 1e-4)) pts.push([x, y]); };
    if (a >= x0) add(a, y0); else add(x0, yAt(a, x0));
    if (b <= x0) add(x0, yAt(b, x0)); else { if (a < x0) add(x0, y0); add(cut(b), y0); if (b + lean > x1) add(x1, yAt(b, x1)); }
    if (b <= x1) { if (b + lean <= x1) add(b + lean, y1); else add(x1, yAt(b, x1)); }
    if (a + lean < x1) { if (b + lean > x1) add(x1, y1); add(Math.max(x0, a + lean), y1); } else add(x1, yAt(a, x1));
    if (pts.length > 2) sheet(m, pts.map(([x, y]) => [x, y, z]), [0, 0, dir], i % 2 ? light : dark);
  }
}

/**
 * A diesel shunter: a cab between a long bonnet in front and a low one behind, a walk with railings round them, two trucks.
 * `g`: `deck` the walk's height, `boxes`.
 */
export function dieselMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const c = paints(seed, look);
  c.wheel = c.iron;
  const near = level === 0;
  const [W, D, top] = [w / 2, d / 2, g.deck];
  const [E, X] = [D - 0.2, W - 0.02];
  const glass = paneOf(look);
  trucks(m, c, level, 1.68);
  // The frame: the walk, its beams, the fuel tank between the trucks.
  box(m, [-X, top - 0.09, -E], [X, top, E], (p, n) => (n[1] > 0.5 ? c.iron(1.15) : c.trim(1))(p), level === 2 ? ['ny', 'pz', 'nz'] : ['pz', 'nz']);
  if (level < 2) box(m, [-0.85, 0.62, -E + 0.05], [0.85, top - 0.09, E - 0.05], c.iron(0.55), ['py', 'pz', 'nz']);
  box(m, [-1.22, 0.3, -0.72], [1.22, top - 0.1, 0.72], c.iron(0.8), level === 2 ? ['py', 'ny'] : ['py']);
  const warn = [c.trim(1), scale3(hex(look.iron), 0.8)];
  for (const s of [-1, 1]) {
    const [b0, b1] = [0.5, top + 0.02];
    box(m, [-X - 0.018, b0, Math.min(s * E, s * (E + 0.09))], [X + 0.018, b1, Math.max(s * E, s * (E + 0.09))], c.trim(0.95), near ? [s > 0 ? 'pz' : 'nz'] : []);
    if (near) stripes(m, -X - 0.018, X + 0.018, b0, b1, s * (E + 0.09), s, 14, warn[0], warn[1]);
    if (level < 2) {
      turned(m, 'y', [0, 0, s * (D - 0.11)], [[0, 0.76], [0.11, 0.76], [0.11, 1.0], [0, 1.0]], near ? 9 : 5, c.iron(1));
      if (near) for (const k of [-1, 1]) turned(m, 'z', [k * 0.78, 0.78, 0], s > 0 ? [[0.06, E + 0.08], [0.06, D - 0.04], [0.15, D - 0.04], [0.15, D], [0, D]] : [[0, -D], [0.15, -D], [0.15, -D + 0.04], [0.06, -D + 0.04], [0.06, -E - 0.08]], 10, c.steel(0.9));
    }
    // Steps at the corners.
    if (near) for (const k of [-1, 1]) for (const y of [0.36, 0.68]) box(m, ...lohi([k * (X - 0.26), y, s * (E - 0.44)], [k * (X + 0.005), y + 0.04, s * (E - 0.02)]), c.steel(0.95));
    if (near) for (const k of [-1, 1]) for (const z of [E - 0.46, E - 0.03]) box(m, ...lohi([k * (X - 0.02), 0.34, s * z], [k * (X + 0.01), top - 0.09, s * (z + 0.03)]), c.trim(0.9), ['py']);
  }

  // The bonnets: the long one in front with the engine's doors and the radiator, the low one behind.
  const hood = (x, y1, z0, z1, front) => {
    const b = 0.12; // (Its upper edges are cut off.)
    const P = level === 2 ? [[-x, top], [-x, y1], [x, y1], [x, top]] : [[-x, top], [-x, y1 - b], [-x + b, y1], [x - b, y1], [x, y1 - b], [x, top]];
    for (let i = 0; i + 1 < P.length; i++) { const [p, q] = [P[i], P[i + 1]]; quadN(m, [p[0], p[1], z0], [q[0], q[1], z0], [q[0], q[1], z1], [p[0], p[1], z1], [-(q[1] - p[1]), q[0] - p[0], 0], c.paint(p[1] === q[1] ? 1.04 : 1)); }
    sheet(m, P.map(([a, y]) => [a, y, front > 0 ? z1 : z0]), [0, 0, front], c.paint(0.97));
  };
  const [H, z0, z1, k0, k1] = [2.72, 0.46, E - 0.34, -E + 0.36, -1.16];
  hood(0.78, H, z0, z1, 1);
  hood(0.78, 2.02, k0, k1, -1);
  const band = [1.62, 1.8];
  for (const s of [-1, 1]) {
    if (level < 2) for (const [a, b] of [[z0, z1], [k0, k1]]) slab(m, [s * 0.78, a], [s * 0.78, b], ...band, c.trim(1), { o: 0.006 });
    if (!near) continue;
    const n = 5;
    for (let i = 0; i < n; i++) {
      const [a, b] = [z0 + 0.1 + ((z1 - z0 - 0.5) * i) / n + 0.02, z0 + 0.1 + ((z1 - z0 - 0.5) * (i + 1)) / n - 0.02];
      slab(m, [s * 0.78, a], [s * 0.78, b], 1.86, H - 0.2, c.paint(0.93), { o: 0.018, rim: 'tb01' });
      slab(m, [s * 0.78, a], [s * 0.78, b], top + 0.06, 1.56, c.paint(0.93), { o: 0.018, rim: 'tb01' });
      for (let q = 0; q < 3; q++) slab(m, [s * 0.78, a + 0.05], [s * 0.78, b - 0.05], 2.2 + q * 0.08, 2.235 + q * 0.08, c.black, { o: 0.021 });
    }
    // The radiator's grille at the side of the nose.
    slab(m, [s * 0.78, z1 - 0.38], [s * 0.78, z1 - 0.04], 1.86, H - 0.18, c.black, { o: 0.004 });
    for (let q = 0; q < 8; q++) slab(m, [s * 0.78, z1 - 0.38], [s * 0.78, z1 - 0.04], 1.88 + q * 0.083, 1.91 + q * 0.083, c.steel(0.75), { o: 0.02, rim: 't' });
  }
  // The nose: lamps over a grille; the back has its lamps too.
  const face = (z, s, y0, y1, lampY) => {
    if (level === 2) return;
    quadN(m, [-0.56, y0, z + s * 0.004], [0.56, y0, z + s * 0.004], [0.56, y1, z + s * 0.004], [-0.56, y1, z + s * 0.004], [0, 0, s], c.black);
    if (near) for (let q = 0; q < 7; q++) { const y = y0 + 0.02 + ((y1 - y0) * q) / 7; box(m, [-0.56, y, Math.min(z + s * 0.005, z + s * 0.03)], [0.56, y + 0.035, Math.max(z + s * 0.005, z + s * 0.03)], c.steel(0.75), [s > 0 ? 'nz' : 'pz', 'px', 'nx']); }
    for (const k of [-1, 1]) turned(m, 'z', [k * 0.17, lampY, 0], s > 0 ? [[0.12, z], [0.12, z + 0.06], [0.09, z + 0.06], [0, z + 0.05]] : [[0, z - 0.05], [0.09, z - 0.06], [0.12, z - 0.06], [0.12, z]], near ? 12 : 6, (p, n, i) => ((s > 0 ? i === 2 : i === 0) ? hex(look.lamp ?? '#d9d3bd') : c.iron(1.1)(p)));
  };
  face(z1, 1, 1.86, 2.36, 2.54);
  face(k0, -1, top + 0.12, 1.56, 1.9);
  // On the long bonnet: the exhaust, the fan under its grille.
  if (level < 2) {
    turned(m, 'y', [0, 0, 1.0], near ? [[0.15, H - 0.02], [0.13, H + 0.42], [0.1, H + 0.42], [0.09, H + 0.3], [0, H + 0.3]] : [[0.15, H - 0.02], [0.13, H + 0.42], [0, H + 0.42]], near ? 12 : 6, (p, n, i) => (i > 1 ? c.black : c.iron(0.9)(p)));
    turned(m, 'y', [0, 0, z1 - 0.52], [[0.42, H - 0.02], [0.42, H + 0.07], [0.36, H + 0.07], [0.36, H + 0.02], [0, H + 0.02]], near ? 16 : 8, (p, n, i) => (i > 2 ? c.black : c.steel(0.8)(p)));
    if (near) for (let q = 0; q < 3; q++) { const t = (q / 3) * Math.PI; bar(m, [Math.cos(t) * 0.38, H + 0.04 + q * 0.004, z1 - 0.52 + Math.sin(t) * 0.38], [-Math.cos(t) * 0.38, H + 0.04 + q * 0.004, z1 - 0.52 - Math.sin(t) * 0.38], 0.03, c.steel(0.85)); }
  }

  // The cab: windows all round, a roof that stands out over them.
  const [cx, c0, c1, eave] = [1.32, k1, z0, h - 0.42];
  const C = [[cx, c0], [cx, c1], [-cx, c1], [-cx, c0]];
  for (let i = 0; i < 4; i++) {
    const [a, b] = [C[i], C[(i + 1) % 4]];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    slab(m, a, b, top, eave, c.paint(1));
    const side = i % 2 === 0;
    const [y0, y1] = side ? [2.16, 3.16] : [i === 1 ? H + 0.1 : 2.16, 3.22];
    if (level < 2) slab(m, a, b, ...band, c.trim(1), { o: 0.006 });
    const spans = side ? [[0.16, L / 2 - 0.06], [L / 2 + 0.06, L - 0.16]] : i === 1 ? [[0.14, 1.24], [L - 1.24, L - 0.14]] : [[0.18, L / 2 - 0.1], [L / 2 + 0.1, L - 0.18]];
    for (const [t0, t1] of level === 2 ? [[spans[0][0], spans[1][1]]] : spans) {
      slab(m, on(a, b, t0), on(a, b, t1), y0, y1, glass(y0, y1), { o: 0.008 });
      if (near) {
        const f = 0.05;
        for (const [u, v] of [[y1, y1 + f], [y0 - f, y0]]) slab(m, on(a, b, t0 - f), on(a, b, t1 + f), u, v, c.iron(1), { o: 0.028, rim: 'tb01' });
        for (const [u, v] of [[t0 - f, t0], [t1, t1 + f]]) slab(m, on(a, b, u), on(a, b, v), y0, y1, c.iron(0.95), { o: 0.028, rim: '01' });
      }
    }
    // (The low windows of the front wall, beside the bonnet.)
    if (near && i === 1) for (const [t0, t1] of [[0.12, 0.44], [L - 0.44, L - 0.12]]) slab(m, on(a, b, t0), on(a, b, t1), 1.95, 2.62, glass(1.95, 2.62), { o: 0.01 });
    if (near && side) for (const t of [0.05, L - 0.05]) { const q = on(a, b, t); const s = Math.sign(q[0]); bar(m, [q[0] + s * 0.06, top + 0.25, q[1]], [q[0] + s * 0.06, 2.02, q[1]], 0.03, c.steel(1.1), { up: [0, 0, 1] }); }
  }
  const roof = [[-cx - 0.12, eave], [-cx * 0.55, h - 0.1], [cx * 0.55, h - 0.1], [cx + 0.12, eave]];
  for (let i = 0; i + 1 < roof.length; i++) {
    const [p, q] = [roof[i], roof[i + 1]];
    const n = [-(q[1] - p[1]), q[0] - p[0], 0];
    quadN(m, [p[0], p[1], c0 - 0.14], [q[0], q[1], c0 - 0.14], [q[0], q[1], c1 + 0.14], [p[0], p[1], c1 + 0.14], n, c.roof(1));
  }
  for (const [z, s] of [[c0 - 0.14, -1], [c1 + 0.14, 1]]) { sheet(m, roof.map(([x, y]) => [x, y, z]), [0, 0, s], c.roof(0.85)); if (level < 2) quadN(m, [-cx - 0.12, eave, z], [cx + 0.12, eave, z], [cx + 0.12, eave, z - s * 0.14], [-cx - 0.12, eave, z - s * 0.14], [0, -1, 0], c.iron(0.5)); }
  for (const s of [-1, 1]) if (level < 2) quadN(m, [s * cx, eave, c0], [s * cx, eave, c1], [s * (cx + 0.12), eave, c1], [s * (cx + 0.12), eave, c0], [0, -1, 0], c.iron(0.5));
  // Horns and a rotating lamp's housing on it.
  turned(m, 'y', [0.42, 0, -0.1], [[0.1, h - 0.11], [0.1, h - 0.02], [0.05, h], [0, h]], [10, 6, 4][level], c.brass(1));
  if (near) for (const k of [-0.09, 0.09]) turned(m, 'z', [-0.4 + k, h - 0.05, 0], [[0, -0.1], [0.022, -0.1], [0.022, 0.3], [0.048, 0.42], [0, 0.4]], 8, c.brass(1));

  // Railings round the walk.
  if (level < 2) {
    const t = near ? 0.036 : 0.055;
    const y = top + 0.98;
    for (const s of [-1, 1]) {
      for (const [a, b, posts] of [[c1 + 0.08, E - 0.06, near ? [c1 + 0.08, (c1 + E) / 2, E - 0.06] : [E - 0.06]], [-E + 0.06, c0 - 0.08, near ? [-E + 0.06, c0 - 0.08] : [-E + 0.06]]]) {
        bar(m, [s * (X - 0.05), y, a], [s * (X - 0.05), y, b], t, c.trim(1.05), { ends: near });
        for (const z of posts) bar(m, [s * (X - 0.05), top, z], [s * (X - 0.05), y, z], t * 0.9, c.trim(0.98), { up: [0, 0, 1] });
      }
      if (near) for (const k of [-1, 1]) { bar(m, [k * 0.32, y, s * (E - 0.06)], [k * (X - 0.068), y, s * (E - 0.06)], t, c.trim(1.05), { ends: true }); bar(m, [k * 0.33, top, s * (E - 0.06)], [k * 0.33, y, s * (E - 0.06)], t * 0.9, c.trim(0.98), { up: [0, 0, 1] }); }
    }
  }
  return Object.assign(fill(apart(turnRound(m), APART[level]), size), { boxes: g.boxes });
}

/**
 * A metro car, the same at both ends: a steel body that leans in above its windows, two double doors a side, a window to
 * each side of the end door. `g`: `floor` the doors' foot, `boxes`.
 */
export function metrocarMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const c = paints(seed, look);
  c.wheel = c.iron;
  const near = level === 0;
  const [W, D, floor] = [w / 2, d / 2, g.floor];
  const glass = paneOf(look);
  const L = D - 0.14;
  const roofY = h - 0.2;
  trucks(m, c, level, 1.95);
  // Its cross-section, from the skirt to the middle of the roof.
  const V = 2.74;
  const half = [[W - 0.1, 0.62], [W, floor], [W, V], ...(level === 2 ? [[W - 0.42, roofY]] : [[W - 0.08, V + 0.34], [W - 0.3, V + 0.62], [W - 0.72, roofY]])];
  const shape = [...half, ...[...half].reverse().map(([x, y]) => [-x, y])];
  const steel = (k) => (p) => scale3(c.paint(k)(p), 0.86 + 0.14 * clamp01((p[1] - 0.6) / 1.2));
  for (let i = 0; i + 1 < shape.length; i++) {
    const [p, q] = [shape[i], shape[i + 1]];
    const high = Math.min(p[1], q[1]) >= V;
    quadN(m, [p[0], p[1], -L], [q[0], q[1], -L], [q[0], q[1], L], [p[0], p[1], L], [q[1] - p[1], p[0] - q[0], 0], high && p[1] + q[1] > 2 * V + 0.8 ? c.roof(1) : steel(1));
  }
  if (level < 2) quadN(m, [-W + 0.1, 0.62, -L], [W - 0.1, 0.62, -L], [W - 0.1, 0.62, L], [-W + 0.1, 0.62, L], [0, -1, 0], c.iron(0.5));
  // Boxes on the roof: the fans.
  if (level < 2) for (const z of [-1.5, 1.5]) {
    box(m, [-0.62, roofY - 0.01, z - 0.72], [0.62, h, z + 0.72], c.roof(1.08), ['ny']);
    if (near) for (const q of [-0.36, 0.36]) turned(m, 'y', [0, 0, z + q], [[0.26, h - 0.001], [0.26, h + 0.004], [0, h + 0.004]], 12, c.black);
  } else box(m, [-0.6, roofY - 0.01, -2.2], [0.6, h, 2.2], c.roof(1.05), ['ny']);

  const [w0, w1] = [1.72, V - 0.1];
  for (const s of [-1, 1]) {
    const wall = (a, b, y0, y1, col, opt) => slab(m, [s * W, a], [s * W, b], y0, y1, col, opt);
    const doors = [-1.52, 1.52];
    if (level === 2) { wall(-L + 0.2, L - 0.2, w0, w1, glass(w0, w1), { o: 0.01 }); wall(-L, L, floor + 0.08, floor + 0.3, c.trim(1), { o: 0.01 }); continue; }
    // The stripe between the doors, the ribs in the steel under it.
    const between = [[-L, doors[0] - 0.72], [doors[0] + 0.72, doors[1] - 0.72], [doors[1] + 0.72, L]];
    for (const [a, b] of between) {
      wall(a, b, floor + 0.1, floor + 0.32, c.trim(1), { o: 0.006 });
      if (near) for (let q = 0; q < 3; q++) wall(a, b, floor + 0.42 + q * 0.1, floor + 0.46 + q * 0.1, steel(1.12), { o: 0.016, rim: 'tb01' });
    }
    // Windows: a pair in the middle, a small one at each end.
    const panes = [[-0.74, -0.03], [0.03, 0.74], [-L + 0.16, doors[0] - 0.84], [doors[1] + 0.84, L - 0.16]];
    for (const [a, b] of panes) {
      wall(a, b, w0, w1, glass(w0, w1), { o: 0.007 });
      if (!near) continue;
      const f = 0.035;
      for (const [u, v] of [[w1, w1 + f], [w0 - f, w0]]) wall(a - f + 0.006, b + f - 0.006, u, v, c.iron(0.9), { o: 0.022, rim: 'tb01' });
      for (const [u, v] of [[a - f + 0.006, a], [b, b + f - 0.006]]) wall(u, v, w0, w1, c.iron(0.85), { o: 0.022, rim: '01' });
      wall(a, b, w1 - 0.24, w1 - 0.215, c.iron(0.9), { o: 0.012 });
    }
    // The doors: two leaves each, a window in each leaf, a step below.
    for (const z of doors) {
      wall(z - 0.68, z + 0.68, floor + 0.02, V + 0.02, c.black, { o: 0.004 });
      for (const q of [-1, 1]) {
        const [a, b] = q < 0 ? [z - 0.66, z - 0.01] : [z + 0.01, z + 0.66];
        wall(a, b, floor + 0.04, V, steel(0.93), { o: 0.012, rim: near ? 'tb01' : '' });
        wall(a + 0.14, b - 0.14, w0 - 0.12, w1, glass(w0, w1), { o: 0.018 });
        if (near) wall(a, b, floor + 0.1, floor + 0.32, c.trim(0.95), { o: 0.016 });
      }
      if (near) {
        wall(z - 0.72, z + 0.72, V + 0.02, V + 0.07, c.iron(0.9), { o: 0.03, rim: 'tb01' });
        box(m, ...lohi([s * (W - 0.02), floor - 0.04, z - 0.66], [s * (W + 0.0), floor, z + 0.66]), c.steel(0.9));
      }
    }
  }
  // The ends.
  for (const s of [-1, 1]) {
    const z = s * L;
    sheet(m, shape.map(([x, y]) => [x, y, z]), [0, 0, s], steel(0.98));
    const at = (x0, x1, y0, y1, o, col, skip = []) => box(m, [x0, y0, Math.min(z, z + s * o)], [x1, y1, Math.max(z, z + s * o)], col, [s > 0 ? 'nz' : 'pz', ...skip]);
    const flat = (x0, x1, y0, y1, o, col) => quadN(m, [x0, y0, z + s * o], [x1, y0, z + s * o], [x1, y1, z + s * o], [x0, y1, z + s * o], [0, 0, s], col);
    if (level === 2) { flat(-W + 0.22, W - 0.22, 1.78, 2.72, 0.012, glass(1.78, 2.72)); flat(-W + 0.02, W - 0.02, floor + 0.08, floor + 0.3, 0.012, c.trim(1)); continue; }
    // A dark mask round the windows, the end door in the middle.
    flat(-W + 0.12, W - 0.12, 1.66, 2.84, 0.006, c.black);
    for (const k of [-1, 1]) {
      const [x0, x1] = [k * 0.46, k * (W - 0.2)].sort((a, b) => a - b);
      flat(x0, x1, 1.76, 2.74, 0.012, glass(1.76, 2.74));
      if (near) {
        bar(m, [k * 0.98, 1.74, z + s * 0.03], [k * 0.66, 2.44, z + s * 0.03], 0.024, c.iron(1.3), { up: [0, 0, 1] }); // The wiper.
        at(Math.min(k * (W - 0.05), k * 0.44), Math.max(k * (W - 0.05), k * 0.44), floor + 0.1, floor + 0.32, 0.01, c.trim(1));
      } else flat(Math.min(k * (W - 0.05), k * 0.44), Math.max(k * (W - 0.05), k * 0.44), floor + 0.1, floor + 0.32, 0.01, c.trim(1));
      for (const [x, r0, col] of [[W - 0.34, 0.1, hex(look.lamp ?? '#d9d3bd')], [W - 0.6, 0.075, hex(look.tail ?? '#7a1c18')]]) turned(m, 'z', [k * x, 1.52, 0], s > 0 ? [[r0, z], [r0, z + 0.035], [0, z + 0.03]] : [[0, z - 0.03], [r0, z - 0.035], [r0, z]], near ? 12 : 6, (p, n, i) => ((s > 0 ? i === 1 : i === 0) ? col : c.iron(1.1)(p)));
    }
    at(-0.38, 0.38, floor + 0.04, V + 0.08, 0.028, steel(0.94));
    flat(-0.24, 0.24, 1.76, 2.7, 0.034, glass(1.76, 2.7));
    if (near) {
      flat(-0.38, 0.38, floor + 0.1, floor + 0.32, 0.034, c.trim(0.95));
      for (const x of [-0.42, 0.42]) bar(m, [x, floor + 0.3, z + s * 0.06], [x, 2.5, z + s * 0.06], 0.03, c.steel(1.1), { up: [0, 0, 1] });
      for (let q = 0; q < 3; q++) at(-W + 0.16, W - 0.16, 0.7 + q * 0.09, 0.74 + q * 0.09, 0.07, c.iron(1));
    }
    box(m, ...lohi([-0.16, 0.4, s * (L - 0.3)], [0.16, 0.62, s * (D - 0.001)]), c.iron(0.9), near ? [] : ['py']);
  }
  return Object.assign(fill(apart(turnRound(m), APART[level]), size), { boxes: g.boxes });
}

/**
 * An old tram on two axles, the same at both ends: a painted body with narrowed ends, a row of windows all round, a
 * raised middle in its roof, a pole for the wire. `g`: `sill` where the windows start, `boxes`.
 */
export function tramMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const c = paints(seed, look);
  c.wheel = c.iron;
  const near = level === 0;
  const [W, D] = [w / 2 - 0.03, d / 2 - 0.1];
  const glass = paneOf(look);
  const [y0, sill, head, eave] = [0.5, g.sill, 2.42, 2.72];
  const plan = level === 2 ? [[W, -D + 0.3], [W, D - 0.3], [W - 0.32, D], [-W + 0.32, D], [-W, D - 0.3], [-W, -D + 0.3], [-W + 0.32, -D], [W - 0.32, -D]] : [[W, -D + 0.46], [W, D - 0.46], [W - 0.3, D], [-W + 0.3, D], [-W, D - 0.46], [-W, -D + 0.46], [-W + 0.3, -D], [W - 0.3, -D]];
  // What it runs on.
  const r = 0.34;
  for (const z of [-0.74, 0.74]) {
    if (level < 2) bar(m, [-0.5, r, z], [0.5, r, z], 0.08, c.iron(0.6));
    for (const s of [-1, 1]) wheel(m, s, 0.43, 0.56, z, r, c, level, {});
  }
  if (level < 2) for (const s of [-1, 1]) {
    box(m, ...lohi([s * 0.62, 0.3, -1.12], [s * 0.7, 0.46, 1.12]), c.iron(0.95), ['py']);
    if (near) for (const z of [-0.74, 0.74]) { box(m, ...lohi([s * 0.61, 0.24, z - 0.12], [s * 0.76, 0.44, z + 0.12]), c.iron(1.1)); for (const q of [-0.24, 0.24]) turned(m, 'y', [s * 0.66, 0, z + q], [[0.05, 0.44], [0.065, 0.49], [0.05, 0.54]], 7, c.steel(0.8)); }
  }
  sheet(m, plan.map(([x, z]) => [x, y0, z]), [0, -1, 0], c.iron(0.5));
  // Its walls: a painted panel, a rail, windows between posts, a board above them.
  for (let i = 0; i < plan.length; i++) {
    const [a, b] = [plan[i], plan[(i + 1) % plan.length]];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const side = i % 4 === 0;
    slab(m, a, b, y0, sill, c.paint(1));
    slab(m, a, b, sill, eave, c.trim(1));
    const n = side ? 4 : i % 4 === 2 ? 3 : 1;
    const gap = level === 2 ? 0.03 : 0.045;
    const door = (k) => side && k === n - 1;
    if (level === 2) { slab(m, on(a, b, 0.05), on(a, b, L - 0.05), sill + 0.08, head, glass(sill, head), { o: 0.008 }); continue; }
    for (let k = 0; k < n; k++) {
      const [t0, t1] = [(L * k) / n + gap, (L * (k + 1)) / n - gap];
      if (door(k)) { // The way in: two leaves with tall panes, a step.
        slab(m, on(a, b, t0 - 0.01), on(a, b, t1 + 0.01), y0 + 0.02, head + 0.06, c.paint(0.8), { o: 0.007 });
        for (const [u, v] of [[t0 + 0.02, (t0 + t1) / 2 - 0.012], [(t0 + t1) / 2 + 0.012, t1 - 0.02]]) { slab(m, on(a, b, u), on(a, b, v), y0 + 0.06, head + 0.02, c.paint(1.08), { o: 0.016, rim: near ? 'tb01' : '' }); slab(m, on(a, b, u + 0.045), on(a, b, v - 0.045), 1.0, head - 0.06, glass(1, head), { o: 0.02 }); }
        if (near) { const [p, q] = [on(a, b, t0), on(a, b, t1)]; const s = Math.sign(p[0]); box(m, ...lohi([p[0] - s * 0.05, 0.3, p[1]], [p[0] + s * 0.03, 0.34, q[1]]), c.iron(1.1)); }
        continue;
      }
      slab(m, on(a, b, t0), on(a, b, t1), sill + 0.08, head, glass(sill, head), { o: 0.006 });
      if (near) {
        slab(m, on(a, b, t0), on(a, b, t1), head - 0.24, head - 0.215, c.trim(0.85), { o: 0.014 });
        if (side) slab(m, on(a, b, t0 + 0.03), on(a, b, t1 - 0.03), y0 + 0.14, sill - 0.12, c.paint(0.9), { o: 0.012, rim: 'tb01' });
      }
    }
    if (near) {
      const stop = side ? (L * (n - 1)) / n : L;
      slab(m, a, on(a, b, stop), sill - 0.02, sill + 0.045, c.brass(0.95), { o: 0.03, rim: 'tb01' });
      slab(m, a, on(a, b, stop), y0 + 0.02, y0 + 0.07, c.brass(0.9), { o: 0.02, rim: 'tb' });
    } else slab(m, a, b, sill - 0.02, sill + 0.045, c.brass(0.95), { o: 0.01 });
  }
  // The roof: out over the walls, then a raised middle with its own little panes.
  const ringOf = (k, kz, y) => plan.map(([x, z]) => [x * k, y, z * kz]);
  const rings = [ringOf(1.034, 1.02, eave), ringOf(1.034, 1.02, eave + 0.05), ...(level === 2 ? [] : [ringOf(0.86, 0.9, eave + 0.17)]), ringOf(0.5, 0.74, eave + 0.24)];
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < plan.length; k++) {
    const [p, q, u, v] = [rings[i][k], rings[i][(k + 1) % plan.length], rings[i + 1][(k + 1) % plan.length], rings[i + 1][k]];
    const e = [q[0] - p[0], 0, q[2] - p[2]];
    let n = [e[2], i ? 1.6 : 0, -e[0]];
    if (n[0] * (p[0] + q[0]) + n[2] * (p[2] + q[2]) < 0) n = [-n[0], n[1], -n[2]];
    quadN(m, p, q, u, v, n, i ? c.roof(1) : c.trim(0.9));
  }
  if (level < 2) for (let k = 0; k < plan.length; k++) quadN(m, rings[0][k], rings[0][(k + 1) % plan.length], [plan[(k + 1) % plan.length][0], eave, plan[(k + 1) % plan.length][1]], [plan[k][0], eave, plan[k][1]], [0, -1, 0], c.iron(0.6));
  sheet(m, rings[rings.length - 1], [0, 1, 0], c.roof(1));
  const [mx, mz, my] = [0.36, D * 0.66, eave + 0.46];
  box(m, [-mx, eave + 0.2, -mz], [mx, my, mz], c.trim(0.95), ['ny', 'py']);
  box(m, [-mx - 0.06, my, -mz - 0.08], [mx + 0.06, my + 0.06, mz + 0.08], c.roof(1.05), level === 2 ? ['ny'] : []);
  if (level < 2) for (const s of [-1, 1]) { const n = near ? 5 : 1; for (let k = 0; k < n; k++) { const [a, b] = [-mz + (2 * mz * k) / n + 0.04, -mz + (2 * mz * (k + 1)) / n - 0.04]; slab(m, [s * mx, a], [s * mx, b], eave + 0.3, my - 0.03, glass(eave + 0.3, my), { o: 0.006 }); } }
  // The pole: a post on springs, the arm leaning back to the wire.
  {
    const at = my + 0.06;
    turned(m, 'y', [0, 0, 0.2], [[0.16, at - 0.01], [0.16, at + 0.05], [0.06, at + 0.12], [0.06, at + 0.2], [0, at + 0.2]], [10, 6, 4][level], c.iron(1));
    const tip = [0, h - 0.05, -D + 0.12];
    bar(m, [0, at + 0.14, 0.24], tip, near ? 0.045 : 0.07, c.steel(0.9), { up: [1, 0, 0] });
    turned(m, 'x', [0, h - 0.055, -D + 0.1], [[0, -0.03], [0.055, -0.03], [0.055, 0.03], [0, 0.03]], [10, 6, 4][level], c.brass(1), { phase: Math.PI / 2 });
    if (near) for (const s of [-1, 1]) bar(m, [s * 0.07, at + 0.1, 0.1], [s * 0.02, at + 0.3, -0.3], 0.022, c.steel(0.8));
  }
  // The ends: a lamp, a bumper, a guard above the rails.
  for (const s of [-1, 1]) {
    const z = s * D;
    box(m, ...lohi([-W + 0.24, 0.51, z], [W - 0.24, 0.66, s * (d / 2)]), c.iron(0.95), level === 2 ? ['ny', s > 0 ? 'nz' : 'pz'] : [s > 0 ? 'nz' : 'pz']);
    if (level === 2) continue;
    turned(m, 'z', [0, 1.12, 0], s > 0 ? [[0.13, z], [0.14, z + 0.05], [0.105, z + 0.07], [0, z + 0.06]] : [[0, z - 0.06], [0.105, z - 0.07], [0.14, z - 0.05], [0.13, z]], near ? 14 : 7, (p, n, i) => ((s > 0 ? i === 2 : i === 0) ? hex(look.lamp ?? '#d9d3bd') : c.brass(1)(p)));
    if (near) {
      for (let q = 0; q < 6; q++) { const x = -0.5 + q * 0.2; bar(m, [x, 0.14, z - s * 0.06], [x, 0.52, z - s * 0.14], 0.03, c.iron(1), { up: [1, 0, 0] }); }
      box(m, ...lohi([-0.56, 0.11, z - s * 0.08], [0.56, 0.16, z - s * 0.02]), c.iron(1.05));
      for (const x of [-W + 0.33, W - 0.33]) bar(m, [x, 0.86, z + s * 0.05], [x, 1.36, z + s * 0.05], 0.026, c.brass(1), { up: [0, 0, 1] });
    }
  }
  return Object.assign(fill(apart(turnRound(m), APART[level]), size), { boxes: g.boxes });
}
