// The manor kit (kit-prop family `manor`): a tall pointed window with a real opening, and a wooden balustrade with
// turned balusters. Each fills its bounds, [-w/2, w/2] × [0, h] × [-d/2, d/2], and collides as its own boxes.

import { rng } from '../env/rng.mjs';
import { noise3 } from '../env/noise.mjs';
import { Mesh, bar, box, clamp01, groundShade, hex, lathe, quadN, scale3 } from './geom.mjs';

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
  const tone = (k = 1) => (p) => scale3(stone, k * groundShade(p[1], 0.3, 0.82) * (0.94 + 0.1 * clamp01(n(p[0] * 2.1, p[1] * 2.1, p[2] * 2.1) * 0.5 + 0.5)));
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
    bx(0, 0.2, D * 0.92, 0.015, 0.94);
    bx(0.2, h - cap, D * 0.78, 0, 1);
    bx(h - cap, h, D, 0.02, 1.08);
  }
  // Foot rail and handrail (three boxes: a wide flat top on a narrower bed).
  box(m, [-inX, 0, -D * 0.6], [inX, foot, D * 0.6], tone(0.95), ['px', 'nx', 'ny']);
  box(m, [-inX, h - 0.06, -D * 0.92], [inX, h - 0.008, D * 0.92], tone(1.08), ['px', 'nx']);
  box(m, [-inX, under, -D * 0.6], [inX, h - 0.06, D * 0.6], tone(0.98), ['px', 'nx', 'py']);
  const span = inX * 2;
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
  // Collision: posts, rails and each baluster (rounds pass between, players don't).
  m.boxes = [[-X, 0, -D, 0.02 - inX, h, D], [inX - 0.02, 0, -D, X, h, D], [-inX, 0, -D * 0.6, inX, foot, D * 0.6], [-inX, under, -D * 0.92, inX, h, D * 0.92]];
  for (let i = 0; i < count; i++) {
    const x = -inX + (span * (i + 0.5)) / count;
    m.boxes.push([x - T * 0.8, foot, -T * 0.8, x + T * 0.8, under, T * 0.8]);
  }
  return m;
}
