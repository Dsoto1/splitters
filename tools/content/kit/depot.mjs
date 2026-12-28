// Yards, docks and depots (kit-prop type `depot`, docs/CONTENT_PIPELINE.md, "Streets and yards"; 2026-12-28): a square guard
// frame low and tall, a floodlight mast, a yard lamp, a pallet, a fuel tank with its pump, a storage tank, a steel water
// tower and two army trucks that stand, each the size of the old pack's piece it is to follow. Paint, rust, zinc, concrete
// and canvas are vertex colours; no marks, no numbers, no words. The lamps' glass shines at night (`panes`: kit/lamps.mjs).

import { rng } from '../env/rng.mjs';
import { noise3 } from '../env/noise.mjs';
import { Mesh, bar, box, clamp01, groundShade, hex, mix3, quadN, scale3 } from './geom.mjs';
import { along, fill, ringAt, sheet, skin, tube } from './vessel.mjs';
import { paints, turned } from './train.mjs';
import { concrete, lit, shell, stack } from './roads.mjs';
import { apart } from './coplanar.mjs';

/** How far a layer stands off what is under it at the middle and the far level (m): the depth buffer tells no less apart from there (kit/coplanar.mjs). */
const APART = [0, 0.0085, 0.033];

/**
 * A bar of one cross-section along x (`axis` 0: the outline's points are [z, y]) or along z (2: [x, y]), from `t0` to `t1`:
 * one flat face to each edge of the outline, which goes round once, and both ends. `colour(p)`, or `colours[edge]` instead.
 */
export function prism(m, axis, outline, t0, t1, colour, { ends = true, skip = [], only = null } = {}) {
  const at = ([u, y], t) => (axis === 0 ? [t, y, u] : [u, y, t]);
  const mid = outline.reduce((s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length], [0, 0]);
  const area = outline.reduce((s, p, i) => { const q = outline[(i + 1) % outline.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
  outline.forEach((p, i) => {
    if (skip.includes(i)) return;
    const q = outline[(i + 1) % outline.length];
    const k = area > 0 ? 1 : -1;
    const [nu, ny] = [(q[1] - p[1]) * k, (p[0] - q[0]) * k];
    quadN(m, at(p, t0), at(q, t0), at(q, t1), at(p, t1), axis === 0 ? [0, ny, nu] : [nu, ny, 0], only?.[i] ?? colour);
  });
  if (!ends) return mid;
  for (const [t, s] of [[t0, -1], [t1, 1]]) sheet(m, outline.map((p) => at(p, t)), axis === 0 ? [s, 0, 0] : [0, 0, s], colour);
  return mid;
}

/**
 * The guard frame: four posts in sockets with a rail round their heads and a knee at every corner, as they stand round
 * pumps and pillars; one crouches behind it, sees and shoots through it. `g`: `foot` [half a socket's width, its height],
 * `post` half a post's width, `rail` [its height, its thickness], `knee`, `band` [where the dark band sits, from and to],
 * `cast` (the sockets are concrete), `boxes`.
 */
export function guardFrameMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const [w, h] = size;
  const [f, top] = g.foot;
  const p = g.post;
  const near = level === 0;
  const at = w / 2 - f;
  const foot = g.cast ? concrete(seed, look.base)() : c.iron(1.05);
  const [tall, thick] = g.rail;
  for (const x of [-at, at]) for (const z of [-at, at]) {
    stack(m, [x, z], near ? [[f, 0], [f, top - 0.03], [f - 0.03, top]] : [[f, 0], [f, top]], foot);
    const [b0, b1] = g.band;
    if (level < 2) for (const [y0, y1, col] of [[top - 0.02, b0, c.paint(1)], [b0, b1, c.trim(1)], [b1, h, c.paint(1)]]) box(m, [x - p, y0, z - p], [x + p, y1, z + p], col, ['ny', ...(y1 === h ? [] : ['py'])]);
    else box(m, [x - p, top - 0.01, z - p], [x + p, h, z + p], c.paint(1), ['ny']);
    if (near && !g.cast) for (const [a, b] of [[1, 1], [-1, -1]]) turned(m, 'y', [x + a * (f - 0.035), 0, z + b * (f - 0.035)], [[0.016, top - 0.03], [0.016, top + 0.012], [0, top + 0.012]], 5, c.steel(1));
  }
  const [r0, r1] = [h - tall, h - 0.012];
  for (const s of [-at, at]) {
    box(m, [-at + p, r0, s - thick / 2], [at - p, r1, s + thick / 2], c.paint(1.03), ['px', 'nx']);
    box(m, [s - thick / 2, r0, -at + p], [s + thick / 2, r1, at - p], c.paint(1.03), ['pz', 'nz']);
    if (level === 2) continue;
    for (const q of [-1, 1]) {
      const t = thick * 0.62;
      bar(m, [q * (at - p + 0.01), r0 - g.knee, s], [q * (at - p - g.knee), r0 + 0.01, s], t, c.paint(0.95));
      bar(m, [s, r0 - g.knee, q * (at - p + 0.01)], [s, r0 + 0.01, q * (at - p - g.knee)], t, c.paint(0.95));
    }
  }
  return Object.assign(fill(m, size), { boxes: g.boxes });
}

/** A pole in a concrete foot, with a box for its switch and a conduit up from the ground: `r` [its radius below, above] up to `top`. */
function mast(m, z, r, top, f, c, look, seed, level) {
  const near = level === 0;
  stack(m, [0, z], near ? [[f, 0], [f, 0.12], [f - 0.045, 0.17]] : [[f, 0], [f, 0.17]], concrete(seed, look.base)());
  turned(m, 'y', [0, 0, z], [[r[0] + 0.05, 0.16], [r[0] + 0.05, 0.19], [r[0], 0.2], [r[1], top], [0, top + 0.02]].slice(level === 2 ? 2 : 0), near ? 10 : level === 1 ? 6 : 4, c.paint(1));
  if (!near) return;
  box(m, [r[0] - 0.03, 1.15, z - 0.075], [r[0] + 0.09, 1.5, z + 0.075], c.trim(1), ['nx']);
  tube(m, [[r[0] + 0.03, 0.16, z], [r[0] + 0.03, 1.16, z]], 0.018, 5, c.steel(0.9));
}

/**
 * The floodlight mast: a crossbar along z with a pair of floods at either end, one looking down to −x, one to +x. `g`:
 * `r` the pole's radii, `bar` the crossbar's height, `wide` half a flood's width, `boxes`.
 */
export function floodMastMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const [w, h, d] = size;
  const near = level === 0;
  mast(m, 0, g.r, g.bar, w / 2, c, look, seed, level);
  const end = d / 2 - 0.05;
  box(m, [-0.03, g.bar - 0.03, -end], [0.03, g.bar + 0.03, end], c.steel(1));
  if (level < 2) for (const s of [-1, 1]) bar(m, [s * 0.003, g.bar - 0.5, 0], [s * 0.003, g.bar - 0.03, s * 0.5], 0.035, c.steel(0.9)); // (They meet at the pole: 6 mm apart, not in one plane.)
  const X = w / 2;
  const [glass, y] = [hex(look.glass), h];
  for (const q of [-1, 1]) {
    const [z0, z1] = [q * (d / 2) - (q > 0 ? 2 * g.wide : 0), q * (d / 2) + (q < 0 ? 2 * g.wide : 0)];
    for (const s of [-1, 1]) {
      // Housing, hood and glass from the side: the glass runs from the hood's lip down and in.
      const P = [[0.035, y - 0.07], [0.11, y], [X, y - 0.1], [0.085, y - 0.4], [0.035, y - 0.34]].map(([a, b]) => [s * a, b]);
      prism(m, 2, P, z0, z1, c.iron(1.1), { skip: [2] });
      const [a, b] = [P[2], P[3]];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = [(s * Math.abs(a[1] - b[1])) / L, -Math.abs(a[0] - b[0]) / L, 0];
      const at = (t, z) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z];
      const rim = near ? 0.12 : 0;
      const e = near ? 0.035 : 0;
      if (near) for (const [t0, t1, u0, u1] of [[0, rim, z0, z1], [1 - rim, 1, z0, z1], [rim, 1 - rim, z0, z0 + e], [rim, 1 - rim, z1 - e, z1]]) quadN(m, at(t0, u0), at(t0, u1), at(t1, u1), at(t1, u0), n, c.iron(1.3));
      lit(m, [at(rim, z0 + e), at(rim, z1 - e), at(1 - rim, z1 - e), at(1 - rim, z0 + e)], n, glass, 1);
      if (near) for (let i = 1; i < 6; i++) { // Cooling ribs on its back.
        const z = z0 + ((z1 - z0) * i) / 6;
        box(m, [Math.min(s * 0.02, s * 0.036), y - 0.31, z - 0.007], [Math.max(s * 0.02, s * 0.036), y - 0.1, z + 0.007], c.iron(1), [s > 0 ? 'px' : 'nx']);
      }
    }
  }
  if (near) for (let i = 0; i < 9; i++) bar(m, [i % 2 ? 0.04 : -0.04, 2 + i * 0.35, 0], [i % 2 ? 0.19 : -0.19, 2 + i * 0.35, 0], 0.02, c.steel(0.85), { ends: true });
  return Object.assign(fill(m, size), { boxes: g.boxes });
}

/** The yard lamp: a pole at z = `g.at` with a swan neck and a wide enamel shade over the yard (towards −z). `g`: `r`, `shade` [radius, its rim's height, its crown's], `boxes`. */
export function yardLampMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const [w, h] = size;
  const near = level === 0;
  const top = h - 0.42;
  mast(m, g.at, g.r, top, w / 2, c, look, seed, level);
  const [R, rim, crown] = g.shade;
  const zl = -size[2] / 2 + R;
  const D = g.at - zl;
  const path = [[0, top - 0.1, g.at], [0, h - 0.16, g.at - 0.03], [0, h - 0.035, g.at - D * 0.22], [0, h - 0.022, g.at - D * 0.55], [0, h - 0.1, g.at - D * 0.88], [0, crown, zl]];
  tube(m, near ? path : level === 1 ? [path[0], path[2], path[3], path[5]] : [path[0], path[2], path[5]], near ? 0.024 : 0.028, near ? 6 : 3, c.paint(1));
  const seg = near ? 14 : level === 1 ? 8 : 5;
  turned(m, 'y', [0, 0, zl], [[R, rim], [R, rim + 0.012], [R * 0.72, rim + 0.05], [0.07, crown - 0.07], [0.055, crown], [0, crown + 0.01]].slice(0, level === 2 ? 1 : 6).concat(level === 2 ? [[0, crown]] : []), seg, c.trim(1.05));
  // Under it: the white enamel, and the lamp in the middle.
  const inside = scale3(hex(look.glass), 0.82);
  const [r1, y1] = [R * 0.5, rim + 0.045];
  const A = ringAt(R - 0.004, rim + 0.001, seg).map(([x, y, z]) => [x, y, z + zl]);
  const B = ringAt(r1, level === 2 ? rim + 0.002 : y1, seg).map(([x, y, z]) => [x, y, z + zl]);
  for (let k = 0; k < seg; k++) lit(m, [A[k], A[(k + 1) % seg], B[(k + 1) % seg], B[k]], [0, -1, 0], inside, 0.45);
  lit(m, B, [0, -1, 0], hex(look.glass), 1);
  return Object.assign(fill(m, size), { boxes: g.boxes });
}

/** The pallet: boards on three slats, nine blocks, three runners. `g`: `boards` how many on top, `t` a board's thickness, `boxes`. */
export function palletMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const r = rng(seed);
  const n = noise3(seed + 5);
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const [wood, dark] = [hex(look.wood), hex(look.dark)];
  const plank = (tone) => (p) => scale3(mix3(wood, dark, clamp01(tone + 0.35 * n(p[0] * 9, p[1] * 9, p[2] * 2.5))), groundShade(p[1], 0.14, 0.72));
  const t = g.t;
  const near = level === 0;
  along(m, [0, 0, 1], () => {
    const wide = (w - (g.boards - 1) * 0.045) / g.boards;
    if (level === 2) box(m, [-X, h - t, -Z], [X, h, Z], plank(0.35), ['ny']);
    else for (let i = 0; i < g.boards; i++) {
      const x = -X + i * (wide + 0.045);
      const [a, b] = near && i % 3 ? [r.range(0, 0.012), r.range(0, 0.012)] : [0, 0];
      box(m, [x, h - t, -Z + a], [x + wide, h - (near && i % 2 ? 0.002 : 0), Z - b], plank(near ? r.range(0, 0.6) : 0.3), near ? [] : ['ny']);
    }
    for (const x of [-X + 0.05, 0, X - 0.05]) box(m, [x - 0.05, 0, -Z + 0.004], [x + 0.05, t, Z - 0.004], plank(near ? r.range(0.2, 0.7) : 0.4), ['ny', ...(level === 2 ? ['py'] : [])]);
  });
  if (level === 2) box(m, [-X + 0.01, t, -Z + 0.01], [X - 0.01, h - t, Z - 0.01], scale3(dark, 0.45), ['py', 'ny']);
  else {
    along(m, [1, 0, 0], () => { for (const z of [-Z + 0.055, 0, Z - 0.055]) box(m, [-X + 0.004, h - 2 * t, z - 0.05], [X - 0.004, h - t, z + 0.05], plank(near ? r.range(0.1, 0.6) : 0.4), ['py']); });
    for (const x of [-X + 0.052, 0, X - 0.052]) for (const z of [-Z + 0.058, 0, Z - 0.058]) box(m, [x - 0.045, t, z - 0.045], [x + 0.045, h - 2 * t, z + 0.045], plank(near ? r.range(0.2, 0.8) : 0.5), ['py', 'ny']);
  }
  return Object.assign(fill(m, size), { boxes: g.boxes });
}

/** A ladder up a wall that faces `out` (unit vector in x, z): foot at `o`, `tall` high, half `wide` across, its rungs `step` apart. */
function ladder(m, o, out, tall, wide, step, c, near) {
  const side = [-out[1], out[0]];
  const at = (s, y) => [o[0] + side[0] * s * wide, o[1] + y, o[2] + side[1] * s * wide];
  for (const s of [-1, 1]) bar(m, at(s, 0), at(s, tall), 0.04, c.steel(0.95), { ends: near, up: [out[0], 0, out[1]] });
  for (let y = step * 0.8; y < tall - 0.05; y += step) bar(m, at(-0.98, y), at(0.98, y), 0.026, c.steel(0.9));
}

/**
 * The fuel tank: a lying drum with round ends on two saddles, straps over it, a ladder, a hatch and a vent on top, and a pump
 * at its −x end with a hose. `g`: `from`, `to` the drum's ends (x), `r`, `y` its middle, `saddles` their x, `pump` [from x, to x, top], `boxes`.
 */
export function fuelTankMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const [w, h, d] = size;
  const near = level === 0;
  const { from: a, to: b, r, y } = g;
  const seg = near ? 20 : level === 1 ? 10 : 6;
  const dome = near ? [[0, 0], [r * 0.5, 0.035], [r * 0.85, 0.12], [r, 0.26]] : level === 1 ? [[0, 0], [r * 0.7, 0.06], [r, 0.24]] : [[0, 0.02], [r, 0.12]];
  const rows = [...dome.map(([q, t]) => [q, a + t]), ...[...dome].reverse().map(([q, t]) => [q, b - t])];
  // (Smooth over the ends: the drum is drawn as a grid of rings.)
  const shade = (p) => { const k = c.paint(1)(p); return scale3(k, 0.82 + 0.18 * clamp01((p[1] - y + r) / r)); };
  const rings = rows.filter(([q]) => q > 0).map(([q, t]) => Array.from({ length: seg }, (_, k) => { const u = ((k + (seg % 4 ? 0.5 : 0)) / seg) * Math.PI * 2; return [t, y + Math.cos(u) * q, -Math.sin(u) * q]; }));
  const cap = (ring, x, s) => { const n = [s, 0, 0]; const mid = m.vertex([x, y, 0], n, [0, 0], shade([x, y, 0], n)); const ids = ring.map((p) => m.vertex(p, n, [0, 0], shade(p, n))); for (let k = 0; k < seg; k++) { const [i, j] = [ids[k], ids[(k + 1) % seg]]; if (s > 0) m.tri(mid, j, i); else m.tri(mid, i, j); } };
  skin(m, rings, shade, { wrap: true });
  cap(rings[0], a, -1);
  cap(rings[rings.length - 1], b, 1);
  for (const x of g.saddles) {
    stack(m, [x, 0], [[0.24, 0, d / 2], [0.24, 0.11, d / 2]], concrete(seed, look.base)());
    const web = [[-r * 0.86, 0.1], [r * 0.86, 0.1], [r * 0.8, y - r * 0.42], [-r * 0.8, y - r * 0.42]];
    prism(m, 0, web, x - 0.07, x + 0.07, c.iron(1.05), { skip: [0, 2] });
    if (level < 2) turned(m, 'x', [0, y, 0], [[r - 0.02, x - 0.045], [r + 0.012, x - 0.045], [r + 0.012, x + 0.045], [r - 0.02, x + 0.045]], seg, c.iron(1.1), { phase: seg % 4 ? Math.PI / seg : 0 });
  }
  const mid = (g.saddles[0] + g.saddles[1]) / 2;
  if (level < 2) {
    turned(m, 'y', [mid + 0.35, 0, 0], [[0.23, y + r - 0.05], [0.23, h - 0.06], [0.25, h - 0.06], [0.25, h - 0.03], [0, h - 0.02]], near ? 12 : 6, c.iron(1.15));
    turned(m, 'y', [a + 0.5, 0, 0], [[0.035, y + r - 0.05], [0.035, h - 0.05], [0.07, h - 0.05], [0.07, h - 0.01], [0, h]], near ? 8 : 4, c.steel(1));
    ladder(m, [mid + 0.35, 0, r + 0.1], [0, 1], y + r - 0.05, 0.2, near ? 0.3 : 0.6, c, near);
  } else box(m, [mid + 0.15, y + r - 0.1, -0.2], [mid + 0.55, h, 0.2], c.iron(1.15), ['ny']);
  // The pump: a cabinet with a dial and a hose hung on its side; a pipe from the drum's foot.
  const [p0, p1, top] = g.pump;
  const px = (p0 + p1) / 2;
  stack(m, [px, 0], [[(p1 - p0) / 2, 0, 0.32], [(p1 - p0) / 2, 0.11, 0.32]], concrete(seed, look.base)());
  box(m, [p0 + 0.09, 0.1, -0.21], [p1 - 0.09, top, 0.21], c.trim(1), ['ny']);
  if (level < 2) {
    box(m, [p0 + 0.065, top - 0.02, -0.235], [p1 - 0.065, top + 0.05, 0.235], c.iron(1.1));
    tube(m, near ? [[a + 0.35, y - r * 0.9, 0], [a + 0.35, 0.3, 0], [a + 0.28, 0.22, 0], [p1 - 0.1, 0.22, 0]] : [[a + 0.35, y - r * 0.9, 0], [a + 0.35, 0.22, 0], [p1 - 0.1, 0.22, 0]], 0.04, near ? 7 : 4, c.steel(0.9));
  }
  if (near) {
    box(m, [p0 + 0.075, top - 0.46, -0.15], [p0 + 0.092, top - 0.14, 0.15], c.iron(0.9), ['px']);
    quadN(m, [p0 + 0.071, top - 0.41, -0.11], [p0 + 0.071, top - 0.41, 0.11], [p0 + 0.071, top - 0.2, 0.11], [p0 + 0.071, top - 0.2, -0.11], [-1, 0, 0], scale3(hex(look.dial ?? '#d8d4c4'), 0.95));
    tube(m, [[px, top - 0.2, 0.2], [px - 0.02, top - 0.12, 0.29], [px - 0.09, top - 0.5, 0.3], [px - 0.02, 0.36, 0.3], [px + 0.1, 0.42, 0.29], [px + 0.13, top - 0.42, 0.26], [px + 0.12, top - 0.3, 0.24]], 0.017, 5, c.iron(0.8));
    box(m, [px + 0.085, top - 0.34, 0.2], [px + 0.15, top - 0.14, 0.28], c.steel(0.9));
  }
  return Object.assign(fill(m, size), { boxes: g.boxes });
}

/**
 * The storage tank: a round tank of welded rings on a concrete one, a low roof with a railing round it, and on its −z side a
 * ladder in a cage, a manhole and the inlet with its valve. `g`: `at` its middle (z), `r`, `wall` the wall's height, `boxes`.
 */
export function storageTankMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const [w, h, d] = size;
  const near = level === 0;
  const { at: z0, r, wall } = g;
  const seg = near ? 32 : level === 1 ? 16 : 10;
  const O = [0, 0, z0];
  const streak = noise3(seed + 9);
  const coat = (k) => (p, n) => scale3(c.paint(k)(p, n), 1 - 0.14 * clamp01(streak(Math.atan2(p[0], p[2] - z0) * 9, p[1] * 0.35, 3) + 0.2));
  turned(m, 'y', O, [[w / 2, 0], [w / 2, 0.2], [r - 0.06, 0.2]], seg, concrete(seed, look.base)());
  const lift = (wall - 0.2) / 3;
  // The wall runs on behind its beads, into the foot and up under the roof: no seam lets the sun in.
  turned(m, 'y', O, [[r, 0.14], [r, wall + 0.02]], seg, coat(1));
  if (near) for (const i of [1, 2]) { const y = 0.2 + lift * i; turned(m, 'y', O, [[r - 0.03, y - 0.02], [r + 0.016, y - 0.012], [r + 0.016, y + 0.012], [r - 0.03, y + 0.02]], seg, coat(1)); }
  turned(m, 'y', O, level === 2 ? [[r + 0.02, wall - 0.01], [0, g.roof]] : [[r - 0.05, wall - 0.02], [r + 0.07, wall - 0.02], [r + 0.07, wall + 0.05], [0, g.roof + 0.02]], seg, coat(0.96));
  if (level < 2) turned(m, 'y', O, [[0.42, g.roof - 0.08], [0.42, g.roof + 0.12], [0.46, g.roof + 0.1], [0.46, g.roof + 0.15], [0, g.roof + 0.19]], near ? 16 : 8, coat(0.96)); // (The vent.)
  // The railing: posts and two rails.
  const R = r - 0.08;
  const edge = wall + 0.05;
  const posts = near ? 16 : level === 1 ? 8 : 0;
  const round = (y) => ringAt(R, y, seg).map(([x, q, z]) => [x, q, z + z0]);
  for (const y of near ? [h - 0.02, edge + (h - edge) * 0.52] : [h - 0.02]) tube(m, round(y), 0.02, 3, c.steel(1), { closed: true, phase: Math.PI / 3 });
  for (const [x, , z] of ringAt(R, 0, posts || 1)) if (posts) bar(m, [x, edge - 0.02, z + z0], [x, h - 0.02, z + z0], 0.036, c.steel(0.95));
  // On its −z side.
  const face = z0 - r;
  if (level < 2) {
    ladder(m, [0.95, 0, face - 0.12 + (r - Math.sqrt(r * r - 0.95 * 0.95))], [0, -1], h - 0.15, 0.21, near ? 0.3 : 0.6, c, near);
    turned(m, 'z', [-1.05, 0.78, 0], [[0, face - 0.03], [0.34, face - 0.03], [0.34, face + 0.02], [0.27, face + 0.04], [0.27, face + 0.4]], near ? 16 : 8, c.iron(1.15));
    if (near) for (const [x, y] of Array.from({ length: 8 }, (_, k) => { const u = ((k + 0.5) / 8) * Math.PI * 2; return [-1.05 + Math.cos(u) * 0.3, 0.78 + Math.sin(u) * 0.3]; })) turned(m, 'z', [x, y, 0], [[0, face - 0.055], [0.022, face - 0.055], [0.022, face - 0.028]], 5, c.steel(0.9));
  }
  // The inlet: up out of the ground, a bend, a valve with its wheel, into the wall.
  const zp = -d / 2 + 0.16;
  tube(m, near ? [[0, 0, zp], [0, 0.42, zp], [0, 0.55, zp + 0.05], [0, 0.6, zp + 0.18], [0, 0.6, face + 0.1]] : [[0, 0, zp], [0, 0.6, zp], [0, 0.6, face + 0.1]], 0.11, near ? 10 : level === 1 ? 6 : 4, c.trim(1));
  if (level < 2) {
    turned(m, 'y', [0, 0, zp], [[0.11, 0], [0.16, 0], [0.16, 0.05], [0.11, 0.05]], near ? 10 : 6, c.iron(1.1));
    turned(m, 'z', [0, 0.6, 0], [[0.1, zp + 0.22], [0.16, zp + 0.22], [0.16, zp + 0.27], [0.1, zp + 0.27]], near ? 10 : 6, c.iron(1.1));
  }
  if (near) {
    turned(m, 'y', [0, 0, zp], [[0.1, 0.24], [0.15, 0.24], [0.15, 0.36], [0.1, 0.36]], 10, c.iron(1.15));
    turned(m, 'z', [0, 0.3, 0], [[0.16, zp - 0.16], [0.16, zp - 0.135], [0.125, zp - 0.135], [0.125, zp - 0.16], [0.16, zp - 0.16]], 12, c.trim(1.2));
    for (const [u, z] of [[0, zp - 0.1475], [Math.PI / 2, zp - 0.143]]) bar(m, [Math.cos(u) * 0.14, 0.3 + Math.sin(u) * 0.14, z], [-Math.cos(u) * 0.14, 0.3 - Math.sin(u) * 0.14, z], 0.02, c.trim(1.1));
    tube(m, [[0, 0.3, zp - 0.15], [0, 0.3, zp]], 0.022, 5, c.steel(0.9));
  }
  return Object.assign(fill(m, size), { boxes: g.boxes });
}

/**
 * The steel water tower: four legs that lean in, struts and crossed rods between them, a walk with a railing, the tank with
 * its hoops under a pointed roof, the pipe down its middle and a ladder. `g`: `feet` [x, z], `head` [x, z] where the legs end
 * under `deck` (height), `tank` [radius, foot, top], `tiers` the struts' heights, `boxes`.
 */
export function waterTowerMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const [w, h, d] = size;
  const near = level === 0;
  const [[fx, fz], [hx, hz], deck] = [g.feet, g.head, g.deck];
  const leg = (sx, sz, y) => { const t = y / deck; return [sx * (fx + (hx - fx) * t), y, sz * (fz + (hz - fz) * t)]; };
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    stack(m, [sx * fx, sz * fz], near ? [[w / 2 - fx, 0], [w / 2 - fx, 0.22], [w / 2 - fx - 0.07, 0.3]] : [[w / 2 - fx, 0], [w / 2 - fx, 0.3]], concrete(seed + sx, look.base)());
    tube(m, [leg(sx, sz, 0.26), leg(sx, sz, deck)], near ? 0.115 : 0.12, near ? 8 : 4, c.iron(1.1));
    if (near) stack(m, [leg(sx, sz, 0.3)[0], leg(sx, sz, 0.3)[2]], [[0.2, 0.29], [0.2, 0.33]], c.iron(1));
  }
  const ys = [0.45, ...g.tiers, deck - 0.12];
  const faces = [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]];
  const lift = (i) => (i % 2 ? 0.014 : 0); // (Neighbours meet inside a leg: not in one plane.)
  if (level < 2) for (const [f, [a, b]] of faces.entries()) {
    for (const y of g.tiers) bar(m, leg(...a, y + lift(f)), leg(...b, y + lift(f)), near ? 0.09 : 0.1, c.iron(1.05));
    for (let i = 0; i + 1 < ys.length; i++) {
      bar(m, leg(...a, ys[i]), leg(...b, ys[i + 1]), near ? 0.03 : 0.04, c.steel(0.8));
      if (near) bar(m, leg(...b, ys[i]), leg(...a, ys[i + 1]), 0.03, c.steel(0.78));
    }
  } else for (const [f, [a, b]] of faces.entries()) { const y = g.tiers[g.tiers.length - 1] + lift(f); bar(m, leg(...a, y), leg(...b, y), 0.12, c.iron(1.05)); }
  const seg = near ? 20 : level === 1 ? 10 : 6;
  const R = d / 2;
  const [r, t0, t1] = g.tank;
  turned(m, 'y', [0, 0, 0], [[0, deck - 0.06], [R - 0.06, deck - 0.06], [R - 0.06, deck + 0.08], [r - 0.1, deck + 0.08]], seg, c.iron(1.05));
  const coat = (k) => c.paint(k);
  const hoops = near ? [0.18, 0.5, 0.82] : [];
  turned(m, 'y', [0, 0, 0], [[r, deck + 0.02], [r, t1 + 0.02]], seg, coat(1)); // (It runs on behind its hoops, into the walk and the roof.)
  for (const q of hoops) { const y = t0 + (t1 - t0) * q; turned(m, 'y', [0, 0, 0], [[r - 0.03, y - 0.036], [r + 0.025, y - 0.03], [r + 0.025, y + 0.03], [r - 0.03, y + 0.036]], seg, c.trim(1)); }
  turned(m, 'y', [0, 0, 0], level === 2 ? [[r + 0.12, t1 - 0.02], [0, h]] : [[r - 0.07, t1 - 0.03], [r + 0.14, t1 - 0.03], [r + 0.14, t1 + 0.02], [0, h - 0.24]], seg, c.roof(1.05));
  if (level < 2) turned(m, 'y', [0, 0, 0], [[0.12, h - 0.4], [0.12, h - 0.11], [0.16, h - 0.12], [0, h]], near ? 10 : 5, c.roof(1.02)); // (Its cap.)
  if (level < 2) {
    const ring = (y) => ringAt(R - 0.02, y, seg);
    for (const y of near ? [deck + 1, deck + 0.55] : [deck + 1]) tube(m, ring(y), 0.02, 3, c.steel(1), { closed: true });
    for (const [x, , z] of ringAt(R - 0.02, 0, near ? 14 : 7)) bar(m, [x, deck + 0.05, z], [x, deck + 1, z], 0.036, c.steel(0.95));
    tube(m, [[0, 0, 0], [0, deck, 0]], near ? 0.15 : 0.16, near ? 10 : 5, c.trim(0.95));
  }
  if (near) {
    turned(m, 'y', [0, 0, 0], [[0.3, 0], [0.3, 0.12], [0.15, 0.13]], 10, concrete(seed, look.base)());
    // The ladder leans with the legs of the +x side up to the walk, then stands against the tank.
    const [a, b] = [leg(1, 0, 0.3), leg(1, 0, deck)];
    for (const s of [-1, 1]) bar(m, [a[0] + 0.12, 0.05, s * 0.2], [b[0] + 0.12, deck + 0.02, s * 0.2], 0.04, c.steel(0.95), { up: [1, 0, 0] });
    for (let y = 0.35; y < deck; y += 0.32) { const x = a[0] + 0.12 + ((b[0] - a[0]) * (y - 0.05)) / (deck - 0.03); bar(m, [x, y, -0.2], [x, y, 0.2], 0.026, c.steel(0.9)); }
    ladder(m, [r + 0.1, deck + 0.08, 0], [1, 0], t1 - deck - 0.15, 0.2, 0.32, c, true);
  }
  return Object.assign(fill(m, size), { boxes: g.boxes });
}

/** A wheel standing on the ground at (x, z), `wide` wide, its outer face towards `s` (±1 on x). */
function tyre(m, x, z, r, wide, s, c, level) {
  const seg = level === 0 ? 16 : level === 1 ? 8 : 6;
  const phase = Math.PI; // (A corner at the bottom at every level.)
  const O = [0, r, z];
  const [a, b] = [x - wide / 2, x + wide / 2];
  const q = level === 0 ? 0.045 : 0;
  const rubber = c.iron(0.62);
  const [ra, rb] = s > 0 ? [0, r * 0.6] : [r * 0.6, 0]; // (Its inner side is closed.)
  const ring = level === 0 ? [[ra, a], [r - q, a], [r, a + q], [r, b - q], [r - q, b], [rb, b]] : [[ra, a], [r, a], [r, b], [rb, b]];
  // ('x': V is z, U is y: phase half a turn puts a corner straight down.)
  turned(m, 'x', O, ring, seg, rubber, { phase });
  const out = s > 0 ? b : a;
  const dish = level === 0 ? [[r * 0.6, 0], [r * 0.52, -0.05], [r * 0.24, -0.05], [r * 0.2, 0.03], [0, 0.04]] : [[r * 0.6, 0], [0, -0.02]];
  const rows = dish.map(([k, t]) => [k, out + s * t]);
  turned(m, 'x', O, s > 0 ? rows : [...rows].reverse(), seg, c.paint(0.85), { phase });
}

/**
 * The army truck, its front towards −z: bonnet, cab, a bed on four wheels, and over the bed a canvas on hoops (`g.cover`) or a
 * flat deck with stakes. `g`: `bed` [its height, from z, to z], `side` the boards' height, `cab` [from z, to z, its roof],
 * `hood` its height, `r` the wheels' radius, `axles` their z, `boxes`.
 */
export function armyTruckMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const [w, h, d] = size;
  const near = level === 0;
  const [X, Z] = [w / 2, d / 2];
  const [bed, b0, b1] = g.bed;
  const [c0, c1, roof] = g.cab;
  const glass = hex(look.glass);
  const pane = (p) => scale3(glass, 0.8 + 0.7 * clamp01((p[1] - 1.45) / 0.8));
  // Frame, axles, wheels.
  for (const x of [-0.4, 0.4]) box(m, [x - 0.05, 0.6, -Z + 0.12], [x + 0.05, 0.78, Z - 0.05], c.iron(0.9), level === 2 ? ['nx', 'px'] : []);
  g.axles.forEach((z, i) => {
    for (const s of [-1, 1]) {
      const wide = i ? 0.5 : 0.28;
      tyre(m, s * (X - 0.05 - wide / 2), z, g.r, wide, s, c, level);
    }
    if (level < 2) tube(m, [[-X + 0.3, g.r, z], [X - 0.3, g.r, z]], 0.07, 5, c.iron(0.85));
    if (near) turned(m, 'x', [0, g.r, z], [[0, -0.2], [0.13, -0.12], [0.16, 0], [0.13, 0.12], [0, 0.2]], 8, c.iron(0.9));
  });
  // The nose: bonnet, grille, lamps, bumper; a flat wing over either wheel that comes down to the step.
  const H = 0.6;
  prism(m, 0, [[-Z + 0.13, 0.78], [-Z + 0.13, g.hood - 0.12], [-Z + 0.22, g.hood - 0.03], [c0 + 0.05, g.hood + 0.06], [c0 + 0.05, 0.78]], -H, H, c.paint(1.03), { skip: [3] });
  box(m, [-X + 0.06, 0.5, -Z], [X - 0.06, 0.74, -Z + 0.1], c.iron(1.05));
  const wing = [[-Z + 0.14, 0.92], [-Z + 0.3, 1.12], [c0 - 0.02, 1.12], [c0 + 0.2, 0.72], [c1 - 0.05, 0.72], [c1 - 0.05, 0.66], [c0 + 0.16, 0.66], [c0 - 0.06, 1.05], [-Z + 0.33, 1.05], [-Z + 0.19, 0.89]];
  if (level < 2) for (const s of [-1, 1]) {
    const [a, b] = s > 0 ? [H - 0.01, X - 0.02] : [-X + 0.02, -H + 0.01];
    wing.forEach((p, i) => { const q = wing[(i + 1) % wing.length]; const n = [0, p[0] - q[0], q[1] - p[1]]; quadN(m, [a, p[1], p[0]], [a, q[1], q[0]], [b, q[1], q[0]], [b, p[1], p[0]], n.map((v) => -v), c.paint(0.95)); });
    const o = s > 0 ? b : a; // (Its outer rim, piece by piece: the outline isn't convex.)
    for (const [i, j] of [[0, 9], [1, 8], [2, 7], [3, 6]]) { const [p, q, u, v] = [wing[i], wing[i + 1], wing[j - 1], wing[j]]; quadN(m, [o, p[1], p[0]], [o, q[1], q[0]], [o, u[1], u[0]], [o, v[1], v[0]], [s, 0, 0], c.paint(0.95)); }
    box(m, [s > 0 ? 0.66 : -0.98, 0.94, -Z + 0.14], [s > 0 ? 0.98 : -0.66, 1.0, -Z + 0.34], c.iron(1), []);
    turned(m, 'z', [s * 0.82, 1.09, 0], [[0, -Z + 0.17], [0.09, -Z + 0.17], [0.11, -Z + 0.19], [0.1, -Z + 0.34], [0, -Z + 0.36]], near ? 10 : 6, (p) => (p[2] < -Z + 0.18 ? scale3(hex(look.lamp ?? '#d8d4c4'), 0.95) : c.iron(1.1)(p)));
  } else for (const s of [-1, 1]) box(m, [s > 0 ? H : -X + 0.02, 1.0, -Z + 0.14], [s > 0 ? X - 0.02 : -H, 1.12, c0], c.paint(0.95), ['ny']);
  if (near) {
    const zf = -Z + 0.122;
    box(m, [-0.44, 0.84, zf], [0.44, g.hood - 0.16, zf + 0.01], c.iron(0.5), ['pz']);
    for (let i = 0; i < 8; i++) { const x = -0.385 + i * 0.11; box(m, [x - 0.022, 0.86, zf - 0.022], [x + 0.022, g.hood - 0.18, zf], c.paint(0.98), ['pz']); }
    for (const s of [-1, 1]) { // Tow hooks; a line where the bonnet opens.
      tube(m, [[s * 0.42, 0.62, -Z + 0.02], [s * 0.42, 0.62, -Z - 0.0], [s * 0.42, 0.7, -Z + 0.03]], 0.02, 4, c.iron(0.8));
      box(m, [s * H - (s > 0 ? 0 : 0.006), 1.26, -Z + 0.25], [s * H + (s > 0 ? 0.006 : 0), 1.275, c0 - 0.02], c.iron(0.7), [s > 0 ? 'nx' : 'px']);
    }
  }
  // The cab: raked windscreen, doors, a flat roof with a lip.
  const K = 0.97;
  const front = [[c0, 0.74], [c0, g.hood + 0.04], [c0 + 0.17, roof - 0.06]];
  prism(m, 0, [...front, [c1, roof - 0.06], [c1, 0.74]], -K, K, c.paint(1), { skip: [2] });
  const lip = near ? 0.03 : 0.012;
  box(m, [-K - lip, roof - 0.07, c0 + 0.14 - lip], [K + lip, roof, c1 + lip * 0.6], c.paint(1.06), near ? [] : ['ny']);
  {
    const [p, q] = [front[1], front[2]];
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const n = [0, (q[0] - p[0]) / L, -(q[1] - p[1]) / L];
    const at = (x, t, o = 0.008) => [x, p[1] + (q[1] - p[1]) * t + n[1] * o, p[0] + (q[0] - p[0]) * t + n[2] * o];
    for (const [x0, x1] of level === 2 ? [[-0.86, 0.86]] : [[-0.88, -0.04], [0.04, 0.88]]) {
      quadN(m, at(x0, 0.12), at(x1, 0.12), at(x1, 0.88), at(x0, 0.88), n, pane);
      if (near) bar(m, at(x0 + 0.16, 0.1, 0.02), at(x0 + 0.5, 0.66, 0.02), 0.014, c.iron(0.8));
    }
    for (const s of [-1, 1]) {
      const x = s * (K + 0.008);
      const y0 = g.hood + 0.12;
      const y1 = roof - 0.16;
      const slope = (y) => c0 + (0.17 * (y - g.hood - 0.04)) / (roof - 0.1 - g.hood);
      quadN(m, [x, y0, slope(y0) + 0.1], [x, y0, c1 - 0.14], [x, y1, c1 - 0.14], [x, y1, slope(y1) + 0.08], [s, 0, 0], pane);
      if (!near) continue;
      const line = (a, b) => box(m, [Math.min(s * K, s * (K + 0.006)), a[0], a[1]], [Math.max(s * K, s * (K + 0.006)), b[0], b[1]], c.iron(0.75), [s > 0 ? 'nx' : 'px']);
      line([0.8, c0 + 0.07], [y0 - 0.05, c0 + 0.083]); line([0.8, c1 - 0.083], [roof - 0.12, c1 - 0.07]); line([0.787, c0 + 0.07], [0.8, c1 - 0.07]);
      box(m, [Math.min(s * K, s * (K + 0.035)), y0 - 0.16, c1 - 0.3], [Math.max(s * K, s * (K + 0.035)), y0 - 0.125, c1 - 0.16], c.steel(0.85));
      // The mirror on its arm.
      tube(m, [[s * K, y0 + 0.05, c0 + 0.1], [s * (X - 0.1), y0 + 0.12, c0 - 0.02], [s * (X - 0.1), y0 + 0.34, c0 - 0.02]], 0.012, 4, c.iron(0.9));
      box(m, [s * (X - 0.1) - 0.075, y0 + 0.12, c0 - 0.045], [s * (X - 0.1) + 0.075, y0 + 0.4, c0 - 0.02], c.iron(0.95));
    }
    if (near) {
      quadN(m, [-0.42, roof - 0.55, c1 + 0.006], [0.42, roof - 0.55, c1 + 0.006], [0.42, roof - 0.2, c1 + 0.006], [-0.42, roof - 0.2, c1 + 0.006], [0, 0, 1], pane);
      // Under the door on the left the tank, on the right a box; the exhaust behind the cab.
      turned(m, 'z', [-0.78, 0.62, 0], [[0, c0 + 0.32], [0.17, c0 + 0.32], [0.17, c1 - 0.06], [0, c1 - 0.06]], 10, c.paint(0.8));
      box(m, [0.6, 0.45, c0 + 0.32], [0.95, 0.7, c1 - 0.06], c.paint(0.8));
      tube(m, [[0.86, 0.7, c1 + 0.05], [0.86, roof - 0.15, c1 + 0.05], [0.86, roof - 0.02, c1 + 0.1]], 0.035, 7, c.iron(1));
    }
  }
  // The bed.
  const wood = look.wood ? c.plank(0.4, 1) : c.paint(0.9);
  if (near) along(m, [0, 0, 1], () => { for (let i = 0; i < 7; i++) { const [a, b] = [-X + 0.04 + (i * (w - 0.08)) / 7, -X + 0.04 + ((i + 1) * (w - 0.08)) / 7]; box(m, [a + 0.004, bed - 0.06, b0 + 0.01], [b - 0.004, bed, b1 - 0.01], look.wood ? c.plank(0.15 + 0.1 * ((i * 3) % 5), 1) : c.paint(0.88 + 0.02 * (i % 3)), ['ny']); } });
  else box(m, [-X + 0.04, bed - 0.06, b0 + 0.01], [X - 0.04, bed, b1 - 0.01], wood, ['ny']);
  box(m, [-X + 0.01, bed - 0.17, b0], [X - 0.01, bed - 0.055, b1 - 0.012], c.paint(0.9));
  if (level < 2) for (let i = 0; i < 3; i++) { const z = b0 + 0.3 + (i * (b1 - b0 - 0.6)) / 2; box(m, [-X + 0.1, bed - 0.28, z - 0.05], [X - 0.1, bed - 0.165, z + 0.05], c.iron(0.9), ['py']); }
  const T = bed + g.side;
  if (g.cover) {
    // Boards all round, then the canvas over four hoops, hanging a little between them.
    for (const s of [-1, 1]) {
      box(m, [s > 0 ? X - 0.05 : -X + 0.012, bed - 0.01, b0], [s > 0 ? X - 0.012 : -X + 0.05, T, b1], c.paint(1), ['ny']);
      if (near) for (let i = 0; i <= 5; i++) { const z = b0 + 0.05 + (i * (b1 - b0 - 0.1)) / 5; box(m, [s > 0 ? X - 0.014 : -X, bed + 0.02, z - 0.03], [s > 0 ? X : -X + 0.014, T - 0.02, z + 0.03], c.paint(0.85), [s > 0 ? 'nx' : 'px']); }
    }
    for (const [z0, z1, s] of [[b0, b0 + 0.05, -1], [b1 - 0.05, b1, 1]]) box(m, [-X + 0.05, bed - 0.01, z0], [X - 0.05, T, z1], c.paint(0.97), ['ny', 'px', 'nx']);
    const cloth = noise3(seed + 31);
    const canvas = hex(look.canvas);
    const weave = (k) => (p) => scale3(canvas, k * (0.94 + 0.12 * cloth(p[0] * 1.6, p[1] * 1.6, p[2] * 1.6) + 0.05 * cloth(p[0] * 9, p[1] * 9, p[2] * 9)) * (0.8 + 0.2 * clamp01((p[1] - T) / (h - T))));
    const arch = near ? [[1, 0], [0.995, 0.55], [0.97, 0.76], [0.86, 0.9], [0.62, 0.975], [0, 1], [-0.62, 0.975], [-0.86, 0.9], [-0.97, 0.76], [-0.995, 0.55], [-1, 0]] : [[1, 0], [0.98, 0.72], [0.72, 0.95], [-0.72, 0.95], [-0.98, 0.72], [-1, 0]];
    const spans = near ? 6 : level === 1 ? 3 : 1;
    const foot = T - 0.1;
    const rowAt = (z, sag) => arch.map(([u, v]) => [u * (X - 0.012 - sag * 0.7), foot + v * (h - foot - (v > 0.8 ? sag : 0)), z]);
    const P = Array.from({ length: spans + 1 }, (_, i) => rowAt(b0 + 0.03 + (i * (b1 - b0 - 0.06)) / spans, near && i % 2 ? 0.045 : 0));
    shell(m, P, weave(1), [0, 1, 0]);
    // Its two ends hang down shut; a strap across the rear one.
    for (const [z, s, row] of [[b0 + 0.03, -1, P[0]], [b1 - 0.03, 1, P[P.length - 1]]]) sheet(m, row.map(([x, y]) => [x, y, z]), [0, 0, s], weave(0.86));
    if (near) {
      const z = b1 - 0.028;
      for (const x of [-0.55, 0, 0.55]) box(m, [x - 0.018, foot + 0.05, z], [x + 0.018, h - 0.22, z + 0.008], weave(0.62), ['nz']);
    }
  } else {
    // A headboard behind the cab with an open rack over it, a low rail with stakes along both sides.
    box(m, [-X + 0.03, bed - 0.01, b0 + 0.02], [X - 0.03, g.board, b0 + 0.07], c.paint(0.97), ['ny']);
    for (const x of near ? [-X + 0.065, -0.4, 0.4, X - 0.065] : [-X + 0.065, X - 0.065]) box(m, [x - 0.04, bed, b0 + 0.01], [x + 0.04, g.head - 0.04, b0 + 0.1], c.paint(0.86), ['ny']);
    for (const y of level === 2 ? [g.head] : [g.head, (g.head + g.board) / 2]) box(m, [-X + 0.018, y - 0.07, b0], [X - 0.018, y, b0 + 0.11], c.paint(0.9));
    for (const s of [-1, 1]) {
      box(m, [s > 0 ? X - 0.06 : -X, bed - 0.01, b0], [s > 0 ? X : -X + 0.06, T, b1], c.paint(1), ['ny']);
      if (near) for (let i = 0; i < 4; i++) { const z = b0 + 0.45 + (i * (b1 - b0 - 0.75)) / 3; box(m, [s > 0 ? X - 0.1 : -X + 0.055, bed, z - 0.04], [s > 0 ? X - 0.055 : -X + 0.1, T - 0.01, z + 0.04], c.iron(1), ['ny', s > 0 ? 'px' : 'nx']); }
    }
    if (near) for (const x of [-0.7, 0.7]) for (const z of [b0 + 0.9, b1 - 0.6]) turned(m, 'y', [x, 0, z], [[0.05, bed - 0.01], [0.05, bed + 0.012], [0.03, bed + 0.012], [0.03, bed + 0.004], [0, bed + 0.004]], 8, c.steel(0.9));
  }
  if (near) for (const s of [-1, 1]) { // Tail lamps and mud flaps.
    box(m, [s * 0.95 - 0.1, bed - 0.155, b1 - 0.012], [s * 0.95 + 0.1, bed - 0.075, b1], hex('#7d1c17'), ['nz']);
    box(m, [s * 0.95 - 0.24, 0.3, g.axles[1] + g.r + 0.1], [s * 0.95 + 0.24, bed - 0.16, g.axles[1] + g.r + 0.115], c.iron(0.7));
  }
  return Object.assign(fill(apart(m, APART[level]), size), { boxes: g.boxes });
}
