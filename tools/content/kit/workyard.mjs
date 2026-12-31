// Five small pieces for yards, workshops and villages (kit-prop type `works`, docs/CONTENT_PIPELINE.md, "Kit props"; 2026-12-31):
// an air cargo case, a machine's control cabinet, a smith's bench, a jerrycan and a village well under a tiled roof. Each fills the box
// of the bought model it is to follow and collides as that one did (`boxes` in the family's settings). Drawn anew, no marks, no letters,
// nothing glows. `block` (a box with its edges cut) and `tile` helpers stand first; motorpool.mjs takes `block` and `rod` from here.

import { rng } from '../env/rng.mjs';
import { noise3 } from '../env/noise.mjs';
import { Mesh, bare, box, clamp01, groundShade, hex, mix3, quadN, scale3, triN } from './geom.mjs';
import { along, fill, sheet, skin, tube } from './vessel.mjs';
import { paints, turned } from './train.mjs';
import { drawnIn, softPrism } from './soft.mjs';
import { prism } from './depot.mjs';
import { apart, layerStep } from './coplanar.mjs';

// ---------------------------------------------------------------- helpers

const lift = (colour, k) => (typeof colour === 'function' ? (p, n) => scale3(colour(p, n), k) : scale3(colour, k));
const FACES = [['nx', 0, -1], ['px', 0, 1], ['ny', 1, -1], ['py', 1, 1], ['nz', 2, -1], ['pz', 2, 1]];

/**
 * A box from `lo` to `hi` with its edges cut by `e` and the cuts a shade lighter, as worn edges are (44 triangles, or a plain box when `e` is 0).
 * `skip`: faces that aren't drawn; an edge is cut only between two that are.
 */
export function block(m, lo, hi, e, colour, { skip = [], edge = lift(colour, 1.22) } = {}) {
  if (!e) return box(m, lo, hi, colour, skip);
  const on = (k, s) => !skip.includes(FACES[k * 2 + (s > 0 ? 1 : 0)][0]);
  // How far a corner is drawn in along axis `k`, as a face across another axis sees it.
  const at = (k, s, cut) => (s > 0 ? hi[k] - (cut && on(k, s) ? e : 0) : lo[k] + (cut && on(k, s) ? e : 0));
  for (const [, k, s] of FACES) {
    if (!on(k, s)) continue;
    const [u, v] = [(k + 1) % 3, (k + 2) % 3];
    const P = (su, sv) => { const p = [0, 0, 0]; p[k] = at(k, s, false); p[u] = at(u, su, true); p[v] = at(v, sv, true); return p; };
    const n = [0, 0, 0]; n[k] = s;
    quadN(m, P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), n, colour);
  }
  for (let k = 0; k < 3; k++) { // The cuts along axis k.
    const [u, v] = [(k + 1) % 3, (k + 2) % 3];
    for (const su of [-1, 1]) for (const sv of [-1, 1]) {
      if (!on(u, su) || !on(v, sv)) continue;
      const P = (sk, face) => { const p = [0, 0, 0]; p[k] = at(k, sk, true); p[u] = at(u, su, face !== 0); p[v] = at(v, sv, face !== 1); return p; };
      const n = [0, 0, 0]; n[u] = su; n[v] = sv;
      quadN(m, P(-1, 0), P(1, 0), P(1, 1), P(-1, 1), n, edge);
    }
  }
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) {
    if (!on(0, a) || !on(1, b) || !on(2, c)) continue;
    const S = [a, b, c];
    const P = (f) => S.map((s, k) => at(k, s, k !== f));
    triN(m, P(0), P(1), P(2), S, edge);
  }
}

/** A round rod from `a` to `b`. */
export const rod = (m, a, b, r, sides, colour, caps = true) => tube(m, [a, b], r, sides, typeof colour === 'function' ? colour : () => colour, { caps });

/** A flat ring of points round `c` in the plane across `ax` (0 x, 2 z), radius `r`. */
const round = (c, ax, r, n, phase = 0) => Array.from({ length: n }, (_, i) => { const a = phase + (i / n) * Math.PI * 2; const [u, v] = [Math.cos(a) * r, Math.sin(a) * r]; return ax === 0 ? [c[0], c[1] + v, c[2] + u] : ax === 1 ? [c[0] + u, c[1], c[2] + v] : [c[0] + u, c[1] + v, c[2]]; });

/** A flat disc facing `s` along `ax`. */
const face = (m, c, ax, s, r, n, colour) => { const d = [0, 0, 0]; d[ax] = s; sheet(m, round(c, ax, r, n), d, colour); };

/** A body of one convex cross-section (soft.mjs `softPrism`); with next to no cut (`e` up to 1 mm: a lighter level) a plain one. */
export const wedge = (m, axis, outline, t0, t1, e, colour, opts = {}) => (e > 0.001 ? softPrism(m, axis, outline, t0, t1, e, colour, opts) : prism(m, axis, outline, t0, t1, colour, { skip: opts.skip ?? [] }));

/** A turned part whose outline is written from its middle outward and back, `front` first (a knob, a dial, a lamp). `colour(p, n, row)` counts the rows as written. */
const knob = (m, ax, o, rows, seg, colour) => turned(m, ax, o, [...rows].reverse(), seg, typeof colour === 'function' ? (p, n, i) => colour(p, n, rows.length - 2 - i) : colour);

/** What every piece ends with: its layers apart, its box filled, its boxes. */
const done = (m, size, g, level) => Object.assign(fill(apart(m, layerStep(size, level)), size), g.boxes ? { boxes: g.boxes } : {});

// ---------------------------------------------------------------- the air cargo case

/**
 * A pressed case for air freight, long along x: cast corners on four posts, walls of upright flutes with a painted band, a double door with lock rods
 * in each end, a ribbed lid, two pockets for a forklift in each long side. `look`: `paint` walls, `trim` band, `iron` frame, `steel` rods and castings.
 */
export function cargoCaseMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const [X, H, Z] = [size[0] / 2, size[1], size[2] / 2];
  const near = level === 0;
  const e = near ? 0.012 : 0;
  const [wall, band, frame, cast] = [c.paint(1), c.trim(1), c.iron(1), c.steel(1)];
  const dark = c.iron(0.35);
  if (level === 2) {
    const i = 0.03;
    for (const [y0, y1, col] of [[0.02, 0.72, wall], [0.72, 0.86, band], [0.86, H - 0.11, wall]]) box(m, [-X + i, y0, -Z + i], [X - i, y1, Z - i], col, y0 < 0.1 ? ['py'] : ['py', 'ny']);
    box(m, [-X, H - 0.12, -Z], [X, H, Z], frame, ['ny']);
    for (const s of [-1, 1]) for (const t of [-1, 1]) box(m, [s > 0 ? X - 0.12 : -X, 0, t > 0 ? Z - 0.1 : -Z], [s > 0 ? X : -X + 0.12, H - 0.12, t > 0 ? Z : -Z + 0.1], frame, ['py']);
    return done(m, size, g, level);
  }
  // The frame: posts, rails between them, the cast corners.
  const [px, pz, rail] = [0.1, 0.085, 0.1];
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    const lo = [s > 0 ? X - px : -X + 0.012, 0.13, t > 0 ? Z - pz : -Z + 0.01];
    const hi = [s > 0 ? X - 0.012 : -X + px, H - 0.13, t > 0 ? Z - 0.01 : -Z + pz];
    block(m, lo, hi, e, frame, { skip: ['ny', 'py'] });
    for (const top of [0, 1]) {
      const [y0, y1] = top ? [H - 0.14, H] : [0, 0.14];
      block(m, [s > 0 ? X - 0.15 : -X, y0, t > 0 ? Z - 0.12 : -Z], [s > 0 ? X : -X + 0.15, y1, t > 0 ? Z : -Z + 0.12], near ? 0.018 : 0, cast);
      if (!near) continue;
      // The slots a crane or a lashing takes hold of.
      const y = (y0 + y1) / 2;
      quadN(m, [s * (X - 0.105), y - 0.03, t * (Z + 0.0006)], [s * (X - 0.045), y - 0.03, t * (Z + 0.0006)], [s * (X - 0.045), y + 0.03, t * (Z + 0.0006)], [s * (X - 0.105), y + 0.03, t * (Z + 0.0006)], [0, 0, t], dark);
      quadN(m, [s * (X + 0.0006), y - 0.03, t * (Z - 0.085)], [s * (X + 0.0006), y - 0.03, t * (Z - 0.035)], [s * (X + 0.0006), y + 0.03, t * (Z - 0.035)], [s * (X + 0.0006), y + 0.03, t * (Z - 0.085)], [s, 0, 0], dark);
    }
  }
  for (const t of [-1, 1]) {
    const z = (a, b) => (t > 0 ? [Z - b, Z - a] : [-Z + a, -Z + b]);
    const [z0, z1] = z(0.012, 0.09);
    block(m, [-X + 0.13, H - 0.03 - rail, z0], [X - 0.13, H - 0.03, z1], e, frame, { skip: ['nx', 'px'] });
    // The sill, open where the forks go in.
    const holes = [-0.36, 0.36];
    const cuts = [-X + 0.13, ...holes.flatMap((h) => [h - 0.11, h + 0.11]), X - 0.13];
    for (let i = 0; i < cuts.length; i += 2) block(m, [cuts[i], 0.02, z0], [cuts[i + 1], 0.15, z1], e, frame, { skip: i === 0 ? ['nx'] : i === cuts.length - 2 ? ['px'] : [] });
    for (const h of holes) {
      quadN(m, [h - 0.11, 0.03, t * (Z - 0.075)], [h + 0.11, 0.03, t * (Z - 0.075)], [h + 0.11, 0.125, t * (Z - 0.075)], [h - 0.11, 0.125, t * (Z - 0.075)], [0, 0, t], scale3(c.black, 0.5));
      box(m, [h - 0.11, 0.112, z0], [h + 0.11, 0.15, z1], frame);
    }
    // The wall: flutes, three heights of paint.
    const n = near ? 9 : 6;
    const [x0, x1] = [-X + px - 0.004, X - px + 0.004];
    const w = (x1 - x0) / n;
    const xs = [];
    for (let i = 0; i < n; i++) xs.push([x0 + w * i, 0], [x0 + w * (i + 0.16), 0], [x0 + w * (i + 0.3), 1], [x0 + w * (i + 0.7), 1], [x0 + w * (i + 0.84), 0]);
    xs.push([x1, 0]);
    const rows = [[0.13, wall], [0.72, band], [0.86, wall], [H - 0.12, null]];
    for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i + 1 < xs.length; i++) {
      const [[a, u], [b, v]] = [xs[i], xs[i + 1]];
      const zz = (k) => t * (Z - 0.062 + 0.032 * k);
      const n3 = [-(v - u) * 0.6, 0, t];
      const col = lift(rows[r][1], u + v === 0 ? 0.72 : u !== v ? 0.86 : 1.06);
      quadN(m, [a, rows[r][0], zz(u)], [b, rows[r][0], zz(v)], [b, rows[r + 1][0], zz(v)], [a, rows[r + 1][0], zz(u)], n3, col);
    }
  }
  // The ends: rails, two doors with a pressed field each, the rods that lock them.
  for (const s of [-1, 1]) {
    const x = (a, b) => (s > 0 ? [X - b, X - a] : [-X + a, -X + b]);
    const back = s > 0 ? 'nx' : 'px';
    const [r0, r1] = x(0.012, 0.09);
    block(m, [r0, H - 0.03 - rail, -Z + 0.1], [r1, H - 0.03, Z - 0.1], e, frame, { skip: ['nz', 'pz'] });
    block(m, [r0, 0.02, -Z + 0.1], [r1, 0.13, Z - 0.1], e, frame, { skip: ['nz', 'pz', back] });
    const X1 = s * (X - 0.045);
    quadN(m, [s * (X - 0.09), 0.12, -Z + 0.08], [s * (X - 0.09), 0.12, Z - 0.08], [s * (X - 0.09), H - 0.12, Z - 0.08], [s * (X - 0.09), H - 0.12, -Z + 0.08], [s, 0, 0], dark);
    for (const t of [-1, 1]) {
      const [d0, d1] = t > 0 ? [0.008, Z - 0.092] : [-Z + 0.092, -0.008];
      const [a, b] = x(0.045, 0.09);
      block(m, [a, 0.14, d0], [b, H - 0.14, d1], near ? 0.01 : 0, wall, { skip: [back] });
      const mid = (d0 + d1) / 2;
      const hw = (d1 - d0) / 2 - 0.05;
      for (const [y0, y1, col] of [[0.2, 0.52, wall], [0.58, 0.72, band], [0.78, H - 0.2, wall]]) {
        // A field pressed into the door: a dark step at its top, a light one at its foot.
        const o = s * 0.0008;
        quadN(m, [X1 + o, y0, mid - hw], [X1 + o, y0, mid + hw], [X1 + o, y1, mid + hw], [X1 + o, y1, mid - hw], [s, 0, 0], lift(col, 0.55));
        const i = 0.014;
        quadN(m, [X1 + 2 * o, y0 + 0.004, mid - hw + i], [X1 + 2 * o, y0 + 0.004, mid + hw - i], [X1 + 2 * o, y1 - i, mid + hw - i], [X1 + 2 * o, y1 - i, mid - hw + i], [s, 0, 0], lift(col, 0.98));
      }
      if (!near) continue;
      for (const k of [0.28, 0.76]) {
        const z = t * (0.03 + (Z - 0.15) * k);
        rod(m, [s * (X - 0.022), 0.1, z], [s * (X - 0.022), H - 0.1, z], 0.013, 6, cast);
        for (const y of [0.16, 0.46, 0.92]) block(m, [s > 0 ? X - 0.05 : -X + 0.004, y, z - 0.03], [s > 0 ? X - 0.004 : -X + 0.05, y + 0.04, z + 0.03], 0, frame, { skip: [back] });
      }
      const h0 = t * (0.03 + (Z - 0.15) * 0.28);
      block(m, [s > 0 ? X - 0.03 : -X, 0.55, Math.min(h0, h0 + t * 0.2)], [s > 0 ? X : -X + 0.03, 0.578, Math.max(h0, h0 + t * 0.2)], 0.006, cast);
      for (const y of [0.24, 0.6, 0.96]) rod(m, [s * (X - 0.03), y, t * (Z - 0.098)], [s * (X - 0.03), y + 0.08, t * (Z - 0.098)], 0.016, 6, frame);
    }
    if (near) quadN(m, [X1 + s * 0.003, 0.83, 0.2], [X1 + s * 0.003, 0.83, 0.32], [X1 + s * 0.003, 0.92, 0.32], [X1 + s * 0.003, 0.92, 0.2], [s, 0, 0], c.steel(1.1));
  }
  // The lid: a sheet with ribs across it; the floor.
  const top = H - 0.045;
  quadN(m, [-X + 0.08, top, -Z + 0.08], [X - 0.08, top, -Z + 0.08], [X - 0.08, top, Z - 0.08], [-X + 0.08, top, Z - 0.08], [0, 1, 0], c.paint(0.9));
  const ribs = near ? 7 : 5;
  for (let i = 0; i < ribs; i++) {
    const x = -X + 0.2 + ((2 * X - 0.4) * i) / (ribs - 1);
    wedge(m, 2, [[x - 0.055, top], [x + 0.055, top], [x + 0.03, H - 0.012], [x - 0.03, H - 0.012]], -Z + 0.13, Z - 0.13, 0.012, i === 1 || i === ribs - 2 ? c.trim(0.95) : c.paint(1.05), { skip: [0] });
  }
  quadN(m, [-X + 0.09, 0.13, -Z + 0.09], [X - 0.09, 0.13, -Z + 0.09], [X - 0.09, 0.13, Z - 0.09], [-X + 0.09, 0.13, Z - 0.09], [0, -1, 0], dark);
  return done(m, size, g, level);
}

// ---------------------------------------------------------------- the control cabinet

/**
 * A machine's switch cabinet, its door towards +z: gauges behind a window, lamps, knobs, a stop button on its yellow plate, the main switch at the side
 * of the door, louvres in both sides, on a dark plinth with four lifting eyes on top. `look`: `paint` the case, `trim` the door, `iron`, `steel`.
 */
export function controlCabinetMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const [X, H, Z] = [size[0] / 2, size[1], size[2] / 2];
  const near = level === 0;
  const [case_, door, iron, steel] = [c.paint(1), c.trim(1), c.iron(1), c.steel(1)];
  const back = 0.205;
  const D = 0.3; // The door's face.
  const W = X - 0.022;
  block(m, [-W + 0.03, 0, -Z + 0.03], [W - 0.03, 0.09, back - 0.02], 0, c.iron(0.7), { skip: ['ny', 'py'] });
  block(m, [-W, 0.07, -Z], [W, H - 0.03, back], near ? 0.012 : 0, case_);
  block(m, [-W + 0.03, 0.1, back], [W - 0.03, H - 0.06, D], near ? 0.02 : 0, door, { skip: ['nz'] });
  // A drip edge over the door.
  if (level < 2) block(m, [-W, H - 0.055, back - 0.02], [W, H - 0.03, D + 0.025], 0, case_, { skip: ['nz'] });
  const put = (x0, y0, x1, y1, o, colour, k = 0) => { if (k) block(m, [x0, y0, D], [x1, y1, D + o], k, colour, { skip: ['nz'] }); else quadN(m, [x0, y0, D + o], [x1, y0, D + o], [x1, y1, D + o], [x0, y1, D + o], [0, 0, 1], colour); };
  const lamps = ['#b8322a', '#2f8f4a', '#d59a27', '#e3e0d2'].map(hex);
  // The panel: a brushed plate with everything one turns on it.
  put(-0.38, 0.56, 0.3, 1.23, 0.004, steel, 0);
  if (level === 2) {
    put(-0.34, 0.98, 0.26, 1.19, 0.03, c.iron(0.4));
    put(0.05, 0.6, 0.24, 0.78, 0.03, hex('#d8a51f'));
    return done(m, size, g, level);
  }
  put(-0.39, 0.55, 0.31, 0.575, 0.012, iron, 0.003); put(-0.39, 1.215, 0.31, 1.24, 0.012, iron, 0.003);
  put(-0.39, 0.575, -0.37, 1.215, 0.012, iron, 0.003); put(0.29, 0.575, 0.31, 1.215, 0.012, iron, 0.003);
  // Three gauges in a dark frame.
  put(-0.34, 0.98, 0.26, 1.19, 0.022, c.iron(0.5), near ? 0.008 : 0);
  for (const [i, x] of [-0.24, -0.04, 0.16].entries()) {
    const at = [x, 1.085, D + 0.022];
    const seg = near ? 14 : 8;
    knob(m, 'z', [x, 1.085, 0], near ? [[0, D + 0.03], [0.068, D + 0.03], [0.072, D + 0.042], [0.084, D + 0.038], [0.084, at[2]]] : [[0, D + 0.03], [0.08, D + 0.03], [0.08, at[2]]], seg, (p, n, r) => (r === 0 ? hex('#ddd9c8') : steel(p)));
    if (!near) continue;
    for (let k = 0; k <= 6; k++) { const a = Math.PI * (1.2 - 0.233 * k); const [u, v] = [Math.cos(a), Math.sin(a)]; const P = (r, w) => [x + u * r - v * w, 1.085 + v * r + u * w, D + 0.0315]; quadN(m, P(0.05, -0.002), P(0.062, -0.002), P(0.062, 0.002), P(0.05, 0.002), [0, 0, 1], k > 4 ? lamps[0] : [0.03, 0.03, 0.03]); }
    const a = [2.2, 1.35, 0.7][i];
    const [u, v] = [Math.cos(a), Math.sin(a)];
    triN(m, [x - v * 0.006, 1.085 + u * 0.006, D + 0.033], [x + v * 0.006, 1.085 - u * 0.006, D + 0.033], [x + u * 0.055, 1.085 + v * 0.055, D + 0.033], [0, 0, 1], lamps[0]);
  }
  // Lamps, then knobs on their collars.
  for (let i = 0; i < 4; i++) {
    const x = -0.29 + i * 0.13;
    knob(m, 'z', [x, 0.9, 0], [[0, D + 0.036], [0.02, D + 0.032], [0.028, D + 0.014], [0.028, D + 0.012], [0.038, D + 0.012], [0.038, D]].slice(near ? 0 : 1), near ? 10 : 6, (p, n, r) => (r < (near ? 2 : 1) ? scale3(lamps[i], 1) : steel(p)));
    if (!near) face(m, [x, 0.9, D + 0.032], 2, 1, 0.02, 6, lamps[i]);
  }
  for (let i = 0; i < 3; i++) {
    const x = -0.29 + i * 0.13;
    knob(m, 'z', [x, 0.7, 0], [[0, D + 0.03], [0.034, D + 0.03], [0.038, D + 0.006], [0.05, D + 0.004], [0.05, D]], near ? 10 : 6, c.iron(0.55));
    const a = [0.5, 1.57, 2.4][i];
    const [u, v] = [Math.cos(a), Math.sin(a)];
    const P = (r, w) => [x + u * r - v * w, 0.7 + v * r + u * w];
    wedge(m, 2, [P(-0.034, -0.009), P(0.034, -0.009), P(0.034, 0.009), P(-0.034, 0.009)], D + 0.028, Z - 0.012, near ? 0.003 : 0.001, c.iron(0.8), { ends: [false, true] });
    if (near) put(x - 0.03, 0.79, x + 0.03, 0.805, 0.0055, c.trim(1.25));
  }
  // The stop button: a mushroom on yellow.
  put(0.08, 0.6, 0.26, 0.78, 0.014, hex('#d8a51f'), near ? 0.005 : 0);
  knob(m, 'z', [0.17, 0.69, 0], [[0, Z], [0.032, Z - 0.004], [0.052, Z - 0.02], [0.05, Z - 0.034], [0.03, Z - 0.038], [0.03, D]], near ? 14 : 8, (p, n, r) => (r < 4 ? hex(r === 0 ? '#c93226' : '#a8261c') : c.iron(0.5)(p)));
  // The main switch, a red handle on a yellow plate, at the door's edge; the swing handle under it.
  put(0.345, 0.9, 0.475, 1.08, 0.01, hex('#d8a51f'), near ? 0.004 : 0);
  knob(m, 'z', [0.41, 0.99, 0], [[0, D + 0.035], [0.048, D + 0.035], [0.052, D + 0.01]], near ? 12 : 8, hex('#8f221a'));
  block(m, [0.396, 0.92, D + 0.034], [0.424, 1.06, Z - 0.004], near ? 0.006 : 0, hex('#c93226'), { skip: ['nz'] });
  put(0.385, 0.6, 0.435, 0.82, 0.012, c.iron(0.8), near ? 0.004 : 0);
  block(m, [0.398, 0.62, D + 0.012], [0.422, 0.78, D + 0.034], near ? 0.006 : 0, steel, { skip: ['nz'] });
  // A plate that warns, without a word on it; the vent at the door's foot.
  const V = [-0.26, 0.31];
  triN(m, [V[0] - 0.13, V[1] - 0.09, D + 0.0012], [V[0] + 0.13, V[1] - 0.09, D + 0.0012], [V[0], V[1] + 0.135, D + 0.0012], [0, 0, 1], [0.02, 0.02, 0.02]);
  triN(m, [V[0] - 0.105, V[1] - 0.076, D + 0.0024], [V[0] + 0.105, V[1] - 0.076, D + 0.0024], [V[0], V[1] + 0.106, D + 0.0024], [0, 0, 1], hex('#d8a51f'));
  for (const q of [[[0.012, 0.068], [-0.026, 0.004], [0.004, 0.004]], [[-0.012, -0.062], [0.026, 0.012], [-0.004, 0.012]]]) triN(m, ...q.map(([x, y]) => [V[0] + x, V[1] + y, D + 0.0036]), [0, 0, 1], [0.02, 0.02, 0.02]);
  const louvres = (n, at) => { for (let i = 0; i < n; i++) at(i); };
  put(-0.02, 0.17, 0.42, 0.44, 0.003, c.trim(0.35));
  louvres(near ? 6 : 3, (i) => { const [h, n] = [0.27, near ? 6 : 3]; const y = 0.17 + (h * i) / n; quadN(m, [-0.02, y, D + 0.022], [0.42, y, D + 0.022], [0.42, y + (h / n) * 0.85, D + 0.004], [-0.02, y + (h / n) * 0.85, D + 0.004], [0, 0.4, 1], door); quadN(m, [-0.02, y, D + 0.022], [0.42, y, D + 0.022], [0.42, y, D], [-0.02, y, D], [0, -1, 0], c.trim(0.4)); });
  for (const x of [-0.035, 0.42]) box(m, [x, 0.16, D], [x + 0.015, 0.45, D + 0.026], door, ['nz']);
  box(m, [-0.035, 0.44, D], [0.435, 0.452, D + 0.026], door, ['nz']);
  // Louvres in the sides, hinges, a conduit, eyes to lift it by.
  for (const s of [-1, 1]) {
    for (const [y0, y1] of [[0.14, 0.42], [0.96, 1.27]]) {
      const [z0, z1] = [-0.29, 0.02];
      const n = near ? 7 : 3;
      quadN(m, [s * (W + 0.002), y0, z0], [s * (W + 0.002), y0, z1], [s * (W + 0.002), y1, z1], [s * (W + 0.002), y1, z0], [s, 0, 0], c.paint(0.32));
      for (let i = 0; i < n; i++) { const [a, b] = [y0 + ((y1 - y0) * i) / n, y0 + ((y1 - y0) * (i + 0.85)) / n]; quadN(m, [s * (X - 0.002), a, z0], [s * (X - 0.002), a, z1], [s * (W + 0.004), b, z1], [s * (W + 0.004), b, z0], [s, 0.4, 0], case_); }
      if (near) for (const [a, b, e, f] of [[y0 - 0.02, z0 - 0.02, y0, z1 + 0.02], [y1, z0 - 0.02, y1 + 0.02, z1 + 0.02], [y0, z0 - 0.02, y1, z0], [y0, z1, y1, z1 + 0.02]]) box(m, [s > 0 ? W : -X, a, b], [s > 0 ? X : -W, e, f], c.paint(1.12), [s > 0 ? 'nx' : 'px']);
    }
  }
  if (near) {
    for (const y of [0.25, 0.7, 1.15]) rod(m, [-W + 0.012, y - 0.05, D - 0.045], [-W + 0.012, y + 0.05, D - 0.045], 0.017, 6, steel);
    for (const z of [-0.18, -0.07]) { rod(m, [W + 0.008, 0.5, z], [W + 0.008, 0.9, z], 0.012, 6, steel, false); for (const y of [0.55, 0.84]) box(m, [W, y, z - 0.024], [X, y + 0.022, z + 0.024], iron, ['nx']); }
  }
  for (const x of [-0.4, 0.4]) for (const z of [-0.3, 0.12]) {
    block(m, [x - 0.04, H - 0.03, z - 0.04], [x + 0.04, H - 0.018, z + 0.04], 0, iron, { skip: ['ny'] });
    if (near) tube(m, round([x, H - 0.012, z], 2, 0.022, 8).slice(0, 5), 0.007, 4, steel, { caps: true }); else box(m, [x - 0.025, H - 0.02, z - 0.008], [x + 0.025, H, z + 0.008], steel, ['ny']);
  }
  return done(m, size, g, level);
}

// ---------------------------------------------------------------- the smith's bench

/**
 * A smith's bench: splayed legs with a rail all round, four thick planks strapped with iron, an anvil on it, a vice at one end, a horseshoe at the
 * other, tongs and hammers on hooks along both sides. `look`: `wood`, `dark`, `iron` (what hangs and holds), `steel` (worn bright).
 */
export function smithBenchMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const r = rng(seed);
  const [X, H, Z] = [size[0] / 2, size[1], size[2] / 2];
  const near = level === 0;
  const e = near ? 0.012 : 0;
  const cut = near ? 0.012 : 0.001;
  const oak = (k = 1) => { const t = 0.12 + 0.5 * r.next(); return c.plank(t, k); };
  // Legs and rails.
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    const x = [s * 0.625 - 0.085, s * 0.625 + 0.085];
    along(m, [0, 1, 0], () => wedge(m, 0, [[t * 0.36, 0], [t * 0.51, 0], [t * 0.29, 0.72], [t * 0.125, 0.72]], x[0], x[1], cut, oak()));
    if (level < 2) along(m, [0, 0, 1], () => block(m, [x[0] - 0.01, 0.68, Math.min(t * 0.09, t * 0.3)], [x[1] + 0.01, 0.77, Math.max(t * 0.09, t * 0.3)], e, oak(0.92)));
  }
  for (const s of [-1, 1]) {
    along(m, [0, 0, 1], () => block(m, [s * 0.6 - 0.055, 0.75, -0.385], [s * 0.6 + 0.055, 0.845, 0.385], e, oak(0.9)));
    along(m, [0, 0, 1], () => block(m, [s * 0.625 - 0.035, 0.25, -0.38], [s * 0.625 + 0.035, 0.35, 0.38], e, oak(0.85)));
    along(m, [1, 0, 0], () => block(m, [-0.709, 0.22, s * 0.38 - 0.035], [0.709, 0.335, s * 0.38 + 0.035], e, oak(0.9)));
  }
  // The top: planks with a gap between them, ends not quite in line.
  const n = level === 2 ? 1 : 4;
  for (let i = 0; i < n; i++) {
    const [z0, z1] = [-0.428 + (0.856 * i) / n + (n > 1 ? 0.004 : 0), -0.428 + (0.856 * (i + 1)) / n - (n > 1 ? 0.004 : 0)];
    const [a, b] = [r.next() * 0.03, r.next() * 0.03];
    along(m, [1, 0, 0], () => block(m, [-0.845 + a, 0.845, z0], [0.845 - b, 0.945 + 0.006 * r.next(), z1], near ? 0.014 : 0, oak(1.05)));
  }
  bare(m, () => {
    const [iron, steel, black] = [c.iron(1), c.steel(1), c.iron(0.6)];
    // Straps over the top.
    for (const s of [-1, 1]) {
      block(m, [s * 0.66 - 0.035, 0.84, -0.436], [s * 0.66 + 0.035, 0.957, 0.436], near ? 0.004 : 0, black);
      if (near) for (const z of [-0.36, -0.15, 0.09, 0.3]) turned(m, 'y', [s * 0.66, 0, z], [[0.014, 0.955], [0.009, 0.966], [0, 0.968]], 6, steel);
    }
    // The anvil, its horn towards +x: a foot, a waist, a body, the bright face.
    const half = [[0.2, 0.125, 0.95], [0.2, 0.125, 0.985], [0.15, 0.09, 1.02], [0.095, 0.062, 1.075], [0.105, 0.062, 1.12], [0.17, 0.076, 1.165], [0.17, 0.08, 1.286]];
    const ring = ([x, z, y]) => { const k = near ? 0.25 : 0; const p = k ? [[x, -z * (1 - k)], [x, z * (1 - k)], [x * (1 - k), z], [-x * (1 - k), z], [-x, z * (1 - k)], [-x, -z * (1 - k)], [-x * (1 - k), -z], [x * (1 - k), -z]] : [[x, -z], [x, z], [-x, z], [-x, -z]]; return p.map(([u, v]) => [u, y, v]); };
    const rows = (near ? half : level === 1 ? [half[0], half[2], half[3], half[5], half[6]] : [half[0], half[3], half[6]]).map(ring);
    for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k < rows[0].length; k++) { const j = (k + 1) % rows[0].length; const [p, q] = [rows[i][k], rows[i][j]]; quadN(m, p, q, rows[i + 1][j], rows[i + 1][k], [p[0] + q[0], 0, (p[2] + q[2]) * 2], i === rows.length - 2 ? c.iron(1.1) : iron); }
    // The heel, stepped down underneath, and the horn.
    wedge(m, 2, [[-0.12, 1.16], [-0.12, 1.29], [-0.396, 1.29], [-0.396, 1.235]], -0.077, 0.077, near ? 0.006 : 0.001, iron);
    block(m, [-0.4, 1.286, -0.08], [0.172, H - 0.001, 0.08], near ? 0.005 : 0, steel, { skip: ['ny'] });
    const hs = near ? 10 : 6;
    const horn = [[0.165, 0.062, 1.225], [0.24, 0.054, 1.232], [0.33, 0.036, 1.248], [0.4, 0.018, 1.262], [0.434, 0.004, 1.27]].filter((_, i) => near || i % 2 === 0);
    skin(m, horn.map(([x, w, y]) => Array.from({ length: hs }, (_, k) => { const a = (k / hs) * Math.PI * 2; return [x, y + Math.sin(a) * w, -Math.cos(a) * w]; })).reverse(), c.steel(0.95), { wrap: true });
    if (level === 2) return;
    if (near) { quadN(m, [-0.32, H, -0.018], [-0.284, H, -0.018], [-0.284, H, 0.018], [-0.32, H, 0.018], [0, 1, 0], c.black); }
    // A hammer and tongs left on the planks.
    block(m, [0.5, 0.95, 0.15], [0.555, 1.005, 0.29], near ? 0.01 : 0, steel);
    rod(m, [0.22, 0.965, 0.235], [0.56, 0.977, 0.215], 0.013, near ? 6 : 4, c.plank(0.1, 1.2));
    for (const t of [-1, 1]) tube(m, [[-0.74, 0.962, -0.23 + t * 0.045], [-0.45, 0.962, -0.23 + t * 0.028], [-0.37, 0.964, -0.23 - t * 0.012], [-0.3, 0.964, -0.23 - t * 0.026], [-0.25, 0.964, -0.23 - t * 0.006]], 0.009, 4, iron, { caps: true });
    if (near) block(m, [-0.26, 0.95, 0.24], [-0.02, 0.982, 0.272], 0.006, c.iron(1.3)); // a bar still to be forged
    // The vice at -x: a fixed jaw on the bench's end, one that moves, a screw with its bar.
    block(m, [-0.862, 0.61, -0.07], [-0.835, 1.0, 0.07], near ? 0.006 : 0, iron);
    block(m, [-X, 0.9, -0.075], [-0.8, 1.016, 0.075], near ? 0.01 : 0, c.iron(1.15));
    block(m, [-0.79, 0.94, -0.075], [-0.74, 1.016, 0.075], near ? 0.01 : 0, c.iron(1.15));
    rod(m, [-X + 0.002, 0.8, 0], [-0.7, 0.8, 0], 0.024, near ? 8 : 5, steel);
    rod(m, [-X + 0.016, 0.66, 0.05], [-X + 0.016, 0.93, -0.05], 0.009, near ? 6 : 4, steel);
    // A horseshoe on a hook at +x.
    block(m, [0.835, 0.86, -0.03], [X, 0.905, 0.03], near ? 0.006 : 0, iron);
    const shoe = Array.from({ length: near ? 9 : 6 }, (_, i) => { const t = -0.35 + ((Math.PI + 0.7) * i) / ((near ? 9 : 6) - 1); return [X - 0.011, 0.745 + Math.sin(t) * 0.1, Math.cos(t) * 0.072]; });
    tube(m, shoe, 0.0105, 4, steel, { caps: true, up: [1, 0, 0] });
    // Hooks along both sides, a hammer and a pair of tongs on them.
    for (const t of [-1, 1]) for (const s of [-1, 1]) {
      const x = s * 0.5;
      block(m, [x - 0.055, 0.86, t > 0 ? 0.425 : -0.45], [x + 0.055, 0.93, t > 0 ? 0.45 : -0.425], near ? 0.006 : 0, black);
      tube(m, [[x, 0.9, t * 0.44], [x, 0.9, t * (Z - 0.03)], [x, 0.925, t * (Z - 0.012)], [x, 0.975, t * (Z - 0.011)]].slice(0, near ? 4 : 3), 0.011, 4, iron, { caps: true });
      if (s === t) { // a hammer, head up
        block(m, [x - 0.06, 0.915, t > 0 ? 0.465 : -0.515], [x + 0.06, 0.965, t > 0 ? 0.515 : -0.465], near ? 0.01 : 0, steel);
        rod(m, [x, 0.715, t * 0.482], [x, 0.93, t * 0.49], 0.013, near ? 6 : 4, c.plank(0.15, 1.15));
      } else for (const q of [-1, 1]) tube(m, [[x + q * 0.012, 0.955, t * 0.5], [x + q * 0.04, 0.925, t * 0.5], [x - q * 0.008, 0.88, t * 0.498], [x - q * 0.045, 0.71, t * 0.49]], 0.009, 4, iron, { caps: true });
    }
    if (near) for (const s of [-1, 1]) for (const t of [-1, 1]) turned(m, 'x', [0, 0.285, t * 0.38], s > 0 ? [[0.02, 0.7], [0.012, 0.718], [0, 0.722]] : [[0, -0.722], [0.012, -0.718], [0.02, -0.7]], 6, iron);
  });
  return done(m, size, g, level);
}

// ---------------------------------------------------------------- the jerrycan

/** A pressed steel can for fuel, its spout towards +x: two shells welded round their middle, a field with a cross pressed into each side, three grips, a cap on a lever. `look`: `paint`, `iron`, `steel`. */
export function jerrycanMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const [X, H, Z] = [size[0] / 2 - 0.0035, size[1], size[2] / 2];
  const near = level === 0;
  const red = (k = 1) => { const f = c.paint(k); return (p) => scale3(f(p), 1 / groundShade(p[1], 0.7, 0.62) * groundShade(p[1], 0.1, 0.8)); };
  const T = 0.386;
  const corner = (cx, cy, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
  const q = [4, 2, 1][level];
  const R = 0.036;
  const P2 = Math.PI / 2;
  // The outline seen from the side, counter-clockwise: the spout's shoulder falls away at +x.
  const outline = [...corner(X - R, R, R, -P2, 0, q), ...corner(X - 0.03, 0.31, 0.03, 0, 1.15, Math.max(1, q - 1)), ...(level < 2 ? [[0.085, T - 0.004]] : []), [0.06, T], ...corner(-X + R, T - R, R, P2, Math.PI, q), ...corner(-X + R, R, R, Math.PI, Math.PI + P2, q)];
  const N = outline.length;
  const ring = (o, z) => o.map(([x, y]) => [x, y, z]);
  const inner = drawnIn(outline, 0.012);
  const zs = near ? [[drawnIn(outline, 0.004), 0.0932], [outline, 0.083], [outline, 0.0]] : [[outline, 0.083], [outline, 0]];
  const paint = red();
  const strip = (a, b, colour) => { for (let i = 0; i < N; i++) { const j = (i + 1) % N; quadN(m, a[i], a[j], b[j], b[i], [a[j][1] - a[i][1], a[i][0] - a[j][0], 0], colour); } };
  for (const s of [-1, 1]) {
    const F = s * Z;
    const rows = [ring(inner, F), ...zs.map(([o, z]) => ring(o, s * z))];
    const worn = red(1.16);
    skin(m, s > 0 ? rows : [...rows].reverse(), (p, n, band) => (near && band === (s > 0 ? 0 : rows.length - 2) ? worn : paint)(p), { wrap: true });
    // The side: a flat rim, a field pressed in, a cross and a boss left standing in it.
    if (level === 2) { sheet(m, ring(inner, F), [0, 0, s], paint); continue; }
    const field = [[-0.128, 0.048], [0.128, 0.048], [0.128, 0.262], [0.086, 0.318], [-0.128, 0.318]];
    const deep = 0.012;
    const low = drawnIn(field, 0.011);
    // The rim between the outline and the field: fans from the field's corners.
    const near2 = (p) => field.reduce((b, f, i) => (Math.hypot(f[0] - p[0], f[1] - p[1]) < Math.hypot(field[b][0] - p[0], field[b][1] - p[1]) ? i : b), 0);
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      const [a, b] = [near2(inner[i]), near2(inner[j])];
      const v = (o) => [...o, F];
      triN(m, v(inner[i]), v(inner[j]), v(field[a]), [0, 0, s], paint);
      if (a !== b) triN(m, v(inner[j]), v(field[b]), v(field[a]), [0, 0, s], paint);
    }
    for (let i = 0; i < field.length; i++) { const j = (i + 1) % field.length; const mid = [(field[i][0] + field[j][0]) / 2, (field[i][1] + field[j][1]) / 2]; quadN(m, [...field[i], F], [...field[j], F], [...low[j], F - s * deep], [...low[i], F - s * deep], [-mid[0], 0.18 - mid[1], s * 0.05], red(mid[1] > 0.25 ? 0.72 : mid[1] < 0.1 ? 1.2 : 0.92)); }
    sheet(m, low.map((p) => [...p, F - s * deep]), [0, 0, s], red(0.94));
    const [cx, cy] = [-0.006, 0.18];
    for (const [ex, ey] of [[-0.104, 0.072], [0.104, 0.072], [0.076, 0.282], [-0.104, 0.292]]) {
      const L = Math.hypot(ex - cx, ey - cy);
      const [u, v] = [(ex - cx) / L, (ey - cy) / L];
      const P = (t, w, o) => [cx + u * t - v * w, cy + v * t + u * w, F - s * (deep - o)];
      const [t0, t1, w, h] = [0.028, L, 0.017, 0.0108];
      quadN(m, P(t0, -w * 0.45, h), P(t1 - 0.014, -w * 0.45, h), P(t1 - 0.014, w * 0.45, h), P(t0, w * 0.45, h), [0, 0, s], red(1.1));
      for (const k of [-1, 1]) quadN(m, P(t0, k * w, 0), P(t1, k * w, 0), P(t1 - 0.014, k * w * 0.45, h), P(t0, k * w * 0.45, h), [-v * k, u * k, s * 0.6], red(u * k > 0 ? 1.12 : 0.78));
      quadN(m, P(t1, -w, 0), P(t1, w, 0), P(t1 - 0.014, w * 0.45, h), P(t1 - 0.014, -w * 0.45, h), [u, v, s * 0.6], red(0.95));
    }
    turned(m, 'z', [cx, cy, F - s * deep], s > 0 ? [[0.044, 0], [0.036, 0.0108], [0, 0.0108]] : [[0, -0.0108], [0.036, -0.0108], [0.044, 0]], near ? 12 : 8, red(1.08));
  }
  // The weld round the middle.
  if (level < 2) { const o = drawnIn(outline, -0.0035).map(([x, y]) => [x, Math.max(0, y)]); for (const s of [-1, 1]) strip(ring(outline, s * 0.006), ring(o, s * 0.002), red(0.8)); strip(ring(o, -0.002), ring(o, 0.002), red(1.15)); }
  // Three grips on two feet.
  const gx = [-0.168, 0.066];
  for (const z of level === 2 ? [-0.078, 0.078] : [-0.08, 0, 0.08]) {
    const path = [[gx[0], T - 0.012, z], [gx[0] + 0.001, H - 0.032, z], [gx[0] + 0.018, H - 0.016, z], [gx[1] - 0.04, H - 0.016, z], [gx[1] - 0.012, H - 0.03, z], [gx[1] + 0.012, T - 0.008, z]];
    tube(m, near ? path : [path[0], path[2], path[3], path[5]], near ? 0.015 : 0.016, [6, 5, 4][level], red(1.05));
  }
  // The spout and its cap, leaning out over the shoulder; the lever that holds it shut.
  const tilt = 0.42;
  const base = [0.142, 0.352, 0];
  const up = [Math.sin(tilt), Math.cos(tilt), 0];
  const side = [Math.cos(tilt), -Math.sin(tilt), 0];
  const at = (r, h, a) => [0, 1, 2].map((k) => base[k] + up[k] * h + (side[k] * Math.cos(a) + (k === 2 ? 1 : 0) * Math.sin(a)) * r);
  const seg = [12, 8, 6][level];
  const shell = (rows, colour) => { for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k < seg; k++) { const [a, b] = [(k / seg) * Math.PI * 2, ((k + 1) / seg) * Math.PI * 2]; const [p, w] = [rows[i], rows[i + 1]]; const mid = at(1, 0, (a + b) / 2).map((v, j) => v - base[j]); const want = mid.map((v, j) => v * (w[1] - p[1] + 1e-4) + up[j] * (p[0] - w[0])); if (w[0] < 1e-6) triN(m, at(p[0], p[1], a), at(p[0], p[1], b), at(0, w[1], 0), up, colour); else quadN(m, at(p[0], p[1], a), at(p[0], p[1], b), at(w[0], w[1], b), at(w[0], w[1], a), want, colour); } };
  shell([[0.032, -0.02], [0.032, 0.012]], red(0.85));
  shell(near ? [[0.036, 0.01], [0.042, 0.014], [0.042, 0.038], [0.036, 0.045], [0, 0.045]] : [[0.042, 0.01], [0.042, 0.043], [0, 0.043]], c.iron(0.8));
  if (level < 2) {
    for (const s of [-1, 1]) tube(m, [[0.088, 0.374, s * 0.05], at(0.047, 0.026, s * 1.75), at(0.042, 0.05, s * 0.9)], 0.0042, 4, c.steel(1), { caps: true });
    tube(m, [at(0.042, 0.05, -0.9), at(0.05, 0.05, 0), at(0.042, 0.05, 0.9)], 0.0042, 4, c.steel(1));
    rod(m, [0.088, 0.374, -0.056], [0.088, 0.374, 0.056], 0.006, 5, c.steel(1));
  }
  return done(m, size, g, level);
}

// ---------------------------------------------------------------- the village well

/**
 * A village well: a flagged foot, two courses of cut stone and a coping round dark water, two oak posts with a windlass and its rope, a roof of round
 * clay tiles on rafters, a bucket on the ground. The crank is at -x. `look`: `stone`, `shade` (its joints), `moss`, `wood`, `dark`, `clay`, `ember` (tiles burnt darker), `iron`, `rope`, `water`.
 */
export function tiledWellMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const r = rng(seed);
  const nz = noise3(seed + 7);
  const near = level === 0;
  const [stone, shade, moss, clay, ember, rope] = ['stone', 'shade', 'moss', 'clay', 'ember', 'rope'].map((k) => hex(look[k]));
  const C = [0.215, 0.0]; // The shaft's middle.
  const damp = (p) => clamp01(0.75 - p[1] * 1.1 + 0.8 * nz(p[0] * 3, p[1] * 3, p[2] * 3));
  const rock = (k) => (p) => scale3(mix3(mix3(stone, shade, clamp01(0.25 + 0.35 * nz(p[0] * 6, p[1] * 6, p[2] * 6))), moss, damp(p) * 0.5), k * groundShade(p[1], 0.35, 0.62));
  /** A cut stone of the ring: an arc from a0 to a1, r0 to r1, its outer face drawn in at the edges by `e`. */
  const voussoir = (r0, r1, a0, a1, y0, y1, e, k, { squash = 1.05, top = true, foot = false, seg = near ? 2 : 1 } = {}) => {
    const P = (rr, a, y) => [C[0] + Math.cos(a) * rr, y, C[1] + Math.sin(a) * rr * squash];
    const da = e / r1;
    const col = rock(k);
    const out = (a) => [Math.cos(a), 0, Math.sin(a)];
    for (let i = 0; i < seg; i++) {
      const [a, b] = [a0 + ((a1 - a0) * i) / seg, a0 + ((a1 - a0) * (i + 1)) / seg];
      const [ia, ib] = [i === 0 ? a + da : a, i === seg - 1 ? b - da : b];
      const mid = (a + b) / 2;
      quadN(m, P(r1, ia, y0 && y0 + e), P(r1, ib, y0 && y0 + e), P(r1, ib, y1 - e), P(r1, ia, y1 - e), out(mid), col);
      if (near) quadN(m, P(r1, ia, y1 - e), P(r1, ib, y1 - e), P(r1 - e, b, y1), P(r1 - e, a, y1), [out(mid)[0], 1, out(mid)[2]], rock(k * 1.18));
      if (near && y0 > 0) quadN(m, P(r1, ia, y0 + e), P(r1, ib, y0 + e), P(r1 - e, b, y0), P(r1 - e, a, y0), [out(mid)[0], -1, out(mid)[2]], rock(k * 0.75));
      if (top) quadN(m, P(r1 - e, a, y1), P(r1 - e, b, y1), P(r0, b, y1), P(r0, a, y1), [0, 1, 0], rock(k * 1.06));
      if (foot) quadN(m, P(r1 - e, a, y0), P(r1 - e, b, y0), P(r0, b, y0), P(r0, a, y0), [0, -1, 0], rock(k * 0.6));
      if (foot) quadN(m, P(r0, a, y0), P(r0, b, y0), P(r0, b, y1), P(r0, a, y1), out(mid + Math.PI), rock(k * 0.6));
    }
    if (near) for (const [a, ia, s] of [[a0, a0 + da, -1], [a1, a1 - da, 1]]) { const n = [-Math.sin(a) * s, 0, Math.cos(a) * s]; quadN(m, P(r1 - e, a, y0), P(r1, ia, y0 + e), P(r1, ia, y1 - e), P(r1 - e, a, y1), [n[0] + Math.cos(a) * 0.5, 0, n[2] + Math.sin(a) * 0.5], rock(k * 0.86)); if (foot || r0 > 0.59) quadN(m, P(r0, a, y0), P(r1 - e, a, y0), P(r1 - e, a, y1), P(r0, a, y1), n, rock(k * 0.45)); }
  };
  const full = Math.PI * 2;
  const ringOf = (n, turn, draw) => { const w = Array.from({ length: n }, () => 0.85 + 0.3 * r.next()); const sum = w.reduce((a, b) => a + b); let a = turn; for (const v of w) { const b = a + (v / sum) * full; draw(a, b); a = b; } };
  if (level === 2) {
    const wall = (rr, y0, y1, k, top) => { for (let i = 0; i < 10; i++) { const [a, b] = [(i / 10) * full, ((i + 1) / 10) * full]; const P = (q, t, y) => [C[0] + Math.cos(t) * q, y, C[1] + Math.sin(t) * q * 1.05]; quadN(m, P(rr, a, y0), P(rr, b, y0), P(rr, b, y1), P(rr, a, y1), [Math.cos((a + b) / 2), 0, Math.sin((a + b) / 2)], rock(k)); if (top) quadN(m, P(rr, a, y1), P(rr, b, y1), P(top, b, y1), P(top, a, y1), [0, 1, 0], rock(k)); } };
    wall(0.82, 0, 0.11, 0.9, 0.6); wall(0.7, 0.11, 0.58, 1, 0); wall(0.77, 0.58, 0.78, 1.1, 0.5);
    sheet(m, Array.from({ length: 10 }, (_, i) => [C[0] + Math.cos((i / 10) * full) * 0.51, 0.74, Math.sin((i / 10) * full) * 0.535]), [0, 1, 0], [0.012, 0.016, 0.015]);
  } else {
    const gap = near ? 0.005 : 0;
    ringOf(near ? 10 : 8, 0.2, (a, b) => voussoir(0.6, 0.835 + 0.012 * r.next(), a + gap, b - gap, 0, 0.1 + 0.012 * r.next(), near ? 0.02 : 0.001, 0.84 + 0.2 * r.next()));
    for (const [y0, y1, turn] of [[0.1, 0.335, 0.1], [0.345, 0.575, 0.42]]) ringOf(near ? 9 : 8, turn, (a, b) => voussoir(0.55, 0.69 + 0.018 * r.next(), a + 0.009, b - 0.009, y0, y1, near ? 0.018 : 0.001, 0.74 + 0.46 * r.next(), { top: false }));
    ringOf(near ? 9 : 8, 0.3, (a, b) => voussoir(0.52, 0.762 + 0.012 * r.next(), a + gap, b - gap, 0.57, 0.775 + 0.01 * r.next(), near ? 0.022 : 0.001, 0.88 + 0.36 * r.next(), { foot: true }));
    // What shows in the joints; the shaft, and water in it.
    const seg = near ? 14 : 12;
    const wall = (rr, y0, y1, s, col) => { for (let i = 0; i < seg; i++) { const [a, b] = [(i / seg) * full, ((i + 1) / seg) * full]; const P = (t, y) => [C[0] + Math.cos(t) * rr, y, Math.sin(t) * rr * 1.05]; const h = (a + b) / 2; quadN(m, P(a, y0), P(b, y0), P(b, y1), P(a, y1), [s * Math.cos(h), 0, s * Math.sin(h)], col); } };
    if (near) wall(0.655, 0.57, 0.765, 1, scale3(shade, 0.3));
    wall(near ? 0.672 : 0.615, 0.05, 0.6, 1, (p) => scale3(shade, 0.35 * groundShade(p[1], 0.4, 0.7)));
    wall(0.525, 0.3, 0.6, -1, (p) => scale3(mix3(shade, moss, 0.4), 0.08 + 0.7 * clamp01((p[1] - 0.3) / 0.45)));
    bare(m, () => sheet(m, Array.from({ length: seg }, (_, i) => [C[0] + Math.cos((i / seg) * full) * 0.53, 0.32, Math.sin((i / seg) * full) * 0.555]), [0, 1, 0], hex(look.water)));
  }
  const oak = (k = 1) => { const t = 0.15 + 0.45 * r.next(); return c.plank(t, k); };
  const cut = near ? 0.01 : 0;
  const [pa, pb] = [0.828, -0.465]; // The posts' middles on x.
  bare(m, () => {
    for (const x of [pa, pb]) block(m, [x - 0.07, 0.7, -0.09], [x + 0.07, 2.08, 0.09], cut, oak(), { skip: ['ny'] });
    // The windlass: a drum between the posts, the rope wound on it and down to the water, a crank.
    const S = [10, 6, 5][level];
    const ay = 1.2;
    turned(m, 'x', [0, ay, 0], [[0.05, pb], [0.05, -0.27], [0.112, -0.265], [0.112, 0.63], [0.05, 0.635], [0.05, pa]], S, (p, n, i) => (i === 2 ? c.plank(0.35)(p) : c.iron(0.8)(p)));
    const coil = near ? [0.075, 0.12, 0.12, 0.165, 0.165, 0.21, 0.21, 0.255, 0.255, 0.3] : [0.075, 0.315];
    turned(m, 'x', [0, ay, 0], near ? coil.map((x, i) => [i % 2 ? 0.124 : 0.137, x + (i % 2 ? 0 : 0.012)]).concat([[0.11, 0.32]]) : [[0.11, 0.07], [0.136, 0.08], [0.136, 0.31], [0.11, 0.32]], S, (p, n) => scale3(rope, 0.75 + 0.35 * clamp01(0.5 + n[1] * 0.5)));
    rod(m, [0.19, 0.33, 0.132], [0.19, ay, 0.132], 0.012, near ? 5 : 3, rope, false);
    const X0 = -size[0] / 2;
    for (const [x, s] of [[pa, 1], [pb, -1]]) turned(m, 'x', [0, ay, 0], s > 0 ? [[0.075, x + 0.07], [0.062, x + 0.11], [0, x + 0.115]] : [[0, x - 0.165], [0.062, x - 0.16], [0.075, x - 0.07]], S, c.iron(0.9));
    if (level < 2) { tube(m, [[pb - 0.1, ay, 0], [-0.79, ay, 0], [-0.808, ay - 0.018, 0], [-0.808, 0.948, 0], [-0.826, 0.93, 0], [-0.9, 0.93, 0]], 0.026, near ? 6 : 4, c.iron(1), { caps: true }); turned(m, 'x', [0, 0.93, 0], [[0, X0], [0.034, X0 + 0.006], [0.042, X0 + 0.06], [0.036, -0.87], [0, -0.865]], near ? 8 : 5, oak(1.1)); } else tube(m, [[pb - 0.05, ay, 0], [-0.808, ay - 0.02, 0], [-0.82, 0.93, 0], [X0, 0.93, 0]], 0.03, 3, c.iron(1), { caps: true });
    // Braces, purlins, rafters, the ridge.
    for (const s of [-1, 1]) {
      for (const x of [pa, pb]) {
        if (level < 2) tube(m, [[x, 1.38, s * 0.08], [x, 1.68, s * 0.46]], near ? 0.036 : 0.036, 4, oak(0.9), { flat: true, phase: Math.PI / 4 });
        const o = x > 0 ? 0.09 : -0.095;
        wedge(m, 0, [[s * 0.05, 2.2], [s * 0.735, 1.655], [s * 0.675, 1.555], [s * 0.05, 2.075]], x + o - 0.062, x + o + 0.062, near ? 0.01 : 0.001, oak(1.05));
      }
      if (level < 2) block(m, [pb - 0.05, 1.63, s > 0 ? 0.42 : -0.5], [pa + 0.05, 1.71, s > 0 ? 0.5 : -0.42], cut, oak(0.85));
    }
    block(m, [pb - 0.17, 2.14, -0.07], [pa + 0.17, 2.225, 0.07], cut, oak(1.02));
    for (const [x, s] of [[pa + 0.1, 1], [pb - 0.115, -1]]) wedge(m, 0, [[-0.105, 2.17], [-0.075, 2.3], [0.075, 2.3], [0.105, 2.17], [0.06, 2.03], [-0.06, 2.03]], x - 0.1, x + 0.1, near ? 0.014 : 0.001, oak(1.1 - 0.02 * s));
    // The tiles: rows of round ones, each row lying on the one below it.
    const [x0, x1] = [-0.5, 0.858];
    const len = Math.hypot(0.62, 0.52);
    const [dz, dy] = [0.62 / len, -0.52 / len];
    const rows = near ? 5 : level === 1 ? 2 : 1;
    const cols = near ? 9 : level === 1 ? 6 : 1;
    const w = (x1 - x0) / cols;
    const bow = (x) => -0.03 * (1 - ((x - (x0 + x1) / 2) / ((x1 - x0) / 2)) ** 2); // The ridge sags a little.
    for (const s of [-1, 1]) {
      const at = (x, t, up) => [x, 2.155 + dy * t + dz * up + bow(x), s * (0.05 + dz * t - dy * up)];
      quadN(m, at(x0, 0, -0.025), at(x1, 0, -0.025), at(x1, len - 0.03, -0.025), at(x0, len - 0.03, -0.025), [0, -dz, dy * s], c.plank(0.6, 0.55));
      if (level < 2) quadN(m, at(x0, 0, 0), at(x1, 0, 0), at(x1, len - 0.03, 0), at(x0, len - 0.03, 0), [0, dz, -dy * s], scale3(ember, 0.45));
      for (let i = 0; i < rows; i++) for (let k = 0; k < cols; k++) {
        const [t0, t1] = [(len * i) / rows - (i ? 0.02 : 0), (len * (i + 1)) / rows + (level < 2 ? 0.012 * r.next() : 0)];
        const tone = scale3(mix3(clay, ember, r.next() ** 1.6 * 0.75), 0.86 + 0.26 * r.next());
        const x = x0 + w * k;
        const arc = near ? [[0.02, 0], [0.3, 0.046], [0.7, 0.046], [0.98, 0]] : level === 1 ? [[0.02, 0], [0.5, 0.05], [0.98, 0]] : [[0, 0.03], [1, 0.03]];
        const U = (j) => x + w * arc[j][0];
        const [lo, hi] = [0.004, 0.024];
        for (let j = 0; j + 1 < arc.length; j++) {
          const n = [-(arc[j + 1][1] - arc[j][1]) * 8, dz, -dy * s];
          const kf = 0.82 + 0.3 * ((arc[j][1] + arc[j + 1][1]) / 0.1);
          quadN(m, at(U(j), t0, arc[j][1] + lo), at(U(j + 1), t0, arc[j + 1][1] + lo), at(U(j + 1), t1, arc[j + 1][1] + hi), at(U(j), t1, arc[j][1] + hi), n, (p) => scale3(mix3(tone, moss, 0.22 * clamp01(nz(p[0] * 4, p[1] * 4, p[2] * 4))), kf));
          if (near) quadN(m, at(U(j), t1, arc[j][1] + hi), at(U(j + 1), t1, arc[j + 1][1] + hi), at(U(j + 1), t1, arc[j + 1][1] * 0.45), at(U(j), t1, arc[j][1] * 0.45), [0, dy, dz * s], scale3(tone, 0.55));
        }
      }
    }
    // The bucket on the ground beside it.
    const B = [0.675, 0, 0.725];
    const bs = near ? 10 : 6;
    turned(m, 'y', B, [[0.135, 0.0], [0.165, 0.36]], bs, (p) => c.plank(0.3 + 0.3 * nz(p[0] * 30, 0, p[2] * 30))(p));
    if (level < 2) {
      turned(m, 'y', B, [[0.165, 0.36], [0.145, 0.36], [0.135, 0.12], [0, 0.12]], bs, c.plank(0.7, 0.5));
      if (near) for (const [y, q] of [[0.06, 0.1425], [0.27, 0.16]]) turned(m, 'y', B, [[q - 0.004, y - 0.002], [q + 0.004, y], [q + 0.0065, y + 0.035], [q, y + 0.037]], bs, c.iron(0.9));
      if (near) tube(m, Array.from({ length: 8 }, (_, i) => { const t = (i / 7) * Math.PI; return [B[0] + Math.cos(t) * 0.163, 0.35 + Math.sin(t) * 0.215, B[2] + Math.sin(t) * 0.02]; }), 0.0095, 4, c.iron(1));
    } else sheet(m, round([B[0], 0.36, B[2]], 1, 0.165, 6), [0, 1, 0], c.plank(0.7, 0.6));
  });
  return done(m, size, g, level);
}
