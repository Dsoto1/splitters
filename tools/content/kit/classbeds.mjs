// Class stones each in a setting of its own (family file content/kitprops/monument.json; the owner, 29 December 2026: the ten class stones stay and
// each gets a recognizable setting, its date readable from the walk): kit-prop kind `classbed`.
//
// Game space, metres: the ground's foot is y = 0, the stone (kit/classstones.mjs, as it is by itself) looks toward +z. A family collides the same
// whatever the look, so every setting is a low base no higher than LOW inside one rectangle: one walks over it. Benches, hedges and grass are the
// map's to place round it: with them in the piece, all ten had the same two benches and the same bed.

import { noise3 } from '../env/noise.mjs';
import { rng } from '../env/rng.mjs';
import { classStoneMesh } from './classstones.mjs';
import { Mesh, clamp01, hex, mix3, quadN, scale3, triN } from './geom.mjs';

/** The base's height, and where the stone stands on it: a little in it, near the front. */
const LOW = 0.06;
const STONE = [0, 0.05, 0.42];
const UP = [0, 1, 0];

/** `pts` ([x, z], round it either way) as a flat stone from y0 to y1, its top drawn in by `bevel`. */
function flag(m, pts, y0, y1, colour, bevel = 0) {
  const mid = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]);
  const top = pts.map(([x, z]) => {
    const l = Math.hypot(x - mid[0], z - mid[1]) || 1;
    return [mid[0] + ((x - mid[0]) * (l - bevel)) / l, mid[1] + ((z - mid[1]) * (l - bevel)) / l];
  });
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    const [a, b, c, d] = [pts[i], pts[j], top[j], top[i]];
    const out = [(a[0] + b[0]) / 2 - mid[0], bevel ? 0.05 : 0, (a[1] + b[1]) / 2 - mid[1]];
    if (y1 > y0) quadN(m, [a[0], y0, a[1]], [b[0], y0, b[1]], [c[0], y1, c[1]], [d[0], y1, d[1]], out, colour);
  }
  cover(m, top, y1, colour);
}
/** A flat top over a convex outline, in quads and a last triangle's worth. */
function cover(m, pts, y, colour) {
  const at = ([x, z]) => [x, y, z];
  for (let i = 1; i + 1 < pts.length; i += 2) {
    if (i + 2 < pts.length) quadN(m, at(pts[0]), at(pts[i]), at(pts[i + 1]), at(pts[i + 2]), UP, colour);
    else triN(m, at(pts[0]), at(pts[i]), at(pts[i + 1]), UP, colour);
  }
}
/** A round of `n` corners about [cx, cz]. */
const round = (cx, cz, rx, rz, n, from = 0, to = 2 * Math.PI) => Array.from({ length: to - from > 6.28 ? n : n + 1 }, (_, i) => {
  const a = from + ((to - from) * i) / n;
  return [cx + rx * Math.sin(a), cz + rz * Math.cos(a)];
});
/** Earth, mulch or gravel in an outline: a fan about its middle, cloudy. */
function fill(m, pts, y, tone, mid) {
  for (let i = 0; i < pts.length; i++) {
    const [a, b] = [pts[i], pts[(i + 1) % pts.length]];
    const half = [(a[0] + mid[0]) / 2, (a[1] + mid[1]) / 2];
    const other = [(b[0] + mid[0]) / 2, (b[1] + mid[1]) / 2];
    quadN(m, [a[0], y, a[1]], [b[0], y, b[1]], [other[0], y, other[1]], [half[0], y, half[1]], UP, tone);
    triN(m, [half[0], y, half[1]], [other[0], y, other[1]], [mid[0], y, mid[1]], UP, tone);
  }
}
/** Loose bits lying on it, `n` of them, inside the outline drawn in to `within` of its size. */
function bits(m, r, n, half, y, tones, long) {
  for (let i = 0; i < n; i++) {
    const [a, q, t, l] = [r.range(0, 2 * Math.PI), Math.sqrt(r.range(0.05, 0.8)), r.range(0, Math.PI), r.range(long * 0.6, long)];
    const [x, z] = [Math.sin(a) * q * half[0], Math.cos(a) * q * half[1]];
    const [ux, uz] = [Math.cos(t) * l, Math.sin(t) * l];
    quadN(m, [x - ux, y, z - uz], [x + uz * 0.5, y, z - ux * 0.5], [x + ux, y + 0.006, z + uz], [x - uz * 0.5, y, z + ux * 0.5], UP, tones[Math.floor(r.range(0, tones.length - 0.001))]);
  }
}
/** A ring of edging stones between two rounds, `gap` of each left as its joint. */
function kerb(m, outer, inner, y, colour, gap, bevel) {
  const n = outer.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    flag(m, [mix(outer[i], outer[j], gap), mix(outer[j], outer[i], gap), mix(inner[j], inner[i], gap), mix(inner[i], inner[j], gap)], 0, y, colour(i), bevel);
  }
}
/** An outline grown or shrunk about a middle. */
const grown = (pts, k, mid = [0, 0]) => pts.map(([x, z]) => [mid[0] + (x - mid[0]) * k, mid[1] + (z - mid[1]) * k]);

/** The ten settings. `o`: `edge`, `ground`, `second` colours; `tone(c, by)`: the colour a little lighter or darker, stone by stone. */
const SETTINGS = {
  /** Earth in a ring of field stones, no two alike. */
  fieldstones(m, o, r, level) {
    fill(m, round(0, 0, 1.12, 0.92, level ? 8 : 14), level ? 0.018 : 0.03, o.cloudy(o.ground), [0, 0]);
    const n = level ? 9 : 17;
    for (let i = 0; i < n; i++) {
      const a = ((i + r.range(-0.18, 0.18)) * 2 * Math.PI) / n;
      const [x, z] = [Math.sin(a) * 1.13, Math.cos(a) * 0.94];
      const [w, d] = [r.range(0.17, 0.24) * (level ? 1.5 : 1), r.range(0.11, 0.15)];
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const pts = round(0, 0, w, d, level ? 5 : 7).map(([p, q]) => [p * (1 + r.range(-0.12, 0.06)), q * (1 + r.range(-0.12, 0.06))]).map(([p, q]) => [x + p * c + q * s, z - p * s + q * c]);
      flag(m, pts, 0, LOW * r.range(0.8, 1), o.tone(i % 3 ? o.edge : o.second, 0.16), 0.045);
    }
    if (!level) bits(m, r, 14, [0.95, 0.75], 0.034, [scale3(o.ground, 1.5), scale3(o.ground, 0.7)], 0.06);
  },
  /** Brick paving in a running bond, a course on edge round it. */
  bricks(m, o, r, level) {
    const [X, Z, w] = [1.22, 1.02, 0.11];
    if (level) return void flag(m, [[-X, -Z], [X, -Z], [X, Z], [-X, Z]], 0, LOW, o.edge);
    flag(m, [[-X, -Z], [X, -Z], [X, Z], [-X, Z]], 0, LOW - 0.008, o.ground);
    const [rows, long] = [9, 0.4];
    const deep = (2 * (Z - w)) / rows;
    for (let k = 0; k < rows; k++) for (let x = -X + w - (k % 2 ? long / 2 : 0); x < X - w - 0.01; x += long) {
      const [a, b] = [Math.max(-X + w, x) + 0.008, Math.min(X - w, x + long) - 0.008];
      if (b - a > 0.05) cover(m, [[a, -Z + w + k * deep + 0.008], [b, -Z + w + k * deep + 0.008], [b, -Z + w + (k + 1) * deep - 0.008], [a, -Z + w + (k + 1) * deep - 0.008]], LOW - 0.002, o.tone(o.edge, 0.22));
    }
    for (const s of [1, -1]) {
      for (let x = -X; x < X - 0.05; x += 0.244) cover(m, [[x + 0.008, s * Z], [x + 0.236, s * Z], [x + 0.236, s * (Z - w + 0.006)], [x + 0.008, s * (Z - w + 0.006)]], LOW, o.tone(o.second, 0.16));
      for (let z = -Z + w; z < Z - w - 0.05; z += 0.26) cover(m, [[s * X, z + 0.008], [s * X, z + 0.252], [s * (X - w + 0.006), z + 0.252], [s * (X - w + 0.006), z + 0.008]], LOW, o.tone(o.second, 0.16));
    }
  },
  /** Two square dressed steps, one on the other. */
  steps(m, o, r, level) {
    const slab = (X, Z, z, y0, y1, n, c) => {
      for (let i = 0; i < n; i++) for (const s of [0, 1]) {
        const [x0, x1] = [-X + (2 * X * i) / n + 0.006, -X + (2 * X * (i + 1)) / n - 0.006];
        flag(m, [[x0, z + (s - 1) * Z + 0.006], [x1, z + (s - 1) * Z + 0.006], [x1, z + s * Z - 0.006], [x0, z + s * Z - 0.006]], y0, y1, o.tone(c, 0.07), level ? 0 : 0.014);
      }
    };
    slab(1.28, 1.08, 0, 0, 0.034, level ? 1 : 3, o.edge);
    slab(0.92, 0.62, 0.3, 0.034, LOW, level ? 1 : 2, o.second);
  },
  /** Gravel in an oval of slates set on edge. */
  gravel(m, o, r, level) {
    const [X, Z] = [1.2, 1.0];
    fill(m, round(0, 0, X, Z, level ? 8 : 16), 0.036, o.cloudy(o.ground), [0, 0]);
    const n = level ? 10 : 30;
    const [a, b] = [round(0, 0, X + 0.07, Z + 0.07, n), round(0, 0, X, Z, n)];
    kerb(m, a, b, LOW, () => o.tone(o.edge, 0.25), level ? 0 : 0.05, 0);
    if (!level) bits(m, r, 24, [X - 0.1, Z - 0.1], 0.038, [scale3(o.ground, 1.25), scale3(o.ground, 0.75), o.second], 0.045);
  },
  /** Mulch in a five-sided kerb, a block at each corner. */
  five(m, o, r, level) {
    const pent = round(0, -0.02, 1.24, 1.08, 5);
    const inside = grown(pent, 0.86);
    kerb(m, pent, inside, LOW, () => o.tone(o.edge, 0.08), level ? 0 : 0.004, level ? 0 : 0.012);
    fill(m, inside, 0.034, o.cloudy(o.ground), [0, 0]);
    if (level) return;
    for (const [x, z] of grown(pent, 0.93)) flag(m, round(x, z, 0.1, 0.1, 5), 0.03, LOW + 0.012, o.second, 0.02);
    bits(m, r, 20, [0.9, 0.75], 0.038, [scale3(o.ground, 1.6), scale3(o.ground, 0.7)], 0.06);
  },
  /** Flagstones lead up to it from the walk; mulch behind. */
  flagged(m, o, r, level) {
    const back = [[-1.05, 0.2], [-1.12, -0.5], [-0.75, -1.02], [0.75, -1.02], [1.12, -0.5], [1.05, 0.2]];
    fill(m, back, 0.032, o.cloudy(o.ground), [0, -0.4]);
    kerb(m, back, grown(back, 0.9, [0, -0.4]), 0.05, () => o.tone(o.second, 0.1), level ? 0 : 0.01, 0);
    if (level) return void flag(m, [[-1.25, 0.12], [1.25, 0.12], [1, 1.08], [-1, 1.08]], 0, LOW, o.edge);
    const rows = [[0.12, 1.26, 4], [0.45, 1.18, 3], [0.78, 1.06, 4], [1.08, 0.96, 0]];
    for (let k = 0; k < 3; k++) {
      const [z0, X0, n] = rows[k];
      const [z1, X1] = rows[k + 1];
      let from = 0;
      for (let i = 0; i < n; i++) {
        const to = i === n - 1 ? 1 : (i + 1) / n + r.range(-0.05, 0.05);
        const g = 0.007;
        flag(m, [[-X0 + 2 * X0 * from + g, z0 + g], [-X0 + 2 * X0 * to - g, z0 + g], [-X1 + 2 * X1 * to - g, z1 - g], [-X1 + 2 * X1 * from + g, z1 - g]], 0, LOW - r.range(0, 0.008), o.tone(o.edge, 0.12), 0.012);
        from = to;
      }
    }
  },
  /** Split slate laid as it broke. */
  crazy(m, o, r, level) {
    if (level) return void flag(m, round(0, 0, 1.24, 1.04, 9), 0, 0.05, mix3(o.edge, o.second, 0.3));
    const [nx, nz] = [5, 4];
    const P = Array.from({ length: nx + 1 }, (_, i) => Array.from({ length: nz + 1 }, (_, k) => {
      const [x, z] = [-1 + (2 * i) / nx, -1 + (2 * k) / nz];
      // (The corners drawn in, so that the outline runs round.)
      const q = 1 - 0.16 * x * x * z * z;
      const out = i === 0 || i === nx || k === 0 || k === nz;
      return [(x * q + r.range(-0.1, out ? 0.02 : 0.1) * (x < 0 ? -1 : 1)) * 1.24, (z * q + r.range(-0.12, out ? 0.02 : 0.12) * (z < 0 ? -1 : 1)) * 1.04];
    }));
    flag(m, [...P.map((c) => c[0]), ...P[nx].slice(1), ...P.map((c) => c[nz]).reverse().slice(1), ...P[0].slice(1, -1).reverse()], 0, 0.03, o.ground);
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      const four = [P[i][k], P[i + 1][k], P[i + 1][k + 1], P[i][k + 1]];
      const mid = four.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4], [0, 0]);
      const stone = grown(four, 0.94, mid);
      // Every other one is broken across.
      if ((i + k) % 2) for (const three of [[0, 1, 2], [0, 2, 3]]) flag(m, grown(three.map((j) => stone[j]), 0.95, mid), 0.03, LOW - r.range(0, 0.012), o.tone(r.range(0, 1) > 0.4 ? o.edge : o.second, 0.14));
      else flag(m, stone, 0.03, LOW - r.range(0, 0.012), o.tone(r.range(0, 1) > 0.4 ? o.edge : o.second, 0.14));
    }
  },
  /** A round base like a dial: twelve wedges about a disc, a bronze mark on each. */
  dial(m, o, r, level) {
    const n = level ? 12 : 24;
    const [a, b] = [round(0, 0, 1.08, 1.08, n), round(0, 0, 0.72, 0.72, n)];
    if (level) flag(m, a, 0, LOW, o.edge);
    else {
      flag(m, a, 0, LOW - 0.02, scale3(o.edge, 0.6));
      for (let i = 0; i < 12; i++) {
        const at = [2 * i, 2 * i + 1, (2 * i + 2) % n];
        const mid = [(a[at[1]][0] + b[at[1]][0]) / 2, (a[at[1]][1] + b[at[1]][1]) / 2];
        const c = o.tone(i % 2 ? o.edge : o.second, 0.05);
        for (const k of [0, 1]) flag(m, grown([a[at[k]], a[at[k + 1]], b[at[k + 1]], b[at[k]]], 0.985, mid), LOW - 0.02, LOW, c);
        const [s, co] = [Math.sin(((i + 0.5) * Math.PI) / 6), Math.cos(((i + 0.5) * Math.PI) / 6)];
        const long = i % 3 === 0 ? 0.24 : 0.14;
        cover(m, [[0.99, -0.014], [0.99, 0.014], [0.99 - long, 0.014], [0.99 - long, -0.014]].map(([q, t]) => [s * q + co * t, co * q - s * t]), LOW + 0.003, o.ground);
      }
      flag(m, grown(b, 0.975), LOW - 0.02, LOW, o.second);
    }
  },
  /** Mulch in a kerb of long granite blocks, its corners cut. */
  kerbed(m, o, r, level) {
    const line = [[-1.29, -0.8], [-1.0, -1.09], [0, -1.09], [1.0, -1.09], [1.29, -0.8], [1.29, 0], [1.29, 0.8], [1.0, 1.09], [0, 1.09], [-1.0, 1.09], [-1.29, 0.8], [-1.29, 0]];
    const inside = line.map(([x, z]) => [x * 0.89, z * 0.87]);
    kerb(m, line, inside, LOW, () => o.tone(o.edge, 0.1), level ? 0 : 0.008, level ? 0 : 0.016);
    fill(m, inside, 0.036, o.cloudy(o.ground), [0, 0]);
    if (!level) bits(m, r, 30, [1.05, 0.88], 0.04, [scale3(o.ground, 1.6), scale3(o.ground, 0.7)], 0.07);
  },
  /** Setts in arcs, a half round toward the walk. */
  setts(m, o, r, level) {
    const c = [0, -0.2];
    const arc = (q, n) => round(c[0], c[1], q, q * 0.99, n, -Math.PI / 2, Math.PI / 2);
    const back = [[-1.29, -0.2], [-1.29, -0.62], [1.29, -0.62], [1.29, -0.2]];
    flag(m, [...arc(1.29, level ? 8 : 14), ...back.slice(1, 3).reverse()], 0, level ? LOW : LOW - 0.012, level ? o.edge : o.ground);
    if (level) return;
    for (const [q0, q1, n] of [[1.12, 1.29, 16], [0.94, 1.11, 14], [0.76, 0.93, 11], [0.58, 0.75, 9]]) {
      const [a, b] = [arc(q1, n), arc(q0, n)];
      for (let i = 0; i < n; i++) {
        const four = [a[i], a[i + 1], b[i + 1], b[i]];
        cover(m, grown(four, 0.92, four.reduce((s, p) => [s[0] + p[0] / 4, s[1] + p[1] / 4], [0, 0])), LOW - r.range(0, 0.004), o.tone(q1 > 1.2 ? o.second : o.edge, 0.2));
      }
    }
    for (let i = 0; i < 9; i++) for (const k of [0, 1]) {
      const [x, z] = [-1.29 + (2.58 * i) / 9, -0.62 + 0.21 * k];
      cover(m, [[x + 0.01, z + 0.01], [x + 0.277, z + 0.01], [x + 0.277, z + 0.2], [x + 0.01, z + 0.2]], LOW - r.range(0, 0.004), o.tone(o.edge, 0.2));
    }
  },
};

/**
 * One class's stone in its setting. `look`: the stone's own (kit/classstones.mjs), and `setting`: `of` (SETTINGS above), `edge`, `second`, `ground`
 * (its colours), `stoneSeed` (the stone's, so that it is the very one it is by itself).
 */
export function classBedMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const s = look.setting;
  const r = rng(seed);
  const soft = noise3(seed + 3);
  const o = {
    edge: hex(s.edge), second: hex(s.second ?? s.edge), ground: hex(s.ground),
    tone: (c, by) => scale3(c, 1 + (level ? 0 : r.range(-by, by))),
    cloudy: (c) => (p) => scale3(c, 1 + 0.3 * soft(p[0] * 2.7, 1, p[2] * 2.7) - 0.18 * clamp01(1 - Math.hypot(p[0], p[2] - STONE[2]) / 0.8)),
  };
  SETTINGS[s.of](m, o, r, level);
  const stone = classStoneMesh(s.stoneSeed, [1.3, 1.18, 0.5], {}, look, level);
  const from = m.vertexCount;
  for (let i = 0; i < stone.P.length; i += 3) m.P.push(stone.P[i] + STONE[0], stone.P[i + 1] + STONE[1], stone.P[i + 2] + STONE[2]);
  m.N.push(...stone.N);
  m.UV.push(...stone.UV);
  m.C.push(...stone.C);
  m.W.push(...stone.W);
  for (const i of stone.I) m.I.push(i + from);
  if (level === 0) m.boxes = [[-size[0] / 2, 0, -size[2] / 2, size[0] / 2, LOW, size[2] / 2], ...stone.boxes.map((b) => b.map((v, k) => Math.round((v + STONE[k % 3]) * 1000) / 1000))];
  return m;
}
