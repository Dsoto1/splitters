// Round-lidded chests (kit-prop type `supply`, docs/CONTENT_PIPELINE.md, "Kit props"; docs/coordination/2027-01-01-last-old-pieces.md): one builder, a
// plain one with straps and a heavy one bound in iron at both ends. Shut, both; they break as the old chests do, and hold nothing.
import { noise3 } from '../env/noise.mjs';
import { rng } from '../env/rng.mjs';
import { bare, box, clamp01, groundShade, hex, mix3, quadN, scale3 } from './geom.mjs';
import { spun } from './house.mjs';
import { piece } from './oddments.mjs';
import { along, sheet, tube } from './vessel.mjs';

/**
 * A chest along x, its lock to +z. Settings `g`: `lid` (the height it starts at), `bind` [[x0, x1, how far it stands out] …] (iron round it at those
 * places, mirrored), `lock` [half its width, y0, y1], `feet` (their height), `ring` (handles at its ends). `look`: `wood`, `dark`, `iron`, `worn`, `lock`.
 */
export const roundChestMesh = piece((m, seed, [w, h, d], g, look, level) => {
  const near = level === 0;
  const r = rng(seed);
  const n = noise3(seed + 5);
  const [wood, dark, iron, worn, brass] = [look.wood, look.dark, look.iron, look.worn, look.lock].map(hex);
  const W = (k = 1, tone = 0.3) => (p) => scale3(mix3(wood, dark, clamp01(tone + 0.45 * n(p[0] * 5, p[1] * 17, p[2] * 17))), k * groundShade(p[1], 0.25, 0.7));
  const I = (k = 1) => (p) => scale3(mix3(iron, worn, clamp01(0.15 + 0.6 * n(p[0] * 9, p[1] * 9, p[2] * 9))), k * groundShade(p[1], 0.25, 0.75));
  const out = Math.max(...g.bind.map((b) => b[2]));
  const [X, Z] = [w / 2 - g.end, d / 2 - out];
  const y0 = g.feet;
  // Its outline in z and y: a straight side, then the lid's round; `o` outside the boards.
  const top = h - out;
  const arc = [6, 4, 3][level];
  const round = (o) => Array.from({ length: arc * 2 + 1 }, (_, i) => { const a = (i / (arc * 2)) * Math.PI; const e = (v, p) => Math.sign(v) * Math.abs(v) ** p; return [(Z + o) * e(Math.cos(a), 0.8), g.lid + (top - g.lid + o) * Math.abs(Math.sin(a)) ** 0.8]; });
  // The box: boards with a dark joint between them, a little narrower at the foot.
  const lean = 0.94;
  const zAt = (y) => Z * (lean + ((1 - lean) * (y - y0)) / (g.lid - y0));
  const courses = near ? 3 : 1;
  for (let i = 0; i < courses; i++) {
    const [a, b] = [y0 + ((g.lid - y0) * i) / courses, y0 + ((g.lid - y0) * (i + 1)) / courses - (near ? 0.006 : 0)];
    const c = W(1 + (near ? r.jitter(0.12) : 0), 0.25 + (near ? r.jitter(0.12) : 0));
    for (const s of [-1, 1]) {
      along(m, [1, 0, 0], () => quadN(m, [-X, a, s * zAt(a)], [X, a, s * zAt(a)], [X, b, s * zAt(b)], [-X, b, s * zAt(b)], [0, 0, s], c));
      along(m, [0, 0, 1], () => quadN(m, [s * X, a, -zAt(a)], [s * X, a, zAt(a)], [s * X, b, zAt(b)], [s * X, b, -zAt(b)], [s, 0, 0], c));
      if (near) { quadN(m, [-X, b, s * zAt(b)], [X, b, s * zAt(b)], [X, b + 0.006, s * zAt(b)], [-X, b + 0.006, s * zAt(b)], [0, 0, s], scale3(dark, 0.35)); quadN(m, [s * X, b, -zAt(b)], [s * X, b, zAt(b)], [s * X, b + 0.006, zAt(b)], [s * X, b + 0.006, -zAt(b)], [s, 0, 0], scale3(dark, 0.35)); }
    }
  }
  sheet(m, [[-X, y0, -zAt(y0)], [X, y0, -zAt(y0)], [X, y0, zAt(y0)], [-X, y0, zAt(y0)]], [0, -1, 0], scale3(dark, 0.4));
  // The lid: a board to each facet, its ends of one piece.
  const L = round(0);
  for (let i = 0; i + 1 < L.length; i++) {
    const [a, b] = [L[i], L[i + 1]];
    along(m, [1, 0, 0], () => quadN(m, [-X, a[1], a[0]], [X, a[1], a[0]], [X, b[1], b[0]], [-X, b[1], b[0]], [0, a[0] - b[0], b[1] - a[1]], W(near ? 1.04 + r.jitter(0.14) : 1.03, 0.25)));
  }
  for (const s of [-1, 1]) along(m, [0, 0, 1], () => sheet(m, L.map(([z, y]) => [s * X, y, z]), [s, 0, 0], W(0.92, 0.35)));
  if (near) for (const s of [-1, 1]) along(m, [1, 0, 0], () => box(m, s > 0 ? [-X, g.lid - 0.022, Z - 0.004] : [-X, g.lid - 0.022, -Z - 0.01], s > 0 ? [X, g.lid + 0.016, Z + 0.01] : [X, g.lid + 0.016, -Z + 0.004], W(0.85, 0.5)));
  // The iron: a hoop round it at each place, down to the floor where it is a foot.
  for (const [x0, x1, o] of g.bind) for (const s of [-1, 1]) {
    const [u, v] = [Math.min(s * x0, s * x1), Math.max(s * x0, s * x1)];
    const P = [[(Z + o) * (g.foot ? 1 : lean), g.foot ? 0 : y0 + 0.002], ...round(o), [-(Z + o) * (g.foot ? 1 : lean), g.foot ? 0 : y0 + 0.002]];
    const Q = [[(Z - 0.004) * lean, P[0][1]], ...round(-0.004), [-(Z - 0.004) * lean, P[0][1]]];
    const c = g.foot === 'wood' ? W(0.95, 0.5) : I();
    bare(m, () => { for (let i = 0; i + 1 < P.length; i++) {
      const [a, b, A, B] = [P[i], P[i + 1], Q[i], Q[i + 1]];
      quadN(m, [u, a[1], a[0]], [v, a[1], a[0]], [v, b[1], b[0]], [u, b[1], b[0]], [0, a[0] - b[0], b[1] - a[1]], c);
      if (level < 2) for (const [x, e] of [[u, -1], [v, 1]]) quadN(m, [x, a[1], a[0]], [x, b[1], b[0]], [x, B[1], B[0]], [x, A[1], A[0]], [e, 0, 0], (p) => scale3(c(p), 0.85));
      // Nail heads, one to a facet.
      if (near && g.nails && i % 2 === 0) { const t = [0, (a[1] + b[1]) / 2, (a[0] + b[0]) / 2]; const nn = [0, a[0] - b[0], b[1] - a[1]]; for (const x of x1 - x0 > 0.1 ? [u + 0.03, v - 0.03] : [(u + v) / 2]) spun(m, [x, t[1], t[2]], nn, [[0.012, -0.001], [0.009, 0.007], [0.001, 0.009]], 5, (p) => I(1.35)(p)); }
    } });
  }
  // Feet under a chest whose hoops don't reach the floor.
  if (!g.foot) for (const a of [-1, 1]) for (const b of [-1, 1]) { const [cx, cz] = [a * (X - 0.05), b * (Z * lean - 0.05)]; box(m, [cx - 0.05, 0, cz - 0.05], [cx + 0.05, y0 + 0.001, cz + 0.05], W(0.8, 0.6), ['py', 'ny']); }
  // The lock: a plate with a hasp over the lid's edge, its keyhole.
  const [k, l0, l1] = g.lock;
  const zl = Z + 0.006;
  bare(m, () => {
    box(m, [-k, l0, zl - 0.02], [k, l1, zl + g.lockOut], (p) => scale3(brass, 0.85 + 0.3 * n(p[0] * 20, p[1] * 20, 1)), ['nz']);
    if (!near) return;
    box(m, [-k * 0.5, l1 - 0.03, zl - 0.02], [k * 0.5, l1 + 0.075, zl + g.lockOut * 0.6], (p) => scale3(I(1.1)(p), 1), ['nz']);
    const z = zl + g.lockOut + 0.003; const y = (l0 + l1) / 2 - 0.008;
    sheet(m, Array.from({ length: 6 }, (_, i) => [Math.cos((i / 6) * 2 * Math.PI) * 0.011, y + 0.012 + Math.sin((i / 6) * 2 * Math.PI) * 0.011, z]), [0, 0, 1], [0.005, 0.005, 0.005]);
    sheet(m, [[-0.004, y + 0.0035, z], [0.004, y + 0.0035, z], [0.008, y - 0.024, z], [-0.008, y - 0.024, z]], [0, 0, 1], [0.005, 0.005, 0.005]);
    // A drop handle at each end.
    for (const s of [-1, 1]) { const x = s * X; const yh = g.lid - 0.07; const q = [[x, yh, -0.085], [x + s * 0.022, yh - 0.01, -0.085], [x + s * 0.024, yh - 0.07, -0.06], [x + s * 0.024, yh - 0.07, 0.06], [x + s * 0.022, yh - 0.01, 0.085], [x, yh, 0.085]]; tube(m, q, 0.0085, 5, I(1.1)); for (const z2 of [-0.085, 0.085]) spun(m, [x, yh, z2], [s, 0, 0], [[0.022, 0], [0.018, 0.008], [0.001, 0.009]], 6, (p) => I(1)(p), { hard: [1] }); }
  });
});
