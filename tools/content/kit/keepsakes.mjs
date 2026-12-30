// A school's keepsakes, one set of artwork used in many places (St. Jasper's, 2026-12; the owner: "Use shared artwork for class photos, trophies, honor
// rolls, nameplates, cadet belongings and plaques"): class photographs, a board of names, engraved plates. Each is a look of a kit prop that was there
// before (kit.school.pictures, kit.sign.honours, kit.cabinet.trophy, kit.sign.crest_wall). Everybody in them is made up: figures without a face, names
// that belong to no school, no person and no bot (docs/map-briefs/st_johns/NAMES.md), our own crest.

import { rng } from '../env/rng.mjs';
import { box, hex, mix3, quadN, scale3, triN } from './geom.mjs';
import { engravedWidth, frontLetters } from './lettering.mjs';
import { face, stencil, stencilWidth } from './wear.mjs';

/** Names on the boards, in the order they are carved: year of the class, name. */
export const ROLL = [['1921', 'A. CORVANE'], ['1926', 'J. ELDRINGHAM'], ['1931', 'T. FENMARROW'], ['1935', 'W. HALDERSBY'], ['1940', 'R. INGLEVANE'], ['1944', 'C. LORRINGDALE'], ['1949', 'E. MARSHWICK'], ['1953', 'H. OSTERMERE'], ['1958', 'P. QUILLSTONE'], ['1962', 'S. THARNFIELD']];

/**
 * `text` in the plane z facing +z, letters `h` tall, drawn at level 0 only. A kit prop stands in the game with its x turned round (the file's
 * axes are the right-handed ones, the game's the left-handed), so whoever faces it reads toward −x: `x` is where the first letter begins, on
 * the reader's left, or (`centre`) the middle.
 */
export function letters(m, text, x, y, z, h, colour, { centre = false } = {}) {
  const wide = stencilWidth(text, h);
  const F = face([centre ? x + wide / 2 : x, y, z], [-1, 0, 0], [0, 1, 0], [0, 0, 1], wide, h, () => colour);
  stencil(m, F, text, 0, 0, h, colour, 0, () => 1, 0);
}

const plate = (m, x0, y0, x1, y1, z, c) => quadN(m, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, 1], c);
const poly = (m, pts, z, c) => {
  for (let i = 1; i + 1 < pts.length; i++) triN(m, [...pts[0], z], [...pts[i], z], [...pts[i + 1], z], [0, 0, 1], c);
};

/**
 * A photograph of a class, x0 to x1 and y0 to y1 on the plane z: cadets in rows before a wall with an arch, in the browns of an old print on its pale
 * mount, the year on a small brass plate under it. `who` turns one class into another (how many stand there, who wears a cap).
 */
export function classPhoto(m, x0, x1, y0, y1, z, who, year, level) {
  const r = rng(who * 7919 + 17);
  const [mount, print, wall, dark, light, brass] = ['#d9cfb8', '#b8a587', '#9c8768', '#4a3b2c', '#d3bd98', '#a9863f'].map(hex);
  const w = x1 - x0;
  const [a, b, lo, hi] = [x0 + 0.05, x1 - 0.05, y0 + 0.1, y1 - 0.05];
  const H = hi - lo;
  if (level === 1) {
    // (Mount, print and wall side by side in one plane: every layer needs a centimetre at this level, and the frame is 7 cm deep.)
    for (const [p, q, r2, s2] of [[x0, y0, x1, lo], [x0, hi, x1, y1], [x0, lo, a, hi], [b, lo, x1, hi]]) plate(m, p, q, r2, s2, z, mount);
    plate(m, a, lo, b, lo + H * 0.42, z, print);
    plate(m, a, lo + H * 0.42, b, hi, z, wall);
  } else {
    plate(m, x0, y0, x1, y1, z, mount);
    plate(m, a, lo, b, hi, z + 0.002, print);
    if (level >= 2) return;
    plate(m, a, lo + H * 0.42, b, hi, z + 0.003, wall);
  }
  const cx = (a + b) / 2;
  if (level === 0) poly(m, [[cx - 0.05, lo + H * 0.42], [cx + 0.05, lo + H * 0.42], [cx + 0.05, hi - H * 0.2], [cx, hi - H * 0.1], [cx - 0.05, hi - H * 0.2]], z + 0.004, scale3(dark, 1.2));
  // Three rows, the last standing on a step, the first sitting: shoulders, a head, a cap on most.
  const rows = 3;
  const s = H * 0.19;
  for (let k = 0; k < rows; k++) {
    const n = Math.min(9, Math.max(3, Math.floor(w / (s * 0.95)))) - (k % 2);
    const y = lo + H * (0.46 - k * 0.19);
    for (let i = 0; i < n; i++) {
      const x = a + ((b - a) * (i + 0.5)) / n + r.range(-0.004, 0.004);
      const up = r.range(-0.006, 0.008);
      // (Each beside the next a little further out: shoulders that overlap in one plane would flicker.)
      const zz = z + 0.005 + k * 0.003 + (level > 0 ? 0 : (i % 2) * 0.0007);
      const coat = mix3(dark, wall, r.next() * 0.18);
      const base = Math.max(lo, y - s * 0.95);
      if (level > 0) {
        if (i % 2 === 0) plate(m, x - s * 0.42, base, Math.min(b, x + s * 0.42 + (b - a) / n), y + s * 0.1, zz, coat);
        plate(m, x - s * 0.17, y + s * 0.1, x + s * 0.17, y + s * 0.62, zz, light);
        continue;
      }
      poly(m, [[x - s * 0.44, base], [x + s * 0.44, base], [x + s * 0.4, y + up], [x + s * 0.15, y + s * 0.16 + up], [x - s * 0.15, y + s * 0.16 + up], [x - s * 0.4, y + up]], zz, coat);
      poly(m, [[x - s * 0.12, y + s * 0.14 + up], [x + s * 0.12, y + s * 0.14 + up], [x + s * 0.17, y + s * 0.4 + up], [x + s * 0.1, y + s * 0.62 + up], [x - s * 0.1, y + s * 0.62 + up], [x - s * 0.17, y + s * 0.4 + up]], zz + 0.001, scale3(light, 0.92 + r.next() * 0.12));
      if (r.next() < 0.8) poly(m, [[x - s * 0.19, y + s * 0.5 + up], [x + s * 0.19, y + s * 0.5 + up], [x + s * 0.23, y + s * 0.7 + up], [x - s * 0.23, y + s * 0.7 + up]], zz + 0.0015, coat);
    }
  }
  if (level === 0) {
    const text = `CLASS OF ${year}`;
    const h = Math.min(0.026, (w * 0.62) / stencilWidth(text, 1));
    const half = stencilWidth(text, h) / 2 + 0.015;
    plate(m, cx - half, y0 + 0.03, cx + half, y0 + 0.075, z + 0.002, brass);
    letters(m, text, cx, y0 + 0.053 - h / 2, z + 0.003, h, scale3(dark, 0.6), { centre: true });
  }
}

/** A board of names, x0 to x1 and y0 to y1 on the plane z: a gilt heading, a line, the names of ROLL with their years. */
export function rollOfNames(m, x0, x1, y0, y1, z, look, level) {
  const [ground, gilt] = [hex(look.ground ?? '#2f1d14'), hex(look.gilt ?? '#d9b25a')];
  plate(m, x0, y0, x1, y1, z, ground);
  const cx = (x0 + x1) / 2;
  const H = y1 - y0;
  if (level > 0) {
    // From afar the names are pale lines.
    if (level === 1) for (let k = 0; k < 6; k++) plate(m, x0 + 0.06, y1 - H * (0.2 + k * 0.13), x1 - 0.06, y1 - H * (0.2 + k * 0.13) + 0.012, z + 0.002, mix3(ground, gilt, 0.45));
    return;
  }
  // (Cut letters, kit/lettering.mjs; `x` is where the reader's first letter begins.)
  const cut = (text, x, y, h, c) => frontLetters(m, text, x - engravedWidth(text, h) / 2, y, h, z + 0.002, c);
  cut('HONOR ROLL', cx + engravedWidth('HONOR ROLL', 0.05) / 2, y1 - 0.105, 0.05, gilt);
  plate(m, x0 + 0.06, y1 - 0.13, x1 - 0.06, y1 - 0.124, z + 0.002, gilt);
  const step = (H - 0.17) / ROLL.length;
  ROLL.forEach(([year, name], k) => {
    const y = y1 - 0.155 - step * (k + 0.75);
    cut(year, x1 - 0.05, y, 0.028, scale3(gilt, 0.8));
    cut(name, x1 - 0.05 - engravedWidth('0000 ', 0.028) - 0.012, y, 0.028, gilt);
  });
}

/** A cast plate, x0 to x1 and y0 to y1 with its back at z0 and its face at z1: a raised rim and lines of raised letters, the first the largest. */
export function castPlate(m, x0, x1, y0, y1, z0, z1, lines, look, level) {
  const [bronze, bright] = [hex(look.bronze ?? '#5a4022'), hex(look.gilt ?? '#c9a24e')];
  box(m, [x0, y0, z0], [x1, y1, z1], bronze, ['nz']);
  if (level >= 2) return;
  const t = 0.018;
  for (const [a, b] of [[[x0 + 0.02, y0 + 0.02], [x1 - 0.02, y0 + 0.02 + t]], [[x0 + 0.02, y1 - 0.02 - t], [x1 - 0.02, y1 - 0.02]], [[x0 + 0.02, y0 + 0.02 + t], [x0 + 0.02 + t, y1 - 0.02 - t]], [[x1 - 0.02 - t, y0 + 0.02 + t], [x1 - 0.02, y1 - 0.02 - t]]]) plate(m, a[0], a[1], b[0], b[1], z1 + 0.002, scale3(bronze, 1.55));
  const cx = (x0 + x1) / 2;
  const room = x1 - x0 - 0.12;
  const n = lines.length;
  lines.forEach((text, k) => {
    const h = Math.min(k === 0 ? 0.085 : 0.05, room / stencilWidth(text, 1));
    const y = y0 + (y1 - y0) * (1 - (k + 0.5 + (n === 1 ? 0 : k === 0 ? 0.05 : -0.05)) / n) - h / 2;
    if (level === 0) letters(m, text, cx, y, z1 + 0.003, h, bright, { centre: true });
    else plate(m, cx - stencilWidth(text, h) / 2, y + h * 0.3, cx + stencilWidth(text, h) / 2, y + h * 0.7, z1 + 0.003, mix3(bronze, bright, 0.55));
  });
}
