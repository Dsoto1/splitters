// Crags (kit-prop type `crag`, docs/CONTENT_PIPELINE.md, "Kit props"): a rock wall in pieces, for a cliff, a cutting or a quarry.
//
// - `cragface`: 8 m of wall (it stands every 8 m) and 4 m of height (the next course stands 4 m up), its front +z. It is built the way the rock breaks: blocks between
//   upright cracks and level beds, each a hull with broken edges, overlapping, so a crack is a real gap with a dark foot and not a painted line. Both ends
//   step 0.3 m in and out at the same height, so any form joins any other and the joint reads as one more crack. A few blocks stand up past 4 m into the
// foot of the course above. Two forms, a family each (a family has one collision).
// - `cragend`: the same rock going round a corner from +z to +x, with rubble lying at its foot, or bare for the courses above.
// - `cragboulder`: a worn boulder of the same rock.
//
// Collision: upright boxes that hold what is drawn, each as deep as its strip of the wall comes forward and all of the wall's height, so no bed or ledge in
// it can be climbed (a shot still counts only where rock is drawn). `look`: `rock`, `warm` (its patches), `crack`, `grass`.
// `g.shape` is the seed of the shape (a family's colours share it, as they share its boxes); a variant's own seed moves the colour's patches.
import { convexHull } from '../env/rock.mjs';
import { cross, norm, sub } from '../env/mesh.mjs';
import { noise3 } from '../env/noise.mjs';
import { rng as stream } from '../env/rng.mjs';
import { Mesh, clamp01, hex, mix3, scale3 } from './geom.mjs';

const lerp = (a, b, t) => a + (b - a) * t;
const rng = (seed) => { const s = stream(seed); return (a = 0, b = 1) => s.range(a, b); };
const middle = (t) => [0, 1, 2].map((k) => t.reduce((s, p) => s + p[k], 0) / t.length);
const mm = (v) => Math.round(v * 1000) / 1000;

// ---------------------------------------------------------------- shapes

/** What is left of the hull of `pts` where `n`·p <= `at` (its corners). */
function broken(pts, n, at) {
  const side = pts.map((p) => p[0] * n[0] + p[1] * n[1] + p[2] * n[2] - at);
  if (side.every((v) => v <= 1e-6)) return pts;
  const out = pts.filter((_, i) => side[i] <= 0);
  const seen = new Set();
  for (const f of convexHull(pts)) for (let k = 0; k < 3; k++) {
    const [i, j] = [f[k], f[(k + 1) % 3]].sort((x, y) => x - y);
    if (seen.has(i * 1000 + j) || side[i] > 0 === side[j] > 0) continue;
    seen.add(i * 1000 + j);
    const t = side[i] / (side[i] - side[j]);
    out.push(pts[i].map((v, x) => lerp(v, pts[j][x], t)));
  }
  return out;
}

/**
 * A block of the wall in its own frame: `u` along the wall, `y` up, `f` out of it. `b.at` are its four corners [u, y, f] (foot left, foot right, head right,
 * head left), `b.back` how far in it goes. Its rim is worn a little and a corner or an edge may be broken off at a slant (`b.breaks`).
 */
function blockPoints(b, r, level) {
  let pts = b.at.flatMap(([u, y, f]) => [[u, y, f], [u, y, b.back]]);
  const [u0, u1] = [Math.min(b.at[0][0], b.at[3][0]), Math.max(b.at[1][0], b.at[2][0])];
  const [y0, y1] = [Math.min(b.at[0][1], b.at[1][1]), Math.max(b.at[2][1], b.at[3][1])];
  const take = (n, deep) => { const q = norm(n); const far = Math.max(...pts.map((p) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2])); pts = broken(pts, q, far - deep); };
  const big = Math.min(u1 - u0, y1 - y0);
  if (level === 0) {
    take([r(-0.2, 0.2), 1, r(0.7, 1.2)], big * r(0.03, 0.12));
    take([r(0, 1) < 0.5 ? 1 : -1, r(-0.3, 0.3), r(0.8, 1.3)], big * r(0.03, 0.1));
  }
  for (let i = 0; i < (level === 0 ? b.breaks : Math.min(1, b.breaks)); i++) {
    const s = r(0, 1) < 0.5 ? 1 : -1;
    const v = r(0, 1) < 0.7 ? 1 : -1;
    take([s * r(0.5, 1), v * r(0.35, 1), r(0.45, 1.1)], big * r(0.1, 0.36));
  }
  return pts;
}

/** A polygon's normal, as long as twice its area (Newell). */
const areaNormal = (t) => t.reduce((s, p, i) => { const q = t[(i + 1) % t.length]; return [s[0] + (p[1] - q[1]) * (p[2] + q[2]), s[1] + (p[2] - q[2]) * (p[0] + q[0]), s[2] + (p[0] - q[0]) * (p[1] + q[1])]; }, [0, 0, 0]);

/** The faces of a hull of `pts` (whole ones: triangles in one plane together), less those `drop` names (a face's corners and its normal), with the block's `tag`. */
function hullFaces(pts, drop, tag, out) {
  const planes = [];
  for (const f of convexHull(pts)) {
    const n = cross(sub(pts[f[1]], pts[f[0]]), sub(pts[f[2]], pts[f[0]]));
    if (Math.hypot(...n) < 1e-6) continue;
    const u = norm(n);
    const same = planes.find((q) => q.n[0] * u[0] + q.n[1] * u[1] + q.n[2] * u[2] > 0.99995);
    if (same) f.forEach((i) => same.ids.add(i));
    else planes.push({ n: u, ids: new Set(f) });
  }
  for (const { n, ids } of planes) {
    const c = middle([...ids].map((i) => pts[i]));
    const e = norm(cross(Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], n));
    const g = cross(n, e);
    // Its outline only: what lies inside it or along an edge is no corner.
    const flatP = [...ids].map((i) => { const d = sub(pts[i], c); return { p: pts[i], x: d[0] * e[0] + d[1] * e[1] + d[2] * e[2], y: d[0] * g[0] + d[1] * g[1] + d[2] * g[2] }; }).sort((p, q) => p.x - q.x || p.y - q.y);
    const half = (list) => { const h = []; for (const p of list) { while (h.length > 1) { const [o, q] = h.slice(-2); if ((q.x - o.x) * (p.y - o.y) - (q.y - o.y) * (p.x - o.x) > 1e-5) break; h.pop(); } h.push(p); } return h.slice(0, -1); };
    const t = [...half(flatP), ...half([...flatP].reverse())].map((q) => q.p);
    if (t.length < 3) continue;
    if (!drop(t, n)) out.push({ t, n, tag });
  }
}

/** What of a triangle lies between `lo` and `hi`: its bounds, or null. */
function clipped(t, lo, hi) {
  let p = t;
  for (let k = 0; k < 3; k++) for (const [at, s] of [[lo[k], 1], [hi[k], -1]]) {
    const q = [];
    for (let i = 0; i < p.length; i++) {
      const [a, b] = [p[i], p[(i + 1) % p.length]];
      const [da, db] = [(a[k] - at) * s, (b[k] - at) * s];
      if (da >= 0) q.push(a);
      if ((da > 0 && db < 0) || (da < 0 && db > 0)) q.push(a.map((v, x) => lerp(v, b[x], da / (da - db))));
    }
    p = q;
    if (!p.length) return null;
  }
  return p;
}
/** The bounds of all that is drawn inside a cell: [lo, hi] or null. */
function drawnIn(faces, lo, hi) {
  let out = null;
  for (const { t } of faces) for (const p of clipped(t, lo, hi) ?? []) {
    out ??= [[...p], [...p]];
    for (let k = 0; k < 3; k++) { out[0][k] = Math.min(out[0][k], p[k]); out[1][k] = Math.max(out[1][k], p[k]); }
  }
  return out;
}

// ---------------------------------------------------------------- colour

/** How open to the sky and the valley a point is (0 to 1): rays from it against every face, the wall going on at both sides (`also`: shifts along x). */
function openness(faces, also) {
  const T = [];
  for (const dx of [0, ...also]) for (const { t } of faces) for (let i = 1; i + 1 < t.length; i++) {
    const q = [t[0], t[i], t[i + 1]].map((p) => [p[0] + dx, p[1], p[2]]);
    const c = [0, 1, 2].map((k) => (q[0][k] + q[1][k] + q[2][k]) / 3);
    T.push({ a: q[0], e1: sub(q[1], q[0]), e2: sub(q[2], q[0]), c, r: Math.max(...q.map((p) => Math.hypot(...sub(p, c)))) });
  }
  const DIRS = Array.from({ length: 28 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 28; const a = i * 2.399963; const q = Math.sqrt(1 - y * y); return [Math.cos(a) * q, y, Math.sin(a) * q]; });
  const REACH = 1.1;
  return (p, n) => {
    const o = p.map((v, k) => v + n[k] * 0.015);
    const near = T.filter((t) => Math.hypot(o[0] - t.c[0], o[1] - t.c[1], o[2] - t.c[2]) < t.r + REACH);
    let [all, open] = [0, 0];
    for (const d of DIRS) {
      const w = d[0] * n[0] + d[1] * n[1] + d[2] * n[2];
      if (w < 0.1) continue;
      all += w;
      let best = REACH;
      for (const { a, e1, e2 } of near) {
        const h = cross(d, e2);
        const q = e1[0] * h[0] + e1[1] * h[1] + e1[2] * h[2];
        if (Math.abs(q) < 1e-9) continue;
        const s = sub(o, a);
        const u = (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) / q;
        if (u < 0 || u > 1) continue;
        const v0 = cross(s, e1);
        const v = (d[0] * v0[0] + d[1] * v0[1] + d[2] * v0[2]) / q;
        if (v < 0 || u + v > 1) continue;
        const l = (e2[0] * v0[0] + e2[1] * v0[1] + e2[2] * v0[2]) / q;
        if (l > 1e-4 && l < best) best = l;
      }
      open += w * (best / REACH);
    }
    return all ? open / all : 1;
  };
}

/** The rock's colour at a point: its beds, warm patches, a tone a block (`tag.tone`), dark where it is shut in, grass where it lies flat. */
function rockColour(seed, look, open) {
  const n = noise3(seed + 11);
  const [rock, warm, crack, grass] = [look.rock, look.warm, look.crack, look.grass].map(hex);
  return (p, q, tag = {}) => {
    const patch = clamp01(0.5 + 1.5 * n(p[0] * 0.42 + 3, p[1] * 0.3, p[2] * 0.4) + (tag.warm ?? 0));
    const bed = 0.5 + 0.5 * n(p[0] * 0.15, p[1] * 3.4, 5);
    let c = mix3(rock, warm, patch * 0.85);
    c = scale3(c, (tag.tone ?? 1) * (0.93 + 0.12 * bed) * (1 + 0.07 * n(p[0] * 2.7, p[1] * 2.7, p[2] * 2.7)));
    const o = clamp01((open(p, q) - 0.12) / 0.72);
    c = mix3(crack, c, 0.05 + 0.95 * o ** 1.1);
    const green = (tag.grass ?? 0) * clamp01((q[1] - 0.55) * 4) * clamp01(0.75 + 1.2 * n(p[0] * 1.3, 9, p[2] * 1.3));
    return mix3(c, scale3(grass, (0.85 + 0.25 * o) * (1 + 0.12 * n(p[0] * 3, 2, p[2] * 3))), green);
  };
}

/**
 * The faces as a mesh, flat, or smooth over edges flatter than `soft` (a cosine). A large face that stands (`rim`, m) gets a narrow border, so the dark of a crack
 * stays at the crack; any other face takes the colours a little way in from its corners.
 */
function drawn(faces, colour, { soft = null, rim = 0 } = {}) {
  const m = new Mesh();
  const key = (p) => p.map((v) => Math.round(v * 1e4)).join();
  const at = new Map();
  if (soft !== null) for (const f of faces) for (const p of f.t) { const k = key(p); if (!at.has(k)) at.set(k, []); at.get(k).push(f); }
  const fan = (ids) => { for (let i = 1; i + 1 < ids.length; i++) m.tri(ids[0], ids[i], ids[i + 1]); };
  for (const f of faces) {
    const c = middle(f.t);
    const area = Math.hypot(...areaNormal(f.t)) / 2;
    if (area < 1e-5) continue;
    const near = (p, d) => { const l = Math.hypot(...sub(p, c)); return p.map((v, k) => lerp(v, c[k], Math.min(0.45, d / l))); };
    if (soft !== null) {
      fan(f.t.map((p) => {
        const n = norm(at.get(key(p)).filter((g) => g.n[0] * f.n[0] + g.n[1] * f.n[1] + g.n[2] * f.n[2] > soft).reduce((s, g) => s.map((v, k) => v + g.n[k]), [0, 0, 0]));
        return m.vertex(p, n, [0, 0], colour(p, n, f.tag));
      }));
    } else if (rim && area > 0.45 && f.n[1] < 0.5) {
      const inner = f.t.map((p) => near(p, rim));
      const a = f.t.map((p) => m.vertex(p, f.n, [0, 0], colour(near(p, 0.02), f.n, f.tag)));
      const b = inner.map((p) => m.vertex(p, f.n, [0, 0], colour(near(p, 0.12), f.n, f.tag)));
      a.forEach((v, i) => { const j = (i + 1) % a.length; m.tri(v, a[j], b[j]); m.tri(v, b[j], b[i]); });
      fan(b);
    } else fan(f.t.map((p) => m.vertex(p, f.n, [0, 0], colour(near(p, 0.3), f.n, f.tag))));
  }
  return m;
}

// ---------------------------------------------------------------- the wall

/** The course's height, and how far the ends step: out below `STEP_AT`, in above it, the same at both ends, at the same depth. */
const COURSE = 4;
const STEP_AT = 1.95;
const JOINT = 0.8;
const step = (y) => (y < STEP_AT ? 0.3 : -0.3);

/**
 * The blocks of a stretch of wall `L` long. Its beds run on from end to end, their lines wandering a little (`g.beds`: where they part; one lies at `STEP_AT`);
 * each bed is cracked through at places of its own, some cracks going on through the bed above. How far the wall stands out swells and shrinks along it for
 * all beds alike (buttresses), each block's face turned a little on its own. `ends`: an end where another piece joins on.
 */
function blocksOf(seed, L, g, ends = [true, true]) {
  const r = rng(seed);
  const n = noise3(seed + 21);
  const out = [];
  const lines = [0, ...g.beds, COURSE];
  // Every bed's line meets the joints at its own height.
  const calm = (u) => clamp01((ends[0] ? u : 9) / 0.9) * clamp01((ends[1] ? L - u : 9) / 0.9);
  const line = (i, u) => (i === 0 ? 0 : i === lines.length - 1 ? COURSE + 0.33 * clamp01(0.45 + 1.1 * n(u * 0.8, 7, 1)) * calm(u) : lines[i] + 0.5 * n(u * 0.5, i * 3.7, 2) * calm(u));
  const swell = (u) => lerp(JOINT, (g.front[0] + g.front[1]) / 2 + (g.front[1] - g.front[0]) * 0.85 * n(u * 0.42, 1, 9), calm(u));
  let below = [];
  lines.slice(0, -1).forEach((lo, b) => {
    const mid = (lo + lines[b + 1]) / 2;
    const [from, to] = [ends[0] ? step(mid) : 0, L + (ends[1] ? step(mid) : 0)];
    const tall = lines[b + 1] - lo;
    const cracks = [from];
    while (to - cracks[cracks.length - 1] > 1e-6) {
      const u = cracks[cracks.length - 1];
      let v = u + r(g.wide[0], g.wide[1]) * (tall < 0.75 ? 1.2 : 1);
      // (A crack of the bed below goes on through this one now and then.)
      const near = below.find((q) => Math.abs(q - v) < 0.35 && q - u > g.wide[0] * 0.8);
      if (near !== undefined && r() < 0.6) v = near;
      if (to - v < g.wide[0] * 0.8) v = to - u > g.wide[1] * 1.2 ? (u + to) / 2 : to;
      cracks.push(v);
    }
    below = cracks;
    const set = b * g.batter;
    const leans = cracks.map((_, i) => (i === 0 || i === cracks.length - 1 ? 0 : r(-0.42, 0.42) * Math.min(1, tall)));
    let run = null; // The block before, whose face this one may go on with: a crack in one great face.
    for (let i = 0; i + 1 < cracks.length; i++) {
      const [u0, u1] = [cracks[i], cracks[i + 1]];
      const [j0, j1] = [ends[0] && i === 0, ends[1] && i + 2 === cracks.length];
      const own = r(-g.rough, g.rough) - (tall < 0.75 ? g.shrink : 0);
      const turn = r(-0.2, 0.2);
      const goes = run && !j1 && r() < g.runs;
      const f = (u, s, joint) => (joint ? JOINT - set : Math.min(g.front[1], Math.max(g.front[0], swell(u) + own + s * turn)) - set);
      const fl = goes ? run.f : f(u0, -1, j0);
      const fr = goes ? Math.min(g.front[1] - set, Math.max(g.front[0] - set, run.f + run.k * (u1 - u0))) : f(u1, 1, j1);
      const tag = goes ? { ...run.tag, grass: r() < 0.75 ? 1 : 0.3 } : { tone: r(0.95, 1.05), warm: r(-0.08, 0.08), grass: r() < 0.75 ? 1 : 0.3 };
      run = { f: fr, k: (fr - fl) / (u1 - u0), tag };
      // Its face is one plane, leaning back a little (at a joint it stands upright, as its neighbour does).
      const lean = j0 || j1 ? 0 : r(0, 0.1);
      const [y0, y1] = [lo, lines[b + 1]];
      const front = (u, y) => [u, y, fl + ((fr - fl) * (u - u0)) / (u1 - u0) - (lean * (y - y0)) / (y1 - y0)];
      // (No two sides or tops lie in one plane: beds and blocks take turns.)
      const e = 0.02 + (b % 2) * 0.035;
      const up = (i % 2) * 0.035;
      const at = [front(u0 - e - leans[i], line(b, u0) - (b ? 0.04 + up : 0)), front(u1 + e - leans[i + 1], line(b, u1) - (b ? 0.04 + up : 0)), front(u1 + e + leans[i + 1], line(b + 1, u1) + up), front(u0 - e + leans[i], line(b + 1, u0) + up)];
      out.push({ at, back: -0.4, first: b === 0, breaks: j0 || j1 ? 0 : Math.floor(r(0.4, 3.4)), bed: b, u: (u0 + u1) / 2, tag });
    }
  });
  return out;
}
/** The far form: the wall's own beds put together two and two, in plain blocks. */
function columnsOf(blocks) {
  const beds = Math.max(...blocks.map((b) => b.bed)) + 1;
  const out = [];
  for (const [lo, hi] of [[0, Math.floor((beds - 1) / 2)], [Math.floor((beds - 1) / 2) + 1, beds - 1]]) {
    // Cut as its tallest bed is.
    const of = (b) => blocks.filter((q) => q.bed === b);
    const height = (b) => of(b).reduce((s, q) => s + q.at[3][1] - q.at[0][1], 0) / of(b).length;
    let main = lo;
    for (let b = lo; b <= hi; b++) if (height(b) > height(main)) main = b;
    for (const q of of(main)) {
      const y = (list, i, u) => { const k = list.reduce((s, p) => (Math.abs(p.u - u) < Math.abs(s.u - u) ? p : s)); return k.at[i][1]; };
      const [[a0, , a2], [b0, , b2], [c0, , c2], [d0, , d2]] = q.at;
      out.push({ ...q, first: lo === 0, breaks: 0, at: [[a0, y(of(lo), 0, a0), a2], [b0, y(of(lo), 1, b0), b2], [c0, y(of(hi), 2, c0), c2], [d0, y(of(hi), 3, d0), d2]] });
    }
  }
  return out;
}

/** The blocks' faces, put where `place([u, y, f])` says; what looks into the wall or lies on the ground is left out. */
function wallFaces(blocks, seed, level, place, out) {
  blocks.forEach((b, i) => {
    const pts = blockPoints(b, rng(seed + 100 + i * 7), level);
    const list = [];
    hullFaces(pts, (t, n) => n[2] < -0.5 || t.every((p) => p[2] <= b.back + 1e-6) || (b.first && n[1] < -0.8), b.tag, list);
    for (const f of list) {
      const t = f.t.map(place);
      out.push({ t, n: norm(areaNormal(t)), tag: f.tag });
    }
  });
}
/** A plain quad among the faces. */
function flat(out, a, b, c, d, tag) {
  const n = norm(cross(sub(b, a), sub(c, a)));
  out.push({ t: [a, b, c, d], n, tag });
}

/** Boxes for a wall along x: `at` the strips' edges, each from `back` to what comes furthest forward in it, as high as what is drawn there. */
function stripBoxes(faces, at, back, zMax = Infinity) {
  const out = [];
  for (let i = 0; i + 1 < at.length; i++) {
    const b = drawnIn(faces, [at[i], -1, -99], [at[i + 1], 99, zMax]);
    if (b) out.push([at[i], 0, back, at[i + 1], Math.max(COURSE, b[1][1]), b[1][2]].map(mm));
  }
  return out;
}

/** 8 m of rock wall. `g.wide`: how wide its columns are; `g.front`: how far they come forward; `g.strips`: how many boxes. */
export function cragFaceMesh(seed, size, g, look, level) {
  const [w, , d] = size;
  const back = -d / 2;
  const shape = (l) => {
    const blocks = blocksOf(g.shape, 8, g);
    const faces = [];
    wallFaces(l === 2 ? columnsOf(blocks) : blocks, g.shape, l === 2 ? 1 : l, ([u, y, f]) => [u - 4, y, f], faces);
    // The rock behind: what the cracks end on, the flat ground on top, the plain back.
    const [B, T] = [back, COURSE - 0.05];
    const K = g.front[0] - 0.12;
    flat(faces, [-4, T, K], [4, T, K], [4, T, B], [-4, T, B], { grass: 1 });
    if (l < 2) flat(faces, [-4, 0, K], [4, 0, K], [4, T, K], [-4, T, K], { tone: 0.8 });
    flat(faces, [4, 0, B], [-4, 0, B], [-4, T, B], [4, T, B], { tone: 0.8 });
    return faces;
  };
  const faces = shape(level);
  const m = drawn(faces, rockColour(seed, look, openness(faces, [-8, 8])), { rim: level === 0 ? 0.13 : 0 });
  const n = g.strips;
  m.boxes = stripBoxes(shape(0), Array.from({ length: n + 1 }, (_, i) => -w / 2 + (w * i) / n), back);
  return inside(m, m.boxes, size);
}

/** Lighter levels stay in the first level's boxes; every level stays in the size. */
function inside(m, boxes, size) {
  const lo = [0, 1, 2].map((k) => Math.max(k === 1 ? 0 : -size[k] / 2, Math.min(...boxes.map((b) => b[k]))));
  const hi = [0, 1, 2].map((k) => Math.min(k === 1 ? size[1] : size[k] / 2, Math.max(...boxes.map((b) => b[k + 3]))));
  for (let i = 0; i < m.P.length; i++) m.P[i] = Math.min(hi[i % 3], Math.max(lo[i % 3], m.P[i]));
  return m;
}

// ---------------------------------------------------------------- the end

/** A broken stone: a block of half sizes `h`, its corners out of true, turned and leaning, cut off flat at the ground. */
function stone(at, h, yaw, lean, r, level, tag, out) {
  let pts = Array.from({ length: 8 }, (_, i) => [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1].map((v, k) => v * h[k] * r(0.8, 1)));
  for (let i = 0; i < (level === 0 ? 4 : 1); i++) { const n = norm([r(-1, 1), r(-0.2, 1), r(-1, 1)]); pts = broken(pts, n, Math.max(...pts.map((p) => p[0] * n[0] + p[1] * n[1] + p[2] * n[2])) * r(0.66, 0.85)); }
  const [cy, sy, cl, sl] = [Math.cos(yaw), Math.sin(yaw), Math.cos(lean), Math.sin(lean)];
  const put = pts.map(([x, y, z]) => { [x, y] = [x * cl - y * sl, x * sl + y * cl]; return [at[0] + x * cy + z * sy, Math.max(0, at[1] + y), at[2] + z * cy - x * sy]; });
  hullFaces(put, (t, n) => n[1] < -0.35 || t.every((p) => p[1] < 0.004), tag, out);
}

/**
 * The wall round a corner, its front +z before it and +x after it, both ends joints: its frame's middle is where the two walls' middle lines cross, and the next
 * face on either side stands `g.half` + 4 m from there. `g.round`: how round it is, `g.stones`: how much rubble lies at its foot (0: none, for the courses above).
 */
export function cragEndMesh(seed, size, g, look, level) {
  const X = g.half;
  const B = -X;
  const R = g.round;
  const cx = 0.75 - R; // the middle of its turn, the same along x and z
  const cz = cx;
  const [L0, La] = [cx + X, (Math.PI / 2) * R];
  const L = L0 * 2 + La;
  // Along the wall: straight along x, round, straight along -z. `f` counts from the wall's middle line as a face's does.
  const place = ([u, y, f]) => {
    const q = f - 0.75 + R;
    if (u <= L0) return [u - X, y, cz + q];
    if (u >= L0 + La) return [cx + q, y, cz - (u - L0 - La)];
    const a = (u - L0) / R;
    return [cx + Math.sin(a) * q, y, cz + Math.cos(a) * q];
  };
  const shape = (l) => {
    const blocks = blocksOf(g.shape, L, g, [true, true]);
    const wall = [];
    wallFaces(l === 2 ? columnsOf(blocks) : blocks, g.shape, l === 2 ? 1 : l, place, wall);
    const T = COURSE - 0.05;
    const inner = [[-X, cz + R - 0.42], [cx, cz + R - 0.42], [cx + (R - 0.42) * 0.71, cz + (R - 0.42) * 0.71], [cx + R - 0.42, cz], [cx + R - 0.42, B]];
    const top = (a, b) => { const t = [[-X, T, B], [a[0], T, a[1]], [b[0], T, b[1]]]; const n = norm(cross(sub(t[1], t[0]), sub(t[2], t[0]))); if (Number.isFinite(n[1]) && Math.abs(n[1]) > 0.5) wall.push({ t: n[1] > 0 ? t : [t[0], t[2], t[1]], n: [0, 1, 0], tag: { grass: 1 } }); };
    for (let i = 0; i + 1 < inner.length; i++) {
      const [a, b] = [inner[i], inner[i + 1]];
      top(a, b);
      if (l < 2) { const t = [[a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], T, b[1]], [a[0], T, a[1]]]; flat(wall, ...t, { tone: 0.7 }); }
    }
    flat(wall, [cx + R - 0.3, 0, B], [-X, 0, B], [-X, T, B], [cx + R - 0.3, T, B], { tone: 0.8 });
    // The rubble: the big stones against the wall, smaller ones further out.
    const heap = [];
    const r0 = rng(g.shape + 50);
    for (let i = 0; i < g.stones; i++) {
      const r = rng(g.shape + 60 + i);
      const far = clamp01((i + r0(0, 1)) / g.stones);
      const u = lerp(1.1, L - 1.1, (i * 0.618034 + r0(0, 0.2)) % 1);
      const big = lerp(0.85, 0.2, far) * r0(0.85, 1.15);
      const out = 0.8 + lerp(0.2, 1.3, far ** 0.8);
      if (l === 2 && i > 5) break;
      if (l === 1 && i > g.stones * 0.6) break;
      const [x, , z] = place([u, 0, out]);
      stone([x, big * r0(0.1, 0.45), z], [big, big * r0(0.6, 0.85), big * r0(0.65, 0.95)], r0(0, 6.3), r0(-0.4, 0.4), r, l, { tone: r0(0.88, 1.12), warm: r0(-0.4, 0.3), grass: 0.25 }, heap);
    }
    return { wall, heap };
  };
  const { wall, heap } = shape(level);
  const faces = [...wall, ...heap];
  // (Stones that would roll out of the piece's size are cut there.)
  const cut = (p) => [Math.min(X + 0.36, Math.max(-X - 0.36, p[0])), p[1], Math.min(X + 0.36, Math.max(-X - 0.36, p[2]))];
  for (const f of faces) f.t = f.t.map(cut);
  const m = drawn(faces, rockColour(seed, look, openness(faces, [])), { rim: level === 0 ? 0.13 : 0 });
  const near = shape(0);
  for (const f of [...near.wall, ...near.heap]) f.t = f.t.map(cut);
  const n = g.strips;
  const at = Array.from({ length: n + 1 }, (_, i) => lerp(-X - 0.36, 1.5, i / n));
  const boxes = stripBoxes(near.wall, at, B - 0.36);
  // The rubble in cells of about 0.6 m: what of them is not inside the wall already.
  const [nx, nz] = g.cells;
  if (g.stones) for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const lo = [lerp(-X, X, i / nx), -1, lerp(-X, X, k / nz)];
    const hi = [lerp(-X, X, (i + 1) / nx), 99, lerp(-X, X, (k + 1) / nz)];
    const b = drawnIn(near.heap, lo, hi);
    if (!b || b[1][1] < 0.03) continue;
    const box = [b[0][0], 0, b[0][2], b[1][0], b[1][1], b[1][2]].map(mm);
    if (!boxes.some((q) => q[0] <= box[0] && q[3] >= box[3] && q[2] <= box[2] && q[5] >= box[5] && q[4] >= box[4])) boxes.push(box);
  }
  m.boxes = boxes;
  return inside(m, boxes, size);
}

// ---------------------------------------------------------------- the boulder

/** A worn boulder: a lump cut by a few old breaks, its edges rounded. `g.cuts`: how many breaks, `g.points`: how fine. */
export function cragBoulderMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const shape = (l) => {
    const n = noise3(g.shape + 3);
    const r = rng(g.shape);
    const cuts = Array.from({ length: g.cuts }, (_, i) => { const a = i * 2.4 + r(0, 1); const y = r(-0.1, 0.75); const q = Math.sqrt(1 - y * y); return [[Math.cos(a) * q, y, Math.sin(a) * q], r(0.68, 0.86)]; });
    const count = [g.points, 46, 20][l];
    const pts = [];
    for (let i = 0; i < count; i++) {
      const y = 1 - (2 * (i + 0.5)) / count;
      const a = i * 2.399963;
      const q = Math.sqrt(1 - y * y);
      const u = [Math.cos(a) * q, y, Math.sin(a) * q];
      let k = 1 + 0.16 * n(u[0] * 1.7, u[1] * 1.7, u[2] * 1.7);
      for (const [c, at] of cuts) { const s = u[0] * c[0] + u[1] * c[1] + u[2] * c[2]; if (s * k > at) k = at / s; }
      pts.push(u.map((v) => v * k));
    }
    // Sunk a little into the ground, then stretched to its size.
    const low = -0.55;
    const P = pts.map((p) => [p[0], Math.max(low, p[1]), p[2]]);
    const b = [0, 1, 2].map((k) => [Math.min(...P.map((p) => p[k])), Math.max(...P.map((p) => p[k]))]);
    const S = [w, h, d];
    const at = P.map((p) => p.map((v, k) => (k === 1 ? 0 : -S[k] / 2) + ((v - b[k][0]) / (b[k][1] - b[k][0])) * S[k]));
    const faces = [];
    hullFaces(at, (t) => t.every((p) => p[1] < 1e-4), { tone: 1, grass: g.moss ?? 0 }, faces);
    return faces;
  };
  const faces = shape(level);
  const colour = rockColour(seed, look, (p, q) => 0.42 + 0.42 * clamp01(p[1] / 0.5) + 0.12 * q[1]);
  const m = drawn(faces, colour, { soft: 0.9 });
  const near = shape(0);
  const boxes = [];
  const [nx, ny] = g.cells;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    // (A boulder is a hull: what is drawn in a strip holds all of it there. The strip's box starts at the band's foot.)
    const [y0, y1] = [(h * j) / ny, (h * (j + 1)) / ny];
    const b = drawnIn(near, [lerp(-w / 2, w / 2, i / nx), y0, -99], [lerp(-w / 2, w / 2, (i + 1) / nx), y1, 99]);
    if (b) boxes.push([b[0][0], y0, b[0][2], b[1][0], b[1][1], b[1][2]].map(mm));
  }
  m.boxes = boxes;
  return inside(m, boxes, size);
}
