// The rooms' beds, drawn again (KIT-REFRESH, docs/coordination/2026-12-29-kit-refresh.md). Size, solid, settings and how they break are the first
// versions' (kit/bed.mjs, which still draws the bunk's far shapes and the footlocker); looks differ in posts, boards and bedding too.
//
// Game space, metres; the head is at −z.

import { rng } from '../env/rng.mjs';
import { Mesh, bare, box, hex, quadN, scale3 } from './geom.mjs';
import { bedMesh, chestBunkMesh } from './bed.mjs';
import { apart, layerStep } from './coplanar.mjs';
import { woodTone } from './crate.mjs';
import { covered, spun } from './house.mjs';
import { fielded, ringOf, slab, soft } from './roomseats.mjs';
import { along, fill, sheet, skin, tube } from './vessel.mjs';

const lerp = (p, q, t) => p + (q - p) * t;

/** Bedding laid over a mattress from `za` to `zc`: its crown at `y`, its sides down to `low` at ±`x`, a little uneven; `lift` over what lies under it. */
function laid(m, r, x, [za, zc], y, low, colour, { lift = 0, foot = true, rows = 5 } = {}) {
  const P = Array.from({ length: rows + 1 }, (_, i) => {
    // (The last fold lies close to the foot, where it falls.)
    const z = foot ? (i === rows ? zc : lerp(za, zc - 0.045, i / (rows - 1))) : lerp(za, zc, i / rows);
    const drop = foot && i === rows ? 0.035 : 0;
    const wave = r.jitter(0.012);
    const o = lift - drop * 0.3;
    return [[-x - o, low + wave, z], [-x - o - 0.003, y - 0.055, z], [-x + 0.035 - o, y - 0.012 - drop + lift, z], [-x * 0.4, y - drop + lift, z], [x * 0.4, y - drop + lift, z], [x - 0.035 + o, y - 0.012 - drop + lift, z], [x + o + 0.003, y - 0.055, z], [x + o, low - wave, z]];
  });
  skin(m, P, colour);
  if (foot) sheet(m, P[rows], [0, 0, 1], colour);
}

/** A pillow standing against the headboard: from `y0`, `H` high, its back at `zb`, `t` thick. */
function propped(m, xa, xb, y0, H, zb, t, colour) {
  soft(m, [xa, 0, 0], [xb, t, H], 0.03, colour, { high: t * 0.5, foot: t * 0.3, bend: ([x, y, z]) => [x, y0 + H - z, zb + y * (0.6 + 0.4 * (z / H)) + 0.02 * (z / H)] });
}

/**
 * The double bed: four posts, a headboard, side rails, a foot board, a made bed. Settings as `bedMesh`'s double (`mattress`, `deck`, `head` its solid's),
 * and `posts` (`turned`, `square`, or `none`: a stuffed frame), `headboard` (`panel`, `slats`, `arch` or `channels`), `pillows`. `look` as there.
 */
export function madeBedMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const wood = hex(look.wood);
  const sheetC = hex(look.sheet ?? '#cfcabc');
  const blanket = hex(look.blanket ?? look.sheet ?? '#cfcabc');
  const stuffed = g.posts === 'none' ? hex(look.head ?? look.blanket) : null;
  const m = new Mesh();
  const zh = -Z + 0.05;
  const top = g.mattress;
  if (level) {
    const frame = stuffed ?? wood;
    const y0 = level > 1 ? 0 : 0.1;
    slab(m, [-X, -Z, X, zh, 0], [-X + 0.01, -Z, X - 0.01, zh - 0.01, h], scale3(frame, 0.85));
    if (level > 1) {
      slab(m, [-X + 0.01, zh, X - 0.01, Z, 0], [-X + 0.03, zh, X - 0.03, Z - 0.02, top], (p, n) => scale3(n[1] > 0.5 || p[1] > 0.2 ? blanket : frame, 0.82), ['nz']);
      return m;
    }
    box(m, [-X, y0, zh], [X, 0.3, Z], scale3(frame, 0.85), ['nz']);
    slab(m, [-X + 0.02, Z - 0.05, X - 0.02, Z, 0.3], [-X + 0.03, Z - 0.04, X - 0.03, Z, top - 0.02], scale3(frame, 0.95));
    for (const s of [-1, 1]) box(m, [s * (X - 0.04) - 0.03, 0, Z - 0.08], [s * (X - 0.04) + 0.03, y0, Z - 0.02], scale3(frame, 0.6), ['ny', 'py']);
    const zf = lerp(zh, Z, 0.3);
    slab(m, [-X + 0.045, zh, X - 0.045, zf, 0.3], [-X + 0.06, zh, X - 0.06, zf, top - 0.012], scale3(sheetC, 0.88), ['nz', 'pz']);
    slab(m, [-X + 0.03, zf, X - 0.03, Z - 0.05, 0.3], [-X + 0.05, zf, X - 0.05, Z - 0.06, top], scale3(blanket, 0.88));
    slab(m, [-X + 0.1, zh, X - 0.1, zh + 0.12, top - 0.02], [-X + 0.12, zh, X - 0.12, zh + 0.05, top + 0.13], scale3(sheetC, 0.95), ['nz']);
    return fill(apart(m, layerStep(size, level)), size);
  }
  // Solid: the deck from the floor, and the headboard with the pillows against it.
  m.boxes = [[-X, 0, -Z, X, g.deck, Z], [-X, g.deck, -Z, X, h, -Z + g.head]];
  const r = rng(seed);
  const tone = (c, k) => woodTone(c, r, look, seed + k);
  const body = tone(wood, 1);
  const cloth = stuffed ? covered(seed + 2, stuffed, 1) : null;
  const board = g.headboard ?? 'panel';
  if (stuffed) bare(m, () => {
    // A stuffed frame on block feet, the headboard in upright channels.
    for (const s of [-1, 1]) for (const z of [-Z + 0.05, Z - 0.09]) box(m, [s * (X - 0.09) - 0.035, 0, z], [s * (X - 0.09) + 0.035, 0.09, z + 0.05], scale3(wood, 0.8), ['ny', 'py']);
    soft(m, [-X, 0.08, zh - 0.01], [X, 0.33, Z], 0.035, cloth, { high: 0.03, foot: 0.014, under: true });
    soft(m, [-X, 0.08, -Z], [X, h, zh], 0.02, cloth, { high: 0.018 });
    const n = 9;
    for (let k = 0; k < n; k++) {
      const [a, b] = [lerp(-X + 0.02, X - 0.02, k / n) + 0.003, lerp(-X + 0.02, X - 0.02, (k + 1) / n) - 0.003];
      const P = [[0.33, 0], [0.34, 1], [h - 0.03, 1], [h - 0.014, 0]].map(([y, o]) => [[a, y, zh - 0.002], [lerp(a, b, 0.25), y, zh + 0.016 * o], [lerp(a, b, 0.75), y, zh + 0.016 * o], [b, y, zh - 0.002]].reverse());
      skin(m, P, cloth);
    }
  });
  else {
    // Posts: the head pair to the top, the foot pair to the deck's.
    const turned = g.posts === 'turned';
    const px = X - 0.036;
    along(m, [0, 1, 0], () => {
      for (const s of [-1, 1]) for (const [z, y1] of [[-Z + 0.036, h], [Z - 0.036, g.deck - 0.003]]) {
        const [x, q] = [s * px, 0.034];
        if (turned) {
          spun(m, [x, 0, z], [0, 1, 0], [[0.019, 0], [0.031, 0.035], [0.022, 0.1]], 6, body);
          box(m, [x - q, 0.1, z - q], [x + q, 0.36, z + q], body, ['ny']);
          spun(m, [x, 0, z], [0, 1, 0], y1 > 0.55 ? [[0.024, 0.36], [0.027, 0.5], [0.018, y1 - 0.055], [0.033, y1 - 0.028], [0, y1]] : [[0.024, 0.36], [0.018, y1 - 0.075], [0.034, y1 - 0.035], [0, y1]], 6, body);
        } else {
          slab(m, [x - 0.024, z - 0.024, x + 0.024, z + 0.024, 0], [x - q, z - q, x + q, z + q, 0.12], body, ['py']);
          box(m, [x - q, 0.12, z - q], [x + q, y1 - 0.022, z + q], body, ['ny', 'py']);
          slab(m, [x - q - 0.002, z - q - 0.002, x + q + 0.002, z + q + 0.002, y1 - 0.022], [x - q * 0.55, z - q * 0.55, x + q * 0.55, z + q * 0.55, y1], body);
        }
      }
    });
    const [a, b] = [-px + 0.034, px - 0.034];
    // Side rails, the foot board, the headboard between the posts.
    along(m, [0, 0, 1], () => { for (const s of [-1, 1]) { box(m, [s * (X - 0.028) - 0.014, 0.15, -Z + 0.07], [s * (X - 0.028) + 0.014, 0.315, Z - 0.07], body, ['nz', 'pz']); box(m, [s * (X - 0.024) - 0.021, 0.315, -Z + 0.07], [s * (X - 0.024) + 0.021, 0.33, Z - 0.07], tone(scale3(wood, 1.05), 5), ['nz', 'pz']); } });
    along(m, [1, 0, 0], () => {
      const f = tone(scale3(wood, 0.98), 3);
      const zq = Z - 0.036;
      box(m, [a, 0.13, zq - 0.012], [b, 0.425, zq + 0.012], f, ['nx', 'px', 'py']);
      slab(m, [a, zq - 0.022, b, zq + 0.022, 0.42], [a, zq - 0.016, b, zq + 0.016, 0.448], body);
      for (let k = 0; k < 3; k++) fielded(m, (u, v, o) => [u, v, zq + 0.012 + o], [lerp(a, b, k / 3) + 0.03, 0.17, lerp(a, b, (k + 1) / 3) - 0.03, 0.39], tone(scale3(wood, 1.03), 20 + k), { proud: 0.002, rise: 0.008, rim: 0.035 });
      const zq2 = -Z + 0.036;
      box(m, [a, 0.13, zq2 - 0.012], [b, board === 'slats' ? 0.44 : h - 0.045, zq2 + 0.012], tone(wood, 4), ['nx', 'px', ...(board === 'slats' ? [] : ['py'])]);
      // The rail over it: straight, or an arch flat in the middle.
      const n = board === 'arch' ? 8 : 1;
      const lowAt = (t) => (board === 'arch' ? 0.05 * (Math.abs(t * 2 - 1) ** 2.5) : 0);
      const P = Array.from({ length: n + 1 }, (_, i) => { const [x, y] = [lerp(a, b, i / n), h - lowAt(i / n)]; return [[x, y - 0.05, zq2 + 0.016], [x, y - 0.012, zq2 + 0.021], [x, y, zq2 + 0.012], [x, y, zq2 - 0.012], [x, y - 0.012, zq2 - 0.021], [x, y - 0.05, zq2 - 0.016]]; });
      skin(m, P, body, { wrap: true, seam: () => true });
      if (board === 'panel' || board === 'arch') for (let k = 0; k < 3; k++) fielded(m, (u, v, o) => [u, v, zq2 + 0.012 + o], [lerp(a, b, k / 3) + 0.02, 0.44, lerp(a, b, (k + 1) / 3) - 0.02, h - 0.075 - (board === 'arch' ? 0.02 : 0)], tone(scale3(wood, 1.03), 24 + k), { proud: 0.001, rise: 0.007, rim: 0.03 });
    });
    if (board === 'slats') along(m, [0, 1, 0], () => { for (let k = 0; k < 11; k++) { const x = lerp(a, b, (k + 0.5) / 11); box(m, [x - 0.036, 0.43, -Z + 0.028], [x + 0.036, h - 0.045, -Z + 0.044], tone(scale3(wood, 1.02), 30 + k), ['ny', 'py']); } });
    quadN(m, [a, 0.17, -Z + 0.05], [b, 0.17, -Z + 0.05], [b, 0.17, Z - 0.05], [a, 0.17, Z - 0.05], [0, -1, 0], scale3(wood, 0.35));
  }
  // The mattress, the blanket over it, the sheet turned back below the pillows.
  bare(m, () => {
    const white = covered(seed + 3, sheetC, 1.06);
    const cover = covered(seed + 4, blanket, 1.02);
    const x = X - 0.055;
    const z1 = Z - (stuffed ? 0.03 : 0.056);
    soft(m, [-x + 0.018, 0.3, zh], [x - 0.018, top - 0.016, z1 - (stuffed ? 0.07 : 0.04)], 0.05, white, { high: 0.036 });
    const zf = lerp(zh, z1, 0.3);
    const low = stuffed ? 0.335 : 0.332;
    laid(m, r, x, [zf, z1], top + 0.004, low, cover);
    laid(m, r, x, [zf - 0.13, zf + 0.05], top + 0.002, low + 0.02, covered(seed + 5, hex(look.fold ?? look.sheet ?? '#cfcabc'), 1.08), { lift: 0.007, foot: false, rows: 1 });
    if (look.runner) laid(m, r, x, [lerp(zf, z1, 0.6), lerp(zf, z1, 0.86)], top + 0.004, low + 0.01, covered(seed + 6, hex(look.runner), 1), { lift: 0.006, foot: false, rows: 2 });
    const n = Math.max(1, g.pillows ?? 2);
    for (let k = 0; k < n; k++) {
      const [a, b] = [lerp(-x + 0.05, x - 0.05, k / n) + 0.015, lerp(-x + 0.05, x - 0.05, (k + 1) / n) - 0.015];
      propped(m, a, b, top - 0.02, h - top - 0.02 - r.range(0, 0.012), zh + 0.012, 0.09, k === 1 && n === 3 ? cover : white);
    }
  });
  return fill(apart(m, layerStep(size, level)), size);
}

/**
 * The bunk bed: broad eased posts, panelled or boarded ends, a guard rail along −x, a ladder of round rungs at the foot, two beds made up. Settings as
 * `bedMesh`'s bunk (its solid's among them), and `ends`: `panel` or `boards`. `look` as there.
 */
export function madeBunkMesh(seed, size, g, look, level) {
  if (level) return bedMesh(seed, size, g, look, level);
  if (g.chest) return fill(chestBunkMesh(seed, size, g, look, level, (s, box, { chest, ...own }, l) => madeBunkMesh(s, box, own, l, level)), size);
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const wood = hex(look.wood);
  const sheetC = hex(look.sheet ?? '#cfcabc');
  const [pw, pd] = g.post;
  const m = new Mesh();
  m.boxes = bedMesh(seed, size, g, look, 0).boxes;
  const r = rng(seed);
  const tone = (c, k) => woodTone(c, r, { ...look, groundReach: 0.2 }, seed + k);
  const xi = X - pw;
  const zb = -Z + pd;
  const z1 = Z - pd;
  along(m, [0, 1, 0], () => {
    const c = tone(scale3(wood, 0.95), 1);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const [a, b] = [sx < 0 ? -X : xi, sz < 0 ? -Z : z1];
      const ring = (y, i) => ringOf(a, b, a + pw, b + pd, 0).flatMap(([x, z], k) => { const [e, u, v] = [i + 0.014, k === 1 || k === 2 ? -1 : 1, k > 1 ? -1 : 1]; const [p, q] = [[x + u * i, y, z + v * e], [x + u * e, y, z + v * i]]; return k % 2 ? [q, p] : [p, q]; });
      const P = [ring(0, 0), ring(h - 0.02, 0), ring(h, 0.014)];
      skin(m, P, c, { wrap: true });
      sheet(m, P[2], [0, 1, 0], c);
    }
  });
  // A rail with its upper edges taken off.
  const rail = (lo, hi, k, bright = 1) => {
    const c = tone(scale3(wood, bright), k);
    const [e, y] = [0.008, hi[1] - 0.012];
    box(m, lo, [hi[0], y, hi[2]], c, ['py']);
    slab(m, [lo[0], lo[2], hi[0], hi[2], y], [lo[0] + e, lo[2] + e, hi[0] - e, hi[2] - e, hi[1]], c);
  };
  for (const [i, y] of [g.low, g.high].entries()) {
    const top = y + g.slab;
    const mt = top - 0.02;
    const headTop = i ? g.headHigh[0] : g.headLow[0];
    along(m, [0, 0, 1], () => {
      // Side rails, the guard rail.
      for (const s of [-1, 1]) box(m, [s * (X - 0.02) - 0.017, y, zb - 0.01], [s * (X - 0.02) + 0.017, y + 0.17, z1 + 0.01], tone(wood, 10 + i), ['nz', 'pz']);
      rail([-X + 0.003, i ? top : g.lowRail[0] + 0.004, zb - 0.01], [-X + 0.045, (i ? g.topRail : g.lowRail)[1] - 0.002, z1 + 0.01], 50 + i, 1.03);
    });
    if (i) along(m, [0, 1, 0], () => { for (const t of [0.33, 0.67]) { const z = lerp(zb, z1, t); box(m, [-X + 0.006, y + 0.17, z - 0.03], [-X + 0.03, top + 0.01, z + 0.03], tone(scale3(wood, 1.02), 53), ['ny', 'py']); } });
    // Slats under the mattress.
    along(m, [1, 0, 0], () => {
      quadN(m, [-X + 0.036, y + 0.045, zb], [X - 0.036, y + 0.045, zb], [X - 0.036, y + 0.045, z1], [-X + 0.036, y + 0.045, z1], [0, -1, 0], scale3(sheetC, 0.4));
      if (i) for (let k = 0; k < 6; k++) { const z = lerp(zb + 0.06, z1 - 0.14, k / 5); quadN(m, [-X + 0.036, y + 0.03, z], [X - 0.036, y + 0.03, z], [X - 0.036, y + 0.03, z + 0.08], [-X + 0.036, y + 0.03, z + 0.08], [0, -1, 0], scale3(wood, 0.6)); }
    });
    // The ends between the posts: panels in a frame, or upright boards under a rail.
    for (const [z, s, yt] of [[-Z + 0.03, -1, headTop], [Z - 0.05, 1, top + g.footRail]]) {
      const c = tone(scale3(wood, 1.02), 30 + i * 4 + s);
      along(m, [1, 0, 0], () => { box(m, [-xi, y, z - 0.013], [xi, yt - 0.03, z + 0.013], c, ['nx', 'px', 'py']); rail([-xi - 0.004, yt - 0.045, z - 0.021], [xi + 0.004, yt, z + 0.021], 40 + i * 4 + s, 1.05); });
      if (g.ends === 'boards') {
        for (let k = 1; k < 6; k++) { const x = lerp(-xi, xi, k / 6); for (const q of [s]) quadN(m, [x - 0.003, y + 0.004, z + q * 0.0145], [x + 0.003, y + 0.004, z + q * 0.0145], [x + 0.003, yt - 0.045, z + q * 0.0145], [x - 0.003, yt - 0.045, z + q * 0.0145], [0, 0, q], scale3(wood, 0.35)); }
      } else for (let k = 0; k < (s < 0 ? 1 : 2); k++) {
        const [q, y0, n] = [s, y + 0.045, s < 0 ? 1 : 2];
        along(m, [1, 0, 0], () => fielded(m, (u, v, o) => [u, v, z + q * (0.013 + o)], [lerp(-xi, xi, k / n) + 0.03, y0, lerp(-xi, xi, (k + 1) / n) - 0.03, yt - 0.07], tone(scale3(wood, 1.04), 60 + i * 2 + k), { proud: 0.001, rise: 0.006, rim: 0.03 }));
      }
    }
    // The bed: mattress, blanket, the sheet turned back, a pillow.
    bare(m, () => {
      const white = covered(seed + 3, sheetC, 1.05);
      const x = X - 0.042;
      const cover = (i ? look.blanket2 : null) ?? look.blanket;
      // (Under a blanket only its head end shows.)
      if (cover) slab(m, [-x + 0.016, zb + 0.004, x - 0.016, z1 - 0.036, y + 0.1], [-x + 0.05, zb + 0.004, x - 0.05, z1 - 0.07, mt - 0.014], white, ['pz']);
      else soft(m, [-x + 0.016, y + 0.1, zb + 0.004], [x - 0.016, mt - 0.014, z1 - 0.036], 0.05, white, { high: 0.036 });
      if (cover) {
        const zf = lerp(zb, z1, 0.34);
        laid(m, r, x - 0.004, [zf, z1 - 0.006], mt, y + 0.165, covered(seed + 4 + i, hex(cover), 1.02), { rows: 3 });
        laid(m, r, x - 0.004, [zf - 0.11, zf + 0.04], mt - 0.002, y + 0.18, covered(seed + 6, hex(look.fold ?? look.sheet ?? '#cfcabc'), 1.08), { lift: 0.006, foot: false, rows: 1 });
      } else for (let k = 1; k < 8; k++) { const q = lerp(-x + 0.05, x - 0.05, k / 8); quadN(m, [q - 0.008, mt - 0.0105, zb + 0.05], [q + 0.008, mt - 0.0105, zb + 0.05], [q + 0.008, mt - 0.0105, z1 - 0.05], [q - 0.008, mt - 0.0105, z1 - 0.05], [0, 1, 0], scale3(hex('#6b7580'), 0.8)); }
      soft(m, [-xi + 0.05, mt - 0.012, -Z + 0.055], [xi - 0.05, mt + 0.075, -Z + 0.375], 0.05, white, { high: 0.045 });
    });
  }
  // The ladder at the foot: a stile, round rungs from it to the +x post.
  const lx = xi - (g.ladder ?? 0.4);
  const ly = g.high + g.slab + g.footRail;
  along(m, [0, 1, 0], () => box(m, [lx - 0.035, 0, Z - 0.029], [lx, ly, Z], tone(scale3(wood, 1.06), 60), ['ny']));
  const rungs = Math.max(2, g.rungs ?? 5);
  for (let k = 0; k < rungs; k++) { const y = (ly * (k + 0.8)) / (rungs + 0.4); tube(m, [[lx - 0.004, y, Z - 0.0145], [xi + 0.006, y, Z - 0.0145]], 0.0142, 5, tone(scale3(wood, 1.08), 61 + k)); }
  return fill(apart(m, layerStep(size, level)), size);
}
