// The end of a vaulted roof fitted round a corner tower (docs/coordination/2026-12-30-roof-end.md): the gym's coloured
// end bay (kit/campus.mjs, vaultBayMesh) cut to the facets of a round tower that stands in its corner, so nothing of the
// roof is left past the tower's stone. The sheet, the boards under it, the gable, its window, the dark fascia, the bars
// and the sill are all cut on the same lines, three centimetres inside the stone; a narrow dark metal flashing covers
// the joint from above and from below, and an upright of the same metal the joint in the front, where the sill stops.
//
// Frame: as the bay's (x across the hall, z along it, the filled end on −z). `generator.tower`: `r` the tower's middle to
// its facets, `sides`, `inset` its middle's distance from both of the bay's edges, `side` which corner (1 on +x, −1 on −x).

import { vaultBayMesh } from './campus.mjs';
import { Mesh, box, hex, quadN } from './geom.mjs';

/** How far the cut lies inside the stone (m). */
const INSIDE = 0.03;
/** The flashing: its upstand's height over the sheet and thickness, its foot's reach over the sheet and thickness, its depth under the boards. */
const METAL = { up: 0.16, thick: 0.022, foot: 0.09, lift: 0.022, under: 0.09 };
/** The upright over the joint in the front: its width and depth. */
const POST = [0.09, 0.1];

const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/** The convex polygon `pts` (rows of numbers, x first and z third) split by the line `n·(x, z) = c`: [what lies over it, what lies under]. */
function split(pts, [nx, nz, c]) {
  const d = pts.map((p) => nx * p[0] + nz * p[2] - c);
  const out = [[], []];
  pts.forEach((p, i) => {
    const j = (i + 1) % pts.length;
    if (d[i] >= -1e-9) out[0].push(p);
    if (d[i] <= 1e-9) out[1].push(p);
    if ((d[i] > 1e-9 && d[j] < -1e-9) || (d[i] < -1e-9 && d[j] > 1e-9)) {
      const q = lerp(p, pts[j], d[i] / (d[i] - d[j]));
      out[0].push(q);
      out[1].push(q);
    }
  });
  return out.map((q) => (q.length < 3 ? null : q));
}

/** The triangles of a flat convex polygon some of whose corners lie on its edges: none of them without area. */
function ears(pts) {
  const left = pts.map((_, i) => i);
  const area = (a, b, c) => {
    const [u, w] = [b, c].map((q) => [0, 1, 2].map((k) => pts[q][k] - pts[a][k]));
    return Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]);
  };
  const out = [];
  while (left.length > 3) {
    // The fullest corner whose going leaves its neighbours a face of their own.
    let best = -1;
    let most = 1e-9;
    left.forEach((b, i) => {
      const [a, c] = [left[(i + left.length - 1) % left.length], left[(i + 1) % left.length]];
      const [L, A] = [Math.hypot(...[0, 1, 2].map((k) => pts[a][k] - pts[c][k])), area(a, b, c)];
      const rest = left.filter((q) => q !== b);
      if (A / L > most && rest.some((q) => q !== a && q !== c && area(a, c, q) > 1e-9)) [best, most] = [i, A / L];
    });
    if (best < 0) return out;
    out.push([left[(best + left.length - 1) % left.length], left[best], left[(best + 1) % left.length]]);
    left.splice(best, 1);
  }
  if (area(...left) > 1e-9) out.push(left);
  return out;
}

/** The mesh without what lies inside every one of `lines` ([nx, nz, c]: inside where nx·x + nz·z < c), seen from above. */
function cutAway(m, lines) {
  const out = new Mesh();
  const row = (v) => [...m.P.slice(v * 3, v * 3 + 3), ...m.N.slice(v * 3, v * 3 + 3), ...m.UV.slice(v * 2, v * 2 + 2), ...m.C.slice(v * 3, v * 3 + 3), ...m.W.slice(v * 2, v * 2 + 2)];
  const at = new Map();
  const put = (p) => {
    const key = p.map((v) => v.toFixed(6)).join();
    if (!at.has(key)) at.set(key, out.vertex(p.slice(0, 3), p.slice(3, 6), p.slice(6, 8), p.slice(8, 11), p.slice(11, 13)));
    return at.get(key);
  };
  // First the faces as the cut leaves them, then the points it made on the edges of their neighbours: a face with such a
  // point on its edge takes it as a corner of its own (else the two meet in a line of pinholes that sparkle).
  const faces = [];
  const made = new Map();
  const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  for (let t = 0; t < m.I.length; t += 3) {
    const whole = [row(m.I[t]), row(m.I[t + 1]), row(m.I[t + 2])];
    // (A face the cut leaves alone stays one face.)
    let rest = whole;
    const kept = [];
    for (const l of lines) {
      const [over, under] = split(rest, l);
      if (over) kept.push(over);
      rest = under;
      if (!rest) break;
    }
    if (!rest) {
      faces.push(whole);
      continue;
    }
    faces.push(...kept);
    for (const p of kept.flat()) if (whole.every((q) => near(p, q) > 1e-6)) made.set(p.slice(0, 3).map((v) => v.toFixed(5)).join(), p);
  }
  const seen = new Set();
  for (const face of faces) {
    const pts = face.flatMap((p, i) => {
      const q = face[(i + 1) % face.length];
      const L = near(p, q);
      if (L < 1e-6) return [];
      const on = [];
      for (const v of made.values()) {
        const t = ((v[0] - p[0]) * (q[0] - p[0]) + (v[1] - p[1]) * (q[1] - p[1]) + (v[2] - p[2]) * (q[2] - p[2])) / (L * L);
        if (t * L < 1e-4 || (1 - t) * L < 1e-4) continue;
        const at = lerp(p, q, t);
        if (near(at, v) < 1e-5) on.push([t, [...v.slice(0, 3), ...at.slice(3)]]);
      }
      return [p, ...on.sort((x, y) => x[0] - y[0]).map(([, v]) => v)];
    });
    if (pts.length < 3) continue;
    const v = pts.map(put);
    const corners = ears(pts);
    for (const c of corners) {
      // (The gable's great triangle is drawn once for each of the vault's strips: once is enough.)
      const key = c.map((i) => v[i]).join();
      if (!seen.has(key)) out.tri(...c.map((i) => v[i]));
      seen.add(key);
    }
  }
  return out;
}

/** Leaves out the faces that lie wholly over the rectangle [x0, z0, x1, z1]. */
function dropWithin(m, [x0, z0, x1, z1]) {
  const over = (v) => m.P[v * 3] > x0 && m.P[v * 3] < x1 && m.P[v * 3 + 2] > z0 && m.P[v * 3 + 2] < z1;
  const keep = [];
  for (let t = 0; t < m.I.length; t += 3) if (![0, 1, 2].every((k) => over(m.I[t + k]))) keep.push(m.I[t], m.I[t + 1], m.I[t + 2]);
  m.I = keep;
}

export function towerEndMesh(seed, size, g, look, level) {
  const bay = vaultBayMesh(seed, size, g, look, level);
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const { r, sides, inset, side = 1 } = g.tower;
  const [cx, cz] = [X - inset, -Z + inset]; // (Everything here is worked out for the corner on +x and turned over in x for the other.)
  const step = (Math.PI * 2) / sides;
  // The facets the roof meets: from the one after the front's own round the inside to the one before the side's own.
  const facets = [];
  for (let a = -Math.PI / 2 - step; a > -2 * Math.PI + step / 2; a -= step) facets.push(a);
  const inside = facets.map((a) => [Math.cos(a) * side, Math.sin(a), Math.cos(a) * cx + Math.sin(a) * cz + r - INSIDE]);
  // Where the tower's stone comes level with the bay's front: the upright's outer edge.
  const corner = r / Math.cos(step / 2);
  const front = cx - Math.sin(step / 2) * corner;
  const post = [front - POST[0], front];
  // A lamp whose rod would hang inside the tower is left out whole: its shade's corner came through the stone.
  const lamps = g.lamps ?? 4;
  for (let i = 0; i < lamps; i++) {
    const [lx, lz] = [-X + (w * (i + 0.5)) / lamps, (g.at ?? 0) + 0.6];
    if (Math.hypot(lx * side - cx, lz - cz) < r + 0.45) dropWithin(bay, [lx - 0.31, lz - 0.31, lx + 0.31, lz + 0.31]);
  }
  let m = cutAway(bay, inside);
  m = cutAway(m, [[-side, 0, -post[0]], [0, 1, -Z + POST[1]]]);

  // The sheet's height at x, as this level draws it (straight between the same points).
  const s0 = g.spring ?? 0;
  const rise = Math.min(g.rise ?? h - s0 - 0.1, h - s0 - 0.06);
  const R = (X * X + rise * rise) / (2 * rise);
  const n = level === 0 ? 24 * (look.planks || 1) : level === 1 ? 12 : 6;
  const a0 = Math.asin(X / R);
  const boards = (x) => {
    const at = (k) => [R * Math.sin(-a0 + (2 * a0 * k) / n), s0 + rise - R + R * Math.cos(-a0 + (2 * a0 * k) / n)];
    const k = Math.min(n - 1, Math.max(0, Math.floor(((Math.asin(Math.min(X, Math.max(-X, x)) / R) + a0) / (2 * a0)) * n)));
    const [p, q] = [at(k), at(k + 1)];
    return p[1] + ((q[1] - p[1]) * (x - p[0])) / (q[0] - p[0]);
  };
  const metal = hex(look.flashing ?? '#2a2c30');
  const q = (a, b, c, e, want) => quadN(m, ...[a, b, c, e].map(([x, y, z]) => [x * side, y, z]), [want[0] * side, want[1], want[2]], metal);

  /** A corner of the ring `off` out from the stone, between facet i − 1 and facet i, kept inside the bay's edges. */
  const ring = (i, off) => {
    const a = facets[0] + step / 2 - i * step;
    const c = (r + off) / Math.cos(step / 2);
    const p = [cx + Math.cos(a) * c, cz + Math.sin(a) * c];
    const next = (k) => [cx + Math.cos(a + k * step) * c, cz + Math.sin(a + k * step) * c];
    if (i === 0) return p[1] < -Z ? along(p, next(-1), 1, -Z) : p;
    if (i === facets.length) return p[0] > X ? along(p, next(1), 0, X) : p;
    return p;
  };
  const along = (p, o, k, v) => {
    const t = (v - p[k]) / (o[k] - p[k]);
    return [p[0] + (o[0] - p[0]) * t, p[1] + (o[1] - p[1]) * t];
  };
  // The profile, stone to foot: [out from the stone, height over the sheet] and which way each of its faces looks.
  const bold = 2 * METAL.thick; // (From further off one upstand, a little thicker.)
  const over = level > 0 ? [[bold, -0.05], [bold, METAL.up], [0, METAL.up]] : [[METAL.foot, -0.03], [METAL.foot, METAL.lift], [METAL.thick, METAL.lift], [METAL.thick, METAL.up], [0, METAL.up]];
  const thick = level > 0 ? bold : METAL.thick;
  const under = [[0, -METAL.under], [thick, -METAL.under], [thick, 0.02]];
  const strip = (profile, base, up) => {
    for (let i = 0; i < facets.length; i++) {
      const out = [Math.cos(facets[i]), Math.sin(facets[i])];
      for (let k = 0; k + 1 < profile.length; k++) {
        const pt = (j, [o, y]) => {
          const [x, z] = ring(j, o);
          return [x, boards(x) + base + y, z];
        };
        const level_ = profile[k][1] === profile[k + 1][1];
        q(pt(i, profile[k]), pt(i + 1, profile[k]), pt(i + 1, profile[k + 1]), pt(i, profile[k + 1]), level_ ? [0, up, 0] : [out[0], 0, out[1]]);
      }
    }
  };
  strip(over, 0.06, 1);
  if (level < 2) {
    strip(under, 0, -1);
    // The flashing's two ends, flush with the bay's front and side.
    for (const [i, want] of [[0, [0, 0, -1]], [facets.length, [1, 0, 0]]]) {
      const pt = (o, y) => {
        const [x, z] = ring(i, o);
        return [x, boards(x) + 0.06 + y, z];
      };
      q(pt(0, 0), pt(thick, 0), pt(thick, METAL.up), pt(0, METAL.up), want);
      if (level === 0) q(pt(METAL.thick, 0), pt(METAL.foot, 0), pt(METAL.foot, METAL.lift), pt(METAL.thick, METAL.lift), want);
    }
  }
  // The eave beside the tower, from the boards to the sheet: the bay's is open there, and one saw through it over the wall.
  q([X, s0, ring(facets.length, 0)[1]], [X, s0, Z], [X, s0 + 0.06, Z], [X, s0 + 0.06, ring(facets.length, 0)[1]], [1, 0, 0]);
  // The upright in the front, from the gable's foot to the sheet: the sill, the window and the fascia stop at it.
  const x = [post[0] * side, post[1] * side].sort((a, b) => a - b);
  box(m, [x[0], s0, -Z], [x[1], boards(post[0]) + 0.06, -Z + POST[1]], metal, []);

  // It collides as the bay does, less the corner the tower fills: past the tower's middle the slabs start at that middle.
  if (bay.boxes) {
    m.boxes = [];
    for (const [x0, y0, z0, x1, y1, z1] of bay.boxes) {
      const [a, b] = side > 0 ? [x0, x1] : [-x1, -x0]; // (a to b: toward the tower.)
      const put = (p, e, z) => p < e - 1e-6 && m.boxes.push(side > 0 ? [p, y0, z, e, y1, z1] : [-e, y0, z, -p, y1, z1]);
      put(a, Math.min(b, cx), z0);
      if (b > cx) put(Math.max(a, cx - 0.05), b, cz); // (A little over the other: a shot along the seam meets one of them.)
    }
    // Its end wall, window and all, stops a shot too: rows across it, each as wide as the vault is at the row's foot.
    const rows = Math.max(1, Math.round(rise / 0.2));
    for (let i = 0; i < rows; i++) {
      const [y0, y1] = [s0 + (rise * i) / rows, s0 + (rise * (i + 1)) / rows];
      const half = Math.min(X - 0.001, Math.sqrt(Math.max(0, R * R - (y0 - (s0 + rise - R)) ** 2)));
      const [a, b] = [-half, Math.min(half, post[1])];
      m.boxes.push([side > 0 ? a : -b, y0, -Z + 0.001, side > 0 ? b : -a, y1, -Z + POST[1]]);
    }
  }
  return m;
}
