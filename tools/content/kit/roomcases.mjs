// The rooms' cabinets, wall shelf and waste bin, drawn again (KIT-REFRESH, docs/coordination/2026-12-29-kit-refresh.md; the bookcases are
// kit/roomseats.mjs). Size, solid and how each breaks are the first versions' (kit/cabinet.mjs and kit/shop.mjs, now gone); the looks of a piece differ in their
// parts (`set`): fronts, pulls, what it stands on, lids.
//
// Game space, metres; the front is +z.

import { rng } from '../env/rng.mjs';
import { Mesh, bare, box, clamp01, groundShade, hex, quadN, scale3, standIn, triN } from './geom.mjs';
import { apart, layerStep } from './coplanar.mjs';
import { woodTone } from './crate.mjs';
import { spun } from './house.mjs';
import { fielded, framed, pullOn, shelfOfBooks, slab } from './roomseats.mjs';
import { plankTop } from './roomtables.mjs';
import { along, fill, sheet, skin, tube } from './vessel.mjs';

const lerp = (p, q, t) => p + (q - p) * t;

/**
 * A low cabinet; it collides as its box. Settings `g`: `top` (thickness), `stone` (the top has no wood grain), `plinth` (height of what it stands on),
 * `base`: `kick` (set back under the doors), `feet` (bracket feet) or `legs` (splayed, tapered); `bays`, `open` (indices of bays left open, a shelf in
 * each), `stack` (bays that are `drawers`), `drawerRow` (height of a drawer over each door), `fronts` (`fielded`, `framed`, `flat`), `pull` (`cup`, `drop`,
 * `knob`, `bar`), `device` (a player on an open shelf), `books` (under it). `look`: `wood`, `door`, `top`, `back`, `metal`, `jitter`, `grime`.
 */
export function cupboardMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const wood = hex(look.wood);
  const topC = hex(look.top ?? look.wood);
  const doorC = hex(look.door ?? look.wood);
  if (level > 1) return standIn(size, topC, scale3(doorC, 0.8));
  const r = rng(seed);
  const m = new Mesh();
  const tone = (c, k) => woodTone(c, r, look, seed + k);
  const base = g.base ?? 'kick';
  const [yb, yT] = [g.plinth, h - g.top];
  const zf = Z - 0.045;
  const [x0, x1, zb] = [-X + 0.014, X - 0.014, -Z + 0.004];
  const body = tone(wood, 2);
  const bays = Math.max(1, g.bays ?? 2);
  const open = new Set(g.open ?? []);
  const stack = new Set(g.stack ?? []);
  const inside = tone(scale3(hex(look.back ?? look.wood), look.back ? 0.8 : 0.5), 5);
  const s = 0.022;
  const at = (b) => lerp(x0 + s / 2, x1 - s / 2, b / bays);
  if (level) {
    slab(m, [-X, -Z, X, Z, yT], [-X, -Z, X, Z, h], tone(topC, 1));
    quadN(m, [-X, yT, zf], [X, yT, zf], [X, yT, Z], [-X, yT, Z], [0, -1, 0], scale3(topC, 0.4));
    box(m, [x0, yb, zb], [x1, yT, zf], body, ['py', 'pz']);
    if (base === 'legs') for (const sx of [-1, 1]) for (const z of [zb + 0.05, zf - 0.07]) slab(m, [sx * (x1 - 0.045) - 0.012, z, sx * (x1 - 0.045) + 0.012, z + 0.024, 0], [sx * (x1 - 0.075) - 0.018, z, sx * (x1 - 0.075) + 0.018, z + 0.036, yb], body, ['py']);
    if (base === 'legs') box(m, [x0 + 0.05, 0.02, zb + 0.03], [x1 - 0.05, yb, zf - 0.05], scale3(wood, 0.3), ['ny', 'py']);
    else box(m, [x0 + 0.01, 0, zb], [x1 - 0.01, yb, zf - 0.04], scale3(wood, 0.32), ['ny', 'py', 'nz']);
    for (let b = 0; b < bays; b++) {
      const c = tone(scale3(doorC, 1.04), 40 + b);
      quadN(m, [at(b) - (b ? 0 : s / 2), yb, zf], [at(b + 1) + (b < bays - 1 ? 0 : s / 2), yb, zf], [at(b + 1) + (b < bays - 1 ? 0 : s / 2), yT, zf], [at(b) - (b ? 0 : s / 2), yT, zf], [0, 0, 1], open.has(b) ? (p, n) => scale3(inside(p, n), 0.6) : c);
    }
    return fill(apart(m, layerStep(size, level)), size);
  }
  const topDraw = () => plankTop(m, [X, Z], yT, h, [tone(topC, 1)], scale3(topC, 0.4), { plain: g.stone || g.fronts === 'flat', tuck: 0.016 });
  if (g.stone) bare(m, topDraw);
  else topDraw();
  // The carcass, a frame round its bays.
  along(m, [0, 1, 0], () => box(m, [x0, yb, zb], [x1, yT, zf - 0.012], body, ['py', 'pz']));
  const F = tone(scale3(wood, 1.04), 6);
  along(m, [0, 1, 0], () => { for (let b = 0; b <= bays; b++) box(m, [at(b) - s / 2, yb, zf - 0.012], [at(b) + s / 2, yT, zf], F, ['nz', 'ny', 'py']); });
  along(m, [1, 0, 0], () => { for (let b = 0; b < bays; b++) for (const [ya, yc] of [[yb, yb + 0.02], [yT - 0.016, yT]]) box(m, [at(b) + s / 2, ya, zf - 0.012], [at(b + 1) - s / 2, yc, zf - 0.001], F, ['nz', 'nx', 'px']); });
  // What it stands on.
  if (base === 'legs') {
    for (const sx of [-1, 1]) for (const [z, o] of [[zb + 0.07, -0.02], [zf - 0.075, 0.025]]) tube(m, [[sx * (x1 - 0.045), 0, z + o], [sx * (x1 - 0.085), yb, z]], [0.011, 0.02], 7, body);
    // A dark base set back behind the legs, down to just off the floor: nothing is shot through under it.
    box(m, [x0 + 0.05, 0.02, zb + 0.03], [x1 - 0.05, yb, zf - 0.05], tone(scale3(wood, 0.42), 7), ['py']);
  } else if (base === 'feet') {
    const b = tone(scale3(wood, 0.94), 7);
    along(m, [1, 0, 0], () => {
      const us = [x0 - 0.008, x0 + 0.09, x0 + 0.12, x0 + 0.17, x1 - 0.17, x1 - 0.12, x1 - 0.09, x1 + 0.008];
      const ys = [0, 0, yb * 0.35, yb * 0.6, yb * 0.6, yb * 0.35, 0, 0];
      for (let k = 0; k < 7; k++) {
        quadN(m, [us[k], ys[k], zf + 0.006], [us[k + 1], ys[k + 1], zf + 0.006], [us[k + 1], yb + 0.006, zf + 0.006], [us[k], yb + 0.006, zf + 0.006], [0, 0, 1], b);
        if (ys[k] + ys[k + 1]) quadN(m, [us[k], ys[k], zf + 0.006], [us[k + 1], ys[k + 1], zf + 0.006], [us[k + 1], ys[k + 1], zf - 0.016], [us[k], ys[k], zf - 0.016], [0, -1, 0], scale3(wood, 0.4));
      }
      quadN(m, [us[0], yb + 0.006, zf + 0.006], [us[7], yb + 0.006, zf + 0.006], [us[7], yb + 0.012, zf], [us[0], yb + 0.012, zf], [0, 1, 1], b);
    });
    along(m, [0, 0, 1], () => { for (const sx of [-1, 1]) box(m, sx < 0 ? [x0 - 0.008, 0, zb] : [x1 - 0.012, 0, zb], sx < 0 ? [x0 + 0.012, yb, zf + 0.006] : [x1 + 0.008, yb, zf + 0.006], b, ['ny', 'pz']); });
  } else box(m, [x0 + 0.004, 0, zb], [x1 - 0.004, yb, zf - (g.kick ?? 0.05)], scale3(wood, 0.3), ['ny', 'py']);
  const metal = hex(look.metal ?? '#8b8d8f');
  const face = (u, v, o) => [u, v, zf - 0.006 + o];
  const kind = g.fronts ?? 'fielded';
  const pull = g.pull ?? 'knob';
  const front = ([u0, v0, u1, v1], k, door) => {
    const c = tone(scale3(doorC, 1.05), k);
    along(m, door ? [0, 1, 0] : [1, 0, 0], () => (kind === 'framed' ? framed(m, face, [u0, v0, u1, v1], c, { rail: door ? 0.055 : 0.035 }) : fielded(m, face, [u0, v0, u1, v1], c, { proud: 0.009, rise: 0.006, rim: door ? 0.045 : 0.026, flat: kind === 'flat' })));
    return zf - 0.006 + (kind === 'framed' ? (door ? 0.014 : 0.005) : kind === 'flat' ? 0.014 : door ? 0.009 : 0.015);
  };
  // (A drawer's pull in its middle; a door's near the edge it opens at, a bar upright.)
  const drawerPull = (u0, u1, v, z) => { for (const u of pull !== 'bar' && u1 - u0 > 0.55 ? [0.25, 0.75] : [0.5]) pullOn(m, pull, lerp(u0, u1, u), v, z, metal); };
  const doorPull = (x, v, z) => {
    if (pull !== 'bar') { pullOn(m, pull === 'cup' ? 'knob' : pull, x, v, z, metal); return; }
    bare(m, () => { box(m, [x - 0.005, v - 0.07, z + 0.017], [x + 0.005, v + 0.07, z + 0.026], metal); for (const q of [-1, 1]) box(m, [x - 0.004, v + q * 0.055 - 0.004, z], [x + 0.004, v + q * 0.055 + 0.004, z + 0.017], scale3(metal, 0.7), ['nz', 'pz']); });
  };
  for (let b = 0; b < bays; b++) {
    const [a, c] = [at(b) + s / 2, at(b + 1) - s / 2];
    const [ya, yc] = [yb + 0.02, yT - 0.016];
    if (open.has(b)) {
      // Lined inside, a shelf half way up.
      const [z0, z1] = [zb + 0.03, zf - 0.012];
      quadN(m, [a, ya, z0], [c, ya, z0], [c, yc, z0], [a, yc, z0], [0, 0, 1], inside);
      quadN(m, [a, ya, z0], [c, ya, z0], [c, ya, z1], [a, ya, z1], [0, 1, 0], inside);
      quadN(m, [a, yc, z0], [c, yc, z0], [c, yc, z1], [a, yc, z1], [0, -1, 0], (p, n) => scale3(inside(p, n), 0.6));
      for (const [x, n] of [[a, 1], [c, -1]]) quadN(m, [x, ya, z0], [x, ya, z1], [x, yc, z1], [x, yc, z0], [n, 0, 0], (p, q) => scale3(inside(p, q), 0.8));
      const y = lerp(ya, yc, 0.54);
      along(m, [1, 0, 0], () => box(m, [a, y - 0.009, z0], [c, y + 0.009, z1 - 0.02], tone(scale3(wood, 0.95), 10 + b), ['nx', 'px', 'nz']));
      if (g.books) bare(m, () => shelfOfBooks(m, r, [a + 0.01, c - 0.01], ya, (y - ya) * 0.94, z1 - 0.05, 0.16, look, { fill: 0.75 }, 0));
      if (g.device) bare(m, () => {
        const dw = Math.min((c - a) * 0.72, 0.38);
        const x = lerp(a + 0.02, c - dw - 0.02, r.next());
        const black = hex('#1c1d20');
        slab(m, [x, z1 - 0.24, x + dw, z1 - 0.045, y + 0.009], [x, z1 - 0.24, x + dw, z1 - 0.045, y + 0.066], (p, n) => scale3(black, n[1] > 0.5 ? 1.6 : 1));
        quadN(m, [x + dw * 0.32, y + 0.026, z1 - 0.043], [x + dw * 0.68, y + 0.026, z1 - 0.043], [x + dw * 0.68, y + 0.05, z1 - 0.043], [x + dw * 0.32, y + 0.05, z1 - 0.043], [0, 0, 1], hex('#27414a'));
      });
      continue;
    }
    quadN(m, [a, ya, zf - 0.0105], [c, ya, zf - 0.0105], [c, yc, zf - 0.0105], [a, yc, zf - 0.0105], [0, 0, 1], scale3(wood, 0.2));
    const e = 0.004;
    if (stack.has(b)) {
      const n = Math.max(2, g.drawers ?? 3);
      for (let k = 0; k < n; k++) {
        const [v0, v1] = [lerp(ya, yc, k / n) + e, lerp(ya, yc, (k + 1) / n) - e];
        const z = front([a + e, v0, c - e, v1], 60 + b * 8 + k, false);
        drawerPull(a, c, (v0 + v1) / 2, z);
      }
      continue;
    }
    let yd = yc;
    if (g.drawerRow) {
      yd = yc - g.drawerRow;
      const z = front([a + e, yd + e, c - e, yc - e], 50 + b, false);
      drawerPull(a, c, yd + g.drawerRow / 2, z);
      along(m, [1, 0, 0], () => box(m, [a, yd - 0.008, zf - 0.012], [c, yd + 0.002, zf - 0.001], F, ['nz', 'nx', 'px']));
      yd -= 0.008;
    }
    const z = front([a + e, ya + e, c - e, yd - e], 40 + b, true);
    const q = pull === 'drop' ? 0.056 : 0.03;
    doorPull(b % 2 === 0 && b < bays - 1 ? c - q : a + q, lerp(ya, yd, pull === 'bar' ? 0.74 : 0.62), z);
  }
  return fill(apart(m, layerStep(size, level)), size);
}

/**
 * A wall shelf with what stands on it; nothing of it is solid. Settings `g`: `back` (z of the wall), `depth`, `plank` [top's height, thickness], `stock`
 * (`books`, `jars`, `decor`), `fill`, `bracket`: `scroll` (wrought iron) or `corbel` (sawn wood). `look`: `wood`, `bracket`, `grime`.
 */
export function hungShelfMesh(seed, size, g, look, level) {
  const [w, h] = size;
  const [X, z0, z1] = [w / 2, g.back ?? 0, (g.back ?? 0) + (g.depth ?? 0.2)];
  const [top, thick] = g.plank;
  const wood = hex(look.wood);
  const iron = hex(look.bracket ?? '#3a3a3c');
  const room = h - top;
  const m = new Mesh();
  const stock = g.stock ?? 'books';
  if (level > 1) {
    slab(m, [-X + 0.01, z0, X - 0.01, z1 - 0.01, 0.03], [-X, z0, X, z1, top], scale3(wood, 0.85), ['nz']);
    slab(m, [-X + 0.06, z0 + 0.03, X - 0.06, z1 - 0.04, top], [-X + 0.06, z0 + 0.03, X - 0.06, z1 - 0.04, h], scale3(hex(stock === 'jars' ? '#9aa39b' : '#6e4a34'), 0.8), ['nz']);
    return m;
  }
  const r = rng(seed);
  const tone = (c, k) => woodTone(c, r, { jitter: 0.06, ...look }, seed + k);
  const c = tone(wood, 1);
  // The plank: a round front edge.
  along(m, [1, 0, 0], () => {
    const P = level ? [[top - thick, z1 - 0.006], [top, z1]] : [[top - thick, z1 - 0.012], [top - thick * 0.7, z1 - 0.002], [top - thick * 0.35, z1], [top - 0.002, z1 - 0.006]];
    const loop = P.map(([y, z]) => [[-X, y, z0], [X, y, z0], [X, y, z], [-X, y, z]]);
    skin(m, loop, c, { wrap: true, seam: () => true });
    sheet(m, loop[loop.length - 1], [0, 1, 0], c);
    sheet(m, loop[0], [0, -1, 0], scale3(wood, 0.5));
  });
  const under = top - thick;
  for (const s of [-1, 1]) {
    const x = s * (X - Math.min(0.13, w * 0.16));
    if (level) { sheet(m, [[x, 0, z0 + 0.004], [x, under, z0 + 0.004], [x, under, z1 - 0.03]], [1, 0, 0], scale3(iron, 0.9)); sheet(m, [[x - 0.012, 0, z0 + 0.004], [x - 0.012, under, z0 + 0.004], [x - 0.012, under, z1 - 0.03]], [-1, 0, 0], scale3(iron, 0.8)); continue; }
    if (g.bracket === 'corbel') {
      const P = [[0, 0], [0.018, 0], [0.03, 0.012], [0.034, 0.03], [0.06, 0.042], [0.09, 0.05], [0.105, 0.062], [0.105, under], [0, under]].map(([z, y]) => [y, z0 + z]);
      const b = tone(iron, 4);
      along(m, [0, 0, 1], () => {
        for (const k of [-1, 1]) {
          const pts = P.map(([y, z]) => [x + k * 0.013, y, z]);
          for (let i = 1; i + 1 < pts.length - 1; i++) triN(m, pts[pts.length - 1], pts[i], pts[i + 1], [k, 0, 0], b);
          triN(m, pts[pts.length - 1], pts[0], pts[1], [k, 0, 0], b);
        }
        for (let i = 0; i < 7; i++) quadN(m, [x - 0.013, ...P[i]], [x + 0.013, ...P[i]], [x + 0.013, ...P[i + 1]], [x - 0.013, ...P[i + 1]], i === 6 ? [0, 0, 1] : [0, -1, 0.5], b);
      });
    } else bare(m, () => {
      // Wrought iron: a strap down the wall, one under the plank, a scroll between.
      const k = (p, n) => scale3(iron, 0.75 + 0.35 * clamp01(n[1] + 0.3));
      box(m, [x - 0.011, 0, z0], [x + 0.011, under, z0 + 0.006], k, ['nz', 'py']);
      box(m, [x - 0.011, under - 0.006, z0 + 0.006], [x + 0.011, under, z1 - 0.02], k, ['py', 'nz']);
      tube(m, [[x, 0.01, z0 + 0.008], [x, 0.012, z0 + 0.034], [x, 0.028, z0 + 0.052], [x, 0.046, z0 + 0.062], [x, 0.063, z0 + 0.084], [x, 0.055, z0 + 0.104], [x, 0.045, z0 + 0.094], [x, 0.05, z0 + 0.085]], 0.0045, 5, k, { caps: true });
    });
  }
  const [a, b] = [-X + 0.04, X - 0.04];
  if (level) {
    const col = hex(stock === 'jars' ? '#9aa39b' : stock === 'decor' ? '#5d7045' : '#6e3a30');
    slab(m, [a, z0 + 0.02, lerp(a, b, 0.55), z1 - 0.03, top], [a, z0 + 0.02, lerp(a, b, 0.55), z1 - 0.03, h], scale3(col, 0.85), ['nz']);
    slab(m, [lerp(a, b, 0.58), z0 + 0.02, b - 0.03, z1 - 0.03, top], [lerp(a, b, 0.58), z0 + 0.02, b - 0.03, z1 - 0.03, top + room * 0.72], scale3(col, 0.72), ['nz']);
    return fill(apart(m, layerStep(size, level)), size);
  }
  const zm = (z0 + z1) / 2;
  bare(m, () => {
    const shade = (c0, k = 1) => (p, n) => scale3(c0, k * (0.74 + 0.32 * clamp01(n[1] + 0.3)));
    const pot = (x, q, y1, c0) => { const col = shade(c0); spun(m, [x, 0, zm], [0, 1, 0], [[q * 0.72, top], [q * 0.94, y1 - 0.022], [q * 0.94, y1 - 0.02], [q * 1.04, y1 - 0.018], [q * 1.04, y1], [q * 0.88, y1], [0, y1 - 0.012]], 9, (p, n, row) => (row > 4 ? hex('#33271d') : col(p, n)), { hard: [2, 3, 4, 5] }); };
    if (stock === 'books') {
      shelfOfBooks(m, r, [a, b], top, room * 0.97, z1 - 0.02, 0.1, look, { fill: g.fill }, 0);
      box(m, [a - 0.012, top, zm - 0.04], [a - 0.006, top + room * 0.5, zm + 0.04], shade(iron), ['ny']);
    } else if (stock === 'jars') {
      const LIDS = ['#8d8f92', '#a88a4e', '#6f3a30'];
      const WHAT = ['#b9a27a', '#7d4a2e', '#c9c2b0', '#8a8f5a', '#a8553a', '#d3b56a'];
      let x = a + 0.005;
      while (x < b - 0.08) {
        const [q, jh] = [r.range(0.034, 0.048), room * r.range(0.42, 0.97)];
        if (r.next() < g.fill) {
          const cx = x + q;
          const inn = shade(hex(WHAT[r.int(0, 5)]), 0.95);
          const lid = shade(hex(LIDS[r.int(0, 2)]));
          const y1 = top + jh;
          const fullness = r.range(0.55, 0.9);
          spun(m, [cx, 0, zm + r.range(-0.008, 0.008)], [0, 1, 0], [[q, top], [q, top + (y1 - 0.04 - top) * fullness], [q, y1 - 0.04], [q * 0.82, y1 - 0.024], [q * 0.9, y1 - 0.022], [q * 0.9, y1], [0, y1]], 9, (p, n, row) => (row > 3 ? lid(p, n) : row ? scale3(hex('#a9b3ae'), 0.75 + 0.3 * clamp01(n[1] + 0.2)) : inn(p, n)), { hard: [1, 2, 4, 5] });
        }
        x += q * 2 + 0.012;
      }
    } else {
      // A plant in a pot, a few books, a picture in its frame.
      pot(a + 0.055, 0.05, top + 0.1, hex('#a85f3c'));
      const leaf = hex('#4f7040');
      for (let k = 0; k < 9; k++) {
        const t = (k / 9) * Math.PI * 2 + r.range(-0.2, 0.2);
        const [out, up] = [r.range(0.03, 0.058), room * r.range(0.55, 0.97)];
        const [dx, dz] = [Math.cos(t), Math.sin(t)];
        const [p, q, e] = [[a + 0.055, top + 0.088, zm], [a + 0.055 + dx * out * 0.8, top + lerp(0.1, up, 0.65), zm + dz * out * 0.8], [a + 0.055 + dx * out * 1.25, top + up, zm + dz * out]];
        for (const n of [1, -1]) for (const [u, v] of [[[-dz * 0.013, dx * 0.013], 1], [[dz * 0.013, -dx * 0.013], 1]]) triN(m, p, [q[0] + u[0], q[1], q[2] + u[1]], e, [dx * n, 0.3 * n * v, dz * n], scale3(leaf, r.range(0.75, 1.15) * (n > 0 ? 1 : 0.7)));
      }
      shelfOfBooks(m, r, [a + 0.17, b - 0.25], top, room * 0.75, z1 - 0.02, 0.1, look, { fill: 0.95 }, 0);
      const lean = (u, v, o) => [u, top + v, z0 + 0.06 - v * 0.2 + o];
      const [u0, u1, v1] = [b - 0.2, b - 0.02, 0.235];
      framed(m, lean, [u0, 0.002, u1, v1], shade(hex('#a88a4e')), { proud: 0.014, deep: 0.006, rail: 0.018 });
      for (const [va, vb, c0] of [[0.036, 0.1, '#5d6a48'], [0.1, v1 - 0.036, '#8fa3ad']]) quadN(m, lean(u0 + 0.035, va, 0.0095), lean(u1 - 0.035, va, 0.0095), lean(u1 - 0.035, vb, 0.0095), lean(u0 + 0.035, vb, 0.0095), [0, 0, 1], hex(c0));
    }
  });
  return fill(apart(m, layerStep(size, level)), size);
}

/**
 * A waste bin; it collides as its box. Settings `g`: `taper` (the foot's size as a part of the rim's), `lid`: `open` (a rolled rim, dark inside), `bag` (open,
 * a liner folded over the rim), `pedal` (a low lid, its hinge behind and a pedal in front) or `dome` (a push flap under a dome); `ribs` (pressed rings).
 * `look`: `paint`, `rim`, `band`, `grime`.
 */
export function roomBinMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const paint = hex(look.paint);
  const m = new Mesh();
  const taper = g.taper ?? 0.8;
  if (level > 1) {
    slab(m, [-X * taper, -Z * taper, X * taper, Z * taper, 0], [-X, -Z, X, Z, h], (p, n) => scale3(paint, n[1] > 0.5 ? (g.lid === 'pedal' || g.lid === 'dome' ? 0.95 : 0.4) : 0.85));
    return m;
  }
  const n = level ? 8 : 12;
  const grime = look.grime ?? 0.3;
  // A square tub, its corners rounded.
  const c = 0.036;
  const turn = level ? [0, 1] : [0, 0.5, 1];
  const ring = (k, y) => [0, 1, 2, 3].flatMap((q) => turn.map((t) => {
    const a = (q + t) * (Math.PI / 2);
    return [((q === 0 || q === 3 ? 1 : -1) * (X - c) + c * Math.cos(a)) * k, y, ((q < 2 ? 1 : -1) * (Z - c) + c * Math.sin(a)) * k];
  }));
  const col = (c, k = 1) => (p, q) => scale3(c, k * groundShade(p[1], 0.2, 1 - grime * 0.6) * (0.82 + 0.22 * clamp01(q[1] + 0.4)));
  const [pc, rc] = [col(paint), col(hex(look.rim ?? look.paint))];
  const lid = g.lid ?? 'open';
  const closed = lid === 'pedal' || lid === 'dome';
  const yr = lid === 'dome' ? h * 0.72 : lid === 'pedal' ? h * 0.86 : h;
  if (level) {
    // (A banded one keeps its band rather than its rim.)
    const b = look.band ? col(hex(look.band)) : null;
    if (b) skin(m, [ring(taper, 0), ring(lerp(taper, 1, 0.58), yr * 0.58), ring(lerp(taper, 1, 0.7), yr * 0.7), ring(1, yr)], (p, q, row) => (row === 1 ? b(p, q) : pc(p, q)), { wrap: true, hard: [1, 2] });
    else skin(m, [ring(taper, 0), ring(0.95, yr - 0.03), ring(1, yr - 0.03), ring(1, yr)], (p, q, row) => (row ? rc(p, q) : pc(p, q)), { wrap: true, hard: [1, 2] });
    const flat = lid === 'dome' ? 0.8 : 0.6;
    if (closed) skin(m, [ring(1, yr), ring(flat, h)], pc, { wrap: true });
    sheet(m, ring(closed ? flat : 1, h), [0, 1, 0], closed ? pc : scale3(paint, 0.3));
    return fill(m, size);
  }
  const sizeAt = (y) => lerp(taper, 0.955, y / yr);
  // The body: a rolled foot, pressed rings or a painted band, a rolled rim.
  const rows = [[taper * 0.97, 0], [taper * 1.02, 0.008], [taper * 1.02, 0.02], [sizeAt(0.03), 0.028]];
  const marks = [0, 0, 0, 0];
  if (g.ribs) for (let k = 0; k < g.ribs; k++) { const y = lerp(0.12, yr - 0.12, k / Math.max(1, g.ribs - 1)); rows.push([sizeAt(y - 0.01), y - 0.01], [sizeAt(y) + 0.022, y], [sizeAt(y + 0.01), y + 0.01]); }
  if (look.band) { const [a, b] = [yr * 0.58, yr * 0.7]; rows.push([sizeAt(a), a], [sizeAt(b), b]); }
  rows.sort((p, q) => p[1] - q[1]);
  rows.push([sizeAt(yr - 0.04), yr - 0.04], [1, yr - 0.032], [1, yr - 0.008], [0.985, yr]);
  const band = look.band ? hex(look.band) : null;
  const last = rows.length;
  const hard = rows.map((_, k) => k).filter((k) => k > last - 5 || (band && Math.abs(rows[k][1] - yr * 0.64) < yr * 0.061));
  const bandC = band && col(band);
  skin(m, rows.map(([k, y]) => ring(k, y)), (p, q, row) => (row >= last - 4 ? rc(p, q) : band && rows[row][1] > yr * 0.575 && rows[row][1] < yr * 0.69 ? bandC(p, q) : pc(p, q)), { wrap: true, hard });
  sheet(m, ring(taper * 0.97, 0), [0, -1, 0], scale3(paint, 0.3));
  if (!closed) {
    // Inside: dark walls, crumpled paper at the bottom.
    const dark = scale3(paint, 0.28);
    const liner = lid === 'bag';
    const bag = hex('#26272a');
    if (liner) skin(m, [ring(1.0, yr - 0.075).map(([x, y, z], i) => [x * 1.004, y - (i % 3) * 0.008, z * 1.004]), ring(1.012, yr - 0.03), ring(1.008, yr + 0.002), ring(0.95, yr + 0.004)], (p, q) => scale3(bag, 0.9 + 0.7 * clamp01(q[1])), { wrap: true });
    else skin(m, [ring(0.985, yr), ring(0.93, yr)], rc, { wrap: true });
    skin(m, [ring(liner ? 0.95 : 0.93, yr + (liner ? 0.004 : 0)), ring(0.86, yr - 0.17)], () => (liner ? scale3(bag, 0.6) : dark), { wrap: true });
    sheet(m, ring(0.86, yr - 0.17), [0, 1, 0], scale3(hex('#2a2622'), 0.8));
    const r = rng(seed);
    for (let k = 0; k < 4; k++) {
      const [x, z, q] = [r.range(-0.4, 0.4) * X, r.range(-0.4, 0.4) * Z, r.range(0.025, 0.04)];
      const c = hex(['#cfcabd', '#b8b2a2', '#a3694a', '#d8d4c8'][k]);
      const P = Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * Math.PI * 2; const v = q * r.range(0.8, 1.25); return [x + Math.cos(a) * v, yr - 0.168, z + Math.sin(a) * v]; });
      const tip = [x + r.range(-0.01, 0.01), yr - 0.168 + q * 1.5, z];
      P.forEach((p, i) => { const e = P[(i + 1) % 5]; triN(m, p, e, tip, [(p[0] + e[0]) / 2 - x, 0.5 * q, (p[2] + e[2]) / 2 - z], scale3(c, r.range(0.75, 1))); });
    }
  } else if (lid === 'pedal') {
    // The lid's edge, its low crown and grip; the pedal and its arm in front.
    const lc = col(hex(look.rim ?? look.paint), 1.12);
    const L = [[0.985, yr], [0.965, yr + 0.004], [0.99, yr + 0.006], [0.99, yr + 0.02], [0.9, yr + 0.05], [0.55, h - 0.008], [0.2, h]].map(([k, y]) => ring(k, y));
    skin(m, L, lc, { wrap: true, hard: [1, 2, 3] });
    sheet(m, L[6], [0, 1, 0], lc);
    box(m, [-0.035, 0.012, Z * taper - 0.01], [0.035, 0.026, Z - 0.006], scale3(hex('#1d1e20'), 1), []);
    box(m, [-0.03, yr - 0.006, -Z + 0.0002], [0.03, yr + 0.024, -Z + 0.02], scale3(hex('#1d1e20'), 1.2), ['pz']);
  } else {
    // A dome with a flap, front and back.
    const L = [[0.985, yr], [0.95, yr + 0.004], [0.96, yr + 0.07], [0.9, yr + 0.12], [0.74, h - 0.014], [0.5, h]].map(([k, y]) => ring(k, y));
    skin(m, L, pc, { wrap: true, hard: [1] });
    sheet(m, L[5], [0, 1, 0], pc);
    for (const s of [-1, 1]) {
      const at = (x, y) => { const t = clamp01((y - yr) / 0.06); const u = clamp01((y - yr - 0.06) / 0.05); return [x, y, s * (Z * (0.95 + 0.01 * t - 0.1 * u) + 0.004)]; };
      const hole = [at(-0.075, yr + 0.022), at(0.075, yr + 0.022), at(0.075, yr + 0.095), at(-0.075, yr + 0.095)];
      quadN(m, ...hole, [0, 0.3, s], scale3(paint, 0.2));
      const flap = [at(-0.069, yr + 0.028), at(0.069, yr + 0.028), at(0.069, yr + 0.088), at(-0.069, yr + 0.088)].map(([x, y, z]) => [x, y, z + s * 0.004]);
      quadN(m, ...flap, [0, 0.3, s], col(hex(look.rim ?? look.paint), 1.25));
    }
  }
  return fill(apart(m, layerStep(size, level)), size);
}
