// Coplanar layers in a kit prop (z-fighting): two triangles of different colours facing the same way in the same
// plane (within `eps`), overlapping by more than a sliver. The depth test can't tell which is in front, so they
// shimmer as the camera moves (the owner's St. Jasper's wall crest, 2026-11-22: its gold border lay on the board's face).
// A layer drawn over another must stand off it (a few millimetres at the prop's smallest placed scale).

const EPS_AREA = 1e-6;

/** Twice the signed area of a 2D triangle. */
const area2 = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

/** Whether two 2D triangles overlap by more than `tol` (separating axes over both triangles' edges, shrunk by `tol`). */
function overlap2(A, B, tol) {
  for (const T of [A, B]) {
    for (let i = 0; i < 3; i++) {
      const p = T[i];
      const q = T[(i + 1) % 3];
      const n = [q[1] - p[1], p[0] - q[0]];
      const l = Math.hypot(n[0], n[1]);
      if (l < 1e-12) return false;
      const proj = (v) => (v[0] * n[0] + v[1] * n[1]) / l;
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (const v of A) {
        const s = proj(v);
        a0 = Math.min(a0, s);
        a1 = Math.max(a1, s);
      }
      for (const v of B) {
        const s = proj(v);
        b0 = Math.min(b0, s);
        b1 = Math.max(b1, s);
      }
      if (Math.min(a1, b1) - Math.max(a0, b0) <= tol) return false;
    }
  }
  return true;
}

/**
 * The coplanar overlapping pairs of differently coloured triangles in a mesh ({ P, I, C }), at most `limit` of them:
 * [{ a, b, normal, offset }] (triangle indices, the shared plane).
 * `eps`: how close two planes count as one (metres); `tol`: how far two triangles must overlap to count (metres).
 */
export function coplanarLayers(mesh, { eps = 0.0005, tol = 0.002, limit = 5 } = {}) {
  const { P, I, C } = mesh;
  const tris = [];
  for (let t = 0; t < I.length; t += 3) {
    const v = [I[t], I[t + 1], I[t + 2]].map((i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]);
    const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]];
    const e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const l = Math.hypot(n[0], n[1], n[2]);
    if (l < EPS_AREA) continue;
    const u = [n[0] / l, n[1] / l, n[2] / l];
    const c = I[t] * 3;
    const colour = `${C[c].toFixed(3)},${C[c + 1].toFixed(3)},${C[c + 2].toFixed(3)}`;
    tris.push({ t: t / 3, v, n: u, d: u[0] * v[0][0] + u[1] * v[0][1] + u[2] * v[0][2], colour });
  }
  // Bucket by direction (rounded normal) so only like-facing triangles are compared.
  const buckets = new Map();
  for (const tr of tris) {
    const key = tr.n.map((x) => Math.round(x * 50)).join(',');
    let b = buckets.get(key);
    if (!b) buckets.set(key, (b = []));
    b.push(tr);
  }
  const found = [];
  for (const b of buckets.values()) {
    b.sort((x, y) => x.d - y.d);
    for (let i = 0; i < b.length; i++) {
      const A = b[i];
      // The plane's two longest axes to draw it in 2D.
      const ax = A.n.map(Math.abs);
      const drop = ax[0] >= ax[1] && ax[0] >= ax[2] ? 0 : ax[1] >= ax[2] ? 1 : 2;
      const [x, y] = [0, 1, 2].filter((k) => k !== drop);
      const a2 = A.v.map((p) => [p[x], p[y]]);
      for (let j = i + 1; j < b.length && b[j].d - A.d <= eps; j++) {
        const B = b[j];
        if (B.colour === A.colour) continue;
        if (A.n[0] * B.n[0] + A.n[1] * B.n[1] + A.n[2] * B.n[2] < 0.9995) continue;
        const b2 = B.v.map((p) => [p[x], p[y]]);
        if (Math.abs(area2(...a2)) < EPS_AREA || Math.abs(area2(...b2)) < EPS_AREA) continue;
        if (!overlap2(a2, b2, tol)) continue;
        found.push({ a: A.t, b: B.t, normal: A.n.map((q) => +q.toFixed(3)), offset: +A.d.toFixed(4) });
        if (found.length >= limit) return found;
      }
    }
  }
  return found;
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
  // From the lowest up, until nothing moves (a layer that rose lifts the ones over it).
  for (let moved = true, k = 0; moved && k < 40; k++) {
    moved = false;
    for (const p of pairs) {
      const short = p.low.up + need - p.gap - p.high.up;
      if (short > 1e-6 && p.high.free) { p.high.up += short; moved = true; }
    }
  }
  for (const f of F) if (f.up) for (const v of f.ids) for (let k = 0; k < 3; k++) m.P[v * 3 + k] += f.n[k] * f.up;
  return m;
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
