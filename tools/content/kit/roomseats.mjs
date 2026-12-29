// The rooms' first furniture, drawn again (kit-prop types `sofa`, `seat`, `table`; the owner, 29 December 2026: what was made in the size of the old
// pack's pieces has to look good and as if it belonged here; docs/coordination/2026-12-29-kit-refresh.md). The size, the solid, the looks and how each
// breaks are the first versions'; only what is drawn near by is new, by the maker of the house set (kit/house.mjs): stuffed parts with round edges and
// a cord along the seams, tapered legs, a back that leans, joints and pulls one can read. From farther off they are drawn as they were
// (kit/sofa.mjs, kit/furniture.mjs).
//
// Game space, metres; the front (+z) is where the sitter looks, a desk's drawers too.

import { cross, norm, sub } from '../env/mesh.mjs';
import { rng } from '../env/rng.mjs';
import { Mesh, bare, box, clamp01, hex, quadN, scale3 } from './geom.mjs';
import { apart, layerStep } from './coplanar.mjs';
import { woodTone } from './crate.mjs';
import { seatMesh, tableMesh } from './furniture.mjs';
import { covered } from './house.mjs';
import { sofaMesh } from './sofa.mjs';
import { along, fill, sheet, skin, tube } from './vessel.mjs';

const lerp = (p, q, t) => p + (q - p) * t;

/**
 * A stuffed or eased block from `lo` to `hi`: its upright edges cut `r` round, its upper edge drawn in the same way, its lower one by `foot`. Smooth all
 * round, two corners an edge (the house set's `pillow` has three, for bigger pieces). `bend(p)` moves its corners.
 */
function soft(m, lo, hi, r, colour, { bend = (p) => p, foot = 0, under = false, high = r } = {}) {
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
 * An armchair or sofa. Settings and `look` are `sofaMesh`'s; a cord runs along the cushions' front edges in the look's `piping`, or a shade of
 * the fabric.
 */
export function easyChairMesh(seed, size, g, look, level) {
  if (level) return sofaMesh(seed, size, g, look, level);
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const m = new Mesh();
  const r = rng(seed);
  const col = covered(seed, hex(look.fabric));
  const cushion = covered(seed + 9, hex(look.cushion ?? look.fabric), 1.07);
  const cord = scale3(hex(look.piping ?? look.fabric), look.piping ? 1 : 0.72);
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
    soft(m, [a + 0.006, y0, zb], [b - 0.006, y1, zb + 0.15], 0.05, cushion, { bend: ([x, y, z]) => { const t = (y - y0) / (y1 - y0); const e = Math.abs(x - mid) / ((b - a) / 2); return [x, y - 0.022 * e ** 4 * t, z - 0.085 * t + (z > zb + 0.07 ? 0.02 * Math.sin(Math.PI * t) * (1 - e * e) : 0)]; } });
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
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) bare(m, () => tube(m, [[sx * (X - 0.05), 0, sz * (Z - 0.055)], [sx * (X - 0.056), plinth + 0.005, sz * (Z - 0.062)]], [0.019, 0.032], 6, (p) => scale3(wood, 0.75 + 3 * p[1])));
  }
  return fill(apart(m, layerStep(size, level)), size);
}

/** A board or post whose section stays upright along x: `at(t)` gives the middle of its section [x, y, z] for t in 0..1, `half` [half its height, half its depth]. */
function bowed(m, at, n, half, colour, arch = () => 0) {
  const P = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; const [x, y, z] = at(t); const [a, b] = half; const up = arch(t); return [[x, y - a, z + b], [x, y + a + up, z + b], [x, y + a + up, z - b], [x, y - a, z - b]]; });
  skin(m, P, colour, { wrap: true, seam: () => true });
}

/**
 * A chair or bench of wood. Settings and `look` are `seatMesh`'s (its solid too): tapered legs, the hind pair bent back over the seat into the
 * back's posts, a crest rail bowed round the sitter, slats or rails between the posts, an eased seat over an apron, or a stuffed one.
 */
export function woodChairMesh(seed, size, g, look, level) {
  if (level) return seatMesh(seed, size, g, look, level);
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
  const zAt = (y) => -Z + 0.062 - 0.012 * clamp01(1 - y / ys) - 0.045 * clamp01((y - ys) / (h - ys)) ** 1.15;
  const px = X - t - 0.002;
  for (const s of [-1, 1]) {
    post([[s * (px - 0.004), 0, zAt(0)], [s * px, ys, zAt(ys)], [s * px, lerp(ys, h, 0.5), zAt(lerp(ys, h, 0.5))], [s * (px - 0.003), h - 0.018, zAt(h - 0.018)]], [0.013, t, t * 0.9, t * 0.72]);
    post([[s * (px - 0.006), 0, Z - t - 0.012], [s * (px - 0.004), ys - st + 0.008, Z - t - 0.008]], [0.012, t * 0.95]);
    // (Their ends: the hind one's over the crest, the front one's under the seat's round corner.)
    for (const [x, y, z, q] of [[s * (px - 0.003), h - 0.018, zAt(h - 0.018), t * 0.72], [s * (px - 0.004), ys - st + 0.008, Z - t - 0.008, t * 0.95]]) quadN(m, [x - q, y, z - q], [x + q, y, z - q], [x + q, y, z + q], [x - q, y, z + q], [0, 1, 0], legC);
  }
  // The seat, wider in front, over its apron.
  const seatC = look.seat ? covered(seed + 5, hex(look.seat), 1.04) : tone(wood, 2);
  const ap = tone(scale3(wood, 0.86), 6);
  const ya = [ys - st - 0.05, ys - st + 0.004];
  along(m, [1, 0, 0], () => box(m, [-px + t, ya[0], Z - 0.044], [px - t, ya[1], Z - 0.022], ap, ['ny', 'py', 'nx', 'px']));
  along(m, [0, 0, 1], () => { for (const s of [-1, 1]) box(m, [s * px - 0.01, ya[0], -Z + 0.08], [s * px + 0.01, ya[1], Z - 0.05], ap, ['ny', 'py', 'nz', 'pz']); });
  const draw = () => soft(m, [-X, ys - st, -Z + 0.052], [X, ys, Z], look.seat ? 0.018 : 0.012, seatC, { high: look.seat ? 0.026 : 0.008, foot: 0.006, under: true, bend: ([x, y, z]) => [x * (z < 0 ? 0.94 : 1), y, z] });
  if (look.seat) bare(m, draw);
  else along(m, [1, 0, 0], draw);
  // The back: a crest rail bowed backwards, higher in its middle, and what stands between it and a lower rail.
  const bow = (x) => -0.016 * (1 - (x / px) ** 2);
  const rail = (y, half, k, arch, c = wood) => along(m, [1, 0, 0], () => bowed(m, (u) => { const x = lerp(-px, px, u); return [x, y, zAt(y) + bow(x)]; }, 4, [half, 0.0095], tone(c, k), arch));
  const crest = 0.036;
  rail(h - crest - 0.016, crest, 3, (u) => 0.016 * Math.sin(Math.PI * u));
  const [y0, y1] = [ys + (h - ys) * 0.2, h - 2 * crest - 0.014];
  if (look.back) {
    // Stuffed: a panel between the posts.
    const c = covered(seed + 8, hex(look.back), 1.04);
    rail(y0, 0.014, 4);
    bare(m, () => {
      const P = [[y0 + 0.012, 0.004], [y0 + 0.04, 0.02], [y1 - 0.02, 0.02], [y1 + 0.006, 0.004]].map(([y, o]) => Array.from({ length: 5 }, (_, i) => { const x = lerp(-px + t * 0.8, px - t * 0.8, i / 4); return [x, y, zAt(y) + bow(x) + (i === 0 || i === 4 ? o * 0.35 : o)]; }));
      skin(m, P, c);
      quadN(m, ...[P[0][0], P[0][4], P[3][4], P[3][0]].map(([x, y, z]) => [x, y, z - 0.014]), [0, 0, -1], (p, n) => scale3(c(p, n), 0.8));
    });
  } else if (g.slats) {
    rail(y0, 0.015, 4);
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
    for (let k = 0; k < n; k++) rail(lerp(y0, y1, (k + 0.35) / n), Math.min(0.03, ((y1 - y0) / n) * 0.3), 10 + k, (u) => 0.008 * Math.sin(Math.PI * u));
  }
  // Round stretchers: one a side and one across between them.
  const sy = ys * 0.32;
  const rung = (a, b) => along(m, norm(sub(b, a)), () => tube(m, [a, b], 0.0085, 5, legC));
  for (const s of [-1, 1]) rung([s * (px - 0.003), sy, zAt(sy)], [s * (px - 0.004), sy, Z - t - 0.012]);
  rung([-px, sy, 0.01], [px, sy, 0.01]);
  return fill(apart(m, layerStep(size, level)), size);
}

/**
 * A desk. Settings and `look` are `tableMesh`'s for its `desk` style: an eased top over a rail, a pedestal of drawers on a recessed plinth, a
 * drawer over the knees, a framed end panel and a modesty panel; each drawer front stands proud in a dark joint and has a bar for a pull.
 */
export function writingDeskMesh(seed, size, g, look, level) {
  if (level) return tableMesh(seed, size, g, look, level);
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const m = new Mesh();
  const r = rng(seed);
  const wood = hex(look.wood);
  const tone = (c, k) => woodTone(c, r, look, seed + k);
  const metal = hex(look.metal ?? '#77797b');
  const top = tone(hex(look.top ?? look.wood), 20);
  // The top, 32 mm, its edge eased; under it a narrow shadow, then the carcass set in.
  const T = 0.034;
  along(m, [1, 0, 0], () => soft(m, [-X, h - T, -Z], [X, h, Z], 0.008, top, { high: 0.008, foot: 0.007, under: true }));
  const yt = h - T;
  const [xa, xb, zf, zb] = [-X + 0.035, X - 0.035, Z - 0.045, -Z + 0.035];
  const pw = Math.min(w * 0.3, 0.46);
  const body = tone(wood, 1);
  const upright = (draw) => along(m, [0, 1, 0], draw);
  // The pedestal on its plinth.
  const foot = 0.06;
  box(m, [xa + 0.02, 0, zb + 0.02], [xa + pw - 0.02, foot, zf - 0.03], scale3(wood, 0.35), ['ny', 'py']);
  upright(() => box(m, [xa, foot, zb], [xa + pw, yt, zf], (p, n) => scale3(body(p), n[2] > 0.5 ? 0.3 : n[1] < -0.5 ? 0.4 : 1), ['py']));
  const n = Math.max(1, g.drawers ?? 3);
  // (The lowest drawer is the deep one, for files.)
  const shares = Array.from({ length: n }, (_, k) => (k === 0 && n > 1 ? 1.55 : 1));
  const sum = shares.reduce((a, b) => a + b, 0);
  const pull = (x, y, z, long) => {
    box(m, [x - long, y - 0.005, z + 0.017], [x + long, y + 0.005, z + 0.026], (p, q) => scale3(metal, q[1] > 0.5 ? 1.25 : q[1] < -0.5 ? 0.6 : 1), []);
    for (const s of [-1, 1]) box(m, [x + s * long * 0.8 - 0.004, y - 0.004, z], [x + s * long * 0.8 + 0.004, y + 0.004, z + 0.017], scale3(metal, 0.7), ['nz', 'pz']);
  };
  const front = (x0, y0, x1, y1, c) => {
    const [z0, z1, e] = [zf, zf + 0.018, 0.005];
    const P = (i, z) => [[x0 + i, y0 + i, z], [x1 - i, y0 + i, z], [x1 - i, y1 - i, z], [x0 + i, y1 - i, z]];
    const [a, b, f] = [P(0, z0), P(0, z1 - e), P(e, z1)];
    const outs = [[0, -1, 0], [1, 0, 0], [0, 1, 0], [-1, 0, 0]];
    along(m, [1, 0, 0], () => {
      quadN(m, ...f, [0, 0, 1], c);
      for (let k = 0; k < 4; k++) {
        const j = (k + 1) % 4;
        const o = outs[k];
        quadN(m, a[k], a[j], b[j], b[k], o, (p) => scale3(c(p), 0.72));
        quadN(m, b[k], b[j], f[j], f[k], [o[0], o[1], 1], (p) => scale3(c(p), o[1] > 0 ? 1.12 : 0.88));
      }
    });
    return z1;
  };
  let y = foot + 0.008;
  for (let k = 0; k < n; k++) {
    const y1 = y + ((yt - foot - 0.02) * shares[k]) / sum;
    const z = front(xa + 0.012, y, xa + pw - 0.012, y1 - 0.013, tone(scale3(wood, 1.05), 30 + k));
    pull(xa + pw / 2, y1 - 0.013 - Math.min(0.06, (y1 - y) * 0.42), z, 0.06);
    y = y1;
  }
  // The end panel: a frame with its field set back, on two feet.
  const [e0, side] = [xb - 0.034, tone(wood, 2)];
  upright(() => {
    for (const z of [[zb, zb + 0.07], [zf - 0.07, zf]]) box(m, [e0, 0, z[0]], [xb, yt, z[1]], side, ['py', 'ny']);
    box(m, [e0 + 0.008, 0.09, zb + 0.07], [xb - 0.008, yt, zf - 0.07], tone(scale3(wood, 0.95), 3), ['py', 'nz', 'pz']);
  });
  along(m, [0, 0, 1], () => box(m, [e0, 0.06, zb + 0.07], [xb, 0.13, zf - 0.07], side, ['nz', 'pz']));
  // A shallow drawer over the knees, and the modesty panel behind them.
  const [k0, k1, ky] = [xa + pw, e0, yt - 0.105];
  along(m, [1, 0, 0], () => {
    box(m, [k0, ky, zf - 0.03], [k1, yt, zf], (p, q) => scale3(body(p), q[2] > 0.5 ? 0.3 : 0.6), ['py', 'nx', 'px']);
    box(m, [k0, yt * 0.32, zb + 0.03], [k1, yt, zb + 0.05], tone(scale3(wood, 0.9), 4), ['py', 'nx', 'px']);
  });
  const z = front(k0 + 0.008, ky + 0.008, k1 - 0.008, yt - 0.012, tone(scale3(wood, 1.05), 40));
  pull((k0 + k1) / 2, (ky + yt) / 2, z, 0.06);
  return fill(apart(m, layerStep(size, level)), size);
}
