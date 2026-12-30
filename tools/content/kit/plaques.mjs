// Cast bronze plates with raised letters, for the memorials (kit/library.mjs `birdMesh`, kit/grounds.mjs `archCairnMesh`, kit/memorial.mjs). What
// stands on them is general and made up: no person, no real school (docs/map-briefs/st_johns/NAMES.md).

import { box, quadN, scale3 } from './geom.mjs';
import { engrave, engravedWidth } from './lettering.mjs';

const READ = [-1, 0, 0]; // Whoever faces a kit prop's +z reads toward -x.
const AHEAD = [0, 0, 1];

/**
 * A plate on the plane z = `z`, looking toward +z: x0 to x1, y0 to y1, `deep` thick, with a raised rim, a rivet at each corner and `lines` of raised
 * letters ([text, height, the foot's y]). `level` 1: the letters are bars; 2: the plate alone.
 */
export function bronzePlate(m, [x0, y0, x1, y1], z, deep, lines, bronze, level) {
  const f = z + deep;
  box(m, [x0, y0, z], [x1, y1, f], (p, n) => scale3(bronze, n[2] > 0.5 ? 0.82 : 1.1), ['nz']);
  if (level >= 2) return;
  const [w, up, bright] = [Math.min(0.022, (y1 - y0) * 0.05), 0.006, scale3(bronze, 1.7)];
  if (level === 0) {
    for (const [a, b] of [[[x0, y1 - w], [x1, y1]], [[x0, y0], [x1, y0 + w]]]) box(m, [...a, f], [...b, f + up], bright, ['nz']);
    for (const [a, b] of [[[x0, y0 + w], [x0 + w, y1 - w]], [[x1 - w, y0 + w], [x1, y1 - w]]]) box(m, [...a, f], [...b, f + up], bright, ['nz', 'py', 'ny']);
    const q = w * 2;
    for (const [x, y] of [[x0 + q, y0 + q], [x1 - q, y0 + q], [x0 + q, y1 - q], [x1 - q, y1 - q]]) box(m, [x - w * 0.4, y - w * 0.4, f], [x + w * 0.4, y + w * 0.4, f + up * 1.4], scale3(bronze, 2), ['nz']);
  }
  const mid = (x0 + x1) / 2;
  for (const [text, h, y] of lines) {
    if (level === 0) engrave(text, [mid, y, f + 0.003], READ, h, (a, b, c, d) => quadN(m, a, b, c, d, AHEAD, scale3(bronze, 2.6)));
    else {
      const long = engravedWidth(text, h) / 2;
      quadN(m, [mid - long, y + h * 0.25, f + 0.003], [mid + long, y + h * 0.25, f + 0.003], [mid + long, y + h * 0.75, f + 0.003], [mid - long, y + h * 0.75, f + 0.003], AHEAD, scale3(bronze, 1.6));
    }
  }
}
