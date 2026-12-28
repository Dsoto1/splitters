// Home interiors (kit-prop type `home`, docs/CONTENT_PIPELINE.md, "Kit props"; 2026-12-28): what a furnished room lacked
// of our own: a coat rack, a small fireplace, a large palm in its pot, a crate of bottles, a standing speaker, round rugs, a long
// table in one piece, an open carton and a first aid case. (The candles come from tomb.mjs.) Each has the size, the boxes
// and about the outline of the piece it can stand in for (tools/content/compare-pieces.mts). Nothing burns, nothing moves,
// nothing is written on them. The front of a piece is at +z.
import { cross, norm } from '../env/mesh.mjs';
import { noise3 } from '../env/noise.mjs';
import { rng } from '../env/rng.mjs';
import { Mesh, bare, box, clamp01, cyl, groundShade, hex, lathe, mix3, ovalDisc, quadN, scale3, triN } from './geom.mjs';
import { woodTone } from './crate.mjs';
import { along, fill, plan, sheet, skin, tube } from './vessel.mjs';
import { apart } from './coplanar.mjs';

/** How far a layer stands off what is under it at the middle and the far level (m): the depth buffer tells no less apart from there (kit/coplanar.mjs). */
const APART = [0, 0.0025, 0.0115];

const TAU = Math.PI * 2;

// ---------------------------------------------------------------- coat rack

/**
 * A stand for coats: a turned pole on four curved feet, four long hooks bent out and up at its head, four short ones under
 * them. Settings `g`: `wear` ['hat', 'scarf'] (what was left on it). `look`: `wood` (or `metal`: painted iron), `tip` (the
 * hooks' ends), `hat`, `band`, `scarf`, `stripe`.
 */
export function coatRackMesh(seed, size, g, look, level) {
  const m = new Mesh();
  // Iron is painted: none of the wood's grain on it.
  if (look.metal) bare(m, () => coatStand(m, seed, size, g, look, level));
  else coatStand(m, seed, size, g, look, level);
  return fill(apart(m, APART[level]), size);
}

function coatStand(m, seed, size, g, look, level) {
  const [w, h] = size;
  const r = rng(seed);
  const base = hex(look.metal ?? look.wood);
  const tone = (k) => (look.metal ? (p) => scale3(base, k * (0.86 + 0.16 * clamp01(p[1] / h))) : woodTone(scale3(base, k), r, { jitter: 0.05, grime: 0.22, groundReach: 0.3 }, seed + 5));
  const tip = hex(look.tip ?? look.metal ?? look.wood);
  const R = w / 2;
  const out = (a, d, y) => [Math.cos(a) * d, y, Math.sin(a) * d];
  const quarter = (k, turn = 0) => (k * TAU) / 4 + turn;
  if (level === 2) {
    const flat = (p) => scale3(base, 0.95 * groundShade(p[1], 0.3, 0.8));
    box(m, [-0.024, 0.16, -0.024], [0.024, h - 0.02, 0.024], flat, ['ny']);
    for (let k = 0; k < 4; k++) {
      const a = quarter(k);
      tube(m, [out(a, 0.02, 0.26), out(a, R - 0.01, 0.012)], 0.016, 3, flat);
      tube(m, [out(a, 0.02, 1.4), out(a, R - 0.02, h - 0.03)], 0.015, 3, flat);
    }
    if (g.wear?.includes('hat')) ovalDisc(m, 0.145, 0.13, h - 0.07, 6, hex(look.hat));
    return;
  }
  const near = level === 0;
  const pole = tone(1);
  const worn = g.wear?.includes('hat');
  // The pole: turned, a boss for the feet, one for the hooks, a knob on top.
  const turned = near
    ? [[0.02, 0.135], [0.034, 0.16], [0.036, 0.262], [0.028, 0.292], [0.0255, 0.35], [0.022, 1.27], [0.032, 1.3], [0.034, 1.335], [0.034, 1.475], [0.027, 1.505], [0.019, 1.55], [0.017, 1.69], ...(worn ? [[0.016, h - 0.05]] : [[0.026, 1.735], [0.024, 1.775], [0.002, h]])]
    : [[0.03, 0.14], [0.034, 0.27], [0.024, 0.34], [0.022, 1.29], [0.033, 1.33], [0.033, 1.48], [0.019, 1.54], ...(worn ? [[0.018, h - 0.05]] : [[0.023, 1.76], [0.002, h]])];
  // (Turned wood: the grain runs up it, and round it by the way along its girth.)
  const round = near ? 8 : 5;
  const from = m.vertexCount;
  lathe(m, turned, round, (p) => pole(p));
  m.laid ??= new Map();
  for (let v = from; v < m.vertexCount; v++) m.laid.set(v, [m.P[v * 3 + 1], (((v - from) % (round + 1)) / round) * TAU * 0.025]);
  const [sides, few] = near ? [6, 1] : [4, 2];
  const thin = (path) => (few === 1 ? path : path.filter((_, i) => i % 2 === 0 || i === path.length - 1));
  for (let k = 0; k < 4; k++) {
    const a = quarter(k);
    const arm = tone(1 + r.jitter(0.05));
    tube(m, thin([[0.024, 0.236], [0.105, 0.222], [0.19, 0.152], [0.268, 0.056], [R - 0.012, 0.0145]].map(([d, y]) => out(a, d, y))), [[0.0145, 0.018]], sides, (p) => arm(p), { caps: near });
    // Out, down a little and up: a hook a coat's collar stays on.
    const hook = [[0.024, 1.445], [0.1, 1.425], [0.19, 1.468], [0.262, 1.575], [0.3, 1.69], [0.302, h - 0.022]].map(([d, y]) => out(a, d, y));
    tube(m, near ? hook : [hook[0], hook[2], hook[5]], near ? [0.0145, 0.0145, 0.014, 0.013, 0.012, 0.011] : 0.0145, sides, (p) => arm(p), {});
    if (near) ball(m, out(a, 0.302, h - 0.02), 0.0185, tip);
    const b = quarter(k, TAU / 8);
    const low = [[0.024, 1.372], [0.082, 1.345], [0.138, 1.362], [0.166, 1.418], [0.163, 1.452]].map(([d, y]) => out(b, d, y));
    tube(m, near ? low : [low[0], low[2], low[4]], 0.012, near ? 5 : 3, (p) => arm(p, 0.97), {});
    if (near) ball(m, out(b, 0.163, 1.456), 0.0165, tip);
  }
  bare(m, () => {
    if (worn) hat(m, h, look, seed, near);
    if (g.wear?.includes('scarf')) scarf(m, look, seed, near);
  });
}

/** A round end, six-sided. */
function ball(m, [x, y, z], r, colour) {
  const ring = (k, t) => Array.from({ length: 6 }, (_, s) => { const a = (s / 6) * TAU; return [x + Math.cos(a) * r * k, y + r * t, z + Math.sin(a) * r * k]; });
  skin(m, [ring(0.35, -0.92), ring(1, -0.1), ring(0.72, 0.68), ring(0, 1)], () => colour, { wrap: true });
}

/** A felt hat over the pole's knob: a brim turned up at its sides, a band, a crown pinched along the top. */
function hat(m, h, look, seed, near) {
  const felt = hex(look.hat);
  const n = noise3(seed + 71);
  const tone = (p, k = 1) => scale3(felt, k * (0.94 + 0.1 * n(p[0] * 9, p[1] * 9, p[2] * 9)));
  const seg = near ? 14 : 8;
  const y0 = h - 0.115;
  // (Longer than wide; the brim's sides rise.)
  const ring = (rad, y, curl = 0, dent = 0) => Array.from({ length: seg }, (_, s) => {
    const a = (s / seg) * TAU;
    const [c, z] = [Math.cos(a), Math.sin(a)];
    return [c * rad * 0.9, y + curl * c * c - dent * (1 - Math.min(1, Math.abs(c) * 1.4)), z * rad * 1.08];
  });
  // (The brim runs on under the crown.)
  const brim = [ring(0.062, y0 + 0.008), ring(0.128, y0 + 0.002, 0.012), ring(0.148, y0 + 0.004, 0.03)];
  // Its brim from above and, from below, its shaded side.
  skin(m, [brim[2], brim[1], brim[0]], (p) => tone(p), { wrap: true, back: () => 0.003, lining: (p) => tone(p, 0.7) });
  const crown = [ring(0.088, y0 + 0.004), ring(0.0865, y0 + 0.028), ring(0.08, y0 + 0.078), ring(0.062, h - 0.012, 0, 0.012), ring(0.02, h - 0.016, 0.014, 0.012)];
  const band = hex(look.band ?? '#22201e');
  skin(m, crown, (p, q, b) => (b === 0 ? band : tone(p, 1.04)), { wrap: true, hard: [1] });
  sheet(m, crown[4], [0, 1, 0], (p) => tone(p, 0.96));
}

/** A knitted scarf over one of the low hooks, both its ends hanging: seen from both sides. */
function scarf(m, look, seed, near) {
  const wool = hex(look.scarf);
  const line = hex(look.stripe ?? look.scarf);
  const n = noise3(seed + 91);
  const a = TAU / 8;
  const [ox, oz] = [Math.cos(a), Math.sin(a)];
  // Along the hook (`s`), out to its side (`t`).
  const at = (s, t, y) => [ox * s - oz * t, y, oz * s + ox * t];
  for (const [side, low] of [[1, 0.62], [-1, 0.79]]) {
    const rows = near ? [[1.372, 0.0], [1.35, 0.02], [1.18, 0.028], [1.0, 0.024], [low + 0.075, 0.026], [low + 0.045, 0.026], [low, 0.03]] : [[1.372, 0], [1.33, 0.024], [low, 0.03]];
    const P = rows.map(([y, t], k) => [0.056, 0.09, 0.124, 0.158].filter((_, c) => near || c % 3 === 0).map((s, c) => at(s + (n(y * 5, s * 9, side) - 0.5) * 0.02, side * (t + (near && k ? (n(y * 3.3, s * 31, side + 4) - 0.5) * 0.018 : 0)), y - (k ? 0 : Math.abs(c - 1.5) * 0.004))));
    skin(m, side > 0 ? P : P.map((q) => [...q].reverse()), (p, q, b) => scale3(near && b === 4 ? line : wool, 0.93 + 0.14 * n(p[0] * 14, p[1] * 11, p[2] * 14)), { back: () => 0.004 });
  }
}

// ---------------------------------------------------------------- small fireplace

/**
 * A fireplace for a parlour, its hearth raised to a seat's height: a plinth, a hearth slab, jambs either side of the firebox, a frieze and a
 * shelf. Cold logs on an iron grate; nothing burns. Settings `g`: `style` 'panel' (a surround of painted wood or cut stone: pilasters with sunk panels, dark
 * slips round the opening) or 'brick' (laid brick by brick, an oak beam for a shelf), `boxes`. `look`: `body`, `slip`, `slab`, `shelf`,
 * `mortar`.
 */
export function homeFireMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const r = rng(seed);
  const [X, back] = [w / 2, -d / 2];
  const n = noise3(seed + 3);
  const dull = (c, k = 1) => (p) => scale3(c, k * (0.95 + 0.08 * n(p[0] * 2.3, p[1] * 2.3, p[2] * 2.3)) * groundShade(p[1], 0.35, 0.78));
  const body = hex(look.body);
  const slab = hex(look.slab);
  const slip = hex(look.slip ?? look.body);
  const brick = g.style === 'brick';
  const soot = hex('#191513');
  /** Its back, for where it stands free of a wall: plain, as wide as each part of it. */
  const rear = (foot, side) => { for (const [a, y0r, y1r] of [[foot, 0, 0.355], [X, 0.355, 0.4], [side, 0.4, h - 0.055], [X, h - 0.055, h]]) quadN(m, [-a, y0r, back], [a, y0r, back], [a, y1r, back], [-a, y1r, back], [0, 0, -1], (p) => scale3(body, 0.6 * groundShade(p[1], 0.35, 0.78))); };
  // The front's planes, from the back: the firebox, the jambs, the plinth, the hearth slab.
  const [zj, zp, zs] = [0.15, 0.2, 0.222];
  const [ow, y0, y1] = [0.42, 0.4, 1.0];
  const shelf = [h - 0.055, h];
  if (level === 2) {
    box(m, [-X, 0, back], [X, y0, zs], dull(mix3(body, slab, 0.25)), ['ny', 'nz']);
    for (const s of [-1, 1]) box(m, [s < 0 ? -X + 0.03 : ow, y0, back], [s < 0 ? -ow : X - 0.03, y1, zj], dull(body), ['ny', 'nz', 'py']);
    box(m, [-X + 0.03, y1, back], [X - 0.03, shelf[0], zj], dull(body, 0.97), ['py', 'nz']);
    box(m, [-X, shelf[0], back], [X, h, d / 2], dull(brick ? hex(look.shelf) : body, 1.03), ['nz']);
    quadN(m, [-ow, y0, -0.242], [ow, y0, -0.242], [ow, y1, -0.242], [-ow, y1, -0.242], [0, 0, 1], soot);
    rear(X, X - 0.03);
    return Object.assign(fill(apart(m, APART[level]), size), { boxes: g.boxes });
  }
  const near = level === 0;
  // The firebox: a back leaning forward, sides that draw in, a floor of ash; darker towards the back and the top.
  const deep = (p) => scale3(mix3(soot, hex('#4a4039'), clamp01((p[2] + 0.24) / 0.36) * clamp01(1.25 - (p[1] - y0) / 0.7)), 1);
  const lip = zj - 0.03;
  // (Its back is 7.5 cm thick, as the old piece's was: a rifle's round goes through that, and stops in 16.)
  const [bx, bz] = [ow - 0.1, -0.242];
  // (The back runs on behind the sides, or the sun would shine through their seam: vessel.mjs, "Shadows".)
  const on = bx + 0.035;
  quadN(m, [-on, y0, bz], [on, y0, bz], [on, y1 + 0.03, bz], [-on, y1 + 0.03, bz], [0, 0, 1], deep);
  for (const s of [-1, 1]) quadN(m, [s * bx, y0, bz], [s * ow, y0, lip], [s * ow, y1, lip], [s * bx, y1 + 0.03, bz], [-s, 0, 0.3], deep);
  quadN(m, [-ow, y1, lip], [ow, y1, lip], [bx, y1 + 0.03, bz], [-bx, y1 + 0.03, bz], [0, -1, 0], soot);
  if (near) {
    // Ash, the grate's two dogs with their front bar, three logs across them.
    const ash = Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * TAU; return [Math.cos(a) * 0.23 * (0.9 + 0.1 * Math.cos(a * 3)), y0 + 0.004, 0.0 + Math.sin(a) * 0.085]; });
    sheet(m, ash, [0, 1, 0], hex('#77716a'));
    const iron = hex('#26272a');
    for (const s of [-1, 1]) {
      box(m, [s * 0.2 - 0.011, y0 + 0.05, bz + 0.05], [s * 0.2 + 0.011, y0 + 0.07, 0.085], iron, []);
      box(m, [s * 0.2 - 0.013, y0, 0.085], [s * 0.2 + 0.013, y0 + 0.17, 0.107], iron, ['ny']);
      box(m, [s * 0.2 - 0.01, y0, bz + 0.05], [s * 0.2 + 0.01, y0 + 0.05, bz + 0.07], iron, ['ny', 'py']);
    }
    const bark = [hex('#4b3626'), hex('#5a4430'), hex('#3f2e22')];
    const cut = hex('#a98759');
    for (const [i, [y, z, x0, x1, rad]] of [[0.112, -0.038, -0.27, 0.25, 0.042], [0.108, 0.043, -0.24, 0.29, 0.038], [0.176, 0.004, -0.22, 0.23, 0.036]].entries()) {
      cyl(m, 0, y0 + y, z, x0, x1, rad, 7, (p, q) => (Math.abs(q[0]) > 0.9 ? cut : scale3(bark[i], 0.9 + 0.25 * n(p[0] * 11, p[1] * 20, p[2] * 20))), { caps: '01' });
    }
  }
  rear(X - (brick ? 0.014 : 0.018), X - (brick ? 0.03 : 0.04));
  // The hearth slab, over the plinth.
  const top = y0;
  const under = y0 - 0.045;
  const stone = dull(slab);
  box(m, [-X, under, back], [X, top, zs], (p, q) => stone(p).map((v) => v * (q[1] > 0.5 ? 1.06 : 1)), ['nz']);
  if (brick) brickwork(m, { X, back, zp, zj, ow, y0, y1, under, shelf: shelf[0] }, hex(look.body), hex(look.mortar), seed, near);
  else surround(m, { X, back, zp, zj, ow, y0, y1, under, shelf: shelf[0], lip }, dull(body), dull(body, 0.93), dull(slip), near);
  // The shelf: an oak beam, or a board on a moulding.
  if (brick) {
    const oak = woodTone(hex(look.shelf), r, { jitter: 0.05, grime: 0.2, groundReach: 0.1 }, seed + 9);
    along(m, [1, 0, 0], () => {
      const e = near ? 0.012 : 0;
      const [a, b] = [shelf[0] - 0.045, h];
      const ring = (x, k) => [[a + k, d / 2 - e], [a + e, d / 2], [b - e, d / 2], [b, d / 2 - e], [b, back], [a + k, back]].map(([y, z]) => [x, y, z]);
      const ends = [ring(-X, 0), ring(X, 0)];
      const N = [[0, -0.7, 0.7], [0, 0, 1], [0, 0.7, 0.7], [0, 1, 0], null, [0, -1, 0]];
      for (const [i, q] of N.entries()) if (q && (near || (i !== 0 && i !== 2))) { const j = (i + 1) % 6; quadN(m, ends[0][i], ends[1][i], ends[1][j], ends[0][j], q, (p) => oak(p)); }
      for (const s of [0, 1]) sheet(m, near ? ends[s] : ends[s].filter((_, i) => i !== 0 && i !== 3), [s ? 1 : -1, 0, 0], (p) => scale3(oak(p), 0.82));
    });
  } else {
    const board = dull(body, 1.04);
    if (near) {
      box(m, [-X, shelf[0] + 0.012, back], [X, h, d / 2], (p) => board(p), ['nz']);
      // Under it the moulding: a cove from the frieze out to the shelf's edge, round its three sides.
      const steps = [[shelf[0] - 0.075, 0.0], [shelf[0] - 0.062, 0.014], [shelf[0] - 0.05, 0.02], [shelf[0] - 0.012, 0.075], [shelf[0] + 0.012, 0.1]];
      const cove = dull(body, 0.98);
      const at = ([y, o]) => [[-X + 0.108 - o, y, back], [-X + 0.108 - o, y, zj + 0.036 + o], [X - 0.108 + o, y, zj + 0.036 + o], [X - 0.108 + o, y, back]];
      skin(m, steps.map(at).map((q) => q.reverse()), (p) => cove(p), { seam: () => true });
    } else {
      box(m, [-X, shelf[0], back], [X, h, d / 2], (p) => board(p), ['nz']);
      box(m, [-X + 0.05, shelf[0] - 0.06, back], [X - 0.05, shelf[0], zj + 0.09], dull(body, 0.95), ['nz', 'py']);
    }
  }
  return Object.assign(fill(apart(m, APART[level]), size), { boxes: g.boxes });
}

/** The painted or cut surround: plinth, pilasters with a sunk panel each, slips round the opening, a frieze with a tablet. */
function surround(m, f, tone, shade, slip, near) {
  const { X, back, zp, zj, ow, y0, y1, under, shelf, lip } = f;
  box(m, [-X + 0.018, 0, back], [X - 0.018, under, zp], tone, ['ny', 'nz', 'py']);
  if (near) {
    // The plinth: a skirting along its foot, three sunk panels.
    box(m, [-X + 0.002, 0, back], [X - 0.002, 0.07, zp + 0.02], tone, ['ny', 'nz']);
    for (const [a, b] of [[-X + 0.09, -0.5], [-0.42, 0.42], [0.5, X - 0.09]]) panel(m, a, b, 0.115, under - 0.045, zp, tone, shade);
  }
  const inner = ow + 0.075;
  for (const s of [-1, 1]) {
    const [a, b] = s < 0 ? [-X + 0.04, -inner] : [inner, X - 0.04];
    box(m, [a, y0, back], [b, near ? shelf - 0.075 : shelf - 0.05, zj + 0.018], tone, ['ny', 'nz']);
    if (near) {
      box(m, [a - 0.016, y0, back], [b + 0.016, y0 + 0.075, zj + 0.04], tone, ['ny', 'nz']);
      box(m, [a - 0.02, y1 + 0.03, back], [b + 0.02, y1 + 0.068, zj + 0.044], tone, ['nz']);
      panel(m, a + 0.055, b - 0.055, y0 + 0.125, y1 - 0.02, zj + 0.018, tone, shade);
    }
    // The slips: a dark frame set back round the opening.
    quadN(m, [s * ow, y0, lip], [s * inner, y0, lip], [s * inner, y1 + 0.075, lip], [s * ow, y1 + 0.075, lip], [0, 0, 1], slip);
  }
  quadN(m, [-ow, y1, lip], [ow, y1, lip], [ow, y1 + 0.075, lip], [-ow, y1 + 0.075, lip], [0, 0, 1], slip);
  // The frieze between the pilasters.
  box(m, [-inner, y1 + 0.075, zj - 0.06], [inner, shelf - 0.03, zj + 0.004], shade, ['nz', 'py', 'nx', 'px']);
  if (near) box(m, [-0.17, y1 + 0.13, zj], [0.17, shelf - 0.09, zj + 0.018], tone, ['nz']);
}

/** A panel sunk into a face at `z`: the light on its bevelled edges is painted on, and all of it lies 3.5 mm before the face. */
function panel(m, x0, x1, y0, y1, z, tone, shade) {
  const e = 0.018;
  const f = z + 0.0035;
  const ring = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const inn = [[x0 + e, y0 + e], [x1 - e, y0 + e], [x1 - e, y1 - e], [x0 + e, y1 - e]];
  const lightOf = [1.1, 0.96, 0.72, 0.96];
  for (let k = 0; k < 4; k++) {
    const j = (k + 1) % 4;
    quadN(m, [...ring[k], f], [...ring[j], f], [...inn[j], f], [...inn[k], f], [0, 0, 1], (p) => scale3(tone(p), lightOf[k]));
  }
  quadN(m, [...inn[0], f], [...inn[1], f], [...inn[2], f], [...inn[3], f], [0, 0, 1], (p) => shade(p));
}

/** Laid brick: the mortar's faces, and 5 mm before them each brick's own; a soldier course over the opening. */
function brickwork(m, f, clay, mortar, seed, near) {
  const { X, back, zp, zj, ow, y0, y1, under, shelf } = f;
  const r = rng(seed + 17);
  const n = noise3(seed + 19);
  const burnt = mix3(clay, hex('#3a2620'), 0.55);
  const joint = (p) => scale3(mortar, groundShade(p[1], 0.35, 0.72));
  const mean = (p) => scale3(mix3(clay, mortar, 0.2), 0.97 * groundShade(p[1], 0.35, 0.78));
  const fill0 = near ? joint : mean;
  const x1 = X - 0.03;
  const [px, pz] = [X - 0.014, zp];
  box(m, [-px, 0, back], [px, under, pz], fill0, ['ny', 'nz', 'py']);
  for (const s of [-1, 1]) {
    box(m, [s < 0 ? -x1 : ow, y0, back], [s < 0 ? -ow : x1, y1, zj], (p, q) => (q[0] * s < -0.5 ? scale3(mean(p), 0.7) : fill0(p)), ['ny', 'nz', 'py']);
  }
  box(m, [-x1, y1, back], [x1, shelf - 0.045, zj], fill0, ['nz', 'py', 'ny']);
  quadN(m, [-ow, y1, 0.12], [ow, y1, 0.12], [ow, y1, zj], [-ow, y1, zj], [0, -1, 0], (p) => scale3(mean(p), 0.6));
  if (!near) return;
  const proud = 0.005;
  const gap = 0.006;
  const colourOf = () => { const k = 1 + r.range(-0.16, 0.12); const c = r.range(0, 1) < 0.14 ? burnt : clay; return (p) => scale3(c, k * (0.94 + 0.12 * n(p[0] * 13, p[1] * 13, p[2] * 13)) * groundShade(p[1], 0.35, 0.8)); };
  const front = (a, b, lo, hi, z) => { const c = colourOf(); quadN(m, [a + gap, lo + gap, z + proud], [b - gap, lo + gap, z + proud], [b - gap, hi - gap, z + proud], [a + gap, hi - gap, z + proud], [0, 0, 1], c); };
  const flank = (s, x, a, b, lo, hi) => { const c = colourOf(); const q = s * (x + proud); quadN(m, [q, lo + gap, a + gap], [q, lo + gap, b - gap], [q, hi - gap, b - gap], [q, hi - gap, a + gap], [s, 0, 0], c); };
  /** One course from `a` to `b`: bricks of about 22 cm, every other course begins with half of one. */
  const course = (a, b, odd, put) => {
    const whole = Math.max(1, Math.round((b - a) / 0.215));
    const step = (b - a) / whole;
    const cuts = odd && whole > 1 ? [a, ...Array.from({ length: whole }, (_, i) => a + step * (i + 0.5)), b] : Array.from({ length: whole + 1 }, (_, i) => a + step * i);
    for (let i = 0; i + 1 < cuts.length; i++) put(cuts[i], cuts[i + 1]);
  };
  const rows = (lo, hi) => { const k = Math.round((hi - lo) / 0.074); return Array.from({ length: k }, (_, i) => [lo + ((hi - lo) * i) / k, lo + ((hi - lo) * (i + 1)) / k, i % 2 === 1]); };
  for (const [lo, hi, odd] of rows(0, under)) {
    course(-px, px, odd, (a, b) => front(a, b, lo, hi, pz));
    for (const s of [-1, 1]) course(back, pz, !odd, (a, b) => flank(s, px, a, b, lo, hi));
  }
  // The jambs run on past the opening's head: over it bricks stand on end.
  const head = y1 + 0.2;
  for (const [lo, hi, odd] of rows(y0, head)) for (const s of [-1, 1]) {
    course(s < 0 ? -x1 : ow, s < 0 ? -ow : x1, odd, (a, b) => front(a, b, lo, hi, zj));
    course(back, zj, !odd, (a, b) => flank(s, x1, a, b, lo, hi));
  }
  const soldiers = 11;
  for (let i = 0; i < soldiers; i++) front(-ow + (2 * ow * i) / soldiers, -ow + (2 * ow * (i + 1)) / soldiers, y1, head, zj);
  for (const [lo, hi, odd] of rows(head, shelf - 0.045)) {
    course(-x1, x1, odd, (a, b) => front(a, b, lo, hi, zj));
    for (const s of [-1, 1]) course(back, zj, !odd, (a, b) => flank(s, x1, a, b, lo, hi));
  }
}

// ---------------------------------------------------------------- palm

/**
 * A feather palm for a hall or a conservatory: canes out of a large pot, fronds arching over on all sides, their leaflets in
 * two rows. Settings `g`: `pot` 'glazed', 'clay' or 'basket', `fronds` (how many). `look`: `pot`, `weave`, `leaf`, `under`, `stem`, `soil`.
 */
export function palmMesh(seed, size, g, look, level) {
  const h = size[1];
  const R = Math.min(size[0], size[2]) / 2;
  const m = new Mesh();
  const r = rng(seed);
  const pot = hex(look.pot);
  const leaf = hex(look.leaf ?? '#3d6a35');
  const under = hex(look.under ?? '#6d8f52');
  const stem = hex(look.stem ?? '#7d8a4a');
  // The pot.
  const seg = [16, 9, 6][level];
  const [ph, pr] = [0.6, 0.35];
  const shade = (p) => groundShade(p[1], 0.3, 0.74);
  if (g.pot === 'basket' && level < 2) {
    // Woven: rings of rope, two of them of another colour. (Smooth in their grooves: a crease would let the sun through.)
    const weave = hex(look.weave ?? '#6d5130');
    const k = 7;
    const rows = Array.from({ length: k + 1 }, (_, i) => { const t = i / k; return [0.27 + 0.09 * Math.sin(Math.PI * (0.12 + 0.7 * t)), (ph - 0.03) * t]; });
    const ropes = level === 0 ? rows.flatMap(([a, y], i) => (i < k ? [[a, y], [a + 0.013, y + (ph - 0.03) / k / 2]] : [[a, y]])) : rows;
    lathe(m, ropes, seg, (p, q, b) => scale3([1, 5].includes(level === 0 ? b >> 1 : b) ? weave : pot, shade(p) * (level > 0 ? 0.97 : (b % 2 === 0) === p[1] > ropes[b][1] + 0.01 ? 1.08 : 0.72)));
    const [a, y] = rows[k];
    lathe(m, [[a, y], [a + 0.012, ph - 0.012], [a - 0.004, ph], [a - 0.03, ph - 0.008], [a - 0.035, ph - 0.07]], seg, () => scale3(pot, 1.05), { hard: [2] });
  } else {
    const clay = g.pot === 'clay';
    const p0 = clay
      ? [[0.22, 0], [0.225, 0.012], [0.315, ph - 0.12], [0.35, ph - 0.115], [0.355, ph - 0.004], [0.348, ph], [0.32, ph - 0.004], [0.312, ph - 0.07]]
      : [[0.2, 0], [0.215, 0.012], [0.3, 0.16], [0.342, 0.34], [0.338, 0.5], [0.325, ph - 0.04], [0.348, ph - 0.025], [0.346, ph], [0.312, ph - 0.004], [0.305, ph - 0.07]];
    const line = look.line ? hex(look.line) : null;
    const rows = level === 0 ? p0 : level === 1 ? p0.filter((_, i) => i !== 1 && i !== (clay ? 5 : 4)) : [p0[0], [pr, ph - 0.1], [pr, ph]];
    lathe(m, rows, seg, (p, q, b) => scale3(line && level === 0 && b === 3 ? line : pot, shade(p) * (p[1] > ph - 0.09 && q[1] > -0.3 ? 1.05 : 1)), { hard: rows.map((_, i) => i).filter((i) => i > (clay ? 1 : 4)) });
  }
  ovalDisc(m, level === 2 ? 0.34 : 0.33, level === 2 ? 0.34 : 0.33, level === 2 ? ph : ph - 0.05, seg, hex(look.soil ?? '#2c221a'));
  // The fronds: the outer ones hang low and wide, the inner ones stand.
  const count = [g.fronds, Math.ceil(g.fronds * 0.8), Math.ceil(g.fronds * 0.7)][level];
  const soilY = ph - 0.055;
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const a = i * TAU * 0.381966 + r.range(-0.14, 0.14) + (seed % 7);
    const dir = [Math.cos(a), 0, Math.sin(a)];
    const side = [-dir[2], 0, dir[0]];
    // From the outside in: reach shrinks, the arch rises.
    const reach = R * (0.99 - 0.52 * t * t) * (1 + r.range(-0.05, 0));
    const peak = h * (0.79 + 0.23 * t);
    const tip = level === 2 ? peak - 0.25 : peak - (0.5 - 0.42 * t);
    const root = [dir[0] * 0.05 + r.range(-0.05, 0.05), soilY, dir[2] * 0.05 + r.range(-0.05, 0.05)];
    const c1 = [root[0] + dir[0] * reach * 0.06, ph + (peak - ph) * 1.02, root[2] + dir[2] * reach * 0.06];
    const c2 = [dir[0] * reach * 0.58, peak + (peak - tip) * 0.52, dir[2] * reach * 0.58];
    const end = [dir[0] * reach, tip, dir[2] * reach];
    const on = (u) => [0, 1, 2].map((k) => (1 - u) ** 3 * root[k] + 3 * (1 - u) ** 2 * u * c1[k] + 3 * (1 - u) * u * u * c2[k] + u ** 3 * end[k]);
    const green = scale3(leaf, 1 + r.range(-0.17, 0.15));
    const pale = scale3(under, 1 + r.range(-0.1, 0.1));
    if (level < 2) tube(m, (level === 0 ? [0, 0.18, 0.36, 0.55, 0.75, 1] : [0, 0.3, 0.62, 1]).map(on), level === 0 ? [0.012, 0.0105, 0.009, 0.0075, 0.006, 0.003] : [0.013, 0.011, 0.008, 0.004], 3, () => scale3(stem, 0.95));
    const pairs = [10, 6, 0][level];
    if (!pairs) {
      const [p0, p1, p2] = [on(0.12), on(0.62), on(1)];
      const wide = 0.24;
      const w1 = [1, -1].map((s) => [p1[0] + side[0] * wide * s, p1[1] - 0.09, p1[2] + side[2] * wide * s]);
      for (const s of [0, 1]) for (const [want, c] of [[[0, 1, 0], green], [[0, -1, 0], pale]]) { triN(m, p0, p1, w1[s], want, scale3(c, 0.92)); triN(m, p1, p2, w1[s], want, scale3(c, 0.92)); }
      continue;
    }
    for (let k = 0; k < pairs; k++) {
      const v = (k + 0.5) / pairs;
      const u = 0.3 + 0.7 * v;
      const p = on(u);
      const q = on(Math.min(1, u + 0.02));
      const fwd = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
      const f = Math.hypot(...fwd) || 1;
      const long = (0.12 + 0.24 * Math.sin(Math.PI * clamp01(0.16 + 0.8 * v)) ) * (1 - 0.15 * t);
      const broad = level === 0 ? 0.021 : 0.05;
      for (const s of [-1, 1]) {
        const lean = 0.55 + 0.6 * v;
        const go = [0, 1, 2].map((j) => side[j] * s + (fwd[j] / f) * lean);
        const g0 = Math.hypot(...go);
        const step = (d, drop) => [0, 1, 2].map((j) => p[j] + (go[j] / g0) * d * long - (j === 1 ? drop * long : 0));
        const mid = step(0.45, 0.06 - 0.12);
        const far = step(1, 0.42 + r.range(-0.08, 0.08));
        const wide = [0, 1, 2].map((j) => (fwd[j] / f) * broad);
        const [m0, m1] = [mid.map((x, j) => x - wide[j]), mid.map((x, j) => x + wide[j])];
        const bright = 1 + r.range(-0.08, 0.08);
        if (level === 1) {
          // (Farther off: one long triangle a leaflet.)
          for (const [want, c] of [[[0, 1, 0], green], [[0, -1, 0], pale]]) triN(m, p.map((x, j) => x - wide[j] * 0.7), far, p.map((x, j) => x + wide[j] * 0.7), want, scale3(c, bright * 0.97));
          continue;
        }
        for (const [want, c] of [[[0, 1, 0], green], [[0, -1, 0], pale]]) {
          // (One smooth leaf of two triangles, darker where it grows out.)
          const [e1, e2] = [far.map((x, j) => x - p[j]), m1.map((x, j) => x - m0[j])];
          const nn = norm(cross(e1, e2));
          const f1 = nn[1] * want[1] < 0 ? -1 : 1;
          sheet(m, [p, m0, far, m1], norm(nn.map((x, j) => x * f1 + (j === 1 ? want[1] * 0.7 : 0))), (q) => scale3(c, bright * (q === p ? 0.8 : 1)));
        }
      }
    }
  }
  return fill(apart(m, APART[level]), size);
}

// ---------------------------------------------------------------- crate of bottles

/**
 * An open crate of boards with bottles standing in straw. Settings `g`: `wall` (how high its boards reach, m), `grid` [across, along]
 * (places for bottles), `empty` (how many of them are taken), `boxes`. `look`: `wood`, `glass`, `cap`, `label`, `straw`.
 */
export function bottleCrateMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const m = new Mesh();
  const r = rng(seed);
  const wood = hex(look.wood);
  const boardTone = (k = 1) => woodTone(scale3(wood, k), r, { jitter: 0.09, grime: 0.3, groundReach: 0.3 }, seed + 5);
  const glass = hex(look.glass);
  const cap = hex(look.cap);
  const straw = hex(look.straw ?? '#b79a58');
  const H = g.wall;
  const bed = H - 0.12;
  if (level === 2) {
    box(m, [-X, 0, -Z], [X, H, Z], (p) => scale3(wood, groundShade(p[1], 0.3, 0.75)), ['ny', 'py']);
    quadN(m, [-X, H, -Z], [X, H, -Z], [X, H, Z], [-X, H, Z], [0, 1, 0], mix3(straw, glass, 0.55));
    for (const [x, z] of [[-0.2, -0.26], [0.2, -0.02], [-0.16, 0.24], [0.22, 0.3]]) box(m, [x - 0.05, H, z - 0.05], [x + 0.05, h, z + 0.05], (p) => (p[1] > H + 0.1 ? mix3(glass, cap, 0.5) : glass), ['ny']);
    return Object.assign(fill(apart(m, APART[level]), size), g.boxes ? { boxes: g.boxes } : {});
  }
  const near = level === 0;
  const t = 0.022;
  const e = 0.03;
  // Boards round it, a finger's gap between them (behind each gap stands the straw), on battens at the corners.
  const rows = near ? 4 : 1;
  const gap = near ? 0.012 : 0;
  const bh = (H - 0.02 - gap * (rows - 1)) / rows;
  for (let i = 0; i < rows; i++) {
    const [y0, y1] = [0.02 + i * (bh + gap), 0.02 + i * (bh + gap) + bh];
    // The top board of the short sides has a hold for the hand.
    along(m, [1, 0, 0], () => {
      for (const s of [-1, 1]) {
        const c = boardTone();
        const [z0, z1] = s < 0 ? [-Z + 0.006, -Z + 0.006 + t] : [Z - 0.006 - t, Z - 0.006];
        box(m, [-X + 0.004, y0, z0], [X - 0.004, y1, z1], (p) => c(p), []);
        if (near && i === rows - 1) quadN(m, [-0.075, y0 + 0.035, s * (Z - 0.002)], [0.075, y0 + 0.035, s * (Z - 0.002)], [0.075, y0 + 0.075, s * (Z - 0.002)], [-0.075, y0 + 0.075, s * (Z - 0.002)], [0, 0, s], (p) => scale3(wood, 0.16));
      }
    });
    along(m, [0, 0, 1], () => {
      for (const s of [-1, 1]) {
        const c = boardTone();
        const [x0, x1] = s < 0 ? [-X + 0.006, -X + 0.006 + t] : [X - 0.006 - t, X - 0.006];
        box(m, [x0, y0, -Z + 0.006 + t], [x1, y1, Z - 0.006 - t], (p) => c(p), ['nz', 'pz']);
      }
    });
  }
  along(m, [0, 1, 0], () => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const c = boardTone(0.94);
      const x = sx * (X - 0.045);
      const z = sz * (Z - 0.045);
      box(m, [x - 0.045, 0, z - 0.045], [x + 0.045, H + e, z + 0.045], (p) => c(p), ['ny']);
    }
  });
  // Straw, uneven, up to the shoulders of the bottles; behind the boards it is dark.
  const nn = noise3(seed + 9);
  const [sx, sz] = [X - 0.03, Z - 0.03];
  const cells = near ? 5 : 1;
  const top = Array.from({ length: cells + 1 }, (_, j) => Array.from({ length: cells + 1 }, (_, i) => { const [x, z] = [-sx + (2 * sx * i) / cells, -sz + (2 * sz * j) / cells]; return [x, bed + (near ? 0.05 * nn(x * 5, 0.3, z * 5) : 0.02), z]; }));
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) quadN(m, top[j][i], top[j][i + 1], top[j + 1][i + 1], top[j + 1][i], [0, 1, 0], (p) => scale3(straw, 0.78 + 0.5 * clamp01(nn(p[0] * 21, 1.7, p[2] * 21) + 0.4)));
  if (near) box(m, [-sx + 0.004, 0.02, -sz + 0.004], [sx - 0.004, bed - 0.045, sz - 0.004], scale3(straw, 0.3), ['ny']);
  quadN(m, [-sx, 0.024, -sz], [sx, 0.024, -sz], [sx, 0.024, sz], [-sx, 0.024, sz], [0, -1, 0], scale3(wood, 0.35));
  // The bottles.
  const [nx, nz] = g.grid;
  const taken = new Set();
  while (taken.size < g.empty) taken.add(r.int ? r.int(0, nx * nz - 1) : Math.floor(r.range(0, nx * nz - 0.001)));
  const seg = near ? 8 : 5;
  const R = Math.min((2 * sx) / nx, (2 * sz) / nz) * 0.41;
  const L = h - bed;
  const label = look.label ? hex(look.label) : null;
  for (let k = 0; k < nx * nz; k++) {
    if (taken.has(k)) continue;
    const [i, j] = [k % nx, Math.floor(k / nx)];
    const lean = [r.range(-0.03, 0.03), r.range(-0.03, 0.03)];
    const at = [-sx + (2 * sx * (i + 0.5)) / nx, -sz + (2 * sz * (j + 0.5)) / nz];
    const low = r.range(0, 0.035);
    const phase = r.range(0, TAU);
    // (Every bottle leans a little; the tallest stands as high as the crate's box.)
    const ring = (rad, y) => Array.from({ length: seg }, (_, s) => { const a = phase + (s / seg) * TAU; return [at[0] + (lean[0] * y) / L + Math.cos(a) * rad, bed + y - low, at[1] + (lean[1] * y) / L + Math.sin(a) * rad]; });
    const shape = near ? [[R, -0.02], [R, L * 0.42], [R * 0.86, L * 0.52], [R * 0.36, L * 0.68], [R * 0.31, L * 0.84], [R * 0.4, L * 0.845], [R * 0.4, L]] : [[R, -0.02], [R, L * 0.46], [R * 0.36, L * 0.7], [R * 0.36, L]];
    const P = shape.map(([a, y]) => ring(a, y));
    const own = scale3(glass, 1 + r.range(-0.14, 0.14));
    const last = P.length - 2;
    bare(m, () => {
      skin(m, P, (p, n, b) => (b === last && near ? cap : label && near && b === 0 && p[1] > bed + L * 0.1 ? label : scale3(own, 0.75 + 0.9 * clamp01(n[1]) + 0.25 * clamp01(n[0] * 0.6 + n[2] * 0.5))), { wrap: true, hard: near ? [1, 5] : [] });
      sheet(m, P[P.length - 1], [0, 1, 0], scale3(cap, 1.1));
    });
  }
  return Object.assign(fill(apart(m, APART[level]), size), g.boxes ? { boxes: g.boxes } : {});
}

// ---------------------------------------------------------------- standing speaker

/**
 * A loudspeaker that stands on the floor: a cabinet, a front with two woofers, a tweeter and a port. `look`: `cabinet` (`wood`: grain on it),
 * `front`, `cone`, `ring`, `dome`.
 */
export function speakerMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const m = new Mesh();
  const r = rng(seed);
  const cab = hex(look.cabinet);
  const front = hex(look.front);
  const side = look.wood ? woodTone(cab, r, { jitter: 0.04, grime: 0.15 }, seed + 3) : (p) => scale3(cab, groundShade(p[1], 0.3, 0.82));
  const zf = Z - 0.012;
  const foot = level === 2 ? 0 : 0.03;
  // The cabinet's front edges are bevelled; it stands on a plinth set back under it.
  const b = level === 0 ? 0.012 : 0;
  const cabinet = (draw) => (look.wood ? along(m, [0, 1, 0], draw) : bare(m, draw));
  cabinet(() => {
    const ring = (y) => [[X, -Z], [X, zf - 0.006 - b], [X - b, zf - 0.006], [-X + b, zf - 0.006], [-X, zf - 0.006 - b], [-X, -Z]].map(([x, z]) => [x, y, z]);
    if (level === 2) box(m, [-X, 0, -Z], [X, h, zf], side, ['ny', 'pz']);
    else {
      const [lo, hi] = [ring(foot), ring(h)];
      for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; const [p, q] = [lo[i], lo[j]]; if (Math.hypot(q[0] - p[0], q[2] - p[2]) < 1e-6) continue; quadN(m, p, q, hi[j], hi[i], [q[2] - p[2], 0, p[0] - q[0]], side); }
      sheet(m, hi.filter((_, i) => b || (i !== 2 && i !== 4)), [0, 1, 0], (p) => scale3(side(p), 1.05));
      sheet(m, lo.filter((_, i) => b || (i !== 2 && i !== 4)), [0, -1, 0], (p) => scale3(side(p), 0.5));
      box(m, [-X + 0.018, 0, -Z + 0.018], [X - 0.018, foot, zf - 0.03], scale3(front, 0.6), ['ny', 'py']);
    }
  });
  bare(m, () => {
    const e = 0.014;
    const [y0, y1] = [foot + 0.02, h - 0.02];
    if (level === 2) quadN(m, [-X, 0, zf], [X, 0, zf], [X, h, zf], [-X, h, zf], [0, 0, 1], (p) => scale3(mix3(cab, front, 0.8), groundShade(p[1], 0.3, 0.8)));
    else box(m, [-X + e, y0, zf - 0.02], [X - e, y1, zf], (p, n) => scale3(front, n[2] > 0.5 ? 1 : 0.7), ['nz']);
    const [cone, rim, dome] = [hex(look.cone), hex(look.ring), hex(look.dome ?? look.cone)];
    const seg = [16, 10, 6][level];
    // A driver: its ring stands before the front, its cone falls back in to the dome.
    const driver = (y, R) => {
      const ring = (k, z) => Array.from({ length: seg }, (_, s) => { const a = (s / seg) * TAU; return [Math.cos(a) * R * k, y + Math.sin(a) * R * k, z]; });
      const face = (A, B, c, soft) => { for (let s = 0; s < seg; s++) { const t = (s + 1) % seg; quadN(m, A[s], A[t], B[t], B[s], [0, 0, 1], (p) => scale3(c, soft ? 0.8 + 0.5 * clamp01(0.5 - (p[1] - y) / R / 2) : 1)); } };
      if (level === 2) { sheet(m, ring(0.9, Z), [0, 0, 1], cone); return; }
      const lip = ring(1, zf + 0.001);
      const crest = ring(0.94, Z);
      const inner = ring(0.8, Z - 0.002);
      const deep = ring(0.3, zf + 0.0022);
      face(lip, crest, rim); face(crest, inner, scale3(rim, 0.75)); face(inner, deep, cone, true);
      const tip = [0, y, zf + 0.0075];
      for (let s = 0; s < seg; s++) triN(m, deep[s], deep[(s + 1) % seg], tip, [0, 0, 1], (p) => scale3(dome, 0.85 + 0.5 * clamp01((p[1] - y) / (R * 0.3))));
    };
    const woofer = (w - 0.05) / 2;
    driver(h - 0.36, woofer);
    driver(h - 0.36 - woofer * 2 - 0.022, woofer);
    if (level < 2) {
      driver(h - 0.115, 0.05);
      // The port: a slot low in the front, and a small plate without a name.
      quadN(m, [-0.06, foot + 0.09, zf + 0.0025], [0.06, foot + 0.09, zf + 0.0025], [0.06, foot + 0.125, zf + 0.0025], [-0.06, foot + 0.125, zf + 0.0025], [0, 0, 1], scale3(front, 0.25));
      if (level === 0) quadN(m, [-0.016, foot + 0.05, zf + 0.0025], [0.016, foot + 0.05, zf + 0.0025], [0.016, foot + 0.057, zf + 0.0025], [-0.016, foot + 0.057, zf + 0.0025], [0, 0, 1], hex('#a9a7a0'));
    }
  });
  return Object.assign(fill(apart(m, APART[level]), size), g.boxes ? { boxes: g.boxes } : {});
}

// ---------------------------------------------------------------- round rug

/**
 * A round rug, one surface from its middle to its hem: nothing lies on anything. Settings `g`: `bands` from the hem inwards, each [how wide it is as a
 * share of the radius, a pattern, colour names]: 'plain' (one colour), 'plait' (stitches of two colours in turn), 'teeth' (points of the second colour on the
 * first); `petals`: the middle is a flower of two colours. `look`: the colours by name, `wear`.
 */
export function roundRugMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const n = noise3(seed + 1);
  const wear = Number(look.wear ?? 0.3);
  const seg = g.seg[level];
  const worn = (c, k = 1) => (p) => {
    const a = clamp01(0.5 + 0.8 * n(p[0] * 0.9, 1.1, p[2] * 0.9)) * wear;
    return scale3(mix3(c, [0.33, 0.29, 0.25], a * 0.6), k * (0.95 + 0.1 * n(p[0] * 13, 0.2, p[2] * 13)));
  };
  const at = (k, s, y = h) => { const a = ((s + 0.5) / seg) * TAU; return [(Math.cos(a) * w * k) / 2, y, (Math.sin(a) * d * k) / 2]; };
  const up = [0, 1, 0];
  const lip = 1 - (2 * h * 0.9) / Math.min(w, d);
  const name = (c) => hex(look[c]);
  const first = name(g.bands[0][2]);
  // The hem: from the floor up to its thickness.
  for (let s = 0; s < seg; s++) quadN(m, at(1, s, 0), at(1, s + 1, 0), at(lip, s + 1), at(lip, s), [Math.cos(((s + 1) / seg) * TAU), 1, Math.sin(((s + 1) / seg) * TAU)], worn(first, 0.8));
  let k = lip;
  // Farther off a band of two colours is one of their mean, and far off narrow bands beside each other are one.
  const mean = (b) => (b[3] ? mix3(name(b[2]), name(b[3]), b[1] === 'teeth' ? 0.4 : 0.5) : name(b[2]));
  let bands = g.bands.map((b) => ({ wide: b[0], pattern: b[1], c0: name(b[2]), c1: name(b[3] ?? b[2]), mean: mean(b) }));
  if (level === 2) {
    bands = bands.reduce((out, b) => {
      const last = out[out.length - 1];
      if (last && last.wide < 0.2 && b.wide < 0.2) { last.mean = mix3(last.mean, b.mean, b.wide / (last.wide + b.wide)); last.wide += b.wide; } else out.push({ ...b });
      return out;
    }, []);
  }
  for (const { wide, pattern, c0, c1, mean: both } of bands) {
    const k1 = k - wide * lip;
    for (let s = 0; s < seg; s++) {
      const [o0, o1, i0, i1] = [at(k, s), at(k, s + 1), at(k1, s), at(k1, s + 1)];
      if (level === 0 && pattern === 'teeth') {
        // Two stitches a tooth: its point on every other corner.
        if (s % 2 === 0) { triN(m, o0, o1, i1, up, worn(c1)); triN(m, o0, i1, i0, up, worn(c0)); } else { triN(m, o0, o1, i0, up, worn(c1)); triN(m, o1, i1, i0, up, worn(c0)); }
      } else quadN(m, o0, o1, i1, i0, up, worn(level === 0 && pattern === 'plait' ? (s % 2 ? c0 : c1) : both));
    }
    k = k1;
  }
  // The middle.
  const heart = g.heart ? name(g.heart) : level === 2 ? bands[bands.length - 1].mean : mean(g.bands[g.bands.length - 1]);
  const petal = g.petals && level === 0 ? hex(look[g.petals]) : null;
  const c = [0, h, 0];
  for (let s = 0; s < seg; s++) {
    if (!petal) { triN(m, c, at(k, s), at(k, s + 1), up, worn(heart)); continue; }
    // Petals: four stitches each, broad in their middle, a ring of the ground colour round the heart.
    const t = s % 4;
    const [q0, q1] = [at(k * 0.55, s), at(k * 0.55, s + 1)];
    const [z0, z1] = [at(k * 0.16, s), at(k * 0.16, s + 1)];
    const inside = t === 1 || t === 2;
    quadN(m, at(k, s), at(k, s + 1), q1, q0, up, worn(heart));
    quadN(m, q0, q1, z1, z0, up, worn(inside ? petal : heart));
    triN(m, c, z0, z1, up, worn(petal));
  }
  return fill(apart(m, APART[level]), size);
}

// ---------------------------------------------------------------- long table

/**
 * A long table of planks on two trestles, a beam from one to the other with a wedge through each end. Settings `g`: `top` [the apron's lower edge, the planks' underside], `planks`, `trestle` (how far from
 * the middle each stands, along z), `foot` [half width, height], `post` [half width, half length], `beam` [y0, y1, half width, half length], `boxes`. `look`: `wood`, `frame`
 * (the trestles, or painted), `peg`.
 */
export function longTableMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const m = new Mesh();
  const r = rng(seed);
  const wood = hex(look.wood);
  const frame = hex(look.frame ?? look.wood);
  const tone = (c, k = 1, jitter = 0.06) => woodTone(scale3(c, k), r, { jitter, grime: 0.22, groundReach: 0.3 }, seed + 11);
  const [y0, y1] = g.top;
  const end = 0.16;
  if (level === 2) {
    box(m, [-X, y0, -Z], [X, h, Z], tone(wood), []);
    for (const s of [-1, 1]) {
      const z = s * g.trestle;
      box(m, [-g.post[0], g.foot[1] * 0.6, z - g.post[1]], [g.post[0], y0, z + g.post[1]], tone(frame, 0.9), ['ny', 'py']);
      box(m, [-g.foot[0], 0, z - g.post[1] * 0.8], [g.foot[0], g.foot[1] * 0.8, z + g.post[1] * 0.8], tone(frame, 0.85), ['ny']);
    }
    return Object.assign(fill(apart(m, APART[level]), size), { boxes: g.boxes });
  }
  const near = level === 0;
  // The top: planks with open joints between them, a cross board at each end.
  const planks = near ? g.planks : 1;
  const gap = near ? 0.007 : 0;
  const pw = (w - 0.016 - gap * (planks - 1)) / planks;
  along(m, [0, 0, 1], () => {
    for (let i = 0; i < planks; i++) {
      const c = tone(wood, 1, 0.11);
      const x = -X + 0.008 + i * (pw + gap);
      const y = h - (near ? r.range(0, 0.003) : 0) - 0.001;
      box(m, [x, y1 - 0.004, -Z + end], [x + pw, y, Z - end], (p) => c(p), near ? ['nz', 'pz', 'ny'] : ['nz', 'pz', 'ny']);
    }
    // Under the planks: one dark face, and what is seen through the joints.
    quadN(m, [-X + 0.008, y1 - 0.004, -Z + end], [X - 0.008, y1 - 0.004, -Z + end], [X - 0.008, y1 - 0.004, Z - end], [-X + 0.008, y1 - 0.004, Z - end], [0, -1, 0], (p) => scale3(wood, 0.45));
    if (near) quadN(m, [-X + 0.02, y1 + 0.004, -Z + end], [X - 0.02, y1 + 0.004, -Z + end], [X - 0.02, y1 + 0.004, Z - end], [-X + 0.02, y1 + 0.004, Z - end], [0, 1, 0], scale3(wood, 0.3));
  });
  along(m, [1, 0, 0], () => {
    for (const s of [-1, 1]) {
      const c = tone(wood, 0.93);
      box(m, [-X, y1 - 0.01, s < 0 ? -Z : Z - end], [X, h, s < 0 ? -Z + end : Z], (p) => c(p), []);
      if (near) for (const x of [-X + 0.09, -X + 0.3, 0, X - 0.3, X - 0.09]) bare(m, () => ovalDisc(m, 0.012, 0.012, h + 0.0022, 6, hex(look.peg ?? '#3a2a1c'), { cx: x, cz: s * (Z - end / 2) }));
    }
  });
  // An apron under the top, set back: what makes it stiff.
  const [ax, az] = [X - 0.1, Z - 0.17];
  const apron = tone(frame, 0.92);
  for (const s of [-1, 1]) {
    along(m, [0, 0, 1], () => box(m, [s < 0 ? -ax : ax - 0.03, y0, -az], [s < 0 ? -ax + 0.03 : ax, y1 - 0.002, az], (p) => apron(p), ['py']));
    along(m, [1, 0, 0], () => box(m, [-ax + 0.03, y0, s < 0 ? -az : az - 0.03], [ax - 0.03, y1 - 0.002, s < 0 ? -az + 0.03 : az], (p) => apron(p), ['py', 'nx', 'px']));
  }
  // The trestles.
  for (const s of [-1, 1]) {
    const z = s * g.trestle;
    const c = tone(frame, 0.97);
    const [fx, fy] = g.foot;
    const [px, pz] = g.post;
    // Foot and head: a beam across, its ends cut slanting, two pads on the floor.
    const beam = (ys, xs, hz) => {
      const o = ys.map((y, i) => [xs[i], y]);
      const shape = [...o.map(([x, y]) => [x, y]), ...[...o].reverse().map(([x, y]) => [-x, y])];
      along(m, [1, 0, 0], () => {
        for (const q of [-1, 1]) sheet(m, shape.map(([x, y]) => [x, y, z + q * hz]), [0, 0, q], (p) => c(p));
        for (let i = 0; i < shape.length; i++) { const [a, b] = [shape[i], shape[(i + 1) % shape.length]]; if (a[1] === b[1] && a[1] <= 0) continue; quadN(m, [a[0], a[1], z - hz], [b[0], b[1], z - hz], [b[0], b[1], z + hz], [a[0], a[1], z + hz], [b[1] - a[1], a[0] - b[0], 0], (p) => scale3(c(p), a[1] === b[1] && a[1] < 0.5 && a[0] > b[0] ? 1.04 : 0.92)); }
      });
    };
    beam(near ? [0, fy * 0.45, fy] : [0, fy], near ? [fx, fx, fx * 0.42] : [fx, fx * 0.45], pz * 0.57);
    beam([y1 - 0.125, y1 - 0.06, y1 - 0.004], [fx * 0.55, fx * 1.1, fx * 1.1], pz * 0.62);
    along(m, [0, 1, 0], () => box(m, [-px, fy * 0.7, z - pz], [px, y1 - 0.02, z + pz], (p) => c(p), ['ny', 'py']));
  }
  // The beam between them, its ends through the posts, a wedge in each.
  const [b0, b1, bx, bz] = g.beam;
  const c = tone(frame, 1.02);
  along(m, [0, 0, 1], () => box(m, [-bx, b0, -bz], [bx, b1, bz], (p) => c(p), []));
  if (near) for (const s of [-1, 1]) box(m, [-0.014, b0 - 0.045, s * (g.trestle + g.post[1] + 0.018) - 0.012], [0.014, b1 + 0.05, s * (g.trestle + g.post[1] + 0.018) + 0.012], hex(look.peg ?? '#3a2a1c'), []);
  return Object.assign(fill(apart(m, APART[level]), size), { boxes: g.boxes });
}

// ---------------------------------------------------------------- open carton

/**
 * A carton with its flaps open: two long ones standing out over its sides, two short ones hanging down outside. Settings `g`: `body` [half width, half depth, height],
 * `inside` 'paper' (crumpled packing paper), 'books' or 'tins', `boxes`. `look`: `board`, `tape`, `paper`, `label`, and for books and tins `a`, `b`, `c`.
 */
export function openCartonMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const r = rng(seed);
  const n = noise3(seed + 2);
  const board = hex(look.board);
  const [bx, bz, bh] = g.body;
  const outer = (p, k = 1) => scale3(board, k * groundShade(p[1], 0.15, 0.82) * (0.95 + 0.08 * n(p[0] * 9, p[1] * 9, p[2] * 9)));
  const inner = (p) => scale3(board, 0.42 + 0.42 * clamp01(p[1] / bh));
  box(m, [-bx, 0, -bz], [bx, bh, bz], (p) => outer(p), ['py']);
  const t = 0.005;
  const deep = level === 2 ? bh - 0.004 : bh * 0.62;
  if (level < 2) {
    // Inside: its walls down to what lies in it, and the boards' cut edge.
    const [ix, iz] = [bx - t, bz - t];
    const round = (y) => plan(y, ix, -iz, iz, 0.01, 2).reverse();
    skin(m, [round(deep - 0.1), round(bh)], (p) => inner(p), { wrap: true });
    for (const s of [-1, 1]) {
      quadN(m, [s * ix, bh, -bz], [s * bx, bh, -bz], [s * bx, bh, bz], [s * ix, bh, bz], [0, 1, 0], scale3(board, 1.12));
      quadN(m, [-ix, bh, s * iz], [ix, bh, s * iz], [ix, bh, s * bz], [-ix, bh, s * bz], [0, 1, 0], scale3(board, 1.12));
    }
    quadN(m, [-ix, deep - 0.075, -iz], [ix, deep - 0.075, -iz], [ix, deep - 0.075, iz], [-ix, deep - 0.075, iz], [0, 1, 0], scale3(board, 0.35));
    // The tape that held it shut, cut along the middle: down each short side.
    if (level === 0) for (const s of [-1, 1]) quadN(m, [-0.024, bh * 0.68, s * (bz + 0.0022)], [0.024, bh * 0.68, s * (bz + 0.0022)], [0.024, bh * 0.93, s * (bz + 0.0022)], [-0.024, bh * 0.93, s * (bz + 0.0022)], [0, 0, s], hex(look.tape));
    if (level === 0 && look.label) quadN(m, [bx + 0.0022, bh * 0.36, -0.06], [bx + 0.0022, bh * 0.36, 0.05], [bx + 0.0022, bh * 0.62, 0.05], [bx + 0.0022, bh * 0.62, -0.06], [1, 0, 0], hex(look.label));
  }
  // The flaps: sheets as thick as the board, seen from both sides.
  const flap = (a, b, out, drop) => {
    // (`a`, `b`: its fold's two ends; `out`: how far it reaches, [x, y, z]; its free edge sags by `drop`.)
    const c = [a, b].map((p) => [p[0] + out[0], p[1] + out[1], p[2] + out[2]]);
    c[1][1] -= drop;
    const nn = norm(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], out));
    const up = nn[1] < 0 || (nn[1] === 0 && nn[0] + nn[2] < 0) ? nn.map((v) => -v) : nn;
    const lift = (p) => p.map((v, i) => v + up[i] * t * 0.8);
    quadN(m, a, b, c[1], c[0], nn.map((v) => (up === nn ? -v : v)), (p) => outer(p, 0.8));
    quadN(m, lift(a), lift(b), lift(c[1]), lift(c[0]), up, (p) => scale3(board, 1.02));
    if (level === 0) quadN(m, c[0], c[1], lift(c[1]), lift(c[0]), out, scale3(board, 1.15));
  };
  const reach = w / 2 - bx;
  flap([bx, bh, -bz], [bx, bh, bz], [reach, h - bh - 0.004, 0], 0.014);
  flap([-bx, bh, bz], [-bx, bh, -bz], [-reach, (h - bh) * 0.82, 0], -0.018);
  const hang = d / 2 - bz;
  for (const s of [-1, 1]) flap([-s * bx, bh, s * bz], [s * bx, bh, s * bz], [0, -bh * 0.42, s * (hang - 0.004)], s > 0 ? 0.008 : 0.0);
  // What lies in it.
  const [ix, iz] = level === 2 ? [bx, bz] : [bx - t - 0.002, bz - t - 0.002];
  const tint = (k) => hex(look[k] ?? look.paper ?? '#d8cfb8');
  if (g.inside === 'books' && level < 2) {
    let x = -ix;
    let k = 0;
    while (x < ix - 0.012) {
      const thick = Math.min(r.range(0.024, 0.05), ix - x);
      const high = deep + r.range(-0.03, 0.07);
      const c = scale3(tint(['a', 'b', 'c'][k++ % 3]), 1 + r.range(-0.12, 0.12));
      box(m, [x, deep - 0.06, -iz + 0.012 * (k % 3)], [x + thick - 0.0015, high, iz - 0.02], (p, q) => (q[1] > 0.5 ? hex('#ddd3bb') : c), ['ny']);
      x += thick;
    }
  } else {
    const cells = [6, 2, 1][level];
    const G = Array.from({ length: cells + 1 }, (_, j) => Array.from({ length: cells + 1 }, (_, i) => [-ix + (2 * ix * i) / cells, deep + (level === 0 ? 0.08 * (n(i * 1.9, 3.1, j * 1.9) + 0.1) : 0), -iz + (2 * iz * j) / cells]));
    const paper = level === 2 ? mix3(tint(g.inside === 'books' ? 'a' : 'paper'), scale3(board, 0.45), 0.45) : tint('paper');
    for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
      const k = 1 + r.range(-0.1, 0.06);
      triN(m, G[j][i], G[j][i + 1], G[j + 1][i + 1], [0, 1, 0], scale3(paper, k));
      triN(m, G[j][i], G[j + 1][i + 1], G[j + 1][i], [0, 1, 0], scale3(paper, k * 0.93));
    }
    if (g.inside === 'tins' && level < 2) for (const [x, z, k, lean] of [[-0.09, -0.07, 'a', 0], [0.02, -0.08, 'b', 0.01], [0.1, 0.02, 'a', -0.012], [-0.03, 0.05, 'c', 0], [-0.115, 0.06, 'b', 0.008]]) {
      const [rad, high] = [0.042, 0.11];
      const y = deep - 0.02;
      const seg = level === 0 ? 10 : 6;
      const ring = (q, yy) => Array.from({ length: seg }, (_, s) => { const a = (s / seg) * TAU; return [x + Math.cos(a) * rad * q + lean * (yy / high), y + yy, z + Math.sin(a) * rad * q]; });
      const tin = hex('#b9bab6');
      if (level === 0) skin(m, [ring(1, 0), ring(1, 0.018), ring(1, high - 0.014), ring(1, high)], (p, q, b) => (b === 1 ? tint(k) : tin), { wrap: true, hard: [1, 2] });
      else skin(m, [ring(1, 0), ring(1, high)], () => tint(k), { wrap: true });
      sheet(m, ring(1, high), [0, 1, 0], scale3(tin, 0.92));
    }
  }
  return Object.assign(fill(apart(m, APART[level]), size), g.boxes ? { boxes: g.boxes } : {});
}

// ---------------------------------------------------------------- first aid case

/**
 * A first aid case standing on its edge, its handle up: two shells with a dark seam between them, two latches, a plain cross on its front. The cross
 * is never red on white (that emblem is protected). `look`: `shell`, `seam`, `mark` (the cross), `field` (a round field behind it, or none), `metal`, `grip`.
 */
export function firstAidMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const X = w / 2;
  const shell = hex(look.shell);
  const [seam, metal, grip, mark] = [hex(look.seam ?? '#1f2322'), hex(look.metal ?? '#a9aaa5'), hex(look.grip ?? '#2a2c2c'), hex(look.mark)];
  const top = h - 0.045;
  const c = level === 0 ? 4 : level === 1 ? 2 : 0;
  /** The case's outline, its corners rounded, `i` in from its edge. */
  const outline = (z, i) => {
    const [x, y0, y1, q] = [X - i, i, top - i, 0.045 - Math.min(i, 0.03)];
    if (!c) return [[x, y0, z], [x, y1, z], [-x, y1, z], [-x, y0, z]];
    return [[x - q, y0 + q, -TAU / 4], [x - q, y1 - q, 0], [-x + q, y1 - q, TAU / 4], [-x + q, y0 + q, TAU / 2]].flatMap(([cx, cy, a0]) => Array.from({ length: c }, (_, k) => { const a = a0 + (k / (c - 1)) * (TAU / 4); return [cx + Math.cos(a) * q, cy + Math.sin(a) * q, z]; }));
  };
  const tone = (p, k = 1) => scale3(shell, k * groundShade(p[1], 0.1, 0.86));
  const Z = d / 2 - (level === 2 ? 0 : 0.006);
  const band = (A, B, col, hard) => { for (let i = 0; i < A.length; i++) { const j = (i + 1) % A.length; const mid = [(A[i][0] + A[j][0]) / 2, (A[i][1] + A[j][1]) / 2 - top / 2]; quadN(m, A[i], A[j], B[j], B[i], [mid[0] / X, mid[1] / (top / 2), hard ?? 0], col); } };
  const s0 = 0.007;
  const soft = level === 0 ? 0.012 : 0;
  for (const s of [-1, 1]) {
    const rim = outline(s * s0, 0);
    const edge = outline(s * (Z - soft), 0);
    band(rim, edge, (p) => tone(p));
    const face = outline(s * Z, soft);
    if (soft) band(edge, face, (p) => tone(p, 1.08), s);
    sheet(m, face, [0, 0, s], (p) => tone(p, 1.02));
  }
  band(outline(-s0, 0), outline(s0, 0), seam);
  // The cross, on a round field if there is one.
  const cy = top * 0.5;
  const z = Z + 0.0022;
  if (look.field) sheet(m, Array.from({ length: [18, 10, 6][level] }, (_, k) => { const a = (k / [18, 10, 6][level]) * TAU; return [Math.cos(a) * 0.082, cy + Math.sin(a) * 0.082, z]; }), [0, 0, 1], hex(look.field));
  const zc = look.field ? z + 0.0022 : z;
  const [L, T] = [0.056, 0.019];
  quadN(m, [-L, cy - T, zc], [L, cy - T, zc], [L, cy + T, zc], [-L, cy + T, zc], [0, 0, 1], mark);
  for (const s of [-1, 1]) quadN(m, [-T, cy + s * T, zc], [T, cy + s * T, zc], [T, cy + s * L, zc], [-T, cy + s * L, zc], [0, 0, 1], mark);
  // Handle and latches.
  if (level < 2) {
    for (const s of [-1, 1]) {
      box(m, [s * 0.062 - 0.011, top - 0.004, -0.013], [s * 0.062 + 0.011, top + 0.014, 0.013], metal, ['ny']);
      box(m, [s * 0.145 - 0.017, top - 0.03, d / 2 - 0.0095], [s * 0.145 + 0.017, top - 0.004, d / 2], metal, ['nz']);
      if (level === 0) box(m, [s * 0.145 - 0.014, top - 0.002, -0.016], [s * 0.145 + 0.014, top + 0.007, 0.03], scale3(metal, 0.85), ['ny']);
    }
    tube(m, [[-0.062, top + 0.008, 0], [-0.052, h - 0.012, 0], [0.052, h - 0.012, 0], [0.062, top + 0.008, 0]], [[0.012, 0.0095]], level === 0 ? 7 : 4, grip === null ? metal : () => grip);
  } else box(m, [-0.062, top, -0.01], [0.062, h, 0.01], grip, ['ny']);
  return fill(apart(m, APART[level]), size);
}
