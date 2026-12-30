// A wire shopping cart (kit-prop family `shop`, generator `cart`). It fills its bounds, [-w/2, w/2] × [0, h] × [-d/2, d/2], and collides as finer boxes (a
// generator's `boxes`: tools/content/kitprops.mjs): open are its basket, the space under it and under its handle. The shop's other fittings are
// kit/shopstands.mjs and kit/shopfit.mjs.
//
// Level 1 keeps the outline with far fewer triangles; level 2 is a stand-in of a few boxes.

import { rng } from '../env/rng.mjs';
import { Mesh, bar, box, clamp01, cyl, groundShade, hex, mix3, ribbon, scale3, wirePanel } from './geom.mjs';

/** Paint: darker towards the ground, lighter on top, darker underneath and on the sides. */
const tone = (c, grime = 0.2, k = 1) => (p, n) => scale3(c, k * groundShade(p[1], 0.25, 1 - grime * 0.5) * (n[1] > 0.5 ? 1.07 : n[1] < -0.5 ? 0.62 : Math.abs(n[0]) > 0.5 ? 0.88 : n[2] < -0.5 ? 0.8 : 1));

// ---------------------------------------------------------------- the shopping cart

/**
 * A wire shopping cart, its handle at −z: a tapered wire basket on two uprights, a child seat's flap at its rear, a
 * low tray between the castors. Settings `g`: `seat` ('up' or 'folded'), `tray` ('wire' or 'sheet'), `wires` (wires
 * along a side). `look`: `wire` (hex), `trim` (hex: the grip and the flap), `wheel` (hex), `rust` (0–1), `grime`.
 */
export function cartMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const X = w / 2;
  const Z = d / 2;
  const wireC = hex(look.wire ?? '#b4b8bd');
  const trimC = hex(look.trim ?? '#b3261e');
  const dark = hex(look.wheel ?? '#1d1e20');
  const yF = 0.47;
  const yR = 0.9;
  const zb = -0.36;
  const m = new Mesh();
  if (level >= 2) {
    // The basket (darker: you see through it), the tray and the handle.
    box(m, [-X * 0.92, yF, zb], [X * 0.92, yR, Z], scale3(wireC, 0.5));
    box(m, [-0.2, 0.03, -0.4], [0.2, 0.15, 0.5], scale3(wireC, 0.4), ['ny']);
    box(m, [-X, h - 0.05, -Z], [X, h, -Z + 0.05], trimC, ['ny']);
    return m;
  }
  // Solid: the rear (the gate, the seat and the uprights down to the castors), the front castors, the tray and the
  // basket's floor, the basket's nose and its two sides, the handle. Open: the basket from above, the space under it
  // either side of the tray, under the handle.
  m.boxes = [
    [-X, 0, -0.45, X, 0.965, -0.05],
    [-0.32, 0, 0.15, 0.32, 0.3, 0.503],
    [-0.2, 0.1, -0.411, 0.2, 0.5, 0.55],
    [-X, 0.4, 0.35, X, 0.888, Z],
    [0.2, 0.44, -0.35, X, 0.9, Z],
    [-X, 0.44, -0.35, -0.2, 0.9, Z],
    [-X, 0.8, -Z, X, h, -0.15],
  ];
  const r = rng(seed);
  const fine = level === 0;
  const grime = look.grime ?? 0.2;
  const rustC = hex('#6b3a22');
  const rust = look.rust ?? 0.1;
  const wk = 1 + r.jitter(0.04);
  const wire = (p, n) => scale3(mix3(wireC, rustC, rust * clamp01(1.2 - p[1] / 0.6)), wk * (n[1] > 0.5 ? 1.08 : n[1] < -0.5 ? 0.7 : Math.abs(n[0]) > 0.5 ? 0.9 : 1));
  const trim = tone(trimC, grime);
  const t = 0.02;
  const e = t / 2;
  const xn = X * 0.86;
  // The basket: a rim, a floor frame, four wire walls and a wire floor.
  const T = [[-X + e, yR - e, zb], [X - e, yR - e, zb], [xn - e, yR - e, Z - e], [-xn + e, yR - e, Z - e]];
  const B = [[-0.27, yF, zb + 0.02], [0.27, yF, zb + 0.02], [0.22, yF, 0.5], [-0.22, yF, 0.5]];
  const side = Math.max(4, g.wires ?? 11);
  const nu = fine ? [7, side, 6, side] : [3, 4, 2, 4];
  const wd = fine ? 0.008 : 0.016;
  for (let k = 0; k < 4; k++) {
    bar(m, T[k], T[(k + 1) % 4], t, wire, { ends: fine });
    if (fine) bar(m, B[k], B[(k + 1) % 4], t * 0.7, wire);
    wirePanel(m, B[k], B[(k + 1) % 4], T[k], T[(k + 1) % 4], nu[k], fine ? 3 : 1, wd, wire);
  }
  wirePanel(m, B[0], B[1], B[3], B[2], fine ? 6 : 3, fine ? 3 : 0, wd, wire);
  // The child seat: a flap leaning in from the gate and its seat, or folded flat against the gate.
  if ((g.seat ?? 'up') === 'folded') ribbon(m, [0, 0.56, zb + 0.016], [0, 0.86, zb + 0.016], [1, 0, 0], 0.44, trim);
  else {
    ribbon(m, [0, 0.58, zb + 0.03], [0, 0.86, zb + 0.11], [1, 0, 0], 0.44, trim);
    ribbon(m, [0, 0.6, zb + 0.012], [0, 0.6, zb + 0.13], [1, 0, 0], 0.4, tone(trimC, grime, 0.85));
  }
  // The frame: two uprights from the rear castors to the handle's arms, the handle with its grip.
  const yh = h - 0.022;
  const zh = -Z + 0.022;
  for (const s of [-1, 1]) {
    bar(m, [s * 0.33, 0.12, -0.38], [s * 0.34, 0.93, -0.4], 0.024, wire);
    bar(m, [s * 0.34, 0.93, -0.4], [s * 0.34, yh, zh], 0.024, wire);
    bar(m, [s * 0.185, 0.125, 0.3], [s * 0.2, yF, 0.3], 0.02, wire);
    bar(m, [s * 0.185, 0.125, -0.4], [s * 0.185, 0.125, 0.52], 0.024, wire);
  }
  if (fine) {
    cyl(m, 0, yh, zh, -X, -0.26, 0.022, 8, wire, { caps: '0' });
    cyl(m, 0, yh, zh, -0.26, 0.26, 0.022, 8, trim);
    cyl(m, 0, yh, zh, 0.26, X, 0.022, 8, wire, { caps: '1' });
    bar(m, [-0.33, 0.12, -0.38], [0.33, 0.12, -0.38], 0.024, wire);
    bar(m, [-0.185, 0.125, 0.52], [0.185, 0.125, 0.52], 0.024, wire);
    box(m, [-0.3, 0.1, 0.4], [0.3, 0.13, 0.44], wire);
  } else cyl(m, 0, yh, zh, -X, X, 0.022, 4, trim);
  // The tray under the basket: wire, or a plastic sheet.
  if ((g.tray ?? 'wire') === 'sheet') box(m, [-0.175, 0.118, -0.38], [0.175, 0.134, 0.5], tone(hex(look.tray ?? look.trim ?? '#3a3d42'), grime), fine ? [] : ['ny']);
  else if (fine) wirePanel(m, [-0.185, 0.125, -0.4], [0.185, 0.125, -0.4], [-0.185, 0.125, 0.52], [0.185, 0.125, 0.52], 4, 3, wd, wire);
  // Four castors: a fork and a wheel each.
  for (const [x, z] of [[0.27, 0.42], [-0.27, 0.42], [0.31, -0.33], [-0.31, -0.33]]) {
    if (fine) {
      box(m, [x - 0.022, 0.05, z - 0.012], [x + 0.022, 0.115, z + 0.012], wire, ['ny']);
      cyl(m, 0, 0.05, z + 0.02, x - 0.014, x + 0.014, 0.05, 8, dark, { caps: '01' });
    } else box(m, [x - 0.014, 0, z - 0.03], [x + 0.014, 0.1, z + 0.07], dark, ['ny']);
  }
  return m;
}
