// Metalwork of plant rooms and factories (KIT-REFRESH, docs/coordination/2026-12-29-kit-refresh.md): the parts the pipes and machines share (flanges'
// nuts, louvres, dials, hazard bands, cast casings), and the big pipes themselves: a valve (`valve`), a pipe end standing in the floor (`pipestub`), a
// junction (`pipejunction`), a length of glass pipe (`glasspipe`). Each fills its bounds, [-w/2, w/2] × [0, h] × [-d/2, d/2], and keeps the solid of its
// first version (m.boxes): a pipe is open through its bore.
//
// Nothing here glows, blinks or moves: water, screens and dials are paint (CLAUDE.md, "Accessibility").

import { cross, norm } from '../env/mesh.mjs';
import { rng } from '../env/rng.mjs';
import { around } from './boxes.mjs';
import { apart, layerStep } from './coplanar.mjs';
import { Mesh, box, clamp01, groundShade, hex, mix3, quadN, scale3 } from './geom.mjs';
import { spun } from './house.mjs';
import { slab } from './roomseats.mjs';
import { fill, sheet, skin, tube } from './vessel.mjs';

const TAU = Math.PI * 2;
export const lerp = (p, q, t) => p + (q - p) * t;
export const DARK = '#17191b';
/** Flat paint: lighter on top, darker underneath, towards the ground and on the sides that face ±z. */
export const tone = (c, grime = 0.25, k = 1) => (p, n = [0, 0, 0]) => scale3(c, k * groundShade(p[1], 0.3, 1 - grime * 0.5) * (n[1] > 0.5 ? 1.07 : n[1] < -0.5 ? 0.62 : Math.abs(n[2]) > 0.5 ? 0.86 : 1));
/** Round and cast parts: lit from above, darker below and towards the ground. */
export const round = (c, grime = 0.25, k = 1) => (p, n = [0, 0, 0]) => scale3(c, k * (0.86 + 0.2 * n[1]) * groundShade(p[1], 0.3, 1 - grime * 0.5));

// ---------------------------------------------------------------- shared parts

/** Points of a plane for `fielded`, `framed` and the parts below: (across, up, how far out of it). `s`: which way it faces. */
export const faceZ = (z, s) => (u, v, o) => [u, v, z + s * o];
export const faceX = (x, s) => (u, v, o) => [x + s * o, v, u];
export const faceY = (y) => (u, v, o) => [u, y + o, v];
const outOf = (place) => { const [a, b] = [place(0, 0, 0), place(0, 0, 1)]; return [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; };
/** Paint on a plane, `o` proud of it. */
export const patch = (m, place, u0, v0, u1, v1, colour, o = 0.002) => quadN(m, place(u0, v0, o), place(u1, v0, o), place(u1, v1, o), place(u0, v1, o), outOf(place), colour);

/** A nut on its bolt at `at`, standing along `dir`. */
export const nut = (m, at, dir, r, t, colour) => spun(m, at, dir, [[r, 0], [r, t * 0.85], [0, t]], 6, colour, { hard: [1] });

/** `n` nuts in a ring of radius `R` round `o`, across `dir`; `keep(p)`: which of them are there. */
export function nuts(m, o, dir, R, n, colour, { r = 0.034, t = 0.034, keep = () => true, phase = 0.5 } = {}) {
  const d = norm(dir);
  const u = norm(cross(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], d));
  const v = cross(d, u);
  for (let k = 0; k < n; k++) {
    const a = ((k + phase) / n) * TAU;
    const p = [0, 1, 2].map((i) => o[i] + (u[i] * Math.cos(a) + v[i] * Math.sin(a)) * R);
    if (keep(p)) nut(m, p, d, r, t, colour);
  }
}

/** Louvres in a plane: `n` blades leaning out over a dark opening. */
export function louvres(m, place, [u0, v0, u1, v1], n, colour, { out = 0.02, dark = hex(DARK) } = {}) {
  patch(m, place, u0, v0, u1, v1, dark);
  const p = (v1 - v0) / n;
  const face = outOf(place);
  const [q, w] = [place(0, 0, 0), place(0, 1, 0)];
  const up = [w[0] - q[0], w[1] - q[1], w[2] - q[2]];
  for (let k = 0; k < n; k++) {
    const v = v0 + k * p;
    quadN(m, place(u0, v + p * 0.22, out), place(u1, v + p * 0.22, out), place(u1, v + p * 0.98, 0.004), place(u0, v + p * 0.98, 0.004), face.map((f, i) => f + up[i] * 0.4), colour);
    quadN(m, place(u0, v + p * 0.22, out), place(u1, v + p * 0.22, out), place(u1, v + p * 0.3, 0.004), place(u0, v + p * 0.3, 0.004), up.map((f) => -f), scale3(dark, 1.4));
  }
}

/** Slanting hazard bands of two paints. */
export function hazard(m, place, [u0, v0, u1, v1], n, a, b, o = 0.002) {
  patch(m, place, u0, v0, u1, v1, b, o);
  const lean = v1 - v0;
  const step = (u1 - u0 + lean) / n;
  const at = (u, v) => place(Math.max(u0, Math.min(u1, u)), v, o + 0.0015);
  for (let k = 0; k < n; k++) {
    const u = u0 - lean + k * step + step * 0.25;
    const w = step * 0.5;
    // (Cut at the ends: the corners past an end slide along it.)
    const pts = [];
    const clip = (ua, va, ub, vb) => {
      const t0 = ua < u0 ? (u0 - ua) / (ub - ua || 1) : 0;
      const t1 = ub > u1 ? (u1 - ua) / (ub - ua || 1) : 1;
      if (t0 > 1 || t1 < 0) return null;
      return [[lerp(ua, ub, t0), lerp(va, vb, t0)], [lerp(ua, ub, t1), lerp(va, vb, t1)]];
    };
    const l = clip(u, v0, u + lean, v1);
    const r = clip(u + w, v0, u + w + lean, v1);
    if (l) pts.push(...l);
    if (l && l[1][1] < v1 - 1e-6) { if (r) pts.push(...[...r].reverse()); }
    else if (l && r) { if (r[1][1] < v1 - 1e-6) pts.push([u1, v1]); pts.push(...[...r].reverse()); }
    else if (l && !r) pts.push([u1, v1], [u1, v0]);
    if (!l && r) pts.push([u0, v0], ...(r[0][1] > v0 + 1e-6 ? [] : [[r[0][0], v0]]), r[1], [u0, v1]);
    if (l && l[0][1] > v0 + 1e-6 && r && r[0][1] < v0 + 1e-6) pts.push([u0, v0]);
    const out = pts.filter((p, i) => { const q = pts[(i + 1) % pts.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-5; });
    if (out.length >= 3) sheet(m, out.map(([x, y]) => at(x, y)), outOf(place), a);
  }
}

/** A round dial at `at` facing `dir`: a bezel, a pale face, a still needle. */
export function dial(m, at, dir, r, metal, { sides = 10, needle = 0.7 } = {}) {
  const d = norm(dir);
  const P = spun(m, at, d, [[r, 0], [r * 0.88, r * 0.28]], sides, (p, n) => scale3(metal, 0.9 + 0.15 * n[1]));
  sheet(m, P[1], d, hex('#cdc9bc'));
  const u = norm(cross([0, 1, 0], d));
  const q = (x, y) => [0, 1, 2].map((i) => at[i] + d[i] * r * 0.32 + u[i] * x + (i === 1 ? y : 0));
  const [c, s] = [Math.cos(needle), Math.sin(needle)];
  quadN(m, q(-s * r * 0.06, c * r * 0.06), q(s * r * 0.06, -c * r * 0.06), q(c * r * 0.62, s * r * 0.62), q(c * r * 0.6, s * r * 0.62), d, hex('#7a2a26'));
}

/** A push button or a lamp at `at`, facing `dir`. */
export function button(m, at, dir, r, colour, metal) {
  const P = spun(m, at, dir, [[r * 1.2, 0], [r * 0.85, r * 0.7]], 6, (p, n) => (typeof metal === 'function' ? metal(p, n) : metal));
  sheet(m, P[1], norm(dir), colour);
}

/** The eight corners of a rectangle with its own corners cut `c`, drawn in by `i`, at height `y`: outward for `skin` as its rows go up. */
export const cut = ([x0, z0, x1, z1], y, c, i = 0) => {
  const [a, b, d, e] = [x0 + i, z0 + i, x1 - i, z1 - i];
  return [[a, y, b + c], [a + c, y, b], [d - c, y, b], [d, y, b + c], [d, y, e - c], [d - c, y, e], [a + c, y, e], [a, y, e - c]];
};
/** A casting or a sheet-metal casing: `b` as a collision box is, its upright edges cut `c`, its upper one sloped in by `r`, its foot spread by `foot`. */
export function cast(m, b, c, colour, { r = c, foot = 0, cap = true } = {}) {
  const q = [b[0], b[2], b[3], b[5]];
  const P = [...(foot ? [cut(q, b[1], c), cut(q, b[1] + foot, c), cut(q, b[1] + foot * 1.6, c, foot * 0.5)] : [cut(q, b[1], c)]), cut(q, b[4] - r, c, foot * 0.5), ...(r ? [cut(q, b[4], c, r + foot * 0.5)] : [])];
  // (Every edge of it is an edge: sheet metal, not a cushion.)
  skin(m, P, colour, { wrap: true, seam: () => true, hard: P.map((_, k) => k) });
  if (cap) sheet(m, P[P.length - 1], [0, 1, 0], colour);
}

/** Part of a round wall along x, from the angle `a0` to `a1` (0 is up, turning to +z), smooth round. `inside`: a bore's. */
function curved(m, [x0, x1], yc, zc, r, a0, a1, n, colour, inside = false) {
  const s = inside ? -1 : 1;
  const ids = Array.from({ length: n + 1 }, (_, k) => {
    const a = lerp(a0, a1, k / n);
    const nn = [0, Math.cos(a) * s, Math.sin(a) * s];
    return [x0, x1].map((x) => { const p = [x, yc + Math.cos(a) * r, zc + Math.sin(a) * r]; return m.vertex(p, nn, [0, 0], colour(p, nn)); });
  });
  for (let k = 0; k < n; k++) {
    const [[a, b], [c, d]] = [ids[k], ids[k + 1]];
    if (inside) { m.tri(a, b, c); m.tri(b, d, c); } else { m.tri(a, c, b); m.tri(b, c, d); }
  }
}

/** The same profile from both ends towards the middle: rows [radius, how far in from the end], for a pipe `L` long to each side of its middle. */
const bothEnds = (rows, L) => [...rows.map(([r, t]) => [r, -L + t]), ...[...rows].reverse().map(([r, t]) => [r, L - t])];

// ---------------------------------------------------------------- the valve on a large pipe

/**
 * A valve on a large pipe along x (its axis 12.5 mm towards +z, where the pipes placed against its ends are). Settings `g`: `pipe` (the pipe's outer radius, m), `bore` (its bore's radius), `flange` (how far in from each end the
 * flanges reach), `bolts` (nuts a flange), `spokes` (of the hand wheel). `look`: `pipe`, `flange`, `body` (the valve body), `wheel`, `bolt`, `grime`.
 */
export function valveMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  // The flanges are as wide as the piece is tall, and reach the bounds at +z; the wheel reaches them at −z.
  const R = h / 2;
  const [yc, zc] = [h / 2, Z - R];
  const [rp, rb, t] = [g.pipe ?? 0.64, g.bore ?? 0.5, g.flange ?? 0.16];
  const xf = X - t;
  const grime = look.grime ?? 0.25;
  const r = rng(seed);
  const m = new Mesh();
  const paint = (c, k = 1) => round(scale3(hex(c), 1 + r.jitter(0.03)), grime, k);
  const [pipe, flange, body, wheel, steel] = [paint(look.pipe), paint(look.flange ?? look.pipe, 0.94), paint(look.body ?? look.pipe, 1.05), paint(look.wheel ?? '#a8261e'), paint(look.bolt ?? '#8b9094')];
  const o = [0, yc, zc];
  if (level > 1) {
    spun(m, o, [1, 0, 0], bothEnds([[0, 0], [R, 0], [R, t], [rp, t]], X), 8, (p, n, row) => (row % 6 === 0 ? scale3(hex(look.pipe), 0.35) : row === 3 ? pipe(p, n) : flange(p, n)), { hard: [1, 2, 3, 4, 5, 6] });
    return fill(m, size);
  }
  // Solid: the pipe's walls round its bore (under, over, behind in two steps, in front in three), each flange's four
  // pieces round the bore (its foot, its top, its front, its back), the boss at +z. Open: the bore, end to end.
  m.boxes = [
    [-X, 0.1, -0.35, X, 0.4, 0.35],
    [-X, 1.2, -0.35, X, 1.5, 0.35],
    [-X, 0.2, -0.55, X, 1.4, -0.35],
    [-X, 0.4, -Z, X, 1.2, -0.55],
    [-X, 0.2, 0.35, X, 0.6, 0.55],
    [-X, 1, 0.35, X, 1.3, 0.55],
    [-X, 0.3, 0.45, X, 1.3, 0.65],
    ...[-1, 1].flatMap((s) => {
      const [x0, x1] = s > 0 ? [0.6, X] : [-X, -0.6];
      return [[x0, 0, -0.25, x1, 0.4, 0.35], [x0, 1.3, -0.45, x1, h, 0.55], [x0, 0.14, 0.35, x1, 1.4, 0.75], [x0, 0.15, -0.75, x1, 1.45, -0.35]];
    }),
    [-0.281, 0.576, 0.65, 0.281, 1.024, 0.743],
  ];
  const fine = level === 0;
  const S = fine ? 18 : 10;
  // The pipe's bore, dark inside; one turned outline: flange, its neck, the pipe, the valve's swelling body with a joint round its middle.
  spun(m, o, [1, 0, 0], [[rb, X], [rb, -X]], S, (p) => scale3(hex(look.pipe), 0.16 + (0.1 * Math.abs(p[0])) / X));
  const half = fine ? [[rb, 0], [R - 0.014, 0], [R, 0.014], [R, t], [0.7, t], [rp, t + 0.075], [rp, X - 0.24], [0.69, X - 0.17], [0.69, X - 0.05], [0.712, X - 0.046]] : [[rb, 0], [R, 0], [R, t], [rp, t], [rp, X - 0.22], [0.7, X - 0.15]];
  const rows = bothEnds(half, X);
  const last = rows.length - 2;
  const end = fine ? 4 : 2;
  const swell = fine ? 6 : 4;
  spun(m, o, [1, 0, 0], rows, S, (p, n, row) => { const k = Math.min(row, last - row); return (k <= end ? flange : k >= swell ? body : pipe)(p, n); }, { hard: fine ? [1, 2, 3, 4, 8, 9, 10, 11, last - 3, last - 2, last - 1, last] : [1, 2, 3, last - 2, last - 1, last] });
  for (const s of [-1, 1]) {
    // Its foot: a saddle under each flange.
    slab(m, [s * 0.7 - 0.09, -0.25, s * 0.7 + 0.09, 0.35, 0], [s * 0.7 - 0.07, -0.2, s * 0.7 + 0.07, 0.25, 0.16], scale3(hex('#26282b'), 1), ['py']);
    if (fine) nuts(m, [s * xf, yc, zc], [-s, 0, 0], 0.752, Math.max(4, g.bolts ?? 8), steel);
  }
  // The hand wheel at −z: a round rim, spokes that dip to its hub, a stem out of a bonnet with its collar.
  const [zw, rw] = [-Z + 0.026, 0.37];
  const W = fine ? 12 : 8;
  tube(m, Array.from({ length: W }, (_, k) => [Math.cos((k / W) * TAU) * rw, yc + Math.sin((k / W) * TAU) * rw, zw]), 0.026, fine ? 6 : 3, wheel, { closed: true, up: [0, 0, 1] });
  const spokes = Math.max(1, g.spokes ?? 2) * 2 - (g.spokes === 3 ? 3 : 0);
  for (let k = 0; k < spokes; k++) {
    const a = ((k + 0.25) / spokes) * TAU;
    const at = (q, z) => [Math.cos(a) * q, yc + Math.sin(a) * q, z];
    tube(m, fine ? [at(0.04, zw + 0.03), at(0.2, zw + 0.024), at(0.36, zw)] : [at(0.04, zw + 0.02), at(0.36, zw)], fine ? [0.024, 0.018, 0.02] : 0.02, fine ? 4 : 3, wheel);
  }
  spun(m, [0, yc, zc - rp + 0.04], [0, 0, -1], fine ? [[0.23, 0], [0.23, 0.05], [0.16, 0.06], [0.12, 0.1], [0.07, 0.11], [0.045, 0.12], [0.045, 0.165], [0.06, 0.17], [0.05, 0.2], [0, 0.205]] : [[0.23, 0], [0.16, 0.07], [0.05, 0.1], [0.05, 0.2], [0, 0.2]], fine ? 10 : 6, (p, n, row) => (row < (fine ? 4 : 2) ? body(p, n) : steel(p, n)), { hard: fine ? [1, 2] : [] });
  // The blind boss at +z: a cover on its neck, its nuts.
  spun(m, [0, yc, zc + rp - 0.03], [0, 0, 1], fine ? [[0.2, 0], [0.2, 0.075], [0.225, 0.08], [0.225, 0.11], [0.215, 0.12], [0, 0.12]] : [[0.22, 0], [0.22, 0.12], [0, 0.12]], fine ? 14 : 8, flange, { hard: fine ? [1, 2, 4] : [1] });
  if (fine) nuts(m, [0, yc, zc + rp + 0.088], [0, 0, 1], 0.17, 6, steel, { r: 0.022, t: 0.022 });
  return fill(apart(m, layerStep(size, level)), size);
}

// ---------------------------------------------------------------- the pipe end in the floor

/**
 * The end of a wide pipe standing in the floor, a broad collar round it, closed: solid. Settings `g`: `top` (`grate`, `lid` or `water`), `lugs` (stays under
 * the collar), `band` (a painted band round the collar, m high; 0 none). `look`: `paint`, `collar`, `band`, `cap`, `trim`, `grime`.
 */
export function pipeStubMesh(seed, size, g, look, level) {
  const [w, h] = size;
  const R = w / 2;
  const grime = look.grime ?? 0.3;
  const r = rng(seed);
  const paintC = scale3(hex(look.paint), 1 + r.jitter(0.02));
  const collarC = hex(look.collar ?? look.paint);
  const [body, collar] = [round(paintC, grime), round(collarC, grime * 0.7)];
  const band = round(hex(look.band ?? look.collar ?? look.paint), grime * 0.5);
  const top = g.top ?? 'grate';
  const capC = hex(look.cap ?? (top === 'water' ? '#20383a' : top === 'grate' ? DARK : look.paint));
  const m = new Mesh();
  if (level > 1) {
    const far = Math.max(0, Math.min(0.3, g.band ?? 0.12));
    spun(m, [0, 0, 0], [0, 1, 0], [[0.93, 0], [R, 0.5], ...(far ? [[R, 0.77], [R, 0.77 + far]] : []), [R, h]], 8, (p, n, row) => (row === 2 && far ? band : row > 0 ? collar : body)(p, n), { hard: [1, 2, 3, 4], phase: TAU / 16 });
    sheet(m, Array.from({ length: 8 }, (_, k) => [Math.cos(((k + 0.5) / 8) * TAU) * R, h, Math.sin(((k + 0.5) / 8) * TAU) * R]), [0, 1, 0], scale3(capC, 0.9));
    return fill(m, size);
  }
  // Solid: the pipe and its wider collar, capped, round as they are drawn (boxes.mjs). Open: nothing (the bore is capped).
  m.boxes = [...around(0.95, 0, 0.5, 16), ...around(R, 0.5, h, 16)];
  const fine = level === 0;
  const S = fine ? 16 : 10;
  const [ri, dep] = [R - 0.2, 0.13];
  const yr = h - 0.028;
  const hb = Math.max(0, Math.min(0.3, g.band ?? 0.12));
  // One turned outline: a shoe at the floor, the pipe, the collar of two flanges with a waist between, its mouth.
  const rows = fine
    ? [[0.95, 0], [0.925, 0.07], [0.925, 0.44], [0.945, 0.5], [R, 0.5], [R, 0.66], [1.0, 0.68], ...(hb ? [[1.0, 0.77], [1.0, 0.77 + hb]] : []), [1.0, yr - 0.15], [R, yr - 0.13], [R, yr - 0.015], [R - 0.015, yr], [ri, yr], [ri, h - dep]]
    : [[0.94, 0], [0.94, 0.5], [R, 0.5], ...(hb ? [[R, 0.77], [R, 0.77 + hb]] : []), [R, yr], [ri, yr]];
  const n = rows.length;
  const bandRow = hb ? (fine ? 7 : 3) : -1;
  const P = spun(m, [0, 0, 0], [0, 1, 0], rows, S, (p, q, row) => (fine && row === n - 2 ? scale3(collarC, 0.3 + (0.2 * (p[1] - h + dep)) / dep) : row === bandRow ? band(p, q) : row < (fine ? 3 : 1) ? body(p, q) : collar(p, q)), { hard: fine ? [1, 3, 4, 5, 6, ...(hb ? [7, 8] : []), n - 6, n - 5, n - 4, n - 2] : [1, 2, 3] });
  const y = fine ? h - dep : yr;
  const floor = (c) => sheet(m, P[P.length - 1], [0, 1, 0], c);
  const trim = round(hex(look.trim ?? '#8b9094'), 0.1, 0.9);
  if (!fine) {
    floor(scale3(capC, top === 'grate' ? 1.3 : 0.95));
    return fill(m, size);
  }
  nuts(m, [0, yr, 0], [0, 1, 0], (ri + R) / 2, 8, trim, { r: 0.036, t: 0.028 });
  floor(scale3(capC, top === 'grate' ? 0.8 : 0.95));
  if (top === 'grate') {
    // Bars on edge over the dark, two across them.
    for (let k = 0; k < 7; k++) {
      const t = lerp(-0.72, 0.72, k / 6);
      const half = Math.sqrt((ri - 0.005) ** 2 - t * t);
      box(m, [t - 0.018, y + 0.01, -half], [t + 0.018, y + 0.085, half], trim, ['ny', 'nz', 'pz']);
    }
    for (const t of [-0.35, 0.35]) box(m, [-0.76, y + 0.012, t - 0.016], [0.76, y + 0.07, t + 0.016], scale3(hex(look.trim ?? '#8b9094'), 0.65), ['ny', 'nx', 'px']);
  } else if (top === 'lid') {
    // A dished cover, its rim held by dogs, a lifting handle.
    const lid = round(capC, grime * 0.5, 1.02);
    spun(m, [0, y, 0], [0, 1, 0], [[ri - 0.03, 0], [ri - 0.05, 0.035], [0.5, 0.05], [0.44, 0.075], [0, 0.085]], 14, lid, { hard: [1] });
    for (let k = 0; k < 4; k++) { const a = ((k + 0.5) / 4) * TAU; const [c, s] = [Math.cos(a), Math.sin(a)]; tube(m, [[c * 0.6, y + 0.055, s * 0.6], [c * (ri - 0.015), y + 0.07, s * (ri - 0.015)]], [0.035, 0.03], 4, trim); }
    tube(m, [[-0.17, y + 0.075, 0], [-0.14, y + 0.115, 0], [0.14, y + 0.115, 0], [0.17, y + 0.075, 0]], 0.02, 5, trim);
  } else {
    // Still water: a paler film round the wall, a darker middle (paint; nothing moves).
    spun(m, [0, y + 0.008, 0], [0, 1, 0], [[ri - 0.002, 0], [ri - 0.1, 0.001], [0.3, 0.002], [0, 0.002]], S, (p) => scale3(capC, lerp(0.85, 1.5, clamp01((Math.hypot(p[0], p[2]) - 0.3) / 0.6))));
  }
  // Stays under the collar.
  const nl = Math.max(0, g.lugs ?? 4);
  for (let k = 0; k < nl; k++) {
    const a = ((k + 0.5) / nl) * TAU;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const P = (q, yy, e) => [c * q - s * e, yy, s * q + c * e];
    for (const e of [-0.022, 0.022]) sheet(m, [P(0.91, 0.24, e), P(1.01, 0.498, e), P(0.91, 0.498, e)], [-s * e, 0, c * e], collar);
    quadN(m, P(0.92, 0.24, -0.022), P(0.92, 0.24, 0.022), P(1.01, 0.498, 0.022), P(1.01, 0.498, -0.022), [c, -0.4, s], collar);
  }
  const done = fill(apart(m, layerStep(size, level)), size);
  if (top === 'grate') {
    // From afar the bars and the dark between them are one tone (the lighter levels take their colours from this).
    const far = scale3(capC, 1.3);
    done.farC = Array.from(done.C, (x, i) => { const v = i - (i % 3); return done.P[v + 1] > y - 0.01 && Math.hypot(done.P[v], done.P[v + 2]) < ri - 0.003 ? far[i % 3] : x; });
  }
  return done;
}

// ---------------------------------------------------------------- the junction

/**
 * A pipe along z with a broad collar round its middle and a branch each side, closed. Settings `g`: `bolts` (round the collar), `port` (what closes the
 * branches: `blank` plate, `gauge` or `cap`), `lips` (a lip round each end), `panel` (a service panel on the collar). `look`: `paint`, `collar`, `block` (the
 * branches), `port`, `panel`, `bolt`, `grime`.
 */
export function pipeJunctionMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const [yc, R] = [h / 2, h / 2];
  const [rp, rb, zc] = [0.64, 0.46, 0.2125];
  const grime = look.grime ?? 0.25;
  const r = rng(seed);
  const paintC = scale3(hex(look.paint), 1 + r.jitter(0.03));
  const [body, collar] = [round(paintC, grime), round(scale3(hex(look.collar ?? look.paint), 1 + r.jitter(0.03)), grime, 0.97)];
  const block = round(hex(look.block ?? look.collar ?? look.paint), grime, 0.96);
  const m = new Mesh();
  const o = [0, yc, 0];
  if (level > 1) {
    spun(m, o, [0, 0, 1], bothEnds([[0, 0], [rp, 0], [rp, Z - zc], [R, Z - zc]], Z), 8, (p, n, row) => (row % 6 === 0 ? scale3(paintC, 0.3) : row > 1 && row < 5 ? collar(p, n) : body(p, n)), { hard: [1, 2, 3, 4, 5, 6] });
    for (const s of [-1, 1]) box(m, [s > 0 ? 0.74 : -X, yc - 0.33, -0.2], [s > 0 ? X : -0.74, yc + 0.33, 0.2], block, [s > 0 ? 'nx' : 'px']);
    return fill(m, size);
  }
  // Solid: the pipe as eight walls round its bore (under, over, each side, the four corners); the collar as eight
  // more (under, over, each side with its branch block, the four corners). Open: the bore, end to end; under the
  // pipe each side of the collar.
  m.boxes = [
    [-0.36, yc - rp, -Z, 0.36, yc - rb, Z],
    [-0.36, yc + rb, -Z, 0.36, yc + rp, Z],
    [-rp, yc - 0.33, -Z, -rb, yc + 0.33, Z],
    [rb, yc - 0.33, -Z, rp, yc + 0.33, Z],
    [-0.55, yc - 0.55, -Z, -0.33, yc - 0.33, Z],
    [0.33, yc - 0.55, -Z, 0.55, yc - 0.33, Z],
    [-0.55, yc + 0.33, -Z, -0.33, yc + 0.55, Z],
    [0.33, yc + 0.33, -Z, 0.55, yc + 0.55, Z],
    [-0.36, 0, -zc, 0.36, yc - rb, zc],
    [-0.36, yc + rb, -zc, 0.36, h, zc],
    [-X, yc - 0.35, -zc, -rb, yc + 0.35, zc],
    [rb, yc - 0.35, -zc, X, yc + 0.35, zc],
    [-0.66, yc - 0.66, -zc, -0.33, yc - 0.33, zc],
    [0.33, yc - 0.66, -zc, 0.66, yc - 0.33, zc],
    [-0.66, yc + 0.33, -zc, -0.33, yc + 0.66, zc],
    [0.33, yc + 0.33, -zc, 0.66, yc + 0.66, zc],
  ];
  const fine = level === 0;
  const S = fine ? 16 : 10;
  // (A centimetre into the solid: its flats lie on the boxes round the bore.)
  const bore = rb + 0.012;
  spun(m, o, [0, 0, 1], [[bore, Z], [bore, -Z]], S, (p) => scale3(mix3(paintC, hex(DARK), 0.8), 0.3 + (0.14 * Math.abs(p[2])) / Z));
  // One turned outline: a lip, the pipe, a neck up to the collar, the collar's two halves with their joint between.
  const lip = (g.lips ?? 1) > 0;
  const c0 = Z - zc;
  const half = fine ? [[bore, 0], ...(lip ? [[rp + 0.015, 0], [rp + 0.015, 0.08], [rp, 0.088]] : [[rp - 0.012, 0], [rp, 0.012]]), [rp, c0 - 0.1], [0.69, c0], [R - 0.014, c0], [R, c0 + 0.014], [R, Z - 0.022], [R - 0.02, Z - 0.014]] : [[bore, 0], [rp, 0], [rp, c0], [R, c0]];
  const rows = bothEnds(half, Z);
  const last = rows.length - 2;
  const lipEnd = lip ? 2 : 0;
  spun(m, o, [0, 0, 1], rows, S, (p, n, row) => { const k = Math.min(row, last - row); return fine ? (k > 0 && k <= lipEnd ? collar : k > lipEnd + (lip ? 2 : 3) ? collar : body)(p, n) : (k > 1 ? collar : body)(p, n); }, { hard: fine ? rows.map((_, k) => k).filter((k) => { const q = Math.min(k, last + 1 - k); return q !== lipEnd + (lip ? 2 : 2) && q !== 0; }) : [1, 2, 3, 4, 5, 6] });
  // The branches: a rounded block each side out of the collar, a flange on its end.
  const oval = (x, hy, hz, q) => [[-1, -1], [-1, 1], [1, 1], [1, -1]].flatMap(([a, b], k) => (k % 2 ? [[a * hy, b * (hz - q)], [a * (hy - q), b * hz]] : [[a * (hy - q), b * hz], [a * hy, b * (hz - q)]]).map(([y, z]) => [x, yc + y, z]));
  const xb = X - 0.03;
  for (const s of [-1, 1]) {
    const P = (fine ? [[0.7, 0.3, 0.17, 0.09], [xb - 0.075, 0.3, 0.17, 0.09], [xb - 0.07, 0.345, 0.208, 0.09], [xb - 0.006, 0.345, 0.208, 0.09], [xb, 0.337, 0.2, 0.085]] : [[0.74, 0.34, 0.2, 0.09], [X, 0.34, 0.2, 0.09]]).map(([x, hy, hz, q]) => oval(s * x, hy, hz, q));
    // (Its rows lead outward; the columns turn the other way on the other side.)
    skin(m, P.map((row) => (s > 0 ? row : [...row].reverse())), block, { wrap: true, hard: fine ? [1, 2, 3] : [] });
    sheet(m, P[P.length - 1], [s, 0, 0], block);
  }
  if (!fine) return fill(m, size);
  const steel = round(hex(look.bolt ?? '#8b9094'), grime);
  for (const s of [-1, 1]) nuts(m, [0, yc, s * zc], [0, 0, s], 0.765, Math.max(0, g.bolts ?? 8), steel, { r: 0.034, t: 0.03, keep: (p) => !(Math.abs(p[1] - yc) < 0.4 && Math.abs(p[0]) > 0.6) });
  const portC = hex(look.port ?? '#8b9094');
  const plate = round(portC, grime * 0.5);
  for (const s of [-1, 1]) {
    const at = (y, z) => [s * xb, yc + y, z];
    if (g.port === 'gauge') {
      dial(m, [s * (xb - 0.01), yc + 0.05, 0], [s, 0, 0], 0.125, portC, { sides: 12 });
      for (const z of [-0.09, 0, 0.09]) button(m, at(-0.2, z), [s, 0, 0], 0.024, scale3(hex(['#7a2a26', '#8a6a2c', '#3f6a45'][Math.round(z / 0.09) + 1]), 0.9), plate);
    } else if (g.port === 'cap') spun(m, at(0, 0), [s, 0, 0], [[0.17, 0], [0.17, 0.014], [0.09, 0.018], [0.085, 0.029], [0, 0.03]], 8, plate, { hard: [1, 2, 3] });
    else {
      spun(m, at(0, 0), [s, 0, 0], [[0.13, 0], [0.12, 0.012], [0, 0.014]], 10, plate, { hard: [1] });
      for (const [y, z] of [[-0.25, -0.12], [-0.25, 0.12], [0.25, -0.12], [0.25, 0.12], [0, -0.165], [0, 0.165]]) nut(m, at(y, z), [s, 0, 0], 0.026, 0.028, steel);
    }
  }
  if ((g.panel ?? 0) > 0) for (const s of [-1, 1]) {
    const at = faceZ(s * zc, s);
    box(m, [-0.17, h - 0.21, Math.min(s * zc, s * (zc + 0.02))], [0.17, h - 0.06, Math.max(s * zc, s * (zc + 0.02))], scale3(hex(look.panel ?? DARK), 1.25), [s > 0 ? 'nz' : 'pz']);
    for (const x of [-0.1, 0, 0.1]) patch(m, at, x - 0.03, h - 0.16, x + 0.03, h - 0.11, scale3(portC, x ? 0.8 : 1.1), 0.022);
  }
  return fill(apart(m, layerStep(size, level)), size);
}

// ---------------------------------------------------------------- the glass pipe

/**
 * A length of glass pipe along x between two flanges. Settings `g`: `rods` (tie rods round it), `hoops` (0–2 round the glass), `bolts` (nuts a flange),
 * `fill` (how high a liquid stands in it, 0–1). `look`: `glass`, `liquid`, `flange`, `rod`, `bolt`, `grime`.
 */
export function glassPipeMesh(seed, size, g, look, level) {
  const [w, h] = size;
  const [X, R, yc] = [w / 2, h / 2, h / 2];
  const [xf, rt, rb] = [0.6, 0.66, 0.5];
  const glassC = hex(look.glass);
  const liquidC = hex(look.liquid ?? look.glass);
  const grime = look.grime ?? 0.2;
  const r = rng(seed);
  const flangeC = scale3(hex(look.flange ?? '#7a8088'), 1 + r.jitter(0.03));
  const flange = round(flangeC, grime, 0.96);
  const m = new Mesh();
  // Where the liquid's level meets a wall of radius `q`, as an angle from the top.
  const level01 = clamp01(g.fill ?? 0.5);
  const cut = (q) => Math.acos(Math.max(-1, Math.min(1, (level01 * 2 - 1) * (rb / q))));
  const glass = (p, n) => scale3(glassC, (0.86 + 0.2 * n[1]) * (n[1] > 0.3 && n[1] < 0.8 && n[2] < 0 ? 1.3 : 1));
  const wet = (p, n) => scale3(mix3(glassC, liquidC, 0.8), 0.84 + 0.2 * n[1]);
  /** The glass wall at `q`, dry above the liquid's level and wet below it. */
  const wall = (x0, x1, q, seg, k, inside) => {
    const a = level01 > 0 ? cut(q) : Math.PI;
    const dry = (p, n) => scale3(inside ? glassC : glass(p, n), inside ? k(p) : 1);
    const full = (p, n) => scale3(inside ? mix3(glassC, liquidC, 0.85) : wet(p, n), inside ? k(p) : 1);
    const top = Math.max(2, Math.round((seg * a) / Math.PI));
    if (a > 0.01) curved(m, [x0, x1], yc, 0, q, -a, a, top, dry, inside);
    if (a < Math.PI - 0.01) curved(m, [x0, x1], yc, 0, q, a, TAU - a, Math.max(2, seg - top), full, inside);
  };
  if (level > 1) {
    wall(-xf, xf, rt, 8);
    for (const s of [-1, 1]) spun(m, [s * xf, yc, 0], [s, 0, 0], [[rb, 0], [R, 0], [R, X - xf], [0, X - xf]], 8, (p, n, row) => (row > 1 ? scale3(flangeC, 0.5) : flange(p, n)), { hard: [1, 2] });
    return fill(m, size);
  }
  // Solid: the glass as eight walls round its bore (under, over, each side, the four corners), each flange's four
  // pieces round the bore (its foot, its top, its two sides). Open: the bore, end to end.
  m.boxes = [
    [-X, 0.1, -0.4, X, 0.3, 0.4],
    [-X, 1.3, -0.4, X, 1.5, 0.4],
    [-X, 0.5, -0.7, X, 1.1, -0.5],
    [-X, 0.5, 0.5, X, 1.1, 0.7],
    [-X, 0.2, -0.6, X, 0.5, -0.3],
    [-X, 0.2, 0.3, X, 0.5, 0.6],
    [-X, 1.1, -0.6, X, 1.4, -0.3],
    [-X, 1.1, 0.3, X, 1.4, 0.6],
    ...[-1, 1].flatMap((s) => {
      const [x0, x1] = s > 0 ? [xf, X] : [-X, -xf];
      return [[x0, 0, -0.68, x1, 0.5, 0.68], [x0, 1.1, -0.68, x1, h, 0.68], [x0, 0.5, -R, x1, 1.1, -0.42], [x0, 0.5, 0.42, x1, 1.1, R]];
    }),
  ];
  const fine = level === 0;
  const S = fine ? 16 : 10;
  wall(-xf, xf, rt, S, null, false);
  wall(-X, X, rb + 0.01, S, (p) => 0.32 + (0.14 * Math.abs(p[0])) / X, true);
  const steel = round(hex(look.bolt ?? '#8b9094'), grime);
  const nr = Math.max(0, g.rods ?? 4);
  for (const s of [-1, 1]) {
    // A flange with a clamp ring round the glass before it.
    const t = X - xf;
    const rows = fine ? [[rt, -0.06], [0.695, -0.05], [0.695, 0], [R - 0.014, 0], [R, 0.014], [R, t - 0.014], [R - 0.014, t], [rb + 0.002, t]] : [[rb, 0], [R, 0], [R, t], [rb - 0.018, t]];
    spun(m, [s * xf, yc, 0], [s, 0, 0], rows, S, flange, { hard: fine ? [1, 2, 3, 6] : [1, 2] });
    if (!fine) continue;
    const nb = Math.max(4, g.bolts ?? 8);
    nuts(m, [s * xf, yc, 0], [-s, 0, 0], 0.747, nb, steel, { phase: 0.5 });
  }
  if (!fine) return fill(m, size);
  // Tie rods between the flanges (in the gaps of their nuts), hoops round the glass.
  const rod = round(hex(look.rod ?? '#8b9094'), grime);
  const nb = Math.max(4, g.bolts ?? 8);
  for (let k = 0; k < nr; k++) {
    const a = (Math.round(((k + 0.5) / nr) * nb) / nb) * TAU;
    const [y, z] = [yc + Math.cos(a) * 0.735, Math.sin(a) * 0.735];
    tube(m, [[-xf, y, z], [xf, y, z]], 0.02, 6, rod);
  }
  const nh = Math.max(0, Math.min(2, g.hoops ?? 0));
  for (let k = 0; k < nh; k++) {
    const x = nh === 1 ? 0 : lerp(-0.25, 0.25, k);
    spun(m, [x, yc, 0], [1, 0, 0], [[rt, -0.04], [rt + 0.022, -0.032], [rt + 0.022, 0.032], [rt, 0.04]], S, flange, { hard: [1, 2] });
  }
  return fill(apart(m, layerStep(size, level)), size);
}
