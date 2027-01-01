// The manor kit (kit-prop family `manor`): a tall pointed window with a real opening, a wooden balustrade with turned
// balusters, a wall bookcase as high as a storey with its ladder, a great chandelier, a longcase clock, curtains and a weeping willow for its grounds. Each fills its bounds, [-w/2, w/2] × [0, h] × [-d/2, d/2], and collides as its own boxes.

import { rng } from '../env/rng.mjs';
import { noise3 } from '../env/noise.mjs';
import { norm } from '../env/mesh.mjs';
import { Mesh, bar, bare, box, clamp01, groundShade, hex, lathe, mix3, quadN, scale3, triN } from './geom.mjs';
import { detailCoords } from './glb.mjs';
import { lit } from './roads.mjs';
import { fill, tube } from './vessel.mjs';

/** The right half of a pointed arch over a light `a` to each side of `cx`, from the springing up: `n` + 1 points. */
const halfArch = (cx, a, spring, n) => Array.from({ length: n + 1 }, (_, i) => {
  const t = ((Math.PI / 3) * i) / n;
  return [cx - a + 2 * a * Math.cos(t), spring + 2 * a * Math.sin(t)];
});

/**
 * A wall bay with a tall pointed window: dressed stone round one opening, two lights under a round eye with four
 * petals, dark glazing bars; no glass (a pane in the wall fills it), so one sees through. Settings `g`: `light` (half
 * the opening's width, m), `sill` and `spring` (heights, m), `wall` (the stone's depth), `bars` (glazing bars' pitch).
 */
export function pointedWindowMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const n = noise3(seed);
  const r = rng(seed);
  const stone = hex(look.stone);
  const lead = hex(look.lead);
  const X = w / 2;
  const Z = g.wall / 2;
  const { light: a, sill, spring } = g;
  const N = [8, 5, 4][level];
  const tone = (k = 1) => (p) => scale3(stone, k * groundShade(p[1], 0.3, 0.82) * (0.94 + 0.1 * clamp01(n(p[0] * 0.4, p[1] * 0.4, p[2] * 0.4) * 0.5 + 0.5)));
  const courses = Array.from({ length: 24 }, () => 0.93 + r.next() * 0.12);
  // The opening steps in once: its edge on the wall's face, and the narrower one through the middle.
  const step = 0.1;
  const curve = (grow) => [[a + grow, sill - (grow ? 0 : 0)], ...halfArch(0, a + grow, spring, N)];
  const face = curve(step);
  const inner = curve(0);
  const top = face[face.length - 1][1];
  for (const dir of [-1, 1]) {
    const z = dir * Z;
    const zi = dir * (Z - step);
    const q = (x0, y0, x1, y1, c) => x1 > x0 && y1 > y0 && quadN(m, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, dir], c);
    q(-X, 0, X, sill, tone());
    for (const s of [-1, 1]) {
      // The jambs in courses, near only; then the wall over the arch, a strip to each stretch of its curve.
      const from = a + step;
      const c = level === 0 ? 7 : 1;
      for (let i = 0; i < c; i++) {
        const y0 = sill + ((spring - sill) * i) / c;
        const y1 = sill + ((spring - sill) * (i + 1)) / c;
        q(s < 0 ? -X : from, y0, s < 0 ? -from : X, y1, tone(level === 0 ? courses[i + (s < 0 ? 0 : 8)] : 1));
      }
      q(s < 0 ? -X : from, spring, s < 0 ? -from : X, h, tone());
      for (let i = 1; i < face.length - 1; i++) {
        const [x0, y0] = face[i];
        const [x1, y1] = face[i + 1];
        quadN(m, [s * x0, y0, z], [s * x1, y1, z], [s * x1, h, z], [s * x0, h, z], [0, 0, dir], tone());
      }
      // The two steps of the reveal: out to the face's edge, then a flat ring back to the middle's.
      for (let i = 0; i < face.length - 1; i++) {
        const [p, p2, b, b2] = [face[i], face[i + 1], inner[i], inner[i + 1]];
        const mid = [-(p[0] + p2[0]) * s, -(p[1] + p2[1] - 2 * spring) * (i ? 1 : 0), 0];
        const k = tone(level === 0 ? 1.04 * courses[(i * 5) % 24] : 1.04);
        quadN(m, [s * p[0], p[1], z], [s * p2[0], p2[1], z], [s * p2[0], p2[1], zi], [s * p[0], p[1], zi], mid, k);
        quadN(m, [s * p[0], p[1], zi], [s * p2[0], p2[1], zi], [s * b2[0], b2[1], zi], [s * b[0], b[1], zi], [0, 0, dir], k);
        if (dir > 0) quadN(m, [s * b[0], b[1], zi], [s * b2[0], b2[1], zi], [s * b2[0], b2[1], -zi], [s * b[0], b[1], -zi], mid, k);
      }
    }
    // A moulding over the arch and a sill that stands proud of the wall (both to the piece's full depth).
    if (level < 2) {
      const o = curve(step + 0.13);
      const t = d / 2 - Z;
      for (const s of [-1, 1]) for (let i = 1; i < o.length - 1; i++) bar(m, [s * o[i][0], o[i][1], z + dir * t / 2], [s * o[i + 1][0], o[i + 1][1], z + dir * t / 2], t, tone(1.08), { ends: i === 1, up: [0, 0, 1] });
    }
    box(m, [-a - 0.3, sill - 0.16, dir > 0 ? Z : -d / 2], [a + 0.3, sill, dir > 0 ? d / 2 : -Z], tone(1.08), [dir > 0 ? 'nz' : 'pz']);
  }
  // The wall's own ends, top and foot, and the sill through it.
  box(m, [-X, 0, -Z], [X, h, Z], tone(), ['pz', 'nz']);
  quadN(m, [-a - step, sill, -Z], [a + step, sill, -Z], [a + step, sill, Z], [-a - step, sill, Z], [0, 1, 0], tone(1.05));
  // Tracery: a post, two pointed lights, an eye that touches all three arches (its radius half the light's), four petals.
  const t = g.tracery;
  const run = (pts, k, c, closed = false) => pts.forEach((p, i) => {
    const e = pts[i + 1] ?? (closed ? pts[0] : null);
    if (e) bar(m, [p[0], p[1], 0], [e[0], e[1], 0], k, c, { up: [0, 0, 1] });
  });
  box(m, [-t / 2, sill, -t / 2], [t / 2, spring, t / 2], tone(1.05), ['py', 'ny']);
  for (const s of [-1, 1]) {
    const half = halfArch(a / 2, a / 2, spring, Math.max(3, N - 3));
    run(half.map(([x, y]) => [s * x, y]), t, tone(1.05));
    run(half.map(([x, y]) => [s * (a - x), y]), t, tone(1.05));
  }
  const eye = [0, spring + a * Math.sqrt(1.25)];
  const ring = (cx, cy, rad, k, seg, from = 0, to = Math.PI * 2) => Array.from({ length: seg + (to - from < 6 ? 1 : 0) }, (_, i) => [cx + rad * Math.cos(from + ((to - from) * i) / seg), cy + rad * Math.sin(from + ((to - from) * i) / seg)]);
  run(ring(eye[0], eye[1], a / 2, t, [14, 10, 8][level]), t, tone(1.05), true);
  if (level === 0) {
    for (let k = 0; k < 4; k++) {
      const u = (k * Math.PI) / 2 + Math.PI / 4;
      const p = a * 0.24;
      run(ring(eye[0] + p * Math.cos(u), eye[1] + p * Math.sin(u), p * 0.92, t, 5, u - 2.3, u + 2.3), t * 0.55, tone(1.05));
    }
  }
  // Glazing bars: one upright to a light, the rest across, as wide as the light is there.
  const wide = (y) => (y <= spring ? a / 2 : Math.sqrt(Math.max(0, a * a - (y - spring) ** 2)) - a / 2);
  const b = 0.035;
  const pitch = level === 0 ? g.bars : g.bars * 2;
  if (level < 2) {
    for (const s of [-1, 1]) {
      const cx = (s * a) / 2;
      box(m, [cx - b / 2, sill, -b / 2], [cx + b / 2, spring + (a * Math.sqrt(3)) / 2 - 0.05, b / 2], () => lead, ['py', 'ny']);
      for (let y = sill + pitch; y < spring + a * 0.75; y += pitch) {
        const x = wide(y);
        box(m, [cx - x, y - b / 2, -b / 2], [cx + x, y + b / 2, b / 2], () => lead, ['px', 'nx']);
      }
    }
  }
  // Collision: wall under the sill, the sill, the head, the post, the tracery (a round passes where no stone is drawn, a body never),
  // jambs, and the arch in steps to a side that hold its curve, each with the moulding that stands proud of it.
  const S = [
    [-X, 0, -Z, X, sill, Z], [-a - 0.3, sill - 0.16, -d / 2, a + 0.3, sill, d / 2], [-X, top, -Z, X, h, Z],
    [-t / 2, sill, -t / 2, t / 2, spring, t / 2], [-a, spring, -t / 2, a, top, t / 2],
  ];
  const steps = 7;
  for (const s of [-1, 1]) {
    const add = (x, y0, y1) => S.push([Math.min(s * x, s * X), y0, -Z, Math.max(s * x, s * X), y1, Z]);
    add(a, sill, spring);
    for (let i = 0; i < steps; i++) {
      const y0 = spring + ((top - spring) * i) / steps;
      const y1 = spring + ((top - spring) * (i + 1)) / steps;
      const x = (y) => Math.max(0, Math.sqrt(Math.max(0, 4 * a * a - (y - spring) ** 2)) - a);
      add(x(y1), y0, y1);
      const [near, far] = [x(y1) + step, x(y0) + step + 0.13 * 1.6];
      S.push([Math.min(s * near, s * far), y0, -d / 2, Math.max(s * near, s * far), y1, d / 2]);
    }
  }
  m.boxes = S;
  return m;
}

/**
 * A wooden balustrade for a gallery's edge: turned balusters between a foot rail and a moulded handrail, half a newel
 * post at each end so two pieces in a row share one whole post. Settings `g`: `post` (a whole post's width, m),
 * `pitch` (between balusters, m), `turn` (a baluster's greatest width, m).
 */
export function balustradeMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const up = [];
  const n = noise3(seed);
  const wood = hex(look.wood);
  const tone = (k = 1) => (p) => scale3(wood, k * groundShade(p[1], 0.2, 0.75) * (0.88 + 0.2 * clamp01(n(p[0] * 9, p[1] * 1.5, p[2] * 9) * 0.5 + 0.5)));
  const X = w / 2;
  const D = d / 2;
  const half = g.post / 2;
  const [foot, rail, cap] = [0.1, 0.13, 0.05];
  const under = h - rail;
  const inX = X - half;
  // Posts: a plinth, the shaft, a cap as deep as the piece; their outer ends are left open only where the next piece hides them: never.
  for (const s of [-1, 1]) {
    const bx = (y0, y1, z, back, k) => box(m, [s < 0 ? -X : inX - back, y0, -z], [s < 0 ? -inX + back : X, y1, z], tone(k), y0 === 0 ? ['ny'] : []);
    const from = m.vertexCount;
    bx(0, 0.2, D * 0.92, 0.015, 0.94);
    bx(0.2, h - cap, D * 0.78, 0, 1);
    up.push([from, m.vertexCount]);
    bx(h - cap, h, D, 0.02, 1.08);
  }
  // Foot rail and handrail (three boxes: a wide flat top on a narrower bed).
  box(m, [-inX, 0, -D * 0.6], [inX, foot, D * 0.6], tone(0.95), ['px', 'nx', 'ny']);
  box(m, [-inX, h - 0.06, -D * 0.92], [inX, h - 0.008, D * 0.92], tone(1.08), ['px', 'nx']);
  box(m, [-inX, under, -D * 0.6], [inX, h - 0.06, D * 0.6], tone(0.98), ['px', 'nx', 'py']);
  const span = inX * 2;
  const turnedFrom = m.vertexCount;
  const count = Math.round(span / g.pitch);
  const T = g.turn / 2;
  const H = under - foot;
  // Square foot and head, a ring, a vase, a long neck.
  const profile = [[T * 0.62, 0.15], [T * 0.95, 0.18], [T * 0.6, 0.22], [T, 0.36], [T * 0.5, 0.66], [T * 0.8, 0.8], [T * 0.6, 0.84]].map(([x, y]) => [x, foot + H * y]);
  for (let i = 0; i < count; i++) {
    const x = -inX + (span * (i + 0.5)) / count;
    if (level === 2) {
      box(m, [x - T * 0.6, foot, -T * 0.6], [x + T * 0.6, under, T * 0.6], tone(), ['py', 'ny']);
      continue;
    }
    const e = T * 0.85;
    box(m, [x - e, foot, -e], [x + e, foot + H * 0.15, e], tone(), ['ny']);
    box(m, [x - e, foot + H * 0.84, -e], [x + e, under, e], tone(), ['py']);
    const from = m.vertexCount;
    lathe(m, level === 0 ? profile : [profile[0], profile[3], profile[4], profile[6]], level === 0 ? 6 : 4, (p) => tone()([p[0] + x, p[1], p[2]]));
    for (let v = from * 3; v < m.P.length; v += 3) m.P[v] += x;
  }
  grainUp(m, [...up, [turnedFrom, m.vertexCount]]);
  // Collision: posts, rails and each baluster (rounds pass between, players don't).
  m.boxes = [[-X, 0, -D, 0.02 - inX, h, D], [inX - 0.02, 0, -D, X, h, D], [-inX, 0, -D * 0.6, inX, foot, D * 0.6], [-inX, under, -D * 0.92, inX, h, D * 0.92]];
  for (let i = 0; i < count; i++) {
    const x = -inX + (span * (i + 0.5)) / count;
    m.boxes.push([x - T * 0.8, foot, -T * 0.8, x + T * 0.8, under, T * 0.8]);
  }
  return m;
}

/**
 * The balustrade's whole newel post, for a free end, a corner or a junction: it stands with its middle on the end of a
 * length and takes that length's half post into itself, so nothing shows twice. A plinth, the shaft, a collar, a cap
 * with a low pyramid, as the half posts have them and a little stouter and higher.
 */
export function balustradePostMesh(seed, size, g, look, level) {
  const [w, h] = size;
  const m = new Mesh();
  const n = noise3(seed);
  const wood = hex(look.wood);
  const tone = (k = 1) => (p) => scale3(wood, k * groundShade(p[1], 0.2, 0.75) * (0.88 + 0.2 * clamp01(n(p[0] * 9, p[1] * 1.5, p[2] * 9) * 0.5 + 0.5)));
  const W = w / 2;
  const S = W - 0.015;
  const cap = h - 0.05;
  const block = (r, y0, y1, k, skip = []) => box(m, [-r, y0, -r], [r, y1, r], tone(k), skip);
  block(W, 0, 0.24, 0.94, ['ny']);
  block(S, 0.24, cap - 0.05, 1, ['ny', 'py']);
  const upright = m.vertexCount;
  if (level === 0) block(S + 0.008, cap - 0.17, cap - 0.14, 1.05);
  block(W, cap - 0.05, level === 2 ? h : cap, 1.08, level === 2 ? [] : ['py']);
  const top = [[-W, cap, -W], [W, cap, -W], [W, cap, W], [-W, cap, W]];
  const slope = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  for (let i = 0; i < 4 && level < 2; i++) {
    const [x, z] = slope[i];
    triN(m, top[i], top[(i + 1) % 4], [0, h, 0], norm([x * 0.3, 1, z * 0.3]), tone(1.1));
  }
  grainUp(m, [[0, upright]]);
  m.boxes = [[-W, 0, -W, W, h, W]];
  return m;
}

/** The detail picture's coordinates of a piece whose corners in `runs` (from, to) are upright timber: the grain runs up them. */
function grainUp(m, runs) {
  m.detail = [];
  for (let v = 0; v < m.vertexCount; v++) {
    const [u, w] = detailCoords(m.P[v * 3], m.P[v * 3 + 1], m.P[v * 3 + 2], [m.N[v * 3], m.N[v * 3 + 1], m.N[v * 3 + 2]]);
    m.detail.push(...(runs.some(([a, b]) => v >= a && v < b) ? [w, u] : [u, w]));
  }
}

/** Bindings: two sets in three red-brown and dark leather, one in three pale (vellum, paper), so that dark clothes still stand out before them. */
const BINDINGS = { leather: ['#7c3f28', '#8a4a30', '#6b3524', '#93573a', '#5e3a28', '#7a3026', '#4a4632'], pale: ['#d6c69c', '#c9b384', '#bb9c68', '#d0bc96'] };

const binding = (r) => {
  const of = r.next() < 0.36 ? BINDINGS.pale : BINDINGS.leather;
  return hex(of[Math.floor(r.next() * of.length)]);
};

/**
 * A wall bookcase as high as a storey: a panelled base, open shelves full of books in light bindings, a stepped cornice.
 * Its back is flat, at -Z. Settings `g`: `bays`, `shelves`, `base` (the panelled base's height, m), `fill` (share of a
 * shelf that holds books).
 */
export function bookwallMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const r = rng(seed);
  const n = noise3(seed);
  const wood = hex(look.wood);
  const tone = (k = 1) => (p) => scale3(wood, k * groundShade(p[1], 0.3, 0.75) * (0.9 + 0.16 * clamp01(n(p[0] * 3, p[1] * 1.2, p[2] * 6) * 0.5 + 0.5)));
  const up = [];
  const upright = (draw) => { const from = m.vertexCount; draw(); up.push([from, m.vertexCount]); };
  const X = w / 2;
  const back = -d / 2;
  const front = d / 2 - 0.1;
  const deep = front - 0.03;
  const [post, plinth, cornice] = [0.09, 0.14, 0.24];
  const top = h - cornice;
  // Base with raised panels, a moulded shelf over it, the cornice in two steps, the back in shadow.
  box(m, [-X + 0.02, 0, back], [X - 0.02, plinth, d / 2 - 0.02], tone(0.8), ['ny', 'nz']);
  box(m, [-X + 0.04, plinth, back], [X - 0.04, g.base, front + 0.03], tone(0.95), ['ny', 'py', 'nz']);
  box(m, [-X + 0.01, g.base, back], [X - 0.01, g.base + 0.05, d / 2 - 0.02], tone(1.15), level === 2 ? ['nz', 'ny'] : ['nz']);
  box(m, [-X + 0.03, top, back], [X - 0.03, top + 0.12, front + 0.04], tone(1), ['nz', 'py']);
  box(m, [-X, top + 0.12, back], [X, h, d / 2], tone(1.12), ['nz']);
  quadN(m, [-X + 0.06, g.base, back + 0.05], [X - 0.06, g.base, back + 0.05], [X - 0.06, top, back + 0.05], [-X + 0.06, top, back + 0.05], [0, 0, 1], scale3(wood, 0.28));
  const pitch = (w - 0.08 - post) / g.bays;
  const x0 = -X + 0.04;
  for (let b = 0; b <= g.bays; b++) {
    const x = x0 + b * pitch;
    upright(() => box(m, [x, g.base + 0.05, back], [x + post, top, front + (level ? 0 : 0.012)], tone(1.02), ['ny', 'py', 'nz']));
  }
  const rise = (top - g.base - 0.05) / g.shelves;
  for (let b = 0; b < g.bays; b++) {
    const a = x0 + b * pitch + post;
    const z = x0 + (b + 1) * pitch;
    if (level < 2) {
      const f = front + 0.03;
      const [ya, yb, e] = [plinth + 0.09, g.base - 0.08, 0.05];
      const O = [[a, ya], [z, ya], [z, yb], [a, yb]];
      const I = [[a + e, ya + e], [z - e, ya + e], [z - e, yb - e], [a + e, yb - e]];
      for (let k = 0; k < 4; k++) quadN(m, [...O[k], f + 0.002], [...O[(k + 1) % 4], f + 0.002], [...I[(k + 1) % 4], f + 0.02], [...I[k], f + 0.02], [0, 0, 1], tone(k === 0 ? 1.3 : k === 2 ? 0.6 : 0.85));
      quadN(m, ...I.map(([x, y]) => [x, y, f + 0.02]), [0, 0, 1], tone(1.08));
    }
    for (let s = 0; s < g.shelves; s++) {
      const y = g.base + 0.05 + s * rise;
      if (s > 0) box(m, [a, y - 0.035, level === 2 ? deep - 0.02 : back + 0.05], [z, y, front], tone(1.1), ['px', 'nx', 'nz', ...(level === 2 ? ['py', 'ny'] : [])]);
      if (level === 2) {
        const mid = (a + z) / 2;
        for (const [p, q] of [[a, mid], [mid, z]]) quadN(m, [p, y, deep - 0.03], [q, y, deep - 0.03], [q, y + rise * 0.74, deep - 0.03], [p, y + rise * 0.74, deep - 0.03], [0, 0, 1], scale3(binding(r), 0.72 + 0.1 * r.next()));
        continue;
      }
      const end = a + (z - a) * Math.min(1, g.fill + r.next() * (1 - g.fill) * 1.6);
      const wide = level === 0 ? 0.085 : 0.3;
      let set = null;
      for (let x = a + 0.006; x < end - 0.03;) {
        // Sets of one binding stand together.
        if (!set || r.next() < 0.3) set = { c: binding(r), t: 0.62 + r.next() * 0.24, w: wide * (0.7 + r.next() * 0.65), gilt: r.next() < 0.6 };
        const wd = Math.min(end - x, set.w);
        const hh = rise * (set.t + r.next() * 0.03);
        const zf = deep - 0.015 - r.next() * 0.03;
        const c = scale3(set.c, 0.82 + r.next() * 0.26);
        const q = [x, x + wd - (level ? 0.012 : 0.006)];
        // The spine is lighter up its middle, so a row reads as round backs.
        quadN(m, [q[0], y, zf], [q[1], y, zf], [q[1], y + hh, zf], [q[0], y + hh, zf], [0, 0, 1], (p) => scale3(c, (p[0] > q[0] + 0.001 ? 0.62 : 1.05) * (p[1] > y + 0.01 ? 1 : 0.8)));
        if (level === 0) {
          if (y + hh < 1.75) quadN(m, [q[0], y + hh, zf], [q[1], y + hh, zf], [q[1], y + hh, zf - 0.16], [q[0], y + hh, zf - 0.16], [0, 1, 0], scale3(hex('#cbbd98'), 0.7));
          if (set.gilt && wd > 0.05) quadN(m, [q[0], y + hh * 0.72, zf + 0.004], [q[1], y + hh * 0.72, zf + 0.004], [q[1], y + hh * 0.83, zf + 0.004], [q[0], y + hh * 0.83, zf + 0.004], [0, 0, 1], scale3(mix3(c, hex('#c8a45a'), 0.45), 0.8));
        }
        x += wd;
      }
    }
  }
  grainUp(m, up);
  m.boxes = [[-X, 0, -d / 2, X, h, d / 2]];
  return m;
}

/** A library ladder leaning on a bookcase: its foot at +Z on two small wheels, its head at -Z with hooks for the rail. */
export function libraryLadderMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const wood = hex(look.wood);
  const brass = hex(look.brass);
  const X = w / 2;
  const tone = (k = 1) => (p) => scale3(wood, k * groundShade(p[1], 0.3, 0.8));
  const at = (t) => [0.05 + (h - 0.1) * t, d / 2 - 0.09 - (d - 0.16) * t];
  const beam = (x0, x1, t0, t1, deep, c) => {
    const [[y0, z0], [y1, z1]] = [at(t0), at(t1)];
    const P = (x, y, z, k) => [x, y, z + k * deep];
    for (const s of [-1, 1]) quadN(m, P(x0, y0, z0, s), P(x1, y0, z0, s), P(x1, y1, z1, s), P(x0, y1, z1, s), [0, 0, s], c);
    for (const [x, s] of [[x0, -1], [x1, 1]]) quadN(m, P(x, y0, z0, -1), P(x, y0, z0, 1), P(x, y1, z1, 1), P(x, y1, z1, -1), [s, 0, 0], c);
  };
  beam(-X, -X + 0.045, 0, 1, 0.045, tone());
  beam(X - 0.045, X, 0, 1, 0.045, tone());
  grainUp(m, []);
  const runs = [[0, m.vertexCount]];
  for (let i = 1; i <= g.steps; i++) {
    const [y, z] = at(i / (g.steps + 0.7));
    box(m, [-X + 0.04, y - 0.015, z - 0.06], [X - 0.04, y + 0.015, z + 0.075], tone(1.15), level === 2 ? ['px', 'nx', 'nz', 'ny'] : ['px', 'nx']);
  }
  if (level === 0) for (const s of [-1, 1]) {
    const x = s * (X - 0.022);
    box(m, [x - 0.02, 0, d / 2 - 0.11], [x + 0.02, 0.09, d / 2], scale3(brass, 0.5), []);
    box(m, [x - 0.018, h - 0.1, -d / 2], [x + 0.018, h, -d / 2 + 0.05], brass, []);
  }
  grainUp(m, runs);
  return m;
}

/**
 * A great chandelier: two iron rings on straps from one hook, candles on dishes round both, a spike below. It stands on its
 * spike's tip like every piece on y = 0. Its flames shine at night (`lit`: the family's `panes`).
 */
export function manorChandelierMesh(seed, size, g, look, level) {
  const [w, h] = size;
  const m = new Mesh();
  const r = rng(seed);
  const iron = hex(look.iron);
  const wax = hex('#e6d9b8');
  const seg = [16, 8, 8][level];
  const R = w / 2;
  const [Y0, Y1] = [0.42, 0.98];
  const tone = (k = 1) => (p, nn) => scale3(iron, k * (nn && nn[1] > 0.5 ? 1.35 : 0.9 + 0.12 * Math.sin(p[0] * 5 + p[2] * 3)));
  const ring = (rad, y, tall, thick) => {
    for (let i = 0; i < seg; i++) {
      const [a, b] = [(i / seg) * Math.PI * 2, ((i + 1) / seg) * Math.PI * 2];
      const P = (q, k, yy) => [Math.cos(q) * k, yy, Math.sin(q) * k];
      const mid = [Math.cos((a + b) / 2), 0, Math.sin((a + b) / 2)];
      quadN(m, P(a, rad, y), P(b, rad, y), P(b, rad, y + tall), P(a, rad, y + tall), mid, tone());
      quadN(m, P(a, rad - thick, y), P(b, rad - thick, y), P(b, rad - thick, y + tall), P(a, rad - thick, y + tall), mid.map((v) => -v), tone(0.8));
      if (level < 2) for (const [yy, s] of level === 0 ? [[y, -1], [y + tall, 1]] : [[y, -1]]) quadN(m, P(a, rad, yy), P(b, rad, yy), P(b, rad - thick, yy), P(a, rad - thick, yy), [0, s, 0], tone());
    }
  };
  const dish = 0.085;
  ring(R, Y0, 0.13, 0.05);
  ring(R * 0.52, Y1, 0.1, 0.04);
  const t = 0.028;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 8;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const P = (k, y) => [c * k, y, s * k];
    bar(m, P(0.06, Y0 + 0.06), P(R - 0.03, Y0 + 0.06), t * 1.4, tone(0.9));
    bar(m, P(R - 0.03, Y0 + 0.1), P(R * 0.52 - 0.02, Y1 + 0.05), t, tone(0.9));
    bar(m, P(R * 0.52 - 0.02, Y1 + 0.05), P(0.04, h - 0.2), t, tone(0.9));
  }
  lathe(m, [[0.005, 0], [0.07, 0.2], [0.13, 0.3], [0.1, 0.42], [0.05, 0.55], [0.05, h - 0.28], [0.09, h - 0.2], [0.03, h - 0.08], [0.03, h]].filter((_, i) => level === 0 || i % 2 === 0), [8, 5, 4][level], tone());
  const candle = (x, y, z) => {
    const tall = 0.17 + r.next() * 0.08;
    const c = level === 2 ? 0.03 : 0.024;
    if (level === 0) for (const s of [1, -1]) {
      const ids = Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * Math.PI * 2; return [x + Math.cos(a) * dish * 0.95, y + (s > 0 ? 0.03 : 0.028), z + Math.sin(a) * dish * 0.95]; });
      for (let i = 1; i < 4; i++) triN(m, ids[0], ids[i], ids[i + 1], [0, s, 0], tone(1.1)([0, 0, 0]));
    }
    box(m, [x - c, y + 0.02, z - c], [x + c, y + tall, z + c], (p) => scale3(wax, p[1] > y + 0.1 ? 1 : 0.72), level === 0 ? ['ny'] : ['ny', 'py']);
    // The flame: a slim pyramid.
    const [f1, f2] = [y + tall - 0.01, y + tall + 0.17];
    const k = 0.036;
    const E = [0, 1, 2].map((i) => [x + k * Math.cos(i * 2.0944), f1, z + k * Math.sin(i * 2.0944)]);
    for (let i = 0; i < 3; i++) {
      const [p, q] = [E[i], E[(i + 1) % 3]];
      const out = [p[0] + q[0] - 2 * x, 0, p[2] + q[2] - 2 * z];
      lit(m, [p, q, [x, f2, z]], norm(out), hex('#ff9a3a'), 1);
    }
  };
  for (const [count, rad, y, turn] of [[g.candles, R - dish, Y0 + 0.13, 0.5], [g.candles / 2, R * 0.52 - 0.02, Y1 + 0.1, 0]]) for (let i = 0; i < count; i++) {
    const a = ((i + turn) / count) * Math.PI * 2;
    candle(Math.cos(a) * rad, y, Math.sin(a) * rad);
  }
  return m;
}

/** A longcase clock: a plinth, a narrow case with a raised door, a hood with a round dial under a stepped, arched top. It shows ten past ten. */
export function longcaseClockMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const n = noise3(seed);
  const wood = hex(look.wood);
  const brass = hex(look.brass);
  const tone = (k = 1) => (p) => scale3(wood, k * groundShade(p[1], 0.3, 0.75) * (0.9 + 0.16 * clamp01(n(p[0] * 6, p[1] * 1.2, p[2] * 6) * 0.5 + 0.5)));
  const X = w / 2;
  const [B, F] = [-d / 2, d / 2];
  const from = m.vertexCount;
  const [y1, y2, y3] = [h * 0.24, h * 0.66, h * 0.88];
  box(m, [-X, 0, B], [X, 0.1, F], tone(0.85), ['ny', 'nz']);
  box(m, [-X + 0.03, 0.1, B], [X - 0.03, y1, F - 0.03], tone(), ['ny', 'nz']);
  box(m, [-X + 0.1, y1 + 0.04, B], [X - 0.1, y2, F - 0.08], tone(0.95), ['ny', 'py', 'nz']);
  box(m, [-X + 0.04, y2 + 0.04, B], [X - 0.04, y3, F - 0.02], tone(), ['ny', 'nz']);
  const up = [[from, m.vertexCount]];
  box(m, [-X + 0.01, y1, B], [X - 0.01, y1 + 0.04, F - 0.01], tone(1.15), ['nz']);
  box(m, [-X + 0.01, y2, B], [X - 0.01, y2 + 0.04, F], tone(1.15), ['nz']);
  box(m, [-X, y3, B], [X, y3 + 0.05, F], tone(1.15), ['nz']);
  // The arched top, then the finial.
  const N = [8, 5, 3][level];
  const arch = Array.from({ length: N + 1 }, (_, i) => { const a = Math.PI * (1 - i / N); return [Math.cos(a) * (X - 0.05), y3 + 0.05 + Math.sin(a) * (h - y3 - 0.17)]; });
  for (let i = 0; i < N; i++) {
    const [a, b] = [arch[i], arch[i + 1]];
    quadN(m, [...a, B], [...b, B], [...b, F - 0.04], [...a, F - 0.04], [a[0] + b[0], 0.4, 0], tone(1.1));
    triN(m, [0, y3 + 0.05, F - 0.04], [...a, F - 0.04], [...b, F - 0.04], [0, 0, 1], tone(0.9));
  }
  lathe(m, level === 2 ? [[0.03, h - 0.13], [0.001, h]] : [[0.02, h - 0.13], [0.045, h - 0.08], [0.015, h - 0.045], [0.001, h]], level === 0 ? 6 : 4, () => brass);
  // The case's raised door and the plinth's panel.
  const panel = (x, ya, yb, z) => {
    const e = 0.035;
    const O = [[-x, ya], [x, ya], [x, yb], [-x, yb]];
    const I = [[-x + e, ya + e], [x - e, ya + e], [x - e, yb - e], [-x + e, yb - e]];
    for (let k = 0; k < 4; k++) quadN(m, [...O[k], z + 0.001], [...O[(k + 1) % 4], z + 0.001], [...I[(k + 1) % 4], z + 0.015], [...I[k], z + 0.015], [0, 0, 1], tone(k === 0 ? 1.4 : k === 2 ? 0.55 : 0.8));
    const v = m.vertexCount;
    quadN(m, ...I.map(([a, b]) => [a, b, z + 0.015]), [0, 0, 1], tone(1.12));
    up.push([v, m.vertexCount]);
  };
  if (level < 2) {
    panel(X - 0.13, y1 + 0.1, y2 - 0.05, F - 0.08);
    panel(X - 0.08, 0.14, y1 - 0.04, F - 0.03);
  }
  // The dial: a brass ring, a pale face, twelve marks, two hands. No wood grain on it.
  const cy = (y2 + 0.04 + y3) / 2;
  const R = Math.min(X - 0.07, (y3 - y2 - 0.04) / 2 - 0.02);
  const seg = [20, 12, 8][level];
  bare(m, () => {
    const at = (a, k, z) => [Math.sin(a) * k, cy + Math.cos(a) * k, z];
    const z = F - 0.018;
    for (let i = 0; i < seg; i++) {
      const [a, b] = [(i / seg) * Math.PI * 2, ((i + 1) / seg) * Math.PI * 2];
      triN(m, [0, cy, z + 0.003], at(a, R * 0.86, z + 0.003), at(b, R * 0.86, z + 0.003), [0, 0, 1], hex(look.dial));
      if (level < 2) quadN(m, at(a, R, z + 0.001), at(b, R, z + 0.001), at(b, R * 0.86, z + 0.006), at(a, R * 0.86, z + 0.006), [0, 0, 1], brass);
    }
    const hand = (a, len, t, zz) => { const [s, c] = [Math.sin(a), Math.cos(a)]; quadN(m, [-c * t, cy + s * t, zz], [c * t, cy - s * t, zz], [c * t * 0.3 + s * len, cy - s * t * 0.3 + c * len, zz], [-c * t * 0.3 + s * len, cy + s * t * 0.3 + c * len, zz], [0, 0, 1], hex('#1c1712')); };
    if (level === 0) for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; const [s, c] = [Math.sin(a), Math.cos(a)]; const t = i % 3 ? 0.004 : 0.008; const P = (k, q) => [s * k + c * q, cy + c * k - s * q, z + 0.007]; quadN(m, P(R * 0.66, -t), P(R * 0.66, t), P(R * 0.8, t), P(R * 0.8, -t), [0, 0, 1], hex('#1c1712')); }
    if (level < 2) { hand(Math.PI / 3, R * 0.62, 0.009, z + 0.012); hand((305 / 180) * Math.PI, R * 0.42, 0.012, z + 0.01); }
  });
  grainUp(m, up);
  m.boxes = [[-X, 0, B, X, y1 + 0.04, F], [-X + 0.08, y1 + 0.04, B, X - 0.08, y2, F - 0.05], [-X, y2, B, X, y3 + 0.05, F], [-X + 0.05, y3 + 0.05, B, X - 0.05, h, F - 0.02]];
  return m;
}

/** A pair of long curtains on a pole, drawn aside and tied back, open between them. Its back is flat, at -Z. `g`: `open` (width between them at the ties, m), `folds` a side, `tie` (the ties' height, m). */
export function curtainsMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const r = rng(seed);
  const cloth = hex(look.cloth);
  const gold = hex(look.gold);
  const X = w / 2;
  const top = h - 0.07;
  const [cols, rows] = [[g.folds * 4, [0, 0.14, 0.3, 0.38, 0.55, 0.78, 1]], [g.folds * 2, [0, 0.38, 0.7, 1]], [3, [0, 0.38, 1]]][level];
  const tie = g.tie / top;
  const ys = rows.map((t) => (t === 0.38 ? tie : t));
  // How far in from the outer edge the cloth reaches at a height: all the way at the top, narrow at the tie, looser below.
  const reach = (t) => { const wide = X - 0.06; const narrow = X - g.open / 2; if (t >= tie) return narrow + (wide - narrow) * ((t - tie) / (1 - tie)) ** 1.8; return narrow + 0.12 * (1 - t / tie); };
  const jig = Array.from({ length: cols + 1 }, () => r.next() - 0.5);
  for (const s of [-1, 1]) {
    const P = ys.map((t) => Array.from({ length: cols + 1 }, (_, i) => {
      const u = i / cols;
      const wave = Math.cos((i / cols) * g.folds * Math.PI * 2);
      const deep = (t === tie ? 0.03 : 0.055) + jig[i] * 0.012;
      return [[s * (X - 0.03 - u * reach(t) + (t === tie ? 0 : jig[i] * 0.02)), t * top, -d / 2 + 0.1 + wave * deep], wave];
    }));
    const ids = P.map((row) => row.map(([p, wave]) => m.vertex(p, [0, 0, 1], [0, 0], scale3(cloth, (0.42 + 0.58 * (wave * 0.5 + 0.5)) * (p[1] < 0.06 ? 0.7 : 1)))));
    for (let k = 0; k + 1 < ids.length; k++) for (let i = 0; i < cols; i++) (s > 0 ? m.quad(ids[k][i + 1], ids[k][i], ids[k + 1][i], ids[k + 1][i + 1]) : m.quad(ids[k][i], ids[k][i + 1], ids[k + 1][i + 1], ids[k + 1][i]));
  }
  m.smoothNormals();
  // The ties with their tassels, the pole with its knobs.
  for (const s of [-1, 1]) {
    const [a, b] = [s * (X - 0.01), s * (g.open / 2 - 0.03)];
    box(m, [Math.min(a, b), g.tie - 0.035, -d / 2 + 0.05], [Math.max(a, b), g.tie + 0.035, -d / 2 + 0.17], gold, level === 0 ? ['nz'] : ['nz', 'ny', 'py']);
    if (level < 2) box(m, [b - 0.025, g.tie - 0.24, -d / 2 + 0.12], [b + 0.025, g.tie - 0.03, -d / 2 + 0.17], gold, ['nz', 'py']);
  }
  box(m, [-X, h - 0.08, -d / 2], [X, h, d / 2], scale3(hex(look.wood), 1), ['nz']);
  box(m, [-X + 0.02, h - 0.26, -d / 2 + 0.12], [X - 0.02, h - 0.08, d / 2 - 0.02], scale3(cloth, 0.8), ['nz', 'py']);
  if (level === 0) box(m, [-X + 0.02, h - 0.28, -d / 2 + 0.13], [X - 0.02, h - 0.255, d / 2 - 0.012], gold, ['nz', 'py']);
  return m;
}

/**
 * A window lit from within, for a closed wall or behind an opening: a stone frame, a stone post (and crossbars), lead bars and amber glass that glows
 * at night (`panes`: kit/lamps.mjs; steady), brighter round a lamp behind it and dim at its edges; its back is a dark wooden shutter. Settings
 * `g`: `pointed` (an arched head over two pointed lights and an eye), `frame` (the stone's width, m), `lights` (across), `rows` (stone crossbars + 1),
 * `lead` (the lead bars' pitch, m). `look`: `stone`, `glass` (by day), `lead`, `shutter`.
 */
export function litWindowMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const n = noise3(seed);
  const [stone, glass, lead, shutter] = ['stone', 'glass', 'lead', 'shutter'].map((k) => hex(look[k]));
  const [X, Z, f] = [w / 2, d / 2, g.frame];
  const a = X - f;
  const spring = g.pointed ? h - Math.sqrt(3) * X : h - f;
  const top = g.pointed ? spring + Math.sqrt(3) * a : h - f;
  const sill = 0.16;
  const N = [7, 5, 3][level];
  const back = -Z + 0.03;
  const at = -0.02; // the glass's plane
  const tone = (k = 1) => (p) => scale3(stone, k * (0.9 + 0.14 * clamp01(n(p[0] * 1.3, p[1] * 1.3, p[2] * 1.3) * 0.5 + 0.5)));
  const wide = (y, r) => (!g.pointed || y <= spring ? r : Math.max(0, Math.sqrt(Math.max(0, 4 * r * r - (y - spring) ** 2)) - r));

  // The frame: jambs and head in one band, its face, its outside and its reveal down to the glass.
  const curve = (r) => (g.pointed ? [[r, sill], ...halfArch(0, r, spring, N)] : [[r, sill], [r, spring + (r === X ? f : 0)], [0, spring + (r === X ? f : 0)]]);
  const [outer, inner] = [curve(X), curve(a)];
  for (const s of [-1, 1]) for (let i = 0; i + 1 < outer.length; i++) {
    const [p, q, u, v] = [outer[i], outer[i + 1], inner[i], inner[i + 1]];
    const out = [s * (q[1] - p[1]), Math.abs(p[0] - q[0]), 0];
    quadN(m, [s * p[0], p[1], Z - 0.04], [s * q[0], q[1], Z - 0.04], [s * v[0], v[1], Z - 0.04], [s * u[0], u[1], Z - 0.04], [0, 0, 1], tone());
    quadN(m, [s * p[0], p[1], -Z], [s * q[0], q[1], -Z], [s * q[0], q[1], Z - 0.04], [s * p[0], p[1], Z - 0.04], out, tone(0.94));
    quadN(m, [s * u[0], u[1], at], [s * v[0], v[1], at], [s * v[0], v[1], Z - 0.04], [s * u[0], u[1], Z - 0.04], out.map((c) => -c), tone(0.8));
  }
  box(m, [-X, 0, -Z], [X, sill, Z], tone(1.06));
  if (!g.pointed && level < 2) box(m, [-X, h - 0.07, Z - 0.04], [X, h, Z], tone(1.08), ['nz']);

  // The back: a shutter of upright boards (one sheet from afar).
  const columns = (y0, y1, z, dir, cols, paint) => {
    for (let c = 0; c < cols; c++) {
      const x = (y, k) => -wide(y, a + 0.02) + (2 * wide(y, a + 0.02) * k) / cols;
      paint([[x(y0, c), y0, z], [x(y0, c + 1), y0, z], [x(y1, c + 1), y1, z], [x(y1, c), y1, z]], dir, c);
    }
  };
  const rows = [...Array.from({ length: [6, 4, 2][level] + 1 }, (_, i, all = [6, 4, 2][level]) => sill + ((spring - sill) * i) / all), ...(g.pointed ? Array.from({ length: N }, (_, i) => spring + (top - spring) * Math.sin((Math.PI / 2) * ((i + 1) / N))) : [])];
  bare(m, () => {
    for (let i = 0; i + 1 < rows.length; i++) {
      columns(rows[i], rows[i + 1], back, -1, level === 0 ? 6 : 1, (q, dir, c) => {
        const k = 0.85 + 0.2 * ((c * 37) % 5) / 5;
        if (Math.abs(q[3][0] - q[2][0]) < 1e-3) triN(m, q[0], q[1], q[2], [0, 0, dir], () => scale3(shutter, k));
        else quadN(m, ...q, [0, 0, dir], () => scale3(shutter, k));
      });
      // The glass: each corner carries its own share of the light.
      columns(rows[i], rows[i + 1], at, 1, [6, 4, 2][level], (q) => {
        const share = ([x, y]) => {
          const r = Math.hypot((x - 0.12 * a) / (a * 1.15), (y - h * 0.36) / (h * 0.62));
          const side = clamp01((Math.abs(x) / Math.max(0.05, a) - 0.62) / 0.38);
          return Math.max(0.24, (1 - 0.62 * clamp01(r)) * (1 - 0.38 * side));
        };
        const pts = Math.abs(q[3][0] - q[2][0]) < 1e-3 ? q.slice(0, 3) : q;
        const ids = pts.map((p) => m.vertex(p, [0, 0, 1], [share(p), 0.5], scale3(glass, 0.6 + 0.4 * share(p))));
        for (let k = 1; k + 1 < ids.length; k++) m.tri(ids[0], ids[k], ids[k + 1]);
      });
    }
  });

  // Stone: posts between the lights and crossbars; over a pointed window two arches and an eye.
  const t = g.pointed ? 0.12 : 0.1;
  const run = (pts, k, closed = false) => pts.forEach((p, i) => {
    const e = pts[i + 1] ?? (closed ? pts[0] : null);
    if (e) bar(m, [p[0], p[1], 0.03], [e[0], e[1], 0.03], k, tone(0.96), { up: [0, 0, 1] });
  });
  for (let i = 1; i < g.lights; i++) { const x = -a + (2 * a * i) / g.lights; box(m, [x - t / 2, sill, at], [x + t / 2, g.pointed ? spring + a * 0.05 : spring, 0.09], tone(), ['py', 'ny', 'nz']); }
  for (let j = 1; j < g.rows; j++) { const y = sill + ((spring - sill) * j) / g.rows + (g.pointed ? 0 : 0.12); box(m, [-a, y - t / 2, at], [a, y + t / 2, 0.08], tone(), ['px', 'nx', 'nz']); }
  if (g.pointed) {
    if (level < 2) for (const s of [-1, 1]) { const half = halfArch(a / 2, a / 2, spring, Math.max(2, N - 3)); run(half.map(([x, y]) => [s * x, y]), t * 0.9); run(half.map(([x, y]) => [s * (a - x), y]), t * 0.9); }
    const cy = spring + a * Math.sqrt(1.25);
    const k = [12, 8, 6][level];
    run(Array.from({ length: k }, (_, i) => [(a / 2) * Math.cos((i / k) * Math.PI * 2), cy + (a / 2) * Math.sin((i / k) * Math.PI * 2)]), t * 0.9, true);
  }
  // Lead bars, near and middle.
  if (level < 2) {
    const pitch = g.lead * (level + 1);
    const b = 0.018;
    const cols = Math.max(2, Math.round((2 * a) / pitch));
    for (let i = 1; i < cols; i++) { const x = -a + (2 * a * i) / cols; const y1 = g.pointed ? spring + Math.sqrt(Math.max(0, 4 * a * a - (Math.abs(x) + a) ** 2)) : spring; quadN(m, [x - b / 2, sill, at + 0.008], [x + b / 2, sill, at + 0.008], [x + b / 2, y1, at + 0.008], [x - b / 2, y1, at + 0.008], [0, 0, 1], () => lead); }
    for (let y = sill + pitch; y < top - 0.05; y += pitch) { const x = wide(y, a); quadN(m, [-x, y - b / 2, at + 0.01], [x, y - b / 2, at + 0.01], [x, y + b / 2, at + 0.01], [-x, y + b / 2, at + 0.01], [0, 0, 1], () => lead); }
  }

  // Collision: the whole body; over the springing in steps that hold the arch.
  const S = [[-X, 0, -Z, X, spring, Z]];
  if (!g.pointed) S[0][4] = h;
  else for (let i = 0; i < 6; i++) { const y = (k) => spring + ((h - spring) * k) / 6; const x = Math.max(0.05, wide(y(i), X)); S.push([-x, y(i), -Z, x, y(i + 1), Z]); }
  m.boxes = S;
  return m;
}

/**
 * A weeping willow: a stout leaning trunk that forks low, boughs that arch out, and from them a curtain of hanging shoots. `g`: `boughs`, `shoots` (a
 * level's count), `leaves` (a shoot's pairs of leaves, a level's), `wide` (how much broader a leaf is from afar, so that it never thins to a pixel), `boxes`.
 * `look`: `bark`, `dark`, `leaf`, `young`, `deep`. The shoots stop nothing and hide little: gaps between them, their feet at knee to head height.
 */
export function willowMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const r = rng(seed);
  const n1 = noise3(seed + 3);
  const [bark, dark, leaf, young, deep] = [look.bark, look.dark, look.leaf, look.young, look.deep].map(hex);
  const wood = (p) => scale3(mix3(bark, dark, clamp01(0.4 + 0.8 * n1(p[0] * 7, p[1] * 1.4, p[2] * 7))), groundShade(p[1], 0.9, 0.66));
  const R = [w / 2 - 0.5, d / 2 - 0.5];
  const fork = [0.12, 2.15, -0.06];
  const trunk = [[-0.2, 0, 0.12, 0.5], [-0.17, 0.35, 0.1, 0.38], [-0.06, 1.2, 0.02, 0.32], [0.12, 2.3, -0.06, 0.3]];
  const pick = level === 2 ? [0, 3] : level === 1 ? [0, 1, 3] : [0, 1, 2, 3];
  tube(m, pick.map((i) => trunk[i].slice(0, 3)), pick.map((i) => trunk[i][3]), [10, 7, 5][level], wood);
  if (level === 0) for (let k = 0; k < 5; k++) { const a = k * 1.2566 + 0.5; tube(m, [[-0.19 + Math.cos(a) * 0.26, 0.3, 0.11 + Math.sin(a) * 0.26], [-0.2 + Math.cos(a) * 0.62, 0.08, 0.12 + Math.sin(a) * 0.62], [-0.2 + Math.cos(a) * 0.95, 0, 0.12 + Math.sin(a) * 0.95]], [0.15, 0.1, 0.02], 5, wood); }
  // The boughs: up and out, over their height, and down a little at the end. One stands nearly straight and carries the crown.
  const boughs = [];
  for (let i = 0; i < g.boughs; i++) {
    const a = (i / (g.boughs - 1)) * Math.PI * 2 + r.range(-0.25, 0.25);
    const top = i === g.boughs - 1;
    const out = top ? 0.3 : r.range(0.74, 0.9);
    const peak = top ? h - 0.15 : r.range(0.74, 0.9) * h;
    const at = (t, y) => [fork[0] + Math.cos(a) * R[0] * out * t, y, fork[2] + Math.sin(a) * R[1] * out * t];
    boughs.push([fork, at(0.22, fork[1] + (peak - fork[1]) * 0.5), at(0.55, peak - 0.18), at(0.8, peak), at(1, peak - (top ? 0.25 : 0.5))]);
  }
  const reach = (b, t) => { const x = Math.min(3.999, t * 4); const i = Math.floor(x); const f = x - i; return b[i].map((v, k) => v + (b[i + 1][k] - v) * f); };
  for (const b of boughs) tube(m, level === 2 ? [b[0], b[2], b[4]] : b, level === 2 ? [0.17, 0.08, 0.02] : [0.2, 0.14, 0.085, 0.05, 0.015], [6, 4, 3][level], wood);
  // The shoots: each leaves its bough outwards, bends over and hangs. Every level picks from the same list, so the tree keeps its outline.
  const all = Array.from({ length: g.shoots[0] }, (_, i) => {
    const b = boughs[i % boughs.length];
    const o = reach(b, 0.24 + 0.76 * Math.sqrt(r.range(0, 1)));
    const a = Math.atan2(o[2] - fork[2], o[0] - fork[0]) + r.range(-1.5, 1.5);
    return { o, a, out: r.range(0.25, 0.95), foot: r.range(0.75, 2.7), turn: r.range(0, Math.PI), tone: r.range(0, 1), pale: r.range(0.86, 1.12) };
  });
  const step = g.shoots[0] / g.shoots[level];
  for (let s = 0; s < g.shoots[level]; s++) {
    const { o, a, out, foot, turn, tone, pale } = all[Math.floor(s * step)];
    const L = Math.max(0.9, o[1] - foot);
    const at = (t) => { const k = 1 - Math.exp(-4 * t); return [Math.max(-w / 2, Math.min(w / 2, o[0] + Math.cos(a) * out * k)), o[1] + 0.3 * Math.sin(Math.PI * Math.min(1, t * 3)) * (t < 0.34 ? 1 : 0) - L * t ** 1.25, Math.max(-d / 2, Math.min(d / 2, o[2] + Math.sin(a) * out * k))]; };
    const N = g.leaves[level];
    for (let i = 0; i < N; i++) {
      const t0 = i / N;
      const p = at(t0);
      const q = at(Math.min(1, t0 + 2 / N));
      const u = turn + i * 2.4; // each leaf turned on from the one above
      const half = (0.045 + 0.014 * ((i * 7) % 3)) * g.wide[level] * (1 - 0.35 * t0);
      const e = [Math.cos(u) * half, 0, Math.sin(u) * half];
      const lean = (i % 2 ? 1 : -1) * 0.5;
      const A = [p[0] - e[0], p[1], p[2] - e[2]];
      const B = [p[0] + e[0], p[1] - half * 0.4, p[2] + e[2]];
      const tip = [q[0] + e[0] * lean, q[1], q[2] + e[2] * lean];
      // Lit as a round crown, not as single leaves: outwards and up.
      const away = norm([p[0] * 0.55, 1.1, p[2] * 0.55]);
      const c = scale3(mix3(mix3(leaf, deep, clamp01(0.75 - 0.62 * Math.hypot(p[0] / (w / 2), p[2] / (d / 2)))), young, clamp01(tone * 0.45 + 0.35 * t0)), pale * (0.8 + 0.28 * clamp01(p[1] / h)));
      const v = [A, B, tip].map((x) => m.vertex(x, away, [0, 0], c));
      m.tri(v[0], v[1], v[2]);
      m.tri(v[1], v[0], v[2]);
    }
  }
  return Object.assign(fill(m, size), g.boxes ? { boxes: g.boxes } : {});
}
