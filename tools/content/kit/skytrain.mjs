// The elevated line (kit-prop type `skytrain`, docs/CONTENT_PIPELINE.md, "Streets and yards"; 2026-12-28): a train that rides
// astride a concrete beam (its cab, a car and its tail), the beam, the open pylon that cradles it and a pier under a road or a deck,
// each the size of the old pack's piece it is to follow. The train looks towards -z, its skirts hang to y = 0, its floor lies on the
// beam's top (0.62 m up). Windows, a line along its roof and the headlamps shine at night (`panes`: kit/lamps.mjs), steadily.
// Vertex colours; no marks, no numbers, no city's name.

import { Mesh, bar, box, clamp01, groundShade, hex, quadN, scale3 } from './geom.mjs';
import { fill, sheet } from './vessel.mjs';
import { paints, turned, turnRound } from './train.mjs';
import { concrete, lit, stack } from './roads.mjs';
import { prism } from './depot.mjs';
import { slab } from './stock.mjs';
import { apart } from './coplanar.mjs';

/** How far a layer stands off what is under it at the middle and the far level (m): the depth buffer tells no less apart from there (kit/coplanar.mjs). */
const APART = [0, 0.0085, 0.033];

const middle = (points) => [0, 1, 2].map((k) => points.reduce((s, p) => s + p[k], 0) / points.length);

/**
 * Rings with the same number of points, one after the other, joined by flat faces that look away from their middle.
 * `colour(ring, side)` gives each face its colour, or null to leave it out; `open`: the last point doesn't join the first.
 */
function loft(m, rings, colour, { open = false } = {}) {
  for (let r = 0; r + 1 < rings.length; r++) {
    const [A, B] = [rings[r], rings[r + 1]];
    const heart = middle([...A, ...B]);
    for (let k = 0; k < A.length - (open ? 1 : 0); k++) {
      const q = (k + 1) % A.length;
      const col = colour(r, k);
      if (!col) continue;
      const at = middle([A[k], A[q], B[q], B[k]]);
      quadN(m, A[k], A[q], B[q], B[k], at.map((v, i) => v - heart[i]), col);
    }
  }
}

/** The body's cross-section at `z`: `X` half its width, `B` its foot, `S` where its wall ends, `T` its top; `n` corners a side. */
function section({ z, X = 1.204, B = 0.62, S = 2.86, T = 3.62 }, n) {
  const half = n === 3 ? [[X - 0.04, B], [X, S], [X - 0.42, T]]
    : n === 4 ? [[X - 0.09, B], [X, B + 0.3], [X, S], [X - 0.4, T]]
      : [[X - 0.09, B], [X, B + 0.3], [X, S], [X - 0.08, S + 0.5 * (T - S)], [X - 0.33, S + 0.86 * (T - S)], [X * 0.42, T]];
  return [...half, ...[...half].reverse().map(([x, y]) => [-x, y])].map(([x, y]) => [x, y, z]);
}

/**
 * The train. `g`: `nose` how its front runs: the body's sections from the last full one on, back to front (none: a car, coupled
 * at both ends), `screen` [the first of them, the last] the windscreen lies between, `doors` where its doors stand (z), `windows`
 * [[from, to], …], `air` [from, to] of the box on its roof, `wing` (the cab's low fairing: [[x, z], …] from its back round to the
 * nose), `turn` (it is drawn front first and stands with it towards +z), `boxes`.
 */
export function skytrainMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const [w, h, d] = size;
  const [W, D] = [w / 2, d / 2];
  const near = level === 0;
  const X = 1.204; // (Its wall; doors and stripe stand up to 4.6 cm out from it.)
  const n = [6, 4, 3][level];
  const glass = hex(look.glass);
  const dark = c.iron(0.55);
  const lamp = hex(look.lamp ?? '#e9f2f4');
  const E = D - 0.05; // Where the body ends; a dark bellows joins it to the next car.
  const nose = level === 2 ? (g.nose ?? []).filter((q) => !q.near) : (g.nose ?? []);
  const cuts = [{ z: E }, ...(nose.length ? nose : [{ z: -E }])];
  const rings = cuts.map((q) => section(q, n));
  const wall = n === 3 ? 0 : 1; // (The faces of the ring: a chamfer below, the wall, the shoulders, the top, and back down.)
  const last = 2 * n - 2;
  const [s0, s1] = (g.screen ?? [-1, -1]).map((z) => cuts.findIndex((q) => q.z === z));
  const body = (k) => (p) => scale3(c.paint(k)(p), 0.86 + 0.14 * clamp01((p[1] - 0.6) / 1.2));
  loft(m, rings, (r, k) => {
    const side = Math.min(k, last - k);
    if (side > wall && r >= s0 && r < s1 && !(near && side === wall + 1)) return glassOf;
    return side <= wall ? body(1) : c.roof(1);
  }, { open: true });
  function glassOf(p) { return scale3(glass, 0.8 + 0.5 * clamp01((p[1] - 1.8) / 1.6)); }
  const front = rings[rings.length - 1];
  sheet(m, rings[0], [0, 0, 1], body(0.95));
  sheet(m, front, [0, 0, -1], nose.length ? c.trim(1) : body(0.95));
  if (level < 2) for (let r = 0; r + 1 < rings.length; r++) { const [A, B] = [rings[r], rings[r + 1]]; quadN(m, A[0], A[A.length - 1], B[B.length - 1], B[0], [0, -1, 0], dark); }
  for (const s of nose.length ? [1] : [-1, 1]) box(m, [-0.62, 0.72, Math.min(s * (E - 0.02), s * D)], [0.62, 2.86, Math.max(s * (E - 0.02), s * D)], dark, [s > 0 ? 'nz' : 'pz']);

  // The skirts that hold it on the beam, and what runs in them.
  for (const s of [-1, 1]) for (const [a, b] of g.skirts ?? [[-D + 0.42, -0.45], [0.45, D - 0.42]]) {
    const o = level === 2 ? [[s * 0.86, 0], [s * 1.12, 0], [s * 1.12, 0.66], [s * 0.86, 0.66]] : [[s * 0.86, 0], [s * 1.02, 0], [s * 1.12, 0.14], [s * 1.12, 0.66], [s * 0.86, 0.66]];
    prism(m, 2, o, a, b, c.iron(0.95), { skip: [o.length - 2] });
    if (near) for (const z of [a + (b - a) * 0.28, a + (b - a) * 0.72]) turned(m, 'x', [0, 0.36, z], s > 0 ? [[0.17, 1.1], [0.17, 1.132], [0.06, 1.132], [0.06, 1.14], [0, 1.14]] : [[0, -1.14], [0.06, -1.14], [0.06, -1.132], [0.17, -1.132], [0.17, -1.1]], 10, c.steel(0.9));
  }
  // On its sides: windows, doors, a stripe, the line of light under the roof.
  const [y0, y1] = [1.6, 2.62];
  const flatTo = nose.length ? cuts[1].z : -E;
  for (const s of [-1, 1]) {
    const on = (a, b, lo, hi, col, opt) => slab(m, [s * X, a], [s * X, b], lo, hi, col, opt);
    const shine = (a, b, lo, hi, o, tone, share) => lit(m, [[s * (X + o), lo, a], [s * (X + o), lo, b], [s * (X + o), hi, b], [s * (X + o), hi, a]], [s, 0, 0], tone, share);
    shine(flatTo + 0.03, E - 0.03, 2.75, near ? 2.79 : 2.8, 0.008, lamp, 1);
    if (!g.wing) on(flatTo + 0.02, E - 0.02, 0.98, 1.2, c.trim(1), { o: near ? 0.022 : 0.046, rim: near ? 'tb01' : '' });
    else on(flatTo + 0.02, E - 0.02, 1.2, 1.32, c.trim(1), { o: 0.022, rim: near ? 'tb' : '' });
    for (const [a, b] of g.windows) {
      if (level < 2) on(a - 0.05, b + 0.05, y0 - 0.05, y1 + 0.05, dark, { o: 0.006 });
      shine(a, b, y0, y1, 0.012, scale3(glass, 1.15), 0.34);
      if (!near) continue;
      for (let q = 1, count = Math.max(1, Math.round((b - a) / 0.7)); q < count; q++) { const z = a + ((b - a) * q) / count; on(z - 0.018, z + 0.018, y0, y1, dark, { o: 0.02, rim: '01', deep: 0.012 }); }
      on(a, b, y1 - 0.24, y1 - 0.215, c.steel(0.8), { o: 0.018 });
    }
    if (level === 2) { for (const z of g.doors) shine(z - 0.48, z + 0.48, y0 - 0.1, y1 - 0.06, 0.012, scale3(glass, 1.15), 0.34); continue; }
    for (const z of g.doors) {
      on(z - 0.66, z + 0.66, 0.96, 2.71, dark, { o: 0.012 });
      for (const [a, b] of [[z - 0.63, z - 0.01], [z + 0.01, z + 0.63]]) {
        on(a, b, 0.99, 2.68, c.paint(1.08), { o: 0.029 });
        shine(a + 0.12, b - 0.12, y0 - 0.1, y1 - 0.06, 0.035, scale3(glass, 1.15), 0.34);
        if (near) on(a, b, 0.99, 1.2, c.trim(0.92), { o: 0.036 });
      }
      if (near) on(z - 0.7, z + 0.7, 2.68, 2.74, c.steel(0.95), { o: 0.046, rim: 'tb01' });
    }
  }
  // The box of cooling fans on its roof.
  const [a0, a1] = g.air;
  const [zm, half] = [(a0 + a1) / 2, (a1 - a0) / 2];
  const cap = (rows, colour) => loft(m, rows.map(([x, y, z]) => [[-x, y, zm - z], [x, y, zm - z], [x, y, zm + z], [-x, y, zm + z]]), () => colour);
  const top = near ? h - 0.01 : h; // (Up close the fans lie on it.)
  const rows = level === 2 ? [[0.54, 3.55, half], [0.54, top, half]] : [[0.56, 3.55, half], [0.56, h - 0.12, half], [0.46, top, half - 0.1]];
  cap(rows, c.roof(1.12));
  const [tx, , tz] = rows[rows.length - 1];
  sheet(m, [[-tx, top, zm - tz], [tx, top, zm - tz], [tx, top, zm + tz], [-tx, top, zm + tz]], [0, 1, 0], c.roof(1.15));
  if (near) {
    for (const q of [-0.5, 0.5]) turned(m, 'y', [0, 0, zm + q * half], [[0.27, top - 0.004], [0.27, h], [0, h]], 12, dark);
    for (const s of [-1, 1]) for (let q = 0; q < 3; q++) slab(m, [s * 0.56, zm - half + 0.15], [s * 0.56, zm + half - 0.15], 3.66 + q * 0.065, 3.695 + q * 0.065, dark, { o: 0.006 });
  }
  // Its face.
  if (nose.length) {
    const tip = cuts[cuts.length - 1];
    const z = tip.z;
    if (g.wing) {
      const [lo, hi] = [0.74, 1.08];
      for (const s of [-1, 1]) for (let k = 0; k + 1 < g.wing.length; k++) {
        const [[ax, az], [bx, bz]] = [g.wing[k], g.wing[k + 1]];
        const [A, B] = [[s * ax, az], [s * bx, bz]];
        const out = [s * (az - bz), 0, bx - ax].map((v) => v);
        quadN(m, [A[0], lo, az], [B[0], lo, bz], [B[0], hi, bz], [A[0], hi, az], [out[0], 0, out[2] || -0.001], c.trim(1));
        for (const [y, up] of [[hi, 1], [lo, -1]]) quadN(m, [A[0], y, az], [B[0], y, bz], [s * 0.7, y, bz], [s * 0.7, y, az], [0, up, 0], c.trim(up > 0 ? 1.06 : 0.8));
        if (level < 2 && k === 1) lit(m, [[A[0] + s * 0.006, 0.89, az - 0.04], [B[0] + s * 0.006, 0.89, bz + 0.04], [B[0] + s * 0.006, 0.93, bz + 0.04], [A[0] + s * 0.006, 0.93, az - 0.04]], [s, 0, 0], lamp, 1);
      }
      const end = g.wing[g.wing.length - 1];
      quadN(m, [-end[0], lo, end[1]], [end[0], lo, end[1]], [end[0], hi, end[1]], [-end[0], hi, end[1]], [0, 0, -1], c.trim(1));
      for (const [y, up] of [[hi, 1], [lo, -1]]) quadN(m, [-0.7, y, end[1]], [0.7, y, end[1]], [0.7, y, end[1] + 0.5], [-0.7, y, end[1] + 0.5], [0, up, 0], c.trim(up > 0 ? 1.06 : 0.8));
      for (const s of [-1, 1]) lit(m, [[s * 0.3, 0.84, end[1] - 0.006], [s * (end[0] - 0.06), 0.84, end[1] - 0.006], [s * (end[0] - 0.06), 0.98, end[1] - 0.006], [s * 0.3, 0.98, end[1] - 0.006]], [0, 0, -1], lamp, 1);
    } else {
      box(m, [-tip.X + 0.02, 0.7, -D], [tip.X - 0.02, 0.98, z], c.trim(0.95), ['pz']);
      for (const s of [-1, 1]) {
        lit(m, [[s * 0.62, 1.2, z - 0.006], [s * (tip.X - 0.12), 1.2, z - 0.006], [s * (tip.X - 0.12), 1.34, z - 0.006], [s * 0.62, 1.34, z - 0.006]], [0, 0, -1], lamp, 1);
        if (level < 2) sheet(m, [[s * 0.62, 1.4, z - 0.006], [s * (tip.X - 0.12), 1.4, z - 0.006], [s * (tip.X - 0.12), 1.47, z - 0.006], [s * 0.62, 1.47, z - 0.006]], [0, 0, -1], hex(look.tail ?? '#8a1f1a'));
      }
    }
  }
  return Object.assign(fill(apart(g.turn ? turnRound(m) : m, APART[level]), size), { boxes: g.boxes });
}

/** The beam the train rides on, along z: a cast girder with a waist, a rail for its current in each side. `g`: `boxes`. */
export function guidewayMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const cast = concrete(seed, look.base);
  const [W, top, D] = [size[0] / 2, size[1], size[2] / 2];
  const near = level === 0;
  const h = level === 2 ? top : top - 0.006; // (The strips its tyres run on lie on the cast.)
  const round = (half) => [...half, ...[...half].reverse().map(([x, y]) => [-x, y])];
  if (level === 2) { prism(m, 2, round([[W, 0], [W, h]]), -D, D, cast()); return Object.assign(fill(apart(m, APART[level]), size), { boxes: g.boxes }); }
  // Foot, waist and head, each closed for itself: the slopes run on 3 cm into the waist, so the sun finds no way in where they meet.
  const [foot, head] = [[[W, 0], [W, 0.2], [W - 0.19, 0.31]], [[W - 0.19, h - 0.33], [W, h - 0.22], [W, h - (near ? 0.03 : 0)], ...(near ? [[W - 0.03, h]] : [])]];
  prism(m, 2, round([...foot, [W - 0.225, 0.33]]), -D, D, cast(), { ends: false });
  prism(m, 2, round([[W - 0.19, 0.28], [W - 0.19, h - 0.3]]), -D, D, cast(), { ends: false, skip: [1, 3] });
  prism(m, 2, round([[W - 0.225, h - 0.35], ...head]), -D, D, cast(), { ends: false });
  for (const s of [-1, 1]) for (const part of [foot, [[W - 0.19, 0.31], [W - 0.19, h - 0.33]], head]) sheet(m, round(part).map(([x, y]) => [x, y, s * D]), [0, 0, s], cast());
  for (const s of [-1, 1]) {
    // Where its tyres run, and the rail it takes its current from.
    box(m, [Math.min(s * 0.34, s * 0.66), h - 0.01, -D + 0.01], [Math.max(s * 0.34, s * 0.66), top, D - 0.01], cast(0.72), ['ny']);
    box(m, [Math.min(s * (W - 0.14), s * (W - 0.08)), 0.46, -D + 0.01], [Math.max(s * (W - 0.14), s * (W - 0.08)), 0.56, D - 0.01], c.steel(1), [s > 0 ? 'nx' : 'px']);
    if (near) for (let q = 0; q < 6; q++) { const z = -D + 0.6 + q * ((2 * D - 1.2) / 5); box(m, [Math.min(s * (W - 0.2), s * (W - 0.13)), 0.42, z - 0.05], [Math.max(s * (W - 0.2), s * (W - 0.13)), 0.6, z + 0.05], c.trim(1), [s > 0 ? 'nx' : 'px']); }
  }
  return Object.assign(fill(apart(m, APART[level]), size), { boxes: g.boxes });
}

/** The pylon: four posts on sockets, two rings, the upper one the cradle the beam lies in, braces between them. `g`: `at` the posts' places, `post`, `foot`, `rings` [[from, to], …], `boxes`. */
export function skypylonMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const cast = concrete(seed, look.base);
  const near = level === 0;
  const h = size[1];
  const [a, p] = [g.at, g.post];
  for (const x of [-a, a]) for (const z of [-a, a]) {
    stack(m, [x, z], near ? [[g.foot, 0], [g.foot, 0.36], [p + 0.02, 0.5]] : [[g.foot, 0], [g.foot, 0.42], [p, 0.5]].slice(0, level === 2 ? 2 : 3), cast(0.95));
    stack(m, [x, z], near ? [[p, 0.4], [p, h - 0.05], [p - 0.04, h]] : [[p, 0.4], [p, h]], cast());
  }
  const t = p * 0.72;
  for (const [y0, y1] of g.rings) for (const s of [-a, a]) {
    box(m, [-a + p - 0.01, y0, s - t], [a - p + 0.01, y1, s + t], cast(1.04), ['px', 'nx']);
    box(m, [s - t, y0 + 0.02, -a + p - 0.01], [s + t, y1 - 0.02, a - p + 0.01], cast(1.02), ['pz', 'nz']);
  }
  if (level < 2) {
    const [lo, hi] = [g.rings[0][1] + 0.12, g.rings[1][0] - 0.12];
    for (const s of [-1, 1]) for (const [q, o] of [[1, 0.03], [-1, -0.03]]) bar(m, [s * (a + o), lo, -q * (a - p + 0.02)], [s * (a + o), hi, q * (a - p + 0.02)], near ? 0.06 : 0.07, c.steel(0.85));
    // The blocks the beam lies on, and a painted band round each foot.
    for (const s of [-1, 1]) for (const x of [-0.5, 0.5]) box(m, [x - 0.16, g.rings[1][1] - 0.01, s * a - 0.12], [x + 0.16, g.rings[1][1] + 0.06, s * a + 0.12], c.iron(0.8), ['ny']);
    for (const x of [-a, a]) for (const z of [-a, a]) { const o = 0.006; stackBand(m, x, z, p + o, 0.72, 1.0, c.trim(1)); }
  }
  return Object.assign(fill(apart(m, APART[level]), size), { boxes: g.boxes });
}
/** A band of paint round a square post. */
function stackBand(m, x, z, o, y0, y1, colour) {
  for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) quadN(m, [x + a * o - b * o, y0, z + b * o - a * o], [x + a * o + b * o, y0, z + b * o + a * o], [x + a * o + b * o, y1, z + b * o + a * o], [x + a * o - b * o, y1, z + b * o - a * o], [a, 0, b], colour);
}

/** The pier: an eight-cornered shaft on a stepped foot that widens into its head. `g`: `rows` [[half its width, height, how much its corners are cut], …] from the foot up (`slab` the last of the slab under it, `shaft` the first and the last of the shaft), `joints`, `band`, `boxes`. */
export function skypierMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const cast = concrete(seed, look.base);
  const rows = level === 2 ? g.rows.filter((r) => !r[3]) : g.rows;
  const ring = ([a, y, k]) => (level === 2 ? [[a, -a], [a, a], [-a, a], [-a, -a]] : [[a - k, -a], [a, -a + k], [a, a - k], [a - k, a], [-a + k, a], [-a, a - k], [-a, -a + k], [-a + k, -a]]).map(([x, z]) => [x, y, z]);
  const face = (r, k) => cast(level < 2 && k % 2 ? 1 : 1.02);
  // The foot and the head run on 7 cm into the shaft, so the sun finds no way in where they meet.
  const [a0, y0, k0] = g.rows[g.shaft[0]];
  const y1 = g.rows[g.shaft[1]][1];
  // (The slab under the foot's slope is a part of its own as well: up close its top edge is cut.)
  const [slab0, slope0] = [g.rows.slice(0, g.slab + 1), g.rows[g.slab]];
  if (level < 2) loft(m, [...slab0, [slope0[0] - 0.1, slope0[1] + 0.05, slope0[2]]].map(ring), face);
  const out = ((slope0[0] - a0) * 0.08) / (y0 - slope0[1]);
  loft(m, (level < 2 ? [[slope0[0] + out, slope0[1] - 0.08, slope0[2]], g.rows[g.shaft[0]]] : rows.filter((r) => r[1] <= y0)).concat([[a0 - 0.03, y0 + 0.07, k0]]).map(ring), face);
  loft(m, [[a0, y0 - 0.06, k0], [a0, y1 + 0.06, k0]].map(ring), face);
  loft(m, [[a0 - 0.03, y1 - 0.07, k0], ...rows.filter((r) => r[1] >= y1)].map(ring), face);
  sheet(m, ring(rows[rows.length - 1]), [0, 1, 0], cast(1.02));
  if (level < 2) {
    const [a, , k] = g.rows[g.shaft[0]];
    const sides = [[[a, -a + k], [a, a - k]], [[a - k, a], [-a + k, a]], [[-a, a - k], [-a, -a + k]], [[-a + k, -a], [a - k, -a]]];
    for (const [p, q] of sides) {
      if (level === 0) for (const y of g.joints) slab(m, p, q, y, y + 0.035, cast(0.66), { o: 0.004 });
      slab(m, p, q, g.band[0], g.band[1], c.trim(1), { o: 0.006 });
    }
  }
  return Object.assign(fill(apart(m, APART[level]), size), { boxes: g.boxes });
}
