// The rooms' tables, office chair and workbench, drawn again (KIT-REFRESH, docs/coordination/2026-12-29-kit-refresh.md; the chairs, desk and bookcases are
// kit/roomseats.mjs). Size, solid and how each breaks are the first versions' (kit/furniture.mjs, kit/yard.mjs), the settings that say so too; the looks
// of a piece differ in their parts (`set`): what stands under a top, its edge, its pulls.
//
// Game space, metres; the front is +z (the workbench's drawers face −z, as they did).

import { rng } from '../env/rng.mjs';
import { Mesh, bare, box, clamp01, groundShade, hex, quadN, scale3 } from './geom.mjs';
import { apart, layerStep } from './coplanar.mjs';
import { woodTone } from './crate.mjs';
import { covered, spun } from './house.mjs';
import { deskLeg, fielded, framed, pullOn, ringOf, slab, soft } from './roomseats.mjs';
import { along, fill, sheet, skin, tube } from './vessel.mjs';

const lerp = (p, q, t) => p + (q - p) * t;
const TAU = Math.PI * 2;
const oval = (rx, rz, y, n, phase = 0) => Array.from({ length: n }, (_, k) => [rx * Math.cos(phase + (k / n) * TAU), y, rz * Math.sin(phase + (k / n) * TAU)]);

/** A table top with a moulded edge from `y` up to `h`: a nose, a hollow, a small mould underneath; `boards` strips along x, each a tone of its own. */
export function plankTop(m, [X, Z], y, h, tones, under, { boards = 1, plain = false, tuck = 0.022 } = {}) {
  const T = h - y;
  const rows = plain ? [[y, 0.006], [y + 0.004, 0], [h - 0.007, 0], [h, 0.007]] : [[y, tuck], [y + T * 0.3, tuck * 0.45], [y + T * 0.42, 0.001], [h - T * 0.28, 0], [h - 0.003, 0.005], [h, 0.013]];
  along(m, [1, 0, 0], () => {
    skin(m, rows.map(([v, i]) => ringOf(-X, -Z, X, Z, i).map(([a, b]) => [a, v, b])), tones[0], { wrap: true, seam: () => true });
    const i = rows[rows.length - 1][1];
    for (let k = 0; k < boards; k++) {
      const [a, b] = [lerp(-Z + i, Z - i, k / boards), lerp(-Z + i, Z - i, (k + 1) / boards)];
      quadN(m, [-X + i, h, a], [X - i, h, a], [X - i, h, b], [-X + i, h, b], [0, 1, 0], tones[k % tones.length]);
    }
    quadN(m, ...ringOf(-X, -Z, X, Z, rows[0][1]).map(([a, b]) => [a, y, b]), [0, -1, 0], under);
  });
}

/**
 * A table on legs; it collides as its box. Settings `g`: `top` (thickness), `leg` (width), `apron` (depth), `inset` (legs and apron in from the edge),
 * `legs`: `turned`, `square` (tapered), `trestle` (posts on a foot at each end, a stretcher between) or `pedestal` (two turned columns on splayed
 * feet); `boards` (strips in the top), `shelf` (height of a low board between the legs), `drawer` (fronts in the long apron, with `pull`). `look`: `wood`,
 * `top`, `cloth` (a runner), `metal`, `jitter`, `grime`.
 */
export function frameTableMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const wood = hex(look.wood);
  const topC = hex(look.top ?? look.wood);
  const r = rng(seed);
  const m = new Mesh();
  const tone = (c, k) => woodTone(c, r, look, seed + k);
  const legs = g.legs ?? 'square';
  const yt = h - g.top;
  const [x0, z0] = [X - g.inset - g.leg / 2, Z - g.inset - g.leg / 2];
  const ends = legs === 'trestle' || legs === 'pedestal';
  if (level > 1) {
    // The top, and what stands under it as one dark block set in.
    const [y, k] = [yt - g.apron * 0.6, ends ? 0.6 : 1];
    slab(m, [-X, -Z, X, Z, y], [-X, -Z, X, Z, h], (p, n) => (n[1] > 0.5 ? topC : scale3(wood, 0.85)));
    slab(m, [-x0, -z0 * k, x0, z0 * k, 0], [-x0, -z0 * k, x0, z0 * k, y], (p) => scale3(wood, 0.5 * groundShade(p[1], 0.3, 0.8)), ['py']);
    return m;
  }
  const under = scale3(wood, 0.42);
  const legC = tone(scale3(wood, 0.93), 1);
  const ap = tone(scale3(wood, 0.9), 9);
  const t = g.leg / 2;
  const xe = X * 0.68;
  if (level) {
    slab(m, [-X + 0.008, -Z + 0.008, X - 0.008, Z - 0.008, yt], [-X, -Z, X, Z, h], tone(topC, 20));
    quadN(m, [-X, yt, -Z], [X, yt, -Z], [X, yt, Z], [-X, yt, Z], [0, -1, 0], under);
    if (ends) {
      for (const s of [-1, 1]) {
        const x = s * xe;
        slab(m, [x - 0.05, -z0 * 0.8, x + 0.05, z0 * 0.8, 0], [x - 0.04, -z0 * 0.7, x + 0.04, z0 * 0.7, 0.09], legC);
        slab(m, [x - 0.045, -0.09, x + 0.045, 0.09, 0.09], [x - 0.045, -0.09, x + 0.045, 0.09, yt], legC, ['py']);
      }
      box(m, [-xe, 0.2, -0.02], [xe, 0.3, 0.02], ap, ['nx', 'px']);
    } else {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) slab(m, [sx * x0 - t * 0.65, sz * z0 - t * 0.65, sx * x0 + t * 0.65, sz * z0 + t * 0.65, 0], [sx * x0 - t, sz * z0 - t, sx * x0 + t, sz * z0 + t, yt], legC, ['py']);
      box(m, [-x0, yt - g.apron, -z0], [x0, yt, z0], ap, ['py', 'ny']);
      if (g.shelf) box(m, [-x0 + 0.004, g.shelf, -z0 + 0.004], [x0 - 0.004, g.shelf + 0.02, z0 - 0.004], ap);
    }
    return fill(apart(m, layerStep(size, level)), size);
  }
  const lap = look.cloth ? 0.003 : 0;
  const boards = g.boards ?? 1;
  plankTop(m, [X, Z], yt, h - lap, Array.from({ length: boards }, (_, k) => tone(topC, 20 + k)), under, { boards, plain: legs === 'trestle', tuck: Math.min(0.022, g.inset * 0.6) });
  if (look.cloth) {
    // A runner with a stripe along each side, a hand's breadth of it down each end.
    const c = covered(seed + 3, hex(look.cloth), 1.05);
    const cw = d * 0.17;
    bare(m, () => {
      const path = [[-X - 0.004, h - 0.15], [-X - 0.004, h - 0.01], [-X + 0.008, h], [X - 0.008, h], [X + 0.004, h - 0.01], [X + 0.004, h - 0.15]];
      for (let k = 0; k < 5; k++) {
        const [a, b] = [path[k], path[k + 1]];
        quadN(m, [a[0], a[1], -cw], [b[0], b[1], -cw], [b[0], b[1], cw], [a[0], a[1], cw], k < 2 ? [-1, 0.4, 0] : k > 2 ? [1, 0.4, 0] : [0, 1, 0], c);
      }
      for (const z of [-cw + 0.02, cw - 0.03]) quadN(m, [-X + 0.01, h + 0.0012, z], [X - 0.01, h + 0.0012, z], [X - 0.01, h + 0.0012, z + 0.01], [-X + 0.01, h + 0.0012, z + 0.01], [0, 1, 0], scale3(hex(look.cloth), 0.55));
    });
  }
  if (ends) {
    for (const s of [-1, 1]) {
      const x = s * xe;
      if (legs === 'trestle') {
        // A foot and a head beam, their ends cut away, two posts between.
        const beam = (y, up) => along(m, [0, 0, 1], () => {
          const [ya, yb, q] = up ? [y, y + 0.075, z0 * 0.86] : [y, y + 0.09, z0 * 0.95];
          const P = [[-q, up ? yb : ya], [-q, up ? yb - 0.03 : ya + 0.045], [-q * 0.55, up ? ya : yb], [q * 0.55, up ? ya : yb], [q, up ? yb - 0.03 : ya + 0.045], [q, up ? yb : ya]];
          for (const k of [-1, 1]) sheet(m, P.map(([z, v]) => [x + k * 0.042, v, z]), [k, 0, 0], legC);
          for (let k = 0; k < 5; k++) {
            const [a, b] = [P[k], P[k + 1]];
            quadN(m, [x - 0.042, a[1], a[0]], [x + 0.042, a[1], a[0]], [x + 0.042, b[1], b[0]], [x - 0.042, b[1], b[0]], k === 0 ? [0, 0, -1] : k === 4 ? [0, 0, 1] : [0, up ? -1 : 1, 0], legC);
          }
        });
        beam(0, false);
        beam(yt - 0.075, true);
        along(m, [0, 1, 0], () => { for (const z of [-0.13, 0.13]) box(m, [x - 0.032, 0.08, z - 0.045], [x + 0.032, yt - 0.07, z + 0.045], legC, ['ny', 'py']); });
      } else {
        // A turned column over a pair of sabre feet.
        along(m, [0, 1, 0], () => spun(m, [x, 0, 0], [0, 1, 0], [[0.045, 0.1], [0.06, 0.13], [0.06, 0.24], [0.036, 0.28], [0.066, 0.42], [0.034, yt - 0.13], [0.052, yt - 0.1], [0.052, yt - 0.03]], 10, legC, { hard: [2] }));
        box(m, [x - 0.05, yt - 0.04, -z0 * 0.72], [x + 0.05, yt, z0 * 0.72], legC, ['py']);
        for (const k of [-1, 1]) tube(m, [[x, 0.2, k * 0.03], [x, 0.17, k * z0 * 0.42], [x, 0.045, k * z0 * 0.8], [x, 0.018, k * z0 * 0.95]], [[0.05, 0.03], [0.04, 0.028], [0.026, 0.026], [0.018, 0.03]], 6, legC, { caps: true, up: [1, 0, 0] });
      }
    }
    along(m, [1, 0, 0], () => {
      if (legs === 'trestle') {
        box(m, [-xe - 0.1, 0.22, -0.021], [xe + 0.1, 0.33, 0.021], ap);
        for (const s of [-1, 1]) slab(m, [s * (xe + 0.06) - 0.014, -0.014, s * (xe + 0.06) + 0.014, 0.014, 0.19], [s * (xe + 0.06) - 0.02, -0.014, s * (xe + 0.06) + 0.02, 0.014, 0.37], legC);
      } else tube(m, [[-xe, 0.19, 0], [-xe * 0.45, 0.19, 0], [0, 0.19, 0], [xe * 0.45, 0.19, 0], [xe, 0.19, 0]], [0.016, 0.026, 0.02, 0.026, 0.016], 7, ap);
    });
    return fill(apart(m, layerStep(size, level)), size);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) deskLeg(m, legs, [sx * x0, sz * z0], yt, legC, t);
  // The apron, set in from the legs' faces; a drawer in the long one.
  const a = g.apron;
  const o = t * 0.6;
  along(m, [1, 0, 0], () => { for (const s of [-1, 1]) box(m, [-x0 + t, yt - a, s * (z0 + o - 0.012) - 0.012], [x0 - t, yt, s * (z0 + o - 0.012) + 0.012], ap, ['py', 'nx', 'px']); });
  along(m, [0, 0, 1], () => { for (const s of [-1, 1]) box(m, [s * (x0 + o - 0.012) - 0.012, yt - a, -z0 + t], [s * (x0 + o - 0.012) + 0.012, yt, z0 - t], ap, ['py', 'nz', 'pz']); });
  if (g.drawer) {
    const metal = hex(look.metal ?? '#b59a55');
    const zf = z0 + o;
    for (let k = 0; k < g.drawer; k++) {
      const [u0, u1] = [lerp(-x0 + t + 0.02, x0 - t - 0.02, k / g.drawer) + 0.008, lerp(-x0 + t + 0.02, x0 - t - 0.02, (k + 1) / g.drawer) - 0.008];
      quadN(m, [u0 - 0.004, yt - a + 0.008, zf + 0.001], [u1 + 0.004, yt - a + 0.008, zf + 0.001], [u1 + 0.004, yt - 0.006, zf + 0.001], [u0 - 0.004, yt - 0.006, zf + 0.001], [0, 0, 1], scale3(wood, 0.25));
      along(m, [1, 0, 0], () => fielded(m, (x, y, q) => [x, y, zf + 0.001 + q], [u0, yt - a + 0.012, u1, yt - 0.01], tone(scale3(wood, 1.05), 30 + k), { proud: 0.004, rise: 0.004, rim: 0.014 }));
      pullOn(m, g.pull ?? 'knob', (u0 + u1) / 2, yt - a / 2, zf + 0.0092, metal);
    }
  }
  if (g.shelf) along(m, [1, 0, 0], () => {
    const c = tone(scale3(topC, 0.95), 12);
    const at = [-x0 + 0.002, -z0 + 0.002, x0 - 0.002, z0 - 0.002];
    slab(m, [...at, g.shelf], [...at, g.shelf + 0.015], c);
    quadN(m, ...ringOf(...at, 0).map(([x, z]) => [x, g.shelf, z]), [0, -1, 0], under);
  });
  return fill(apart(m, layerStep(size, level)), size);
}

/**
 * A round (oval) table on a turned column. Settings `g`: `top` (thickness), `apron`, `apronK` (the drum's size as a part of the top's), `foot` (`round`: a
 * turned base; `cross`: four sabre feet) and its solid, the same for every look: `base` (width), `baseH`, `column` (width), `under` (underside of the
 * top's two slabs), `long`, `wide` (half their short sides). `look`: `wood`, `top`, `cloth` (over the whole top, in folds), `jitter`, `grime`.
 */
export function ovalTableMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const wood = hex(look.wood);
  const topC = hex(look.top ?? look.wood);
  const cloth = look.cloth ? hex(look.cloth) : null;
  const m = new Mesh();
  const [R, c] = [g.base / 2, g.column / 2];
  if (!level) m.boxes = [
    [-R, 0, -R, R, g.baseH, R],
    [-c, g.baseH, -c, c, h, c],
    [-g.long, g.under, -Z, g.long, h, Z],
    [-X, g.under, -g.wide, X, h, g.wide],
  ];
  const y0 = h - g.top;
  const n = level ? (level > 1 ? 8 : 12) : 24;
  const phase = level ? Math.PI / n : 0;
  const ring = (k, y) => oval(X * k, Z * k, y, n, phase);
  if (level > 1) {
    const col = (p, q) => scale3(cloth ?? (q[1] > 0.5 ? topC : wood), q[1] > 0.5 ? 0.95 : 0.7);
    skin(m, [ring(1, h - (cloth ? 0.16 : 0.1)), ring(1, h)], col, { wrap: true });
    sheet(m, ring(1, h), [0, 1, 0], col);
    slab(m, [-R * 0.9, -R * 0.9, R * 0.9, R * 0.9, 0], [-c * 0.7, -c * 0.7, c * 0.7, c * 0.7, h - 0.1], scale3(wood, 0.6), ['py']);
    return fill(m, size);
  }
  const r = rng(seed);
  const tone = (k0, k) => woodTone(k0, r, look, seed + k);
  const col = tone(scale3(wood, 0.92), 1);
  if (level) {
    const topT = cloth ? covered(seed, cloth, 0.95) : tone(topC, 20);
    const y = cloth ? h - 0.16 : y0;
    skin(m, [ring(0.985, y), ring(1, h)], topT, { wrap: true });
    sheet(m, ring(1, h), [0, 1, 0], topT);
    sheet(m, ring(0.985, y), [0, -1, 0], scale3(wood, 0.4));
    slab(m, [-R, -R, R, R, 0], [-c * 0.75, -c * 0.75, c * 0.75, c * 0.75, g.baseH], col, ['py']);
    slab(m, [-c * 0.75, -c * 0.75, c * 0.75, c * 0.75, g.baseH], [-c * 0.6, -c * 0.6, c * 0.6, c * 0.6, y0], col, ['py']);
    return fill(apart(m, layerStep(size, level)), size);
  }
  const T = g.top;
  const topT = tone(topC, 20);
  const lap = cloth ? 0.006 : 0;
  const dull = scale3(wood, 0.4);
  along(m, [1, 0, 0], () => {
    const rows = [[0.965, y0], [0.985, y0 + T * 0.28], [1, y0 + T * 0.4], [1, h - T * 0.25], [0.994, h - 0.004], [0.982, h]].map(([k, y]) => ring(k - lap, y - lap));
    if (!cloth) {
      skin(m, rows, topT, { wrap: true, hard: [2] });
      sheet(m, rows[5], [0, 1, 0], topT);
    }
    sheet(m, rows[0], [0, -1, 0], dull);
    // The drum under it.
    const k = g.apronK ?? 0.86;
    skin(m, [ring(k, y0 - g.apron), ring(k, y0)], tone(scale3(wood, 0.88), 3), { wrap: true });
    skin(m, [ring(k - 0.03, y0), ring(k - 0.03, y0 - g.apron), ring(k, y0 - g.apron)], () => dull, { wrap: true, hard: [1] });
  });
  if (cloth) bare(m, () => {
    // The cloth: flat on the top, its edge falling in folds.
    const cc = covered(seed + 4, cloth, 1.04);
    const fold = (k, y, a, v = 0) => ring(1, y).map(([x, , z], i) => { const q = k - (i % 2 ? a : 0); return [x * q, y + (i % 4 === 0 ? v : 0), z * q]; });
    const P = [fold(0.995, h - 0.17, 0.03, 0.02), fold(1, h - 0.06, 0.012), fold(0.998, h - 0.008, 0), fold(0.985, h, 0)];
    skin(m, P, (p, q) => scale3(cc(p, q), 0.86 + 0.14 * clamp01((p[1] - h + 0.17) * 6)), { wrap: true });
    sheet(m, P[3], [0, 1, 0], cc);
  });
  // The column, turned; the foot.
  const cross = g.foot === 'cross';
  along(m, [0, 1, 0], () => {
    const foot = cross ? [[0.05, 0.07], [0.075, 0.1], [0.08, 0.17], [0.055, 0.215]] : [[R, 0], [R, 0.03], [R * 0.9, 0.05], [R * 0.86, 0.075], [R * 0.45, 0.115], [0.075, 0.17], [0.09, 0.19], [0.06, 0.215]];
    spun(m, [0, 0, 0], [0, 1, 0], [...foot, [0.095, 0.3], [0.092, 0.36], [0.05, 0.5], [0.046, 0.53], [0.066, 0.545], [0.066, 0.56], [0.05, 0.575], [0.085, y0]], 10, col, { hard: cross ? [] : [1] });
  });
  if (cross) for (let k = 0; k < 4; k++) {
    const [cx, cz] = [[1, 0], [0, 1], [-1, 0], [0, -1]][k];
    tube(m, [[0.05, 0.15], [0.12, 0.14], [0.19, 0.06], [R - 0.004, 0.022]].map(([q, y]) => [cx * q, y, cz * q]), [[0.045, 0.026], [0.036, 0.025], [0.024, 0.024], [0.02, 0.026]], 6, col, { caps: true, up: [cz, 0, cx] });
  }
  return fill(apart(m, layerStep(size, level)), size);
}

/** A mesh turned half round about y. */
function turnedBack(m) {
  for (let i = 0; i < m.P.length; i += 3) for (const k of [0, 2]) { m.P[i + k] = -m.P[i + k]; m.N[i + k] = -m.N[i + k]; }
  return m;
}

/**
 * A workbench: a thick top on a deep apron, a cabinet of drawers or two doors between squared posts, a joiner's vice at one end and what was left lying on
 * the top. Settings `g`: `front` (`drawers` or `doors`), `drawers`, `kit` (`toolbox`, `cans`, `board`), `pull`. `look`: `wood` (the top), `cabinet`, `vice`,
 * `tool`, `trim`, `grime`. Its solid is the first version's: the cabinet, the top with its apron, the vice and tools as one low block.
 */
export function joinersBenchMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const wood = hex(look.wood);
  const cab = hex(look.cabinet ?? look.wood);
  const viceC = hex(look.vice ?? '#3d5a78');
  // (Drawn with its drawers towards +z, the vice at +x, then turned round.)
  const m = new Mesh();
  if (level > 1) {
    slab(m, [-0.5, -0.45, 0.4, 0.45, 0], [-0.5, -0.45, 0.4, 0.45, 0.72], scale3(cab, 0.7), ['py']);
    slab(m, [-X, -Z, 0.5, Z, 0.72], [-X, -Z, 0.5, Z, 0.9], scale3(wood, 0.95));
    return turnedBack(m);
  }
  const r = rng(seed);
  const dress = { jitter: 0.1, ...look };
  const tone = (c, k) => woodTone(c, r, dress, seed + k);
  const body = tone(cab, 1);
  const metal = hex(look.trim ?? '#8b9094');
  const iron = (c) => (p, n) => scale3(c, 0.72 + 0.32 * clamp01(n[1] + 0.35));
  const toolC = hex(look.tool ?? '#a8261e');
  const top = tone(wood, 2);
  const finish = () => {
    const out = turnedBack(fill(apart(m, layerStep(size, level)), size));
    out.boxes = [
      [-0.4, 0, -0.45, 0.5, 0.6, 0.45],
      [-0.5, 0.6, -Z, X, 0.9, Z],
      [-X, 0.8, -0.35, X, h, 0.35],
    ];
    return out;
  };
  // The vice: a wooden cheek along the end, its jaw on two bars, a screw with a bar through its head.
  const vice = () => {
    const c = tone(scale3(wood, 0.8), 14);
    along(m, [0, 0, 1], () => {
      box(m, [0.44, 0.86, -0.17], [0.475, 0.99, 0.17], c, level ? ['ny'] : []);
      slab(m, [0.5, -0.16, 0.545, 0.16, 0.81], [0.5, -0.17, 0.545, 0.17, 0.99], c, []);
    });
    bare(m, () => {
      if (level) { box(m, [0.475, 0.91, -0.03], [X, 0.95, 0.03], iron(viceC), ['nx']); return; }
      box(m, [0.4, 0.83, -0.05], [0.5, 0.87, 0.05], iron(viceC), ['nx', 'px']);
      for (const z of [-0.1, 0.1]) tube(m, [[0.47, 0.93, z], [0.505, 0.93, z]], 0.011, 6, iron(metal));
      spun(m, [0.545, 0.9, 0], [1, 0, 0], [[0.03, 0], [0.03, 0.01], [0.016, 0.012], [0.016, X - 0.545 - 0.001], [0, X - 0.545]], 8, iron(viceC));
      tube(m, [[0.557, 0.83, 0], [0.557, 0.97, 0]], 0.006, 5, iron(metal), { caps: true });
    });
  };
  const kit = g.kit ?? 'toolbox';
  const things = () => {
    const t = (c, k = 1) => (p, n) => scale3(c, k * (0.72 + 0.34 * clamp01(n[1] + 0.2)));
    if (kit === 'toolbox') bare(m, () => {
      const [a, b] = [-0.5, -0.08];
      slab(m, [a, -0.09, b, 0.09, 0.9], [a, -0.09, b, 0.09, 0.95], t(toolC));
      slab(m, [a - 0.004, -0.094, b + 0.004, 0.094, 0.952], [a + 0.012, -0.05, b - 0.012, 0.05, 0.984], t(toolC, 1.1));
      if (level) return;
      for (const x of [a + 0.07, b - 0.07]) box(m, [x - 0.014, 0.935, 0.09], [x + 0.014, 0.967, 0.097], iron(metal), ['nz']);
      tube(m, [[a + 0.13, 0.982, 0], [a + 0.14, h - 0.003, 0], [b - 0.14, h - 0.003, 0], [b - 0.13, 0.982, 0]], 0.0055, 5, iron(metal));
    });
    else if (kit === 'cans') bare(m, () => {
      for (const [x, z, q, k, y] of [[-0.38, -0.12, 0.062, 1, 0.988], [-0.2, 0.08, 0.052, 0.75, 0.975], [-0.42, 0.14, 0.045, 1.2, 0.96]]) {
        const [c, lid] = [t(toolC, k), iron(metal)];
        spun(m, [x, 0, z], [0, 1, 0], level ? [[q, 0.9], [q, y]] : [[q, 0.9], [q + 0.002, 0.905], [q - 0.002, 0.912], [q - 0.002, y - 0.01], [q + 0.002, y - 0.006], [q + 0.001, y]], level ? 6 : 10, (p, n, row) => (row === 3 || row === 4 ? lid(p, n) : c(p, n)));
        sheet(m, oval(q, q, y, level ? 6 : 10).map(([a, v, b]) => [x + a, v, z + b]), [0, 1, 0], lid);
      }
      if (!level) { box(m, [-0.16, 0.9, -0.2], [-0.02, 0.91, -0.18], t(hex('#a67c4e'))); box(m, [-0.02, 0.9, -0.215], [0.045, 0.914, -0.165], t(hex('#2b2723'))); }
    });
    else {
      // A board, a plane on it, a small case.
      along(m, [1, 0, 0], () => box(m, [-0.5, 0.9, 0.12], [0.2, 0.925, 0.3], tone(scale3(wood, 1.3), 40), ['ny']));
      slab(m, [-0.22, 0.18, 0.02, 0.245, 0.925], [-0.22, 0.18, 0.02, 0.245, 0.965], tone(hex('#6a4326'), 41));
      if (!level) {
        slab(m, [-0.19, 0.2, -0.17, 0.225, 0.965], [-0.2, 0.2, -0.18, 0.225, 0.998], tone(hex('#6a4326'), 42));
        bare(m, () => slab(m, [-0.13, 0.186, -0.12, 0.239, 0.965], [-0.16, 0.186, -0.15, 0.239, 0.994], iron(metal)));
      }
      bare(m, () => slab(m, [-0.45, -0.25, -0.05, -0.05, 0.9], [-0.44, -0.24, -0.06, -0.06, 0.98], t(toolC)));
    }
  };
  if (level) {
    slab(m, [-0.5, -0.45, 0.4, 0.45, 0], [-0.5, -0.45, 0.4, 0.45, 0.62], body, ['py']);
    box(m, [-0.52, 0.62, -0.48], [0.45, 0.82, 0.48], tone(scale3(wood, 0.75), 3), ['py', 'ny']);
    slab(m, [-X, -Z, 0.5, Z, 0.82], [-X, -Z, 0.5, Z, 0.9], top);
    quadN(m, [-X, 0.82, -Z], [0.5, 0.82, -Z], [0.5, 0.82, Z], [-X, 0.82, Z], [0, -1, 0], scale3(wood, 0.4));
    quadN(m, [-0.43, 0.09, 0.453], [0.33, 0.09, 0.453], [0.33, 0.57, 0.453], [-0.43, 0.57, 0.453], [0, 0, 1], scale3(cab, 0.72));
    vice();
    things();
    return finish();
  }
  // The top: thick, its edge eased, a row of dog holes along the front.
  along(m, [1, 0, 0], () => {
    const ring = (y, i) => ringOf(-X, -Z, 0.5, Z, i).map(([a, b]) => [a, y, b]);
    skin(m, [ring(0.805, 0.012), ring(0.815, 0), ring(0.89, 0), ring(0.9, 0.01)], top, { wrap: true, seam: () => true });
    const n = 5;
    for (let k = 0; k < n; k++) { const [a, b] = [lerp(-Z + 0.01, Z - 0.01, k / n), lerp(-Z + 0.01, Z - 0.01, (k + 1) / n)]; quadN(m, [-X + 0.01, 0.9, a], [0.49, 0.9, a], [0.49, 0.9, b], [-X + 0.01, 0.9, b], [0, 1, 0], tone(scale3(wood, 1.02), 20 + k)); }
    quadN(m, ...ring(0.805, 0.012), [0, -1, 0], scale3(wood, 0.4));
    for (let k = 0; k < 5; k++) { const x = lerp(-0.45, 0.36, k / 4); quadN(m, [x, 0.902, 0.43], [x + 0.022, 0.902, 0.43], [x + 0.022, 0.902, 0.46], [x, 0.902, 0.46], [0, 1, 0], scale3(wood, 0.12)); }
    box(m, [-0.52, 0.655, -0.47], [0.46, 0.806, 0.47], tone(scale3(wood, 0.78), 3), ['py']);
  });
  // Posts at the corners, the carcass between them, a rail at the foot and at the head.
  along(m, [0, 1, 0], () => {
    for (const x of [-0.5, 0.33]) for (const z of [-0.45, 0.38]) box(m, [x, 0, z], [x + 0.07, 0.66, z + 0.07], tone(scale3(cab, 1.05), 5), ['ny', 'py']);
    box(m, [-0.488, 0.05, -0.435], [0.388, 0.66, 0.415], (p, n) => scale3(body(p, n), n[2] > 0.5 ? 0.35 : 0.85), ['py']);
  });
  along(m, [1, 0, 0], () => { for (const y of [0.05, 0.6]) box(m, [-0.43, y, 0.415], [0.33, y + 0.05, 0.44], tone(cab, 6), ['nz', 'nx', 'px']); });
  const face = (u, v, o) => [u, v, 0.424 + o];
  const pull = g.pull ?? 'cup';
  if ((g.front ?? 'drawers') === 'drawers') {
    const n = Math.max(1, g.drawers ?? 3);
    for (let k = 0; k < n; k++) {
      const [a, b] = [lerp(0.104, 0.6, k / n), lerp(0.104, 0.6, (k + 1) / n) - 0.008];
      along(m, [1, 0, 0], () => fielded(m, face, [-0.424, a, 0.324, b], tone(scale3(cab, 1.08), 30 + k), { proud: 0.006, rise: 0.005, rim: 0.02 }));
      for (const x of n > 3 ? [-0.05] : [-0.24, 0.14]) pullOn(m, pull, x, (a + b) / 2 + 0.005, 0.424 + 0.011, metal);
    }
  } else {
    for (const [a, b, x] of [[-0.424, -0.054, -0.09], [-0.046, 0.324, -0.01]]) {
      along(m, [0, 1, 0], () => framed(m, face, [a, 0.106, b, 0.594], tone(scale3(cab, 1.08), 30 + (a > -0.1 ? 1 : 0))));
      pullOn(m, pull, x, 0.42, 0.424 + 0.014, metal);
    }
  }
  // Boards on its sides: dark joints.
  for (const s of [-1, 1]) for (let k = 1; k < 5; k++) {
    const z = lerp(-0.38, 0.38, k / 5);
    const x = s > 0 ? 0.3905 : -0.4905;
    quadN(m, [x, 0.06, z - 0.003], [x, 0.06, z + 0.003], [x, 0.65, z + 0.003], [x, 0.65, z - 0.003], [s, 0, 0], scale3(cab, 0.35));
  }
  vice();
  things();
  return finish();
}

/**
 * An office chair: a star of five feet on castors, a gas column, a stuffed seat that rolls over at the front, a back bent round the sitter, arms on
 * brackets. Its solid and settings are `officeChairMesh`'s (kit/furniture.mjs); besides: `headrest`, `arms` (`post`: a pad on an upright, `loop`: a bent
 * strap), `channels` (seams across the back). `look`: `fabric`, `frame`, `metal`, `pad`, `grime`.
 */
export function taskChairMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const fabric = hex(look.fabric);
  const frame = hex(look.frame ?? '#2b2d30');
  const seat = g.seat;
  const zs = -Z + g.seatRear;
  const sw = X - g.arm;
  const m = new Mesh();
  if (level > 1) {
    slab(m, [-sw, -Z + 0.04, sw, -Z + 0.12, seat], [-sw + 0.03, -Z, sw - 0.03, -Z + 0.06, h], scale3(fabric, 0.85));
    slab(m, [-0.08, -0.08, 0.08, 0.08, 0], [-sw, zs, sw, Z, seat], (p, n) => (n[1] > 0.5 ? scale3(fabric, 0.85) : frame));
    return m;
  }
  const [bw, bh] = g.base;
  if (!level) m.boxes = [
    [-bw, 0, -Z + g.baseZ[0], bw, bh, Z - g.baseZ[1]],
    [-g.stem, 0, -g.stem, g.stem, seat, Z],
    [-X, g.pan, zs, X, g.seatTop, Z],
    [X - g.arm, g.armY[0], -Z + g.armZ[0], X, g.armY[1], Z - g.armZ[1]],
    [-X, g.armY[0], -Z + g.armZ[0], -X + g.arm, g.armY[1], Z - g.armZ[1]],
    [-X, g.seatTop, -Z, X, h, -Z + g.back],
  ];
  const stiff = (c, k = 1) => (p, n) => scale3(c, k * groundShade(p[1], 0.25, 0.85) * (0.72 + 0.36 * clamp01(n[1] + 0.25)));
  const cloth = covered(seed, fabric, 1.05);
  const base = stiff(frame, 1.15);
  const metal = stiff(hex(look.metal ?? '#8b8d8f'));
  const cz = g.hub ?? 0;
  const R = bw - 0.012;
  const panY = seat - 0.085;
  // The back's middle at a height: it leans, and stands out at the small of the back.
  const by0 = seat + 0.1;
  const by1 = g.headrest ? h - 0.27 : h - 0.004;
  const zAt = (y) => { const t = clamp01((y - by0) / (h - by0)); return -Z + 0.075 - 0.062 * t + 0.022 * Math.sin(Math.PI * clamp01(t * 1.6)); };
  const xb = X - 0.085;
  const padAt = (y, o, half, wrap) => Array.from({ length: 5 }, (_, i) => { const u = i / 2 - 1; return [u * half, y, zAt(y) + o + wrap * u * u]; });
  for (let k = 0; k < 5; k++) {
    const a = Math.PI / 2 + (k * TAU) / 5;
    const at = (t, y) => [Math.cos(a) * t, y, cz + Math.sin(a) * t];
    const side = [-Math.sin(a), 0, Math.cos(a)];
    if (level) {
      const arm = (drop) => [[0.02, 0.1, 1], [R, 0.05, 0.7], [R, 0.05, -0.7], [0.02, 0.1, -1]].map(([t, y, f]) => { const v = at(t, y - drop); return [v[0] + side[0] * 0.022 * f, v[1], v[2] + side[2] * 0.022 * f]; });
      quadN(m, ...arm(0), [0, 1, 0], base);
      quadN(m, ...arm(0.045), [0, -1, 0], scale3(frame, 0.6));
      continue;
    }
    tube(m, [at(0.03, 0.082), at(R * 0.55, 0.074), at(R - 0.006, 0.058)], [[0.03, 0.022], [0.024, 0.017], [0.015, 0.012]], 4, base, { caps: true, up: side });
    // A castor: two wheels as one, set across the foot.
    const p = at(R - 0.022, 0.024);
    spun(m, [p[0] - side[0] * 0.02, p[1], p[2] - side[2] * 0.02], side, [[0, 0], [0.0238, 0], [0.0238, 0.04], [0, 0.04]], 6, stiff(scale3(frame, 0.55)), { hard: [1, 2] });
  }
  if (level) {
    slab(m, [-0.03, cz - 0.03, 0.03, cz + 0.03, 0.05], [-0.03, cz - 0.03, 0.03, cz + 0.03, panY], metal, ['py']);
    slab(m, [-sw + 0.03, zs + 0.03, sw - 0.03, Z - 0.03, panY], [-sw, zs, sw, Z, seat], cloth);
    const P = [by0, lerp(by0, h, 0.45), h - 0.004].map((y) => ringOf(-xb, zAt(y) - 0.012, xb, zAt(y) + 0.05, 0).map(([x, z]) => [x, y, z]));
    skin(m, P, cloth, { wrap: true, seam: () => true });
    sheet(m, P[2], [0, 1, 0], cloth);
    box(m, [-0.03, panY, -Z + 0.03], [0.03, by0 + 0.03, -Z + 0.05], base, ['ny', 'py']);
  } else {
    spun(m, [0, 0, cz], [0, 1, 0], [[0.045, 0.05], [0.045, 0.092], [0.03, 0.105], [0.028, 0.25], [0.017, 0.255], [0.017, panY - 0.03]], 9, (p, n, row) => (row < 2 ? base(p, n) : metal(p, n)), { hard: [2, 3] });
    slab(m, [-0.07, cz - 0.09, 0.07, cz + 0.09, panY - 0.045], [-0.11, cz - 0.13, 0.11, cz + 0.13, panY], scale3(frame, 0.7), ['py']);
    // The seat: a shell, a cushion that rolls over in front.
    const roll = ([x, y, z]) => [x * (z < 0 ? 0.92 : 1), y - 0.03 * clamp01((z - Z + 0.13) / 0.13) ** 2, z];
    slab(m, [-sw + 0.05, zs + 0.05, sw - 0.05, Z - 0.09, panY - 0.004], [-sw * 0.92 + 0.014, zs + 0.03, sw * 0.92 - 0.014, Z - 0.05, panY + 0.03], base, ['py']);
    quadN(m, ...ringOf(-sw + 0.05, zs + 0.05, sw - 0.05, Z - 0.09, 0).map(([x, z]) => [x, panY - 0.004, z]), [0, -1, 0], scale3(frame, 0.6));
    const P = soft(m, [-sw, panY + 0.026, zs], [sw, seat, Z], 0.05, cloth, { high: 0.032, foot: 0.008, bend: roll, under: true });
    tube(m, P[2].map(([x, y, z]) => [x * 1.002, y + 0.002, z]), 0.0035, 3, () => scale3(fabric, 0.5), { closed: true });
    // The back: a shell behind, the stuffing before it, bent round the sitter.
    const half = (t) => xb * (0.9 + 0.1 * Math.sin(Math.PI * clamp01(0.15 + t * 0.8)));
    const back = (ya, yb, hw, n) => {
      const at = (y, k) => hw((y - ya) / (yb - ya)) * k;
      const F = [[ya, 0.004, 0.97], ...Array.from({ length: n + 1 }, (_, i) => [lerp(ya + 0.02, yb - 0.02, i / n), 0.048, 1]), [yb, 0.004, 0.97]].map(([y, o, k]) => { const q = at(y, k); return [[-q, y, zAt(y) + 0.028], ...padAt(y, o, q - (o > 0.01 ? 0.022 : 0.013), 0.022), [q, y, zAt(y) + 0.028]]; });
      skin(m, F.map((row) => [...row].reverse()), cloth);
      const B = [ya, lerp(ya, yb, 0.5), yb].map((y) => { const q = at(y, 0.97); return [[-q, y, zAt(y) + 0.028], ...[-0.5, 0, 0.5].map((u) => [u * q, y, zAt(y) - 0.012 + 0.022 * u * u]), [q, y, zAt(y) + 0.028]]; });
      skin(m, B, base);
      return F;
    };
    const F = back(by0, by1, half, 3);
    const seamC = () => scale3(fabric, 0.45);
    for (let k = 1; k < (g.channels ?? 0); k++) {
      const y = lerp(by0, by1, k / g.channels);
      tube(m, padAt(y, 0.0475, half((y - by0) / (by1 - by0)) - 0.024, 0.022), 0.004, 3, seamC);
    }
    if (!g.channels) {
      const S = F.slice(1, -1);
      tube(m, [...S.map((row) => row[1]), ...S[S.length - 1].slice(2, 5), ...[...S].reverse().map((row) => row[5]), ...S[0].slice(2, 5).reverse()], 0.0032, 3, seamC, { closed: true, up: [0, 0, 1] });
    }
    if (g.headrest) {
      back(h - 0.19, h - 0.004, () => 0.15, 1);
      box(m, [-0.03, by1 - 0.06, zAt(by1) - 0.006], [0.03, h - 0.15, zAt(by1) + 0.008], scale3(frame, 0.8), ['ny', 'py']);
    }
    // The spine from under the seat up the back.
    tube(m, [[0, panY - 0.02, cz - 0.08], [0, panY - 0.015, -Z + 0.09], [0, by0 - 0.03, -Z + 0.045], [0, by0 + 0.12, zAt(by0 + 0.12) - 0.016]], [[0.035, 0.01], [0.035, 0.01], [0.032, 0.01], [0.024, 0.006]], 6, base, { caps: true, up: [1, 0, 0] });
  }
  const top = g.armY[1] - 0.03;
  const [za, zb] = [-Z + g.armZ[0] + 0.11, Z - g.armZ[1] - 0.09];
  const pad = stiff(hex(look.pad ?? look.frame ?? '#2b2d30'), 1.2);
  for (const s of [-1, 1]) {
    const x = s * (X - 0.034);
    if (level) { box(m, [x - 0.034, top - 0.035, za], [x + 0.034, top, zb], pad); box(m, [x - 0.012, panY, -0.025], [x + 0.012, top - 0.03, 0.025], base, ['ny', 'py']); continue; }
    if (g.arms === 'loop') {
      const q = x - s * 0.004;
      tube(m, [[s * (sw - 0.05), panY - 0.01, zb - 0.09], [q, panY + 0.004, zb - 0.07], [q, panY + 0.09, zb - 0.03], [q, top - 0.02, zb - 0.06], [q, top - 0.02, za + 0.05], [q, panY + 0.09, za + 0.05], [q, panY + 0.004, za + 0.09], [s * (sw - 0.05), panY - 0.01, za + 0.11]], 0.011, 6, metal);
    } else tube(m, [[s * (sw - 0.06), panY - 0.012, 0], [x, panY - 0.006, 0], [x, panY + 0.05, 0], [x, top - 0.026, 0]], [[0.026, 0.01], [0.026, 0.01], [0.026, 0.011], [0.03, 0.012]], 6, base, { up: [0, 0, 1] });
    soft(m, [x - 0.034, top - 0.03, za], [x + 0.034, top, zb], 0.013, pad, { high: 0.012, foot: 0.006, under: true });
  }
  return fill(apart(m, layerStep(size, level)), size);
}
