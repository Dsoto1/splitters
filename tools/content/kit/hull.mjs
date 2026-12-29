// The hull and the corridors of a space station or a laboratory (kit-prop type `hull`, docs/CONTENT_PIPELINE.md, "Kit props"; docs/coordination/2026-12-28-station-hull.md): airlock frames
// (open, shut, shut with a window, with a gate of light), wall sections one or one and a half storeys high, columns, open frameworks, floor plates, a floor
// fan, floor lights, cables, and a globe drawn in light on its stand. Each is the size of the old pack's piece it is to follow, with its front on the same
// side (-z). Painted plates over a dark frame, in the station machines' colours (kit/station.mjs). Their lights glow steadily (`panes`: kit/lamps.mjs); nothing
// blinks or turns. A window is an opening with bars and a few glints: one sees and shoots through it, nobody climbs through.
//
// Every part a player could take for solid brings its own collision box (`part`, `slabs`, `round`), so a shot strikes what one sees (sim/propShotShapes.ts).

import { rng } from '../env/rng.mjs';
import { Mesh, box, hex, mix3, quadN, scale3, triN } from './geom.mjs';
import { fill, sheet, tube } from './vessel.mjs';
import { apart, layerStep } from './coplanar.mjs';
import { paints, turnRound, turned } from './train.mjs';
import { lit } from './roads.mjs';
import { prism } from './depot.mjs';


// ---------------------------------------------------------------- parts and their boxes

/** A plate, a post, a block: a box with its edges cut by `b` (plain from the first lighter level on). `solid`: it brings its collision box. */
function part(m, level, lo, hi, colour, { b = 0.02, edge = null, skip = [], solid = true } = {}) {
  if (solid) m.boxes.push([...lo, ...hi]);
  const cut = level === 0 ? Math.min(b, ...[0, 1, 2].map((i) => (hi[i] - lo[i]) / 2.2)) : 0;
  if (cut < 0.004) { box(m, lo, hi, colour, skip); return; }
  const rim = edge ?? ((p, n) => scale3(typeof colour === 'function' ? colour(p, n) : colour, 1.14));
  const P = (i, a, j, c, k, d) => { const p = [0, 0, 0]; p[i] = a; p[j] = c; p[k] = d; return p; };
  const names = ['x', 'y', 'z'];
  // (A face left out has no cut edges either: what it stands against closes it.)
  const gone = (i, s) => skip.includes(`${s < 0 ? 'n' : 'p'}${names[i]}`);
  const inn = (i, s) => (s < 0 ? lo[i] + (gone(i, s) ? 0 : cut) : hi[i] - (gone(i, s) ? 0 : cut));
  for (let i = 0; i < 3; i++) {
    const [j, k] = [(i + 1) % 3, (i + 2) % 3];
    for (const s of [-1, 1]) {
      if (gone(i, s)) continue;
      const n = [0, 0, 0]; n[i] = s;
      const at = s < 0 ? lo[i] : hi[i];
      const [a0, a1, c0, c1] = [inn(j, -1), inn(j, 1), inn(k, -1), inn(k, 1)];
      quadN(m, P(i, at, j, a0, k, c0), P(i, at, j, a1, k, c0), P(i, at, j, a1, k, c1), P(i, at, j, a0, k, c1), n, colour);
      // The cut edge between this face and the next one round.
      for (const t of [-1, 1]) {
        if (gone(j, t)) continue;
        const w = [0, 0, 0]; w[i] = s; w[j] = t;
        const bt = t < 0 ? lo[j] : hi[j];
        quadN(m, P(i, at, j, inn(j, t), k, c0), P(i, at, j, inn(j, t), k, c1), P(i, inn(i, s), j, bt, k, c1), P(i, inn(i, s), j, bt, k, c0), w, rim);
      }
    }
  }
  for (const s of [-1, 1]) for (const t of [-1, 1]) for (const u of [-1, 1]) {
    if (gone(0, s) || gone(1, t) || gone(2, u)) continue;
    const e = [s, t, u].map((v, i) => (v < 0 ? lo[i] : hi[i]));
    const q = [s, t, u].map((v, i) => inn(i, v));
    triN(m, [e[0], q[1], q[2]], [q[0], e[1], q[2]], [q[0], q[1], e[2]], [s, t, u], rim);
  }
}

/** What a bar along x of an outline ([z, y] …) collides as: a slab between each two of the heights `ys`, as deep as the outline is anywhere in it. */
function slabs(m, outline, x0, x1, ys) {
  for (let k = 0; k + 1 < ys.length; k++) {
    const [a, b] = [ys[k], ys[k + 1]];
    const zs = outline.filter((p) => p[1] >= a - 1e-9 && p[1] <= b + 1e-9).map((p) => p[0]);
    outline.forEach((p, i) => {
      const q = outline[(i + 1) % outline.length];
      for (const y of [a, b]) if ((p[1] - y) * (q[1] - y) < 0) zs.push(p[0] + ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]));
    });
    if (zs.length) m.boxes.push([x0, a, Math.min(...zs), x1, b, Math.max(...zs)]);
  }
}

/** What a round or eight-sided body collides as: turned boxes, half as many as it has sides, together that many-sided body exactly (`r` to its corners). */
function round(m, r, y0, y1, sides = 8, [cx, cz] = [0, 0], phase = Math.PI / sides) {
  const [deep, half] = [r * Math.cos(Math.PI / sides), r * Math.sin(Math.PI / sides)];
  for (let k = 0; k < sides / 2; k++) m.boxes.push([cx - deep, y0, cz - half, cx + deep, y1, cz + half, -(phase + ((k + 0.5) * 2 * Math.PI) / sides)]);
}

/** Ends a piece: drawn out to its size, its front turned to -z, its boxes with it and inside the size. */
function done(m, [w, h, d]) {
  const boxes = m.boxes.map(([x0, y0, z0, x1, y1, z1, t]) => {
    const b = [-x1, y0, -z1, -x0, y1, -z0].map((v, i) => { const lim = [w / 2, h, d / 2][i % 3]; return t ? v : Math.round(Math.max(i % 3 === 1 ? 0 : -lim, Math.min(lim, v)) * 1000) / 1000; });
    return t ? [...b, t] : b;
  });
  turnRound(m);
  return Object.assign(fill(m, [w, h, d]), { boxes });
}

/** A mesh that collects its parts' boxes, and the colours of its look. */
function begin(seed, look) {
  const m = Object.assign(new Mesh(), { boxes: [] });
  const c = paints(seed, look);
  const ink = hex(look.ink ?? '#7fd0ea');
  return { m, c, ink, dark: hex(look.dark ?? '#1d2126'), glass: hex(look.glass ?? '#0d2029'), r: rng(seed) };
}

/** A strip of light: `points` on a face that looks towards `n`, in a dark channel no wider than itself. */
const glow = (m, points, n, ink, share = 1) => lit(m, points, n, mix3(ink, [1, 1, 1], 0.35), share);
/** An upright or level rectangle at depth `z`, looking towards `s` (±1) along z. */
const flat = (m, x0, y0, x1, y1, z, s, colour) => quadN(m, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, s], colour);

/** A few slanting glints on the glass of an opening (its corners [x0, y0, x1, y1] at depth `z`), seen from both sides: thin, so that one looks past them. */
function glints(m, [x0, y0, x1, y1], z, colour) {
  const [w, h] = [x1 - x0, y1 - y0];
  for (const [a, t] of [[0.14, 0.05], [0.25, 0.02]]) {
    const run = Math.min(w * 0.4, h * 0.5);
    const [ax, ay] = [x0 + w * a, y1 - h * 0.08];
    const q = [[ax + run * 0.6, ay], [ax + run * 0.6 + w * t, ay], [ax + w * t, ay - run], [ax, ay - run]];
    for (const s of [-1, 1]) quadN(m, ...q.map(([x, y]) => [x, y, z + s * 0.002]), [0, 0, s], colour);
  }
}

// ---------------------------------------------------------------- the airlock's frame

/** The ring between two paths of [x, y] points (as many in each), from `z0` to `z1`: its faces, its outside and its inside. */
function ring(m, O, I, z0, z1, colour, { inside = colour, faces = [1, 1] } = {}) {
  for (let i = 0; i + 1 < O.length; i++) {
    const [a, b, d, e] = [O[i], O[i + 1], I[i + 1], I[i]];
    if (faces[1]) quadN(m, [...a, z1], [...b, z1], [...d, z1], [...e, z1], [0, 0, 1], colour);
    if (faces[0]) quadN(m, [...a, z0], [...b, z0], [...d, z0], [...e, z0], [0, 0, -1], colour);
    const out = [b[1] - a[1], a[0] - b[0]];
    const s = out[0] * ((a[0] + b[0]) / 2) + out[1] * ((a[1] + b[1]) / 2 - 1.6) < 0 ? -1 : 1;
    quadN(m, [...a, z0], [...b, z0], [...b, z1], [...a, z1], [out[0] * s, out[1] * s, 0], colour);
    const to = [d[1] - e[1], e[0] - d[0]];
    const t = to[0] * ((d[0] + e[0]) / 2) + to[1] * ((d[1] + e[1]) / 2 - 1.6) > 0 ? -1 : 1;
    quadN(m, [...e, z0], [...d, z0], [...d, z1], [...e, z1], [to[0] * t, to[1] * t, 0], inside);
  }
}

/**
 * An airlock's frame across a corridor: a painted portal with cut shoulders over a dark lining, thicker at its feet and its shoulders, a line of light down
 * the inside of each post, a small panel by the way in. `g`: `open` [half the doorway's width, its height], `fill`: nothing (one walks through), `shut` (two
 * leaves that meet in a stepped seam), `window` (the same with a window at eye height; its light and shots pass), `gate` (six bars of light from
 * post to post: they stop nobody). `look`: `paint`, `trim`, `iron`, `steel`, `ink` (the light). Collides as its posts, its head in steps, and its leaves.
 */
export function airlockMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const { m, c, ink, dark } = begin(seed, look);
  const [X, Z] = [w / 2, d / 2];
  const [ox, oy] = g.open;
  const near = level === 0;
  const cut = 0.52;
  const path = (x, y, q) => [[-x, 0], [-x, y - q], [-x + q, y], [x - q, y], [x, y - q], [x, 0]];
  // The portal itself, then a collar round it, further out.
  const [O, I] = [path(X - 0.05, h - 0.03, cut), path(ox, oy, 0.26)];
  ring(m, O, I, -Z + 0.2, Z - 0.2, c.paint(1), { inside: c.iron(0.9) });
  const [O2, I2] = [path(X - 0.012, h, cut + 0.02), path(ox + 0.2, oy + 0.24, 0.3)];
  if (level < 2) for (const s of [-1, 1]) ring(m, O2, I2, s < 0 ? -Z + 0.1 : Z - 0.24, s < 0 ? -Z + 0.24 : Z - 0.1, c.paint(1.05));
  // Feet and shoulders, the deepest parts; a trim cap on each foot.
  for (const s of [-1, 1]) {
    const [a, b] = s < 0 ? [-X, -ox - 0.1] : [ox + 0.1, X];
    part(m, level, [a, 0, -Z], [b, 0.62, Z], c.trim(0.95), { skip: ['ny'], solid: false, b: 0.04 });
    if (level < 2) part(m, level, [s < 0 ? -X + 0.02 : ox + 0.14, 1.35, -Z + 0.02], [s < 0 ? -ox - 0.14 : X - 0.02, 2.75, Z - 0.02], c.iron(1.15), { solid: false, b: 0.05 });
  }
  // The boxes: a post each side, the head in steps up its cut shoulders.
  const top = h - cut - 0.05;
  for (const s of [-1, 1]) m.boxes.push(s < 0 ? [-X, 0, -Z, -ox, top, Z] : [ox, 0, -Z, X, top, Z]);
  const steps = 4;
  m.boxes.push([-ox, oy, -Z + 0.1, ox, top, Z - 0.1]);
  for (let k = 0; k < steps; k++) { const y = top + ((h - top) * k) / steps; m.boxes.push([-X + Math.max(0, y - top - 0.03), y, -Z + 0.1, X - Math.max(0, y - top - 0.03), top + ((h - top) * (k + 1)) / steps, Z - 0.1]); }
  {
    // A line of light down the inside of each post and across the head, from every distance.
    const e = 0.028;
    for (const s of [-1, 1]) {
      const x = s * (ox - 0.003);
      if (level < 2) quadN(m, [x, 0.3, -e * 2], [x, oy - 0.5, -e * 2], [x, oy - 0.5, e * 2], [x, 0.3, e * 2], [-s, 0, 0], dark);
      glow(m, [[x - s * 0.002, 0.33, -e], [x - s * 0.002, oy - 0.53, -e], [x - s * 0.002, oy - 0.53, e], [x - s * 0.002, 0.33, e]], [-s, 0, 0], ink);
    }
    glow(m, [[-ox + 0.4, oy - 0.004, -e], [ox - 0.4, oy - 0.004, -e], [ox - 0.4, oy - 0.004, e], [-ox + 0.4, oy - 0.004, e]], [0, -1, 0], ink);
  }
  if (near) {
    // Plates and bolts on the collar, a panel with three small lights on the front of the right post.
    for (const z of [Z - 0.1, -Z + 0.1]) {
      const s = Math.sign(z);
      for (const x of [-1, 1]) for (const y of [0.85, 1.15, 2.95, 3.25]) flat(m, x * (X - 0.12) - 0.018, y - 0.018, x * (X - 0.12) + 0.018, y + 0.018, z + s * 0.003, s, c.iron(1.3));
      for (const x of [-0.75, 0, 0.75]) flat(m, x - 0.2, oy + 0.34, x + 0.2, oy + 0.38, z + s * 0.003, s, c.iron(0.9));
      flat(m, -0.36, oy + 0.46, 0.36, oy + 0.6, z + s * 0.003, s, c.trim(1));
    }
    const px = X - 0.32;
    part(m, level, [px - 0.12, 1.5, Z - 0.03], [px + 0.12, 1.86, Z - 0.008], c.iron(0.7), { b: 0.012, solid: false, skip: ['nz'] });
    flat(m, px - 0.085, 1.68, px + 0.085, 1.82, Z - 0.004, 1, dark);
    for (let k = 0; k < 3; k++) glow(m, [[px - 0.07 + k * 0.05, 1.72, Z], [px - 0.035 + k * 0.05, 1.72, Z], [px - 0.035 + k * 0.05, 1.78, Z], [px - 0.07 + k * 0.05, 1.78, Z]], [0, 0, 1], ink, k === 1 ? 1 : 0.45);
  }
  if (g.fill === 'shut' || g.fill === 'window') leaves(m, level, c, g, [ox, oy], dark, ink);
  if (g.fill === 'gate') for (let k = 0; k < 6; k++) {
    // An eye at each post, a line of light between.
    const y = 0.5 + k * 0.52;
    for (const s of [-1, 1]) if (level < 2) part(m, level, s < 0 ? [-ox - 0.01, y - 0.07, -0.11] : [ox - 0.07, y - 0.07, -0.11], s < 0 ? [-ox + 0.07, y + 0.07, 0.11] : [ox + 0.01, y + 0.07, 0.11], c.iron(0.8), { b: 0.02, solid: false });
    const e = 0.026;
    for (const n of [[0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]]) glow(m, n[1] ? [[-ox + 0.06, y + n[1] * e, -e], [ox - 0.06, y + n[1] * e, -e], [ox - 0.06, y + n[1] * e, e], [-ox + 0.06, y + n[1] * e, e]] : [[-ox + 0.06, y - e, n[2] * e], [ox - 0.06, y - e, n[2] * e], [ox - 0.06, y + e, n[2] * e], [-ox + 0.06, y + e, n[2] * e]], n, ink);
  }
  return done(apart(m, layerStep(size, level)), size);
}

/** An airlock's two leaves: heavy plates that meet in a stepped seam, ribs across them; `window`: an opening with a rim and a bar in it at eye height. */
function leaves(m, level, c, g, [ox, oy], dark, ink) {
  const [T, W] = [0.13, g.fill === 'window' ? [-0.55, 1.2, 0.55, 2.0] : null];
  const X = ox + 0.02;
  const Y = oy + 0.02;
  const cols = W ? [[-X, 0, X, W[1]], [-X, W[1], W[0], W[3]], [W[2], W[1], X, W[3]], [-X, W[3], X, Y]] : [[-X, 0, X, Y]];
  for (const [x0, y0, x1, y1] of cols) part(m, level, [x0, y0, -T], [x1, y1, T], c.trim(1), { b: 0, skip: ['ny'].concat(y1 === Y ? ['py'] : []) });
  if (level === 2) return;
  for (const s of [-1, 1]) {
    const z = s * T;
    // Raised plates, two on each leaf over and under the middle, and the seam between the leaves, a step in its middle.
    for (const q of [-1, 1]) for (const [y0, y1] of W ? [[0.22, 1.02], [2.2, oy - 0.42]] : [[0.22, 1.42], [1.7, oy - 0.42]]) {
      const lo = [Math.min(q * 0.12, q * (ox - 0.12)), y0, s > 0 ? T - 0.01 : -T - 0.045];
      part(m, level, lo, [Math.max(q * 0.12, q * (ox - 0.12)), y1, s > 0 ? T + 0.045 : -T + 0.01], c.trim(1.08), { b: 0.035, skip: [s > 0 ? 'nz' : 'pz'], solid: false });
    }
    const seam = W ? [[0, 0, W[1] - 0.08], [0, W[3] + 0.08, oy - 0.26]] : [[-0.06, 0, 1.5], [0.06, 1.5, oy - 0.26]];
    for (const [x, y0, y1] of seam) flat(m, x - 0.012, y0, x + 0.012, y1, z + s * 0.004, s, dark);
    if (!W) flat(m, -0.072, 1.488, 0.072, 1.512, z + s * 0.004, s, dark);
    // A strip of slanting dark stripes along the foot.
    if (level === 0) for (let k = 0; k < 14; k++) { const x = -ox + 0.1 + (k * (2 * ox - 0.32)) / 13; quadN(m, [x, 0.05, z + s * 0.003], [x + 0.08, 0.05, z + s * 0.003], [x + 0.15, 0.16, z + s * 0.003], [x + 0.07, 0.16, z + s * 0.003], [0, 0, s], dark); }
    if (level === 0 && !W) for (const q of [-1, 1]) flat(m, q * 0.42 - 0.14, 1.53, q * 0.42 + 0.14, 1.6, z + s * 0.004, s, c.steel(1));
  }
  m.boxes.push(...(W ? [[-X, 0.2, -T - 0.045, X, 1.03, T + 0.045], [-X, 2.18, -T - 0.045, X, oy, T + 0.045]] : [[-X, 0.2, -T - 0.045, X, oy, T + 0.045]]));
  if (!W) return;
  // The window's rim, a bar down its middle, and the glints of its glass.
  const [x0, y0, x1, y1] = W;
  const [e, k] = [0.075, T + 0.05];
  const o = 0.008;
  for (const [a, b, p, q, skip] of [[x0 - e, y0 - e, x1 + e, y0 + o, []], [x0 - e, y1 - o, x1 + e, y1 + e, []], [x0 - e, y0 + o, x0 + o, y1 - o, ['ny', 'py']], [x1 - o, y0 + o, x1 + e, y1 - o, ['ny', 'py']]]) part(m, level, [a, b, -k], [p, q, k], c.iron(1.1), { b: 0.015, skip });
  part(m, level, [-0.025, y0, -0.03], [0.025, y1, 0.03], c.iron(1), { b: 0.008, skip: ['ny', 'py'] });
  if (level === 0) for (const [a, b] of [[x0, -0.025], [0.025, x1]]) glints(m, [a, y0, b, y1], 0.01, mix3(ink, [1, 1, 1], 0.6));
}

// ---------------------------------------------------------------- the hull's wall, with its pipes

/**
 * A section of hull, its outside a plain plate and its inside a frame round a bay with pipes: two posts, a sill, a head, two risers in clamps that go down
 * into a block on the floor, a line of light behind them. `look` as the airlock's. Collides as those parts.
 */
export function hullSectionMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const { m, c, ink, dark } = begin(seed, look);
  const [X, Z] = [w / 2, d / 2];
  const back = -Z + 0.3;
  part(m, level, [-X, 0, -Z + 0.006], [X, h, back], c.paint(1), { b: 0.03 });
  // The outside: a dark foot, joints between its plates.
  if (level < 2) {
    flat(m, -X + 0.03, 0.03, X - 0.03, 0.82, -Z + 0.003, -1, c.iron(1.1));
    if (level === 0) { for (const x of [-X / 3, X / 3]) flat(m, x - 0.012, 0.86, x + 0.012, h - 0.05, -Z + 0.003, -1, c.iron(0.8)); flat(m, -X + 0.04, 2.5, X - 0.04, 2.524, -Z, -1, c.iron(0.8)); }
  }
  for (const s of [-1, 1]) {
    const [a, b] = s < 0 ? [-X, -X + 0.46] : [X - 0.46, X];
    part(m, level, [a + 0.008, 0, back - 0.02], [b - 0.008, h - 0.03, 0.04], c.paint(1.04), { b: 0.05, skip: ['nz', 'ny'] });
    part(m, level, [a, 0, back], [b, 0.92, 0.12], c.trim(1), { b: 0.05, skip: ['nz', 'ny'] });
    if (level < 2) part(m, level, [s < 0 ? -X + 0.05 : X - 0.41, 1.6, 0.0], [s < 0 ? -X + 0.41 : X - 0.05, 2.25, 0.1], c.iron(1.1), { b: 0.03, skip: ['nz'] });
  }
  part(m, level, [-X + 0.44, 0, back - 0.02], [X - 0.44, 0.9, -0.05], c.trim(0.92), { b: 0.04, skip: ['nz', 'ny', 'nx', 'px'] });
  part(m, level, [-X + 0.44, h - 0.5, back - 0.02], [X - 0.44, h - 0.05, -0.02], c.paint(0.98), { b: 0.04, skip: ['nz', 'nx', 'px'] });
  // The risers and their block.
  part(m, level, [-0.56, 0, -0.1], [0.56, 0.42, Z], c.iron(1.05), { b: 0.06, skip: ['ny'] });
  for (const x of [-0.27, 0.27]) {
    const seg = [12, 7, 4][level];
    turned(m, 'y', [x, 0, 0.08], [[0.17, 0.4], [0.17, h - 0.02], [0, h - 0.02]], seg, c.steel(1.05));
    round(m, 0.175, 0.4, h - 0.02, 8, [x, 0.08]);
    if (level < 2) for (const y of [0.42, 1.18, 3.42]) turned(m, 'y', [x, 0, 0.08], [[0.17, y], [0.225, y + 0.03], [0.225, y + 0.17], [0.17, y + 0.2]], seg, c.trim(1));
  }
  if (level < 2) for (const y of [1.2, 3.44]) part(m, level, [-0.52, y, 0.0], [0.52, y + 0.14, 0.13], c.iron(1), { b: 0.02 });
  for (const x of [-0.95, 0.95]) {
    if (level < 2) quadN(m, [x - 0.05, 1.1, back + 0.002], [x + 0.05, 1.1, back + 0.002], [x + 0.05, h - 0.62, back + 0.002], [x - 0.05, h - 0.62, back + 0.002], [0, 0, 1], dark);
    glow(m, [[x - 0.025, 1.14, back + 0.004], [x + 0.025, 1.14, back + 0.004], [x + 0.025, h - 0.66, back + 0.004], [x - 0.025, h - 0.66, back + 0.004]], [0, 0, 1], ink);
  }
  if (level === 0) for (let k = 0; k < 6; k++) for (const s of [-1, 1]) flat(m, s * 1.22 - 0.11, 2.75 + k * 0.09, s * 1.22 + 0.11, 2.79 + k * 0.09, back + 0.002, 1, c.iron(0.55));
  return done(apart(m, layerStep(size, level)), size);
}

// ---------------------------------------------------------------- columns

/**
 * A column that carries a deck: an eight-sided shaft between two collars on a broad foot, a dark band with a line of light round its waist. `g`: `rows`
 * ([[radius, height, 'paint' | 'trim' | 'iron' | 'steel' | 'light'] …], radius to the corners, each row's colour up to the next; a fourth number: the level from which on it is left out), `sides`. Collides as it is drawn.
 */
export function hullColumnMesh(seed, size, g, look, level) {
  const { m, c, ink } = begin(seed, look);
  const sides = level === 0 ? g.sides : level === 1 ? (g.sides > 8 ? 12 : 8) : 4;
  const rows = g.rows.filter((r) => (r[3] ?? 3) > level);
  // (A round one has corners on the axes, an eight-sided one its flats.)
  const phase = level === 2 || g.sides <= 8 ? Math.PI / sides : 0;
  const at = (r, y, k) => { const a = phase + (k / sides) * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
  for (let i = 0; i + 1 < rows.length; i++) {
    const [r0, y0, tone] = rows[i];
    const [r1, y1] = rows[i + 1];
    for (let k = 0; k < sides; k++) {
      const q = [at(r0, y0, k), at(r0, y0, k + 1), at(r1, y1, k + 1), at(r1, y1, k)];
      const a = phase + ((k + 0.5) / sides) * Math.PI * 2;
      const n = [Math.cos(a) * (y1 - y0), r0 - r1, Math.sin(a) * (y1 - y0)];
      if (tone === 'light') glow(m, q, [Math.cos(a), 0, Math.sin(a)], ink);
      else quadN(m, ...q, n, c[tone](k % 2 && g.sides < 10 ? 0.97 : 1.03));
    }
  }
  const last = rows[rows.length - 1];
  // (Unseen: a plain core within the shaft. The sun's shadow draws every face a little pulled in, and light went through the inside corners at the collars.)
  if (level === 0) { const q = Math.min(...rows.map((r) => r[0])) - 0.03; const [lo, hi] = [rows[0][1], last[1] - 0.03]; for (let k = 0; k < 8; k++) { const [a, b] = [k, k + 1].map((i) => { const t = Math.PI / 8 + (i * Math.PI) / 4; return [Math.cos(t) * q, Math.sin(t) * q]; }); quadN(m, [a[0], lo, a[1]], [b[0], lo, b[1]], [b[0], hi, b[1]], [a[0], hi, a[1]], [a[0] + b[0], 0, a[1] + b[1]], c.iron(0.6)); } }
  sheet(m, Array.from({ length: sides }, (_, k) => at(last[0], last[1], k)), [0, 1, 0], c.iron(1));
  // Upright joints on the shaft of a round one.
  if (level === 0 && g.joints) for (const [y0, y1, r] of g.joints) for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + Math.PI / 4; const [cx, sz] = [Math.cos(a), Math.sin(a)]; const q = r * Math.cos(Math.PI / sides) + 0.003; quadN(m, [cx * q + sz * 0.012, y0, sz * q - cx * 0.012], [cx * q - sz * 0.012, y0, sz * q + cx * 0.012], [cx * q - sz * 0.012, y1, sz * q + cx * 0.012], [cx * q + sz * 0.012, y1, sz * q - cx * 0.012], [cx, 0, sz], c.iron(0.6)); }
  for (const [r, y0, y1] of g.hold) round(m, r, y0, y1, 8);
  return done(apart(m, layerStep(size, level)), size);
}

/**
 * Pipes in a cage: four slim corner posts with hoops and slanting braces round three pipes, from floor to ceiling. One could reach through it, nobody walks or
 * shoots through it. `look`: `steel` and `trim` (the pipes), `iron` (the cage). Collides as its whole box, as the old one's does.
 */
export function pipeColumnMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const { m, c } = begin(seed, look);
  const [X, Z] = [w / 2, d / 2];
  const t = 0.075;
  m.boxes.push([-X, 0, -Z, X, h, Z]);
  // (From afar one box in the colour the cage and its pipes have together.)
  if (level === 2) { box(m, [-X, 0, -Z], [X, h, Z], mix3(hex(look.iron), hex(look.paint), 0.4), ['ny']); return done(apart(m, layerStep(size, level)), size); }
  const seg = [10, 6][level];
  const P = [[-0.16, -0.14, 0.19, 'steel'], [0.2, -0.17, 0.15, 'trim'], [0.06, 0.18, 0.17, 'paint'], [-0.24, 0.22, 0.09, 'iron']];
  for (const [x, z, r, tone] of P) turned(m, 'y', [x, 0, z], [[r, 0.02], [r, h - 0.02], [0, h - 0.02]], seg, c[tone](1));
  for (const [x, z, r] of P) if (level === 0) for (const y of [0.9, 2.45, 4.0]) turned(m, 'y', [x, 0, z], [[r, y], [r + 0.025, y + 0.02], [r + 0.025, y + 0.1], [r, y + 0.12]], seg, c.iron(1.2));
  for (const x of [-1, 1]) for (const z of [-1, 1]) box(m, [x < 0 ? -X : X - t, 0, z < 0 ? -Z : Z - t], [x < 0 ? -X + t : X, h, z < 0 ? -Z + t : Z], c.iron(1.1), ['ny']);
  const n = 5;
  for (let k = 0; k <= n; k++) {
    const y = (k * (h - 0.12)) / n;
    for (const s of [-1, 1]) {
      box(m, [-X + t, y, s < 0 ? -Z + 0.005 : Z - 0.05], [X - t, y + 0.12, s < 0 ? -Z + 0.05 : Z - 0.005], c.iron(1), ['nx', 'px']);
      box(m, [s < 0 ? -X + 0.005 : X - 0.05, y, -Z + t], [s < 0 ? -X + 0.05 : X - 0.005, y + 0.12, Z - t], c.iron(1), ['nz', 'pz']);
    }
    if (k === n) break;
    // A brace on every side of every storey, slanting one way and then the other.
    const [a, b] = [y + 0.12, ((k + 1) * (h - 0.12)) / n];
    for (let f = 0; f < 4; f++) {
      const flip = (k + f) % 2 ? 1 : -1;
      const L = (f % 2 ? Z : X) - t;
      const at = (u, v, q) => (f === 0 ? [u, v, Z - 0.02 - q] : f === 1 ? [X - 0.02 - q, v, u] : f === 2 ? [u, v, -Z + 0.02 + q] : [-X + 0.02 + q, v, u]);
      const e = 0.028;
      const N = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]][f];
      const [p0, p1] = [[-L * flip, a], [L * flip, b]];
      quadN(m, at(p0[0], p0[1], 0), at(p0[0], p0[1] + e * 2.4, 0), at(p1[0], p1[1], 0), at(p1[0], p1[1] - e * 2.4, 0), N, c.iron(0.95));
      if (level === 0) quadN(m, at(p0[0], p0[1], 0.012), at(p0[0], p0[1] + e * 2.4, 0.012), at(p1[0], p1[1], 0.012), at(p1[0], p1[1] - e * 2.4, 0.012), N.map((v) => -v), c.iron(0.6));
    }
  }
  return done(apart(m, layerStep(size, level)), size);
}

// ---------------------------------------------------------------- full-height walls

/** The rows of a wall, drawn: `rows` [[height, front, rear, the front's colour up to the next row, the rear's] …] (metres along z), from `x0` to `x1`; its boxes with it. */
function rowsWall(m, level, c, rows, x0, x1, { ends = true, top = true, solid = true, sunk = null } = {}) {
  // (`sunk`: from and to which height the faces are drawn a hair behind the wall's own, for the lattice that lies on it. What it collides as stays.)
  const back = (y) => (sunk && level < 2 && y >= sunk[0] - 1e-6 && y <= sunk[1] + 1e-6 ? 0.004 : 0);
  for (let i = 0; i + 1 < rows.length; i++) {
    const [[y0, f0, r0, tf, tr], [y1, f1, r1]] = [rows[i], rows[i + 1]];
    const face = (z0, z1, s, tone) => { if (tone) quadN(m, [x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1], [0, (z0 - z1) * s, (y1 - y0) * s || (z1 - z0 ? 0 : s)], c[tone](1)); };
    if (y1 - y0 > 1e-6 || Math.abs(f1 - f0) > 1e-6) face(f0 - back(y0), f1 - back(y1), 1, tf);
    if (y1 - y0 > 1e-6 || Math.abs(r1 - r0) > 1e-6) face(r0 + back(y0), r1 + back(y1), -1, tr ?? tf);
    if (y1 - y0 < 1e-6) continue;
    if (ends) for (const [x, s] of [[x0, -1], [x1, 1]]) quadN(m, [x, y0, r0], [x, y0, f0], [x, y1, f1], [x, y1, r1], [s, 0, 0], c.iron(1));
    if (!solid) continue;
    const n = Math.max(1, Math.min(6, Math.ceil(Math.max(Math.abs(f1 - f0), Math.abs(r1 - r0)) / 0.09)));
    for (let k = 0; k < n; k++) { const at = (a, b, t) => a + (b - a) * t; const [t, u] = [k / n, (k + 1) / n]; m.boxes.push([x0, at(y0, y1, t), Math.min(at(r0, r1, t), at(r0, r1, u)), x1, at(y0, y1, u), Math.max(at(f0, f1, t), at(f0, f1, u))]); }
  }
  // (Unseen: a sheet down the wall's middle, so that no sun comes through at the inside corners of its front and back: see the column's core.)
  if (level === 0) for (let i = 0; i + 1 < rows.length; i++) {
    const [[y0, a], [y1, b]] = [rows[i], rows[i + 1]].map(([y, f, r]) => [y, (f + r) / 2]);
    if (y1 - y0 > 1e-6) for (const s of [-1, 1]) quadN(m, [x0 + 0.01, y0, a], [x1 - 0.01, y0, a], [x1 - 0.01, y1, b], [x0 + 0.01, y1, b], [0, (a - b) * s, (y1 - y0) * s], c.iron(0.6));
  }
  const [y, f, r] = rows[rows.length - 1];
  if (top) quadN(m, [x0, y, r], [x1, y, r], [x1, y, f], [x0, y, f], [0, 1, 0], c.iron(1));
}

/** The lattice on a wall's foot (`hullWallMesh`, `braces`): strips that lie on the faces of `rows`, cut where a face bends. */
function braces(m, level, rows, [y0, y1, bays], X, colour) {
  const at = (y, k) => { const i = Math.max(0, rows.findIndex((r, j) => j + 1 < rows.length && y <= rows[j + 1][0] + 1e-9)); const [a, b] = [rows[i], rows[i + 1]]; return a[k] + (b[k] - a[k]) * ((y - a[0]) / Math.max(1e-6, b[0] - a[0])); };
  const cuts = [y0, ...rows.map((r) => r[0]).filter((y) => y > y0 + 1e-6 && y < y1 - 1e-6), y1];
  const [half, rail, wide] = [X - 0.06, 0.035, 0.032];
  for (const [k, s] of [[1, 1], [2, -1]]) {
    // A strip from (xa, ya) to (xb, yb), `t` to either side along x, `o` off the face.
    const strip = (xa, ya, xb, yb, t, o, c) => {
      const ys = [ya, ...cuts.filter((y) => y > ya + 1e-6 && y < yb - 1e-6), yb];
      const x = (y) => xa + ((xb - xa) * (y - ya)) / (yb - ya);
      for (let i = 0; i + 1 < ys.length; i++) { const [p, q] = [ys[i], ys[i + 1]]; const [zp, zq] = [at(p, k) + s * o, at(q, k) + s * o]; quadN(m, [x(p) - t, p, zp], [x(p) + t, p, zp], [x(q) + t, q, zq], [x(q) - t, q, zq], [0, 0, s], c); }
    };
    const shade = scale3(colour, 0.12);
    for (const [a, b] of [[y0, y0 + rail], [y1 - rail, y1]]) strip(0, a, 0, b, half, 0, colour);
    if (level === 0) strip(0, y1 - rail - 0.02, 0, y1 - rail, half, -0.002, shade);
    for (let i = 0; i < bays; i++) {
      const [a, b] = [-half + (2 * half * i) / bays, -half + (2 * half * (i + 1)) / bays];
      const c = (a + b) / 2;
      const lo = y0 + rail, hi = y1 - rail;
      for (const [p, q] of [[a + wide, c - wide * 0.6], [b - wide, c + wide * 0.6]]) {
        if (level === 0) strip(p + 0.022, lo, q + 0.022, hi, wide, -0.002, shade);
        strip(p, lo, q, hi, wide, 0, scale3(colour, 0.92));
      }
    }
  }
}

/**
 * A wall of plates from floor to ceiling, 4 m wide; sections stand side by side. `g`: `rows` (its cross-section, as `rowsWall` takes it), `joints` ([[x …], from, to,
 * front, rear]: dark seams between the plates), `bands` ([[from, to, at z, the side it looks to, 'trim' | 'iron' | 'light', half its length] …]), `ribs` ([[x …],
 * half its width, [[[z, y] …] …], the level from which on they are left out]: convex outlines), `duct` ([from, to, at z, the side it is open to]: an open tray with three cables in it), `window` ([from, to, z0, z1, [the bars' x …], a
 * cross-bar's height]: an opening with bars, too narrow for a body), `marks` (rows of short bars on the plates), `braces` ([from, to, how many bays]: a lattice
 * drawn on the wall's foot, front and rear, flat on its face: a rail along its top and its bottom, crossing bars with a shadow under each). `look` as the
 * airlock's; `brace`: the lattice's colour.
 */
export function hullWallMesh(seed, size, g, look, level) {
  const [w] = size;
  const { m, c, ink, dark } = begin(seed, look);
  const X = w / 2;
  if (g.window) {
    const [y0, y1] = g.window;
    rowsWall(m, level, c, g.rows.filter((r) => r[0] <= y0 + 1e-6), -X, X, { sunk: g.braces });
    const head = g.rows.filter((r) => r[0] >= y1 - 1e-6);
    rowsWall(m, level, c, head, -X, X);
    quadN(m, [-X, y1, head[0][2]], [X, y1, head[0][2]], [X, y1, head[0][1]], [-X, y1, head[0][1]], [0, -1, 0], c.iron(0.9));
  } else rowsWall(m, level, c, g.rows, -X, X, { sunk: g.braces });
  if (g.window) {
    const [y0, y1, z0, z1, bars, cross] = g.window;
    for (const x of bars) part(m, level, [Math.max(-X, x - 0.05), y0, z0], [Math.min(X, x + 0.05), y1, z1], c.iron(1.1), { b: 0.018, skip: ['ny', 'py'] });
    part(m, level, [-X, cross - 0.04, z0 + 0.015], [X, cross + 0.04, z1 - 0.015], c.iron(1.05), { b: 0.015, skip: ['nx', 'px'] });
    if (level === 0) for (let k = 0; k + 1 < bars.length; k++) for (const [a, b] of [[y0, cross - 0.04], [cross + 0.04, y1]]) if ((k + (a > y0 ? 1 : 0)) % 2 === 0) glints(m, [bars[k] + 0.05, a, bars[k + 1] - 0.05, b], (z0 + z1) / 2, mix3(ink, [1, 1, 1], 0.6));
  }
  // (`straight`: from further off a rib doesn't slope back into the plate, where nobody could tell the two apart.)
  for (const [xs, half, outlines, until = 3, straight = 0] of g.ribs ?? []) if (level < until) for (const x of xs) for (const o of outlines) {
    const out = Math.max(...o.map(([z]) => z));
    prism(m, 0, straight && level ? o.map(([z, y]) => [Math.sign(z) * out, y]) : o, x - half, x + half, c.paint(1.08));
    const ys = o.map((p) => p[1]);
    const [lo, hi] = [Math.min(...ys), Math.max(...ys)];
    slabs(m, o, x - half, x + half, Array.from({ length: 9 }, (_, k) => lo + ((hi - lo) * k) / 8));
  }
  for (const [y0, y1, z, s, tone, half = X - 0.02] of g.bands ?? []) {
    if (level === 2 && tone !== 'light') continue;
    const q = [[-half, y0, z], [half, y0, z], [half, y1, z], [-half, y1, z]];
    if (tone === 'light') { if (level < 2) quadN(m, ...q.map(([x, y, a], i) => [x + (i === 1 || i === 2 ? 0.02 : -0.02), y + (i > 1 ? 0.02 : -0.02), a]), [0, 0, s], dark); glow(m, q.map(([x, y, a]) => [x, y, a + s * 0.002]), [0, 0, s], ink); } else quadN(m, ...q, [0, 0, s], c[tone](1));
  }
  if (g.braces && level < 2) braces(m, level, g.rows, g.braces, X, hex(look.brace ?? '#8b9094'));
  if (level === 2) return done(apart(m, layerStep(size, level)), size);
  if (g.duct) {
    const [y0, y1, z, s] = g.duct;
    flat(m, -X + 0.25, y0, X - 0.25, y1, z, s, dark);
    for (let k = 0; k < 3; k++) {
      const y = y0 + ((k + 0.5) * (y1 - y0)) / 3;
      tube(m, Array.from({ length: level === 0 ? 7 : 3 }, (_, i, L = level === 0 ? 6 : 2) => [-X + 0.25 + (i * (w - 0.5)) / L, y + (level === 0 && i % 2 ? 0.012 : -0.008), z + s * 0.004]), (y1 - y0) / 7, level === 0 ? 6 : 4, [c.trim(1), c.steel(1), c.iron(1.6)][k]);
    }
    for (const x of level === 0 ? [-1.2, 0, 1.2] : [0]) part(m, level, [x - 0.06, y0 - 0.02, Math.min(z, z + s * 0.055)], [x + 0.06, y1 + 0.02, Math.max(z, z + s * 0.055)], c.iron(1.2), { b: 0.008, solid: false, skip: [s > 0 ? 'nz' : 'pz'] });
  }
  if (level > 0) return done(apart(m, layerStep(size, level) * 1.3), size); // (A thin wall is squeezed back into its 20 cm: a little more, then.)
  for (const [xs, y0, y1, f, r] of g.joints ?? []) for (const x of xs) for (const [z, s] of [[f, 1], [r, -1]]) if (z !== null) flat(m, x - 0.011, y0, x + 0.011, y1, z + s * 0.003, s, c.iron(0.55));
  for (const [x, y, z, s] of g.marks ?? []) for (let k = 0; k < 3; k++) flat(m, x - 0.14, y + k * 0.05, x + 0.14 - k * 0.07, y + 0.026 + k * 0.05, z + s * 0.003, s, c.trim(1));
  return done(apart(m, layerStep(size, level)), size);
}

/**
 * A tall doorway whose sides lean together towards the top, between two bays one and a half storeys high: painted jambs with a trim edge, a line of light along
 * the slopes, a plate over the opening. `g`: `inner` (the opening's outline, [x, y] from one foot over the top to the other), `outer` (as many points on the
 * outside). Collides as its jambs in steps and its head.
 */
export function hullDoorwayMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const { m, c, ink, dark } = begin(seed, look);
  const Z = d / 2;
  ring(m, g.outer, g.inner, -Z + 0.06, Z - 0.06, c.paint(1), { inside: c.iron(0.95) });
  const grow = (k) => g.inner.map(([x, y]) => [x + Math.sign(x) * k, y + (y > 2 ? k * 0.8 : 0)]);
  if (level < 2) for (const s of [-1, 1]) {
    ring(m, grow(0.3), grow(0.06), s < 0 ? -Z : Z - 0.08, s < 0 ? -Z + 0.08 : Z, c.trim(1));
    part(m, level, [-0.62, 4.32, s < 0 ? -Z + 0.01 : Z - 0.07], [0.62, 4.84, s < 0 ? -Z + 0.07 : Z - 0.01], c.iron(1.1), { b: 0.02, solid: false });
    for (let k = 0; k < 3; k++) flat(m, -0.42 + k * 0.3, 4.46, -0.2 + k * 0.3, 4.7, s * (Z - 0.008), s, k === 1 ? c.trim(1.1) : c.iron(1.9));
    if (level === 0) for (const x of [-1, 1]) { for (const y of [0.9, 2.1, 3.3, 4.5]) flat(m, x * 2.2 - 0.14, y, x * 2.2 + 0.14, y + 0.02, s * (Z - 0.057), s, c.iron(0.6)); flat(m, x * 2.2 - 0.16, 0.02, x * 2.2 + 0.16, 0.5, s * (Z - 0.057), s, c.iron(1.1)); }
  }
  // The light runs up the inside of each slope.
  for (const q of [[1, 2], [4, 3]]) { const [a, b] = q.map((i) => g.inner[i]); const s = Math.sign(a[0]); const n = [-s * Math.abs(b[1] - a[1]), -Math.abs(b[0] - a[0]), 0]; const L = Math.hypot(n[0], n[1]); const at = (t, z) => [a[0] + (b[0] - a[0]) * t + (n[0] / L) * 0.004, a[1] + (b[1] - a[1]) * t + (n[1] / L) * 0.004, z]; if (level < 2) quadN(m, at(0.05, -0.07), at(0.95, -0.07), at(0.95, 0.07), at(0.05, 0.07), n, dark); glow(m, [at(0.06, -0.035), at(0.94, -0.035), at(0.94, 0.035), at(0.06, 0.035)].map((p) => [p[0] + (n[0] / L) * 0.002, p[1] + (n[1] / L) * 0.002, p[2]]), [n[0] / L, n[1] / L, 0], ink); }
  // Boxes: a jamb each side, stepped along its slope, and the head.
  const [, k1, k2] = g.inner;
  const edge = (y) => (y <= k1[1] ? Math.abs(k1[0]) : Math.abs(k1[0]) + ((Math.abs(k2[0]) - Math.abs(k1[0])) * (y - k1[1])) / (k2[1] - k1[1]));
  const ys = [0, k1[1], ...Array.from({ length: 6 }, (_, k) => k1[1] + ((k2[1] - k1[1]) * (k + 1)) / 6)];
  for (let i = 0; i + 1 < ys.length; i++) for (const s of [-1, 1]) { const e = edge(ys[i + 1]); m.boxes.push([s < 0 ? -w / 2 : e, ys[i], -Z, s < 0 ? -e : w / 2, ys[i + 1], Z]); }
  m.boxes.push([-w / 2, k2[1], -Z, w / 2, h, Z]);
  return done(apart(m, layerStep(size, level)), size);
}

// ---------------------------------------------------------------- open frameworks

/**
 * An open framework one walks through: four posts in sockets, beams between them at the given heights with a joint plate at every corner. `g`: `post` (its width),
 * `foot` [the socket's width, its height], `beams` ([[from, to, width, 'paint' | 'trim' | 'iron'] …]), `inset` (how far the beams stand in from the posts'
 * outside). `look`: `paint`, `trim`, `iron`, `steel`. Collides as its posts, sockets and beams.
 */
export function frameworkMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const { m, c } = begin(seed, look);
  const [X, Z] = [w / 2, d / 2];
  const [fw, fh] = g.foot;
  const e = (fw - g.post) / 2;
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const [cx, cz] = [x * (X - fw / 2), z * (Z - fw / 2)];
    const sq = (r, y0, y1, colour, opt) => part(m, level, [cx - r, y0, cz - r], [cx + r, y1, cz + r], colour, opt);
    sq(g.post / 2, 0, h, c.paint(1), { b: 0.045, skip: ['ny'] });
    if (fh) sq(fw / 2, 0, fh, c.trim(1), { b: 0.05, skip: ['ny'] });
    if (level < 2 && g.collar) for (const [y0, y1, tone] of g.collar) sq(g.post / 2 + 0.02, y0, y1, c[tone](1), { b: 0.02, solid: !fh });
  }
  for (const [y0, y1, t, tone] of g.beams) {
    const [ix, iz] = [X - e - g.inset - 0.008 - t, Z - e - g.inset - 0.008 - t];
    const [lx, lz] = [X - e - g.post, Z - e - g.post];
    // (How far a beam runs into its posts: near by, further than the shadow draws the two apart.)
    const into = level === 0 ? 0.035 : 0.01;
    for (const s of [-1, 1]) {
      part(m, level, [-lx - into, y0, s < 0 ? -iz - t : iz], [lx + into, y1, s < 0 ? -iz : iz + t], c[tone](1), { b: 0.025, skip: ['nx', 'px'] });
      part(m, level, [s < 0 ? -ix - t : ix, y0, -lz - into], [s < 0 ? -ix : ix + t, y1, lz + into], c[tone](1), { b: 0.025, skip: ['nz', 'pz'] });
      if (level > 0) continue;
      // Holes punched along the beams' outsides, a joint plate with four bolts at each end.
      const n = Math.max(2, Math.round((2 * lx) / 0.55));
      for (let k = 0; k < n; k++) {
        const u = -lx + ((k + 0.5) * 2 * lx) / n;
        const [r, y] = [Math.min(0.09, (y1 - y0) * 0.26), (y0 + y1) / 2];
        for (const face of [0, 1]) {
          const q = Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return [u + Math.cos(a) * r, y + Math.sin(a) * r]; });
          const out = s * ((face ? ix : iz) + t + 0.002);
          sheet(m, q.map(([a, b]) => (face ? [out, b, a] : [a, b, out])), face ? [s, 0, 0] : [0, 0, s], c.iron(0.5));
        }
      }
    }
  }
  return done(apart(m, layerStep(size, level)), size);
}

// ---------------------------------------------------------------- floors and what lies on them

/** A flat floor plate, 4 m square and one centimetre thick, laid on a floor: nobody stumbles over it. `g.plan`: `squares` (sixteen plates with cut corners) or `centre` (a dark strip down its middle between two trim lines). */
export function floorPlateMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const { m, c, dark } = begin(seed, look);
  const [X, Z] = [w / 2, d / 2];
  const lay = (x0, z0, x1, z1, y, colour) => quadN(m, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, 1, 0], colour);
  if (level === 2) {
    if (g.plan === 'centre') { for (const s of [-1, 1]) lay(Math.min(s * X, s * 0.9), -Z, Math.max(s * X, s * 0.9), Z, h, c.paint(0.95)); lay(-0.9, -Z, 0.9, Z, h, c.iron(1.15)); } else lay(-X, -Z, X, Z, h, c.paint(0.95));
    quadN(m, [-X, 0, Z], [X, 0, Z], [X, h, Z], [-X, h, Z], [0, 0, 1], dark);
    return done(m, size);
  }
  // (The seams between the plates show the dark sheet under them. Further off nobody could tell those 4 mm apart: there the plates meet.)
  if (level === 0) lay(-X, -Z, X, Z, h - 0.004, scale3(dark, 1.2));
  for (const s of [-1, 1]) { quadN(m, [-X, 0, s * Z], [X, 0, s * Z], [X, h - 0.004, s * Z], [-X, h - 0.004, s * Z], [0, 0, s], dark); quadN(m, [s * X, 0, -Z], [s * X, 0, Z], [s * X, h - 0.004, Z], [s * X, h - 0.004, -Z], [s, 0, 0], dark); }
  const tile = (x0, z0, x1, z1, colour, q = 0.07) => {
    const [a, b, e, f] = [x0 + 0.012, z0 + 0.012, x1 - 0.012, z1 - 0.012];
    if (level) { lay(x0, z0, x1, z1, h, colour); return; }
    sheet(m, [[a + q, h, b], [e - q, h, b], [e, h, b + q], [e, h, f - q], [e - q, h, f], [a + q, h, f], [a, h, f - q], [a, h, b + q]], [0, 1, 0], colour);
  };
  if (g.plan === 'centre') {
    const [side, mid, end] = level ? [0.955, 0.865, Z] : [0.98, 0.84, Z - 0.01];
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) tile(s < 0 ? -X : side, -Z + k * Z, s < 0 ? -side : X, k * Z, c.paint(k ? 1 : 0.95));
    for (let k = 0; k < 4; k++) tile(-mid, -Z + k * (Z / 2), mid, -Z + (k + 1) * (Z / 2), c.iron(k % 2 ? 1.1 : 1.2), 0.12);
    for (const s of [-1, 1]) lay(s * 0.91 - 0.045, -end, s * 0.91 + 0.045, end, h, c.trim(1));
  } else for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) tile(-X + i * (X / 2), -Z + j * (Z / 2), -X + (i + 1) * (X / 2), -Z + (j + 1) * (Z / 2), c.paint((i + j) % 2 ? 1 : 0.93));
  return done(m, size);
}

/** A ventilator in the floor: a sloping ring with ribs, five still blades on a hub inside, bars across its mouth. Collides as its round, bars and all. */
export function floorFanMesh(seed, size, g, look, level) {
  const [w, h] = size;
  const { m, c } = begin(seed, look);
  const R = w / 2;
  const seg = [20, 12, 6][level];
  const put = (rows, colour) => turned(m, 'y', [0, 0, 0], rows, seg, colour);
  put([[R, 0], [R, 0.05], [R - 0.07, 0.07], ...(level === 0 ? [[R - 0.13, 0.07]] : [])], c.iron(1.05));
  put([[R - 0.07, 0.07], [0.67, h - 0.06], [0.65, h], [0.56, h]], c.paint(1));
  round(m, R / Math.cos(Math.PI / 8), 0, 0.1);
  round(m, 0.78 / Math.cos(Math.PI / 8), 0.1, h / 2);
  round(m, 0.71 / Math.cos(Math.PI / 8), h / 2, h);
  if (level === 2) { put([[0.56, h], [0, h]], c.iron(0.6)); return done(apart(m, layerStep(size, level)), size); }
  put([[0.56, h], [0.56, 0.1]], c.iron(0.7));
  put([[level === 0 ? 0.6 : 0.56, 0.1], [0, 0.1]], scale3(hex(look.dark ?? '#1d2126'), 0.6));
  put([[0.13, 0.1], [0.13, 0.27], [0.06, 0.3], [0, 0.3]], c.steel(0.9));
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + 0.3;
    const at = (r, t, y) => [Math.cos(a + t) * r, y, Math.sin(a + t) * r];
    const q = [at(0.12, -0.35, 0.16), at(0.53, -0.16, 0.14), at(0.53, 0.36, 0.25), at(0.12, 0.35, 0.24)];
    for (const s of [-1, 1]) quadN(m, ...q, [0, s, 0], c.steel(s > 0 ? 1.05 : 0.6));
  }
  // The bars over it, then the ribs on its slope.
  const bars = level === 0 ? [-0.36, -0.18, 0, 0.18, 0.36] : [-0.2, 0.2];
  for (const z of bars) { const L = Math.sqrt(0.57 ** 2 - z * z); box(m, [-L, h - 0.035, z - 0.014], [L, h - 0.008, z + 0.014], c.iron(1.2), ['nx', 'px']); }
  if (level === 0) for (let k = 0; k < 10; k++) {
    const a = ((k + 0.5) / 10) * Math.PI * 2;
    const [u, v] = [[Math.cos(a), Math.sin(a)], [-Math.sin(a), Math.cos(a)]];
    const at = (r, y, t) => [u[0] * r + v[0] * t, y, u[1] * r + v[1] * t];
    const [A, B] = [[R - 0.06, 0.06], [0.68, h - 0.05]];
    const n = [u[0] * (h - 0.1), R - 0.74, u[1] * (h - 0.1)];
    quadN(m, at(A[0], A[1] + 0.012, -0.035), at(A[0], A[1] + 0.012, 0.035), at(B[0] + 0.012, B[1], 0.03), at(B[0] + 0.012, B[1], -0.03), n, c.trim(1));
  }
  return done(apart(m, layerStep(size, level)), size);
}

/** A low light on the floor: a wedge with a lit pane on its slope and cut ends. Collides as its body, in two steps. */
export function floorLightMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const { m, c, ink, dark } = begin(seed, look);
  const [X, Z] = [w / 2, d / 2];
  const O = [[-Z, 0], [Z, 0], [Z, 0.06], [-0.05, h], [-Z + 0.06, h], [-Z, h - 0.06]];
  const inX = (y) => X - (y / h) * 0.2;
  for (let i = 0; i < O.length; i++) {
    const [a, b] = [O[i], O[(i + 1) % O.length]];
    if (i === 0) continue;
    const out = i === 1 ? [0, 0, 1] : i === 2 ? [0, Z + 0.05, h] : i === 3 ? [0, 1, 0] : i === 4 ? [0, 1, -1] : [0, 0, -1];
    quadN(m, [-inX(a[1]), a[1], a[0]], [inX(a[1]), a[1], a[0]], [inX(b[1]), b[1], b[0]], [-inX(b[1]), b[1], b[0]], out, i === 2 ? c.iron(1.1) : c.paint(1));
  }
  for (const s of [-1, 1]) sheet(m, O.map(([z, y]) => [s * inX(y), y, z]), [s, 0.2, 0], c.paint(0.95));
  // The pane on the slope, a dark rim round it.
  const at = (x, t, k) => { const [a, b] = [O[2], O[3]]; const [dz, dy] = [b[0] - a[0], b[1] - a[1]]; const L = Math.hypot(dz, dy); return [x, a[1] + dy * t + (-dz / L) * k, a[0] + dz * t + (dy / L) * k]; };
  const nn = [0, Z + 0.05, h - 0.06];
  const N = nn.map((v) => v / Math.hypot(...nn));
  if (level < 2) quadN(m, at(-0.46, 0.12, 0.003), at(0.46, 0.12, 0.003), at(0.44, 0.9, 0.003), at(-0.44, 0.9, 0.003), nn, dark);
  glow(m, [at(-0.43, 0.18, 0.005), at(0.43, 0.18, 0.005), at(0.41, 0.84, 0.005), at(-0.41, 0.84, 0.005)], N, ink);
  if (level === 0) for (const x of [-0.14, 0.14]) quadN(m, at(x - 0.012, 0.17, 0.008), at(x + 0.012, 0.17, 0.008), at(x + 0.012, 0.85, 0.008), at(x - 0.012, 0.85, 0.008), nn, dark);
  m.boxes.push([-X, 0, -Z, X, 0.1, Z], [-X + 0.09, 0.1, -Z, X - 0.09, h, 0.17]);
  return done(apart(m, layerStep(size, level)), size);
}

/** A vent grille in the floor, a frame with slats in it. Walked over. `g.slats`. */
export function floorVentMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const { m, c, dark } = begin(seed, look);
  const [X, Z] = [w / 2, d / 2];
  const [bx, bz] = [0.16, 0.12];
  for (const s of [-1, 1]) {
    prism(m, 0, [[s * Z, 0], [s * Z, 0.02], [s * (Z - 0.05), h], [s * (Z - bz), h], [s * (Z - bz), 0]], -X + 0.03, X - 0.03, c.paint(1), { skip: [4] });
    prism(m, 2, [[s * X, 0], [s * X, 0.02], [s * (X - 0.05), h], [s * (X - bx), h], [s * (X - bx), 0]], -Z + bz, Z - bz, c.paint(1.03), { ends: false, skip: [4] });
  }
  { const [u, v] = [X - bx + 0.04, Z - bz + 0.04]; quadN(m, [-u, 0.01, -v], [u, 0.01, -v], [u, 0.01, v], [-u, 0.01, v], [0, 1, 0], scale3(dark, 0.6)); }
  if (level === 2) return done(apart(m, layerStep(size, level)), size);
  const n = level === 0 ? g.slats : Math.round(g.slats / 2);
  for (let k = 0; k < n; k++) { const x = -X + bx + ((k + 0.5) * (w - 2 * bx)) / n; const t = ((w - 2 * bx) / n) * 0.28; for (const s of [-1, 1]) quadN(m, [x - t, 0.022, -Z + bz], [x + t, h - 0.012, -Z + bz], [x + t, h - 0.012, Z - bz], [x - t, 0.022, Z - bz], [-s * 0.4, s, 0], c.iron(s > 0 ? 1.25 : 0.5)); }
  return done(apart(m, layerStep(size, level)), size);
}

/** Cables: `g.runs` [[radius, 'trim' | 'paint' | 'iron' | 'steel', [[x, y, z] …]] …] along smooth paths, `g.joints` ([run, share of its length]: a coupling there), `g.clamps` ([x, z, width, depth]: a plate across them on the floor), `g.tray` (the box they come out of, [y0, y1]). Nobody collides with them. */
export function cablesMesh(seed, size, g, look, level) {
  const { m, c, dark } = begin(seed, look);
  const smooth = (P, n) => {
    const out = [];
    for (let i = 0; i + 1 < P.length; i++) {
      const [a, b, e, f] = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]];
      for (let k = 0; k < n; k++) { const t = k / n; out.push([0, 1, 2].map((q) => 0.5 * (2 * b[q] + (e[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * e[q] - f[q]) * t * t + (3 * b[q] - a[q] - 3 * e[q] + f[q]) * t ** 3))); }
    }
    out.push(P[P.length - 1]);
    return out;
  };
  const paths = g.runs.map(([, , P]) => smooth(P, [g.fine ?? 4, 2, 1][level]));
  g.runs.forEach(([r, tone], i) => tube(m, paths[i], r, [6, 4, 3][level], c[tone](1), { caps: true }));
  if (level < 2) for (const [i, t] of g.joints ?? []) {
    const P = paths[i];
    const k = Math.min(P.length - 2, Math.max(1, Math.round(t * (P.length - 1))));
    const [a, b] = [P[k], P[k + 1]];
    const L = Math.hypot(...a.map((v, q) => b[q] - v)) || 1;
    const u = a.map((v, q) => (b[q] - v) / L);
    const R = g.runs[i][0] * 1.45;
    tube(m, [a.map((v, q) => v - u[q] * R * 1.6), a.map((v, q) => v + u[q] * R * 1.6)], R, level === 0 ? 8 : 5, c.iron(1.3), { caps: true });
  }
  for (const [x, z, bw, bd] of level < 2 ? g.clamps ?? [] : []) part(m, level, [x - bw / 2, 0, z - bd / 2], [x + bw / 2, size[1] * 0.92, z + bd / 2], c.iron(1.15), { b: 0.02, skip: ['ny'], solid: false });
  if (g.tray) {
    const [y0, y1] = g.tray;
    const [X, Z] = [size[0] / 2, size[2] / 2];
    const F = Z - 0.006;
    prism(m, 0, [[-Z, y0 + 0.2], [-Z + 0.06, y0], [F - 0.1, y0], [F, y0 + 0.14], [F, y0 + 0.5], [-Z + 0.12, y0 + 0.78], [-Z, y0 + 0.78]], -X, X, c.paint(1));
    box(m, [-X, y0 + 0.78, -Z], [X, y1, -Z + 0.12], c.paint(0.96), ['ny']);
    if (level < 2) { flat(m, -X + 0.2, y0 + 0.2, X - 0.2, y0 + 0.42, Z - 0.003, 1, dark); for (const x of [-1.35, -0.45, 0.45, 1.35]) flat(m, x - 0.03, y0 + 0.18, x + 0.03, y0 + 0.44, Z, 1, c.iron(1.2)); }
  }
  // (`back`: the side the tray is open to is the back, as the old piece has it.)
  if (g.back) turnRound(m);
  return Object.assign(done(apart(m, layerStep(size, level)), size), { boxes: undefined });
}

/** A round platform one step high: a plate with a trim ring, a dark well in its middle, a line of light round its rim. Collides as its round. */
export function platformMesh(seed, size, g, look, level) {
  const [w, h] = size;
  const { m, c, ink } = begin(seed, look);
  const R = w / 2;
  const seg = [32, 16, 8][level];
  const put = (rows, colour) => turned(m, 'y', [0, 0, 0], rows, seg, colour);
  put([[R, 0], [R, 0.05]], c.iron(1));
  { const n = seg; for (let k = 0; k < n; k++) { const at = (i, r, y) => { const a = (i / n) * Math.PI * 2; return [Math.sin(a) * r, y, Math.cos(a) * r]; }; const a = ((k + 0.5) / n) * Math.PI * 2; glow(m, [at(k, R, 0.05), at(k + 1, R, 0.05), at(k + 1, R, 0.075), at(k, R, 0.075)], [Math.sin(a), 0, Math.cos(a)], ink); } }
  put([[R, 0.075], [R - 0.03, 0.11], [2.62, 0.115], ...(level === 0 ? [[2.5, 0.115]] : [])], c.iron(1.1));
  put([[2.62, 0.115], [2.6, 0.13], [2.45, 0.13]], c.trim(1));
  put([[2.45, 0.13], [0.9, h - 0.004], [0.88, h]], c.paint(1));
  put([[0.88, h], [0.7, h]], c.trim(0.9));
  put([[0.7, h], [0, h - 0.01]], c.iron(1.1));
  // (Straight boxes laid across one another make its round, at most 18 cm past the drawn rim, twelve high: the bots' map finds no floor on turned ones.)
  for (const [r, y0, y1, n] of [[R * 1.06, 0, 0.12, 12], [2.68, 0.12, h, 6]]) for (let k = 0; k < n; k++) { const a = ((k + 0.5) / n) * (Math.PI / 2); const [x, z] = [Math.cos(a), Math.sin(a)].map((v) => Math.min(R, v * r)); m.boxes.push([-x, y0, -z, x, y1, z]); }
  if (level === 0) for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + 0.2; const [s, z] = [Math.sin(a), Math.cos(a)]; const at = (r, t) => [s * r + z * t, 0.13 + (h - 0.134) * (1 - (r - 0.9) / 1.55) + 0.003, z * r - s * t]; quadN(m, at(0.95, -0.012), at(0.95, 0.012), at(2.42, 0.012), at(2.42, -0.012), [0, 1, 0], c.iron(0.6)); }
  return done(apart(m, layerStep(size, level)), size);
}

/** A window in the floor: a heavy frame round dark panes one walks on (nothing is seen through them; the glints say glass). Collides as its block. */
export function floorWindowMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const { m, c, ink, glass } = begin(seed, look);
  const [X, Z] = [w / 2, d / 2];
  const e = 0.28;
  part(m, level, [-X + 0.12, 0, -Z + 0.12], [X - 0.12, h - 0.12, Z - 0.12], c.iron(1), { b: 0.03, skip: ['ny'] });
  for (const s of [-1, 1]) {
    part(m, level, s < 0 ? [-X, h - 0.12, -Z] : [X - e, h - 0.12, -Z], s < 0 ? [-X + e, h, Z] : [X, h, Z], c.paint(1), { b: 0.02 });
    part(m, level, s < 0 ? [-X + e, h - 0.12, -Z] : [-X + e, h - 0.12, Z - e], s < 0 ? [X - e, h, -Z + e] : [X - e, h, Z], c.paint(0.97), { b: 0.02, skip: ['nx', 'px'] });
  }
  const lay = (x0, z0, x1, z1, y, colour) => quadN(m, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, 1, 0], colour);
  lay(-X + e, -Z + e, X - e, Z - e, h - 0.02, mix3(glass, ink, 0.06));
  m.boxes.push([-X + e, h - 0.12, -Z + e, X - e, h - 0.018, Z - e]);
  if (level === 2) return done(apart(m, layerStep(size, level)), size);
  for (const z of [-0.6, 0.6]) part(m, level, [-X + e, h - 0.05, z - 0.04], [X - e, h - 0.004, z + 0.04], c.iron(1.1), { b: 0.012, skip: ['ny', 'nx', 'px'] });
  if (level === 0) for (const z of [-1.2, 0, 1.2]) for (const [a, t] of [[-0.7, 0.09], [-0.5, 0.03]]) quadN(m, [a, h - 0.017, z + 0.3], [a + t, h - 0.017, z + 0.3], [a + t + 0.5, h - 0.017, z - 0.35], [a + 0.5, h - 0.017, z - 0.35], [0, 1, 0], mix3(glass, ink, 0.4));
  return done(apart(m, layerStep(size, level)), size);
}

/**
 * A round window to hang on a wall: a broad ring with four clamps, a line of light in its bezel, a dark pane with a few pale points in it (painted: the
 * sky outside). One sees a wall's worth of dark, not through it. `look`: `glass` (the pane), `ink` (the light). Nobody collides with it.
 */
export function viewportMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const { m, c, ink, glass, r } = begin(seed, look);
  const [R, D, cy] = [w / 2, d / 2, h / 2];
  const seg = [28, 16, 10][level];
  const put = (rows, colour) => turned(m, 'z', [0, cy, 0], rows, seg, colour);
  const F = D - 0.012;
  if (level === 2) { put([[0, -D], [R, -D]], c.iron(0.8)); put([[R, -D], [R, F], [R - 0.25, F]], c.paint(1)); }
  else {
    put([[0, -D], [R - 0.08, -D]], c.iron(0.8));
    put([[R - 0.08, -D], [R, -D + 0.06], [R, F - 0.06], [R - 0.07, F], [R - 0.21, F]], c.paint(1));
    put([[R - 0.21, F], [R - 0.25, F - 0.03]], c.trim(1));
  }
  put([[R - 0.25, F - 0.03], [R - 0.34, F - 0.08]], c.iron(1));
  const at = (a, q, z) => [Math.cos(a) * q, cy + Math.sin(a) * q, z];
  const ring = Array.from({ length: seg }, (_, k) => (k / seg) * Math.PI * 2);
  sheet(m, ring.map((a) => at(a, R - 0.335, F - 0.076)), [0, 0, 1], mix3(glass, ink, 0.03));
  ring.forEach((a, k) => { const b = ((k + 1) / seg) * Math.PI * 2; const z = (q) => F - 0.03 - ((R - 0.25 - q) / 0.09) * 0.05 + 0.003; const [o, i] = [R - 0.275, R - 0.315]; glow(m, [at(a, i, z(i)), at(a, o, z(o)), at(b, o, z(o)), at(b, i, z(i))], [0, 0, 1], ink); });
  // (Its front is at +z, as the old one's: `done` turns it once more.)
  const end = () => { turnRound(m); return Object.assign(done(apart(m, layerStep(size, level)), size), { boxes: undefined }); };
  if (level === 2) return end();
  for (const x of [-1, 1]) for (const y of [-1, 1]) { const q = (R - 0.13) * Math.SQRT1_2; part(m, level, [x * q - 0.075, cy + y * q - 0.075, F - 0.03], [x * q + 0.075, cy + y * q + 0.075, D], c.iron(1.2), { b: 0.008, solid: false, skip: ['nz'] }); }
  const pale = mix3(ink, [1, 1, 1], 0.6);
  for (let k = 0; k < (level === 0 ? 16 : 7); k++) { const [a, q, e] = [r.range(0, Math.PI * 2), Math.sqrt(r.range(0.02, 0.9)) * (R - 0.42), r.range(0.006, 0.016)]; const [x, y] = [Math.cos(a) * q, cy + Math.sin(a) * q]; quadN(m, [x, y - e, F - 0.073], [x + e, y, F - 0.073], [x, y + e, F - 0.073], [x - e, y, F - 0.073], [0, 0, 1], scale3(pale, r.range(0.5, 0.95))); }
  return end();
}

/** A low stand to put a thing on show: two stepped plates, on them a flared dish with a ring of light in it. Collides as it is drawn. */
export function itemStandMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const { m, c, ink, dark } = begin(seed, look);
  const [X, Z] = [w / 2, d / 2];
  part(m, level, [-X, 0, -Z], [X, 0.11, Z], c.iron(1), { b: 0.035, skip: ['ny'] });
  part(m, level, [-X + 0.08, 0.1, -Z + 0.07], [X - 0.08, 0.2, Z - 0.07], c.paint(1), { b: 0.03, skip: ['ny'] });
  const seg = [18, 10, 6][level];
  const put = (rows, colour) => turned(m, 'y', [0, 0, 0], rows, seg, colour);
  if (level < 2) put([[0.15, 0.19], [0.16, 0.235]], c.trim(1));
  put(level < 2 ? [[0.16, 0.235], [0.235, 0.39], [0.25, h - 0.01], [0.24, h], [0.205, h]] : [[0.16, 0.2], [0.25, h], [0.205, h]], c.paint(1.04));
  put([[0.205, h], [0.185, h - 0.05], [0, h - 0.055]], scale3(dark, 0.8));
  for (let k = 0; k < seg; k++) { const [a, b] = [k, k + 1].map((i) => (i / seg) * Math.PI * 2); const at = (t, q) => [Math.sin(t) * q, h - 0.047, Math.cos(t) * q]; glow(m, [at(a, 0.165), at(b, 0.165), at(b, 0.125), at(a, 0.125)], [0, 1, 0], ink); }
  if (level < 2) for (const s of [-1, 1]) flat(m, -0.16, 0.128, 0.16, 0.165, s * (Z - 0.068), s, c.trim(1));
  round(m, 0.2, 0.2, 0.32);
  round(m, 0.25 / Math.cos(Math.PI / 8), 0.32, h);
  return done(apart(m, layerStep(size, level)), size);
}

/**
 * A globe of light over its stand: a foot, a stem, a dish with a ring of light, and over it a globe drawn in thin lines, five round it and eight from pole to
 * pole, with patches of land and one wide ring; one sees past it and shots go through it. `g`: `globe` [its middle's height, its radius], `ring` (the wide
 * ring's radius). `look`: `ink` (the lines), `land`. Collides as its stand.
 */
export function lightGlobeMesh(seed, size, g, look, level) {
  const { m, c, ink, dark, r } = begin(seed, look);
  const seg = [20, 12, 6][level];
  const put = (rows, colour) => turned(m, 'y', [0, 0, 0], rows, seg, colour);
  put([[0.55, 0], [0.55, 0.14], [0.49, 0.2], [0.2, 0.22]], c.iron(1.05));
  put([[0.17, 0.2], [0.17, 0.72], [0.3, 0.84], [0.62, 0.86], [0.69, 0.92], [0.69, 1.02], [0.64, 1.06], [0.54, 1.06]], c.paint(1));
  put([[0.54, 1.06], [0.5, 0.98], [0, 0.96]], scale3(dark, 0.8));
  round(m, 0.555 / Math.cos(Math.PI / 8), 0, 0.22);
  round(m, 0.2 / Math.cos(Math.PI / 8), 0.22, 0.76);
  round(m, 0.6895 / Math.cos(Math.PI / 8), 0.76, 1.07);
  const arc = (n, at, share) => { for (let k = 0; k < n; k++) { const [p, q] = [at(k / n), at((k + 1) / n)]; for (const s of [-1, 1]) glow(m, [p[0], q[0], q[1], p[1]], p[2].map((v) => v * s), ink, share); } };
  if (level < 2) { const n = seg; arc(n, (t) => { const a = t * Math.PI * 2; const [s, z] = [Math.sin(a), Math.cos(a)]; return [[s * 0.51, 0.996, z * 0.51], [s * 0.44, 0.976, z * 0.44], [0, 1, 0]]; }, 1); }
  const [cy, R] = g.globe;
  const on = (lat, lon, q = R) => [Math.cos(lat) * Math.sin(lon) * q, cy + Math.sin(lat) * q, Math.cos(lat) * Math.cos(lon) * q];
  const e = 0.012;
  const n = [18, 12, 8][level];
  for (const lat of level === 2 ? [0] : [-0.9, -0.45, 0, 0.45, 0.9]) arc(n, (t) => { const a = t * Math.PI * 2; return [on(lat - e / R / 1.6, a), on(lat + e / R / 1.6, a), on(lat, a, 1).map((v, i) => v - (i === 1 ? cy : 0))]; }, lat ? 0.55 : 0.9);
  const poles = level === 2 ? 2 : 4;
  for (let k = 0; k < poles; k++) { const lon = (k / poles) * Math.PI; arc(n, (t) => { const a = t * Math.PI * 2; const q = [Math.cos(a) * Math.sin(lon), Math.sin(a), Math.cos(a) * Math.cos(lon)]; const side = [Math.cos(lon) * e * 0.7, 0, -Math.sin(lon) * e * 0.7]; return [[0, 1, 2].map((i) => q[i] * R + side[i] + (i === 1 ? cy : 0)), [0, 1, 2].map((i) => q[i] * R - side[i] + (i === 1 ? cy : 0)), q]; }, 0.45); }
  // The wide ring, and the land: clusters of small six-sided patches.
  const G = g.ring;
  arc(n + 6, (t) => { const a = t * Math.PI * 2; const [x, z] = [Math.sin(a), Math.cos(a)]; const y = cy + x * G * 0.12; return [[x * G, y - 0.016, z * G], [x * G, y + 0.016, z * G], [x, 0, z]]; }, 0.9);
  const land = hex(look.land ?? '#7fe0b0');
  if (level < 2) for (let k = 0; k < (level === 0 ? 5 : 3); k++) {
    const [la, lo] = [r.range(-0.8, 0.9), (k / 5) * Math.PI * 2 + r.range(-0.3, 0.3)];
    for (let j = 0; j < (level === 0 ? 5 : 2); j++) {
      const [a, b, q] = [la + r.range(-0.28, 0.28), lo + r.range(-0.34, 0.34), r.range(0.07, 0.13)];
      const P = Array.from({ length: 6 }, (_, i) => { const t = (i / 6) * Math.PI * 2; return on(a + Math.sin(t) * q, b + (Math.cos(t) * q) / Math.max(0.4, Math.cos(a)), R - 0.014); });
      const nn = on(a, b, 1).map((v, i) => v - (i === 1 ? cy : 0));
      for (const s of [-1, 1]) lit(m, P, nn.map((v) => v * s), land, 0.7);
    }
  }
  return done(apart(m, layerStep(size, level)), size);
}
