// Painted things for the kit: an officer's portrait in shaded colours, a wall map with coasts and hills, moulded gilt frames, bronze plates that read as
// written, a crest in relief, printed sheets. All of it is geometry with its light painted into the corners' colours; no picture file. Everybody and
// every place in it is made up (docs/map-briefs/st_johns/NAMES.md).
//
// The file's axes are the right-handed ones and the game's the left-handed, so whoever faces a piece (+z) has +x on their left: the painted light
// comes from there, from above.

import { bar, clamp01, hex, mix3, quadN, scale3, triN } from './geom.mjs';
import { engravedWidth, frontLetters } from './lettering.mjs';

const TAU = Math.PI * 2;
const FRONT = [0, 0, 1];
const at = (c, x, y) => (typeof c === 'function' ? c(x, y) : c);
const tint = (c, r, g, b) => [c[0] * r, c[1] * g, c[2] * b];
/** A small steady unevenness, −1 to 1, by place. */
const uneven = (x, y) => Math.sin(x * 91.7 + y * 47.3) * Math.sin(x * 33.1 - y * 71.9 + 1.7);

/** Rows of points joined row by row, a colour (or `(x, y) =>` colour) for each row: shades run from one row to the next. */
export function strip(m, rows, z, colours) {
  const ids = rows.map((row, k) => row.map(([x, y]) => m.vertex([x, y, z], FRONT, [0, 0], at(colours[k], x, y))));
  for (let k = 0; k + 1 < rows.length; k++) for (let i = 0; i + 1 < rows[k].length; i++) {
    const [a, b, c, d] = [rows[k][i], rows[k][i + 1], rows[k + 1][i + 1], rows[k + 1][i]];
    const [ia, ib, ic, id] = [ids[k][i], ids[k][i + 1], ids[k + 1][i + 1], ids[k + 1][i]];
    const turn = (p, q, s) => (q[0] - p[0]) * (s[1] - p[1]) - (q[1] - p[1]) * (s[0] - p[0]);
    for (const [p, q, s, ip, iq, is] of [[a, b, c, ia, ib, ic], [a, c, d, ia, ic, id]]) {
      const t = turn(p, q, s);
      if (Math.abs(t) < 1e-10) continue;
      if (t > 0) m.tri(ip, iq, is);
      else m.tri(ip, is, iq);
    }
  }
}

/** A patch round `centre`: its outline `pts`, rings at `parts` of the way out (the last is 1), coloured by place. */
export function patch(m, pts, centre, z, colour, parts = [1]) {
  const loop = [...pts, pts[0]];
  const c = m.vertex([...centre, z], FRONT, [0, 0], at(colour, ...centre));
  const ring = (t) => loop.map(([x, y]) => [centre[0] + (x - centre[0]) * t, centre[1] + (y - centre[1]) * t]);
  const first = ring(parts[0]).map(([x, y]) => m.vertex([x, y, z], FRONT, [0, 0], at(colour, x, y)));
  let area = 0;
  for (let i = 0; i + 1 < loop.length; i++) area += loop[i][0] * loop[i + 1][1] - loop[i + 1][0] * loop[i][1];
  for (let i = 0; i + 1 < loop.length; i++) if (area > 0) m.tri(c, first[i], first[i + 1]);
  else m.tri(c, first[i + 1], first[i]);
  if (parts.length > 1) strip(m, parts.map(ring), z, parts.map(() => colour));
}

const oval = (cx, cy, a, b, n, from = 0) => Array.from({ length: n }, (_, k) => [cx + a * Math.cos(from + (k / n) * TAU), cy + b * Math.sin(from + (k / n) * TAU)]);
/** A soft touch of the brush: `core` in the middle, melting into what lies under it (`under`, by place). */
const touch = (m, cx, cy, a, b, n, z, core, under) => patch(m, oval(cx, cy, a, b, n), [cx, cy], z, (x, y) => (x === cx && y === cy ? core : under(x, y)));

/** A stroke along `line`, `w` wide in its middle and thin at its ends (`even`: as wide all along). */
export function stroke(m, line, w, z, colour, even = false) {
  const n = line.length;
  const side = line.map((p, i) => {
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(n - 1, i + 1)]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const t = (even ? 1 : 0.25 + 0.75 * Math.sin((Math.PI * (i + 0.35)) / (n - 0.3))) * (w / 2);
    return [(-(b[1] - a[1]) / l) * t, ((b[0] - a[0]) / l) * t];
  });
  strip(m, [line.map((p, i) => [p[0] + side[i][0], p[1] + side[i][1]]), line.map((p, i) => [p[0] - side[i][0], p[1] - side[i][1]])], z, [colour, colour]);
}

const FACE = [0, 0.585, 0.104, 0.138];

/**
 * An officer of long ago in oils, on the canvas x ±(X − f), y f to H − f at `zc` (drawn for X 0.4, H 1, f 0.075, and brought to other sizes by the
 * caller). `far`: the same picture in a tenth of the triangles, for level 1. `who`: 0 a young one with parted hair, 1 one in a cap, 2 an older one with a beard. `look`: `coat`, `skin`, `hair`, `ground`.
 */
export function officerInOils(m, X, H, f, zc, who, look, far = false) {
  const ground = hex(look.ground ?? '#3b3a2c');
  const coat = hex(look.coat ?? '#2c3350');
  const skin = hex(look.skin ?? '#c99a78');
  const hair = hex(look.hair ?? '#3a2a1e');
  const gold = hex('#c9a23a');
  const goldLit = hex('#f0d684');
  const W = X - f;
  // The wall behind: a glow round the head's shaded side, dark in the corners.
  const back = (x, y) => {
    const glow = Math.exp(-((x + 0.09) ** 2 + (y - 0.6) ** 2) / 0.05);
    return scale3(mix3(ground, hex('#8d7f58'), 0.12 + 0.42 * glow), (0.72 + 0.55 * glow) * (1 + 0.09 * uneven(x, y)));
  };
  // (`small`: one of three in a row, seen from farther: a coarser ground, no brush marks on it.)
  const cells = far ? 3 : look.small ? 5 : 7;
  const cols = Array.from({ length: cells + 1 }, (_, i) => -W + (2 * W * i) / cells);
  strip(m, cols.map((_, k) => cols.map((x) => [x, f + ((H - 2 * f) * k) / cells])), zc, cols.map(() => back));
  for (let k = 0; k < (far || look.small ? 0 : 9); k++) {
    const [x, y] = [-0.27 + 0.066 * k + 0.02 * uneven(k, 3), k % 2 ? 0.8 + 0.05 * uneven(k, 1) : 0.52 + 0.12 * uneven(k, 2)];
    if (Math.abs(x) < 0.15 && y < 0.8) continue;
    stroke(m, [[x - 0.05, y - 0.035], [x, y], [x + 0.045, y + 0.05]], 0.026, zc + 0.001, (u, v) => scale3(back(u, v), k % 3 ? 1.13 : 0.88));
  }
  // The coat: lit on the reader's left shoulder, a fold where each arm begins, dark at the hem.
  const cloth = (x, y) => {
    const arm = Math.exp(-(((Math.abs(x) - 0.2) / 0.03) ** 2)) * clamp01((0.3 - y) / 0.1);
    const top = clamp01((y - (0.37 - Math.abs(x) * 0.28)) / 0.05);
    const k = 0.62 + 0.75 * clamp01((x + 0.34) / 0.68) + 0.35 * top - 0.42 * arm - 0.3 * clamp01((0.16 - y) / 0.1);
    return scale3(mix3(coat, hex('#8a90a0'), 0.1 * clamp01(k - 0.9)), Math.max(0.35, k) * (1 + 0.05 * uneven(x, y)));
  };
  const shoulder = [[W, f], [W, 0.2], [0.302, 0.265], [0.25, 0.318], [0.17, 0.352], [0.09, 0.386]];
  const rowsOf = far ? [0, 0.6, 1] : [0, 0.25, 0.5, 0.75, 1];
  strip(m, rowsOf.map((t) => {
    const half = far ? [shoulder[0], shoulder[1], shoulder[3], shoulder[5]] : shoulder;
    const line = [...half, ...half.slice().reverse().map(([x, y]) => [-x, y])].slice(1, -1);
    return line.map(([x, y]) => [x, f + (y - f) * t]);
  }), zc + 0.003, rowsOf.map(() => cloth));
  if (!far) stroke(m, [[0.004, 0.33], [0.012, 0.2], [0.008, f + 0.004]], 0.009, zc + 0.0042, scale3(coat, 0.32), true);
  if (!far) stroke(m, [[0.013, 0.33], [0.021, 0.2], [0.017, f + 0.004]], 0.005, zc + 0.0042, (x, y) => scale3(cloth(x, y), 1.5), true);
  for (const s of [-1, 1]) {
    // Buttons with a glint, the shoulder's board with its fringe.
    for (let k = 0; k < (far ? 0 : 4); k++) {
      const [x, y] = [s * (0.066 + 0.012 * k) + 0.01, 0.118 + k * 0.058];
      patch(m, oval(x, y, 0.0125, 0.0125, 7), [x + 0.004, y + 0.004], zc + 0.0054, (u, v) => (u === x + 0.004 && v === y + 0.004 ? goldLit : scale3(gold, 0.42 + 26 * Math.max(0, u - x + v - y))));
    }
    const lit = s > 0 ? 1.08 : 0.66;
    patch(m, [[s * 0.15, 0.352], [s * 0.2, 0.352], [s * 0.283, 0.304], [s * 0.283, 0.276], [s * 0.235, 0.283], [s * 0.15, 0.33]], [s * 0.225, 0.318], zc + 0.0054, (x, y) => scale3(gold, lit * (x === s * 0.225 ? 1.3 : 0.75)));
    for (let k = 0; k < (far || look.small ? 0 : 6); k++) {
      const x = s * (0.236 + k * 0.0105);
      stroke(m, [[x, 0.282 + k * 0.0008], [x + s * 0.002, 0.263], [x + s * 0.003, 0.242]], 0.0085, zc + 0.0062, scale3(gold, lit * (k % 2 ? 0.95 : 0.62)), true);
    }
  }
  if (who === 2 && !far) for (let k = 0; k < 3; k++) {
    // His ribbons.
    const x = -0.155 + k * 0.029;
    strip(m, [[[x, 0.262], [x + 0.022, 0.262]], [[x, 0.232], [x + 0.022, 0.232]]], zc + 0.0054, [scale3([hex('#8d2f2a'), hex('#d6cfb4'), hex('#3f5f86')][k], 0.8), scale3([hex('#8d2f2a'), hex('#d6cfb4'), hex('#3f5f86')][k], 0.55)]);
    patch(m, oval(x + 0.011, 0.219, 0.0105, 0.0105, 7), [x + 0.014, 0.223], zc + 0.0062, (u) => (u === x + 0.014 ? goldLit : scale3(gold, 0.6)));
  }
  // The neck in the chin's shadow, the collar standing round it, its gold edge.
  strip(m, [[[-0.058, 0.36], [0, 0.36], [0.058, 0.36]], [[-0.055, 0.43], [0, 0.43], [0.055, 0.43]], [[-0.058, 0.5], [0, 0.5], [0.058, 0.5]]], zc + 0.0042, [0.62, 0.55, 0.36].map((k) => (x) => tint(skin, k * (0.8 + 5 * x), k * (0.66 + 4 * x), k * (0.6 + 4 * x))));
  const stand = (x, y) => scale3(coat, (0.5 + 5.5 * Math.max(0, x + 0.03)) * (y > 0.4 ? 1.35 : 0.8));
  for (const s of [-1, 1]) {
    strip(m, [[[s * 0.004, 0.352], [s * 0.05, 0.348], [s * 0.094, 0.366]], [[s * 0.012, 0.418], [s * 0.045, 0.424], [s * 0.078, 0.446]]], zc + 0.0066, [stand, stand]);
    if (!far) stroke(m, [[s * 0.012, 0.416], [s * 0.045, 0.422], [s * 0.078, 0.444]], 0.008, zc + 0.0076, scale3(gold, s > 0 ? 1.1 : 0.62), true);
  }
  // The face: turned to the light on the reader's left, warm in the cheeks, its shadows red-brown.
  const [cx, cy, a, b] = FACE;
  const face = (x, y) => {
    const u = clamp01(Math.abs(x - cx) / a) * Math.sign(x - cx);
    const v = Math.max(-1, Math.min(1, (y - cy) / b));
    const nz = Math.sqrt(Math.max(0.04, 1 - u * u - v * v));
    const k = clamp01(0.1 + 1.02 * (0.56 * u + 0.3 * v + 0.74 * nz));
    const warm = Math.exp(-((Math.abs(x) - 0.054) ** 2 + (y - 0.55) ** 2) / 0.0011);
    return mix3(mix3(tint(skin, 0.36, 0.24, 0.2), tint(skin, 1.16, 1.1, 1.02), k), tint(skin, 1.05 * k + 0.1, 0.62 * k + 0.05, 0.5 * k + 0.05), 0.34 * warm);
  };
  if (!far) for (const s of [-1, 1]) patch(m, oval(s * 0.104, 0.588, 0.017, 0.032, 8), [s * 0.106, 0.588], zc + 0.0072, (x) => tint(skin, ...(x === s * 0.106 ? [0.42, 0.27, 0.22] : s > 0 ? [0.98, 0.8, 0.7] : [0.5, 0.36, 0.3])));
  const round = far ? 9 : 22;
  const jaw = Array.from({ length: round }, (_, k) => {
    const t = (k / round) * TAU;
    const down = Math.max(0, -Math.sin(t));
    return [cx + a * Math.cos(t) * (1 - 0.2 * down ** 2.2) , cy + b * Math.sin(t) * (down ? 1.04 : 1)];
  });
  patch(m, jaw, [cx, cy], zc + 0.0088, face, far ? [1] : [0.36, 0.7, 1]);
  const dark = (k) => (x, y) => tint(face(x, y), k, k * 0.86, k * 0.8);
  const F = zc + 0.0096;
  if (far) {
    // (The eyes' shade and the brows, all one makes out from there.)
    for (const s of [-1, 1]) stroke(m, [[s * 0.018, 0.607], [s * 0.066, 0.607]], 0.026, F, dark(0.42)(s * 0.042, 0.6), true);
  } else {
    for (const s of [-1, 1]) touch(m, s * 0.042, 0.602, 0.034, 0.024, 10, F, dark(0.52)(s * 0.042, 0.602), face);
    touch(m, 0, 0.488, 0.034, 0.014, 8, F, dark(0.6)(0, 0.488), face);
    touch(m, -0.075, 0.545, 0.024, 0.05, 8, F, dark(0.66)(-0.075, 0.545), face);
    // Nose: its shaded side, the light along its back, the shade under it.
    const G = zc + 0.0104;
    patch(m, [[-0.003, 0.612], [-0.011, 0.6], [-0.021, 0.553], [-0.013, 0.545], [0, 0.547]], [-0.006, 0.565], G, (x, y) => dark(y > 0.6 ? 0.8 : 0.58)(x, y));
    stroke(m, [[0.003, 0.607], [0.0055, 0.58], [0.006, 0.556]], 0.009, G, (x, y) => tint(face(x, y), 1.22, 1.2, 1.16));
    stroke(m, [[-0.02, 0.549], [-0.007, 0.5425], [0.006, 0.5435], [0.017, 0.55]], 0.006, zc + 0.0112, tint(skin, 0.24, 0.13, 0.1));
    for (const s of [-1, 1]) {
      const x = s * 0.042;
      const eye = [[-0.0185, -0.001], [-0.008, 0.0055], [0.004, 0.0065], [0.0185, 0.0005], [0.006, -0.0055], [-0.008, -0.005]].map(([u, v]) => [x + u, 0.598 + v]);
      patch(m, eye, [x, 0.5985], G, scale3(hex('#cfc6b4'), s > 0 ? 0.8 : 0.52));
      patch(m, oval(x + 0.0015, 0.599, 0.0066, 0.0064, 7), [x + 0.0035, 0.601], zc + 0.0112, (u) => (u === x + 0.0035 ? hex('#8d8a80') : hex('#221710')));
      stroke(m, [[x - 0.021, 0.5975], [x - 0.009, 0.605], [x + 0.005, 0.6062], [x + 0.021, 0.599]], 0.0052, zc + 0.012, tint(skin, 0.13, 0.075, 0.055));
      stroke(m, [[x - 0.016, 0.5905], [x, 0.5885], [x + 0.016, 0.592]], 0.0028, zc + 0.0112, dark(0.5)(x, 0.59));
      stroke(m, [[x - s * 0.024, 0.6215], [x - s * 0.006, 0.6295], [x + s * 0.012, 0.6285], [x + s * 0.029, 0.618]], who === 2 ? 0.0125 : 0.0098, G, scale3(hair, s > 0 ? 0.85 : 0.5));
    }
    // Mouth: the parting, the lip under it.
    strip(m, [[[-0.027, 0.5135], [-0.009, 0.52], [0, 0.518], [0.009, 0.52], [0.029, 0.5135]], [[-0.027, 0.5125], [-0.009, 0.5115], [0, 0.51], [0.009, 0.5115], [0.029, 0.5125]], [[-0.02, 0.508], [-0.009, 0.501], [0, 0.4995], [0.009, 0.501], [0.021, 0.508]]], G, [tint(skin, 0.62, 0.3, 0.25), tint(skin, 0.2, 0.08, 0.07), (x) => tint(skin, 0.86 + 5 * x, 0.46 + 2 * x, 0.38)]);
  }
  // Hair, cap, beard: from a dark edge to a sheen and strands.
  const arc = (rx, ry, y0, n, bend = () => 0, from = Math.PI, to = 0) => Array.from({ length: n }, (_, i) => {
    const t = from + ((to - from) * i) / (n - 1);
    return [rx * Math.cos(t) * (1 + 0), y0 + ry * Math.sin(t) + bend(i / (n - 1))];
  });
  const sheen = (k) => (x, y) => scale3(hair, k * (0.6 + 3.4 * clamp01(x + 0.13)) * (1 + 0.16 * uneven(x * 3, y)));
  const K = zc + 0.0112;
  if (who === 1) {
    for (const s of [-1, 1]) strip(m, [[[s * 0.112, 0.57], [s * 0.118, 0.66]], [[s * 0.095, 0.585], [s * 0.095, 0.66]]], K, [sheen(0.7), sheen(1)]);
    const crown = (k) => (x) => scale3(coat, k * (0.55 + 2.9 * clamp01(x + 0.16)));
    const line = (w, y, dome) => (far ? [-1, 0, 1] : [-1, -0.6, -0.2, 0.2, 0.6, 1]).map((t) => [w * t, y + dome * (1 - t * t)]);
    strip(m, [line(0.126, 0.668, 0.012), line(0.13, 0.7, 0.012), line(0.166, 0.752, 0.012), line(0.156, 0.776, 0.016), line(0.1, 0.79, 0.018)], K, [crown(0.42), crown(0.7), crown(1.05), crown(1.55), crown(0.95)]);
    if (!far) stroke(m, line(0.13, 0.697, 0.012), 0.009, zc + 0.012, (x) => scale3(gold, 0.55 + 2.6 * clamp01(x + 0.14)), true);
    const peak = (w, y, dome) => (far ? [-1, 0, 1] : [-1, -0.7, -0.35, 0, 0.35, 0.7, 1]).map((t) => [w * t, y - dome * (1 - t * t)]);
    strip(m, [peak(0.128, 0.68, -0.002), peak(0.126, 0.664, 0.016), peak(0.108, 0.652, 0.022)], zc + 0.0128, [hex('#14120f'), (x) => scale3(hex('#6d6a64'), 0.25 + 3.4 * clamp01(x + 0.02)), hex('#0c0a08')]);
    if (!far) patch(m, [[0, 0.755], [0.021, 0.742], [0.017, 0.722], [0, 0.71], [-0.017, 0.722], [-0.021, 0.742]], [0.004, 0.736], zc + 0.0136, (x) => (x === 0.004 ? goldLit : scale3(gold, 0.6 + 14 * Math.max(0, x))));
    return;
  }
  const n = far ? 7 : 13;
  const part = who === 0 ? (t) => 0.016 * Math.exp(-(((t - 0.68) / 0.07) ** 2)) - 0.012 * Math.sin(t * Math.PI * 3) : (t) => 0.03 * Math.sin(t * Math.PI) ** 6;
  const rows = [arc(0.103, who === 0 ? 0.078 : 0.088, 0.592, n, part), arc(0.114, who === 0 ? 0.13 : 0.124, 0.59, n, (t) => part(t) * 0.5), arc(0.12, who === 0 ? 0.168 : 0.15, 0.585, n)];
  strip(m, rows, K, [sheen(0.62), sheen(1.35), sheen(0.55)]);
  if (!far) for (let i = 1; i < n - 1; i++) stroke(m, [rows[0][i], [(rows[1][i][0] * 2 + rows[1][i + 1][0]) / 3, rows[1][i][1]], rows[2][i + (i < n / 2 ? 1 : 0)]].map(([x, y]) => [x * 0.985, y * 0.998]), 0.0062, zc + 0.012, (x, y) => scale3(sheen(1)(x, y), i % 2 ? 1.65 : 0.5));
  if (who !== 2) return;
  const beard = [arc(0.1, 0.045, 0.545, n, undefined, Math.PI, TAU), arc(0.108, 0.1, 0.54, n, undefined, Math.PI, TAU), arc(0.098, 0.15, 0.545, n, (t) => 0.006 * Math.sin(t * 37), Math.PI, TAU)];
  strip(m, beard, K, [sheen(0.8), sheen(1.4), sheen(0.62)]);
  if (!far) for (let i = 1; i < n - 1; i++) stroke(m, [beard[0][i], beard[1][i], [beard[2][i][0] * 0.93, beard[2][i][1] + 0.006]], 0.0075, zc + 0.012, (x, y) => scale3(sheen(1)(x, y), i % 2 ? 1.6 : 0.6));
  for (const s of [-1, 1]) strip(m, [[[0, 0.541], [s * 0.022, 0.541], [s * 0.044, 0.528], [s * 0.066, 0.508]], [[0, 0.522], [s * 0.02, 0.518], [s * 0.042, 0.511], [s * 0.066, 0.506]]], zc + 0.0128, [sheen(1.7), sheen(0.75)]);
}

/**
 * A moulded frame round x0 to x1, y0 to y1: `profile` gives its steps from the outer edge in, [how far in, z], and each side is lit by the way it
 * faces. `outer`: the edge towards the wall, down to this z.
 */
export function mouldedFrame(m, x0, y0, x1, y1, profile, colour, outer = null) {
  const ring = ([t, z]) => [[x0 + t, y0 + t, z], [x1 - t, y0 + t, z], [x1 - t, y1 - t, z], [x0 + t, y1 - t, z]];
  const rows = [...(outer === null ? [] : [ring([profile[0][0], outer])]), ...profile.map(ring)];
  for (let k = 0; k + 1 < rows.length; k++) for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const out = [[0, -1], [1, 0], [0, 1], [-1, 0]][i];
    const [a, b, c, d] = [rows[k][i], rows[k][j], rows[k + 1][j], rows[k + 1][i]];
    const dz = c[2] - b[2];
    const run = Math.hypot(c[0] - b[0], c[1] - b[1]) / Math.SQRT2;
    // How it leans: towards the outside where it rises inwards.
    const lean = run < 1e-6 ? 1 : dz / Math.hypot(dz, run);
    const light = out[0] * 0.45 + out[1] * 0.7;
    const tone = clamp01(0.62 + 0.5 * lean * light + 0.2 * (1 - Math.abs(lean)));
    quadN(m, a, b, c, d, [out[0] * lean, out[1] * lean, run < 1e-6 ? 0 : 1], scale3(colour, 0.35 + 0.95 * tone));
  }
}

/** Written lines in letters too small to read: words of uneven length with gaps, `h` tall, from the reader's left. */
export function scribble(m, xLeft, y, width, h, z, colour, seed, broken = 1) {
  let x = 0;
  let k = 0;
  while (x < width - h) {
    const w = Math.min(width - x, h * (1.6 + 3.2 * Math.abs(Math.sin(seed * 12.9 + k * 4.7))));
    // (A word: its letters' band, and one or two taller strokes in it.)
    quadN(m, [xLeft - x - w, y, z], [xLeft - x, y, z], [xLeft - x, y + h * 0.62, z], [xLeft - x - w, y + h * 0.62, z], FRONT, colour);
    if (broken && w > h * 2) {
      const u = x + w * (0.15 + 0.6 * Math.abs(Math.sin(seed + k * 2.3)));
      quadN(m, [xLeft - u - h * 0.22, y + h * 0.62, z], [xLeft - u, y + h * 0.62, z], [xLeft - u, y + h, z], [xLeft - u - h * 0.22, y + h, z], FRONT, colour);
    }
    x += w + h * 0.75;
    k++;
  }
}

/** Cut letters on the plane z for a reader in front, centred on (x, y): kit/lettering.mjs's. */
export function words(m, text, x, y, h, z, colour, most = Infinity) {
  frontLetters(m, text, x, y, Math.min(h, most / engravedWidth(text, 1)), z, colour);
}

// ---------------------------------------------------------------- the wall map

/** Islands nobody will find: middle, half width and height, corners near by, how wild the coast, shift. */
const ISLES = [
  [-0.6, 0.93, 0.36, 0.3, 32, 1, 0.6],
  [0.54, 0.98, 0.41, 0.29, 32, 1, 4.1],
  [-0.12, 0.36, 0.22, 0.1, 20, 0.8, 2.2],
  [0.3, 0.42, 0.1, 0.075, 14, 0.7, 5.3],
  [0.0, 1.31, 0.09, 0.055, 14, 0.7, 1.1],
  [-0.12, 0.82, 0.05, 0.035, 10, 0.5, 3.2],
];
const coastOf = ([cx, cy, a, b, , wild, p], n) => Array.from({ length: n }, (_, i) => {
  const t = (i / n) * TAU;
  const k = 1 + wild * (0.13 * Math.sin(3 * t + p) + 0.1 * Math.sin(5 * t + p * 2.3) + (n > 12 ? 0.055 * Math.sin(9 * t + p * 3.1) + 0.035 * Math.sin(16 * t + p) : 0));
  return [cx + a * k * Math.cos(t), cy + b * k * Math.sin(t)];
});

/** The map's sheet on the plane z, ±X wide and y0 to y1: paper, sea, islands with coast, hills, rivers and names. `level` 2 is a few plain patches. */
export function islandMap(m, X, y0, y1, z, look, level) {
  const paper = hex('#e0d2ae');
  const sea = hex(look.sea ?? '#9fbcc0');
  const ink = hex('#4d4234');
  const [sand, low, high, ridge] = ['#d8c48e', '#a3b07a', '#c3a56a', '#8d6f4a'].map(hex);
  const [sx, s0, s1] = [X - 0.07, y0 + 0.07, y1 - 0.07];
  const plate = (a, b, c, d, zz, col) => strip(m, [[[a, b], [c, b]], [[a, d], [c, d]]], zz, [col, col]);
  const water = (x, y) => scale3(mix3(sea, hex('#6f9aa6'), 0.55 * clamp01((x / sx) ** 2 * 0.6 + (((y - 0.8) / 0.7) ** 2) * 0.5)), 1 + 0.03 * uneven(x * 0.3, y * 0.3));
  const land = (t) => (t > 0.97 ? sand : t > 0.6 ? low : t > 0.3 ? high : ridge);
  if (level >= 1) {
    plate(-X, y0, X, y1, z, paper);
    plate(-sx, s0, sx, s1, z + 0.004, water(0.5, 0.8));
    ISLES.slice(0, level >= 2 ? 3 : 5).forEach((isle, k) => {
      const pts = coastOf(isle, level >= 2 ? 6 : k < 2 ? 14 : 7);
      patch(m, pts, isle.slice(0, 2), z + 0.008 + k * 0.0012, (x, y) => (Math.hypot(x - isle[0], y - isle[1]) < 1e-6 ? mix3(high, ridge, 0.6) : mix3(low, sand, 0.2)), level === 1 && k < 2 ? [0.55, 1] : [1]);
    });
    return;
  }
  const grid = (nx, ny) => Array.from({ length: ny + 1 }, (_, k) => Array.from({ length: nx + 1 }, (_, i) => [-sx + (2 * sx * i) / nx, s0 + ((s1 - s0) * k) / ny]));
  // The paper's edge, browner towards the corners.
  const aged = (x, y) => scale3(paper, 1 - 0.22 * clamp01(Math.abs(x) / X - 0.55) - 0.2 * clamp01(Math.abs(y - (y0 + y1) / 2) / 0.8 - 0.6) + 0.04 * uneven(x, y));
  const paperRows = [y0, (y0 + y1) / 2, y1].map((y) => [-X, -X / 2, 0, X / 2, X].map((x) => [x, y]));
  strip(m, paperRows, z, paperRows.map(() => aged));
  strip(m, grid(8, 5), z + 0.004, Array(6).fill(water));
  for (const x of [-0.75, -0.375, 0, 0.375, 0.75]) stroke(m, [[x, s0], [x * 0.985, 0.8], [x, s1]], 0.0045, z + 0.0052, scale3(sea, 0.8), true);
  for (const y of [0.45, 0.8, 1.15]) stroke(m, [[-sx, y], [0, y - 0.012], [sx, y]], 0.0045, z + 0.0062, scale3(sea, 0.8), true);
  ISLES.forEach((isle) => {
    const [cx, cy, , , n] = isle;
    const pts = coastOf(isle, n);
    const big = n >= 20;
    const out = (k) => [...pts, pts[0]].map(([x, y]) => [Math.max(-sx, Math.min(sx, cx + (x - cx) * k)), cy + (y - cy) * k]);
    // Shoal water round the coast, the coast's line, then the land rising to its ridge.
    strip(m, [out(big ? 1.17 : 1.3), out(big ? 1.02 : 1.05)], z + 0.0076, [water, hex('#cfe0d6')]);
    strip(m, [out(big ? 1.02 : 1.05), out(1)], z + 0.0076, [ink, ink]);
    const parts = big ? [0.3, 0.62, 0.95, 1] : [0.6, 1];
    const reach = (x, y) => {
      const t = Math.atan2(y - cy, x - cx);
      const i = Math.round((t / TAU) * n + n) % n;
      return pts.length ? Math.hypot(x - cx, y - cy) / Math.max(1e-6, Math.hypot(pts[i][0] - cx, pts[i][1] - cy)) : 0;
    };
    patch(m, pts, [cx, cy], z + 0.0086, (x, y) => scale3(land(reach(x, y)), 1 + 0.09 * uneven(x * 0.7, y * 0.7) + 0.35 * (x - cx)), parts);
  });
  const Z = z + 0.0098;
  // Hills as an old map draws them: a lit side and a shaded one.
  const hills = [[-0.78, 1.03], [-0.71, 1.06], [-0.64, 1.04], [-0.57, 1.0], [-0.5, 0.97], [-0.67, 0.97], [0.36, 1.06], [0.44, 1.09], [0.52, 1.07], [0.6, 1.03], [0.68, 1.04], [0.76, 1.0], [0.5, 1.0], [-0.16, 0.38], [-0.09, 0.39]];
  hills.forEach(([x, y], k) => {
    const h = 0.05 + 0.018 * Math.abs(uneven(k, k));
    triN(m, [x + 0.034, y, Z], [x, y, Z], [x + 0.004, y + h, Z], FRONT, hex('#ead9ae'));
    triN(m, [x, y, Z], [x - 0.036, y - 0.003, Z], [x + 0.004, y + h, Z], FRONT, hex('#6b5138'));
  });
  for (const [k, [x, y]] of [[-0.86, 0.9], [-0.8, 0.87], [-0.4, 1.0], [-0.36, 0.95], [0.27, 1.0], [0.29, 1.06], [0.8, 1.1], [0.84, 1.05], [0.62, 1.17]].entries()) patch(m, oval(x, y, 0.023, 0.017, 6), [x + 0.006, y + 0.005], Z, (u) => (u === x + 0.006 ? hex('#8fa468') : scale3(hex('#5d7a46'), k % 2 ? 1 : 0.86)));
  for (const line of [[[-0.52, 0.94], [-0.45, 0.88], [-0.44, 0.82], [-0.35, 0.8]], [[0.4, 1.03], [0.33, 0.98], [0.32, 0.92], [0.23, 0.9]], [[0.74, 0.99], [0.8, 0.96], [0.83, 0.9], [0.9, 0.89]]]) stroke(m, line, 0.011, Z, hex('#6f9fae'), true);
  const red = hex('#a5342c');
  // The ship's way, dashed, and the harbours.
  const way = [[-0.47, 0.72], [-0.3, 0.66], [-0.12, 0.6], [0.06, 0.6], [0.2, 0.67], [0.31, 0.78]];
  for (let i = 0; i + 1 < way.length; i++) for (const [p, q] of [[0.04, 0.38], [0.54, 0.88]]) {
    const on = (t) => [way[i][0] + (way[i + 1][0] - way[i][0]) * t, way[i][1] + (way[i + 1][1] - way[i][1]) * t];
    stroke(m, [on(p), on(q)], 0.014, Z, red, true);
  }
  for (const [x, y] of [[-0.49, 0.74], [0.33, 0.81], [-0.84, 0.96], [0.84, 0.94], [-0.02, 0.36]]) patch(m, oval(x, y, 0.0125, 0.0125, 4, 0.78), [x, y], z + 0.0106, red);
  const name = (text, x, y, h, c = ink) => words(m, text, x, y, h, z + 0.0112, c);
  name('HALDERSBY', -0.66, 0.775, 0.04);
  name('FENMARROW', 0.58, 0.79, 0.04);
  name('CORVANE SOUND', 0.0, 0.5, 0.036, scale3(hex('#4f7480'), 0.8));
  // A compass rose of eight points in a ring; the inner line of the border.
  const [rx, ry] = [0.88, 0.36];
  strip(m, [oval(rx, ry, 0.098, 0.098, 16), oval(rx, ry, 0.09, 0.09, 16)].map((l) => [...l, l[0]]), Z, [ink, ink]);
  for (let k = 0; k < 8; k++) {
    const t = (k * Math.PI) / 4 + Math.PI / 2;
    const L = k % 2 ? 0.078 : 0.132;
    const p = (u, v) => [rx + Math.cos(t) * u - Math.sin(t) * v, ry + Math.sin(t) * u + Math.cos(t) * v, z + (k % 2 ? 0.0106 : 0.0114)];
    triN(m, p(0, 0), p(0.026, 0.026), p(L, 0), FRONT, k === 0 ? red : ink);
    triN(m, p(0, 0), p(0.026, -0.026), p(L, 0), FRONT, k === 0 ? scale3(red, 1.5) : paper);
  }
  const edge = [[-sx + 0.012, s0 + 0.012], [sx - 0.012, s0 + 0.012], [sx - 0.012, s1 - 0.012], [-sx + 0.012, s1 - 0.012]];
  for (let i = 0; i < 4; i++) {
    const [[ax, ay], [bx, by]] = [edge[i], edge[(i + 1) % 4]];
    stroke(m, i % 2 ? [[ax, ay + (by > ay ? 0.005 : -0.005)], [bx, by - (by > ay ? 0.005 : -0.005)]] : [[ax, ay], [bx, by]], 0.01, z + 0.0112, ink, true);
  }
}

/** The cord a rolled map or a picture hangs by: from two places on its rod up to a nail. */
export function hangingCord(m, x, y, z, rise, colour) {
  for (const s of [-1, 1]) bar(m, [s * x, y, z], [0, y + rise, z], 0.008, colour);
}

/** What a bronze plate says, on the plane z: a heading, a rule, `lines` lines of names too small to read, four bolts. */
export function plateText(m, x0, y0, x1, y1, z, heading, metal, seed, lines = 7) {
  const [cx, w, h] = [(x0 + x1) / 2, x1 - x0, y1 - y0];
  // (The heading is rubbed bright, to be read from three metres; the names under it stay in the plate's own tone.)
  const [lit, cut] = [mix3(scale3(metal, 2.4), hex('#f3dfae'), 0.62), scale3(metal, 2)];
  words(m, heading, cx, y1 - h * 0.17, 0.042, z, lit, w * 0.7);
  stroke(m, [[x0 + w * 0.2, y1 - h * 0.215], [cx, y1 - h * 0.215], [x1 - w * 0.2, y1 - h * 0.215]], 0.008, z, lit);
  for (let k = 0; k < lines; k++) scribble(m, x1 - w * 0.17, y1 - h * (0.31 + (k * 0.58) / lines), w * (0.52 + 0.14 * Math.abs(Math.sin(seed + k * 1.9))), 0.024, z, cut, seed + k * 3.7, 0);
  for (const u of [-1, 1]) for (const v of [-1, 1]) {
    const [x, y] = [cx + u * (w / 2 - 0.052), (y0 + y1) / 2 + v * (h / 2 - 0.052)];
    patch(m, oval(x, y, 0.011, 0.011, 6), [x + 0.003, y + 0.003], z + 0.002, (a) => (a === x + 0.003 ? scale3(metal, 2.6) : scale3(metal, 0.5)));
  }
}

/**
 * Our crest on a wall board as painted relief: the shield's gilt rim with a lit and a shaded side, the silver field and the chief shaded across, the
 * chevron with its ridge, faceted stars, the open book with its pages. `P(x, y, layer)` places a point, in the layers the plain crest has.
 */
export function crestInRelief(m, W, H, outline, P, { field, metal, silver }) {
  const put = (pts, layer, colour) => {
    const ids = pts.map(([x, y]) => m.vertex(P(x, y, layer), FRONT, [0, 0], at(colour, x, y)));
    for (let i = 1; i + 1 < ids.length; i++) {
      const [a, b, c] = [pts[0], pts[i], pts[i + 1]];
      if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0) m.tri(ids[0], ids[i], ids[i + 1]);
      else m.tri(ids[0], ids[i + 1], ids[i]);
    }
  };
  // The rim: an outer slope, a crown, an inner slope, each side by the way it faces.
  const mid = [0, H * 0.52];
  const at2 = (k) => outline(W * k, H * (1 - (1 - k) * 0.83)).map(([x, y]) => [x, y + H * (1 - k) * 0.5]);
  const rings = [1, 0.965, 0.925, 0.88].map(at2);
  const n = rings[0].length;
  for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const [a, b] = [rings[k][i], rings[k][j]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    let out = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
    if (out[0] * ((a[0] + b[0]) / 2 - mid[0]) + out[1] * ((a[1] + b[1]) / 2 - mid[1]) < 0) out = scale3([...out, 0], -1);
    const lean = [1, 0, -1][k] * (out[0] * 0.5 + out[1] * 0.75);
    put([a, b, rings[k + 1][j], rings[k + 1][i]], 0, scale3(metal, 0.85 + 0.75 * lean + (k === 1 ? 0.35 : 0)));
  }
  const inner = rings[3];
  const shade = (c, lo, hi) => (x, y) => scale3(c, lo + (hi - lo) * clamp01(0.5 + 0.42 * (x / (W / 2)) + 0.45 * (y / H - 0.5)));
  put(inner, 1, shade(silver, 0.62, 1.08));
  const X = inner[inner.length - 1][0] > 0 ? Math.max(...inner.map(([x]) => x)) : (W * 0.88) / 2;
  const top = Math.max(...inner.map(([, y]) => y));
  const [cw, peak, foot] = [H * 0.09, H * 0.62, H * 0.36];
  const chief = shade(field, 0.6, 1.5);
  put([[-X, top], [0, peak + cw], [0, top]], 2, chief);
  put([[X, top], [0, top], [0, peak + cw]], 2, chief);
  for (const s of [-1, 1]) {
    put([[s * X, top], [s * X, foot + cw], [0, peak + cw]], 2, chief);
    // A chevron's arm: its upper slope in the light, its lower one in shade.
    put([[s * X, foot + cw * 0.5], [s * X, foot + cw], [0, peak + cw], [0, peak + cw * 0.5]], 3, scale3(metal, s > 0 ? 1.6 : 1.15));
    put([[s * X, foot], [s * X, foot + cw * 0.5], [0, peak + cw * 0.5], [0, peak]], 3, scale3(metal, s > 0 ? 0.72 : 0.5));
    // A star of ten facets.
    const [sx, sy, R] = [s * X * 0.48, H * 0.8, H * 0.095];
    for (let k = 0; k < 10; k++) {
      const q = (i, r) => [sx + r * Math.sin((i * Math.PI) / 5), sy + r * Math.cos((i * Math.PI) / 5)];
      const [a, b] = [q(k, k % 2 ? R * 0.42 : R), q(k + 1, k % 2 ? R : R * 0.42)];
      const face = Math.sin(((k + 0.5) * Math.PI) / 5) * 0.55 + Math.cos(((k + 0.5) * Math.PI) / 5) * 0.6 + (k % 2 ? -0.32 : 0.32);
      put([[sx, sy], a, b], 4, scale3(metal, 1.08 + 0.62 * face));
    }
    // The book: its cover's edge, a page bent up from the spine, lines on it.
    const [bw, by, bh] = [X * 0.44, H * 0.2, H * 0.135];
    put([[0, by - 0.012], [s * (bw + 0.014), by + bh * 0.2 - 0.012], [s * (bw + 0.014), by + bh * 1.25], [0, by + bh]], 2, scale3(field, s > 0 ? 1.25 : 0.8));
    const leaf = (t, u) => [s * bw * t, by + bh * (0.12 * Math.sin(t * 2.6) + 0.13 * t + 0.04) + bh * 0.94 * u];
    for (let i = 0; i < 3; i++) {
      const tone = (t) => scale3(hex('#efe6cd'), (s > 0 ? 1 : 0.78) * (0.55 + 0.62 * Math.sin(Math.min(1, t * 1.15 + 0.12) * 1.7)));
      const [t0, t1] = [i / 3, (i + 1) / 3];
      put([leaf(t0, 0), leaf(t1, 0), leaf(t1, 1), leaf(t0, 1)], 3, (x) => tone(Math.abs(x) / bw));
    }
    for (let i = 0; i < 4; i++) {
      const u = 0.2 + i * 0.19;
      put([leaf(0.16, u), leaf(0.84 - 0.16 * (i % 2), u), leaf(0.84 - 0.16 * (i % 2), u + 0.055), leaf(0.16, u + 0.055)], 4, hex('#6d6350'));
    }
  }
  put([[-0.007, H * 0.2 - 0.012], [0.007, H * 0.2 - 0.012], [0.007, H * 0.335 + 0.006], [-0.007, H * 0.335 + 0.006]], 4, scale3(metal, 1.2));
}

/**
 * A printed or written sheet pinned to a board: middle (cx, cy), `w` x `h`, turned by `turn`, on the plane `z` of a face that looks towards `dir`
 * (1 or −1 along z). `kind`: 0 a letter, 1 a notice with a heading, 2 one with a drawing, 3 a time-table.
 */
export function pinnedSheet(m, cx, cy, w, h, z, dir, turn, paper, kind, seed) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const N = [0, 0, dir];
  const q = (pts, dz, colour) => {
    const p3 = pts.map(([u, v]) => [cx + dir * (u * c - v * s), cy + u * s + v * c, z + dir * dz]);
    const cols = pts.map(([u, v]) => at(colour, u, v));
    const ids = p3.map((p, i) => m.vertex(p, N, [0, 0], cols[i]));
    const turned = ((p3[1][0] - p3[0][0]) * (p3[2][1] - p3[0][1]) - (p3[1][1] - p3[0][1]) * (p3[2][0] - p3[0][0])) * dir > 0;
    for (let i = 1; i + 1 < ids.length; i++) if (turned) m.tri(ids[0], ids[i], ids[i + 1]);
    else m.tri(ids[0], ids[i + 1], ids[i]);
  };
  const [a, b] = [w / 2, h / 2];
  const ink = hex('#3a3732');
  // (Its lower corner has come loose: a lighter fold over its own shade.)
  const fold = kind === 0 || kind === 2 ? 0.045 : 0;
  q(fold ? [[-a, -b], [a - fold, -b], [a, -b + fold], [a, b], [-a, b]] : [[-a, -b], [a, -b], [a, b], [-a, b]], 0, (u, v) => scale3(paper, 0.94 + 0.1 * (v / b) + 0.05 * (u / a)));
  if (fold) q([[a - fold, -b], [a, -b + fold], [a - fold * 1.05, -b + fold * 1.1]], 0.0012, scale3(paper, 0.66));
  const line = (u0, u1, v, t, k = 1) => q([[u0, v], [u1, v], [u1, v + t], [u0, v + t]], 0.0012, scale3(ink, k));
  const long = (k) => a * (1.5 + 0.22 * Math.abs(Math.sin(seed * 3.1 + k * 2.3)));
  if (kind === 1) {
    const red = hex('#9a342c');
    q([[-a * 0.82, b * 0.52], [a * 0.82, b * 0.52], [a * 0.82, b * 0.8], [-a * 0.82, b * 0.8]], 0.0012, red);
    for (let k = 0; k < 3; k++) q([[-a * 0.62 + k * a * 0.45, b * 0.6], [-a * 0.32 + k * a * 0.45, b * 0.6], [-a * 0.32 + k * a * 0.45, b * 0.72], [-a * 0.62 + k * a * 0.45, b * 0.72]], 0.0022, scale3(paper, 0.95));
    for (let k = 0; k < 4; k++) line(-a * 0.8, -a * 0.8 + long(k), b * (0.26 - k * 0.28), 0.011, 1.5);
  } else if (kind === 2) {
    // A lake under hills and a sun.
    q([[-a * 0.8, -b * 0.1], [a * 0.8, -b * 0.1], [a * 0.8, b * 0.76], [-a * 0.8, b * 0.76]], 0.0012, (u, v) => mix3(hex('#dfe6df'), hex('#8fb2c4'), clamp01(v / b)));
    q([[-a * 0.8, -b * 0.1], [a * 0.1, -b * 0.1], [-a * 0.4, b * 0.44]], 0.0022, hex('#5f7f5a'));
    q([[-a * 0.2, -b * 0.1], [a * 0.8, -b * 0.1], [a * 0.36, b * 0.32]], 0.003, hex('#486a52'));
    for (let k = 0; k < 3; k++) line(-a * 0.8, -a * 0.8 + long(k), b * (-0.36 - k * 0.2), 0.011, 1.5);
  } else if (kind === 3) {
    for (let k = 0; k < 6; k++) line(-a * 0.82, a * 0.82, b * (0.6 - k * 0.25), 0.004, 1.8);
    for (const u of [-0.3, 0.26]) q([[a * u, -b * 0.65], [a * u + 0.004, -b * 0.65], [a * u + 0.004, b * 0.6], [a * u, b * 0.6]], 0.0018, scale3(ink, 1.8));
    line(-a * 0.5, a * 0.5, b * 0.72, 0.02);
    for (let k = 0; k < 5; k++) line(-a * 0.76, -a * 0.42, b * (0.43 - k * 0.25), 0.012, 1.3);
  } else {
    line(a * 0.1, a * 0.78, b * 0.7, 0.01, 1.4);
    for (let k = 0; k < 6; k++) line(-a * 0.8, -a * 0.8 + long(k) * (k === 5 ? 0.45 : 1), b * (0.44 - k * 0.2), 0.009, 1.5);
  }
  // The pin.
  const [px, py] = [0, b * 0.9];
  const pin = [hex('#b03a30'), hex('#c9a23a'), hex('#33608a')][Math.abs(Math.round(seed)) % 3];
  const ringed = Array.from({ length: 6 }, (_, k) => [px + 0.009 * Math.cos((k / 6) * TAU), py + 0.009 * Math.sin((k / 6) * TAU)]);
  for (let k = 0; k < 6; k++) q([[px, py + 0.002], ringed[k], ringed[(k + 1) % 6]], 0.0034, (u, v) => (u === px && v === py + 0.002 ? scale3(pin, 1.8) : scale3(pin, 0.6)));
}
