// City streets and signs (kit-prop type `street`, docs/CONTENT_PIPELINE.md, "Streets and yards"; 2026-12-28): street lights
// with one arm and two, a traffic light on its post and one over the road, a street name sign, a sign gantry and a power line,
// each the size of the old pack's piece it is to follow (tools/content/kit/street.mjs holds the pavement's own furniture).
// Paint, zinc and concrete are vertex colours; no words, no road numbers, no city's marks. The lamps' glass shines at night
// (`panes`: kit/lamps.mjs, client content/lampPanes.ts): the traffic lights stand at amber then, and never blink.

import { noise3 } from '../env/noise.mjs';
import { cross, sub } from '../env/mesh.mjs';
import { Mesh, bar, box, groundShade, hex, mix3, quadN, scale3 } from './geom.mjs';
import { fill, sheet, skin, tube } from './vessel.mjs';
import { paints, turned } from './train.mjs';
import { apart, layerStep } from './coplanar.mjs';

/** Cast concrete: grey, blotched, darker at its foot. */
export function concrete(seed, tone = '#a09b90') {
  const n = noise3(seed + 41);
  const c = hex(tone);
  return (k = 1) => (p) => scale3(c, k * (0.98 + 0.13 * n(p[0] * 2.3, p[1] * 2.3, p[2] * 2.3) + 0.06 * n(p[0] * 11, p[1] * 11, p[2] * 11)) * groundShade(p[1], 0.4, 0.75));
}

/**
 * A square-cut part standing on (x, z): `rows` [[half its width, height, half its depth], …] from its foot up (the depth is
 * the width where it isn't given), every strip facing outward, its top closed unless `open`.
 */
export function stack(m, [x, z], rows, colour, { open = false } = {}) {
  const ring = ([hx, y, hz = hx]) => [[x - hx, y, z - hz], [x + hx, y, z - hz], [x + hx, y, z + hz], [x - hx, y, z + hz]];
  const sides = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  for (let r = 0; r + 1 < rows.length; r++) {
    const [A, B] = [ring(rows[r]), ring(rows[r + 1])];
    const [run, up] = [rows[r + 1][1] - rows[r][1], rows[r][0] - rows[r + 1][0]];
    sides.forEach(([a, b], k) => quadN(m, A[k], A[(k + 1) % 4], B[(k + 1) % 4], B[k], [a * run, up, b * run], colour));
  }
  if (!open) sheet(m, ring(rows[rows.length - 1]), [0, 1, 0], colour);
}

/** A flat pane of a lamp's glass facing `n`: its colour by day `tone`, and `share` of the lamp's light at night (0 … 1). */
export function lit(m, points, n, tone, share) {
  const w = cross(sub(points[1], points[0]), sub(points[2], points[0]));
  const ids = (w[0] * n[0] + w[1] * n[1] + w[2] * n[2] < 0 ? [...points].reverse() : points).map((p) => m.vertex(p, n, [share, 0.5], tone));
  for (let k = 1; k + 1 < ids.length; k++) m.tri(ids[0], ids[k], ids[k + 1]);
}

/** `skin` over an open grid of points whose outside looks towards `out` (its columns turned round where they'd face away). */
export function shell(m, P, colour, out, opts = {}) {
  const [r, c] = [Math.floor((P.length - 1) / 2), Math.floor((P[0].length - 1) / 2)];
  const n = cross(sub(P[r + 1][c + 1], P[r][c]), sub(P[r][c + 1], P[r + 1][c]));
  return skin(m, n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0 ? P.map((row) => [...row].reverse()) : P, colour, opts);
}

/**
 * A sign's face: a plate in `ground` with a border in `edge`, `b` wide, set `inset` in from its rim. `o` its lower corner, `u`
 * and `v` the two ways it runs (metres), `n` where it looks.
 */
export function plate(m, o, u, v, n, ground, edge, b, inset = b * 0.6) {
  const [U, V] = [Math.hypot(...u), Math.hypot(...v)];
  const at = (s, t) => [0, 1, 2].map((k) => o[k] + (u[k] * s) / U + (v[k] * t) / V);
  const ring = (d) => [at(d, d), at(U - d, d), at(U - d, V - d), at(d, V - d)];
  const rings = [ring(0), ring(inset), ring(inset + b)];
  [ground, edge].forEach((colour, i) => { for (let k = 0; k < 4; k++) quadN(m, rings[i][k], rings[i][(k + 1) % 4], rings[i + 1][(k + 1) % 4], rings[i + 1][k], n, colour); });
  sheet(m, rings[2], n, ground);
}

/**
 * A street light's head on its arm: from `a` to `b` along z at height `y`, `h` tall and `w` wide, its glass underneath.
 */
function lampHead(m, [x, y], a, b, w, h, c, look, level) {
  const s = Math.sign(b - a);
  const L = Math.abs(b - a);
  const glass = hex(look.glass);
  const at = (t) => a + s * L * t;
  if (level === 2) {
    box(m, [x - w / 2, y, Math.min(a, b)], [x + w / 2, y + h, Math.max(a, b)], c.paint(1.05), ['ny']);
    lit(m, [[x - w / 2, y, a], [x + w / 2, y, a], [x + w / 2, y, b], [x - w / 2, y, b]], [0, -1, 0], glass, 0.75);
    return;
  }
  // Its lid: wide and high towards the middle, a blunt nose, the arm's socket behind.
  const rows = level === 0 ? [[0, 0.42, 0.55], [0.18, 0.72, 0.85], [0.45, 1, 1], [0.75, 0.92, 0.86], [0.94, 0.6, 0.52], [1, 0.34, 0.22]] : [[0, 0.42, 0.55], [0.45, 1, 1], [1, 0.5, 0.3]];
  const n = level === 0 ? 8 : 4;
  const over = ([t, wide, tall]) => Array.from({ length: n + 1 }, (_, k) => { const u = (k / n) * Math.PI; return [x + (Math.cos(u) * w * wide) / 2, y + Math.sin(u) ** 0.8 * h * tall, at(t)]; });
  shell(m, rows.map(over), c.paint(1.05), [0, 1, 0]);
  for (const [r, z] of [[0, -s], [rows.length - 1, s]]) sheet(m, over(rows[r]), [0, 0, z], c.paint(0.9));
  sheet(m, [...rows.map(([t, wide]) => [x + (w * wide) / 2, y, at(t)]), ...rows.map(([t, wide]) => [x - (w * wide) / 2, y, at(t)]).reverse()], [0, -1, 0], c.paint(0.7));
  // The glass: a shallow pan under it.
  const [g0, g1, gw, deep] = [at(0.3), at(0.9), w * 0.31, h * 0.32];
  const top = [[x - gw, y - 0.004, g0], [x + gw, y - 0.004, g0], [x + gw, y - 0.004, g1], [x - gw, y - 0.004, g1]];
  const low = [[x - gw * 0.8, y - deep, g0 + s * 0.05], [x + gw * 0.8, y - deep, g0 + s * 0.05], [x + gw * 0.8, y - deep, g1 - s * 0.05], [x - gw * 0.8, y - deep, g1 - s * 0.05]];
  lit(m, low, [0, -1, 0], glass, 1);
  [[0, 0, -s], [1, 0, 0], [0, 0, s], [-1, 0, 0]].forEach((o, k) => lit(m, [top[k], top[(k + 1) % 4], low[(k + 1) % 4], low[k]], o, scale3(glass, 0.9), 0.7));
}

/**
 * The street light: a concrete foot, a sleeve with a door in it, a tapering pole that bends over into its arm, and the head.
 * `g`: `at` where the pole stands (z), `arms` the ways it reaches along z (−1, 1, or both), `head` [the head's length, width,
 * height], `boxes` what it collides as. `look`: `paint`, `iron`, `base` (the foot), `glass` (its pane by day).
 */
export function roadLightMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const [w, h, d] = size;
  const near = level === 0;
  const [z0, [long, wide, tall]] = [g.at, g.head];
  stack(m, [0, z0], near ? [[w / 2, 0], [w / 2, 0.13], [w / 2 - 0.045, 0.18]] : [[w / 2, 0], [w / 2, 0.18]], concrete(seed, look.base)());
  if (level < 2) turned(m, 'y', [0, 0, z0], [[0.158, 0.17], [0.158, 0.2], [0.122, 0.215], [0.122, 1.1], [0.088, 1.17]], near ? 10 : 6, c.paint(0.93));
  if (near) {
    box(m, [0.112, 0.52, z0 - 0.055], [0.131, 0.95, z0 + 0.055], c.paint(1.08), ['nx']);
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) turned(m, 'y', [x * 0.185, 0, z0 + z * 0.185], [[0.017, 0.17], [0.017, 0.225], [0, 0.225]], 5, c.steel(0.9));
  }
  const y = h - tall;
  const bend = g.bend ?? 1.05;
  const reach = d / 2;
  const sides = near ? 8 : level === 1 ? 5 : 4;
  const shaft = [[0, level === 2 ? 0.17 : 1.12, z0], [0, y - bend, z0]];
  const poles = g.arms.map((s) => {
    const end = s * reach - s * (long - 0.05);
    const far = end - z0;
    const over = near ? [[0.05, 0.36], [0.2, 0.68], [0.45, 0.9], [0.75, 0.985], [1, 1]] : level === 1 ? [[0.2, 0.68], [1, 1]] : [[1, 1]];
    return over.map(([u, v]) => [0, y - bend + v * (bend + tall * 0.38), z0 + far * u]);
  });
  const radii = near ? [0.055, 0.052, 0.048, 0.043, 0.038] : level === 1 ? [0.052, 0.038] : [0.042];
  if (poles.length === 1) tube(m, [...shaft, ...poles[0]], [level === 2 ? 0.1 : 0.088, 0.06, ...radii], sides, c.paint(1));
  else {
    tube(m, shaft, [level === 2 ? 0.1 : 0.088, 0.064], sides, c.paint(1), { caps: true });
    // (Both arms begin inside the pole: 4 mm apart, not in one plane.)
    for (const [k, p] of poles.entries()) tube(m, [[0, y - bend - 0.12, z0], ...p].map(([x, py, z]) => [x + (k ? 0.002 : -0.002), py, z]), [0.05, ...radii], sides, c.paint(1));
    if (level < 2) turned(m, 'y', [0, 0, z0], [[0.075, y - bend - 0.2], [0.082, y - bend - 0.19], [0.082, y - bend + 0.02], [0, y - bend + 0.06]], near ? 8 : 5, c.paint(0.95));
  }
  for (const s of g.arms) lampHead(m, [0, y], s * (reach - long), s * reach, wide, tall, c, look, level);
  return Object.assign(fill(apart(m, layerStep(size, level)), size), { boxes: g.boxes });
}

const LENSES = ['red', 'amber', 'green'];

/**
 * A traffic light's head looking towards −x: a housing of three lights from `y0` to `y1` round z = `z`, its front at `x`,
 * `deep` deep and `half` its width, a visor over every lens, a plate behind it.
 */
function signalHead(m, { x, y0, y1, z, deep, half, visor }, c, look, level) {
  const H = (y1 - y0) / 3;
  const R = Math.min(H * 0.4, half * 0.82);
  const tone = { red: hex(look.red ?? '#7d1c17'), amber: hex(look.amber ?? '#c98a2c'), green: hex(look.green ?? '#1d5b40') };
  box(m, [x, y0, z - half], [x + deep, y1, z + half], c.iron(1.15));
  if (level < 2 && look.plate) {
    const p = half * 0.42; // (The plate stands out round the housing: four strips, front and back.)
    const [a, b] = [x + deep * 0.55, x + deep * 0.55 + 0.02];
    for (const [lo, hi, skip] of [[[y0 - p, z - half - p], [y0, z + half + p], []], [[y1, z - half - p], [y1 + p, z + half + p], []], [[y0, z - half - p], [y1, z - half], ['ny', 'py']], [[y0, z + half], [y1, z + half + p], ['ny', 'py']]]) box(m, [a, lo[0], lo[1]], [b, hi[0], hi[1]], c.trim(1), skip);
  }
  LENSES.forEach((name, i) => {
    const y = y1 - (i + 0.5) * H;
    const [front, share] = [x - [0.006, 0.024, 0.03][level], name === 'amber' ? 1 : 0];
    const n = level === 0 ? 12 : level === 1 ? 6 : 4;
    const rim = Array.from({ length: n }, (_, k) => { const a = ((k + 0.5) / n) * Math.PI * 2; return [front, y + Math.sin(a) * R * 0.94, z + Math.cos(a) * R * 0.94]; });
    lit(m, rim, [-1, 0, 0], tone[name], share);
    if (level === 2) return;
    // The visor: a sleeve open below, longer above, seen from outside and from within.
    const q = level === 0 ? 8 : 4;
    const arc = Array.from({ length: q + 1 }, (_, k) => (-0.18 + (1.36 * k) / q) * Math.PI);
    const edge = (a, t) => [x - (t ? visor * (0.55 + 0.45 * Math.max(0, Math.sin(a))) : 0), y + Math.sin(a) * R * 1.06, z + Math.cos(a) * R * 1.06];
    for (let k = 0; k < q; k++) {
      const mid = (arc[k] + arc[k + 1]) / 2;
      const out = [0, Math.sin(mid), Math.cos(mid)];
      const quadOf = [edge(arc[k], 0), edge(arc[k + 1], 0), edge(arc[k + 1], 1), edge(arc[k], 1)];
      quadN(m, ...quadOf, out, c.iron(1.05));
      quadN(m, ...quadOf, out.map((v) => -v), c.iron(0.55));
    }
  });
}

/** Two clamps round a post at (x, z) and the arms from them to a head standing at `to` (x). */
function brackets(m, x, z, r, ys, to, c, near) {
  for (const y of ys) {
    box(m, [to - 0.02, y - 0.03, z - 0.03], [x, y + 0.03, z + 0.03], c.iron(1), ['px']);
    if (near) turned(m, 'y', [x, 0, z], [[r - 0.01, y - 0.05], [r + 0.018, y - 0.05], [r + 0.018, y + 0.05], [r - 0.01, y + 0.05]], 10, c.iron(1));
  }
}

/**
 * The traffic light on its post, looking towards −x. `g`: `post` [x, z], `foot` half the foot's width, `head` (`signalHead`),
 * `boxes`. With `arm` [height at the post, height at the tip, z of the tip] the head hangs over the road from it instead.
 */
export function trafficLightMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const [, h] = size;
  const near = level === 0;
  const [px, pz] = g.post;
  const [fx, fz] = g.foot;
  const k = g.arm ? 1.35 : 1;
  stack(m, [px, pz], near ? [[fx, 0, fz], [fx, 0.12, fz], [fx - 0.05, 0.17, fz - 0.05]] : [[fx, 0, fz], [fx, 0.17, fz]], concrete(seed, look.base)());
  const seg = near ? 10 : level === 1 ? 6 : 4;
  if (level < 2) turned(m, 'y', [px, 0, pz], [[0.17 * k, 0.16], [0.17 * k, 0.2], [0.12 * k, 0.22], [0.12 * k, 0.86], [0.075 * k, 0.98]], seg, c.paint(0.94));
  turned(m, 'y', [px, 0, pz], [[0.075 * k, level < 2 ? 0.95 : 0.16], [0.062 * k, h - 0.12], [0.078 * k, h - 0.12], [0.078 * k, h - 0.07], [0, h]].slice(0, level < 2 ? 5 : 2).concat(level < 2 ? [] : [[0, h]]), seg, c.paint(1));
  const head = g.head;
  signalHead(m, head, c, look, level);
  const back = head.x + head.deep;
  if (g.arm) {
    const [y0, y1, z1] = g.arm;
    tube(m, level === 2 ? [[px, y0, pz], [px, y1, z1]] : [[px, y0, pz], [px, y0 + (y1 - y0) * 0.75, pz + (z1 - pz) * 0.45], [px, y1, z1]], level === 2 ? 0.055 : [0.07, 0.058, 0.045], near ? 8 : level === 1 ? 5 : 3, c.paint(1), { caps: true });
    if (level < 2) brackets(m, px, head.z, 0.05, [y1 - 0.02], back, c, false);
    if (near) {
      turned(m, 'y', [px, 0, pz], [[0.08, y0 - 0.13], [0.115, y0 - 0.13], [0.115, y0 + 0.13], [0.08, y0 + 0.13]], 10, c.paint(0.92));
      tube(m, [[px, h - 0.2, pz], [px, y0 + (y1 - y0) * 0.8 + 0.04, pz + (z1 - pz) * 0.52]], 0.012, 4, c.steel(0.9));
      box(m, [px + 0.045, y1 - 0.34, head.z - 0.03], [px + 0.075, y1 + 0.05, head.z + 0.03], c.iron(1));
      box(m, [back - 0.01, y1 - 0.34, head.z - 0.03], [px + 0.046, y1 - 0.28, head.z + 0.03], c.iron(1), ['px', 'nx']);
    }
  } else if (level < 2) brackets(m, px, pz, 0.064, [head.y0 + 0.14, head.y1 - 0.14], back, c, near);
  if (near) {
    // The button for those who cross, in a box of its own.
    const [y, z] = [1.12, pz + 0.07 * k];
    box(m, [px - 0.06, y, z - 0.02], [px + 0.06, y + 0.22, z + 0.055], c.trim(1), ['nz']);
    turned(m, 'z', [px, y + 0.09, 0], [[0.032, z + 0.05], [0.028, z + 0.068], [0, z + 0.068]], 8, c.iron(1.1));
  }
  if (g.back) for (const a of [m.P, m.N]) for (let i = 0; i < a.length; i += 3) [a[i], a[i + 2]] = [-a[i], -a[i + 2]]; // (half a turn: it looks towards +x)
  return Object.assign(fill(apart(m, layerStep(size, level)), size), { boxes: g.boxes });
}

/** The street name sign: a slim post with two blank plates, one along each street. `g`: `post` [x, z], `foot`, `plates` [the lower one's foot and height, the upper one's]. */
export function nameSignMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const [w, h, d] = size;
  const [near, [x, z]] = [level === 0, g.post];
  const f = g.foot;
  stack(m, [x, z], near ? [[f, 0], [f, 0.1], [f - 0.04, 0.14]] : [[f, 0], [f, 0.14]], concrete(seed, look.base)());
  turned(m, 'y', [x, 0, z], level === 2 ? [[0.042, 0.13], [0.036, h]] : [[0.04, 0.13], [0.034, h - 0.09], [0.05, h - 0.09], [0.05, h - 0.05], [0.028, h - 0.012], [0, h]], near ? 8 : level === 1 ? 5 : 3, c.steel(1));
  const [ground, edge] = [c.paint(1.05), scale3(hex(look.edge), 0.92)];
  g.plates.forEach(([y0, tall], i) => {
    const t = near ? 0.014 : 0.012;
    // (The lower plate runs along x, the upper along z; both start a hand behind the post.)
    const [from, to] = i ? [z - 0.12, d / 2] : x > 0 ? [x + 0.12, -w / 2] : [x - 0.12, w / 2];
    const p = (s, y, o) => (i ? [x + o, y, s] : [s, y, z + o]);
    const [a, b] = [Math.min(from, to), Math.max(from, to)];
    for (const s of [-1, 1]) {
      const n = i ? [s, 0, 0] : [0, 0, s];
      if (level < 2) plate(m, p(a, y0, s * t), i ? [0, 0, b - a] : [b - a, 0, 0], [0, tall, 0], n, ground, edge, 0.016, 0.02);
      else quadN(m, p(a, y0, s * t), p(b, y0, s * t), p(b, y0 + tall, s * t), p(a, y0 + tall, s * t), n, ground);
    }
    if (near) {
      quadN(m, p(a, y0 + tall, -t), p(b, y0 + tall, -t), p(b, y0 + tall, t), p(a, y0 + tall, t), [0, 1, 0], ground);
      quadN(m, p(a, y0, -t), p(b, y0, -t), p(b, y0, t), p(a, y0, t), [0, -1, 0], ground);
      for (const [q, s] of [[a, -1], [b, 1]]) quadN(m, p(q, y0, -t), p(q, y0, t), p(q, y0 + tall, t), p(q, y0 + tall, -t), i ? [0, 0, s] : [s, 0, 0], ground);
      for (const y of [y0 + 0.045, y0 + tall - 0.045]) turned(m, 'y', [x, 0, z], [[0.034, y - 0.02], [0.056, y - 0.02], [0.056, y + 0.02], [0.034, y + 0.02]], 8, c.iron(1.1));
    }
  });
  return Object.assign(fill(apart(m, layerStep(size, level)), size), { boxes: g.boxes });
}

/** An arrow lying before a sign's face at depth `z`, its tip at (x, y) pointing down (`turn` 0) or up and to the side. */
function arrow(m, x, y, z, k, turn, colour) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const at = (u, v) => [x + (u * c - v * s) * k, y + (u * s + v * c) * k, z];
  sheet(m, [at(0, 0), at(0.42, 0.42), at(-0.42, 0.42)], [0, 0, 1], colour);
  sheet(m, [at(-0.14, 0.42), at(0.14, 0.42), at(0.14, 1), at(-0.14, 1)], [0, 0, 1], colour);
}

/**
 * The sign gantry over a road, its signs looking towards +z: two posts, a lattice beam between them, blank green signs with
 * a white border and arrows, and lamps on arms before them. `g`: `posts` [half their distance, z], `beam` [its foot, its top],
 * `signs` [[from x, to x, foot, top, the arrows' x…], …], `face` the signs' z, `boxes`.
 */
export function signGantryMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const [w, , d] = size;
  const near = level === 0;
  const [px, pz] = g.posts;
  const [b0, b1] = g.beam;
  const f = [w / 2 - px, d / 2 + pz];
  for (const s of [-1, 1]) {
    stack(m, [s * px, pz], near ? [[f[0], 0, f[1]], [f[0], 0.5, f[1]], [f[0] - 0.06, 0.58, f[1] - 0.06]] : [[f[0], 0, f[1]], [f[0], 0.58, f[1]]], concrete(seed + s, look.base)());
    turned(m, 'y', [s * px, 0, pz], level === 2 ? [[0.13, 0.57], [0.12, b1 + 0.1], [0, b1 + 0.1]] : [[0.19, 0.57], [0.19, 0.62], [0.135, 0.64], [0.12, b1 + 0.06], [0.135, b1 + 0.06], [0.135, b1 + 0.1], [0, b1 + 0.12]], near ? 10 : level === 1 ? 6 : 4, c.steel(0.95));
  }
  // The beam: a chord above and one below, struts between them.
  const [t, reach] = [level === 2 ? 0.12 : 0.1, px - 0.08];
  for (const y of [b0, b1]) bar(m, [-reach, y, pz], [reach, y, pz], t, c.steel(0.9));
  const bays = near ? 10 : level === 1 ? 6 : 0;
  for (let i = 0; i < bays; i++) {
    const [x0, x1] = [-reach + (2 * reach * i) / bays, -reach + (2 * reach * (i + 1)) / bays];
    const z = pz + (i % 2 ? 0.012 : 0); // (Neighbours meet at a chord: not in one plane.)
    bar(m, [x0, i % 2 ? b1 : b0, z], [x1, i % 2 ? b0 : b1, z], near ? 0.055 : 0.07, c.steel(0.85));
    if (near && i) bar(m, [x0, b0, pz], [x0, b1, pz], 0.045, c.steel(0.85));
  }
  const edge = scale3(hex(look.edge), 0.95);
  for (const [x0, x1, y0, y1, blue, ...arrows] of g.signs) {
    const ground = blue ? c.trim(1.05) : c.paint(1.05);
    const [zf, zb] = [g.face, g.face - 0.06];
    box(m, [x0, y0, zb], [x1, y1, zf], c.steel(0.75), ['pz']);
    if (level < 2) plate(m, [x0, y0, zf], [x1 - x0, 0, 0], [0, y1 - y0, 0], [0, 0, 1], ground, edge, 0.05, 0.05);
    else sheet(m, [[x0, y0, zf], [x1, y0, zf], [x1, y1, zf], [x0, y1, zf]], [0, 0, 1], ground);
    if (level < 2) for (const [x, y, k, turn] of arrows) arrow(m, x, y, zf + (near ? 0.012 : 0.03), k, turn, edge);
    const feet = near ? [x0 + 0.35, (x0 + x1) / 2, x1 - 0.35] : level === 1 ? [x0 + 0.35, x1 - 0.35] : [];
    for (const x of feet) {
      // A stay behind the sign from chord to chord, and the lamp's arm out in front of it.
      box(m, [x - 0.04, y0 + 0.02, pz + 0.04], [x + 0.04, y1 - 0.1, zb], c.steel(0.8), ['pz']);
      if (near) bar(m, [x, y0 + 0.06, zb], [x, y0 - 0.02, d / 2 - 0.12], 0.045, c.steel(0.9));
    }
    const [l0, l1, yl] = [x0 + 0.3, x1 - 0.3, y0 - 0.06];
    box(m, [l0, yl, d / 2 - 0.2], [l1, yl + 0.1, d / 2], c.iron(1.1), ['nz']);
    lit(m, [[l0, yl, d / 2 - 0.2], [l1, yl, d / 2 - 0.2], [l1, yl + 0.1, d / 2 - 0.2], [l0, yl + 0.1, d / 2 - 0.2]], [0, 0, -1], hex(look.glass), 0.9);
  }
  return Object.assign(fill(apart(m, layerStep(size, level)), size), { boxes: g.boxes });
}

/**
 * The power line: two poles with their crossarms and insulators, three wires that sag between them and run on to the piece's
 * two ends (the next one takes them up there), a transformer on one pole. `g`: `poles` half their distance, `arm` the
 * crossarm's height, `sag`, `boxes` (the poles and arms: nobody is stopped by a wire).
 */
export function powerLineMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const [w, h, d] = size;
  const near = level === 0;
  const half = d / 2;
  const wood = look.steelPole ? c.steel(1) : c.plank(0.45, 1.05);
  const pins = [-half + 0.14, 0, half - 0.14];
  const top = (i) => (i === 1 ? h - 0.02 : g.arm + 0.33);
  for (const s of [-1, 1]) {
    const x = s * g.poles;
    turned(m, 'y', [x, 0, 0], [[0.17, 0], [0.115, h - 0.3], [0, h - 0.27]], near ? 10 : level === 1 ? 6 : 4, wood);
    box(m, [x + 0.1, g.arm - 0.08, -half], [x + 0.22, g.arm + 0.08, half], c.plank(0.3, 1));
    if (level < 2) for (const q of [-1, 1]) bar(m, [x + 0.14, g.arm - 0.75, q * 0.06], [x + 0.14, g.arm - 0.06, q * 0.95], near ? 0.045 : 0.06, c.steel(0.75));
    pins.forEach((z, i) => {
      const [px, foot] = [i === 1 ? x : x + 0.16, i === 1 ? h - 0.3 : g.arm + 0.07];
      if (near) turned(m, 'y', [px, 0, z], [[0.022, foot], [0.022, top(i) - 0.19], [0.06, top(i) - 0.19], [0.066, top(i) - 0.12], [0.04, top(i) - 0.11], [0.055, top(i) - 0.05], [0.03, top(i) + 0.02], [0, top(i) + 0.02]], 8, (p) => (p[1] < top(i) - 0.191 ? c.steel(0.8)(p) : scale3(hex(look.insulator ?? '#7b4a35'), 1.1)));
      else if (level === 1) turned(m, 'y', [px, 0, z], [[0.05, foot], [0.05, top(i) + 0.02], [0, top(i) + 0.02]], 4, scale3(hex(look.insulator ?? '#7b4a35'), 1.1));
    });
  }
  const steps = near ? 10 : level === 1 ? 6 : 4;
  pins.forEach((z, i) => {
    const y = top(i) - 0.03;
    const dx = i === 1 ? 0 : 0.16;
    const path = [[-w / 2, y - 0.06, z], ...Array.from({ length: steps + 1 }, (_, k) => { const u = (k / steps) * 2 - 1; return [u * g.poles + dx, y - g.sag * (1 - u * u), z]; }), [w / 2, y - 0.06, z]];
    tube(m, path, near ? 0.013 : level === 1 ? 0.018 : 0.026, 3, c.iron(0.9));
  });
  if (level < 2) {
    // The transformer: a can on brackets, two bushings, a lead up to the line.
    const [x, z, y] = [g.poles, 0.44, g.arm - 2.05];
    turned(m, 'y', [x, 0, z], [[0, y], [0.21, y], [0.23, y + 0.03], [0.23, y + 0.78], [0.245, y + 0.78], [0.245, y + 0.83], [0.08, y + 0.9], [0, y + 0.9]], near ? 12 : 6, c.trim(1));
    for (const q of [y + 0.18, y + 0.62]) box(m, [x - 0.05, q, 0.1], [x + 0.05, q + 0.06, z - 0.18], c.steel(0.8), ['pz', 'nz']);
    if (near) for (const q of [-0.09, 0.09]) {
      turned(m, 'y', [x + q, 0, z], [[0.03, y + 0.84], [0.045, y + 0.93], [0.03, y + 0.97], [0.04, y + 1.03], [0, y + 1.06]], 6, scale3(hex(look.insulator ?? '#7b4a35'), 1.1));
      tube(m, [[x + q, y + 1.04, z], [x + 0.14 + q * 0.3, y + 1.5, z + 0.25], [x + 0.16, g.arm + 0.28, half - 0.16]], 0.008, 3, c.iron(0.9));
    }
  }
  if (near) for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { // (Steps for the lineman, from out of reach upwards.)
    const y = 2.9 + i * 0.5;
    const q = i % 2 ? 1 : -1;
    bar(m, [s * g.poles, y, q * 0.1], [s * g.poles, y, q * 0.27], 0.02, c.steel(0.8), { ends: true });
  }
  return Object.assign(fill(apart(m, layerStep(size, level)), size), { boxes: g.boxes });
}
