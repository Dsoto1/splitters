// A small memorial for a lawn (kit-prop kind `lawnmonument`, family file content/kitprops/monument.json; the owner, 29 December 2026): a slanted
// granite stone on a two-stepped base, carrying either an open bronze book or a bronze relief, a laurel wreath about a star. Both looks stand on
// the same stone, so they collide the same. The words are general: no person on it.
//
// Game space, metres: the foot is y = 0, it looks toward +z.

import { noise3 } from '../env/noise.mjs';
import { Mesh, bar, box, clamp01, hex, mix3, quadN, scale3, triN } from './geom.mjs';
import { engrave } from './lettering.mjs';
import { bronzePlate } from './plaques.mjs';

const READ = [-1, 0, 0];
const AHEAD = [0, 0, 1];

/** `look`: `on` (`book` or `relief`), `stone`, `base`, `bronze`, `patina`, `ink` (the years cut in the foot). */
export function lawnMonumentMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const near = level === 0;
  const [X, H, Z] = [size[0] / 2, size[1], size[2] / 2];
  const n1 = noise3(seed + 5);
  const [stone, base, bronze, patina] = ['stone', 'base', 'bronze', 'patina'].map((k) => hex(look[k]));
  const granite = (c, k = 1) => (p) => scale3(c, k * (1 + 0.16 * n1(p[0] * 5, p[1] * 5, p[2] * 5) - 0.12 * clamp01(1 - p[1] / 0.3)));
  const cast = (k = 1) => (p, n) => scale3(mix3(bronze, patina, clamp01(0.15 + 0.6 * n1(p[0] * 8, p[1] * 8, p[2] * 8))), k * (0.9 + 0.12 * n[1]));

  // The base, two steps, their upper edges cut.
  const foot = 0.15;
  const step = (x, z, y0, y1, k) => {
    const c = near ? 0.018 : 0;
    box(m, [-x, y0, -z], [x, y1 - c, z], granite(base, k), c ? ['ny', 'py'] : ['ny']);
    if (!c) return;
    const [a, b] = [[[-x, z], [x, z], [x, -z], [-x, -z]], [[c - x, z - c], [x - c, z - c], [x - c, c - z], [c - x, c - z]]];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      quadN(m, [a[i][0], y1 - c, a[i][1]], [a[j][0], y1 - c, a[j][1]], [b[j][0], y1, b[j][1]], [b[i][0], y1, b[i][1]], [a[i][0] + a[j][0], 1, a[i][1] + a[j][1]], granite(base, k * 1.12));
    }
    quadN(m, ...b.map(([p, q]) => [p, y1, q]), [0, 1, 0], granite(base, k));
  };
  if (level < 2) step(X, Z, 0, 0.08, 0.95);
  step(X - (level < 2 ? 0.07 : 0), Z - (level < 2 ? 0.06 : 0), level < 2 ? 0.08 : 0, foot, 1.05);

  // The stone: its side view, extruded, its front corners cut.
  const [w, zf, y1, zt, zb] = [X - 0.15, 0.31, 0.4, -0.13, -0.3];
  const side = [[zf, foot], [zf, y1], [zt, H], [zb, H - 0.02], [zb - 0.02, foot]];
  const c = near ? 0.025 : 0;
  for (let i = 0; i < 4; i++) {
    const [[z0, y0], [z2, y2]] = [side[i], side[i + 1]];
    const out = [0, z0 - z2, y2 - y0];
    quadN(m, [c - w, y0, z0], [w - c, y0, z0], [w - c, y2, z2], [c - w, y2, z2], out, granite(stone, i === 2 ? 1.1 : 1));
    if (c) for (const s of [-1, 1]) quadN(m, [s * (w - c), y0, z0], [s * w, y0, z0 - (i < 2 ? c : 0)], [s * w, y2, z2 - (i < 1 ? c : 0)], [s * (w - c), y2, z2], [s, out[1], out[2]], granite(stone, 1.1));
  }
  for (const s of [-1, 1]) {
    const p = [[zf - c, foot], [zf - c, y1], [zt, H], [zb, H - 0.02], [zb - 0.02, foot]].map(([z, y]) => [s * w, y, z]);
    quadN(m, p[0], p[1], p[3], p[4], [s, 0, 0], granite(stone, 0.95));
    triN(m, p[1], p[2], p[3], [s, 0, 0], granite(stone, 0.95));
  }
  const ink = hex(look.ink);
  if (near) engrave('1921   1962', [0, foot + 0.075, zf + 0.0015], READ, 0.1, (a, b, d, e) => quadN(m, a, b, d, e, AHEAD, ink));
  else if (level === 1) for (const x of [-0.2, 0.2]) quadN(m, [x - 0.12, foot + 0.09, zf + 0.002], [x + 0.12, foot + 0.09, zf + 0.002], [x + 0.12, foot + 0.15, zf + 0.002], [x - 0.12, foot + 0.15, zf + 0.002], AHEAD, mix3(stone, ink, 0.6));

  // What it carries is drawn upright on z = 0, from y = 0 to `long`, and laid on the slant.
  const from = m.P.length;
  const long = Math.hypot(H - y1, zf - zt);
  const [cs, sn] = [(H - y1) / long, (zf - zt) / long];
  if (look.on === 'book') {
    const [bx, b0, b1] = [0.41, 0.09, long - 0.09];
    // The boards, the block of leaves, and the two open pages, rounded toward the spine.
    box(m, [-bx - 0.03, b0 - 0.03, 0], [bx + 0.03, b1 + 0.03, 0.022], cast(0.7), ['nz']);
    const arch = (x) => 0.04 + 0.062 * Math.sin(Math.PI * Math.min(1, 0.1 + (0.85 * Math.abs(x)) / bx));
    // (The patina lies in clouds of a hand's breadth, and the pages darken evenly where they fall toward the spine and the edge.)
    const page = (y, slope) => scale3(mix3(bronze, patina, clamp01(0.25 + 0.35 * n1(3, y * 4, 1))), 2 - 2.6 * Math.abs(slope));
    const n = [6, 3, 2][level];
    for (const s of [-1, 1]) {
      for (let i = 0; i < n; i++) {
        const [a, b] = [(s * bx * i) / n, (s * bx * (i + 1)) / n];
        quadN(m, [a, b0, arch(a)], [b, b0, arch(b)], [b, b1, arch(b)], [a, b1, arch(a)], [arch(a) - arch(b) > 0 ? s : -s * 0.2, 0, 2], (p) => page(p[1], (arch(Math.abs(p[0]) + 0.01) - arch(Math.max(0, Math.abs(p[0]) - 0.01))) / 0.02));
        for (const [y, d] of [[b0, -1], [b1, 1]]) quadN(m, [a, y, 0.02], [b, y, 0.02], [b, y, arch(b)], [a, y, arch(a)], [0, d, 0], cast(0.95));
      }
      quadN(m, [s * bx, b0, 0.02], [s * bx, b1, 0.02], [s * bx, b1, arch(bx)], [s * bx, b0, arch(bx)], [s, 0, 0], cast(0.95));
    }
    const words = [[0.22, ["ST. JASPER'S", 'MILITARY', 'ACADEMY']], [-0.22, ['IN', 'MEMORY']]]; // (Its reader's left is +x.)
    const bright = scale3(bronze, 3.4);
    for (const [x, rows] of words) rows.forEach((text, k) => {
      const tall = rows.length > 2 ? 0.038 : 0.06;
      const y = (b0 + b1) / 2 + (rows.length / 2 - 1 - k) * tall * 1.75 + tall * 0.4;
      if (near) engrave(text, [x, y, 0], READ, tall, (a, b, d, e) => quadN(m, ...[a, b, d, e].map((p) => [p[0], p[1], arch(p[0]) + 0.004]), AHEAD, bright));
      else if (level === 1) quadN(m, ...[[-0.13, 0.2], [0.13, 0.2], [0.13, 0.7], [-0.13, 0.7]].map(([dx, dy]) => [x + dx, y + dy * tall, 0.106]), AHEAD, scale3(bronze, 2.2));
    });
  } else {
    // A plate with a laurel wreath about a five-pointed star.
    const [px, p0, p1] = [0.42, 0.05, long - 0.05];
    bronzePlate(m, [-px, p0, px, p1], 0, 0.02, [['IN MEMORY', 0.066, p0 + 0.075]], bronze, level);
    const [cy, R] = [p0 + (p1 - p0) * 0.6, 0.2];
    const n = [9, 5, 0][level];
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
      const a = Math.PI * (0.06 + (0.83 * i) / n);
      const at = [s * R * Math.sin(a), cy - R * Math.cos(a)];
      const go = [s * Math.cos(a), Math.sin(a)];
      for (const turn of near ? [-1, 1] : [0]) {
        // A leaf: a rib raised between two halves.
        const [d, l] = [turn * 0.55, near ? 0.085 : 0.12];
        const v = [go[0] * Math.cos(d) - go[1] * Math.sin(d), go[0] * Math.sin(d) + go[1] * Math.cos(d)];
        const [wx, wy] = [-v[1] * l * 0.24, v[0] * l * 0.24];
        const [mid, tip] = [[at[0] + v[0] * l * 0.45, at[1] + v[1] * l * 0.45], [at[0] + v[0] * l, at[1] + v[1] * l]];
        for (const e of [-1, 1]) {
          const edge = [mid[0] + e * wx, mid[1] + e * wy, 0.021];
          triN(m, [at[0], at[1], 0.026], edge, [mid[0], mid[1], 0.036], [0, 0, 1], cast(1.5 + 0.25 * e));
          triN(m, edge, [tip[0], tip[1], 0.022], [mid[0], mid[1], 0.036], [0, 0, 1], cast(1.5 + 0.25 * e));
        }
      }
    }
    if (level < 2) for (let i = 0; i < 10; i++) {
      const p = (k) => { const a = (Math.PI * k) / 5; const q = k % 2 ? 0.042 : 0.105; return [q * Math.sin(a), cy + q * Math.cos(a), 0.021]; };
      triN(m, p(i), p(i + 1), [0, cy, 0.05], [0, 0, 1], cast(i % 2 ? 2 : 1.45));
    }
    if (near) for (const s of [-1, 1]) bar(m, [s * 0.05, cy - R - 0.035, 0.03], [-s * 0.035, cy - R + 0.03, 0.03], 0.014, cast(1.5));
  }
  for (let i = from; i < m.P.length; i += 3) {
    const [y, z, ny, nz] = [m.P[i + 1], m.P[i + 2] + 0.001, m.N[i + 1], m.N[i + 2]];
    m.P[i + 1] = y1 + y * cs + z * sn;
    m.P[i + 2] = zf - y * sn + z * cs;
    m.N[i + 1] = ny * cs + nz * sn;
    m.N[i + 2] = nz * cs - ny * sn;
  }
  if (near) {
    const at = (y) => zf - ((y - y1) / (H - y1)) * (zf - zt) + 0.045;
    const steps = [0, 1, 2, 3, 4].map((k) => y1 + ((H - y1) * k) / 4);
    m.boxes = [[-X, 0, -Z, X, 0.08, Z], [0.07 - X, 0.08, 0.06 - Z, X - 0.07, foot, Z - 0.06], [-w, foot, zb - 0.02, w, y1, zf], ...[0, 1, 2, 3].map((k) => [-w, steps[k], zb - 0.02, w, steps[k + 1], at(steps[k])])];
  }
  return m;
}
