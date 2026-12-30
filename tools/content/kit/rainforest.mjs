// The rainforest kit (kit-prop family `rainforest`): the buttressed foot of a great tree (high thin roots that run out
// over the ground, round the trunk of any tree set in its middle) and a carved wall panel, a serpent or a sun. And a river canoe, hollowed from one trunk, empty or with a load of dyed cloth.

import { rng } from '../env/rng.mjs';
import { noise3 } from '../env/noise.mjs';
import { Mesh, bare, box, clamp01, hex, mix3, quadN, scale3, triN } from './geom.mjs';

const lerp = (a, b, t) => a + (b - a) * t;

/**
 * The roots' lines from above, the same for every variant (`g.plan`): each a list of points [x, z, height, half width]
 * from the trunk outwards. Settings `g`: `roots` (how many), `trunk` (the trunk's radius, m), `rise` (how high a root
 * leaves the trunk, m), `plan` (the seed of the lines), `sink` (how deep the ends go into the ground, m).
 */
function plan(size, g, N) {
  const r = rng(g.plan);
  const R = Math.min(size[0], size[2]) / 2 - 0.12;
  const lines = [];
  for (let i = 0; i < g.roots; i++) {
    const a0 = ((i + 0.5 + r.jitter(0.22)) / g.roots) * Math.PI * 2;
    const reach = R * r.range(0.8, 1);
    const bend = r.jitter(0.6);
    const wave = r.range(0.1, 0.2);
    const phase = r.next() * 6;
    const rise = g.rise * r.range(0.72, 1);
    const at = (t) => {
      const rad = lerp(g.trunk * 0.55, reach, t);
      const a = a0 + bend * t * t + wave * Math.sin(phase + t * 7) * t;
      return [Math.cos(a) * rad, Math.sin(a) * rad, rise * (1 - t) ** 1.7 + 0.42 * (1 - t) ** 0.6 * (0.85 + 0.15 * Math.sin(phase * 2 + t * 11)), lerp(0.2, 0.1, t)];
    };
    lines.push(Array.from({ length: N + 1 }, (_, k) => at(k / N)));
    // Every other root forks: a lower arm leaves it a third of the way out.
    if (i % 2 === 0) {
      const from = at(0.36);
      const side = r.chance(0.5) ? 1 : -1;
      const len = reach * 0.55;
      const a1 = Math.atan2(from[1], from[0]) + side * r.range(0.5, 0.75);
      const n = Math.max(2, Math.round(N * 0.6));
      lines.push(Array.from({ length: n + 1 }, (_, k) => {
        const t = k / n;
        const a = a1 - side * 0.5 * t * t;
        return [from[0] + Math.cos(a) * len * t, from[1] + Math.sin(a) * len * t, Math.max(0.03, from[2] * 0.62 * (1 - t) ** 1.5 + 0.16 * (1 - t)), lerp(0.13, 0.06, t)];
      }));
    }
  }
  return lines;
}

/** The buttressed foot. `look`: `bark`, `foot` (near the ground), `moss` (hex) and `cover` (0–1, moss on what faces up). */
export function buttressRootMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const n = noise3(seed);
  const [bark, foot, moss] = [hex(look.bark), hex(look.foot), hex(look.moss)];
  const X = size[0] / 2;
  const Z = size[2] / 2;
  const N = [9, 5, 3][level];
  // Moss lies on the crests and creeps down in patches; streaks run up and down the bark.
  const shade = (p, up) => {
    const streak = (0.55 + 0.6 * clamp01(n(p[0] * 6, p[1] * 0.8, p[2] * 6) * 0.9 + 0.5)) * (up === 0 ? 0.6 : 1);
    const c = scale3(mix3(foot, bark, clamp01(p[1] / 0.55)), streak);
    const patch = clamp01(n(p[0] * 1.3 + 9, p[1] * 1.3, p[2] * 1.3) * 1.4 + 0.45);
    return mix3(c, scale3(moss, 0.8 + 0.35 * streak * patch), clamp01(up * look.cover * (0.35 + patch)));
  };
  const put = (p, up) => m.vertex([Math.max(-X, Math.min(X, p[0])), Math.max(0, Math.min(size[1], p[1])), Math.max(-Z, Math.min(Z, p[2]))], [0, 1, 0], [0, 0], shade(p, up));
  // Across a root: foot, waist, shoulder, crest and back, as [part of the half width, part of the height, how much it faces up].
  const ring = level === 0 ? [[-2.1, 0, 0.25], [-0.95, 0.3, 0], [-0.72, 0.8, 0.45], [0, 1, 1], [0.72, 0.8, 0.45], [0.95, 0.3, 0], [2.1, 0, 0.25]] : level === 1 ? [[-1.9, 0, 0.2], [-0.8, 0.72, 0.4], [0, 1, 1], [0.8, 0.72, 0.4], [1.9, 0, 0.2]] : [[-1.7, 0, 0.2], [0, 1, 1], [1.7, 0, 0.2]];
  const lines = plan(size, g, N);
  for (const line of lines) {
    const rows = line.map((q, k) => {
      const a = line[Math.max(0, k - 1)];
      const b = line[Math.min(line.length - 1, k + 1)];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const s = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
      const end = k === line.length - 1;
      return ring.map(([u, v, up]) => {
        const lump = level === 0 ? 1 + 0.22 * n(q[0] * 2.3 + u, v * 2, q[1] * 2.3) : 1;
        const w = u * q[3] * lump * (end ? 0.35 : 1);
        return put([q[0] + s[0] * w, q[2] * v * (v === 1 && level === 0 ? 1 + 0.08 * n(q[0] * 3, 4, q[1] * 3) : 1), q[1] + s[1] * w], up);
      });
    });
    for (let k = 0; k + 1 < rows.length; k++) for (let i = 0; i + 1 < ring.length; i++) m.quad(rows[k][i], rows[k][i + 1], rows[k + 1][i + 1], rows[k + 1][i]);
    // The end closes in a fan.
    const last = rows[rows.length - 1];
    for (let i = 1; i + 1 < last.length; i++) m.tri(last[0], last[i], last[i + 1]);
  }
  // The trunk between the roots, wide at the ground. Its upper edge runs out in tongues of uneven height that thin
  // against the tree standing in it; without a tree it is a stump broken off long ago.
  const S = [24, 12, 6][level];
  const tip = (i) => (level === 2 ? 1.5 : lerp(1.0, size[1] - 0.05, clamp01(0.5 + 0.55 * n(Math.cos((i / S) * 6.283) * 1.6, 5, Math.sin((i / S) * 6.283) * 1.6) + (i % 2 ? -0.24 : 0.2))));
  const H = [[0, 1.75], [0.28, 1.3], [0.62, 0.93], [1, 0.6]].filter((_, k) => level < 2 || k !== 1);
  const cols = H.map(([part, k]) => Array.from({ length: S }, (_, i) => {
    const a = (i / S) * Math.PI * 2;
    // Every other column lies in a furrow.
    const furrow = level < 2 && i % 2 ? 1 : 0;
    const rad = g.trunk * k * (1 + (level < 2 ? 0.12 * n(Math.cos(a) * 2, part * 1.4, Math.sin(a) * 2) - 0.09 * furrow : 0));
    const p = [Math.cos(a) * rad, part * tip(i), Math.sin(a) * rad];
    return m.vertex([p[0], Math.min(size[1], p[1]), p[2]], [0, 1, 0], [0, 0], scale3(shade(p, 0.12), furrow ? 0.5 : 1));
  }));
  for (let k = 0; k + 1 < cols.length; k++) for (let i = 0; i < S; i++) m.quad(cols[k][(i + 1) % S], cols[k][i], cols[k + 1][i], cols[k + 1][(i + 1) % S]);
  // The rotten heart of a stump, below the lowest tongue.
  const heart = cols[cols.length - 2];
  const c = m.vertex([0, 0.5, 0], [0, 1, 0], [0, 0], scale3(foot, 0.4));
  const dark = heart.map((_, i) => { const a = (i / S) * Math.PI * 2; return m.vertex([Math.cos(a) * g.trunk * 0.5, 0.75, Math.sin(a) * g.trunk * 0.5], [0, 1, 0], [0, 0], scale3(foot, 0.5)); });
  for (let i = 0; i < S; i++) {
    m.tri(dark[(i + 1) % S], dark[i], c);
    if (level === 0) m.quad(dark[i], dark[(i + 1) % S], cols[cols.length - 1][(i + 1) % S], cols[cols.length - 1][i]);
  }
  m.smoothNormals();
  // Collision: the trunk, and a row of turned boxes along each root, as high as the root is there.
  // Each holds what is drawn, so a shot strikes what one sees: the thin root itself, and a low one as wide as its foot.
  const t = g.trunk * 0.95;
  m.boxes = [[-t, 0, -t * 0.62, t, 1.2, t * 0.62], [-t * 0.62, 0, -t, t * 0.62, 1.2, t], [-t * 0.86, 1.2, -t * 0.54, t * 0.86, size[1], t * 0.54], [-t * 0.54, 1.2, -t * 0.86, t * 0.54, size[1], t * 0.86]];
  for (const line of plan(size, g, 5)) {
    for (let k = 0; k + 1 < line.length; k++) {
      const [p, q] = [line[k], line[k + 1]];
      const high = p[2] * 1.06;
      if (high < 0.1) continue;
      const [cx, cz, l] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, Math.hypot(q[0] - p[0], q[1] - p[1]) / 2];
      const w = Math.max(p[3], q[3]) * 1.08;
      const turn = -Math.atan2(q[1] - p[1], q[0] - p[0]);
      m.boxes.push([cx - l, 0, cz - w, cx + l, high, cz + w, turn]);
      if (high > 0.3) m.boxes.push([cx - l, 0, cz - w * 1.7, cx + l, high * 0.27, cz + w * 1.7, turn]);
    }
  }
  return m;
}

/** The serpent's line over the field, tail first, for a panel 1.9 x 1.5 m: a square coil that ends at the neck. */
const COIL = [[0.16, 0.74], [-0.1, 0.74], [-0.1, 0.55], [0.35, 0.55], [0.35, 0.94], [-0.29, 0.94], [-0.29, 0.35], [0.57, 0.35], [0.57, 1.14], [-0.44, 1.14]];
/** Its head from the side, looking left: the upper jaw with the snout, and the lower jaw. */
const JAWS = [
  [[-0.42, 1.09], [-0.42, 1.24], [-0.5, 1.29], [-0.6, 1.29], [-0.68, 1.22], [-0.77, 1.21], [-0.8, 1.13], [-0.77, 1.05], [-0.72, 1.05], [-0.66, 1.1], [-0.56, 1.09]],
  [[-0.42, 1.07], [-0.56, 1.06], [-0.66, 1.0], [-0.73, 1.0], [-0.74, 0.95], [-0.66, 0.92], [-0.42, 0.98]],
];

/**
 * A carved wall panel: a feathered serpent in a square coil, cut flat with bevelled edges, inside a stepped frame,
 * or a sun with stepped rays (`look.motif: 'sun'`). Its back (-Z) goes against a wall. Settings `g`: `frame` (its width, m) and `body` (half the serpent's width, m). `look`:
 * `stone` (the frame), `field`, `serpent`, `band` (its rings, crest and marks), `eye` and `wear` (0-1).
 */
export function templePanelMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const n = noise3(seed);
  const [X, Y, Z] = [size[0] / 2, size[1], size[2] / 2];
  const [stone, field, serpent, band, eye] = [look.stone, look.field, look.serpent, look.band, look.eye].map(hex);
  const worn = (c) => (p) => scale3(c, 1 - look.wear * clamp01(0.35 + n(p[0] * 4, p[1] * 4, 3) * 0.6 + (0.2 - p[1]) * 0.8));
  const f = g.frame;
  const back = -Z * 0.3;
  const top = Z * 0.62;
  // The frame and the sunk field.
  box(m, [-X, 0, -Z], [-X + f, Y, Z], worn(stone), ['nz']);
  box(m, [X - f, 0, -Z], [X, Y, Z], worn(stone), ['nz']);
  box(m, [-X + f, 0, -Z], [X - f, f, Z], worn(stone), ['nz', 'nx', 'px']);
  box(m, [-X + f, Y - f, -Z], [X - f, Y, Z], worn(stone), ['nz', 'nx', 'px']);
  quadN(m, [-X + f, f, back], [X - f, f, back], [X - f, Y - f, back], [-X + f, Y - f, back], [0, 0, 1], worn(field));
  if (level < 2) {
    // A stair of two steps in each lower corner and at the upper right; the head has the upper left.
    for (const [sx, up] of [[-1, 0], [1, 0], [1, 1]]) for (let k = 0; k < 2; k++) {
      const w = 0.07 * (2 - k);
      const [x0, x1] = sx < 0 ? [-X + f, -X + f + w] : [X - f - w, X - f];
      const y0 = up ? Y - f - 0.07 * (k + 1) : f + 0.07 * k;
      box(m, [x0, y0, back], [x1, y0 + 0.07, back + 0.03], worn(stone), ['nz', sx < 0 ? 'nx' : 'px']);
    }
  }
  m.boxes = [[-X, 0, -Z, X, Y, Z]];
  if (look.motif === 'sun') {
    sunMotif(m, { Y, Z, back, top, worn, serpent, band, eye, field }, level);
    return m;
  }
  // The body: each run of the coil with a flat top and bevelled sides, mitred at the corners, ringed in bands.
  const b = g.body;
  const flat = b * 0.62;
  const dirs = COIL.slice(1).map((q, k) => [Math.sign(Math.round((q[0] - COIL[k][0]) * 1e3)), Math.sign(Math.round((q[1] - COIL[k][1]) * 1e3))]);
  const side = (k, w, s) => {
    const [a, c] = [dirs[Math.max(0, k - 1)], dirs[Math.min(dirs.length - 1, k)]];
    const same = k === 0 || k === dirs.length;
    return [COIL[k][0] + s * w * (same ? -c[1] : -a[1] - c[1]), COIL[k][1] + s * w * (same ? c[0] : a[0] + c[0])];
  };
  const mix = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
  dirs.forEach((d, k) => {
    const long = Math.hypot(COIL[k + 1][0] - COIL[k][0], COIL[k + 1][1] - COIL[k][1]);
    const rings = level === 0 ? Math.max(1, Math.round(long / 0.17)) : 0;
    const cuts = [0];
    for (let r = 0; r < rings; r++) { const c = (r + 0.5) / rings; cuts.push(c - 0.016 / long, c + 0.016 / long); }
    cuts.push(1);
    const [l0, l1, r0, r1] = [side(k, flat, 1), side(k + 1, flat, 1), side(k, flat, -1), side(k + 1, flat, -1)];
    for (let c = 0; c + 1 < cuts.length; c++) {
      const [p, q] = [cuts[c], cuts[c + 1]];
      const at = (u, t, e) => { const v = u > 0 ? mix(l0, l1, t) : mix(r0, r1, t); return [v[0], v[1], e]; };
      quadN(m, at(-1, p, top), at(-1, q, top), at(1, q, top), at(1, p, top), [0, 0, 1], worn(c % 2 ? band : serpent));
    }
    // From far away the flat tops alone draw the coil.
    if (level < 2) for (const s of [1, -1]) {
      const [a0, a1, o0, o1] = [side(k, flat, s), side(k + 1, flat, s), side(k, b, s), side(k + 1, b, s)];
      const nrm = [-d[1] * s * 0.8, d[0] * s * 0.8, 0.6];
      const [w0, w1, w2, w3] = [[...a0, top], [...a1, top], [...o1, back], [...o0, back]];
      if (s > 0) quadN(m, w0, w1, w2, w3, nrm, scale3(serpent, 0.72));
      else quadN(m, w3, w2, w1, w0, nrm, scale3(serpent, 0.72));
    }
  });
  // The tail's square tip, and the end of the neck stands under the head.
  box(m, [COIL[0][0] - 0.005, COIL[0][1] - b, back], [COIL[0][0] + 0.05, COIL[0][1] + b, top - 0.008], worn(band), ['nz']);
  // The head: two flat jaws, the eye in its ring.
  for (const jaw of JAWS) prism(m, jaw, back, Z * 0.9, serpent, true);
  if (level < 2) {
    box(m, [-0.6, 1.14, Z * 0.9], [-0.51, 1.23, Z * 0.95], eye, ['nz']);
    box(m, [-0.575, 1.165, Z * 0.95], [-0.535, 1.205, Z], scale3(field, 0.5), ['nz']);
    // The crest: feathers along the back of the outer run, tall and short by turns.
    for (let k = 0; k < 7; k++) { const x = -0.33 + k * 0.135; box(m, [x, 1.14 + b, back], [x + 0.085, 1.14 + b + (k % 2 ? 0.055 : 0.095), top - 0.012], worn(k % 2 ? serpent : band), ['nz', 'ny']); }
    // Three marks under the head, each a square within a square.
    for (let k = 0; k < 3; k++) { const y = 0.3 + k * 0.2; box(m, [-0.65, y, back], [-0.5, y + 0.15, top - 0.012], worn(band), ['nz']); if (level === 0) box(m, [-0.605, y + 0.045, top - 0.012], [-0.545, y + 0.105, top], serpent, ['nz']); }
  }
  m.boxes = [[-X, 0, -Z, X, Y, Z]];
  return m;
}

/** A flat outline (any way round, seen whole from its middle) raised from `z0` to `z1`; `sides` false leaves its edge open. */
function prism(m, pts, z0, z1, colour, sides) {
  const out = area(pts) < 0 ? 1 : -1;
  const mid = [0, 1].map((k) => pts.reduce((q, p) => q + p[k], 0) / pts.length);
  const c = m.vertex([mid[0], mid[1], z1], [0, 0, 1], [0, 0], colour);
  const rim = pts.map((p) => m.vertex([p[0], p[1], z1], [0, 0, 1], [0, 0], scale3(colour, 0.94)));
  pts.forEach((p, k) => {
    const j = (k + 1) % pts.length;
    if (out > 0) m.tri(c, rim[j], rim[k]);
    else m.tri(c, rim[k], rim[j]);
    if (!sides) return;
    const [a, e] = out > 0 ? [pts[j], p] : [p, pts[j]];
    const l = Math.hypot(e[0] - a[0], e[1] - a[1]);
    quadN(m, [a[0], a[1], z0], [e[0], e[1], z0], [e[0], e[1], z1], [a[0], a[1], z1], [(e[1] - a[1]) / l, -(e[0] - a[0]) / l, 0], scale3(colour, 0.6));
  });
}

/** The second motif: a sun with a face, eight stepped rays round it, and steps of water at both sides. */
function sunMotif(m, c, level) {
  const { Y, Z, back, top, worn, serpent, band, eye, field } = c;
  const cy = Y / 2;
  const ngon = (r, k, turn) => Array.from({ length: k }, (_, i) => { const a = ((i + turn) / k) * Math.PI * 2; return [Math.cos(a) * r, cy + Math.sin(a) * r]; });
  const near = level < 2;
  // Rays: a broad foot, one step in, a blunt tip.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const [u, v] = [[Math.cos(a), Math.sin(a)], [-Math.sin(a), Math.cos(a)]];
    const long = i % 2 ? 0.5 : 0.56;
    const at = (r, w) => [u[0] * r + v[0] * w, cy + u[1] * r + v[1] * w];
    const colour = i % 2 ? band : serpent;
    if (near) prism(m, [at(0.3, -0.1), at(0.42, -0.1), at(0.42, 0.1), at(0.3, 0.1)], back, top - 0.012, colour, level === 0);
    prism(m, [at(near ? 0.42 : 0.3, -0.05), at(long, -0.05), at(long, 0.05), at(near ? 0.42 : 0.3, 0.05)], back, top - 0.02, colour, near);
  }
  prism(m, ngon(0.31, near ? 16 : 8, 0.5), back, top, band, near);
  if (level === 0) prism(m, ngon(0.255, 16, 0.5), top, top + 0.004, scale3(field, 0.8), false);
  prism(m, ngon(0.215, near ? 8 : 6, 0.5), top, Z * 0.88, serpent, near);
  if (near) {
    for (const s of [-1, 1]) {
      box(m, [s * 0.085 - 0.04, cy + 0.025, Z * 0.88], [s * 0.085 + 0.04, cy + 0.085, Z * 0.95], eye, ['nz']);
      if (level === 0) box(m, [s * 0.085 - 0.018, cy + 0.03, Z * 0.95], [s * 0.085 + 0.018, cy + 0.066, Z], scale3(field, 0.5), ['nz']);
      // Water in steps, up both sides.
      for (let k = 0; k < 4; k++) { const [x0, x1] = [s * 0.62, s * (k % 2 ? 0.72 : 0.78)].sort((a, b) => a - b); const y = 0.4 + k * 0.18; box(m, [x0, y, back], [x1, y + 0.12, top - 0.014], worn(k % 2 ? band : serpent), ['nz']); }
    }
    box(m, [-0.028, cy - 0.05, Z * 0.88], [0.028, cy + 0.04, Z * 0.97], band, ['nz']);
    box(m, [-0.085, cy - 0.125, Z * 0.88], [0.085, cy - 0.08, Z * 0.93], eye, ['nz']);
  }
}

/** Twice the signed area of a flat outline: above 0 when it goes counterclockwise seen from the front. */
const area = (pts) => pts.reduce((s, p, k) => { const q = pts[(k + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);

/** Half the canoe's width, its rail and its keel at `t` along it (-1 the stern, 1 the bow), for a size and settings. */
function canoeLines(size, g) {
  const [X, L] = [size[0] / 2, size[2] / 2];
  return (t) => {
    const e = Math.abs(t);
    return { z: t * L, w: Math.max(g.nose, X * (1 - e ** 3.2) ** 0.8), rail: g.rail + (g.prow - g.rail) * e ** 3.4, keel: g.rocker * e ** 3.6 };
  };
}

/**
 * A long river canoe hollowed from one trunk, afloat or drawn up: blunt solid ends that rise, a thick worn rail, two
 * cross bars, a paddle on its floor, the bow towards +z. With `g.load` rolls and folded stacks of dyed cloth lie across
 * its middle, tied down. Settings `g`: `rail` and `prow` (the rail's height amidships and at the ends, m), `nose` (half
 * the width of an end, m), `rocker` (how far the keel rises to the ends, m), `wall` (m), `floor` (its floor over the
 * ground, m) and `hollow` (how far the hollow runs, 0-1 of the half length). `look`: `wood`, `dark` (inside and at the
 * waterline), `edge` (the worn rail), `rope` and `dyes` (the cloths' colours, hex).
 */
export function canoeMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const n = noise3(seed);
  const at = canoeLines(size, g);
  const [wood, dark, edge, rope] = [look.wood, look.dark, look.edge, look.rope].map(hex);
  const L = size[2] / 2;
  const streak = (p) => 0.86 + 0.26 * n(p[0] * 5, p[1] * 7, p[2] * 0.9);
  const outside = (p) => scale3(mix3(dark, wood, clamp01((p[1] - 0.05) / 0.22)), streak(p));
  const inside = (p) => scale3(mix3(dark, wood, 0.45), streak(p) * (0.72 + 0.5 * clamp01((p[1] - g.floor) / 0.3)));
  const worn = (p) => scale3(edge, 0.92 + 0.16 * n(p[0] * 8, 2, p[2] * 2.2));
  const N = [14, 8, 4][level];
  const ts = Array.from({ length: N + 1 }, (_, k) => Math.sin(((k / N) * 2 - 1) * Math.PI * 0.5) * 0.45 + ((k / N) * 2 - 1) * 0.55);
  // The hull outside: from the rail down over the bilge to the keel, and up the other side.
  const side = level === 0 ? [[1, 1], [0.99, 0.62], [0.86, 0.26], [0.5, 0.04], [0, 0]] : level === 1 ? [[1, 1], [0.9, 0.32], [0, 0]] : [[1, 1], [0.6, 0]];
  const ring = [...side, ...side.slice(0, level === 2 ? 2 : -1).reverse().map(([u, v]) => [-u, v])];
  const grid = (rows, colour, flip) => {
    const ids = rows.map((row) => row.map((p) => m.vertex(p, [0, 1, 0], [0, 0], colour(p))));
    for (let k = 0; k + 1 < ids.length; k++) for (let i = 0; i + 1 < ids[k].length; i++) {
      const q = [ids[k][i], ids[k][i + 1], ids[k + 1][i + 1], ids[k + 1][i]];
      if (flip) q.reverse();
      m.quad(...q);
    }
  };
  grid(ts.map((t) => { const s = at(t); return ring.map(([u, v]) => [s.w * u, lerp(s.keel, s.rail, v), s.z]); }), outside, false);
  // The hollow, shallower towards the solid ends.
  const hs = ts.map((t) => t * g.hollow);
  const deep = (t) => clamp01((1 - Math.abs(t / g.hollow)) * 5);
  const hollow = level === 2 ? [[1, 1], [0.7, 0], [-0.7, 0], [-1, 1]] : [[1, 1], [0.94, 0.45], [0.7, 0], [-0.7, 0], [-0.94, 0.45], [-1, 1]];
  const rows = hs.map((t) => { const s = at(t); const d = deep(t); const w = (s.w - g.wall) * lerp(0.55, 1, d); return hollow.map(([u, v]) => [w * u, lerp(lerp(s.rail, g.floor, d), s.rail, v), s.z]); });
  grid(rows, inside, true);
  m.smoothNormals();
  // The rail between the two, and the flat ends in front of the hollow.
  hs.slice(1).forEach((t, k) => {
    const [p, q] = [at(hs[k]), at(t)];
    for (const s of [-1, 1]) {
      const [i0, i1] = [rows[k][s > 0 ? 0 : hollow.length - 1], rows[k + 1][s > 0 ? 0 : hollow.length - 1]];
      quadN(m, [s * p.w, p.rail, p.z], [s * q.w, q.rail, q.z], i1, i0, [0, 1, 0], worn);
    }
  });
  for (const s of [-1, 1]) {
    const steps = level === 0 ? [g.hollow, (1 + g.hollow) / 2, 1] : [g.hollow, 1];
    for (let k = 0; k + 1 < steps.length; k++) {
      const [p, q] = [at(s * steps[k]), at(s * steps[k + 1])];
      quadN(m, [-p.w, p.rail, p.z], [p.w, p.rail, p.z], [q.w, q.rail, q.z], [-q.w, q.rail, q.z], [0, 1, 0], worn);
    }
    const e = at(s);
    // The end has the hull's own outline: narrow below, as wide as the rail above.
    const rim = ring.map(([u, v]) => [e.w * u, lerp(e.keel, e.rail, v), e.z]);
    for (let i = 1; i + 1 < rim.length; i++) triN(m, rim[0], rim[i], rim[i + 1], [0, 0, s], (p) => scale3(outside(p), 0.92));
  }
  if (level < 2) {
    // Cross bars let into the rail, and a paddle on the floor by the stern.
    for (const t of g.bars) { const s = at(t); box(m, [-s.w + 0.02, s.rail - 0.075, s.z - 0.05], [s.w - 0.02, s.rail - 0.02, s.z + 0.05], worn); }
    const [px, py] = [0.2, g.floor + 0.03];
    box(m, [px - 0.02, py, -L * 0.72], [px + 0.02, py + 0.035, -L * 0.36], worn, ['ny']);
    box(m, [px - 0.08, py + 0.005, -L * 0.36], [px + 0.08, py + 0.027, -L * 0.24], worn, ['ny']);
  }
  if (g.load) canoeLoad(m, { g, rope, dyes: look.dyes.map(hex), n }, level);
  // Collision: its floor, its solid ends, and along each side a row of boxes that follow the rail; the load as one block.
  m.boxes = [[-size[0] / 2 + 0.17, 0, -L * 0.62, size[0] / 2 - 0.17, g.floor, L * 0.62]];
  const cuts = [-1, -g.hollow, -0.62, -0.32, 0, 0.32, 0.62, g.hollow, 1];
  for (let k = 0; k + 1 < cuts.length; k++) {
    const [p, q] = [at(cuts[k]), at(cuts[k + 1])];
    const [w, top] = [Math.max(p.w, q.w), Math.max(p.rail, q.rail)];
    const foot = Math.min(p.keel, q.keel);
    if (k < 2 || k > cuts.length - 4) { m.boxes.push([-w, foot, p.z, w, top, q.z]); continue; }
    for (const s of [-1, 1]) m.boxes.push([s > 0 ? w - 0.17 : -w, 0, p.z, s > 0 ? w : -w + 0.17, top, q.z]);
  }
  if (g.load) m.boxes.push([-0.44, g.floor, g.load[0], 0.44, g.load[2], g.load[1]]);
  return m;
}

/** The canoe's load, from `g.load` [from z, to z, top]: a folded stack, then rolls lying across, each tied with a cord. */
function canoeLoad(m, { g, rope, dyes, n }, level) {
  const [z0, z1, top] = g.load;
  const long = z1 - z0;
  const soft = (c) => (p) => scale3(c, 0.88 + 0.24 * n(p[0] * 7, p[1] * 9, p[2] * 7));
  // The stack: folds of one cloth over each other, each a little out of line.
  const stack = z0 + long * 0.26;
  const layers = level === 0 ? 5 : level === 1 ? 2 : 1;
  const [low, high] = [g.floor, top - 0.03];
  bare(m, () => {
    for (let k = 0; k < layers; k++) {
      const [y0, y1] = [lerp(low, high, k / layers), lerp(low, high, (k + 1) / layers)];
      const shift = level === 2 ? 0 : 0.018 * n(k * 3.1, 1, 0);
      const out = k === layers - 1 ? 0.35 : 0;
      const [x, b] = [0.4 + shift, Math.min(0.03, (y1 - y0) * 0.4)];
      const c = soft(scale3(dyes[0], k % 2 ? 0.88 : 1.04));
      const mid = (y0 + y1) / 2;
      const [a0, a1] = [z0 + 0.03 + shift, stack - 0.01];
      // Rounded folds: each side in two slopes that meet half way up.
      for (const s of [-1, 1]) {
        const e = s * x;
        quadN(m, [e - s * b, y0, a0], [e - s * b, y0, a1], [e, mid, a1], [e, mid, a0], [s, -0.4, 0], c);
        quadN(m, [e, mid, a0], [e, mid, a1], [e - s * b, y1, a1], [e - s * b, y1, a0], [s, 0.4, 0], c);
        const f = s > 0 ? a1 : a0;
        quadN(m, [-x + b, y0, f], [x - b, y0, f], [x - b, y1, f], [-x + b, y1, f], [0, 0, s], (p) => scale3(c(p), 0.86));
        triN(m, [-x + b, y0, f], [-x, mid, f], [-x + b, y1, f], [0, 0, s], c);
        triN(m, [x - b, y0, f], [x, mid, f], [x - b, y1, f], [0, 0, s], c);
      }
      if (k === layers - 1 || out) quadN(m, [-x + b, y1, a0], [x - b, y1, a0], [x - b, y1, a1], [-x + b, y1, a1], [0, 1, 0], c);
    }
  });
  // The rolls: soft and a little squashed, the turns of the cloth to be seen at their ends.
  const rolls = [1, 2, 1, 0].map((c) => dyes[c % dyes.length]);
  const each = (z1 - stack) / rolls.length;
  const seg = [12, 8, 5][level];
  rolls.forEach((dye, i) => {
    const zc = stack + each * (i + 0.5);
    const rz = each * 0.5;
    const h = lerp(0.82, 1, clamp01(0.5 + n(i * 5.3, 2, 2)));
    const cy = lerp(low, top, h / 2);
    const ry = ((top - low) * h) / 2;
    const xs = level === 0 ? [[-0.43, 0.84], [-0.35, 1], [0.35, 1], [0.43, 0.84]] : [[-0.43, 0.94], [0.43, 0.94]];
    const c = soft(dye);
    const pt = (x, k, a) => [x, cy + Math.sin(a) * ry * k, zc + Math.cos(a) * rz * k];
    bare(m, () => {
      const cols = xs.map(([x, k]) => Array.from({ length: seg }, (_, j) => {
        const a = (j / seg) * Math.PI * 2;
        const p = pt(x, k, a);
        return m.vertex(p, [0, Math.sin(a), Math.cos(a)], [0, 0], scale3(c(p), 0.72 + 0.28 * clamp01(0.6 + Math.sin(a))));
      }));
      for (let k = 0; k + 1 < cols.length; k++) for (let j = 0; j < seg; j++) { const jn = (j + 1) % seg; m.quad(cols[k][j], cols[k][jn], cols[k + 1][jn], cols[k + 1][j]); }
      for (const s of [-1, 1]) {
        const turns = level === 0 ? [xs[0][1], 0.6, 0.48, 0] : [xs[0][1], 0];
        for (let q = 0; q + 1 < turns.length; q++) for (let j = 0; j < seg; j++) {
          const [a, b] = [(j / seg) * Math.PI * 2, ((j + 1) / seg) * Math.PI * 2];
          const [r0, r1] = [turns[q], turns[q + 1]];
          const tone = scale3(dye, q % 2 ? 0.5 : 0.95);
          if (r1 === 0) triN(m, pt(s * 0.43, r0, a), pt(s * 0.43, r0, b), pt(s * 0.43, 0, 0), [s, 0, 0], tone);
          else quadN(m, pt(s * 0.43, r0, a), pt(s * 0.43, r0, b), pt(s * 0.43, r1, b), pt(s * 0.43, r1, a), [s, 0, 0], tone);
        }
      }
    });
  });
  // Two cords along the load, over everything.
  if (level === 0) for (const x of [-0.2, 0.2]) box(m, [x - 0.012, top - 0.028, z0 + 0.01], [x + 0.012, top, z1 - 0.01], rope, ['ny']);
}
