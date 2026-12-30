// A school's fittings drawn close: the washstand with its mirror (`sinkmirror`), what is written on a chalkboard and lies on its ledge, a wrought
// chandelier's candles, bowl and chains, the cast parts of an iron fence. Their far shapes and their sizes stay with the pieces themselves
// (kit/academy.mjs, school.mjs, messhall.mjs, fence.mjs).

import { norm } from '../env/mesh.mjs';
import { bare, box, clamp01, cyl, hex, lathe, mix3, quadN, scale3 } from './geom.mjs';
import { engravedWidth, frontLetters } from './lettering.mjs';
import { mouldedFrame, strip, stroke } from './paintwork.mjs';
import { polished } from './polish.mjs';

const TAU = Math.PI * 2;
const shiny = (metal) => (p, n) => polished(metal, n ?? [0, 0, 1]);

/** A bent round bar along `pts`, `r` thick at each (one number or one for each point), in `seg` sides, smooth. */
export function tube(m, pts, r, seg, colour) {
  const col = typeof colour === 'function' ? colour : () => colour;
  let side = null;
  const rings = pts.map((p, i) => {
    const [a, b] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]];
    const t = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    const from = side ?? (Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]);
    const k = from[0] * t[0] + from[1] * t[1] + from[2] * t[2];
    side = norm([from[0] - t[0] * k, from[1] - t[1] * k, from[2] - t[2] * k]);
    const up = [t[1] * side[2] - t[2] * side[1], t[2] * side[0] - t[0] * side[2], t[0] * side[1] - t[1] * side[0]];
    const rad = Array.isArray(r) ? r[i] : r;
    return Array.from({ length: seg + 1 }, (_, j) => {
      const w = (j / seg) * TAU;
      const n = [0, 1, 2].map((c) => side[c] * Math.cos(w) + up[c] * Math.sin(w));
      const q = [p[0] + n[0] * rad, p[1] + n[1] * rad, p[2] + n[2] * rad];
      return m.vertex(q, n, [0, 0], col(q, n));
    });
  });
  for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < seg; j++) m.quad(rings[i][j], rings[i][j + 1], rings[i + 1][j + 1], rings[i + 1][j]);
}

/** A knob standing out along +z from (x, y, z): its foot, neck and head. */
function knob(m, x, y, z, r, reach, colour) {
  const rows = [[0.55, 0], [1, 0.6], [0.8, 0.92], [0.02, 1]];
  const seg = 6;
  const ids = rows.map(([k, t], i) => Array.from({ length: seg + 1 }, (_, j) => {
    const w = (j / seg) * TAU;
    const n = norm([Math.cos(w), Math.sin(w), [0, 0.2, 1.2, 9][i]]);
    return m.vertex([x + Math.cos(w) * r * k, y + Math.sin(w) * r * k, z + reach * t], n, [0, 0], colour(null, n));
  }));
  for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j < seg; j++) m.quad(ids[i][j], ids[i][j + 1], ids[i + 1][j + 1], ids[i + 1][j]);
}

/** A framed and fielded front (a door, a drawer) on the plane z: stiles and rails proud by `t`, a slope, a field raised in the middle. */
function fielded(m, x0, y0, x1, y1, z, t, rail, colour) {
  mouldedFrame(m, x0, y0, x1, y1, [[0, z + t * 0.7], [0.004, z + t], [rail, z + t], [rail + 0.012, z + t * 0.25]], colour, z);
  const a = rail + 0.012;
  mouldedFrame(m, x0 + a, y0 + a, x1 - a, y1 - a, [[0, z + t * 0.25], [0.012, z + t * 0.25], [0.028, z + t * 0.8]], colour);
  const b = a + 0.028;
  strip(m, [[[x0 + b, y0 + b], [x1 - b, y0 + b]], [[x0 + b, y1 - b], [x1 - b, y1 - b]]], z + t * 0.8, [scale3(colour, 0.95), scale3(colour, 1.08)]);
}

/**
 * The washstand near by, in the places of the plain one (kit/academy.mjs, `p`: its measures and colours): a plinth, two fielded doors under a drawer
 * front, a counter with a rounded edge, an oval basin let into it, an arched tap with two cross handles, a framed mirror with a bevelled edge. With
 * `door: 'panel'` (a kitchen's) two fielded doors hang there in place of the mirror.
 */
export function fineWashstand(m, { X, Z, vh, mirror: [mw, my0, my1, md], basin: [bw, bd], door, tones, glassOn }) {
  const { wood, top, basin, metal, frame } = tones;
  const MX = mw / 2;
  const ct = 0.04;
  const zd = Z - 0.035;
  box(m, [-X + 0.01, 0, -Z], [X - 0.01, 0.08, Z - 0.06], scale3(wood, 0.5), ['ny', 'nz']);
  box(m, [-X, 0.08, -Z], [X, vh - ct, zd], (p, n) => scale3(wood, n[2] > 0.5 ? 0.62 : 0.94 + 0.06 * (p[1] / vh)), ['ny', 'nz', 'py']);
  // (Its lid leaves the basin's hole open: whole, it stood in the bowl as a second floor.)
  const [hx, h0, h1, yl] = [bw / 2, -Z + 0.12, -Z + 0.12 + bd, vh - ct];
  for (const [x0, z0, x1, z1] of [[-X, -Z, X, h0], [-X, h1, X, zd], [-X, h0, -hx, h1], [hx, h0, X, h1]]) quadN(m, [x0, yl, z0], [x1, yl, z0], [x1, yl, z1], [x0, yl, z1], [0, 1, 0], scale3(wood, 0.7));
  // Under the counter a drawer's front, below it two doors.
  const yd = vh - ct - 0.155;
  fielded(m, -X + 0.02, yd, X - 0.02, vh - ct - 0.018, zd, 0.017, 0.022, wood);
  for (const s of [-1, 1]) {
    fielded(m, s < 0 ? -X + 0.02 : 0.004, 0.105, s < 0 ? -0.004 : X - 0.02, yd - 0.014, zd, 0.017, 0.05, wood);
    bare(m, () => knob(m, s * 0.034, yd - 0.075, zd + 0.017, 0.013, 0.017, shiny(metal)));
  }
  bare(m, () => {
    // The counter: its front edge rounded, its top round the basin.
    const [cx, cz, rx, rz] = [0, -Z + 0.12 + bd / 2, bw / 2, bd / 2];
    const edge = [[vh - ct, Z - 0.012, -0.5, 0.85], [vh - ct * 0.72, Z, 0, 1], [vh - ct * 0.3, Z, 0.25, 0.97], [vh - 0.003, Z - 0.007, 0.75, 0.65], [vh, Z - 0.018, 1, 0]];
    for (let i = 0; i + 1 < edge.length; i++) {
      const [a, b] = [edge[i], edge[i + 1]];
      const q = [[-X, a], [X, a], [X, b], [-X, b]].map(([x, e]) => m.vertex([x, e[0], e[1]], norm([0, e[2], e[3]]), [0, 0], scale3(top, 0.82 + 0.26 * Math.max(0, e[2]))));
      m.quad(...q);
    }
    for (const s of [-1, 1]) quadN(m, [s * X, vh - ct, -Z], [s * X, vh - ct, Z - 0.012], [s * X, vh, Z - 0.018], [s * X, vh, -Z], [s, 0, 0], scale3(top, 0.86));
    const n = 16;
    const ring = (k, y) => Array.from({ length: n + 1 }, (_, i) => {
      const w = (i / n) * TAU;
      return [cx + Math.cos(w) * rx * k, y, cz + Math.sin(w) * rz * k];
    });
    const rim = ring(1, vh);
    const out = rim.map(([x, , z]) => {
      // (Out to the counter's edge the same way.)
      const [dx, dz] = [x - cx, z - cz];
      const [kx, kz] = [dx ? (dx > 0 ? X - cx : -X - cx) / dx : Infinity, dz ? (dz > 0 ? Z - 0.018 - cz : -Z - cz) / dz : Infinity];
      const k = Math.min(kx, kz);
      return [cx + dx * k, vh, cz + dz * k];
    });
    for (const [x, z] of [[X, Z - 0.018], [-X, Z - 0.018], [-X, -Z], [X, -Z]]) {
      let best = 0;
      out.forEach((p, i) => { if (Math.hypot(p[0] - x, p[2] - z) < Math.hypot(out[best][0] - x, out[best][2] - z)) best = i; });
      out[best] = [x, vh, z];
      if (best === 0 || best === n) out[0] = out[n] = [x, vh, z];
    }
    for (let i = 0; i < n; i++) quadN(m, rim[i], rim[i + 1], out[i + 1], out[i], [0, 1, 0], scale3(top, 1.05));
    // The basin: a rolled rim, then down into its bowl; the waste at the bottom.
    const rows = [[1.03, vh + 0.001, 1, 0.5], [1, vh + 0.009, 1.12, 1], [0.9, vh - 0.004, 1, 0.75], [0.74, vh - 0.075, 0.74, 0.8], [0.45, vh - 0.115, 0.66, 1], [0.1, vh - 0.12, 0.64, 1]];
    const ids = rows.map(([k, y, tone, up], r) => ring(k, y).map((p, i) => {
      const w = (i / n) * TAU;
      const dir = r < 2 ? 1 : -1;
      const nn = norm([Math.cos(w) * dir * (1.2 - up), up, Math.sin(w) * dir * (1.2 - up)]);
      return m.vertex(p, nn, [0, 0], scale3(basin, tone * (r > 1 ? 0.92 - 0.12 * Math.sin(w) : 1)));
    }));
    for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i < n; i++) m.quad(ids[r][i], ids[r + 1][i], ids[r + 1][i + 1], ids[r][i + 1]);
    const waste = m.vertexCount;
    lathe(m, [[0.03, vh - 0.114], [0.018, vh - 0.115], [0.002, vh - 0.117]], 6, (p) => (Math.hypot(p[0], p[2]) > 0.02 ? scale3(metal, 1.1) : scale3(metal, 0.2)));
    for (let v = waste; v < m.vertexCount; v++) m.P[v * 3 + 2] += cz;
    // The tap: a foot, an arched neck, two cross handles.
    const tz = cz - bd / 2 - 0.032;
    const sheen = shiny(metal);
    tube(m, [[0, vh, tz], [0, vh + 0.018, tz], [0, vh + 0.13, tz], [0, vh + 0.178, tz + 0.02], [0, vh + 0.186, tz + 0.07], [0, vh + 0.155, tz + 0.108], [0, vh + 0.135, tz + 0.115]], [0.024, 0.014, 0.0115, 0.011, 0.0105, 0.0105, 0.013], 6, sheen);
    for (const s of [-1, 1]) {
      const x = s * 0.115;
      tube(m, [[x, vh, tz], [x, vh + 0.014, tz], [x, vh + 0.052, tz], [x, vh + 0.06, tz]], [0.022, 0.012, 0.012, 0.002], 5, sheen);
      for (const [dx, dz] of [[1, 0], [0, 1]]) tube(m, [-1, 1].map((k) => [x + dx * k * 0.03, vh + 0.045, tz + dz * k * 0.03]), 0.0065, 4, sheen);
    }
  });
  // What hangs over it: the cabinet's body, and before it the mirror in its frame, or doors.
  const zc = -Z + md;
  box(m, [-MX, my0, -Z], [MX, my1, zc], (p, n) => scale3(frame, n[1] < -0.5 ? 0.6 : 0.96), ['nz']);
  if (door === 'panel') {
    for (const s of [-1, 1]) {
      fielded(m, s < 0 ? -MX : 0.003, my0, s < 0 ? -0.003 : MX, my1, zc, 0.014, 0.042, frame);
      bare(m, () => knob(m, s * 0.026, my0 + 0.075, zc + 0.012, 0.01, 0.007, shiny(metal)));
    }
    return;
  }
  const f = 0.042;
  mouldedFrame(m, -MX, my0, MX, my1, [[0, zc + 0.006], [0.006, zc + 0.016], [0.018, zc + 0.016], [0.028, zc + 0.008], [f, zc + 0.004]], frame, zc);
  bare(m, () => {
    // The glass's bevel: four slopes, each a little lighter or darker than the pane.
    const [a, b, c, d] = [-MX + f, my0 + f, MX - f, my1 - f];
    const e = 0.016;
    const z = zc + 0.0045;
    const pane = tones.glass;
    for (const [pts, k] of [[[[a, d], [c, d], [c - e, d - e], [a + e, d - e]], 1.35], [[[a, b], [c, b], [c - e, b + e], [a + e, b + e]], 0.72], [[[a, b], [a, d], [a + e, d - e], [a + e, b + e]], 0.86], [[[c, b], [c, d], [c - e, d - e], [c - e, b + e]], 1.2]]) quadN(m, ...pts.map(([x, y]) => [x, y, z]), [0, 0, 1], scale3(pane, k));
    glassOn(a + e, c - e, b + e, d - e, z);
    knob(m, MX - 0.021, (my0 + my1) / 2, zc + 0.0155, 0.007, 0.004, shiny(metal));
  });
}

/**
 * What a lesson leaves on a slate, on the plane z between x ±X and y0 to y1: a heading underlined, lines of running hand (loops that read as writing,
 * no words), a figure with its measures, and the cloud a duster leaves. `r`: the piece's own random stream.
 */
export function chalkWork(m, X, y0, y1, z, slate, chalk, lines, r) {
  const H = y1 - y0;
  const wiped = (x, y) => scale3(mix3(slate, chalk, 0.035 + 0.05 * clamp01(0.5 + 0.7 * Math.sin(x * 2.3 + y * 3.1) * Math.sin(x * 0.9 - y * 4.2 + 1))), 1);
  const [nx, ny] = [10, 4];
  strip(m, Array.from({ length: ny + 1 }, (_, k) => Array.from({ length: nx + 1 }, (_, i) => [-X + (2 * X * i) / nx, y0 + (H * k) / ny])), z, Array(ny + 1).fill(wiped));
  if (!lines) return;
  const pale = (k) => mix3(slate, chalk, k);
  // A line of running hand from the reader's left (+x): words of loops, tall strokes among them.
  const hand = (xl, y, long, h, k) => {
    let x = 0;
    while (x < long - 0.05) {
      const w = Math.min(long - x, h * r.range(1.6, 4.2));
      const n = Math.max(4, Math.round((w / h) * 2.8));
      const shape = [0, 0.62, 0.08, 0.5, 0.02, 1, 0.05, 0.42, 0.12, 0.58, 0, 0.5, -0.38, 0.48];
      const first = Math.floor(r.range(0, 7)) * 2;
      stroke(m, Array.from({ length: n + 1 }, (_, i) => [xl - x - (w * (i + (i % 2 ? 0.35 : 0) + r.range(-0.12, 0.12))) / n, y + h * shape[(first + i) % shape.length]]), 0.0085, z + 0.0016, pale(k), true);
      x += w + h * 0.7;
    }
  };
  const xl = X - 0.14;
  // (Capitals are cut letters laid flat; a formula everybody has seen.)
  const print = (text, left, y, h, k) => frontLetters(m, text, left - engravedWidth(text, h) / 2, y, h, z + 0.0016, pale(k));
  print('GEOMETRY', xl, y1 - 0.2, 0.075, 0.82);
  stroke(m, [[xl + 0.02, y1 - 0.225], [xl - 0.32, y1 - 0.231], [xl - 0.66, y1 - 0.222]], 0.009, z + 0.0016, pale(0.7), true);
  let fx = xl;
  for (const [k, letter] of ['A', 'B', 'C'].entries()) {
    print(letter, fx, y1 - 0.37, 0.07, 0.85);
    print('2', fx - 0.065, y1 - 0.33, 0.032, 0.85);
    if (k === 2) break;
    const [sx, sy] = [fx - 0.155, y1 - 0.337];
    if (k === 0) for (const [a, b] of [[[0.024, 0], [-0.024, 0]], [[0, 0.024], [0.0001, -0.024]]]) stroke(m, [[sx + a[0], sy + a[1]], [sx + b[0], sy + b[1]]], 0.0095, z + (a[0] ? 0.0016 : 0.0024), pale(0.85), true);
    else for (const d of [-0.011, 0.011]) stroke(m, [[sx + 0.024, sy + d], [sx - 0.024, sy + d]], 0.0085, z + 0.0016, pale(0.85), true);
    fx -= 0.25;
  }
  const room = Math.min(0.13, (H - 0.62) / Math.max(1, lines - 1));
  for (let i = 0; i < lines - 1; i++) hand(xl - 0.02, y1 - 0.52 - i * room, 0.8 + 0.3 * Math.abs(Math.sin(i * 2.1 + 1)), 0.055, 0.55 + 0.06 * (i % 2));
  // A right-angled figure with a circle about it and its letters' places.
  const [cx, cy, R] = [-X * 0.46, (y0 + y1) / 2 - 0.02, H * 0.29];
  const on = (w, k = 1) => [cx + R * k * Math.cos(w), cy + R * k * Math.sin(w)];
  stroke(m, Array.from({ length: 19 }, (_, i) => on((i / 18) * TAU)), 0.0075, z + 0.0016, pale(0.5), true);
  const tri = [on(Math.PI), on(0), on(1.05)];
  for (let i = 0; i < 3; i++) stroke(m, [tri[i], [(tri[i][0] + tri[(i + 1) % 3][0]) / 2, (tri[i][1] + tri[(i + 1) % 3][1]) / 2 + 0.002], tri[(i + 1) % 3]], 0.0095, z + 0.0024, pale(0.85), true);
  for (const [k, p] of [on(Math.PI, 1.1), on(0, 1.1), on(1.05, 1.13)].entries()) print('BAC'[k], p[0] + 0.017, p[1] - 0.022, 0.05, 0.8);
  hand(cx - R - 0.12, cy + 0.12, 0.26, 0.05, 0.6);
}

/** The ledge's things: sticks of chalk, a duster with its felt, dust where they lie. `y` the ledge's top, z0 to z1 its depth. */
export function chalkAndDuster(m, X, y, z0, z1, chalk, r) {
  const zc = (z0 + z1) / 2;
  bare(m, () => {
    const colours = [chalk, chalk, hex('#d9c878'), hex('#c98f88')];
    for (let i = 0; i < 4; i++) {
      const x = X * 0.55 - i * 0.13 + r.range(-0.03, 0.03);
      const long = 0.075 - 0.012 * i;
      cyl(m, 0, y + 0.0062, zc + r.range(-0.008, 0.008), x, x + long, 0.006, 6, colours[i], { caps: '01' });
    }
    const dx = -X * 0.5 + r.range(-0.15, 0.15);
    box(m, [dx, y, z0 + 0.004], [dx + 0.14, y + 0.016, z1 - 0.012], hex('#55585c'), ['ny', 'py']);
    quadN(m, [X * 0.62, y + 0.0008, z0 + 0.003], [X * 0.1, y + 0.0008, z0 + 0.003], [X * 0.14, y + 0.0008, z1 - 0.012], [X * 0.58, y + 0.0008, z1 - 0.012], [0, 1, 0], scale3(chalk, 0.62));
    const back = hex('#8a5c34');
    const [a, b, c, d] = [dx - 0.002, dx + 0.142, z0 + 0.002, z1 - 0.01];
    box(m, [a, y + 0.016, c], [b, y + 0.026, d], back, ['ny', 'py']);
    for (const [p, q, want] of [[[a, c], [b, c], [0, 0.6, -0.8]], [[a, d], [b, d], [0, 0.6, 0.8]]]) quadN(m, [p[0], y + 0.026, p[1]], [q[0], y + 0.026, q[1]], [q[0] - 0.008, y + 0.036, (c + d) / 2 + (q[1] - (c + d) / 2) * 0.55], [p[0] + 0.008, y + 0.036, (c + d) / 2 + (p[1] - (c + d) / 2) * 0.55], want, scale3(back, 1.1));
    quadN(m, [a + 0.008, y + 0.036, (c * 0.775 + d * 0.225)], [b - 0.008, y + 0.036, (c * 0.775 + d * 0.225)], [b - 0.008, y + 0.036, (c * 0.225 + d * 0.775)], [a + 0.008, y + 0.036, (c * 0.225 + d * 0.775)], [0, 1, 0], scale3(back, 1.25));
  });
}

/**
 * A wrought ring of candles near by (the plain one: kit/messhall.mjs): a hoop with rivets, eight candles in drip pans on it, a deep bowl of pale
 * glass in three iron straps with a drop below, chains of long links up to the rose. Nothing in it glows of itself.
 */
export function fineChandelier(m, { R, h, ringY, iron, bowl, wax }) {
  const seg = 24;
  const br = R * 0.66;
  cyl(m, 1, 0, 0, ringY - 0.045, ringY + 0.045, R - 0.012, seg, scale3(iron, 1.15));
  cyl(m, 1, 0, 0, ringY - 0.045, ringY + 0.045, R - 0.03, seg, scale3(iron, 0.75), { inside: true });
  for (const [y, up] of [[ringY - 0.045, -1], [ringY + 0.045, 1]]) for (let i = 0; i < seg; i++) {
    const p = (w, r) => [Math.cos(w) * r, y, Math.sin(w) * r];
    const [a, b] = [(i / seg) * TAU, ((i + 1) / seg) * TAU];
    quadN(m, p(a, R - 0.03), p(b, R - 0.03), p(b, R - 0.012), p(a, R - 0.012), [0, up, 0], scale3(iron, up > 0 ? 1.8 : 0.9));
  }
  const line = [[0.03, 0.075], [br * 0.42, 0.098], [br * 0.72, 0.15], [br * 0.92, 0.225], [br, 0.3]];
  lathe(m, line, 20, (p) => scale3(bowl, 0.66 + 0.34 * clamp01((p[1] - 0.06) / 0.22) + 0.03 * Math.sin(Math.atan2(p[2], p[0]) * 7 + p[1] * 30)));
  cyl(m, 1, 0, 0, 0.285, 0.312, br + 0.008, 20, scale3(iron, 1.2));
  lathe(m, [[0.004, 0.012], [0.022, 0.03], [0.026, 0.045], [0.012, 0.062], [0.05, 0.078], [0.052, 0.088]], 8, () => scale3(iron, 1.3));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.3;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    // A strap under the bowl, on up to the ring as a scroll.
    tube(m, line.map(([r, y]) => [c * (r + 0.008), y - 0.006, s * (r + 0.008)]).concat([[c * (br + 0.05), 0.35, s * (br + 0.05)], [c * (R - 0.03), ringY - 0.01, s * (R - 0.03)]]), 0.009, 4, scale3(iron, 1.15));
    // The chain: links in turn flat and on edge.
    const [p, q] = [[c * (R - 0.022), ringY + 0.045, s * (R - 0.022)], [c * 0.06, h - 0.05, s * 0.06]];
    const n = 7;
    for (let k = 0; k < n; k++) {
      const at = (t) => [0, 1, 2].map((j) => p[j] + (q[j] - p[j]) * t);
      const [u, v] = [at((k - 0.12) / n), at((k + 1.12) / n)];
      const wide = k % 2 ? [-s * 0.014, 0, c * 0.014] : [c * 0.012, 0.007, s * 0.012];
      const mid = at((k + 0.5) / n);
      for (const e of [-1, 1]) tube(m, [k ? u : p, [mid[0] + e * wide[0], mid[1] + e * wide[1], mid[2] + e * wide[2]], k + 1 < n ? v : q], 0.0055, 3, scale3(iron, 1.4));
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const [x, z] = [Math.cos(a) * (R - 0.024), Math.sin(a) * (R - 0.024)];
    const from = m.vertexCount;
    lathe(m, [[0.012, 0.045], [0.022, 0.062], [0.021, 0.07]], 6, () => scale3(iron, 1.4));
    lathe(m, [[0.0185, 0.068], [0.0185, 0.188], [0.0025, 0.194]], 6, (p) => scale3(wax, 0.78 + 0.3 * clamp01((p[1] - 0.06) / 0.13)));
    lathe(m, [[0.0025, 0.194], [0.0095, 0.209], [0.0006, 0.244]], 4, () => hex('#f6e3a6'));
    for (let v = from; v < m.vertexCount; v++) {
      m.P[v * 3] += x;
      m.P[v * 3 + 1] += ringY;
      m.P[v * 3 + 2] += z;
    }
  }
  cyl(m, 1, 0, 0, h - 0.05, h, 0.12, 12, iron, { caps: '0' });
}

/** What is cast on an iron bar of the fence (`a` its half width, y1 its top): a collar round it at `collar` (null: none), a spear head to y1 + tip. */
export function castHead(m, x, y1, a, tip, collar, colour) {
  const turn = (rows, smooth, seg) => {
    const ids = rows.map(([r, y]) => Array.from({ length: seg + 1 }, (_, j) => {
      const w = (j / seg) * TAU + 0.3;
      const n = [Math.cos(w), smooth, Math.sin(w)];
      const p = [x + Math.cos(w) * r, y, Math.sin(w) * r];
      return m.vertex(p, norm(n), [0, 0], colour(p));
    }));
    for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j < seg; j++) m.quad(ids[i][j + 1], ids[i][j], ids[i + 1][j], ids[i + 1][j + 1]);
  };
  if (collar !== null) turn([[a * 1.1, collar - 0.024], [a * 2.05, collar - 0.009], [a * 2.05, collar + 0.009], [a * 1.1, collar + 0.024]], 0.1, 6);
  turn([[a * 2, y1 - 0.004], [a * 1.05, y1 + tip * 0.18], [a * 2.2, y1 + tip * 0.45], [0.0008, y1 + tip]], 0.3, 4);
}

/** A post's cast cap: a moulding, a neck and a ball, from y0 to y1, no wider than the post's half width `a`. */
export function postCap(m, x, y0, y1, a, colour) {
  const h = y1 - y0;
  const from = m.vertexCount;
  lathe(m, [[a * 0.98, y0], [a * 1, y0 + h * 0.12], [a * 0.55, y0 + h * 0.3], [a * 0.5, y0 + h * 0.4], [a * 0.92, y0 + h * 0.65], [0.0008, y1]], 7, colour);
  for (let v = from; v < m.vertexCount; v++) m.P[v * 3] += x;
}
