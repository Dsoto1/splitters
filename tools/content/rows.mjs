// `rows` (a Meshy entry in content/guns.json): a model made longer by repeating rows of its own pattern, never by
// stretching it, so its frame, bolts and lines keep their thickness (the planted Riot Shield: docs/GUNPLAY_SPEC.md,
// "A planted shield"). Everything is in the download's own frame: X across, Y up, +Z the front, its back flat at `back`.
//
//   { "back": z, "paint": [x, y], "parts": [{ "x": [min, max], "over": z, "above": y, "shift": dx, "plain": { "from": y, "row": h, "by": h2 }, "from": y, "row": h, "times": n }] }
//
// The model is taken apart into `parts`, upright slices between two X planes. A part with `over` also takes what
// stands in front of that depth, or higher than `above`, beyond its planes (a handle that overhangs its neighbour),
// up to `reach` past them; its neighbours leave that to it. `plain` names the one slice that may be drawn longer, by
// `by`: a place where nothing but straight edges runs up the model (a window's sides). In each part the slice from `from` to `from + row` is stood in `times` more
// times and what is above it moves up. `shift` then moves the part sideways (a wing tucked in behind the middle).
// `windows`: [{ "ring": [[x, y], ...], "z": pane, "halo": m }], convex openings (corners in turn) cut right through first, closed by a rim
// and given one flat pane at `z` in the colour at `glass` ([x, y], a spot on a painted window: prepare-guns.mjs `glass` then
// makes it clear); the back within `halo` of an opening gets the colour at `paint` (Meshy paints a window's pale shine onto the frame behind it).
// Where two rows meet, edges that fit (within FIT) are joined to one another; an edge left open is closed by a wall
// down to the back, in the colour the download has at `paint`.

/** Edges of two rows closer than this (download units) are joined. */
const FIT = 0.006;
const STRIDE = 8;

/** A soup of triangles: 24 numbers each (three corners of position, normal and texture coordinate). */
function toSoup(P, N, UV, idx) {
  const out = new Float32Array(idx.length * STRIDE);
  idx.forEach((v, i) => out.set([P[v * 3], P[v * 3 + 1], P[v * 3 + 2], N[v * 3], N[v * 3 + 1], N[v * 3 + 2], UV[v * 2], UV[v * 2 + 1]], i * STRIDE));
  return out;
}

/** How far along an axis (0, 1, 2) or a direction ([x, y, z]) a corner lies. */
const along = (v, axis) => (typeof axis === 'number' ? v[axis] : v[0] * axis[0] + v[1] * axis[1] + v[2] * axis[2]);

/**
 * Cut a soup at the plane `axis` (0, 1, 2, or a direction) = `at`: the triangles below and above it, and the cut's edges (each two corners, in the order that
 * keeps the lower side on the left: `edges` belongs to both sides).
 */
export function cutSoup(soup, axis, at) {
  const [below, above, edges] = [[], [], []];
  for (let t = 0; t < soup.length; t += STRIDE * 3) {
    const c = [0, 1, 2].map((k) => soup.subarray(t + k * STRIDE, t + (k + 1) * STRIDE));
    // (A corner on the plane counts as above it: no triangle without area comes of it.)
    const up = c.map((v) => along(v, axis) >= at);
    const n = up.filter(Boolean).length;
    if (n === 0 || n === 3) {
      for (const v of c) (n ? above : below).push(...v);
      continue;
    }
    const lone = up.findIndex((u) => u === (n === 1));
    const [a, b, d] = [c[lone], c[(lone + 1) % 3], c[(lone + 2) % 3]];
    // Each cut edge is worked out from its lower corner, so the triangles on either side of it get the very same point.
    const cross = (p, q) => {
      const [lo, hi] = along(p, axis) < along(q, axis) ? [p, q] : [q, p];
      const k = (at - along(lo, axis)) / (along(hi, axis) - along(lo, axis));
      const v = Array.from(lo, (x, i) => x + (hi[i] - x) * k);
      if (typeof axis === 'number') v[axis] = at;
      return v;
    };
    const [ab, ad] = [cross(a, b), cross(a, d)];
    const [one, two] = n === 1 ? [above, below] : [below, above];
    one.push(...a, ...ab, ...ad);
    two.push(...ab, ...b, ...d, ...ab, ...d, ...ad);
    edges.push(n === 1 ? [ab, ad] : [ad, ab]);
  }
  return { below: Float32Array.from(below), above: Float32Array.from(above), edges };
}

/** Walls from cut edges down to the back (an edge at the back itself needs none): `side` 1 faces up the axis (or direction), -1 down it. */
function walls(edges, axis, side, back, uv) {
  const out = [];
  const nrm = [0, 1, 2].map((k) => side * (typeof axis === 'number' ? (k === axis ? 1 : 0) : axis[k]));
  for (const [a, b] of edges) {
    if (Math.max(a[2], b[2]) < back + 0.004) continue;
    const at = (p, z) => [p[0], p[1], z, ...nrm, ...uv];
    let quad = [at(a, a[2]), at(b, b[2]), at(b, back), at(a, back)];
    // Wound to face along its normal.
    const [u, v] = [quad[1].map((x, i) => x - quad[0][i]), quad[2].map((x, i) => x - quad[0][i])];
    const face = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (along(face, nrm) < 0) quad = quad.reverse();
    for (const k of [0, 1, 2, 0, 2, 3]) out.push(...quad[k]);
  }
  return Float32Array.from(out);
}

const join = (list) => {
  const out = new Float32Array(list.reduce((n, a) => n + a.length, 0));
  let at = 0;
  for (const a of list) {
    out.set(a, at);
    at += a.length;
  }
  return out;
};

const moved = (soup, axis, by) => {
  const out = soup.slice();
  for (let i = axis; i < out.length; i += STRIDE) out[i] += by;
  return out;
};

/** Corners by the cell of their X and Z, for the nearest one within FIT. */
function nearest(edges) {
  const cells = new Map();
  const key = (x, z) => `${Math.floor(x / FIT)},${Math.floor(z / FIT)}`;
  for (const e of edges) for (const p of e) (cells.get(key(p[0], p[2])) ?? cells.set(key(p[0], p[2]), []).get(key(p[0], p[2]))).push(p);
  return (x, z) => {
    let best = null;
    let d = FIT;
    for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) {
      for (const p of cells.get(key(x + i * FIT, z + k * FIT)) ?? []) {
        const r = Math.hypot(p[0] - x, p[2] - z);
        if (r < d) [best, d] = [p, r];
      }
    }
    return best;
  };
}

/** The part of an edge below a plane, or null. */
function clip([a, b], axis, at) {
  const [da, db] = [along(a, axis) - at, along(b, axis) - at];
  if (da >= 0 && db >= 0) return null;
  if (da < 0 && db < 0) return [a, b];
  const mid = a.map((x, i) => x + (b[i] - x) * (da / (da - db)));
  return da < 0 ? [a, mid] : [mid, b];
}

/** A convex opening cut right through, its rim closed, one flat pane in it, and the back round it in one colour. */
function openWindow(soup, { ring, z, halo }, back, paint, glass) {
  const middle = [0, 1].map((k) => ring.reduce((n, p) => n + p[k], 0) / ring.length);
  // Each side as a plane, its direction pointing out of the opening.
  const sides = ring.map((p, i) => {
    const q = ring[(i + 1) % ring.length];
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    let n = [(q[1] - p[1]) / len, (p[0] - q[0]) / len, 0];
    if ((middle[0] - p[0]) * n[0] + (middle[1] - p[1]) * n[1] > 0) n = n.map((x) => -x);
    return { n, at: p[0] * n[0] + p[1] * n[1] };
  });
  const out = [];
  let inside = soup;
  for (const side of sides) {
    const cut = cutSoup(inside, side.n, side.at);
    out.push(cut.above);
    inside = cut.below;
    const rim = cut.edges.map((e) => sides.reduce((x, o) => (x && o !== side ? clip(x, o.n, o.at) : x), e)).filter(Boolean);
    out.push(walls(rim, side.n, -1, back, paint));
  }
  const frame = join(out);
  for (let t = 0; t < frame.length; t += STRIDE * 3) {
    const c = [0, 1, 2].map((k) => frame.subarray(t + k * STRIDE, t + (k + 1) * STRIDE));
    const near = c.every((v) => v[2] < back + 0.006 && v[5] < -0.3 && sides.every((s) => along(v, s.n) < s.at + halo));
    if (near) for (const v of c) v.set(paint, 6);
  }
  const pane = [];
  for (let i = 1; i + 1 < ring.length; i++) for (const p of [ring[0], ring[i], ring[i + 1]]) pane.push(p[0], p[1], z, 0, 0, 1, ...glass);
  return join([frame, Float32Array.from(pane)]);
}

/** One part with its row from `from` to `from + row` standing `times` more times. */
function repeat(soup, { from, row, times }, back, uv) {
  const low = cutSoup(soup, 1, from);
  const high = cutSoup(low.above, 1, from + row);
  const out = [low.below, high.below];
  let open = 0;
  // The row's own top edges (what the next row, and at last the rest, is joined to), and its bottom ones.
  const tops = high.edges;
  const fits = nearest(tops);
  const feet = new Map();
  for (const e of low.edges) for (const p of e) feet.set(`${p[0]},${p[2]}`, fits(p[0], p[2]));
  const foot = (p) => feet.get(`${p[0]},${p[2]}`);
  const fitsFoot = nearest(low.edges);
  for (let k = 1; k <= times; k++) {
    // The row again, its bottom corners laid on the top corners of the row below.
    const copy = high.below.slice();
    for (let i = 0; i < copy.length; i += STRIDE) {
      if (copy[i + 1] === Math.fround(from)) {
        const p = feet.get(`${copy[i]},${copy[i + 2]}`) ?? fits(copy[i], copy[i + 2]);
        if (p) [copy[i], copy[i + 2]] = [p[0], p[2]];
      }
      copy[i + 1] += row * k;
    }
    out.push(copy);
    const shut = (edges, side) => {
      open += edges.length;
      out.push(moved(walls(edges, 1, side, back, uv), 1, side > 0 ? row * (k - 1) : row * k));
    };
    shut(tops.filter(([a, b]) => !fitsFoot(a[0], a[2]) || !fitsFoot(b[0], b[2])), 1);
    shut(low.edges.filter(([a, b]) => !foot(a) || !foot(b)), -1);
  }
  out.push(moved(high.above, 1, row * times));
  return { soup: join(out), open };
}

/** The slice from `from` to `from + row` drawn `by` longer, what is above it moved up. */
function draw(soup, { from, row, by }) {
  const low = cutSoup(soup, 1, from);
  const mid = cutSoup(low.above, 1, from + row);
  const long = mid.below.slice();
  for (let i = 1; i < long.length; i += STRIDE) long[i] = from + (long[i] - from) * ((row + by) / row);
  return join([low.below, long, moved(mid.above, 1, by)]);
}

/** Take a mesh apart and build it longer (see above): { P, N, UV, idx } in, the same out. */
export function longer({ P, N, UV, idx }, { back, paint, parts, windows = [], glass = null }) {
  let whole = toSoup(P, N, UV, idx);
  // The front's texture coordinate at a spot: what a wall, a pane is painted with.
  const colourAt = ([x, y]) => {
    let uv = [0, 0];
    let best = Infinity;
    for (let i = 0; i < whole.length; i += STRIDE) {
      const d = Math.hypot(whole[i] - x, whole[i + 1] - y) - whole[i + 2] * 0.1;
      if (d < best) [best, uv] = [d, [whole[i + 6], whole[i + 7]]];
    }
    return uv;
  };
  const uv = colourAt(paint);
  const clear = glass && colourAt(glass);
  for (const w of windows) whole = openWindow(whole, w, back, uv, clear);
  const proud = parts.filter((p) => p.over !== undefined);
  const done = [];
  for (const part of parts) {
    const [lo, hi] = part.x;
    const pieces = [];
    const slice = (soup, a, b, floor) => {
      const left = cutSoup(soup, 0, a);
      const right = cutSoup(left.above, 0, b);
      pieces.push(right.below);
      return [[left.edges, -1], [right.edges, 1]].map(([e, side]) => [e.filter(([p]) => p[0] >= a && p[0] <= b), side, floor]);
    };
    const shut = slice(whole, lo, hi, back);
    if (part.over !== undefined) {
      // What stands over its planes: all of it higher than `above`, and below that what is in front of `over`.
      const { below, above } = cutSoup(whole, 1, part.above);
      const front = cutSoup(below, 2, part.over).above;
      for (const from of [above, front]) for (const [a, b] of [[lo - part.reach, lo], [hi, hi + part.reach]]) slice(from, a, b, part.over);
      for (const s of shut) s[0] = s[0].map((e) => clip(e, 1, part.above)).filter(Boolean);
    }
    let soup = join(pieces);
    // A neighbour's overhang is the neighbour's.
    for (const p of proud) {
      if (p === part) continue;
      for (const [a, b] of [[p.x[0] - p.reach, p.x[0]], [p.x[1], p.x[1] + p.reach]]) {
        if (b <= lo || a >= hi) continue;
        const near = cutSoup(soup, 0, a);
        const far = cutSoup(near.above, 0, b);
        soup = join([near.below, cutSoup(cutSoup(far.below, 1, p.above).below, 2, p.over).below, far.above]);
      }
    }
    // Its own cut sides are closed before its rows are repeated, so every row has them.
    const sides = part.closed ? shut.map(([e, side, floor]) => walls(e, 0, side, floor, uv)) : [];
    const own = join([soup, ...sides]);
    const made = repeat(part.plain ? draw(own, part.plain) : own, part, back, uv);
    console.log(`  rows: ${part.times} more of ${part.row} in the part from ${lo} to ${hi}; ${made.open} edges between rows closed by walls`);
    done.push(part.shift ? moved(made.soup, 0, part.shift) : made.soup);
  }
  const soup = join(done);
  const n = soup.length / STRIDE;
  const out = { P: new Float32Array(n * 3), N: new Float32Array(n * 3), UV: new Float32Array(n * 2), idx: new Uint32Array(n) };
  for (let i = 0; i < n; i++) {
    const at = i * STRIDE;
    out.P.set(soup.subarray(at, at + 3), i * 3);
    const len = Math.hypot(soup[at + 3], soup[at + 4], soup[at + 5]) || 1;
    for (let k = 0; k < 3; k++) out.N[i * 3 + k] = soup[at + 3 + k] / len;
    out.UV.set(soup.subarray(at + 6, at + 8), i * 2);
    out.idx[i] = i;
  }
  return out;
}
