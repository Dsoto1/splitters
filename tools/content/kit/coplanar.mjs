// Layers in a kit prop (z-fighting). Two faces of different colours that look the same way and lie over each other in one plane shimmer as the
// camera moves: the depth test can't tell which is in front (the owner's St. Jasper's wall crest, 2026-11-22: its gold border lay on the board's
// face). A layer drawn over another stands off it by 3 mm or more (`onePlane` finds those that don't). From further away it takes more than that:
// the second half of this file.

/** Twice the signed area of a 2D triangle. */
const area2 = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

/** Whether a point on a face lies inside a solid of the mesh: going out from it along `n`, the first thing met is a face's back. */
function inside(m, p, n) {
  const { P, I } = m;
  const o = p.map((x, k) => x + n[k] * 1e-3);
  let [near, back] = [Infinity, false];
  for (let t = 0; t < I.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((q) => [0, 1, 2].map((k) => P[I[t + q] * 3 + k]));
    const [e, f, s] = [b, c, o].map((q) => q.map((x, k) => x - a[k]));
    const h = cross(n, f);
    const d = dot(e, h);
    if (Math.abs(d) < 1e-12) continue;
    const u = dot(s, h) / d;
    const q = cross(s, e);
    const v = dot(n, q) / d;
    const w = dot(f, q) / d;
    if (u >= 0 && v >= 0 && u + v <= 1 && w > 0 && w < near) [near, back] = [w, d < 0];
  }
  return back;
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * Where a mesh shows two faces of different colours in one plane (closer than `eps` m), over `tiny` m² or more: [{ area, at, normal }]. What lies
 * inside a solid isn't seen, nor what faces the ground it stands on.
 */
export function onePlane(m, { eps = 5e-4, tiny = 1e-3 } = {}) {
  const F = flats(m).sort((a, b) => a.d - b.d);
  const out = [];
  F.forEach((a, i) => {
    // (By how far their planes lie from the middle, so that few have to be compared.)
    for (let j = i + 1; j < F.length && F[j].d - a.d < 0.03; j++) {
      const b = F[j];
      if (dot(a.n, b.n) < 0.9995) continue;
      const o = over(a, b, tiny);
      if (!o || Math.abs(o.gap) > eps) continue;
      const at = [0, 0, 0];
      a.axes.forEach((k, q) => (at[k] = o.at[q]));
      at[a.drop] = o.at[2];
      if ((a.n[1] < -0.9 && at[1] < 0.15) || inside(m, at, a.n)) continue;
      out.push({ area: +o.area.toFixed(4), at: at.map((x) => +x.toFixed(3)), normal: a.n.map((x) => +x.toFixed(2)) });
    }
  });
  return out;
}

// ---------------------------------------------------------------- layers and the depth buffer's step

/**
 * How far one step of the depth buffer reaches `d` metres away (m): 24 bits and a near plane at 10 cm (docs/LOOK.md, "Depth
 * buffer"). Of two faces closer together than that, either may win, and which one changes as one moves.
 */
export const depthStep = (d) => d * d * 6e-7;
/** How the game chooses a level (packages/client/src/game/propLod.ts; the test holds the two together): by the size on screen, not by the written distance alone. */
const [COVER, FLOOR, CAP, HYSTERESIS] = [[0, 0.05, 0.015], [0, 20, 45], [0, 60, 150], 0.15];
/** From how far away a piece of `size` (m) draws each level, `lods` its written distances. */
export function levelStarts(lods, size) {
  const r = Math.hypot(...size) / 2;
  const out = [];
  lods.forEach((d, i) => { const k = Math.min(i, 2); out.push(i ? Math.max(d, FLOOR[k], Math.min(CAP[k], r / (Math.tan(1.35 / 2) * COVER[k])), out[i - 1] * (1 + 3 * HYSTERESIS)) : 0); });
  return out;
}
/** How far away level `i` is drawn at most: until the next one takes over (15 % past its line), the last at least to 200 m. */
export function levelReach(lods, i, size) {
  const at = levelStarts(lods, size);
  return i + 1 < at.length ? at[i + 1] * (1 + HYSTERESIS) : Math.max(200, at[i] * (1 + HYSTERESIS));
}
/** How far apart the layers of a level must lie on a piece of `size`, for `apart` (the nearest level stays as it is drawn). */
export const layerStep = (size, level) => (level ? depthStep(levelReach([0, 0, 0], level, size)) * 1.25 : 0);

/** Colours closer than this look alike from there (linear, of 1). */
const CONTRAST = 0.04;
/** A mesh's flat pieces that lie apart from each other: triangles that share corners and a plane. */
function flats(m) {
  const { P, I, C, UV } = m;
  const at = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
  const tris = [];
  for (let t = 0; t < I.length; t += 3) {
    const ids = [I[t], I[t + 1], I[t + 2]];
    const [a, b, c] = ids.map(at);
    const [e, f] = [b.map((x, k) => x - a[k]), c.map((x, k) => x - a[k])];
    const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    const l = Math.hypot(...n);
    if (l < 1e-9) continue;
    const u = n.map((x) => x / l);
    tris.push({ ids, v: [a, b, c], n: u, d: u[0] * a[0] + u[1] * a[1] + u[2] * a[2], c: [0, 1, 2].map((k) => C[ids[0] * 3 + k]), glows: UV[ids[0] * 2] > 0 && UV[ids[0] * 2 + 1] === 0.5 });
  }
  const users = new Map();
  tris.forEach((t, i) => t.ids.forEach((v) => (users.get(v) ?? users.set(v, []).get(v)).push(i)));
  const out = [];
  const seen = new Set();
  tris.forEach((t, i) => {
    if (seen.has(i)) return;
    const flat = { n: t.n, d: t.d, tris: [], ids: new Set(), free: true };
    for (const todo = [i]; todo.length; ) {
      const j = todo.pop();
      if (seen.has(j)) continue;
      const q = tris[j];
      if (q.n[0] * t.n[0] + q.n[1] * t.n[1] + q.n[2] * t.n[2] < 0.99999 || Math.abs(q.d - t.d) > 2e-4) { flat.free = false; continue; } // (A bend of a skin: its corners belong to both.)
      seen.add(j);
      flat.tris.push(q);
      for (const v of q.ids) { flat.ids.add(v); todo.push(...users.get(v).filter((k) => !seen.has(k))); }
    }
    const ax = t.n.map(Math.abs);
    flat.drop = ax[0] >= ax[1] && ax[0] >= ax[2] ? 0 : ax[1] >= ax[2] ? 1 : 2;
    const [x, y] = [0, 1, 2].filter((k) => k !== flat.drop);
    for (const q of flat.tris) { q.w = q.v.map((p) => [p[x], p[y]]); if (area2(...q.w) < 0) q.w.reverse(); }
    const all = flat.tris.flatMap((q) => q.w);
    flat.box = [0, 1].flatMap((k) => [Math.min(...all.map((p) => p[k])), Math.max(...all.map((p) => p[k]))]);
    flat.axes = [x, y];
    out.push(flat);
  });
  return out;
}

/** What two triangles have in common in 2D, both counter-clockwise: the corners of it. */
function common(A, B) {
  let P = A;
  for (let i = 0; i < 3 && P.length; i++) {
    const [p, q] = [B[i], B[(i + 1) % 3]];
    const Q = [];
    P.forEach((s, k) => {
      const e = P[(k + 1) % P.length];
      const [S, E] = [area2(p, q, s), area2(p, q, e)];
      if (S >= 0) Q.push(s);
      if (S * E < 0) Q.push([0, 1].map((j) => s[j] + ((e[j] - s[j]) * S) / (S - E)));
    });
    P = Q;
  }
  return P;
}

/** Where two flats that look the same way lie over each other in different colours: { gap (b over a, m, along their normal), area (m²), at }, or null. */
function over(a, b, tiny, contrast = CONTRAST) {
  if (a.drop !== b.drop || a.n[0] * b.n[0] + a.n[1] * b.n[1] + a.n[2] * b.n[2] < 0.996) return null;
  if (a.box[1] <= b.box[0] || b.box[1] <= a.box[0] || a.box[3] <= b.box[2] || b.box[3] <= a.box[2]) return null;
  let [area, sum] = [0, 0];
  let at = null;
  const [x, y] = a.axes;
  const height = (f, p) => (f.d - f.n[x] * p[0] - f.n[y] * p[1]) / f.n[f.drop];
  for (const s of a.tris) for (const t of b.tris) {
    if (s.glows === t.glows && Math.max(...[0, 1, 2].map((k) => Math.abs(s.c[k] - t.c[k]))) < contrast) continue;
    const poly = common(s.w, t.w);
    if (poly.length < 3) continue;
    let w = 0;
    for (let k = 1; k + 1 < poly.length; k++) w += Math.abs(area2(poly[0], poly[k], poly[k + 1])) / 2;
    if (w < 1e-7) continue;
    const p = [0, 1].map((k) => poly.reduce((q, z) => q + z[k], 0) / poly.length);
    area += w;
    sum += w * (height(b, p) - height(a, p)) * a.n[a.drop];
    at ??= [...p, height(b, p)];
  }
  return area < tiny ? null : { gap: sum / area, area, at };
}

/** The layers of a mesh that lie closer together than `need` (m), 5 cm² and more of them: [{ gap, area, normal }]. */
export function closeLayers(m, need, tiny = 5e-4) {
  const F = flats(m);
  const out = [];
  F.forEach((a, i) => { for (const b of F.slice(i + 1)) { const o = over(a, b, tiny); if (o && Math.abs(o.gap) < need) out.push({ gap: +Math.abs(o.gap).toFixed(5), area: +o.area.toFixed(4), normal: a.n.map((q) => +q.toFixed(2)) }); } });
  return out;
}

/**
 * Moves what lies on a face, layer by layer, out to at least `need` metres from what is under it (a level drawn far away: a
 * pane 6 mm in front of its frame goes black and light again there, `depthStep`). A flat whose corners belong to a bent skin stays.
 */
export function apart(m, need) {
  if (!need) return m;
  const F = flats(m).map((f) => Object.assign(f, { up: 0 }));
  const pairs = [];
  F.forEach((a, i) => { for (const b of F.slice(i + 1)) { const o = over(a, b, 2e-6, 0); if (o && Math.abs(o.gap) > 1e-5) pairs.push(o.gap > 0 ? { low: a, high: b, gap: o.gap } : { low: b, high: a, gap: -o.gap }); } });
  // Which faces share an edge: those of one body; and in one plane two pieces of one face (two colours of a pane), which stay side by side.
  const free = F.filter((f) => f.free);
  const kin = new Map(free.map((f) => [f, new Set()]));
  for (const l of edges(m, free).values()) if (l.length === 2) { kin.get(l[0].f).add(l[1].f); kin.get(l[1].f).add(l[0].f); }
  const beside = free.flatMap((f) => [...kin.get(f)].filter((g) => dot(f.n, g.n) > 0.99999 && Math.abs(f.d - g.d) < 2e-4).map((g) => [f, g]));
  // From the lowest up, until nothing moves (a layer that rose lifts the ones over it).
  for (let moved = true, k = 0; moved && k < 40; k++) {
    moved = false;
    for (const p of pairs) {
      const short = p.low.up + need - p.gap - p.high.up;
      if (short > 1e-6 && p.high.free) { p.high.up += short; moved = true; }
    }
    for (const [f, g] of beside) if (g.up - f.up > 1e-6) { f.up = g.up; moved = true; }
  }
  if (!F.some((f) => f.up)) return m;
  // (A corner goes with every face that meets in it: a post's front that rises takes its sides along, or one looks into the post between them.)
  const met = corners(m, free);
  const to = [];
  for (const f of free) for (const v of f.ids) to.push([v, cornerMove(f, met.get(place(m, v)), kin.get(f))]);
  for (const [v, x] of to) for (let k = 0; k < 3; k++) m.P[v * 3 + k] += x[k];
  return m;
}

const place = (m, v) => [0, 1, 2].map((k) => Math.round(m.P[v * 3 + k] * 2e4)).join();
/** Which of these flats have a corner in the same place: Map(place -> flats). */
function corners(m, F) {
  const met = new Map();
  for (const f of F) for (const v of f.ids) { const at = place(m, v); const l = met.get(at) ?? met.set(at, []).get(at); if (!l.includes(f)) l.push(f); }
  return met;
}

/** The edges of these flats by where they are: Map(places -> [{ f, ends: its own two corners, in the same order }]). Two of the same body have it once each. */
function edges(m, F) {
  const all = new Map();
  for (const f of F) for (const t of f.tris) t.ids.forEach((v, i) => {
    const w = t.ids[(i + 1) % 3];
    const [a, b] = [place(m, v), place(m, w)];
    if (a === b) return;
    const key = a < b ? `${a}|${b}` : `${b}|${a}`;
    (all.get(key) ?? all.set(key, []).get(key)).push({ f, ends: a < b ? [v, w] : [w, v] });
  });
  return all;
}

/**
 * Where flat `f`'s corner goes when each flat that meets in it rises by its own `up`: on f's plane always, and on as many of the others as can be had,
 * those it shares an edge with first (`kin`: the faces of one body, not of the one beside it), then the highest.
 */
function cornerMove(f, met, kin) {
  const x = f.n.map((q) => q * f.up);
  const base = [f.n];
  for (const g of met.filter((q) => q !== f).sort((a, b) => kin.has(b) - kin.has(a) || b.up - a.up)) {
    if (base.length === 3) break;
    let e = g.n;
    for (const b of base) { const s = dot(e, b); e = e.map((q, k) => q - b[k] * s); }
    const l = Math.hypot(...e);
    if (l < 0.3) continue; // (Nearly the same plane: the corner would run far off.)
    const s = (g.up - dot(g.n, x)) / l;
    e.forEach((q, k) => (x[k] += (q / l) * s));
    base.push(e.map((q) => q / l));
  }
  return x;
}

/** The edges two flats shared at the positions `drawn` that stand open now: [{ gap (m, at the wider end), long (m) }]. */
export function openEdges(m, drawn, least = 1e-3) {
  const D = { ...m, P: drawn };
  const at = (v) => [0, 1, 2].map((k) => m.P[v * 3 + k]);
  const apartBy = (v, w) => Math.hypot(...at(v).map((q, k) => q - at(w)[k]));
  const out = [];
  // (Two faces only: where more meet, boxes stand side by side and each goes its own way.)
  for (const l of edges(D, flats(D).filter((f) => f.free)).values()) if (l.length === 2 && l[0].f !== l[1].f) {
    const gap = Math.max(apartBy(l[0].ends[0], l[1].ends[0]), apartBy(l[0].ends[1], l[1].ends[1]));
    if (gap > least) out.push({ gap, long: apartBy(...l[0].ends) });
  }
  return out;
}

/**
 * The layers of a mesh, closer together than `need` (m) at the positions `drawn`, that lie the other way round in it now: what was on top has gone
 * behind (a pane over its own bars). None after `layersApart`.
 */
export function turnedRound(m, drawn, need) {
  const F = flats({ ...m, P: drawn }).sort((a, b) => a.d - b.d);
  const now = (f) => {
    const tris = f.tris.map((t) => { const v = t.ids.map((i) => [0, 1, 2].map((k) => m.P[i * 3 + k])); return { ...t, v, w: v.map((p) => f.axes.map((k) => p[k])) }; });
    for (const t of tris) if (area2(...t.w) < 0) t.w.reverse();
    return { ...f, tris, d: dot(f.n, tris[0].v[0]) };
  };
  const out = [];
  F.forEach((a, i) => {
    for (let j = i + 1; j < F.length && F[j].d - a.d < need + 0.03; j++) {
      const was = over(a, F[j], 1e-6, 0);
      if (!was || Math.abs(was.gap) < 1e-5 || Math.abs(was.gap) > need) continue;
      const is = over(now(a), now(F[j]), 1e-7, 0);
      if (is && is.gap * was.gap < 0 && Math.abs(is.gap) > 1e-5) out.push({ was: was.gap, is: is.gap, area: +was.area.toFixed(4), normal: a.n.map((q) => +q.toFixed(2)) });
    }
  });
  return out;
}

/** What covers less than a pixel from `d` metres away doesn't count (m²). */
export const tinyAt = (d) => (d * 1.2e-3) ** 2;

/**
 * A finished middle or far level with its layers as far apart as the depth buffer needs where the game draws it (`lods`: the family's written distances),
 * inside the family's size: a thin piece spreads its layers over the thickness it has. A level that needs nothing stays as it is. The build does this
 * for every family (kitprops.mjs), after a level's own look was chosen (farLook.mjs).
 */
export function layersApart(m, lods, level, size) {
  const reach = levelReach(lods, level, size);
  const step = depthStep(reach);
  const closest = () => Math.min(...closeLayers(m, step * 1.1, tinyAt(reach)).map((x) => x.gap)); // (None: Infinity.)
  const was = closest();
  if (was === Infinity) return m;
  const asDrawn = [...m.P];
  // (Twice at most: what pressing it back into its size took away comes back.)
  for (let k = 0; k < 2; k++) if (!squeezed(apart(m, step * 1.25), size)) break;
  // (A piece with no room at all, a closet's front of 12 mm, may come out closer than it was drawn.)
  if (closest() < was) m.P = asDrawn;
  return m;
}

/** Presses a mesh back into `size` where it sticks out; says whether it did. */
function squeezed(m, size) {
  const [lo, hi] = m.bounds();
  const box = [[-size[0] / 2, size[0] / 2], [0, size[1]], [-size[2] / 2, size[2] / 2]];
  return box.map(([a, b], k) => {
    const [from, to] = [Math.max(a, lo[k]), Math.min(b, hi[k])];
    if (from - lo[k] < 1e-6 && hi[k] - to < 1e-6) return false;
    const s = (to - from) / (hi[k] - lo[k]);
    for (let i = k; i < m.P.length; i += 3) m.P[i] = from + (m.P[i] - lo[k]) * s;
    return true;
  }).includes(true);
}
