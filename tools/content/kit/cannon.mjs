// A gun for a parade ground, a battlement or a quay (kit-prop type `monument`, docs/CONTENT_PIPELINE.md, "Kit props"; 2026-12-27):
// a short, thick naval gun on its oak carriage. Drawn here from numbers; no badge, no maker's mark, no text. It fires nothing.
//
// It is cover: what a shot can strike is as big as on the piece it stands in for (tools/content/compare-pieces.mts). Parts
// run on into each other by 2 cm and more, so that the sun's shadow map finds no light between them (leaks.mjs of the camp kit).

import { noise3 } from '../env/noise.mjs';
import { Mesh, box, clamp01, cyl, groundShade, hex, lathe, mix3, quadN, scale3 } from './geom.mjs';
import { along, fan, fill } from './vessel.mjs';

/** Where `cyl` along x wants its middle: [the first of the other two axes, the second]. */
const pinAt = (y, z) => [y, z];

/** A turned part lying along z, its axis at height `y`: `profile` [[radius, z], …] from its rear end forward. */
function lying(m, y, profile, seg, colour, hard) {
  const t = new Mesh();
  const at = (p) => [p[0], y - p[2], p[1]];
  lathe(t, profile, seg, (p, n, band) => colour(at(p), band), { phase: Math.PI / seg, hard });
  for (const [A, off] of [[t.P, y], [t.N, 0]]) for (let i = 0; i < A.length; i += 3) [A[i + 1], A[i + 2]] = [off - A[i + 2], A[i + 1]];
  m.append(t);
}

/** A plank's outline in z and y ([[z, y], …], seen from +x, round it either way) with a thickness from `x0` out to `x1`. */
function slab(m, line, x0, x1, middle, colour, inner) {
  const s = Math.sign(x1 - x0);
  const mid = line.reduce((a, q) => [a[0] + q[0] / line.length, a[1] + q[1] / line.length], [0, 0]);
  const low = Math.min(...line.map((q) => q[1]));
  fan(m, line.map(([z, y]) => [x1, y, z]), [s, 0, 0], (p) => colour(p), [x1, middle[1], middle[0]]);
  if (inner) fan(m, line.map(([z, y]) => [x0, y, z]), [-s, 0, 0], (p) => colour(p, 0.7), [x0, middle[1], middle[0]]);
  for (let i = 0; i < line.length; i++) {
    const [a, b] = [line[i], line[(i + 1) % line.length]];
    // Which way the edge looks: down at its foot, up on a step, else away from the outline's middle.
    const n = [0, b[0] - a[0], a[1] - b[1]];
    const k = n[1] * ((a[1] + b[1]) / 2 - mid[1]) + n[2] * ((a[0] + b[0]) / 2 - mid[0]);
    const up = a[1] === b[1] && a[1] === low ? -Math.sign(n[1]) : Math.abs(n[1]) > Math.abs(n[2]) ? Math.sign(n[1]) : Math.sign(k);
    quadN(m, [x0, a[1], a[0]], [x1, a[1], a[0]], [x1, b[1], b[0]], [x0, b[1], b[0]], scale3(n, up), (p) => colour(p, 1.1));
  }
}

/**
 * The gun. Settings `g`: `axis` (the bore's height), `barrel` [[radius, z], …] from the knob at its rear to the muzzle's rim,
 * `creases` (which of its corners are sharp), `far` and `farthest` the same outline with fewer corners, `bore` [radius, how deep], `bed`
 * [half its width, its rear, its front, its height], `cheek` { line [[z, y], …], from, to (x) }, `pin` [z, radius, how far out]
 * (the trunnions), `trucks` [[z …], radius, from, to (x)], `boxes`. `look`: `iron`, `worn`, `wood`, `dark`, `strap`.
 */
export function cannonMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [iron, worn, wood, dark, strap] = [look.iron, look.worn, look.wood, look.dark, look.strap].map(hex);
  const [n1, n2] = [noise3(seed + 3), noise3(seed + 17)];
  const metal = (p, k = 1) => scale3(mix3(iron, worn, clamp01(0.1 + 0.6 * n1(p[0] * 5, p[1] * 5, p[2] * 4))), k * groundShade(p[1], 0.7, 0.78));
  const oak = (p, k = 1) => scale3(mix3(wood, dark, clamp01(0.3 + 0.6 * n2(p[0] * 9, p[1] * 11, p[2] * 2.2))), k * groundShade(p[1], 0.3, 0.72));
  const bands = (p) => scale3(strap, (0.92 + 0.16 * n1(p[0] * 9, p[1] * 9, p[2] * 9)) * groundShade(p[1], 0.3, 0.8));
  // The barrel, its muzzle's face and the bore going in.
  const line = [g.barrel, g.far, g.farthest][level];
  const [bore, deep] = g.bore;
  const mouth = line[line.length - 1][1];
  const hole = level === 0 ? [[bore, mouth], [bore, mouth - deep], [0.002, mouth - deep]] : level === 1 ? [[bore, mouth], [0.002, mouth - 0.02]] : [[0.002, mouth]];
  const rim = line.length - 1;
  lying(m, g.axis, [...line, ...hole], [10, 8, 6][level], (p, band) => metal(p, band > rim ? 0.22 : band === rim ? 1.08 : 1), level === 0 ? [...g.creases, rim, rim + 1, rim + 2] : [rim, rim + 1]);
  // The bed: two courses of timber.
  const [bx, b0, b1, bh] = g.bed;
  if (level === 0) {
    along(m, [0, 0, 1], () => {
      box(m, [-bx + 0.012, 0, b0 + 0.02], [bx - 0.012, bh * 0.5, b1 - 0.02], (p) => oak(p, 0.85), ['ny', 'py']);
      box(m, [-bx, bh * 0.5 - 0.02, b0], [bx, bh, b1], (p) => oak(p), ['ny']);
    });
  } else box(m, [-bx, 0, b0], [bx, bh, b1], (p) => oak(p, 0.95), ['ny']);
  for (const s of [-1, 1]) {
    // The cheeks, stepped down towards the rear, and the iron over the trunnions.
    const { line: side, from, to } = g.cheek;
    const cut = level === 0 ? side : g.cheek.far;
    along(m, [0, 0, 1], () => slab(m, cut, s * from, s * to, g.cheek.middle, oak, level === 0));
    const [pz, pr, out] = g.pin;
    if (level < 2) cyl(m, 0, ...pinAt(g.axis, pz), s * 0.36, s * out, pr, [6, 5][level], (p) => metal(p, 0.95), { caps: '1' });
    if (level === 0) {
      const top = g.cheek.cap;
      box(m, [Math.min(s * (from - 0.01), s * (to + 0.012)), top - 0.05, pz - 0.15], [Math.max(s * (from - 0.01), s * (to + 0.012)), top + 0.022, pz + 0.15], bands, ['ny']);
      for (const z of g.straps) quadN(m, [s * (bx + 0.006), 0.015, z - 0.035], [s * (bx + 0.006), 0.015, z + 0.035], [s * (bx + 0.006), bh - 0.01, z + 0.035], [s * (bx + 0.006), bh - 0.01, z - 0.035], [s, 0, 0], bands);
    }
    // The trucks: four small wheels cut from the solid.
    const [zs, tr, t0, t1] = g.trucks;
    if (level === 0) {
      for (const z of zs) {
        cyl(m, 0, ...pinAt(tr, z), s * t0, s * t1, tr, 8, (p) => oak(p, 1.05), { caps: '1' });
        fan(m, Array.from({ length: 6 }, (_, k) => [s * (t1 + 0.004), tr + 0.05 * Math.sin((k * Math.PI) / 3), z + 0.05 * Math.cos((k * Math.PI) / 3)]), [s, 0, 0], (p) => bands(p));
      }
    }
  }
  return Object.assign(fill(m, size), { boxes: g.boxes });
}
