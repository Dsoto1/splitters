// Supplies (kit-prop type `supply`, docs/CONTENT_PIPELINE.md, "Kit props"; docs/coordination/2026-12-28-supplies.md): the small things the maps still took
// from the old packs: a potted plant, a petrol can, a wheeled bin, a table under a parasol, a gas bottle, a rucksack, a standing torch, a sheet of corrugated
// iron, a fallen log, a radio, a powder keg, loose planks, a camp fire, a ring of boulders, a shovel and a cooking pot. Each has the size, the front (+z) and
// about the outline of the piece it can stand in for (tools/content/compare-pieces.mts). The flames of torch and camp fire are steady ones of its own (`panes`:
// kit/lamps.mjs), the game's flame burns round them (`flame`). Nothing is written on any of them.
import { cross, norm, sub } from '../env/mesh.mjs';
import { noise3 } from '../env/noise.mjs';
import { rng } from '../env/rng.mjs';
import { Mesh, bare, box, clamp01, groundShade, hex, lathe, mix3, quadN, scale3, triN } from './geom.mjs';
import { barrelMesh, along, fan, fill, sheet, skin, tube } from './vessel.mjs';
import { pole, stone } from './camp.mjs';
import { blade, covered, painted, pillow, spun } from './house.mjs';
import { lit } from './roads.mjs';
import { apart, layerStep } from './coplanar.mjs';

/** How far a layer stands off what is under it at the middle and the far level (m; kit/coplanar.mjs), but no more than a small thing bears: from that far its layers are less than a pixel. */
const step = (size, level) => Math.min(layerStep(size, level), 0.04 * Math.min(...size));
const TAU = Math.PI * 2;
const done = (m, size, level, g) => Object.assign(fill(apart(m, step(size, level)), size), g.boxes ? { boxes: g.boxes } : {});
const lerp = (a, b, t) => a + (b - a) * t;
const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

// ---------------------------------------------------------------- plants and pots

/** Upright pointed leaves in a square-shouldered pot. `g`: `leaves`, `pot` [half width at the foot, at the rim, how high], `boxes`. `look`: `pot`, `leaf`, `under`, `edge`, `soil`. */
export function pottedPlantMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const r = rng(seed);
  const [w, h, d] = size;
  const seg = [14, 8, 5][level];
  const [r0, r1, ph] = g.pot;
  const pot = hex(look.pot);
  const shade = (p) => scale3(pot, groundShade(p[1], 0.25, 0.78));
  lathe(m, level === 0 ? [[r0, 0], [r1 - 0.012, ph - 0.075], [r1, ph - 0.072], [r1, ph - 0.004], [r1 - 0.024, ph], [r1 - 0.03, ph - 0.05]] : [[r0, 0], [r1, ph]], seg, (p, n, b) => scale3(shade(p), level === 0 && b > 3 ? 0.8 : 1), { hard: level === 0 ? [1, 2, 3, 4] : [] });
  const soil = level ? ph : ph - 0.035;
  sheet(m, Array.from({ length: seg }, (_, k) => { const a = (k / seg) * TAU; const q = level ? r1 : r1 - 0.028; return [Math.cos(a) * q, soil, Math.sin(a) * q]; }), [0, 1, 0], hex(look.soil ?? '#2c221a'));
  const [leaf, under, edge] = [hex(look.leaf), hex(look.under), look.edge ? hex(look.edge) : null];
  const n = [g.leaves, Math.round(g.leaves * 0.6), Math.round(g.leaves * 0.4)][level];
  for (let k = 0; k < n; k++) {
    const t = k / (n - 1);
    const a = k * TAU * 0.381966 + 0.7;
    const dir = [Math.cos(a), 0, Math.sin(a)];
    const side = [-dir[2], 0, dir[0]];
    // The outer ones lean out and are shorter, the last stand in the middle.
    const top = lerp(0.72, 1, t) * (h - 0.004) * (k === n - 1 ? 1 : r.range(0.94, 1));
    const out = lerp(Math.min(w, d) / 2 - 0.012, 0.02, t);
    const foot = 0.02 + 0.03 * (1 - t);
    const wide = lerp(0.026, 0.036, r.range(0, 1)) * (g.wide ?? 1);
    const at = (q) => [dir[0] * (foot + (out - foot) * q ** 1.6), soil + (top - soil) * q, dir[2] * (foot + (out - foot) * q ** 1.6)];
    const qs = level === 0 ? [0, 0.5, 1] : [0, 1];
    const ws = level === 0 ? [wide * 0.62, wide, 0] : [wide * [1, 1.35, 1.7][level], 0];
    const c = scale3(leaf, 1 + r.jitter(0.12));
    blade(m, qs.map(at), ws, side, [-dir[0] * 0.45, 0.1, -dir[2] * 0.45], c, scale3(under, 1 + r.jitter(0.1)), level === 0 ? edge : null);
  }
  return done(m, size, level, g);
}

/** A cooking pot: a black iron belly on a flat foot, a rolled rim, two ear handles, soot inside. `look`: `iron`, `inside`, `handle`. */
export function cookPotMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [w, h, d] = size;
  const R = w / 2;
  const seg = [20, 12, 7][level];
  const iron = painted(seed, hex(look.iron));
  const rows = level === 0 ? [[R * 0.7, 0], [R * 0.9, 0.02], [R * 0.985, 0.08], [R * 0.985, h - 0.03], [R, h - 0.024], [R, h - 0.004], [R - 0.012, h], [R - 0.024, h - 0.008], [R - 0.026, 0.05]] : level === 1 ? [[R * 0.78, 0], [R * 0.98, 0.07], [R, h], [R - 0.024, h], [R - 0.026, 0.05]] : [[R * 0.85, 0], [R, h], [R * 0.9, h - 0.05]];
  const deep = level === 2 ? 1 : level === 1 ? 2 : 5;
  lathe(m, rows, seg, (p, n, b) => (b > deep ? scale3(hex(look.inside), 0.35 + 0.65 * clamp01(p[1] / h)) : iron(p)), { hard: level === 0 ? [4, 6] : level === 1 ? [2, 3] : [1] });
  const last = rows[rows.length - 1];
  sheet(m, Array.from({ length: seg }, (_, k) => { const a = (k / seg) * TAU; return [Math.cos(a) * last[0], last[1], Math.sin(a) * last[0]]; }), [0, 1, 0], scale3(hex(look.inside), 0.5));
  const handle = hex(look.handle);
  const y = h * 0.72;
  for (const s of [-1, 1]) {
    const [a, b] = [s * (R * 0.965), s * (d / 2 - 0.009)];
    if (level < 2) tube(m, level === 0 ? [[-0.07, y, a], [-0.066, y + 0.004, lerp(a, b, 0.7)], [-0.045, y + 0.008, b], [0.045, y + 0.008, b], [0.066, y + 0.004, lerp(a, b, 0.7)], [0.07, y, a]] : [[-0.07, y, a], [-0.05, y + 0.008, b], [0.05, y + 0.008, b], [0.07, y, a]], 0.009, level === 0 ? 6 : 3, () => handle);
    else quadN(m, [-0.07, y, a], [0.07, y, a], [0.05, y, b], [-0.05, y, b], [0, 1, 0], handle);
  }
  return done(m, size, level, g);
}

// ---------------------------------------------------------------- cans, bottles, bins

/** A petrol can: a pressed steel body with a cross in either side, three bars to carry it by, a spout with its cap. `look`: `paint`, `rib`, `metal`. */
export function petrolCanMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const paint = painted(seed, hex(look.paint));
  const top = h - 0.075;
  const e = 0.02;
  // The body, its corners broken; its shoulder falls towards the back.
  const outline = level === 2 ? [[-X, 0], [X, 0], [X, top - 0.05], [X - 0.05, top], [-X, top]] : [[-X, e], [-X + e, 0], [X - e, 0], [X, e], [X, top - 0.075], [X - 0.075, top], [-X + e, top], [-X, top - e]];
  const zb = Z - (level === 2 ? 0 : 0.007);
  const at = ([x, y], z, k = 1) => [x * k, k === 1 ? y : 0.0 + y * 1, z];
  for (const s of [-1, 1]) sheet(m, outline.map((p) => at(p, s * zb)), [0, 0, s], (p) => paint(p));
  outline.forEach((p, i) => { const q = outline[(i + 1) % outline.length]; const n = norm([q[1] - p[1], p[0] - q[0], 0]); quadN(m, at(p, -zb), at(q, -zb), at(q, zb), at(p, zb), n, (c) => scale3(paint(c), n[1] < -0.5 ? 0.5 : 0.94)); });
  if (level < 2) {
    // The seam round the middle and the pressed cross.
    const rib = hex(look.rib);
    for (const s of [-1, 1]) {
      const [x0, x1, y0, y1] = [-X + 0.045, X - 0.045, 0.05, top - 0.075];
      const c = [(x0 + x1) / 2, (y0 + y1) / 2];
      const z = (o) => s * (zb + o);
      for (const [px, py] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) {
        const dir = norm([px - c[0], py - c[1], 0]);
        const nn = [-dir[1] * 0.012, dir[0] * 0.012];
        const [a, b] = [[c[0], c[1]], [px, py]];
        if (level === 0) {
          for (const k of [-1, 1]) quadN(m, [a[0] + nn[0] * k, a[1] + nn[1] * k, z(0.0006)], [b[0] + nn[0] * k, b[1] + nn[1] * k, z(0.0006)], [b[0], b[1], z(0.007)], [a[0], a[1], z(0.007)], [nn[0] * k * 40, nn[1] * k * 40, s], (p) => scale3(rib, k * nn[1] > 0 ? 1.12 : 0.85));
        } else quadN(m, [a[0] - nn[0], a[1] - nn[1], z(0.002)], [b[0] - nn[0], b[1] - nn[1], z(0.002)], [b[0] + nn[0], b[1] + nn[1], z(0.002)], [a[0] + nn[0], a[1] + nn[1], z(0.002)], [0, 0, s], scale3(rib, 0.92));
      }
    }
    if (level === 0) for (const [p, q] of [[[-X, 0.02], [-X, top - 0.02]], [[X, 0.02], [X, top - 0.075]]]) { const s = Math.sign(p[0]); box(m, [Math.min(p[0], p[0] + s * 0.0001) - (s < 0 ? 0.003 : 0), p[1], -0.006], [Math.max(p[0], p[0]) + (s > 0 ? 0.003 : 0), q[1], 0.006], (c) => scale3(paint(c), 1.12), [s > 0 ? 'nx' : 'px']); }
  }
  // Three bars side by side to carry it by.
  const bars = level === 0 ? [-0.034, 0, 0.034] : level === 1 ? [-0.03, 0.03] : [0];
  for (const z of bars) tube(m, [[-0.115, top - 0.004, z], [-0.1, h - 0.012, z], [0.055, h - 0.012, z], [0.07, top - 0.004, z]].slice(0, 4), level === 2 ? [0.03, 0.03, 0.03, 0.03].map((v) => [v, 0.01]) : 0.0095, level === 0 ? 6 : level === 1 ? 4 : 4, (p) => scale3(paint(p), 1.05), { phase: level === 2 ? Math.PI / 4 : 0 });
  // The spout, slanting out of the shoulder, its cap and the clamp over it.
  const o = [X - 0.045, top - 0.045, 0];
  const dir = norm([0.62, 0.78, 0]);
  const metal = hex(look.metal);
  if (level < 2) { spun(m, o, dir, level === 0 ? [[0.021, 0], [0.021, 0.03], [0.026, 0.031], [0.026, 0.052], [0.022, 0.056], [0, 0.057]] : [[0.024, 0], [0.024, 0.055], [0, 0.057]], level === 0 ? 10 : 6, (p) => scale3(metal, 1), { hard: level === 0 ? [2, 4] : [1] }); }
  else sheet(m, [[X - 0.075, top, -0.024], [X - 0.075, top, 0.024], [X - 0.012, h - 0.045, 0.024], [X - 0.012, h - 0.045, -0.024]], [-0.6, 0.8, 0], metal);
  if (level === 0) box(m, [X - 0.082, top - 0.008, -0.031], [X - 0.05, top + 0.004, 0.031], metal);
  return done(m, size, level, g);
}

/** A steel gas bottle: a foot ring, a belly welded round its middle, a collar with openings round the valve. `g.boxes`. `look`: `paint`, `collar`, `valve`, `band`. */
export function gasBottleMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [w, h] = size;
  const R = w / 2;
  const seg = [24, 14, 8][level];
  const paint = painted(seed, hex(look.paint));
  const band = look.band ? hex(look.band) : null;
  const [y0, y1] = [0.06, h - 0.2];
  const rows = level === 0 ? [[R * 0.62, 0], [R * 0.66, 0.015], [R * 0.66, 0.05], [R * 0.6, y0], [R * 0.86, y0 + 0.05], [R * 0.985, y0 + 0.15], [R * 0.985, 0.49], [R, 0.497], [R, 0.523], [R * 0.985, 0.53], [R * 0.985, y1 - 0.18], [R * 0.93, y1 - 0.08], [R * 0.76, y1 - 0.02], [R * 0.42, y1 + 0.02], [0.05, y1 + 0.028]] : level === 1 ? [[R * 0.64, 0], [R * 0.64, 0.06], [R * 0.95, y0 + 0.1], [R, 0.3], [R, y1 - 0.17], [R * 0.86, y1 - 0.05], [R * 0.42, y1 + 0.02], [0.05, y1 + 0.028]] : [[R * 0.7, 0], [R, 0.17], [R, y1 - 0.15], [R * 0.5, y1 + 0.02]];
  lathe(m, rows, seg, (p, n, b) => (band && p[1] > y1 - 0.2 && p[1] < y1 - 0.1 + (level === 2 ? 0.1 : 0) && Math.hypot(p[0], p[2]) > R * 0.93 && level < 2 && b >= (level === 0 ? 10 : 4) ? band : scale3(paint(p), n[1] < -0.4 ? 0.7 : 1)), { hard: level === 0 ? [2, 3, 6, 7, 8, 9] : level === 1 ? [1] : [] });
  if (level === 2) sheet(m, Array.from({ length: seg }, (_, k) => { const a = (k / seg) * TAU; return [Math.cos(a) * R * 0.5, y1 + 0.02, Math.sin(a) * R * 0.5]; }), [0, 1, 0], (p) => paint(p));
  // The collar: a ring on four feet, open between them, a hand's grip cut in either side.
  const [ri, cy0, cy1] = [R * 0.46, y1 - 0.005, h];
  const collar = painted(seed + 3, hex(look.collar));
  const n = [24, 12, 8][level];
  const pt = (k, q, y) => { const a = (k / n) * TAU; return [Math.cos(a) * q, y, Math.sin(a) * q]; };
  for (let k = 0; k < n; k++) {
    const post = level === 0 ? k % 6 < 2 : level === 1 ? k % 3 === 0 : true;
    const a = ((k + 0.5) / n) * TAU;
    const out = [Math.cos(a), 0, Math.sin(a)];
    const spans = level === 2 ? [[cy0 + 0.02, cy1]] : post ? [[cy0, cy1 - 0.055], [cy1 - 0.055, cy1]] : [[cy1 - 0.055, cy1]];
    for (const [a0, a1] of spans) {
      for (const [q, s] of [[ri, 1], [ri - 0.012, -1]]) quadN(m, pt(k, q, a0), pt(k + 1, q, a0), pt(k + 1, q, a1), pt(k, q, a1), out.map((v) => v * s), (p) => scale3(collar(p), s > 0 ? 1 : 0.62));
      if (level < 2 && !post) quadN(m, pt(k, ri, a0), pt(k + 1, ri, a0), pt(k + 1, ri - 0.012, a0), pt(k, ri - 0.012, a0), [0, -1, 0], (p) => scale3(collar(p), 0.5));
    }
    if (level < 2) quadN(m, pt(k, ri, cy1), pt(k + 1, ri, cy1), pt(k + 1, ri - 0.012, cy1), pt(k, ri - 0.012, cy1), [0, 1, 0], (p) => scale3(collar(p), 1.15));
    if (level < 2) for (const [q, s] of [[k, 1], [k + 1, -1]]) { const other = level === 0 ? (((q + (s > 0 ? -1 : 0)) % n) + n) % 6 < 2 : (((q + (s > 0 ? -1 : 0)) % n) + n) % 3 === 0; if (post && !other) quadN(m, pt(q, ri, cy0), pt(q, ri - 0.012, cy0), pt(q, ri - 0.012, cy1 - 0.055), pt(q, ri, cy1 - 0.055), [Math.sin((q / n) * TAU) * s, 0, -Math.cos((q / n) * TAU) * s], (p) => scale3(collar(p), 0.8)); }
  }
  // The valve and its wheel.
  const valve = hex(look.valve);
  if (level < 2) {
    const vs = level === 0 ? 8 : 5;
    spun(m, [0, y1 + 0.01, 0], [0, 1, 0], [[0.032, 0], [0.032, 0.045], [0.02, 0.05], [0.02, 0.085]], vs, () => valve, { hard: [1, 2] });
    spun(m, [0, y1 + 0.045, 0], [0, 0, 1], [[0.017, 0.015], [0.017, 0.075], [0, 0.075]], vs, () => scale3(valve, 1.1), { hard: [1] });
    spun(m, [0, y1 + 0.092, 0], [0, 1, 0], [[0.03, 0], [0.047, 0.008], [0.047, 0.022], [0, 0.03]], level === 0 ? 10 : 6, () => hex(look.wheel ?? '#2a2c2e'), { hard: [1, 2] });
  }
  return done(m, size, level, g);
}

/** A plastic bin on two wheels: a body narrower at its foot, a lid with a lip in front, a bar to pull it by behind. `g.boxes`. `look`: `body`, `lid`, `wheel`. */
export function wheelieBinMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const [body, lid] = [painted(seed, hex(look.body)), painted(seed + 1, hex(look.lid))];
  const dark = hex(look.wheel);
  const yt = 0.86;
  const zf = (y) => lerp(-0.13, -Z + 0.045, y / yt);
  const zb = (y) => lerp(0.2, Z - 0.075, y / yt);
  const xs = (y) => lerp(0.195, X - 0.022, y / yt);
  const c = level === 0 ? 0.035 : 0;
  const ring = (y, o = 0) => { const [x, a, b] = [xs(y) + o, zf(y) - o, zb(y) + o]; return level === 0 ? [[x, b - c], [x - c, b], [-x + c, b], [-x, b - c], [-x, a + c], [-x + c, a], [x - c, a], [x, a + c]].map(([p, q]) => [p, y, q]) : [[x, b], [-x, b], [-x, a], [x, a]].map(([p, q]) => [p, y, q]); };
  const rows = level === 0 ? [ring(0.02), ring(0.49), ring(0.5, 0.007), ring(0.56), ring(yt - 0.055), ring(yt - 0.055, 0.016), ring(yt, 0.016)] : [ring(level === 1 ? 0.02 : 0), ring(yt)];
  skin(m, rows, (p) => body(p), { wrap: true, hard: rows.map((_, i) => i), seam: () => true });
  sheet(m, rows[0], [0, -1, 0], (p) => scale3(body(p), 0.4));
  // The lid: a shallow hood, its front lip over the rim, its hinge behind.
  const L = (y, o, f = 0) => [[X - o, y, Z - 0.05 - o], [-X + o, y, Z - 0.05 - o], [-X + o, y - f, -Z + o], [X - o, y - f, -Z + o]];
  const lr = level === 2 ? [L(yt - 0.01, 0), L(h - 0.025, 0.05, 0.02)] : [L(yt - 0.012, 0.004), L(yt + 0.03, 0), L(h - 0.045, 0.03, 0.02), L(h - 0.022, 0.1, 0.02)];
  skin(m, lr, (p) => lid(p), { wrap: true, hard: lr.map((_, i) => i), seam: () => true });
  sheet(m, lr[lr.length - 1], norm([0, 1, -0.04]), (p) => scale3(lid(p), 1.08));
  if (level < 2) sheet(m, lr[0], [0, -1, 0], (p) => scale3(lid(p), 0.4));
  // The bar behind, on two arms.
  const [by, bz] = [h - 0.018, Z - 0.018];
  if (level < 2) {
    tube(m, [[-X + 0.06, by, bz], [X - 0.06, by, bz]], 0.018, level === 0 ? 8 : 4, () => scale3(lid([0, 0.9, 0]), 0.9), { caps: true });
    for (const x of [-X + 0.1, X - 0.1, ...(level === 0 ? [0] : [])]) box(m, [x - 0.012, yt - 0.03, Z - 0.1], [x + 0.012, h - 0.012, Z - 0.02], (p) => scale3(body(p), 0.9));
  } else box(m, [-X + 0.06, h - 0.04, Z - 0.05], [X - 0.06, h, Z], (p) => lid(p), []);
  // Wheels on an axle.
  const wr = 0.095;
  const wz = 0.235;
  for (const s of [-1, 1]) {
    const o = [s * 0.19, wr, wz];
    spun(m, o, [s, 0, 0], level === 0 ? [[0, 0], [wr - 0.01, 0], [wr, 0.008], [wr, 0.042], [wr - 0.01, 0.05], [wr * 0.55, 0.05], [wr * 0.5, 0.042], [0, 0.042]] : [[0, 0], [wr, 0], [wr, 0.05], [0, 0.05]], [16, 9, 6][level], (p, n, b) => (level === 0 && b >= 5 ? scale3(hex('#8b8f92'), 0.8) : dark), { hard: level === 0 ? [1, 2, 3, 4, 5, 6] : [1, 2] });
  }
  if (level < 2) box(m, [-0.19, wr - 0.014, wz - 0.014], [0.19, wr + 0.014, wz + 0.014], scale3(dark, 1.3), ['nx', 'px']);
  if (level === 0) for (const s of [-1, 1]) box(m, [s * 0.15 - 0.02, wr - 0.02, 0.14], [s * 0.15 + 0.02, wr + 0.05, wz + 0.02], (p) => scale3(body(p), 0.85));
  // (Drawn with its wheels to +z, then turned round: its front looks to +z.)
  for (const q of [m.P, m.N]) for (let v = 0; v < q.length; v += 3) { q[v] = -q[v]; q[v + 2] = -q[v + 2]; }
  return done(m, size, level, g);
}

// ---------------------------------------------------------------- fire

/**
 * A steady flame of its own: `n` tongues round `o`, the first `high` metres, the others shorter. Each leans one way and curls its thin tip back the other, thickest low
 * down, a flat strip seen from both sides, paler at its heart. It glows by the lamps' way and never moves; the game's own flame, where it is drawn, hides it.
 */
export function flame(m, o, high, wide, n, level, r, [outer, heart]) {
  bare(m, () => {
    for (let k = 0; k < n; k++) {
      const a = k * 2.05 + 0.35;
      const side = [Math.cos(a), 0, Math.sin(a)];
      const nn = [-side[2], 0, side[0]];
      const H = high * (k ? r.range(0.66, 0.78) - 0.16 * (k - 1) : 1);
      const W = wide * (k ? r.range(0.6, 0.72) : 0.8);
      const lean = (k % 2 ? -1 : 1) * r.range(0.9, 1.1);
      // Its middle line and its half width from foot to tip, in shares of H and of W.
      const line = level === 0 ? [[0, 0, 0.3], [-0.1, 0.13, 0.5], [-0.13, 0.32, 0.43], [0.08, 0.55, 0.24], [0.27, 0.77, 0.1], [0.12, 1, 0]] : level === 1 ? [[0, 0, 0.32], [-0.12, 0.22, 0.5], [0.08, 0.56, 0.24], [0.14, 1, 0]] : [[0, 0, 0.36], [-0.08, 0.3, 0.46], [0.14, 1, 0]];
      const out = k ? 0.2 * wide : 0;
      const at = (x, y, off = 0) => [o[0] + side[0] * x + nn[0] * off + Math.cos(a + 1.1) * out * (1 - y), o[1] + y * H, o[2] + side[2] * x + nn[2] * off + Math.sin(a + 1.1) * out * (1 - y)];
      const strip = (rows, share, tone, off) => {
        for (let i = 0; i + 1 < rows.length; i++) {
          const [[x0, y0, w0], [x1, y1, w1]] = [rows[i], rows[i + 1]];
          const L = (x, w, q) => (x * lean + w * q) * W;
          for (const f of [1, -1]) {
            const p = [at(L(x0, w0, -1), y0, off * f), at(L(x0, w0, 1), y0, off * f), ...(w1 > 1e-6 ? [at(L(x1, w1, 1), y1, off * f), at(L(x1, w1, -1), y1, off * f)] : [at(L(x1, 0, 1), y1, off * f)])];
            lit(m, p, nn.map((v) => v * f), tone, share);
          }
        }
      };
      strip(line, 0.5, scale3(outer, k % 2 ? 0.82 : 1), 0);
      if (level === 0) strip(line.slice(0, 4).map(([x, y, w], i) => [x * 0.9, 0.02 + y * 0.8, i === 3 ? 0 : w * 0.48]), 0.75, heart, 0.004);
    }
  });
}

/** A torch on a stake: a hewn pole, rags bound round its head with wire, black where they burn. `look`: `wood`, `dark`, `rag`, `wire`, `flame`, `heart`. */
export function torchMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const r = rng(seed);
  const [w, h, d] = size;
  const n1 = noise3(seed + 5);
  const [wood, dark, rag] = [look.wood, look.dark, look.rag].map(hex);
  const coal = hex('#17130f');
  const bark = (p) => scale3(mix3(wood, dark, clamp01(0.35 + 0.7 * n1(p[0] * 30, p[1] * 5, p[2] * 30))), groundShade(p[1], 0.3, 0.7));
  const top = 0.98;
  const seg = [9, 6, 4][level];
  tube(m, level === 0 ? [[0.012, 0, 0], [0.02, 0.06, 0.004], [-0.004, 0.36, -0.006], [0.008, 0.68, 0.005], [0, top - 0.1, 0]] : [[0.016, 0, 0], [0, top - 0.1, 0]], level === 0 ? [0.02, 0.031, 0.029, 0.027, 0.029] : [0.028, 0.029], seg, bark);
  // Two stones' worth of earth trodden round its foot would be the map's; it has pegs instead: three short stakes that hold it up.
  for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU + 0.6; tube(m, [[Math.cos(a) * (w / 2 - 0.02), 0, Math.sin(a) * (d / 2 - 0.02)], [Math.cos(a) * 0.022, 0.24, Math.sin(a) * 0.022]], [0.013, 0.01], level === 0 ? 5 : 3, (p) => scale3(bark(p), 0.85), { caps: level === 0 }); }
  if (level === 0) spun(m, [0.004, 0.2, 0], [0, 1, 0], [[0.032, 0], [0.041, 0.008], [0.041, 0.034], [0.032, 0.042]], 9, (p) => scale3(hex(look.wire), 1), { hard: [] });
  // The head: rags wound round, charred upward.
  const cloth = (p) => mix3(scale3(rag, 0.9 + 0.25 * n1(p[0] * 40, p[1] * 60, p[2] * 40)), coal, clamp01((p[1] - (top - 0.12)) / 0.16));
  spun(m, [0, top - 0.2, 0], [0, 1, 0], level === 0 ? [[0.03, 0], [0.056, 0.022], [0.062, 0.06], [0.056, 0.075], [0.068, 0.11], [0.06, 0.13], [0.07, 0.17], [0.05, 0.21], [0, 0.22]] : level === 1 ? [[0.032, 0], [0.064, 0.05], [0.068, 0.17], [0, 0.22]] : [[0.05, 0], [0.066, 0.17], [0, 0.22]], seg, cloth);
  if (level === 0) for (const y of [0.066, 0.12]) spun(m, [0, top - 0.2 + y, 0], [0, 1, 0], [[0.06, 0], [0.0665, 0.004], [0.06, 0.008]], 9, () => hex(look.wire));
  flame(m, [0, top - 0.03, 0], h - top + 0.03, 0.2, [3, 3, 2][level], level, r, [hex(look.flame), hex(look.heart)]);
  return done(m, size, level, g);
}

/** A camp fire that burns: split logs laid like a star on ash and embers, flames over them. `g`: `logs`, `boxes`. `look`: `bark`, `split`, `ash`, `ember`, `flame`, `heart`. */
export function litCampfireMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const r = rng(seed);
  const [w, h, d] = size;
  const n1 = noise3(seed + 3);
  const [bark, split, ash] = [look.bark, look.split, look.ash].map(hex);
  const coal = hex('#17130f');
  const seg = [14, 8, 6][level];
  fan(m, Array.from({ length: seg }, (_, i) => { const a = (i / seg) * TAU; return [Math.cos(a) * w * 0.33, 0.01, Math.sin(a) * d * 0.33]; }), [0, 1, 0], (p, n, mid) => (mid ? coal : scale3(ash, 0.8 + 0.3 * n1(p[0] * 9, 1, p[2] * 9))), [0, 0.045, 0]);
  for (let i = 0; i < g.logs; i++) {
    const a = (i / g.logs) * TAU + 0.25;
    const [cx, cz] = [Math.cos(a), Math.sin(a)];
    const reach = 1 / Math.max(Math.abs(cx) / (w / 2), Math.abs(cz) / (d / 2));
    const k = Math.min(reach, Math.hypot(w, d) / 2 * 0.86) - 0.055;
    const c = (p) => { const q = Math.hypot(p[0], p[2]); return mix3(i % 2 ? split : bark, coal, clamp01(1.25 - (q / k) * 1.25 + 0.2 * n1(p[0] * 13, p[1] * 13, p[2] * 13))); };
    const r0 = r.range(0.066, 0.076);
    pole(m, [cx * k, r0 + 0.002, cz * k], [cx * 0.05, r0 + 0.075 + (i % 2) * 0.03, cz * 0.05], r0, r0 * 0.82, [7, 5, 4][level], c, r, { steps: level === 0 ? 3 : 1, bend: 0.02, cut: (p) => mix3(split, coal, clamp01(1.1 - Math.hypot(p[0], p[2]) / k)), ends: level < 2 });
  }
  if (level < 2) bare(m, () => { for (let i = 0; i < (level === 0 ? 9 : 4); i++) { const a = r.range(0, TAU); const q = r.range(0.06, 0.2); const s = r.range(0.018, 0.03); const o = [Math.cos(a) * q, 0.04, Math.sin(a) * q]; lit(m, [[o[0] - s, o[1], o[2] - s * 0.6], [o[0] + s * 0.7, o[1], o[2] - s], [o[0] + s, o[1], o[2] + s * 0.7], [o[0] - s * 0.5, o[1], o[2] + s]], [0, 1, 0], hex(look.ember), 0.8); } });
  // (`fire`: how high its own flame stands: under the ragged top of the game's fire, which burns round it on High and Medium.)
  const top = g.fire ?? h;
  flame(m, [0, 0.05, 0], top - 0.05, 0.42, [3, 3, 2][level], level, r, [hex(look.flame), hex(look.heart)]);
  if (level === 0) for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU + 0.9; flame(m, [Math.cos(a) * 0.13, 0.05, Math.sin(a) * 0.13], top * r.range(0.36, 0.5), 0.2, 1, 1, r, [hex(look.flame), hex(look.heart)]); }
  return done(m, [w, top, d], level, g);
}

/** Boulders in a ring round a cold hearth. `g.stones`. `look`: `stone` (a list), `ash`. */
export function fireRingMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const r = rng(seed);
  const [w, h, d] = size;
  const n1 = noise3(seed + 3);
  const tones = look.stone.map(hex);
  const ash = hex(look.ash);
  const seg = [18, 10, 6][level];
  fan(m, Array.from({ length: seg }, (_, i) => { const a = (i / seg) * TAU; const q = 1 + 0.08 * n1(Math.cos(a) * 2, 7, Math.sin(a) * 2); return [Math.cos(a) * w * 0.29 * q, 0.012, Math.sin(a) * d * 0.29 * q]; }), [0, 1, 0], (p, n, mid) => (mid ? scale3(ash, 0.35) : scale3(ash, 0.9 + 0.3 * n1(p[0] * 5, 1, p[2] * 5))), [0, 0.03, 0]);
  for (let i = 0; i < g.stones; i++) {
    const a = ((i + r.jitter(0.1)) / g.stones) * TAU;
    const tone = scale3(tones[i % tones.length], r.range(0.9, 1.1));
    const wide = ((Math.PI * (w + d) * 0.4) / g.stones) * r.range(1.08, 1.3);
    const tall = i === 2 ? h : h * r.range(0.62, 0.95);
    const deep = r.range(0.72, 0.86);
    const at = [Math.cos(a) * (w / 2 - deep / 2), 0, Math.sin(a) * (d / 2 - deep / 2)];
    // Moss on some tops, soot where they look at the fire.
    const colour = (p, n) => { const inward = clamp01(-(n[0] * Math.cos(a) + n[2] * Math.sin(a))); return scale3(mix3(mix3(tone, hex('#2a2622'), 0.45 * inward), hex(look.moss), 0.5 * clamp01(n[1] * 1.4 - 0.5) * clamp01(0.4 + n1(p[0] * 2, 9, p[2] * 2))), (1 + 0.14 * n1(p[0] * 6, p[1] * 6, p[2] * 6)) * groundShade(p[1], 0.2, 0.7)); };
    stone(m, r, at, [wide, tall, deep], Math.PI / 2 - a, colour, { cols: [8, 5, 4][level] });
  }
  return done(m, size, level, g);
}

// ---------------------------------------------------------------- wood

/** A keg of powder: a small cask with copper hoops and a cord for a fuse, coiled on its head and hanging over its edge. `g`: as the cask's (kit/vessel.mjs). `look`: the cask's, `cord`. */
export function powderKegMesh(seed, size, g, look, level) {
  const m = barrelMesh(seed, size, g, look, level);
  const [w, h] = size;
  const cord = hex(look.cord);
  if (level === 0) {
    const y = h - 0.026;
    const path = Array.from({ length: 20 }, (_, i) => { const a = i * 0.62; const q = 0.05 + i * 0.0068; return [Math.cos(a) * q, y + (i === 19 ? 0.018 : 0), Math.sin(a) * q]; });
    const a = 19 * 0.62;
    const rim = w / 2 * (1 - g.belly);
    path.push([Math.cos(a) * (rim - 0.015), h - 0.0065, Math.sin(a) * (rim - 0.015)], [Math.cos(a) * (rim + 0.012), h - 0.03, Math.sin(a) * (rim + 0.012)], [Math.cos(a) * (rim + 0.026), h - 0.13, Math.sin(a) * (rim + 0.026)]);
    tube(m, path, 0.0062, 4, (p) => scale3(cord, p[1] < h - 0.1 ? 0.35 : 1), { caps: true });
  }
  return Object.assign(fill(apart(m, step(size, level)), size), { boxes: g.boxes });
}

/** Loose planks thrown on a heap. `g`: `planks` [[x, y, z, yaw, tilt, length, width] …], from the lowest up, `t` (how thick), `boxes`. `look`: `wood` (a list), `cut`. */
export function loosePlanksMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const r = rng(seed);
  const n1 = noise3(seed + 9);
  const woods = look.wood.map(hex);
  const T = g.t;
  g.planks.forEach(([x, y, z, yaw, tilt, len, wide], i) => {
    // (From afar the ones under others are left out.)
    if (level && (g.hidden ?? []).includes(i)) return;
    if (level === 2 && (g.small ?? []).includes(i)) return;
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    const [ct, st] = [Math.cos(tilt), Math.sin(tilt)];
    // Along it (z before it is turned), across it, up.
    const L = [s * ct, st, c * ct];
    const W = [c, 0, -s];
    const U = cross(L, W);
    const at = (u, v, q) => [x + W[0] * u + L[0] * q + U[0] * v, y + W[1] * u + L[1] * q + U[1] * v, z + W[2] * u + L[2] * q + U[2] * v];
    const base = scale3(woods[i % woods.length], r.range(0.9, 1.1));
    const tone = (p) => scale3(base, (0.94 + 0.14 * n1(p[0] * 5, p[1] * 9, p[2] * 5)) * groundShade(p[1], 0.15, 0.75));
    const [a, b] = [wide / 2, len / 2];
    along(m, L, () => {
      quadN(m, at(-a, T, -b), at(a, T, -b), at(a, T, b), at(-a, T, b), U, (p) => scale3(tone(p), 1.05));
      if (level === 0) quadN(m, at(-a, 0, -b), at(a, 0, -b), at(a, 0, b), at(-a, 0, b), U.map((v) => -v), (p) => scale3(tone(p), 0.55));
      for (const k of [-1, 1]) quadN(m, at(k * a, 0, -b), at(k * a, 0, b), at(k * a, T, b), at(k * a, T, -b), W.map((v) => v * k), (p) => scale3(tone(p), 0.86));
      if (level < 2) for (const k of [-1, 1]) quadN(m, at(-a, 0, k * b), at(a, 0, k * b), at(a, T, k * b), at(-a, T, k * b), L.map((v) => v * k), scale3(hex(look.cut), 0.95));
    });
    // Two old nail holes at either end.
    if (level === 0 && !(g.hidden ?? []).includes(i)) for (const k of [-1, 1]) for (const u of [-0.55, 0.55]) quadN(m, at(a * u - 0.007, T + 0.0012, k * (b - 0.09) - 0.007), at(a * u + 0.007, T + 0.0012, k * (b - 0.09) - 0.007), at(a * u + 0.007, T + 0.0012, k * (b - 0.09) + 0.007), at(a * u - 0.007, T + 0.0012, k * (b - 0.09) + 0.007), U, hex('#2b2119'));
  });
  return done(m, size, level, g);
}

/** A fallen trunk with the stubs of its boughs. `g`: `trunk` [[x, y, z, r] …], `boughs` [[from, to, r0, r1] …], `boxes`. `look`: `bark`, `dark`, `cut`, `moss`. */
export function forkedLogMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const n1 = noise3(seed + 2);
  const [bark, dark, cut, moss] = [look.bark, look.dark, look.cut, look.moss].map(hex);
  const c = (p, n) => scale3(mix3(mix3(bark, dark, clamp01(0.45 + 0.8 * n1(p[0] * 3, p[1] * 14, p[2] * 14))), moss, 0.75 * clamp01(n[1] * 1.3 - 0.35) * clamp01(0.35 + 1.2 * n1(p[0] * 2.2, 5, p[2] * 2.2))), groundShade(p[1], 0.2, 0.66));
  const seg = [10, 5, 4][level];
  const T = level === 0 ? g.trunk : level === 1 ? [g.trunk[0], g.trunk[Math.floor(g.trunk.length / 2)], g.trunk[g.trunk.length - 1]] : [g.trunk[0], g.trunk[g.trunk.length - 1]];
  const ends = (path, rad, s, cap0 = true) => {
    tube(m, path, rad, s, c);
    for (const [i, j, q] of [[0, 1, rad[0]], [path.length - 1, path.length - 2, rad[rad.length - 1]]]) {
      if (!i && !cap0) continue;
      const n = norm(sub(path[i], path[j]));
      const u = norm(cross(Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], n));
      const v = cross(n, u);
      const disc = (k, o) => Array.from({ length: s }, (_, e) => { const a = (e / s) * TAU; return [0, 1, 2].map((x) => path[i][x] + n[x] * o + (u[x] * Math.cos(a) + v[x] * Math.sin(a)) * q * k); });
      sheet(m, disc(1.02, 0.001), n, level === 0 ? scale3(dark, 0.9) : cut);
      if (level === 0) { sheet(m, disc(0.86, 0.004), n, cut); sheet(m, disc(0.45, 0.007), n, scale3(cut, 0.86)); }
    }
  };
  ends(T.map((p) => p.slice(0, 3)), T.map((p) => p[3]), seg);
  g.boughs.forEach(([a, b, r0, r1], i) => { if (level === 2 && i > 2) return; ends(level === 0 ? [a, mix(a, b, 0.5).map((v, k) => v + (k === 1 ? 0.02 : 0)), b] : [a, b], level === 0 ? [r0, lerp(r0, r1, 0.6), r1] : [r0, r1], [7, 3, 3][level], false); });
  return done(m, size, level, g);
}

// ---------------------------------------------------------------- metal

/** A sheet of corrugated iron on two rails, bolted, rust creeping up from its foot and down from its bolts. `g.waves`. `look`: `iron`, `rust`, `share` (0–1, how much of it), `rail`. */
export function ironSheetMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const r = rng(seed);
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const n1 = noise3(seed + 4);
  const [iron, rust, rail] = [look.iron, look.rust, look.rail].map(hex);
  const share = Number(look.share);
  const deep = 0.075;
  const bolts = [-0.78, -0.02, 0.76].flatMap((x) => [0.05, h - 0.3].map((y) => [x, y]));
  const c = (p, back) => {
    // (From afar its colours run from foot to head in one: a little of it, not half the sheet.)
    const foot = clamp01(1 - p[1] / (0.25 + 0.5 * share + 0.25 * n1(p[0] * 2.5, 1, 3))) * (level === 2 ? 0.35 : 1);
    const spots = clamp01(n1(p[0] * 2.2, p[1] * 2.2, back ? 4 : 0) * 1.6 - 0.75 + share * 0.9);
    const run = Math.max(0, ...bolts.map(([x, y]) => (p[1] < y + 0.02 ? clamp01(1 - Math.abs(p[0] - x) / 0.05) * clamp01(1 - (y - p[1]) / 0.35) : 0)));
    return mix3(iron, rust, clamp01(foot * 0.8 + spots + run * 0.6));
  };
  // The waves: `n` columns a wave, rows for the rust to change over.
  const n = [6, 4, 2][level];
  const cols = g.waves * n;
  const ys = level === 0 ? [0, 0.22, 0.6, 1.1, 1.6, h] : level === 1 ? [0, 0.45, h] : [0, h];
  const rows = ys.length;
  const z0 = Z - deep / 2;
  const at = (i, y, o) => { const a = (i / cols) * g.waves * TAU; return [-X + (i / cols) * w, y, z0 + (level === 2 ? (i % 2 ? 1 : -1) : Math.cos(a)) * (deep / 2 - 0.003) + o]; };
  for (const [o, s] of [[0.0025, 1], [-0.0025, -1]]) {
    const P = Array.from({ length: rows }, (_, k) => Array.from({ length: cols + 1 }, (_, i) => at(i, ys[k], o)));
    skin(m, s > 0 ? P : P.map((R) => [...R].reverse()), (p, nn) => scale3(c(p, s < 0), (s > 0 ? 1 : 0.8) * (0.9 + 0.14 * nn[0])), level === 2 ? { seam: () => true } : {});
  }
  // Its edges, a line of light.
  if (level === 0) for (const y of [0, h]) for (let i = 0; i < cols; i++) quadN(m, at(i, y, 0.0025), at(i + 1, y, 0.0025), at(i + 1, y, -0.0025), at(i, y, -0.0025), [0, y ? 1 : -1, 0], scale3(iron, 1.15));
  if (level === 0) for (const i of [0, cols]) quadN(m, at(i, 0, 0.0025), at(i, h, 0.0025), at(i, h, -0.0025), at(i, 0, -0.0025), [i ? 1 : -1, 0, 0], scale3(iron, 1.1));
  // Two rails behind it and the feet they stand on.
  const zr = Z - deep - 0.002;
  for (const y of [0.05, h - 0.3]) box(m, [-X + 0.02, y - 0.05, zr - 0.045], [X - 0.02, y + 0.05, zr], (p, q) => scale3(rail, q[1] > 0.5 ? 1.1 : 0.9));
  for (const s of [-1, 1]) box(m, [s * (X - 0.24) - 0.035, 0, -Z], [s * (X - 0.24) + 0.035, h - 0.2, -Z + 0.07], (p, q) => scale3(rail, (q[1] > 0.5 ? 1.1 : 0.85) * groundShade(p[1], 0.3, 0.75)), ['ny']);
  if (level === 0) for (const s of [-1, 1]) { const x = s * (X - 0.24); for (const y of [0.05, h - 0.3]) box(m, [x - 0.02, y - 0.03, -Z + 0.068], [x + 0.02, y + 0.03, zr - 0.043], scale3(rail, 0.7), ['pz', 'nz']); }
  if (level === 0) for (const [x, y] of bolts) spun(m, [x, y, Z - 0.012], [0, 0, 1], [[0.024, 0], [0.024, 0.004], [0.012, 0.0045], [0.012, 0.011], [0, 0.012]], 6, () => scale3(iron, r.range(0.7, 1)), { hard: [1, 2, 3] });
  return done(m, size, level, g);
}

/** A shovel: a pressed blade with its treads, a socket, an ash shaft, a D-grip. `look`: `blade`, `edge`, `shaft`, `grip`. It lies in the plane of x and y. */
export function shovelMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const [blade_, edge, shaft, grip] = [look.blade, look.edge, look.shaft, look.grip].map(hex);
  const yb = 0.3;
  // The blade: a dished plate, from its point up to the treads.
  const outline = level === 0 ? [[0, 0], [0.05, 0.022], [0.088, 0.062], [0.1, 0.12], [0.098, yb - 0.012], [0.094, yb], [0.03, yb]] : level === 1 ? [[0, 0], [0.075, 0.04], [0.1, 0.12], [0.096, yb], [0.03, yb]] : [[0, 0], [0.1, 0.1], [0.095, yb], [0.03, yb]];
  const dish = (x, y) => -0.014 * (1 - (x / 0.1) ** 2) * (y / yb) * 1 + 0.012;
  const col = (p) => mix3(edge, blade_, clamp01((p[1] - 0.03 - 0.4 * Math.abs(p[0])) / 0.1));
  for (const s of [-1, 1]) for (const f of [1, -1]) for (let i = 0; i + 1 < outline.length; i++) {
    const [p, q] = [outline[i], outline[i + 1]];
    const P = ([x, y]) => [s * x, y, dish(x, y) + f * 0.0015];
    const I = (y) => [0, y, dish(0, y) + f * 0.0015];
    if (p[0] < 1e-6) triN(m, I(0), P(q), I(q[1]), [0, 0, f], (v) => scale3(col(v), f > 0 ? 1 : 0.8)); else if (Math.abs(q[1] - p[1]) > 1e-4) quadN(m, I(p[1]), P(p), P(q), I(q[1]), [0, 0, f], (v) => scale3(col(v), f > 0 ? 1 : 0.8));
  }
  // The rolled treads and the socket.
  if (level < 2) for (const s of [-1, 1]) box(m, [s > 0 ? 0.018 : -0.096, yb - 0.006, -0.004], [s > 0 ? 0.096 : -0.018, yb + 0.004, 0.018], scale3(blade_, 1.15));
  tube(m, [[0, yb - 0.13, 0.004], [0, yb, 0.002], [0, yb + 0.12, 0]], level === 2 ? [0.015, 0.02, 0.019] : [0.004, 0.02, 0.0195], [8, 5, 3][level], () => blade_);
  const top = h - 0.13;
  const n1 = noise3(seed + 1);
  tube(m, level === 0 ? [[0, yb + 0.1, 0], [0, 0.7, -0.004], [0, top, 0]] : [[0, yb + 0.1185, 0], [0, top, 0]], 0.0165, [8, 5, 3][level], (p) => scale3(shaft, 0.92 + 0.2 * n1(p[0] * 40, p[1] * 3, p[2] * 40)));
  // The grip: a fork and a bar.
  const bar = h - 0.014;
  if (level < 2) for (const s of [-1, 1]) tube(m, level === 0 ? [[0, top - 0.02, 0], [s * 0.03, top + 0.03, 0], [s * (X - 0.017), top + 0.075, 0], [s * (X - 0.014), bar, 0]] : [[0, top - 0.02, 0], [s * (X - 0.015), top + 0.06, 0], [s * (X - 0.014), bar, 0]], [0.016, 0.0125, 0.0115, 0.0115], [7, 4, 3][level], () => grip);
  else for (const f of [1, -1]) for (const s of [-1, 1]) quadN(m, [0, top - 0.02, 0], [s * 0.02, top - 0.02, 0], [s * X, bar, 0], [s * (X - 0.025), bar, 0], [0, 0, f], grip);
  tube(m, [[-X, bar, 0], [X, bar, 0]], [[0.014, 0.014]], [8, 5, 3][level], () => scale3(grip, 1.1), { caps: true });
  // (A rivet through the socket: its depth, at every level, else the whole would be drawn out to it.)
  box(m, [-0.012, yb + 0.05, -Z], [0.012, yb + 0.062, Z], scale3(blade_, 1.2));
  // (No `apart`: its shaft would be pushed out through its socket, and nothing on it is a pixel wide from that far.)
  return fill(m, size);
}

// ---------------------------------------------------------------- packs and sets

/** A rucksack: a stuffed bag, a lid buckled over it, pockets in front and at its sides, a rolled blanket strapped on top, its straps behind. `look`: `cloth`, `lid`, `roll`, `strap`, `buckle`. */
export function rucksackMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const [cloth, lid, roll] = ['cloth', 'lid', 'roll'].map((k, i) => covered(seed + i * 3, hex(look[k])));
  const [strap, buckle] = [hex(look.strap), hex(look.buckle)];
  const zb = -Z + 0.03;
  const lean = ([x, y, z]) => [x * (1 - 0.12 * clamp01((y - 0.1) / 0.35)), y, z - 0.02 * clamp01(y / 0.4)];
  pillow(m, [-0.175, 0, zb + 0.005], [0.175, 0.36, 0.075], 0.055, cloth, level, { bend: lean, under: level < 2 });
  // The lid hangs over the front.
  // (From afar it is that much wider than the bag; `apart` would else pull its sides off its top.)
  const o = level === 2 ? 0.013 : 0;
  pillow(m, [-0.178 - o, 0.29, zb - o], [0.178 + o, level === 2 ? 0.46 : 0.43, 0.095 + o], 0.045, lid, level, { bend: lean });
  pillow(m, [-0.125, 0.045, 0.06], [0.125, 0.225, Z], 0.035, (p, n) => scale3(cloth(p, n), 1.05), level, { bend: lean });
  if (level < 2) for (const s of [-1, 1]) pillow(m, [s > 0 ? 0.16 : -0.225, 0.04, -0.07], [s > 0 ? 0.225 : -0.16, 0.24, 0.055], 0.03, (p, n) => scale3(cloth(p, n), 0.95), level, {});
  // The blanket roll across its top, its ends wound.
  const [ry, rr, rz] = [h - 0.075, 0.075, -0.015];
  spun(m, [-X, ry, rz], [1, 0, 0], level === 0 ? [[rr * 0.8, 0], [rr, 0.012], [rr, w - 0.012], [rr * 0.8, w]] : [[rr, 0], [rr, w]], [14, 9, 6][level], (p, n) => roll(p, n));
  for (const s of [-1, 1]) {
    const x = s * X;
    const n = [14, 9, 6][level];
    const q = level === 0 ? 0.8 : 1;
    sheet(m, Array.from({ length: n }, (_, k) => { const a = (k / n) * TAU; return [x, ry + Math.cos(a) * rr * q, rz + Math.sin(a) * rr * q]; }), [s, 0, 0], (p) => scale3(roll(p, [0, 1, 0]), 0.8));
    if (level === 0) for (const k of [0.56, 0.3]) sheet(m, Array.from({ length: 10 }, (_, e) => { const a = (e / 10) * TAU; return [x + s * (0.0012 + (0.56 - k) * 0.004), ry + Math.cos(a) * rr * k, rz + Math.sin(a) * rr * k]; }), [s, 0, 0], (p) => scale3(roll(p, [0, 1, 0]), k > 0.5 ? 0.45 : 0.9));
  }
  bare(m, () => {
    // Two straps round roll and lid, down to buckles on the pocket.
    const band = (x, wide, path, c) => { for (let i = 0; i + 1 < path.length; i++) { const [a, b] = [path[i], path[i + 1]]; const t = norm([0, b[0] - a[0], b[1] - a[1]]); const n = [0, -t[2], t[1]]; const out = n[2] * 1 + n[1] >= 0 ? n : n.map((v) => -v); quadN(m, [x - wide, a[0], a[1]], [x + wide, a[0], a[1]], [x + wide, b[0], b[1]], [x - wide, b[0], b[1]], out, scale3(c, 0.85 + 0.25 * clamp01(out[1]))); } };
    if (level < 2) for (const s of [-1, 1]) {
      const x = s * 0.085;
      const e = 0.005;
      band(x, 0.013, level === 0 ? [[ry - 0.05, rz - rr * 0.8 - e], [ry, rz - rr - e], [ry + rr * 0.72, rz - rr * 0.72 - e], [ry + rr + e, rz], [ry + rr * 0.72, rz + rr * 0.72 + e], [0.415, 0.088], [0.36, 0.0995], [0.27, 0.1], [0.2, Z + 0.002]] : [[ry, rz - rr - e], [ry + rr + e, rz], [ry, rz + rr + e], [0.36, 0.0995], [0.2, Z + 0.002]], strap);
      if (level === 0) box(m, [x - 0.019, 0.215, 0.104], [x + 0.019, 0.25, 0.116], buckle);
    }
    // The shoulder straps behind.
    if (level < 2) for (const s of [-1, 1]) tube(m, level === 0 ? [[s * 0.06, 0.385, zb + 0.004], [s * 0.085, 0.33, -Z + 0.012], [s * 0.115, 0.2, -Z + 0.006], [s * 0.135, 0.07, zb + 0.008]] : [[s * 0.06, 0.385, zb + 0.004], [s * 0.115, 0.2, -Z + 0.008], [s * 0.135, 0.07, zb + 0.008]], [[0.024, 0.008]], level === 0 ? 6 : 4, () => scale3(strap, 0.9), { up: [1, 0, 0] });
  });
  return done(m, size, level, g);
}

/** A small set radio: a case with a cloth over its speaker, a dial with a red needle, two knobs, a grip, a wire up. `look`: `case`, `cloth`, `dial`, `metal`, `needle`. Nothing written on it. */
export function radioMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const body = painted(seed, hex(look.case));
  const [cloth, dial, metal] = [look.cloth, look.dial, look.metal].map(hex);
  const top = 0.165;
  if (level === 0) {
    const e = 0.008;
    const ring = (y, i) => [[X - i, Z - 0.012 - i], [-X + i, Z - 0.012 - i], [-X + i, -Z + 0.004 + i], [X - i, -Z + 0.004 + i]].map(([x, z]) => [x, y, z]);
    const rows = [ring(0, e * 0.5), ring(e * 0.5, 0), ring(top - e, 0), ring(top, e)];
    skin(m, rows, (p) => body(p), { wrap: true, hard: [0, 1, 2, 3], seam: () => true });
    sheet(m, rows[3], [0, 1, 0], (p) => scale3(body(p), 1.08));
    sheet(m, rows[0], [0, -1, 0], (p) => scale3(body(p), 0.5));
  } else box(m, [-X, 0, level === 2 ? -Z : -Z + 0.004], [X, top, Z - (level === 2 ? 0.003 : 0.012)], (p, n) => scale3(body(p), n[1] > 0.5 ? 1.08 : 1));
  const zf = Z - (level === 2 ? 0.003 : 0.012);
  const face = (x0, y0, x1, y1, o, c) => quadN(m, [x0, y0, zf + o], [x1, y0, zf + o], [x1, y1, zf + o], [x0, y1, zf + o], [0, 0, 1], c);
  face(-X + 0.014, 0.018, X - 0.075, 0.104, 0.0015, cloth);
  if (level === 0) for (let i = 1; i < 7; i++) face(-X + 0.014, 0.018 + i * 0.0123 - 0.0012, X - 0.075, 0.018 + i * 0.0123 + 0.0012, 0.003, scale3(cloth, 0.55));
  if (level < 2) face(-X + 0.014, 0.116, X - 0.014, 0.15, 0.0015, dial);
  if (level === 0) { for (let i = 0; i < 9; i++) face(-X + 0.028 + i * 0.023, 0.12, -X + 0.0295 + i * 0.023, i % 2 ? 0.13 : 0.136, 0.003, scale3(hex(look.case), 0.7)); face(0.018, 0.117, 0.0205, 0.149, 0.0045, hex(look.needle)); }
  if (level < 2) for (const y of [0.038, 0.083]) spun(m, [X - 0.04, y, zf - 0.002], [0, 0, 1], level === 0 ? [[0.0175, 0], [0.0175, 0.008], [0.015, 0.0135], [0, 0.0138]] : [[0.017, 0], [0, 0.0135]], level === 0 ? 12 : 6, () => metal, { hard: level === 0 ? [1, 2] : [] });
  // The grip and the wire.
  if (level < 2) { for (const s of [-1, 1]) box(m, [s * (X - 0.03) - 0.006, top - 0.002, -0.008], [s * (X - 0.03) + 0.006, top + 0.035, 0.008], metal); box(m, [-X + 0.022, top + 0.025, -0.0105], [X - 0.022, top + 0.041, 0.0105], (p) => scale3(body([p[0], 0.2, p[2]]), 0.8)); }
  else box(m, [-X + 0.02, top, -0.008], [X - 0.02, top + 0.038, 0.008], (p) => scale3(body([p[0], 0.2, p[2]]), 0.8));
  const [ax, az] = [-X + 0.014, -Z + 0.012];
  if (level < 2) tube(m, [[ax, top - 0.004, az], [ax, h - 0.008, az]], [0.0026, 0.0016], level === 0 ? 5 : 3, () => metal);
  if (level === 0) box(m, [ax - 0.004, h - 0.01, az - 0.004], [ax + 0.004, h, az + 0.004], metal);
  if (level === 2) for (const f of [1, -1]) triN(m, [ax - 0.004, top, az], [ax + 0.004, top, az], [ax, h, az], [0, 0, f], metal);
  return done(m, size, level, g);
}

/** A round table under a parasol: a weighted foot, a pole through the top, a canopy of eight panels with a hem and a finial. `g`: `table` [radius, height], `boxes`. `look`: `cloth` (two, by turns), `top`, `pole`, `foot`. */
export function parasolMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [w, h, d] = size;
  const cloth = look.cloth.map(hex);
  const n1 = noise3(seed + 6);
  const [top, pole_, foot] = [look.top, look.pole, look.foot].map(hex);
  const seg = [22, 8, 6][level];
  spun(m, [0, 0, 0], [0, 1, 0], level === 0 ? [[0.27, 0], [0.275, 0.035], [0.255, 0.06], [0.07, 0.085], [0.045, 0.1], [0.045, 0.2], [0.026, 0.21]] : [[0.275, 0], [0.03, 0.085]], level ? 6 : seg, (p) => scale3(foot, groundShade(p[1], 0.12, 0.75)), { hard: level === 0 ? [1, 5] : [1] });
  tube(m, [[0, 0.05, 0], [0, h - (level ? 0 : 0.07), 0]], level ? 0.031 : 0.024, [10, 3, 3][level], () => pole_);
  // The table: a top with a rolled edge, a collar under it.
  const [R, ty] = g.table;
  if (level < 2) spun(m, [0, ty - 0.03, 0], [0, 1, 0], level === 0 ? [[R - 0.02, 0], [R, 0.008], [R, 0.024], [R - 0.008, 0.03]] : [[R, 0], [R, 0.03]], seg, () => scale3(top, 0.92), { hard: level === 0 ? [1, 2] : [] });
  const disc = (q, y) => Array.from({ length: seg }, (_, k) => { const a = (k / seg) * TAU; return [Math.cos(a) * q, y, Math.sin(a) * q]; });
  sheet(m, disc(level === 0 ? R - 0.008 : R, ty), [0, 1, 0], (p) => scale3(top, 1 + 0.05 * n1(p[0] * 3, 1, p[2] * 3)));
  sheet(m, disc(level === 0 ? R - 0.02 : R, ty - 0.03), [0, -1, 0], scale3(top, 0.5));
  if (level === 0) spun(m, [0, ty - 0.14, 0], [0, 1, 0], [[0.026, 0], [0.036, 0.01], [0.12, 0.11]], 10, () => foot);
  // The canopy: eight panels from the crown to the ribs' ends, sagging a little between them, a hem that hangs.
  const n = 8;
  const [yc, ye, hem] = [h - 0.07, h - 0.56, 0.13];
  const rim = (k, q = 1) => { const a = ((k + 0.5) / n) * TAU; return [Math.cos(a) * (w / 2) * q, Math.sin(a) * (d / 2) * q]; };
  const crown = [0, yc, 0];
  for (let k = 0; k < n; k++) {
    const [a, b] = [rim(k), rim(k + 1)];
    const c = cloth[k % cloth.length];
    const A = [a[0], ye, a[1]];
    const B = [b[0], ye, b[1]];
    const M = [(a[0] + b[0]) / 2 * 0.985, ye + 0.012, (a[1] + b[1]) / 2 * 0.985];
    const mid = (P) => [P[0] * 0.55, lerp(yc, ye, 0.5) + 0.035, P[2] * 0.55];
    const [a1, b1] = [mid(A), mid(B)];
    const out = norm([(a[0] + b[0]) / 2, 0.9, (a[1] + b[1]) / 2]);
    for (const f of [1, -1]) {
      const wnt = out.map((v) => v * f);
      const col = (p) => scale3(c, (f > 0 ? 1 : 0.55) * (0.95 + 0.06 * n1(p[0] * 2, p[1] * 2, p[2] * 2)));
      if (level > 0) triN(m, crown, A, B, wnt, col);
      else { triN(m, crown, a1, b1, wnt, col); triN(m, a1, A, M, wnt, col); triN(m, a1, M, b1, wnt, col); triN(m, b1, M, B, wnt, col); }
      // The hem, its lower edge cut in a wave.
      const flat = norm([(a[0] + b[0]) / 2 * f, 0, (a[1] + b[1]) / 2 * f]);
      const lo = (P, y) => [P[0], ye - y, P[2]];
      if (level === 0) { quadN(m, A, M, lo(M, hem), lo(A, hem * 0.62), flat, (p) => scale3(col(p), 0.92)); quadN(m, M, B, lo(B, hem * 0.62), lo(M, hem), flat, (p) => scale3(col(p), 0.92)); }
      else if (level === 1 || f > 0) quadN(m, A, B, lo(B, hem * 0.8), lo(A, hem * 0.8), flat, (p) => scale3(col(p), 0.92));
    }
    // A rib under every seam.
    if (level === 0) tube(m, [[0, yc - 0.02, 0], [a1[0], a1[1] - 0.012, a1[2]], [A[0] * 0.985, ye - 0.01, A[2] * 0.985]], 0.007, 3, () => pole_);
    if (level === 0 && k % 2 === 0) tube(m, [[0, yc - 0.42, 0], [a1[0], a1[1] - 0.012, a1[2]]], 0.006, 3, () => pole_);
  }
  if (level === 0) spun(m, [0, yc - 0.015, 0], [0, 1, 0], [[0.05, 0], [0.045, 0.02], [0.018, 0.035], [0.028, 0.055], [0.02, 0.078], [0, 0.085]], 10, () => pole_);
  return done(m, size, level, g);
}
