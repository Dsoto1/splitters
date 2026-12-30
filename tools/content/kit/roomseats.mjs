// The rooms' first furniture, drawn again (kit-prop types `sofa`, `seat`, `table`; the owner, 29 December 2026: what was made in the size of the old
// pack's pieces has to look good and as if it belonged here; docs/coordination/2026-12-29-kit-refresh.md). Size, solid and how each breaks are the first
// versions'; what is drawn is by the maker of the house set (kit/house.mjs): stuffed parts with round edges and a cord along the seams, tapered and
// turned legs, backs that lean, framed fronts and pulls one can read. The looks of a piece differ in their parts too, not in colour alone (`set`).
// From farther off each keeps its outline: backs still lean, legs stand in, for about the triangles the first versions had.
//
// Game space, metres; the front (+z) is where the sitter looks, a desk's drawers too.

import { cross, norm, sub } from '../env/mesh.mjs';
import { rng } from '../env/rng.mjs';
import { Mesh, bare, box, clamp01, groundShade, hex, quadN, scale3, standIn, triN } from './geom.mjs';
import { apart, layerStep } from './coplanar.mjs';
import { woodTone } from './crate.mjs';
import { seatMesh } from './furniture.mjs';
import { covered, spun } from './house.mjs';
import { along, fill, sheet, skin, tube } from './vessel.mjs';

const lerp = (p, q, t) => p + (q - p) * t;

/** A block from a lower rectangle to an upper one, [x0, z0, x1, z1, y] each: its sides (but for `skip`: 'nz' 'px' 'pz' 'nx') and its top (but for 'py'). */
export function slab(m, a, b, colour, skip = []) {
  const at = ([x0, z0, x1, z1, y]) => [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]];
  const [P, Q] = [at(a), at(b)];
  [['nz', [0, 0, -1]], ['px', [1, 0, 0]], ['pz', [0, 0, 1]], ['nx', [-1, 0, 0]]].forEach(([side, n], k) => { if (!skip.includes(side)) quadN(m, P[k], P[(k + 1) % 4], Q[(k + 1) % 4], Q[k], n, colour); });
  if (!skip.includes('py')) quadN(m, ...Q, [0, 1, 0], colour);
}

/** A sofa's far shapes: the back leans and the arms fall as they do near by; from afar the arms, the seat and the cushions are one block before the back. */
function farSofa(m, size, g, look, col, cushion, level) {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const zb = -Z + g.back;
  if (level > 1) {
    slab(m, [-X, -Z + 0.03, X, zb, 0], [-X + 0.03, -Z, X - 0.03, zb - 0.04, h], col);
    slab(m, [-X + 0.012, zb, X - 0.012, Z, 0], [-X + 0.02, zb - 0.02, X - 0.02, Z - 0.02, (g.armH + g.seat) / 2], col, ['nz']);
    return;
  }
  const y0 = g.skirt ? 0 : g.plinth;
  slab(m, [-X + 0.03, -Z + 0.03, X - 0.03, zb, y0], [-X + 0.05, -Z, X - 0.05, zb - 0.03, h], col);
  for (const s of [-1, 1]) {
    const [a, b] = s > 0 ? [X - g.arm, X] : [-X, -X + g.arm];
    const [lo, hi] = [[a, zb - 0.06, b, Z, y0], [a + 0.012, zb - 0.06, b - 0.012, Z - 0.012, g.armH - 0.012]];
    slab(m, lo, hi, col, ['nz']);
  }
  const [x0, x1] = [-X + g.arm, X - g.arm];
  quadN(m, [x0 - 0.014, y0, Z - 0.02], [x1 + 0.014, y0, Z - 0.02], [x1 + 0.014, g.seat - 0.012, Z - 0.014], [x0 - 0.014, g.seat - 0.012, Z - 0.014], [0, 0, 1], col);
  quadN(m, [x0 - 0.014, g.seat - 0.012, Z - 0.014], [x1 + 0.014, g.seat - 0.012, Z - 0.014], [x1 + 0.014, g.seat, zb + 0.1], [x0 - 0.014, g.seat, zb + 0.1], [0, 1, 0], cushion);
  slab(m, [x0 + 0.01, zb - 0.03, x1 - 0.01, zb + 0.13, g.seat - 0.02], [x0 + 0.04, zb - 0.1, x1 - 0.04, zb + 0.03, h - 0.045], cushion, ['nz']);
  // (What it stands on, set in.)
  if (y0) slab(m, [-X + 0.05, -Z + 0.05, X - 0.05, Z - 0.06, 0], [-X + 0.04, -Z + 0.05, X - 0.04, Z - 0.05, y0], scale3(hex(look.wood ?? '#3a2a1e'), 0.5), ['py']);
}

/**
 * A stuffed or eased block from `lo` to `hi`: its upright edges cut `r` round, its upper edge drawn in the same way, its lower one by `foot`. Smooth all
 * round, two corners an edge (the house set's `pillow` has three, for bigger pieces). `bend(p)` moves its corners.
 */
export function soft(m, lo, hi, r, colour, { bend = (p) => p, foot = 0, under = false, high = r } = {}) {
  const [cx, cz, hx, hz] = [(lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2, (hi[0] - lo[0]) / 2, (hi[2] - lo[2]) / 2];
  const ring = (y, i) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sz], k) => (k % 2 ? [[hx - i - r, hz - i], [hx - i, hz - i - r]] : [[hx - i, hz - i - r], [hx - i - r, hz - i]]).map(([x, z]) => bend([cx + sx * x, y, cz + sz * z])));
  const rows = [...(foot ? [[lo[1], foot], [lo[1] + foot, 0]] : [[lo[1], 0]]), [hi[1] - high, 0], [hi[1] - high * 0.28, r * 0.3], [hi[1], r]];
  const P = rows.map(([y, i]) => ring(y, i));
  skin(m, P, colour, { wrap: true });
  const top = P[P.length - 1];
  const n = norm(cross(sub(top[2], top[0]), sub(top[4], top[0])));
  sheet(m, top, n[1] < 0 ? n.map((v) => -v) : n, colour);
  if (under) sheet(m, P[0], [0, -1, 0], (p, q) => scale3(colour(p, q), 0.6));
  return P;
}

/**
 * An armchair or sofa; it collides as its box. Settings `g`: `seats` (places: a seat and a back cushion each), `seat` (height of the seat's top, m),
 * `cushion` (seat cushion thickness), `arm`, `armH` (an arm's width and height), `back` (the back's thickness), `plinth` (how high the frame stands off the
 * floor), `skirt` (cloth to the floor instead of feet), `feet` (`turned`, `block` or `bun`), `buttons` (on the back cushions). `look`: `fabric`, `cushion`
 * (default the fabric), `piping` (the cord along the cushions' front edges and the arms' fronts, default a shade of the fabric), `throw` (a folded one on the
 * last place), `scatter` (a cushion in the first corner), `wood` (the feet).
 */
export function easyChairMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const m = new Mesh();
  const r = rng(seed);
  const col = covered(seed, hex(look.fabric));
  const cushion = covered(seed + 9, hex(look.cushion ?? look.fabric), 1.07);
  const cord = scale3(hex(look.piping ?? look.fabric), look.piping ? 1 : 0.72);
  if (level) {
    farSofa(m, size, g, look, col, cushion, level);
    return level > 1 ? m : fill(apart(m, layerStep(size, level)), size);
  }
  const { arm, armH, seat, plinth } = g;
  const places = Math.max(1, g.seats ?? 1);
  const thick = g.cushion;
  const yb = seat - thick + 0.005;

  // The frame between the arms, the back over the whole width (a little lower at its corners, leaning), the arms.
  const low = g.skirt ? 0.012 : plinth;
  quadN(m, [-X + arm * 0.6, low, Z - 0.035], [X - arm * 0.6, low, Z - 0.035], [X - arm * 0.6, yb + 0.06, Z - 0.034], [-X + arm * 0.6, yb + 0.06, Z - 0.034], [0, 0, 1], (p, n) => scale3(col(p, n), 0.9));
  soft(m, [-X + 0.03, low, -Z], [X - 0.03, h, -Z + g.back], 0.05, col, { bend: ([x, y, z]) => { const t = clamp01((y - low) / (h - low)); return [x, y - 0.022 * (Math.abs(x) / X) ** 3 * t, z + 0.03 * (1 - t) * (z < -Z + 0.08 ? 1 : 0)]; } });
  for (const s of [-1, 1]) {
    // An arm: a round top that falls towards the front, its front a panel with a cord round it.
    const [a, b] = s > 0 ? [X - arm, X] : [-X, -X + arm];
    soft(m, [a, low, -Z + 0.06], [b, armH, Z - 0.006], 0.03, col, { high: 0.05, bend: ([x, y, z]) => { const t = clamp01((y - low) / (armH - low)); return [x - s * 0.012 * (1 - t), y - 0.03 * t * clamp01((z + Z - 0.2) / (d - 0.2)), z]; } });
    const f = Z - 0.004;
    tube(m, [[a + 0.04 - s * 0.01, low + 0.012, f], [a + 0.04, armH - 0.105, f], [a + 0.052, armH - 0.09, f], [b - 0.052, armH - 0.09, f], [b - 0.04, armH - 0.105, f], [b - 0.04 - s * 0.01, low + 0.012, f]], 0.0045, 3, () => cord);
  }
  // A seat and a back cushion a place.
  const [x0, x1] = [-X + arm + 0.002, X - arm - 0.002];
  const zb = -Z + g.back - 0.02;
  for (let k = 0; k < places; k++) {
    const [a, b] = [lerp(x0, x1, k / places) + 0.003, lerp(x0, x1, (k + 1) / places) - 0.003];
    const mid = (a + b) / 2;
    soft(m, [a, yb, zb], [b, seat, Z - 0.001], 0.034, cushion, { foot: 0.022, high: 0.045 });
    // (Along the edge where its front turns into its top.)
    const [ye, ze] = [seat - 0.03, Z - 0.006];
    tube(m, [[a + 0.004, ye, ze - 0.05], [a + 0.03, ye, ze], [b - 0.03, ye, ze], [b - 0.004, ye, ze - 0.05]], 0.005, 3, () => cord);
    // The back cushion leans on the back, thickest where the sitter's back is, its corners softer.
    const [y0, y1] = [seat - 0.03, h - 0.035];
    const B = soft(m, [a + 0.006, y0, zb], [b - 0.006, y1, zb + 0.15], 0.05, cushion, { bend: ([x, y, z]) => { const t = (y - y0) / (y1 - y0); const e = Math.abs(x - mid) / ((b - a) / 2); return [x, y - 0.022 * e ** 4 * t, z - 0.085 * t + (z > zb + 0.07 ? 0.02 * Math.sin(Math.PI * t) * (1 - e * e) : 0)]; } });
    if (g.buttons) {
      // Buttons, drawn into the back cushion: two rows, the upper one of three.
      const [lo, hi] = [B[0], B[1]];
      const at = (u, v) => [0, 1, 2].map((i) => lerp(lerp(lo[2][i], lo[1][i], u), lerp(hi[2][i], hi[1][i], u), v));
      for (const [u, v] of [[0.12, 0.82], [0.5, 0.82], [0.88, 0.82], [0.31, 0.5], [0.69, 0.5]]) {
        const c = at(u, v);
        const rim = [[-1, 0], [0, 1], [1, 0], [0, -1]].map(([x, y]) => [c[0] + x * 0.015, c[1] + y * 0.015, c[2] + 0.001 - y * 0.004]);
        for (let q = 0; q < 4; q++) triN(m, [c[0], c[1], c[2] + 0.009], rim[q], rim[(q + 1) % 4], [0, 0, 1], (p, n) => scale3(hex(look.fabric), 0.6 + 0.4 * clamp01(n[1] * 0.5 + 0.5)));
      }
    }
  }
  if (look.scatter) {
    // A scatter cushion in the first corner, on its point.
    const c = covered(seed + 21, hex(look.scatter), 1);
    const [s, y] = [0.3, seat - 0.004];
    const xa = x0 + 0.02 + r.range(0, 0.02);
    soft(m, [xa, y, zb + 0.13], [xa + s, y + s * 0.92, zb + 0.235], 0.045, c, { foot: 0.03, bend: ([x, q, z]) => { const t = (q - y) / s; const e = Math.abs((x - xa) / s - 0.5) * 2; return [x, q + 0.022 * e * e * (t > 0.5 ? 1 : 0), z - 0.1 * t]; } });
  }
  if (look.throw) {
    // A folded throw over the last place's arm side, hanging down in front.
    const c = covered(seed + 33, hex(look.throw), 1);
    const [b, tw] = [x1 - 0.04, 0.26];
    const path = [[zb + 0.17, seat + 0.012], [Z - 0.04, seat + 0.01], [Z + 0.004, seat - 0.022], [Z + 0.004, yb - 0.03]];
    for (let k = 0; k + 1 < path.length; k++) {
      const [[za, ya], [zc, yc]] = [path[k], path[k + 1]];
      quadN(m, [b - tw, ya, za], [b, ya, za], [b, yc, zc], [b - tw, yc, zc], [0, 1, 1], c);
      if (!k) quadN(m, [b - tw, ya - 0.014, za], [b - tw, yc - 0.014, zc], [b - tw, yc, zc], [b - tw, ya, za], [-1, 0, 0], (p, n) => scale3(c(p, n), 0.8));
    }
    // (Its hem and a stripe over it.)
    for (const [y0, y1] of [[yb - 0.03, yb - 0.018], [yb + 0.006, yb + 0.014]]) quadN(m, [b - tw, y0, Z + 0.0055], [b, y0, Z + 0.0055], [b, y1, Z + 0.0055], [b - tw, y1, Z + 0.0055], [0, 0, 1], scale3(hex(look.throw), 0.6));
  }
  // A skirt with a pleat at each corner and in the middle, or four turned feet.
  if (g.skirt) {
    const c = covered(seed, hex(look.fabric), 0.86);
    box(m, [-X + 0.016, 0, -Z + 0.034], [X - 0.016, plinth + 0.03, Z - 0.012], c, ['ny']);
    for (const x of [-X + 0.045, 0, X - 0.045]) quadN(m, [x - 0.003, 0, Z - 0.0105], [x + 0.003, 0, Z - 0.0105], [x + 0.003, plinth + 0.02, Z - 0.0105], [x - 0.003, plinth + 0.02, Z - 0.0105], [0, 0, 1], scale3(hex(look.fabric), 0.4));
  } else {
    const wood = hex(look.wood ?? '#3a2a1e');
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) bare(m, () => sofaFoot(m, g.feet, [sx * (X - 0.05), sz * (Z - 0.055)], plinth, wood));
  }
  return fill(apart(m, layerStep(size, level)), size);
}

/** A sofa's foot at (x, z), up to `h`: a turned cone, a squared tapered one (`block`) or a round bun. */
function sofaFoot(m, kind, [x, z], h, wood) {
  const c = (p) => scale3(wood, 0.75 + 3 * p[1]);
  if (kind === 'block') tube(m, [[x * 1.005, 0, z * 1.005], [x, h + 0.005, z]], [0.024, 0.04], 4, c, { phase: Math.PI / 4, flat: true, up: [0, 0, 1] });
  else if (kind === 'bun') spun(m, [x, 0, z], [0, 1, 0], [[0.026, 0], [0.04, h * 0.45], [0.028, h + 0.004]], 6, c);
  else tube(m, [[x, 0, z], [x * 0.985, h + 0.005, z * 0.98]], [0.019, 0.032], 6, c);
}

/**
 * The corner sofa, drawn like the armchair beside it: a sofa along the back of its bounds whose first place (−x) runs forward as a chaise, the rest of its
 * front empty; its arms keep their height and fall away before the front edge. `look` as `easyChairMesh`'s. Settings `g`: `seat`, `cushion`, `plinth`,
 * `skirt`, `feet` as there, `slab` (the back's own thickness), and its collision, the same for every look: `main` (the main part's depth), `deck` (the
 * height of its block), `back` (the depth of the back's block, its cushions included), `arm`, `armH` (an arm's width and height), `armSet` (how far an
 * arm's top stops short of the main part's front), `chaiseIn` (how far the chaise stands in from the −x end), `chaiseW` (its width).
 */
export function cornerLoungeMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const m = new Mesh();
  const r = rng(seed);
  const col = covered(seed, hex(look.fabric));
  const cushion = covered(seed + 9, hex(look.cushion ?? look.fabric), 1.07);
  const cord = scale3(hex(look.piping ?? look.fabric), look.piping ? 1 : 0.72);
  const wood = hex(look.wood ?? '#3a2a1e');
  const { arm, armH, seat, plinth } = g;
  const zf = -Z + g.main;
  const zs = -Z + g.slab;
  const zc = -Z + g.back;
  const [cx0, cx1] = [-X + g.chaiseIn, -X + g.chaiseIn + g.chaiseW];
  // Solid: the main part up to its deck, the chaise, the back, the arms.
  m.boxes = [
    [-X, 0, -Z, X, g.deck, zf],
    [cx0, 0, zf, cx1, seat, Z],
    [-X, g.deck, -Z, X, h, zc],
    [X - arm, g.deck, zc, X, armH, zf - g.armSet],
    [-X, g.deck, zc, -X + arm, armH, zf - g.armSet],
  ];
  if (level > 1) {
    slab(m, [-X, -Z + 0.03, X, -Z + g.back, 0], [-X + 0.03, -Z, X - 0.03, -Z + g.back - 0.05, h], col);
    slab(m, [-X + 0.012, -Z + g.back, X - 0.012, zf, 0], [-X + 0.02, -Z + g.back - 0.02, X - 0.02, zf - 0.02, seat + 0.05], col, ['nz']);
    slab(m, [cx0, zf, cx1, Z, 0], [cx0 + 0.01, zf - 0.02, cx1 - 0.01, Z - 0.015, seat], col, ['nz']);
    return m;
  }
  const low = g.skirt ? (level ? 0 : 0.012) : plinth;
  const [x0, x1] = [-X + arm, X - arm];
  const xm = cx1 - 0.03;
  // An arm from the side: along its height to `za`, then down to the seat's front.
  const za = zf - g.armSet;
  const side = [[-Z + 0.06, low], [zf - 0.006, low], [zf - 0.006, g.deck - 0.04], [za + 0.005, armH - 0.016], [za - 0.06, armH], [-Z + 0.06, armH]];
  if (level) {
    slab(m, [-X + 0.03, -Z + 0.03, X - 0.03, zs, low], [-X + 0.05, -Z, X - 0.05, zs - 0.03, h], col);
    for (const s of [-1, 1]) {
      const [a, b] = s > 0 ? [x1, X] : [-X, x0];
      const run = [side[1], side[2], side[3], side[5]];
      for (let k = 0; k < 3; k++) quadN(m, [a, run[k][1], run[k][0]], [b, run[k][1], run[k][0]], [b, run[k + 1][1], run[k + 1][0]], [a, run[k + 1][1], run[k + 1][0]], [0, k ? 1 : 0, k < 2 ? 1 : 0], col);
      for (const [x, n] of [[a, -1], [b, 1]]) sheet(m, [side[0], ...run].map(([z, y]) => [x, y, z]), [n, 0, 0], col);
    }
    const front = (a, b, z, y0) => { quadN(m, [a, y0, z - 0.012], [b, y0, z - 0.012], [b, seat - 0.012, z], [a, seat - 0.012, z], [0, 0, 1], col); quadN(m, [a, seat - 0.012, z], [b, seat - 0.012, z], [b, seat, zs + 0.1], [a, seat, zs + 0.1], [0, 1, 0], cushion); };
    front(xm, x1, zf - 0.01, low);
    front(cx0, xm, Z - 0.004, low);
    for (const [x, n] of [[cx0, -1], [xm, 1]]) quadN(m, [x, low, zf - 0.02], [x, low, Z - 0.016], [x, seat - 0.012, Z - 0.004], [x, seat, zf - 0.02], [n, 0, 0], col);
    slab(m, [x0 + 0.01, zs - 0.03, x1 - 0.01, zs + 0.13, seat - 0.02], [x0 + 0.04, zs - 0.1, x1 - 0.04, zs + 0.03, h - 0.045], cushion, ['nz']);
    if (low) {
      const dark = scale3(wood, 0.5);
      slab(m, [-X + 0.05, -Z + 0.05, X - 0.05, zf - 0.06, 0], [-X + 0.04, -Z + 0.05, X - 0.04, zf - 0.05, low], dark, ['py']);
      slab(m, [cx0 + 0.05, zf - 0.06, xm - 0.05, Z - 0.05, 0], [cx0 + 0.04, zf - 0.05, xm - 0.04, Z - 0.04, low], dark, ['py', 'nz']);
    }
    return fill(apart(m, layerStep(size, level)), size);
  }
  // The back, the arms, the frames under both seats.
  soft(m, [-X + 0.03, low, -Z], [X - 0.03, h, zs], 0.05, col, { bend: ([x, y, z]) => { const t = clamp01((y - low) / (h - low)); return [x, y - 0.022 * (Math.abs(x) / X) ** 6 * t, z + 0.03 * (1 - t) * (z < -Z + 0.08 ? 1 : 0)]; } });
  for (const s of [-1, 1]) {
    const [a, b] = s > 0 ? [x1, X] : [-X, x0];
    const e = 0.022;
    // (Across the arm: its flat inner part and a round edge on either side.)
    const across = [[a, -e], [a + e * 0.35, -e * 0.3], [a + e, 0], [b - e, 0], [b - e * 0.35, -e * 0.3], [b, -e]];
    const run = [side[1], side[2], side[3], side[4], side[5]];
    const mid = [(zf + zs) / 2 - 0.1, armH * 0.4];
    skin(m, run.map(([z, y]) => { const [dz, dy] = [z - mid[0], y - mid[1]]; const l = Math.hypot(dz, dy); return [...across].reverse().map(([x, i]) => [x, Math.max(low, y + (dy / l) * i), z + (dz / l) * i]); }), col);
    for (const [k, n] of [[0, -1], [5, 1]]) sheet(m, [[across[k][0], low, -Z + 0.06], ...run.map(([z, y]) => { const [dz, dy] = [z - mid[0], y - mid[1]]; const l = Math.hypot(dz, dy); return [across[k][0], Math.max(low, y - (dy / l) * e), z - (dz / l) * e]; })], [n, 0, 0], col);
  }
  const under = (a, b, z) => quadN(m, [a, low, z - 0.03], [b, low, z - 0.03], [b, seat - g.cushion + 0.03, z - 0.028], [a, seat - g.cushion + 0.03, z - 0.028], [0, 0, 1], (p, n) => scale3(col(p, n), 0.9));
  under(xm - 0.05, x1 + 0.03, zf);
  slab(m, [cx0 + 0.012, zf - 0.05, xm - 0.012, Z - 0.03, low], [cx0 + 0.012, zf - 0.05, xm - 0.012, Z - 0.028, seat - g.cushion + 0.03], (p, n) => scale3(col(p, n), 0.9), ['nz', 'py']);
  // The cushions: the chaise's runs from the back to its end.
  const yb = seat - g.cushion + 0.005;
  const line = (a, b, z) => tube(m, [[a + 0.004, seat - 0.03, z - 0.055], [a + 0.03, seat - 0.03, z - 0.005], [b - 0.03, seat - 0.03, z - 0.005], [b - 0.004, seat - 0.03, z - 0.055]], 0.005, 3, () => cord);
  const inset = { foot: 0.022, high: 0.045 };
  soft(m, [xm + 0.004, yb, zs - 0.02], [x1 - 0.002, seat, zf - 0.001], 0.034, cushion, inset);
  line(xm + 0.004, x1 - 0.002, zf);
  soft(m, [cx0 + 0.001, yb, zf - 0.02], [xm - 0.003, seat, Z - 0.001], 0.034, cushion, { ...inset, bend: ([x, y, z]) => (z < zf + 0.1 ? [x < (cx0 + xm) / 2 ? Math.max(x, x0 + 0.002) : x, y, z < zf + 0.05 ? zs - 0.02 : zf - 0.01] : [x, y, z]) });
  line(cx0 + 0.001, xm - 0.003, Z);
  for (const [a, b] of [[x0 + 0.006, xm - 0.004], [xm + 0.004, x1 - 0.006]]) {
    const [y0, y1, zb, mid] = [seat - 0.03, h - 0.035, zs - 0.02, (a + b) / 2];
    soft(m, [a, y0, zb], [b, y1, zb + 0.15], 0.05, cushion, { bend: ([x, y, z]) => { const t = (y - y0) / (y1 - y0); const e = Math.abs(x - mid) / ((b - a) / 2); return [x, y - 0.022 * e ** 4 * t, z - 0.085 * t]; } });
  }
  if (look.scatter) {
    const c = covered(seed + 21, hex(look.scatter), 1);
    const [q, y, z0] = [0.32, seat - 0.004, zs - 0.02];
    const xa = x1 - q - 0.02 - r.range(0, 0.02);
    soft(m, [xa, y, z0 + 0.13], [xa + q, y + q * 0.92, z0 + 0.235], 0.045, c, { foot: 0.03, bend: ([x, v, z]) => { const t = (v - y) / q; const e = Math.abs((x - xa) / q - 0.5) * 2; return [x, v + 0.022 * e * e * (t > 0.5 ? 1 : 0), z - 0.1 * t]; } });
  }
  if (look.throw) {
    // A folded throw over the chaise's end.
    const c = covered(seed + 33, hex(look.throw), 1);
    const [a, b] = [cx0 + 0.14, cx0 + 0.6];
    const path = [[Z - 0.42, seat + 0.012], [Z - 0.04, seat + 0.01], [Z + 0.004, seat - 0.022], [Z + 0.004, yb - 0.03]];
    for (let k = 0; k + 1 < path.length; k++) quadN(m, [a, path[k][1], path[k][0]], [b, path[k][1], path[k][0]], [b, path[k + 1][1], path[k + 1][0]], [a, path[k + 1][1], path[k + 1][0]], [0, 1, 1], c);
    for (const [x, n] of [[a, -1], [b, 1]]) quadN(m, [x, seat - 0.002, Z - 0.42], [x, seat + 0.012, Z - 0.42], [x, seat + 0.01, Z - 0.04], [x, seat - 0.002, Z - 0.04], [n, 0, 0], (p, q) => scale3(c(p, q), 0.8));
    quadN(m, [a, yb - 0.018, Z + 0.0055], [b, yb - 0.018, Z + 0.0055], [b, yb - 0.008, Z + 0.0055], [a, yb - 0.008, Z + 0.0055], [0, 0, 1], scale3(hex(look.throw), 0.6));
  }
  if (g.skirt) {
    const c = covered(seed, hex(look.fabric), 0.86);
    slab(m, [-X + 0.016, -Z + 0.034, X - 0.016, zf - 0.012, 0], [-X + 0.016, -Z + 0.034, X - 0.016, zf - 0.012, plinth + 0.03], c);
    slab(m, [cx0 + 0.004, zf - 0.05, xm - 0.004, Z - 0.012, 0], [cx0 + 0.004, zf - 0.05, xm - 0.004, Z - 0.012, plinth + 0.03], c, ['nz']);
  } else for (const [x, z] of [[-X + 0.05, -Z + 0.055], [X - 0.05, -Z + 0.055], [-X + 0.05, zf - 0.055], [X - 0.05, zf - 0.055], [cx0 + 0.06, Z - 0.07], [xm - 0.06, Z - 0.07]]) bare(m, () => sofaFoot(m, g.feet, [x, z], plinth, wood));
  return fill(apart(m, layerStep(size, level)), size);
}

/** A board or post whose section stays upright along x: `at(t)` gives the middle of its section [x, y, z] for t in 0..1, `half` [half its height, half its depth]. */
function bowed(m, at, n, half, colour, arch = () => 0) {
  const P = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; const [x, y, z] = at(t); const [a, b] = half; const up = arch(t); return [[x, y - a, z + b], [x, y + a + up, z + b], [x, y + a + up, z - b], [x, y - a, z - b]]; });
  skin(m, P, colour, { wrap: true, seam: () => true });
}

/** The chair from farther off: its back leans, its legs stand in. */
function farChair(seed, size, g, look, level) {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const m = new Mesh();
  const wood = hex(look.wood);
  const [l, st] = [g.leg, look.seat ? Math.max(g.seatT, 0.045) : g.seatT];
  const back = look.back ? hex(look.back) : wood;
  if (level > 1) {
    slab(m, [-X + 0.008, -Z + 0.006, X - 0.008, -Z + 0.045, 0], [-X, -Z, X, -Z + 0.035, h], scale3(back, 0.85), []);
    slab(m, [-X + 0.03, -Z + 0.08, X - 0.03, Z - 0.03, 0], [-X, -Z + 0.055, X, Z, g.seat], scale3(wood, 0.8), ['nz']);
    return m;
  }
  const tone = woodTone(scale3(wood, 0.92), rng(seed), look, seed + 1);
  const seat = look.seat ? hex(look.seat) : null;
  for (const s of [-1, 1]) {
    const at = (x, y, z, i) => [s > 0 ? X - l - i : -X + i, z, s > 0 ? X - i : -X + l + i, z + l, y].map((v, k) => (k < 4 ? v + (k % 2 ? 0 : x) : v));
    slab(m, at(0, 0, -Z + 0.002, 0.003), at(0, h, -Z, 0), tone);
    slab(m, at(0, 0, Z - l - 0.002, 0.003), at(0, g.seat - st, Z - l, 0), tone, ['py']);
  }
  box(m, [-X, g.seat - st, -Z + 0.045], [X, g.seat, Z], seat ? (p, n) => scale3(seat, n[1] > 0.5 ? 1 : 0.85) : tone);
  // The rails, slats or stuffing as one leaning panel between the posts.
  const [y0, y1] = [lerp(g.seat, h, 0.25), h - 0.012];
  const z = () => -Z + l * 0.5;
  for (const [o, n] of [[0.009, 1], [-0.009, -1]]) quadN(m, [-X + l, y0, z(y0) + o], [X - l, y0, z(y0) + o], [X - l, y1, z(y1) + o], [-X + l, y1, z(y1) + o], [0, 0, n], look.back ? scale3(back, 0.92) : tone);
  quadN(m, [-X + l, y1, z(y1) - 0.009], [X - l, y1, z(y1) - 0.009], [X - l, y1, z(y1) + 0.009], [-X + l, y1, z(y1) + 0.009], [0, 1, 0], tone);
  return fill(apart(m, layerStep(size, level)), size);
}

/**
 * A chair or bench of wood. Settings and `look` are `seatMesh`'s (its solid too): tapered legs, the hind pair bent back over the seat into the
 * back's posts, a crest rail bowed round the sitter, slats or rails between the posts, an eased seat over an apron, or a stuffed one.
 */
export function woodChairMesh(seed, size, g, look, level) {
  if (level) return farChair(seed, size, g, look, level);
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const m = new Mesh();
  m.boxes = seatMesh(seed, size, g, look, 0).boxes;
  const r = rng(seed);
  const wood = hex(look.wood);
  const tone = (c, k) => woodTone(c, r, look, seed + k);
  const legC = tone(scale3(wood, 0.92), 1);
  const [t, ys, st] = [g.leg / 2, g.seat, look.seat ? Math.max(g.seatT, 0.045) : g.seatT];
  const quarter = Math.PI / 4;
  // (A squared leg of four sides: `tube` measures to its corners.)
  const post = (path, half) => along(m, [0, 1, 0], () => tube(m, path, half.map((v) => v * Math.SQRT2), 4, legC, { phase: quarter, flat: true, up: [0, 0, 1] }));
  // The back's middle at height y: upright under the seat, leaning over it.
  // (A few centimetres only: a shot strikes what is drawn, and the back's cover is to stay where it was.)
  const zAt = (y) => -Z + t + 0.0075 - 0.0065 * clamp01(1 - y / ys) - 0.0105 * clamp01((y - ys) / (h - ys)) ** 1.15;
  const px = X - t - 0.0005;
  for (const s of [-1, 1]) {
    post([[s * (px - 0.001), 0, zAt(0)], [s * px, ys, zAt(ys)], [s * px, lerp(ys, h, 0.5), zAt(lerp(ys, h, 0.5))], [s * px, h - 0.006, zAt(h - 0.006)]], [t * 0.8, t, t * 0.95, t * 0.82]);
    post([[s * (px - 0.001), 0, Z - t - 0.003], [s * (px - 0.001), ys - st + 0.008, Z - t - 0.002]], [t * 0.78, t * 0.98]);
    // (Their ends: the hind one's over the crest, the front one's under the seat's round corner.)
    for (const [x, y, z, q] of [[s * px, h - 0.006, zAt(h - 0.006), t * 0.82], [s * (px - 0.001), ys - st + 0.008, Z - t - 0.002, t * 0.98]]) quadN(m, [x - q, y, z - q], [x + q, y, z - q], [x + q, y, z + q], [x - q, y, z + q], [0, 1, 0], legC);
  }
  // The seat, wider in front, over its apron.
  const seatC = look.seat ? covered(seed + 5, hex(look.seat), 1.04) : tone(wood, 2);
  const ap = tone(scale3(wood, 0.86), 6);
  const ya = [ys - st - 0.014, ys - st + 0.004];
  along(m, [1, 0, 0], () => box(m, [-px + t, ya[0], Z - 0.044], [px - t, ya[1], Z - 0.022], ap, ['ny', 'py', 'nx', 'px']));
  along(m, [0, 0, 1], () => { for (const s of [-1, 1]) box(m, [s * px - 0.01, ya[0], -Z + 0.08], [s * px + 0.01, ya[1], Z - 0.05], ap, ['ny', 'py', 'nz', 'pz']); });
  const draw = () => soft(m, [-X, ys - st, -Z + 2 * t - 0.004], [X, ys, Z], look.seat ? 0.018 : 0.012, seatC, { high: look.seat ? 0.026 : 0.008, foot: 0.006, under: true, bend: ([x, y, z]) => [x * (z < 0 ? 0.985 : 1), y, z] });
  if (look.seat) bare(m, draw);
  else along(m, [1, 0, 0], draw);
  // The back: a crest rail bowed backwards, higher in its middle, and what stands between it and a lower rail.
  const bow = (x) => 0.003 - 0.008 * (1 - (x / px) ** 2);
  const rail = (y, half, k, arch, c = wood) => along(m, [1, 0, 0], () => bowed(m, (u) => { const x = lerp(-px, px, u); return [x, y, zAt(y) + bow(x)]; }, 4, [half, 0.0095], tone(c, k), arch));
  const crest = g.leg * 0.6 - 0.005;
  rail(h - crest - 0.01, crest, 3, (u) => 0.01 * Math.sin(Math.PI * u));
  const [y0, y1] = [ys + (h - ys) * (look.back ? 0.24 : 0.22), h - 2 * crest - 0.008];
  if (look.back) {
    // Stuffed: a panel between the posts.
    const c = covered(seed + 8, hex(look.back), 1.04);
    rail(y0 + 0.014, 0.014, 4);
    bare(m, () => {
      const P = [[y0 + 0.012, 0.004], [y0 + 0.04, 0.02], [y1 - 0.02, 0.02], [y1 + 0.006, 0.004]].map(([y, o]) => Array.from({ length: 5 }, (_, i) => { const x = lerp(-px + t * 0.8, px - t * 0.8, i / 4); return [x, y, zAt(y) + bow(x) + (i === 0 || i === 4 ? o * 0.35 : o)]; }));
      skin(m, P.map((row) => [...row].reverse()), c);
      quadN(m, ...[P[0][0], P[0][4], P[3][4], P[3][0]].map(([x, y, z]) => [x, y, z - 0.009]), [0, 0, -1], (p, n) => scale3(c(p, n), 0.8));
    });
  } else if (g.slats) {
    rail(y0 + t, t - 0.002, 4);
    const sw = Math.min(0.022, (2 * px) / g.slats / 4);
    for (let k = 0; k < g.slats; k++) {
      const x = lerp(-px + t, px - t, (k + 0.5) / g.slats);
      const c = tone(scale3(wood, 1.03), 10 + k);
      along(m, [0, 1, 0], () => {
        const P = [y0, y1].map((y) => { const z = zAt(y) + bow(x); return [[x - sw, y, z + 0.005], [x + sw, y, z + 0.005], [x + sw, y, z - 0.005], [x - sw, y, z - 0.005]]; });
        skin(m, P, c, { wrap: true, seam: () => true });
      });
    }
  } else {
    const n = Math.max(1, g.rails ?? 2);
    for (let k = 0; k < n; k++) { const half = ((h - g.leg * 1.2 - ys) / n) * 0.275; rail(lerp(ys + (h - ys) * 0.2, h - g.leg * 1.2, k / n) + half - 0.003, half - 0.004, 10 + k, (u) => 0.009 * Math.sin(Math.PI * u)); }
  }
  // Round stretchers, one a side.
  const sy = ys * 0.3 + t / 2;
  const rung = (a, b) => along(m, norm(sub(b, a)), () => tube(m, [a, b], t * 0.55, 6, legC));
  for (const s of [-1, 1]) rung([s * px, sy, zAt(sy)], [s * px, sy, Z - t - 0.003]);
  return fill(apart(m, layerStep(size, level)), size);
}

// ---------------------------------------------------------------- casework: desks and bookcases

export const ringOf = (u0, v0, u1, v1, i) => [[u0 + i, v0 + i], [u1 - i, v0 + i], [u1 - i, v1 - i], [u0 + i, v1 - i]];

/**
 * A raised and fielded panel or drawer front: `place(u, v, o)` is the point (u, v) of its plane, `o` proud of it. Its edge stands `proud` off the plane, a
 * bevel `rim` wide rises from there to the field in its middle. `flat`: a plain front with eased edges.
 */
export function fielded(m, place, [u0, v0, u1, v1], c, { proud = 0.01, rise = 0.01, rim = 0.026, flat = false } = {}) {
  const i = flat ? 0.005 : Math.min(rim, (v1 - v0) * 0.26, (u1 - u0) * 0.26);
  const up = flat ? 0.005 : rise;
  const [a, b, f] = [[0, 0], [0, proud], [i, proud + up]].map(([k, o]) => ringOf(u0, v0, u1, v1, k).map(([u, v]) => place(u, v, o)));
  const mid = place((u0 + u1) / 2, (v0 + v1) / 2, 0);
  const out = sub(place((u0 + u1) / 2, (v0 + v1) / 2, 1), mid);
  quadN(m, ...f, out, c);
  for (let k = 0; k < 4; k++) {
    const j = (k + 1) % 4;
    const away = sub([0, 1, 2].map((q) => (a[k][q] + a[j][q]) / 2), mid);
    quadN(m, a[k], a[j], b[j], b[k], away, (p) => scale3(c(p), 0.62));
    quadN(m, b[k], b[j], f[j], f[k], out, (p) => scale3(c(p), k === 2 ? 1.14 : k === 0 ? 0.76 : 0.92));
  }
}

/** A framed door: a flat frame `rail` wide round a panel set back; `place` as `fielded`'s. */
export function framed(m, place, [u0, v0, u1, v1], c, { proud = 0.014, deep = 0.009, rail = 0.05 } = {}) {
  const q = Math.min(rail, (v1 - v0) * 0.28, (u1 - u0) * 0.28);
  const [a, b, f, e] = [[0, 0], [0, proud], [q, proud], [q, proud - deep]].map(([k, o]) => ringOf(u0, v0, u1, v1, k).map(([u, v]) => place(u, v, o)));
  const mid = place((u0 + u1) / 2, (v0 + v1) / 2, 0);
  const out = sub(place((u0 + u1) / 2, (v0 + v1) / 2, 1), mid);
  quadN(m, ...e, out, (p, n) => scale3(c(p, n), 0.94));
  for (let k = 0; k < 4; k++) {
    const j = (k + 1) % 4;
    const away = sub([0, 1, 2].map((i) => (a[k][i] + a[j][i]) / 2), mid);
    quadN(m, a[k], a[j], b[j], b[k], away, (p, n) => scale3(c(p, n), 0.62));
    quadN(m, b[k], b[j], f[j], f[k], out, c);
    quadN(m, f[k], f[j], e[j], e[k], away.map((v) => -v), (p, n) => scale3(c(p, n), k === 2 ? 0.45 : 0.75));
  }
}

/** A drawer's pull in the middle of (x, y), before the plane `z`: a `cup`, a brass `drop` on its plate, a turned `knob` or a `bar`. */
export function pullOn(m, kind, x, y, z, metal) {
  const shine = (p, n) => scale3(metal, 0.72 + 0.5 * clamp01(n[1] * 0.6 + 0.4));
  bare(m, () => {
    if (kind === 'knob') spun(m, [x, y, z - 0.002], [0, 0, 1], [[0.008, 0], [0.008, 0.01], [0.018, 0.017], [0.015, 0.026], [0, 0.029]], 6, shine);
    else if (kind === 'cup') {
      const P = [[-0.042, 0], [-0.036, 0.016], [-0.02, 0.026], [0.02, 0.026], [0.036, 0.016], [0.042, 0]];
      const row = (v, k) => P.map(([u, o]) => [x + u * k, y + v, z + o * k]);
      skin(m, [row(0.018, 0.35), row(0.006, 0.96), row(-0.016, 1)], shine);
      quadN(m, [x - 0.04, y - 0.0155, z + 0.001], [x + 0.04, y - 0.0155, z + 0.001], [x + 0.034, y - 0.0155, z + 0.016], [x - 0.034, y - 0.0155, z + 0.016], [0, -1, 0], scale3(metal, 0.25));
    } else if (kind === 'drop') {
      const plate = ringOf(x - 0.046, y - 0.014, x + 0.046, y + 0.014, 0).map(([u, v]) => [u, v, z + 0.0015]);
      sheet(m, plate, [0, 0, 1], scale3(metal, 0.8));
      tube(m, [[x - 0.034, y + 0.004, z + 0.004], [x - 0.028, y - 0.02, z + 0.012], [x + 0.028, y - 0.02, z + 0.012], [x + 0.034, y + 0.004, z + 0.004]], 0.0045, 3, shine);
    } else {
      box(m, [x - 0.06, y - 0.005, z + 0.017], [x + 0.06, y + 0.005, z + 0.026], shine, []);
      for (const s of [-1, 1]) box(m, [x + s * 0.048 - 0.004, y - 0.004, z], [x + s * 0.048 + 0.004, y + 0.004, z + 0.017], scale3(metal, 0.7), ['nz', 'pz']);
    }
  });
}

/** A leg at (x, z) from the floor to `h`, a squared head `t` half wide on it: `turned`, a turned `column`, a straight `post` with its edges cut, or squared and tapered. */
export function deskLeg(m, kind, [x, z], h, colour, t = 0.03) {
  const [head, k] = [kind === 'turned' || kind === 'column' ? h - 0.15 : h - 0.12, t / 0.03];
  if (kind === 'post') {
    const ring = (y, c) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sz], i) => (i % 2 ? [[t - c, t], [t, t - c]] : [[t, t - c], [t - c, t]]).map(([a, b]) => [x + sx * a, y, z + sz * b]));
    along(m, [0, 1, 0], () => skin(m, [ring(0, t * 0.3), ring(head - 0.03, t * 0.3), ring(head, t * 0.02), ring(h, t * 0.02)], colour, { wrap: true, seam: () => true }));
    return;
  }
  along(m, [0, 1, 0], () => {
    box(m, [x - t, head, z - t], [x + t, h, z + t], colour, ['py']);
    if (kind === 'column') spun(m, [x, 0, z], [0, 1, 0], [[0.025, 0], [0.033, 0.03], [0.033, 0.085], [0.0295, 0.1], [0.0312, head - 0.045], [0.0335, head - 0.03], [0.0325, head]].map(([q, y]) => [q * k, y]), 8, colour, { hard: [1, 2, 3, 4, 5] });
    else if (kind === 'turned') spun(m, [x, 0, z], [0, 1, 0], [[0.024, 0], [0.031, 0.03], [0.0245, 0.065], [0.031, 0.11], [0.0325, head - 0.1], [0.0245, head - 0.045], [0.0325, head - 0.024], [0.028, head]].map(([q, y]) => [q * k, y]), 8, colour);
    else tube(m, [[x, 0, z], [x, head, z]], [0.8 * t * Math.SQRT2, t * Math.SQRT2], 4, colour, { phase: Math.PI / 4, flat: true, up: [0, 0, 1] });
  });
}

/**
 * A desk; `g` keeps the first version's settings (`drawers`), its solid is its box. A top with a moulded edge, a pedestal of framed drawers on the left (the
 * sitter's side is +z), a drawer over the knees, a modesty panel. `end`, what holds the other end up: `turned` or `square` legs with a panel between (`panel`: `boards`,
 * `two` or one), a fielded `panel`, a `frame` of steel round a board, or a second `pedestal`; `base` under a pedestal: `feet` or a `plinth`; `pull`: `cup`, `drop`, `knob`, `bar`; `flat`: plain fronts.
 */
export function writingDeskMesh(seed, size, g, look, level) {
  const m = new Mesh();
  // (A plain one is laminate and steel: no wood grain on it.)
  if (g.flat) bare(m, () => drawDesk(m, seed, size, g, look, level));
  else drawDesk(m, seed, size, g, look, level);
  return level > 1 ? m : fill(apart(m, layerStep(size, level)), size);
}

function drawDesk(m, seed, size, g, look, level) {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const wood = hex(look.wood);
  const topC = hex(look.top ?? look.wood);
  if (level > 1) return slab(m, [-X, -Z, X, Z, 0], [-X, -Z, X, Z, h], (p, n) => (n[1] > 0.5 ? topC : scale3(wood, 0.72 * groundShade(p[1], 0.3, 0.8))));
  const r = rng(seed);
  const tone = (c, k) => woodTone(c, r, look, seed + k);
  const metal = hex(look.metal ?? '#77797b');
  const T = 0.03;
  const yt = h - T;
  const [xa, xb, zf, zb] = [-X + 0.038, X - 0.038, Z - 0.052, -Z + 0.036];
  const pw = 0.476;
  const end = g.end ?? 'panel';
  const body = tone(wood, 1);
  const foot = g.base === 'feet' ? 0.11 : 0.06;
  const pedestals = end === 'pedestal' ? [[xa, xa + pw], [xb - pw, xb]] : [[xa, xa + pw]];
  if (level) {
    // The top, the pedestals off the floor, the other end's legs or panel, the modesty panel.
    slab(m, [-X + 0.01, -Z + 0.01, X - 0.01, Z - 0.01, yt], [-X, -Z, X, Z, h], tone(topC, 20));
    quadN(m, [-X, yt, -Z], [X, yt, -Z], [X, yt, Z], [-X, yt, Z], [0, -1, 0], scale3(wood, 0.4));
    for (const [a, b] of pedestals) slab(m, [a + 0.01, zb, b - 0.01, zf - 0.02, 0], [a, zb, b, zf, yt], body, ['py']);
    if (end !== 'pedestal') slab(m, [xb - 0.03, zb, xb, zf, 0], [xb - 0.03, zb, xb, zf, yt], body, ['py']);
    const [k0, k1] = [xa + pw, end === 'pedestal' ? xb - pw : xb - 0.05];
    for (const n of [1, -1]) quadN(m, [k0, yt * 0.3, zb + 0.03 + n * 0.008], [k1, yt * 0.3, zb + 0.03 + n * 0.008], [k1, yt, zb + 0.03 + n * 0.008], [k0, yt, zb + 0.03 + n * 0.008], [0, 0, n], body);
    return;
  }
  // The top: a rounded nose, a hollow under it, a small mould down to the carcass.
  const top = tone(topC, 20);
  const plain = g.flat;
  along(m, [1, 0, 0], () => {
    const rows = plain ? [[-0.006, 0.006], [0, 0], [T - 0.004, 0], [T, 0.004]] : [[-0.028, 0.034], [-0.012, 0.03], [-0.002, 0.012], [0.006, 0.002], [T * 0.62, 0], [T - 0.002, 0.006], [T, 0.012]];
    skin(m, rows.map(([y, i]) => ringOf(-X, -Z, X, Z, i).map(([x, z]) => [x, yt + y, z])), top, { wrap: true, seam: () => true });
    const i = rows[rows.length - 1][1];
    sheet(m, ringOf(-X, -Z, X, Z, i).map(([x, z]) => [x, h, z]), [0, 1, 0], top);
    quadN(m, ...ringOf(-X, -Z, X, Z, rows[0][1]).map(([x, z]) => [x, yt + rows[0][0], z]), [0, -1, 0], scale3(wood, 0.35));
  });
  const yc = plain ? yt : yt - 0.02;
  const pull = g.pull ?? 'bar';
  const facing = (x, y, o) => [x, y, zf + o];
  const front = (u0, v0, u1, v1, k) => {
    along(m, [1, 0, 0], () => fielded(m, facing, [u0, v0, u1, v1], tone(scale3(wood, 1.05), k), { flat: plain }));
    pullOn(m, pull, (u0 + u1) / 2, plain ? v1 - 0.035 : (v0 + v1) / 2, zf + (plain ? 0.015 : 0.02), metal);
  };
  const n = Math.max(1, g.drawers ?? 3);
  const shares = Array.from({ length: n }, (_, k) => (k === 0 && n > 1 ? 1.45 : 1));
  const sum = shares.reduce((a, b) => a + b, 0);
  const S = 0.026;
  const dark = (p) => scale3(body(p), 0.3);
  pedestals.forEach(([a, b], j) => {
    // The carcass, its front a frame of stiles and rails round dark openings the drawers stand in.
    const c = tone(wood, 2 + j);
    along(m, [0, 1, 0], () => {
      slab(m, [a, zb, b, zf - 0.012, foot], [a, zb, b, zf - 0.012, yc], c, ['py', 'pz']);
      quadN(m, [a, foot, zb], [b, foot, zb], [b, foot, zf], [a, foot, zf], [0, -1, 0], scale3(wood, 0.3));
      quadN(m, [a, foot, zf - 0.012], [b, foot, zf - 0.012], [b, yc, zf - 0.012], [a, yc, zf - 0.012], [0, 0, 1], dark);
      for (const x of [a, b - S]) box(m, [x, foot, zf - 0.012], [x + S, yc, zf + 0.004], c, ['nz', 'py', 'ny']);
      if (!plain) for (const s of j ? [1] : [-1]) fielded(m, s < 0 ? (u, v, o) => [a - o, v, u] : (u, v, o) => [b + o, v, u], [zb + 0.07, foot + 0.06, zf - 0.08, yc - 0.06], tone(scale3(wood, 1.02), 60 + j), { proud: 0.002, rise: 0.008, rim: 0.035 });
    });
    if (foot > 0.1) {
      // Short feet under a moulded base.
      slab(m, [a - 0.012, zb - 0.01, b + 0.012, zf + 0.012, foot - 0.022], [a, zb, b, zf + 0.004, foot + 0.006], c, ['py']);
      // (A base board set back behind them: nothing is seen or shot through under a desk.)
      box(m, [a + 0.03, 0.008, zb + 0.03], [b - 0.03, foot - 0.02, zf - 0.025], scale3(wood, 0.32), ['ny', 'py']);
      for (const x of [a + 0.035, b - 0.035]) for (const z of [zb + 0.035, zf - 0.03]) {
        if (end === 'turned') spun(m, [x, 0, z], [0, 1, 0], [[0.016, 0], [0.03, 0.04], [0.018, 0.07], [0.028, foot - 0.02]], 6, c);
        else tube(m, [[x, 0, z], [x, foot - 0.02, z]], [0.024, 0.04], 4, c, { phase: Math.PI / 4, flat: true, up: [0, 0, 1] });
      }
    } else if (plain) box(m, [a + 0.02, 0, zb + 0.02], [b - 0.02, foot, zf - 0.04], scale3(wood, 0.35), ['ny', 'py']);
    else slab(m, [a - 0.012, zb - 0.01, b + 0.012, zf + 0.014, 0], [a - 0.004, zb - 0.002, b + 0.004, zf + 0.006, foot + 0.004], tone(scale3(wood, 0.92), 5));
    let y = foot + 0.012;
    for (let k = 0; k < n; k++) {
      const y1 = y + ((yc - foot - 0.02) * shares[k]) / sum;
      front(a + S + 0.004, y, b - S - 0.004, y1 - 0.012, 30 + j * 8 + k);
      if (k < n - 1) quadN(m, [a + S, y1 - 0.009, zf - 0.002], [b - S, y1 - 0.009, zf - 0.002], [b - S, y1 - 0.003, zf - 0.002], [a + S, y1 - 0.003, zf - 0.002], [0, 0, 1], c);
      y = y1;
    }
  });
  // The other end.
  const side = tone(wood, 7);
  if (end === 'turned' || end === 'square') {
    for (const z of [zb + 0.03, zf - 0.03]) deskLeg(m, end, [xb - 0.03, z], yc, side);
    along(m, [0, 0, 1], () => box(m, [xb - 0.045, yc - 0.1, zb + 0.06], [xb - 0.012, yc, zf - 0.06], side, ['nz', 'pz', 'py']));
    // Between the legs, from just off the floor: one fielded panel, two, or upright boards.
    const [pa, pb, y0, y1] = [zb + 0.052, zf - 0.052, 0.035, yc - 0.1];
    along(m, [0, 1, 0], () => box(m, [xb - 0.042, y0, pa], [xb - 0.018, y1, pb], tone(scale3(wood, 0.94), 8), ['nz', 'pz', 'py']));
    along(m, [0, 0, 1], () => box(m, [xb - 0.047, y0 + 0.02, pa], [xb - 0.011, y0 + 0.08, pb], side, ['nz', 'pz']));
    const out = (u, v, o) => [xb - 0.018 + o, v, u];
    const cut = tone(scale3(wood, 1.02), 61);
    if (g.panel === 'boards') for (let k = 1; k < 6; k++) { const z = lerp(pa, pb, k / 6); for (const [x, q] of [[xb - 0.0168, 1], [xb - 0.0432, -1]]) quadN(m, [x, y0 + 0.08, z - 0.003], [x, y0 + 0.08, z + 0.003], [x, y1, z + 0.003], [x, y1, z - 0.003], [q, 0, 0], scale3(wood, 0.35)); }
    else for (const [a, b] of g.panel === 'two' ? [[pa + 0.02, (pa + pb) / 2 - 0.015], [(pa + pb) / 2 + 0.015, pb - 0.02]] : [[pa + 0.03, pb - 0.03]]) along(m, [0, 1, 0], () => fielded(m, out, [a, y0 + 0.1, b, y1 - 0.02], cut, { proud: 0.001, rise: 0.006, rim: 0.035 }));
  } else if (end === 'frame') {
    const c = (p, q) => scale3(metal, 0.75 + 0.3 * clamp01(q[1] + 0.3));
    bare(m, () => {
      for (const z of [zb + 0.02, zf - 0.045]) box(m, [xb - 0.035, 0.012, z], [xb, yc, z + 0.025], c, ['py', 'ny']);
      box(m, [xb - 0.035, 0, zb + 0.01], [xb, 0.025, zf - 0.01], c, ['ny']);
      box(m, [xb - 0.024, 0.045, zb + 0.045], [xb - 0.01, yc, zf - 0.045], tone(scale3(wood, 0.95), 8), ['nz', 'pz', 'py']);
    });
  } else if (end === 'panel') {
    const e0 = xb - 0.036;
    along(m, [0, 1, 0], () => {
      box(m, [e0, 0, zb], [xb, yc, zf], side, ['py', 'ny']);
      fielded(m, (u, v, o) => [xb + o, v, u], [zb + 0.07, 0.14, zf - 0.07, yc - 0.06], tone(scale3(wood, 1.02), 61), { proud: 0.002, rise: 0.008, rim: 0.035 });
    });
    slab(m, [e0 - 0.012, zb - 0.01, xb + 0.012, zf + 0.012, 0], [e0 - 0.004, zb - 0.002, xb + 0.004, zf + 0.004, 0.064], tone(scale3(wood, 0.92), 5));
  }
  // The drawer over the knees in its rail, an arched rail under it where the desk is an old one, the modesty panel.
  const [k0, k1] = [xa + pw, end === 'pedestal' ? xb - pw : end === 'panel' ? xb - 0.036 : xb - 0.05];
  const ky = yc - 0.1;
  along(m, [1, 0, 0], () => {
    box(m, [k0, ky, zf - 0.034], [k1, yc, zf - 0.012], (p, q) => scale3(body(p), q[2] > 0.5 ? 0.3 : 0.6), ['py', 'nx', 'px']);
    if (!plain) {
      const c = tone(wood, 9);
      const at = (u) => ky - 0.012 - 0.045 * (Math.abs(u) > 0.82 ? 1 : Math.abs(u) > 0.62 ? 0.35 : 0);
      const us = [-1, -0.82, -0.62, 0.62, 0.82, 1];
      for (let k = 0; k < 5; k++) {
        const [x0, x1] = [us[k], us[k + 1]].map((u) => lerp(k0, k1, (u + 1) / 2));
        const [ya, yb] = [at(us[k] * (k === 0 ? 1 : 0.999)), at(us[k + 1] * 0.999)];
        quadN(m, [x0, ya, zf - 0.006], [x1, yb, zf - 0.006], [x1, ky + 0.004, zf - 0.006], [x0, ky + 0.004, zf - 0.006], [0, 0, 1], c);
        quadN(m, [x0, ya, zf - 0.006], [x1, yb, zf - 0.006], [x1, yb, zf - 0.03], [x0, ya, zf - 0.03], [0, -1, 0], scale3(wood, 0.45));
      }
    }
    box(m, [k0, yt * 0.3, zb + 0.03], [k1, yc, zb + 0.05], tone(scale3(wood, 0.9), 4), ['py', 'nx', 'px']);
  });
  front(k0 + 0.008, ky + 0.008, k1 - 0.008, yc - 0.01, 50);
}

/**
 * A bookcase; `g` keeps the first version's settings, its solid is its box. A carcass set in under a moulded crown and on a base, a face frame round its
 * bays, boards with an eased front edge, books that lean, lie and stand in sets. `head`: `arch` (a curved rail over each bay), `rail` (a carved one) or none;
 * `crown`: `cornice` or `plain`; `base`: `plinth` or `feet`; `ends`: `panel` (fielded sides), `slats` (posts and rails over boards) or plain.
 */
export function shelfCaseMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const wood = hex(look.wood);
  if (level > 1) return standIn(size, scale3(wood, 0.9), scale3(wood, 0.66));
  const r = rng(seed);
  const m = new Mesh();
  const tone = (c, k) => woodTone(c, r, look, seed + k);
  const crown = g.crown === 'plain' ? 0.035 : 0.085;
  const lip = g.crown === 'plain' ? 0.012 : 0.04;
  const base = g.base === 'feet' ? 0.13 : 0.1;
  const [x0, x1, zb, zf] = [-X + lip, X - lip, -Z + 0.004, Z - lip];
  const top = h - crown;
  const body = tone(wood, 1);
  const s = 0.024;
  const stile = 0.045;
  const slats = g.ends === 'slats';
  const upright = (draw) => along(m, [0, 1, 0], draw);
  // The sides (outer faces, inner faces, or two posts with rails across), the back, the crown, the base.
  upright(() => {
    for (const k of [-1, 1]) {
      const [a, b] = k < 0 ? [x0, x0 + s] : [x1 - s, x1];
      if (slats && !level) {
        for (const z of [zb, zf - 0.05]) box(m, [a, 0, z], [b, top, z + 0.05], body, ['ny', 'py']);
        for (let q = 0; q < 4; q++) { const y = lerp(0.1, top - 0.1, q / 3); box(m, [a + 0.003, y - 0.035, zb + 0.05], [b - 0.003, y + 0.035, zf - 0.05], body, ['nz', 'pz']); }
        // (Boards between them, set back.)
        box(m, [a + 0.009, 0.06, zb + 0.05], [b - 0.009, top, zf - 0.05], tone(scale3(wood, 0.86), 8), ['ny', 'py', 'nz', 'pz']);
      } else box(m, [a, 0, zb], [b, top, zf - 0.006], body, ['ny', 'py', ...(level ? ['pz'] : [])]);
      if (g.ends === 'panel' && !level) for (const [ya, yb] of [[base + 0.07, h * 0.4], [h * 0.4 + 0.09, top - 0.07]]) fielded(m, (u, v, o) => [k < 0 ? x0 - o : x1 + o, v, u], [zb + 0.075, ya, zf - 0.08, yb], tone(scale3(wood, 1.02), 60 + k), { proud: 0.002, rise: 0.008, rim: 0.035 });
    }
    const back = tone(look.back ? hex(look.back) : scale3(wood, 0.6), 2);
    quadN(m, [x0 + s, base, zb + 0.014], [x1 - s, base, zb + 0.014], [x1 - s, top, zb + 0.014], [x0 + s, top, zb + 0.014], [0, 0, 1], back);
    quadN(m, [x0 + s, base - 0.02, zb], [x1 - s, base - 0.02, zb], [x1 - s, top, zb], [x0 + s, top, zb], [0, 0, -1], back);
  });
  along(m, [1, 0, 0], () => {
    const c = tone(scale3(wood, 1.03), 3);
    const ring = (y, i) => ringOf(-X, -Z, X, Z, i).map(([x, z]) => [x, y, Math.max(z, -Z + Math.min(i, 0.004))]);
    const rows = g.crown === 'plain' ? [[top, lip], [top + 0.004, 0], [h, 0]] : level ? [[top, lip], [h - 0.02, 0], [h, 0]] : [[top - 0.012, lip - 0.008], [top + 0.004, lip - 0.008], [top + 0.022, lip - 0.012], [top + 0.05, 0.008], [h - 0.022, 0.004], [h - 0.02, 0], [h, 0]];
    skin(m, rows.map(([y, i]) => ring(y, i)), c, { wrap: true, seam: () => true });
    sheet(m, ring(h, 0), [0, 1, 0], c);
    quadN(m, [x0, top, zb], [x1, top, zb], [x1, top, zf], [x0, top, zf], [0, -1, 0], scale3(wood, 0.45));
    const b = tone(scale3(wood, 0.93), 4);
    if (g.base === 'feet') {
      // A shaped rail between two bracket feet.
      const us = [x0 - 0.01, x0 + 0.11, x0 + 0.13, x0 + 0.21, x1 - 0.21, x1 - 0.13, x1 - 0.11, x1 + 0.01];
      const ys = [0, 0, 0.05, base - 0.045, base - 0.045, 0.05, 0, 0];
      if (level) quadN(m, [x0, base - 0.05, zf], [x1, base - 0.05, zf], [x1, base, zf], [x0, base, zf], [0, 0, 1], b);
      else for (let k = 0; k < 7; k++) {
        quadN(m, [us[k], ys[k], zf + 0.012], [us[k + 1], ys[k + 1], zf + 0.012], [us[k + 1], base, zf + 0.012], [us[k], base, zf + 0.012], [0, 0, 1], b);
        if (ys[k] + ys[k + 1]) quadN(m, [us[k], ys[k], zf + 0.012], [us[k + 1], ys[k + 1], zf + 0.012], [us[k + 1], ys[k + 1], zf - 0.012], [us[k], ys[k], zf - 0.012], [0, -1, 0], scale3(wood, 0.45));
      }
      if (!level) quadN(m, [x0 - 0.01, base, zf + 0.012], [x1 + 0.01, base, zf + 0.012], [x1, base + 0.008, zf], [x0, base + 0.008, zf], [0, 1, 1], b);
    } else slab(m, [x0 - lip * 0.55, zb, x1 + lip * 0.55, zf + lip * 0.55, 0], [x0 - lip * 0.35, zb, x1 + lip * 0.35, zf + lip * 0.35, base], b, ['nz']);
  });
  // The bays: a stile each side of them, a head, boards, doors below, books.
  const shelves = Math.max(2, g.shelves ?? 5);
  const bays = Math.max(1, g.bays ?? 1);
  const doors = Math.min(shelves - 1, g.doors ?? 0);
  const F = tone(scale3(wood, 1.04), 6);
  const bw = (x1 - x0) / bays;
  const rise = (top - 0.03 - base) / shelves;
  const zi = zf - 0.02;
  if (!level) upright(() => { for (let b = 0; b <= bays; b++) { const x = x0 + b * bw; const [a, c] = b === 0 ? [x + 0.0015, x + stile] : b === bays ? [x - stile, x - 0.0015] : [x - stile / 2, x + stile / 2]; box(m, [a, base, zi], [c, top, zf], F, ['nz', 'ny', 'py']); } });
  upright(() => { for (let b = 1; b < bays; b++) { const x = x0 + b * bw; box(m, [x - s / 2, base, zb + 0.014], [x + s / 2, top, zi], body, ['ny', 'py', 'nz', 'pz']); } });
  const metal = hex(look.metal ?? '#8b8d8f');
  for (let b = 0; b < bays; b++) {
    const [a, c] = [x0 + b * bw + (b ? stile / 2 : stile), x0 + (b + 1) * bw - (b < bays - 1 ? stile / 2 : stile)];
    const [ia, ic] = [x0 + b * bw + (b ? s / 2 : s), x0 + (b + 1) * bw - (b < bays - 1 ? s / 2 : s)];
    if (!level && g.head) {
      // The rail over the bay, curved or cut to a shallow ogee.
      const n = 8;
      const under = (u) => (g.head === 'arch' ? 0.03 + 0.085 * Math.abs(u) ** 2.4 : 0.045 + 0.03 * Math.cos(u * Math.PI * 2) * (1 - Math.abs(u) * 0.3) + 0.03 * Math.abs(u));
      along(m, [1, 0, 0], () => {
        for (let k = 0; k < n; k++) {
          const [u, v] = [(k / n) * 2 - 1, ((k + 1) / n) * 2 - 1];
          const [xa, xc, ya, yc] = [lerp(a, c, k / n), lerp(a, c, (k + 1) / n), top - under(u), top - under(v)];
          quadN(m, [xa, ya, zf - 0.003], [xc, yc, zf - 0.003], [xc, top, zf - 0.003], [xa, top, zf - 0.003], [0, 0, 1], F);
          quadN(m, [xa, ya, zf - 0.003], [xc, yc, zf - 0.003], [xc, yc, zi], [xa, ya, zi], [0, -1, 0], scale3(wood, 0.5));
        }
      });
    }
    if (doors > 0) {
      const [ya, yb] = [base + 0.006, base + rise * doors - 0.004];
      for (let k = 0; k < 2; k++) {
        const [p, q] = [lerp(a, c, k / 2) + 0.003, lerp(a, c, (k + 1) / 2) - 0.003];
        const col = tone(scale3(wood, 1.05), 40 + b * 4 + k);
        if (level) { if (!k) quadN(m, [ia, ya - 0.02, zi + 0.006], [ic, ya - 0.02, zi + 0.006], [ic, yb, zi + 0.006], [ia, yb, zi + 0.006], [0, 0, 1], col); continue; }
        upright(() => {
          box(m, [p, ya, zi + 0.002], [q, yb, zf - 0.002], col, ['nz']);
          fielded(m, (u, v, o) => [u, v, zf - 0.002 + o], [p + 0.05, ya + 0.055, q - 0.05, yb - 0.055], tone(scale3(wood, 1.05), 44 + b * 4 + k), { proud: 0.001, rise: 0.008, rim: 0.03 });
        });
        pullOn(m, 'knob', k ? p + 0.026 : q - 0.026, lerp(ya, yb, 0.62), zf - 0.004, metal);
      }
    }
    for (let k = doors; k < shelves; k++) {
      const y = base + rise * k;
      const board = tone(scale3(wood, 0.95), 50 + b * 8 + k);
      along(m, [1, 0, 0], () => {
        quadN(m, [ia, y + 0.024, zb + 0.014], [ic, y + 0.024, zb + 0.014], [ic, y + 0.024, zi - 0.002], [ia, y + 0.024, zi - 0.002], [0, 1, 0], board);
        quadN(m, [ia, y - 0.004, zi + 0.004], [ic, y - 0.004, zi + 0.004], [ic, y + 0.024, zi - 0.002], [ia, y + 0.024, zi - 0.002], [0, 0, 1], F);
        if (!level) quadN(m, [ia, y - 0.004, zb + 0.014], [ic, y - 0.004, zb + 0.014], [ic, y - 0.004, zi], [ia, y - 0.004, zi], [0, -1, 0], scale3(wood, 0.4));
      });
      bare(m, () => shelfOfBooks(m, r, [ia + 0.006, ic - 0.006], y + 0.024, rise - 0.06 - (k === shelves - 1 && g.head ? 0.03 : 0), zi - 0.03, Math.min(d * 0.55, 0.23), look, g, level));
    }
  }
  return fill(apart(m, layerStep(size, level)), size);
}

/** What books are bound in, and their pages. */
const BOOKS = ['#7a2e2a', '#2f4a6b', '#3f5f3a', '#8a6a2c', '#4a3558', '#8f8468', '#5a2f1f', '#274a4a', '#8c4a2a', '#5b4a36'];
const PAPER = [0.5, 0.46, 0.38];

/**
 * A shelf's books between x = `a` and `b`, standing on `y` with `room` over it, their spines near `zf`: sets of one binding, single ones, now and then a pile
 * lying down, the last one leaning on the row. From farther off, the row as one block with a broken top.
 */
export function shelfOfBooks(m, r, [a, b], y, room, zf, deep, look, g, level) {
  const colourful = Number(look.books ?? 0.8);
  const stop = lerp(a, b, Math.min(1, (g.fill ?? 0.8) + r.jitter(0.15)));
  const pick = () => scale3(hex(r.next() < colourful ? BOOKS[r.int(0, BOOKS.length - 1)] : ['#9a8f78', '#8c7a5c', '#6e5a42'][r.int(0, 2)]), r.range(0.68, 0.92));
  if (level) {
    const cut = lerp(a, stop, r.range(0.4, 0.65));
    for (const [p, q, k] of [[a, cut, 0.86], [cut, stop, 0.76]]) { const c = pick(); slab(m, [p, zf - deep, q, zf, y], [p, zf - deep, q, zf, y + room * k], (_, n) => scale3(n[1] > 0.5 ? PAPER : c, 0.75), ['nz', ...(p > a ? ['nx'] : [])]); }
    return;
  }
  const book = (x, t, height, depth, c, hidden) => slab(m, [x, zf - depth, x + t, zf, y], [x, zf - depth, x + t, zf, y + height], (p, n) => (n[1] > 0.5 ? PAPER : scale3(c, n[2] > 0.5 ? 1 : 0.7)), ['nz', ...hidden]);
  let x = a + r.range(0, 0.02);
  while (x < stop - 0.03) {
    if (r.next() < 0.12 && x + 0.24 < stop) {
      // A pile lying down.
      let py = y;
      for (let k = r.int(2, 4); k > 0; k--) {
        const [t, long, c, o] = [r.range(0.024, 0.042), r.range(0.18, 0.22), pick(), r.range(0, 0.02)];
        box(m, [x + o, py, zf - deep * 0.8], [x + o + long, py + t, zf - o], (p, n) => (Math.abs(n[0]) > 0.5 ? PAPER : scale3(c, n[1] > 0.5 ? 1.1 : 0.95)), ['nz', 'ny']);
        py += t;
      }
      x += 0.26;
      continue;
    }
    const set = r.next() < 0.45 ? r.int(3, 6) : 1;
    const [t, height, depth, c] = [r.range(0.026, 0.05), room * r.range(0.66, 0.97), deep * r.range(0.8, 1), pick()];
    for (let k = 0; k < set && x + t < stop; k++) {
      const last = k === set - 1 || x + t * 2 >= stop;
      book(x, t, height, depth, c, [...(k ? ['nx'] : []), ...(last ? [] : ['px'])]);
      if (set > 1 || t > 0.04) quadN(m, [x + 0.002, y + height * 0.72, zf + 0.0015], [x + t - 0.002, y + height * 0.72, zf + 0.0015], [x + t - 0.002, y + height * 0.8, zf + 0.0015], [x + 0.002, y + height * 0.8, zf + 0.0015], [0, 0, 1], set > 1 ? [0.55, 0.42, 0.2] : scale3(c, 0.5));
      x += t + 0.0015;
    }
  }
  if (x + 0.12 < b) {
    // The last one leans on the row.
    const [t, height, depth, c, lean] = [0.034, room * 0.8, deep * 0.9, pick(), 0.07];
    const P = [[x + lean, y], [x + lean + t, y + 0.004], [x + t, y + height], [x + 0.001, y + height - 0.004]];
    const at = ([u, v], z) => [u, v, z];
    quadN(m, ...P.map((p) => at(p, zf - 0.006)), [0, 0, 1], c);
    quadN(m, at(P[1], zf - 0.006), at(P[2], zf - 0.006), at(P[2], zf - depth), at(P[1], zf - depth), [1, 0.3, 0], scale3(c, 0.75));
    quadN(m, at(P[0], zf - 0.006), at(P[3], zf - 0.006), at(P[3], zf - depth), at(P[0], zf - depth), [-1, -0.3, 0], scale3(c, 0.5));
    quadN(m, at(P[2], zf - 0.006), at(P[3], zf - 0.006), at(P[3], zf - depth), at(P[2], zf - depth), [0, 1, 0], PAPER);
  }
}
