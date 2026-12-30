// Signs and cones that stand on the floor (KIT-REFRESH, docs/coordination/2026-12-29-kit-refresh.md): a warning sign (`sign`: a hazard board clamped to a
// post on a rubber foot, a folding floor sign, or a banded marker post) and a traffic cone (`cone`, no collision: its family says `collide: "none"`). Each
// fills its bounds, [-w/2, w/2] × [0, h] × [-d/2, d/2]; the sign collides as its box.
//
// Nothing here glows or blinks: signs and bands are paint (CLAUDE.md, "Accessibility"). Level 1 keeps the outline with fewer triangles; level 2 is a
// stand-in of a few faces.

import { cross, sub } from '../env/mesh.mjs';
import { rng } from '../env/rng.mjs';
import { apart, layerStep } from './coplanar.mjs';
import { Mesh, bar, box, disc, groundShade, hex, lathe, mix3, quadN, scale3, triN } from './geom.mjs';
import { DARK, cut, lerp, round, tone } from './plantwork.mjs';
import { slab } from './roomseats.mjs';
import { fill, sheet, skin, tube } from './vessel.mjs';

const done = (m, size, level) => fill(apart(m, layerStep(size, level)), size);
/** Rings one over another, crisp at every edge, closed on top: a moulded foot. */
function stepped(m, rings, colour) {
  skin(m, rings, colour, { wrap: true, seam: () => true, hard: rings.map((_, i) => i) });
  sheet(m, rings[rings.length - 1], [0, 1, 0], colour);
}

// ---------------------------------------------------------------- the warning sign

/** A convex polygon [[u, v], …] cut down to where f ≥ 0 (f linear in u and v). */
function clip(poly, f) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const [p, q] = [poly[i], poly[(i + 1) % poly.length]];
    const [fp, fq] = [f(p), f(q)];
    if (fp >= 0) out.push(p);
    if ((fp > 0 && fq < 0) || (fp < 0 && fq > 0)) out.push([lerp(p[0], q[0], fp / (fp - fq)), lerp(p[1], q[1], fp / (fp - fq))]);
  }
  return out;
}

/** A flat convex polygon [[u, v], …] placed by `P(u, v)`, facing `want`, as a fan (slivers left out). */
function flat(m, poly, P, want, colour) {
  const q = poly.map(([u, v]) => P(u, v));
  for (let i = 1; i + 1 < q.length; i++) {
    const n = cross(sub(q[i], q[0]), sub(q[i + 1], q[0]));
    if (Math.hypot(n[0], n[1], n[2]) > 1e-7) triN(m, q[0], q[i], q[i + 1], want, colour);
  }
}

/** Hazard stripes at 45° over a convex polygon: bands `pitch` wide, colours `a` and `b` in turn. */
function stripes(m, poly, P, want, a, b, pitch, from = Math.min(...poly.map((p) => p[0] + p[1]))) {
  const at = (p) => p[0] + p[1];
  const n = Math.ceil((Math.max(...poly.map(at)) - from) / pitch);
  for (let k = Math.floor((Math.min(...poly.map(at)) - from) / pitch + 1e-6); k < n; k++) {
    const part = clip(clip(poly, (p) => at(p) - from - k * pitch), (p) => from + (k + 1) * pitch - at(p));
    if (part.length >= 3) flat(m, part, P, want, k & 1 ? b : a);
  }
}

/** A warning triangle, point up, its corners cut: a dark border round a field, a mark in it when `fine`; each layer `lift(p, k)` off the face. */
function triangleMark(m, u, v, s, P, lift, want, field, ink, fine) {
  const hgt = s * 0.866;
  const tri = (k, e) => {
    const c = [[u - (s / 2) * k, v + (hgt / 3) * (1 - k)], [u + (s / 2) * k, v + (hgt / 3) * (1 - k)], [u, v + hgt / 3 + ((hgt * 2) / 3) * k]];
    return e ? c.flatMap((p, i) => [c[(i + 2) % 3], c[(i + 1) % 3]].map((q) => [lerp(p[0], q[0], e), lerp(p[1], q[1], e)])) : c;
  };
  const layer = (poly, k, colour) => flat(m, poly, (a, b) => lift(P(a, b), k), want, colour);
  layer(tri(1, fine ? 0.07 : 0), 1, ink);
  layer(tri(0.7, 0), 2, field);
  if (!fine) return;
  // An exclamation mark: a bar and a dot.
  const bw = s * 0.05;
  const y0 = v + hgt * 0.14;
  layer([[u - bw, y0], [u + bw, y0], [u + bw, y0 + bw * 2], [u - bw, y0 + bw * 2]], 3, ink);
  layer([[u - bw, y0 + bw * 3.2], [u + bw, y0 + bw * 3.2], [u + bw * 1.3, v + hgt * 0.56], [u - bw * 1.3, v + hgt * 0.56]], 3, ink);
}

/** A rectangle [u0, v0, u1, v1] with its corners cut by `c`. */
const cutRect = ([u0, v0, u1, v1], c) => [[u0 + c, v0], [u1 - c, v0], [u1, v0 + c], [u1, v1 - c], [u1 - c, v1], [u0 + c, v1], [u0, v1 - c], [u0, v0 + c]];

/**
 * A free-standing warning sign. Settings `g`: `style` ('panel': a board on a post and a weighted foot; 'aframe': a folding floor sign; 'post': a banded
 * marker post), `base` (the foot's height, m), `board` (the board's height), `mark` ('stripes' or 'triangle': what the board or the floor sign shows),
 * `pitch` (stripe width). `look`: `a` and `b` (hex: the two paints), `base`, `post` (hex), `ink` (hex: the triangle's border and mark), `grime`.
 */
export function signMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const r = rng(seed);
  const grime = look.grime ?? 0.25;
  const wear = 1 + r.jitter(0.03);
  const shade = (c, k = 1) => {
    const b = scale3(c, k * wear);
    return (p, n) => scale3(b, groundShade(p[1], 0.3, 1 - grime * 0.5) * (n[1] > 0.5 ? 1.06 : n[1] < -0.5 ? 0.6 : Math.abs(n[0]) > 0.5 ? 0.86 : 1));
  };
  const [aC, bC] = [hex(look.a), hex(look.b)];
  const [a, b] = [shade(aC), shade(bC)];
  const ink = shade(hex(look.ink ?? '#1c1d20'));
  const footC = hex(look.base ?? '#26272a');
  const postC = hex(look.post ?? '#8b8d8f');
  const style = g.style ?? 'panel';
  const bh = g.base ?? 0.07;
  const m = new Mesh();
  const fine = level === 0;
  const all = [-X, -Z, X, Z];
  /** The rubber foot: cut corners, a lip on the floor, a sloped top up to the socket. */
  const foot = () => {
    if (fine) stepped(m, [cut(all, 0, 0.045), cut(all, bh * 0.38, 0.045), cut(all, bh * 0.46, 0.04, 0.012), cut(all, bh, 0.03, 0.062)], round(footC, grime, 1.15));
    else slab(m, [...all, 0], [-X + 0.045, -Z + 0.045, X - 0.045, Z - 0.045, bh], shade(footC));
  };

  if (style === 'aframe') {
    // Two moulded boards leaning together under a hinge, each on two feet, a carrying handle over it, a strap between them.
    const tz = 0.022;
    const yt = h - 0.05;
    const run = Z - tz;
    const L = Math.hypot(run, yt);
    const t = 0.014;
    if (level > 1) {
      for (const s of [-1, 1]) quadN(m, [-X, 0, s * Z], [X, 0, s * Z], [X, yt, s * tz], [-X, yt, s * tz], [0, 0.2, s], a);
      for (const sx of [-1, 1]) triN(m, [sx * X, 0, -Z], [sx * X, 0, Z], [sx * X, yt, 0], [sx, 0, 0], scale3(aC, 0.4));
      return m;
    }
    const inner = shade(aC, 0.55);
    const edge = shade(aC, 0.8);
    const fw = w * 0.24;
    const fh = 0.075;
    for (const s of [-1, 1]) {
      // The board's face, by distance across it and up its slope; `k` layers of paint off it.
      const nrm = [0, run / L, (s * yt) / L];
      const P = (u, v) => [u, (v / L) * yt, s * (Z - (v / L) * run)];
      const lift = (p, k) => [p[0], p[1] + nrm[1] * 0.0015 * k, p[2] + nrm[2] * 0.0015 * k];
      const In = (u, v) => { const p = P(u, v); return [p[0], p[1], p[2] - s * t * (L / yt)]; };
      const back = [0, -nrm[1], -nrm[2]];
      if (fine) {
        // The board over its two feet, its lower corners and the arch between the feet cut.
        const parts = [[[-X, fh], [X, fh], [X, L], [-X, L]], ...[-1, 1].map((q) => [[q * X, fh], [q * X, 0.012], [q * (X - 0.012), 0], [q * (X - fw), 0], [q * (X - fw - 0.03), fh]])];
        for (const p of parts) { flat(m, p, P, nrm, a); flat(m, p, In, back, inner); }
        const rim = [[-X, L], [-X, 0.012], [-X + 0.012, 0], [-X + fw, 0], [-X + fw + 0.03, fh], [X - fw - 0.03, fh], [X - fw, 0], [X - 0.012, 0], [X, 0.012], [X, L]];
        for (let k = 0; k + 1 < rim.length; k++) { const [[u0, v0], [u1, v1]] = [rim[k], rim[k + 1]]; quadN(m, P(u0, v0), P(u1, v1), In(u1, v1), In(u0, v0), [v1 - v0, (u0 - u1), 0], edge); }
        // A ridge pressed into the board round what is printed on it.
        const o = 0.02;
        const field = [[-X + o, fh + 0.03], [X - o, fh + 0.03], [X - o, L - 0.05], [-X + o, L - 0.05]];
        const at = (p, k) => lift(P(p[0], p[1]), k);
        for (let k = 0; k < 4; k++) { const [p, q] = [field[k], field[(k + 1) % 4]]; const go = (c) => [c[0] * 0.965, lerp(c[1], L / 2, 0.012)]; quadN(m, at(p, 0.7), at(q, 0.7), at(go(q), 0.7), at(go(p), 0.7), nrm, shade(aC, k === 2 ? 0.72 : 0.84)); }
      } else {
        quadN(m, P(-X, 0), P(X, 0), P(X, L), P(-X, L), nrm, a);
        quadN(m, In(-X, 0), In(X, 0), In(X, L), In(-X, L), back, inner);
      }
      if ((g.mark ?? 'triangle') === 'stripes') stripes(m, [[-X + 0.012, L * 0.5], [X - 0.012, L * 0.5], [X - 0.012, L * 0.8], [-X + 0.012, L * 0.8]], (u, v) => lift(P(u, v), 1), nrm, ink, a, g.pitch ?? 0.06);
      else triangleMark(m, 0, L * 0.56, w * 0.78, P, lift, nrm, a, ink, fine);
      // Lines of print under the mark: one band from afar.
      for (const [v1, v2, u] of fine ? [[L * 0.37, L * 0.415, 0.8], [L * 0.31, L * 0.345, 0.62], [L * 0.255, L * 0.29, 0.72]] : [[L * 0.3, L * 0.4, 0.86]]) quadN(m, lift(P(-X * u, v1), 1), lift(P(X * u, v1), 1), lift(P(X * u, v2), 1), lift(P(-X * u, v2), 1), nrm, b);
    }
    if (fine) {
      // The hinge: a rolled cap, the handle over it.
      const cap = [[-1.15, -0.014], [-1.15, 0.008], [-0.6, 0.018], [0.6, 0.018], [1.15, 0.008], [1.15, -0.014]].map(([z, y]) => [z * tz, yt + y]);
      for (let k = 0; k + 1 < cap.length; k++) quadN(m, [-X, cap[k][1], cap[k][0]], [X, cap[k][1], cap[k][0]], [X, cap[k + 1][1], cap[k + 1][0]], [-X, cap[k + 1][1], cap[k + 1][0]], [0, k === 0 || k === 4 ? 0 : 1, k < 2 ? -1 : k > 2 ? 1 : 0], edge);
      for (const s of [-1, 1]) sheet(m, cap.map(([z, y]) => [s * X, y, z]), [s, 0, 0], edge);
      const [u, top] = [w * 0.3, h - 0.008];
      tube(m, [[-u, yt + 0.012, 0], [-u, top - 0.008, 0], [-u + 0.01, top, 0], [u - 0.01, top, 0], [u, top - 0.008, 0], [u, yt + 0.012, 0]], 0.008, 6, shade(aC, 0.85));
      // The strap that stops it spreading.
      const ys = h * 0.3;
      const zs = Z - (ys / yt) * run - t * (L / yt);
      box(m, [-0.012, ys - 0.002, -zs], [0.012, ys + 0.002, zs], ink, ['nz', 'pz']);
    } else {
      box(m, [-X, yt - 0.012, -tz - 0.004], [X, yt + 0.012, tz + 0.004], edge, ['ny']);
      box(m, [-w * 0.3, yt + 0.012, -0.008], [w * 0.3, h, 0.008], shade(aC, 0.82), ['ny']);
    }
    return m;
  }

  if (style === 'post') {
    // A marker post: a tube in bands of the two paints, reflective sleeves a little proud, a domed cap with a loop to lift it by.
    const rad = Math.min(w, d) * (g.radius ?? 0.19);
    if (level > 1) {
      box(m, [-X, 0, -Z], [X, bh, Z], shade(footC), ['ny']);
      box(m, [-rad, bh, -rad], [rad, lerp(bh, h, 0.5), rad], a, ['ny', 'py']);
      box(m, [-rad, lerp(bh, h, 0.5), -rad], [rad, h, rad], shade(mix3(aC, bC, 0.5)), ['ny']);
      return m;
    }
    foot();
    const seg = fine ? 12 : 6;
    const [ra, rb] = [round(aC, grime, 1.05), round(bC, grime * 0.6, 1.05)];
    const y = [0.5, 0.62, 0.74, 0.86].map((f) => lerp(bh, h, f));
    if (!fine) {
      const ys = [bh, ...y, h - 0.03];
      lathe(m, [...ys.map((v) => [rad, v]), [rad * 0.6, h]], seg, (p, n, row) => (row % 2 && row < 5 ? b : a)(p, n), { hard: [1, 2, 3, 4, 5, 6], phase: Math.PI / seg });
      disc(m, rad * 0.6, h, seg, a, { phase: Math.PI / seg });
      return m;
    }
    const e = 0.0025;
    const top = h - 0.028;
    const rows = [[rad * 1.45, bh, 'c'], [rad * 1.45, bh + 0.018, 'c'], [rad * 1.12, bh + 0.045, 'c'], [rad, bh + 0.047, 'a'], [rad, y[0], 'b'], [rad + e, y[0], 'b'], [rad + e, y[1], 'b'], [rad, y[1], 'a'], [rad, y[2], 'b'], [rad + e, y[2], 'b'], [rad + e, y[3], 'b'], [rad, y[3], 'a'], [rad, top - 0.03, 'a'], [rad * 1.06, top - 0.024, 'a'], [rad * 1.0, top - 0.006, 'a'], [rad * 0.6, top + 0.008, 'a'], [0, top + 0.013, 'a']];
    const paint = { a: ra, b: rb, c: round(footC, grime, 1.35) };
    lathe(m, rows.map(([q, v]) => [q, v]), seg, (p, n, row) => paint[rows[row][2]](p, n), { hard: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], phase: Math.PI / seg });
    tube(m, [[-0.02, top + 0.004, 0], [-0.017, h - 0.009, 0], [0, h - 0.005, 0], [0.017, h - 0.009, 0], [0.02, top + 0.004, 0]], 0.005, 5, round(footC, 0, 1.4));
    return done(m, size, level);
  }

  // A board on a post: the foot, the post in its socket, the board clamped to it, its two faces painted.
  const ph = g.board ?? 0.4;
  const pt = 0.02;
  const y0 = h - ph;
  const post = Math.min(w, d) * 0.085;
  const postP = shade(postC);
  if (level > 1) {
    box(m, [-X, 0, -Z], [X, bh, Z], shade(footC), ['ny']);
    box(m, [-X + 0.014, y0, -pt / 2], [X - 0.014, h - 0.014, pt / 2], shade(mix3(aC, bC, 0.4)), ['ny', 'py']);
    for (const s of [-1, 1]) quadN(m, [-post, bh, 0], [post, bh, 0], [post, y0, 0], [-post, y0, 0], [0, 0, s], postP);
    return m;
  }
  foot();
  const steel = round(postC, grime * 0.6, 1.02);
  if (fine) {
    // (A socket with a rolled edge, the post, a pinch bolt.)
    lathe(m, [[post * 2.1, bh], [post * 1.9, bh + 0.03], [post * 1.6, bh + 0.036], [post * 1.02, bh + 0.03]], 10, round(footC, 0.1, 1.5), { hard: [1, 2] });
    lathe(m, [[post, bh + 0.02], [post, y0 + 0.02]], 10, steel);
    bar(m, [0.02, bh + 0.055, 0], [post + 0.02, bh + 0.055, 0], 0.012, steel, { ends: true });
  } else box(m, [-post, bh, -post], [post, y0, post], postP, ['ny', 'py']);
  // The board: a sheet with cut corners in a rolled rim.
  const outer = fine ? cutRect([-X, y0, X, h], 0.028) : [[-X, y0], [X, y0], [X, h], [-X, h]];
  const rimC = shade(hex(look.rim ?? look.post ?? '#8b8d8f'), 0.85);
  for (let k = 0; k < outer.length; k++) { const [[u0, v0], [u1, v1]] = [outer[k], outer[(k + 1) % outer.length]]; quadN(m, [u0, v0, -pt / 2], [u1, v1, -pt / 2], [u1, v1, pt / 2], [u0, v0, pt / 2], [v1 - v0, u0 - u1, 0], rimC); }
  const e = 0.011;
  const field = fine ? cutRect([-X + e, y0 + e, X - e, h - e], 0.024) : [[-X + e, y0 + e], [X - e, y0 + e], [X - e, h - e], [-X + e, h - e]];
  for (const s of [-1, 1]) {
    const want = [0, 0, s];
    // (The rim stands 3 mm proud of the sheet.)
    const zf = pt / 2 - (fine ? 0.003 : 0);
    const P = (u, v) => [s * u, v, s * zf];
    const lift = (p, k) => [p[0], p[1], p[2] + s * 0.0015 * k];
    const n = outer.length;
    for (let k = 0; k < n; k++) { const [p, q, i, j] = [outer[k], outer[(k + 1) % n], field[(k + 1) % n], field[k]]; quadN(m, [s * p[0], p[1], (s * pt) / 2], [s * q[0], q[1], (s * pt) / 2], [s * i[0], i[1], s * zf], [s * j[0], j[1], s * zf], want, shade(hex(look.rim ?? look.post ?? '#8b8d8f'), 1)); }
    if ((g.mark ?? 'stripes') === 'stripes') stripes(m, field, P, want, a, b, g.pitch ?? 0.07, -X + e + y0 + e + 0.024);
    else {
      flat(m, field, P, want, b);
      triangleMark(m, 0, y0 + ph * 0.3, w * 0.84, P, lift, want, a, ink, fine);
      const lines = fine ? [[0.03, 0.055, 0.8], [0.064, 0.082, 0.6]] : [[0.03, 0.08, 0.9]];
      for (const [v1, v2, u] of lines) quadN(m, lift(P(-X * u, y0 + v1), 1), lift(P(X * u, y0 + v1), 1), lift(P(X * u, y0 + v2), 1), lift(P(-X * u, y0 + v2), 1), want, ink);
    }
  }
  if (!fine) return m;
  // What holds it: a strap round the post under the board, two bolts through the sheet.
  lathe(m, [[post * 1.16, y0 - 0.034], [post * 1.3, y0 - 0.03], [post * 1.3, y0 - 0.004], [post * 1.05, y0]], 10, round(postC, 0, 0.8), { hard: [1, 2] });
  for (const s of [-1, 1]) for (const f of [0.1, 0.9]) sheet(m, Array.from({ length: 6 }, (_, k) => [Math.cos((k / 6) * Math.PI * 2) * 0.011, y0 + ph * f + Math.sin((k / 6) * Math.PI * 2) * 0.011, s * (pt / 2 - 0.0005)]), [0, 0, s], scale3(postC, 0.75));
  return m;
}

// ---------------------------------------------------------------- the traffic cone

/**
 * A traffic cone on its foot. Settings `g`: `foot` ('square' or 'octagon'), `bands` (0–2 sleeves). `look`: `body`, `band`, `foot`, `grime`. It has no
 * collision (the family's `collide: "none"`).
 */
export function coneMesh(seed, size, g, look, level) {
  const [w, h] = size;
  const X = w / 2;
  const bodyC = hex(look.body);
  const bandC = hex(look.band ?? '#e8e6de');
  const footC = hex(look.foot ?? look.body);
  const m = new Mesh();
  const grime = look.grime ?? 0.2;
  const [rb, rt] = [X * 0.7, X * 0.13];
  const all = [-X, -X, X, X];
  if (level > 1) {
    slab(m, [...all, 0], [...all, 0.05], scale3(footC, 0.9));
    // (One broad band for its sleeves.)
    const cuts = (g.bands ?? 1) > 0 ? [0, 0.46, 0.76, 1] : [0, 1];
    const q = (f) => { const e = lerp(rb, rt, f); return [-e, -e, e, e, lerp(0.05, h, f)]; };
    for (let k = 0; k + 1 < cuts.length; k++) slab(m, q(cuts[k]), q(cuts[k + 1]), scale3(k === 1 ? bandC : bodyC, 0.92), k + 2 < cuts.length ? ['py'] : []);
    return fill(m, size);
  }
  const r = rng(seed);
  const fine = level === 0;
  const S = fine ? 16 : (g.bands ?? 1) > 1 ? 6 : 7;
  const kf = scale3(footC, 1 + r.jitter(0.03));
  const eight = (g.foot ?? 'square') === 'octagon';
  const c = eight ? X * 0.586 : 0.07;
  if (fine) stepped(m, [cut(all, 0, c), cut(all, 0.032, c), cut(all, 0.046, c * 0.94, 0.014)], round(kf, grime, 1.12));
  else if (eight) stepped(m, [cut(all, 0, c), cut(all, 0.045, c)], tone(kf, grime, 0.95));
  else box(m, [-X, 0, -X], [X, 0.045, X], tone(kf, grime, 0.95), ['ny']);
  // The cone: a flared skirt, a slim body with its sleeves a little proud, a lip round the open top.
  const t = 0.045;
  const y1 = 0.12;
  const at = (f, o = 0) => [lerp(rb * 0.86, rt, f) + o, lerp(y1, h, f)];
  const nb = Math.max(0, Math.min(2, g.bands ?? 1));
  const marks = nb === 2 ? [[0.36, 0.52], [0.66, 0.8]] : nb === 1 ? [[0.45, 0.72]] : [];
  const [body, band] = [round(bodyC, grime, 1.04), round(bandC, grime * 0.5, 1.04)];
  const rows = fine ? [[rb + 0.03, t, body], [rb + 0.03, t + 0.012, body], [rb * 0.95, t + 0.03, body], [...at(0), body]] : [[rb, t, body]];
  const o = fine ? 0.004 : 0;
  for (const [a, b] of marks) rows.push(...(fine ? [[...at(a), band], [...at(a, o), band], [...at(b, o), band], [...at(b), body]] : [[...at(a), band], [...at(b), body]]));
  if (fine) rows.push([...at(0.955), body], [at(0.955)[0] + 0.007, at(0.96)[1], body], [rt + 0.006, h - 0.006, body], [rt, h, body], [rt - 0.012, h - 0.004, body], [rt - 0.016, h - 0.06, body]);
  else rows.push([...at(1), body]);
  const n = rows.length;
  const hard = fine ? [1, ...rows.map((_, i) => i).slice(4, n - 6), n - 6, n - 5, n - 4, n - 2] : rows.map((_, i) => i);
  lathe(m, rows.map(([q, y]) => [q, y]), S, (p, q, row) => { const c2 = rows[row][2](p, q); return fine && row === n - 2 ? scale3(c2, 0.35) : c2; }, { hard });
  disc(m, fine ? rt - 0.016 : rt, fine ? h - 0.06 : h, S, fine ? hex(DARK) : scale3(bodyC, 0.8));
  return fill(m, size);
}
