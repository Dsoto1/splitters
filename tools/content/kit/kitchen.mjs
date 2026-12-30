// A mess hall's kitchen (kit-prop type `kitchen`, docs/CONTENT_PIPELINE.md, "Kit props"; St. Jasper's, 2026-12-29: "one hood
// and tiled wall over the three ranges, a dressed prep island, a wash sink with draining rack, a delivery corner, a real
// walk-in freezer"). Each stands with its back to −z and its front to +z. Nothing glows, steams or moves; the food is part
// of the piece. What is served at the counter is servingLineMesh's (kit/messhall.mjs), made from the same helpers.
import { rng } from '../env/rng.mjs';
import { box, cyl, hex, mix3, quadN, scale3 } from './geom.mjs';
import { piece } from './oddments.mjs';
import { ringAt, skin, sheet } from './vessel.mjs';

const up = (p, n, c) => scale3(c, n[1] > 0.5 ? 1.12 : n[1] < -0.5 ? 0.55 : Math.abs(n[0]) > 0.5 ? 0.9 : 1);
const lit = (c) => (p, n) => up(p, n, c);

/** An oval ring round (x, z) at height y. */
const oval = (x, y, z, rx, rz, seg) => ringAt(1, y, seg).map(([a, b, d]) => [x + a * rx, b, z + d * rz]);

/** A rounded lump (a loaf, a potato, a joint of meat): rings that narrow to the top. */
export function lump(m, x, y, z, rx, h, rz, seg, colour, turn = 0) {
  const c = lit(colour);
  const [ct, st] = [Math.cos(turn), Math.sin(turn)];
  const ring = (k, t) => ringAt(1, y + h * t, seg).map(([a, b, d]) => [x + a * rx * k * ct - d * rz * k * st, b, z + a * rx * k * st + d * rz * k * ct]);
  const rows = [ring(0.8, 0), ring(1, 0.4), ring(0.72, 0.82)];
  skin(m, rows, c, { wrap: true });
  sheet(m, ring(0.72, 0.82), [0, 1, 0], c);
}

/** An open pan or tray: a rim round a floor `deep` below it, seen from above. */
function pan(m, x0, z0, x1, z1, y, deep, steel, floor) {
  const t = 0.02;
  box(m, [x0, y - deep, z0], [x1, y + 0.008, z0 + t], lit(steel), ['ny']);
  box(m, [x0, y - deep, z1 - t], [x1, y + 0.008, z1], lit(steel), ['ny']);
  box(m, [x0, y - deep, z0 + t], [x0 + t, y + 0.008, z1 - t], lit(steel), ['ny', 'nz', 'pz']);
  box(m, [x1 - t, y - deep, z0 + t], [x1, y + 0.008, z1 - t], lit(steel), ['ny', 'nz', 'pz']);
  const f = y - deep + 0.012;
  quadN(m, [x0 + t, f, z0 + t], [x1 - t, f, z0 + t], [x1 - t, f, z1 - t], [x0 + t, f, z1 - t], [0, 1, 0], floor);
}

/** A serving spoon laid in a pan, its handle over the rim toward +z. */
function spoon(m, x, y, z, steel) {
  lump(m, x, y, z, 0.045, 0.02, 0.06, 6, steel);
  box(m, [x - 0.011, y + 0.012, z + 0.03], [x + 0.011, y + 0.028, z + 0.3], lit(steel), []);
}

/**
 * What stands on a serving counter (`stage`), between z0 and z1 on its top at height `y`, `X` either side of the middle:
 * `trays` where the line starts (trays, plates, bowls, cutlery), `hot` (a joint, potatoes, vegetables, gravy in steel pans with their
 * spoons), `bread` where it ends (baskets of rolls and loaves, fruit, cups).
 */
export function stageMesh(m, stage, X, y, z0, z1, seed, look, level) {
  const r = rng(seed);
  const steel = hex(look.pan ?? '#b4b9bc');
  const mid = (z0 + z1) / 2;
  const seg = level === 0 ? 12 : 6;
  if (stage === 'trays') {
    const tray = hex(look.tray ?? '#6d2430');
    const china = hex(look.china ?? '#e6e3da');
    for (const [i, x] of [-1.45, -0.93].entries()) {
      const n = level === 0 ? 7 + i * 3 : 1;
      const h = (0.26 + i * 0.1) / n;
      for (let k = 0; k < n; k++) box(m, [x - 0.21 + r.jitter(0.008), y + k * h, mid - 0.17], [x + 0.21 + r.jitter(0.008), y + (k + (level === 0 ? 0.72 : 1)) * h, mid + 0.17], lit(scale3(tray, 1 + r.jitter(0.12))), k ? [] : ['ny']);
    }
    for (const [x, rad, h] of [[-0.42, 0.125, 0.3], [-0.12, 0.125, 0.22], [0.2, 0.09, 0.26], [0.42, 0.09, 0.2]]) {
      const n = level === 0 ? 6 : 1;
      for (let k = 0; k < n; k++) cyl(m, 1, mid, x, y + (k * h) / n, y + ((k + (level === 0 ? 0.7 : 1)) * h) / n, rad * (k % 2 ? 0.96 : 1), seg, lit(china), { caps: '1' });
    }
    // Cutlery: four steel holders in a rack, handles up.
    for (let i = 0; i < 4; i++) {
      const x = 0.78 + i * 0.22;
      box(m, [x - 0.085, y, mid - 0.12], [x + 0.085, y + 0.15, mid + 0.12], lit(steel), ['ny']);
      if (level === 0) for (let k = 0; k < 7; k++) {
        const [a, b] = [x - 0.055 + 0.055 * (k % 3), mid - 0.08 + 0.075 * Math.floor(k / 3)];
        box(m, [a - 0.009, y + 0.15, b - 0.005], [a + 0.009, y + 0.225 + r.jitter(0.02), b + 0.005], lit(scale3(steel, 1.15)), ['ny']);
      }
    }
    return;
  }
  if (stage === 'hot') {
    const kinds = ['roast', 'potato', 'veg', 'sauce'];
    const w = (2 * X - 0.24) / 4;
    for (const [i, kind] of kinds.entries()) {
      const [a, b] = [-X + 0.12 + w * i, -X + 0.12 + w * (i + 1) - 0.08];
      const floor = { roast: hex('#4c2a18'), potato: hex('#a5803a'), veg: hex('#3d5a24'), sauce: hex('#5d2f18') }[kind];
      pan(m, a, z0, b, z1, y + 0.05, 0.05, steel, floor);
      if (level > 0) {
        if (kind !== 'sauce') box(m, [a + 0.08, y + 0.01, z0 + 0.06], [b - 0.08, y + (kind === 'roast' ? 0.16 : 0.08), z1 - 0.06], lit({ roast: hex('#7a4526'), potato: hex('#d3ab57'), veg: hex('#5f8a35') }[kind]), ['ny']);
        continue;
      }
      if (kind === 'roast') {
        // The joint, and slices laid off it.
        lump(m, a + 0.24, y + 0.01, mid, 0.17, 0.17, 0.12, 12, hex('#6b3a20'));
        for (let k = 0; k < 5; k++) box(m, [a + 0.44 + k * 0.045, y + 0.012, mid - 0.1], [a + 0.462 + k * 0.045, y + 0.095 - k * 0.006, mid + 0.1], (p, n) => (Math.abs(n[0]) > 0.5 ? hex('#a8604a') : hex('#6b3a20')), ['ny']);
        box(m, [b - 0.12, y + 0.06, mid - 0.16], [b - 0.09, y + 0.078, mid + 0.02], lit(scale3(steel, 1.2)), []);
        box(m, [b - 0.122, y + 0.056, mid + 0.02], [b - 0.088, y + 0.082, mid + 0.16], lit(hex('#26221f')), []);
        continue;
      }
      if (kind === 'sauce') { spoon(m, (a + b) / 2, y + 0.02, mid - 0.06, scale3(steel, 1.15)); continue; }
      const [nx, nz] = kind === 'potato' ? [6, 3] : [8, 4];
      for (let u = 0; u < nx; u++) for (let v = 0; v < nz; v++) {
        const [x, z] = [a + 0.08 + ((b - a - 0.16) * (u + 0.5)) / nx + r.jitter(0.02), z0 + 0.06 + ((z1 - z0 - 0.12) * (v + 0.5)) / nz + r.jitter(0.015)];
        if (Math.abs(x - (a + b) / 2) < 0.05 && Math.abs(z - (mid - 0.06)) < 0.05) continue;
        const c = kind === 'potato' ? scale3(hex('#d9b25c'), 1 + r.jitter(0.14)) : [hex('#4f7f2c'), hex('#6fa03c'), hex('#d5772a')][(u * 3 + v * 5) % 3];
        lump(m, x, y + 0.01, z, kind === 'potato' ? 0.045 : 0.033, (kind === 'potato' ? 0.065 : 0.05) + r.range(0, 0.02), kind === 'potato' ? 0.036 : 0.03, 5, c, r.range(0, 3));
      }
      spoon(m, (a + b) / 2, y + 0.075, mid - 0.06, scale3(steel, 1.15));
    }
    return;
  }
  // Bread, fruit, cups.
  const wicker = hex(look.basket ?? '#a67b45');
  for (const [i, x] of [-1.4, -0.82].entries()) {
    const rows = [oval(x, y, mid, 0.205, 0.136, 14), oval(x, y + 0.11, mid, 0.25, 0.17, 14)];
    skin(m, rows, (p) => scale3(wicker, 0.8 + 0.3 * ((p[1] - y) / 0.11)), { wrap: true });
    skin(m, [...rows].reverse(), scaleFn(wicker, 0.6), { wrap: true });
    sheet(m, rows[0].map(([a, b, c]) => [a, b + 0.06, c]), [0, 1, 0], () => scale3(wicker, 0.45));
    if (level > 0) { lump(m, x, y + 0.06, mid, 0.2, 0.12, 0.13, 6, hex('#b9773a')); continue; }
    if (i === 0) for (const [dx, dz, k] of [[-0.13, -0.05, 0], [0, -0.06, 1], [0.13, -0.05, 2], [-0.13, 0.07, 3], [0, 0.07, 4], [0.13, 0.07, 5], [-0.06, 0, 6], [0.07, 0.01, 7]]) lump(m, x + dx, y + (k > 5 ? 0.13 : 0.07), mid + dz, 0.062, 0.075, 0.056, 8, scale3(hex('#c08443'), 1 + r.jitter(0.14)));
    else for (const [dz, k] of [[-0.07, 0], [0.05, 1], [-0.01, 2]]) lump(m, x + (k - 1) * 0.02, y + 0.07 + (k === 2 ? 0.07 : 0), mid + dz, 0.19, 0.08, 0.052, 10, scale3(hex('#a96a30'), 1 + r.jitter(0.12)));
  }
  // A bowl of apples and oranges.
  const bx = -0.2;
  const bowl = [oval(bx, y, mid, 0.1, 0.1, 14), oval(bx, y + 0.1, mid, 0.2, 0.17, 14)];
  skin(m, bowl, () => steel, { wrap: true });
  if (level > 0) lump(m, bx, y + 0.06, mid, 0.17, 0.12, 0.14, 6, hex('#b8542c'));
  else for (const [dx, dz, h, k] of [[-0.1, -0.05, 0.07, 0], [0.01, -0.08, 0.07, 1], [0.11, -0.03, 0.07, 0], [-0.08, 0.06, 0.07, 2], [0.04, 0.07, 0.07, 1], [-0.03, -0.01, 0.13, 0], [0.06, 0.01, 0.13, 2]]) lump(m, bx + dx, y + h, mid + dz, 0.05, 0.088, 0.05, 8, [hex('#b3271f'), hex('#e08a24'), hex('#6f9a2e')][k]);
  // Cups upside down on two trays, a dish of butter.
  const cup = hex(look.china ?? '#e6e3da');
  for (const x of [0.45, 1.15]) {
    box(m, [x - 0.28, y, mid - 0.17], [x + 0.28, y + 0.018, mid + 0.17], lit(steel), ['ny']);
    if (level > 0) { box(m, [x - 0.24, y + 0.018, mid - 0.13], [x + 0.24, y + (x < 1 ? 0.21 : 0.11), mid + 0.13], lit(scale3(cup, 0.9)), ['ny']); continue; }
    for (let u = 0; u < 4; u++) for (let v = 0; v < 3; v++) for (let k = 0; k < (x < 1 ? 2 : 1); k++) cyl(m, 1, mid - 0.1 + v * 0.1, x - 0.165 + u * 0.11, y + 0.018 + k * 0.095, y + 0.105 + k * 0.095, 0.039, 8, lit(cup), { caps: '1' });
  }
  if (level === 0) box(m, [1.55, y, mid - 0.06], [1.7, y + 0.06, mid + 0.06], lit(hex('#e8d27a')), ['ny']);
}
const scaleFn = (c, k) => () => scale3(c, k);

/** An extraction hood over a row of ranges, its duct to the ceiling, white tiles on the wall below it, ladles on a rail. `look`: `steel`, `tile`, `joint`. */
export const rangeHoodMesh = piece((m, seed, size, g, look, level) => {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const steel = hex(look.steel);
  const tile = hex(look.tile);
  const joint = hex(look.joint);
  const r = rng(seed);
  const [y0, y1, y2] = [g.tiles, g.rim, g.rim + 0.16];
  // The tiles: a grouted sheet, each tile a little proud of it. (The sheet goes down to the floor behind the ranges: a piece is set on its lowest
  // point, and one that began over the ranges was drawn stretched, its hood 0.6 m too low.)
  box(m, [-X, 0, -Z], [X, y1 + 0.05, -Z + 0.012], level === 0 ? joint : mix3(joint, tile, 0.85), ['nz']);
  if (level === 0) {
    const [tw, th] = [w / 20, 0.105];
    const rows = Math.floor((y1 - y0) / th);
    for (let j = 0; j < rows; j++) for (let i = 0; i < 20 + (j % 2); i++) {
      const [a, b] = [Math.max(-X, -X + (i - (j % 2) / 2) * tw) + 0.004, Math.min(X, -X + (i + 1 - (j % 2) / 2) * tw) - 0.004];
      quadN(m, [a, y0 + j * th + 0.004, -Z + 0.018], [b, y0 + j * th + 0.004, -Z + 0.018], [b, y0 + (j + 1) * th - 0.004, -Z + 0.018], [a, y0 + (j + 1) * th - 0.004, -Z + 0.018], [0, 0, 1], scale3(tile, 1 + r.jitter(0.05)));
    }
  }
  // The canopy: a deep rim, a slope to the duct, the duct.
  // (Its front lies 4 mm behind the band on it.)
  const F = Z - 0.004;
  box(m, [-X, y1, -Z], [X, y2, F], lit(steel), ['nz', 'py', 'ny']);
  const [dw, dz, y3] = [0.45, -Z + 0.5, y2 + 0.42];
  const slope = (p, n) => scale3(steel, 0.86 + 0.14 * n[1] + 0.06 * n[2]);
  quadN(m, [-X, y2, F], [X, y2, F], [dw, y3, dz], [-dw, y3, dz], [0, 1, 1], slope);
  for (const s of [-1, 1]) quadN(m, [s * X, y2, -Z], [s * X, y2, F], [s * dw, y3, dz], [s * dw, y3, -Z], [s, 1, 0], slope);
  box(m, [-dw, y3, -Z], [dw, h, dz], lit(steel), ['nz', 'ny', 'py']);
  // Under it the grease filters: dark, in slats.
  quadN(m, [-X, y1 + 0.05, -Z], [X, y1 + 0.05, -Z], [X, y1 + 0.05, F], [-X, y1 + 0.05, F], [0, -1, 0], scale3(steel, 0.22));
  if (level === 0) {
    for (const s of [-1, 1]) box(m, [s > 0 ? X - 0.02 : -X, y1, -Z], [s > 0 ? X : -X + 0.02, y1 + 0.05, F], scale3(steel, 0.6), ['py', 'pz', s > 0 ? 'px' : 'nx']);
    for (let i = 0; i < 6; i++) { const x = -X + 0.1 + ((w - 0.2) * i) / 6; for (let k = 0; k < 4; k++) box(m, [x + 0.02, y1 + 0.02, -Z + 0.16 + k * 0.2], [x + (w - 0.2) / 6 - 0.02, y1 + 0.045, -Z + 0.26 + k * 0.2], scale3(steel, 0.42), ['py']); }
    // A band along the rim's front, the rail with its ladles.
    box(m, [-X + 0.05, y1 + 0.03, F], [X - 0.05, y1 + 0.05, Z], scale3(steel, 0.6), ['nz']);
    const ry = y1 - 0.12;
    cyl(m, 0, ry, -Z + 0.07, -X + 0.15, X - 0.15, 0.011, 6, scale3(steel, 1.15), { caps: '01' });
    for (const x of [-X + 0.2, X - 0.2]) box(m, [x - 0.012, ry - 0.012, -Z + 0.018], [x + 0.012, ry + 0.012, -Z + 0.07], scale3(steel, 0.8), ['nz']);
    for (const [i, x] of [-1.05, -0.8, -0.58, 0.5, 0.75, 1.02].entries()) {
      box(m, [x - 0.009, ry - 0.34, -Z + 0.062], [x + 0.009, ry, -Z + 0.074], scale3(steel, 0.95), []);
      if (i % 3 === 1) box(m, [x - 0.045, ry - 0.46, -Z + 0.058], [x + 0.045, ry - 0.34, -Z + 0.07], scale3(steel, 0.9), []);
      else lump(m, x, ry - 0.39, -Z + 0.085, 0.045, 0.055, 0.045, 8, scale3(steel, 0.95));
    }
  }
});

/** A steel wash sink: two bowls, a tap over them, a draining board with a rack of plates, a shelf with pots under it. `look`: `steel`, `china`. */
export const washStationMesh = piece((m, seed, size, g, look, level) => {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const steel = hex(look.steel);
  const china = hex(look.china);
  const top = g.top;
  const c = lit(steel);
  // The splash back, the board with two bowls cut out of it, the apron.
  box(m, [-X, top - 0.04, -Z], [X, top + 0.32, -Z + 0.03], c, ['nz', 'ny']);
  const bowls = [[-X + 0.08, -X + 0.56], [-X + 0.66, -X + 1.14]];
  const [bz0, bz1] = [-Z + 0.14, Z - 0.09];
  if (level === 0) {
    const xs = [-X, ...bowls.flat(), X];
    for (let i = 0; i < xs.length - 1; i += 2) box(m, [xs[i], top - 0.04, -Z + 0.03], [xs[i + 1], top, Z], c, ['nz', ...(i ? ['nx'] : []), ...(i < xs.length - 2 ? ['px'] : [])]);
    for (const [a, b] of bowls) {
      box(m, [a, top - 0.04, -Z + 0.03], [b, top, bz0], c, ['nz', 'pz', 'px', 'nx']);
      box(m, [a, top - 0.04, bz1], [b, top, Z], c, ['nz', 'px', 'nx']);
      const y = top - 0.26;
      quadN(m, [a, y, bz0], [b, y, bz0], [b, y, bz1], [a, y, bz1], [0, 1, 0], scale3(steel, 0.5));
      quadN(m, [a, y, bz0], [b, y, bz0], [b, top, bz0], [a, top, bz0], [0, 0, 1], scale3(steel, 0.62));
      quadN(m, [a, y, bz1], [b, y, bz1], [b, top, bz1], [a, top, bz1], [0, 0, -1], scale3(steel, 0.7));
      quadN(m, [a, y, bz0], [a, y, bz1], [a, top, bz1], [a, top, bz0], [1, 0, 0], scale3(steel, 0.66));
      quadN(m, [b, y, bz0], [b, y, bz1], [b, top, bz1], [b, top, bz0], [-1, 0, 0], scale3(steel, 0.66));
    }
    box(m, [-X + 0.03, top - 0.28, Z - 0.05], [-X + 1.2, top - 0.04, Z - 0.03], c, ['py']);
  } else {
    box(m, [-X, top - 0.28, -Z + 0.03], [X, top, Z], c, ['nz']);
    for (const [a, b] of bowls) quadN(m, [a, top + 0.004, bz0], [b, top + 0.004, bz0], [b, top + 0.004, bz1], [a, top + 0.004, bz1], [0, 1, 0], scale3(steel, 0.5));
  }
  for (const x of [-X + 0.05, X - 0.05]) for (const z of [-Z + 0.06, Z - 0.06]) box(m, [x - 0.022, 0, z - 0.022], [x + 0.022, top - 0.04, z + 0.022], c, ['ny', 'py']);
  box(m, [-X + 0.03, 0.2, -Z + 0.05], [X - 0.03, 0.225, Z - 0.05], c, []);
  // Pots on the shelf.
  const seg = level === 0 ? 12 : 6;
  for (const [x, rad, t] of [[-0.55, 0.17, 0.24], [-0.1, 0.14, 0.18], [0.5, 0.19, 0.28]]) cyl(m, 1, 0, x, 0.225, 0.225 + t, rad, seg, lit(scale3(steel, 0.8)), { caps: '1' });
  if (level > 1) return;
  // The rack, plates on edge in it.
  const [rx0, rx1] = [X - 0.62, X - 0.08];
  for (const z of [-0.16, 0.14]) box(m, [rx0, top + 0.02, z - 0.008], [rx1, top + 0.036, z + 0.008], scale3(steel, 0.8), []);
  for (let i = 0; i < (level === 0 ? 6 : 3); i++) {
    const x = rx0 + 0.04 + (i * (rx1 - rx0 - 0.08)) / (level === 0 ? 5 : 2);
    cyl(m, 0, top + 0.14, -0.01, x - 0.007, x + 0.007, 0.12, seg, lit(china), { caps: '01' });
  }
  // The tap: a post, an arm over the bowls, two handles.
  const tx = -X + 0.61;
  cyl(m, 1, -Z + 0.085, tx, top, h - 0.02, 0.016, 8, scale3(steel, 1.15));
  box(m, [tx - 0.014, h - 0.028, -Z + 0.07], [tx + 0.014, h, 0.03], lit(scale3(steel, 1.15)), []);
  box(m, [tx - 0.012, h - 0.09, 0.004], [tx + 0.012, h - 0.028, 0.028], lit(scale3(steel, 1.15)), ['py']);
  for (const s of [-1, 1]) box(m, [tx + s * 0.1 - 0.02, top, -Z + 0.065], [tx + s * 0.1 + 0.02, top + 0.05, -Z + 0.105], lit(scale3(steel, 0.9)), ['ny']);
});

/** What lies on a prep island: a cutting board with a knife and carrots, a steel mixing bowl, a sheet pan half full of rolls. Stands on a worktop, collides as nothing. */
export const prepThingsMesh = piece((m, seed, size, g, look, level) => {
  const X = size[0] / 2;
  const steel = hex(look.steel);
  const wood = hex(look.board);
  const r = rng(seed);
  box(m, [-X, 0, -0.17], [-X + 0.55, 0.03, 0.17], lit(wood), ['ny']);
  // The bowl: outside, inside, dough.
  const seg = level === 0 ? 16 : 8;
  const at = (rad, y) => oval(-0.15, y, 0, rad, rad, seg);
  skin(m, [at(0.1, 0), at(0.17, 0.07), at(0.21, size[1])], () => steel, { wrap: true });
  skin(m, [at(0.205, size[1]), at(0.16, 0.1)], () => scale3(steel, 0.65), { wrap: true });
  sheet(m, at(0.16, 0.1), [0, 1, 0], () => hex('#dcc79a'));
  // The sheet pan, its left half full.
  const [a, b] = [X - 0.85, X];
  pan(m, a, -0.23, b, 0.23, 0.025, 0.025, steel, scale3(steel, 0.7));
  for (let u = 0; u < 4; u++) for (let v = 0; v < 3; v++) if (level === 0 || (u + v) % 2 === 0) lump(m, a + 0.08 + u * 0.115, 0.014, -0.14 + v * 0.14, 0.046, 0.055, 0.046, level === 0 ? 8 : 5, scale3(hex('#d8a45c'), 1 + r.jitter(0.12)));
  if (level > 0) return;
  box(m, [-X + 0.3, 0.03, -0.1], [-X + 0.52, 0.036, -0.055], lit(scale3(steel, 1.2)), ['ny']);
  box(m, [-X + 0.19, 0.03, -0.092], [-X + 0.3, 0.052, -0.064], lit(hex('#221e1b')), ['ny']);
  for (let i = 0; i < 6; i++) lump(m, -X + 0.12 + i * 0.055, 0.03, 0.05 + r.jitter(0.03), 0.022, 0.018, 0.022, 7, hex('#d9742a'));
  lump(m, -X + 0.46, 0.03, 0.07, 0.07, 0.04, 0.02, 7, hex('#d9742a'));
});

/**
 * A walk-in cold room: insulated panels round a room one steps into, open to the front (+z) for a door 2 m wide and 2.6 m high
 * (a door of the map's own, or none), a steel casing round the opening, as deep as a door's own frame, a fan housing under the ceiling, a wire rack with frozen goods along the back.
 * `look`: `panel`, `seam`, `steel`, `floor`. Collides as its walls, its roof and the rack.
 */
export const coldRoomMesh = piece((m, seed, size, g, look, level) => {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const panel = hex(look.panel);
  const seam = hex(look.seam);
  const steel = hex(look.steel);
  const T = g.wall;
  const [ow, oh] = g.opening;
  const O = ow / 2;
  const r = rng(seed);
  const out = lit(panel);
  const inside = (p, n) => scale3(panel, n[1] < -0.5 ? 0.86 : 1.04);
  // Outside and inside skins, the roof, the front beside and over the opening. (The skins lie behind the frame, the plate and the seams on them.)
  const [A, F] = [X - 0.004, Z - 0.012];
  for (const s of [-1, 1]) {
    quadN(m, [s * A, 0, -Z], [s * A, 0, F], [s * A, h, F], [s * A, h, -Z], [s, 0, 0], out);
    quadN(m, [s * (X - T), 0.02, -Z + T], [s * (X - T), 0.02, Z - T], [s * (X - T), h - T, Z - T], [s * (X - T), h - T, -Z + T], [-s, 0, 0], inside);
    quadN(m, [s * O, 0, F], [s * X, 0, F], [s * X, h, F], [s * O, h, F], [0, 0, 1], out);
    quadN(m, [s * O, 0, Z - T], [s * (X - T), 0, Z - T], [s * (X - T), h - T, Z - T], [s * O, h - T, Z - T], [0, 0, -1], inside);
  }
  quadN(m, [-O, oh, F], [O, oh, F], [O, h, F], [-O, h, F], [0, 0, 1], out);
  quadN(m, [-O, oh, Z - T], [O, oh, Z - T], [O, h - T, Z - T], [-O, h - T, Z - T], [0, 0, -1], inside);
  // The opening's steel casing, 0.51 m deep and mostly inside the room: the wooden frame of a Room door hung 0.256 m behind the front is all in it.
  const [cz, ci, co] = [Z - 0.512, 0.0625, 0.09];
  for (const s of [-1, 1]) box(m, [Math.min(s * (O - ci), s * (O + co)), 0.021, cz], [Math.max(s * (O - ci), s * (O + co)), oh + co, Z], lit(steel), ['ny']);
  box(m, [ci - O, oh - ci, cz], [O - ci, oh + co, Z], lit(steel), ['px', 'nx']);
  quadN(m, [-X, h, -Z], [X, h, -Z], [X, h, F], [-X, h, F], [0, 1, 0], scale3(panel, 0.8));
  quadN(m, [-X, 0, -Z], [X, 0, -Z], [X, h, -Z], [-X, h, -Z], [0, 0, -1], out);
  quadN(m, [-X + T, 0.02, -Z + T], [X - T, 0.02, -Z + T], [X - T, h - T, -Z + T], [-X + T, h - T, -Z + T], [0, 0, 1], inside);
  quadN(m, [-X + T, h - T, -Z + T], [X - T, h - T, -Z + T], [X - T, h - T, Z - T], [-X + T, h - T, Z - T], [0, -1, 0], inside);
  quadN(m, [-X + T, 0.02, -Z + T], [X - T, 0.02, -Z + T], [X - T, 0.02, Z - T], [-X + T, 0.02, Z - T], [0, 1, 0], hex(look.floor));
  quadN(m, [-O, 0.02, Z - T], [O, 0.02, Z - T], [O, 0.02, Z], [-O, 0.02, Z], [0, 1, 0], scale3(steel, 0.8));
  quadN(m, [-O, 0, Z], [O, 0, Z], [O, 0.02, Z], [-O, 0.02, Z], [0, 0, 1], scale3(steel, 0.6));
  const P = 0.008;
  if (level < 2) {
    // The panels' seams, outside on the sides and the front, inside on all three walls.
    const line = (a, b, want) => quadN(m, [a[0], a[1], a[2]], [b[0], a[1], b[2]], [b[0], b[1], b[2]], [a[0], b[1], a[2]], want, seam);
    for (const s of [-1, 1]) for (const z of [-0.4, 0.4]) {
      line([s * X, 0.05, z - 0.006], [s * X, h - 0.03, z + 0.006], [s, 0, 0]);
      line([s * (X - T - P / 4), 0.05, z - 0.006], [s * (X - T - P / 4), h - T - 0.02, z + 0.006], [-s, 0, 0]);
    }
    for (const x of [-0.72, 0, 0.72]) line([x - 0.006, 0.05, -Z + T + P / 4], [x + 0.006, h - T - 0.02, -Z + T + P / 4], [0, 0, 1]);
  }
  // The fan housing under the ceiling at the back: a steel box, two dark rounds with their guards.
  const [fy0, fy1, fz] = [h - T - 0.46, h - T - 0.04, -Z + T + 0.42];
  box(m, [-0.75, fy0, -Z + T], [0.75, fy1, fz], lit(scale3(steel, 1.05)), ['nz']);
  for (const s of [-1, 1]) {
    const seg = level === 0 ? 16 : 8;
    cyl(m, 2, s * 0.36, (fy0 + fy1) / 2, fz, fz + 0.012, 0.165, seg, (p, n) => (n[2] > 0.5 ? hex('#23272a') : steel), { caps: '1' });
    if (level === 0) for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 4; const [c, q] = [Math.cos(a) * 0.16, Math.sin(a) * 0.16]; const [x, y] = [s * 0.36, (fy0 + fy1) / 2]; quadN(m, [x - c - q * 0.03, y - q + c * 0.03, fz + 0.02], [x + c - q * 0.03, y + q + c * 0.03, fz + 0.02], [x + c + q * 0.03, y + q - c * 0.03, fz + 0.02], [x - c + q * 0.03, y - q - c * 0.03, fz + 0.02], [0, 0, 1], scale3(steel, 1.1)); }
  }
  // The rack along the back: four posts, four shelves, frozen goods.
  const [rx, rz0, rz1, rh] = [g.rack[0] / 2, -Z + T + 0.03, -Z + T + 0.03 + g.rack[2], g.rack[1]];
  for (const x of [-rx, 0, rx]) for (const z of [rz0 + 0.015, rz1 - 0.015]) if (level < 2) box(m, [x - 0.014, 0.02, z - 0.014], [x + 0.014, rh, z + 0.014], lit(scale3(steel, 1.1)), ['ny']);
  const goods = (look.goods ?? '#b98a55,#d9d6cc,#5d83a3,#a8bfca,#c9a26b').split(',').map((c) => hex(c));
  for (let k = 0; k < 4; k++) {
    const y = 0.16 + k * ((rh - 0.36) / 3);
    box(m, [-rx, y - 0.02, rz0], [rx, y, rz1], lit(scale3(steel, 0.95)), []);
    if (level === 2) { box(m, [-rx + 0.06, y, rz0 + 0.04], [rx - 0.1, y + 0.26, rz1 - 0.05], lit(goods[k % goods.length]), ['ny', 'nz']); continue; }
    for (let x = -rx + 0.05; x < rx - 0.2;) {
      const bw = r.range(0.24, 0.44);
      const e = Math.min(x + bw, rx - 0.03);
      const t = r.range(0.17, k === 3 ? 0.22 : 0.34);
      const c = goods[Math.floor(r.range(0, goods.length))];
      if (r.range(0, 1) > 0.1) {
        box(m, [x, y, rz0 + 0.04], [e, y + t, rz1 - 0.04 - r.range(0, 0.06)], lit(scale3(c, 1 + r.jitter(0.08))), ['ny', 'nz']);
        if (level === 0) box(m, [x + (e - x) * 0.25, y + t * 0.35, rz1 - 0.04], [x + (e - x) * 0.75, y + t * 0.7, rz1 - 0.034], lit(hex('#eceae2')), ['nz']);
      }
      x = e + 0.02;
    }
  }
  if (level === 0) {
    // By the opening: the thermometer's plate.
    box(m, [O + 0.11, 1.52, F], [O + 0.18, 1.7, Z - 0.004], lit(hex('#d7dade')), ['nz']);
    m.boxes = [
      [-X, 0, -Z, -X + T, h, Z], [X - T, 0, -Z, X, h, Z], [-X + T, 0, -Z, X - T, h, -Z + T],
      [-X + T, 0, Z - T, -O, h, Z], [O, 0, Z - T, X - T, h, Z], [-O, oh, Z - T, O, h, Z],
      [-O - co, 0, cz, ci - O, oh + co, Z], [O - ci, 0, cz, O + co, oh + co, Z], [ci - O, oh - ci, cz, O - ci, oh + co, Z],
      [-X + T, h - T, -Z + T, X - T, h, Z - T], [-X + T, 0, -Z + T, X - T, 0.02, Z],
      [-rx, 0.02, rz0, rx, rh, rz1], [-0.75, fy0, -Z + T, 0.75, fy1, fz],
    ];
  }
});

/** A delivery corner against a wall: a docket board, a low cart with cartons on it, a stack of cartons beside it. `look`: `carton`, `tape`, `steel`, `board`. */
export const deliveryMesh = piece((m, seed, size, g, look, level) => {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const steel = hex(look.steel);
  const kraft = hex(look.carton);
  const tape = hex(look.tape);
  const r = rng(seed);
  const carton = (x0, y0, z0, x1, y1, z1, mark) => {
    const c = scale3(kraft, 1 + r.jitter(0.1));
    box(m, [x0, y0, z0], [x1, y1, z1], lit(c), ['ny']);
    if (level > 0) return;
    const mx = (x0 + x1) / 2;
    box(m, [mx - 0.03, y1, z0 + 0.002], [mx + 0.03, y1 + 0.003, z1 - 0.002], tape, ['ny']);
    box(m, [mx - 0.03, y1 - 0.09, z1], [mx + 0.03, y1, z1 + 0.003], tape, ['nz', 'py']);
    if (mark) box(m, [x0 + 0.05, y0 + 0.06, z1], [x0 + 0.19, y0 + 0.16, z1 + 0.003], hex('#e9e4d8'), ['nz']);
  };
  // The cart: a deck on four wheels, a handle at its left end.
  const [cx0, cx1, cz0, cz1] = [-X, -X + 0.95, -Z + 0.12, Z];
  box(m, [cx0 + 0.02, 0.15, cz0], [cx1, 0.19, cz1], lit(steel), []);
  if (level < 2) for (const x of [cx0 + 0.12, cx1 - 0.12]) for (const z of [cz0 + 0.07, cz1 - 0.07]) cyl(m, 0, 0.075, z, x - 0.02, x + 0.02, 0.075, level === 0 ? 10 : 6, hex('#232427'), { caps: '01' });
  for (const z of [cz0 + 0.03, cz1 - 0.03]) box(m, [cx0, 0.15, z - 0.014], [cx0 + 0.028, 0.95, z + 0.014], lit(hex(look.handle)), ['ny']);
  box(m, [cx0, 0.922, cz0 + 0.044], [cx0 + 0.028, 0.95, cz1 - 0.044], lit(hex(look.handle)), ['pz', 'nz']);
  carton(cx0 + 0.08, 0.19, cz0 + 0.03, cx0 + 0.5, 0.5, cz1 - 0.04, true);
  carton(cx0 + 0.52, 0.19, cz0 + 0.04, cx1 - 0.03, 0.44, cz1 - 0.08, false);
  carton(cx0 + 0.13, 0.503, cz0 + 0.06, cx0 + 0.46, 0.72, cz1 - 0.1, false);
  // The stack beside it.
  const sx = cx1 + 0.1;
  carton(sx, 0, -Z + 0.02, X, 0.42, Z - 0.05, true);
  carton(sx + 0.03, 0.423, -Z + 0.04, X - 0.02, 0.8, Z - 0.1, false);
  carton(sx + 0.06, 0.803, -Z + 0.05, X - 0.1, 1.08, Z - 0.18, true);
  // The dockets on the wall over the cart: a board, a clip, papers.
  const [bx, by] = [-X + 0.5, h - 0.56];
  box(m, [bx - 0.24, by, -Z], [bx + 0.24, h, -Z + 0.02], lit(hex(look.board)), ['nz']);
  if (level < 2) for (const [x, y, a] of [[-0.11, 0.06, '#efece2'], [0.12, 0.09, '#e7dfa8'], [0.0, 0.27, '#efece2']]) box(m, [bx + x - 0.085, by + y, -Z + 0.02], [bx + x + 0.085, by + y + 0.22, -Z + (y > 0.2 ? 0.026 : 0.023)], lit(hex(a)), ['nz']);
  if (level === 0) {
    box(m, [bx - 0.06, h - 0.07, -Z + 0.026], [bx + 0.06, h - 0.03, -Z + 0.04], lit(steel), ['nz']);
    m.boxes = [[cx0, 0, cz0, cx1, 0.5, cz1], [cx0 + 0.13, 0.5, cz0 + 0.06, cx0 + 0.46, 0.72, cz1 - 0.1], [cx0, 0.5, cz0, cx0 + 0.028, 0.95, cz1], [sx, 0, -Z + 0.02, X, 0.8, Z - 0.05], [sx + 0.06, 0.8, -Z + 0.05, X - 0.1, 1.08, Z - 0.18]];
  }
});
