// The shop's stands and counters, drawn again (KIT-REFRESH, docs/coordination/2026-12-29-kit-refresh-shops.md): the market counter, the checkout, the
// bottle-return machine, the bakery and produce stands, the chest freezer. Size, collision boxes and how each breaks are the first versions'; the shelves,
// the stall and the upright freezers are kit/shopfit.mjs, goods kit/goods.mjs.
//
// Every one but the counter collides as finer boxes, the same for each look. Nothing here glows or blinks: a screen is dark paint with a few still
// shapes. Game space, metres; each fills its bounds, [-w/2, w/2] × [0, h] × [-d/2, d/2].

import { norm } from '../env/mesh.mjs';
import { rng } from '../env/rng.mjs';
import { Mesh, bare, box, clamp01, groundShade, hex, mix3, quadN, scale3, standIn, triN } from './geom.mjs';
import { apart, layerStep } from './coplanar.mjs';
import { woodTone } from './crate.mjs';
import { spun } from './house.mjs';
import { engrave } from './lettering.mjs';
import { fielded, slab } from './roomseats.mjs';
import { eased, face, flat, fruit, steel } from './shopfit.mjs';
import { along, fill, sheet, tube } from './vessel.mjs';

const lerp = (p, q, t) => p + (q - p) * t;
const PALE = hex('#e6e2d6');
/** The finished piece: its layers apart, out to its bounds, with the boxes it collides as. */
const done = (m, size, level, boxes = m.boxes) => {
  const out = fill(apart(m, layerStep(size, level)), size);
  if (boxes) out.boxes = boxes;
  return out;
};
/** A plain word on a face at `z` that looks along `s`·z, its letters `t` high. */
const word = (m, text, x, y, z, s, t, c) => engrave(text, [x, y, z], [-s, 0, 0], t, (...q) => quadN(m, ...q, [0, 0, s], c));

// ---------------------------------------------------------------- the market counter

/**
 * A market counter; it collides as its box. Settings `g`: `top` (thickness, m), `over` (how far the top overhangs the body), `panels` (a side), `front`:
 * `panels` (raised and fielded) or `boards` (upright, a rail at the foot). `look`: `wood`, `top`, `cloth` (hung in folds to the ground), `jitter`, `grime`.
 */
export function counterMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const wood = hex(look.wood);
  const topC = hex(look.top ?? look.wood);
  const cloth = look.cloth ? hex(look.cloth) : null;
  if (level >= 2) return standIn(size, topC, scale3(cloth ?? wood, 0.8));
  const r = rng(seed);
  const m = new Mesh();
  const tone = (c, k) => woodTone(c, r, look, seed + k);
  const t = g.top;
  const over = g.over ?? 0.04;
  const [bx, bz, yt] = [X - over, Z - over, h - t];
  if (level) {
    box(m, [-X, yt, -Z], [X, h, Z], tone(topC, 10));
    box(m, [-bx, 0, -bz], [bx, yt, bz], cloth ? (p) => scale3(cloth, groundShade(p[1], 0.4, 0.7)) : tone(scale3(wood, 0.85), 1), ['ny', 'py']);
    return m;
  }
  // The top: boards along it, their outer edge eased.
  along(m, [0, 0, 1], () => {
    const n = 3;
    for (let i = 0; i < n; i++) {
      const [a, b] = [lerp(-X, X, i / n), lerp(-X, X, (i + 1) / n)];
      const e = 0.01;
      slab(m, [a, -Z, b, Z, yt], [a, -Z, b, Z, h - e], tone(topC, 10 + i), ['py', ...(i ? ['nx'] : []), ...(i < n - 1 ? ['px'] : [])]);
      slab(m, [a, -Z, b, Z, h - e], [a + (i ? 0 : e), -Z + e, b - (i < n - 1 ? 0 : e), Z - e, h], tone(topC, 10 + i), [...(i ? ['nx'] : []), ...(i < n - 1 ? ['px'] : [])]);
    }
    flat(m, -X, X, -Z, Z, yt, scale3(wood, 0.35), -1);
    for (let i = 1; i < n; i++) flat(m, lerp(-X, X, i / n) - 0.002, lerp(-X, X, i / n) + 0.002, -Z + 0.01, Z - 0.01, h + 0.002, scale3(wood, 0.3));
  });
  if (cloth) {
    // Cloth pinned under the top, falling in folds that widen towards the ground.
    const line = [];
    const side = (a, b, n) => { for (let k = 0; k < n; k++) line.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]); };
    const [nx, nz] = [4, 14];
    side([-bx, -bz], [bx, -bz], nx); side([bx, -bz], [bx, bz], nz); side([bx, bz], [-bx, bz], nx); side([-bx, bz], [-bx, -bz], nz);
    const ring = (y, k) => line.map(([x, z], i) => { const q = i % 2 ? k * (0.7 + 0.3 * Math.sin(i * 2.7)) : 0; return [x - Math.sign(x) * q * (Math.abs(x) > bx - 0.001 ? 1 : 0), y, z - Math.sign(z) * q * (Math.abs(z) > bz - 0.001 ? 1 : 0)]; });
    const [lo, hi] = [ring(0, 0.055), ring(yt, 0.012)];
    bare(m, () => line.forEach((_, i) => {
      const j = (i + 1) % line.length;
      const out = [lo[i][0] + lo[j][0], 0, lo[i][2] + lo[j][2]];
      const flatX = Math.abs(line[i][0]) > bx - 0.001 && Math.abs(line[j][0]) > bx - 0.001;
      quadN(m, lo[i], lo[j], hi[j], hi[i], flatX ? [out[0], 0, 0] : [0, 0, out[2]], (p) => scale3(cloth, groundShade(p[1], 0.35, 0.72) * (Math.abs(p[0]) > bx - 0.002 || Math.abs(p[2]) > bz - 0.002 ? 1.06 : 0.62)));
    }));
    return done(m, size, level);
  }
  const body = tone(scale3(wood, 0.8), 1);
  if (g.front === 'boards') {
    // Upright boards with dark joints, a rail along the foot and one under the top.
    along(m, [0, 1, 0], () => {
      const n = 11;
      for (const s of [-1, 1]) for (let k = 0; k < n; k++) {
        const [a, b] = [lerp(-bz, bz, k / n), lerp(-bz, bz, (k + 1) / n)];
        const at = (z0, z1, o, c) => quadN(m, [s * (bx + o), 0, z0], [s * (bx + o), 0, z1], [s * (bx + o), yt, z1], [s * (bx + o), yt, z0], [s, 0, 0], c);
        at(a, b, 0, tone(scale3(wood, 0.92), 20 + k * 2 + s));
        if (k) at(a - 0.004, a + 0.004, 0.003, scale3(wood, 0.25));
      }
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
        face(m, lerp(-bx, bx, k / 3), 0, lerp(-bx, bx, (k + 1) / 3), yt, s * bz, s, tone(scale3(wood, 0.92), 60 + k));
        if (k) face(m, lerp(-bx, bx, k / 3) - 0.004, 0, lerp(-bx, bx, k / 3) + 0.004, yt, s * (bz + 0.003), s, scale3(wood, 0.25));
      }
    });
    along(m, [0, 0, 1], () => { for (const s of [-1, 1]) for (const [y0, y1] of [[0.05, 0.13], [yt - 0.1, yt - 0.02]]) box(m, s > 0 ? [bx, y0, -bz] : [-bx - 0.014, y0, -bz], s > 0 ? [bx + 0.014, y1, bz] : [-bx, y1, bz], tone(wood, 80), [s > 0 ? 'nx' : 'px']); });
    return done(m, size, level);
  }
  // Panels in a frame, on a plinth.
  along(m, [0, 1, 0], () => {
    box(m, [-bx, 0.09, -bz], [bx, yt, bz], body, ['ny', 'py']);
    const n = Math.max(2, g.panels ?? 4);
    for (const s of [-1, 1]) for (let k = 0; k < n; k++) fielded(m, (u, v, o) => [s * (bx + o), v, u], [lerp(-bz, bz, k / n) + 0.045, 0.15, lerp(-bz, bz, (k + 1) / n) - 0.045, yt - 0.06], tone(wood, 20 + k), { proud: 0.003, rise: 0.012, rim: 0.045 });
    for (const s of [-1, 1]) fielded(m, (u, v, o) => [u, v, s * (bz + o)], [-bx + 0.07, 0.15, bx - 0.07, yt - 0.06], tone(wood, 30), { proud: 0.003, rise: 0.012, rim: 0.045 });
  });
  along(m, [0, 0, 1], () => slab(m, [-bx - 0.016, -bz - 0.016, bx + 0.016, bz + 0.016, 0], [-bx - 0.006, -bz - 0.006, bx + 0.006, bz + 0.006, 0.1], tone(scale3(wood, 0.75), 40)));
  return done(m, size, level);
}

// ---------------------------------------------------------------- the checkout

/**
 * A checkout: a belt counter along z at +x (the belt with its seams, a scanner's glass in a steel plate, a steel plate to pack on), and at −x in front a till
 * cabinet under a ledge, on it a cash register: a drawer, sloping keys, a printer, a screen on a post. The cashier stands in the open corner (−x, −z). Settings
 * `g`: `screen` (`box`: a deep old one, `flat`). `look`: `body`, `band` (a stripe round the counter), `top`, `trim` (the ledge), `belt`, `till`, `grime`.
 */
export function checkoutMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const bodyC = hex(look.body);
  const topC = hex(look.top ?? '#c9c4b8');
  const trimC = hex(look.trim ?? '#3a3d42');
  const tillC = hex(look.till ?? '#26282b');
  const m = new Mesh();
  if (level >= 2) {
    box(m, [0, 0, -Z], [X, 0.6, 0.8], scale3(bodyC, 0.9), ['ny']);
    box(m, [-X, 0, -0.2], [0.2, 0.8, Z], scale3(mix3(bodyC, trimC, 0.4), 0.9), ['ny']);
    box(m, [-0.759, 0.8, 0.2], [-0.3, h, 0.567], tillC, ['ny']);
    return m;
  }
  // Solid: the belt counter, the till cabinet, its ledge, the till, the screen. Open: the cashier's corner.
  m.boxes = [
    [0, 0, -Z, X, 0.6, 0.8],
    [-0.8, 0, -0.1, 0.1, 0.8, 0.8],
    [-X, 0.5, -0.2, 0.2, 0.7, Z],
    [-0.759, 0.7, -0.007, -0.129, 0.9, 0.6],
    [-0.759, 0.7, 0.2, -0.3, h, 0.567],
  ];
  const fine = level === 0;
  const r = rng(seed);
  const grime = look.grime ?? 0.2;
  const body = steel(bodyC, grime);
  const top = steel(topC, grime * 0.5);
  const bright = hex('#9aa0a4');
  const plate = steel(bright, grime * 0.5);
  const beltC = hex(look.belt ?? '#1b1c1e');
  const trim = steel(trimC, grime);
  const kick = scale3(trimC, 0.45);
  const flatScreen = (g.screen ?? 'box') === 'flat';
  const e = fine ? 0.012 : 0;
  // The belt counter: painted sheets on a kick, a stripe, a steel rim round its top.
  box(m, [0.04, 0, -Z + 0.04], [X - 0.04, 0.08, 0.76], kick, ['ny', 'py']);
  box(m, [e, 0.08, -Z + e], [X - e, 0.55, 0.8 - e], body, ['py']);
  box(m, [0, 0.55, -Z], [X, 0.6, 0.8], plate, ['ny', ...(fine ? ['py'] : [])]);
  if (fine) {
    // (What lies on it is sunk in the rim.)
    const R = (i, y) => [[i, y, -Z + i], [X - i, y, -Z + i], [X - i, y, 0.8 - i], [i, y, 0.8 - i]];
    const [a, b, c] = [R(0, 0.6), R(0.035, 0.6), R(0.035, 0.584)];
    [[0, 0, 1], [-1, 0, 0], [0, 0, -1], [1, 0, 0]].forEach((inward, k) => { const j = (k + 1) % 4; quadN(m, a[k], a[j], b[j], b[k], [0, 1, 0], plate); quadN(m, b[k], b[j], c[j], c[k], inward, scale3(bright, 0.5)); });
    flat(m, 0.035, X - 0.035, -Z + 0.035, 0.765, 0.584, scale3(bright, 0.9));
  }
  // The till's cabinet, its top, the ledge round it.
  box(m, [-0.77, 0, -0.07], [0, 0.08, 0.77], kick, ['ny', 'py', 'px']);
  box(m, [-0.8, 0.08, -0.1], [0.1, 0.76, 0.8], body, ['py', 'ny']);
  box(m, [-0.8, 0.76, -0.1], [0.1, 0.8, 0.8], top, ['ny']);
  const post = scale3(tillC, 0.8);
  if (!fine) {
    box(m, [-X, 0.5, -0.2], [0.2, 0.7, Z], trim);
    flat(m, 0.12, X - 0.09, -Z + 0.05, 0.0, 0.602, beltC);
    box(m, [-0.759, 0.8, -0.007], [-0.129, 0.9, 0.6], scale3(tillC, 1), ['ny']);
    const [z0, z1] = flatScreen ? [0.3, 0.36] : [0.21, 0.567];
    box(m, [-0.759, 0.95, z0], [-0.3, h, z1], scale3(tillC, 1.2), []);
    box(m, [-0.58, 0.9, 0.33], [-0.48, 0.96, 0.43], post, ['ny', 'py']);
    return m;
  }
  const bandC = steel(hex(look.band ?? look.top ?? '#d8d4c8'), grime * 0.5);
  for (const s of [-1, 1]) face(m, e, 0.4, X - e, 0.45, s > 0 ? 0.8 - e + 0.003 : -Z + e - 0.003, s, bandC);
  quadN(m, [X - e + 0.003, 0.4, -Z + e], [X - e + 0.003, 0.4, 0.8 - e], [X - e + 0.003, 0.45, 0.8 - e], [X - e + 0.003, 0.45, -Z + e], [1, 0, 0], bandC);
  for (const z of [-0.28, 0.27]) quadN(m, [X - e + 0.002, 0.1, z], [X - e + 0.002, 0.1, z + 0.008], [X - e + 0.002, 0.4, z + 0.008], [X - e + 0.002, 0.4, z], [1, 0, 0], scale3(bodyC, 0.4));
  face(m, -0.8, 0.4, 0, 0.45, 0.803, 1, bandC);
  quadN(m, [-0.803, 0.4, -0.1], [-0.803, 0.4, 0.8], [-0.803, 0.45, 0.8], [-0.803, 0.45, -0.1], [-1, 0, 0], bandC);
  // The ledge: a padded edge, its corners eased.
  eased(m, [-X, 0.5, -0.2], [0.2, 0.7, Z], 0.035, trim);
  // The belt: a dark band that rounds down at both ends, a few seams, a rail along each side.
  const [bx0, bx1, bz0, bz1] = [0.14, X - 0.07, -Z + 0.06, -0.02];
  const rows = [[bz0, 0.5855], [bz0 + 0.025, 0.5965], [bz1 - 0.025, 0.5965], [bz1, 0.5855]];
  for (let k = 0; k < 3; k++) quadN(m, [bx0, rows[k][1], rows[k][0]], [bx1, rows[k][1], rows[k][0]], [bx1, rows[k + 1][1], rows[k + 1][0]], [bx0, rows[k + 1][1], rows[k + 1][0]], [0, 1, k === 1 ? 0 : k - 1], scale3(beltC, k === 1 ? 1.1 : 0.7));
  for (let k = 1; k < 5; k++) { const z = lerp(bz0, bz1, k / 5); flat(m, bx0, bx1, z, z + 0.006, 0.599, scale3(beltC, 2.4)); }
  for (const x of [bx0 - 0.03, bx1 + 0.008]) box(m, [x, 0.584, bz0], [x + 0.022, 0.6065, bz1], scale3(bright, 0.9), ['ny', 'nz']);
  // The scanner: glass in a steel plate, the cross it reads by; the packing plate, a lip at its end, folded bags on it.
  flat(m, bx0, bx1, 0.0, 0.34, 0.5885, scale3(bright, 1.12));
  flat(m, bx0 + 0.05, bx1 - 0.05, 0.05, 0.29, 0.5925, (p) => scale3(hex('#1a2228'), 0.8 + 2.2 * clamp01((p[0] - bx0) * 1.2)));
  const mx = (bx0 + bx1) / 2;
  flat(m, mx - 0.09, mx + 0.09, 0.166, 0.174, 0.5965, hex('#7a2a24'));
  flat(m, mx - 0.004, mx + 0.004, 0.09, 0.25, 0.6, hex('#7a2a24'));
  flat(m, bx0, bx1, 0.36, 0.77, 0.5885, scale3(bright, 0.86));
  box(m, [bx1 - 0.17, 0.5895, 0.48], [bx1 - 0.02, 0.6195, 0.7], hex('#c9b38a'), ['ny']);
  flat(m, bx1 - 0.14, bx1 - 0.05, 0.53, 0.65, 0.6225, hex('#8f7a52'));
  // On the belt: a divider and somebody's shopping.
  const zb = lerp(-0.5, -0.42, r.next());
  slab(m, [bx0, zb, bx1, zb + 0.045, 0.5975], [bx0 + 0.008, zb + 0.014, bx1 - 0.008, zb + 0.031, 0.632], scale3(hex(look.bar ?? '#c9a227'), 1));
  box(m, [bx0 + 0.05, 0.5975, zb + 0.09], [bx0 + 0.21, 0.798, zb + 0.16], (p, n) => scale3(hex('#a8432f'), n[1] > 0.5 ? 1.05 : Math.abs(n[0]) > 0.5 ? 0.7 : 0.95), ['ny']);
  for (const s of [-1, 1]) face(m, bx0 + 0.07, 0.665, bx0 + 0.19, 0.755, zb + (s < 0 ? 0.087 : 0.163), s, PALE);
  box(m, [bx0 + 0.31, 0.5975, zb + 0.14], [bx0 + 0.45, 0.705, zb + 0.3], (p, n) => scale3(hex('#d8c9a0'), n[1] > 0.5 ? 1.05 : 0.8), ['ny']);
  // The register: a cash drawer with its lock, sloping keys towards the cashier, a printer with its paper out, a screen on a post.
  const till = steel(scale3(tillC, 1.25), 0);
  const [tx0, tx1] = [-0.759, -0.129];
  box(m, [tx0, 0.8, 0.012], [tx1, 0.875, 0.6], till, ['ny']);
  fielded(m, (u, v, o) => [u, v, 0.012 - o], [tx0 + 0.02, 0.81, tx1 - 0.02, 0.866], () => scale3(bright, 0.75), { flat: true });
  box(m, [-0.462, 0.832, -0.007], [-0.426, 0.848, 0.004], scale3(tillC, 0.5), ['pz']);
  const slope = (x, t, o = 0) => [x, lerp(0.878, 0.93, t) + o, lerp(0.03, 0.2, t)];
  const [kx0, kx1] = [tx0 + 0.02, -0.33];
  quadN(m, slope(kx0, 0), slope(kx1, 0), slope(kx1, 1), slope(kx0, 1), [0, 1, -0.3], till);
  for (const x of [kx0, kx1]) triN(m, slope(x, 0), slope(x, 1), [x, 0.876, 0.2], [x < -0.5 ? -1 : 1, 0, 0], scale3(tillC, 0.8));
  quadN(m, slope(kx0, 1), slope(kx1, 1), [kx1, 0.876, 0.2], [kx0, 0.876, 0.2], [0, 0, 1], scale3(tillC, 0.8));
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
    const x = lerp(kx0 + 0.025, kx1 - 0.075, i / 4);
    const c = i === 4 ? (j === 0 ? '#4f8a5a' : j === 1 ? '#a8842c' : '#a8322a') : i === 3 ? '#7f8a94' : '#d0d2cc';
    quadN(m, slope(x, 0.1 + j * 0.29, 0.005), slope(x + 0.05, 0.1 + j * 0.29, 0.005), slope(x + 0.05, 0.31 + j * 0.29, 0.005), slope(x, 0.31 + j * 0.29, 0.005), [0, 1, -0.3], scale3(hex(c), 0.95));
  }
  box(m, [-0.29, 0.875, 0.05], [-0.15, 0.965, 0.25], till, ['ny']);
  quadN(m, [-0.265, 0.967, 0.12], [-0.175, 0.967, 0.12], [-0.175, 1.04, 0.15], [-0.265, 1.04, 0.15], [0, 0.2, -1], PALE);
  quadN(m, [-0.265, 0.967, 0.122], [-0.175, 0.967, 0.122], [-0.175, 1.04, 0.152], [-0.265, 1.04, 0.152], [0, -0.2, 1], scale3(PALE, 0.8));
  // The screen leans back; a deep old one has a hood that narrows behind.
  const [sx0, sx1, sy] = [-0.759, -0.3, flatScreen ? 0.965 : 0.945];
  const zs = (y) => (flatScreen ? 0.285 : 0.21) + ((y - sy) / (h - sy)) * 0.035;
  const deep = flatScreen ? 0.03 : 0.3;
  const F = [[sx0, sy], [sx1, sy], [sx1, h], [sx0, h]];
  const front = F.map(([x, y]) => [x, y, zs(y)]);
  const back = F.map(([x, y]) => [flatScreen ? x : lerp(x, -0.53, 0.28), flatScreen ? y : y === h ? h - 0.05 : y + 0.01, zs(y) + deep]);
  const away = [[0, -1, 0], [1, 0, 0], [0, 1, 0], [-1, 0, 0]];
  const pane = F.map(([x, y], k) => { const i = 0.022; const [u, v] = [x + (k === 1 || k === 2 ? -i : i), y + (k > 1 ? -i : i)]; return [u, v, zs(v) + 0.006]; });
  for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; quadN(m, front[k], front[j], back[j], back[k], away[k], till); quadN(m, front[k], front[j], pane[j], pane[k], [0, 0, -1], scale3(tillC, k === 2 ? 1.1 : 1.9)); }
  quadN(m, ...back, [0, 0, 1], till);
  quadN(m, ...pane, [0, 0, -1], (p) => scale3(hex('#101a20'), 0.8 + 1.2 * clamp01((p[1] - sy) / 0.25)));
  const ink = scale3(hex(look.ink ?? '#5f9a6a'), 0.85);
  const bar = (x0, x1, y0, y1, c) => quadN(m, [x0, y0, zs(y0) + 0.002], [x1, y0, zs(y0) + 0.002], [x1, y1, zs(y1) + 0.002], [x0, y1, zs(y1) + 0.002], [0, 0, -1], c);
  for (let k = 0; k < 3; k++) bar(-0.44 - r.next() * 0.1, -0.345, 1.13 - k * 0.035, 1.142 - k * 0.035, ink);
  bar(-0.71, -0.58, 1.0, 1.045, scale3(hex('#a8842c'), 0.9));
  tube(m, [[-0.53, 0.875, 0.38], [-0.53, sy + 0.03, 0.36]], 0.03, 5, () => post);
  slab(m, [-0.61, 0.3, -0.45, 0.46, 0.875], [-0.59, 0.32, -0.47, 0.44, 0.89], post);
  return done(m, size, level);
}

// ---------------------------------------------------------------- the bottle-return machine

/**
 * A bottle-return machine, its front at +z: a cabinet with a crate standing in the slot at its foot, a steel collar round the hole a bottle goes in, a
 * screen that leans back and a slip of paper; a housing and a sign with a bottle on top, off centre. Settings `g`: `hole` (the intake's radius, m), `vents`
 * (slats on the housing). `look`: `paint`, `accent` (the sign, the band, the crate), `plate` (the kick plate), `ink`, `grime`.
 */
export function bottleReturnMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const paintC = hex(look.paint);
  const accentC = hex(look.accent ?? '#2f7a4a');
  const m = new Mesh();
  if (level >= 2) {
    box(m, [-X, 0, -Z], [X, 1.45, Z], scale3(paintC, 0.9), ['ny']);
    box(m, [-0.285, 1.45, -0.349], [0.333, h, 0.25], scale3(accentC, 0.9), ['ny']);
    return m;
  }
  // Solid: the cabinet's foot either side of the crate slot, the sill under the slot and the wall behind it, the body, its cap, the housing and the sign box.
  // Open: the crate slot; round the housing and the sign.
  const zo = 0.44;
  m.boxes = [
    [-X, 0, -zo, -0.15, 0.5, zo],
    [0.15, 0, -zo, X, 0.5, zo],
    [-0.15, 0, -zo, 0.15, 0.2, zo],
    [-0.15, 0.2, -zo, 0.15, 0.5, 0.05],
    [-X, 0.5, -zo, X, 1.4, zo],
    [-0.35, 1.4, -0.35, 0.35, 1.5, zo],
    [-0.15, 1.5, -0.349, 0.333, 1.8, 0.25],
    [-0.285, 1.6, -0.289, 0.15, h, 0.05],
  ];
  const fine = level === 0;
  const grime = look.grime ?? 0.2;
  const paint = steel(paintC, grime);
  const accent = steel(accentC, grime * 0.5);
  const dark = hex('#111315');
  const plate = steel(hex(look.plate ?? '#8b9094'), grime);
  const zf = Z - 0.014;
  // The foot either side of the crate slot, the sill, the slot's back; the body over them.
  box(m, [-X, 0, -Z], [-0.15, 0.5, zf], paint, ['ny']);
  box(m, [0.15, 0, -Z], [X, 0.5, zf], paint, ['ny']);
  box(m, [-0.15, 0, -Z], [0.15, 0.2, zf], paint, ['ny', 'nx', 'px']);
  box(m, [-0.15, 0.2, -Z], [0.15, 0.5, 0.05], scale3(paintC, 0.3), ['ny', 'py', 'nx', 'px']);
  if (fine) eased(m, [-X, 0.5, -Z], [X, 1.4, zf], 0.014, paint);
  else box(m, [-X, 0.5, -Z], [X, 1.4, zf], paint);
  box(m, [-X + 0.01, 0.02, zf], [X - 0.01, 0.17, Z], plate, ['nz']);
  // The cap, the housing with its slats, the sign with a bottle on it.
  if (fine) slab(m, [-0.35, -0.35, 0.35, zf, 1.4], [-0.32, -0.33, 0.33, zf - 0.05, 1.5], paint);
  else box(m, [-0.35, 1.4, -0.35], [0.35, 1.5, zf], paint, ['ny']);
  box(m, [-0.15, 1.5, -0.349], [0.333, 1.8, 0.25], steel(paintC, grime, 0.86), ['ny']);
  if (fine) eased(m, [-0.285, 1.6, -0.289], [0.15, h, 0.05], 0.022, accent, { under: true });
  else box(m, [-0.285, 1.6, -0.289], [0.15, h, 0.05], accent);
  const bx = -0.0675;
  sheet(m, [[-0.045, 1.65], [0.045, 1.65], [0.045, 1.82], [0.018, 1.88], [0.018, 1.95], [-0.018, 1.95], [-0.018, 1.88], [-0.045, 1.82]].map(([u, y]) => [bx + u, y, fine ? 0.053 : 0.06]), [0, 0, 1], PALE);
  const hole = g.hole ?? 0.13;
  const [hx, hy] = [-0.1, 1.02];
  const [sx0, sx1, sy0, sy1] = [0.12, 0.34, 1.1, 1.3];
  if (!fine) {
    face(m, -X + 0.02, 0.56, X - 0.02, 0.68, zf + 0.002, 1, accent);
    sheet(m, Array.from({ length: 8 }, (_, k) => [hx + Math.cos((k / 8) * 6.2832) * hole, hy + Math.sin((k / 8) * 6.2832) * hole, zf + 0.002]), [0, 0, 1], dark);
    face(m, sx0, sy0, sx1, sy1, zf + 0.002, 1, hex('#0c1114'));
    return m;
  }
  face(m, bx - 0.045, 1.7, bx + 0.045, 1.79, 0.056, 1, accent);
  const n = Math.max(2, g.vents ?? 4);
  for (let k = 0; k < n; k++) face(m, 0.17, 1.55 + k * 0.045, 0.31, 1.57 + k * 0.045, 0.252, 1, scale3(paintC, 0.28));
  // The crate in its slot: a coloured box with a hand hole, bottle necks over its rim.
  const zc = 0.36;
  box(m, [-0.135, 0.2, 0.1], [0.135, 0.36, zc], accent, ['ny', 'nz', 'py']);
  flat(m, -0.135, 0.135, 0.1, zc, 0.34, scale3(accentC, 0.25));
  face(m, -0.045, 0.3, 0.045, 0.33, zc + 0.003, 1, scale3(accentC, 0.25));
  for (const [i, x] of [-0.085, 0, 0.085].entries()) spun(m, [x, 0.34, zc - 0.06], [0, 1, 0], [[0.032, 0], [0.012, 0.045], [0.012, 0.085], [0, 0.087]], 5, () => scale3(hex(i === 1 ? '#6a4426' : '#3a5f36'), 1.1));
  // The front: a band, the collar and its hole, the screen in a bezel, the slip and its slot, the joint of the door.
  face(m, -X + 0.03, 0.56, X - 0.03, 0.66, zf + 0.002, 1, accent);
  face(m, -X + 0.03, 0.675, X - 0.03, 0.685, zf + 0.002, 1, accent);
  const ring = (p, q) => scale3(hex(look.plate ?? '#8b9094'), 0.75 + 0.5 * clamp01(0.5 + q[1] * 0.7));
  spun(m, [hx, hy, zf], [0, 0, 1], [[hole + 0.04, 0], [hole + 0.03, 0.014], [hole + 0.006, 0.014], [hole - 0.008, 0.003]], 14, ring, { hard: [1, 2] });
  spun(m, [hx, hy, zf + 0.002], [0, 0, 1], [[hole + 0.002, 0.001], [0, 0.001]], 14, (p) => scale3(hex('#050607'), 1 + 7 * clamp01((hy - p[1]) / hole)));
  fielded(m, (u, v, o) => [u, v, zf + o * 0.7], [sx0, sy0, sx1, sy1], () => scale3(dark, 2), { flat: true });
  face(m, sx0 + 0.018, sy0 + 0.018, sx1 - 0.018, sy1 - 0.018, zf + 0.0115, 1, (p) => scale3(hex('#101a20'), 0.8 + 1.4 * clamp01((p[1] - sy0) / 0.2)));
  const ink = scale3(hex(look.ink ?? '#5a9a6a'), 0.85);
  face(m, sx0 + 0.04, sy1 - 0.065, sx0 + 0.15, sy1 - 0.05, zf + 0.0135, 1, ink);
  face(m, sx0 + 0.04, sy1 - 0.095, sx0 + 0.11, sy1 - 0.08, zf + 0.0135, 1, ink);
  triN(m, [sx1 - 0.08, sy0 + 0.08, zf + 0.0135], [sx1 - 0.03, sy0 + 0.08, zf + 0.0135], [sx1 - 0.055, sy0 + 0.035, zf + 0.0135], [0, 0, 1], hex('#a8842c'));
  for (const [i, c] of ['#3f7a4a', '#a8322a'].entries()) spun(m, [sx0 + 0.05 + i * 0.075, 1.045, zf], [0, 0, 1], [[0.022, 0], [0.018, 0.01], [0, 0.011]], 6, () => hex(c));
  box(m, [0.14, 0.86, zf], [0.32, 0.9, Z - 0.002], plate, ['nz']);
  face(m, 0.155, 0.873, 0.305, 0.883, Z, 1, dark);
  quadN(m, [0.18, 0.79, zf + 0.012], [0.27, 0.79, zf + 0.012], [0.27, 0.875, zf + 0.0135], [0.18, 0.875, zf + 0.0135], [0, 0, 1], PALE);
  return done(m, size, level);
}

// ---------------------------------------------------------------- the bakery stand

const CRUST = ['#b9772f', '#c98a3c', '#a5611f', '#cf9a4c', '#96602a'];

/** A loaf from (x0, z0) to (x1, z1) standing at `y`, `high` in its middle: an arched top that rounds down at both ends, scored across. It lies along z. */
function loafOn(m, x0, x1, z0, z1, y, high, c) {
  const arch = [[0, 0.35], [0.2, 0.92], [0.8, 0.92], [1, 0.35]];
  const cuts = [[z0, 0.55, 0.12], [lerp(z0, z1, 0.18), 1, 0], [lerp(z0, z1, 0.82), 1, 0], [z1, 0.55, 0.12]];
  const P = cuts.map(([z, k, i]) => arch.map(([u, v]) => [lerp(x0, x1, lerp(u, 0.5, i)), y + high * v * k, z]));
  const N = cuts.map((_, r) => arch.map(([u]) => norm([(u - 0.5) * 2.2, 0.9, r === 0 ? -1 : r === 3 ? 1 : 0])));
  const id = P.map((row, r) => row.map((p, i) => m.vertex(p, N[r][i], [0, 0], scale3(c, (i === 0 || i === 3 ? 0.62 : 1.02) * (r === 0 || r === 3 ? 0.85 : 1)))));
  for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) m.quad(id[r][i], id[r + 1][i], id[r + 1][i + 1], id[r][i + 1]);
}

/**
 * A bakery stand, its front at +z: a panelled base, a rack of baskets on it (rolls on a slanted shelf in front, loaves on a step behind), trays of round
 * loaves on the rack's top, a bin of rolls hung on the front between two baskets of baguettes, a back board between two end pillars with a plain word on
 * its back. Settings `g`: `fill` (0–1), `posts` (a post in the middle of the rack's front). `look`: `wood`, `panel` (the base and the bin), `header`,
 * `basket`, `grime`.
 */
export function bakeryMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const woodC = hex(look.wood);
  const panelC = hex(look.panel ?? look.wood);
  const headC = hex(look.header ?? '#2f5d3a');
  const wickerC = hex(look.basket ?? '#a07a45');
  const m = new Mesh();
  if (level >= 2) {
    box(m, [-X + 0.03, 0, -0.4], [X - 0.03, 0.9, Z], scale3(panelC, 0.9), ['ny', 'nz']);
    const back = scale3(woodC, 0.85);
    box(m, [-X, 0, -Z], [X, 1.5, 0.5], back, ['ny', 'nz']);
    face(m, -X, 0, X, 1.3, -Z, -1, back);
    face(m, -X, 1.3, -0.72, 1.5, -Z, -1, back);
    face(m, 0.72, 1.3, X, 1.5, -Z, -1, back);
    face(m, -0.72, 1.3, 0.72, 1.5, -Z, -1, headC);
    return m;
  }
  // Solid: the two end pillars, the back board, the base in two steps, the baguette baskets, the roll bin, the rack and the baskets on it. Open: above the
  // steps, the toe space under the bin, between the pillars over the board.
  m.boxes = [
    [-X, 0, -Z, -0.75, h, -0.3],
    [0.75, 0, -Z, X, h, -0.3],
    [-0.75, 0, -0.9, 0.75, 1.5, -0.6],
    [-X, 0, -0.6, X, 1, 0.1],
    [-X, 0, 0.1, X, 0.8, 0.7],
    [-X, 0.3, 0.5, -0.75, 1.075, Z],
    [0.75, 0.3, 0.5, X, 1.075, Z],
    [-0.75, 0.3, 0.6, 0.75, 0.9, 0.9],
    [-X, 0.8, -0.4, X, 1.3, 0.5],
    [-0.85, 1.3, -0.4, 0.85, 1.45, 0.5],
  ];
  const fine = level === 0;
  const r = rng(seed);
  const shape = { jitter: 0.05, grime: look.grime ?? 0.25 };
  const wood = (k = 1, i = 0) => woodTone(scale3(woodC, k), r, shape, seed + i);
  const panel = (k = 1, i = 0) => woodTone(scale3(panelC, k), r, shape, seed + 40 + i);
  const wicker = (p, n) => scale3(wickerC, n[1] > 0.5 ? 1.1 : (0.78 + 0.22 * clamp01(Math.sin(p[1] * 90))) * (Math.abs(n[0]) > 0.5 ? 0.85 : 1));
  const crust = CRUST.map(hex);
  const q = rng(seed * 131 + 11);
  const fillTo = g.fill ?? 0.9;
  /** A basket: its sides to `yw`, a dark bed, what `put` lays in it. */
  const basket = (x0, x1, z0, z1, y0, yw, put, skip = ['ny', 'py', 'nz']) => {
    bare(m, () => {
      const c = crust[q.int(0, crust.length - 1)];
      if (!fine) { box(m, [x0, y0, z0], [x1, yw + 0.045, z1], (p, n) => (n[1] > 0.5 ? scale3(c, 0.95) : wicker(p, n)), ['ny']); return; }
      box(m, [x0, y0, z0], [x1, yw, z1], wicker, skip);
      const yb = lerp(y0, yw, 0.72);
      flat(m, x0, x1, z0, z1, yb, scale3(c, 0.35));
      put(yb, c);
    });
  };
  const xi = X - 0.04;
  const [xr, xs] = [X - 0.004, X - 0.008];
  // The base: a kick, the body, the step behind.
  box(m, [-X + 0.04, 0, -0.56], [X - 0.04, 0.07, 0.66], scale3(panelC, 0.3), ['ny', 'py']);
  box(m, [-xs, 0.07, -0.6], [xs, 0.8, 0.7], panel(), ['ny']);
  box(m, [-xs, 0.8, -0.6], [xs, 1, 0.1], panel(0.95), ['ny']);
  // The rack: side panels, a top board, a back, a slanted shelf in front of the step, a rail along its foot.
  along(m, [0, 1, 0], () => { for (const s of [-1, 1]) box(m, [s > 0 ? xi : -xr, 0.8, -0.4], [s > 0 ? xr : -xi, 1.3, 0.5], wood(1, s), ['ny']); });
  box(m, [-xi, 1.26, -0.4], [xi, 1.3, 0.5], wood(1.05, 3), ['nx', 'px']);
  box(m, [-xi, 1, -0.4], [xi, 1.26, -0.37], wood(0.55, 4), ['nx', 'px', 'ny', 'py']);
  quadN(m, [-xi, 0.84, 0.46], [xi, 0.84, 0.46], [xi, 1, 0.1], [-xi, 1, 0.1], [0, 1, 0.4], wood(0.8, 5));
  if (fine) {
    box(m, [-xi, 0.8, 0.46], [xi, 0.86, 0.505], wood(1, 6), ['nx', 'px', 'ny']);
    if (g.posts ?? true) along(m, [0, 1, 0], () => box(m, [-0.025, 0.86, 0.45], [0.025, 1.26, 0.5], wood(1, 7), ['ny', 'py']));
    // A price on a card for each basket.
    bare(m, () => { for (let k = 0; k < 4; k++) { const x = lerp(-xi, xi, (k + 0.5) / 4); face(m, x - 0.045, 0.812, x + 0.045, 0.85, 0.508, 1, PALE); } });
  }
  // Two bays of baskets: rolls in front, loaves on the step.
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) {
    const x0 = s < 0 ? lerp(-xi + 0.02, -0.04, i / 2) : lerp(0.04, xi - 0.02, i / 2);
    const x1 = x0 + (xi - 0.06) / 2 - 0.02;
    basket(x0, x1, 0.14, 0.44, 0.86, 0.985, (y, c) => fruit(m, [x0 + 0.01, 0.15, x1 - 0.01, 0.43], () => y, 0.082, 3, [c, scale3(c, 1.12)], q, { fill: fillTo, high: 0.55 }));
    basket(x0, x1, -0.34, 0.07, 1, 1.07, (y, c) => { for (let k = 0; k < 3; k++) if (q.next() < fillTo) loafOn(m, lerp(x0, x1, k / 3) + 0.008, lerp(x0, x1, (k + 1) / 3) - 0.008, -0.33, 0.055, y, 0.14 + q.next() * 0.025, scale3(c, q.range(0.92, 1.08))); });
  }
  // Trays of round loaves on the rack's top.
  for (let i = 0; i < 3; i++) {
    const [a, b] = [lerp(-0.85, 0.85, i / 3) + 0.012, lerp(-0.85, 0.85, (i + 1) / 3) - 0.012];
    basket(a, b, -0.39, 0.49, 1.3, 1.37, (y, c) => fruit(m, [a + 0.02, -0.37, b - 0.02, 0.47], () => y, 0.125, 2, [c, scale3(c, 1.1)], q, { fill: fillTo, high: 0.58 }), ['ny', 'py']);
  }
  // The back board and its painted head, between the end pillars with their caps.
  box(m, [-0.75, 0, -0.9], [0.75, 1.5, -0.6], wood(0.9, 8), ['ny', 'nx', 'px']);
  const headed = steel(headC, 0.1);
  for (const s of [-1, 1]) {
    bare(m, () => {
      face(m, -0.72, 1.3, 0.72, 1.48, s > 0 ? -0.598 : -0.902, s, headed);
      if (fine && s < 0) word(m, 'BREAD', 0, 1.34, -0.905, -1, 0.1, look.header === '#e3dccb' ? hex('#3f5f7a') : PALE);
      const [x0, x1] = s > 0 ? [0.75, X] : [-X, -0.75];
      box(m, [x0, h - 0.06, -Z], [x1, h, -0.3], headed, ['ny']);
    });
    const [x0, x1] = s > 0 ? [0.75, X] : [-X, -0.75];
    along(m, [0, 1, 0], () => {
      box(m, [x0, 0, -Z], [x1, h - 0.06, -0.3], wood(1, 9 + s), ['ny', 'py']);
    });
    // A tall basket of baguettes at each end of the front.
    bare(m, () => {
      // (Its wicker is woven in bands.)
      box(m, [x0, 0.3, 0.5], [x1, 0.9, Z], (p, n) => scale3(wicker(p, n), 1.15), ['py']);
      if (fine) for (let k = 0; k < 4; k++) {
        const [y, t] = [k === 3 ? 0.845 : 0.36 + k * 0.17, k === 3 ? 0.05 : 0.06];
        const o = 0.003;
        face(m, x0, y, x1, y + t, Z + o, 1, scale3(wickerC, k === 3 ? 1.4 : 0.72));
        for (const e of [-1, 1]) { const x = (e > 0 ? x1 : x0) + e * o; quadN(m, [x, y, 0.7], [x, y, Z], [x, y + t, Z], [x, y + t, 0.7], [e, 0, 0], scale3(wickerC, k === 3 ? 1.2 : 0.6)); }
      }
      flat(m, x0, x1, 0.5, Z, 0.852, scale3(wickerC, 0.25));
      if (!fine) { box(m, [x0 + 0.06, 0.86, 0.58], [x1 - 0.06, 1.04, Z - 0.08], scale3(crust[1], 0.9), ['ny']); return; }
      for (let k = 0; k < 5; k++) {
        const [bx, bz] = [lerp(x0 + 0.075, x1 - 0.075, k < 3 ? k / 2 : k - 3) + q.jitter(0.015), lerp(0.6, Z - 0.1, k < 3 ? 0 : 1) + q.jitter(0.02)];
        const c = scale3(crust[q.int(0, 3)], q.range(0.95, 1.1));
        const [lx, lz, top] = [q.jitter(0.03), q.jitter(0.03), lerp(1.0, 1.07, q.next())];
        tube(m, [[bx, 0.86, bz], [bx + lx * 0.8, top - 0.05, bz + lz * 0.8], [bx + lx, top, bz + lz]], [0.032, 0.032, 0.014], 4, (p) => scale3(c, 0.7 + 0.45 * clamp01((p[1] - 0.86) / 0.2)));
      }
    });
  }
  // The bin of rolls on the front.
  box(m, [-0.75, 0.3, 0.6], [0.75, 0.84, 0.9], panel(1.05, 3), ['py', 'nx', 'px']);
  if (fine) for (const s of [-1, 0]) fielded(m, (u, v, o) => [u, v, 0.9 + o], [s * 0.72 + 0.02, 0.36, s * 0.72 + 0.7, 0.78], panel(1.08, 4), { proud: 0, rise: 0.008, rim: 0.04 });
  bare(m, () => {
    flat(m, -0.75, 0.75, 0.6, 0.9, fine ? 0.808 : 0.86, fine ? scale3(crust[0], 0.35) : scale3(crust[3], 0.85));
    if (fine) for (let i = 0; i < 2; i++) fruit(m, [i * 0.75 - 0.74, 0.61, i * 0.75 - 0.01, 0.89], () => 0.815, 0.095, 4, [crust[i], scale3(crust[i], 1.1)], q, { fill: fillTo, high: 0.6 });
  });
  return done(m, size, level);
}

// ---------------------------------------------------------------- the chest freezer

const FROZEN = [['#b8402c', '#e4decd'], ['#3f6d9b', '#e4decd'], ['#e3dccb', '#3f6d9b'], ['#5f8a44', '#e8d48a'], ['#d9a429', '#7a3320'], ['#6f4a80', '#e0c25a'], ['#3f8f94', '#e4decd']];

/**
 * A chest freezer island: an enamelled tub with eased edges on a recessed plinth, a bumper rail round it out to the bounds, sliding lids in eased frames over
 * the goods (the glass is not drawn). Settings `g`: `lids` (along it), `rows` (goods across), `gaps` (0–1), `word` (on both long sides). `look`: `paint`,
 * `bumper`, `trim` (the lids' frames), `inside`, `grime`.
 */
export function chestFreezerMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const paintC = hex(look.paint);
  const insideC = hex(look.inside ?? '#c3d0d6');
  if (level >= 2) return standIn(size, scale3(mix3(paintC, insideC, 0.5), 0.9), scale3(paintC, 0.9));
  const m = new Mesh();
  // Solid: the plinth and the top (in from the ends and the sides), the tub with its bumper (the bounds).
  m.boxes = [[-1.05, 0, -0.8, 1.05, h, 0.8], [-X, 0.2, -Z, X, 0.9, Z]];
  const fine = level === 0;
  const grime = look.grime ?? 0.2;
  const enamel = steel(paintC, grime);
  const bumperC = hex(look.bumper ?? '#2b2d30');
  const trimC = hex(look.trim ?? '#8b9094');
  const [xo, zo] = [1.05, 0.8];
  const fw = 0.07;
  const [xi, zi] = [xo - fw, zo - fw];
  const yc = 0.86;
  const lit = (k) => scale3(insideC, k);
  const lids = Math.max(2, g.lids ?? 3);
  const rows = Math.max(2, g.rows ?? 3);
  // What lies under the lids: packs flat in their places (their own draw, the same at every level).
  const q = rng(seed * 131 + 5);
  const cols = lids * 2;
  const packs = [];
  for (let i = 0; i < cols; i++) {
    let kind = q.int(0, FROZEN.length - 1);
    for (let j = 0; j < rows; j++) {
      if (q.next() < 0.6) kind = q.int(0, FROZEN.length - 1);
      packs.push({ i, j, kind, tub: (i + kind) % 5 === 1, top: lerp(0.925, 0.965, q.next()), gone: q.next() < (g.gaps ?? 0.1), turn: q.jitter(0.012) });
    }
  }
  box(m, [-xo, 0, -zo], [xo, 0.2, zo], hex('#1c1d1f'), ['ny', 'py']);
  if (!fine) {
    box(m, [-X, 0.2, -Z], [X, 0.9, Z], enamel);
    box(m, [-xo, 0.9, -zo], [xo, h, zo], enamel, ['ny', 'py']);
    const trim = scale3(trimC, 1);
    for (const s of [-1, 1]) { flat(m, -xo, xo, Math.min(s * zi, s * zo), Math.max(s * zi, s * zo), h, trim); flat(m, Math.min(s * xi, s * xo), Math.max(s * xi, s * xo), -zi, zi, h, trim); }
    flat(m, -xi, xi, -zi, zi, 0.93, lit(0.8));
    // One patch under each half of a lid, the mean colour of the packs there.
    for (let i = 0; i < lids; i++) for (let j = 0; j < 2; j++) {
      const under = packs.filter((p) => !p.gone && Math.floor(p.i / 2) === i && (j ? (p.j + 0.5) / rows >= 0.5 : (p.j + 0.5) / rows <= 0.5)).map((p) => mix3(hex(FROZEN[p.kind][0]), hex(FROZEN[p.kind][1]), 0.25));
      if (!under.length) continue;
      const mean = [0, 1, 2].map((k) => under.reduce((a, c) => a + c[k], 0) / under.length);
      flat(m, lerp(-xi, xi, i / lids) + 0.05, lerp(-xi, xi, (i + 1) / lids) - 0.05, j ? 0.05 : -zi + 0.04, j ? zi - 0.04 : -0.05, 0.96, scale3(mean, 0.9));
    }
    flat(m, -xi, xi, -0.025, 0.025, h, trim);
    for (let i = 1; i < lids; i++) flat(m, lerp(-xi, xi, i / lids) - 0.02, lerp(-xi, xi, i / lids) + 0.02, -zi, zi, h, trim);
    return m;
  }
  // The tub, its edges eased, a bumper rail out to the bounds, a strip along its foot.
  const set = 0.025;
  eased(m, [-X + set, 0.2, -Z + set], [X - set, 0.9, Z - set], 0.045, enamel, { under: true });
  const bumper = steel(bumperC, grime);
  for (const [y0, y1] of [[0.44, 0.53], [0.21, 0.25]]) {
    const o = y0 > 0.4 ? 0 : 0.012;
    const line = [[-X + o + 0.04, -Z + o], [X - o - 0.04, -Z + o], [X - o, -Z + o + 0.04], [X - o, Z - o - 0.04], [X - o - 0.04, Z - o], [-X + o + 0.04, Z - o], [-X + o, Z - o - 0.04], [-X + o, -Z + o + 0.04]];
    line.forEach((a, k) => {
      const b = line[(k + 1) % 8];
      const n = [a[0] + b[0] ? (Math.abs(a[0] - b[0]) < 0.001 || k % 2 ? Math.sign(a[0] + b[0]) : 0) : 0, 0, Math.abs(a[1] - b[1]) < 0.001 || k % 2 ? Math.sign(a[1] + b[1]) : 0];
      const inn = ([x, z]) => [x - Math.sign(x) * 0.03, z - Math.sign(z) * 0.03];
      const [c, e] = [inn(a), inn(b)];
      quadN(m, [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], n, bumper);
      if (y0 > 0.4) quadN(m, [a[0], y1, a[1]], [b[0], y1, b[1]], [e[0], y1 + 0.012, e[1]], [c[0], y1 + 0.012, c[1]], [0, 1, 0], scale3(bumperC, 1.5));
    });
  }
  if (g.word) for (const s of [-1, 1]) word(m, g.word, 0, 0.64, s * (Z - set + 0.003), s, 0.14, bumperC);
  // The top: a steel frame round the opening, eased outside, a dark seal inside it.
  const R = (x, z, y) => [[-x, y, -z], [x, y, -z], [x, y, z], [-x, y, z]];
  const rings = [R(xo, zo, 0.88), R(xo, zo, h - 0.02), R(xo - 0.018, zo - 0.018, h), R(xi, zi, h), R(xi, zi, yc)];
  const away = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]];
  for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    quadN(m, rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i], k === 2 ? [0, 1, 0] : k === 3 ? away[i].map((v) => -v) : [away[i][0], k, away[i][2]], k === 3 ? (p) => lit(p[1] > yc + 0.01 ? 0.75 : 0.45) : scale3(trimC, [0.85, 1.3, 1.05][k]));
  }
  flat(m, -xi, xi, -zi, zi, yc, lit(0.5));
  for (const { i, j, kind, tub, top, gone, turn } of packs) {
    if (gone) continue;
    const [body, label] = FROZEN[kind].map(hex);
    const [x0, x1, z0, z1] = [lerp(-xi, xi, i / cols) + 0.014, lerp(-xi, xi, (i + 1) / cols) - 0.014, lerp(-zi, zi, j / rows) + 0.014 + turn, lerp(-zi, zi, (j + 1) / rows) - 0.014 + turn];
    if (tub) {
      // A round tub, its lid of the label's colour.
      const R0 = Math.min(x1 - x0, z1 - z0) * 0.47;
      spun(m, [(x0 + x1) / 2, yc, (z0 + z1) / 2], [0, 1, 0], [[R0 * 0.92, 0], [R0, top - yc - 0.012], [R0 * 0.9, top - yc], [0, top - yc]], 7, (p) => scale3(p[1] > top - 0.02 ? label : body, p[1] < yc + 0.01 ? 0.4 : 1), { hard: [1, 2] });
      continue;
    }
    box(m, [x0, yc, z0], [x1, top, z1], (p, n) => scale3(body, n[1] > 0.5 ? 1 : p[1] < yc + 0.01 ? 0.3 : 0.75), ['ny']);
    flat(m, lerp(x0, x1, 0.14), lerp(x0, x1, 0.86), lerp(z0, z1, 0.3), lerp(z0, z1, 0.74), top + 0.003, label);
  }
  // The lids: a rail down the middle and one between each two, a pull on each.
  const rail = (a, b) => slab(m, [a[0], a[1], b[0], b[1], h - 0.022], [a[0] + 0.004, a[1] + 0.004, b[0] - 0.004, b[1] - 0.004, h - 0.001], (p, n) => scale3(trimC, n[1] > 0.5 ? 1.1 : 0.6));
  rail([-xi, -0.026], [xi, 0.026]);
  for (let i = 1; i < lids; i++) for (const s of [-1, 1]) rail([lerp(-xi, xi, i / lids) - 0.02, s < 0 ? -zi : 0.026], [lerp(-xi, xi, i / lids) + 0.02, s < 0 ? -0.026 : zi]);
  for (let i = 0; i < lids; i++) for (const s of [-1, 1]) flat(m, lerp(-xi, xi, (i + 0.5) / lids) - 0.08, lerp(-xi, xi, (i + 0.5) / lids) + 0.08, Math.min(s * 0.04, s * 0.066), Math.max(s * 0.04, s * 0.066), h - 0.004, scale3(bumperC, 1.2));
  return done(m, size, level);
}

// ---------------------------------------------------------------- the produce stand

const PRODUCE = {
  fruit: [['#b8322a', '#a82a2a'], ['#d0741f', '#d98a2e'], ['#d9b62a', '#cfa62a'], ['#7a9a2f', '#8aa83c'], ['#8a2f4a', '#7a2a44']],
  veg: [['#4f7a2f', '#5f8a3a'], ['#b85a22', '#c8692a'], ['#5a2f5a', '#6a3a68'], ['#b8a06a', '#c8b07a'], ['#a82f24', '#b83a2c']],
};

/**
 * A produce stand, seen from every side: a boarded plinth under four crates of fruit with a melon in the middle; a crate on a bracket against each of two
 * sides under a price board, a long tray on a panel against the other two. Settings `g`: `goods` (`fruit`, `veg` or `mixed`), `fill` (0–1). `look`:
 * `wood`, `crate`, `board` (the price boards), `grime`.
 */
export function produceMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const woodC = hex(look.wood);
  const crateC = hex(look.crate ?? look.wood);
  const m = new Mesh();
  if (level >= 2) {
    box(m, [-0.5, 0, -0.5], [0.5, 1.1, 0.5], scale3(woodC, 0.9), ['ny']);
    box(m, [-X, 0.3, -0.3], [X, 0.7, 0.3], scale3(crateC, 0.85));
    box(m, [-0.6, 0.5, -Z], [0.6, 0.67, Z], scale3(crateC, 0.85));
    return m;
  }
  // Solid: the plinth and its tray, the side crates with their brackets and boards (along x), the long trays with their panels (along z), the heap. Open: the
  // corners, under the crates and the trays.
  m.boxes = [
    [-0.5, 0, -0.5, 0.5, 1.1, 0.5],
    [-0.6, 0.2, -0.2, 0.6, 1, 0.2],
    [-0.2, 0.2, -0.6, 0.2, 0.8, 0.6],
    [-X, 0.3, -0.3, X, 0.7, 0.3],
    [-0.6, 0.5, -Z, 0.6, 0.7, Z],
    [-0.12, 1.1, -0.1, 0.12, h, 0.14],
  ];
  const fine = level === 0;
  const r = rng(seed);
  const shape = { jitter: 0.06, grime: look.grime ?? 0.25 };
  const wood = (k = 1, i = 0) => woodTone(scale3(woodC, k), r, shape, seed + i);
  const crate = (k = 1, i = 0) => woodTone(scale3(crateC, k), r, { ...shape, grime: shape.grime * 0.6 }, seed + 30 + i);
  const kinds = g.goods === 'veg' ? PRODUCE.veg : g.goods === 'fruit' ? PRODUCE.fruit : [0, 1, 2, 3, 4].map((k) => (k % 2 ? PRODUCE.veg : PRODUCE.fruit)[k]);
  const fillTo = g.fill ?? 0.92;
  let count = seed % 5;
  /** A crate of one kind: its sides to `yw`, a dark bed, round tops of radius `R` in `rows` across. */
  const crateOf = (x0, x1, z0, z1, y0, yw, yt, R, rows, skip = []) => {
    const q = rng(seed * 131 + 7 * count);
    const kind = kinds[count++ % kinds.length].map(hex);
    if (!fine) {
      const ck = crate();
      box(m, [x0, y0, z0], [x1, lerp(yw, yt, 0.5), z1], (p, n) => (n[1] > 0.5 ? scale3(kind[0], 0.9) : ck(p, n)));
      return;
    }
    box(m, [x0, y0, z0], [x1, yw, z1], crate(1, count), ['py', ...skip]);
    const yb = yw - 0.02;
    bare(m, () => {
      flat(m, x0, x1, z0, z1, yb, scale3(kind[0], 0.22));
      fruit(m, [x0 + 0.012, z0 + 0.012, x1 - 0.012, z1 - 0.012], () => yb - 0.002, R, rows, kind, q, { fill: fillTo, high: (yt - yb) / R });
    });
  };
  // The plinth: a boarded box between corner posts, a dark kick.
  if (fine) {
    box(m, [-0.485, 0, -0.485], [0.485, 1, 0.485], scale3(woodC, 0.25), ['ny', 'py']);
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
      const [a, b] = [0.06 + k * 0.235, 0.06 + k * 0.235 + 0.222];
      along(m, [1, 0, 0], () => face(m, -0.5, a, 0.5, b, s * 0.497, s, wood(1, k)));
      along(m, [0, 0, 1], () => quadN(m, [s * 0.497, a, -0.5], [s * 0.497, a, 0.5], [s * 0.497, b, 0.5], [s * 0.497, b, -0.5], [s, 0, 0], wood(0.92, k + 4)));
    }
    along(m, [0, 1, 0], () => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(m, [sx > 0 ? 0.44 : -0.504, 0, sz > 0 ? 0.44 : -0.504], [sx > 0 ? 0.504 : -0.44, 1, sz > 0 ? 0.504 : -0.44], wood(0.86, 9), ['ny', 'py', sx > 0 ? 'nx' : 'px', sz > 0 ? 'nz' : 'pz']); });
  } else box(m, [-0.5, 0, -0.5], [0.5, 1, 0.5], wood(), ['ny', 'py']);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) crateOf(i ? 0.004 : -0.51, i ? 0.51 : -0.004, j ? 0.004 : -0.51, j ? 0.51 : -0.004, 1, 1.06, 1.1, 0.083, 3, [i ? 'nx' : 'px', j ? 'nz' : 'pz']);
  // A melon in the middle, striped, its stalk up.
  bare(m, () => {
    const veg = g.goods === 'veg';
    const melon = hex(veg ? '#c8692a' : '#4f7a3a');
    if (!fine) { box(m, [-0.12, 1.06, -0.1], [0.12, h, 0.14], melon, ['ny']); return; }
    const R = 0.12;
    const cy = h - 0.018 - R * 0.8;
    spun(m, [0, 0, 0.02], [0, 1, 0], [[R * 0.7, cy - R * 0.55], [R, cy], [R * 0.72, cy + R * 0.58], [0, cy + R * 0.8]], 10, (p) => scale3(melon, (Math.round((Math.atan2(p[2] - 0.02, p[0]) / 6.2832) * 10) % 2 ? 0.7 : 1.15) * lerp(0.7, 1.05, clamp01((p[1] - cy + R) / R / 1.8))));
    tube(m, [[0, h - 0.03, 0.02], [0.012, h, 0.026]], 0.009, 4, () => hex('#6a5a34'));
  });
  for (const s of [-1, 1]) {
    // Along x: a bracket, a crate out to the bounds, a price board in a frame above it.
    const [xa, xb] = s > 0 ? [0.5, 0.6] : [-0.6, -0.5];
    box(m, [xa, 0.2, -0.2], [xb, 0.3, 0.2], wood(0.8, 12), ['py']);
    crateOf(s > 0 ? 0.505 : -X, s > 0 ? X : -0.505, -0.3, 0.3, 0.3, 0.655, 0.7, 0.07, 2);
    const boardC = hex(look.board ?? '#23262a');
    if (fine) {
      box(m, [xa, 0.74, -0.2], [xb, 1, 0.2], wood(0.9, 13), ['ny', s > 0 ? 'nx' : 'px']);
      bare(m, () => {
        const X1 = s * 0.603;
        const on = (z0, z1, y0, y1, o, c) => quadN(m, [X1 + s * o, y0, z0], [X1 + s * o, y0, z1], [X1 + s * o, y1, z1], [X1 + s * o, y1, z0], [s, 0, 0], c);
        on(-0.178, 0.178, 0.762, 0.978, 0, boardC);
        // Chalk: a round fruit, two lines, a price.
        const chalk = scale3(hex('#d8d2c0'), 0.95);
        sheet(m, Array.from({ length: 6 }, (_, k) => [X1 + s * 0.003, 0.905 + Math.sin(k * 1.0472) * 0.035, -s * 0.11 + Math.cos(k * 1.0472) * 0.035]), [s, 0, 0], scale3(hex(kinds[(seed + (s > 0 ? 1 : 0)) % kinds.length][0]), 1.2));
        for (const [a, b, y] of [[-0.04, 0.14, 0.915], [-0.04, 0.09, 0.885]]) on(Math.min(s * a, s * b), Math.max(s * a, s * b), y, y + 0.012, 0.003, chalk);
        engrave(seed % 2 ? '2.50' : '1.80', [X1 + s * 0.003, 0.785, 0], [0, 0, s], 0.065, (...q) => quadN(m, ...q, [s, 0, 0], chalk));
      });
    } else box(m, [xa, 0.7, -0.2], [xb, 1, 0.2], boardC, ['ny']);
    // Along z: a panel, two long trays out to the bounds, a price on each lip.
    const [za, zb] = s > 0 ? [0.5, 0.6] : [-0.6, -0.5];
    box(m, [-0.2, 0.2, za], [0.2, 0.8, zb], wood(0.85, 14), [s > 0 ? 'nz' : 'pz']);
    for (let k = 0; k < 2; k++) crateOf(k ? 0.004 : -0.6, k ? 0.6 : -0.004, s > 0 ? 0.505 : -Z + 0.004, s > 0 ? Z - 0.004 : -0.505, 0.5, 0.655, 0.7, 0.072, 4, [k ? 'nx' : 'px']);
    if (fine) bare(m, () => { for (const x of [-0.3, 0.3]) face(m, x - 0.055, 0.55, x + 0.055, 0.615, s * Z, s, PALE); });
  }
  return done(m, size, level);
}
