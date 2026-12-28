// Home interiors (kit-prop type `home`, docs/CONTENT_PIPELINE.md, "Kit props"; 2026-12-28): what a furnished room lacked
// of our own: a coat rack, a small fireplace, a large palm in its pot. (The candles come from tomb.mjs.) Each has the
// size, the boxes and about the outline of the piece it can stand in for (tools/content/compare-pieces.mts).
// Nothing burns, nothing moves, nothing is written on them. The front of a piece is at +z.

import { cross, norm } from '../env/mesh.mjs';
import { noise3 } from '../env/noise.mjs';
import { rng } from '../env/rng.mjs';
import { Mesh, box, clamp01, cyl, groundShade, hex, lathe, mix3, ovalDisc, quadN, scale3, triN } from './geom.mjs';
import { woodTone } from './crate.mjs';
import { along, fill, sheet, skin, tube } from './vessel.mjs';

const TAU = Math.PI * 2;

// ---------------------------------------------------------------- coat rack

/**
 * A stand for coats: a turned pole on four curved feet, four long hooks bent out and up at its head, four short ones under
 * them. Settings `g`: `wear` ['hat', 'scarf'] (what was left on it). `look`: `wood` (or `metal`: painted iron), `tip` (the
 * hooks' ends), `hat`, `band`, `scarf`, `stripe`.
 */
export function coatRackMesh(seed, size, g, look, level) {
  const [w, h] = size;
  const m = new Mesh();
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
    return fill(m, size);
  }
  const near = level === 0;
  const pole = tone(1);
  const worn = g.wear?.includes('hat');
  // The pole: turned, a boss for the feet, one for the hooks, a knob on top.
  const turned = near
    ? [[0.02, 0.135], [0.034, 0.16], [0.036, 0.262], [0.028, 0.292], [0.0255, 0.35], [0.022, 1.27], [0.032, 1.3], [0.034, 1.335], [0.034, 1.475], [0.027, 1.505], [0.019, 1.55], [0.017, 1.69], ...(worn ? [[0.016, h - 0.05]] : [[0.026, 1.735], [0.024, 1.775], [0.002, h]])]
    : [[0.03, 0.14], [0.034, 0.27], [0.024, 0.34], [0.022, 1.29], [0.033, 1.33], [0.033, 1.48], [0.019, 1.54], ...(worn ? [[0.018, h - 0.05]] : [[0.023, 1.76], [0.002, h]])];
  along(m, [0, 1, 0], () => lathe(m, turned, near ? 8 : 5, (p) => pole(p)));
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
  if (g.wear?.includes('hat')) hat(m, h, look, seed, near);
  if (g.wear?.includes('scarf')) scarf(m, look, seed, near);
  return fill(m, size);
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
  const brim = [ring(0.088, y0 + 0.004), ring(0.128, y0 + 0.002, 0.012), ring(0.148, y0 + 0.004, 0.03)];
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
  const rear = (side) => { for (const [a, y0r, y1r] of [[X, 0, 0.4], [side, 0.4, h - 0.055], [X, h - 0.055, h]]) quadN(m, [-a, y0r, back], [a, y0r, back], [a, y1r, back], [-a, y1r, back], [0, 0, -1], (p) => scale3(body, 0.6 * groundShade(p[1], 0.35, 0.78))); };
  // The front's planes, from the back: the firebox, the jambs, the plinth, the hearth slab.
  const [zj, zp, zs] = [0.15, 0.2, 0.222];
  const [ow, y0, y1] = [0.42, 0.4, 1.0];
  const shelf = [h - 0.055, h];
  if (level === 2) {
    box(m, [-X, 0, back], [X, y0, zs], dull(mix3(body, slab, 0.25)), ['ny', 'nz']);
    for (const s of [-1, 1]) box(m, [s < 0 ? -X + 0.03 : ow, y0, back], [s < 0 ? -ow : X - 0.03, y1, zj], dull(body), ['ny', 'nz', 'py']);
    box(m, [-X + 0.03, y1, back], [X - 0.03, shelf[0], zj], dull(body, 0.97), ['py', 'nz']);
    box(m, [-X, shelf[0], back], [X, h, d / 2], dull(brick ? hex(look.shelf) : body, 1.03), ['nz']);
    quadN(m, [-ow, y0, -0.1], [ow, y0, -0.1], [ow, y1, -0.1], [-ow, y1, -0.1], [0, 0, 1], soot);
    rear(X - 0.03);
    return Object.assign(fill(m, size), { boxes: g.boxes });
  }
  const near = level === 0;
  // The firebox: a back leaning forward, sides that draw in, a floor of ash; darker towards the back and the top.
  const deep = (p) => scale3(mix3(soot, hex('#4a4039'), clamp01((p[2] + 0.12) / 0.28) * clamp01(1.25 - (p[1] - y0) / 0.7)), 1);
  const lip = zj - 0.03;
  const [bx, bz] = [ow - 0.1, -0.125];
  quadN(m, [-bx, y0, bz], [bx, y0, bz], [bx, y1 + 0.03, bz + 0.03], [-bx, y1 + 0.03, bz + 0.03], [0, 0, 1], deep);
  for (const s of [-1, 1]) quadN(m, [s * bx, y0, bz], [s * ow, y0, lip], [s * ow, y1, lip], [s * bx, y1 + 0.03, bz + 0.03], [-s, 0, 0.3], deep);
  quadN(m, [-ow, y1, lip], [ow, y1, lip], [bx, y1 + 0.03, bz + 0.03], [-bx, y1 + 0.03, bz + 0.03], [0, -1, 0], soot);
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
  rear(X - (brick ? 0.03 : 0.04));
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
  return Object.assign(fill(m, size), { boxes: g.boxes });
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
    box(m, [a, y0, back], [b, shelf - 0.075, zj + 0.018], tone, ['ny', 'nz', 'py']);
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
    // Woven: rings of rope, each with its own light, two bands of another colour.
    const weave = hex(look.weave ?? '#6d5130');
    const k = level === 0 ? 7 : level === 1 ? 3 : 1;
    const rows = Array.from({ length: k + 1 }, (_, i) => { const t = i / k; return [0.27 + 0.09 * Math.sin(Math.PI * (0.12 + 0.7 * t)), (ph - 0.03) * t]; });
    const ropes = level === 0 ? rows.flatMap(([a, y], i) => (i < k ? [[a, y], [a + 0.013, y + (ph - 0.03) / k / 2]] : [[a, y]])) : rows;
    lathe(m, ropes, seg, (p, q, b) => scale3(level === 0 && (b >> 1 === 1 || b >> 1 === 5) ? weave : pot, shade(p) * (level === 0 && b % 2 ? 1.06 : 0.9)), { hard: ropes.map((_, i) => i).filter((i) => i % 2 === 0) });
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
          sheet(m, [p, m0, far, m1], nn.map((x) => x * f1), (q) => scale3(c, bright * (q === p ? 0.8 : 1)));
        }
      }
    }
  }
  return fill(m, size);
}
