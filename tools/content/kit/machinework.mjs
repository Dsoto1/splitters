// Machines, a control console and hoppers (KIT-REFRESH, docs/coordination/2026-12-29-kit-refresh.md): a heavy press (`machine`), a chamber machine with a
// port at each end (`windowmachine`), a scanner gate (`scanner`), a hydraulic piston (`piston`), a floor panel with two levers (`lever`), a control desk
// with a bank of screens (`console`), a tall and a round hopper (`tallhopper`, `hopper`). Each fills its bounds and keeps the solid and the settings of its
// first version; the cog and the shared small parts stay in kit/machines.mjs.
//
// Nothing here glows, blinks or moves: screens, lamps and dials are paint (CLAUDE.md, "Accessibility").

import { rng } from '../env/rng.mjs';
import { around } from './boxes.mjs';
import { apart, layerStep } from './coplanar.mjs';
import { Mesh, box, hex, mix3, quadN, scale3 } from './geom.mjs';
import { spun } from './house.mjs';
import { DARK, button, cast, cut, dial, faceX, faceY, faceZ, hazard, lerp, louvres, nut, nuts, patch, round, tone } from './plantwork.mjs';
import { fielded, framed, slab } from './roomseats.mjs';
import { fill, sheet, skin, tube } from './vessel.mjs';

const TAU = Math.PI * 2;
/** Painted lamps and ink on the panels: dull, not lit. */
const LAMPS = ['#7a2a26', '#8a6a2c', '#3f6a45', '#6a6e72'];
const INKS = ['#b8862a', '#4f8a5a', '#5a8a9a', '#9a4a3a'];
const WHITE = [1, 1, 1];
const lampC = (k) => scale3(hex(LAMPS[((k % LAMPS.length) + LAMPS.length) % LAMPS.length]), 0.95);
/** One paint all over. */
const scale3Of = (c, k) => () => scale3(c, k);
const done = (m, size, level) => fill(apart(m, layerStep(size, level)), size);
/** A box as `m.boxes` has it, drawn. */
const solid = (m, b, colour, skip) => box(m, [b[0], b[1], b[2]], [b[3], b[4], b[5]], colour, skip);

// ---------------------------------------------------------------- the heavy press

/**
 * A heavy press: two cast housings on a bed, a crown over them with a round hood along its top, a motor bulging out at the back (−z) beside its control
 * box, a duct up the front (+z), a guard each side of the open gap. Settings `g`: `pipes` (0–2 along the top plate), `vents` (blades of the grille at the
 * back), `stripes` (`guards`, `bed`, `both`, `none`: hazard bands), `panel` (`dials` or `buttons`). `look`: `paint`, `base`, `accent`, `dark`, `pipe`,
 * `grime`.
 */
export function machineMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const paintC = hex(look.paint);
  const accC = hex(look.accent ?? '#c9a227');
  const darkC = hex(look.dark ?? DARK);
  const m = new Mesh();
  if (level > 1) {
    for (const s of [-1, 1]) slab(m, [-X, Math.min(s * 0.75, s * 1.2), X, Math.max(s * 0.75, s * 1.2), 0], [-X + 0.05, Math.min(s * 0.75, s * 1.12), X - 0.05, Math.max(s * 0.75, s * 1.12), 1.9], scale3(paintC, 0.85));
    slab(m, [-0.94, -0.75, 0.94, 0.75, 1.6], [-0.9, -0.75, 0.9, 0.75, 1.95], scale3(paintC, 0.9), ['nz', 'pz']);
    slab(m, [-0.4, -1.25, 0.4, 1.25, 1.9], [-0.24, -1.2, 0.24, 1.2, h], scale3(paintC, 0.95));
    return fill(m, size);
  }
  // Solid: the rear housing, its boss, step and control box; the bed, its step, the conduit, the front housing; the
  // bridge, the ridge and the top plate; the two guards. Open: the gap between the housings under the bridge, right
  // across under the guards and between them above.
  m.boxes = [
    [-X, 0, -1.15, X, 1.9, -0.75],
    [-0.4, 0, -Z, 0.4, 1.9, -0.75],
    [-0.9, 0, -1.25, 0.9, 0.4, -0.815],
    [-0.4, 0.9, -1.25, 0.7, 1.6, -0.815],
    [-X, 0, 0.815, X, 0.8, 1.15],
    [-0.815, 0, 1.15, 0.815, 0.4, 1.25],
    [-0.326, 0, 1.15, 0.326, 1.815, Z],
    [-X, 0.8, 0.75, X, 1.9, 1.15],
    [-X, 1.6, -0.75, X, 1.9, 0.75],
    [-0.4, 1.8, -1.25, 0.4, h, 1.25],
    [-0.9, 1.8, -1.05, 0.9, 2, 1.05],
    [0.8, 1, -0.75, 0.9, 1.6, 0.75],
    [-0.9, 1, -0.75, -0.8, 1.6, 0.75],
  ];
  const r = rng(seed);
  const fine = level === 0;
  const grime = look.grime ?? 0.25;
  const paint = (k = 1) => tone(scale3(paintC, k * (1 + r.jitter(0.02))), grime);
  const base = tone(hex(look.base ?? '#2a2d31'), grime * 0.6, 1.1);
  const guard = tone(mix3(paintC, darkC, 0.35), grime);
  const motor = round(scale3(paintC, 0.86), grime);
  // The hood along the crown: half a drum, its ends drawn in.
  const N = fine ? 6 : 3;
  const arch = (z, k) => Array.from({ length: N + 1 }, (_, i) => { const a = (i / N) * Math.PI; return [Math.cos(a) * 0.4 * k, 1.93 + Math.sin(a) ** 0.8 * (h - 1.93) * k, z]; });
  const hood = fine ? [arch(-1.25, 0.86), arch(-1.2, 1), arch(1.2, 1), arch(1.25, 0.86)] : [arch(-1.25, 1), arch(1.25, 1)];
  skin(m, [...hood].reverse(), round(scale3(paintC, 0.9), grime), { hard: fine ? [1, 2] : [] });
  for (const [P, s] of [[hood[0], -1], [hood[hood.length - 1], 1]]) sheet(m, P, [0, 0, s], paint(0.85));
  // The motor: a drum half sunk in the rear housing.
  const M = fine ? 6 : 3;
  const drum = (y, k) => Array.from({ length: M + 1 }, (_, i) => { const a = Math.PI + (i / M) * Math.PI; return [Math.cos(a) * 0.4 * k, y, -1.14 + Math.sin(a) * (Z - 1.14) * k]; });
  const D = fine ? [drum(0, 1), drum(0.5, 1), drum(0.53, 0.88), drum(1.66, 0.88), drum(1.69, 1), drum(1.86, 1), drum(1.9, 0.8)] : [drum(0, 1), drum(1.88, 1)];
  skin(m, D, motor, { hard: fine ? [1, 2, 3, 4, 5] : [] });
  sheet(m, D[D.length - 1], [0, 1, 0], motor);
  slab(m, [-0.9, -1.25, 0.9, -1.15, 0], [-0.88, -1.22, 0.88, -1.15, 0.4], base, ['pz']);
  slab(m, [-0.815, 1.15, 0.815, 1.25, 0], [-0.79, 1.15, 0.79, 1.22, 0.4], base, ['nz']);
  solid(m, [0.4, 0.9, -1.25, 0.7, 1.6, -1.15], tone(mix3(paintC, accC, 0.3), grime), ['nx', 'pz']);
  // The duct up the front, narrower towards its top.
  slab(m, [-0.326, 1.15, 0.326, Z, 0], [-0.29, 1.15, 0.29, Z - 0.02, 1.6], paint(0.8), ['nz', ...(fine ? ['py'] : [])]);
  if (!fine) {
    slab(m, [-X, -1.15, X, -0.75, 0], [-X + 0.04, -1.11, X - 0.04, -0.75, 1.9], paint());
    slab(m, [-X, 0.815, X, 1.15, 0], [-X, 0.815, X, 1.15, 0.8], base, ['py']);
    slab(m, [-X, 0.75, X, 1.15, 0.8], [-X + 0.04, 0.75, X - 0.04, 1.11, 1.9], paint());
    solid(m, [-X + 0.03, 1.6, -0.75, X - 0.03, 1.9, 0.75], paint(0.96), ['nz', 'pz']);
    for (const s of [-1, 1]) solid(m, [s > 0 ? 0.8 : -0.9, 1, -0.75, s > 0 ? 0.9 : -0.8, 1.6, 0.75], guard, ['py', 'nz', 'pz']);
    return done(m, size, level);
  }
  // The housings, the bed, the bridge between them, the plate over it.
  cast(m, [-X, 0, -1.15, X, 1.9, -0.75], 0.06, paint(), { r: 0.07 });
  cast(m, [-X, 0, 0.815, X, 0.8, 1.15], 0.05, base, { r: 0 });
  cast(m, [-X, 0.8, 0.75, X, 1.9, 1.15], 0.06, paint(), { r: 0.07 });
  quadN(m, [-X + 0.06, 0.8, 0.75], [X - 0.06, 0.8, 0.75], [X - 0.06, 0.8, 0.82], [-X + 0.06, 0.8, 0.82], [0, -1, 0], scale3(darkC, 1.4));
  solid(m, [-X + 0.02, 1.6, -0.75, X - 0.02, 1.84, 0.75], paint(0.96), ['nz', 'pz']);
  slab(m, [-0.9, -1.05, 0.9, 1.05, 1.9], [-0.86, -1.01, 0.86, 1.01, 2], paint(0.9));
  slab(m, [-0.29, 1.15, 0.29, Z - 0.02, 1.6], [-0.24, 1.15, 0.24, 1.17, 1.815], paint(0.8), ['nz']);
  // The grille at the back, the control box's door with what is on it.
  const back = faceZ(-1.15, -1);
  louvres(m, back, [-0.86, 0.98, -0.5, 1.62], Math.max(2, g.vents ?? 5), paint(0.95));
  patch(m, faceZ(-1.25, -1), 0.43, 0.93, 0.67, 1.57, scale3(darkC, 1.6));
  for (let k = 0; k < 2; k++) {
    const y = 1.42 - k * 0.22;
    if ((g.panel ?? 'dials') === 'dials') dial(m, [0.55, y, -1.252], [0, 0, -1], 0.078, hex('#8b9094'), { sides: 8, needle: 0.6 + k * 1.3 });
    else for (const x of [0.49, 0.61]) button(m, [x, y, -1.252], [0, 0, -1], 0.03, lampC(k * 2 + (x > 0.55 ? 1 : 0)), hex('#8b9094'));
  }
  for (let k = 0; k < 3; k++) patch(m, faceZ(-1.25, -1), 0.46 + k * 0.065, 1.0, 0.505 + k * 0.065, 1.06, lampC(k + r.int(0, 3)), 0.005);
  // Hazard bands on the guards or the bed; hatches in the front housing.
  const stripes = g.stripes ?? 'guards';
  const [acc, dark] = [scale3(accC, 0.92), scale3(darkC, 1.2)];
  for (const s of [-1, 1]) {
    solid(m, [s > 0 ? 0.8 : -0.885, 1, -0.75, s > 0 ? 0.885 : -0.8, 1.6, 0.75], guard, ['py', 'nz', 'pz']);
    const side = faceX(s * 0.885, s);
    if (stripes === 'guards' || stripes === 'both') hazard(m, side, [-0.74, 1.01, 0.74, 1.13], 7, acc, dark, 0.004);
    fielded(m, side, [-0.62, 1.19, 0.62, 1.54], tone(mix3(paintC, darkC, 0.5), grime), { proud: 0.002, rise: 0.01, rim: 0.04 });
    if (stripes === 'bed' || stripes === 'both') hazard(m, faceZ(1.15, 1), s > 0 ? [0.36, 0.52, 0.9, 0.72] : [-0.9, 0.52, -0.36, 0.72], 3, acc, dark);
    framed(m, faceZ(1.15, 1), s > 0 ? [0.42, 1.0, 0.88, 1.66] : [-0.88, 1.0, -0.42, 1.66], paint(0.9), { proud: 0.012, deep: 0.008, rail: 0.05 });
  }
  // Pipes along the top plate, bent down into it at their ends.
  const steel = round(hex(look.pipe ?? '#8b9094'), grime);
  for (let k = 0; k < Math.min(2, g.pipes ?? 1); k++) { const x = (k ? -1 : 1) * 0.63; tube(m, [[x, 1.99, -0.9], [x, 2.06, -0.86], [x, 2.09, -0.76], [x, 2.09, 0.76], [x, 2.06, 0.86], [x, 1.99, 0.9]], 0.055, 6, steel); }
  return done(m, size, level);
}

// ---------------------------------------------------------------- the chamber machine

/**
 * A chamber machine: four posts under a hood, a port at each end over a plinth, a cover each side of the open chamber. Settings `g`: `port` (`glass`: a
 * round porthole, `grille`: louvres, `door`: a hatch with hinges and a lever), `guard` (`ribs`, `stripes` or `plain`). `look`: `paint`, `base`, `accent`,
 * `dark`, `glass`, `grime`.
 */
export function windowMachineMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const paintC = hex(look.paint);
  const baseC = hex(look.base ?? '#2a2d31');
  const darkC = hex(look.dark ?? DARK);
  const m = new Mesh();
  if (level > 1) {
    const c = (p, n) => scale3(mix3(paintC, baseC, Math.abs(n[2]) > 0.5 ? 0.35 : 0), 0.88);
    slab(m, [-X, -Z, X, Z, 0], [-X, -1.09, X, 1.09, 1.72], c, ['py']);
    slab(m, [-X, -1.09, X, 1.09, 1.72], [-0.78, -0.8, 0.78, 0.8, 1.95], scale3(paintC, 0.95));
    slab(m, [-0.7, -0.68, 0.7, 0.34, 1.94], [-0.66, -0.64, 0.66, 0.3, h], scale3(paintC, 0.8));
    return fill(m, size);
  }
  // Solid: the four posts, the two end blocks, the two end walls, the two port frames, the two guards, the roof,
  // its cap. Open: the chamber, from side to side under the guards (and in through them to its end walls).
  m.boxes = [
    [0.45, 0, -1.1, X, 1.8, -0.7],
    [-X, 0, -1.1, -0.65, 1.8, -0.7],
    [0.45, 0, 0.7, X, 1.8, 1.1],
    [-X, 0, 0.7, -0.65, 1.8, 1.1],
    [-0.85, 0, -Z, 0.85, 0.7, -0.775],
    [-0.85, 0, 0.775, 0.85, 0.7, Z],
    [-X, 0.7, -1, X, 1.8, -0.9],
    [-X, 0.7, 0.9, X, 1.8, 1],
    [-0.65, 0.7, -Z, 0.65, 1.5, -0.775],
    [-0.65, 0.7, 0.775, 0.65, 1.5, Z],
    [0.75, 1, -0.7, X, 1.8, 0.7],
    [-X, 1, -0.7, -0.75, 1.8, 0.7],
    [-X, 1.5, -1.086, X, 1.9, 1.086],
    [-0.775, 1.9, -0.73, 0.775, h, 0.384],
  ];
  const r = rng(seed);
  const fine = level === 0;
  const grime = look.grime ?? 0.25;
  const paint = (k = 1) => tone(scale3(paintC, k * (1 + r.jitter(0.02))), grime);
  const base = tone(baseC, grime * 0.6, 1.1);
  const inside = scale3(mix3(paintC, darkC, 0.7), 0.8);
  const steel = hex('#8b9094');
  const port = g.port ?? 'glass';
  const guard = g.guard ?? 'ribs';
  // The hood: straight sides to the shoulders, then in to the flat top.
  const q = [-X, -1.086, X, 1.086];
  const hoodC = paint();
  if (fine) {
    const P = [cut(q, 1.5, 0.05), cut(q, 1.76, 0.05), cut(q, 1.9, 0.05, 0.13)];
    skin(m, P, hoodC, { wrap: true, seam: () => true, hard: [1] });
    sheet(m, P[2], [0, 1, 0], hoodC);
  } else {
    slab(m, [-X, -1.086, X, 1.086, 1.5], [-X, -1.086, X, 1.086, 1.76], hoodC, ['py']);
    slab(m, [-X, -1.086, X, 1.086, 1.76], [-0.8, -0.956, 0.8, 0.956, 1.9], hoodC);
  }
  sheet(m, [[-X + 0.05, 1.5, -1.03], [X - 0.05, 1.5, -1.03], [X - 0.05, 1.5, 1.03], [-X + 0.05, 1.5, 1.03]], [0, -1, 0], inside);
  slab(m, [-0.775, -0.73, 0.775, 0.384, 1.89], [-0.74, -0.695, 0.74, 0.35, h - (fine ? 0.004 : 0)], paint(0.82));
  for (const s of [-1, 1]) {
    const z = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
    const hidden = s > 0 ? 'nz' : 'pz';
    // The posts, the plinth, the wall between the posts.
    const [p0, p1] = z(0.7, 1.09);
    solid(m, [0.45, 0, p0, X - 0.02, 1.5, p1], paint(0.92), ['ny', 'py']);
    solid(m, [-X + 0.02, 0, p0, -0.65, 1.5, p1], paint(0.92), ['ny', 'py']);
    const [b0, b1] = z(0.775, Z);
    const [t0, t1] = z(0.775, Z - 0.03);
    slab(m, [-0.85, b0, 0.85, b1, 0], [-0.82, t0, 0.82, t1, 0.7], base);
    quadN(m, [-0.65, 0.7, s * 0.9], [0.45, 0.7, s * 0.9], [0.45, 1.5, s * 0.9], [-0.65, 1.5, s * 0.9], [0, 0, -s], inside);
    // The port's cast frame, its front edges cut.
    const zf = Z - (fine ? { glass: 0.057, door: 0.064, grille: 0.045 }[port] : 0.022);
    const [f0, f1] = z(0.98, zf);
    solid(m, [-0.65, 0.7, f0, 0.65, 1.5, f1], paint(1.04), ['ny', hidden, ...(fine ? [s > 0 ? 'pz' : 'nz'] : [])]);
    const face = faceZ(s * zf, s);
    if (!fine) {
      const pane = port === 'door' ? scale3(paintC, 0.7) : scale3(port === 'glass' ? hex(look.glass ?? '#16242c') : darkC, 1.2);
      if (port === 'glass') sheet(m, Array.from({ length: 8 }, (_, k) => face(Math.cos(((k + 0.5) / 8) * TAU) * 0.3, 1.1 + Math.sin(((k + 0.5) / 8) * TAU) * 0.3, 0.008)), [0, 0, s], pane);
      else patch(m, face, -0.5, 0.82, 0.5, 1.38, pane, 0.008);
      continue;
    }
    const ring = (i, o) => [[-0.65 + i, 0.7 + i], [0.65 - i, 0.7 + i], [0.65 - i, 1.5 - i], [-0.65 + i, 1.5 - i]].map(([u, v]) => face(u, v, o));
    const [a, b] = [ring(0, 0), ring(0.035, 0.022)];
    const edge = paint(1.08);
    for (let k = 0; k < 4; k++) quadN(m, a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k], [k === 1 ? 1 : k === 3 ? -1 : 0, k === 2 ? 1 : k === 0 ? -1 : 0, s * 1.5], edge);
    const plate = paint(1);
    quadN(m, ...b, [0, 0, s], plate);
    const f = faceZ(s * (zf + 0.022), s);
    const at = (x, y) => f(x, y, 0);
    if (port === 'glass') {
      // A porthole: a turned ring, the pane sunk in it with a still streak of light painted on, three dogs that hold it.
      const P = spun(m, at(0, 1.1), [0, 0, s], [[0.36, -0.002], [0.35, 0.02], [0.29, 0.022], [0.275, 0.004]], 14, round(steel, grime, 1), { hard: [1, 2] });
      const glass = scale3(hex(look.glass ?? '#16242c'), 1);
      sheet(m, P[3], [0, 0, s], glass);
      quadN(m, f(-0.17, 1.0, 0.007), f(-0.08, 0.95, 0.007), f(0.13, 1.21, 0.007), f(0.05, 1.27, 0.007), [0, 0, s], scale3(glass, 2.1));
      for (const t of [0.5, 2.6, 4.71]) { const [c, n] = [Math.cos(t), Math.sin(t)]; tube(m, [f(c * 0.43, 1.1 + n * 0.37, 0.006), f(c * 0.31, 1.1 + n * 0.31, 0.017)], [[0.026, 0.01], [0.018, 0.007]], 4, round(steel, grime, 0.8), { caps: true, up: [-n, c, 0] }); }
    } else if (port === 'grille') louvres(m, f, [-0.52, 0.82, 0.52, 1.38], 6, paint(0.95), { out: 0.02 });
    else {
      framed(m, f, [-0.5, 0.8, 0.5, 1.4], paint(1.04), { proud: 0.014, deep: 0.01, rail: 0.07 });
      for (const y of [0.9, 1.3]) spun(m, f(-0.5, y - 0.05, 0.012), [0, 1, 0], [[0.016, 0], [0.016, 0.1], [0, 0.1]], 6, round(steel, grime), { hard: [1] });
      tube(m, [f(0.42, 1.18, 0.012), f(0.42, 1.18, 0.02), f(0.42, 1.0, 0.02)], [0.03, 0.022, 0.014], 5, round(steel, grime), { caps: true });
      patch(m, f, -0.2, 1.06, 0.14, 1.14, scale3(hex(look.accent ?? '#c9a227'), 0.9), 0.007);
    }
  }
  // The covers over the open chamber: bowed sheets, ribbed, banded or plain.
  for (const s of [-1, 1]) {
    const xo = X - (guard === 'ribs' && fine ? 0.045 : 0.03);
    const cover = tone(mix3(paintC, darkC, 0.3), grime);
    const R0 = fine ? [[0.77, 1], [xo - 0.02, 1], [xo, 1.05], [xo, 1.5]] : [[0.77, 1], [xo, 1], [xo, 1.5]];
    for (let k = 0; k + 1 < R0.length; k++) { const [[xa, ya], [xb, yb]] = [R0[k], R0[k + 1]]; quadN(m, [s * xa, ya, -0.7], [s * xa, ya, 0.7], [s * xb, yb, 0.7], [s * xb, yb, -0.7], [s * (yb - ya + 0.001), -(xb - xa), 0], k ? cover : scale3(darkC, 1.5)); }
    quadN(m, [s * 0.77, 1, -0.7], [s * 0.77, 1, 0.7], [s * 0.77, 1.5, 0.7], [s * 0.77, 1.5, -0.7], [-s, 0, 0], inside);
    if (!fine) continue;
    const side = faceX(s * xo, s);
    if (guard === 'ribs') for (let k = 0; k < 3; k++) { const y = 1.1 + k * 0.14; const c = paint(1.05); const P = [[y - 0.035, 0], [y - 0.02, 0.043], [y + 0.02, 0.043], [y + 0.035, 0]]; for (let j = 0; j < 3; j++) quadN(m, side(-0.7, P[j][0], P[j][1]), side(0.7, P[j][0], P[j][1]), side(0.7, P[j + 1][0], P[j + 1][1]), side(-0.7, P[j + 1][0], P[j + 1][1]), [s * 1, j === 0 ? -0.6 : j === 2 ? 0.6 : 0, 0], c); }
    else if (guard === 'stripes') hazard(m, side, [-0.69, 1.07, 0.69, 1.2], 7, scale3(hex(look.accent ?? '#c9a227'), 0.92), scale3(darkC, 1.2));
    else framed(m, side, [-0.56, 1.1, 0.56, 1.44], paint(0.9), { proud: 0.012, deep: 0.009, rail: 0.05 });
  }
  if (fine) {
    // A round flue collar on the roof with its cover.
    spun(m, [0.1, 1.899, 0.66], [0, 1, 0], [[0.21, 0], [0.21, 0.02], [0.17, 0.025], [0.17, 0.07], [0.15, 0.09], [0, 0.095]], 12, round(mix3(paintC, darkC, 0.25), grime), { hard: [1, 2, 3] });
    louvres(m, (u, v, o) => [u, h - 0.004 + o, v], [-0.55, -0.55, 0.2, 0.2], 5, paint(0.8), { out: 0 });
  }
  return done(m, size, level);
}

// ---------------------------------------------------------------- the scanner gate

/**
 * A scanner gate, walked through along x: a cast foot each end, a tapered post on each, a beam across with sloped ends, a scanner head hanging each side
 * of the way through. Settings `g`: `strip` (`dots`, `bars` or `slot`: the sensor strip up each post), `sign` (`stripes`, `band` or `none`: on the beam).
 * `look`: `paint`, `foot`, `head`, `accent`, `dark`, `lens` (dark paint), `ink` (the still marks), `grime`.
 */
export function scannerMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const paintC = hex(look.paint);
  const footC = hex(look.foot ?? look.paint);
  const headC = hex(look.head ?? '#2a2d31');
  const darkC = hex(look.dark ?? DARK);
  const m = new Mesh();
  const span = (s, a, b) => (s > 0 ? [a, b] : [-b, -a]);
  if (level > 1) {
    for (const s of [-1, 1]) {
      const [[a, b], [c, e]] = [span(s, 1.25, Z), span(s, 1.4, 1.86)];
      slab(m, [-X, a, X, b, 0], [-0.4, c, 0.4, e, 0.8], scale3(footC, 0.85), ['py']);
      slab(m, [-0.4, c, 0.4, e, 0.8], [-0.36, c, 0.36, e, 2.6], scale3(paintC, 0.85), ['py']);
    }
    solid(m, [-0.46, 2.3, -1.885, 0.46, h, 1.885], (p, n) => scale3(n[1] > 0.5 ? headC : paintC, 0.95));
    return fill(m, size);
  }
  // Solid: the two feet, the two posts, the lintel, the two heads. Open: the way through, 2.4 m wide under the heads.
  m.boxes = [
    [-X, 0, -Z, X, 0.8, -1.212],
    [-X, 0, 1.212, X, 0.8, Z],
    [-0.354, 0.8, -1.89, 0.354, 2.7, -1.4],
    [-0.354, 0.8, 1.4, 0.354, 2.7, 1.89],
    [-0.4, 2.3, -1.89, 0.4, 2.9, 1.89],
    [-0.52, 2.2, -1.2, 0.52, h, -0.7],
    [-0.52, 2.2, 0.7, 0.52, h, 1.2],
  ];
  const r = rng(seed);
  const fine = level === 0;
  const grime = look.grime ?? 0.25;
  const paint = (k = 1) => tone(scale3(paintC, k * (1 + r.jitter(0.02))), grime);
  const foot = tone(footC, grime, 0.95);
  const head = tone(headC, grime * 0.5, 1.05);
  const [acc, dark] = [scale3(hex(look.accent ?? '#c9a227'), 0.92), scale3(darkC, 1.2)];
  const lens = scale3(hex(look.lens ?? '#0b1013'), 1.3);
  const ink = scale3(hex(look.ink ?? '#5a8a9a'), 0.75);
  // The beam: its ends slope in, its lower edges are cut.
  const beam = (z, k) => [[-0.36, 2.3], [0.36, 2.3], [0.4, 2.36], [0.4, 2.84], [0.34, 2.9], [-0.34, 2.9], [-0.4, 2.84], [-0.4, 2.36]].map(([x, y]) => [x * (1 - k * 0.12), y > 2.6 ? y - k * 0.13 : y, z]);
  const B = fine ? [beam(-1.89, 1), beam(-1.74, 0), beam(1.74, 0), beam(1.89, 1)] : null;
  if (fine) {
    skin(m, B.map((row) => [...row].reverse()), paint(0.95), { wrap: true, seam: () => true, hard: [1, 2] });
    for (const [P, s] of [[B[0], -1], [B[3], 1]]) sheet(m, P, [0, 0, s], paint(0.9));
  } else {
    solid(m, [-0.4, 2.3, -1.74, 0.4, 2.9, 1.74], paint(0.95), ['nz', 'pz']);
    for (const s of [-1, 1]) { const [a, b] = span(s, 1.74, 1.89); slab(m, [-0.4, a, 0.4, b, 2.3], s > 0 ? [-0.36, 1.74, 0.36, 1.8, 2.9] : [-0.36, -1.8, 0.36, -1.74, 2.9], paint(0.92), [s > 0 ? 'nz' : 'pz']); }
  }
  for (const s of [-1, 1]) {
    const [f0, f1] = span(s, 1.212, Z);
    const [p0, p1] = span(s, 1.4, 1.89);
    const [h0, h1] = span(s, 0.7, 1.2);
    if (!fine) {
      slab(m, [-X, f0, X, f1, 0], [-X + 0.03, f0, X - 0.03, f1, 0.66], foot, ['py']);
      slab(m, [-X + 0.03, f0, X - 0.03, f1, 0.66], [-X + 0.13, f0 + 0.08, X - 0.13, f1 - 0.08, 0.8], foot);
      slab(m, [-0.354, p0, 0.354, p1, 0.8], [-0.33, p0, 0.33, p1, 2.3], paint(), ['py']);
      slab(m, [-0.46, h0, 0.46, h1, 2.2], [-0.52, h0, 0.52, h1, 2.4], head, ['py']);
      slab(m, [-0.52, h0, 0.52, h1, 2.4], [-0.47, h0 + 0.05, 0.47, h1 - 0.05, h], head);
      sheet(m, [[-0.46, 2.2, h0], [0.46, 2.2, h0], [0.46, 2.2, h1], [-0.46, 2.2, h1]], [0, -1, 0], lens);
      continue;
    }
    // The foot: a kick plate, sides, a sloped shoulder; the post, its edges cut.
    const q = [-X, s > 0 ? f0 : f0 + 0.007, X, s > 0 ? f1 - 0.007 : f1];
    const F = [cut(q, 0, 0.07), cut(q, 0.66, 0.07), cut(q, 0.8, 0.07, 0.08)];
    skin(m, F, foot, { wrap: true, seam: () => true, hard: [1] });
    sheet(m, F[2], [0, 1, 0], foot);
    const P = [cut([-0.354, p0, 0.354, p1], 0.8, 0.06), cut([-0.354, p0, 0.354, p1], 2.31, 0.06, 0.03)];
    skin(m, P, paint(), { wrap: true, seam: () => true });
    hazard(m, faceZ(s * 1.212, -s), [-X + 0.08, 0.05, X - 0.08, 0.19], 5, acc, dark);
    framed(m, faceZ(s * (Z - 0.007), s), [-0.38, 0.16, 0.38, 0.58], foot, { proud: 0.001, deep: -0.006, rail: 0.04 });
    // The sensor strip in its frame up the post's inner face.
    box(m, [-0.13, 0.98, Math.min(s * 1.385, s * 1.42)], [0.13, 2.17, Math.max(s * 1.385, s * 1.42)], tone(mix3(paintC, darkC, 0.5), grime), [s > 0 ? 'pz' : 'nz']);
    const strip = faceZ(s * 1.385, -s);
    patch(m, strip, -0.095, 1.015, 0.095, 2.135, lens);
    const kind = g.strip ?? 'dots';
    if (kind === 'dots') for (let k = 0; k < 8; k++) patch(m, strip, -0.035, 1.08 + k * 0.13, 0.035, 1.14 + k * 0.13, ink, 0.005);
    else if (kind === 'bars') for (let k = 0; k < 4; k++) patch(m, strip, -0.06, 1.09 + k * 0.26, 0.06, 1.27 + k * 0.26, ink, 0.005);
    else patch(m, strip, -0.02, 1.08, 0.02, 2.07, ink, 0.005);
    // The head: a hull drawn in below and above, a lens under it, a screen each side.
    const hq = [-0.52, h0, 0.52, h1];
    const H = [cut(hq, 2.225, 0.06, 0.07), cut(hq, 2.36, 0.07), cut(hq, 2.86, 0.07), cut(hq, h, 0.07, 0.09)];
    skin(m, H, head, { wrap: true, seam: () => true, hard: [1, 2] });
    sheet(m, H[3], [0, 1, 0], head);
    sheet(m, H[0], [0, -1, 0], scale3(headC, 0.7));
    const L = spun(m, [0, 2.226, s * 0.95], [0, -1, 0], [[0.15, 0], [0.13, 0.024]], 8, round(hex('#8b9094'), 0.1, 0.7));
    sheet(m, L[1], [0, -1, 0], scale3(lens, 1.6));
    for (const e of [-1, 1]) {
      const f = faceX(e * 0.52, e);
      patch(m, f, h0 + 0.09, 2.42, h1 - 0.09, 2.82, lens);
      for (let k = 0; k < 3; k++) patch(m, f, h0 + 0.12, 2.5 + k * 0.1, lerp(h0 + 0.16, h1 - 0.12, r.range(0.3, 1)), 2.535 + k * 0.1, ink, 0.005);
    }
  }
  if (!fine) return done(m, size, level);
  const sign = g.sign ?? 'stripes';
  for (const e of [-1, 1]) {
    const f = faceX(e * 0.4, e);
    if (sign === 'stripes') hazard(m, f, [-0.62, 2.48, 0.62, 2.72], 5, acc, dark);
    else if (sign === 'band') patch(m, f, -0.62, 2.52, 0.62, 2.7, acc);
    else framed(m, f, [-0.6, 2.42, 0.6, 2.78], paint(0.9), { proud: 0.01, deep: 0.007, rail: 0.04 });
  }
  return done(m, size, level);
}

// ---------------------------------------------------------------- the piston

/** The thickest rod of a piston's looks (m). */
const ROD = 0.6;

/**
 * A hydraulic piston standing on end: a barrel between two flanges, held by tie rods or by hoops, a gland, a bright rod, a head as wide as the flanges.
 * Settings `g`: `rod` (its radius, m), `bolts` (round each flange), `head` (`plate`: tie rods and a flat head, `cap`: hoops and a head with a sloped
 * edge). `look`: `paint`, `flange`, `rod`, `head`, `band` (round the head's foot), `bolt`, `grime`.
 */
export function pistonMesh(seed, size, g, look, level) {
  const [w, h] = size;
  const R = w / 2;
  const paintC = hex(look.paint);
  const headC = hex(look.head ?? look.paint);
  const m = new Mesh();
  const grime = look.grime ?? 0.25;
  const rr = g.rod ?? 0.6;
  const cap = (g.head ?? 'plate') === 'cap';
  const o = [0, 0, 0];
  const up = [0, 1, 0];
  if (level > 1) {
    const rows = [[1, 0], [1, 1.36], [rr, 1.36], [rr, 1.7], [R, 1.7], [cap ? R - 0.14 : R, h]];
    const P = spun(m, o, up, rows, 8, (p, n, row) => (row < 1 ? round(paintC, grime) : row === 2 ? round(hex(look.rod ?? '#c4c8cc'), 0, 0.9) : round(headC, grime))(p, n), { hard: [1, 2, 3, 4], phase: TAU / 16 });
    sheet(m, P[5], up, scale3(headC, 1));
    return fill(m, size);
  }
  // Solid: the cylinder, the rod and the head, round as they are drawn (boxes.mjs). Open: the groove round the rod (as thick as the thickest look's: a
  // family has one collision).
  m.boxes = [...around(R, 0, 1.4, 16), ...around(ROD, 1.4, 1.7, 16), ...around(R, 1.7, h, 16)];
  const r = rng(seed);
  const fine = level === 0;
  const S = fine ? 16 : 8;
  const body = round(scale3(paintC, 1 + r.jitter(0.02)), grime);
  const flange = round(hex(look.flange ?? look.paint), grime, 0.92);
  const rod = round(hex(look.rod ?? '#c4c8cc'), 0, 1.05);
  const head = round(headC, grime * 0.6);
  const band = round(hex(look.band ?? look.head ?? look.paint), grime * 0.6);
  const steel = round(hex(look.bolt ?? '#8b9094'), grime);
  const k = cap ? 0.12 : 0.02;
  // (Each row of the turned outline: radius, height, the paint of the strip above it.)
  const barrel = cap ? [[0.98, 0.17, body], [0.98, 0.4, flange], [1.03, 0.44, flange], [1.03, 0.51, flange], [0.98, 0.55, body], [0.98, 0.76, flange], [1.03, 0.8, flange], [1.03, 0.87, flange], [0.98, 0.91, body], [0.98, 1.1, flange]] : [[0.93, 0.17, body], [0.93, 1.1, flange]];
  const T = fine
    ? [[R - 0.012, 0, flange], [R, 0.14, flange], [R - 0.02, 0.165, flange], ...barrel, [R - 0.02, 1.1, flange], [R, 1.12, flange], [R, 1.29, flange], [R - 0.02, 1.31, flange], [rr + 0.2, 1.32, flange], [rr + 0.14, 1.4, flange], [rr, 1.4, rod], [rr, 1.705, head], [R, 1.705, band], [R, 1.86, head], [R, h - k, head], [R - k, h, head]]
    : [[R, 0, flange], [R, 0.16, flange], [0.97, 0.16, body], [0.97, 1.1, flange], [R, 1.1, flange], [R, 1.31, flange], [rr + 0.1, 1.38, flange], [rr, 1.38, rod], [rr, 1.7, head], [R, 1.7, head], [R, h - k, head], ...(cap ? [[R - k, h, head]] : [])];
  const P = spun(m, o, up, T.map(([a, y]) => [a, y]), S, (p, n, row) => T[Math.min(row, T.length - 2)][2](p, n), { hard: T.map((_, i) => i) });
  sheet(m, P[P.length - 1], up, scale3(headC, 1.05));
  if (!fine) return done(m, size, level);
  const nb = Math.max(4, g.bolts ?? 8);
  nuts(m, [0, 1.31, 0], up, 0.98, nb, steel, { r: 0.05, t: 0.05 });
  if (!cap) for (let i = 0; i < nb; i++) { const a = ((i + 0.5) / nb) * TAU; const [x, z] = [Math.cos(a) * 1.02, Math.sin(a) * 1.02]; tube(m, [[x, 0.16, z], [x, 1.11, z]], 0.042, 6, steel); }
  // Two ports and the hose between them up the back (−z).
  for (const y of [0.32, 0.98]) spun(m, [0, y, -0.9], [0, 0, -1], [[0.07, 0], [0.07, 0.13], [0.045, 0.14], [0, 0.145]], 6, steel, { hard: [1] });
  tube(m, [[0, 0.32, -1.02], [0, 0.36, -1.065], [0, 0.94, -1.065], [0, 0.98, -1.02]], 0.03, 5, round(hex(DARK), 0, 1.8), { up: [1, 0, 0] });
  // A ring in the head's top to lift it by.
  spun(m, [0, h - 0.004, 0], up, [[0.3, 0], [0.28, 0.003], [0.25, 0.003]], 10, scale3Of(headC, 0.7));
  return done(m, size, level);
}

// ---------------------------------------------------------------- the lever panel

/**
 * A floor panel with two levers: a cast base with a tread plate, a pedestal, two round quadrants side by side (along z), a turned grip on each lever.
 * Settings `g`: `a`, `b` (how far each grip leans along x, m, within ±0.1), `edge` (`stripes` or `plain`: the plate's border). `look`: `plate`, `paint`
 * (the pedestal), `housing`, `lever`, `grip_a`, `grip_b`, `accent`, `grime`.
 */
export function leverMesh(seed, size, g, look, level) {
  const [w, h] = size;
  const X = w / 2;
  const plateC = hex(look.plate ?? '#3a3d42');
  const paintC = hex(look.paint);
  const housingC = hex(look.housing ?? look.paint);
  const m = new Mesh();
  if (level > 1) {
    slab(m, [-X, -X, X, X, 0], [-X + 0.05, -X + 0.05, X - 0.05, X - 0.05, 0.4], scale3(plateC, 0.95));
    slab(m, [-0.43, -0.48, 0.43, 0.48, 0.4], [-0.12, -0.42, 0.12, 0.42, 0.78], scale3(paintC, 0.85));
    slab(m, [-0.03, -0.27, 0.03, 0.27, 0.78], [-0.03, -0.27, 0.03, 0.27, h], scale3(hex(look.lever ?? '#8b9094'), 0.8));
    return fill(m, size);
  }
  // Solid: the floor plate, the pedestal, the housings, the levers (one block for the pair, as it was).
  m.boxes = [
    [-X, 0, -X, X, 0.4, X],
    [-0.43, 0.4, -0.48, 0.43, 0.6, 0.48],
    [-0.16, 0.6, -0.48, 0.16, 0.8, 0.48],
    [-0.16, 0.8, -0.4, 0.16, h, 0.4],
  ];
  const r = rng(seed);
  const fine = level === 0;
  const grime = look.grime ?? 0.25;
  const plate = tone(scale3(plateC, 1 + r.jitter(0.02)), grime);
  const steel = round(hex(look.lever ?? '#8b9094'), grime * 0.4);
  const paint = tone(paintC, grime * 0.7);
  if (fine) cast(m, [-X, 0, -X, X, 0.394, X], 0.09, plate, { r: 0.035 });
  else slab(m, [-X, -X, X, X, 0], [-X + 0.03, -X + 0.03, X - 0.03, X - 0.03, 0.394], plate);
  slab(m, [-0.43, -0.48, 0.43, 0.48, 0.39], [-0.41, -0.46, 0.41, 0.46, 0.53], paint, ['py']);
  slab(m, [-0.41, -0.46, 0.41, 0.46, 0.53], [-0.2, -0.45, 0.2, 0.45, 0.605], paint);
  const lean = [g.a ?? 0.08, g.b ?? -0.08].map((v) => Math.max(-0.1, Math.min(0.1, v)));
  [-1, 1].forEach((s, k) => {
    // The quadrant: a drum on its side, a slot over its top where the lever swings, a scale beside it.
    const zc = s * 0.24;
    const N = fine ? 10 : 6;
    const D = spun(m, [0, 0.62, zc - 0.17], [0, 0, 1], [[0.17, 0], [0.17, 0.34]], N, round(housingC, grime * 0.5));
    sheet(m, D[0], [0, 0, -1], tone(housingC, grime, 0.95));
    sheet(m, D[D.length - 1], [0, 0, 1], tone(housingC, grime, 0.95));
    const x = lean[k];
    const [a, b] = [[0, 0.7, zc], [x, h - 0.12, zc]];
    tube(m, [a, b], fine ? [0.028, 0.02] : 0.025, fine ? 6 : 4, steel);
    const grip = round(hex(look[k ? 'grip_b' : 'grip_a'] ?? '#a8261e'), 0, 1.05);
    const dir = [b[0] - a[0], b[1] - a[1], 0];
    const top = h - 0.15 + 0.15 * Math.hypot(dir[0], dir[1]) / dir[1];
    spun(m, [x, h - 0.15, zc], dir, fine ? [[0.021, 0], [0.042, 0.02], [0.034, 0.055], [0.047, 0.105], [0.034, 0.14], [0, top - h + 0.15]] : [[0.02, 0], [0.045, 0.05], [0.035, 0.13], [0, top - h + 0.15]], fine ? 6 : 5, grip);
    if (!fine) return;
    nut(m, [0, 0.62, zc + s * 0.168], [0, 0, s], 0.035, 0.014, steel);
    // (The slot follows the drum's top in three flats.)
    const arc = (t, z, o = 0.004) => [Math.sin(t) * (0.17 + o), 0.62 + Math.cos(t) * (0.17 + o), z];
    for (let j = 0; j < 3; j++) { const [t0, t1] = [-0.75 + j * 0.5, -0.25 + j * 0.5]; quadN(m, arc(t0, zc - 0.036), arc(t1, zc - 0.036), arc(t1, zc + 0.036), arc(t0, zc + 0.036), [Math.sin((t0 + t1) / 2), Math.cos((t0 + t1) / 2), 0], scale3(hex(DARK), 1)); }
    for (const t of [-0.7, -0.35, 0, 0.35, 0.7]) quadN(m, arc(t - 0.03, zc + 0.06), arc(t + 0.03, zc + 0.06), arc(t + 0.03, zc + 0.1), arc(t - 0.03, zc + 0.1), [Math.sin(t), Math.cos(t), 0], scale3(hex('#cdc9bc'), 0.9));
    dial(m, [0.42, 0.468, zc], [1, 0, 0], 0.05, hex('#8b9094'), { sides: 8, needle: 0.5 + k });
    button(m, [-0.42, 0.468, zc], [-1, 0, 0], 0.028, lampC(k + seed), hex('#8b9094'));
  });
  if (!fine) return done(m, size, level);
  // The tread plate and its border.
  const y = faceY(0.394);
  const e1 = X - 0.05;
  const e0 = e1 - 0.09;
  const [acc, dark] = [scale3(hex(look.accent ?? '#c9a227'), 0.92), scale3(hex(DARK), 1.2)];
  const strips = [[-e1 + 0.06, -e1, e1 - 0.06, -e0], [-e1 + 0.06, e0, e1 - 0.06, e1]];
  const turned = (u, v, o) => [v, 0.394 + o, u];
  for (const s of strips) for (const [f, b] of [[y, s], [turned, [s[0] + 0.03, s[1], s[2] - 0.03, s[3]]]]) if ((g.edge ?? 'stripes') === 'stripes') hazard(m, f, b, 5, acc, dark, f === y ? 0.002 : 0.0045); else patch(m, f, ...b, acc, f === y ? 0.002 : 0.004);
  const tread = scale3(plateC, 1.25);
  for (let k = 0; k < 6; k++) for (const s of [-1, 1]) { const x = lerp(-0.6, 0.6, k / 5); const z = s * (0.56 + (k % 2) * 0.07); const a = (k % 2 ? 1 : -1) * 0.7; const [c, n] = [Math.cos(a) * 0.05, Math.sin(a) * 0.05]; quadN(m, [x - c - n * 0.3, 0.398, z - n + c * 0.3], [x + c - n * 0.3, 0.398, z + n + c * 0.3], [x + c + n * 0.3, 0.398, z + n - c * 0.3], [x - c + n * 0.3, 0.398, z - n - c * 0.3], [0, 1, 0], tread); }
  return done(m, size, level);
}

// ---------------------------------------------------------------- the control console

/**
 * A control console facing −z: a cabinet on two skids, a bank of screens under a brow, sloped cheeks at its ends, a shelf of buttons, a desk that slopes
 * to the operator. Settings `g`: `screens` (1–4), `desk` (`keys` or `sliders`). `look`: `paint`, `desk`, `dark`, `ink` (the first screen's), `grime`.
 */
export function consoleMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const paintC = hex(look.paint);
  const deskC = hex(look.desk ?? look.paint);
  const darkC = hex(look.dark ?? '#1e2124');
  const m = new Mesh();
  if (level > 1) {
    slab(m, [-X, -0.24, X, 0.25, 0.42], [-X, -0.02, X, 0.25, h], (p, n) => scale3(n[2] < -0.5 ? mix3(darkC, paintC, 0.35) : paintC, 0.88));
    slab(m, [-0.6, -Z, 0.6, -0.2, 0.4], [-0.6, -Z, 0.6, -0.2, 0.64], scale3(deskC, 0.9), ['pz']);
    slab(m, [-0.8, -0.05, 0.8, Z, 0], [-0.8, -0.05, 0.8, Z, 1.45], scale3(paintC, 0.88), ['nz']);
    return fill(m, size);
  }
  // Solid: the two skids, the two cabinets behind the bank, the keyboard desk, the bank of screens, the button
  // shelf, the bank's two wings. Open: under the desk and the shelf, between the cabinets, round the skids.
  m.boxes = [
    [0.484, 0, -0.256, 0.726, 0.3, 0.47],
    [-0.726, 0, -0.256, -0.484, 0.3, 0.47],
    [0.4, 0.3, -0.05, 0.8, 1.5, 0.53],
    [-0.8, 0.3, -0.05, -0.4, 1.5, 0.53],
    [-0.6, 0.4, -0.53, 0.6, 0.7, 0.15],
    [-0.968, 0.4, -0.05, 0.968, h, 0.25],
    [-0.968, 0.5, -0.25, 0.968, 0.7, 0.15],
    [0.8, 0.7, -0.17, 0.968, 1.3, 0.15],
    [-0.968, 0.7, -0.17, -0.8, 1.3, 0.15],
  ];
  const r = rng(seed);
  const fine = level === 0;
  const grime = look.grime ?? 0.25;
  // (Its own light and shade: the operator's side is −z.)
  const face = (c, k = 1) => (p, n = [0, 0, 0]) => scale3(c, k * (n[1] > 0.4 ? 1.1 : n[1] < -0.5 ? 0.6 : Math.abs(n[0]) > 0.6 ? 0.9 : 1) * (1 - grime * 0.25 * Math.max(0, 1 - p[1])));
  const paint = (k = 1) => face(scale3(paintC, k * (1 + r.jitter(0.02))));
  const dark = (k = 1) => face(scale3(darkC, k));
  const desk = face(deskC);
  const metal = hex('#8b9094');
  for (const s of [-1, 1]) {
    const x = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
    const [[k0, k1], [c0, c1], [w0, w1]] = [x(0.484, 0.726), x(0.4, 0.8), x(0.8, X)];
    // A skid that spreads to the floor, the cabinet on it, a cheek at the end of the bank.
    slab(m, [k0, -0.256, k1, 0.47, 0], [k0 + 0.03, -0.22, k1 - 0.03, 0.44, 0.31], dark(1.25), ['py']);
    if (fine) cast(m, [c0, 0.3, 0.1, c1, 1.5, Z - 0.007], 0.035, paint(0.92), { r: 0.05 }); else slab(m, [c0, 0.1, c1, Z, 0.3], [c0, 0.1, c1, Z - 0.03, 1.5], paint(0.92), ['nz']);
    quadN(m, [c0, 0.3, 0.1], [c1, 0.3, 0.1], [c1, 0.3, Z], [c0, 0.3, Z], [0, -1, 0], scale3(darkC, 0.8));
    slab(m, [w0 + (s < 0 ? 0.002 : 0), -0.17, w1 - (s > 0 ? 0.002 : 0), 0, 0.68], [w0 + (s < 0 ? 0.002 : 0), -0.09, w1 - (s > 0 ? 0.002 : 0), 0, 1.3], dark(1.7), ['pz']);
    if (!fine) continue;
    louvres(m, faceX(s * 0.8, s), [0.28, 0.95, 0.47, 1.35], 5, paint(0.95));
    fielded(m, faceZ(Z - 0.007, 1), [c0 + 0.05, 0.42, c1 - 0.05, 1.36], paint(0.98), { proud: 0.001, rise: 0.006, rim: 0.03 });
    // Lamps and a dial up the cheek.
    const lean = (v) => -0.17 + (0.08 * (v - 0.68)) / 0.62;
    const at = (v) => [s * 0.884, v, lean(v) - 0.001];
    dial(m, at(1.17), [0, 0.13, -1], 0.056, metal, { sides: 8, needle: 0.4 + (s > 0 ? 1.4 : 0) });
    for (let k = 0; k < 3; k++) button(m, at(0.8 + k * 0.1), [0, 0.13, -1], 0.024, lampC(k + (s > 0 ? 0 : 2)), metal);
  }
  // The bank: its screens lean back under a brow.
  const [zt, zb] = [0.02, -0.04];
  const wall = (u, v, o) => { const t = (v - 0.7) / 0.82; return [u, v - o * 0.07, lerp(zb, zt, t) - o]; };
  const bank = paint();
  quadN(m, wall(-X, 0.7, 0), wall(X, 0.7, 0), wall(X, 1.52, 0), wall(-X, 1.52, 0), [0, 0.07, -1], bank);
  for (const s of [-1, 1]) sheet(m, [[s * X, 0.4, -0.04], [s * X, 0.7, -0.04], [s * X, 1.52, 0.02], [s * X, h - 0.03, 0.02], [s * X, h - 0.03, 0.25], [s * X, 0.4, 0.25]], [s, 0, 0], bank);
  quadN(m, [-X, 0.4, 0.25], [X, 0.4, 0.25], [X, h - 0.03, 0.25], [-X, h - 0.03, 0.25], [0, 0, 1], paint(0.95));
  quadN(m, [-X, 0.4, -0.04], [X, 0.4, -0.04], [X, 0.4, 0.25], [-X, 0.4, 0.25], [0, -1, 0], scale3(darkC, 0.8));
  slab(m, [-X, -0.05, X, 0.25, 1.52], [-X + 0.02, -0.03, X - 0.02, 0.22, h], paint(1.05));
  quadN(m, [-X, 1.52, -0.05], [X, 1.52, -0.05], [X, 1.52, 0.03], [-X, 1.52, 0.03], [0, -1, 0], scale3(darkC, 0.9));
  // The screens: a bezel, dark paint, a few still shapes each (bars, a stepped trace, a grid of dots).
  const n = Math.max(1, g.screens ?? 3);
  const main = hex(look.ink ?? INKS[0]);
  const glass = scale3(hex('#0e1418'), 1);
  for (let i = 0; i < n; i++) {
    const [x0, x1] = [lerp(-0.78, 0.78, i / n) + 0.015, lerp(-0.78, 0.78, (i + 1) / n) - 0.015];
    const [y0, y1] = [0.8, 1.48];
    if (!fine) { patch(m, wall, x0, y0, x1, y1, scale3(darkC, 0.9), 0.006); patch(m, wall, x0 + 0.035, y0 + 0.035, x1 - 0.035, y1 - 0.035, glass, 0.012); continue; }
    fielded(m, wall, [x0, y0, x1, y1], dark(1.3), { proud: 0.004, rise: 0.016, rim: 0.02 });
    const [a, b, c, e] = [x0 + 0.05, x1 - 0.05, y0 + 0.06, y1 - 0.05];
    patch(m, wall, a - 0.015, c - 0.015, b + 0.015, e + 0.015, glass, 0.022);
    const q = rng(seed * 31 + i * 7);
    const ink = (k) => scale3(k ? hex(INKS[q.int(1, INKS.length - 1)]) : main, 0.75);
    const on = (u0, v0, u1, v1, col) => patch(m, wall, u0, v0, u1, v1, col, 0.025);
    const kind = (i + seed) % 3;
    if (kind === 0) for (let k = 0; k < 5; k++) on(lerp(a, b, k / 5) + 0.012, c + 0.02, lerp(a, b, (k + 1) / 5) - 0.012, lerp(c + 0.02, e, q.range(0.2, 0.9)), ink(k === 3));
    else if (kind === 1) {
      const Y = Array.from({ length: 7 }, () => lerp(c, e, q.range(0.2, 0.85)));
      for (let k = 0; k < 6; k++) { const [u0, u1] = [lerp(a, b, k / 6), lerp(a, b, (k + 1) / 6)]; quadN(m, wall(u0, Y[k], 0.025), wall(u1, Y[k + 1], 0.025), wall(u1, Y[k + 1] + 0.014, 0.025), wall(u0, Y[k] + 0.014, 0.025), [0, 0.07, -1], ink(0)); }
      on(a, c + 0.01, b, c + 0.018, ink(1));
    } else for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) on(lerp(a, b, (k + 0.3) / 3), lerp(c, e, (j + 0.3) / 3), lerp(a, b, (k + 0.7) / 3), lerp(c, e, (j + 0.7) / 3), ink((k + j) % 3 === 0));
  }
  // The shelf along the bank's foot, a rounded nose on it; buttons and two rotary knobs.
  const nose = [[-0.05, 0.5], [-0.22, 0.5], [-0.25, 0.53], [-0.25, 0.655], [-0.225, 0.69], [-0.04, 0.7]];
  const prof = fine ? nose : [nose[0], [-0.25, 0.5], [-0.25, 0.68], nose[5]];
  /** A profile [[z, y] …] run out along x, from its foot round its front to its top. */
  const across = (P, x0, x1, c) => { for (let k = 0; k + 1 < P.length; k++) { const [[za, ya], [zz, yy]] = [P[k], P[k + 1]]; quadN(m, [x0, ya, za], [x1, ya, za], [x1, yy, zz], [x0, yy, zz], [0, zz - za, -(yy - ya)], c); } };
  across(prof, -X, X, desk);
  for (const s of [-1, 1]) sheet(m, prof.map(([z, y]) => [s * X, y, z]), [s, 0, 0], desk);
  if (fine) {
    for (let k = 0; k < 12; k++) { const x = lerp(-0.9, 0.9, (k + 0.5) / 12); if (k === 2 || k === 9) spun(m, [x, 0.694, -0.14], [0, 1, 0], [[0.034, 0], [0.028, 0.03], [0, 0.03]], 7, () => scale3(metal, 0.8), { hard: [1] }); else slab(m, [x - 0.03, -0.17, x + 0.03, -0.11, 0.69], [x - 0.023, -0.162, x + 0.023, -0.118, 0.714], lampC(r.int(0, 3))); }
  }
  // The desk: it slopes to a rounded front edge.
  const zd = -Z;
  const D = fine ? [[-0.05, 0.4], [zd + 0.05, 0.42], [zd, 0.47], [zd, 0.55], [zd + 0.03, 0.585], [-0.25, 0.655]] : [[-0.05, 0.4], [zd, 0.42], [zd, 0.575], [-0.25, 0.655]];
  across(D, -0.6, 0.6, desk);
  for (const s of [-1, 1]) sheet(m, [...D, [-0.05, 0.655]].map(([z, y]) => [s * 0.6, y, z]), [s, 0, 0], desk);
  const slope = (u, v, o) => [u, lerp(0.585, 0.655, v) + o, lerp(zd + 0.03, -0.25, v) - o * 0.28];
  const put = (u0, v0, u1, v1, c, o) => quadN(m, slope(u0, v0, o), slope(u1, v0, o), slope(u1, v1, o), slope(u0, v1, o), [0, 1, -0.28], c);
  const raised = (u0, v0, u1, v1, c, o, t) => { put(u0, v0, u1, v1, c, o + t); quadN(m, slope(u0, v0, o), slope(u1, v0, o), slope(u1, v0, o + t), slope(u0, v0, o + t), [0, 0, -1], scale3(c, 0.7)); for (const [u, s] of [[u0, -1], [u1, 1]]) quadN(m, slope(u, v0, o), slope(u, v1, o), slope(u, v1, o + t), slope(u, v0, o + t), [s, 0, 0], scale3(c, 0.7)); };
  if ((g.desk ?? 'keys') === 'sliders') {
    raised(-0.5, 0.12, 0.5, 0.88, scale3(darkC, 1.4), 0, 0.008);
    if (fine) for (let k = 0; k < 7; k++) { const x = lerp(-0.42, 0.42, k / 6); put(x - 0.007, 0.2, x + 0.007, 0.8, scale3(hex('#050607'), 1), 0.0105); const t = r.range(0.25, 0.65); raised(x - 0.026, t, x + 0.026, t + 0.12, scale3(hex('#b9bdc0'), 0.9), 0.01, 0.016); }
  } else {
    raised(-0.34, 0.14, 0.34, 0.86, scale3(darkC, 1.3), 0, 0.012);
    if (fine) {
      for (let k = 0; k < 4; k++) put(-0.31 + (k % 2) * 0.012, 0.2 + k * 0.155, 0.31 - (k % 2) * 0.012, 0.2 + k * 0.155 + 0.115, scale3(hex('#9a9ea2'), 0.85), 0.0145);
      for (let k = 1; k < 9; k++) put(-0.31 + k * 0.069 - 0.004, 0.18, -0.31 + k * 0.069 + 0.004, 0.8, scale3(darkC, 1.1), 0.017);
      for (let k = 0; k < 3; k++) raised(0.42, 0.2 + k * 0.22, 0.52, 0.2 + k * 0.22 + 0.14, lampC(k), 0, 0.012);
      raised(-0.54, 0.3, -0.42, 0.75, scale3(darkC, 1.6), 0, 0.014);
    }
  }
  return done(m, size, level);
}

// ---------------------------------------------------------------- the hoppers

/** What closes a hopper's bin a little below its rim, `half` to each side (or its radius): a heap of ore, a lid with a hatch, a grate. */
function binTop(m, r, top, y, half, look, S) {
  const oreC = hex(look.load ?? '#5a4a3c');
  const lidC = hex(look.lid ?? look.paint);
  const trim = hex(look.trim ?? '#8b9094');
  const rim = (k, yy) => (S === 4 ? cut([-half * k, -half * k, half * k, half * k], yy, half * k * 0.3) : Array.from({ length: S }, (_, i) => [Math.cos((i / S) * TAU) * half * k, yy, Math.sin((i / S) * TAU) * half * k]));
  const square = [[-half, y, -half], [half, y, -half], [half, y, half], [-half, y, half]];
  const floor = (c) => sheet(m, S === 4 ? square : rim(1, y), [0, 1, 0], c);
  if (top === 'ore') {
    // A heap that slumps to the walls, uneven, a few lumps on it.
    const jog = (P, a) => P.map(([x, yy, z]) => [x * (1 + r.jitter(a)), yy + r.jitter(a * 0.5), z * (1 + r.jitter(a))]);
    const c = (p, n) => scale3(oreC, 0.72 + 0.4 * n[1] + 0.12 * Math.sin(p[0] * 9) * Math.sin(p[2] * 11));
    if (S === 4) floor(scale3(oreC, 0.8));
    const P = [rim(S === 4 ? 0.99 : 1, y), jog(rim(0.62, y + 0.1), 0.1), jog(rim(0.28, y + 0.155), 0.12)];
    // (`rim` runs round one way for a square, the other is the same way: both outward as the rows go up.)
    skin(m, P, c, { wrap: true });
    sheet(m, P[2], [0, 1, 0], c);
    for (let k = 0; k < 5; k++) { const a = r.range(0, TAU); const q = half * r.range(0.25, 0.7); const s = r.range(0.06, 0.12); spun(m, [Math.cos(a) * q, y + 0.12 * (1 - q / half) + 0.03, Math.sin(a) * q], [r.jitter(0.3), 1, r.jitter(0.3)], [[s, 0], [s * 0.8, s * 0.6], [0, s * 0.8]], 5, scale3Of(oreC, r.range(0.8, 1.25))); }
    return;
  }
  if (top === 'grate') {
    floor(scale3(hex(DARK), 0.9));
    const c = tone(trim, 0.1, 0.9);
    const reach = (t) => (S === 4 ? half - 0.01 : Math.sqrt((half - 0.01) ** 2 - t * t));
    for (let k = 0; k < 6; k++) { const t = lerp(-half * 0.8, half * 0.8, k / 5); const e = reach(Math.abs(t) + 0.02); box(m, [t - 0.02, y + 0.004, -e], [t + 0.02, y + 0.07, e], c, ['ny', 'nz', 'pz']); }
    for (const t of [-half * 0.4, half * 0.4]) { const e = reach(Math.abs(t) + 0.02); box(m, [-e, y + 0.006, t - 0.018], [e, y + 0.055, t + 0.018], scale3(trim, 0.7), ['ny', 'nx', 'px']); }
    return;
  }
  // A lid: a hatch on hinges with a bar across it.
  floor(tone(lidC, 0.2, 0.95));
  const a = half * 0.42;
  slab(m, [-a, -a, a, a, y], [-a + 0.03, -a + 0.03, a - 0.03, a - 0.03, y + 0.04], tone(lidC, 0.2, 0.8));
  tube(m, [[-0.2, y + 0.035, a * 0.4], [-0.17, y + 0.05, a * 0.4], [0.17, y + 0.05, a * 0.4], [0.2, y + 0.035, a * 0.4]], 0.016, 5, round(trim, 0));
  for (const x of [-a * 0.6, a * 0.6]) spun(m, [x - 0.07, y + 0.03, -a], [1, 0, 0], [[0, 0], [0.022, 0], [0.022, 0.14], [0, 0.14]], 6, round(trim, 0, 0.8), { hard: [1, 2] });
}

/**
 * A round hopper: a cast plinth, a cone widening up from its throat, a hooped drum to the rim. Settings `g`: `hoops` (2–4 round the drum), `seams` (upright
 * ribs between them), `top` (`ore`, `lid` or `grate`). `look`: `paint`, `hoop`, `base`, `load` (the ore), `lid`, `trim`, `grime`.
 */
export function hopperMesh(seed, size, g, look, level) {
  const [w, h] = size;
  const R = w / 2;
  const paintC = hex(look.paint);
  const baseC = hex(look.base ?? '#2a2d31');
  const grime = look.grime ?? 0.25;
  const top = g.top ?? 'ore';
  const m = new Mesh();
  const up = [0, 1, 0];
  const lidC = top === 'ore' ? hex(look.load ?? '#5a4a3c') : top === 'grate' ? scale3(hex(DARK), 1.2) : hex(look.lid ?? look.paint);
  if (level > 1) {
    slab(m, [-1, -1, 1, 1, 0], [-0.97, -0.97, 0.97, 0.97, 0.8], scale3(baseC, 1.05));
    const P = spun(m, [0, 0, 0], up, [[1.25, 0.8], [R, 1.3], [R, h]], 8, round(paintC, grime, 0.95), { hard: [1], phase: TAU / 16 });
    sheet(m, P[2], up, lidC);
    return fill(m, size);
  }
  // Solid: the plinth, the cone in two steps, the drum, loaded or lidded to its rim: round as they are drawn (boxes.mjs).
  m.boxes = [[-1, 0, -1, 1, 0.8, 1], ...around(1.41, 0.8, 1.05, 16), ...around(R - 0.06, 1.05, 1.3, 16), ...around(R, 1.3, h, 16)];
  const r = rng(seed);
  const fine = level === 0;
  const S = fine ? 20 : 10;
  const [Rb, Ri] = [R - 0.06, R - 0.1];
  const dep = top === 'ore' ? 0.2 : top === 'lid' ? 0.06 : 0.12;
  const base = tone(baseC, grime * 0.6, 1.1);
  const body = round(scale3(paintC, 1 + r.jitter(0.02)), grime);
  const hoop = round(hex(look.hoop ?? look.paint), grime, 0.9);
  if (!fine) {
    slab(m, [-1, -1, 1, 1, 0], [-0.97, -0.97, 0.97, 0.97, 0.8], base);
    const P = spun(m, [0, 0, 0], up, [[1.2, 0.8], [R, 1.3], [R, h]], S, body, { hard: [1] });
    sheet(m, P[2], up, lidC);
    return fill(m, size);
  }
  const F = [cut([-1, -1, 1, 1], 0, 0.1), cut([-1, -1, 1, 1], 0.14, 0.1), cut([-1, -1, 1, 1], 0.17, 0.1, 0.03), cut([-1, -1, 1, 1], 0.76, 0.1, 0.03), cut([-1, -1, 1, 1], 0.8, 0.1, 0.07)];
  skin(m, F, base, { wrap: true, seam: () => true, hard: [1, 2, 3] });
  sheet(m, F[4], up, base);
  // One turned outline: the throat's flange, the cone, the drum with its hoops (each a rolled band), the rim, the wall inside it.
  const n = Math.max(2, Math.min(4, g.hoops ?? 3));
  const T = [[1.2, 0.79, hoop], [1.24, 0.8, hoop], [1.24, 0.86, hoop], [1.2, 0.88, body], [Rb, 1.3, body]];
  for (let k = 0; k < n; k++) {
    const last = k === n - 1;
    const y = last ? h - 0.16 : lerp(1.42, h - 0.16, k / (n - 1));
    if (last) T.push([Rb, y, hoop], [R, y + 0.03, hoop], [R, h - 0.02, hoop], [R - 0.02, h, hoop], [Ri, h, 'in'], [Ri, h - dep, 'in']);
    else T.push([Rb, y, hoop], [R - 0.01, y + 0.03, hoop], [R - 0.01, y + 0.11, hoop], [Rb, y + 0.14, body]);
  }
  spun(m, [0, 0, 0], up, T.map(([a, y]) => [a, y]), S, (p, q, row) => { const c = T[Math.min(row, T.length - 2)][2]; return c === 'in' ? scale3(paintC, 0.35) : c(p, q); }, { hard: T.map((_, i) => i).filter((i) => i !== 4) });
  binTop(m, r, top, h - dep, Ri, look, S);
  // Upright ribs on the drum between the cone and the top hoop, a gusset under each down the cone.
  const ns = Math.max(0, g.seams ?? 4);
  for (let k = 0; k < ns; k++) {
    const a = ((k + 0.5) / ns) * TAU;
    const at = (q, y, e) => [Math.cos(a) * q - Math.sin(a) * e, y, Math.sin(a) * q + Math.cos(a) * e];
    const o = [Math.cos(a), 0, Math.sin(a)];
    const rib = [[1.29, 0.93, 1.33], [Rb - 0.012, 1.3, Rb + 0.045], [Rb - 0.012, h - 0.14, Rb + 0.045]];
    for (let j = 0; j < 2; j++) {
      const [[a0, y0, b0], [a1, y1, b1]] = [rib[j], rib[j + 1]];
      quadN(m, at(b0, y0, -0.03), at(b0, y0, 0.03), at(b1, y1, 0.03), at(b1, y1, -0.03), [o[0], j ? 0 : -0.8, o[2]], hoop);
      for (const e of [-0.03, 0.03]) quadN(m, at(a0, y0, e), at(b0, y0, e), at(b1, y1, e), at(a1, y1, e), [-o[2] * e, 0, o[0] * e], hoop);
    }
  }
  // A hatch in the plinth, a grille each side of it.
  framed(m, faceZ(-0.97, -1), [-0.45, 0.22, 0.45, 0.7], tone(mix3(baseC, WHITE, 0.14), grime), { proud: 0.014, deep: 0.01, rail: 0.05 });
  tube(m, [[0.34, 0.38, -0.98], [0.34, 0.38, -0.995], [0.34, 0.54, -0.995], [0.34, 0.54, -0.98]], 0.01, 4, round(hex(look.trim ?? '#8b9094'), 0));
  for (const s of [-1, 1]) louvres(m, faceX(s * 0.97, s), [-0.6, 0.24, 0.6, 0.7], 5, base);
  return done(m, size, level);
}

/**
 * A tall square hopper: a panelled column, a flange, a funnel widening up from it, a square bin with cut corners, a ring beam and ribs. Settings `g`: `ribs`
 * (a side, above the beam), `top` (`ore`, `lid` or `grate`), `door` (a hatch in the column's −z face). `look`: `paint`, `beam`, `base` (the column),
 * `load`, `lid`, `trim`, `grime`.
 */
export function tallHopperMesh(seed, size, g, look, level) {
  const [w, h] = size;
  const X = w / 2;
  const paintC = hex(look.paint);
  const baseC = hex(look.base ?? '#3a3d42');
  const grime = look.grime ?? 0.25;
  const top = g.top ?? 'ore';
  const m = new Mesh();
  const lidC = top === 'ore' ? hex(look.load ?? '#5a4a3c') : top === 'grate' ? scale3(hex(DARK), 1.2) : hex(look.lid ?? look.paint);
  const b = 1.4;
  if (level > 1) {
    slab(m, [-0.7, -0.7, 0.7, 0.7, 0], [-0.68, -0.68, 0.68, 0.68, 1.5], scale3(baseC, 0.95), ['py']);
    slab(m, [-0.75, -0.75, 0.75, 0.75, 1.5], [-b, -b, b, b, 2.5], scale3(paintC, 0.72), ['py']);
    slab(m, [-b, -b, b, b, 2.5], [-b, -b, b, b, h], (p, n) => (n[1] > 0.5 ? scale3(lidC, 0.95) : scale3(paintC, 0.88)));
    return fill(m, size);
  }
  // Solid: the column, the funnel's collar and its slope in four steps, the bin (loaded or lidded to its rim), its ring beam. Open: under
  // the funnel and the bin, round the column.
  m.boxes = [
    [-0.7, 0, -0.7, 0.7, 1.6, 0.7],
    [-0.8, 1.4, -0.8, 0.8, 1.55, 0.8],
    // (Each step as wide as the funnel at its top: a shot has to strike the slope inside a box. The lowest ends at a player's height.)
    ...[1.55, 1.8, 2.04, 2.27].map((y, k, ys) => { const top = ys[k + 1] ?? 2.5; const a = 0.8 + (0.6 * (top - 1.55)) / 0.95; return [-a, y, -a, a, top, a]; }),
    [-1.4, 2.5, -1.4, 1.4, h, 1.4],
    [-X, 2.767, -X, X, 3.367, X],
  ];
  const r = rng(seed);
  const fine = level === 0;
  const paint = (k = 1) => tone(scale3(paintC, k * (1 + r.jitter(0.02))), grime);
  const base = tone(baseC, grime * 0.6, 1.05);
  const beamC = hex(look.beam ?? look.paint);
  const beam = tone(beamC, grime, 0.95);
  const slope = paint(0.9);
  const funnel = (p, n) => scale3(slope(p, [n[0], 0, n[2]]), 0.84);
  if (!fine) {
    slab(m, [-0.7, -0.7, 0.7, 0.7, 0], [-0.68, -0.68, 0.68, 0.68, 1.45], base, ['py']);
    slab(m, [-0.8, -0.8, 0.8, 0.8, 1.45], [-b, -b, b, b, 2.5], funnel, ['py']);
    slab(m, [-b, -b, b, b, 2.5], [-b, -b, b, b, h], (p, n) => (n[1] > 0.5 ? scale3(lidC, 0.95) : slope(p, n)));
    slab(m, [-X, -X, X, X, 2.767], [-X, -X, X, X, 3.367], beam);
    return done(m, size, level);
  }
  const q = (e) => [-e, -e, e, e];
  // The column on a spread foot.
  const C = [cut(q(0.7), 0, 0.08), cut(q(0.7), 0.12, 0.08), cut(q(0.7), 0.15, 0.08, 0.03), cut(q(0.7), 1.42, 0.08, 0.03)];
  skin(m, C, base, { wrap: true, seam: () => true, hard: [1, 2] });
  // The flange at the throat, the funnel, the bin's wall up to its rim.
  const B = [[0.68, 1.4, beam], [0.8, 1.4, beam], [0.8, 1.5, beam], [0.74, 1.51, funnel], [b, 2.5, slope], [b, h, slope]];
  const P = B.map(([e, y]) => cut(q(e), y, 0.1));
  skin(m, P, (p, n, row) => B[Math.min(row, 4)][2](p, n), { wrap: true, seam: () => true, hard: B.map((_, i) => i) });
  // The ring beam: a rolled channel, its lips standing out over its web.
  const K = [[b - 0.01, 2.767], [X, 2.767], [X, 2.87], [X - 0.05, 2.9], [X - 0.05, 3.23], [X, 3.26], [X, 3.367], [b - 0.01, 3.367]].map(([e, y]) => cut(q(e), y, 0.1));
  skin(m, K, beam, { wrap: true, seam: () => true, hard: K.map((_, i) => i) });
  // The rim, the wall inside it, what closes the bin.
  const dep = top === 'ore' ? 0.2 : top === 'lid' ? 0.06 : 0.12;
  const i = b - 0.09;
  const rimC = paint(1.05);
  const [O, I, J] = [cut(q(b), h, 0.1), cut(q(i), h, 0.06), cut(q(i), h - dep, 0.06)];
  skin(m, [O, I, J], (p, n, row) => (row ? scale3(paintC, 0.35) : rimC(p, n)), { wrap: true, seam: () => true, hard: [1] });
  binTop(m, r, top, h - dep, i, look, 4);
  // Ribs up the bin above the beam, thinner towards the rim; four on the funnel.
  const nr = Math.max(0, g.ribs ?? 3);
  const turn = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  for (const [c, s] of turn) {
    const at = (u, y, o) => [c * o - s * u, y, s * o + c * u];
    const rib = (t, y0, y1, o0, o1, in0, in1, colour) => {
      quadN(m, at(t - 0.035, y0, o0), at(t + 0.035, y0, o0), at(t + 0.035, y1, o1), at(t - 0.035, y1, o1), [c, o1 > o0 ? -0.5 : 0.05, s], colour);
      // (Its sides splay out to the wall: a square side seen edge on shows as a dashed line.)
      for (const e of [-0.035, 0.035]) quadN(m, at(t + e * 2, y0, in0), at(t + e, y0, o0), at(t + e, y1, o1), at(t + e * 2, y1, in1), [c * 0.02 - s * e, 0, s * 0.02 + c * e], colour);
    };
    for (let k = 0; k < nr; k++) rib(lerp(-1.1, 1.1, nr === 1 ? 0.5 : k / (nr - 1)), 3.367, h - 0.012, X - 0.035, b + 0.022, b - 0.005, b - 0.005, beam);
    rib(0, 1.51, 2.5, 0.78, b + 0.03, 0.73, b - 0.005, funnel);
  }
  // A hatch in the column, grilles in its other sides.
  if (g.door ?? true) {
    framed(m, faceZ(-0.67, -1), [-0.42, 0.2, 0.42, 1.3], tone(mix3(baseC, WHITE, 0.14), grime), { proud: 0.016, deep: 0.012, rail: 0.07 });
    tube(m, [[0.3, 0.62, -0.684], [0.3, 0.62, -0.7], [0.3, 0.8, -0.7], [0.3, 0.8, -0.684]], 0.011, 4, round(hex(look.trim ?? '#8b9094'), 0));
  } else louvres(m, faceZ(-0.67, -1), [-0.45, 0.78, 0.45, 1.24], 5, base);
  louvres(m, faceZ(0.67, 1), [-0.45, 0.78, 0.45, 1.24], 5, base);
  for (const s of [-1, 1]) louvres(m, faceX(s * 0.67, s), [-0.45, 0.78, 0.45, 1.24], 5, base);
  return done(m, size, level);
}
