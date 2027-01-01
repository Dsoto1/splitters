// The kitchen's and the laundry's appliances, drawn again (KIT-REFRESH, docs/coordination/2026-12-29-kit-refresh-shops.md): a fridge, a cooker, a washing
// machine. Each collides as its box and breaks as the first versions did. Its front is +z; what stands out of the case stays inside the box.
//
// Game space, metres; each fills its bounds, [-w/2, w/2] × [0, h] × [-d/2, d/2].

import { rng } from '../env/rng.mjs';
import { Mesh, box, clamp01, hex, mix3, quadN, scale3, standIn } from './geom.mjs';
import { apart, layerStep } from './coplanar.mjs';
import { spun } from './house.mjs';
import { eased, face, flat, steel } from './shopfit.mjs';
import { fill, sheet, skin, tube } from './vessel.mjs';

const lerp = (p, q, t) => p + (q - p) * t;
const PALE = hex('#e6e2d6');

/** A door or drawer front of pressed sheet: from `zb` out to `z1`, its edges rolled over `e` wide, smooth, so that light runs round them. */
function pressed(m, [x0, y0, x1, y1], zb, z1, e, colour) {
  const line = (i, o) => [[x0 + i, zb], [x0 + i, lerp(zb, z1, 0.55) - o], [x0 + e + i, z1 - o], [x1 - e - i, z1 - o], [x1 - i, lerp(zb, z1, 0.55) - o], [x1 - i, zb]];
  const roll = (z1 - zb) * 0.45;
  const P = [[y0, 0, roll], [y0 + e, 0, 0], [y1 - e, 0, 0], [y1, 0, roll]].map(([y, i, o]) => line(i, o).map(([x, z]) => [x, y, z]));
  skin(m, P.map((row) => [...row].reverse()), colour, { hard: [1, 2] });
  for (const [k, n] of [[0, -1], [3, 1]]) sheet(m, P[k], [0, n, 0], (p) => scale3(colour(p, [0, n, 0]), n < 0 ? 0.6 : 1));
}

/** A round bar from `a` to `b` before the face `z0`, on a post near each end. */
function bar(m, a, b, z0, t, metal) {
  const shine = (p, n) => scale3(metal, 0.62 + 0.55 * clamp01(n[2] * 0.5 + 0.5));
  tube(m, [a, b], t, 6, shine, { caps: true });
  for (const f of [0.08, 0.92]) {
    const [x, y, z] = [0, 1, 2].map((i) => lerp(a[i], b[i], f));
    box(m, [x - t * 0.8, y - t * 0.8, z0], [x + t * 0.8, y + t * 0.8, z], scale3(metal, 0.6), ['nz', 'pz']);
  }
}

/**
 * An appliance. Settings `g`: `style` (`fridge`, `stove`, `washer`), `foot` (the dark kick's height, m), `proud` (how far its front stands out of the case).
 * A fridge: `split` (`side`: two doors side by side, `stack`: a freezer over the fridge), `freezer` (its part of the height), `dispenser` (water and ice in
 * the first door), `notes` (papers under magnets). A cooker: `knobs`, `hob` (`glass`: rings under glass, `gas`: burners under iron grates). `look`: `paint`,
 * `door`, `trim` (handles, knobs, rims), `panel` (the control strip), `dark` (hob, glass), `ring`, `glow` (a ring that is on: still paint), `grime`.
 */
export function applianceMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const paint = hex(look.paint);
  const dark = hex(look.dark ?? '#1e2022');
  const style = g.style;
  if (level >= 2) return standIn(size, style === 'stove' ? scale3(dark, 1.4) : paint, scale3(paint, 0.85));
  const m = new Mesh();
  const fine = level === 0;
  const grime = look.grime ?? 0.2;
  const enamel = steel(paint, grime);
  const doorC = steel(hex(look.door ?? look.paint), grime, 1.03);
  const panelC = hex(look.panel ?? look.paint);
  const trim = hex(look.trim ?? '#8b8d8f');
  const foot = g.foot ?? 0.05;
  const proud = g.proud ?? 0.04;
  const zb = Z - proud;
  const glass = (lo, hi, k = 1) => (p) => scale3(dark, k * lerp(0.8, 2.6, clamp01((p[1] - lo) / (hi - lo)) ** 2));
  // The kick it stands on, set back, a grille in a fridge's.
  box(m, [-X, 0, -Z], [X, foot, zb - 0.03], scale3(dark, 0.9), ['ny', 'py']);
  const finish = () => (fine ? fill(apart(m, layerStep(size, level)), size) : m);

  if (style === 'fridge') {
    box(m, [-X, foot, -Z], [X, h, zb], enamel);
    const zd = zb + proud * 0.6;
    const [ya, yb] = [foot + 0.012, h - 0.004];
    const doors = [];
    if ((g.split ?? 'side') === 'stack') {
      const cut = lerp(ya, yb, 1 - (g.freezer ?? 0.3));
      doors.push([-X + 0.004, ya, X - 0.004, cut - 0.004, X - 0.075, cut - 0.06 - Math.min(0.5, (cut - ya) * 0.45), cut - 0.06]);
      doors.push([-X + 0.004, cut + 0.004, X - 0.004, yb, X - 0.075, cut + 0.05, Math.min(yb - 0.04, cut + 0.05 + (yb - cut) * 0.6)]);
    } else {
      const [mid, hl] = [lerp(ya, yb, 0.55), Math.min(0.6, (yb - ya) * 0.36)];
      doors.push([-X + 0.004, ya, -0.004, yb, -0.06, mid - hl / 2, mid + hl / 2]);
      doors.push([0.004, ya, X - 0.004, yb, 0.06, mid - hl / 2, mid + hl / 2]);
    }
    if (!fine) {
      for (const [xa, y0, xc, y1] of doors) box(m, [xa, y0, zb], [xc, y1, zd], doorC, ['nz']);
      return m;
    }
    face(m, -X + 0.01, ya, X - 0.01, yb, zb + 0.002, 1, scale3(dark, 1.1));
    for (let k = 0; k < 2; k++) face(m, -X + 0.08, foot * (0.25 + k * 0.35), X - 0.08, foot * (0.4 + k * 0.35), zb - 0.027, 1, scale3(dark, 3));
    doors.forEach(([xa, y0, xc, y1, hx, h0, h1], i) => {
      pressed(m, [xa, y0, xc, y1], zb + 0.004, zd, 0.022, doorC);
      bar(m, [hx, h0, Z - 0.011], [hx, h1, Z - 0.011], zd, 0.011, trim);
      if (g.dispenser && i === 0) {
        // Water and ice: a dark recess in a frame, two spouts, a sill, a strip of buttons.
        const [cx, cy] = [(xa + xc) / 2 - 0.02, lerp(y0, y1, 0.62)];
        const o = zd + 0.003;
        face(m, cx - 0.115, cy - 0.2, cx + 0.115, cy + 0.21, o, 1, scale3(trim, 0.8));
        face(m, cx - 0.1, cy - 0.17, cx + 0.1, cy + 0.12, o + 0.003, 1, (p) => scale3(dark, 0.5 + 1.2 * clamp01((cy - p[1] + 0.05) / 0.2)));
        for (const s of [-1, 1]) box(m, [cx + s * 0.04 - 0.012, cy + 0.06, o + 0.003], [cx + s * 0.04 + 0.012, cy + 0.12, o + 0.014], trim, ['nz', 'py']);
        box(m, [cx - 0.1, cy - 0.185, o], [cx + 0.1, cy - 0.17, Z - 0.008], scale3(trim, 1.1), ['nz']);
        for (let k = 0; k < 3; k++) face(m, cx - 0.08 + k * 0.06, cy + 0.15, cx - 0.045 + k * 0.06, cy + 0.18, o + 0.003, 1, k ? PALE : hex('#5f9ab8'));
      }
    });
    // A plate with no name on the last door; papers under magnets.
    const [xa, , xc, y1] = doors[doors.length - 1];
    face(m, lerp(xa, xc, 0.5) - 0.045, y1 - 0.085, lerp(xa, xc, 0.5) + 0.045, y1 - 0.063, zd + 0.003, 1, scale3(trim, 1.25));
    if (g.notes) {
      const r = rng(seed * 3);
      const [x0, y0, x1, y2] = doors[0];
      [['#bcd3e0', 0.15, 0.2, 0.36, 0.7], ['#e0c96a', 0.09, 0.09, 0.62, 0.77], ['#e0a79a', 0.12, 0.09, 0.66, 0.6]].slice(0, g.notes).forEach(([c, a, b, u, v], k) => {
        const [x, y, t] = [lerp(x0, x1, u), lerp(y0, y2, v), r.jitter(0.09)];
        const P = [[-a / 2, -b], [a / 2, -b], [a / 2, 0], [-a / 2, 0]].map(([p, q]) => [x + p - q * t, y + q + p * t, zd + 0.003]);
        quadN(m, ...P, [0, 0, 1], hex(c));
        sheet(m, Array.from({ length: 6 }, (_, i) => [x + Math.cos(i * 1.0472) * 0.014, y - 0.02 + Math.sin(i * 1.0472) * 0.014, zd + 0.007]), [0, 0, 1], hex(['#a8322a', '#2f5f8a', '#3f7a4a'][k]));
        if (!k) for (let i = 0; i < 3; i++) face(m, x - 0.05, y - 0.075 - i * 0.03, x + 0.05 - i * 0.015, y - 0.069 - i * 0.03, zd + 0.006, 1, hex('#7a7f86'));
      });
    }
    return finish();
  }

  if (style === 'stove') {
    const gas = fine && g.hob === 'gas';
    const yh = h - (gas ? 0.034 : 0.006);
    box(m, [-X, foot, -Z], [X, yh, zb], enamel, ['py']);
    flat(m, -X, X, -Z, zb, yh, scale3(dark, 1.4));
    const zm = (-Z + zb) / 2;
    const ys = h - 0.14;
    const [ya, yd] = [foot + 0.03, ys - 0.012];
    if (!fine) {
      const zd = zb + 0.014;
      box(m, [-X + 0.004, ys, zb], [X - 0.004, h - 0.02, zb + 0.01], steel(panelC, grime), ['nz']);
      box(m, [-X + 0.02, ya, zb], [X - 0.02, yd, zd], doorC, ['nz']);
      const [w0, w1] = [lerp(ya, yd, 0.36), lerp(ya, yd, 0.76)];
      face(m, -X + 0.11, w0, X - 0.11, w1, zd + 0.002, 1, glass(w0, w1));
      return m;
    }
    // The hob: a steel rim, and on it rings under glass or burners under iron grates.
    const glow = look.glow ? hex(look.glow) : null;
    const spots = [[-1, -1, 0.088], [-1, 1, 0.105], [1, -1, 0.105], [1, 1, 0.082]].map(([sx, sz, R]) => [sx * w * 0.235, zm + sz * (zb + Z) * 0.235, R * Math.min(w, d)]);
    if (gas) {
      const iron = scale3(dark, 1.1);
      for (const [x, z, R] of spots) {
        spun(m, [x, yh, z], [0, 1, 0], [[R * 0.56, 0], [R * 0.5, 0.014], [0, 0.018]], 8, (p) => scale3(p[1] > yh + 0.013 ? dark : trim, p[1] > yh + 0.013 ? 2 : 0.7), { hard: [1] });
        const q = R * 1.3;
        const rib = (p, n) => scale3(iron, n[1] > 0.5 ? 1.9 : 0.75);
        box(m, [x - q, yh, z - 0.006], [x + q, h, z + 0.006], rib, ['ny']);
        box(m, [x - 0.006, yh, z - q], [x + 0.006, h - 0.0015, z + q], rib, ['ny']);
      }
    } else {
      const disc = (x, z, R, y, c) => sheet(m, Array.from({ length: 12 }, (_, i) => [x + Math.cos(i * 0.5236) * R, y, z + Math.sin(i * 0.5236) * R]), [0, 1, 0], c);
      spots.forEach(([x, z, R], i) => {
        const hot = glow && i === 1;
        disc(x, z, R, h - 0.004, hot ? mix3(trim, glow, 0.85) : scale3(hex(look.ring ?? look.trim ?? '#8b8d8f'), 0.6));
        disc(x, z, R - 0.009, h - 0.002, hot ? mix3(dark, glow, 0.35) : scale3(dark, 1.15));
        disc(x, z, R * 0.42, h, hot ? mix3(dark, glow, 0.6) : scale3(dark, 1.9));
      });
    }
    // The control strip leans back a little: knobs with a mark, a clock between them.
    const strip = steel(panelC, grime);
    const zs = zb + 0.012;
    quadN(m, [-X, ys, zs + 0.006], [X, ys, zs + 0.006], [X, h - 0.012, zb], [-X, h - 0.012, zb], [0, 0.1, 1], strip);
    quadN(m, [-X, ys, zb], [X, ys, zb], [X, ys, zs + 0.006], [-X, ys, zs + 0.006], [0, -1, 0], scale3(panelC, 0.4));
    for (const s of [-1, 1]) quadN(m, [s * X, ys, zb], [s * X, ys, zs + 0.006], [s * X, h - 0.012, zb], [s * X, ys + 0.01, zb], [s, 0, 0], scale3(panelC, 0.7));
    const knobs = Math.max(2, g.knobs ?? 5);
    const ky = (ys + h - 0.02) / 2;
    for (let i = 0; i < knobs; i++) {
      const left = Math.ceil(knobs / 2);
      const x = i < left ? -X + 0.09 + i * 0.1 : X - 0.09 - (knobs - 1 - i) * 0.1;
      const kz = zb + 0.006;
      const z1 = Z - 0.003;
      spun(m, [x, ky, kz], [0, 0, 1], [[0.029, 0], [0.027, (z1 - kz) * 0.35], [0.021, (z1 - kz) * 0.45], [0.019, z1 - kz], [0, z1 - kz]], 8, (p, n) => scale3(trim, 0.6 + 0.6 * clamp01(n[1] * 0.6 + 0.5)), { hard: [1, 2, 3] });
      face(m, x - 0.0025, ky + 0.002, x + 0.0025, ky + 0.018, Z, 1, scale3(mix3(trim, [1, 1, 1], 0.2), trim[0] > 0.3 ? 0.25 : 2));
    }
    const cz = (y) => lerp(zs + 0.006, zb, (y - ys) / (h - 0.012 - ys)) + 0.003;
    const cx = knobs % 2 ? 0.05 : 0;
    quadN(m, [cx - 0.055, ky - 0.018, cz(ky - 0.018)], [cx + 0.055, ky - 0.018, cz(ky - 0.018)], [cx + 0.055, ky + 0.02, cz(ky + 0.02)], [cx - 0.055, ky + 0.02, cz(ky + 0.02)], [0, 0, 1], scale3(dark, 0.7));
    for (const x of [-0.03, -0.012, 0.012, 0.03]) quadN(m, [cx + x - 0.005, ky - 0.009, cz(ky) + 0.003], [cx + x + 0.005, ky - 0.009, cz(ky) + 0.003], [cx + x + 0.005, ky + 0.011, cz(ky) + 0.002], [cx + x - 0.005, ky + 0.011, cz(ky) + 0.002], [0, 0, 1], hex('#6fa87a'));
    // The oven's door: its window in a dark rim, a shelf seen through it, a bar; a drawer under it.
    const zd = zb + 0.018;
    const cut = lerp(ya, yd, 0.24);
    face(m, -X + 0.008, foot, X - 0.008, ys, zb + 0.002, 1, scale3(dark, 1));
    pressed(m, [-X + 0.012, cut + 0.005, X - 0.012, yd], zb + 0.004, zd, 0.018, doorC);
    pressed(m, [-X + 0.012, ya - 0.016, X - 0.012, cut - 0.005], zb + 0.004, zd, 0.018, doorC);
    const [w0, w1] = [lerp(ya, yd, 0.35), lerp(ya, yd, 0.77)];
    face(m, -X + 0.1, w0, X - 0.1, w1, zd + 0.003, 1, scale3(dark, 0.7));
    face(m, -X + 0.125, w0 + 0.022, X - 0.125, w1 - 0.022, zd + 0.006, 1, glass(w0, w1));
    for (const t of [0.35, 0.62]) face(m, -X + 0.135, lerp(w0, w1, t), X - 0.135, lerp(w0, w1, t) + 0.006, zd + 0.009, 1, scale3(trim, 0.45));
    bar(m, [-X + 0.09, yd - 0.055, Z - 0.012], [X - 0.09, yd - 0.055, Z - 0.012], zd, 0.011, trim);
    box(m, [-0.13, cut - 0.05, zd], [0.13, cut - 0.034, zd + 0.012], (p, n) => scale3(trim, n[1] > 0.5 ? 1.1 : 0.8), ['nz']);
    return finish();
  }

  // A washing machine: a strip across the top of the front, the round door under it, a flap at its foot.
  const ys = h - 0.16;
  const zs = zb + 0.008;
  const cy = (foot + ys) / 2 + 0.01;
  const R = Math.min(w * 0.37, (ys - foot) * 0.44);
  if (!fine) {
    box(m, [-X, foot, -Z], [X, h, zb], enamel);
    box(m, [-X + 0.004, ys, zb], [X - 0.004, h - 0.012, zs], steel(panelC, grime), ['nz']);
    const pane = (p) => scale3(dark, lerp(0.7, 2.2, clamp01(((p[1] - cy) / R) * 0.5 + 0.5 - (p[0] / R) * 0.25)));
    spun(m, [0, cy, zb], [0, 0, 1], [[R, 0], [R, proud], [R * 0.7, proud]], 8, () => trim, { hard: [1] });
    sheet(m, Array.from({ length: 8 }, (_, i) => [Math.cos(i * 0.7854) * R * 0.72, cy + Math.sin(i * 0.7854) * R * 0.72, Z - 0.001]), [0, 0, 1], pane);
    return m;
  }
  eased(m, [-X, foot, -Z], [X, h, zb], 0.012, enamel);
  // The strip: pressed sheet, the soap drawer with its grip, a dial with marks round it, a window, buttons.
  pressed(m, [-X + 0.006, ys, X - 0.006, h - 0.014], zb - 0.002, zs, 0.012, steel(panelC, grime));
  const ym = (ys + h - 0.014) / 2;
  const dx = -X + 0.03 + w * 0.29;
  pressed(m, [-X + 0.028, ym - 0.05, dx, ym + 0.05], zs, zs + 0.009, 0.008, doorC);
  face(m, -X + 0.055, ym - 0.036, dx - 0.027, ym - 0.012, zs + 0.012, 1, scale3(paint, 0.35));
  const c = [X - 0.1, ym];
  for (let i = 0; i < 7; i++) { const a = (i / 6) * 4.4 - 0.63; const [u, v] = [Math.cos(a), Math.sin(a)]; const P = [[0.048, -0.004], [0.057, -0.004], [0.057, 0.004], [0.048, 0.004]].map(([q, t]) => [c[0] + u * q - v * t, c[1] + v * q + u * t, zs + 0.003]); quadN(m, ...P, [0, 0, 1], scale3(trim, trim[0] > 0.3 && panelC[0] > 0.3 ? 0.35 : 1.2)); }
  const zk = zs + (Z - zs) * 0.8;
  spun(m, [c[0], c[1], zs], [0, 0, 1], [[0.042, 0], [0.04, (zk - zs) * 0.5], [0.031, zk - zs], [0, zk - zs]], 10, (p, n) => scale3(trim, 0.65 + 0.6 * clamp01(n[1] * 0.6 + 0.5)), { hard: [1, 2] });
  face(m, c[0] - 0.003, c[1] + 0.006, c[0] + 0.003, c[1] + 0.028, zk + 0.002, 1, scale3(dark, 1));
  face(m, -0.045, ym - 0.004, 0.085, ym + 0.036, zs + 0.003, 1, scale3(dark, 0.7));
  for (const [x, t] of [[-0.03, 0.03], [0.012, 0.018], [0.045, 0.025]]) face(m, x, ym + 0.009, x + t, ym + 0.023, zs + 0.006, 1, hex('#6fa0b0'));
  for (let i = 0; i < 4; i++) box(m, [-0.043 + i * 0.034, ym - 0.036, zs], [-0.021 + i * 0.034, ym - 0.02, zs + 0.006], i === 3 ? hex('#a8322a') : scale3(trim, 1.1), ['nz']);
  // The door: a rolled rim, a dark seal, the glass bulging out of it with the light on it, its catch.
  const rimC = (p, n) => scale3(trim, 0.62 + 0.62 * clamp01(n[1] * 0.45 + n[2] * 0.25 + 0.4));
  const p1 = proud * 0.96;
  spun(m, [0, cy, zb], [0, 0, 1], [[R, 0], [R * 0.985, p1 * 0.7], [R * 0.9, p1], [R * 0.77, p1 * 0.86], [R * 0.72, p1 * 0.3]], 16, rimC);
  const pane = (p) => scale3(dark, lerp(0.6, 3.4, clamp01(((p[1] - cy) / R) * 0.55 + 0.35 - (p[0] / R) * 0.45) ** 1.6));
  spun(m, [0, cy, zb], [0, 0, 1], [[R * 0.725, p1 * 0.3], [R * 0.5, p1 * 0.75], [0, p1]], 16, pane);
  box(m, [R * 0.86, cy - 0.055, zb + p1 * 0.4], [R * 0.86 + 0.045, cy + 0.055, Z], (p, n) => scale3(trim, n[2] > 0.5 ? 1.05 : 0.6), ['nz']);
  // The flap at its foot, a coin's slot in it.
  const [fx0, fx1] = [X - 0.2, X - 0.04];
  pressed(m, [fx0, foot + 0.018, fx1, foot + 0.1], zb, zb + 0.007, 0.008, doorC);
  face(m, (fx0 + fx1) / 2 - 0.02, foot + 0.082, (fx0 + fx1) / 2 + 0.02, foot + 0.09, zb + 0.01, 1, scale3(paint, 0.3));
  return finish();
}
