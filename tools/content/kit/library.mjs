// Library pieces (docs/map-briefs/st_johns, step 8b: Lantern Hall as the owner described it): kit-prop families
// `roof` (a faceted spire with a flared eave, a ridge roof's bay on arch-braced trusses, a swept gable roof),
// `bookcase` (a bookcase press with its bench and reading ledge, a double-sided bookcase), `window` (leaded lights),
// `wall` (a parabolic stone arch), `lamp` (a hanging lantern), `library` (a globe on its stand, rugs) and `monument`
// (a bronze bird on a pedestal). All
// generated here from seeds: nothing downloaded, nothing drawn from a photograph, no writing, no real school's mark.
// Nothing glows, flickers or moves: a lantern's panes and a window's lights are plain vertex colour.
//
// Frames: a piece stands on y = 0 centred on its footprint. A roof's bay runs along z, its span across x; a spire is
// centred on its point. A wall piece's faces are ±z.
//
// Level 1 keeps the outline (courses in fewer bands, every other rafter, the truss's main members); level 2 is the
// planes alone.

import { rng } from '../env/rng.mjs';
import { norm } from '../env/mesh.mjs';
import { Mesh, bar, bare, box, clamp01, hex, lathe, mix3, quadN, scale3, triN } from './geom.mjs';
import { bronzePlate } from './plaques.mjs';

const TAU = Math.PI * 2;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** A convex polygon (points in space) facing `want`, as a fan. */
function poly(m, pts, want, colour) {
  for (let i = 1; i + 1 < pts.length; i++) triN(m, pts[0], pts[i], pts[i + 1], want, colour);
}

/** The part of a convex polygon where `f(p) >= 0` (f linear in p). */
function clip(pts, f) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const fa = f(a);
    const fb = f(b);
    if (fa >= 0) out.push(a);
    if (fa >= 0 !== fb >= 0) out.push(lerp(a, b, fa / (fa - fb)));
  }
  return out.length >= 3 ? out : [];
}

// ---------------------------------------------------------------- roofs' collision

/**
 * A roof's collision (owner, 2026-11-30: "not solid and i can go through it"): its slopes as steps of thin slabs a
 * little under the shingles, each from 0.3 m under the slope's lower edge to its upper edge, so a player who lands on
 * the roof stands on it (at most a step's rise over the shingles) and shots stop at it; the room under it keeps its
 * height. Every box stays inside the prop's bounds. `slope(a)`: the slope's height `a` m out from the middle (ridge)
 * or the axis (pyramid); from `a0` (the eave) in to the middle in steps of about `step` m.
 */
function slopeSteps(a0, slope, step = 0.55) {
  const n = Math.max(1, Math.ceil(a0 / step));
  const out = [];
  for (let i = 0; i < n; i++) {
    const ao = a0 - (a0 * i) / n;
    const ai = a0 - (a0 * (i + 1)) / n;
    out.push([ai, ao, Math.max(0, slope(ao) - 0.3), slope(ai)]);
  }
  return out;
}
/** A ridge roof's: each slope's steps run the bay's length (z), the eave's flare as one slab. */
function ridgeBoxes(X, Z, kx, ky, yTop, s0, oh) {
  const boxes = [];
  // (The eave's overhang, outside the walls, is drawn only: the steps stop at the walls' outer face.)
  X = X - oh - 0.01;
  Z = Z - 0.01;
  const slope = (a) => ky + (yTop - ky) * (1 - a / kx);
  for (const [ai, ao, y0, y1] of slopeSteps(kx, slope)) for (const sg of [-1, 1]) boxes.push(sg > 0 ? [ai, y0, -Z, ao, y1, Z] : [-ao, y0, -Z, -ai, y1, Z]);
  for (const sg of [-1, 1]) boxes.push(sg > 0 ? [kx, Math.max(0, s0 - 0.1), -Z, X, ky, Z] : [-X, Math.max(0, s0 - 0.1), -Z, -kx, ky, Z]);
  return boxes.map((b) => b.map((v) => Math.round(v * 1000) / 1000));
}
/** A pyramid's (spire or, `back`, a hip end's −z half about z = zc): square rings of four slabs, the eave's flare one ring. */
function pyramidBoxes(A, fin, fup, top, W, zc = 0, back = false, oh = 0.7) {
  const kx = A - fin;
  // (The eave's overhang, outside the walls, is drawn only: the eave's ring stops at the walls' outer face.)
  const E = Math.max(kx, W - oh - 0.01);
  const slope = (a) => fup + (top - fup) * (1 - a / kx);
  const rings = [...slopeSteps(kx, slope).map(([ai, ao, y0, y1]) => [ai, ao, y0, y1]), [kx, E, 0, fup]];
  const boxes = [];
  for (const [ai, ao, y0, y1] of rings) {
    if (!back) {
      boxes.push([-ao, y0, zc + ai, ao, y1, zc + ao], [-ao, y0, zc - ao, ao, y1, zc - ai]);
      boxes.push([ai, y0, zc - ai, ao, y1, zc + ai], [-ao, y0, zc - ai, -ai, y1, zc + ai]);
    } else {
      boxes.push([-ao, y0, zc - ao, ao, y1, zc - ai]);
      boxes.push([ai, y0, zc - ai, ao, y1, zc - 0.01], [-ao, y0, zc - ai, -ai, y1, zc - 0.01]);
    }
  }
  // The point's own slab where the rings close.
  boxes.push([-0.3, Math.max(0, top - 0.6), zc - 0.3, 0.3, top, back ? zc - 0.01 : zc + 0.3]);
  // (The innermost ring's side boxes have no depth where the ring closes: the front and back boxes cover it.)
  return boxes.map((b) => b.map((v) => Math.round(v * 1000) / 1000)).filter((b) => b[3] > b[0] && b[4] > b[1] && b[5] > b[2]);
}

// ---------------------------------------------------------------- the faceted spire

/**
 * What of a spire's face (on side `s`) stands over the ridge roof running in under it (`under`: { rise, half }), 2 cm into that roof. The
 * ridge roof's line goes from its ridge to the flare's top and from there down to the eave. (Cut along one line from ridge to eave, a wedge
 * 8 cm high stood open beside the flare: one saw the panels inside.)
 */
function overRidge(face, s, under, [fin, fup]) {
  const K = under.half - fin;
  const line = (x) => (x < K ? fup + (under.rise - fup) * (1 - x / K) : (fup * (under.half - x)) / fin) - 0.02;
  return [clip(face, (p) => K - s * p[0]), clip(face, (p) => s * p[0] - K)]
    .map((part) => (part.length ? clip(part, (p) => p[1] - line(s * p[0])) : []))
    .filter((part) => part.length);
}

/**
 * A faceted spire: a steep pyramid of `sides` flat faces (default 8) over a many-sided tower or a hall's faceted end,
 * shingled in courses, its eave flared out (`flare`: [how far in the steep slope starts, how far up]) and a small
 * metal cap on the point (`cap`, m). It fills its bounds: a flat of the eave on each of ±x and ±z (w = d, across the
 * flats), the point at the top. Its underside is drawn too (pale panels between dark rafters), so a room open to the
 * roof sees up into it. `under` ({ rise, half }): a ridge roof running off towards −z under it (its ridge on x = 0,
 * `rise` over the spire's foot, its eaves `half` either side): the spire's faces are cut away where they would hang
 * inside that roof, so the two roofs are one space inside. `look`: `roof` (the shingles), `trim` (the cap), `panel`
 * and `rafter` (the underside), `jitter`, `grime`. Collides as steps of thin slabs under its faces (pyramidBoxes).
 */
export function facetRoofMesh(seed, size, g, look, level) {
  const [w, h] = size;
  // (The hips' rolls and the courses' lips stand a little outside the planes.)
  const A = w / 2 - 0.09;
  const sides = g.sides ?? 8;
  const half = Math.PI / sides;
  const [fin, fup] = g.flare ?? [1.0, 0.7];
  const cap = g.cap ?? 0.5;
  const top = h - cap;
  const roof = hex(look.roof ?? '#6b4638');
  const trim = hex(look.trim ?? '#b0795a');
  const panel = hex(look.panel ?? '#d8d0bc');
  const rafter = hex(look.rafter ?? '#3a2a1e');
  const r = rng(seed);
  const m = new Mesh();
  const courses = level === 0 ? 10 : level === 1 ? 5 : 1;
  const tones = Array.from({ length: courses + 1 }, () => 1 + r.range(-1, 1) * (look.jitter ?? 0.07));
  const grime = look.grime ?? 0.25;
  const under = g.under;
  /** A point on facet `k`: `apo` out from the axis along the facet's normal, `u` (−1..1) across it. */
  const at = (k, apo, y, u) => {
    const a = k * 2 * half;
    const t = apo * Math.tan(half) * u;
    return [Math.cos(a) * apo - Math.sin(a) * t, y, Math.sin(a) * apo + Math.cos(a) * t];
  };
  /** One polygon of the roof, cut where it would hang inside the ridge roof behind (−z). */
  const emit = (pts, want, colour) => {
    if (!under) return poly(m, pts, want, colour);
    const front = clip(pts, (p) => p[2]);
    if (front.length) poly(m, front, want, colour);
    const back = clip(pts, (p) => -p[2]);
    if (!back.length) return;
    for (const s of [-1, 1]) {
      const side = clip(back, (p) => s * p[0]);
      if (!side.length) continue;
      for (const over of overRidge(side, s, under, [fin, fup])) poly(m, over, want, colour);
    }
  };
  // The steep slope's apothem at height y (from the flare's top to the point).
  const kick = A - fin;
  const apoAt = (y) => 0.1 + (kick - 0.1) * (1 - (y - fup) / (top - fup));
  for (let k = 0; k < sides; k++) {
    const a = k * 2 * half;
    const out = [Math.cos(a), 0.6, Math.sin(a)];
    const inn = [-Math.cos(a), -0.6, -Math.sin(a)];
    // The flared eave, then the courses.
    emit([at(k, A, 0, -1), at(k, A, 0, 1), at(k, kick, fup, 1), at(k, kick, fup, -1)], out, scale3(roof, tones[0] * 0.82));
    for (let c = 0; c < courses; c++) {
      const y0 = fup + ((top - fup) * c) / courses;
      const y1 = fup + ((top - fup) * (c + 1)) / courses;
      // (No step between courses: a gap there would show the room's panels through the roof. The lower edge of each is shaded.)
      const lip = 0;
      const tone = tones[c + 1] * (1 - grime * 0.3 * (1 - y0 / h));
      emit([at(k, apoAt(y0) + lip, y0, -1), at(k, apoAt(y0) + lip, y0, 1), at(k, apoAt(y1), y1, 1), at(k, apoAt(y1), y1, -1)], out, (p) => scale3(roof, tone * (p[1] < y0 + 0.01 ? 0.86 : 1)));
    }
    // The eave's soffit.
    emit([at(k, A, 0.002, -1), at(k, A, 0.002, 1), at(k, kick - 0.2, 0.002, 1), at(k, kick - 0.2, 0.002, -1)], [0, -1, 0], scale3(roof, 0.35));
    // The underside: a pale panel, and rafters running up it.
    const d = 0.12;
    emit([at(k, kick - d, fup, -1), at(k, kick - d, fup, 1), at(k, apoAt(top) , top - d, 1), at(k, apoAt(top), top - d, -1)], inn, panel);
    // (Between the wall's top and the panel's foot, behind the flared eave: a plate, so no sky shows from inside.)
    emit([at(k, kick - 0.2, 0.002, -1), at(k, kick - 0.2, 0.002, 1), at(k, kick - d, fup, 1), at(k, kick - d, fup, -1)], inn, scale3(rafter, 1.1));
    if (level < 2) {
      const yr = fup + (top - fup) * 0.86;
      for (const u of level === 0 ? [-0.6, -0.2, 0.2, 0.6, 0.97] : [0, 0.97]) {
        const dw = (apo) => 0.07 / (apo * Math.tan(half));
        const a0 = kick - d - 0.05;
        const a1 = apoAt(yr) - d - 0.05;
        // (Rafters lean to the point: each keeps its place across the facet.)
        emit([at(k, a0, fup, u - dw(a0)), at(k, a0, fup, u + dw(a0)), at(k, a1, yr - d, u + dw(a1)), at(k, a1, yr - d, u - dw(a1))], inn, rafter);
      }
    }
    // A roll along each hip.
    if (level === 0) {
      const p = at(k, A - 0.02, 0.09, 1);
      const mid = at(k, kick + 0.01, fup + 0.03, 1);
      const q = at(k, apoAt(top) + 0.02, top, 1);
      if (!under || p[2] >= -0.01) {
        bar(m, p, mid, 0.12, scale3(roof, 0.7));
        bar(m, mid, q, 0.12, scale3(roof, 0.7));
      }
    }
  }
  // Where a ridge roof runs in (the plane z = 0): the hollow behind each side's flared eave is closed, both ways, so
  // no sky shows through it from the hall or from under the spire.
  if (under) for (const s of [-1, 1]) for (const dir of [-1, 1]) {
    const z = dir * 0.004;
    poly(m, [[s * (kick - 0.45), 0.002, z], [s * A, 0.002, z], [s * kick, fup, z], [s * (kick - 0.45), fup + 0.3, z]], [0, 0, dir], scale3(rafter, 1.1));
  }
  // The cap.
  lathe(m, [[0.26, top - 0.12], [0.2, top + cap * 0.35], [0.07, top + cap * 0.6], [0.02, h]], level === 0 ? 8 : 4, () => trim);
  if (level === 0) m.boxes = pyramidBoxes(A, fin, fup, top, w / 2);
  return m;
}

// ---------------------------------------------------------------- a ridge roof's bay

/**
 * One bay of a ridge roof (a hall's, a wing's): two shingled slopes from eave to ridge along the bay's length (z),
 * `rise` high over the eave, the eave `spring` m over the prop's foot and flared (`flare`: [in, up]; a swept eave is a
 * long flare), the eave's edge `overhang` m outside the wall's outer face. Underneath (a room open to the roof sees
 * it): pale panels, `rafters` rafters a slope, two purlins a slope and a ridge beam; with `trusses` (their places
 * along z) an arch-braced truss at each: wall posts on stone corbels (`post` m down the wall from the eave), principal
 * rafters, a collar, curved braces springing from the posts' feet to the collar, a king post. `gable`: 'back' (−z),
 * 'front' (+z) or 'both' closes that end with a wall under the slopes, 0.5 m thick as the wall under it (`timber`: studs and
 * braces drawn on its outer face: half-timbering). `look`: `roof`, `panel`, `rafter`, `timber` (the trusses),
 * `stone` (the corbels), `gable` and `gableIn` (the end wall's two faces), `stud`. Collides as steps of thin slabs under its slopes (ridgeBoxes).
 */
export function ridgeRoofMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const X = w / 2;
  const Z = d / 2;
  const s0 = g.spring ?? 0;
  const rise = Math.min(g.rise ?? h - s0 - 0.15, h - s0 - 0.1);
  const [fin, fup] = g.flare ?? [0.9, 0.5];
  const oh = g.overhang ?? 0.6;
  const roof = hex(look.roof ?? '#6b4638');
  const panel = hex(look.panel ?? '#d8d0bc');
  const rafterC = hex(look.rafter ?? '#3a2a1e');
  const timber = hex(look.timber ?? '#3e2c1f');
  const stone = hex(look.stone ?? '#c9c2b0');
  const r = rng(seed);
  const m = new Mesh();
  const courses = level === 0 ? 9 : level === 1 ? 4 : 1;
  const tones = Array.from({ length: courses + 1 }, () => 1 + r.range(-1, 1) * (look.jitter ?? 0.07));
  const yTop = s0 + rise;
  const kx = X - fin;
  const ky = s0 + fup;
  // The main slope: from (kx, ky) to the ridge (0, yTop). `along(t)` is a point t of the way up it.
  const along = (s, t, drop = 0) => [s * kx * (1 - t), ky + (yTop - ky) * t - drop];
  const L = Math.hypot(kx, yTop - ky);
  const nIn = (s) => [(-s * (yTop - ky)) / L, -kx / L, 0];
  for (const s of [-1, 1]) {
    const out = [s * 0.5, 1, 0];
    quadN(m, [s * X, s0, -Z], [s * X, s0, Z], [s * kx, ky, Z], [s * kx, ky, -Z], out, scale3(roof, tones[0] * 0.82));
    for (let c = 0; c < courses; c++) {
      const [x0, y0] = along(s, c / courses);
      const [x1, y1] = along(s, (c + 1) / courses);
      // (No step between courses: a gap there would show the room's panels through the roof. The lower edge of each is shaded.)
      const lip = 0;
      const tone = tones[c + 1];
      quadN(m, [x0, y0 + lip, -Z], [x0, y0 + lip, Z], [x1, y1, Z], [x1, y1, -Z], out, (p) => scale3(roof, tone * (p[1] < y0 + lip + 0.01 ? 0.86 : 1)));
    }
    // Each end of the slope closed 4 cm down: a hip end or a spire beside it lies up to 2 cm lower near the eave, and one looked in under the edge.
    // (A gable's end has its verge; a roof that springs from its own foot, the swept gable, has nothing under it to close.)
    for (const e of s0 >= 0.04 ? [-1, 1] : []) {
      if (g.gable === 'both' || g.gable === (e < 0 ? 'back' : 'front')) continue;
      quadN(m, [s * X, s0 - 0.04, e * Z], [s * kx, ky - 0.04, e * Z], [s * kx, ky, e * Z], [s * X, s0, e * Z], [0, 0, e], scale3(roof, tones[0] * 0.82));
      quadN(m, [s * kx, ky - 0.04, e * Z], [0, yTop - 0.04, e * Z], [0, yTop, e * Z], [s * kx, ky, e * Z], [0, 0, e], scale3(roof, tones[1] * 0.86));
    }
    // The soffit under the eave, the panel under the slope.
    quadN(m, [s * X, s0 + 0.002, -Z], [s * X, s0 + 0.002, Z], [s * (X - oh - 0.05), s0 + 0.002, Z], [s * (X - oh - 0.05), s0 + 0.002, -Z], [0, -1, 0], scale3(roof, 0.35));
    const wi = X - oh - 0.5;
    // The panel from the wall's inner face up to the ridge, a little under the shingles.
    const tw = Math.max(0, 1 - wi / kx);
    const [px0, py0] = along(s, tw, 0.12);
    const [px1, py1] = along(s, 1, 0.12);
    quadN(m, [px0, py0, -Z], [px0, py0, Z], [px1, py1, Z], [px1, py1, -Z], nIn(s), panel);
    // (Between the wall's top and the panel's foot: the wall plate.)
    quadN(m, [s * wi, Math.max(0, s0 - 0.05), -Z], [s * wi, Math.max(0, s0 - 0.05), Z], [px0, py0, Z], [px0, py0, -Z], [-s, 0, 0], scale3(timber, 0.9));
    // (Under the plate's foot, from it out to the soffit: the plate's underside. The soffit stops at the wall's outer
    // face and the plate stands at the inner face of a 0.5 m wall, so over a thinner wall (the Gable Annex's 0.3 m)
    // the hollow behind the flared eave was open from below: from the room, sky showed along both wall tops through
    // the shingles' backs (owner, 2026-11-24, St. Jasper's). Closed at any wall thickness.)
    quadN(m, [s * wi, s0 + 0.002, -Z], [s * wi, s0 + 0.002, Z], [s * (X - oh - 0.05), s0 + 0.002, Z], [s * (X - oh - 0.05), s0 + 0.002, -Z], [0, -1, 0], scale3(timber, 0.8));
    if (level < 2) {
      const n = Math.max(2, Math.round((g.rafters ?? 12) / (level === 0 ? 1 : 2)));
      const [rx0, ry0] = along(s, tw, 0.17);
      const [rx1, ry1] = along(s, 1, 0.17);
      for (let i = 0; i < n; i++) {
        const z = -Z + (d * (i + 0.5)) / n;
        quadN(m, [rx0, ry0, z - 0.06], [rx0, ry0, z + 0.06], [rx1, ry1, z + 0.06], [rx1, ry1, z - 0.06], nIn(s), rafterC);
      }
      if (level === 0) for (const t of [0.36, 0.7]) {
        const [x, y] = along(s, tw + (1 - tw) * t, 0.3);
        bar(m, [x, y, -Z], [x, y, Z], 0.2, timber, { up: nIn(s).map((v) => -v) });
      }
    }
  }
  // The ridge: a roll outside, a beam inside.
  if (level < 2) {
    bar(m, [0, yTop + 0.02, -Z], [0, yTop + 0.02, Z], 0.16, scale3(roof, 0.7));
    bar(m, [0, yTop - 0.42, -Z], [0, yTop - 0.42, Z], 0.24, timber);
  }
  const wi = X - oh - 0.5;
  // Arch-braced trusses.
  for (const zt of level < 2 ? g.trusses ?? [] : []) {
    const t = 0.28;
    const post = g.post ?? 1.5;
    const xp = wi - t / 2;
    const yc = s0 + rise * (g.collar ?? 0.56);
    const tw = Math.max(0, 1 - xp / kx);
    for (const s of [-1, 1]) {
      // Post and corbel.
      box(m, [s * xp - t / 2, s0 - post, zt - t / 2], [s * xp + t / 2, s0 + 0.15, zt + t / 2], timber, ['py']);
      box(m, [s > 0 ? xp - 0.1 : -xp - 0.34, s0 - post - 0.3, zt - 0.2], [s > 0 ? xp + 0.34 : -xp + 0.1, s0 - post, zt + 0.2], stone, []);
      // The principal rafter.
      const [ax, ay] = along(s, tw, 0.36);
      const [bx, by] = along(s, 1, 0.36);
      bar(m, [ax, ay, zt], [bx, by, zt], t, timber);
      // The brace: a quarter of an ellipse from the post's foot to under the collar's middle.
      const n = level === 0 ? 8 : 4;
      const y0 = s0 - post + 0.1;
      const pt = (i) => {
        const a = ((i / n) * Math.PI) / 2;
        return [s * (xp - t) * Math.cos(a), y0 + (yc - 0.2 - y0) * Math.sin(a), zt];
      };
      for (let i = 0; i < n; i++) bar(m, pt(i), pt(i + 1), t * 0.8, timber);
    }
    // Collar and king post.
    const tc = (yc - ky) / (yTop - ky);
    const xc = kx * (1 - tc) - 0.2;
    bar(m, [-xc, yc, zt], [xc, yc, zt], t, timber);
    bar(m, [0, yc, zt], [0, yTop - 0.4, zt], t * 0.8, timber);
  }
  // A gable wall.
  for (const dir of g.gable === 'both' ? [-1, 1] : g.gable === 'back' ? [-1] : g.gable === 'front' ? [1] : []) {
    const zo = dir * (Z - 0.03);
    const zi = dir * (Z - 0.5);
    const outer = hex(look.gable ?? '#5a3d32');
    const inner = hex(look.gableIn ?? '#d8d0bc');
    const xg = X - oh;
    const yg = (x) => (Math.abs(x) >= kx ? s0 + (fup * (X - Math.abs(x))) / fin : ky + (yTop - ky) * (1 - Math.abs(x) / kx)) - 0.06;
    const shape = [[-xg, Math.max(0, s0 - 0.02)], [xg, Math.max(0, s0 - 0.02)], [xg, yg(xg)], [kx, yg(kx)], [0, yg(0)], [-kx, yg(kx)], [-xg, yg(xg)]];
    poly(m, shape.map(([x, y]) => [x, y, zo]), [0, 0, dir], outer);
    poly(m, shape.map(([x, y]) => [x * ((xg - 0.5) / xg), y, zi]), [0, 0, -dir], inner);
    // (Its foot, between the two faces: over a wall thinner than the gable (the Gable Annex's 0.3 m front wall), the
    // gap between the gable's inner face and the wall's showed the outer face's back, so sky, along the wall's top.)
    const yf = Math.max(0, s0 - 0.02);
    quadN(m, [-xg, yf, zi], [xg, yf, zi], [xg, yf, zo], [-xg, yf, zo], [0, -1, 0], scale3(inner, 0.7));
    // The verge (owner, 2026-11-23, St. Jasper's Lantern Hall: "the roofline edges look strange; you can almost see
    // through them"). The slopes are a skin: the shingles, the panel 0.12 m under them and the soffit, with nothing
    // closing their ends, and the gable wall stops 6 cm under the shingles; along a gable that left a slit open from
    // the eave to the ridge, through which the room's panels and the sky showed against the roof's edge. A barge board
    // runs up each slope at the gable's face and closes it: 3 cm over the shingles, down past the gable wall's top
    // (never below the eave's soffit), its face the roof's end.
    verge(m, dir, Z, X, s0, kx, ky, yTop, scale3(roof, 0.62), level, 0.45, oh);
    if (g.timber && level < 2) {
      const stud = hex(look.stud ?? '#3a2a1e');
      const zs = zo + dir * 0.012;
      const strip = (p, q, wd) => {
        const dx = q[0] - p[0];
        const dy = q[1] - p[1];
        const l = Math.hypot(dx, dy) || 1;
        const nx = (-dy / l) * (wd / 2);
        const ny = (dx / l) * (wd / 2);
        quadN(m, [p[0] - nx, p[1] - ny, zs], [p[0] + nx, p[1] + ny, zs], [q[0] + nx, q[1] + ny, zs], [q[0] - nx, q[1] - ny, zs], [0, 0, dir], stud);
      };
      const yb = s0 + 0.08;
      const ym = s0 + rise * 0.45;
      strip([-xg, yb], [xg, yb], 0.16);
      strip([-kx * 0.52, ym], [kx * 0.52, ym], 0.14);
      for (const x of [-0.55, -0.2, 0.2, 0.55]) strip([x * xg, yb], [x * xg, Math.min(yg(x * xg), x * x < 0.1 ? ym : yg(x * xg))], 0.14);
      strip([0, ym], [0, yg(0) - 0.05], 0.14);
      for (const s of [-1, 1]) strip([s * xg * 0.2, ym], [s * xg * 0.55, yb + 0.1], 0.12);
      // The verge boards along the slopes.
      for (const s of [-1, 1]) strip([s * kx, yg(kx) + 0.02], [0, yg(0) + 0.02], 0.2);
    }
  }
  if (level === 0) m.boxes = ridgeBoxes(X, Z, kx, ky, yTop, s0, oh);
  return m;
}

/**
 * A barge board along both slopes of a ridge roof's end (`dir`: −1 the −z end, 1 the +z end; the roof's end at z =
 * dir·Z): the roof's outline (eave tip (±X, s0), the flare's top (±kx, ky), the ridge (0, yTop)) as a board from 3 cm
 * over it to `depth` under it (not below the soffit at the tip), 8 cm thick inside the end: its outer and inner faces,
 * its top and its underside (the far look: the outer face). Closes the slopes' skin where they end over a gable.
 */
function verge(m, dir, Z, X, s0, kx, ky, yTop, colour, level, depth = 0.45, oh = 0.6) {
  const zo = dir * Z;
  const zi = dir * (Z - 0.08);
  for (const s of [-1, 1]) {
    const line = [[s * X, s0], [s * kx, ky], [0, yTop]];
    const top = line.map(([x, y]) => [x, y + 0.03]);
    const bot = line.map(([x, y]) => [x, Math.max(0, s0 - 0.08, y - depth)]);
    for (let i = 0; i < 2; i++) {
      quadN(m, [top[i][0], top[i][1], zo], [top[i + 1][0], top[i + 1][1], zo], [bot[i + 1][0], bot[i + 1][1], zo], [bot[i][0], bot[i][1], zo], [0, 0, dir], colour);
      // (The far look keeps the outer face alone.)
      if (level === 2) continue;
      quadN(m, [top[i][0], top[i][1], zi], [top[i + 1][0], top[i + 1][1], zi], [bot[i + 1][0], bot[i + 1][1], zi], [bot[i][0], bot[i][1], zi], [0, 0, -dir], scale3(colour, 0.8));
      // Its top (facing up and out of the slope) and its underside (facing down and in).
      quadN(m, [top[i][0], top[i][1], zi], [top[i + 1][0], top[i + 1][1], zi], [top[i + 1][0], top[i + 1][1], zo], [top[i][0], top[i][1], zo], [s * 0.5, 1, 0], scale3(colour, 1.1));
      quadN(m, [bot[i][0], bot[i][1], zi], [bot[i + 1][0], bot[i + 1][1], zi], [bot[i + 1][0], bot[i + 1][1], zo], [bot[i][0], bot[i][1], zo], [-s * 0.5, -1, 0], scale3(colour, 0.7));
    }
    // Under the flared eave, outside the wall: the end of the hollow between the flare and the soffit.
    triN(m, [s * X, s0, zo], [s * (X - oh - 0.05), s0, zo], [s * kx, ky, zo], [0, 0, dir], colour);
    // The end at the eave's tip.
    if (level < 2) quadN(m, [top[0][0], top[0][1], zi], [top[0][0], top[0][1], zo], [bot[0][0], bot[0][1], zo], [bot[0][0], bot[0][1], zi], [s, 0, 0], scale3(colour, 0.9));
  }
}

// ---------------------------------------------------------------- a rounded roof (spire or hip end)

/**
 * A roof over a plan with rounded corners: a steep pyramid whose faces are a square's with its corners rounded
 * (`corner` m of radius at the eave's edge; each course's outline is the eave's drawn smaller towards the point, so
 * a corner is a cone between two flat faces), shingled in courses, a flared eave (`flare`: [in, up]) and (`cap`, m) a
 * small metal cap on the point. The eave's edge fills the bounds across x; its foot (y = 0) goes on the walls' top.
 * `half`: 'back' draws only the −z half of a pyramid whose middle is the bounds' +z face and whose eave runs `d` m out
 * on −z (a hall's hipped end: its point is a ridge's end at the +z face, the slopes there those of a Ridge Roof Bay of
 * the same span, rise and flare, so the two meet in one line). `under` ({ rise, half }): as the Faceted Spire's, the
 * faces cut away where they would hang inside a ridge roof running off towards −z. Drawn inside too (pale panels,
 * dark rafters). `look`: `roof`, `trim`, `panel`, `rafter`, `jitter`, `grime`. Collides as steps of thin slabs under its faces (pyramidBoxes).
 */
export function roundRoofMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const half = g.half === 'back';
  // (The eave's edge stands 2 cm inside the bounds.)
  const A = w / 2 - 0.02;
  // Where the pyramid's middle is in the prop's frame: its centre, or (a hip end) the +z face.
  const zc = half ? d / 2 : 0;
  const R = Math.min(A, g.corner ?? 4.7);
  const [fin, fup] = g.flare ?? [1.3, 0.75];
  const cap = g.cap ?? 0;
  const top = h - cap;
  const roof = hex(look.roof ?? '#6b4638');
  const trim = hex(look.trim ?? '#b0795a');
  const panel = hex(look.panel ?? '#d8d0bc');
  const rafter = hex(look.rafter ?? '#3a2a1e');
  const r = rng(seed);
  const m = new Mesh();
  const courses = level === 0 ? 10 : level === 1 ? 5 : 1;
  const arcN = level === 0 ? 4 : level === 1 ? 3 : 2;
  const tones = Array.from({ length: courses + 1 }, () => 1 + r.range(-1, 1) * (look.jitter ?? 0.07));
  const grime = look.grime ?? 0.25;
  const under = g.under;
  // The outline at half-size `a` (its corner radius in proportion), as [x, z, outward normal x, z] round the plan.
  const ring = (a) => {
    const k = a / A;
    const rc = R * k;
    const c = a - rc;
    const pts = [];
    for (const [q, sx, sz] of [[0, 1, 1], [1, -1, 1], [2, -1, -1], [3, 1, -1]]) {
      for (let i = 0; i <= arcN; i++) {
        const t = ((q + i / arcN) * Math.PI) / 2;
        pts.push([sx * c + rc * Math.cos(t), sz * c + rc * Math.sin(t)]);
      }
    }
    return pts;
  };
  const at = (p, y) => [p[0], y, p[1] + zc];
  /** One polygon of the roof: kept to the −z half for a hip end, cut where it would hang inside a ridge roof behind. */
  const emit = (pts, want, colour) => {
    let ps = pts;
    if (half) {
      ps = clip(ps, (p) => zc - p[2]);
      if (!ps.length) return;
    }
    if (!under) return poly(m, ps, want, colour);
    const front = clip(ps, (p) => p[2]);
    if (front.length) poly(m, front, want, colour);
    const back = clip(ps, (p) => -p[2]);
    if (!back.length) return;
    for (const s of [-1, 1]) {
      const side = clip(back, (p) => s * p[0]);
      if (!side.length) continue;
      for (const over of overRidge(side, s, under, [fin, fup])) poly(m, over, want, colour);
    }
  };
  const kick = A - fin;
  const tip = Math.max(0.1, R * 0.02);
  const apoAt = (y) => tip + (kick - tip) * (1 - (y - fup) / (top - fup));
  const ringAt = (a, y) => ring(a).map((p) => at(p, y));
  const n = ring(A).length;
  const rows = [[A, 0], [kick, fup]];
  for (let c = 1; c <= courses; c++) {
    const y = fup + ((top - fup) * c) / courses;
    rows.push([apoAt(y), y]);
  }
  const R0 = ring(1);
  for (let j = 0; j < n; j++) {
    const j2 = (j + 1) % n;
    // The segment's outward direction (between its two points' normals).
    const nx = R0[j][0] + R0[j2][0];
    const nz = R0[j][1] + R0[j2][1];
    const out = [nx, Math.hypot(nx, nz) * 0.6, nz];
    const inn = out.map((v) => -v);
    for (let i = 0; i + 1 < rows.length; i++) {
      const [a0, y0] = rows[i];
      const [a1, y1] = rows[i + 1];
      const p0 = ring(a0);
      const p1 = ring(a1);
      const tone = i === 0 ? tones[0] * 0.82 : tones[i] * (1 - grime * 0.3 * (1 - y0 / h));
      // (No step between courses: a gap there would show the room's panels through the roof. The lower edge of each is shaded.)
      emit([at(p0[j], y0), at(p0[j2], y0), at(p1[j2], y1), at(p1[j], y1)], out, (p) => scale3(roof, tone * (i > 0 && p[1] < y0 + 0.01 ? 0.86 : 1)));
    }
    // The eave's soffit, the plate behind the flare and the underside's panel (pale, seen from the room).
    const pa = ring(A);
    const pk = ring(kick - 0.2);
    const di = 0.12;
    const pp = ring(kick - di);
    const pt = ring(apoAt(top) * 0.5);
    emit([at(pa[j], 0.002), at(pa[j2], 0.002), at(pk[j2], 0.002), at(pk[j], 0.002)], [0, -1, 0], scale3(roof, 0.35));
    emit([at(pk[j], 0.002), at(pk[j2], 0.002), at(pp[j2], fup), at(pp[j], fup)], inn, scale3(rafter, 1.1));
    emit([at(pp[j], fup), at(pp[j2], fup), at(pt[j2], top - di), at(pt[j], top - di)], inn, panel);
  }
  // Rafters on the straight faces (the corners are a cone: a rafter at each of their ends), running up to the point.
  if (level < 2) {
    const yr = fup + (top - fup) * 0.86;
    const a0 = kick - 0.17;
    const a1 = apoAt(yr) - 0.17;
    const c0 = a0 - R * (a0 / A);
    const c1 = a1 - R * (a1 / A);
    const us = level === 0 ? [-1, -0.5, 0, 0.5, 1] : [-1, 0, 1];
    for (const [ux, uz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      for (const u of us) {
        // A point on the face at apothem a, `u` of the way along its flat part.
        const p = (a, c) => [ux * a - uz * u * c, uz * a + ux * u * c];
        const q0 = p(a0, c0);
        const q1 = p(a1, c1);
        const sx = -uz * 0.07;
        const sz = ux * 0.07;
        emit([at([q0[0] - sx, q0[1] - sz], fup), at([q0[0] + sx, q0[1] + sz], fup), at([q1[0] + sx, q1[1] + sz], yr - 0.12), at([q1[0] - sx, q1[1] - sz], yr - 0.12)], [-ux, -0.6, -uz], rafter);
      }
    }
  }
  // Where a ridge roof runs in (the plane z = 0 of the pyramid): the hollow behind each side's flared eave closed both ways.
  if (under || half) for (const s of [-1, 1]) for (const dir of half ? [1] : [-1, 1]) {
    // (A hip end's, 4 mm inside its +z face, facing the bay it meets.)
    const z = half ? zc - 0.004 : zc + dir * 0.004;
    const board = [[s * (kick - 0.45), 0.002, z], [s * A, 0.002, z], [s * kick, fup, z], [s * (kick - 0.45), fup + 0.3, z]];
    // (A hip end's board stops under the step's face below, which lies in the same plane.)
    const low = (p) => fup - 0.08 + ((top - fup) * (kick - s * p[0])) / (kick - tip) - p[1];
    const parts = half ? [clip(board, (p) => s * p[0] - kick), clip(clip(board, (p) => kick - s * p[0]), low)] : [board];
    for (const part of parts) if (part.length) poly(m, part, [0, 0, half ? 1 : dir], scale3(rafter, 1.1));
  }
  // A hip end stands up to 7 cm over the ridge roof it meets (its point is blunt): the step's face, from its shingles down past that roof's.
  if (half) for (const s of [-1, 1]) {
    const z = zc - 0.004;
    poly(m, [[s * kick, fup - 0.08, z], [s * kick, fup, z], [s * tip, top, z], [s * tip, top - 0.08, z]], [0, 0, 1], scale3(roof, 0.7));
  }
  // (Its blunt point, between the two sides.)
  if (half) poly(m, [[-tip, top - 0.08, zc - 0.004], [tip, top - 0.08, zc - 0.004], [tip, top, zc - 0.004], [-tip, top, zc - 0.004]], [0, 0, 1], scale3(roof, 0.7));
  if (cap > 0) lathe(m, [[0.26, top - 0.12], [0.2, top + cap * 0.35], [0.07, top + cap * 0.6], [0.02, h]], level === 0 ? 8 : 4, () => trim);
  if (level === 0) m.boxes = pyramidBoxes(A, fin, fup, top, w / 2, zc, half);
  return m;
}

// ---------------------------------------------------------------- bookcases

const SPINES = ['#5a3324', '#6b4226', '#7a5230', '#4a2a1c', '#8a6a3c', '#5c2a22', '#3f3a2a', '#6e5a3a', '#2f3b33', '#9a845a'];

/** The press's crown, foot and ends near by: a moulded cornice, two fielded panels on each end. In the plain boxes' places. */
function pressMouldings(m, { X, z0, z1, top, wood }) {
  // The cornice from the frieze up: [how far out of the case, height].
  const line = [[0.012, top - 0.215], [0.012, top - 0.19], [0.03, top - 0.18], [0.034, top - 0.11], [0.05, top - 0.095], [0.074, top - 0.05], [0.08, top - 0.045], [0.08, top]];
  const ring = ([o, y]) => [[-X - o, y, z0 - o], [X + o, y, z0 - o], [X + o, y, z1 + o], [-X - o, y, z1 + o]];
  const out = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const around = (rows, k0, k1) => {
    for (let k = 0; k + 1 < rows.length; k++) for (let i = 0; i < 4; i++) {
      const [a, b] = [ring(rows[k]), ring(rows[k + 1])];
      const lean = (rows[k + 1][0] - rows[k][0]) / Math.max(1e-6, Math.hypot(rows[k + 1][0] - rows[k][0], rows[k + 1][1] - rows[k][1]));
      quadN(m, a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i], [out[i][0], -lean, out[i][1]], scale3(wood, k0 + (k1 - k0) * (k / rows.length) - 0.25 * Math.max(0, lean)));
    }
  };
  around(line, 0.95, 1.25);
  const t = ring([0.08, top]);
  quadN(m, t[0], t[1], t[2], t[3], [0, 1, 0], scale3(wood, 0.9));
  const u = ring([0.012, top - 0.215]);
  quadN(m, u[0], u[1], u[2], u[3], [0, -1, 0], scale3(wood, 0.5));
  for (const s of [-1, 1]) for (const [ya, yb] of [[0.24, top * 0.45], [top * 0.45 + 0.09, top - 0.3]]) {
    const at = (inset, x) => [[s * x, ya + inset, z0 + 0.09 + inset], [s * x, ya + inset, z1 - 0.09 - inset], [s * x, yb - inset, z1 - 0.09 - inset], [s * x, yb - inset, z0 + 0.09 + inset]];
    const rows = [at(0, X - 0.0125), at(0.012, X), at(0.03, X - 0.009), at(0.06, X - 0.001)];
    for (let k = 0; k < 3; k++) for (let i = 0; i < 4; i++) {
      const up = [-1, 0, 1, 0][i] * (k === 1 ? -1 : 1);
      quadN(m, rows[k][i], rows[k][(i + 1) % 4], rows[k + 1][(i + 1) % 4], rows[k + 1][i], [s, up * 0.4, 0], scale3(wood, 1.1 + 0.35 * up));
    }
    quadN(m, ...rows[3], [s, 0, 0], scale3(wood, 1.12));
  }
}

/**
 * A shelf of books, x0 to x1 on the board at y: spines of all widths, heights and depths, the light down their rounded backs, gilt bands on some, here
 * one leaning into a gap, there a few lying on their sides. `near`: low enough for their tops to be seen.
 */
function bookRow(m, { x0, x1, y, gap, zf, dir, colour, r, near }) {
  const F = [0, 0, dir];
  const pick = () => scale3(hex(SPINES[Math.floor(r.next() * (colour > r.next() ? SPINES.length : 5))]), 0.75 + r.next() * 0.55);
  const spine = (x, w, h, z, c, lean = 0) => {
    // Two halves of a rounded back: dark, light, dark.
    const at = (t, v) => [x + w * t + lean * v, y + h * v, z];
    const ids = [[0, 0.6], [0.42, 1.25], [1, 0.55]].map(([t, k]) => [0, 1].map((v) => m.vertex(at(t, v), F, [0, 0], scale3(c, k * (0.84 + 0.2 * v)))));
    for (let i = 0; i < 2; i++) {
      const q = [ids[i][0], ids[i + 1][0], ids[i + 1][1], ids[i][1]];
      if (dir > 0) m.quad(...q);
      else m.quad(...q.reverse());
    }
  };
  const gilt = hex('#b8943f');
  for (let x = x0; x < x1 - 0.05; ) {
    const what = r.next();
    if (what < 0.035 && x1 - x > 0.42) {
      // Three or four lying on one another.
      const w = r.range(0.24, 0.3);
      let v = y;
      for (let k = 0; k < 3; k++) {
        const [t, c, sx] = [r.range(0.035, 0.055), pick(), r.range(0, 0.03)];
        const [a, b, z] = [x + sx, x + w - r.range(0, 0.02), zf - dir * r.range(0, 0.02)];
        quadN(m, [a, v, z], [b, v, z], [b, v + t, z], [a, v + t, z], F, (p) => scale3(c, p[1] > v + t / 2 ? 1.15 : 0.6));
        quadN(m, [a, v + t, z], [b, v + t, z], [b, v + t, z - dir * 0.2], [a, v + t, z - dir * 0.2], [0, 1, 0], scale3(c, 0.8));
        v += t;
      }
      x += w + 0.02;
      continue;
    }
    const w = Math.min(x1 - x, r.range(0.096, 0.176));
    const h = gap * r.range(0.64, 0.9) - 0.03;
    const c = pick();
    if (what > 0.96 && x1 - x > 0.34) {
      // One leaning over the gap beside it.
      spine(x + 0.012, w * 0.75, h * 0.94, zf - dir * 0.012, c, 0.075);
      x += w * 0.75 + 0.11;
      continue;
    }
    const z = zf - dir * (what < 0.35 ? r.range(0.008, 0.03) : 0);
    spine(x, w - 0.004, h, z, c);
    if (near) quadN(m, [x, y + h, z], [x + w - 0.004, y + h, z], [x + w - 0.004, y + h, z - dir * 0.2], [x, y + h, z - dir * 0.2], [0, 1, 0], mix3(c, hex('#cbbd99'), 0.55));
    if (near && what > 0.5 && what < 0.78) quadN(m, [x + 0.004, y + h * 0.74, z + dir * 0.0015], [x + w - 0.008, y + h * 0.74, z + dir * 0.0015], [x + w - 0.008, y + h * 0.8, z + dir * 0.0015], [x + 0.004, y + h * 0.8, z + dir * 0.0015], F, gilt);
    x += w;
  }
}

/**
 * A library's tall bookcase standing out from a wall (a press): `case` m thick and double-sided, the length of the
 * prop (x; its −x end goes to the wall, its +x end to the aisle, panelled), under a moulded cornice with a small
 * finial at each end; `shelves` rows of leather-bound books on each face. `ledge`: 'front' or 'both': a sloped
 * reading ledge at desk height along the +z face (or both). `bench`: a bench in front of the +z face, facing the
 * ledge, its aisle end a high panel (the case stands at the prop's −z side then; without a bench it fills the depth).
 * `look`: `wood`, `books` (0–1: how colourful), `jitter`, `grime`. Collides as the case's box and the bench's.
 */
export function pressMesh(seed, size, g, look, level) {
  const [L, H, D] = size;
  // (The cornice stands 8 cm out all round.)
  const X = L / 2 - 0.08;
  const bench = !!g.bench;
  const lw = g.ledge ? 0.34 : 0;
  const cd = bench ? g.case ?? 0.7 : D - 0.16 - (g.ledge === 'both' ? 2 * lw : lw);
  const z0 = -D / 2 + 0.08 + (g.ledge === 'both' ? lw : 0);
  const z1 = z0 + cd;
  const zc = (z0 + z1) / 2;
  const wood = hex(look.wood ?? '#3d2a1c');
  const r = rng(seed);
  const m = new Mesh();
  const tone = (k) => scale3(wood, 1 + ((k * 37) % 7 - 3) * 0.02);
  const fin = level === 0 ? (g.finial ?? 0.16) : 0;
  const top = H - (g.finial ?? 0.16);
  const side = 0.07;
  // Carcass: plinth, ends, spine, cornice.
  box(m, [-X, 0, z0], [X, 0.14, z1], tone(1), ['ny']);
  // (Near by the ends stand 13 mm back, and their panels rise to the case's own plane: a shot strikes nothing outside its box.)
  const set = level === 0 ? 0.013 : 0;
  box(m, [-X + set, 0.14, z0 + 0.02], [-X + side, top - 0.2, z1 - 0.02], tone(2), ['ny', 'py']);
  box(m, [X - side, 0.14, z0 + 0.02], [X - set, top - 0.2, z1 - 0.02], tone(3), ['ny', 'py']);
  box(m, [-X + side, 0.14, zc - 0.02], [X - side, top - 0.2, zc + 0.02], scale3(wood, 0.5), ['ny', 'py', 'nx', 'px']);
  if (level > 0) {
    box(m, [-X - 0.04, top - 0.2, z0 - 0.04], [X + 0.04, top - 0.07, z1 + 0.04], tone(4), []);
    box(m, [-X - 0.08, top - 0.07, z0 - 0.08], [X + 0.08, top, z1 + 0.08], tone(5), []);
  } else pressMouldings(m, { X, z0, z1, top, wood });
  if (fin) for (const s of [-1, 1]) {
    const f = new Mesh();
    lathe(f, [[0.07, top], [0.09, top + fin * 0.3], [0.03, top + fin * 0.55], [0.06, top + fin * 0.75], [0.01, top + fin]], 6, () => tone(6));
    put(m, f, [s * (X - 0.1), 0, zc]);
  }
  // Shelves and books on both faces.
  const n = g.shelves ?? 5;
  const gap = (top - 0.2 - 0.14) / n;
  const colour = look.books === undefined ? 0.25 : Number(look.books);
  for (const dir of [-1, 1]) {
    const zf = dir > 0 ? z1 - 0.03 : z0 + 0.03;
    for (let k = 0; k < n; k++) {
      const y = 0.14 + k * gap;
      if (k > 0) box(m, [-X + side, y - 0.03, dir > 0 ? zc : z0 + 0.02], [X - side, y, dir > 0 ? z1 - 0.02 : zc], tone(7 + k), ['nx', 'px', dir > 0 ? 'nz' : 'pz']);
      if (level === 2) {
        quadN(m, [-X + side, y, zf], [X - side, y, zf], [X - side, y + gap * 0.82, zf], [-X + side, y + gap * 0.82, zf], [0, 0, dir], hex(SPINES[k % SPINES.length]));
        continue;
      }
      if (level === 0) {
        // (No wood's grain on the books: `bare`.)
        bare(m, () => bookRow(m, { x0: -X + side + 0.01, x1: X - side - 0.01, y, gap, zf, dir, colour, r, near: y + gap * 0.7 < 1.6 }));
        continue;
      }
      const step = 0.5;
      for (let x = -X + side + 0.01; x < X - side - 0.05; ) {
        const wd = Math.min(X - side - 0.01 - x, step * (0.7 + r.next() * 0.7));
        const hh = gap * (0.7 + r.next() * 0.2) - 0.04;
        const c0 = hex(SPINES[Math.floor(r.next() * (colour > r.next() ? SPINES.length : 5))]);
        const c = scale3(c0, 0.8 + r.next() * 0.5);
        quadN(m, [x, y, zf], [x + wd - 0.012, y, zf], [x + wd - 0.012, y + hh, zf], [x, y + hh, zf], [0, 0, dir], (p) => scale3(c, p[1] > y + hh - 0.01 ? 1.1 : 0.92));
        x += wd;
      }
    }
  }
  // The reading ledge(s).
  for (const dir of g.ledge === 'both' ? [-1, 1] : g.ledge ? [1] : []) {
    const za = dir > 0 ? z1 : z0;
    const zb = za + dir * lw;
    const c = scale3(wood, 1.12);
    quadN(m, [-X + 0.05, 1.1, za], [X - 0.05, 1.1, za], [X - 0.05, 0.98, zb], [-X + 0.05, 0.98, zb], [0, 1, dir * 0.3], c);
    quadN(m, [-X + 0.05, 0.98, zb], [X - 0.05, 0.98, zb], [X - 0.05, 0.92, zb], [-X + 0.05, 0.92, zb], [0, 0, dir], scale3(c, 0.8));
    quadN(m, [-X + 0.05, 0.92, zb], [X - 0.05, 0.92, zb], [X - 0.05, 0.98, za], [-X + 0.05, 0.98, za], [0, -1, 0], scale3(c, 0.5));
    for (const x of [-X + 0.05, X - 0.05]) triN(m, [x, 1.1, za], [x, 0.98, zb], [x, 0.92, zb], [Math.sign(x), 0, 0], scale3(c, 0.8));
  }
  // (The cornice, over everybody's head. The reading ledge stays drawn only: it hangs into the way between the presses.)
  const boxes = [[-X, 0, z0, X, H, z1], [-X - 0.08, top - 0.2, z0 - 0.08, X + 0.08, top, z1 + 0.08]];
  if (bench) {
    const bl = g.benchLength ?? L * 0.72;
    const bx1 = X - 0.05;
    const bx0 = bx1 - bl;
    const bz1 = D / 2;
    const bz0 = bz1 - 0.44;
    const c = scale3(wood, 1.08);
    // (The seat runs into both end boards, and it, the back and the front board stop 1 cm inside the end boards' edges, so no face lies in another's plane.)
    box(m, [bx0 + 0.03, 0.4, bz0 + 0.01], [bx1 - 0.035, 0.46, bz1 - 0.01], c, ['nx', 'px']);
    box(m, [bx0 + 0.05, 0, bz1 - 0.06], [bx1 - 0.05, 0.4, bz1 - 0.01], scale3(c, 0.85), ['ny', 'py']);
    box(m, [bx0 + 0.05, 0.46, bz1 - 0.05], [bx1 - 0.05, 0.86, bz1 - 0.01], scale3(c, 0.95), ['ny']);
    box(m, [bx0, 0, bz0], [bx0 + 0.06, 0.8, bz1], scale3(c, 0.9), ['ny']);
    box(m, [bx1 - 0.07, 0, bz0 - 0.04], [bx1, 1.25, bz1], scale3(c, 0.9), ['ny']);
    if (level === 0) quadN(m, [bx1 + 0.01, 0.2, bz0 + 0.05], [bx1 + 0.01, 0.2, bz1 - 0.06], [bx1 + 0.01, 1.1, bz1 - 0.06], [bx1 + 0.01, 1.1, bz0 + 0.05], [1, 0, 0], scale3(c, 1.15));
    boxes.push([bx0, 0, bz0, bx1, 0.86, bz1]);
  }
  if (level === 0) m.boxes = boxes;
  return m;
}

/** `sub` appended to `m`, moved by `at`. */
function put(m, sub, at) {
  const o = m.vertexCount;
  for (let i = 0; i < sub.P.length; i += 3) m.P.push(sub.P[i] + at[0], sub.P[i + 1] + at[1], sub.P[i + 2] + at[2]);
  m.N.push(...sub.N);
  m.UV.push(...sub.UV);
  m.C.push(...sub.C);
  m.W.push(...sub.W);
  for (const i of sub.I) m.I.push(i + o);
}

// ---------------------------------------------------------------- a globe on its stand

/** How far a place on the globe (a direction) stands over its sea: over 0 is land. A made-up world. */
const landAt = ([x, y, z], ph) => Math.sin(3.1 * x + ph[0]) * Math.sin(2.7 * y + ph[1]) + 0.6 * Math.sin(4.3 * z + ph[2]) * Math.cos(3.3 * x - y) + 0.4 * Math.sin(6.1 * x - 2 * z + ph[1]) * Math.sin(5.7 * y + 3 * z + ph[0]) + 0.16 * Math.sin(11 * z + 7 * x) * Math.sin(10 * y - 4 * x) - 0.24;

/** The globe's colour there: shoals by the coast and deep sea, green lowland, the land's own colour, hills. */
function globeTint(v, { sea, land }) {
  if (v < 0) return mix3(mix3(sea, hex('#d3dcc6'), 0.16), scale3(sea, 0.74), clamp01(-v / 0.3));
  const low = mix3(land, hex('#7f8f55'), 0.55);
  return v < 0.25 ? mix3(low, land, v / 0.25) : mix3(land, scale3(land, 0.52), clamp01((v - 0.25) / 0.5));
}

/** A turned leg from `p` to `q`: `rows` of [how far along, its radius], in six sides, smooth round. */
function turnedLeg(m, p, q, rows, wood) {
  const ids = rows.map(([t, r]) => Array.from({ length: 7 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2;
    const n = [Math.cos(a), 0, Math.sin(a)];
    return m.vertex([p[0] + (q[0] - p[0]) * t + n[0] * r, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t + n[2] * r], n, [0, 0], scale3(wood, 0.55 + r * 13));
  }));
  for (let k = 0; k + 1 < ids.length; k++) for (let i = 0; i < 6; i++) m.quad(ids[k][i + 1], ids[k][i], ids[k + 1][i], ids[k + 1][i + 1]);
}

/** The globe near by: coasts cut clean (every face the sea's edge crosses is parted there), a brass meridian, a horizon ring with its scale, turned legs. */
function fineGlobe(m, { R, cy, ring, rr, h, wood, brass, sea, land, ph }) {
  bare(m, () => {
    const [seg, rows] = [20, 11];
    const known = new Map();
    const corner = (d, v, side) => {
      const key = `${d.map((x) => Math.round(x * 1e4)).join()}|${side}`;
      if (!known.has(key)) known.set(key, m.vertex([d[0] * R, cy + d[1] * R, d[2] * R], d, [0, 0], scale3(globeTint(side > 0 ? Math.max(v, 0) : Math.min(v, -1e-6), { sea, land }), 0.92 + 0.12 * d[1])));
      return known.get(key);
    };
    const dirAt = (k, i) => {
      const a = -Math.PI / 2 + (k / rows) * Math.PI;
      const b = (i / seg) * Math.PI * 2;
      return [Math.cos(a) * Math.cos(b), Math.sin(a), Math.cos(a) * Math.sin(b)];
    };
    // The coast as a drawn line: a strip along every cut, a hair over the ball.
    const ink = hex('#4a3d28');
    const coast = (p, q) => {
      const along = norm([q[0] - p[0], q[1] - p[1], q[2] - p[2]]);
      const out = norm([p[0] + q[0], p[1] + q[1], p[2] + q[2]]);
      const side = [along[1] * out[2] - along[2] * out[1], along[2] * out[0] - along[0] * out[2], along[0] * out[1] - along[1] * out[0]].map((c) => c * 0.0042);
      const at = (d, s) => [d[0] * (R + 0.002) + side[0] * s, cy + d[1] * (R + 0.002) + side[1] * s, d[2] * (R + 0.002) + side[2] * s];
      quadN(m, at(p, -1), at(q, -1), at(q, 1), at(p, 1), out, ink);
    };
    const face = (tri3) => {
      const vs = tri3.map((d) => landAt(d, ph));
      const cuts = [];
      for (const side of [1, -1]) {
        const poly = [];
        for (let i = 0; i < 3; i++) {
          const j = (i + 1) % 3;
          if (vs[i] * side >= 0) poly.push([tri3[i], vs[i]]);
          if (vs[i] * vs[j] < 0) {
            const t = vs[i] / (vs[i] - vs[j]);
            const d = norm(tri3[i].map((x, c) => x + (tri3[j][c] - x) * t));
            poly.push([d, 0]);
            if (side > 0) cuts.push(d);
          }
        }
        const ids = poly.map(([d, v]) => corner(d, v, side));
        for (let i = 1; i + 1 < ids.length; i++) if (ids[0] !== ids[i] && ids[i] !== ids[i + 1] && ids[0] !== ids[i + 1]) m.tri(ids[0], ids[i], ids[i + 1]);
      }
      if (cuts.length === 2 && Math.hypot(cuts[0][0] - cuts[1][0], cuts[0][1] - cuts[1][1], cuts[0][2] - cuts[1][2]) > 0.02) coast(...cuts);
    };
    for (let k = 0; k < rows; k++) for (let i = 0; i < seg; i++) {
      const [a, b, c, d] = [dirAt(k, i), dirAt(k, i + 1), dirAt(k + 1, i + 1), dirAt(k + 1, i)];
      if (k > 0) face([a, c, b]);
      if (k < rows - 1) face([a, d, c]);
    }
    // A few small islands out at sea: a dark rim, land within it.
    let isles = 0;
    for (let k = 1; k < 60 && isles < 4; k++) {
      const [a, b] = [Math.sin(k * 2.7) * 1.1, k * 2.399];
      const d = [Math.cos(a) * Math.cos(b), Math.sin(a), Math.cos(a) * Math.sin(b)];
      if (landAt(d, ph) > -0.4) continue;
      isles++;
      const u = norm([-d[2], 0, d[0]]);
      const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
      for (const [r, up, c] of [[0.026, 0.0025, ink], [0.02, 0.0045, mix3(land, hex('#7f8f55'), 0.4)]]) {
        const at = (w) => [0, 1, 2].map((j) => d[j] * (R + up) + (u[j] * Math.cos(w) * 1.5 + v[j] * Math.sin(w)) * r * (1 + 0.25 * Math.sin(w * 2 + k)) + (j === 1 ? cy : 0));
        for (let i = 1; i < 5; i++) triN(m, at(0), at((i / 6) * Math.PI * 2), at(((i + 1) / 6) * Math.PI * 2), d, c);
      }
    }
    // The meridian: a flat brass ring from pole to pole, upright through the middle.
    const [n, r0, r1, t] = [18, R + 0.004, R + 0.019, 0.007];
    for (let i = 0; i < n; i++) {
      const [a, b] = [i, i + 1].map((k) => (k / n) * Math.PI * 2);
      const p = (w, r, z) => [Math.sin(w) * r, cy + Math.cos(w) * r, z];
      const w = (a + b) / 2;
      quadN(m, p(a, r1, -t), p(b, r1, -t), p(b, r1, t), p(a, r1, t), [Math.sin(w), Math.cos(w), 0], scale3(brass, 0.9 + 0.5 * Math.cos(w)));
      for (const s of [-1, 1]) quadN(m, p(a, r0, s * t), p(b, r0, s * t), p(b, r1, s * t), p(a, r1, s * t), [0, 0, s], scale3(brass, i % 2 ? 0.95 : 1.12));
    }
    lathe(m, [[0.012, cy + R + 0.02], [0.03, cy + R + 0.03], [0.022, h - 0.014], [0.006, h]], 7, () => brass);
    // The scale printed on the horizon ring's top.
    for (let i = 0; i < 24; i++) {
      const [a, b] = [i, i + 1].map((k) => (k / 24) * Math.PI * 2);
      const p = (w, r) => [Math.cos(w) * r, ring + 0.03, Math.sin(w) * r];
      for (const [r0, r1, c] of [[R + 0.02, rr - 0.03, hex(i % 2 ? '#d9cba4' : '#b9a578')], [rr - 0.03, rr - 0.018, wood]]) quadN(m, p(a, r0), p(b, r0), p(b, r1), p(a, r1), [0, 1, 0], c);
    }
  });
  lathe(m, [[R + 0.02, ring - 0.03], [rr - 0.018, ring - 0.03], [rr, ring - 0.018], [rr, ring + 0.018], [rr - 0.018, ring + 0.03]], 24, () => wood, { hard: [0, 1, 2, 3] });
  const rows = [[0, 0.028], [0.03, 0.036], [0.07, 0.027], [0.24, 0.042], [0.32, 0.029], [0.8, 0.041], [0.87, 0.028], [1, 0.042]];
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    turnedLeg(m, [c * (rr - 0.06), 0, s * (rr - 0.06)], [c * (rr - 0.09), ring - 0.03, s * (rr - 0.09)], rows, wood);
    bar(m, [c * (rr - 0.07), 0.22, s * (rr - 0.07)], [c * 0.05, 0.22, s * 0.05], 0.05, scale3(wood, 0.9));
  }
  lathe(m, [[0.02, 0.15], [0.06, 0.175], [0.075, 0.22], [0.06, 0.26], [0.03, 0.275], [0.02, 0.32], [0.004, 0.335]], 8, () => wood);
}

/**
 * A large library globe in a turned wooden stand: four legs and a stretcher carrying a flat horizon ring, the globe
 * (`globe` m across) sitting in it, a brass pin at the pole. The map on it is nobody's: seas and lands from a made-up
 * pattern in faded tones. `look`: `wood`, `sea`, `land`, `brass`. Collides as one box.
 */
export function globeMesh(seed, size, g, look, level) {
  const [w, h] = size;
  const m = new Mesh();
  const wood = hex(look.wood ?? '#4a3020');
  const sea = hex(look.sea ?? '#8f9c88');
  const land = hex(look.land ?? '#b39a62');
  const brass = hex(look.brass ?? '#b08d3c');
  const R = (g.globe ?? w * 0.8) / 2;
  const cy = h - R - 0.06;
  const ring = cy - 0.02;
  const rr = w / 2;
  const r = rng(seed);
  const ph = [r.next() * 6, r.next() * 6, r.next() * 6];
  if (level === 0) {
    fineGlobe(m, { R, cy, ring, rr, h, wood, brass, sea, land, ph });
    m.boxes = [[-rr * 0.8, 0, -rr * 0.8, rr * 0.8, h, rr * 0.8]];
    return m;
  }
  if (level === 1) m.painted = true;
  const seg = level === 1 ? 12 : 6;
  const rows = level === 1 ? 6 : 3;
  const prof = Array.from({ length: rows + 1 }, (_, i) => {
    const a = -Math.PI / 2 + (i / rows) * Math.PI;
    return [Math.max(0.005, R * Math.cos(a)), cy + R * Math.sin(a)];
  });
  // (No wood's grain over the seas: `bare`.)
  bare(m, () => lathe(m, prof, seg, (p) => {
    const x = p[0] / R;
    const y = (p[1] - cy) / R;
    const z = p[2] / R;
    return scale3(globeTint(landAt([x, y, z], ph), { sea, land }), 0.9 + 0.1 * y);
  }));
  // The horizon ring and the stand.
  if (level < 2) lathe(m, [[R + 0.02, ring - 0.03], [rr, ring - 0.03], [rr, ring + 0.03], [R + 0.02, ring + 0.03]], seg, () => wood, { hard: [0, 1, 2] });
  const legs = level === 2 ? 0 : 4;
  for (let k = 0; k < legs; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    bar(m, [c * (rr - 0.06), 0.012, s * (rr - 0.06)], [c * (rr - 0.09), ring - 0.03, s * (rr - 0.09)], 0.07, wood);
  }
  // (Narrower than the far globe's six faces, which stand 0.36 m out: the stand's faces must not lie in their planes.)
  if (level === 2) box(m, [-rr * 0.5, 0, -rr * 0.5], [rr * 0.5, ring, rr * 0.5], wood, ['ny', 'py']);
  return m;
}

// ---------------------------------------------------------------- rugs

/**
 * A worn rug lying on the floor: a pale fringe at its two ends, a dark border, a field with rows of small lozenges
 * and (`medallion`) one large one in the middle; `plain`: a runner, the field alone between two edge stripes; `rows`: how many small lozenges across and along; `flat`: the large lozenge lies in the field's plane at the middle level. `look`:
 * `field`, `border`, `motif`, `fringe`, `wear` (0–1). Lies a hair over y = 0. Collides as nothing.
 */
export function rugMesh(seed, size, g, look, level) {
  const [w, , d] = size;
  const m = new Mesh();
  const X = w / 2;
  const Z = d / 2;
  const field = hex(look.field ?? '#7a2a24');
  const border = hex(look.border ?? '#2b2530');
  const motif = hex(look.motif ?? '#c2a56a');
  const fringe = hex(look.fringe ?? '#cfc4a8');
  const wear = Number(look.wear ?? 0.4);
  const worn = (c) => (p) => {
    // Worn towards the middle of its width (where people walk), a little uneven.
    const k = 1 - wear * 0.35 * Math.max(0, 1 - Math.abs(p[0]) / (X * 0.7)) * (0.6 + 0.4 * Math.sin(p[2] * 1.7 + p[0]));
    return mix3(c, [0.35, 0.3, 0.26], (1 - k) * 0.8);
  };
  const rect = (x0, z0, x1, z1, y, c) => quadN(m, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, 1, 0], c);
  let y = 0.012;
  if (g.plain) {
    rect(-X, -Z, X, Z, y, worn(field));
    if (level < 2) for (const s of [-1, 1]) rect(s * (X - 0.22) - 0.05, -Z, s * (X - 0.22) + 0.05, Z, y + 0.002, motif);
    // A thin inner line beside each stripe, and the worn middle a shade paler.
    if (level === 0) {
      for (const s of [-1, 1]) rect(s * (X - 0.36) - 0.015, -Z, s * (X - 0.36) + 0.015, Z, y + 0.002, scale3(motif, 0.8));
      rect(-X * 0.42, -Z, X * 0.42, Z, y + 0.002, (p) => mix3(worn(field)(p), [0.4, 0.33, 0.28], 0.12 + 0.08 * Math.sin(p[2] * 0.9)));
    }
    return m;
  }
  if (level === 0) {
    rect(-X, -Z, X, Z, y, fringe);
    rect(-X, -Z + 0.08, X, Z - 0.08, (y += 0.002), worn(border));
    rect(-X + 0.16, -Z + 0.24, X - 0.16, Z - 0.24, (y += 0.002), worn(motif));
    rect(-X + 0.22, -Z + 0.3, X - 0.22, Z - 0.3, (y += 0.002), worn(field));
  } else {
    // From further off nobody could tell those 2 mm apart: the same bands lie side by side in one plane, each round the next.
    const bands = level === 1 ? [[0, 0, fringe], [0, 0.08, worn(border)], [0.16, 0.24, worn(motif)], [0.22, 0.3, worn(field)]] : [[0, 0, worn(border)], [0.22, 0.3, worn(field)]];
    if (g.flat && level === 1) bands.splice(2, 1); // (The thin line round the field: 6 cm.)
    bands.forEach(([a, b, c], i) => {
      const [x0, z0, x1, z1] = [-X + a, -Z + b, X - a, Z - b];
      const next = bands[i + 1];
      if (!next && g.flat && g.medallion && level === 1) {
        // (The large lozenge let into the field, in its plane: a layer of its own would fight with it from this level's distances.)
        const [A, B, C, D] = [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]];
        const [L, N, R, F] = [[-w * 0.2, y, 0], [0, y, -d * 0.17], [w * 0.2, y, 0], [0, y, d * 0.17]];
        for (const [p, q, r] of [[A, B, N], [B, C, R], [C, D, F], [D, A, L], [A, N, L], [B, R, N], [C, F, R], [D, L, F]]) triN(m, p, q, r, [0, 1, 0], c);
        return quadN(m, L, N, R, F, [0, 1, 0], border);
      }
      if (!next) return rect(x0, z0, x1, z1, y, c);
      const [u0, v0, u1, v1] = [-X + next[0], -Z + next[1], X - next[0], Z - next[1]];
      rect(x0, z0, x1, v0, y, c);
      rect(x0, v1, x1, z1, y, c);
      if (u0 > x0) { rect(x0, v0, u0, v1, y, c); rect(u1, v0, x1, v1, y, c); }
    });
  }
  if (level === 0) {
    y += 0.002;
    const loz = (cx, cz, a, b, c) => quadN(m, [cx - a, y, cz], [cx, y, cz - b], [cx + a, y, cz], [cx, y, cz + b], [0, 1, 0], c);
    const nx = g.rows?.[0] ?? Math.max(2, Math.round((w - 0.8) / 0.55));
    const nz = g.rows?.[1] ?? Math.max(3, Math.round((d - 1.0) / 0.55));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const cx = -X + 0.4 + ((w - 0.8) * (i + 0.5)) / nx;
      const cz = -Z + 0.5 + ((d - 1.0) * (j + 0.5)) / nz;
      if (g.medallion && Math.abs(cx) < w * 0.24 && Math.abs(cz) < d * 0.2) continue;
      loz(cx, cz, 0.11, 0.15, worn((i + j) % 2 ? motif : scale3(border, 1.3)));
    }
    if (g.medallion) {
      loz(0, 0, w * 0.22, d * 0.18, worn(border));
      y += 0.002;
      loz(0, 0, w * 0.15, d * 0.12, worn(motif));
      y += 0.002;
      loz(0, 0, w * 0.08, d * 0.065, worn(scale3(field, 0.8)));
    }
  } else if (g.medallion && level === 1 && !g.flat) quadN(m, [-w * 0.2, y + 0.002, 0], [0, y + 0.002, -d * 0.17], [w * 0.2, y + 0.002, 0], [0, y + 0.002, d * 0.17], [0, 1, 0], border);
  return m;
}

// ---------------------------------------------------------------- a hanging lantern

/**
 * A small iron lantern hung from a roof on a rod: the rod from the prop's top down to a square cage with a pointed
 * cap and pale panes (`body` m tall). Place its top at the beam it hangs from. The panes are a plain warm colour:
 * nothing glows (a light beside it gives the light). `look`: `iron`, `pane`. Collides as nothing.
 */
export function lanternMesh(seed, size, g, look, level) {
  const [w, h] = size;
  const m = new Mesh();
  const iron = hex(look.iron ?? '#1d1e21');
  const pane = scale3(hex(look.pane ?? '#f0dba0'), 1.25);
  const b = g.body ?? 0.5;
  const a = w / 2;
  const y1 = b * 0.72;
  bar(m, [0, b, 0], [0, h, 0], 0.035, iron);
  if (level === 2) {
    box(m, [-a * 0.8, 0, -a * 0.8], [a * 0.8, y1, a * 0.8], pane, []);
    return m;
  }
  box(m, [-a, 0, -a], [a, 0.035, a], iron, []);
  box(m, [-a * 0.8, 0.035, -a * 0.8], [a * 0.8, y1, a * 0.8], pane, ['ny', 'py']);
  if (level === 0) for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) bar(m, [sx * a * 0.86, 0.03, sz * a * 0.86], [sx * a * 0.86, y1, sz * a * 0.86], 0.03, iron);
  lathe(m, [[a * 1.25, y1], [a * 0.5, y1 + (b - y1) * 0.6], [0.03, b]], 4, () => iron, { phase: Math.PI / 4, hard: [0, 1] });
  return m;
}

// ---------------------------------------------------------------- leaded windows

/**
 * A window of small leaded lights drawn on both faces of the wall it is set in (the prop's depth is the wall's
 * thickness and a little more; the wall is solid behind it: a window you look at, not through): a frame (`frame` m
 * wide), `lights` lights side by side between mullions, each `panes` [across, up] small panes in dark leading; `sill`:
 * a sill under it. `look`: `frame`, `glass`, `lead`. Steady colours, no glow. Collides as nothing.
 */
export function leadedMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const frame = hex(look.frame ?? '#e3dcc6');
  const glass = hex(look.glass ?? '#8fa3a6');
  const lead = hex(look.lead ?? '#23262a');
  const fw = g.frame ?? 0.09;
  const lights = g.lights ?? 2;
  const [pa, pu] = g.panes ?? [3, 3];
  const r = rng(seed);
  const X = w / 2;
  const sill = g.sill ? 0.07 : 0;
  // The panes' tones, drawn once (both faces the same).
  const tones = Array.from({ length: lights * pa * pu }, () => 0.82 + r.next() * 0.36);
  const open = !!g.open;
  for (const dir of [-1, 1]) {
    const zf = (dir * d) / 2;
    const zg = zf - dir * 0.025;
    const q = (x0, y0, x1, y1, z, c) => quadN(m, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, dir], c);
    // Frame: four bars round, mullions between the lights; a sill. (Open: the bars are boxes through the wall, below.)
    if (!open) {
      q(-X, sill, X, sill + fw, zf, frame);
      q(-X, h - fw, X, h, zf, frame);
      q(-X, sill + fw, -X + fw, h - fw, zf, frame);
      q(X - fw, sill + fw, X, h - fw, zf, frame);
    }
    if (sill) q(-X, 0, X, sill, zf, scale3(frame, 0.85));
    const lw = (w - 2 * fw - (lights - 1) * fw * 0.7) / lights;
    if (!open) q(-X + fw, sill + fw, X - fw, h - fw, zg, lead);
    for (let i = 0; i < lights; i++) {
      const x0 = -X + fw + i * (lw + fw * 0.7);
      if (i > 0) q(x0 - fw * 0.7, sill + fw, x0, h - fw, zf, frame);
      // Open: the frame round a real opening (a glass pane in the wall fills it), no panes of its own.
      if (open) continue;
      if (level === 2) {
        q(x0 + 0.02, sill + fw + 0.02, x0 + lw - 0.02, h - fw - 0.02, zg + dir * 0.004, glass);
        continue;
      }
      const na = level === 0 ? pa : 1;
      const nu = level === 0 ? pu : Math.min(2, pu);
      const gp = 0.016;
      for (let a = 0; a < na; a++) for (let u = 0; u < nu; u++) {
        const px0 = x0 + (lw * a) / na + gp;
        const px1 = x0 + (lw * (a + 1)) / na - gp;
        const py0 = sill + fw + ((h - sill - 2 * fw) * u) / nu + gp;
        const py1 = sill + fw + ((h - sill - 2 * fw) * (u + 1)) / nu - gp;
        q(px0, py0, px1, py1, zg + dir * 0.004, scale3(glass, tones[(i * pa + a) * pu + u] ?? 1));
      }
    }
  }
  if (open) {
    // The frame's inner edges (the reveal's lining, so the wall's cut shows a frame through its depth) and the
    // mullions through the wall: a light's edges are frame all the way through.
    const lw = (w - 2 * fw - (lights - 1) * fw * 0.7) / lights;
    const Z = d / 2;
    const yb = sill + fw;
    const yt = h - fw;
    // The four bars are boxes through the wall's depth, both faces and the reveal's lining one solid. (They were the
    // two faces' bars and a lining quad set 2 cm inside the wall's cut: the 2 cm channel between the lining and the
    // wall's reveal was closed at the outer end only by the outer bar, drawn facing out, so from the room a slit of
    // sky ran up both jambs and along the head: owner, 2026-11-24, St. Jasper's Lantern Hall.) A bar's faces against
    // the wall (its outer side) are left out.
    const tone = (k) => (p, n) => (Math.abs(n[2]) > 0.5 ? frame : scale3(frame, k));
    // (The far look keeps the bars' two faces: no lining.)
    const far = level === 2;
    box(m, [-X, sill, -Z], [X, yb, Z], tone(0.9), ['ny', 'nx', 'px', ...(far ? ['py'] : [])]);
    box(m, [-X, yt, -Z], [X, h, Z], tone(0.75), ['py', 'nx', 'px', ...(far ? ['ny'] : [])]);
    box(m, [-X, yb, -Z], [-X + fw, yt, Z], tone(0.82), ['nx', 'ny', 'py', ...(far ? ['px'] : [])]);
    box(m, [X - fw, yb, -Z], [X, yt, Z], tone(0.82), ['px', 'ny', 'py', ...(far ? ['nx'] : [])]);
    for (let i = 1; i < lights; i++) {
      const x1 = -X + fw + i * (lw + fw * 0.7);
      box(m, [x1 - fw * 0.7, yb, -Z + 0.01], [x1, yt, Z - 0.01], scale3(frame, 0.88), ['ny', 'py', 'nz', 'pz']);
    }
  }
  return m;
}

// ---------------------------------------------------------------- a parabolic stone arch

/**
 * A big smooth stone arch of a parabola's shape, springing from the ground: a band of stone `band` m wide round the
 * opening, as deep as the prop (set it in a wall a little thinner, so it stands proud of both faces). Its voussoirs
 * alternate a little in tone. `look`: `stone`. It fills its bounds (the band's outer edge touches them: the opening
 * is the prop's width less two bands at the ground, its height less one at the crown). Collides as nothing: the wall
 * it stands in gives the piers (a wall stepped to stay inside the band).
 */
export function parabolaArchMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const stone = hex(look.stone ?? '#d6d0c0');
  const band = g.band ?? 0.55;
  const a2 = w / 2;
  const H2 = h;
  const a1 = a2 - band;
  const H1 = h - band;
  const r = rng(seed);
  const n = level === 0 ? 18 : level === 1 ? 10 : 6;
  const Z = d / 2;
  // Points at the same share of each parabola's sweep (even in x at the crown, in y at the feet).
  const pt = (a, H, i) => {
    const t = -1 + (2 * i) / n;
    const x = a * Math.sin((t * Math.PI) / 2);
    return [x, H * (1 - (x / a) * (x / a))];
  };
  for (let i = 0; i < n; i++) {
    const c = scale3(stone, 0.94 + r.next() * 0.1);
    const [ix0, iy0] = pt(a1, H1, i);
    const [ix1, iy1] = pt(a1, H1, i + 1);
    const [ox0, oy0] = pt(a2, H2, i);
    const [ox1, oy1] = pt(a2, H2, i + 1);
    for (const dir of [-1, 1]) quadN(m, [ix0, iy0, dir * Z], [ix1, iy1, dir * Z], [ox1, oy1, dir * Z], [ox0, oy0, dir * Z], [0, 0, dir], c);
    const mx = (ix0 + ix1) / 2;
    const my = (iy0 + iy1) / 2;
    quadN(m, [ix0, iy0, -Z], [ix1, iy1, -Z], [ix1, iy1, Z], [ix0, iy0, Z], [-mx, H1 * 0.45 - my, 0], scale3(c, 0.82));
    if (level < 2) quadN(m, [ox0, oy0, -Z], [ox1, oy1, -Z], [ox1, oy1, Z], [ox0, oy0, Z], [mx, my - H1 * 0.3, 0], scale3(c, 0.95));
  }
  return m;
}

// ---------------------------------------------------------------- a bronze bird on a pedestal

/**
 * A small bronze sculpture of a bird alighting on a stone pedestal (`pedestal`: [width, height] m) with a moulded foot and
 * cap and a bronze plate with raised letters on its front (+z). Our own shape: a rounded body leaning forward, a hooked beak, a fanned tail and
 * two raised wings, feather by feather. `look`: `bronze`, `plate` (its plate's bronze), `stone`. Collides as the pedestal's box and one over the bird.
 */
export function birdMesh(seed, size, g, look, level) {
  const [w, h] = size;
  const m = new Mesh();
  const bronze = hex(look.bronze ?? '#4a4a38');
  const stone = hex(look.stone ?? '#8d8a80');
  const [pw, ph] = g.pedestal ?? [0.7, 0.95];
  const P = pw / 2;
  // The pedestal: a stepped plinth, a shaft, a moulded cap; bronze letters on a plate on its front.
  const S = P * 0.86;
  const block = (r, y0, y1, k, skip) => box(m, [-r, y0, -r], [r, y1, r], scale3(stone, k), skip);
  if (level < 2) {
    block(P, 0, 0.09, 0.88, ['ny']);
    block(P * 0.95, 0.09, 0.13, 0.95, ['ny']);
    block(S, 0.13, ph - 0.1, 1, ['ny', 'py']);
    if (level === 0) block(P * 0.91, ph - 0.1, ph - 0.07, 0.96, ['py']);
    block(P, ph - (level ? 0.1 : 0.07), ph - 0.015, 1.05, []);
    if (level === 0) block(P * 0.94, ph - 0.015, ph, 1.12, ['ny']);
  } else block(S, 0, ph, 1, ['ny']);
  bronzePlate(m, [-S * 0.82, ph * 0.36, S * 0.82, ph * 0.78], S, 0.012, [["ST. JASPER'S", 0.05, ph * 0.36 + 0.265], ['MILITARY ACADEMY', 0.036, ph * 0.36 + 0.195], ['IN MEMORY', 0.062, ph * 0.36 + 0.075]], hex(look.plate ?? '#5c4f2c'), level);
  // The bird, alighting: a body leaning forward (+z), a neck and head, a fanned tail, wings swept up and back.
  const s = (h - ph) / 1.0;
  const by = ph + (h - ph) * 0.34;
  const shade = (p, n) => scale3(bronze, (n[1] > 0.3 ? 1.16 : n[1] < -0.3 ? 0.76 : 1) * (0.96 + 0.08 * Math.sin(p[2] * 95 + p[0] * 40)));
  // Rounds along its line: [z, y over `by`, half width, half height].
  const line = [[-0.27, -0.13, 0.03, 0.02], [-0.18, -0.09, 0.085, 0.07], [-0.04, -0.02, 0.125, 0.115], [0.1, 0.05, 0.12, 0.12], [0.2, 0.13, 0.08, 0.085], [0.255, 0.2, 0.052, 0.056], [0.305, 0.235, 0.058, 0.055], [0.35, 0.235, 0.03, 0.032]].filter((_, i) => level === 0 || i % 2 === 0 || i === 7);
  const seg = [9, 5, 4][level];
  const ring = ([z, y, rx, ry], k) => {
    const a = (2 * Math.PI * k) / seg;
    return [rx * s * Math.sin(a), by + (y + ry * Math.cos(a)) * s, z * s];
  };
  for (let i = 0; i + 1 < line.length; i++) for (let k = 0; k < seg; k++) {
    const [a, b, c, d] = [ring(line[i], k), ring(line[i], k + 1), ring(line[i + 1], k + 1), ring(line[i + 1], k)];
    const mid = 2 * Math.PI * ((k + 0.5) / seg);
    quadN(m, a, b, c, d, [Math.sin(mid), Math.cos(mid), 0], shade);
  }
  // The beak, hooked.
  const [hy, hz] = [by + 0.235 * s, 0.345 * s];
  const [tip, hook] = [[0, hy + 0.002 * s, hz + 0.085 * s], [0, hy - 0.045 * s, hz + 0.08 * s]];
  for (const sx of [-1, 1]) {
    triN(m, [0, hy + 0.028 * s, hz], [sx * 0.024 * s, hy - 0.015 * s, hz], tip, [sx, 0.7, 0], scale3(bronze, 1.35));
    if (level < 2) triN(m, tip, [sx * 0.024 * s, hy - 0.015 * s, hz], hook, [sx, -0.5, 0], scale3(bronze, 1.1));
  }
  /** A feather from `a` to `b` (its root's two corners) out to `end`, `wide` there; seen from both sides. */
  const feather = (a, b, end, wide, k) => {
    const q = (p, t) => p.map((v, i) => v + (end[i] - v) * t);
    const along = b.map((v, i) => v - a[i]);
    const l = Math.hypot(...along) || 1;
    const [c, d] = [q(b, 0.8).map((v, i) => v + (along[i] / l) * wide * 0.25), q(a, 0.8).map((v, i) => v - (along[i] / l) * wide * 0.25)];
    for (const dir of [1, -1]) {
      const tone = scale3(bronze, (dir > 0 ? 1.12 : 0.74) * k);
      quadN(m, a, b, c, d, [0, dir, 0.4 * dir], tone);
      if (level < 2) triN(m, d, c, end, [0, dir, 0.4 * dir], tone);
    }
  };
  // The tail, five feathers fanned.
  const tails = level === 0 ? 5 : 2;
  for (let k = 0; k < tails; k++) {
    const u = tails === 1 ? 0 : (2 * k) / (tails - 1) - 1;
    const x = u * 0.04 * s;
    feather([x - 0.03 * s, by - (0.1 + 0.006 * (k % 2)) * s, -0.2 * s], [x + 0.03 * s, by - (0.1 + 0.006 * (k % 2)) * s, -0.2 * s], [u * 0.15 * s, by - (0.2 - 0.02 * Math.abs(u)) * s, -(0.48 - 0.05 * Math.abs(u)) * s], 0.09 * s, 1 - 0.1 * (k % 2));
  }
  // The wings: an arm out and up from the shoulder, feathers from it backward at the root and up and out at the tip, short coverts over their roots.
  const reach = Math.min(w / 2 - 0.01, 0.42 * s);
  const n = 10;
  // (Farther off a wing is one swept plane: single feathers would be slivers with the sky between them.)
  if (level) for (const sx of [-1, 1]) for (const dir of [1, -1]) {
    const c = scale3(bronze, dir > 0 ? 1.08 : 0.78);
    const p = [[0.09 * s, 0.07, 0.13], [0.09 * s, -0.04, -0.17], [reach * 0.72, 0.2, -0.27], [reach * 0.68, 0.38, 0.05], [reach, 0.61, -0.18]].map(([x, y, z]) => [sx * x, by + y * s, z * s]);
    quadN(m, p[0], p[1], p[2], p[3], [-sx * 0.2 * dir, dir, 0.3 * dir], c);
    triN(m, p[3], p[2], p[4], [-sx * 0.2 * dir, dir, 0.3 * dir], c);
  } else for (const sx of [-1, 1]) {
    const arm = (t) => {
      const p = t < 0.55 ? t / 0.55 : (t - 0.55) / 0.45;
      const [a, b] = t < 0.55 ? [[0.09 * s, 0.07 * s, 0.13 * s], [reach * 0.68, 0.38 * s, 0.05 * s]] : [[reach * 0.68, 0.38 * s, 0.05 * s], [reach * 0.93, 0.5 * s, -0.05 * s]];
      return [sx * (a[0] + (b[0] - a[0]) * p), by + a[1] + (b[1] - a[1]) * p, a[2] + (b[2] - a[2]) * p];
    };
    const tipOf = (t) => [sx * Math.min(reach, 0.1 * s + (reach - 0.1 * s) * (0.12 + 1.0 * t)), by + (-0.02 + 0.64 * t ** 1.3) * s, (-0.17 - 0.09 * Math.sin(Math.PI * t) + 0.01 * t) * s];
    for (let k = 0; k < n; k++) {
      const lift = (p) => [p[0], p[1] - 0.004 * s * (k % 2), p[2] - 0.004 * s * (k % 2)];
      feather(lift(arm(k / n)), lift(arm(Math.min(1, (k + 1.12) / n))), lift(tipOf((k + 0.7) / n)), 0.075 * s, 1 - 0.1 * (k % 2));
    }
    for (let k = 0; k < 6; k++) {
      const up = (p, t = 0) => [p[0], p[1] + 0.012 * s, p[2] + 0.006 * s - t];
      const [a, b, e] = [arm(k / 6), arm((k + 1) / 6), tipOf((k + 0.5) / 6)];
      const c = arm((k + 0.5) / 6);
      feather(up(a), up(b), up(c.map((v, i) => v + (e[i] - v) * 0.42)), 0.03 * s, 1.18);
    }
    // The arm's own edge, round in front.
    for (let k = 0; k < 4; k++) bar(m, arm(k / 4), arm((k + 1) / 4), 0.028 * s * (1 - 0.12 * k), scale3(bronze, 1.05));
  }
  // The legs, on a rough stone of the bird's own bronze.
  for (const sx of level < 2 ? [-1, 1] : [0]) bar(m, [sx * 0.05 * s, ph + 0.05, 0.03 * s], [sx * 0.05 * s, by - 0.09 * s, 0.02 * s], 0.028 * s, scale3(bronze, 0.9));
  if (level === 0) {
    for (const sx of [-1, 1]) for (const a of [-0.5, 0, 0.5]) bar(m, [sx * 0.05 * s, ph + 0.055, 0.03 * s], [(sx * 0.05 + 0.06 * Math.sin(a)) * s, ph + 0.052, (0.03 + 0.07 * Math.cos(a)) * s], 0.014 * s, scale3(bronze, 1.1));
    box(m, [-0.13 * s, ph, -0.1 * s], [0.12 * s, ph + 0.05, 0.13 * s], scale3(bronze, 0.85), ['ny']);
    m.boxes = [[-P, 0, -P, P, ph, P], [-0.2 * s, ph, -0.3 * s, 0.2 * s, Math.min(h, by + 0.3 * s), 0.3 * s]];
  }
  return m;
}
