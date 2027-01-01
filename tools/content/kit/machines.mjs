// Parts the factory pieces share (paint on a face, a box, bands) and a giant cog lying flat (`cog`), which fills its bounds, [-w/2, w/2] × [0, h] ×
// [-d/2, d/2], and collides as finer boxes (a generator's `boxes`: tools/content/kitprops.mjs), its bore open as the retired piece's was. The machines, the
// console and the hoppers are in kit/machinework.mjs, the big pipes in kit/plantwork.mjs.
//
// Nothing here glows or blinks (CLAUDE.md, "Accessibility"). Level 1 keeps the outline with far fewer triangles; level 2 is an eight-sided block.

import { rng } from '../env/rng.mjs';
import { Mesh, box, cyl, groundShade, hex, mix3, quadN, scale3, triN } from './geom.mjs';
import { spun } from './house.mjs';

export const lerp = (p, q, t) => p + (q - p) * t;
/** Flat paint: lighter on top, darker underneath, towards the ground and on the sides that face ±z. */
export const tone = (c, grime = 0.25, k = 1) => (p, n) => scale3(c, k * groundShade(p[1], 0.3, 1 - grime * 0.5) * (n[1] > 0.5 ? 1.07 : n[1] < -0.5 ? 0.62 : Math.abs(n[2]) > 0.5 ? 0.86 : 1));
/** Round parts: lit from above, darker below and towards the ground. */
export const round = (c, grime = 0.25, k = 1) => (p, n) => scale3(c, k * (0.84 + 0.22 * n[1]) * groundShade(p[1], 0.3, 1 - grime * 0.5));
/** A box given as a collision box is: [x0, y0, z0, x1, y1, z1]. */
export const solid = (m, b, colour, skip) => box(m, [b[0], b[1], b[2]], [b[3], b[4], b[5]], colour, skip);
/** Paint 2 mm off a face: at `z` facing `s` (±z), at `x` facing `s` (±x), at `y` facing up (or down). */
const E = 0.002;
export const onZ = (m, x0, y0, x1, y1, z, s, colour) => quadN(m, [x0, y0, z + s * E], [x1, y0, z + s * E], [x1, y1, z + s * E], [x0, y1, z + s * E], [0, 0, s], colour);
export const onX = (m, z0, y0, z1, y1, x, s, colour) => quadN(m, [x + s * E, y0, z0], [x + s * E, y0, z1], [x + s * E, y1, z1], [x + s * E, y1, z0], [s, 0, 0], colour);
export const onY = (m, x0, z0, x1, z1, y, colour, s = 1) => quadN(m, [x0, y + s * E, z0], [x1, y + s * E, z0], [x1, y + s * E, z1], [x0, y + s * E, z1], [0, s, 0], colour);
/** `n` bands of two colours in turn from `a` to `b`: `put(t0, t1, colour)` paints one. */
export const bands = (a, b, n, c0, c1, put) => {
  for (let k = 0; k < n; k++) put(lerp(a, b, k / n), lerp(a, b, (k + 1) / n), k % 2 ? c1 : c0);
};
const DARK = '#17191b';

// ---------------------------------------------------------------- the giant cog

/** Stitch two closed loops of points (each in order of its angle round the y axis) with triangles facing `want`. */
function zip(m, A, B, want, colour) {
  const ang = (p) => Math.atan2(p[2], p[0]);
  const turn = (L) => {
    let k = 0;
    for (let i = 1; i < L.length; i++) if (ang(L[i]) < ang(L[k])) k = i;
    return [...L.slice(k), ...L.slice(0, k)];
  };
  const a = turn(A);
  const b = turn(B);
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    const na = i < a.length ? ang(a[(i + 1) % a.length]) + (i + 1 === a.length ? Math.PI * 2 : 0) : Infinity;
    const nb = j < b.length ? ang(b[(j + 1) % b.length]) + (j + 1 === b.length ? Math.PI * 2 : 0) : Infinity;
    if (na <= nb) {
      triN(m, a[i % a.length], a[(i + 1) % a.length], b[j % b.length], want, colour);
      i++;
    } else {
      triN(m, b[j % b.length], b[(j + 1) % b.length], a[i % a.length], want, colour);
      j++;
    }
  }
}

/** A box from `r0` to `r1` out from the middle towards the angle `a` (from +x to +z), `half` to each side, `h` high. */
const spoke = (a, r0, r1, half, h) => {
  const [mid, long] = [(r0 + r1) / 2, (r1 - r0) / 2];
  const [x, z] = [Math.cos(a) * mid, Math.sin(a) * mid];
  return [x - long, 0, z - half, x + long, h, z + half, -a];
};

/**
 * A giant cog lying flat: eight broad teeth round a rim, a sunk web, a hub round an open bore. Settings `g`:
 * `pockets` (dark pockets painted in the web), `bolts` (round the hub), `web` (how far the web is sunk, m).
 * `look`: `paint`, `worn` (the teeth's faces), `web`, `hub`, `bolt`, `grime`.
 */
export function cogMesh(seed, size, g, look, level) {
  const [w, h] = size;
  const R = w / 2;
  const paintC = hex(look.paint);
  const m = new Mesh();
  const ring = (rad, n, y, phase = 0) => Array.from({ length: n }, (_, k) => [Math.cos(phase + (k / n) * Math.PI * 2) * rad, y, Math.sin(phase + (k / n) * Math.PI * 2) * rad]);
  if (level >= 2) {
    // An eight-sided block, its flats at the root of the teeth.
    const o = ring(3.9 / Math.cos(Math.PI / 8), 8, h, Math.PI / 8);
    for (let k = 0; k < 8; k++) {
      const [p, q] = [o[k], o[(k + 1) % 8]];
      quadN(m, [p[0], 0, p[2]], [q[0], 0, q[2]], q, p, [p[0] + q[0], 0, p[2] + q[2]], scale3(paintC, 0.8));
      triN(m, [0, h, 0], p, q, [0, 1, 0], scale3(paintC, 1));
    }
    return m;
  }
  // Solid: the rim and web as four bands round the bore, the eight teeth, each turned to its place and narrower at its tip, and the
  // rim between them. Open: the bore, from top to bottom.
  m.boxes = [
    [-2.7, 0, -3.7, 2.7, h, -1.1],
    [-2.7, 0, 1.1, 2.7, h, 3.7],
    [-3.7, 0, -2.7, -1.1, h, 2.7],
    [1.1, 0, -2.7, 3.7, h, 2.7],
    ...Array.from({ length: 8 }, (_, k) => (k * Math.PI) / 4).flatMap((a) => [spoke(a, 2.6, 4.1, 1.1, h), spoke(a, 4.1, R, 0.95, h), spoke(a + Math.PI / 8, 2.6, 3.88, 0.42, h)]),
  ];
  const r = rng(seed);
  const fine = level === 0;
  const grime = look.grime ?? 0.3;
  const steel = scale3(paintC, 1 + r.jitter(0.02));
  const wornC = hex(look.worn ?? '#9a9ea2');
  const root = 3.75;
  // The outline: per tooth its two root corners and its two tip corners, and (level 0) a point on the root between teeth.
  const outline = (y) => {
    const pts = [];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const at = (rad, t) => [rad * c - t * s, y, rad * s + t * c];
      if (fine) pts.push(at(root, -1.1), at(4.16, -0.97), at(R, -0.76), at(R, 0.76), at(4.16, 0.97), at(root, 1.1));
      else pts.push(at(root, -1.1), at(R, -0.8), at(R, 0.8), at(root, 1.1));
      if (fine) pts.push([Math.cos(a + Math.PI / 8) * root, y, Math.sin(a + Math.PI / 8) * root]);
    }
    return pts;
  };
  // Near by its upper edge is cut all round: the outline at the cut's foot, and drawn in at the top.
  const e = fine ? 0.07 : 0;
  const rim = outline(h - e);
  const top = fine ? rim.map((p, k) => {
    const [a, b] = [rim[(k + rim.length - 1) % rim.length], rim[(k + 1) % rim.length]];
    const n = [[a, p], [p, b]].map(([u, v]) => { const l = Math.hypot(v[0] - u[0], v[2] - u[2]); return [(v[2] - u[2]) / l, -(v[0] - u[0]) / l]; });
    const t = 1 + n[0][0] * n[1][0] + n[0][1] * n[1][1];
    return [p[0] - ((n[0][0] + n[1][0]) * e) / t, h, p[2] - ((n[0][1] + n[1][1]) * e) / t];
  }) : rim;
  const side = (p, n) => scale3(mix3(steel, wornC, Math.hypot(p[0], p[2]) > root + 0.2 ? 0.55 : 0.1), (0.8 + 0.1 * Math.abs(n[0])) * groundShade(p[1], 0.5, 1 - grime * 0.5));
  for (let k = 0; k < rim.length; k++) {
    const [p, q] = [rim[k], rim[(k + 1) % rim.length]];
    const mid = [(p[0] + q[0]) / 2, 0, (p[2] + q[2]) / 2];
    // (Outward: away from the centre, but a tooth's flank faces along the rim.)
    const edge = [q[0] - p[0], 0, q[2] - p[2]];
    let out = [edge[2], 0, -edge[0]];
    if (out[0] * mid[0] + out[2] * mid[2] < 0) out = [-out[0], 0, -out[2]];
    quadN(m, [p[0], 0, p[2]], [q[0], 0, q[2]], q, p, out, side);
    if (fine) quadN(m, p, q, top[(k + 1) % top.length], top[k], [out[0], Math.hypot(out[0], out[2]), out[2]], (c) => scale3(mix3(steel, wornC, Math.hypot(c[0], c[2]) > root ? 0.85 : 0.35), 1.08));
  }
  const rh = 1.15;
  const S = fine ? 20 : 8;
  // The bore's wall.
  cyl(m, 1, 0, 0, 0, h, rh, S, (p) => scale3(steel, 0.45 + 0.2 * (p[1] / h)), { inside: true });
  if (!fine) {
    zip(m, top, ring(rh, S, h), [0, 1, 0], scale3(steel, 1));
    return m;
  }
  // The top: the hub, a step down to the sunk web, a step up to the rim and the teeth.
  const dip = Math.max(0, Math.min(0.15, g.web ?? 0.1));
  const [r1, r2] = [1.95, 3.15];
  const hubC = hex(look.hub ?? look.paint);
  const webC = hex(look.web ?? look.paint);
  const quads = (A, B, want, colour) => {
    for (let k = 0; k < A.length; k++) quadN(m, A[k], A[(k + 1) % A.length], B[(k + 1) % A.length], B[k], want, colour);
  };
  const hubY = h - 0.05;
  quads(ring(rh, S, hubY), ring(r1, S, hubY), [0, 1, 0], scale3(hubC, 1.02));
  quads(ring(r1, S, h - dip), ring(r2, S, h - dip), [0, 1, 0], (p) => scale3(webC, 0.82 + 0.05 * Math.sin(Math.atan2(p[2], p[0]) * 5)));
  if (dip > 0) {
    const a = ring(r1, S, hubY);
    const b = ring(r1, S, h - dip);
    for (let k = 0; k < S; k++) quadN(m, a[k], a[(k + 1) % S], b[(k + 1) % S], b[k], [a[k][0] + a[(k + 1) % S][0], 0, a[k][2] + a[(k + 1) % S][2]], scale3(hubC, 0.6));
    const c = ring(r2, S, h);
    const e = ring(r2, S, h - dip);
    for (let k = 0; k < S; k++) quadN(m, c[k], c[(k + 1) % S], e[(k + 1) % S], e[k], [-c[k][0] - c[(k + 1) % S][0], 0, -c[k][2] - c[(k + 1) % S][2]], scale3(steel, 0.6));
  }
  // (The teeth one by one, then the rim inside them.)
  const face = (p) => scale3(mix3(steel, wornC, Math.hypot(p[0], p[2]) > root + 0.2 ? 0.4 : 0), 1.02);
  for (let k = 0; k < 8; k++) for (let j = 1; j < 5; j++) triN(m, top[k * 7], top[k * 7 + j], top[k * 7 + j + 1], [0, 1, 0], face);
  zip(m, top.filter((_, i) => i % 7 === 0 || i % 7 > 4), ring(r2, S, h), [0, 1, 0], face);
  // Dark pockets painted in the web, bolts round the hub.
  // (Between the pockets the web stands up in ribs, narrower towards the rim.)
  const np = Math.max(0, g.pockets ?? 6);
  const P = (a, rad, y, off) => [Math.cos(a) * rad - Math.sin(a) * off, y, Math.sin(a) * rad + Math.cos(a) * off];
  for (let k = 0; k < np; k++) {
    const [a0, a1] = [((k + 0.18) / np) * Math.PI * 2, ((k + 0.82) / np) * Math.PI * 2];
    const Q = (a, rad) => P(a, rad, h - dip + 0.002, 0);
    quadN(m, Q(a0, r1 + 0.22), Q(a1, r1 + 0.22), Q(a1, r2 - 0.22), Q(a0, r2 - 0.22), [0, 1, 0], scale3(webC, 0.45));
    const a = (k / np) * Math.PI * 2;
    const [y, o] = [h - 0.02, [Math.cos(a), 0, Math.sin(a)]];
    const [u, v] = [r1 - 0.03, r2 + 0.03];
    quadN(m, P(a, u, y, -0.17), P(a, u, y, 0.17), P(a, v, y, 0.1), P(a, v, y, -0.1), [0, 1, 0], scale3(steel, 1.02));
    for (const s of [-1, 1]) quadN(m, P(a, u, y, s * 0.17), P(a, v, y, s * 0.1), P(a, v, h - dip, s * 0.15), P(a, u, h - dip, s * 0.22), [-o[2] * s, 0.3, o[0] * s], scale3(steel, 0.7));
  }
  // Six-sided nuts round the hub.
  const bolt = hex(look.bolt ?? '#6a6e72');
  const nb = Math.max(0, g.bolts ?? 8);
  for (let k = 0; k < nb; k++) {
    const a = ((k + 0.5) / nb) * Math.PI * 2;
    spun(m, [Math.cos(a) * 1.55, hubY - 0.05, Math.sin(a) * 1.55], [0, 1, 0], [[0.12, 0], [0.12, 0.045], [0, 0.056]], 6, (p, n) => scale3(bolt, 0.75 + 0.35 * n[1]), { hard: [1] });
  }
  return m;
}
