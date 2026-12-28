// A churchyard's old stones (family file content/kitprops/monument.json): headstones side by side (kit-prop kind
// `gravestones`), the graves of one family in a row as one piece, because a churchyard of forty stones would be forty
// props; and the obelisk of a grander grave (kind `obelisk`).
//
// Game space, metres: the stones stand along x, their faces +z, on y = 0. Each headstone is a low base and a slab with a
// bevelled edge in one of the outlines below. Weathering is vertex colour, the same on all of them: darker at the foot,
// streaks and lichen in patches, paler along the top. What is cut in them is plain lines: no words, no names, no school mark.

import { noise3 } from '../env/noise.mjs';
import { rng } from '../env/rng.mjs';
import { Mesh, clamp01, hex, mix3, quadN, scale3, triN } from './geom.mjs';

/** An arch's right half from its spring to its crown: `n` steps, `rise` high over half the width `w`; rise > w: pointed. */
function arch(w, y, rise, n) {
  if (rise <= w) return Array.from({ length: n }, (_, k) => [w * Math.cos(((k + 1) / n) * (Math.PI / 2)), y + rise * Math.sin(((k + 1) / n) * (Math.PI / 2))]);
  const R = (rise * rise + w * w) / (2 * w);
  const end = Math.atan2(rise, R - w);
  return Array.from({ length: n }, (_, k) => [w - R + R * Math.cos(((k + 1) / n) * end), y + R * Math.sin(((k + 1) / n) * end)]);
}

/** A slab's outline, its right half from the foot up: [half width, height]. `w`: half its width, `h`: its height, `n`: the steps of a curve. */
const OUTLINES = {
  round: (w, h, n) => [[w, 0], [w, h - w * 0.86], ...arch(w, h - w * 0.86, w * 0.86, n)],
  pointed: (w, h, n) => [[w, 0], [w, h - w * 1.3], ...arch(w, h - w * 1.3, w * 1.3, n)],
  shoulder: (w, h, n) => [[w, 0], [w, h - w * 0.8], [w * 0.7, h - w * 0.8], [w * 0.7, h - w * 0.66], ...arch(w * 0.7, h - w * 0.66, w * 0.66, n)],
  gable: (w, h) => [[w, 0], [w, h - w * 0.55], [0, h]],
  // The slab under a cross (the cross itself: `crossOn`).
  cross: (w, h) => [[w, 0], [w, h * 0.5], [w * 0.36, h * 0.6], [0, h * 0.6]],
};

/** Points added on the long straight edge at the foot, so that its weathering has corners to sit on. */
const divided = (line, rows) => [...Array.from({ length: rows }, (_, k) => [line[0][0], (line[1][1] * k) / rows]), ...line.slice(1)];

/** The outline drawn in by `c`, square to itself: where a bevelled edge meets the face. */
function inset(line, c) {
  return line.map((p, i) => {
    const a = line[i - 1] ?? [p[0], p[1] - 1];
    const b = line[i + 1] ?? [-1, p[1]];
    const n = [0, 0];
    for (const [u, v] of [[a, p], [p, b]]) {
      const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1;
      n[0] += (v[1] - u[1]) / l;
      n[1] += (u[0] - v[0]) / l;
    }
    const l = Math.hypot(n[0], n[1]) || 1;
    return [Math.max(0, p[0] - (c * n[0]) / l), i === 0 ? p[1] : p[1] - (c * n[1]) / l];
  });
}

/** An old stone's colour at a point: (its tone, a number that makes it another stone than the next) => (point, normal) => colour. */
function weathering(seed, look, level) {
  const soft = noise3(seed);
  const spots = noise3(seed + 1);
  const lichen = hex(look.lichen ?? '#8b8f6e');
  return (tone, at) => (p, n) => {
    const y = clamp01(p[1] / 0.4);
    let c = scale3(tone, (0.7 + 0.3 * y) * (1 + 0.2 * soft(p[0] * 3.1 + at, p[1] * 2.3, p[2] * 5)) * (n[1] > 0.35 ? 1.12 : 1));
    if (level < 2) c = scale3(c, 1 - 0.16 * clamp01(soft(p[0] * 13, p[1] * 1.1 + at, p[2] * 2) * 2) * y);
    return mix3(c, lichen, (look.patches ?? 0.5) * clamp01((spots(p[0] * 4.7, p[1] * 4.1 + at, p[2] * 6) - 0.08) * 2.4));
  };
}

/**
 * Headstones in a row. Settings `g`: `stones` ([{ x, w, h }]: a stone's middle, its slab's width and its height over the
 * ground), `base` ([height, how far it reaches past the slab]), `thick` (the slab's thickness). `look`: `tones` (one per
 * stone, or fewer: they repeat), `shapes` (OUTLINES, one per stone), `lean` (degrees to the side, one per stone), `tip`
 * (degrees back), `lichen` (its colour), `patches` (how much of it, 0 to 1). Collides as three boxes a stone: base, slab
 * and the slab's narrower top. The same boxes whatever the look: a map's shots don't change with it.
 */
export function gravestonesMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const D = size[2] / 2;
  const [bh, out] = g.base;
  const t = g.thick / 2;
  const r = rng(seed);
  const old = weathering(seed, look, level);
  // (Three centimetres more for the stones that lean, whichever way a look leans them.)
  const lean = 0.03;
  if (level === 0) m.boxes = g.stones.flatMap(({ x, w, h }) => [[x - w / 2 - out, 0, -D, x + w / 2 + out, bh, D], [x - w / 2 - lean, bh, -t - lean, x + w / 2 + lean, bh + (h - bh) * 0.62, t + lean], [x - w * 0.42 - lean, bh + (h - bh) * 0.62, -t - lean, x + w * 0.42 + lean, h, t + lean]]);
  g.stones.forEach(({ x, w, h }, i) => {
    const shape = look.shapes[i % look.shapes.length];
    const weather = old(hex(look.tones[i % look.tones.length]), r.range(0, 40));
    // The base.
    const [bx, c] = [w / 2 + out, level === 0 ? 0.025 : 0];
    const ring = (y, k) => [[x - bx + k, y, D - k], [x + bx - k, y, D - k], [x + bx - k, y, -D + k], [x - bx + k, y, -D + k]];
    const rows = level === 0 ? [ring(0, 0), ring(bh - c, 0), ring(bh, c)] : [ring(0, 0), ring(bh, 0)];
    for (let k = 0; k + 1 < rows.length; k++) for (let s = 0; s < 4; s++) quadN(m, rows[k][s], rows[k][(s + 1) % 4], rows[k + 1][(s + 1) % 4], rows[k + 1][s], [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]][s], weather);
    const top = rows[rows.length - 1];
    quadN(m, top[0], top[1], top[2], top[3], [0, 1, 0], weather);
    // The slab, leaning a little: it turns about its foot in the middle of the base.
    const side = ((look.lean?.[i] ?? 0) * Math.PI) / 180;
    const back = ((look.tip?.[i] ?? 0) * Math.PI) / 180;
    const P = (u, y, z) => {
      const [u1, y1] = [u * Math.cos(side) + y * Math.sin(side), y * Math.cos(side) - u * Math.sin(side)];
      return [x + u1, bh + y1 * Math.cos(back) + z * Math.sin(back), z * Math.cos(back) - y1 * Math.sin(back)];
    };
    const line = divided(OUTLINES[shape](w / 2, h - bh, [9, 4, 2][level]), [4, 2, 1][level]);
    const e = level === 0 ? 0.018 : 0;
    const face = e ? inset(line, e) : line;
    const cols = [4, 2, 1][level];
    for (const f of [1, -1]) {
      const n = P(0, 0, f).map((v, k) => v - P(0, 0, 0)[k]);
      for (let k = 0; k + 1 < face.length; k++) {
        const [[a, ya], [b, yb]] = [face[k], face[k + 1]];
        if (yb - ya < 1e-6) continue;
        for (let q = 0; q < cols; q++) {
          const [s0, s1] = [(2 * q) / cols - 1, (2 * (q + 1)) / cols - 1];
          // At a crown the two upper corners are one: a triangle (a quad would have no direction, and be drawn black).
          if (b < 1e-6) triN(m, P(a * s0, ya, f * t), P(a * s1, ya, f * t), P(0, yb, f * t), n, weather);
          else quadN(m, P(a * s0, ya, f * t), P(a * s1, ya, f * t), P(b * s1, yb, f * t), P(b * s0, yb, f * t), n, weather);
        }
      }
      if (e) for (const s of [1, -1]) for (let k = 0; k + 1 < line.length; k++) quadN(m, P(s * line[k][0], line[k][1], f * (t - e)), P(s * line[k + 1][0], line[k + 1][1], f * (t - e)), P(s * face[k + 1][0], face[k + 1][1], f * t), P(s * face[k][0], face[k][1], f * t), [s * (line[k + 1][1] - line[k][1]), line[k][0] - line[k + 1][0], f * 0.05], weather);
    }
    for (const s of [1, -1]) for (let k = 0; k + 1 < line.length; k++) quadN(m, P(s * line[k][0], line[k][1], t - e), P(s * line[k][0], line[k][1], e - t), P(s * line[k + 1][0], line[k + 1][1], e - t), P(s * line[k + 1][0], line[k + 1][1], t - e), [s * (line[k + 1][1] - line[k][1]), line[k][0] - line[k + 1][0], 0], weather);
    if (shape === 'cross') crossOn(m, P, h - bh, w / 2, t * 0.72, weather);
    // Plain cut lines, and over them a small cross or a rosette (the nearest level only).
    if (level > 0) return;
    const cut = (p) => scale3(weather(p, [0, 0, 1]), 0.52);
    const mark = (u0, y0, u1, y1) => quadN(m, P(u0, y0, t + 0.002), P(u1, y0, t + 0.002), P(u1, y1, t + 0.002), P(u0, y1, t + 0.002), P(0, 0, 1).map((v, k) => v - P(0, 0, 0)[k]), cut);
    const H = shape === 'cross' ? (h - bh) * 0.5 : h - bh;
    for (let k = 0; k < 4; k++) {
      const half = w * r.range(0.2, 0.34);
      mark(-half, H * 0.62 - k * 0.075 - 0.007, half, H * 0.62 - k * 0.075 + 0.007);
    }
    if (shape === 'cross') return;
    mark(-0.008, H * 0.7, 0.008, H * 0.7 + 0.13);
    for (const f of [-1, 1]) mark(...[f * 0.045, f * 0.008].sort((p, q) => p - q).flatMap((u, k) => [u, H * 0.7 + (k ? 0.096 : 0.08)]));
  });
  return m;
}

/** The cross over a cross stone's slab: a shaft and its arms, `d` half thick, up to the stone's height `h`. */
function crossOn(m, P, h, w, d, colour) {
  const [s, a] = [w * 0.3, w * 0.74];
  const [y0, y1, y2] = [h * 0.58, h - 0.235, h - 0.105];
  const block = (u0, v0, u1, v1, skip = []) => {
    const Q = (u, v, z) => P(u, v, z * d);
    const F = { pz: [[u0, v0, 1], [u1, v0, 1], [u1, v1, 1], [u0, v1, 1], [0, 0, 1]], nz: [[u0, v0, -1], [u1, v0, -1], [u1, v1, -1], [u0, v1, -1], [0, 0, -1]], px: [[u1, v0, 1], [u1, v0, -1], [u1, v1, -1], [u1, v1, 1], [1, 0, 0]], nx: [[u0, v0, 1], [u0, v0, -1], [u0, v1, -1], [u0, v1, 1], [-1, 0, 0]], py: [[u0, v1, 1], [u1, v1, 1], [u1, v1, -1], [u0, v1, -1], [0, 1, 0]], ny: [[u0, v0, 1], [u1, v0, 1], [u1, v0, -1], [u0, v0, -1], [0, -1, 0]] };
    for (const [k, [p, q, r, o, n]] of Object.entries(F)) if (!skip.includes(k)) quadN(m, Q(...p), Q(...q), Q(...r), Q(...o), n, colour);
  };
  block(-s, y0, s, y1, ['py', 'ny']);
  block(-s, y1, s, y2, ['py', 'ny', 'px', 'nx']);
  block(-s, y2, s, h, ['ny']);
  block(-a, y1, -s, y2, ['px']);
  block(s, y1, a, y2, ['nx']);
}

/**
 * An obelisk on a grave: two steps, a square block with plain cut lines on its front and back, a moulded cap, a tapering
 * shaft and its pointed tip. Settings `g`: `steps` ([[half its width, its top], …]), `block` ([half its width, its top]),
 * `cap` ([half its width, its top]), `shaft` ([half its width at the foot, under the tip, how high the tip begins]).
 * `look`: `tone`, `lean` (degrees to the side, everything over the steps), `lichen`, `patches`. Collides as one box a step,
 * the block, its cap, two boxes up the shaft and its tip.
 */
export function obeliskMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [[bw, bt], [cw, ct], [sw, tw, st]] = [g.block, g.cap, g.shaft];
  const foot = g.steps[g.steps.length - 1][1];
  const half = (y) => sw + ((tw - sw) * (y - ct)) / (st - ct);
  if (level === 0) {
    const box = (w, a, b) => [-w, a, -w, w, b, w];
    const mid = ct + (st - ct) * 0.5;
    // (Each as wide as the stone at its foot, and a little more the higher it stands: the most any look leans.)
    m.boxes = [...g.steps.map(([w, top], k) => box(w, k ? g.steps[k - 1][1] : 0, top)), box(bw + 0.015, foot, bt), box(cw + 0.018, bt, ct), box(half(ct) + 0.022, ct, mid), box(half(mid) + 0.032, mid, st), box(half(st) + 0.045, st, size[1])];
  }
  const colour = weathering(seed, look, level)(hex(look.tone), rng(seed).range(0, 40));
  const lean = ((look.lean ?? 0) * Math.PI) / 180;
  // Everything over the steps leans, about the middle of the top step.
  const L = ([x, y, z]) => [x * Math.cos(lean) + (y - foot) * Math.sin(lean), foot + (y - foot) * Math.cos(lean) - x * Math.sin(lean), z];
  const same = (p) => p;
  /** Four sides round the middle along a line of [half the width, height], `cols` pieces wide, `rows` high. */
  const round = (line, T, cols, rows) => {
    for (let k = 0; k + 1 < line.length; k++) {
      const [[a, ya], [b, yb]] = [line[k], line[k + 1]];
      const up = Math.abs(yb - ya) > 0.3 ? rows : 1;
      for (let s = 0; s < 4; s++) {
        const turn = ([u, y, w]) => [[u, y, w], [w, y, -u], [-u, y, -w], [-w, y, u]][s];
        const n = T(turn([0, foot + a - b, yb - ya])).map((v, i) => v - T([0, foot, 0])[i]);
        for (let j = 0; j < up; j++) {
          const [f0, f1] = [j / up, (j + 1) / up];
          const [w0, w1, y0, y1] = [a + (b - a) * f0, a + (b - a) * f1, ya + (yb - ya) * f0, ya + (yb - ya) * f1];
          for (let q = 0; q < cols; q++) {
            const [s0, s1] = [(2 * q) / cols - 1, (2 * (q + 1)) / cols - 1];
            const c = [[w0 * s0, y0, w0], [w0 * s1, y0, w0], [w1 * s1, y1, w1], [w1 * s0, y1, w1]].map((p) => T(turn(p)));
            // At the tip the two upper corners are one: a triangle.
            if (w1 < 1e-6) triN(m, c[0], c[1], c[2], n, colour);
            else quadN(m, ...c, n, colour);
          }
        }
      }
    }
  };
  const e = level === 0 ? 0.03 : 0;
  const cols = [3, 2, 1][level];
  // A step's top edge is worn round; the next stone stands on it, two centimetres deep.
  g.steps.forEach(([w, top], k) => {
    const below = k ? g.steps[k - 1][1] - 0.02 : 0;
    const next = (k + 1 < g.steps.length ? g.steps[k + 1][0] : bw) - 0.02;
    round([[w, below], ...(e ? [[w, top - e], [w - e, top]] : [[w, top]]), [next, top]], same, cols, 1);
  });
  // The block, its cap (a hollow under it, a slope over it) and the shaft with its tip.
  const lip = Math.min(0.07, (ct - bt) / 2);
  round([[bw, foot - 0.02], [bw, bt], [cw, bt + lip], [cw, ct - (level < 2 ? 0.03 : 0)], ...(level < 2 ? [[cw - 0.03, ct]] : []), [sw - 0.02, ct]], L, cols, [3, 2, 1][level]);
  round([[sw, ct - 0.02], [tw, st], [0, size[1]]], L, cols, [6, 3, 1][level]);
  if (level > 0) return m;
  // Plain cut lines on the block's front and back, a small cut cross on the shaft's front.
  const r = rng(seed + 7);
  const cut = (p) => scale3(colour(p, [0, 0, 1]), 0.52);
  const mark = (f, u0, y0, u1, y1, z) => quadN(m, ...[[u0, y0], [u1, y0], [u1, y1], [u0, y1]].map(([u, y]) => L([u, y, f * (z(y) + 0.002)])), [0, 0, f], cut);
  for (const f of [1, -1]) for (let k = 0; k < 5; k++) {
    const w = bw * r.range(0.45, 0.72);
    mark(f, -w, bt - 0.14 - k * 0.095, w, bt - 0.126 - k * 0.095, () => bw);
  }
  const at = ct + (st - ct) * 0.42;
  mark(1, -0.011, at, 0.011, at + 0.3, half);
  for (const s of [-1, 1]) mark(1, ...(s < 0 ? [-0.085, at + 0.185, -0.011, at + 0.207] : [0.011, at + 0.185, 0.085, at + 0.207]), half);
  return m;
}
