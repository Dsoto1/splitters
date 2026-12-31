// Five vehicles and machines that stand (kit-prop type `motor`, docs/CONTENT_PIPELINE.md, "Kit props"; 2026-12-31): an armoured truck, a landing
// craft with its ramp down, a crawler crane, a mine's haul truck and a raiders' buggy. Each fills the box of the bought model it is to follow and collides
// as that one did (`boxes` in the family's settings). Drawn anew: no marks, no letters, nothing glows. The helpers stand first: `moved` turns or bends
// what was just drawn, `strap` is a plate that follows a line, `roller` a tyre with its lugs on a rim.

import { norm } from '../env/mesh.mjs';
import { rng } from '../env/rng.mjs';
import { noise3 } from '../env/noise.mjs';
import { Mesh, clamp01, hex, mix3, quadN, scale3 } from './geom.mjs';
import { fill, sheet, skin, tube as bent } from './vessel.mjs';
import { paints, turned } from './train.mjs';
import { block, rod, wedge } from './workyard.mjs';
import { apart, layerStep } from './coplanar.mjs';

// ---------------------------------------------------------------- helpers

/** `tube` (vessel.mjs) with its ends shut, its colour a function or one colour. */
const tube = (m, pts, r, sides, colour, opts = {}) => bent(m, pts, r, sides, typeof colour === 'function' ? colour : () => colour, { caps: !opts.closed, ...opts });

/** Draws on `m`, then moves each of the new points by `to(p)`, and its normals by `turn(n)`, or, without it, makes each flat face's normal anew. */
export function moved(m, draw, to, turn = null) {
  const [v0, i0] = [m.P.length / 3, m.I.length];
  draw();
  for (let i = v0; i < m.P.length / 3; i++) {
    const p = to([m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]]);
    m.P.splice(i * 3, 3, ...p);
    if (turn) m.N.splice(i * 3, 3, ...turn([m.N[i * 3], m.N[i * 3 + 1], m.N[i * 3 + 2]]));
  }
  if (turn) return;
  const at = (i) => [m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]];
  for (let i = i0; i < m.I.length; i += 3) {
    const [a, b, c] = [at(m.I[i]), at(m.I[i + 1]), at(m.I[i + 2])];
    const [u, w] = [b.map((v, k) => v - a[k]), c.map((v, k) => v - a[k])];
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    if (Math.hypot(...n) < 1e-9) continue;
    const q = norm(n);
    for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) m.N[m.I[i + k] * 3 + j] = q[j];
  }
}

/** `moved` as a turn by `a` round the axis `ax` (0 x, 1 y, 2 z) through `o`, then on by `by`. */
const spun = (m, ax, a, o, draw, by = [0, 0, 0]) => {
  const [u, v] = [(ax + 1) % 3, (ax + 2) % 3];
  const [cs, sn] = [Math.cos(a), Math.sin(a)];
  const t = (p) => { const q = [...p]; q[u] = p[u] * cs - p[v] * sn; q[v] = p[u] * sn + p[v] * cs; return q; };
  moved(m, draw, (p) => t(p.map((w, k) => w - o[k])).map((w, k) => w + o[k] + by[k]), t);
};

/** A plate `th` thick that follows the line `pts` ([along, height], …), across `ax` (0: x, the line in z; 2: z, the line in x) from `t0` to `t1`. It lies to the right of the line, as one walks along it towards more `along`: under a floor. */
export function strap(m, ax, pts, t0, t1, th, colour, { under = colour, edge = colour } = {}) {
  const at = ([u, y], t) => (ax === 0 ? [t, y, u] : [u, y, t]);
  const dir = pts.slice(1).map((q, i) => { const p = pts[i]; const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l]; }); // To the right of each stretch.
  const low = pts.map((p, i) => { const [a, b] = [dir[Math.max(0, i - 1)], dir[Math.min(dir.length - 1, i)]]; const k = th / Math.max(0.35, (1 + a[0] * b[0] + a[1] * b[1]) / 2) / 2; return [p[0] + (a[0] + b[0]) * k, p[1] + (a[1] + b[1]) * k]; });
  const n = ([a, b], s) => (ax === 0 ? [0, s * b, s * a] : [s * a, s * b, 0]);
  const side = ax === 0 ? [1, 0, 0] : [0, 0, 1];
  for (let i = 0; i + 1 < pts.length; i++) {
    quadN(m, at(pts[i], t0), at(pts[i + 1], t0), at(pts[i + 1], t1), at(pts[i], t1), n(dir[i], -1), colour);
    quadN(m, at(low[i], t0), at(low[i + 1], t0), at(low[i + 1], t1), at(low[i], t1), n(dir[i], 1), under);
    for (const [t, s] of [[t0, -1], [t1, 1]]) quadN(m, at(pts[i], t), at(pts[i + 1], t), at(low[i + 1], t), at(low[i], t), side.map((v) => v * s), edge);
  }
  for (const [i, s] of [[0, -1], [pts.length - 1, 1]]) { const d = dir[Math.min(i, dir.length - 1)]; quadN(m, at(pts[i], t0), at(pts[i], t1), at(low[i], t1), at(low[i], t0), ax === 0 ? [0, s * d[0], -s * d[1]] : [-s * d[1], s * d[0], 0], edge); }
}

/**
 * A wheel on an axle along `ax` (0 x, 2 z), its middle at `o`, radius `r`, `w` wide, its outer face towards `s`: a tyre with two rows of lugs round a
 * dished rim with a hub and its bolts. `cap`: how far the hub stands out past the tyre. `lugs` in a row.
 * It is drawn after the Rugged Off-Road Tire the game's own buggies ride on. That model itself (public/models/vehicles/offroad_tire.glb) can't be used: a
 * kit piece has one mesh and no pictures of its own, and cut down it only reads from about 1,400 triangles a wheel, 11,000 on the armoured truck.
 */
export function roller(m, ax, o, r, w, s, c, level, { lugs = 16, deep = 0.03, wide = 0.35, rim = c.sill(1), cap = 0, hole = 0.56, seg = [18, 12, 8][level], bolts = 6 } = {}) {
  const near = level === 0;
  const A = ax === 0 ? 'x' : 'z';
  const face = (rows) => (s > 0 ? rows : rows.map(([a, t]) => [a, -t]).reverse());
  const spin = (rows, n, col, phase = Math.PI) => turned(m, A, o, face(rows), n, typeof col === 'function' ? (p, q, i) => col(p, q, s > 0 ? i : rows.length - 2 - i) : col, { phase: ax === 0 ? phase : -Math.PI / 2 });
  const R = near ? r * (1 - deep) : r;
  const h = w / 2;
  const rubber = c.iron(0.42);
  const wall = c.iron(0.52);
  const ring = c.iron(0.68);
  const [q, e] = [r * hole, Math.min(h * 0.3, r * 0.12)];
  if (level === 2) { spin([[0, -h], [r, -h], [r, h], [q, h], [0, h + cap]], seg, (p, n, i) => (i < 3 ? rubber : rim)(p)); return; }
  // Near: a round shoulder, then a raised ring on the wall.
  if (near) spin([[q, -h], [r * 0.9, -h], [R, -h + e], [R, h - e], [R * 0.965, h - e * 0.35], [r * 0.87, h], [r * 0.79, h], [r * 0.765, h - 0.02 * r], [q, h - 0.02 * r]], seg, (p, n, i) => (i === 5 ? ring : i === 0 || i > 3 ? wall : rubber)(p));
  else spin([[q, -h], [R * 0.93, -h], [R, -h + e], [R, h - e], [R * 0.93, h], [q, h]], seg, (p, n, i) => (i === 0 || i === 4 ? wall : rubber)(p));
  // The rim starts a little behind the tyre's wall and past its edge: the two have different counts of corners.
  if (near) spin([[q * 1.05, h - 0.03 * r], [q * 0.9, h - 0.045 * r], [q * 0.84, h - w * 0.2], [q * 0.5, h - w * 0.2], [q * 0.36, h + cap], [0, h + cap]], 12, rim);
  else spin([[q * 1.06, h - 0.015 * r], [q * 0.6, h - w * 0.17], [q * 0.36, h + cap], [0, h + cap]], 8, rim);
  spin([[0, -h * 0.94], [q * 1.1, -h * 0.94]], 8, c.iron(0.4));
  if (!near) return;
  const put = (a, rr, t) => (ax === 0 ? [o[0] + s * t, o[1] + Math.cos(a) * rr, o[2] + Math.sin(a) * rr] : [o[0] + Math.sin(a) * rr, o[1] + Math.cos(a) * rr, o[2] + s * t]);
  const step = (Math.PI * 2) / lugs;
  for (let i = 0; i < lugs; i++) for (const k of [-1, 1]) {
    // A lug from the shoulder in to the middle, slanting; the two rows stand half a step apart. One lies flat on the ground.
    const a = Math.PI + step * (i + (k > 0 ? 0 : 0.5));
    const [half, lean] = [step * wide, step * 0.3];
    const [t0, t1, t2] = [h * 0.05 * k, (h - e * 0.7) * k, (h - e * 0.12) * k];
    const P = (sa, rr, t, on) => put(a + sa * half + on * lean, rr, t);
    const N = (da, rr, t) => { const [x, y, z] = put(a + da, rr, t); const m0 = put(a, 0, 0); return [x - m0[0], y - m0[1], z - m0[2]]; };
    const low = r * (1 - deep * 1.25);
    quadN(m, P(-1, r, t0, 1), P(1, r, t0, 1), P(1, r, t1, 0), P(-1, r, t1, 0), N(0, 1, 0), c.iron(0.5));
    for (const sa of [-1, 1]) quadN(m, P(sa, low, t0, 1), P(sa, low, t1, 0), P(sa, r, t1, 0), P(sa, r, t0, 1), N((sa * Math.PI) / 2, 1, 0), c.iron(0.32));
    quadN(m, P(-1, r, t1, 0), P(1, r, t1, 0), P(1, R * 0.955, t2, 0), P(-1, R * 0.955, t2, 0), N(0, 0.5, k * 0.5 * r), c.iron(0.46));
  }
  // Openings in the dish, as in the Rugged Off-Road Tire's wheel; a bolt on each spoke between them.
  for (let i = 0; i < bolts; i++) { const a = (i / bolts) * Math.PI * 2; const d = Math.PI / bolts; const t = h - w * 0.2 + r * 0.012; const n = [0, 0, 0]; n[ax] = s; quadN(m, put(a - d * 0.62, q * 0.58, t), put(a + d * 0.62, q * 0.58, t), put(a + d * 0.6, q * 0.8, t), put(a - d * 0.6, q * 0.8, t), n, c.iron(0.26)); }
  for (let i = 0; i < bolts; i++) { const a = ((i + 0.5) / bolts) * Math.PI * 2; const p = put(a, q * 0.68, h - w * 0.2); bolt(m, ax, p, s, r * 0.045, c.steel(0.9)); }
}

/**
 * The paints of `c` as a machine in use wears them: dust (`look.dust`) from the ground up to the height `top`, thickest low down and in patches.
 * `much`: how much of it at the bottom.
 */
function dusty(seed, look, top, much = 0.62) {
  const c = paints(seed, look);
  const n = noise3(seed + 71);
  const dust = hex(look.dust ?? '#8d7a5e');
  const on = (f, k) => (...a) => { const g = f(...a); const v = 0.45 + 0.55 * Math.min(1, a[0] ?? 1); return (p) => { const d = clamp01(1 - p[1] / top); return mix3(g(p), scale3(dust, v), clamp01(much * k * Math.sqrt(d) * (0.78 + 0.5 * n(p[0] * 2.3, p[1] * 2.3, p[2] * 2.3)))); }; };
  return { ...c, paint: on(c.paint, 1), trim: on(c.trim, 1), iron: on(c.iron, 0.8), sill: on(c.sill, 1), steel: on(c.steel, 0.7), clean: c };
}

/** A flat face (four corners) with what stands round it a shade darker: a pane, a hatch. Lifted by `up` along `n`. */
function pane(m, q, n, up, glass, rim, dark) {
  const mid = [0, 1, 2].map((k) => q.reduce((s, p) => s + p[k] / 4, 0));
  const at = (p, f, o) => p.map((v, k) => mid[k] + (v - mid[k]) * f + n[k] * o);
  const L = Math.max(...q.map((p) => Math.hypot(...p.map((v, k) => v - mid[k]))));
  quadN(m, ...q.map((p) => at(p, 1, up)), n, dark);
  quadN(m, ...q.map((p) => at(p, 1 - rim / L, up * 2)), n, glass);
}

/** Glass that shows a little sky towards its top. */
const glassOf = (look, y0, y1) => (p) => mix3(hex(look.glass), hex(look.sky ?? '#7f98a3'), 0.4 * Math.min(1, Math.max(0, (p[1] - y0) / (y1 - y0))));

/** A bolt's head on a face across `ax`, facing `s`. */
const bolt = (m, ax, p, s, r, c) => { turned(m, 'xyz'[ax], p, s > 0 ? [[r, 0], [0, r * 0.7]] : [[0, -r * 0.7], [r, 0]], 5, c); };

const done = (m, size, g, level) => Object.assign(fill(apart(m, layerStep(size, level)), size), { boxes: g.boxes });

// ---------------------------------------------------------------- the armoured truck

/**
 * An armoured truck on eight wheels, its front towards +z: a tall hull of bolted plates with lockers under it, a cab with narrow glass behind a sloping
 * bonnet, a gun under its canvas on the roof. `look`: `paint`, `trim` (plates and lids), `iron`, `steel`, `sill` (rims), `glass`, `canvas`.
 */
export function armouredTruckMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = dusty(seed, look, 2.7);
  const near = level === 0;
  const far = level === 2;
  const e = near ? 0.03 : 0;
  const [paint, trim, iron, steel] = [c.paint(1), c.trim(1), c.iron(0.7), c.steel(1)];
  const dark = c.iron(0.32);
  const canvas = hex(look.canvas);
  const cloth = (p, n) => scale3(canvas, 0.7 + 0.35 * Math.max(0, n[1]));
  // The frame, axles and wheels.
  block(m, [-0.72, 0.62, -3.75], [0.72, 1.56, 3.6], 0, iron);
  const axles = [-3.0, -1.67, -0.04];
  for (const z of axles) for (const s of [-1, 1]) roller(m, 0, [s * 1.27, 0.67, z], 0.67, 0.62, s, c, level);
  for (const s of [-1, 1]) spun(m, 1, 0.2, [s * 1.398, 0.67, 3.1], () => roller(m, 0, [s * 1.398, 0.67, 3.1], 0.67, 0.58, s, c, level));
  if (!far) for (const z of [...axles, 3.1]) { rod(m, [-1.05, 0.67, z], [1.05, 0.67, z], 0.1, 6, iron, false); turned(m, 'x', [0, 0.67, z], [[0, -0.26], [0.2, -0.16], [0.2, 0.16], [0, 0.26]], 8, dark); }
  // The hull and the lid over it.
  wedge(m, 2, [[1.56, 1.58], [1.62, 2.2], [1.6, 3.12], [1.4, 3.42], [-1.4, 3.42], [-1.6, 3.12], [-1.62, 2.2], [-1.56, 1.58]], -4.3, 0.41, near ? 0.05 : 0, paint);
  for (const s of [-1, 1]) {
    const x = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
    const back = s > 0 ? 'nx' : 'px';
    for (const [i, [z0, z1]] of [[-4.12, -2.88], [-2.78, -1.4], [-1.3, 0.24]].entries()) {
      const [a, b] = x(1.55, 1.655);
      block(m, [a, 2.24, z0], [b, 3.06, z1], e, trim, { skip: [back] });
      block(m, [a, 1.63, z0], [b + (s > 0 ? 0.015 : 0), 2.12, z1], 0, i === 1 ? paint : c.paint(0.93), { skip: [back] });
      if (!near) continue;
      for (const y of [2.32, 2.98]) for (const z of [z0 + 0.09, (z0 + z1) / 2, z1 - 0.09]) bolt(m, 0, [s * 1.655, y, z], s, 0.026, steel);
      for (const z of [z0 + 0.25, z1 - 0.25]) block(m, [x(1.66, 1.685)[0], 1.98, z - 0.05], [x(1.66, 1.685)[1], 2.09, z + 0.05], 0, steel, { skip: [back] });
      quadN(m, [s * 1.671, 2.03, z0 + 0.035], [s * 1.671, 2.03, z1 - 0.035], [s * 1.671, 2.042, z1 - 0.035], [s * 1.671, 2.042, z0 + 0.035], [s, 0, 0], dark);
      if (i) { // a slit to look through, a hood over it
        const zc = (z0 + z1) / 2;
        pane(m, [[s * 1.656, 2.58, zc - 0.24], [s * 1.656, 2.58, zc + 0.24], [s * 1.656, 2.76, zc + 0.24], [s * 1.656, 2.76, zc - 0.24]], [s, 0, 0], 0.004, glassOf(look, 2.55, 2.8), 0.045, c.trim(0.7));
        block(m, [x(1.65, 1.685)[0], 2.78, zc - 0.28], [x(1.65, 1.685)[1], 2.81, zc + 0.28], 0, trim, { skip: [back] });
      }
    }
    if (far) continue;
    // Mudguards over the rear wheels; the tank and the steps between the axles.
    strap(m, 0, [[-3.98, 0.95], [-3.72, 1.2], [-3.4, 1.46], [-1.32, 1.46], [-1.05, 1.25], [-0.68, 1.25], [-0.42, 1.46], [0.34, 1.46], [0.72, 0.98]], ...x(0.94, 1.6), 0.05, paint, { under: dark });
    turned(m, 'z', [s * 1.24, 0.82, 0], [[0, 0.86], [0.27, 0.86], [0.3, 0.89], [0.3, 1.6], [0.27, 1.63], [0, 1.63]], near ? 12 : 8, c.paint(0.85));
    if (near) for (const z of [1.02, 1.46]) turned(m, 'z', [s * 1.24, 0.82, 0], [[0.3, z], [0.312, z + 0.002], [0.312, z + 0.05], [0.3, z + 0.052]], 12, steel);
    for (const y of [0.56, 0.84, 1.08]) block(m, [x(1.0, 1.56)[0], y, 1.72], [x(1.0, 1.56)[1], y + 0.07, 2.18], 0, iron);
    block(m, [x(0.95, 1.05)[0], 0.58, 1.75], [x(0.95, 1.05)[1], 1.4, 2.15], 0, paint);
  }
  // The back: two doors with a pane each, lamps, the bumper with a hook.
  for (const s of [-1, 1]) {
    const x = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
    block(m, [x(0.015, 1.12)[0], 1.72, -4.34], [x(0.015, 1.12)[1], 3.12, -4.29], near ? 0.012 : 0, trim, { skip: ['pz'] });
    if (far) continue;
    pane(m, [[s * 0.35, 2.58, -4.341], [s * 0.85, 2.58, -4.341], [s * 0.85, 2.82, -4.341], [s * 0.35, 2.82, -4.341]], [0, 0, -1], 0.003, glassOf(look, 2.55, 2.85), 0.05, c.trim(0.7));
    block(m, [s * 1.3 - 0.07, 1.68, -4.34], [s * 1.3 + 0.07, 2.0, -4.3], 0, hex('#8f1f18'), { skip: ['pz'] });
    if (!near) continue;
    for (const y of [1.9, 2.42, 2.94]) rod(m, [s * 1.13, y - 0.07, -4.325], [s * 1.13, y + 0.07, -4.325], 0.026, 6, steel);
    rod(m, [s * 0.1, 2.05, -4.345], [s * 0.1, 2.45, -4.345], 0.011, 5, steel);
  }
  block(m, [-1.42, 0.92, -4.06], [1.42, 1.22, -3.76], e, iron);
  block(m, [-1.34, 1.2, -4.12], [1.34, 1.6, -3.95], 0, c.paint(0.8));
  if (near) { block(m, [-0.12, 0.98, -4.16], [0.12, 1.14, -4.05], 0.01, steel); for (const s of [-1, 1]) block(m, [s * 1.12 - 0.13, 0.62, -3.88], [s * 1.12 + 0.13, 0.93, -3.85], 0, dark); }
  // On the roof: a hatch, a vent, two aerials, the gun in its canvas on a ring.
  block(m, [0.12, 3.4, -2.95], [1.08, 3.53, -1.85], near ? 0.025 : 0, trim, { skip: ['ny'] });
  turned(m, 'y', [-0.88, 0, -2.3], [[0.44, 3.41], [0.42, 3.5], [0.2, 3.52], [0.16, 3.68], [0, 3.69]], [16, 8, 6][level], c.iron(0.9));
  {
    const n = [10, 6, 4][level];
    const hull = [[-3.0, 0, 0, 3.8], [-2.99, 0.05, 0.05, 3.8], [-2.9, 0.12, 0.13, 3.81], [-2.55, 0.16, 0.19, 3.82], [-2.15, 0.175, 0.2, 3.825], [-1.98, 0.12, 0.13, 3.83], [-1.9, 0.062, 0.062, 3.835], [-1.56, 0.052, 0.052, 3.84], [-1.54, 0.0, 0.0, 3.84]].filter((_, i) => near || i % 2 === 0 || i === 1);
    skin(m, [...hull].reverse().map(([z, ry, rx, y]) => Array.from({ length: n }, (_, k) => { const a = (k / n) * Math.PI * 2; return [-0.88 + Math.cos(a) * rx, y + Math.sin(a) * ry, z]; })), cloth, { wrap: true });
    if (near) for (const [z, ry, rx, y] of [[-2.72, 0.147, 0.167, 3.816], [-2.3, 0.174, 0.2, 3.823]]) tube(m, Array.from({ length: 8 }, (_, k) => { const a = (k / 8) * Math.PI * 2; return [-0.88 + Math.cos(a) * rx * 1.02, y + Math.sin(a) * ry * 1.02, z]; }), 0.014, 3, dark, { closed: true });
  }
  if (!far) {
    turned(m, 'y', [0.55, 0, -0.75], [[0.16, 3.41], [0.16, 3.48], [0.24, 3.49], [0.2, 3.55], [0, 3.57]], near ? 12 : 8, trim);
    for (const x of [-0.95, 0.87]) rod(m, [x, 3.4, -3.86], [x, 3.82, -3.88], 0.013, 4, dark);
    if (near) for (const x of [-1.2, 1.2]) { rod(m, [x, 3.5, -1.2], [x, 3.5, 0.2], 0.018, 5, steel); for (const z of [-1.1, 0.1]) rod(m, [x, 3.4, z], [x, 3.5, z], 0.014, 4, steel, false); }
  }
  // The cab: its front third narrows towards the bonnet.
  const Z0 = 1.92;
  const narrow = (p) => [p[0] * (1 - 0.23 * Math.max(0, (p[2] - Z0) / 1.12)) * (1 - 0.08 * Math.max(0, p[1] - 2.2)), p[1], p[2]];
  const rake = [[3.06, 2.34], [2.89, 2.96]]; // The windscreen's foot and head, [z, y].
  moved(m, () => {
    wedge(m, 0, [[0.74, 1.4], [Z0, 1.32], [Z0, 3.16], [0.95, 3.18], [0.74, 3.02]], -1.5, 1.5, near ? 0.06 : 0, paint, { skip: near ? [1] : [] });
    wedge(m, 0, [[Z0, 1.32], [3.02, 1.5], rake[0], rake[1], [2.75, 3.12], [Z0, 3.16]], -1.5, 1.5, near ? 0.06 : 0, paint, { skip: near ? [5] : [] });
    const d = [(rake[1][1] - rake[0][1]), -(rake[1][0] - rake[0][0])];
    const L = Math.hypot(...d);
    const nf = [0, d[1] / L, d[0] / L];
    const f = (x, t) => [x, rake[0][1] + (rake[1][1] - rake[0][1]) * t, rake[0][0] + (rake[1][0] - rake[0][0]) * t];
    for (const s of [-1, 1]) {
      pane(m, [f(s * 0.06, 0.14), f(s * 1.36, 0.14), f(s * 1.36, 0.9), f(s * 0.06, 0.9)], nf, far ? 0.012 : 0.006, glassOf(look, 2.3, 2.95), 0.07, c.paint(0.6));
      pane(m, [[s * 1.5, 2.28, 1.06], [s * 1.5, 2.28, 1.84], [s * 1.5, 2.84, 1.84], [s * 1.5, 2.84, 1.06]], [s, 0, 0], far ? 0.012 : 0.006, glassOf(look, 2.2, 2.9), 0.09, c.paint(0.6));
      if (far) continue;
      pane(m, [[s * 1.5, 2.3, 2.02], [s * 1.5, 2.3, 2.78], [s * 1.5, 2.78, 2.66], [s * 1.5, 2.84, 2.02]], [s, 0, 0], near ? 0.006 : 0.014, glassOf(look, 2.2, 2.9), 0.09, c.paint(0.6));
      if (!near) continue;
      const line = (y0, z0, y1, z1) => quadN(m, [s * 1.502, y0, z0], [s * 1.502, y0, z1], [s * 1.502, y1, z1], [s * 1.502, y1, z0], [s, 0, 0], dark);
      line(1.48, 0.95, 3.0, 0.965); line(1.48, 1.89, 3.0, 1.905); line(1.48, 0.95, 1.495, 1.905);
      block(m, [s > 0 ? 1.49 : -1.525, 2.06, 1.0], [s > 0 ? 1.525 : -1.49, 2.1, 1.2], 0, steel, { skip: [s > 0 ? 'nx' : 'px'] });
      for (const y of [1.6, 1.95]) block(m, [s > 0 ? 1.49 : -1.52, y, 1.83], [s > 0 ? 1.52 : -1.49, y + 0.1, 1.94], 0, iron, { skip: [s > 0 ? 'nx' : 'px'] });
    }
    if (!far) block(m, [-1.4, 2.98, 2.82], [1.4, 3.03, 3.0], 0, trim);
  }, narrow);
  // The bonnet, its grille, the bumper that rises in front.
  const nose = (p) => [p[0] * (1 - 0.2 * Math.max(0, (p[2] - 3.0) / 1.3)), p[1], p[2]];
  moved(m, () => {
    wedge(m, 0, [[2.95, 1.45], [4.22, 1.45], [4.3, 1.92], [4.16, 2.06], [2.95, 2.4]], -1.14, 1.14, near ? 0.04 : 0, trim);
    if (near) { block(m, [-0.42, 2.13, 3.3], [0.42, 2.3, 3.75], 0.02, paint, { skip: ['ny'] }); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) block(m, [s > 0 ? 1.13 : -1.155, 1.72, 3.35 + i * 0.13], [s > 0 ? 1.155 : -1.13, 1.96, 3.42 + i * 0.13], 0, dark, { skip: [s > 0 ? 'nx' : 'px'] }); }
  }, nose);
  block(m, [-0.92, 0.86, 3.4], [0.92, 1.5, 4.2], 0, iron);
  quadN(m, [-0.78, 1.36, 4.316], [0.78, 1.36, 4.316], [0.78, 1.88, 4.316], [-0.78, 1.88, 4.316], [0, 0, 1], far ? c.paint(0.45) : scale3(c.black, 0.5));
  if (!far) {
    for (let i = 0; i < (near ? 9 : 5); i++) { const x = -0.72 + (1.44 * i) / (near ? 8 : 4); block(m, [x - 0.03, 1.34, 4.2], [x + 0.03, 1.9, 4.336], 0, paint, { skip: ['nz'] }); }
    for (const y of [1.33, 1.87]) block(m, [-0.82, y, 4.18], [0.82, y + 0.05, 4.34], 0, paint, { skip: ['nz'] });
  }
  wedge(m, 0, [[3.72, 0.55], [4.12, 0.74], [4.355, 1.0], [4.355, 1.28], [3.72, 1.28]], -1.3, 1.3, near ? 0.03 : 0, iron);
  for (const s of [-1, 1]) {
    const x = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
    strap(m, 0, [[2.28, 1.12], [2.62, 1.5], [2.82, 1.66], [3.62, 1.58], [3.86, 1.42]], ...x(0.86, 1.6), 0.07, trim, { under: dark });
    quadN(m, [s * 0.96, 0.8, 2.3], [s * 0.96, 0.8, 3.9], [s * 0.96, 1.6, 3.8], [s * 0.96, 1.6, 2.7], [s, 0, 0], dark);
    turned(m, 'z', [s * 1.12, 1.42, 0], far ? [[0, 4.0], [0.13, 4.0], [0.13, 4.16], [0, 4.16]] : [[0, 3.84], [0.15, 3.86], [0.16, 4.14], [0.13, 4.15], [0.12, 4.12], [0, 4.13]], [12, 8, 5][level], (p, n, i) => (i === (far ? 2 : 4) ? hex('#cfcdbf') : paint(p)));
    if (far) continue;
    if (near) { for (const y of [1.36, 1.48]) rod(m, [s * 0.95, y, 4.17], [s * 1.29, y, 4.17], 0.012, 4, steel); block(m, [s * 0.72 - 0.05, 0.98, 4.33], [s * 0.72 + 0.05, 1.16, 4.354], 0, hex('#c9762a'), { skip: ['nz'] }); block(m, [s * 0.4 - 0.05, 0.8, 4.1], [s * 0.4 + 0.05, 0.98, 4.3], 0.01, steel); }
    tube(m, [[s * 1.3, 2.35, 2.45], [s * 1.6, 2.4, 2.6], [s * 1.6, 2.78, 2.6]], 0.016, 4, dark);
    block(m, [s * 1.6 - 0.07, 2.42, 2.6], [s * 1.6 + 0.07, 2.84, 2.66], 0, iron);
  }
  // A roll of canvas and four lamps on the cab's roof; the stack behind it.
  if (!far) for (let i = 0; i < 4; i++) { const x = -0.78 + 0.52 * i; block(m, [x - 0.2, 3.14, 1.96], [x + 0.2, 3.38, 2.16], 0, iron); quadN(m, [x - 0.16, 3.19, 2.164], [x + 0.16, 3.19, 2.164], [x + 0.16, 3.34, 2.164], [x - 0.16, 3.34, 2.164], [0, 0, 1], hex('#cfcdbf')); }
  if (near) { turned(m, 'x', [0, 3.27, 1.45], [[0, -0.92], [0.1, -0.9], [0.115, -0.8], [0.115, 0.8], [0.1, 0.9], [0, 0.92]], 10, cloth); for (const x of [-0.55, 0.55]) turned(m, 'x', [0, 3.27, 1.45], [[0.115, x - 0.02], [0.122, x - 0.018], [0.122, x + 0.018], [0.115, x + 0.02]], 10, dark); }
  return done(m, size, g, level);
}

// ---------------------------------------------------------------- the haul truck

/**
 * A mine's haul truck, its front towards +x: a ribbed body whose floor falls towards the cab and whose head reaches over it, a cab on one side of the
 * deck and the air cleaners on the other, a radiator behind bars, rails and a ladder. `look`: `paint`, `trim` (the body), `iron`, `steel`, `sill` (rims), `glass`.
 */
export function haulTruckMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = dusty(seed, look, 5.2, 0.7);
  const near = level === 0;
  const far = level === 2;
  const e = near ? 0.05 : 0;
  const [paint, body, iron, steel] = [c.paint(1), c.trim(1), c.iron(0.75), c.steel(1)];
  const dark = c.iron(0.34);
  const pale = hex('#d9d4c4');
  const rub = noise3(seed + 91);
  const worn = (p) => mix3(c.trim(1.22)(p), hex('#c2b79a'), clamp01(0.22 + 0.6 * rub(p[0] * 1.9, p[1] * 1.9, p[2] * 1.9))); // Where the loads rub the paint off.
  const R = 1.78;
  const [rear, front] = [-2.42, 3.66];
  // Wheels: one in front, two side by side behind.
  const o = { lugs: 24, deep: 0.016, wide: 0.41, bolts: 8, hole: 0.5, seg: [26, 14, 9][level] };
  for (const s of [-1, 1]) {
    roller(m, 2, [front, R, s * 2.6], R, 1.56, s, c, level, { ...o, cap: 0.05 });
    if (far) roller(m, 2, [rear, R, s * 2.59], R, 1.7, s, c, level, o);
    else { roller(m, 2, [rear, R, s * 3.03], R, 0.82, s, c, level, { ...o, cap: 0.006 }); roller(m, 2, [rear, R, s * 2.13], R, 0.8, s, c, near ? 1 : 2, { seg: near ? 20 : 10, hole: 0.5 }); }
  }
  // The frame, the axles, tanks on both sides.
  for (const s of [-1, 1]) wedge(m, 2, [[-4.1, 2.55], [-3.5, 2.15], [-0.8, 2.15], [5.1, 2.35], [5.1, 3.05], [1.6, 3.2], [-3.6, 3.22]], ...(s > 0 ? [0.75, 1.55] : [-1.55, -0.75]), near ? 0.04 : 0, c.paint(0.8));
  block(m, [-3.4, 2.35, -0.76], [5.3, 3.0, 0.76], 0, iron);
  for (const x of [rear, front]) turned(m, 'z', [x, R, 0], [[0.32, -2.1], [0.36, -0.75], [0.62, -0.45], [0.62, 0.45], [0.36, 0.75], [0.32, 2.1]], [12, 8, 5][level], iron);
  for (const s of [-1, 1]) {
    const z = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
    block(m, [-0.2, 1.62, z(0.8, 2.3)[0]], [0.8, 3.18, z(0.8, 2.3)[1]], near ? 0.12 : 0, c.paint(0.92));
    if (!far) for (const x of [0.05, 0.5]) block(m, [x, 1.6, z(0.83, 2.32)[0]], [x + 0.08, 3.2, z(0.83, 2.32)[1]], 0, iron);
    if (near) { for (const x of [0.02, 0.52]) block(m, [x, 1.36, z(1.9, 2.0)[0]], [x + 0.05, 1.63, z(1.9, 2.0)[1]], 0, steel); block(m, [0.02, 1.33, z(1.8, 2.1)[0]], [0.57, 1.38, z(1.8, 2.1)[1]], 0, steel); turned(m, 'y', [0.3, 0, s * 1.6], [[0.12, 3.18], [0.12, 3.24], [0, 3.25]], 8, steel); }
  }
  if (!far) for (const s of [-1, 1]) { rod(m, [0.6, 2.6, s * 1.75], [-0.85, 3.5, s * 1.75], 0.15, near ? 10 : 6, iron); rod(m, [-0.7, 3.4, s * 1.75], [-1.9, 4.1, s * 1.75], 0.09, near ? 8 : 5, steel); }
  // The body: floor, head and canopy are one plate; its sides stand on it, ribbed.
  const line = [[-5.93, 5.6], [1.0, 3.74], [2.06, 7.38], [4.17, 7.38]];
  strap(m, 2, line, -2.9, 2.9, 0.34, (p) => mix3(c.trim(0.5)(p), hex(look.dust ?? '#8d7a5e').map((v) => v * 0.55), 0.55), { under: c.trim(0.72), edge: body });
  if (!far) block(m, [4.05, 6.92, -2.95], [4.19, size[1], 2.95], e * 0.5, body);
  for (const s of [-1, 1]) {
    const z = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
    wedge(m, 2, [[-5.92, 5.4], [-5.05, 6.36], [1.95, 6.36], [1.2, 3.52], [-5.6, 5.0]], ...z(2.52, 2.68), 0, (p) => body(p));
    wedge(m, 2, [[1.15, 3.7], [1.6, 3.7], [2.42, 6.4], [1.93, 6.4]], ...z(2.6, 2.91), near ? 0.03 : 0, body);
    // The rail along the top, the sill along the floor, one between them; the ribs.
    wedge(m, 2, [[-5.1, 6.08], [-5.1, 6.42], [1.95, 6.42], [1.86, 6.08]], ...z(2.5, 2.95), near ? 0.04 : 0, worn);
    wedge(m, 2, [[-5.94, 5.3], [-5.7, 4.86], [1.05, 3.34], [1.25, 3.62], [-5.8, 5.52]], ...z(2.55, 2.93), near ? 0.04 : 0, c.trim(0.95));
    wedge(m, 2, [[-5.94, 5.34], [-5.84, 5.62], [-5.0, 6.42], [-4.72, 6.3], [-5.6, 5.3]], ...z(2.55, 2.915), near ? 0.04 : 0, worn);
    if (far) continue;
    for (const x of [-4.1, -2.6, -1.1, 0.35]) { const y0 = 4.95 - (x + 5.6) * 0.226; const lean = 0.42; wedge(m, 2, [[x - 0.13, y0], [x + 0.15, y0], [x + 0.13 + lean, 6.12], [x - 0.1 + lean, 6.12]], ...z(2.66, 2.88), near ? 0.03 : 0, body); }
    if (near) wedge(m, 2, [[-3.9, 5.32], [-3.9, 5.42], [1.5, 5.42], [1.48, 5.32]], ...z(2.66, 2.8), 0.02, body);
    if (near) for (let i = 0; i < 4; i++) block(m, [2.2 + i * 0.5, 6.9, z(2.7, 2.97)[0]], [2.3 + i * 0.5, 7.08, z(2.7, 2.97)[1]], 0, body);
  }
  if (!far) for (const z of [-1.7, -0.6, 0.6, 1.7]) strap(m, 2, [[1.62, 4.8], [2.36, 7.07], [4.05, 7.07]], z - 0.07, z + 0.07, 0.14, body);
  // Under the body the frame it tips on; behind the cab the tank for the rams, from the frame up: nobody sees or shoots through there.
  wedge(m, 2, [[-4.15, 3.62], [-2.8, 3.5], [-1.45, 3.5], [-1.45, 4.16], [-4.15, 4.88]], -1.25, 1.25, near ? 0.06 : 0, c.trim(0.8));
  wedge(m, 2, [[1.62, 3.12], [2.4, 3.12], [2.4, 5.68], [2.08, 5.68], [1.62, 4.2]], -1.88, 1.88, near ? 0.05 : 0, c.paint(0.78));
  if (near) for (const x of [-5.0, -4.4, -2.0, -1.4, -0.6]) block(m, [x, 5.0 - (x + 5.5) * 0.268 - 0.12, -2.5], [x + 0.16, 5.3 - (x + 5.5) * 0.268 - 0.12, 2.5], 0, c.trim(0.7));
  // The deck, the nose and its radiator.
  block(m, [1.95, 3.93, -2.97], [5.4, 4.06, 2.97], 0, c.paint(0.85));
  for (const s of [-1, 1]) {
    const z = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
    wedge(m, 2, [[1.98, 3.4], [2.1, 3.36], [2.6, 3.95], [2.2, 3.95]], ...z(1.75, 2.98), 0, paint);
    block(m, [5.08, 3.5, z(1.32, 3.0)[0]], [5.44, 4.08, z(1.32, 3.0)[1]], e, paint);
    if (far) continue;
    for (const w of [1.75, 2.35]) { block(m, [5.42, 3.62, s * w - 0.19], [5.47, 3.94, s * w + 0.19], near ? 0.02 : 0, iron, { skip: ['nx'] }); turned(m, 'x', [0, 3.78, s * w], [[0.12, 5.46], [0.12, 5.485], [0, 5.49]], near ? 10 : 6, pale); }
  }
  wedge(m, 2, [[2.36, 3.0], [5.2, 2.9], [5.72, 3.3], [5.74, 4.78], [4.2, 4.95], [2.36, 4.95]], -1.3, 1.3, near ? 0.07 : 0, paint);
  if (!far) {
    // Bars in front of the radiator, in a frame.
    const F = (y) => 5.945 - (y - 2.4) * 0.055;
    quadN(m, [F(2.5) - 0.13, 2.5, -1.12], [F(2.5) - 0.13, 2.5, 1.12], [F(4.72) - 0.1, 4.72, 1.12], [F(4.72) - 0.1, 4.72, -1.12], [1, 0, 0], scale3(c.black, 0.5));
    for (const s of [-1, 1]) wedge(m, 2, [[F(2.4) - 0.3, 2.4], [F(2.4), 2.4], [F(4.82), 4.82], [F(4.82) - 0.3, 4.82]], ...(s > 0 ? [1.1, 1.24] : [-1.24, -1.1]), near ? 0.025 : 0, paint);
    const n = near ? 11 : 6;
    for (let i = 0; i <= n; i++) { const y = 2.42 + (2.3 * i) / n; block(m, [F(y) - 0.16, y, -1.12], [F(y) - 0.03, y + (i % n ? 0.075 : 0.1), 1.12], 0, i % n ? c.paint(0.8) : paint, { skip: ['nx', 'nz', 'pz'] }); }
    for (const s of [-1, 1]) block(m, [5.1, 2.5, s > 0 ? 0.95 : -1.2], [5.7, 3.4, s > 0 ? 1.2 : -0.95], 0, iron);
  } else wedge(m, 2, [[5.6, 2.4], [5.94, 2.4], [5.8, 4.82], [5.6, 4.82]], -1.24, 1.24, 0, c.paint(0.55));
  // The cab on the -z side, its glass, the visor; the cabinet, the air cleaners and the stack on the other.
  const [cz0, cz1] = [-1.92, 0.62];
  wedge(m, 2, [[2.35, 4.05], [4.12, 4.05], [4.28, 5.15], [3.86, 6.42], [2.45, 6.52], [2.3, 6.3]], cz0, cz1, near ? 0.07 : 0, paint);
  {
    const k = [[4.28, 5.15], [3.86, 6.42]];
    const l = Math.hypot(k[1][0] - k[0][0], k[1][1] - k[0][1]);
    const n = [(k[1][1] - k[0][1]) / l, -(k[1][0] - k[0][0]) / l, 0];
    const f = (t, z) => [k[0][0] + (k[1][0] - k[0][0]) * t, k[0][1] + (k[1][1] - k[0][1]) * t, z];
    const up = far ? 0.02 : 0.008;
    pane(m, [f(0.1, cz0 + 0.12), f(0.1, cz1 - 0.12), f(0.88, cz1 - 0.12), f(0.88, cz0 + 0.12)], n, up, glassOf(look, 5.1, 6.4), 0.07, c.paint(0.45));
    for (const [z, s] of [[cz0, -1], [cz1, 1]]) {
      pane(m, [[2.55, 5.2, z], [3.22, 5.2, z], [3.22, 6.25, z], [2.55, 6.25, z]], [0, 0, s], up, glassOf(look, 5.1, 6.4), 0.07, c.paint(0.45));
      if (!far) pane(m, [[3.36, 5.2, z], [4.08, 5.2, z], [3.76, 6.2, z], [3.36, 6.2, z]], [0, 0, s], up, glassOf(look, 5.1, 6.4), 0.09, c.paint(0.45));
      if (near) { quadN(m, [2.48, 4.2, z + s * 0.004], [2.5, 4.2, z + s * 0.004], [2.5, 6.35, z + s * 0.004], [2.48, 6.35, z + s * 0.004], [0, 0, s], dark); quadN(m, [3.28, 4.2, z + s * 0.004], [3.3, 4.2, z + s * 0.004], [3.3, 6.35, z + s * 0.004], [3.28, 6.35, z + s * 0.004], [0, 0, s], dark); rod(m, [3.18, 4.85, z + s * 0.04], [3.18, 5.05, z + s * 0.04], 0.02, 5, steel); }
    }
    if (near) tube(m, [f(0.12, -0.7), f(0.6, -0.2)].map((p) => p.map((v, i) => v + n[i] * 0.04)), 0.018, 4, dark);
    if (!far) block(m, [3.82, 6.4, cz0 + 0.05], [4.08, 6.47, cz1 - 0.05], 0, paint);
  }
  wedge(m, 2, [[2.32, 4.05], [3.72, 4.05], [3.72, 6.2], [3.5, 6.42], [2.48, 6.46], [2.32, 6.3]], 0.72, 1.92, near ? 0.06 : 0, c.paint(0.94));
  if (!far) {
    for (let i = 0; i < 2; i++) { const z = 1.42 + i * 0.86; turned(m, 'y', [4.08, 0, z], [[0.26, 4.05], [0.33, 4.14], [0.33, 5.72], [0.24, 5.8], [0.1, 5.82], [0.1, 5.94], [0.24, 5.95], [0.21, 6.08], [0, 6.12]], near ? 14 : 8, (p, n, r) => (r === 2 ? pale : iron(p))); }
    turned(m, 'y', [2.62, 0, 1.5], [[0.17, 6.4], [0.17, 6.8], [0.12, 6.82], [0.1, 6.75], [0, 6.74]], near ? 12 : 6, c.iron(1.1));
    if (near) for (let i = 0; i < 9; i++) block(m, [2.5, 4.5 + i * 0.17, 1.9], [3.5, 4.6 + i * 0.17, 1.95], 0, c.paint(0.7), { skip: ['nz'] });
  } else block(m, [3.8, 4.05, 1.12], [4.36, 5.8, 2.6], 0, iron);
  if (!far) {
    // Rails round the deck, mirrors, a ladder down the front.
    const rail = near ? 5 : 4;
    for (const s of [-1, 1]) {
      const z = s * 2.93;
      for (const y of near ? [4.55, 5.0] : [5.0]) tube(m, [[2.7, y, z], [5.36, y, z], [5.36, y, s * 1.45]], 0.026, rail, pale);
      for (const p of [[2.7, z], [4.0, z], [5.36, z], [5.36, s * 2.2], [5.36, s * 1.45]]) rod(m, [p[0], 4.05, p[1]], [p[0], 5.0, p[1]], 0.026, rail, pale, false);
      rod(m, [5.3, 5.0, z], [5.42, 5.62, z], 0.022, 4, dark); block(m, [5.36, 5.05, z - 0.11], [5.42, 5.6, z + 0.11], near ? 0.015 : 0, iron);
      if (near) { for (const q of [1.48, 1.92]) rod(m, [5.5, 3.95, s * q], [5.62, 2.0, s * q], 0.03, 5, pale); for (let i = 0; i < 6; i++) rod(m, [5.61 - i * 0.021, 2.15 + i * 0.3, s * 1.48], [5.61 - i * 0.021, 2.15 + i * 0.3, s * 1.92], 0.02, 4, steel, false); }
    }
  }
  return done(m, size, g, level);
}

// ---------------------------------------------------------------- the landing craft

/**
 * A landing craft run up on a beach, its bow ramp (+z) down: plated sides with a rubbing strake, a planked well between them with ribs and a bench along
 * each side, the engine's housing and the wheel at the back, the ramp on its chains with a winch over it. `look`: `paint` (the hull), `trim`, `iron`, `steel`,
 * `wood` and `dark` (the planks).
 */
export function landingCraftMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const near = level === 0;
  const far = level === 2;
  const e = near ? 0.025 : 0;
  const [paint, trim, iron, steel] = [c.paint(1), c.trim(1), c.iron(0.8), c.steel(0.9)];
  const dark = c.iron(0.4);
  const [w0, w1] = [hex(look.wood), hex(look.dark)];
  const plank = (k, f = 1) => (p) => scale3(mix3(w0, w1, k), f * (0.86 + 0.14 * Math.sin(p[2] * 2.3 + k * 9)));
  const r = rng(seed + 5);
  const inner = c.paint(0.84);
  // The hull is drawn from t 0 (stern) to 1 (bow) and set to its rake: the higher, the further out at both ends.
  const [stern, bow] = [(y) => -4.72 - (y - 0.14) * 0.27, (y) => 2.84 + (y - 0.14) * 0.25];
  const raked = (draw) => moved(m, draw, ([x, y, t]) => [x, y, stern(y) + (bow(y) - stern(y)) * t]);
  const at = (z, y) => (z - stern(y)) / (bow(y) - stern(y));
  for (const s of [-1, 1]) {
    const o = (q) => q.map(([x, y]) => [s * x, y]);
    const x = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
    raked(() => {
      wedge(m, 2, o([[1.24, 0.14], [1.47, 0.14], [1.515, 0.3], [1.55, 1.34], [1.55, 1.495], [1.3, 1.495]]), 0, 1, 0, (p) => (Math.abs(p[0]) < 1.33 ? inner : p[1] < 0.5 ? c.paint(0.72) : paint)(p));
      wedge(m, 2, o([[1.31, 1.47], [1.45, 1.47], [1.45, 1.84], [1.34, 1.84]]), 0.0005, 0.9995, 0, (p) => (Math.abs(p[0]) < 1.36 && p[1] < 1.82 ? inner : paint)(p));
      wedge(m, 2, o([[1.5, 1.36], [1.6, 1.36], [1.64, 1.4], [1.64, 1.48], [1.6, 1.52], [1.5, 1.52]]), -0.002, 1.002, 0, iron);
    });
    if (far) continue;
    // A cap on the top, plates' seams and frames outside, ribs and a bench inside.
    strap(m, 0, [[-4.98, 1.88], [3.2, 1.88]], ...x(1.32, 1.47), 0.045, trim);
    for (let i = 0; i < (near ? 9 : 5); i++) {
      const z = -4.4 + (i * 6.6) / (near ? 8 : 4);
      if (near) { const q = (y, d) => [s * (1.515 + ((y - 0.3) / 1.04) * 0.035 + 0.003), y, z + d]; quadN(m, q(0.32, -0.028), q(0.32, 0.028), q(1.36, 0.028), q(1.36, -0.028), [s, 0, 0], c.paint(0.8)); }
      wedge(m, 2, o([[1.2, 0.46], [1.28, 0.46], [1.36, 1.8], [1.3, 1.8]]), z - 0.045, z + 0.045, 0, trim, { skip: [] });
    }
    for (const [i, u] of (near ? [1.0, 1.15] : [1.07]).entries()) block(m, [x(u - 0.066, u + (near ? 0.066 : 0.15))[0], 0.84, -3.3], [x(u - 0.066, u + (near ? 0.066 : 0.15))[1], 0.88, 1.5], 0, plank(0.2 + i * 0.3));
    for (const z of near ? [-3.1, -1.6, -0.1, 1.3] : [-3.1, 1.3]) { block(m, [x(0.98, 1.28)[0], 0.79, z - 0.03], [x(0.98, 1.28)[1], 0.84, z + 0.03], 0, trim); rod(m, [s * 1.0, 0.46, z], [s * 1.0, 0.8, z], 0.022, 5, trim, false); }
    if (near) {
      // Tyres hung as fenders, cleats on the cap, a rope along the side.
      for (const z of [-3.6, -0.9, 1.9]) { block(m, [x(1.38, 1.44)[0], 1.855, z - 0.05], [x(1.38, 1.44)[1], 1.92, z + 0.05], 0, iron); rod(m, [s * 1.41, 1.93, z - 0.15], [s * 1.41, 1.93, z + 0.15], 0.022, 6, iron); }
      tube(m, Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [s * 1.57, 1.27 - 0.13 * Math.abs(Math.sin(t * Math.PI * 3)), -4.3 + t * 6.6]; }), 0.017, 4, hex('#a18c62'));
    }
  }
  // Bottom, skids, the planked floor.
  block(m, [-1.26, 0.36, -4.7], [1.26, 0.44, 2.9], 0, inner);
  block(m, [-1.155, 0.145, -4.68], [1.155, 0.365, -4.0], 0, c.paint(0.72));
  for (const s of [-1, 1]) block(m, [s > 0 ? 1.15 : -1.25, 0.14, -4.67], [s > 0 ? 1.25 : -1.15, 0.37, 2.86], 0, c.paint(0.7));
  block(m, [-1.16, 0.14, 2.64], [1.16, 0.37, 2.85], 0, c.paint(0.72));
  for (const s of [-1, 1]) wedge(m, 0, [[-4.3, 0], [-3.4, 0], [-3.3, 0.15], [-4.5, 0.15]], ...(s > 0 ? [0.98, 1.16] : [-1.16, -0.98]), 0, iron);
  if (near) for (let i = 0; i < 9; i++) for (const [z0, z1] of [[-3.78, -0.62 + 0.5 * (i % 3)], [-0.6 + 0.5 * (i % 3), 2.8]]) { const x = -0.94 + i * 0.235; block(m, [x - 0.11, 0.43, z0], [x + 0.11, 0.462 + (i % 2) * 0.003, z1], 0, plank(0.1 + 0.7 * r.next(), 0.8 + 0.25 * r.next()), { skip: ['ny'] }); }
  else block(m, [-1.05, 0.43, -3.78], [1.05, 0.465, 2.8], 0, plank(0.4, 0.88), { skip: ['ny'] });
  // The stern plate with its cap, bollards, a towing bar.
  wedge(m, 0, [[-4.86, 0.14], [-4.7, 0.14], [-4.93, 1.76], [-5.06, 1.76], [-5.1, 1.42]], -1.47, 1.47, 0, (p) => (p[2] > -4.94 + (1.76 - p[1]) * 0.14 ? inner : paint)(p));
  if (!far) {
    block(m, [-1.4, 1.74, -5.08], [1.4, 1.79, -4.9], 0, trim);
    block(m, [-1.56, 1.36, -5.36], [1.56, 1.5, -5.04], e, iron);
    for (const s of [-1, 1]) turned(m, 'y', [s * 1.1, 0, -4.86], [[0.06, 1.4], [0.06, 1.72], [0.095, 1.74], [0.095, 1.8], [0, 1.82]], near ? 10 : 6, iron);
    tube(m, [[-1.2, 1.32, -4.62], [1.2, 1.32, -4.62]], 0.045, near ? 8 : 5, iron);
    for (const x of near ? [-1.05, -0.35, 0.35, 1.05] : [-1.05, 1.05]) rod(m, [x, 0.44, -4.62], [x, 1.32, -4.62], 0.028, 5, iron, false);
    if (near) for (const x of [-1.2, -0.4, 0.4, 1.2]) block(m, [x - 0.03, 0.44, -4.86 ], [x + 0.03, 1.74, -4.74], 0, trim);
  } else block(m, [-1.5, 1.36, -5.36], [1.5, 1.5, -5.04], 0, iron);
  // The engine's housing with its lid, exhaust and louvres; the locker beside it; the wheel.
  block(m, [0.06, 0.44, -4.36], [0.75, 1.1, -3.88], e, trim, { skip: ['ny'] });
  block(m, [0.03, 1.1, -4.39], [0.78, 1.16, -3.85], near ? 0.015 : 0, c.trim(1.15));
  block(m, [-0.7, 0.44, -4.5], [-0.12, 0.76, -4.02], e, c.trim(0.9), { skip: ['ny'] });
  if (!far) {
    turned(m, 'y', [0.6, 0, -4.24], [[0.05, 1.16], [0.05, 1.42], [0.035, 1.42], [0.03, 1.36], [0, 1.36]], near ? 10 : 6, dark);
    turned(m, 'z', [0.3, 1.05, 0], [[0, -3.88], [0.2, -3.84], [0.2, -3.81], [0, -3.8]], 6, dark);
    tube(m, Array.from({ length: near ? 14 : 8 }, (_, k) => { const a = (k / (near ? 14 : 8)) * Math.PI * 2; return [-0.4 + Math.cos(a) * 0.21, 1.13 + Math.sin(a) * 0.21, -3.88]; }), 0.015, near ? 5 : 3, iron, { closed: true });
    rod(m, [-0.4, 0.76, -4.08], [-0.4, 1.2, -4.04], 0.045, 6, trim); rod(m, [-0.4, 1.13, -4.08], [-0.4, 1.13, -3.86], 0.02, 5, steel);
    for (let i = 0; i < 3; i++) { const a = Math.PI / 2 + (i * Math.PI * 2) / 3; rod(m, [-0.4, 1.13, -3.88], [-0.4 + Math.cos(a) * 0.21, 1.13 + Math.sin(a) * 0.21, -3.88], 0.01, 4, steel, false); }
  }
  if (near) {
    for (let i = 0; i < 6; i++) block(m, [0.13, 0.55 + i * 0.065, -3.885], [0.52, 0.585 + i * 0.065, -3.865], 0, dark, { skip: ['nz'] });
    for (const x of [0.2, 0.62]) block(m, [x - 0.03, 1.02, -3.87], [x + 0.03, 1.13, -3.84], 0, steel);
    for (const [z, k] of [[-2.7, 0], [-2.42, 1]]) turned(m, 'y', [-1.08, 0, z], [[0.1, 0.882], [0.115, 0.89], [0.115, 1.2], [0.1, 1.21], [0, 1.21]], 9, k ? c.iron(1) : c.trim(1.2));
  }
  // The winch on the right, the chain locker on the left, both over the bow.
  block(m, [1.12, 1.78, 1.68], [1.56, 1.86, 2.56], 0, trim);
  for (const z of [1.72, 2.46]) wedge(m, 2, [[1.14, 1.84], [1.54, 1.84], [1.5, 2.1], [1.42, 2.2], [1.26, 2.2], [1.18, 2.1]], z, z + 0.06, 0, iron);
  turned(m, 'z', [1.34, 2.02, 0], far ? [[0, 1.76], [0.13, 1.76], [0.13, 2.48], [0, 2.48]] : [[0, 1.79], [0.17, 1.79], [0.17, 1.83], [0.12, 1.84], [0.12, 2.38], [0.17, 2.39], [0.17, 2.43], [0, 2.43]], [12, 8, 5][level], (p, n, i) => (i === (far ? 1 : 3) ? hex('#6d6a62') : iron(p)));
  block(m, [-1.56, 1.52, 2.32], [-1.12, 1.88, 3.08], e, trim);
  if (near) { rod(m, [1.34, 2.02, 2.52], [1.34, 2.02, 2.6], 0.03, 6, steel); rod(m, [1.34, 2.02, 2.6], [1.24, 1.86, 2.6], 0.018, 5, steel); block(m, [-1.4, 1.86, 2.4], [-1.24, 1.91, 3.0], 0, iron); }
  // The ramp: a plate between two beams, cleats across it, its hinge; the chains.
  const ramp = [[2.92, 0.5], [5.35, 0.17]];
  strap(m, 0, ramp, -1.12, 1.12, 0.07, c.paint(0.95), { under: dark });
  for (const s of [-1, 1]) strap(m, 0, [[2.92, 0.54], [5.34, 0.2]], ...(s > 0 ? [1.1, 1.3] : [-1.3, -1.1]), 0.17, trim);
  for (const s of [-1, 1]) block(m, [s > 0 ? 1.12 : -1.29, 0.1, 2.88], [s > 0 ? 1.29 : -1.12, 0.36, 3.3], 0, iron);
  if (!far) {
    strap(m, 0, [[2.95, 0.512], [5.3, 0.193]], -0.06, 0.06, 0.13, trim);
    const n = near ? 11 : 6;
    for (let i = 0; i < n; i++) { const z = 3.12 + (i * 2.08) / (n - 1); const y = 0.5 - (z - 2.92) * 0.1358; for (const s of [-1, 1]) strap(m, 0, [[z - 0.03, y + 0.034], [z + 0.03, y + 0.026]], ...(s > 0 ? [0.1, 1.08] : [-1.08, -0.1]), 0.04, near ? steel : c.steel(0.8)); }
    rod(m, [-1.28, 0.42, 2.93], [1.28, 0.42, 2.93], 0.055, near ? 8 : 5, iron);
    for (const s of [-1, 1]) {
      const [a, b] = [[s * 1.36, 1.78, 3.22], [s * 1.2, 0.38, 4.2]];
      const L = near ? 15 : 0;
      if (!near) rod(m, a, b, 0.024, 4, iron, false);
      for (let i = 0; i < L; i++) { const f = (t) => a.map((v, k) => v + (b[k] - v) * t); const [p, q] = [f((i - 0.12) / L), f((i + 1.12) / L)]; const w = i % 2 ? [0.034, 0, 0] : [0, 0.02, 0.028]; tube(m, [p, p.map((v, k) => v + (q[k] - v) * 0.2 + w[k]), p.map((v, k) => v + (q[k] - v) * 0.8 + w[k]), q, p.map((v, k) => v + (q[k] - v) * 0.8 - w[k]), p.map((v, k) => v + (q[k] - v) * 0.2 - w[k])], 0.009, 3, iron, { closed: true }); }
      block(m, [b[0] - 0.05, 0.3, 4.12], [b[0] + 0.05, 0.42, 4.26], 0, iron);
    }
  }
  return done(m, size, g, level);
}

// ---------------------------------------------------------------- the crawler crane

/**
 * A crawler crane, its boom raised towards +z: two tracks with their rollers, a house with the engine behind and a glass cab on the left, a boom of three
 * box sections one inside the other with a ram under it, a head with its sheaves and a hook on its ropes. `look`: `paint`, `trim`, `iron`, `steel`, `glass`.
 */
export function crawlerCraneMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const near = level === 0;
  const far = level === 2;
  const e = near ? 0.035 : 0;
  const [paint, trim, iron, steel] = [c.paint(1), c.trim(1), c.iron(0.8), c.steel(1)];
  const dark = c.iron(0.4);
  const pale = hex('#d8d3c3');
  // Tracks: a belt of shoes round two wheels, the frame and its rollers inside it.
  const [zb, zf, R] = [-3.33, 0.05, 0.5];
  const loop = (r0, n) => [...Array.from({ length: n + 1 }, (_, i) => { const a = -Math.PI / 2 + (i / n) * Math.PI; return [zf + Math.cos(a) * r0, R + Math.sin(a) * r0]; }), ...Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI / 2 + (i / n) * Math.PI; return [zb + Math.cos(a) * r0, R + Math.sin(a) * r0]; })];
  for (const s of [-1, 1]) {
    const x = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
    const [x0, x1] = x(1.0, 1.66);
    if (far) wedge(m, 0, loop(0.5, 4), x0, x1, 0, c.iron(0.6));
    else {
      const [out, inn] = [loop(near ? 0.475 : 0.5, near ? 8 : 5), loop(0.42, near ? 8 : 5)];
      out.forEach((p, i) => {
        const j = (i + 1) % out.length; const [q, a, b] = [out[j], inn[i], inn[j]]; const n = [0, q[0] === p[0] ? 0 : -(q[0] - p[0]), q[1] - p[1]]; const f = (t, h) => [h, t[1], t[0]];
        quadN(m, f(p, x0), f(q, x0), f(q, x1), f(p, x1), n, dark); quadN(m, f(a, x0), f(b, x0), f(b, x1), f(a, x1), n.map((v) => -v), dark);
        for (const [h, k] of [[x0, -1], [x1, 1]]) quadN(m, f(p, h), f(q, h), f(b, h), f(a, h), [k, 0, 0], iron);
      });
      if (near) {
        // Shoes: a ridge across the belt each 19 cm.
        const len = [zf - zb, Math.PI * 0.475];
        const all = 2 * (len[0] + len[1]);
        const n = 40;
        for (let i = 0; i < n; i++) {
          let t = ((i + 0.5) / n) * all; let z; let y; let a;
          if (t < len[0]) [z, y, a] = [zb + t, 0, -Math.PI / 2];
          else if ((t -= len[0]) < len[1]) { a = -Math.PI / 2 + t / 0.475; z = zf; } else if ((t -= len[1]) < len[0]) [z, y, a] = [zf - t, 0, Math.PI / 2];
          else { a = Math.PI / 2 + (t - len[0]) / 0.475; z = zb; }
          const [nz, ny] = [Math.cos(a), Math.sin(a)];
          const P = (r0, u, h) => [h, R + ny * r0 + nz * u, z + nz * r0 - ny * u];
          const col = c.iron(0.72);
          quadN(m, P(0.5, -0.03, x0 - 0.01), P(0.5, 0.03, x0 - 0.01), P(0.5, 0.03, x1 + 0.01), P(0.5, -0.03, x1 + 0.01), [0, ny, nz], c.steel(0.62));
          for (const u of [-1, 1]) quadN(m, P(0.5, u * 0.03, x0 - 0.01), P(0.5, u * 0.03, x1 + 0.01), P(0.465, u * 0.055, x1 + 0.01), P(0.465, u * 0.055, x0 - 0.01), [0, nz * u, -ny * u], col);
          for (const [h, k] of [[x0 - 0.01, -1], [x1 + 0.01, 1]]) quadN(m, P(0.5, -0.03, h), P(0.5, 0.03, h), P(0.42, 0.055, h), P(0.42, -0.055, h), [k, 0, 0], col);
        }
      }
      const face = (rows) => (s > 0 ? rows : rows.map(([a, t]) => [a, -t]).reverse());
      const wheel = (z, y, r0, sides, col, q = 0.24) => turned(m, 'x', [s * 1.33, y, z], face([[0, -q], [r0, -q], [r0, 0.24], [r0 * 0.55, 0.26], [r0 * 0.4, near ? 0.3 : 0.26], [0, near ? 0.3 : 0.26]]), sides, col);
      wheel(zf, R, 0.42, near ? 16 : 10, trim); wheel(zb, R, 0.42, near ? 16 : 10, trim);
      block(m, [x(1.1, 1.52)[0], 0.38, zb + 0.35], [x(1.1, 1.52)[1], 0.7, zf - 0.35], e, trim);
      const n = near ? 7 : 4;
      for (let i = 0; i < n; i++) wheel(zb + 0.38 + (i * (zf - zb - 0.76)) / (n - 1), 0.215, 0.14, near ? 10 : 6, iron, 0.232);
      if (near) for (const z of [-2.5, -1.64, -0.78]) wheel(z, 0.8, 0.09, 8, iron, 0.225);
    }
  }
  block(m, [-1.12, 0.5, -3.27], [1.12, 0.97, -0.62], e, trim);
  turned(m, 'y', [0, 0, -1.9], far ? [[1.0, 0.95], [1.0, 1.22]] : [[1.0, 0.95], [1.0, 1.04], [0.92, 1.05], [0.92, 1.13], [0.98, 1.14], [0.98, 1.22]], [24, 12, 8][level], iron);
  // The house: a bed, the engine's bay over its whole back, the right locker, counterweights.
  block(m, [-1.6, 1.18, -3.88], [1.6, 1.32, -0.88], 0, trim);
  block(m, [-0.62, 1.29, -3.85], [0.62, 1.6, -0.9], 0, c.trim(0.85));
  wedge(m, 0, [[-3.9, 1.3], [-0.6, 1.3], [-0.58, 1.5], [-1.62, 2.24], [-3.9, 2.24]], 0.6, 1.62, near ? 0.05 : 0, paint);
  wedge(m, 0, [[-3.9, 1.3], [-1.68, 1.3], [-1.68, 2.24], [-3.9, 2.24]], -1.62, -0.6, near ? 0.05 : 0, paint);
  if (far) block(m, [-0.6, 0.92, -4.28], [0.6, 1.88, -3.6], 0, trim);
  else for (let i = 0; i < 3; i++) block(m, [-0.62 + (i % 2) * 0.02, 0.9 + i * 0.33, -4.28], [0.62 - (i % 2) * 0.02, 1.215 + i * 0.33, -3.6], near ? 0.04 : 0, i % 2 ? c.trim(1.12) : trim);
  for (const s of [-1, 1]) {
    if (far) continue;
    const X = s * 1.62;
    const pz = (z0, z1, y0, y1, col) => { const x = s > 0 ? [1.6, 1.636] : [-1.636, -1.6]; block(m, [x[0], y0, z0], [x[1], y1, z1], near ? 0.01 : 0, col, { skip: [s > 0 ? 'nx' : 'px'] }); };
    pz(-3.75, -2.75, 1.42, 2.1, c.paint(0.93)); pz(-2.68, -1.78, 1.42, 2.1, c.paint(0.93));
    if (!near) continue;
    for (let i = 0; i < 6; i++) quadN(m, [X + s * 0.018, 1.52 + i * 0.09, -3.6], [X + s * 0.018, 1.52 + i * 0.09, -2.9], [X + s * 0.018, 1.57 + i * 0.09, -2.9], [X + s * 0.018, 1.57 + i * 0.09, -3.6], [s, 0, 0], dark);
    rod(m, [X + s * 0.03, 1.7, -1.9], [X + s * 0.03, 1.86, -1.9], 0.014, 5, steel);
    for (const z of [-3.7, -2.8]) for (const y of [1.46, 2.06]) bolt(m, 0, [X + s * 0.016, y, z], s, 0.02, steel);
  }
  if (!far) {
    // On the house: a rail, grilles, the stack.
    for (const s of [-1, 1]) { const z1 = s > 0 ? -1.7 : -1.85; tube(m, [[s * 1.5, 2.22, -3.8], [s * 1.5, 2.62, -3.8], [s * 1.5, 2.62, z1], [s * 1.5, 2.22, z1]], 0.02, near ? 5 : 3, pale); if (near) rod(m, [s * 1.5, 2.22, -2.75], [s * 1.5, 2.62, -2.75], 0.018, 4, pale, false); }
    turned(m, 'y', [1.05, 0, -3.35], [[0.09, 2.22], [0.09, 2.6], [0.06, 2.62], [0.05, 2.55], [0, 2.54]], near ? 10 : 6, iron);
    block(m, [-1.35, 2.23, -3.0], [-0.85, 2.29, -2.0], 0, dark, { skip: ['ny'] });
    if (near) for (let i = 0; i < 7; i++) block(m, [-1.35, 2.28, -2.95 + i * 0.145], [-0.85, 2.31, -2.9 + i * 0.145], 0, trim, { skip: ['ny'] });
    if (near) block(m, [0.72, 2.23, -2.8], [1.35, 2.28, -1.9], 0.012, c.paint(0.9), { skip: ['ny'] });
  }
  // The cab.
  const [cx0, cx1] = [-1.5, -0.32];
  wedge(m, 0, [[-1.62, 1.3], [0.0, 1.22], [0.08, 1.72], [-0.2, 3.06], [-0.32, 3.12], [-1.46, 3.12], [-1.54, 3.02], [-1.66, 2.2]], cx0, cx1, near ? 0.05 : 0, paint);
  {
    const up = far ? 0.02 : 0.007;
    const rim = c.paint(0.45);
    const gl = glassOf(look, 1.7, 3.0);
    const f = (y, x) => [x, y, 0.08 - ((y - 1.72) * 0.28) / 1.34];
    pane(m, [f(1.84, cx0 + 0.09), f(1.84, cx1 - 0.09), f(2.98, cx1 - 0.09), f(2.98, cx0 + 0.09)], norm([0, 0.28, 1.34]), up, gl, 0.05, rim);
    for (const [x, s] of [[cx0, -1], [cx1, 1]]) {
      pane(m, [[x, 1.98, -0.72], [x, 1.98, -0.1], [x, 2.92, -0.28], [x, 2.92, -0.72]], [s, 0, 0], up, gl, 0.06, rim);
      pane(m, [[x, 2.26, -1.48], [x, 2.26, -0.84], [x, 2.92, -0.84], [x, 2.92, -1.42]], [s, 0, 0], up, gl, 0.06, rim);
      if (near) for (const z of [-0.79, -0.055]) quadN(m, [x + s * 0.004, 1.4, z], [x + s * 0.004, 1.4, z + 0.014], [x + s * 0.004, 3.0, z + 0.014 - (z > -0.5 ? 0.2 : 0)], [x + s * 0.004, 3.0, z - (z > -0.5 ? 0.2 : 0)], [s, 0, 0], dark);
    }
    if (near) { rod(m, [cx0 - 0.03, 1.72, -0.7], [cx0 - 0.03, 1.9, -0.7], 0.014, 5, steel); tube(m, [[cx0 - 0.02, 1.95, -0.9], [cx0 - 0.07, 1.95, -0.9], [cx0 - 0.07, 2.6, -0.9], [cx0 - 0.02, 2.6, -0.9]], 0.014, 4, pale); tube(m, [f(1.9, -0.97), f(2.6, -0.75)].map((p) => [p[0], p[1], p[2] + 0.03]), 0.012, 4, dark); }
    if (!far) for (const x of [-1.26, -0.56]) { block(m, [x - 0.1, 3.1, -0.46], [x + 0.1, 3.25, -0.32], near ? 0.015 : 0, iron); quadN(m, [x - 0.08, 3.13, -0.317], [x + 0.08, 3.13, -0.317], [x + 0.08, 3.23, -0.317], [x - 0.08, 3.23, -0.317], [0, 0, 1], pale); }
    if (!far) block(m, [cx0 - 0.12, 1.2, -0.72], [cx0 + 0.02, 1.24, -0.12], 0, iron);
  }
  // The boom's foot between two plates, the ram, then the boom: drawn lying along z and raised.
  for (const s of [-1, 1]) wedge(m, 0, [[-3.86, 1.55], [-1.96, 1.55], [-2.2, 2.5], [-2.62, 2.84], [-3.6, 2.8], [-3.86, 2.5]], ...(s > 0 ? [0.47, 0.57] : [-0.57, -0.47]), 0, trim);
  if (!far) rod(m, [-0.62, 2.42, -3.42], [0.62, 2.42, -3.42], 0.11, near ? 12 : 8, steel);
  rod(m, [0, 1.62, -2.04], [0, 3.32, -1.28], 0.15, [12, 8, 5][level], iron); rod(m, [0, 3.3, -1.29], [0, 4.36, -0.84], 0.09, [10, 6, 4][level], steel);
  if (!far) for (const s of [-1, 1]) wedge(m, 0, [[-2.4, 1.55], [-1.72, 1.55], [-1.9, 1.86], [-2.14, 1.86]], ...(s > 0 ? [0.17, 0.23] : [-0.23, -0.17]), 0, trim);
  if (near) { rod(m, [-0.28, 4.24, -0.89], [0.28, 4.24, -0.89], 0.07, 8, steel); for (const s of [-1, 1]) wedge(m, 0, [[-1.02, 4.22], [-0.92, 4.12], [-0.78, 4.18], [-0.55, 4.75], [-1.2, 4.55]], ...(s > 0 ? [0.13, 0.19] : [-0.19, -0.13]), 0, trim); }
  spun(m, 0, -0.8, [0, 2.42, -3.42], () => {
    const [y0, z0] = [2.42, -3.42];
    const part = (a, b, w, lo, hi, col) => block(m, [-w, y0 + lo, z0 + a], [w, y0 + hi, z0 + b], near ? 0.04 : 0, col);
    part(-0.12, 3.62, 0.42, -0.36, 0.42, paint);
    part(3.5, 6.5, 0.36, -0.31, 0.37, c.paint(1.08));
    part(6.3, 9.25, 0.28, -0.26, 0.31, c.paint(0.98));
    part(3.38, 3.67, 0.47, -0.42, 0.48, trim); part(6.25, 6.56, 0.47, -0.38, 0.44, trim);
    if (far) return;
    for (const s of [-1, 1]) for (const [a, b, w, lo, hi] of [[0.5, 3.2, 0.42, -0.24, 0.3], [3.85, 6.1, 0.36, -0.2, 0.26]]) {
      // A stiffener plate along each side.
      const x = s > 0 ? [w - 0.01, w + 0.02] : [-w - 0.02, -w + 0.01];
      block(m, [x[0], y0 + lo, z0 + a], [x[1], y0 + lo + 0.07, z0 + b], 0, c.paint(0.85)); block(m, [x[0], y0 + hi - 0.07, z0 + a], [x[1], y0 + hi, z0 + b], 0, c.paint(0.85));
      if (near) for (let i = 0; i < 4; i++) { const z = a + ((i + 0.5) * (b - a)) / 4; block(m, [x[0], y0 + lo + 0.07, z0 + z - 0.03], [x[1], y0 + hi - 0.07, z0 + z + 0.03], 0, c.paint(0.85)); }
    }
    for (const x of near ? [-0.08, 0.08] : [0]) rod(m, [x, y0 + 0.5, z0 - 0.1], [x, y0 + 0.42, z0 + 9.2], 0.014, 3, dark, false);
    if (near) { turned(m, 'x', [0, y0 + 0.62, z0 + 0.5], [[0, -0.36], [0.24, -0.36], [0.24, -0.32], [0.17, -0.31], [0.17, 0.31], [0.24, 0.32], [0.24, 0.36], [0, 0.36]], 12, iron); for (const s of [-1, 1]) block(m, [s * 0.38 - 0.03, y0 + 0.38, z0 + 0.36], [s * 0.38 + 0.03, y0 + 0.74, z0 + 0.64], 0, trim); }
  });
  // The head, its sheaves, the ropes, the hook block and the hook.
  for (const s of far ? [0] : [-1, 1]) wedge(m, 0, [[2.72, 9.12], [3.06, 8.76], [3.5, 8.8], [4.14, 9.24], [4.24, 9.42], [4.1, 9.64], [3.36, 9.98], [3.14, 9.98], [2.8, 9.66]], ...(s ? (s > 0 ? [0.2, 0.3] : [-0.3, -0.2]) : [-0.31, 0.31]), near ? 0.02 : 0, trim);
  if (!far) {
    block(m, [-0.21, 8.95, 2.85], [0.21, 9.7, 3.3], 0, c.trim(0.9));
    for (const x of near ? [-0.09, 0.09] : [0]) for (const [y, z, r0] of [[9.4, 4.02, 0.26], [9.72, 3.4, 0.26]]) turned(m, 'x', [x, y, z], [[0, -0.05], [r0, -0.05], [r0 - 0.04, 0], [r0, 0.05], [0, 0.05]], near ? 14 : 8, steel);
    for (const [x, z] of near ? [[-0.09, 3.8], [0.09, 3.8], [-0.09, 4.14], [0.09, 4.14]] : [[0, 3.8], [0, 4.14]]) rod(m, [x, 9.3, z], [x, 8.2, z < 3.9 ? 3.86 : 4.06], 0.014, 4, dark, false);
  }
  else rod(m, [0, 8.9, 3.96], [0, 8.3, 3.96], 0.04, 3, dark, false);
  wedge(m, 0, [[3.8, 8.2], [3.84, 7.98], [3.92, 7.9], [4.0, 7.9], [4.08, 7.98], [4.12, 8.2], [4.04, 8.34], [3.88, 8.34]], -0.17, 0.17, near ? 0.02 : 0, paint);
  if (near) for (const s of [-1, 1]) wedge(m, 0, [[3.86, 8.18], [3.9, 8.04], [4.02, 8.04], [4.06, 8.18], [4.0, 8.28], [3.92, 8.28]], ...(s > 0 ? [0.165, 0.19] : [-0.19, -0.165]), 0, trim);
  tube(m, [[0, 7.92, 3.96], [0, 7.72, 3.96], [0, 7.62, 4.06], [0, 7.5, 4.1], [0, 7.38, 4.02], [0, 7.36, 3.9], [0, 7.44, 3.8], [0, 7.54, 3.79]].filter((_, i) => !far || i % 2 === 0), 0.045, [8, 5, 3][level], steel);
  if (!far) rod(m, [0, 7.4, 3.9], [0, 4.75, 3.9], 0.013, 4, hex('#a18c62'));
  return done(m, size, g, level);
}

// ---------------------------------------------------------------- the raiders' buggy

/**
 * A buggy put together from what was at hand, its front towards +x: patched panels on a low tub, two seats under a cage of pipes, an engine open at the
 * back with its pipes standing up, lamps on the cage, a roll and cans tied on. `look`: `paint`, `trim` (patches), `iron`, `steel`, `sill` (rims), `canvas`.
 */
export function raiderBuggyMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = dusty(seed, look, 1.35, 0.7);
  const near = level === 0;
  const far = level === 2;
  const e = near ? 0.025 : 0;
  const [paint, patch, iron, steel] = [c.paint(1), c.trim(1), c.iron(0.8), c.steel(0.9)];
  const dark = c.iron(0.4);
  const pale = hex('#d5cfb8');
  const canvas = hex(look.canvas);
  const spring = hex('#a8342a');
  const cloth = (p, n) => scale3(canvas, 0.68 + 0.36 * Math.max(0, n[1]));
  const pipe = (pts, r0 = 0.032, col = iron) => tube(m, pts, near ? r0 : r0 * 1.05, [6, 4, 3][level], col);
  for (const x of [-1.52, 1.53]) for (const s of [-1, 1]) {
    roller(m, 2, [x, 0.51, s * 1.18], 0.51, x < 0 ? 0.5 : 0.44, s, c, level, { hole: 0.55, bolts: 6, cap: 0.01, lugs: 12 });
    if (far) continue;
    // Two arms to each wheel, one over the other, their feet apart on the frame; a coil round its damper leans in over them.
    for (const [y, dx] of near ? [[0.4, 0.27], [0.68, 0.2]] : [[0.5, 0.2]]) for (const k of [-1, 1]) rod(m, [x + k * dx, y + 0.03, s * 0.4], [x, y, s * 0.96], 0.032, near ? 5 : 3, steel, false);
    const [foot, head] = [[x, 0.46, s * 0.84], [x, 1.06, s * 0.6]];
    rod(m, foot, head, 0.03, near ? 6 : 4, steel, false);
    if (near) { const f = (t, a) => [foot[0] + Math.cos(a) * 0.068, foot[1] + (head[1] - foot[1]) * t, foot[2] + (head[2] - foot[2]) * t + Math.sin(a) * 0.068]; tube(m, Array.from({ length: 14 }, (_, i) => f(0.2 + (0.62 * i) / 13, (i / 4) * Math.PI * 2)), 0.016, 3, spring); }
  }
  // The tub: floor, sills, the front body with its bonnet, the rear with its deck.
  wedge(m, 2, [[-1.9, 0.35], [1.95, 0.35], [2.1, 0.55], [-2.1, 0.55]], -0.48, 0.48, 0, dark);
  block(m, [-0.86, 0.34, -0.93], [0.72, 0.56, 0.93], e, iron);
  wedge(m, 2, [[0.5, 0.5], [1.9, 0.5], [2.12, 0.74], [2.02, 1.0], [0.5, 1.05]], -0.37, 0.37, near ? 0.03 : 0, c.paint(0.8));
  // The bonnet: a spine that drops in two breaks to the nose, and a wing lower down on each side that draws in towards it.
  const drawIn = (p) => [p[0], p[1], p[2] * (1 - 0.34 * Math.max(0, (p[0] - 1.05) / 1.05))];
  moved(m, () => {
    wedge(m, 2, [[0.56, 1.0], [1.37, 0.95], [1.37, 1.2], [1.2, 1.31], [0.62, 1.39]], -0.46, 0.46, near ? 0.03 : 0, paint);
    wedge(m, 2, [[1.3, 0.95], [2.0, 0.9], [2.13, 0.99], [1.92, 1.13], [1.3, 1.205]], -0.45, 0.45, near ? 0.03 : 0, paint);
    for (const s of [-1, 1]) wedge(m, 2, [[0.56, 0.98], [1.82, 0.94], [2.0, 1.02], [1.5, 1.17], [0.62, 1.3]], ...(s > 0 ? [0.44, 0.86] : [-0.86, -0.44]), near ? 0.025 : 0, s > 0 ? patch : paint);
  }, drawIn);
  wedge(m, 2, [[-1.62, 0.46], [-0.5, 0.5], [-0.42, 0.9], [-0.8, 1.38], [-1.9, 1.38], [-2.1, 1.22], [-1.98, 0.92]], -0.4, 0.4, 0, c.paint(0.72));
  for (const s of [-1, 1]) {
    const z = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
    wedge(m, 2, [[-2.13, 1.36], [-1.92, 1.06], [-1.0, 1.02], [-0.54, 1.14], [-0.62, 1.36], [-0.86, 1.46], [-1.5, 1.472], [-2.02, 1.47]], ...z(0.38, 0.95), near ? 0.02 : 0, s > 0 ? patch : paint);
    wedge(m, 2, [[-0.98, 1.04], [-0.72, 0.56], [-0.46, 0.56], [-0.55, 1.13]], ...z(0.5, 0.94), 0, s > 0 ? patch : paint);
    wedge(m, 2, [[-0.86, 0.5], [0.62, 0.5], [0.72, 0.72], [0.6, 1.3], [0.45, 1.06], [-0.38, 1.1], [-0.56, 1.3], [-0.72, 0.9]].filter((_, i) => i !== 3 && i !== 6), ...z(0.84, 0.95), near ? 0.015 : 0, s > 0 ? paint : patch);
    if (far) { rod(m, [-0.85, 0.52, s * 1.06], [0.68, 0.52, s * 1.06], 0.07, 4, iron); continue; }
    // A step pipe along the side, a patch riveted on the door, a cap over the front wheel.
    pipe([[-0.88, 0.5, s * 0.92], [-0.8, 0.5, s * 1.08], [0.62, 0.5, s * 1.08], [0.72, 0.5, s * 0.92]], 0.05);
    strap(m, 2, [[0.92, 1.0], [1.12, 1.12], [1.85, 1.12], [2.04, 0.98]], ...z(0.82, 1.34), 0.03, s > 0 ? patch : paint, { under: dark });
    strap(m, 2, [[-2.12, 0.98], [-1.94, 1.14], [-1.2, 1.14], [-1.0, 0.98]], ...z(0.93, 1.38), 0.03, s > 0 ? paint : patch, { under: dark });
    if (!near) continue;
    block(m, [-0.32, 0.62, z(0.94, 0.965)[0]], [0.3, 0.98, z(0.94, 0.965)[1]], 0.006, s > 0 ? patch : c.paint(1.1));
    for (const x of [-0.27, 0.25]) for (const y of [0.67, 0.93]) bolt(m, 2, [x, y, s * 0.965], s, 0.018, steel);
    block(m, [-1.8, 1.17, z(0.94, 0.97)[0]], [-0.95, 1.4, z(0.94, 0.97)[1]], 0.006, s > 0 ? c.trim(0.85) : c.paint(0.9));
    for (const x of [-1.74, -1.38, -1.01]) bolt(m, 2, [x, 1.36, s * 0.97], s, 0.018, steel);
  }
  if (near) {
    // On the bonnet: a scoop, straps, a bolted plate; the dash and the wheel.
    block(m, [0.75, 1.3, -0.2], [1.16, 1.43, 0.2], 0.03, patch, { skip: ['ny'] }); quadN(m, [1.162, 1.33, -0.15], [1.162, 1.33, 0.15], [1.162, 1.4, 0.15], [1.162, 1.4, -0.15], [1, 0, 0], dark);
    for (const s of [-1, 1]) strap(m, 2, [[0.62, 1.405], [1.21, 1.324], [1.37, 1.214], [1.92, 1.144]], s * 0.28 - 0.022, s * 0.28 + 0.022, 0.012, dark);
    for (const s of [-1, 1]) for (const x of [0.75, 1.02]) bolt(m, 1, [x, 1.3 - (x - 0.62) * 0.148, s * 0.78], 1, 0.018, steel);
  }
  // Seats, the wall behind them, the engine and its pipes.
  for (const s of [-1, 1]) {
    block(m, [-0.42, 0.55, s * 0.43 - 0.25], [0.18, 0.76, s * 0.43 + 0.25], near ? 0.04 : 0, cloth);
    wedge(m, 2, [[-0.5, 0.62], [-0.32, 0.7], [-0.53, 1.29], [-0.68, 1.27]], s * 0.43 - 0.24, s * 0.43 + 0.24, near ? 0.03 : 0, cloth);
    wedge(m, 2, [[-0.68, 1.3], [-0.54, 1.32], [-0.6, 1.62], [-0.74, 1.6]], s * 0.43 - 0.17, s * 0.43 + 0.17, near ? 0.025 : 0, dark);
    if (near) for (const q of [-0.1, 0.1]) strap(m, 2, [[-0.525, 1.31], [-0.308, 0.69], [-0.02, 0.775]], s * 0.43 + q - 0.022, s * 0.43 + q + 0.022, 0.012, dark);
  }
  if (!far) {
    pipe([[0.52, 1.2, -0.43], [0.2, 1.02, -0.43]], 0.022);
    tube(m, Array.from({ length: near ? 12 : 7 }, (_, k) => { const a = (k / (near ? 12 : 7)) * Math.PI * 2; return [0.2 + Math.cos(a) * 0.075, 1.02 + Math.cos(a) * 0.13, -0.43 + Math.sin(a) * 0.15]; }), 0.014, near ? 5 : 3, dark, { closed: true });
    block(m, [-1.72, 1.36, -0.3], [-1.02, 1.5, 0.3], e, iron, { skip: ['ny'] });
    for (const s of [-1, 1]) {
      if (near) for (let i = 0; i < 3; i++) turned(m, 'y', [-1.58 + i * 0.22, 0, s * 0.17], [[0.08, 1.49], [0.08, 1.52], [0.06, 1.53], [0.06, 1.56], [0.08, 1.565], [0.07, 1.6], [0, 1.6]], 8, steel);
      pipe([[-1.1, 1.42, s * 0.28], [-1.0, 1.44, s * 0.72], [-1.12, 1.1, s * 1.04], [-1.75, 1.12, s * 1.05], [-2.05, 1.34, s * 1.02]], 0.045, c.iron(1.1));
    }
  } else block(m, [-1.72, 1.36, -0.3], [-1.02, 1.56, 0.3], 0, iron);
  // The cage.
  const top = 1.73;
  for (const s of [-1, 1]) {
    pipe([[-1.95, 1.4, s * 0.72], [-1.42, top, s * 0.6], [0.3, top, s * 0.6], [0.78, 1.3, s * 0.76]], 0.036);
    pipe([[-0.6, 1.2, s * 0.86], [-0.5, top, s * 0.6]], 0.034);
  }
  for (const x of far ? [-1.42, 0.3] : [-1.42, -0.5, 0.3]) pipe([[x, top, -0.6], [x, top, 0.6]], 0.034);
  if (!far) {
    pipe([[-1.42, top, -0.6], [-0.5, top, 0.6]], 0.026); pipe([[-0.5, 1.3, -0.82], [-0.5, 1.3, 0.82]], 0.026);
    pipe([[0.72, 1.36, -0.72], [0.72, 1.36, 0.72]], 0.024);
    if (near) for (let i = 0; i < 6; i++) { const z = -0.5 + i * 0.2; rod(m, [0.74, 1.35, z * 1.15], [0.32, top, z], 0.007, 3, steel, false); }
  }
  // Three lamps, the roll, two cans on the deck, the bars in front and behind, the aerial.
  for (const z of [-0.36, 0, 0.36]) turned(m, 'x', [0, 1.88, z], far ? [[0, 0.24], [0.09, 0.24], [0.09, 0.38], [0, 0.38]] : [[0, 0.22], [0.05, 0.23], [0.09, 0.3], [0.09, 0.39], [0.075, 0.39], [0.07, 0.38], [0, 0.385]], [12, 8, 5][level], (p, n, i) => (i === (far ? 2 : 5) ? pale : iron(p)));
  if (!far) for (const z of [-0.36, 0, 0.36]) rod(m, [0.3, 1.74, z], [0.3, 1.82, z], 0.018, 4, iron, false);
  block(m, [0.22, 1.765, -0.52], [0.36, 1.815, 0.52], 0, iron);
  turned(m, 'x', [0, 1.87, 0.45], far ? [[0, -1.4], [0.12, -1.4], [0.12, -0.42], [0, -0.42]] : [[0, -1.38], [0.1, -1.4], [0.128, -1.36], [0.13, -0.46], [0.1, -0.42], [0, -0.44]], [12, 8, 5][level], cloth);
  if (near) for (const x of [-1.2, -0.62]) turned(m, 'x', [0, 1.87, 0.45], [[0.13, x - 0.025], [0.137, x - 0.022], [0.137, x + 0.022], [0.13, x + 0.025]], 12, dark);
  for (const [z, col] of [[-0.68, hex('#8c2f22')], [0.7, canvas]]) block(m, [-1.9, 1.45, z - 0.11], [-1.56, 1.76, z + 0.11], near ? 0.03 : 0, (p) => scale3(col, 0.95));
  if (!far) {
    pipe([[1.95, 0.45, -0.42], [2.19, 0.5, -0.42], [2.19, 0.94, -0.42], [2.0, 1.12, -0.42]], 0.035); pipe([[1.95, 0.45, 0.42], [2.19, 0.5, 0.42], [2.19, 0.94, 0.42], [2.0, 1.12, 0.42]], 0.035);
    for (const y of [0.52, 0.93]) pipe([[2.05, y, -0.82], [2.185, y, -0.6], [2.185, y, 0.6], [2.05, y, 0.82]], 0.035);
    pipe([[-1.95, 0.5, -0.4], [-2.18, 0.55, -0.4], [-2.18, 0.55, 0.4], [-1.95, 0.5, 0.4]], 0.035); pipe([[-2.05, 0.92, -0.72], [-2.18, 0.9, -0.5], [-2.18, 0.9, 0.5], [-2.05, 0.92, 0.72]], 0.035);
    for (const s of [-1, 1]) { turned(m, 'x', [0, 0.78, s * 0.3], [[0, 2.08], [0.09, 2.12], [0.1, 2.19], [0.08, 2.19], [0.075, 2.175], [0, 2.18]], near ? 12 : 7, (p, n, i) => (i === 4 ? pale : iron(p))); block(m, [-2.17, 1.12, s * 0.7 - 0.06], [-2.1, 1.22, s * 0.7 + 0.06], 0, hex('#7d1d17')); }
    rod(m, [-1.68, 1.44, -0.82], [-1.72, 2.0, -0.84], 0.009, 3, dark);
    if (near) { turned(m, 'x', [0, 0.52, 0], [[0, 1.98], [0.07, 2.0], [0.07, 2.12], [0, 2.14]], 8, steel); for (const x of [-1.82, -1.64]) strap(m, 2, [[x - 0.02, 1.772], [x + 0.02, 1.772]], -0.8, -0.56, 0.016, dark); }
  } else { block(m, [2.1, 0.5, -0.6], [2.2, 0.96, 0.6], 0, iron); block(m, [-2.2, 0.5, -0.5], [-2.0, 0.95, 0.5], 0, iron); }
  return done(m, size, g, level);
}
