// The flagpole (docs/CONTENT_PIPELINE.md, "Kit props"; asked for by St. Jasper's campus, 2026-12-22, for any parade
// ground, town hall, fort or stadium): a tall painted pole on two low steps of trim stone, with a gilt ball, and one
// large plain flag of our own (a field and one broad rising band: no country's, no school's, no letters or badge) in the
// same colour pairs as the Lamp Post with Banner. Still: nothing flutters, glows or blinks. Seeded: the stone's shades only.

import { Mesh, box, clamp01, disc, groundShade, hex, lathe, quadN, ribbon, bar, scale3 } from './geom.mjs';
import { rng } from '../env/rng.mjs';
import { cross, norm } from '../env/mesh.mjs';

/**
 * A stone step from y0 to y1, `s` metres square, in four quarters round the pole with fine joints between them, its
 * top edge eased. Its underside is left out (it stands on the ground or on the step below).
 */
function step(m, s, y0, y1, stone, r, level) {
  const X = s / 2;
  const shaded = (c) => (p) => scale3(c, groundShade(p[1], 0.12, 0.8));
  if (level >= 1) return box(m, [-X, y0, -X], [X, y1, X], shaded(stone), ['ny']);
  const e = 0.025; // the eased edge
  const j = 0.006; // half a joint
  const joint = scale3(stone, 0.55);
  // The joints: the block a hair inside the quarters, darker.
  box(m, [-X + 0.02, y0, -X + 0.02], [X - 0.02, y1 - 0.006, X - 0.02], joint, ['ny']);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const c = scale3(stone, 0.93 + 0.12 * r.next());
      const col = shaded(c);
      // Seen from above, the corner of the quarter furthest from the pole is (sx X, sz X).
      const x0 = sx * j;
      const x1 = sx * X;
      const z0 = sz * j;
      const z1 = sz * X;
      const xe = sx * (X - e);
      const ze = sz * (X - e);
      const ye = y1 - e;
      quadN(m, [x0, y1, z0], [xe, y1, z0], [xe, y1, ze], [x0, y1, ze], [0, 1, 0], col);
      quadN(m, [x1, y0, z0], [x1, y0, z1], [x1, ye, z1], [x1, ye, z0], [sx, 0, 0], col);
      quadN(m, [x0, y0, z1], [x1, y0, z1], [x1, ye, z1], [x0, ye, z1], [0, 0, sz], col);
      quadN(m, [x1, ye, z0], [x1, ye, z1], [xe, y1, ze], [xe, y1, z0], [sx, 1, 0], col);
      quadN(m, [x0, ye, z1], [x1, ye, z1], [xe, y1, ze], [x0, y1, ze], [0, 1, sz], col);
    }
  }
  return undefined;
}

/** The flag streaming from the pole to +x in a light breeze, as a still: its shape at (t along the fly, v down the hoist), both 0..1. */
function clothAt(t, v, x0, top, fly, hoist) {
  // The waves grow towards the fly, slant a little down it, and the free end hangs lower.
  const phase = t * 2.35 - v * 0.16;
  const z = Math.sin(phase * Math.PI) * (0.03 + 0.2 * t) * Math.min(1, t * 5);
  const y = top - v * hoist * (1 - 0.03 * t) - 0.2 * t * t - 0.05 * Math.sin((phase + 0.35) * Math.PI) * t;
  return [x0 + t * fly * 0.985, y, z];
}

/**
 * The flag, both faces: a field and one broad band rising from the foot of the hoist to the head of the fly. (Not a
 * level band: crimson with a level gold band is Spain's flag.)
 */
function flag(m, g, x0, top, look, level) {
  const [fly, hoist] = g.flag;
  const field = hex(look.flag);
  const band = hex(look.band);
  // Columns that meet the band's corners, a fifth in from each end (HALF of the hoist above and below its middle).
  const cols = level === 0 ? 15 : 5;
  const HALF = 0.2;
  const upper = (t) => clamp01(1 - t - HALF);
  const lower = (t) => clamp01(1 - t + HALF);
  const rows = [[() => 0, upper, field], [upper, lower, band], [lower, () => 1, field]];
  const at = (t, v) => clothAt(t, v, x0, top, fly, hoist);
  const normalAt = (t, v) => {
    const d = 0.01;
    const [a, b] = [at(Math.max(0, t - d), v), at(Math.min(1, t + d), v)];
    const [c, e] = [at(t, Math.max(0, v - d)), at(t, Math.min(1, v + d))];
    return norm(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - e[0], c[1] - e[1], c[2] - e[2]]));
  };
  for (const side of [1, -1]) {
    for (const [from, to, colour] of rows) {
      const vertex = (c, v) => {
        const t = c / cols;
        const p = at(t, v);
        const n = normalAt(t, v).map((x) => x * side);
        // The troughs of the waves a touch darker, the hem at the free end too.
        const shade = 0.93 + 0.07 * Math.cos((t * 2.35 - v * 0.16) * Math.PI * 2) - (level === 0 && c === cols ? 0.08 : 0);
        return m.vertex([p[0], p[1], p[2] + side * 0.004], n, [0, 0], scale3(colour, shade));
      };
      const ids = Array.from({ length: cols + 1 }, (_, c) => {
        const [v0, v1] = [from(c / cols), to(c / cols)];
        return v1 - v0 < 1e-6 ? [vertex(c, v0)] : [vertex(c, v0), vertex(c, v1)];
      });
      for (let c = 0; c < cols; c++) {
        const [a, b] = [ids[c][0], ids[c].at(-1)];
        const [d, e] = [ids[c + 1][0], ids[c + 1].at(-1)];
        // (Counter-clockwise seen from the side it faces; a strip that ends in a point is one triangle.)
        const put = (p, q, r) => (p === q || q === r || p === r ? undefined : side > 0 ? m.tri(p, q, r) : m.tri(p, r, q));
        put(b, e, d);
        put(b, d, a);
      }
    }
  }
}

/**
 * A flagpole. Settings `g`: `steps` ([[side, height], …], the lowest first), `foot` and `top` (the pole's radius at
 * its foot and under the ball), `ball` (its radius), `flag` ([fly, hoist]), `hang` (from the ball's middle down to the
 * flag). `look`: `stone`, `pole`, `gilt`, `flag`, `band`. The pole stands on the prop's own middle, so it is where you
 * place it; the flag reaches +x. Collides as the steps (low enough to walk up) and the pole, not as the flag.
 */
export function flagpoleMesh(seed, size, g, look, level) {
  const h = size[1];
  const m = new Mesh();
  const r = rng(seed);
  const stone = hex(look.stone ?? '#c8c0ae');
  const paint = hex(look.pole ?? '#ece8de');
  const gilt = hex(look.gilt ?? '#c39a3d');
  const boxes = [];
  let y = 0;
  for (const [s, rise] of g.steps) {
    boxes.push([-s / 2, y, -s / 2, s / 2, y + rise, s / 2]);
    if (level >= 2) box(m, [-s / 2, y, -s / 2], [s / 2, y + rise, s / 2], stone, ['ny']);
    else step(m, s, y, y + rise, stone, r, level);
    y += rise;
  }
  const mid = h - g.ball; // the ball's middle
  boxes.push([-g.foot, y, -g.foot, g.foot, h, g.foot]);
  if (level === 0) m.boxes = boxes;
  const flagTop = mid - g.hang;
  if (level >= 2) {
    // (A touch thicker from afar, where the pole is thinner than a pixel.)
    const t = g.foot * 0.8;
    box(m, [-t, y, -t], [t, mid, t], paint, ['ny', 'py']);
    box(m, [-g.ball, mid - g.ball, -g.ball], [g.ball, h, g.ball], gilt);
    flag(m, g, g.top, flagTop, look, level);
    return m;
  }
  const seg = level === 0 ? 12 : 7;
  const taper = (yy) => g.foot + (g.top - g.foot) * clamp01((yy - 3) / (mid - 3));
  // The foot: a gilt collar flared onto the stone.
  const F = g.foot;
  if (level === 0) {
    lathe(m, [[F * 2.3, y], [F * 2.3, y + 0.035], [F * 1.75, y + 0.06], [F * 1.3, y + 0.17], [F * 1.12, y + 0.24], [F, y + 0.25]], seg, () => gilt, { hard: [1, 2] });
  } else {
    lathe(m, [[F * 2.2, y], [F * 1.2, y + 0.2]], seg, () => gilt);
  }
  // The pole in three lengths, with a slim sleeve at each joint.
  const y0 = y + (level === 0 ? 0.25 : 0.1);
  const joints = [y + (mid - y) * 0.36, y + (mid - y) * 0.68];
  const profile = [[taper(y0), y0]];
  for (const j of joints) {
    const q = taper(j);
    if (level === 0) profile.push([q, j - 0.05], [q * 1.09, j - 0.045], [q * 1.09, j + 0.045], [q * 0.985, j + 0.05]);
    else profile.push([q, j]);
  }
  profile.push([g.top, mid - g.ball * 0.9]);
  lathe(m, profile, seg, () => paint, level === 0 ? { hard: [1, 2, 3, 4, 5, 6, 7, 8] } : {});
  // The truck under the ball, and the ball.
  const B = g.ball;
  if (level === 0) lathe(m, [[g.top, mid - B * 1.55], [g.top * 1.7, mid - B * 1.45], [g.top * 1.7, mid - B * 1.1], [g.top * 0.9, mid - B * 0.95]], seg, () => gilt, { hard: [1, 2] });
  const rings = level === 0 ? 6 : 4;
  const ball = [];
  for (let k = 0; k <= rings; k++) {
    const a = -Math.PI / 2 + (Math.PI * k) / rings;
    ball.push([Math.max(0.002, Math.cos(a) * B), mid + Math.sin(a) * B]);
  }
  lathe(m, ball, seg, () => gilt);
  if (level === 0) {
    disc(m, 0.0022, h, 6, gilt);
    // The halyard down the pole's back to a cleat a hand can reach, and the two clips that hold the flag.
    const rope = hex('#d8d2c0');
    const cleat = y + 1.25;
    const zr = -(g.foot + 0.03);
    for (const dx of [-0.018, 0.018]) ribbon(m, [dx, cleat, zr], [dx, mid - B * 1.3, -(g.top + 0.02)], [1, 0, 0], 0.012, rope);
    bar(m, [0, cleat - 0.1, zr - 0.012], [0, cleat + 0.1, zr - 0.012], 0.03, gilt, { ends: true });
    box(m, [-0.015, cleat - 0.02, zr - 0.02], [0.015, cleat + 0.02, -g.foot * 0.9], gilt, ['pz']);
    const hoist = g.flag[1];
    for (const yy of [flagTop - 0.06, flagTop - hoist + 0.06]) bar(m, [taper(yy) * 0.6, yy, 0], [g.top + 0.07, yy, 0], 0.03, gilt, { ends: true });
  }
  flag(m, g, g.top + 0.05, flagTop, look, level);
  return m;
}
