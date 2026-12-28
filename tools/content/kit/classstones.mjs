// Class stones for a school's lawns (family file content/kitprops/monument.json; the owner, 28 December 2026: "class stones", each with its own design,
// graduating year and names): kit-prop kind `classstone`, ten stones in ten outlines, and kind `mulchbed`, the low bed one stands in between two
// benches (`kit.monument.class_bed`, a set of the pieces: kit/set.mjs).
//
// Game space, metres: the stone stands on y = 0 on a dressed plinth, its face +z. All ten keep to one frame, since a family collides the same whatever
// the look: the plinth, a body 1.1 m wide to 0.92 m and its narrower top. What is cut in them is a year and six names, made up: of no school, no
// person and no bot (docs/map-briefs/st_johns/NAMES.md). The letters are shapes, drawn at the nearest level only (kit/lettering.mjs).

import { noise3 } from '../env/noise.mjs';
import { rng } from '../env/rng.mjs';
import { Mesh, box, clamp01, cyl, hex, mix3, quadN, scale3, triN } from './geom.mjs';
import { engrave, engravedWidth } from './lettering.mjs';

/** The plinth's height, the body's half width and height, the top's half width: what every stone collides as. */
const PLINTH = 0.12;
const FRAME = (d) => [[-0.65, 0, -d, 0.65, PLINTH, d], [-0.55, PLINTH, -0.16, 0.55, 0.92, 0.16], [-0.36, 0.92, -0.14, 0.36, 1.14, 0.14]];

/** A stone's colour where it stands: darker at the foot, paler along the top, and cloudy. */
function weathered(seed, tone, level) {
  const soft = noise3(seed);
  return (p, n) => {
    const foot = 0.8 + 0.2 * clamp01((p[1] - 0.1) / 0.35);
    return scale3(tone, foot * (1 + (level < 2 ? 0.14 : 0) * soft(p[0] * 4.1, p[1] * 3.3, p[2] * 6)) * (n[1] > 0.4 ? 1.14 : n[2] < -0.5 ? 0.92 : 1));
  };
}

/** `pts` with the long edges divided, so that the weathering has corners to sit on. */
const divided = (pts, step) => pts.flatMap((p, i) => {
  const q = pts[(i + 1) % pts.length];
  const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / step));
  return Array.from({ length: n }, (_, k) => [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n]);
});

/**
 * A slab from its outline (x, y; round it counter-clockwise from the front, every corner seen from `mid`), z0 to z1, its front and back drawn in by
 * `bevel`. `deep(i)`: how much further a corner's bevel reaches (a rough stone). `foot`: leave out what faces down.
 */
function slab(m, pts, mid, z0, z1, bevel, colour, { deep = () => 0 } = {}) {
  const N = pts.length;
  const inner = pts.map((p, i) => {
    const l = Math.hypot(p[0] - mid[0], p[1] - mid[1]) || 1;
    const k = 1 - (bevel + deep(i)) / l;
    return [mid[0] + (p[0] - mid[0]) * k, mid[1] + (p[1] - mid[1]) * k];
  });
  const cut = Math.min(bevel, (z1 - z0) / 3);
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    const [a, b, c, d] = [pts[i], pts[j], inner[i], inner[j]];
    const out = [b[1] - a[1], a[0] - b[0], 0];
    for (const [z, f, e] of [[z1, 1, z1 - cut], [z0, -1, z0 + cut]]) {
      triN(m, [...mid, z], [...c, z], [...d, z], [0, 0, f], colour);
      if (bevel) quadN(m, [...a, e], [...b, e], [...d, z], [...c, z], [out[0], out[1], f * Math.hypot(...out)], colour);
    }
    // (What stands on the plinth has no underside to show.)
    if (a[1] <= PLINTH + 1e-6 && b[1] <= PLINTH + 1e-6) continue;
    quadN(m, [...a, z0 + (bevel ? cut : 0)], [...b, z0 + (bevel ? cut : 0)], [...b, z1 - (bevel ? cut : 0)], [...a, z1 - (bevel ? cut : 0)], out, colour);
  }
}

/** `text` centred on `at` on a face looking along `n` (its reader's right is `u`), letters `h` tall. The nearest level only. */
const carve = (m, text, at, u, n, h, colour) => engrave(text, at, u, h, (a, b, c, d) => quadN(m, a, b, c, d, n, colour));
const READ = [-1, 0, 0]; // Whoever faces a kit prop's +z reads toward -x (kit/keepsakes.mjs `letters`).
const AHEAD = [0, 0, 1];

/** The class and its six names, one under the other, centred on `x`, the last name's foot at `y`, on the plane `z`. Further off: pale lines. */
function roster(m, look, x, y, z, ink, level) {
  if (level >= 2) return;
  const row = 0.07;
  if (level === 1) {
    for (const [v, w, h] of [...look.names.map((n, k) => [y + (5 - k) * row + 0.012, engravedWidth(n, 0.046), 0.018]), [y + 0.505, 0.36, 0.07], [y + 0.625, 0.38, 0.035]]) quadN(m, [x - w / 2, v, z], [x + w / 2, v, z], [x + w / 2, v + h, z], [x - w / 2, v + h, z], AHEAD, ink);
    return;
  }
  look.names.forEach((n, k) => carve(m, n, [x, y + (5 - k) * row, z], READ, AHEAD, 0.046, ink));
  carve(m, look.year, [x, y + 0.48, z], READ, AHEAD, 0.11, ink);
  carve(m, 'CLASS OF', [x, y + 0.62, z], READ, AHEAD, 0.055, ink);
}

const arc = (cx, cy, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, k) => [cx + r * Math.cos(a0 + ((a1 - a0) * k) / n), cy + r * Math.sin(a0 + ((a1 - a0) * k) / n)]);
const mirrored = (right) => [...right, ...right.filter((p) => p[0] > 1e-6).map(([x, y]) => [-x, y]).reverse()];

/** The ten outlines: each draws its stone and gives where the names go: [x, the last name's foot, z]. */
const STONES = {
  /** A field stone with a bronze plate let into its face. */
  boulder(m, c, o, look, level, r) {
    const pts = [[-0.58, 0.12], [0.52, 0.12], [0.63, 0.34], [0.6, 0.62], [0.57, 0.86], [0.46, 1.05], [0.14, 1.18], [-0.16, 1.15], [-0.47, 1.07], [-0.6, 0.88], [-0.64, 0.6], [-0.63, 0.3]];
    const rough = pts.map(() => r.range(-0.03, 0.05));
    slab(m, pts, [0, 0.58], -0.2, 0.185, level < 2 ? 0.075 : 0, c, { deep: (i) => (level < 2 ? rough[i] : 0) });
    const bronze = hex(look.metal);
    box(m, [-0.32, 0.165, 0.18], [0.32, 0.995, 0.2], (p, n) => scale3(bronze, n[2] > 0.5 ? 1 : 1.5), ['nz']);
    return [0, 0.24, 0.203];
  },
  /** An open book on a block: the class on one page, the names on the other; its cover stands out round the pages. */
  book(m, c, o, look, level) {
    slab(m, [[-0.5, 0.12], [0.5, 0.12], [0.42, 0.5], [-0.42, 0.5]], [0, 0.3], -0.15, 0.03, level === 0 ? 0.02 : 0, o.second);
    if (level >= 2) {
      box(m, [-0.6, 0.44, 0.03], [0.6, 1.12, 0.14], c);
      return null;
    }
    slab(m, [[-0.62, 0.44], [0, 0.41], [0.62, 0.44], [0.62, 1.15], [0, 1.12], [-0.62, 1.15]], [0, 0.77], 0.03, 0.075, 0, o.second);
    for (const s of [1, -1]) {
      const page = [[s * 0.59, 0.475], [s * 0.59, 1.115], [s * 0.3, 1.13], [s * 0.012, 1.085], [s * 0.012, 0.445], [s * 0.3, 0.49]];
      slab(m, s > 0 ? page : page.reverse(), [s * 0.3, 0.79], 0.076, 0.14, level === 0 ? 0.022 : 0, c);
    }
    const [ink, z] = [hex(look.ink), 0.143];
    if (level === 1) {
      const lines = [[0.3, 0.76, 0.36, 0.08], [0.3, 0.92, 0.36, 0.035], ...look.names.map((q, k) => [-0.305, 0.595 + (5 - k) * 0.08, engravedWidth(q, 0.04), 0.016])];
      for (const [x, y, w, h] of lines) quadN(m, [x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], AHEAD, ink);
      return null;
    }
    carve(m, look.year, [0.3, 0.73, z], READ, AHEAD, 0.13, ink);
    carve(m, 'CLASS OF', [0.3, 0.9, z], READ, AHEAD, 0.055, ink);
    look.names.forEach((q, k) => carve(m, q, [-0.305, 0.585 + (5 - k) * 0.08, z], READ, AHEAD, 0.04, ink));
    return null;
  },
  /** A pillar, narrower upward, with a low pointed head. */
  pillar(m, c, o, look, level) {
    slab(m, [[-0.52, 0.12], [0.52, 0.12], [0.43, 1.0], [0, 1.18], [-0.43, 1.0]], [0, 0.6], -0.16, 0.16, level === 0 ? 0.025 : 0, c);
    return [0, 0.215, 0.163];
  },
  /** A millstone on edge in a cradle, a groove cut round its rim. */
  millstone(m, c, o, look, level) {
    slab(m, [[-0.5, 0.12], [0.5, 0.12], [0.44, 0.36], [-0.44, 0.36]], [0, 0.24], -0.17, 0.09, level === 0 ? 0.02 : 0, o.second);
    slab(m, arc(0, 0.67, 0.51, -Math.PI / 2, 1.5 * Math.PI, [22, 14, 8][level]).slice(0, -1), [0, 0.67], -0.12, 0.13, level === 0 ? 0.02 : 0, c);
    if (level < 2) {
      const [a, b] = [arc(0, 0.67, 0.445, 0, 2 * Math.PI, level ? 14 : 22), arc(0, 0.67, 0.46, 0, 2 * Math.PI, level ? 14 : 22)];
      for (let k = 0; k + 1 < a.length; k++) quadN(m, [...a[k], 0.132], [...a[k + 1], 0.132], [...b[k + 1], 0.132], [...b[k], 0.132], AHEAD, o.dark);
    }
    return [0, 0.35, 0.133];
  },
  /** The old marker's polished block, its top sloped back, with a border and the star. */
  star(m, c, o, look, level) {
    slab(m, [[-0.55, 0.12], [0.55, 0.12], [0.55, 1.12], [-0.55, 1.12]], [0, 0.6], -0.16, 0.16, level === 0 ? 0.02 : 0, c);
    const ink = hex(look.ink);
    if (level < 2) {
      const t = 0.007;
      for (const [x0, y0, x1, y1] of [[-0.49, 0.17, 0.49, 0.17 + 2 * t], [-0.49, 1.07 - 2 * t, 0.49, 1.07], [-0.49, 0.17 + 2 * t, -0.49 + 2 * t, 1.07 - 2 * t], [0.49 - 2 * t, 0.17 + 2 * t, 0.49, 1.07 - 2 * t]]) quadN(m, [x0, y0, 0.163], [x1, y0, 0.163], [x1, y1, 0.163], [x0, y1, 0.163], AHEAD, ink);
    }
    if (level === 0) {
      const p = Array.from({ length: 10 }, (_, k) => [Math.sin((k * Math.PI) / 5) * (k % 2 ? 0.026 : 0.062), 0.98 + Math.cos((k * Math.PI) / 5) * (k % 2 ? 0.026 : 0.062), 0.163]);
      for (let k = 0; k < 10; k++) triN(m, [0, 0.98, 0.163], p[k], p[(k + 1) % 10], AHEAD, ink);
    }
    return [0, 0.22, 0.163];
  },
  /** A pointed arch, a second one cut inside it. */
  arch(m, c, o, look, level) {
    const n = [8, 4, 2][level];
    const line = (w, spring, top) => {
      const h = top - spring;
      const R = (h * h + w * w) / (2 * w);
      const end = Math.atan2(h, R - w);
      return Array.from({ length: n + 1 }, (_, k) => [Math.max(0, w - R + R * Math.cos((end * k) / n)), spring + R * Math.sin((end * k) / n)]);
    };
    slab(m, mirrored([[0.52, 0.12], ...line(0.52, 0.55, 1.18).map(([x, y], k) => (k === n ? [0, 1.18] : [x, y]))]), [0, 0.58], -0.14, 0.14, level === 0 ? 0.022 : 0, c);
    if (level < 2) {
      const [a, b] = [[[0.45, 0.17], ...line(0.45, 0.55, 1.09)], [[0.435, 0.17], ...line(0.435, 0.55, 1.07)]];
      for (const s of [1, -1]) for (let k = 0; k + 1 < a.length; k++) quadN(m, [s * a[k][0], a[k][1], 0.142], [s * a[k + 1][0], a[k + 1][1], 0.142], [s * b[k + 1][0], b[k + 1][1], 0.142], [s * b[k][0], b[k][1], 0.142], AHEAD, o.dark);
    }
    return [0, 0.21, 0.143];
  },
  /** Slate, split as it came from the quarry: a second leaf stands behind the first. */
  slate(m, c, o, look, level) {
    slab(m, [[-0.56, 0.12], [0.5, 0.12], [0.55, 0.55], [0.49, 0.93], [0.22, 1.05], [0.02, 0.98], [-0.2, 1.04], [-0.46, 0.9], [-0.59, 0.5]], [0, 0.55], 0, 0.11, level === 0 ? 0.014 : 0, c);
    slab(m, [[-0.42, 0.12], [0.58, 0.12], [0.6, 0.6], [0.52, 1.02], [0.3, 1.16], [0.05, 1.12], [-0.26, 1.15], [-0.4, 0.8]], [0.08, 0.6], -0.11, -0.01, level === 0 ? 0.014 : 0, o.second);
    return [-0.03, 0.205, 0.113];
  },
  /** A square post with a sundial on its ledge. */
  sundial(m, c, o, look, level) {
    slab(m, [[-0.5, 0.12], [0.5, 0.12], [0.45, 0.97], [-0.45, 0.97]], [0, 0.5], -0.16, 0.16, level === 0 ? 0.02 : 0, c);
    box(m, [-0.56, 0.97, -0.21], [0.56, 1.05, 0.21], c);
    const bronze = hex(look.metal);
    if (level < 2) cyl(m, 1, 0, 0, 1.05, 1.065, 0.17, level ? 10 : 20, bronze, { caps: '1' });
    const [a, b, t] = [[0, 1.065, 0.12], [0, 1.065, -0.12], [0, 1.18, -0.12]];
    const g = 0.008;
    for (const s of [1, -1]) triN(m, [s * g, a[1], a[2]], [s * g, b[1], b[2]], [s * g, t[1], t[2]], [s, 0, 0], scale3(bronze, 1.2));
    quadN(m, [-g, a[1], a[2]], [g, a[1], a[2]], [g, t[1], t[2]], [-g, t[1], t[2]], [0, 1, 1], scale3(bronze, 1.5));
    quadN(m, [-g, b[1], b[2]], [g, b[1], b[2]], [g, t[1], t[2]], [-g, t[1], t[2]], [0, 0, -1], bronze);
    return [0, 0.206, 0.163];
  },
  /** Two slabs, one leaning on the other. */
  slabs(m, c, o, look, level) {
    slab(m, [[-0.6, 0.12], [0.42, 0.12], [0.36, 1.0], [-0.53, 0.98]], [-0.09, 0.52], 0.01, 0.16, level === 0 ? 0.02 : 0, c);
    slab(m, [[-0.24, 0.12], [0.59, 0.12], [0.54, 1.17], [-0.14, 1.09]], [0.18, 0.6], -0.16, 0, level === 0 ? 0.02 : 0, o.second);
    return [-0.09, 0.21, 0.163];
  },
  /** A shield on a block. */
  shield(m, c, o, look, level) {
    slab(m, [[-0.42, 0.12], [0.42, 0.12], [0.36, 0.4], [-0.36, 0.4]], [0, 0.26], -0.16, 0.05, level === 0 ? 0.02 : 0, o.second);
    const side = level === 2 ? [[0.5, 0.72], [0.3, 0.4]] : [[0.53, 0.86], [0.51, 0.68], [0.46, 0.5], [0.35, 0.33], [0.18, 0.205]];
    const pts = [[0, 0.145], ...[...side].reverse(), [0.53, 1.15], [0.27, 1.14], [0, 1.18], [-0.27, 1.14], [-0.53, 1.15], ...side.map(([x, y]) => [-x, y])];
    slab(m, pts, [0, 0.7], -0.06, 0.12, level === 0 ? 0.024 : 0, c);
    return [0, 0.367, 0.123];
  },
};

/**
 * One class's stone. `look`: `shape` (STONES above), `stone`, `second` (the other stone in it: a cradle, a second slab), `base` (the plinth), `ink`
 * (the letters), `metal` (a plate, a dial), `year`, `names` (six).
 */
export function classStoneMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const D = size[2] / 2;
  if (level === 0) m.boxes = FRAME(D);
  const c = weathered(seed, hex(look.stone), level);
  const o = { second: weathered(seed + 7, hex(look.second ?? look.stone), level), dark: scale3(hex(look.stone), 0.6) };
  box(m, [-0.65, 0, -D], [0.65, PLINTH, D], weathered(seed + 3, hex(look.base), 2), ['ny']);
  const at = STONES[look.shape](m, c, o, look, level, rng(seed));
  if (at) roster(m, look, ...at, hex(look.ink), level);
  return m;
}

/**
 * A low bed: a stone edge round it, mulch in it, a little higher in the middle. It fills `size`. Settings `g`: `edge` ([the edge's width, how far the
 * mulch lies under its top]), `heap` (how much higher the mulch is in the middle). `look`: `edge`, `mulch`, `chip` (the paler bits in it). Collides as its box.
 */
export function mulchBedMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [X, H, Z] = [size[0] / 2, size[1], size[2] / 2];
  const [w, under] = g.edge;
  const [edge, mulch, chip] = [hex(look.edge), hex(look.mulch), hex(look.chip)];
  const stone = weathered(seed, edge, level);
  for (const [a, b] of [[[-X, 0, Z - w], [X, H, Z]], [[-X, 0, -Z], [X, H, w - Z]], [[-X, 0, w - Z], [w - X, H, Z - w]], [[X - w, 0, w - Z], [X, H, Z - w]]]) {
    const long = b[0] - a[0] > 1;
    box(m, a, b, stone, long ? ['ny'] : ['ny', 'pz', 'nz']);
  }
  const [nx, nz] = [[10, 4], [6, 2], [2, 1]][level];
  const soft = noise3(seed + 5);
  const [hx, hz] = [X - w, Z - w];
  const P = (i, k) => {
    const [x, z] = [-hx + (2 * hx * i) / nx, -hz + (2 * hz * k) / nz];
    const rim = i === 0 || i === nx || k === 0 || k === nz;
    return [x, H - under + (rim ? 0 : g.heap * (0.75 + 0.5 * soft(x * 2.3, z * 2.3, 1))), z];
  };
  const tone = (p) => mix3(scale3(mulch, 1 + 0.35 * soft(p[0] * 5, 3, p[2] * 5)), chip, 0.25 * clamp01(soft(p[0] * 11, 7, p[2] * 11) * 2));
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) quadN(m, P(i, k), P(i + 1, k), P(i + 1, k + 1), P(i, k + 1), [0, 1, 0], tone);
  if (level === 0) {
    // Loose chips on top.
    const r = rng(seed + 11);
    for (let i = 0; i < (g.chips ?? 0); i++) {
      const [x, z, a, l] = [r.range(-hx + 0.1, hx - 0.1), r.range(-hz + 0.1, hz - 0.1), r.range(0, Math.PI), r.range(0.03, 0.07)];
      const [ux, uz] = [Math.cos(a) * l, Math.sin(a) * l];
      const y = H - under + g.heap * 1.3 + 0.004;
      quadN(m, [x - ux, y, z - uz], [x + uz * 0.35, y, z - ux * 0.35], [x + ux, y + 0.008, z + uz], [x - uz * 0.35, y, z + ux * 0.35], [0, 1, 0], mix3(mulch, chip, r.range(0.35, 1)));
    }
  }
  return m;
}
