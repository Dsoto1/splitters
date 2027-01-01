// Vessels (kit-prop type `vessel`, docs/CONTENT_PIPELINE.md, "Kit props"; the camp and vessel kit, 2026-12-27): a storage
// urn, the same urn broken, a tall vase and an oak barrel. Clay is thrown on a wheel here as there: a profile turned
// round, each ring a hair out of true, a foot to stand on and a lip to pour from; the barrel is coopered, stave by stave.
// Nothing glows, nothing is written on them, and the painted bands are plain teeth and rings of our own.
//
// The helpers every piece of this kit is made with stand first (camp.mjs and tomb.mjs take them from here): `skin` draws
// a surface over a grid of points (a pot, a sheet of canvas, a hull), `tube` a round thing along a path (a pole, a rope, a
// handle), `along` turns the wood's grain the way a board runs, `fill` draws a finished piece out to its box to the millimetre.
//
// Shadows (atmosphere.ts, `normalBias`): the sun's shadow map draws every face pulled in along its normal, up to 14 mm. Where
// two faces with normals of their own meet in an inside corner they come apart, and the sun shines through the piece as a
// thin bright line in its shadow. So an inside corner is either smooth, or one of its faces runs on behind the other.

import { rng } from '../env/rng.mjs';
import { noise3 } from '../env/noise.mjs';
import { cross, norm, sub } from '../env/mesh.mjs';
import { Mesh, clamp01, groundShade, hex, mix3, quad, quadN, scale3, triN } from './geom.mjs';
import { detailCoords } from './glb.mjs';

// ---------------------------------------------------------------- helpers

/** Three points in a line (or two in one place): no triangle. */
const flat = (a, b, c) => { const n = cross(sub(b, a), sub(c, a)); return Math.hypot(n[0], n[1], n[2]) < 1e-9; };

/**
 * A surface over a grid of points, `P[row][column]`: rows from its foot to its head, columns counter-clockwise seen from
 * above (`wrap`: the last meets the first), so that it faces outward. Smooth, except at the rows named in `hard`, whose
 * edges are creases, and at the columns `seam(c)` names (a melon's ribs). Every band (the strip between two rows) has corners of its own, so a colour may change sharply from
 * one band to the next, and across a seam: `colour(p, n, band, strip)`, the strip being the one between two columns. `teeth(band)` gives a band two colours instead, set against each
 * other as a row of teeth, two columns to a tooth. `back`: the other side is drawn too, `back(row)` metres behind it (canvas), in `lining`'s
 * colour if there is one. In a piece that collides mind what 0 does: a round finds no way out of a sheet without a
 * thickness and stops, while one of a few millimetres lets it through as cloth does. Where a row lies on the one below it (a wall that is broken off there) nothing is drawn.
 * `pairs(row)`: that ring has half as many points, each standing in it twice, for the columns 2k and 2k + 1 (a narrow neck or foot needs no more): both are one smooth corner.
 * `lay(row, column)`: where that corner reads the family's detail picture, [along the grain, across it] in metres (without it, flat on the axis its face looks along).
 */
export function skin(m, P, colour, { wrap = false, hard = [], seam = null, back = null, lining = null, teeth = null, lay = null, pairs = null } = {}) {
  const rows = P.length;
  const cols = P[0].length;
  const spans = wrap ? cols : cols - 1;
  const at = (r, c) => P[r][wrap ? (c + cols) % cols : c];
  // Each quad's own normal, weighted by its size.
  const face = [];
  for (let r = 0; r + 1 < rows; r++) {
    face.push([]);
    for (let c = 0; c < spans; c++) {
      const [a, b, d, e] = [at(r, c), at(r + 1, c), at(r, c + 1), at(r + 1, c + 1)];
      face[r].push(cross(sub(e, a), sub(d, b)));
    }
  }
  // (`side`: the column's strip the corner belongs to, which matters where a seam runs.)
  const normalAt = (band, row, c, side) => {
    const n = [0, 0, 0];
    for (const b of [row - 1, row]) {
      if (b < 0 || b >= rows - 1 || (b !== band && hard.includes(row))) continue;
      for (const k of seam?.(wrap ? c % cols : c) ? [side] : pairs?.(row) ? (c % 2 ? [c - 2, c - 1, c] : [c - 1, c, c + 1]) : [c - 1, c]) {
        const f = face[b][wrap ? (k + cols) % cols : k];
        if (f) for (let i = 0; i < 3; i++) n[i] += f[i];
      }
    }
    return norm(n);
  };
  const out = (p, n, band, c, flip, row, column) => {
    const id = flip ? m.vertex([p[0] - n[0] * back(row), p[1] - n[1] * back(row), p[2] - n[2] * back(row)], [-n[0], -n[1], -n[2]], [0, 0], (lining ?? colour)(p, n, band, c)) : m.vertex(p, n, [0, 0], colour(p, n, band, c));
    if (lay) (m.laid ??= new Map()).set(id, lay(row, column));
    return id;
  };
  for (let r = 0; r + 1 < rows; r++) {
    const pair = teeth?.(r);
    if (pair) {
      for (let c = 0; c < spans; c++) {
        const [lo, hi, hiNext, loNext] = [[r, c], [r + 1, c], [r + 1, c + 1], [r, c + 1]].map(([q, k]) => ({ p: at(q, k), n: normalAt(r, q, k, c) }));
        // Two columns a tooth: its point stands on the odd column.
        const [rise, gap] = c % 2 ? [[lo, hi, loNext], [hi, hiNext, loNext]] : [[lo, hiNext, loNext], [lo, hi, hiNext]];
        for (const [t, k] of [[rise, pair[0]], [gap, pair[1]]]) if (!flat(...t.map((v) => v.p))) m.tri(...t.map((v) => m.vertex(v.p, v.n, [0, 0], k(v.p, v.n))));
      }
      continue;
    }
    for (const flip of back ? [false, true] : [false]) {
      // Each strip's left and right corners; the right ones are the next strip's left ones, but for a seam.
      const ring = (q) => {
        const left = [];
        const right = [];
        for (let c = 0; c <= spans; c++) {
          const own = seam?.(wrap ? c % cols : c);
          if (c < spans || !own) left.push(out(at(q, c), normalAt(r, q, c, c), r, c, flip, q, c));
          if (c > 0) right.push(own ? out(at(q, c), normalAt(r, q, c, c - 1), r, c - 1, flip, q, c) : left[c]);
        }
        return [left, right];
      };
      const [[lo, loNext], [hi, hiNext]] = [ring(r), ring(r + 1)];
      for (let c = 0; c < spans; c++) {
        const corners = [[lo[c], at(r, c)], [hi[c], at(r + 1, c)], [hiNext[c], at(r + 1, c + 1)], [loNext[c], at(r, c + 1)]];
        for (const t of [[0, 1, 2], [0, 2, 3]]) {
          const [a, b, d] = t.map((k) => corners[k]);
          if (flat(a[1], b[1], d[1])) continue;
          if (flip) m.tri(a[0], d[0], b[0]);
          else m.tri(a[0], b[0], d[0]);
        }
      }
    }
  }
  return m;
}

/**
 * A round thing along a path of points: a pole, a rope, a handle. `radius` is one number or one for each point (or
 * [across, along `up`] for a flat strap); `closed`: the path comes back to its start; `caps`: its ends are shut; `flat`:
 * every side is a face of its own (a squared beam).
 */
export function tube(m, path, radius, sides, colour, { closed = false, caps = false, up = [0, 1, 0], phase = 0, flat = false } = {}) {
  const n = path.length;
  const dirAt = (i) => norm(sub(path[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], path[closed ? (i + n - 1) % n : Math.max(0, i - 1)]));
  let u = null;
  const rings = path.map((q, i) => {
    const d = dirAt(i);
    // The ring's first axis is carried along the path, so the thing doesn't twist.
    const from = u ?? (Math.abs(d[0] * up[0] + d[1] * up[1] + d[2] * up[2]) > 0.95 ? [1, 0, 0] : up);
    const k = from[0] * d[0] + from[1] * d[1] + from[2] * d[2];
    u = norm([from[0] - d[0] * k, from[1] - d[1] * k, from[2] - d[2] * k]);
    const v = cross(u, d);
    const rad = Array.isArray(radius) ? radius[i] ?? radius[radius.length - 1] : radius;
    const [ru, rv] = Array.isArray(rad) ? [rad[1], rad[0]] : [rad, rad];
    return Array.from({ length: sides }, (_, s) => {
      const a = phase + (s / sides) * Math.PI * 2;
      const [c, z] = [Math.cos(a) * ru, Math.sin(a) * rv];
      return [q[0] + u[0] * c + v[0] * z, q[1] + u[1] * c + v[1] * z, q[2] + u[2] * c + v[2] * z];
    });
  });
  if (closed) rings.push(rings[0]);
  // (The grain runs along it.)
  const far = [0];
  for (let i = 1; i < rings.length; i++) far.push(far[i - 1] + Math.hypot(...sub(path[i % n], path[i - 1])));
  const girth = 2 * Math.PI * Math.max(...[radius].flat(2));
  skin(m, rings, colour, { wrap: true, seam: flat ? () => true : null, lay: (row, c) => [far[row], (c / sides) * girth] });
  if (caps) {
    for (const [i, s] of [[0, -1], [n - 1, 1]]) {
      const d = scale3(dirAt(i), s);
      const c = m.vertex(path[i], d, [0, 0], colour(path[i], d, i ? n - 2 : 0, 0));
      const ids = rings[i].map((p) => m.vertex(p, d, [0, 0], colour(p, d, i ? n - 2 : 0, 0)));
      for (let k = 0; k < sides; k++) {
        const [a, b] = [ids[k], ids[(k + 1) % sides]];
        if (s > 0) m.tri(c, b, a);
        else m.tri(c, a, b);
      }
    }
  }
  return m;
}

/** What `draw` puts on `m` are boards that run along `dir`: the wood's grain runs that way on every face of them (but for their ends). */
export function along(m, dir, draw) {
  const from = m.vertexCount;
  draw();
  for (let v = from; v < m.vertexCount; v++) {
    const [p, n] = [m.P, m.N].map((q) => [q[v * 3], q[v * 3 + 1], q[v * 3 + 2]]);
    const k = dir[0] * n[0] + dir[1] * n[1] + dir[2] * n[2];
    const t = norm([dir[0] - n[0] * k, dir[1] - n[1] * k, dir[2] - n[2] * k]);
    if (Math.abs(k) > 0.9 || m.laid?.has(v)) continue;
    const w = cross(n, t);
    (m.laid ??= new Map()).set(v, [p[0] * t[0] + p[1] * t[1] + p[2] * t[2], p[0] * w[0] + p[1] * w[1] + p[2] * w[2]]);
  }
}

/** Draws a finished piece out to its box, [-w/2, w/2] × [0, h] × [-d/2, d/2] (a turned ring out of true, a stone's corner: a few millimetres). */
export function fill(m, size) {
  const [lo, hi] = m.bounds();
  const want = [[-size[0] / 2, size[0] / 2], [0, size[1]], [-size[2] / 2, size[2] / 2]];
  const k = want.map(([a, b], i) => (b - a) / (hi[i] - lo[i] || 1));
  for (let i = 0; i < m.P.length; i += 3) for (let j = 0; j < 3; j++) m.P[i + j] = want[j][0] + (m.P[i + j] - lo[j]) * k[j];
  if (m.laid) {
    // Some of its corners say where they read the detail picture; the others read it as every kit piece does.
    m.detail = [];
    for (let v = 0; v < m.vertexCount; v++) {
      const [p, n] = [m.P, m.N].map((q) => [q[v * 3], q[v * 3 + 1], q[v * 3 + 2]]);
      m.detail.push(...(m.laid.get(v) ?? detailCoords(...p, n)));
    }
  }
  return m;
}

/** A flat face with a rim of points (a pot's floor, a cut end), facing `n`. The points lie in one plane, in order round it. */
export function fan(m, rim, n, colour, middle = null) {
  const c = middle ?? rim.reduce((s, p) => [s[0] + p[0] / rim.length, s[1] + p[1] / rim.length, s[2] + p[2] / rim.length], [0, 0, 0]);
  const col = typeof colour === 'function' ? colour : () => colour;
  const mid = m.vertex(c, n, [0, 0], col(c, n, true));
  const ids = rim.map((p) => m.vertex(p, n, [0, 0], col(p, n, false)));
  const w = cross(sub(rim[0], c), sub(rim[1], c));
  const turned = w[0] * n[0] + w[1] * n[1] + w[2] * n[2] < 0;
  for (let k = 0; k < rim.length; k++) {
    const [a, b] = [ids[k], ids[(k + 1) % rim.length]];
    if (turned) m.tri(mid, b, a);
    else m.tri(mid, a, b);
  }
}

/** A flat face from its corners alone (two triangles fewer than `fan`): convex, facing `n`, the points in order round it. */
export function sheet(m, points, n, colour) {
  const col = typeof colour === 'function' ? colour : () => colour;
  const w = cross(sub(points[1], points[0]), sub(points[2], points[0]));
  const ids = (w[0] * n[0] + w[1] * n[1] + w[2] * n[2] < 0 ? [...points].reverse() : points).map((p) => m.vertex(p, n, [0, 0], col(p, n)));
  for (let k = 1; k + 1 < ids.length; k++) m.tri(ids[0], ids[k], ids[k + 1]);
}

/** Points round the y axis at height `y`, radius `r` (or `r(angle)`), `seg` of them. */
export const ringAt = (r, y, seg, phase = 0) => Array.from({ length: seg }, (_, s) => {
  const a = phase + (s / seg) * Math.PI * 2;
  const k = typeof r === 'function' ? r(a) : r;
  return [Math.cos(a) * k, typeof y === 'function' ? y(a) : y, Math.sin(a) * k];
});

// ---------------------------------------------------------------- clay

/**
 * A pot's colours: raw clay with darker and paler clouds from the kiln, soot and dirt towards the foot, a worn lip; a
 * glaze that ran down the shoulder and stopped in drips; a slip band with teeth.
 */
function clayColours(seed, look, h) {
  const n1 = noise3(seed + 5);
  const n2 = noise3(seed + 61);
  const clay = hex(look.clay);
  const kiln = hex(look.kiln ?? look.clay);
  const glaze = look.glaze ? hex(look.glaze) : null;
  const drip = noise3(seed + 97);
  const raw = (p) => {
    const cloud = clamp01(n1(p[0] * 3.1, p[1] * 3.4, p[2] * 3.1) * 0.9 + 0.42);
    const fine = 1 + n2(p[0] * 17, p[1] * 23, p[2] * 17) * 0.07;
    return scale3(mix3(clay, kiln, cloud * (look.clouds ?? 0.6)), fine * groundShade(p[1], h * 0.3, 0.66));
  };
  // Where the glaze ends, on this side of the pot: lower where a drip ran.
  const edge = (p) => {
    const a = Math.atan2(p[2], p[0]);
    return h * (look.dip ?? 0.42) + h * 0.13 * drip(Math.cos(a) * 2.7, 3.3, Math.sin(a) * 2.7);
  };
  const body = (p) => {
    if (!glaze) return raw(p);
    const t = clamp01((p[1] - edge(p)) / (h * 0.045));
    // It pools dark where it stopped and thins out over the edges.
    const pool = clamp01(1 - (p[1] - edge(p)) / (h * 0.16));
    return mix3(raw(p), scale3(glaze, (0.72 + 0.4 * clamp01(p[1] / h)) * (1 - 0.35 * pool)), t);
  };
  return { raw, body, slip: hex(look.slip ?? '#d9c7a2'), paint: hex(look.paint ?? '#3a2418') };
}

/** Thrown by hand: each ring a hair wide of true and leaning a little, more towards the head. */
function throwOff(r, seed, h) {
  const w = noise3(seed + 23);
  const lean = r.range(0, Math.PI * 2);
  const by = 0.004 * h;
  return (p) => {
    const a = Math.atan2(p[2], p[0]);
    const k = 1 - 0.007 * (1 + w(Math.cos(a) * 1.3, p[1] * 2.1, Math.sin(a) * 1.3));
    const t = (p[1] / h) ** 2;
    return [p[0] * k + Math.cos(lean) * by * t, p[1], p[2] * k + Math.sin(lean) * by * t];
  };
}

/** Rows of a pot between the profile's points, on a smooth curve through them ([radius, height] each). */
function curve(points, per) {
  const out = [];
  const g = (i) => points[Math.max(0, Math.min(points.length - 1, i))];
  for (let i = 0; i + 1 < points.length; i++) {
    const [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
    const n = Array.isArray(per) ? per[i] ?? 1 : per;
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

/** A strap handle from the shoulder up to under the lip, on the side `a` looks to: pulled clay, flat, thumbed on at both ends. */
function handle(m, a, foot, head, out, w, sides, steps, colour) {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const path = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    // An ear: out from the shoulder, up and over, back in under the lip.
    const r = foot[0] + (head[0] - foot[0]) * t + out * Math.sin(Math.PI * Math.min(1, t * 1.08)) ** 0.8;
    const y = foot[1] + (head[1] - foot[1]) * (1 - (1 - t) ** 1.5);
    return [c * r, y, s * r];
  });
  tube(m, path, path.map((_, i) => [w * (i === 0 || i === steps ? 1.35 : 1), w * 0.5]), sides, colour, { up: [-s, 0, c] });
}

/**
 * A pot. Settings `g`: `profile` [[radius, height], …] as shares of its box from the foot to the lip, `rows` between two of
 * them, `inside` the same down the inside, `segments` per level, `handles` [foot, head, how far out] or none, `ribs` (how
 * deep, a melon's ribs), `sparse` (rows, counted on down the inside, whose rings have half the points: foot and throat), `lip` (how many rows the worn lip has). `look`: `clay`, `kiln` (its clouds), `glaze` with `dip` (how far down), `slip` and `paint` (the
 * band and its teeth, on `g.band`), `rings` (grooves drawn with a stick while it turned).
 */
export function potMesh(seed, size, g, look, level) {
  const [w, h] = size;
  const R = w / 2;
  const r = rng(seed);
  const seg = g.segments[level];
  const m = new Mesh();
  const { raw, body, slip, paint } = clayColours(seed, look, h);
  const off = throwOff(r, seed, h);
  const scaled = (list) => list.map(([a, b]) => [a * R, b * h]);
  if (level === 2) {
    const far = [g.profile[0], ...g.far, g.profile[g.profile.length - 1]].map(([a, b]) => [a * R, b * h]);
    skin(m, far.map(([a, b]) => ringAt(a, b, seg)), (p) => body(p), { wrap: true });
    fan(m, ringAt(far[far.length - 1][0], h, seg), [0, 1, 0], scale3(raw([0, h, 0]), 0.35));
    return Object.assign(fill(m, size), { boxes: g.boxes });
  }
  const near = level === 0;
  const prof = near ? curve(scaled(g.profile), g.rows) : scaled(g.middle);
  const inner = near ? scaled(g.inside) : scaled(g.inside.slice(0, 2));
  const all = [...prof, ...inner];
  const rib = (a, y) => (near && g.ribs ? 1 - g.ribs * (0.5 - 0.5 * Math.cos(a * (seg / 2))) * clamp01(y / (h * 0.12)) * clamp01((h * g.ribsTo - y) / (h * 0.14)) : 1);
  // (`sparse` rings have half the points, each between two of its neighbours', twice in its row.)
  const sparse = (i) => near && (g.sparse?.includes(i) ?? false);
  const ring = (a, b, i) => (sparse(i) ? ringAt(a, b, seg / 2, (0.5 / seg) * Math.PI * 2).flatMap((p) => [p, p]) : ringAt(a, b, seg));
  const P = all.map(([a, b], i) => ring(a, b, i).map((p) => {
    const k = rib(Math.atan2(p[2], p[0]), b);
    return near ? off([p[0] * k, p[1], p[2] * k]) : p;
  }));
  // Which bands the painted one covers: the profile's rows between its two heights.
  const inBand = (b) => look.slip && b + 1 < prof.length && prof[b][1] >= g.band[0] * h - 1e-6 && prof[b + 1][1] <= g.band[1] * h + 1e-6;
  const bands = prof.map((_, b) => b).filter(inBand);
  const groove = (b) => near && look.rings && b + 1 < prof.length && g.rings?.some((y) => prof[b][1] <= y * h && prof[b + 1][1] > y * h);
  const worn = clamp01(look.worn ?? 0.35);
  const lipFrom = prof.length - (near ? g.lip ?? 3 : 2);
  const colour = (p, n, b) => {
    if (b >= prof.length - 1) {
      // Over the lip and down inside: clay, darker with every hand's breadth.
      const deep = clamp01((h - p[1]) / (h * 0.24));
      return scale3(b === prof.length - 1 ? mix3(body(p), raw(p), worn) : raw(p), 0.95 - 0.8 * deep);
    }
    if (bands.includes(b)) return scale3(slip, (0.9 + 0.1 * clamp01(p[1] / h)) * groundShade(p[1], h * 0.3, 0.66));
    if (groove(b)) return scale3(body(p), 0.55);
    return b >= lipFrom ? mix3(body(p), scale3(raw(p), 1.15), worn) : body(p);
  };
  const lit = (c) => (p) => scale3(c, groundShade(p[1], h * 0.3, 0.66));
  const tooth = near && look.paint && bands.length ? bands[Math.floor(bands.length / 2)] : -1;
  const crease = near ? [prof.length - 1, prof.length] : [prof.length - 1];
  if (near && g.creases) for (const y of g.creases) crease.push(prof.reduce((best, q, i) => (Math.abs(q[1] - y * h) < Math.abs(prof[best][1] - y * h) ? i : best), 0));
  skin(m, P, colour, { wrap: true, hard: crease, teeth: tooth >= 0 ? (b) => (b === tooth ? [lit(paint), lit(slip)] : null) : null, pairs: g.sparse ? sparse : null });
  // What one sees at the bottom of the neck: the dark. It lies across the wall, which runs on a hand below it (shadows).
  const [above, below] = P.slice(-2);
  const deepest = above.map((p, i) => [0, 1, 2].map((j) => (p[j] + (below[i][j] - p[j]) * 0.4) * (j === 1 ? 1 : 1.05)));
  const dark = scale3(raw([0, h * 0.5, 0]), 0.1);
  if (sparse(P.length - 1)) sheet(m, deepest.filter((_, i) => i % 2 === 0), [0, 1, 0], dark);
  else fan(m, deepest, [0, 1, 0], dark);
  if (near && g.handles) for (const a of [0, Math.PI]) handle(m, a, scaled([g.handles[0]])[0], scaled([g.handles[1]])[0], g.handles[2] * R, R * 0.085, 5, 5, (p) => mix3(body(p), raw(p), worn * 0.6));
  fill(m, size);
  m.boxes = g.boxes; // (its own finer boxes, in metres; a pot without them collides as its whole size)
  return m;
}

/**
 * The urn after someone dropped it: the lower two thirds stand, the rim is a jagged line, high on one side (`high`, to +x)
 * and low on the other (`low`); the broken edge shows pale raw clay, and its shards lie inside on what it held. Settings
 * and looks as a pot's, with `shards`. It collides as its walls, so somebody small can see over the low side and shots go
 * through where the clay is gone: the old broken urn's own boxes (`boxes`, in metres).
 */
export function brokenPotMesh(seed, size, g, look, level) {
  const [w, h] = size;
  const R = w / 2;
  const r = rng(seed);
  const seg = g.segments[level];
  const m = new Mesh();
  const { raw, body, slip, paint } = clayColours(seed, look, h * 1.3);
  const wall = g.wall;
  // The rim's height on each side: a slow fall from the high side to the low, and teeth where pieces came away.
  const jag = noise3(seed + 11);
  const rim = (a) => {
    const t = (1 + Math.cos(a)) / 2;
    const slow = g.low + (g.high - g.low) * t ** 0.8;
    return h * Math.min(1, slow + (level < 2 ? 0.085 * jag(Math.cos(a) * 3.1, 7.7, Math.sin(a) * 3.1) * (1 - t * 0.55) : 0));
  };
  const prof = level === 0 ? curve(g.profile.map(([a, b]) => [a * R, b * h]), g.rows) : g.profile.map(([a, b]) => [a * R, b * h]);
  const radiusAt = (y) => {
    for (let i = 0; i + 1 < prof.length; i++) if (y <= prof[i + 1][1]) return prof[i][0] + ((prof[i + 1][0] - prof[i][0]) * (y - prof[i][1])) / (prof[i + 1][1] - prof[i][1] || 1);
    return prof[prof.length - 1][0];
  };
  // Rows are level, as the pot was turned, and end at the break: above it a row lies on the rim, and nothing is drawn there.
  const ys = level === 2 ? [0, h * g.low * 0.8, h] : [...prof.map(([, y]) => y).filter((y) => y < h - 1e-6), h];
  const turn = (inside) => ys.map((y) => Array.from({ length: seg }, (_, s) => {
    const a = (s / seg) * Math.PI * 2;
    const at = Math.min(y, rim(a));
    const k = radiusAt(at) - (inside ? wall : 0);
    return [Math.cos(a) * k, inside ? Math.max(at, wall * 1.6) : at, Math.sin(a) * k];
  }));
  const outer = turn(false);
  const inner = turn(true);
  const last = outer.length - 1;
  // The painted band goes as far as the wall does.
  const inBand = (b) => level < 2 && look.slip && ys[b] >= g.band[0] * h - 1e-6 && ys[b + 1] <= g.band[1] * h + 1e-6;
  const lit = (c) => (p) => scale3(c, groundShade(p[1], h * 0.3, 0.66));
  const tooth = level === 0 && look.paint ? ys.findIndex((_, b) => b + 1 < ys.length && inBand(b)) : -1;
  skin(m, outer, (p, n, b) => (inBand(b) ? lit(slip)(p) : body(p)), { wrap: true, hard: level === 0 ? [1, 2] : [], teeth: tooth >= 0 ? (b) => (b === tooth ? [lit(paint), lit(slip)] : null) : null });
  const edge = scale3(hex(look.edge ?? look.kiln ?? look.clay), 1.12);
  if (level < 2) {
    skin(m, [outer[last], inner[last]], () => edge, { wrap: true, hard: [0, 1] });
    // Inside, seen from above: the wall turned inward, dark towards the bottom.
    skin(m, [...inner].reverse().slice(0, level === 0 ? inner.length : 3), (p) => scale3(raw(p), 0.3 + 0.55 * clamp01(p[1] / h)), { wrap: true });
  }
  const floor = level < 2 ? [...inner].reverse()[level === 0 ? inner.length - 1 : 2] : outer[last].map((p) => [p[0], Math.min(p[1], h * g.low), p[2]]);
  fan(m, floor, [0, 1, 0], scale3(hex(look.held ?? '#4a3a2a'), level < 2 ? 0.55 : 0.4), [0, floor.reduce((s, p) => s + p[1], 0) / floor.length, 0]);
  if (level === 0) {
    // Shards: bent pieces of the same wall, leaning in the bottom.
    for (let i = 0; i < g.shards; i++) {
      const a = r.range(0, Math.PI * 2);
      const d = R * r.range(0.1, 0.5);
      const c = [Math.cos(a) * d, wall * 1.6 + 0.01, Math.sin(a) * d];
      const [s, t, tilt] = [r.range(0.05, 0.1), r.range(0.05, 0.09), r.range(0.15, 0.7)];
      const [ux, uz] = [Math.cos(a * 3), Math.sin(a * 3)];
      const q = [[-1, 0, 0.2], [1, 0, 0], [0.7, 1, 0.1], [-0.5, 0.85, 0]].map(([x, y, bend]) => [c[0] + ux * x * s - uz * (y * t * Math.cos(tilt) + bend * 0.02), c[1] + y * t * Math.sin(tilt), c[2] + uz * x * s + ux * (y * t * Math.cos(tilt) + bend * 0.02)]);
      quad(m, q[0], q[1], q[2], q[3], (p) => scale3(body([p[0], h * 0.5, p[2]]), 0.8));
      quad(m, q[3], q[2], q[1], q[0], (p) => scale3(raw(p), 0.75));
    }
  }
  fill(m, size);
  m.boxes = g.boxes;
  return m;
}

// ---------------------------------------------------------------- the barrel

/**
 * An oak barrel: staves bent round, each its own board with a seam on either side, four iron hoops with a rivet, a head of
 * planks set down inside the staves, a bung. Settings `g`: `staves` (a multiple of four, so that it fills its box), `belly`
 * (how much slimmer it is at its ends), `bends` (the heights at which a stave bends, as shares), `hoops` [[height, width], …] as shares of its height, `planks` of the head,
 * `boxes` (in metres, the old barrel's own). `look`: `wood`, `dark` (its grain and age), `iron`, `rust` 0–1, `wet` 0–1 (a
 * dark tide mark at its foot).
 */
export function barrelMesh(seed, size, g, look, level) {
  const [w, h] = size;
  const R = w / 2;
  const r = rng(seed);
  const m = new Mesh();
  const wood = hex(look.wood);
  const dark = hex(look.dark);
  const iron = hex(look.iron);
  const rusty = hex('#6b452c');
  const n1 = noise3(seed + 7);
  const n2 = noise3(seed + 71);
  const skinny = 1 - g.belly;
  const radius = (y) => R * (skinny + (1 - skinny) * (1 - ((2 * y) / h - 1) ** 2));
  const age = (p, tone) => {
    // Grain runs up the staves; dirt gathers at the foot and under the hoops.
    const grain = 1 + n1(p[0] * 21, p[1] * 2.2, p[2] * 21) * 0.13;
    const tide = (look.wet ?? 0) * clamp01(1 - (p[1] - h * 0.13) / (h * 0.09));
    return scale3(mix3(mix3(wood, dark, tone), dark, 0.75 * tide), grain * groundShade(p[1], h * 0.22, 0.7));
  };
  const metal = (p) => scale3(mix3(iron, rusty, clamp01((n2(p[0] * 9, p[1] * 7, p[2] * 9) * 0.6 + 0.5) * (look.rust ?? 0.4) * 1.5)), 0.95 * groundShade(p[1], h * 0.2, 0.75));
  if (level > 0) {
    const seg = level === 1 ? 12 : 8;
    const ys = level === 1 ? [0, 0.17, 0.27, 0.73, 0.83, 1] : [0, 0.5, 1];
    skin(m, ys.map((y) => ringAt(radius(y * h), y * h, seg)), (p, n, b) => (level === 1 && (b === 1 || b === 3) ? metal(p) : age(p, 0.35)), { wrap: true, hard: level === 1 ? [1, 2, 3, 4] : [] });
    fan(m, ringAt(radius(h), h, seg), [0, 1, 0], (p) => scale3(age(p, 0.45), 0.8));
    return Object.assign(fill(m, size), { boxes: g.boxes });
  }
  const N = g.staves;
  const step = (Math.PI * 2) / N;
  // Three straight runs up a stave: from a few metres nobody tells them from a bend, and everything on the staves lies on these runs.
  const ys = g.bends.map((y) => y * h);
  const wideAt = (y) => { let i = 0; while (i + 2 < ys.length && ys[i + 1] < y) i++; const [a, b] = [radius(ys[i]), radius(ys[i + 1])]; return a + ((b - a) * (y - ys[i])) / (ys[i + 1] - ys[i]); };
  const at = (a, y, out = 0) => { const k = wideAt(y) + out; return [Math.cos(a) * k, y, Math.sin(a) * k]; };
  const tones = Array.from({ length: N }, () => r.range(0, 0.55) ** 1.2);
  // Staves meet where the box's sides touch the barrel: their corners stand on the axes, so it reaches its size.
  const half = 0.055; // how wide the dark seam between two staves is, as a share of a stave on either side
  along(m, [0, 1, 0], () => {
    for (let k = 0; k < N; k++) {
      const [a0, a1] = [k * step, (k + 1) * step];
      const [b0, b1] = [a0 + step * half, a1 - step * half];
      for (let i = 0; i + 1 < ys.length; i++) {
        const [y0, y1] = [ys[i], ys[i + 1]];
        quad(m, at(b0, y0), at(b0, y1), at(b1, y1), at(b1, y0), (p) => age(p, tones[k]));
        quad(m, at(b1, y0), at(b1, y1), at(a1 + step * half, y1), at(a1 + step * half, y0), (p) => scale3(age(p, tones[k]), 0.32));
      }
    }
  });
  // Hoops: a flat iron band round the staves, its upper edge driven tight against them, its lower one standing out; a rivet
  // on the two in the middle, where their ends lap.
  const thick = 0.007;
  g.hoops.forEach(([mid, wide], n) => {
    const [y0, y1] = [(mid - wide / 2) * h, (mid + wide / 2) * h];
    for (let k = 0; k < N; k++) quad(m, at(k * step, y0, thick), at(k * step, y1, 0.002), at((k + 1) * step, y1, 0.002), at((k + 1) * step, y0, thick), (p) => scale3(metal(p), p[1] > (y0 + y1) / 2 ? 1.15 : 0.95));
    if (n === 0 || n === g.hoops.length - 1) return;
    const a = (Math.floor(r.range(0, N)) + 0.5) * step;
    const [c, s, y, k] = [Math.cos(a), Math.sin(a), (y0 + y1) / 2, wideAt((y0 + y1) / 2) * Math.cos(step / 2) + thick];
    quadN(m, ...[[1, -1], [1, 1], [-1, 1], [-1, -1]].map(([u, v]) => [c * k - s * u * 0.011, y + v * 0.011, s * k + c * u * 0.011]), [c, 0, s], (p) => scale3(metal(p), 1.5));
  });
  // The staves' upper ends and the wall down to the head (at its foot, out of sight under the planks, with half the points).
  const headY = h - 0.035;
  const inR = radius(h) - 0.026;
  const pt = (a, rad, y) => [Math.cos(a) * rad, y, Math.sin(a) * rad];
  for (let k = 0; k < N; k++) {
    const [a0, a1] = [k * step, (k + 1) * step];
    quad(m, at(a0, h), pt(a0, inR, h), pt(a1, inR, h), at(a1, h), (p) => scale3(age(p, tones[k]), 1.1));
    const foot = (e) => pt((Math.round(e / 2 + 0.01) * 2) * step, inR * 1.03, headY - 0.03);
    const inner = (p) => scale3(age(p, tones[k]), 0.6);
    if (k % 2) triN(m, pt(a0, inR, h), foot(k + 1), pt(a1, inR, h), [-Math.cos(a0), 0, -Math.sin(a0)], inner);
    else {
      triN(m, pt(a0, inR, h), foot(k), pt(a1, inR, h), [-Math.cos(a0), 0, -Math.sin(a0)], inner);
      triN(m, foot(k), foot(k + 2), pt(a1, inR, h), [-Math.cos(a1), 0, -Math.sin(a1)], inner);
    }
  }
  // The head: planks set down inside the staves and reaching into them, a dark line between any two.
  const R1 = inR + 0.021;
  const tone = r.range(0.25, 0.45);
  along(m, [1, 0, 0], () => sheet(m, Array.from({ length: N }, (_, k) => pt(k * step, R1, headY)), [0, 1, 0], (p) => scale3(mix3(wood, dark, tone), 0.9 + n1(p[0] * 3, 4.2, p[2] * 21) * 0.14)));
  for (let i = 1; i < g.planks; i++) {
    const z = -inR + (2 * inR * i) / g.planks;
    const x = Math.sqrt(inR * inR - z * z);
    quadN(m, [-x, headY + 0.003, z - 0.0035], [x, headY + 0.003, z - 0.0035], [x, headY + 0.003, z + 0.0035], [-x, headY + 0.003, z + 0.0035], [0, 1, 0], scale3(dark, 0.3));
  }
  // The bung, in a stave between the middle hoops, on the side that looks to +z.
  const a = Math.PI / 2 + step / 2;
  const [c, s, k] = [Math.cos(a), Math.sin(a), wideAt(h / 2) * Math.cos(step / 2) + 0.005];
  sheet(m, Array.from({ length: 6 }, (_, i) => { const q = (i / 6) * Math.PI * 2; return [c * k - s * Math.cos(q) * 0.031, h * 0.52 + Math.sin(q) * 0.031, s * k + c * Math.cos(q) * 0.031]; }), [c, 0, s], scale3(dark, 0.6));
  // Its underside, for one that stands on a shelf's edge.
  sheet(m, Array.from({ length: N }, (_, i) => at(i * step, 0)), [0, -1, 0], scale3(dark, 0.4));
  fill(m, size);
  m.boxes = g.boxes;
  return m;
}

// ---------------------------------------------------------------- a plant on the sill

/**
 * A small plant in a clay pot on a saucer, for a table or a sill. Settings `g`: `pot` [radius, height], `leaves` how many,
 * `rise` (how upright they stand, 0–1), `wide` (a blade's width). `look`: `clay`, `leaf`, `tip`, `earth`, `flower` (its bloom, if it has one).
 */
export function smallPlantMesh(seed, size, g, look, level) {
  const [w, h] = size;
  const r = rng(seed);
  const m = new Mesh();
  const [clay, leaf, tip, earth] = [look.clay, look.leaf, look.tip, look.earth].map(hex);
  const [R, H] = g.pot;
  const n1 = noise3(seed + 3);
  const fired = (p) => scale3(clay, (0.94 + 0.16 * n1(p[0] * 21, p[1] * 21, p[2] * 21)) * groundShade(p[1], 0.05, 0.78));
  const seg = [12, 8, 5][level];
  const turned = (list) => skin(m, list.map(([k, y]) => ringAt(k, y, seg)), (p) => fired(p), { wrap: true, hard: list.map((_, i) => i) });
  // (The saucer's floor runs on under the pot, the pot's wall on below the earth: no light through the corners.)
  if (level === 0) turned([[R * 1.18, 0], [R * 1.24, 0.014], [R * 0.45, 0.0142]]);
  turned(level === 0 ? [[R * 0.79, 0.004], [R * 0.95, H * 0.78]] : [[R * 0.85, 0], [R * 1.12, H], [R * 0.95, H - 0.01]]);
  if (level === 0) turned([[R * 0.86, H * 0.72], [R * 1.1, H * 0.785], [R * 1.12, H], [R * 0.95, H], [R * 0.94, H - 0.045]]);
  fan(m, ringAt(level === 0 ? R * 0.99 : R * 0.95, H - (level === 0 ? 0.014 : 0.01), seg), [0, 1, 0], (p) => scale3(earth, 0.8 + 0.3 * n1(p[0] * 40, 2, p[2] * 40)));
  const count = level === 0 ? g.leaves : level === 1 ? Math.floor(g.leaves * 0.5) : 5;
  const bends = level === 0 ? [0, 0.4, 0.75, 1] : level === 1 ? [0, 0.6, 1] : [0, 1];
  for (let i = 0; i < count; i++) {
    // Leaves leave the middle on every side, the first ones upright, the later ones falling outward.
    const a = i * 2.399 + r.jitter(0.25);
    const low = i / count;
    const reach = w * 0.5 * Math.min(0.998, 0.35 + 0.65 * low + (i > count - 5 ? 1 : 0));
    const height = i === 0 ? h : H + (h - H) * (1 - low * (1 - g.rise)) * r.range(0.82, 0.97);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const wide = g.wide * (level ? 1.35 : 1) * r.range(0.85, 1.1);
    const P = bends.map((t) => {
      const out = reach * t ** 1.35 * (i === 0 ? 0.25 : 1);
      const y = H - 0.02 + (height - H + 0.02) * Math.sin(Math.min(1, t * (1.08 + 0.35 * low * (1 - g.rise))) * Math.PI * 0.5) * (1 - 0.24 * low * t * t * (1 - g.rise));
      const k = wide * (t === 0 ? 0.35 : t === 1 ? 0.06 : Math.sin(Math.PI * (0.22 + 0.62 * t)));
      return [[c * out + s * k, y, s * out - c * k], [c * out - s * k, y, s * out + c * k]];
    });
    const shade = r.range(0.85, 1.12);
    const green = (dim) => (p) => scale3(mix3(leaf, tip, clamp01((p[1] - H) / (h - H))), shade * dim);
    skin(m, P, green(1), { back: () => 0, lining: green(0.78) });
  }
  if (look.flower && level < 2) {
    const bloom = hex(look.flower);
    for (let k = 0; k < g.blooms; k++) {
      const a = k * 2.1 + 0.6;
      const c = [Math.cos(a) * w * 0.17, h - 0.03 - k * 0.028, Math.sin(a) * w * 0.17];
      const petals = Array.from({ length: 5 }, (_, i) => { const q = (i / 5) * Math.PI * 2; return [c[0] + Math.cos(q) * 0.022, c[1] + 0.006, c[2] + Math.sin(q) * 0.022]; });
      fan(m, petals, [0, 1, 0], (p, n, mid) => (mid ? hex('#e0b84a') : bloom), c);
      fan(m, petals.map((p) => [...p]), [0, -1, 0], scale3(bloom, 0.7), [c[0], c[1] - 0.012, c[2]]);
    }
  }
  return fill(m, size);
}

// ---------------------------------------------------------------- the fountain

/**
 * A town fountain: a round basin of dressed stone with a broad coping one can sit on, pilasters round its wall, and in the
 * middle a bowl on a turned foot, brim-full. Still water: rings in its colour, no spray and no glow. Settings `g`, in
 * metres: `segments` round it for each level; `wall` [[radius, y], …] from the ground up over the coping and down into the
 * water, `plinth` below it, whose slope runs on into it; `water` [radius, y]; `foot` the bowl's profile from the water up, over its lip and down; `pool` [radius, y] of the
 * bowl; `piers` how many, [half its width, how far it stands out, from y, to y]; `slabs` in the coping; `boxes`.
 * `look`: `stone`, `dark`, `moss` (where it stays wet), `deep` and `shallow` (the water).
 */
export function fountainMesh(seed, size, g, look, level) {
  const r = rng(seed);
  const m = new Mesh();
  const [stone, dark, moss, deep, shallow] = [look.stone, look.dark, look.moss, look.deep, look.shallow].map(hex);
  const n1 = noise3(seed + 3);
  const n2 = noise3(seed + 41);
  const [seg, inner] = [g.segments[level], g.segments[level] - (level ? 0 : 12)];
  const near = level === 0;
  // Old stone: blotched, dark towards the ground, green where water stands or runs over.
  const old = (k = 1, wet = 0) => (p) => {
    const base = mix3(stone, dark, clamp01(0.22 + 0.4 * n1(p[0] * 1.7, p[1] * 2.6, p[2] * 1.7) + 0.16 * n2(p[0] * 7, p[1] * 7, p[2] * 7)));
    return scale3(mix3(base, moss, clamp01(wet * (0.5 + 0.9 * n2(p[0] * 2.3, p[1] * 5, p[2] * 2.3)))), k * groundShade(p[1], 0.5, 0.72));
  };
  const tones = Array.from({ length: 64 }, () => r.range(0.9, 1.08));
  const rings = (list, n) => list.map(([a, y]) => ringAt(a, y, n));
  // The basin's wall, up over the coping and down into the water (it runs on below it: no light through the corner).
  if (near) skin(m, rings(g.plinth, seg), old(0.9), { wrap: true, hard: g.plinth.map((_, i) => i) });
  const wall = near ? g.wall : g.far;
  const top = Math.max(...wall.map(([, y]) => y));
  const wetFrom = wall.length - 2;
  if (near) skin(m, rings(g.drum, seg), old(0.97), { wrap: true }); // (the drum between plinth and cornice, both of which reach over its ends)
  skin(m, rings(wall, seg), (p, n, b, c) => {
    const flat = wall[b][1] === top && wall[b + 1][1] === top;
    return flat ? scale3(old(1.04)(p), tones[Math.floor((c * g.slabs) / seg) % 64]) : old(b === 0 ? 0.92 : 1, b >= wetFrom ? 0.9 : 0)(p);
  }, { wrap: true, hard: wall.map((_, i) => i) });
  if (near) {
    // Joints between the coping's stones, and the pilasters.
    const flat = wall.filter(([, y]) => y === top);
    const [a0, a1] = [flat[0][0], flat[flat.length - 1][0]];
    for (let k = 0; k < g.slabs; k++) {
      const a = (k / g.slabs) * Math.PI * 2;
      const [c, s, o] = [Math.cos(a), Math.sin(a), 0.007];
      const [q0, q1] = [a0 - 0.01, a1 + 0.004];
      quad(m, [c * q0 + s * o, top + 0.0015, s * q0 - c * o], [c * q1 + s * o, top + 0.0015, s * q1 - c * o], [c * q1 - s * o, top + 0.0015, s * q1 + c * o], [c * q0 - s * o, top + 0.0015, s * q0 + c * o], scale3(dark, 0.35));
    }
    const [half, out, y0, y1] = g.pier;
    const R = g.pierAt;
    for (let k = 0; k < g.piers; k++) {
      const a = ((k + 0.5) / g.piers) * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const at = (u, v, y) => [c * (R + v) - s * u, y, s * (R + v) + c * u];
      const face = old(1.05);
      quad(m, at(half, out, y0), at(-half, out, y0), at(-half, out, y1), at(half, out, y1), face);
      for (const q of [-1, 1]) { const w = [at(q * half, out, y0), at(q * half, -0.12, y0), at(q * half, -0.12, y1), at(q * half, out, y1)]; quad(m, ...(q > 0 ? w : w.reverse()), old(0.88)); }
    }
  }
  // The bowl on its foot, over the lip and down.
  const foot = near ? g.foot : g.foot.filter((q) => q[2]);
  const lip = foot.reduce((best, q, i) => (q[1] > foot[best][1] ? i : best), 0);
  skin(m, rings(foot, inner), (p, n, b) => old(1.03, b >= lip ? 0.55 : b === 0 ? 0.8 : 0.12)(p), { wrap: true, hard: near ? foot.map((q, i) => (q[3] ? i : -1)).filter((i) => i >= 0) : [] });
  // The water, in the basin and in the bowl: darker in the middle of the wide one, a paler ring where it laps the stone.
  const from = m.vertexCount;
  const wash = (t, k = 1) => (p) => scale3(mix3(shallow, deep, clamp01(t + 0.22 * n1(p[0] * 0.9, 3, p[2] * 0.9))), k);
  const still = (R0, R1, y, n, bands) => {
    const list = Array.from({ length: bands + 1 }, (_, i) => R0 + ((R1 - R0) * i) / bands);
    for (let i = 0; i < bands; i++) {
      const [A, B] = [ringAt(list[i], y, n), ringAt(list[i + 1], y, n)];
      const ids = [A, B].map((ring, q) => ring.map((p) => m.vertex(p, [0, 1, 0], [0, 0], wash(0.15 + (0.8 * (i + q)) / bands, (i + q) % 2 ? 1.1 : 0.94)(p))));
      for (let k = 0; k < n; k++) { const j = (k + 1) % n; m.tri(ids[0][k], ids[1][k], ids[1][j]); m.tri(ids[0][k], ids[1][j], ids[0][j]); }
    }
  };
  still(g.water[0], g.footAt, g.water[1], seg, near ? 3 : 1);
  if (near) still(g.pool[0], g.pool[0] * 0.55, g.pool[1], inner, 1);
  fan(m, ringAt(near ? g.pool[0] * 0.55 : g.pool[0], g.pool[1], inner), [0, 1, 0], wash(0.7));
  const to = m.vertexCount;
  fill(m, size);
  // No stone's grain runs over the water: it reads (nearly) one spot of the detail picture (campus.mjs does the same for a painted canvas).
  m.detail = [];
  for (let v = 0; v < m.vertexCount; v++) {
    const uv = detailCoords(m.P[v * 3], m.P[v * 3 + 1], m.P[v * 3 + 2], [m.N[v * 3], m.N[v * 3 + 1], m.N[v * 3 + 2]]);
    m.detail.push(...(v >= from && v < to ? uv.map((x) => x * 0.03) : uv));
  }
  m.boxes = g.boxes;
  return m;
}

/** A rectangle with its corners cut or rounded: `n` points a corner of radius `r` (1: sharp), from x −hx to hx, z0 to z1. */
export function plan(y, hx, z0, z1, r, n) {
  return [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sz], k) => {
    if (n === 1) return [[sx * hx, y, sz > 0 ? z1 : z0]];
    const [cx, cz] = [sx * (hx - r), sz > 0 ? z1 - r : z0 + r];
    return Array.from({ length: n }, (_, i) => {
      const a = ((k + i / (n - 1)) * Math.PI) / 2;
      return [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
    });
  });
}
