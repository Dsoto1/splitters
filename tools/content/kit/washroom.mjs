// Washroom pieces (kit-prop type `washroom`, docs/CONTENT_PIPELINE.md, "Kit props"; 2026-12-27): two toilets, a wash basin
// on the wall, a shower, a kitchen sink in its cabinet, and two bathtubs. China, enamel and steel, plain: the family reads
// no wood picture (owner, 2026-11-24: no grain on the white body), and there is no maker's mark and no text.
//
// A floor in a hollow (a tub's, a tray's, a basin's) reaches into the wall round it, and the wall runs on 2 to 3 cm below it: the sun's shadow map draws
// every face pulled in along its normal, and would shine through the corner otherwise (vessel.mjs, "Shadows").
//
// They are cover, so each has the size, the boxes and about the outline of the piece it stands in for
// (tools/content/compare-pieces.mts). In a room they stand with their back (−z) to a wall and are whole from behind too.

import { noise3 } from '../env/noise.mjs';
import { Mesh, box, clamp01, groundShade, hex, quadN, scale3 } from './geom.mjs';
import { fan, fill, sheet, skin, tube } from './vessel.mjs';

// ---------------------------------------------------------------- outlines

/** A ring of points at height `y`, half widths rx × rz round (0, cz): `p` 2 an oval, 4 and more a rectangle with round corners; `back`: cut straight there. */
function round(y, rx, rz, cz, seg, { p = 2, back = -Infinity } = {}) {
  return Array.from({ length: seg }, (_, s) => {
    const a = ((s + 0.5) / seg) * Math.PI * 2;
    const [c, n] = [Math.cos(a), Math.sin(a)];
    const at = (v, r) => Math.sign(v) * Math.abs(v) ** (2 / p) * r;
    return [at(c, rx), y, Math.max(back, cz + at(n, rz))];
  });
}

/** A rectangle with its corners cut or rounded: `n` points a corner of radius `r` (1: sharp), from x −hx to hx, z0 to z1. */
function plan(y, hx, z0, z1, r, n) {
  return [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sz], k) => {
    if (n === 1) return [[sx * hx, y, sz > 0 ? z1 : z0]];
    const [cx, cz] = [sx * (hx - r), sz > 0 ? z1 - r : z0 + r];
    return Array.from({ length: n }, (_, i) => {
      const a = ((k + i / (n - 1)) * Math.PI) / 2;
      return [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
    });
  });
}

/** Half an oval on a straight back at `z0`, its front at `z1`: a basin's outline. `seg` strips round the front. */
function bay(y, hx, z0, z1, seg, p = 2.5) {
  return Array.from({ length: seg + 1 }, (_, s) => {
    const a = (s / seg) * Math.PI;
    const [c, n] = [Math.cos(a), Math.sin(a)];
    return [Math.sign(c) * Math.abs(c) ** (2 / p) * hx, y, z0 + Math.abs(n) ** (2 / p) * (z1 - z0)];
  });
}

/** China or enamel: the look's colour, a little darker towards the floor and in the clouds `noise3` draws, so that a large white face isn't dead. */
function china(seed, colour, reach = 0.3, floor = 0.8) {
  const n = noise3(seed + 5);
  return (p, k = 1) => scale3(colour, k * (0.97 + 0.05 * n(p[0] * 2.3, p[1] * 2.3, p[2] * 2.3)) * groundShade(p[1], reach, floor));
}

// ---------------------------------------------------------------- toilet

/** An egg of a ring, broad behind and narrower in front: half widths rx × rz round (0, cz), `p` its squareness, `back`: cut straight there. */
function egg(y, rx, rz, cz, seg, { p = 2, back = -Infinity, nose = 0.13 } = {}) {
  return round(y, rx, rz, cz, seg, { p, back }).map(([x, v, z]) => [x * (1 - nose * clamp01((z - cz) / rz) ** 1.5), v, z]);
}

/**
 * A toilet with its cistern. Settings `g`: `bowl` [[y, half width, half depth, middle z, squareness], …] from its foot to its rim, `seat` [y0, y1, half width, half depth, middle z],
 * `deck` [half width, y0, y1, z0, z1] (the china between bowl and cistern), `trap` [half width, y] (the body below it, down to there), `tank` [half width at its foot, at its head, y0,
 * y1, z0, z1], `cover` [half width, y1, z0, z1] (the cistern's lid, to y1), `flush` ('lever' | 'button' on the lid), `lid` ('down' | 'none': the open seat and the bowl's hollow), `boxes`.
 * `look`: `china`, `seat`, `metal`.
 */
export function toiletMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const near = level === 0;
  const white = china(seed, hex(look.china));
  const seat = hex(look.seat);
  const metal = hex(look.metal);
  const seg = [16, 10, 6][level];
  const rows = near ? g.bowl : level === 1 ? g.bowl.filter((_, i) => i % 2 === 0 || i === g.bowl.length - 1) : [g.bowl[0], g.bowl[Math.floor(g.bowl.length * 0.45)], g.bowl[g.bowl.length - 1]];
  skin(m, rows.map(([y, rx, rz, cz, p = 2], i) => egg(y, rx, rz, cz, seg, { p, back: g.deck[3] + 0.01, nose: i > rows.length * 0.5 ? 0.13 : 0.05 })), (p) => white(p), { wrap: true });
  // The body running back from the bowl under the cistern, and the deck on it.
  const [dx, dy0, dy1, dz0, dz1] = g.deck;
  if (level < 2) {
    if (near) {
      // (Its edges run round behind and up into the cistern's foot.)
      skin(m, [plan(dy0, dx - 0.012, dz0 + 0.008, dz1, 0.03, 3), plan(dy0 + 0.02, dx, dz0, dz1, 0.03, 3), plan(dy1 - 0.01, dx, dz0, dz1, 0.03, 3), plan(dy1, dx - 0.01, dz0 + 0.01, dz1, 0.03, 3)], (p) => white(p, 0.97), { wrap: true });
      sheet(m, plan(dy1, dx - 0.01, dz0 + 0.01, dz1, 0.03, 3), [0, 1, 0], (p) => white(p, 0.98));
      sheet(m, plan(dy0, dx - 0.012, dz0 + 0.008, dz1, 0.03, 3), [0, -1, 0], (p) => white(p, 0.6));
    } else box(m, [-dx, dy0, dz0], [dx, dy1, dz1], (p) => white(p, 0.97), ['pz']);
    const [hw, low] = g.trap;
    if (near) {
      // The trap: a round pipe of china that comes down from the deck and runs into the foot.
      const run = [[dy0 + 0.02, dz0 + 0.1], [dy0 - 0.05, dz0 + 0.095], [low + 0.05, dz1 - 0.05], [low + 0.02, dz1 + 0.07]];
      skin(m, run.map(([y, z], i) => Array.from({ length: 8 }, (_, k) => { const a = (k / 8) * Math.PI * 2; const r = hw * [0.9, 0.92, 1, 1.02][i]; const t = [0, 0.35, 0.7, 1.1][i]; return [Math.cos(a) * r, y + Math.sin(a) * r * 0.75 * Math.sin(t), z + Math.sin(a) * r * 0.75 * Math.cos(t)]; })).reverse(), (p) => white(p, 0.92), { wrap: true });
    } else {
      const side = [[dy0 + 0.01, dz0 + 0.03], [dy0 - 0.03, dz0 + 0.035], [low, dz1 - 0.09], [low, dz1 + 0.06], [dy0 + 0.01, dz1 + 0.06]];
      for (const s of [-1, 1]) sheet(m, side.map(([y, z]) => [s * hw, y, z]), [s, 0, 0], (p) => white(p, 0.94));
      for (const [a, b] of [[side[0], side[1]], [side[1], side[2]], [side[2], side[3]]]) quadN(m, [-hw, a[0], a[1]], [hw, a[0], a[1]], [hw, b[0], b[1]], [-hw, b[0], b[1]], [0, -0.6, -1], (p) => white(p, 0.86));
    }
  }
  // The cistern, its corners round, a little fuller in its middle; its lid with a soft edge.
  const [tx0, tx1, ty0, ty1, tz0, tz1] = g.tank;
  const corner = [4, 2, 1][level];
  const flat = level === 2 ? () => true : null;
  const body = near ? [[ty0, tx0 - 0.016, 0.014], [ty0 + 0.022, tx0, 0.002], [(ty0 + ty1) / 2, (tx0 + tx1) / 2 + 0.004, 0], [ty1, tx1, 0]] : [[ty0, tx0, 0], [ty1, tx1, 0]];
  skin(m, body.map(([y, x, i]) => plan(y, x, tz0 + i, tz1 - i, 0.042, corner)), (p) => white(p, 0.99), { wrap: true, seam: flat });
  sheet(m, plan(ty0, body[0][1], tz0 + body[0][2], tz1 - body[0][2], 0.042, corner), [0, -1, 0], (p) => white(p, 0.6));
  const [cx, cy1, cz0, cz1] = g.cover;
  const lid = near ? [[ty1 - 0.004, 0.004], [ty1 + 0.006, 0], [cy1 - 0.02, 0], [cy1 - 0.006, 0.006], [cy1, 0.022]] : [[ty1 - 0.004, 0], [cy1, 0]];
  const cap = ([y, i]) => plan(y, cx - i, cz0 + i, cz1 - i, 0.046, corner);
  skin(m, lid.map(cap), (p, n) => white(p, n[1] < -0.3 ? 0.7 : 1.02), { wrap: true, hard: near ? [1] : [], seam: flat });
  sheet(m, cap(lid[lid.length - 1]), [0, 1, 0], (p) => white(p, 1.03));
  if (near) sheet(m, cap(lid[0]), [0, -1, 0], (p) => white(p, 0.6));
  // The seat, and the lid on it (or the open ring over the bowl's hollow).
  const [sy0, sy1, sx, sz, scz] = g.seat;
  const open = g.lid === 'none';
  const back = scz - sz * 0.86;
  const oval = (y, i) => egg(y, sx - i, sz - i, scz, seg, { p: 2.2, back: back + i });
  const shade = (p, k) => scale3(seat, k * (0.96 + 0.04 * clamp01((p[2] - scz) / sz + 0.5)));
  const top = (p) => shade(p, 1.03);
  if (!near) {
    skin(m, [oval(sy0, 0.004), oval(sy1, 0.006)], (p) => shade(p, 0.94), { wrap: true });
    sheet(m, oval(sy1, 0.006), [0, 1, 0], (p) => (open ? scale3(shade(p, 1), 0.9) : top(p)));
  } else if (open) {
    const w = sx * 0.34;
    const hole = (y, i) => egg(y, sx - w - i, sz - w * 0.95 - i, scz + 0.012, seg, { p: 2 });
    skin(m, [oval(sy0, 0.01), oval(sy0 + 0.008, 0), oval(sy1 - 0.012, 0.002), oval(sy1, 0.018)], (p, n, b) => shade(p, b === 0 ? 0.55 : 1), { wrap: true, hard: [1] });
    skin(m, [oval(sy1, 0.018), hole(sy1 - 0.004, -0.012), hole(sy1 - 0.02, 0)], (p, n, b) => shade(p, b ? 0.9 : 1.03), { wrap: true, hard: [0] });
    // The hollow: down to the water.
    const deep = sy1 - 0.17;
    skin(m, [hole(sy1 - 0.02, 0), hole(sy1 - 0.09, 0.03), hole(deep, 0.075)], (p, n, b) => white([p[0], 0.4, p[2]], b ? 0.62 : 0.82), { wrap: true });
    fan(m, hole(deep + 0.006, 0.07), [0, 1, 0], () => scale3(hex('#5f7f88'), 0.55));
  } else {
    // Two thicknesses with a dark line between them, the lid's edge soft and its middle a little crowned.
    const mid = sy0 + (sy1 - sy0) * 0.42;
    skin(m, [oval(sy0, 0.014), oval(sy0 + 0.006, 0.003), oval(mid - 0.003, 0.003), oval(mid - 0.001, 0.014)], (p, n, b) => shade(p, b === 2 ? 0.3 : b === 0 ? 0.7 : 0.96), { wrap: true, hard: [2] });
    skin(m, [oval(mid - 0.001, 0.014), oval(mid + 0.004, 0.002), oval(sy1 - 0.011, 0), oval(sy1 - 0.003, 0.012), oval(sy1, 0.05)], (p, n, b) => (b === 0 ? shade(p, 0.4) : shade(p, 1.01)), { wrap: true, hard: [1] });
    fan(m, oval(sy1, 0.05), [0, 1, 0], top);
  }
  if (!near) return Object.assign(fill(m, size), { boxes: g.boxes });
  // The hinge's two barrels, the bolts' caps at the foot, the lever or the button.
  for (const s of [-1, 1]) {
    tube(m, [[s * sx * 0.42 - 0.022, sy0 + 0.02, back - 0.006], [s * sx * 0.42 + 0.022, sy0 + 0.02, back - 0.006]], 0.013, 6, (p) => (open ? metal : shade(p, 0.9)), { caps: true });
    const [fy, fx, , fz] = g.bowl[1];
    skin(m, [[0.013, 0], [0.012, 0.01], [0.004, 0.016]].map(([r, y]) => Array.from({ length: 6 }, (_, k) => { const a = (k / 6) * Math.PI * 2; return [s * (fx + 0.002 - y * 0.2) + Math.cos(a) * r * 0.8, fy + 0.006 + y, fz - 0.05 + Math.sin(a) * r]; })), () => scale3(hex(look.china), 0.96), { wrap: true });
  }
  if (g.flush === 'button') {
    const [bx, bz, y] = [0, (cz0 + cz1) / 2, cy1 - 0.0045];
    skin(m, [[0.03, -0.001], [0.028, 0.003], [0.022, 0.0035]].map(([r, o]) => Array.from({ length: 10 }, (_, k) => { const a = (k / 10) * Math.PI * 2; return [bx + Math.cos(a) * r, y + o, bz + Math.sin(a) * r]; })), () => metal, { wrap: true });
    fan(m, Array.from({ length: 10 }, (_, k) => { const a = (k / 10) * Math.PI * 2; return [bx + Math.cos(a) * 0.022, y + 0.0035, bz + Math.sin(a) * 0.022]; }), [0, 1, 0], scale3(metal, 1.12));
  } else {
    const [lx, ly, z] = [tx1 - 0.07, ty1 - 0.07, tz1 - 0.001];
    tube(m, [[lx, ly, z - 0.004], [lx, ly, z + 0.008], [lx, ly, z + 0.016]], [0.017, 0.016, 0.009], 7, () => metal, { caps: true });
    tube(m, [[lx + 0.004, ly, z + 0.014], [lx - 0.04, ly - 0.002, z + 0.017], [lx - 0.078, ly - 0.007, z + 0.015]], [0.006, 0.006, 0.009], 5, () => scale3(metal, 1.06), { caps: true });
  }
  return Object.assign(fill(m, size), { boxes: g.boxes });
}

// ---------------------------------------------------------------- basin

/**
 * A basin hung on the wall with two taps, a spout and its trap below. Settings `g`: `body` [[y, half width, front z], …] from its lowest
 * point to its rim, `back` (z of its back), `rim` (how broad), `deck` (z where the hollow begins), `deep` [y, half width, front z] (the hollow's
 * floor), `spout` [y at its head, z of its foot, z of its mouth], `taps` (x), `trap` [[y, z], …] and `pipe` (its radius), `boxes`. `look`: `china`, `metal`.
 */
export function basinMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const white = china(seed, hex(look.china), 0.9, 0.86);
  const metal = hex(look.metal);
  const steel = (p) => scale3(metal, 0.9 + 0.2 * clamp01((p[1] - 0.2) / 0.7));
  const seg = [12, 8, 5][level];
  const body = level === 0 ? g.body : level === 1 ? g.body.filter((_, i) => i % 2 === 0 || i === g.body.length - 1) : [g.body[0], g.body[Math.floor(g.body.length / 2)], g.body[g.body.length - 1]];
  const out = body.map(([y, hx, z1]) => bay(y, hx, g.back, z1, seg));
  const [ry, rx, rz] = body[body.length - 1];
  const inside = (y, hx, z1, z0) => bay(y, hx, z0, z1, seg);
  // Under it, round it, over the rim and into the hollow: one skin.
  const [fy, fx, fz] = g.deep;
  const hollow = level === 2 ? [] : [inside(ry, rx - g.rim, rz - g.rim, g.deck), inside(fy + (ry - fy) * 0.45, rx - g.rim - 0.02, rz - g.rim - 0.015, g.deck + 0.015), inside(fy, fx, fz, g.deck + 0.05), inside(fy - 0.025, fx + 0.004, fz + 0.004, g.deck + 0.046)];
  skin(m, [...out, ...hollow], (p, n, b) => (b < out.length ? white(p, b === out.length - 1 ? 1.03 : 1) : white(p, 0.9 - 0.2 * clamp01((ry - p[1]) / (ry - fy)))), { wrap: true, hard: [out.length - 1, out.length], seam: (c) => c === 0 || c === seg });
  sheet(m, out[0], [0, -1, 0], (p) => white(p, 0.6));
  if (level === 2) sheet(m, out[out.length - 1], [0, 1, 0], (p) => white(p, 0.86));
  else {
    fan(m, inside(fy, fx + 0.016, fz + 0.014, g.deck + 0.034), [0, 1, 0], (p, n, mid) => white(p, mid ? 0.5 : 0.7), [0, fy - 0.004, (fz + g.deck) / 2]);
  }
  // The spout, the two taps, the trap.
  const [sy, sz0, sz1] = g.spout;
  if (level === 0) {
    tube(m, [[0, ry - 0.01, sz0], [0, sy - 0.03, sz0], [0, sy - 0.004, sz0 + 0.03], [0, sy - 0.01, sz1 - 0.02], [0, sy - 0.045, sz1]], [0.017, 0.014, 0.014, 0.012, 0.011], 6, steel, { caps: true, up: [1, 0, 0] });
    for (const s of [-1, 1]) {
      const x = s * g.taps;
      box(m, [x - 0.014, ry - 0.01, sz0 - 0.014], [x + 0.014, ry + 0.052, sz0 + 0.014], steel, ['ny']);
      box(m, [x - 0.036, ry + 0.044, sz0 - 0.009], [x + 0.036, ry + 0.062, sz0 + 0.009], steel);
      box(m, [x - 0.009, ry + 0.044, sz0 - 0.036], [x + 0.009, ry + 0.062, sz0 + 0.036], steel);
    }
    tube(m, g.trap.map(([y, z]) => [0, y, z]), g.pipe, 6, steel, { up: [1, 0, 0] });
  } else if (level === 1) {
    box(m, [-0.015, ry - 0.01, sz0 - 0.015], [0.015, sy, sz0 + 0.015], steel, ['ny']);
    box(m, [-0.013, sy - 0.03, sz0], [0.013, sy - 0.004, sz1], steel, ['nz']);
    tube(m, g.trap.filter((_, i) => i !== 2 && i !== 4 && i !== 7).map(([y, z]) => [0, y, z]), g.pipe * 1.1, 4, steel, { up: [1, 0, 0] });
  } else {
    const [z0, z1] = [Math.min(...g.trap.map((q) => q[1]).slice(0, -2)), g.trap[0][1]];
    box(m, [-g.pipe, 0, z0 - g.pipe], [g.pipe, 0.3, z0 + g.pipe], steel, ['ny']);
    box(m, [-g.pipe, 0, z1 - g.pipe], [g.pipe, body[0][0] + 0.01, z1 + g.pipe], steel, ['py', 'ny']);
    box(m, [-0.016, ry, sz0 - 0.016], [0.016, sy, sz0 + 0.05], steel, ['ny']);
  }
  return Object.assign(fill(m, size), { boxes: g.boxes });
}

// ---------------------------------------------------------------- shower

/**
 * A shower for a corner: a tray with a kerb, an enamelled sheet in a slim frame on its one side, a rail round the two open ones with the
 * curtain drawn back, a head on its pipe at the wall. Settings `g`: `tray` [x0, x1, z0, z1, y at the kerb, y of its floor], `screen` [x0, x1, z0, z1, y, how
 * broad its frame is], `rail` [y, x of the side one, z of the front one, radius], `curtain` [z0, z1, folds, y0], `pipe` [x, z, y0, y1, how far the
 * head stands out], `boxes`. `look`: `tray`, `screen`, `curtain`, `metal`.
 */
export function showerMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [enamel, screen, cloth, metal] = [look.tray, look.screen, look.curtain, look.metal].map(hex);
  const n = noise3(seed + 9);
  const white = (p, k = 1) => scale3(enamel, k * (0.97 + 0.04 * n(p[0] * 3, 0, p[2] * 3)));
  const steel = (p, nn) => scale3(metal, 0.92 + 0.14 * clamp01((nn?.[1] ?? 0) * 0.5 + 0.5));
  // The tray: kerb, slope, floor, drain.
  const [x0, x1, z0, z1, ky, fy] = g.tray;
  const [cx, cz, hx] = [(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2];
  const rim = (y, i, k = [3, 2, 1][level]) => plan(y, hx - i, z0 + i, z1 - i, 0.05, k).map((p) => [p[0] + cx, p[1], p[2]]);
  if (level < 2) {
    skin(m, [rim(0, 0), rim(ky - 0.01, 0), rim(ky, 0.01), rim(ky, 0.05), rim(fy, 0.085), rim(fy - 0.03, 0.088)], (p, nn, b) => white(p, b === 0 ? 0.88 : b >= 3 ? 0.86 : 1.02), { wrap: true, hard: [2, 3] });
    fan(m, rim(fy, 0.07), [0, 1, 0], (p, nn, mid) => white(p, mid ? 0.8 : 0.92), [cx, fy - 0.004, cz]);
    if (level === 0) fan(m, round(fy + 0.001, 0.035, 0.035, cz, 8).map((p) => [p[0] + cx, p[1], p[2]]), [0, 1, 0], scale3(metal, 0.42));
  } else {
    skin(m, [rim(0, 0), rim(ky, 0)], (p) => white(p, 0.9), { wrap: true, seam: () => true });
    sheet(m, rim(ky, 0), [0, 1, 0], (p) => white(p, 0.95));
  }
  // The screen. Both sides of its sheet lie in one plane: a round that strikes it finds no way out and stops there, as in
  // the old piece's curtain (owner, 2026-12-22: today's penetration stays); only its slim frame lets a rifle's round by.
  const [a0, a1, b0, b1, top, fw] = g.screen;
  const foot = ky - 0.03;
  const mid = (a0 + a1) / 2;
  const shade = (p, k = 1) => scale3(screen, k * (0.97 + 0.05 * n(p[0] * 2, p[1] * 1.7, p[2] * 2.4)) * (0.86 + 0.14 * clamp01((p[1] - foot) / 0.5)));
  const rows = [5, 2, 1][level];
  for (const s of [-1, 1]) for (let j = 0; j < rows; j++) {
    const [v0, v1] = [foot + ((top - foot) * j) / rows, foot + ((top - foot) * (j + 1)) / rows];
    quadN(m, [mid, v0, b0], [mid, v0, b1], [mid, v1, b1], [mid, v1, b0], [s, 0, 0], (p) => shade(p));
  }
  box(m, [a0, top - fw, b0], [a1, top, b1], steel);
  box(m, [a0, foot, b1 - fw], [a1, top - fw, b1], steel, ['py', 'ny']);
  if (level === 0) box(m, [a0 + 0.012, 1.02, b0], [a1 - 0.012, 1.02 + fw * 0.8, b1 - fw], steel, ['nz', 'pz']);
  // The rail, its curtain drawn back, the head on its pipe.
  const [ry, rx, rz, rad] = g.rail;
  const pole = level === 0 ? 6 : 4;
  if (level < 2) {
    tube(m, [[rx, ry, -size[2] / 2], [rx, ry, rz - 0.06], [rx - 0.018, ry, rz - 0.018], [rx - 0.06, ry, rz], [-size[0] / 2, ry, rz]], rad, pole, steel);
  } else {
    box(m, [rx - rad, ry - rad, -size[2] / 2], [rx + rad, ry + rad, rz + rad], steel);
    box(m, [-size[0] / 2, ry - rad, rz - rad], [rx, ry + rad, rz + rad], steel);
  }
  const [c0, c1, folds, cy] = g.curtain;
  const strips = [folds * 2, folds, 1][level];
  const wave = (i, y) => [rx + (level === 2 ? 0 : (i % 2 ? 1 : -1) * 0.02 * (0.55 + 0.45 * (1 - y / ry))), y, c0 + ((c1 - c0) * i) / strips + (i === 0 || i === strips ? 0 : 0.012 * Math.sin(i * 2.4 + y))];
  const levels = level === 0 ? [cy, cy + (ry - cy) * 0.5, ry - 0.012] : [cy, ry - 0.012];
  skin(m, levels.map((y) => Array.from({ length: strips + 1 }, (_, i) => wave(i, y))), (p, nn, b, i) => scale3(cloth, (i % 2 ? 1 : 0.8) * (0.9 + 0.1 * clamp01(p[1]))), { back: () => 0, lining: (p, nn, b, i) => scale3(cloth, (i % 2 ? 0.78 : 0.98) * (0.9 + 0.1 * clamp01(p[1]))) });
  const [px, pz, py0, py1, reach] = g.pipe;
  if (level < 2) {
    const path = level === 0 ? [[px, py0, pz], [px, py1 - 0.05, pz], [px, py1, pz + 0.05], [px, py1, pz + reach - 0.05], [px, py1 - 0.045, pz + reach]] : [[px, py0, pz], [px, py1, pz], [px, py1 - 0.03, pz + reach]];
    tube(m, path, 0.0125, level === 0 ? 6 : 4, steel, { up: [1, 0, 0] });
    const head = [px, py1 - 0.06, pz + reach];
    if (level === 0) {
      skin(m, [round(head[1] - 0.035, 0.07, 0.07, head[2], 10), round(head[1] + 0.02, 0.022, 0.022, head[2], 10)].map((q) => q.map((p) => [p[0] + px, p[1], p[2]])), steel, { wrap: true });
      fan(m, round(head[1] - 0.035, 0.07, 0.07, head[2], 10).map((p) => [p[0] + px, p[1], p[2]]), [0, -1, 0], scale3(metal, 0.55));
      for (const s of [-1, 1]) box(m, [px + s * 0.075 - 0.028, py0 + 0.02, pz - 0.012], [px + s * 0.075 + 0.028, py0 + 0.076, pz + 0.04], steel, ['nz']);
      box(m, [px - 0.1, py0 + 0.036, pz - 0.012], [px + 0.1, py0 + 0.06, pz + 0.014], steel, ['nz']);
    } else box(m, [px - 0.06, head[1] - 0.03, head[2] - 0.06], [px + 0.06, head[1], head[2] + 0.06], steel);
  }
  return Object.assign(fill(m, size), { boxes: g.boxes });
}

// ---------------------------------------------------------------- kitchen sink

/**
 * A steel sink in the worktop of its cabinet, a door below. Settings `g`: `top` [y, how thick, how far it stands out in front], `kick` [height, how far back],
 * `bowl` [half width, z0, z1, how deep], `tap` [y at its head, z of its foot, z of its mouth]. `look`: `door`, `top`, `steel`, `metal`.
 */
export function sinkUnitMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [X, Z] = [size[0] / 2, size[2] / 2];
  const paint = china(seed, hex(look.door), 0.25, 0.82);
  const [topC, steelC, metal] = [look.top, look.steel, look.metal].map(hex);
  const [ty, thick, over] = g.top;
  const [kh, kb] = g.kick;
  const f = Z - over;
  const worktop = (p, k = 1) => scale3(topC, k);
  // Carcass, recessed foot, door with its panel, a drawer's front above it.
  box(m, [-X + 0.004, kh, -Z], [X - 0.004, ty - thick, f - (level === 0 ? 0.018 : 0)], (p, n) => paint(p, Math.abs(n[0]) > 0.5 ? 0.94 : 0.8), ['py']);
  box(m, [-X + 0.02, 0, -Z + 0.004], [X - 0.02, kh + 0.01, f - kb], (p) => paint(p, 0.42), ['py', 'ny']);
  const split = kh + (ty - thick - kh) * 0.78;
  if (level === 0) {
    const front = (y0, y1) => {
      const [a, b, i] = [-X + 0.012, X - 0.012, 0.045];
      box(m, [a, y0, f - 0.03], [b, y1, f], (p) => paint(p, 1.02), ['nz', 'pz']);
      const o = [[a, y0], [b, y0], [b, y1], [a, y1]];
      const q = [[a + i, y0 + i], [b - i, y0 + i], [b - i, y1 - i], [a + i, y1 - i]];
      for (let k = 0; k < 4; k++) quadN(m, [...o[k], f], [...o[(k + 1) % 4], f], [...q[(k + 1) % 4], f], [...q[k], f], [0, 0, 1], (p) => paint(p, 1.02));
      const e = q.map(([x, y]) => [x + Math.sign(-x) * 0.007, y + (y < (y0 + y1) / 2 ? 0.007 : -0.007)]);
      for (let k = 0; k < 4; k++) quadN(m, [...q[k], f], [...q[(k + 1) % 4], f], [...e[(k + 1) % 4], f - 0.008], [...e[k], f - 0.008], [0, 0, 1], (p) => paint(p, 0.78));
      quadN(m, [...e[0], f - 0.008], [...e[1], f - 0.008], [...e[2], f - 0.008], [...e[3], f - 0.008], [0, 0, 1], (p) => paint(p, 0.98));
    };
    front(kh + 0.008, split - 0.004);
    box(m, [-X + 0.012, split + 0.004, f - 0.03], [X - 0.012, ty - thick - 0.006, f], (p) => paint(p, 1.02), ['nz']);
    box(m, [-X + 0.05, split - 0.18, f], [-X + 0.062, split - 0.06, f + 0.022], metal, ['nz']);
  } else if (level === 1) {
    quadN(m, [-X + 0.02, split - 0.006, f + 0.001], [X - 0.02, split - 0.006, f + 0.001], [X - 0.02, split + 0.006, f + 0.001], [-X + 0.02, split + 0.006, f + 0.001], [0, 0, 1], (p) => paint(p, 0.5));
  }
  // The worktop with the bowl let in.
  const [bx, b0, b1, deep] = g.bowl;
  const y0 = ty - thick;
  box(m, [-X, y0, -Z], [X, ty, Z], (p, n) => worktop(p, n[1] < -0.5 ? 0.6 : 0.9), ['py']);
  const steel = (p, n) => scale3(steelC, 0.72 + 0.28 * clamp01((p[1] - (ty - deep)) / deep));
  if (level < 2) {
    const o = [[-X, -Z], [X, -Z], [X, Z], [-X, Z]];
    const q = [[-bx - 0.018, b0 - 0.018], [bx + 0.018, b0 - 0.018], [bx + 0.018, b1 + 0.018], [-bx - 0.018, b1 + 0.018]];
    const e = [[-bx, b0], [bx, b0], [bx, b1], [-bx, b1]];
    const at = ([x, z], y) => [x, y, z];
    const low = ([x, z], k, y) => [x * k, ty - y, (z - (b0 + b1) / 2) * k + (b0 + b1) / 2];
    for (let k = 0; k < 4; k++) {
      const l = (k + 1) % 4;
      quadN(m, at(o[k], ty), at(o[l], ty), at(q[l], ty), at(q[k], ty), [0, 1, 0], (p) => worktop(p, 1.04));
      quadN(m, at(q[k], ty), at(q[l], ty), at(e[l], ty + 0.003), at(e[k], ty + 0.003), [0, 1, 0], scale3(steelC, 1.12));
      const mid = [(e[k][0] + e[l][0]) / 2, (e[k][1] + e[l][1]) / 2 - (b0 + b1) / 2];
      // (Each wall runs on 2 cm past its corners, behind the next one: no light between them.)
      const run = [Math.sign(e[l][0] - e[k][0]) * 0.02, Math.sign(e[l][1] - e[k][1]) * 0.02];
      const [from, to] = [[e[k][0] - run[0], e[k][1] - run[1]], [e[l][0] + run[0], e[l][1] + run[1]]];
      quadN(m, at(from, ty - 0.001), at(to, ty - 0.001), low(to, 0.9, deep + 0.025), low(from, 0.9, deep + 0.025), [-mid[0], 0.02, -mid[1]], steel);
    }
    const floor = e.map((q) => low(q, 0.99, deep));
    quadN(m, floor[0], floor[1], floor[2], floor[3], [0, 1, 0], (p) => scale3(steelC, 0.8));
    if (level === 0) fan(m, round(ty - deep + 0.002, 0.024, 0.024, (b0 + b1) / 2, 6), [0, 1, 0], scale3(steelC, 0.35));
  } else {
    quadN(m, [-X, ty, -Z], [X, ty, -Z], [X, ty, Z], [-X, ty, Z], [0, 1, 0], (p) => worktop(p, 1.04));
    quadN(m, [-bx, ty + 0.002, b0], [bx, ty + 0.002, b0], [bx, ty + 0.002, b1], [-bx, ty + 0.002, b1], [0, 1, 0], scale3(steelC, 0.72));
  }
  // The tap: one bent pipe, a lever at its foot.
  const [hy, tz, mz] = g.tap;
  const bright = (p, n) => scale3(metal, 0.92 + 0.16 * clamp01((n?.[1] ?? 0) * 0.5 + 0.5));
  if (level === 0) {
    tube(m, [[0, ty - 0.004, tz], [0, hy - 0.03, tz], [0, hy - 0.012, tz + 0.02], [0, hy - 0.012, mz - 0.02], [0, hy - 0.03, mz], [0, hy - 0.045, mz + 0.002]], [0.016, 0.012, 0.012, 0.012, 0.012, 0.011], 6, bright, { caps: true, up: [1, 0, 0] });
    for (const s of [-1, 1]) {
      box(m, [s * 0.07 - 0.012, ty, tz - 0.012], [s * 0.07 + 0.012, ty + 0.035, tz + 0.012], bright, ['ny']);
      box(m, [s * 0.07 - 0.028, ty + 0.033, tz - 0.008], [s * 0.07 + 0.028, ty + 0.047, tz + 0.008], bright);
    }
  } else if (level === 1) {
    box(m, [-0.013, ty, tz - 0.013], [0.013, hy, tz + 0.013], bright, ['ny']);
    box(m, [-0.012, hy - 0.024, tz], [0.012, hy, mz], bright, ['nz']);
  } else box(m, [-0.013, ty, tz - 0.013], [0.013, hy, tz + 0.06], bright, ['ny']);
  return Object.assign(fill(m, size), g.boxes ? { boxes: g.boxes } : {});
}

// ---------------------------------------------------------------- bathtub

/**
 * A bathtub. Settings `g`: `outside` [[y, how far in from its box, corner radius], …] from the floor to the rim (`panel`: the first rows wear the panel's colour up to this y),
 * `foot` (a plinth's rows, the same way), `keep` (which of the outside's rows the two lighter versions have), `creases` (each version's sharp rows), `rim` (how broad it is), `inside` [[y, how far in from the rim's inner edge, radius], …] down to its floor, `run` ('x' or 'z': the way
 * it lies), `corner` (points a corner at the nearest level), `tap` [along, y at its head, how far it reaches in], `drain` (along). `look`: `enamel`, `panel`, `metal`.
 */
export function tubMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const across = g.run === 'x';
  // Drawn lying along z, then turned.
  const [W, H, L] = across ? [size[2], size[1], size[0]] : size;
  const [X, Z] = [W / 2, L / 2];
  const white = china(seed, hex(look.enamel), 0.2, 0.84);
  const side = china(seed + 1, hex(look.panel), 0.3, 0.72);
  const metal = hex(look.metal);
  const n = [g.corner, Math.max(2, g.corner - 1), 2][level];
  const at = (y, i, r) => plan(y, X - i, -Z + i, Z - i, Math.min(r, X - i - 0.01), n);
  // (A tub on a plinth: its body runs on down inside the plinth near by, and stands on the floor itself in the lighter versions.)
  const kept = level ? g.keep[level - 1].map((k) => (k ? g.outside[k] : [0, g.foot ? 0.02 : g.outside[0][1], g.outside[0][2]])) : g.outside;
  if (g.foot && level === 0) skin(m, g.foot.map(([y, i, r]) => at(y, i, r)), (p) => side(p), { wrap: true, hard: [1] });
  const out = kept.map(([y, i, r]) => at(y, i, r));
  const [topY, topI, topR] = g.outside[g.outside.length - 1];
  const inner = topI + g.rim;
  const bottom = g.inside[g.inside.length - 1];
  const hollow = level === 2 ? [] : [at(topY - 0.002, inner, topR), ...(level ? [g.inside[1], g.inside[g.inside.length - 1]] : g.inside).map(([y, i, r]) => at(y, inner + i, r)), at(bottom[0] - 0.03, inner + bottom[1] + 0.004, bottom[2])];
  const all = [...out, ...hollow];
  const floorY = bottom[0];
  const colour = (p, nn, b) => (b >= out.length ? white([p[0], 1, p[2]], 1 - 0.22 * clamp01((topY - p[1]) / (topY - floorY))) : b === out.length - 1 ? white([p[0], 1, p[2]], 1.03) : kept[b + 1]?.[0] <= g.panel + 0.001 ? side(p) : white(p));
  skin(m, all, colour, { wrap: true, hard: [...(g.creases?.[level] ?? []), ...(level === 2 ? [] : [out.length - 1, out.length])] });
  if (level === 2) {
    sheet(m, out[out.length - 1], [0, 1, 0], (p) => white([p[0], 1, p[2]], 1.02));
    sheet(m, at(topY + 0.002, inner, topR), [0, 1, 0], (p) => white([p[0], 1, p[2]], 0.74));
  } else sheet(m, at(floorY, inner + bottom[1] - 0.018, bottom[2]), [0, 1, 0], (p) => white([p[0], 1, p[2]], 0.8));
  // Taps, spout, overflow and drain at one end.
  const s = Math.sign(g.drain);
  const bright = (p, nn) => scale3(metal, 0.92 + 0.16 * clamp01((nn?.[1] ?? 0) * 0.5 + 0.5));
  const [ta, hy, reach] = g.tap;
  if (level === 0) {
    fan(m, round(floorY + 0.002, 0.03, 0.03, g.drain, 8), [0, 1, 0], scale3(metal, 0.45));
    tube(m, [[0, topY - 0.01, ta], [0, hy - 0.03, ta], [0, hy - 0.013, ta - s * 0.02], [0, hy - 0.013, ta - s * (reach - 0.02)], [0, hy - 0.045, ta - s * reach]], [0.019, 0.017, 0.016, 0.016, 0.014], 6, bright, { caps: true, up: [1, 0, 0] });
    for (const k of [-1, 1]) {
      box(m, [k * 0.09 - 0.015, topY - 0.004, ta - 0.015], [k * 0.09 + 0.015, hy - 0.024, ta + 0.015], bright, ['ny']);
      box(m, [k * 0.09 - 0.036, hy - 0.026, ta - 0.009], [k * 0.09 + 0.036, hy - 0.006, ta + 0.009], bright);
      box(m, [k * 0.09 - 0.009, hy - 0.026, ta - 0.036], [k * 0.09 + 0.009, hy - 0.006, ta + 0.036], bright);
    }
  } else if (level === 1) {
    const [q0, q1] = [ta, ta - s * reach].sort((a, b) => a - b);
    box(m, [-0.11, topY - 0.004, ta - 0.02], [0.11, hy - 0.016, ta + 0.02], bright, ['ny']);
    box(m, [-0.016, hy - 0.03, q0], [0.016, hy, q1], bright);
  } else box(m, [-0.09, topY, ta - 0.02], [0.09, hy, ta + 0.02], bright, ['ny']);
  if (across) for (const A of [m.P, m.N]) for (let i = 0; i < A.length; i += 3) [A[i], A[i + 2]] = [A[i + 2], -A[i]];
  return Object.assign(fill(m, size), g.boxes ? { boxes: g.boxes } : {});
}
