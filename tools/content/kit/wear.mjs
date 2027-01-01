// Fine weathering for kit props (the crates and barriers, tools/content/kit/cargo.mjs): wear and dirt as small, soft
// patches laid on a flat face, thin broken lines of edge wear along its edges, and stencilled lettering. All of it is
// geometry with vertex colours, so it stays crisp at any distance; none of it is a picture.
//
// The lead's rule (2026-12-14, the containers' first rust: "pixel camo"): wear is small irregular patches, 5–30 cm,
// with noise edges and two or three tones, gathered at edges and corners; edge wear and chipped paint are thin lines
// along corners; no big flat blotches. So a patch is a fan of two rings round a core: its outline wobbles by noise,
// the outer ring takes the colour of the face under it (the patch fades into the face: no hard edge), the middle ring
// its rim tone, the core its own. A face here is a rectangle in a plane (`face()`); patches and lines are clipped to
// it and lie a fraction of a millimetre off it, in layers (`LIFT`), so two that overlap are never in one plane.
//
// No randomness of its own: callers pass their seeded stream (env/rng.mjs) and a noise (env/noise.mjs).

import { clamp01, mix3, scale3 } from './geom.mjs';

/**
 * How far each kind of layer stands off its face (m): two patch layers, stencils (and nails, a lid line), edge wear
 * (and steel plates). More than 0.5 mm apart: the coplanar check's tolerance.
 */
export const LIFT = { patchA: 0.00052, patchB: 0.00104, stencil: 0.00156, edge: 0.00208 };

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * A face to weather: the rectangle from `o` along `U` for `lu` metres and along `V` for `lv` (unit vectors in its
 * plane), facing `N` (unit, outward). `under(p)` is the face's own colour at a point (a patch's outer ring takes it).
 */
export function face(o, U, V, N, lu, lv, under) {
  return { o, U, V, N, lu, lv, under, flip: dot(cross(U, V), N) < 0 };
}

/** A point of the face at (u, v), `lift` off it. */
export const onFace = (F, u, v, lift = 0) => add(add(add(F.o, F.U, u), F.V, v), F.N, lift);

/** A triangle of vertices already made, wound to face the face's way. */
function tri(m, F, a, b, c) {
  if (F.flip) m.tri(a, c, b);
  else m.tri(a, b, c);
}

/** A flat quad on the face from (u0, v0) to (u1, v1), `lift` off it, one colour or `colour(p)`. */
export function faceQuad(m, F, u0, v0, u1, v1, lift, colour) {
  const col = typeof colour === 'function' ? colour : () => colour;
  const ps = [onFace(F, u0, v0, lift), onFace(F, u1, v0, lift), onFace(F, u1, v1, lift), onFace(F, u0, v1, lift)];
  const i = ps.map((p) => m.vertex(p, F.N, [0, 0], col(p)));
  tri(m, F, i[0], i[1], i[2]);
  tri(m, F, i[0], i[2], i[3]);
}

/**
 * Patch tones by kind: `core` and `rim` are colours (or functions of the colour under them). `wood`/`paint` name what
 * a patch shows; the caller's look gives the colours.
 */
export const TONES = {
  /** Dirt and grime: darker, a little browner, the core darkest. */
  dirt: () => ({ rim: (u) => scale3(u, 0.66), core: (u, d) => mix3(scale3(u, 0.42), d, 0.5) }),
  /** A water stain on bare wood: greyer and a shade lighter, a darker tide line. */
  stain: () => ({ rim: (u) => scale3(mix3(u, [u[1], u[1], u[1]], 0.6), 0.78), core: (u) => scale3(mix3(u, [u[1], u[1], u[1]], 0.55), 1.06) }),
  /** A scuff: lighter, paler. */
  scuff: () => ({ rim: (u) => mix3(u, scale3(u, 1.25), 0.8), core: (u, d) => mix3(u, d, 0.45) }),
  /** Chipped paint: bare material in the core (`d`), a dark rim of the paint's broken edge. */
  chip: () => ({ rim: (u) => scale3(u, 0.62), core: (u, d) => d }),
  /** A rust stain: a brown rim, an orange-brown core. */
  rust: () => ({ rim: (u, d) => mix3(u, scale3(d, 0.7), 0.7), core: (u, d) => d }),
};

/**
 * One soft, irregular patch on face F centred at (cu, cv), radius `r` (m), stretched `aspect` along `angle` (radians
 * from U). `tone`: one of TONES' results; `toneColour`: the colour it brings (the bare wood under paint, the dirt's
 * own). `lift`: LIFT.patchA or patchB. `nz`: a noise3; `key`: a number that makes this patch's outline its own.
 * Clipped to the face's rectangle (inset `edge`).
 */
export function patch(m, F, cu, cv, r, tone, toneColour, lift, nz, key, { aspect = 1, angle = 0, seg = 8, edge = 0.0005 } = {}) {
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  // The centre inside the face; each ring point pulled in along its ray to the face's edge (so the outline stays a
  // star round the centre and no triangle folds over another).
  const c0 = Math.min(F.lu - edge * 2, Math.max(edge * 2, cu));
  const c1 = Math.min(F.lv - edge * 2, Math.max(edge * 2, cv));
  const reach = (du, dv) => {
    let t = Infinity;
    if (du > 1e-9) t = Math.min(t, (F.lu - edge - c0) / du);
    if (du < -1e-9) t = Math.min(t, (edge - c0) / du);
    if (dv > 1e-9) t = Math.min(t, (F.lv - edge - c1) / dv);
    if (dv < -1e-9) t = Math.min(t, (edge - c1) / dv);
    return t;
  };
  const under = (p) => F.under(p);
  const pc = onFace(F, c0, c1, lift);
  const iC = m.vertex(pc, F.N, [0, 0], tone.core(under(pc), toneColour));
  const mid = [];
  const out = [];
  for (let t = 0; t < seg; t++) {
    const a = (t / seg) * Math.PI * 2;
    // The outline wobbles by two octaves of noise round the ring; the rim's own outline wobbles apart from it.
    const wo = 0.42 * nz(Math.cos(a) * 1.7 + key, Math.sin(a) * 1.7 - key, key * 0.37) + 0.2 * nz(Math.cos(a) * 4.1 - key, Math.sin(a) * 4.1 + key, 3.3 + key);
    const wm = 0.35 * nz(Math.cos(a) * 2.3 + key * 1.3, Math.sin(a) * 2.3, 7.1 - key);
    const x = Math.cos(a) * aspect;
    const y = Math.sin(a) / aspect;
    const du = x * ca - y * sa;
    const dv = x * sa + y * ca;
    const len = Math.hypot(du, dv);
    const ro = Math.min(r * len * (1 + wo), reach(du / len, dv / len));
    const rm = Math.min(r * len * 0.55 * (1 + wm), ro * 0.85);
    const pm = onFace(F, c0 + (du / len) * rm, c1 + (dv / len) * rm, lift);
    const po = onFace(F, c0 + (du / len) * ro, c1 + (dv / len) * ro, lift);
    mid.push(m.vertex(pm, F.N, [0, 0], tone.rim(under(pm), toneColour)));
    out.push(m.vertex(po, F.N, [0, 0], under(po)));
  }
  for (let t = 0; t < seg; t++) {
    const t1 = (t + 1) % seg;
    tri(m, F, iC, mid[t], mid[t1]);
    tri(m, F, mid[t], out[t], out[t1]);
    tri(m, F, mid[t], out[t1], mid[t1]);
  }
}

/**
 * A centre for a patch of radius r on face F, gathered at its edges and corners: `edgeBias` of them hug an edge (more
 * on the edges `weights` favours: [v = 0, u = lu, v = lv, u = 0]; the bottom for dirt), a third of those in a corner.
 */
export function nearEdge(F, r, rand, { edgeBias = 0.75, weights = [1, 1, 1, 1] } = {}) {
  if (!rand.chance(edgeBias)) return [rand.range(0, F.lu), rand.range(0, F.lv)];
  const inset = () => r * (0.15 + 0.85 * rand.next() ** 1.6);
  if (rand.chance(0.33)) {
    const cu = rand.chance(0.5) ? inset() : F.lu - inset();
    const cv = rand.chance(weights[0] / (weights[0] + weights[2])) ? inset() : F.lv - inset();
    return [cu, cv];
  }
  const total = weights.reduce((a, b) => a + b, 0);
  let x = rand.next() * total;
  let e = 0;
  while (e < 3 && x > weights[e]) x -= weights[e++];
  const along = (len) => rand.range(0, len);
  return [[along(F.lu), inset()], [F.lu - inset(), along(F.lv)], [along(F.lu), F.lv - inset()], [inset(), along(F.lv)]][e];
}

/** A patch radius, 2.5–15 cm (5–30 cm across), the small ones commonest. */
export const patchRadius = (rand, scale = 1) => (0.025 + 0.125 * rand.next() ** 2.2) * scale;

/**
 * Scatter `count` patches over face F (edge-gathered), alternating the two patch layers so overlapping ones stand
 * apart; patches of one layer that would overlap are moved or dropped. `kinds`: [{ tone, colour, weight, aspect?,
 * angle?, scale? }].
 */
export function scatter(m, F, count, kinds, rand, nz, { edgeBias = 0.75, weights, scale = 1 } = {}) {
  const placed = [[], []];
  const total = kinds.reduce((a, k) => a + (k.weight ?? 1), 0);
  for (let i = 0; i < count; i++) {
    let x = rand.next() * total;
    let kind = kinds[0];
    for (const k of kinds) {
      x -= k.weight ?? 1;
      if (x <= 0) {
        kind = k;
        break;
      }
    }
    const r = Math.min(patchRadius(rand, scale * (kind.scale ?? 1)), Math.min(F.lu, F.lv) * 0.45);
    const layer = i % 2;
    for (let tries = 0; tries < 6; tries++) {
      const [cu, cv] = nearEdge(F, r, rand, { edgeBias, weights });
      const aspect = kind.aspect ?? 1 + rand.range(-0.3, 0.45);
      // Its reach: stretched by its aspect, wobbled by its outline's noise (at most about 1.62 × r).
      const reach = r * Math.max(aspect, 1 / aspect) * 1.65;
      if (placed[layer].some(([u, v, rr]) => Math.hypot(u - cu, v - cv) < rr + reach)) continue;
      placed[layer].push([cu, cv, reach]);
      patch(m, F, cu, cv, r, kind.tone, kind.colour, layer ? LIFT.patchB : LIFT.patchA, nz, i * 7.31 + rand.next() * 50, { aspect, angle: kind.angle ?? rand.range(0, Math.PI) });
      break;
    }
  }
}

/**
 * Edge wear: a thin broken line along one edge of face F (0: v = 0, 1: u = lu, 2: v = lv, 3: u = 0), `width` at
 * most (m), worn `colour` at the edge fading into the face inward. Noise breaks it into runs; `amount` 0–1 how much
 * of the edge is worn. Steps of about `step` along the edge.
 */
export function edgeWear(m, F, edge, width, colour, amount, nz, key, { step = 0.04, from = 0, to = 1 } = {}) {
  const len = edge % 2 ? F.lv : F.lu;
  const a0 = len * from;
  const a1 = len * to;
  const n = Math.max(2, Math.round((a1 - a0) / step));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const s = a0 + ((a1 - a0) * i) / n;
    // How worn here: a slow noise for the runs, a quicker one for the line's ragged inner edge.
    const run = nz(s * 6.3 + key, key * 0.7, 1.9) * 0.5 + 0.5 - (1 - amount);
    const w = run > 0 ? width * clamp01(run * 3) * (0.55 + 0.45 * (nz(s * 31 + key, 4.4, key) * 0.5 + 0.5)) : 0;
    pts.push([s, w]);
  }
  const P = (s, d) => {
    const [u, v] = [[s, d], [F.lu - d, s], [s, F.lv - d], [d, s]][edge];
    return onFace(F, u, v, LIFT.edge);
  };
  let prev = null;
  for (let i = 0; i < pts.length; i++) {
    const [s, w] = pts[i];
    if (w < 0.0008) {
      prev = null;
      continue;
    }
    const pe = P(s, 0.0004);
    const pi = P(s, w);
    // The worn line at the edge, the face's own colour at its inner edge (soft).
    const cur = [m.vertex(pe, F.N, [0, 0], mix3(F.under(pe), colour, 0.85)), m.vertex(pi, F.N, [0, 0], F.under(pi))];
    if (prev) {
      // Wound by the edge's direction round the face.
      if (edge === 0 || edge === 3) {
        tri(m, F, prev[0], cur[0], cur[1]);
        tri(m, F, prev[0], cur[1], prev[1]);
      } else {
        tri(m, F, prev[0], prev[1], cur[1]);
        tri(m, F, prev[0], cur[1], cur[0]);
      }
    }
    prev = cur;
  }
}

// ---------------------------------------------------------------- stencils

// A 5 × 7 stencil alphabet (rows top to bottom; '#' paint).
const GLYPHS = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.####', '#....', '#....', '#.###', '#...#', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  0: ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  1: ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  2: ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  3: ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  4: ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  5: ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  6: ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  7: ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  8: ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  9: ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
  '/': ['....#', '....#', '...#.', '..#..', '.#...', '#....', '#....'],
  '^': ['..#..', '.###.', '#.#.#', '..#..', '..#..', '..#..', '..#..'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
};

/** How wide `text` is at letter height `h` (m). */
export const stencilWidth = (text, h) => text.length * (h / 7) * 6 - (h / 7);

/**
 * Stencilled `text` on face F, its lower left at (u, v), letters `h` tall (m), in `colour`, worn: `wear` 0–1 of the
 * paint's runs are broken or gone (by noise, so the gaps gather). Each row of a letter is one quad per run of paint.
 */
export function stencil(m, F, text, u, v, h, colour, wear, nz, key) {
  const px = h / 7;
  let x = u;
  for (const ch of text.toUpperCase()) {
    const g = GLYPHS[ch] ?? GLYPHS[' '];
    // Runs of paint per row, then runs that repeat down the rows merged into one rectangle (a letter's strokes).
    const runs = g.map((row) => {
      const out = [];
      let i = 0;
      while (i < 5) {
        if (row[i] !== '#') {
          i++;
          continue;
        }
        let j = i;
        while (j < 5 && row[j] === '#') j++;
        out.push([i, j]);
        i = j;
      }
      return out;
    });
    const used = runs.map((r) => r.map(() => false));
    runs.forEach((row, ri) => {
      row.forEach(([i, j], k) => {
        if (used[ri][k]) return;
        let rb = ri;
        for (;;) {
          const nk = runs[rb + 1]?.findIndex(([a, b], q) => a === i && b === j && !used[rb + 1][q]) ?? -1;
          if (nk < 0) break;
          used[rb + 1][nk] = true;
          rb++;
        }
        const y1 = v + (7 - ri) * px;
        const y0 = v + (6 - rb) * px + px * 0.08;
        const a = x + i * px;
        const b = x + j * px - px * 0.08;
        const worn = nz(a * 23 + key, y0 * 23, key * 0.13) * 0.5 + 0.5;
        if (worn > 1 - wear * 0.55) {
          // Gone, or only part of it left.
          if (worn < 1 - wear * 0.3) {
            if (b - a > y1 - y0) faceQuad(m, F, a, y0, a + (b - a) * 0.5, y1, LIFT.stencil, colour);
            else faceQuad(m, F, a, y0 + (y1 - y0) * 0.45, b, y1, LIFT.stencil, colour);
          }
        } else faceQuad(m, F, a, y0, b, y1, LIFT.stencil, (p) => mix3(F.under(p), colour, 0.82 + 0.18 * (nz(p[0] * 9, p[1] * 9, p[2] * 9 + key) * 0.5 + 0.5)));
      });
    });
    x += px * 6;
  }
}
