// The rest of the railway (kit-prop type `train`, docs/CONTENT_PIPELINE.md, "Kit props"; 2026-12-28): a passenger car with
// open platforms, a slat-sided hopper wagon, empty or full of ore or logs, and the track they stand on. They share the flat
// wagon's frame, trucks and couplers (train.mjs) and its measures: wheels on y = 0, treads 0.78 to 0.92 m from the middle.

import { rng } from '../env/rng.mjs';
import { noise3 } from '../env/noise.mjs';
import { Mesh, bar, bare, box, clamp01, hex, mix3, quadN, scale3, triN } from './geom.mjs';
import { along, fill, sheet, tube } from './vessel.mjs';
import { brakeWheel, couplers, paints, trucks, turned, turnRound, underframe } from './train.mjs';
import { apart, layerStep } from './coplanar.mjs';


const lohi = (p, q) => [p.map((k, i) => Math.min(k, q[i])), p.map((k, i) => Math.max(k, q[i]))];

/**
 * A passenger car as the frontier knew them: a boarded body with five windows a side, an open platform at each end with
 * its railing and steps, a long clerestory on the roof. `g`: `deck` the floor, `eave`, `body` half the body's length,
 * `boxes` what it collides as.
 */
export function passengerMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const c = paints(seed, look);
  c.wheel = c.iron;
  const near = level === 0;
  const [W, D, X] = [w / 2, d / 2, 1.34];
  const [top, E, B, eave] = [g.deck, D - 0.28, g.body, g.eave];
  const pane = hex(look.glass ?? '#22343c');
  const wall = (k = 1) => (p) => scale3(c.paint(k)(p), 0.84 + 0.16 * clamp01((p[1] - top) / 1.4));

  underframe(m, c, level, { X: X - 0.06, E, top });
  trucks(m, c, level, 2.12);
  couplers(m, c, level, { E, D });
  // The floor: the two platforms' planks are what one sees of it.
  if (near) for (const s of [-1, 1]) {
    const n = 5;
    for (let i = 0; i < n; i++) along(m, [1, 0, 0], () => { const [a, b] = [B + ((E - B) * i) / n, B + ((E - B) * (i + 1)) / n - 0.01]; box(m, ...lohi([-X + 0.02, top - 0.07, s * a], [X - 0.02, top - 0.004 * (i % 2), s * b]), c.plank(0.25 + 0.12 * (i % 3), 1), ['ny']); });
    quadN(m, [-X + 0.03, top - 0.066, s * B], [X - 0.03, top - 0.066, s * B], [X - 0.03, top - 0.066, s * E], [-X + 0.03, top - 0.066, s * E], [0, 1, 0], c.black);
  } else along(m, [1, 0, 0], () => box(m, [-X + 0.02, top - 0.07, -E], [X - 0.02, top, E], c.plank(0.35), ['ny']));

  // The body, its corner posts, the board over the windows and the one under them.
  box(m, [-X, top - 0.3, -B], [X, eave, B], wall(1), ['py', 'ny']);
  const doorX = 0.4;
  const [y0, y1] = [top + 0.98, eave - 0.36];
  const n = 5;
  const step = (2 * B - 0.36) / n;
  const face = (s, axis, at, a0, a1, v0, v1, o, col, skip = []) => { // A flat board on a side (x) or end (z) wall, `o` thick.
    const P = (a, v, t) => (axis === 'x' ? [s * (at + t), v, a] : [a, v, s * (at + t)]);
    box(m, ...lohi(P(a0, v0, 0), P(a1, v1, o)), col, [axis === 'x' ? (s > 0 ? 'nx' : 'px') : s > 0 ? 'nz' : 'pz', ...skip]);
  };
  const glass = (s, axis, at, a0, a1, v0, v1) => {
    const P = (a, v) => (axis === 'x' ? [s * (at + 0.008), v, a] : [a, v, s * (at + 0.008)]);
    quadN(m, P(a0, v0), P(a1, v0), P(a1, v1), P(a0, v1), axis === 'x' ? [s, 0, 0] : [0, 0, s], (p) => scale3(pane, 0.75 + 0.9 * clamp01((p[1] - v0) / (v1 - v0))));
    if (!near) return;
    const f = 0.05;
    face(s, axis, at, a0 - f, a1 + f, v1, v1 + f, 0.03, c.trim(1));
    face(s, axis, at, a0 - f - 0.02, a1 + f + 0.02, v0 - f, v0, 0.045, c.trim(1.05));
    for (const [u0, u1] of [[a0 - f, a0], [a1, a1 + f]]) face(s, axis, at, u0, u1, v0, v1, 0.026, c.trim(0.95), ['py', 'ny']);
    if (axis === 'x') face(s, axis, at, a0, a1, (v0 + v1) / 2 - 0.014, (v0 + v1) / 2 + 0.014, 0.02, c.trim(0.85), ['pz', 'nz']);
  };
  for (const s of [-1, 1]) {
    for (let i = 0; i < n; i++) { const z = -B + 0.18 + step * (i + 0.5); glass(s, 'x', X, z - step / 2 + 0.17, z + step / 2 - 0.17, y0, y1); }
    if (near) {
      for (const [v0, v1, o] of [[eave - 0.24, eave - 0.03, 0.022], [y0 - 0.19, y0 - 0.12, 0.03], [top - 0.3, top - 0.19, 0.026]]) face(s, 'x', X, -B, B, v0, v1, o, c.trim(1));
      for (let i = 1; i < n * 3; i++) { // The joints between its boards.
        const [z, x] = [-B + (2 * B * i) / (n * 3), s * (X + 0.004)];
        quadN(m, [x, top - 0.19, z - 0.009], [x, top - 0.19, z + 0.009], [x, y0 - 0.19, z + 0.009], [x, y0 - 0.19, z - 0.009], [s, 0, 0], wall(0.45));
      }
      for (const z of [-B, B - 0.07]) face(s, 'x', X, z, z + 0.07, y0 - 0.12, eave - 0.24, 0.02, c.trim(0.95), ['py', 'ny']);
    }
    // The end wall: a door with its pane, a narrow window to each side of it.
    glass(s, 'z', B, -0.24, 0.24, top + 1.05, eave - 0.42);
    if (near) {
      const f = 0.06;
      for (const x of [-doorX - f, doorX]) face(s, 'z', B, x, x + f, top, eave - 0.24, 0.035, c.trim(1), ['ny']);
      face(s, 'z', B, -doorX, doorX, eave - 0.3, eave - 0.24, 0.035, c.trim(1), ['px', 'nx']);
      face(s, 'z', B, -0.24, 0.24, top + 0.2, top + 0.82, 0.014, wall(0.85));
      turned(m, 'z', [0.32, top + 0.92, s * B], s > 0 ? [[0.026, 0], [0.026, 0.06], [0, 0.06]] : [[0, -0.06], [0.026, -0.06], [0.026, 0]], 6, c.brass(1));
      for (const x of [-0.94, 0.94]) glass(s, 'z', B, x - 0.19, x + 0.19, y0, y1);
    }
    // The platform: posts to the roof, the railing with a gap in the middle, two steps down at each side.
    if (level < 2) for (const k of [-1, 1]) {
      const z = s * (E - 0.06);
      const t = near ? 0.05 : 0.07;
      bar(m, [k * (X - 0.09), top, z], [k * (X - 0.09), eave + 0.03, z], t, c.trim(0.9), { up: [0, 0, 1] });
      if (near) {
        bar(m, [k * 0.36, top, z], [k * 0.36, top + 0.96, z], 0.042, c.iron(1), { up: [0, 0, 1] });
        for (const y of [top + 0.32, top + 0.62, top + 0.95]) bar(m, [k * 0.36, y, z], [k * (X - 0.09), y, z], y > top + 0.9 ? 0.06 : 0.03, y > top + 0.9 ? c.brass(1) : c.iron(1));
        for (const y of [0.3, 0.62]) box(m, ...lohi([k * 1.08, y, s * (B + 0.08)], [k * 1.42, y + 0.045, s * (E - 0.14)]), c.iron(0.95));
        for (const q of [B + 0.09, E - 0.17]) box(m, ...lohi([k * 1.1, 0.31, s * q], [k * 1.13, top - 0.1, s * (q + 0.02)]), c.iron(0.75), ['py']);
      } else box(m, ...lohi([k * 0.36, top + 0.3, s * (E - 0.08)], [k * (X - 0.09), top + 0.96, s * (E - 0.05)]), c.iron(0.9), ['ny']);
    }
  }
  if (near) brakeWheel(m, c, level, [0.72, top - 0.05, -E - 0.02], top + 1.12);

  // The roof: a low arch out over the platforms, the clerestory along its middle with a row of small panes.
  const [rz, cz, cx, cy] = [D - 0.16, B + 0.12, 0.66, h - 0.2];
  const arch = (half, y, rise, k) => Array.from({ length: k + 1 }, (_, i) => { const t = (i / k) * 2 - 1; return [half * t, y + rise * Math.cos((t * Math.PI) / 2) ** 0.75]; });
  const sheetOver = (over, z, thick, col, edge) => {
    for (let i = 0; i + 1 < over.length; i++) {
      const [a, b] = [over[i], over[i + 1]];
      const q = [-(b[1] - a[1]), b[0] - a[0], 0];
      quadN(m, [a[0], a[1], -z], [b[0], b[1], -z], [b[0], b[1], z], [a[0], a[1], z], q, col);
      if (level < 2) quadN(m, [a[0], a[1] - thick, -z], [b[0], b[1] - thick, -z], [b[0], b[1] - thick, z], [a[0], a[1] - thick, z], [-q[0], -q[1], 0], c.iron(0.5));
      for (const s of [-1, 1]) quadN(m, [a[0], a[1] - thick, s * z], [b[0], b[1] - thick, s * z], [b[0], b[1], s * z], [a[0], a[1], s * z], [0, 0, s], edge);
    }
    for (const s of [-1, 1]) { const a = over[s > 0 ? over.length - 1 : 0]; quadN(m, [a[0], a[1], -z], [a[0], a[1], z], [a[0], a[1] - thick, z], [a[0], a[1] - thick, -z], [s, 0, 0], edge); }
  };
  const roof = arch(W, eave + 0.06, 0.44, [8, 4, 2][level]);
  sheetOver(roof, rz, 0.07, c.roof(1), c.trim(0.9));
  // (The body's end walls go up to the roof's underside.)
  const under = (x) => { let y = eave; for (let i = 0; i + 1 < roof.length; i++) if (x >= roof[i][0] - 1e-6 && x <= roof[i + 1][0] + 1e-6) y = roof[i][1] - 0.07 + ((roof[i + 1][1] - roof[i][1]) * (x - roof[i][0])) / (roof[i + 1][0] - roof[i][0]); return Math.max(eave, y); };
  const xs = [-X, ...roof.map((q) => q[0]).filter((x) => Math.abs(x) < X - 0.01), X];
  for (let i = 0; i + 1 < xs.length; i++) for (const s of [-1, 1]) quadN(m, [xs[i], eave, s * B], [xs[i + 1], eave, s * B], [xs[i + 1], under(xs[i + 1]), s * B], [xs[i], under(xs[i]), s * B], [0, 0, s], wall(0.95));
  const over = arch(cx + 0.13, cy, 0.2, [6, 3, 1][level]).map(([x, y]) => [x, level === 2 ? h : y]);
  box(m, [-cx, eave + 0.3, -cz], [cx, level === 2 ? h - 0.045 : cy, cz], wall(1), ['py', 'ny']);
  // (Its ends go up to its roof too.)
  if (level < 2) for (let i = 0; i + 1 < over.length; i++) for (const s of [-1, 1]) {
    const [a, b] = [over[i], over[i + 1]].map(([x, y]) => [Math.max(-cx, Math.min(cx, x)), y - 0.045]);
    const [ya, yb] = [i ? a[1] : cy, i + 2 < over.length ? b[1] : cy];
    if (ya > cy + 1e-3 || yb > cy + 1e-3) quadN(m, [a[0], cy, s * cz], [b[0], cy, s * cz], [b[0], Math.max(cy + 1e-3, yb), s * cz], [a[0], Math.max(cy + 1e-3, ya), s * cz], [0, 0, s], wall(0.95));
  }
  for (const s of [-1, 1]) {
    if (near) { for (let i = 0; i < 7; i++) { const z = -cz + 0.12 + ((2 * cz - 0.24) * (i + 0.5)) / 7; const half = (2 * cz - 0.24) / 14 - 0.05; quadN(m, [s * (cx + 0.006), cy - 0.24, z - half], [s * (cx + 0.006), cy - 0.24, z + half], [s * (cx + 0.006), cy - 0.05, z + half], [s * (cx + 0.006), cy - 0.05, z - half], [s, 0, 0], scale3(pane, 1.2)); } }
    else if (level === 1) quadN(m, [s * (cx + 0.01), cy - 0.24, -cz + 0.12], [s * (cx + 0.01), cy - 0.24, cz - 0.12], [s * (cx + 0.01), cy - 0.05, cz - 0.12], [s * (cx + 0.01), cy - 0.05, -cz + 0.12], [s, 0, 0], scale3(pane, 1.1));
  }
  sheetOver(over, cz + 0.13, 0.045, c.roof(1.05), c.trim(0.9));
  if (near) turned(m, 'y', [1.02, 0, 1.5], [[0.07, eave + 0.3], [0.07, eave + 0.72], [0.12, eave + 0.72], [0.12, eave + 0.76], [0.02, eave + 0.86], [0, eave + 0.86]], 9, c.iron(0.95));
  return Object.assign(fill(apart(turnRound(m), layerStep(size, level)), size), { boxes: g.boxes });
}

/**
 * What a wagon is heaped with, up to `h`: a net of points over the opening `hx` by `hz` (half its size), higher in the
 * middle, every face with a tone of its own; near, a few lumps on it.
 */
export function heap(m, r, seed, { hx, hz, rim, h, net: [nx, nz], stuff, near, lumps, lid = 0 }) {
  const n1 = noise3(seed + 7);
  const peak = h - rim;
  const P = Array.from({ length: nz + 1 }, (_, j) => Array.from({ length: nx + 1 }, (_, i) => {
    const [u, v] = [(i / nx) * 2 - 1, (j / nz) * 2 - 1];
    const edge = i === 0 || j === 0 || i === nx || j === nz;
    const [x, z] = [u * hx + (edge || !near ? 0 : r.jitter(0.1)), v * hz + (edge || !near ? 0 : r.jitter(0.12))];
    const humps = 0.74 + 0.2 * Math.cos(z * 2.1 + 0.6) + 0.16 * n1(x * 1.3, 0, z * 1.3);
    return [x, edge ? rim - 0.05 : rim - 0.02 + peak * humps * (1 - Math.abs(u) ** 2.2) ** 0.8 * (1 - Math.abs(v) ** 4) ** 0.8 + (near ? r.jitter(0.06) : 0), z];
  }));
  const [lo, hi] = [rim - 0.05, Math.max(...P.flat().map((p) => p[1]))];
  for (const p of P.flat()) if (p[1] > lo) p[1] = lo + ((p[1] - lo) * (h - lo)) / (hi - lo);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const [a, b, e, f] = [P[j][i], P[j][i + 1], P[j + 1][i + 1], P[j + 1][i]];
    for (const t of (i + j) % 2 ? [[a, b, e], [a, e, f]] : [[a, b, f], [b, e, f]]) triN(m, ...t, [0, 1, 0], scale3(stuff, near ? r.range(0.62, 1.3) : 0.94));
  }
  // A plain lid under the lumps: the sun's shadow map pulls their faces apart, and light would come through (leaks.mjs).
  if (near) { const [lx, lz, y] = [hx + lid, hz + lid, rim - 0.075]; quadN(m, [-lx, y, -lz], [lx, y, -lz], [lx, y, lz], [-lx, y, lz], [0, 1, 0], scale3(stuff, 0.5)); }
  if (near) for (let i = 0; i < lumps; i++) {
    const [j, k] = [r.int(1, nz - 1), r.int(1, nx - 1)];
    const [x, y, z] = P[j][k];
    const s = r.range(0.09, 0.2);
    const q = [[1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1]].map((v) => [x + v[0] * s * r.range(0.7, 1.2), y - s * 0.25, z + v[2] * s * r.range(0.7, 1.2)]);
    const t = [x + r.jitter(s * 0.4), Math.min(h, y + s * 0.8), z + r.jitter(s * 0.4)];
    for (let e = 0; e < 4; e++) { const [a, b] = [q[e], q[(e + 1) % 4]]; triN(m, a, b, t, [(a[0] + b[0]) / 2 - x, 0.3, (a[2] + b[2]) / 2 - z], scale3(stuff, r.range(0.75, 1.5))); }
  }
}

/**
 * A hopper wagon: a tub of planks that opens upward, iron straps round it. `g`: `deck` the frame's top, `rim` the top of
 * its sides, `load` 'none' | 'ore' | 'logs' (what stands out over the rim up to the size's height), `boxes`.
 */
export function hopperwagonMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const r = rng(seed);
  const m = new Mesh();
  const c = paints(seed, look);
  c.wheel = c.iron;
  const near = level === 0;
  const [W, D] = [w / 2, d / 2];
  const [top, E] = [g.deck, D - 0.28];
  underframe(m, c, level, { X: 1.24, E, top });
  trucks(m, c, level);
  couplers(m, c, level, { E, D });
  if (level < 2) brakeWheel(m, c, level, [0.95, top - 0.2, -E - 0.06], top + 0.95);
  if (level < 2) box(m, [-1.24, top - 0.06, -E], [1.24, top, E], c.sill(0.8), ['ny']);
  else quadN(m, [-1.24, top - 0.07, -E], [1.24, top - 0.07, -E], [1.24, top - 0.07, E], [-1.24, top - 0.07, E], [0, 1, 0], c.sill(0.8));

  // The tub: half its width and length at a height, from the frame to the rim.
  const [low, high] = [[1.13, E - 0.5], [W - 0.06, E - 0.05]];
  const half = (y) => { const t = (y - top) / (g.rim - top); return [low[0] + (high[0] - low[0]) * t, low[1] + (high[1] - low[1]) * t]; };
  const T = 0.07;
  const n = [6, 1, 1][level];
  const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const slope = [(high[0] - low[0]) / (g.rim - top), (high[1] - low[1]) / (g.rim - top)];
  /** A stretch of one side between two heights, `inn` further in: its four corners. */
  const strip = ([sx, sz], a, b, inn) => {
    const [p, q] = [half(a), half(b)].map(([x, z]) => [x - inn, z - inn]);
    return sx ? [[sx * p[0], a, -p[1]], [sx * p[0], a, p[1]], [sx * q[0], b, q[1]], [sx * q[0], b, -q[1]]] : [[-p[0], a, sz * p[1]], [p[0], a, sz * p[1]], [q[0], b, sz * q[1]], [-q[0], b, sz * q[1]]];
  };
  for (const f of sides) {
    const out = f[0] ? [f[0], -slope[0], 0] : [0, -slope[1], f[1]];
    const inside = out.map((k) => -k);
    if (near) quadN(m, ...strip(f, top, g.rim - 0.02, 0.014), out, c.black);
    for (let i = 0; i < n; i++) along(m, f[0] ? [0, 0, 1] : [1, 0, 0], () => {
      const gap = near ? 0.011 : 0;
      const [a, b] = [top + ((g.rim - top) * i) / n + gap, top + ((g.rim - top) * (i + 1)) / n - gap];
      quadN(m, ...strip(f, a, b, near ? r.range(0, 0.006) : 0), out, near ? c.plank(r.range(0.05, 0.6)) : c.plank(0.32, 0.97));
      if (g.load === 'none' && level < 2) quadN(m, ...strip(f, near ? a - gap : a, near ? b + gap : b, T), inside, c.plank(near ? r.range(0.3, 0.85) : 0.55, 0.72));
    });
    if (g.load === 'logs' || (g.load === 'none' && level === 2)) quadN(m, ...strip(f, g.rim - 0.5, g.rim, T), inside, c.plank(0.7, 0.6)); // (What one sees of its inside beside the logs, and from afar.)
    // Straps from the frame to the rim.
    const straps = near ? (f[0] ? [-0.96, -0.5, 0, 0.5, 0.96] : [-0.94, 0, 0.94]) : level === 1 && f[0] ? [-0.96, 0, 0.96] : [];
    for (const k of straps) {
      const at = (y, o) => { const [x, z] = half(y); return f[0] ? [f[0] * (x + o), y, k * z] : [k * x, y, f[1] * (z + o)]; };
      const side = f[0] ? [0, 0, 0.06] : [0.06, 0, 0];
      const q = (y, o, s) => at(y, o).map((v, i) => v + side[i] * s);
      const [y0, y1] = [top - 0.02, g.rim - 0.01];
      quadN(m, q(y0, 0.03, -1), q(y0, 0.03, 1), q(y1, 0.03, 1), q(y1, 0.03, -1), out, c.iron(1));
      if (near) for (const s of [-1, 1]) quadN(m, q(y0, 0.03, s), q(y1, 0.03, s), q(y1, -0.01, s), q(y0, -0.01, s), side.map((v) => v * s), c.iron(0.8));
    }
  }
  // The rim: an iron rail all round.
  const [rx, rzz] = [W, high[1] + 0.05];
  const [ix, iz] = [high[0] - T - 0.03, high[1] - T - 0.03];
  const [ry0, ry1] = [g.rim - 0.06, g.rim + 0.03];
  for (const s of [-1, 1]) {
    box(m, ...lohi([s * ix, ry0, -rzz], [s * rx, ry1, rzz]), c.iron(1.05), level === 2 ? ['ny'] : []);
    box(m, ...lohi([-ix, ry0, s * iz], [ix, ry1, s * rzz]), c.iron(1.05), level === 2 ? ['ny', 'px', 'nx'] : ['px', 'nx']);
  }
  const floor = g.load === 'none' ? (level === 2 ? g.rim - 0.5 : top + 0.08) : g.rim - 0.42;
  { const [x, z] = half(floor).map((k) => k - (near ? 0 : T)); if (g.load !== 'ore') quadN(m, [-x, floor, -z], [x, floor, -z], [x, floor, z], [-x, floor, z], [0, 1, 0], g.load === 'none' ? c.plank(0.8, level === 2 ? 0.45 : 0.6) : c.black); }

  if (g.load === 'ore') {
    heap(m, r, seed, { hx: high[0] - T - 0.005, hz: high[1] - T - 0.005, rim: g.rim, h, net: [[7, 14], [4, 7], [2, 3]][level], stuff: hex(look.load ?? '#5b4636'), near, lumps: 20 });
  }
  if (g.load === 'logs') {
    // Two rows of logs, their bark round, their cut ends pale.
    const R = 0.345;
    const seg = [11, 7, 5][level];
    const bark = hex(look.bark ?? '#4b382a');
    const cut = hex(look.cut ?? '#b08a5a');
    const n1 = noise3(seed + 11);
    const row = (y, xs2) => xs2.forEach((x) => {
      const rad = near ? R * r.range(0.9, 1) : R * (0.97 - 0.03 * Math.abs(x));
      const cutAt = () => high[1] - 0.16 - (near ? r.range(0, 0.22) : 0.1 + 0.03 * Math.abs(x) + (y < h - R ? 0.05 : 0));
      const [z0, z1] = [-cutAt(), cutAt()];
      const o = [x, y, 0];
      const skin = (p) => scale3(bark, 0.75 + 0.5 * clamp01(0.5 + n1(p[0] * 6, p[1] * 6, p[2] * 1.3)));
      const rows = near ? [[0, z0], [rad, z0], [rad * r.range(0.96, 1.02), z0 * 0.4], [rad * r.range(0.95, 1), z1 * 0.5], [rad * 0.94, z1], [0, z1]] : [[0, z0], [rad, z0], [rad * 0.95, z1], [0, z1]];
      const last = rows.length - 2;
      turned(m, 'z', o, rows, seg, (p, nn, i) => (i === 0 || i === last ? scale3(cut, 0.8 + 0.3 * clamp01(0.5 + n1(p[0] * 9, p[1] * 9, 0))) : skin(p)), { phase: Math.PI / 2 });
    });
    const up = h - R;
    row(up, [-0.35, 0.35]);
    if (level < 2) row(up - R * 1.68, [-1.04, -0.35, 0.35, 1.04]);
    else quadN(m, [-1.3, up - R * 0.9, -high[1] + 0.3], [1.3, up - R * 0.9, -high[1] + 0.3], [1.3, up - R * 0.9, high[1] - 0.3], [-1.3, up - R * 0.9, high[1] - 0.3], [0, 1, 0], scale3(bark, 0.9));
    if (near) for (const z of [-1.7, 1.6]) tube(m, [[-high[0] + 0.05, g.rim, z], [-1.02, up - R * 0.35, z], [-0.5, h - 0.02, z], [0.5, h - 0.02, z], [1.02, up - R * 0.35, z], [high[0] - 0.05, g.rim, z]], 0.018, 4, c.steel(0.7), { flat: true });
  }
  return Object.assign(fill(apart(turnRound(m), layerStep(size, level)), size), { boxes: g.boxes });
}

/**
 * A straight piece of track that joins its like end to end. `size` [over the sleepers, to the rails' top, long]; `g`:
 * `gauge` how far each rail's middle stands from the track's, `ties` how many sleepers (0: bare rails), `rail` its height. `hewn`: sleepers with worn edges,
 * rails rounded at the head and joined by bolted bars, no wood's grain on the steel (`plain`: that alone); `clips`: bolted clips hold the rails, not spikes.
 */
export function trackMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const r = rng(seed);
  const m = new Mesh();
  const c = paints(seed, look);
  const near = level === 0;
  const steel = g.hewn || g.plain ? (draw) => bare(m, draw) : (draw) => draw();
  const [W, D] = [w / 2, d / 2];
  const bed = h - g.rail;
  const lift = 1.35; // (What lies on the ground is shaded by it; this gives back what the shade takes from a whole thing that low.)
  const n = level === 2 ? Math.ceil(g.ties / 2) : g.ties;
  for (let i = 0; i < n; i++) along(m, [1, 0, 0], () => {
    const z = -D + (d * (i + 0.5)) / n;
    const t = (g.tie ?? 0.24) * (level === 2 ? 0.95 : 0.5);
    const [e0, e1, skew] = near && i ? [r.range(0, 0.05), r.range(0, 0.05), r.jitter(0.012)] : [0, 0, 0];
    const y = bed - (near ? r.range(0, 0.008) : 0);
    const wood = c.plank(near ? r.range(0.15, 0.9) : 0.5, lift);
    if (near && g.hewn) { // Its upper edges worn round, its ends sawn.
      const e = 0.02;
      const prof = [[-t, 0], [-t, y - e], [-t + e * 1.2, y], [t - e * 1.2, y], [t, y - e], [t, 0]].map(([a, b]) => [z + a + skew, b]);
      for (let k = 0; k < 5; k++) { const [p, q] = [prof[k], prof[k + 1]]; quadN(m, [-W + e0, p[1], p[0]], [W - e1, p[1], p[0]], [W - e1, q[1], q[0]], [-W + e0, q[1], q[0]], [0, q[0] - p[0], p[1] - q[1]], k % 2 ? (a, b) => scale3(wood(a, b), 1.1) : wood); }
      for (const [x, s] of [[-W + e0, -1], [W - e1, 1]]) sheet(m, prof.map(([a, b]) => [x, b, a]), [s, 0, 0], (a, b) => scale3(wood(a, b), 0.8));
    } else box(m, [-W + e0, 0, z - t + skew], [W - e1, y, z + t + skew], wood, level === 2 ? ['ny', 'px', 'nx'] : ['ny']);
    if (near) steel(() => { for (const s of [-1, 1]) { // A plate under each rail, a spike at each side of it.
      const x = s * g.gauge;
      box(m, [x - g.head * 1.5, bed - 0.01, z - t * 0.62], [x + g.head * 1.5, bed + 0.012, z + t * 0.62], c.iron(1.2), ['ny']);
      if (g.clips) for (const q of [-1, 1]) { // A clip over the foot, a nut on it.
        const [a, b] = [x + q * g.head * 0.72, x + q * g.head * 1.42];
        quadN(m, [a, bed + 0.034, z - 0.03], [a, bed + 0.034, z + 0.03], [b, bed + 0.013, z + 0.03], [b, bed + 0.013, z - 0.03], [q * 0.3, 1, 0], c.iron(1.05));
        box(m, [x + q * g.head * 1.1 - 0.012, bed + 0.018, z - 0.012], [x + q * g.head * 1.1 + 0.012, bed + 0.04, z + 0.012], c.steel(0.8), ['ny']);
      }
      else for (const q of [-1, 1]) box(m, [x + q * g.head * 1.12 - 0.014, bed + 0.01, z + q * t * 0.3 - 0.014], [x + q * g.head * 1.12 + 0.014, bed + 0.034, z + q * t * 0.3 + 0.014], c.iron(1), ['ny']);
    } });
  });
  // The rails: foot, web and head, the head worn bright on top.
  const b = g.head;
  // (Polished by the wheels, whatever rust lies beside it: the bright line one sees a track by.)
  const polished = scale3(mix3(hex(look.steel), hex(look.iron), 0.15), 1.25);
  const outline = near && g.hewn ? [[-b, bed], [-b, bed + g.rail * 0.1], [-b * 0.2, bed + g.rail * 0.26], [-b * 0.2, bed + g.rail * 0.64], [-b / 2, bed + g.rail * 0.74], [-b / 2, h - 0.012], [-b * 0.3, h], [b * 0.3, h], [b / 2, h - 0.012], [b / 2, bed + g.rail * 0.74], [b * 0.2, bed + g.rail * 0.64], [b * 0.2, bed + g.rail * 0.26], [b, bed + g.rail * 0.1], [b, bed]] : near ? [[-b, bed], [-b, bed + g.rail * 0.14], [-b * 0.22, bed + g.rail * 0.3], [-b * 0.22, bed + g.rail * 0.66], [-b / 2, bed + g.rail * 0.74], [-b / 2, h], [b / 2, h], [b / 2, bed + g.rail * 0.74], [b * 0.22, bed + g.rail * 0.66], [b * 0.22, bed + g.rail * 0.3], [b, bed + g.rail * 0.14], [b, bed]] : level === 2 && !g.ties ? [[-b * 0.6, bed], [0, h], [b * 0.6, bed]] : [[-b * 0.6, bed], [-b / 2, h], [b / 2, h], [b * 0.6, bed]];
  steel(() => { for (const s of [-1, 1]) {
    const x = s * g.gauge;
    for (let i = 0; i + 1 < outline.length; i++) {
      const [p, q] = [outline[i], outline[i + 1]];
      const flat = p[1] === h && q[1] === h;
      quadN(m, [x + p[0], p[1], -D], [x + q[0], q[1], -D], [x + q[0], q[1], D], [x + p[0], p[1], D], [-(q[1] - p[1]), q[0] - p[0], 0], flat ? polished : outline.length === 3 ? c.steel(lift * 0.8) : c.iron(lift * (p[0] < 0 ? 1 : 0.95)));
    }
    if (near) for (const e of [-1, 1]) { // Its cut ends: foot, web, head.
      const at = ([u, v]) => [x + u, v, e * D];
      const [o, k] = [outline, outline.length - 1];
      for (const [i, j] of [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], ...(g.hewn ? [[5, 6]] : [])]) quadN(m, at(o[i]), at(o[k - i]), at(o[k - j]), at(o[j]), [0, 0, e], c.iron(lift));
    }
    if (near && g.hewn) for (const e of [-1, 1]) { // Half of the bar that joins it to the next, outside its web, two bolts through.
      const [xo, xi, y0, y1, za, zb] = [x + s * b * 0.42, x + s * b * 0.2, bed + g.rail * 0.3, bed + g.rail * 0.66, e * (D - 0.17), e * D];
      quadN(m, [xo, y0, za], [xo, y0, zb], [xo, y1, zb], [xo, y1, za], [s, 0, 0], c.iron(lift * 1.25));
      quadN(m, [xi, y1 + 0.008, za], [xi, y1 + 0.008, zb], [xo, y1, zb], [xo, y1, za], [0, 1, 0], c.iron(lift * 1.3));
      quadN(m, [xi, y0, za], [xo, y0, za], [xo, y1, za], [xi, y1, za], [0, 0, -e], c.iron(lift));
      for (const k of [0.05, 0.12]) { const [yb, zc] = [(y0 + y1) / 2, e * (D - k)]; quadN(m, [xo + s * 0.0015, yb - 0.011, zc - 0.011], [xo + s * 0.0015, yb - 0.011, zc + 0.011], [xo + s * 0.0015, yb + 0.011, zc + 0.011], [xo + s * 0.0015, yb + 0.011, zc - 0.011], [s, 0, 0], c.steel(0.75)); }
    }
  } });
  return Object.assign(fill(apart(turnRound(m), layerStep(size, level)), size), g.boxes ? { boxes: g.boxes } : {});
}
