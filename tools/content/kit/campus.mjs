// Campus pieces (docs/map-briefs/st_johns, steps 7-10: DeVarne Hall, Lantern Hall, the chapel, the gym and pool):
// kit-prop families `seat` (pews, bleachers), `window` (stained glass), `table` (the altar), `cabinet` (the organ, a
// trophy case), `sign` (our own crest, an honours board), `roof` (the gym's vault bay) and `sport` (court lines, a
// wall hoop, a pool's lanes). All generated here from seeds: nothing downloaded, nothing drawn from a photograph, no
// writing, no real school's crest, flag or mark. The crest is the game's own (a shield party per chevron, two stars over
// an open book). Nothing glows, flickers or moves: stained glass is plain vertex colour, lit as any wall is.
//
// Frames: a piece stands on y = 0 centred on its footprint, x across, z its depth; a wall piece's back is on −z and its
// face +z unless it says otherwise. Pews face +z (the seat's front edge), a row of them steps back along −z.
//
// Level 1 keeps the outline (seats and backs; frame, mullions and a coarse grid of panes; ring and shield; case and
// cups as blocks); level 2 is a few boxes or one plate.

import { rng } from '../env/rng.mjs';
import { Mesh, bar, bare, box, cyl, hex, lathe, mix3, quad, quadN, scale3, tri, triN } from './geom.mjs';
import { woodTone } from './crate.mjs';
import { deskGroup, tableGroup } from './office.mjs';
import { detailCoords } from './glb.mjs';
import { clockFaceMesh } from './school.mjs';
import { castPlate, classPhoto, letters, rollOfNames } from './keepsakes.mjs';
import { cup, polishedPlate } from './polish.mjs';
import { face, stencil, stencilWidth } from './wear.mjs';

const TAU = Math.PI * 2;

/** A convex polygon [[x, y], …] (counter-clockwise seen from +z) in the plane z, facing +z (`dir` 1) or −z (−1). */
function wallPoly(m, pts, z, dir, colour) {
  const P = pts.map(([x, y]) => [x, y, z]);
  for (let i = 1; i + 1 < P.length; i++) triN(m, P[0], P[i], P[i + 1], [0, 0, dir], colour);
}

/** A convex polygon [[x, z], …] at height y facing up. */
function floorPoly(m, pts, y, colour) {
  const P = pts.map(([x, z]) => [x, y, z]);
  for (let i = 1; i + 1 < P.length; i++) triN(m, P[0], P[i], P[i + 1], [0, 1, 0], colour);
}

/** A flat band along the polyline `pts` ([[x, y], …]) `w` wide (centred), in the plane z facing `dir`. */
function wallBand(m, pts, w, z, dir, colour) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const L = Math.hypot(x1 - x0, y1 - y0) || 1;
    const nx = (-(y1 - y0) / L) * (w / 2);
    const ny = ((x1 - x0) / L) * (w / 2);
    quadN(m, [x0 - nx, y0 - ny, z], [x1 - nx, y1 - ny, z], [x1 + nx, y1 + ny, z], [x0 + nx, y0 + ny, z], [0, 0, dir], colour);
  }
}

/** A flat band along the polyline `pts` ([[x, z], …]) `w` wide, at height y facing up. */
function floorBand(m, pts, w, y, colour) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[i + 1];
    const L = Math.hypot(x1 - x0, z1 - z0) || 1;
    const nx = (-(z1 - z0) / L) * (w / 2);
    const nz = ((x1 - x0) / L) * (w / 2);
    quadN(m, [x0 - nx, y, z0 - nz], [x1 - nx, y, z1 - nz], [x1 + nx, y, z1 + nz], [x0 + nx, y, z0 + nz], [0, 1, 0], colour);
  }
}

/** Points of an arc round (cx, cy) from a0 to a1 (radians), n pieces. */
const arcPts = (cx, cy, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => [cx + r * Math.cos(a0 + ((a1 - a0) * i) / n), cy + r * Math.sin(a0 + ((a1 - a0) * i) / n)]);

/** Whether [x, y] is inside the convex polygon `pts` (counter-clockwise). */
function inside(pts, x, y) {
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[(i + 1) % pts.length];
    if ((bx - ax) * (y - ay) - (by - ay) * (x - ax) < -1e-9) return false;
  }
  return true;
}

/**
 * A polygon seen whole from its first corner ([[x, y], …], either way round) in the plane z, facing `dir`:
 * wallPoly with its corners shared, so a window full of panes stays within its file's bytes.
 */
function wallFan(m, pts, z, dir, colour) {
  let area = 0;
  pts.forEach(([x, y], i) => (area += x * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * y));
  const id = pts.map(([x, y]) => m.vertex([x, y, z], [0, 0, dir], [0, 0], colour));
  for (let i = 1; i + 1 < id.length; i++) {
    if (area * dir > 0) m.tri(id[0], id[i], id[i + 1]);
    else m.tri(id[0], id[i + 1], id[i]);
  }
}

/**
 * A light under a pointed (equilateral) arch: `half` metres either side of cx, from y up to `spring`, the head's two arcs
 * of `seg` pieces struck from the springings; `off` metres smaller all round. [[x, y], …], counter-clockwise from the
 * lower left corner.
 */
function pointedLight(cx, half, y, spring, seg, off = 0) {
  const [r, a] = [2 * half - off, half - off];
  const lift = Math.acos(half / r);
  return [[cx - a, y + off], [cx + a, y + off], ...arcPts(cx - half, spring, r, 0, lift, seg), ...arcPts(cx + half, spring, r, Math.PI - lift, Math.PI, seg).slice(1)];
}

// ---------------------------------------------------------------- pews

/**
 * A church pew, or rows of them (`rows`, `pitch` m apart, stepping back along −z from the front row at +z). Each pew:
 * a plank seat 0.45 m up on solid bench ends with a rounded top, a high panelled back leaning a little, a book ledge
 * on the back's rear for the row behind, a kneeler rail low in front of it. Settings `g`: `rows`, `pitch`, `depth`
 * (one pew, m). `look`: `wood`, `jitter`, `grime`. Collides as one box a pew (the rows' boxes, `bounds: "within"`).
 */
export function pewMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const X = w / 2;
  const rows = g.rows ?? 1;
  const pitch = g.pitch ?? 0.95;
  const pd = g.depth ?? 0.62;
  const r = rng(seed);
  const m = new Mesh();
  const wood = hex(look.wood ?? '#4a2e1c');
  const boxes = [];
  for (let i = 0; i < rows; i++) {
    const zc = d / 2 - pd / 2 - i * pitch;
    // (The kneeler reaches 0.28 m behind the last pew: the size's depth allows for it.)
    const zf = zc + pd / 2;
    const zb = zc - pd / 2;
    boxes.push([-X, 0, zb, X, h, zf]);
    const tone = woodTone(wood, r, look, seed + i);
    if (level >= 2) {
      box(m, [-X, 0, zb], [X, h, zb + 0.12], tone, ['ny']);
      box(m, [-X, 0.3, zb + 0.12], [X, 0.45, zf], tone, ['ny']);
      continue;
    }
    const seatY = 0.45;
    // The seat, and the apron under its front.
    box(m, [-X + 0.06, seatY - 0.05, zb + 0.1], [X - 0.06, seatY, zf - 0.04], tone, level === 0 ? [] : ['ny']);
    box(m, [-X + 0.06, seatY - 0.16, zf - 0.08], [X - 0.06, seatY - 0.05, zf - 0.05], tone, ['ny', 'py']);
    // The back, leaning a little (top 0.06 m back of its foot), panelled on its face.
    const b0 = zb + 0.12;
    quadN(m, [-X + 0.06, seatY, b0], [X - 0.06, seatY, b0], [X - 0.06, h - 0.04, b0 - 0.06], [-X + 0.06, h - 0.04, b0 - 0.06], [0, 0.06, 1], tone);
    quadN(m, [-X + 0.06, seatY - 0.3, b0 - 0.05], [X - 0.06, seatY - 0.3, b0 - 0.05], [X - 0.06, h - 0.04, b0 - 0.11], [-X + 0.06, h - 0.04, b0 - 0.11], [0, 0.06, -1], scale3(wood, 0.9));
    box(m, [-X + 0.04, h - 0.05, b0 - 0.13], [X - 0.04, h, b0 + 0.01], tone, ['ny']);
    if (level === 0) {
      // Panel mouldings on the back's face: thin raised stiles.
      const n = Math.max(2, Math.round(w / 0.9));
      for (let k = 1; k < n; k++) {
        const x = -X + (w * k) / n;
        quadN(m, [x - 0.015, seatY + 0.05, b0 + 0.004], [x + 0.015, seatY + 0.05, b0 + 0.004], [x + 0.015, h - 0.1, b0 - 0.051], [x - 0.015, h - 0.1, b0 - 0.051], [0, 0.06, 1], scale3(wood, 0.75));
      }
      // The book ledge on the rear, and the kneeler in front of the row behind (low, on −z).
      box(m, [-X + 0.06, h - 0.32, zb], [X - 0.06, h - 0.29, b0 - 0.1], scale3(wood, 1.05), []);
      box(m, [-X + 0.06, 0.08, zb - 0.28], [X - 0.06, 0.16, zb - 0.12], tone, ['ny']);
    }
    // Bench ends: a solid board each side, its top rounded into a scroll (a few steps); a long pew stands on one more
    // about every 3.6 m.
    const spans = Math.max(1, Math.round(w / 3.6));
    for (let s = 0; s <= spans; s++) {
      const x0 = -X + ((w - 0.06) * s) / spans;
      const x1 = x0 + 0.06;
      // (A board in the middle stands 1.5 cm back: the ledge and the seat run through it.)
      const back = s > 0 && s < spans ? 0.015 : 0;
      const z0 = zb + back;
      const z1 = zf - back;
      box(m, [x0, 0, z0], [x1, h - 0.15, z1], tone, ['ny']);
      const steps = level === 0 ? 4 : 1;
      for (let k = 0; k < steps; k++) {
        const t0 = k / steps;
        const t1 = (k + 1) / steps;
        const ya = h - 0.15 + 0.15 * Math.sin((t0 * Math.PI) / 2);
        const yb = h - 0.15 + 0.15 * Math.sin((t1 * Math.PI) / 2);
        box(m, [x0, h - 0.15, z0 + (z1 - z0) * (1 - t1) * 0.6], [x1, (ya + yb) / 2 + 0.0001, z0 + (z1 - z0) * (1 - t0) * 0.6], tone, ['ny']);
      }
    }
  }
  if (rows > 1 && level === 0) m.boxes = boxes;
  return m;
}

// ---------------------------------------------------------------- stained glass

/**
 * A stained-glass window drawn on both faces of the wall it is set in: the prop's depth is the wall's thickness and a
 * little more, so its ±z faces stand a hair proud of the wall's two faces (the wall is solid behind it: a window you
 * look at, not through). Each face: a stone surround, the lights filled with small panes of our own colours between
 * dark leading, a mullion and tracery. Shapes (`shape`): 'lancet' (a pointed arch on straight jambs, two lights under
 * a round tracery eye) and 'rose' (a wheel: a ring of petals round a round centre). `look`: `glass` (comma-separated
 * hex, the main colours), `fleck` (a few panes in these), `lead`, `stone`. Steady colours: no glow, nothing moves.
 * Collides as nothing (the wall it is set in does).
 */
export function stainedGlassMesh(seed, size, g, look, level) {
  if (g.shape === 'great') return greatWindowMesh(seed, size, g, look, level);
  if (g.shape === 'rose' && g.ring === 'deep') return deepRoseMesh(seed, size, g, look, level);
  if (g.shape === 'rose_arch') return archedRoseMesh(seed, size, g, look, level);
  if (g.shape === 'shields') return shieldLightsMesh(seed, size, g, look, level);
  const [w, hs, d] = size;
  // The shape stops a little under the size's top (its surround stands proud of the outline).
  const h = g.shape === 'rose' ? hs : hs - 0.08;
  const m = new Mesh();
  const r = rng(seed);
  const glass = (look.glass ?? '#1f3f8f,#27509e,#173273').split(',').map((c) => hex(c.trim()));
  const fleck = (look.fleck ?? '#b8862b,#8e2a2a,#3d7a46').split(',').map((c) => hex(c.trim()));
  const lead = hex(look.lead ?? '#26282c');
  const stone = hex(look.stone ?? '#d6d0c2');
  const band = g.surround ?? 0.18;
  const pane = g.pane ?? [0.22, 0.3];
  // Colours drawn once (the same pattern on both faces, mirrored).
  const colours = [];
  const pick = () => (r.next() < (g.flecks ?? 0.08) ? fleck[Math.floor(r.next() * fleck.length)] : scale3(glass[Math.floor(r.next() * glass.length)], 0.85 + r.next() * 0.3));
  for (let i = 0; i < 4096; i++) colours.push(pick());
  const shape = g.shape ?? 'lancet';
  for (const dir of [1, -1]) {
    const z = dir * (d / 2 - 0.025);
    const zs = z + dir * 0.012;
    // Mirrored on the back face, so the pattern reads the same from either side as a real window does.
    const fx = (x) => x * dir;
    const lights = [];
    const tracery = [];
    if (shape === 'rose') {
      const R = Math.min(w, h) / 2;
      const cy = h / 2;
      const seg = level === 0 ? 32 : 16;
      const outline = arcPts(0, cy, R - band, 0, TAU, seg).slice(0, seg);
      // The surround: a ring.
      const ring = arcPts(0, cy, R - band / 2, 0, TAU, seg);
      wallBand(m, ring.map(([x, y]) => [fx(x), y]), band, zs, dir, stone);
      if (level < 2) {
        // Petals: spokes from a round centre to the ring, and a smaller ring round the centre.
        const spokes = g.spokes ?? 12;
        for (let k = 0; k < spokes; k++) {
          const a = (k / spokes) * TAU;
          tracery.push([[0.26 * R * Math.cos(a), cy + 0.26 * R * Math.sin(a)], [(R - band) * Math.cos(a), cy + (R - band) * Math.sin(a)]]);
        }
        tracery.push(arcPts(0, cy, 0.26 * R, 0, TAU, seg / 2));
        tracery.push(arcPts(0, cy, 0.62 * R, 0, TAU, seg));
      }
      lights.push(outline);
    } else {
      // A pointed (equilateral) arch: two arcs of radius `w - 2 band` from the far springings.
      const ix = w / 2 - band;
      const spring = h - band - ix * Math.sqrt(3);
      const seg = level === 0 ? 10 : 4;
      const outline = [[-ix, band], [ix, band], [ix, spring], ...arcPts(-ix, spring, 2 * ix, 0, Math.PI / 3, seg).slice(1), ...arcPts(ix, spring, 2 * ix, (2 * Math.PI) / 3, Math.PI, seg).slice(1)];
      // The surround: jambs, sill and the arch, a band outside the outline.
      const ox = w / 2 - band / 2;
      const outer = [[-ox, band / 2], [ox, band / 2], [ox, spring], ...arcPts(-ox, spring, 2 * ox, 0, Math.PI / 3, seg).slice(1), ...arcPts(ox, spring, 2 * ox, (2 * Math.PI) / 3, Math.PI, seg).slice(1), [-ox, band / 2]];
      wallBand(m, outer.map(([x, y]) => [fx(x), y]), band, zs, dir, stone);
      if (level < 2) {
        // A mullion up the middle to the springing, and a round eye in the head over two pointed lights.
        const eyeR = ix * 0.42;
        const eyeY = spring + ix * 0.95;
        tracery.push([[0, band], [0, spring + ix * 0.35]]);
        tracery.push(arcPts(0, eyeY, eyeR, 0, TAU, level === 0 ? 16 : 8));
        tracery.push(arcPts(ix / 2 + ix / 2, spring, ix, Math.PI, (2 * Math.PI) / 3 - 0.05, 5));
        tracery.push(arcPts(-ix / 2 - ix / 2, spring, ix, 0, Math.PI / 3 + 0.05, 5));
        // A transom bar or two across the lights.
        for (const t of g.bars ?? [0.33, 0.66]) tracery.push([[-ix, band + (spring - band) * t], [ix, band + (spring - band) * t]]);
      }
      lights.push(outline);
    }
    // Leading behind the panes: the whole light in the lead colour.
    for (const L of lights) wallPoly(m, L.map(([x, y]) => [fx(x), y]), z + dir * 0.002, dir, lead);
    // The panes: a grid, each pane inside the light drawn a little smaller than its cell (the leading between).
    const [pw, ph] = level === 0 ? pane : level === 1 ? [pane[0] * 2.5, pane[1] * 2.5] : [w, h];
    let ci = 0;
    if (level < 2) {
      const L = lights[0];
      for (let y = 0; y < h; y += ph) {
        for (let x = -w / 2; x < w / 2; x += pw) {
          const c = colours[ci++ % colours.length];
          const gap = level === 0 ? 0.018 : 0.03;
          const x0 = x + gap;
          const x1 = x + pw - gap;
          const y0 = y + gap;
          const y1 = y + ph - gap;
          if (![[x0, y0], [x1, y0], [x1, y1], [x0, y1]].every(([a, b]) => inside(L, a, b))) continue;
          quadN(m, [fx(x0), y0, z + dir * 0.006], [fx(x1), y0, z + dir * 0.006], [fx(x1), y1, z + dir * 0.006], [fx(x0), y1, z + dir * 0.006], [0, 0, dir], c);
        }
      }
    } else {
      // Far: one colour over the leading.
      const mean = glass.reduce((a, c) => [a[0] + c[0] / glass.length, a[1] + c[1] / glass.length, a[2] + c[2] / glass.length], [0, 0, 0]);
      wallPoly(m, lights[0].map(([x, y]) => [fx(x), y]), z + dir * 0.006, dir, mix3(mean, lead, 0.3));
    }
    // Tracery and mullions in stone over the panes.
    for (const t of tracery) wallBand(m, t.map(([x, y]) => [fx(x), y]), 0.07, z + dir * 0.01, dir, scale3(stone, 0.95));
  }
  return m;
}

/**
 * The Rose Window's deep ring (`ring: "deep"`, St. Jasper's Aldergrove Hall, the owner's photo 5: a round window set deep
 * in a thick moulded stone ring, a stone cross through it): a window set proud of its wall's face, not drawn on both
 * faces. Its back (−z) stands against the wall; from there the glass sits a little forward, and the ring steps out in
 * three mouldings (a chamfer, a hollow, a broad roll) to its front (+z), the full depth in front of the glass. A cross of
 * stone bars through the glass and a small round boss where they meet (`tracery: "cross"`), or a stone plate with four round lobes cut through it (`"quatrefoil"`). The back is the glass's
 * leading and a flat ring only (the wall hides it). Collides as nothing.
 */
function deepRoseMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const r = rng(seed);
  const glass = (look.glass ?? '#1f3f8f,#27509e,#173273').split(',').map((c) => hex(c.trim()));
  const fleck = (look.fleck ?? '#b8862b,#8e2a2a,#3d7a46').split(',').map((c) => hex(c.trim()));
  const lead = hex(look.lead ?? '#26282c');
  const stone = hex(look.stone ?? '#d6d0c2');
  const R = Math.min(w, h) / 2;
  const cy = h / 2;
  const seg = level === 0 ? 32 : level === 1 ? 16 : 8;
  const zb = -d / 2 + 0.01;
  const zf = d / 2 - 0.01;
  const zg = zb + d * 0.2;
  // The mouldings from the outside in: [inner radius, front z]. The broad roll first, then a hollow, then a chamfer.
  // (Slimmer round a quatrefoil, so that its four lobes are read from the ground.)
  const foil = g.tracery === 'quatrefoil';
  const steps = [
    [R * (foil ? 0.88 : 0.84), zf],
    [R * (foil ? 0.83 : 0.74), zg + (zf - zg) * 0.62],
    [R * (foil ? 0.78 : 0.66), zg + (zf - zg) * 0.3],
  ];
  const Rg = steps[steps.length - 1][0];
  // The outer face of the ring, wall to front.
  cyl(m, 2, 0, cy, zb, zf, R, seg, stone);
  let outer = R;
  steps.forEach(([ri, zt], k) => {
    const tone = scale3(stone, 1 - k * 0.07);
    annulus2(m, 0, cy, zt, ri, outer, seg, 1, tone);
    const next = steps[k + 1]?.[1] ?? zg;
    cyl(m, 2, 0, cy, next, zt, ri, seg, scale3(tone, 0.86), { inside: true });
    outer = ri;
  });
  // The back: a flat ring and the leading (hidden by the wall it stands on).
  annulus2(m, 0, cy, zb, Rg, R, seg, -1, stone);
  const circle = arcPts(0, cy, Rg, 0, TAU, seg).slice(0, seg);
  wallPoly(m, [...circle].reverse(), zb, -1, lead);
  // The glass: the leading, then small panes in a grid inside the circle.
  wallPoly(m, circle, zg, 1, lead);
  if (level < 2) {
    const pane = g.pane ?? [0.22, 0.22];
    const [pw, ph] = level === 0 ? pane : [pane[0] * 2.5, pane[1] * 2.5];
    const gap = level === 0 ? 0.02 : 0.03;
    for (let y = cy - Rg; y < cy + Rg; y += ph) {
      for (let x = -Rg; x < Rg; x += pw) {
        const c = r.next() < (g.flecks ?? 0.08) ? fleck[Math.floor(r.next() * fleck.length)] : scale3(glass[Math.floor(r.next() * glass.length)], 0.85 + r.next() * 0.3);
        const [x0, x1, y0, y1] = [x + gap, x + pw - gap, y + gap, y + ph - gap];
        if (![[x0, y0], [x1, y0], [x1, y1], [x0, y1]].every(([a, b]) => Math.hypot(a, b - cy) < Rg - 0.02)) continue;
        quadN(m, [x0, y0, zg + 0.004], [x1, y0, zg + 0.004], [x1, y1, zg + 0.004], [x0, y1, zg + 0.004], [0, 0, 1], c);
      }
    }
  } else {
    const mean = glass.reduce((a, c) => [a[0] + c[0] / glass.length, a[1] + c[1] / glass.length, a[2] + c[2] / glass.length], [0, 0, 0]);
    wallPoly(m, circle, zg + 0.004, 1, mix3(mean, lead, 0.3));
  }
  // The cross: two stone bars through the glass, and a round boss where they meet.
  if (g.tracery === 'cross') {
    const t = R * 0.07;
    // The bars stop just inside the ring's bore and short of its innermost moulding's face (no coplanar layers).
    const zt = zg + (zf - zg) * 0.24;
    const tone = scale3(stone, 0.95);
    const L = Rg - 0.004;
    box(m, [-t, cy - L, zg], [t, cy + L, zt], tone, ['nz']);
    box(m, [-L, cy - t, zg], [-t, cy + t, zt], tone, ['nz']);
    box(m, [t, cy - t, zg], [L, cy + t, zt], tone, ['nz']);
    if (level < 2) cyl(m, 2, 0, cy, zg, zt + 0.04, R * 0.16, Math.max(8, seg / 2), tone, { caps: '1' });
  }
  // The quatrefoil: a stone plate with four round lobes cut through it, their cusps between them.
  if (foil) {
    const [c, q] = [Rg * 0.54, Rg * 0.42];
    const zt = zg + (zf - zg) * 0.24;
    const tone = scale3(stone, 0.95);
    const n = level === 0 ? 14 : level === 1 ? 8 : 3;
    const edge = [];
    for (let i = 0; i < 4 * n; i++) {
      const at = Math.PI / 4 + (i * Math.PI) / (2 * n);
      const f = ((i % n) * Math.PI) / (2 * n) - Math.PI / 4;
      const reach = c * Math.cos(f) + Math.sqrt(Math.max(0, q * q - (c * Math.sin(f)) ** 2));
      edge.push([Math.cos(at), Math.sin(at), reach]);
    }
    const O = Rg - 0.004;
    edge.forEach(([x0, y0, r0], i) => {
      const [x1, y1, r1] = edge[(i + 1) % edge.length];
      const [a, b] = [[x0 * r0, cy + y0 * r0], [x1 * r1, cy + y1 * r1]];
      quadN(m, [...a, zt], [x0 * O, cy + y0 * O, zt], [x1 * O, cy + y1 * O, zt], [...b, zt], [0, 0, 1], tone);
      // The cut's side, facing into the lobe.
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const l = Math.hypot(dx, dy);
      quadN(m, [...a, zg], [...a, zt], [...b, zt], [...b, zg], [-dy / l, dx / l, 0], scale3(tone, 0.8));
    });
  }
  return m;
}

/**
 * The Rose Window in an Arch (`shape: "rose_arch"`, a great chapel's end wall seen from its garden): from inside (−z)
 * the Rose Window as it is (`radius` its ring's, `centre` its middle over the foot; `pattern`: the rose whose panes it
 * repeats), from outside (+z) a wider wheel (`outer`; `outerCentre` its own middle over the foot, higher where a roof leans
 * against the wall) of twelve petals deeper in the stone, as a splayed window has it:
 * raised spokes from a round boss, a round moulding, a ring of dressed stones of two lengths, and round it all a tall
 * pointed arch in two steps on straight legs (`arch` { inside: half its clear width, band, spring, rise }), its foot on
 * whatever roof or ledge is below. `wall`: how thick the wall between the two faces is; the wall is solid behind it.
 * Steady colours, nothing glows. Collides as nothing. Faces of one colour in one plane share their corners: a third of
 * the file.
 */
function archedRoseMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const glass = (look.glass ?? '#1f3f8f,#27509e,#173273').split(',').map((c) => hex(c.trim()));
  const fleck = (look.fleck ?? '#b8862b,#8e2a2a,#3d7a46').split(',').map((c) => hex(c.trim()));
  const lead = hex(look.lead ?? '#26282c');
  const stone = hex(look.stone ?? '#d6d0c2');
  const [band, spokes] = [g.surround, g.spokes ?? 12];
  let [R, cy] = [g.radius, g.centre];
  const zw = (g.wall ?? 0.5) / 2;
  let Rg = R - band;
  const seg = level === 0 ? 32 : level === 1 ? 16 : 12;
  const mean = glass.reduce((a, c) => [a[0] + c[0] / glass.length, a[1] + c[1] / glass.length, a[2] + c[2] / glass.length], [0, 0, 0]);
  /** A disc in the plane z facing `dir`. */
  const disc = (z, r, n, dir, colour) => {
    const id = arcPts(0, cy, r, 0, TAU, n).slice(0, n).map(([x, y]) => m.vertex([dir * x, y, z], [0, 0, dir], [0, 0], colour));
    for (let k = 1; k + 1 < n; k++) m.tri(id[0], id[k], id[k + 1]);
  };
  /** A ring in the plane z facing `dir`, radii r0 to r1. */
  const ring = (z, r0, r1, n, dir, colour) => {
    const id = arcPts(0, cy, 1, 0, TAU, n).map(([c, y]) => [r0, r1].map((r) => m.vertex([dir * c * r, cy + (y - cy) * r, z], [0, 0, dir], [0, 0], colour)));
    for (let k = 0; k < n; k++) m.quad(id[k][0], id[k][1], id[k + 1][1], id[k + 1][0]);
  };
  /** A round wall from z0 out to z1 at radius r, smooth, seen from outside it (`out` 1) or from within (−1). */
  const tube = (r, z0, z1, n, out, colour) => {
    const id = arcPts(0, 0, 1, 0, TAU, n).map(([c, s]) => [z0, z1].map((z) => m.vertex([c * r, cy + s * r, z], [c * out, s * out, 0], [0, 0], colour)));
    for (let k = 0; k < n; k++) {
      const q = [id[k][0], id[k + 1][0], id[k + 1][1], id[k][1]];
      m.quad(...(out > 0 ? q : q.reverse()));
    }
  };

  // ---- from inside: the Rose Window's own wheel, flat stonework
  const zi = zw + 0.069;
  disc(-(zi + 0.0025), Rg, seg, -1, level === 2 ? mix3(mean, lead, 0.3) : lead);
  ring(-(zi + 0.015), Rg, R, seg, -1, stone);
  if (level < 2) {
    const pr = rng(g.pattern ?? seed);
    const circle = arcPts(0, cy, Rg, 0, TAU, seg).slice(0, seg);
    const [pw, ph] = level === 0 ? g.pane : g.pane.map((v) => v * 2.5);
    const gap = level === 0 ? 0.0225 : 0.0375;
    for (let y = cy - R; y < cy + R; y += ph) {
      for (let x = -R; x < R; x += pw) {
        const c = pr.next() < (g.flecks ?? 0.08) ? fleck[Math.floor(pr.next() * fleck.length)] : scale3(glass[Math.floor(pr.next() * glass.length)], 0.85 + pr.next() * 0.3);
        const [x0, x1, y0, y1] = [x + gap, x + pw - gap, y + gap, y + ph - gap];
        if (![[x0, y0], [x1, y0], [x1, y1], [x0, y1]].every(([p, q]) => inside(circle, p, q))) continue;
        const z = -(zi + 0.0075);
        quadN(m, [-x0, y0, z], [-x1, y0, z], [-x1, y1, z], [-x0, y1, z], [0, 0, -1], c);
      }
    }
    const tone = scale3(stone, 0.95);
    const z = -(zi + 0.0125);
    for (let k = 0; k < spokes; k++) {
      const a = (k / spokes) * TAU;
      wallBand(m, [[0.26 * R * Math.cos(a), cy + 0.26 * R * Math.sin(a)], [Rg * Math.cos(a), cy + Rg * Math.sin(a)]], 0.0875, z, -1, tone);
    }
    ring(z, 0.26 * R - 0.044, 0.26 * R + 0.044, seg / 2, -1, tone);
    ring(z, 0.62 * R - 0.044, 0.62 * R + 0.044, seg, -1, tone);
  }

  // ---- from outside: the wider wheel, its glass a hand's breadth behind its round moulding
  R = g.outer ?? R;
  cy = g.outerCentre ?? cy;
  Rg = R - band;
  const zg = zw + 0.05;
  const zm = zw + 0.17;
  disc(zg, Rg, seg, 1, level === 2 ? mix3(mean, lead, 0.3) : lead);
  ring(zm, Rg, R, seg, 1, stone);
  tube(Rg, zg, zm, seg, -1, scale3(stone, 0.72));
  if (level < 2) {
    if (level === 0) tube(R, zw, zm, seg, 1, scale3(stone, 0.86));
    // Petals between the spokes: two panes in the inner ring, four in the outer, blues with gold and red at the tips.
    const [w, zs, tone] = [0.06, zg + 0.07, scale3(stone, 0.95)];
    const at = (k, r, o, z) => {
      const [c, s] = [Math.cos((k / spokes) * TAU), Math.sin((k / spokes) * TAU)];
      return [c * r - s * o, cy + s * r + c * o, z];
    };
    const e = w + 0.025;
    for (let k = 0; k < spokes; k++) {
      const blue = (i) => scale3(glass[(k + i) % glass.length], 0.74);   // (by day, a window's glass is dark from outside)
      const pane = (from, to, r0, r1, c) => quadN(m, at(...from(r0)), at(...from(r1)), at(...to(r1)), at(...to(r0)), [0, 0, 1], c);
      const left = (r) => [k, r, e, zg + 0.005];
      const right = (r) => [k + 1, r, -e, zg + 0.005];
      const [before, after] = [(r) => [k + 0.5, r, -0.014, zg + 0.005], (r) => [k + 0.5, r, 0.014, zg + 0.005]];
      if (level === 0) {
        pane(left, right, 0.24 * R, 0.42 * R, scale3(blue(0), 1.15));
        pane(left, right, 0.435 * R, 0.6 * R, blue(1));
        for (const [p, q, i] of [[left, before, 0], [after, right, 1]]) {
          pane(p, q, 0.65 * R, 0.775 * R, blue(2 + i));
          pane(p, q, 0.79 * R, Rg - 0.02, (2 * k + i) % 3 ? scale3(blue(i), 1.25) : scale3(fleck[k % 2], 0.8));
        }
      } else {
        pane(left, right, 0.24 * R, 0.6 * R, blue(0));
        pane(left, right, 0.65 * R, Rg - 0.02, blue(1));
      }
      quadN(m, at(k, 0.12 * R, -w, zs), at(k, Rg, -w, zs), at(k, Rg, w, zs), at(k, 0.12 * R, w, zs), [0, 0, 1], tone);
      if (level > 0) continue;
      const [c, s] = [Math.cos((k / spokes) * TAU), Math.sin((k / spokes) * TAU)];
      for (const o of [-1, 1]) quadN(m, at(k, 0.17 * R, o * w, zg), at(k, Rg, o * w, zg), at(k, Rg, o * w, zs), at(k, 0.17 * R, o * w, zs), [-s * o, c * o, 0], scale3(stone, 0.7));
    }
    ring(zs - 0.004, 0.6 * R, 0.65 * R, seg, 1, tone);
    if (level === 0) tube(0.17 * R, zg, zs + 0.05, 12, 1, scale3(stone, 0.8));
    disc(zs + 0.05, 0.17 * R, 12, 1, tone);
  }
  // The ring of dressed stones round it, a long one, a short one.
  const r = rng(seed);
  const stones = level === 0 ? 24 : 12;
  const zr = zw + 0.1;
  if (level < 2) {
    for (let k = 0; k < stones; k++) {
      const [a0, a1] = [(k / stones) * TAU, ((k + 1) / stones) * TAU];
      const out = R + (k % 2 ? 0.3 : 0.4);
      const P = (a, q, z) => [q * Math.cos(a), cy + q * Math.sin(a), z];
      const own = scale3(stone, (k % 2 ? 0.86 : 0.97) + r.next() * 0.07);
      const am = (a0 + a1) / 2;
      quadN(m, P(a0, R, zr), P(a1, R, zr), P(a1, out, zr), P(a0, out, zr), [0, 0, 1], own);
      if (level > 0) continue;
      quadN(m, P(a0, out, zw), P(a1, out, zw), P(a1, out, zr), P(a0, out, zr), [Math.cos(am), Math.sin(am), 0], scale3(own, 0.8));
      if (!(k % 2)) for (const [a, d] of [[a0, -1], [a1, 1]]) quadN(m, P(a, R + 0.3, zw), P(a, out, zw), P(a, out, zr), P(a, R + 0.3, zr), [-Math.sin(a) * d, Math.cos(a) * d, 0], scale3(own, 0.8));
    }
  } else ring(zr, R, R + 0.35, seg, 1, stone);
  // The pointed arch: legs in courses, then its two arcs, struck from two points `d` past the middle, in stones of one length.
  const { inside: X, band: B, spring, rise } = g.arch;
  const d = (rise * rise - X * X) / (2 * X);
  const [legs, arcs] = level === 0 ? [5, 13] : level === 1 ? [1, 7] : [1, 4];
  const n = legs + arcs;
  const at = (s, o, i) => {
    if (i <= legs) return [s * (X + o), (spring * i) / legs];
    const a = (Math.acos(d / (X + d + o)) * (i - legs)) / arcs;
    return [s * ((X + d + o) * Math.cos(a) - d), spring + (X + d + o) * Math.sin(a)];
  };
  const step = level === 0 ? B * 0.4 : 0;
  const [z1, z2] = [zw + 0.09, zw + 0.18];
  for (const s of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      const own = scale3(stone, 0.9 + r.next() * 0.14);
      const Q = (o, k, z) => [...at(s, o, k), z];
      const [p, q] = [at(s, 0, i), at(s, 0, i + 1)];
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      // (Towards the arch's middle, level with the stone.)
      const [ix, iy] = [(-s * (q[1] - p[1])) / L, (s * (q[0] - p[0])) / L];
      quadN(m, Q(step, i, z2), Q(step, i + 1, z2), Q(B, i + 1, z2), Q(B, i, z2), [0, 0, 1], own);
      quadN(m, Q(B, i, zw), Q(B, i + 1, zw), Q(B, i + 1, z2), Q(B, i, z2), [-ix, -iy, 0], scale3(own, 0.8));
      quadN(m, Q(step, i, step ? z1 : zw), Q(step, i + 1, step ? z1 : zw), Q(step, i + 1, z2), Q(step, i, z2), [ix, iy, 0], scale3(own, 0.74));
      if (!step) continue;
      quadN(m, Q(0, i, z1), Q(0, i + 1, z1), Q(step, i + 1, z1), Q(step, i, z1), [0, 0, 1], scale3(own, 0.93));
      quadN(m, Q(0, i, zw), Q(0, i + 1, zw), Q(0, i + 1, z1), Q(0, i, z1), [ix, iy, 0], scale3(own, 0.76));
      if (!i) continue;
      const [e, k] = [Q(step, i, z2 + 0.004), Q(B, i, z2 + 0.004)];
      const [tx, ty] = [((k[1] - e[1]) / (B - step)) * 0.012, (-(k[0] - e[0]) / (B - step)) * 0.012];
      quadN(m, [e[0] - tx, e[1] - ty, e[2]], [k[0] - tx, k[1] - ty, k[2]], [k[0] + tx, k[1] + ty, k[2]], [e[0] + tx, e[1] + ty, e[2]], [0, 0, 1], scale3(stone, 0.55));
    }
  }
  return m;
}

// >>> great window
/**
 * The Great Window (`shape: "great"`, St. Jasper's chapel: one tall round-headed window a bay between the buttresses,
 * and the great window of the front): it fills a real opening in a thick wall (a wall block's Grand arch or Gate arch
 * doorway raised to the sill), so its glass sits deep in the stone. A stone frame round the light, `lights` tall lights
 * between dark mullions, and pieced glass: from outside (+z) dark pieces of glass in a pale matrix, from inside (−z)
 * the same pieces bright between dark leading. The light: `light` ([width, height, spring]; absent, the family's size),
 * straight jambs to `spring` and a round head over them; `depth`: the frame's, where the family is deeper.
 *
 * `point`: a soft point to the light, its two arcs struck that far past the middle; the frame fills the round head of
 * the opening. With a `ring` the whole window has the point: light, frame, splay and stones run side by side.
 *
 * `ring` ({ open, wall, band, proud }): the opening's own stonework, for one wider than a wall block can cut round: a
 * smooth splay from the wall's faces (`wall` apart) in to the frame, `open` metres from the middle at the faces, and a
 * band of dressed stones round it on both faces, `band` wide, a keystone at the top. The wall itself may then stand in
 * steps round the head: the band covers every step whose corners lie between the opening's edge and the band's.
 *
 * `figures`: from inside, glass with pictures in it instead of the pieced one (figuredGlass); the outside is that of the
 * look whose seed is `figures.outside`, piece for piece.
 *
 * Collides as one box as deep as the glass, as wide and high as the light (`solid`: another width and height), the frame round it and the mullions.
 */
function greatWindowMesh(seed, size, g, look, level) {
  const [sw, sh] = size;
  const d = g.depth ?? size[2];
  const [w, h, spring] = g.light ?? [sw, sh, sh - sw / 2];
  const m = new Mesh();
  const r = rng(g.figures?.outside ?? seed);
  const jewel = (look.glass ?? '#f2b84b,#ffd978,#c8322c,#3f9e58,#2f5fd0,#7b56c4').split(',').map((c) => hex(c.trim()));
  const matrix = hex(look.matrix ?? '#b3a78f');
  const lead = hex(look.lead ?? '#1c1a1b');
  const stone = hex(look.stone ?? '#cfc5b0');
  const bar_ = hex(look.bar ?? '#33261f');
  const X = w / 2;
  const band = g.frame ?? 0.2;
  const ix = X - band;
  const y0 = band * 0.7;
  const seg = level === 0 ? 18 : level === 1 ? 10 : 6;
  // The light's outline inside the frame, and the frame's outer edge: jambs, then the head.
  const pt = g.point ?? 0;
  const R = ix + pt;
  const outline = (half, y, p) => {
    const lift = Math.acos(p / (half + p));
    return [[-half, y], [half, y], ...arcPts(-p, spring, half + p, 0, lift, seg / 2), ...arcPts(p, spring, half + p, Math.PI - lift, Math.PI, seg / 2).slice(1)];
  };
  const inner = outline(ix, y0, pt);
  const outer = outline(X, 0, g.ring ? pt : 0);
  const zf = d / 2;
  const zg = d * 0.12;
  for (const dir of [1, -1]) {
    // The frame's face, and its splay in to the glass.
    for (let i = 0; i < inner.length; i++) {
      const j = (i + 1) % inner.length;
      const [a, b, A, B] = [inner[i], inner[j], outer[i], outer[j]];
      quadN(m, [A[0], A[1], dir * zf], [B[0], B[1], dir * zf], [b[0], b[1], dir * zf], [a[0], a[1], dir * zf], [0, 0, dir], stone);
      if (level < 2) {
        const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        quadN(m, [a[0], a[1], dir * zf], [b[0], b[1], dir * zf], [b[0], b[1], dir * zg], [a[0], a[1], dir * zg], [-mid[0], h * 0.45 - mid[1], 0], scale3(stone, 0.8));
      }
    }
    // The glass's ground: the pale matrix outside, dark leading inside.
    wallPoly(m, inner, dir * zg, dir, level === 2 ? (dir > 0 ? mix3(matrix, lead, 0.5) : mix3(jewel[0], lead, 0.45)) : dir > 0 ? matrix : lead);
  }
  // The pieces: each light cut in two again and again, unevenly, until its pieces are small; the same cut both sides.
  const n = g.lights ?? 3;
  const mull = 0.1;
  const lw = (2 * ix - (n - 1) * mull) / n;
  const small = (g.piece ?? [0.3, 0.38]).map((v) => v * (level === 0 ? 1 : 1.7));
  const pieces = [];
  const cut = (x0, z0, x1, z1) => {
    const [pw, ph] = [x1 - x0, z1 - z0];
    const wide = pw / small[0];
    const tall = ph / small[1];
    if (Math.max(wide, tall) <= 1) return void pieces.push([x0, z0, x1, z1]);
    const t = 0.34 + r.next() * 0.32;
    if (tall >= wide) cut(x0, z0, x1, z0 + ph * t), cut(x0, z0 + ph * t, x1, z1);
    else cut(x0, z0, x0 + pw * t, z1), cut(x0 + pw * t, z0, x1, z1);
  };
  if (level < 2) for (let k = 0; k < n; k++) cut(-ix + k * (lw + mull), y0, -ix + k * (lw + mull) + lw, h - band);
  const [gapOut, gapIn] = level === 0 ? [0.05, 0.024] : [0.08, 0.045];
  for (const [x0, a0, x1, a1] of pieces) {
    const c = jewel[Math.floor(r.next() * r.next() * jewel.length)];
    const tone = 0.75 + r.next() * 0.4;
    const piece = (gap) => clipConvex([[x0 + gap, a0 + gap], [x1 - gap, a0 + gap], [x1 - gap, a1 - gap], [x0 + gap, a1 - gap]], inner);
    const [out, within] = [piece(gapOut), piece(gapIn)];
    // (Shared corners where the inside needs the file's room: the same triangles.)
    if (out.length > 2) (g.figures ? wallFan : wallPoly)(m, out, zg + 0.004, 1, mix3(scale3(c, 0.12), hex('#1d2026'), 0.6));
    if (within.length > 2 && !g.figures) wallPoly(m, within, -zg - 0.004, -1, scale3(c, tone));
  }
  if (g.ring) greatWindowRing(m, r, { ...g.ring, point: pt, spring, frame: X, zf }, stone, level);
  // The mullions, right through (`figures`: outside only, the inside has its own under pointed tracery).
  for (let k = 1; k < n; k++) {
    const x = -ix + k * (lw + mull) - mull / 2;
    const top = spring + Math.sqrt(Math.max(0, R * R - (Math.abs(x) + pt) * (Math.abs(x) + pt)));
    box(m, [x - mull / 2, y0, g.figures ? 0 : -zg - 0.07], [x + mull / 2, top, zg + 0.07], bar_, ['ny', 'py']);
  }
  if (g.figures) figuredGlass(m, seed, { ...g.figures, inner, n, lw, mull, ix, y0, zg }, look, level);
  const [cw, ch] = g.solid ?? [w, h];
  if (level === 0) {
    m.boxes = [[-cw / 2, 0, -zg - 0.02, cw / 2, ch, zg + 0.02], [-X, 0, -zf, X, y0, zf]];
    // The frame, as deep as it is drawn, and the mullions: a shot counts only on what is drawn inside a box.
    for (const s of [-1, 1]) m.boxes.push([Math.min(s * X, s * ix), y0, -zf, Math.max(s * X, s * ix), spring, zf]);
    const reach = (half, p, dy) => Math.max(0, Math.sqrt(Math.max(0, (half + p) ** 2 - dy * dy)) - p);
    const p0 = g.ring ? pt : 0;
    const crown = Math.sqrt((X + p0) ** 2 - p0 * p0);
    const steps = 8;
    for (let k = 0; k < steps; k++) {
      const [a, b] = [(crown * k) / steps, (crown * (k + 1)) / steps];
      const [out, within] = [reach(X, p0, a), reach(ix, pt, b)];
      if (within === 0) m.boxes.push([-out, spring + a, -zf, out, Math.min(ch, spring + b), zf]);
      else for (const s of [-1, 1]) m.boxes.push([Math.min(s * out, s * within), spring + a, -zf, Math.max(s * out, s * within), spring + b, zf]);
    }
    for (let k = 1; k < n; k++) {
      const x = -ix + k * (lw + mull) - mull / 2;
      m.boxes.push([x - mull / 2, y0, -zg - 0.07, x + mull / 2, spring, zg + 0.07]);
    }
  }
  return m;
}

/** Hex colours in a list ('#aabbcc,#ddeeff'), linear. */
const hexes = (list) => list.split(',').map((c) => hex(c.trim()));

/** A five-pointed star of glass centred (cx, cy), outer radius R, in the plane z facing `dir`; its corners shared. */
function glassStar(m, cx, cy, R, z, dir, colour) {
  const at = (x, y) => m.vertex([x, y, z], [0, 0, dir], [0, 0], colour);
  const mid = at(cx, cy);
  const ring = [];
  star(cx, cy, R, (_, a) => ring.push(at(a[0], a[1])));
  ring.forEach((a, i) => (dir > 0 ? m.tri(mid, a, ring[(i + 1) % ring.length]) : m.tri(mid, ring[(i + 1) % ring.length], a)));
}

/**
 * A shield in leaded glass, `W` across and `H` high, its middle at (cx, cy), facing `dir`. `Z(k)`: the plane of layer k
 * (0 the leading round it, up to 4). `kind`: 'crest' (our own: purple with two gold stars over a gold chevron, silver
 * below with an open book), 'star' (a gold star on blue), 'quarters' (four plain fields of two colours). Plain shapes and
 * our own crest only: no real school's arms, no writing.
 */
function glassShield(m, kind, cx, cy, W, H, Z, dir, look, level) {
  const [gold, silver, purple, blue, ruby] = [look.gold ?? '#e0ab3c', look.silver ?? '#ece8da', look.purple ?? '#5a34a0', look.blue ?? '#2450b0', look.ruby ?? '#b02a2c'].map(hex);
  const lead = hex(look.lead ?? '#1c1a1b');
  const foot = cy - H * 0.53;
  const k = level === 0 ? 5 : 2;
  const shape = (s, up) => shieldOutline(W * s, H * s, k).map(([x, y]) => [cx + x, foot + y + H * up]).reverse();
  const field = shape(0.8, 0.12);
  if (level === 0) wallFan(m, shape(1, 0), Z(0), dir, lead);
  wallFan(m, shape(0.93, 0.04), Z(1), dir, gold);
  const put = (pts, layer, c) => {
    const cut = clipConvex(pts, field);
    if (cut.length > 2) wallFan(m, cut, Z(layer), dir, c);
  };
  const [X, y0, y1] = [W * 0.4, foot + H * 0.12, foot + H * 0.92];
  if (kind === 'quarters') {
    const [g, ym] = [level === 0 ? 0.008 : 0, foot + H * 0.55];
    wallFan(m, field, Z(2), dir, level === 0 ? lead : ruby);
    for (const s of [-1, 1]) for (const up of [0, 1]) {
      const [a, b] = s < 0 ? [cx - X, cx - g] : [cx + g, cx + X];
      const [lo, hi] = up ? [ym + g, y1] : [y0, ym - g];
      put([[a, lo], [b, lo], [b, hi], [a, hi]], 3, (s > 0) === !!up ? ruby : silver);
    }
    return;
  }
  if (kind === 'star') {
    wallFan(m, field, Z(2), dir, blue);
    glassStar(m, cx, foot + H * 0.58, W * 0.27, Z(3), dir, gold);
    return;
  }
  // Our crest (crestMesh's own places).
  wallFan(m, field, Z(2), dir, silver);
  const [peak, low, cw] = [foot + H * 0.64, foot + H * 0.42, H * 0.08];
  for (const s of [-1, 1]) {
    const side = (pts) => (s > 0 ? pts : pts.map(([x, y]) => [2 * cx - x, y]).reverse());
    put(side([[cx, peak + cw], [cx + X, low + cw], [cx + X, y1], [cx, y1]]), 3, purple);
    put(side([[cx, peak], [cx + X, low], [cx + X, low + cw], [cx, peak + cw]]), 3, gold);
    if (level === 0) {
      glassStar(m, cx + s * X * 0.52, foot + H * 0.79, H * 0.07, Z(4), dir, gold);
      wallFan(m, side([[cx + 0.004, foot + H * 0.27], [cx + X * 0.42, foot + H * 0.3], [cx + X * 0.42, foot + H * 0.44], [cx + 0.004, foot + H * 0.41]]), Z(3), dir, purple);
    }
  }
}

/** A round picture in leaded glass: a ring of pieces round a ground with a `kind` in it ('star', or 'lantern', our own). `Z(k)`: layer k's plane, 0 to 4. */
function glassRound(m, kind, cx, cy, R, Z, dir, look, level) {
  const [gold, ruby, blue, pale] = [look.gold ?? '#e0ab3c', look.ruby ?? '#b02a2c', look.blue ?? '#2450b0', look.silver ?? '#ece8da'].map(hex);
  const lead = hex(look.lead ?? '#1c1a1b');
  const n = level === 0 ? 12 : 6;
  const circle = (r) => arcPts(cx, cy, r, 0, TAU, n).slice(0, n);
  wallFan(m, circle(R), Z(0), dir, level === 0 ? lead : gold);
  const r0 = R * 0.74;
  if (level === 0) for (let i = 0; i < n; i++) {
    const [a, b] = [((i + 0.06) / n) * TAU, ((i + 0.94) / n) * TAU];
    const P = (r, t) => [cx + r * Math.cos(t), cy + r * Math.sin(t)];
    wallFan(m, [P(r0 + 0.012, a), P(R - 0.012, a), P(R - 0.012, b), P(r0 + 0.012, b)], Z(1), dir, i % 2 ? gold : ruby);
  }
  wallFan(m, circle(r0 - 0.008), Z(1), dir, kind === 'star' ? blue : scale3(ruby, 0.8));
  if (kind === 'star') return void glassStar(m, cx, cy, R * 0.55, Z(2), dir, gold);
  // A lantern: a peaked roof with a ring on it, a pale pane in a gold frame, a foot.
  const [a, h] = [R * 0.27, R * 0.36];
  wallFan(m, [[cx - a, cy - h], [cx + a, cy - h], [cx + a * 1.2, cy + h * 0.5], [cx - a * 1.2, cy + h * 0.5]], Z(2), dir, gold);
  wallFan(m, [[cx - a * 1.5, cy + h * 0.6], [cx + a * 1.5, cy + h * 0.6], [cx, cy + h * 1.35]], Z(2), dir, gold);
  if (level > 0) return;
  wallFan(m, [[cx - a * 1.3, cy - h * 1.25], [cx + a * 1.3, cy - h * 1.25], [cx + a * 1.3, cy - h * 1.08], [cx - a * 1.3, cy - h * 1.08]], Z(2), dir, gold);
  for (const s of [-1, 1]) wallFan(m, (s > 0 ? [[0.1, -0.82], [0.72, -0.82], [0.9, 0.34], [0.1, 0.34]] : [[-0.72, -0.82], [-0.1, -0.82], [-0.1, 0.34], [-0.9, 0.34]]).map(([u, v]) => [cx + a * u, cy + h * v]), Z(3), dir, pale);
}

/** Diamond panes `w` by `h` over the convex region `by`, each a little smaller than its place (the leading between); those `skip(corners)` says are behind a picture are left out. */
function diamondPanes(m, by, [w, h], gap, z, dir, colour, skip) {
  const [xs, ys] = [by.map((p) => p[0]), by.map((p) => p[1])];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const cx = (x0 + x1) / 2;
  const [a, b] = [w / 2 - gap, h / 2 - (gap * h) / w];
  const across = Math.ceil((x1 - x0) / w) + 1;
  for (let j = 0, y = y0; y < y1 + h / 2; j++, y += h / 2) for (let i = -across; i <= across; i++) {
    const x = cx + (i + (j % 2) / 2) * w;
    const pane = [[x - a, y], [x, y - b], [x + a, y], [x, y + b]];
    const c = colour();
    if (skip?.(pane)) continue;
    const cut = clipConvex(pane, by);
    if (cut.length > 2) wallFan(m, cut, z, dir, c);
  }
}

/** A flat bar `w` wide along the polyline `pts` ([[x, y], …], counter-clockwise) standing from the plane z0 out to z1 (its face), with the side it turns inwards. */
function tracery(m, pts, w, z0, z1, colour, level) {
  const dir = Math.sign(z1 - z0);
  wallBand(m, pts, w, z1, dir, colour);
  if (level > 0) return;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [[ax, ay], [bx, by]] = [pts[i], pts[i + 1]];
    const L = Math.hypot(bx - ax, by - ay) || 1;
    const [nx, ny] = [-(by - ay) / L, (bx - ax) / L];
    const [ox, oy] = [(nx * w) / 2, (ny * w) / 2];
    quadN(m, [ax + ox, ay + oy, z0], [bx + ox, by + oy, z0], [bx + ox, by + oy, z1], [ax + ox, ay + oy, z1], [nx, ny, 0], scale3(colour, 0.8));
  }
}

/** Whether a pane (its corners) lies wholly behind a round picture of radius R, or behind a shield (glassShield's places). */
const behind = (cx, cy, R) => (pane) => pane.every(([x, y]) => Math.hypot(x - cx, y - cy) < R);
const behindShield = (cx, cy, W, H) => (pane) => pane.every(([x, y]) => Math.abs(x - cx) < W * 0.42 && y > cy - H * 0.2 && y < cy + H * 0.4);

/**
 * One pointed light of leaded glass (`l`: cx, half, y, spring), facing `dir`: dark leading, a border `b` wide of pieces
 * in two colours by turns up both sides and round the arch (gold at the lower corners, `foot` pieces along the foot), a
 * pale line inside it, then pale diamond panes (`cell`), but for those `skip` says lie behind a picture; from afar one
 * pale field. `Z(k)`: layer k's plane, 0 to 3. `r`: the window's own stream of tones.
 */
function leadedLight(m, r, l, { seg, gap, b, line, piece, foot, cell }, Z, dir, { lead, gold, edge, pale }, skip, level) {
  const { cx, half, y, spring } = l;
  const light = (off) => pointedLight(cx, half, y, spring, seg, off);
  const tone = (c) => scale3(c, 0.9 + r.next() * 0.2);
  wallFan(m, light(0), Z(0), dir, lead);
  const pieces = Math.max(1, Math.round((spring - y - b) / (level === 0 ? piece : piece * 3)));
  const step = (spring - y - b) / pieces;
  const [out, within] = [light(gap), light(b - gap)];
  for (const s of [-1, 1]) {
    const [xa, xb] = [cx + s * (half - gap), cx + s * (half - b + gap)];
    const strip = (ya, yb, c) => wallFan(m, [[xa, ya], [xb, ya], [xb, yb], [xa, yb]], Z(1), dir, c);
    if (level === 0) strip(y + gap, y + b - gap, gold);
    for (let i = 0; i < pieces; i++) strip(y + (level > 0 && !i ? 0 : b + i * step) + gap, y + b + (i + 1) * step - gap, tone(edge[i % edge.length]));
    for (let i = 0; i < seg; i++) {
      const [p, q] = s > 0 ? [2 + i, 3 + i] : [2 + seg + i, 3 + seg + i];
      const t = level === 0 ? 0.05 : 0;
      const mix = (u, v, f) => [u[0] + (v[0] - u[0]) * f, u[1] + (v[1] - u[1]) * f];
      wallFan(m, [mix(out[p], out[q], t), mix(out[p], out[q], 1 - t), mix(within[p], within[q], 1 - t), mix(within[p], within[q], t)], Z(1), dir, tone(edge[(pieces + (s > 0 ? i : seg - 1 - i)) % edge.length]));
    }
  }
  const n = level === 0 ? foot : 1;
  const w = (2 * (half - b)) / n;
  for (let i = 0; i < n; i++) wallFan(m, [[cx - half + b + i * w + gap, y + gap], [cx - half + b + (i + 1) * w - gap, y + gap], [cx - half + b + (i + 1) * w - gap, y + b - gap], [cx - half + b + i * w + gap, y + b - gap]], Z(1), dir, tone(edge[(i + 1) % edge.length]));
  if (level > 0) return wallFan(m, light(b), Z(2), dir, scale3(pale[0], 0.9));
  wallFan(m, light(b + gap / 2), Z(1), dir, scale3(pale[1 % pale.length], 0.95));
  wallFan(m, light(b + line), Z(2), dir, lead);
  diamondPanes(m, light(b + line + gap), cell, gap, Z(3), dir, () => scale3(pale[Math.floor(r.next() * pale.length)], 0.85 + r.next() * 0.25), skip);
}

/**
 * Pictures in glass for the inside of the Great Window (`figures`; St. Jasper's chapel, owner 2026-12-26: more detail in
 * the tall window over the entrance). Each light closes in a pointed arch of its own (`springs`: where each starts) and
 * holds a border of coloured pieces round pale diamond panes, a round picture and a shield (`rounds`, `shields`, `at`:
 * the heights of their middles); over the lights an eye with eight petals (`eye`: height and radius) and a smaller round
 * picture either side of it (`side`: [x, height, radius]), the rest of the head in blue panes; dark tracery bars over it
 * all. Seen from inside only (−z). Steady colours, lit as the wall is.
 */
function figuredGlass(m, seed, { springs, rounds, shields, at, eye, side, pane, inner, n, lw, mull, ix, y0, zg }, look, level) {
  // (More than 110 m away it is only ever seen from outside.)
  if (level >= 2) return;
  const r = rng(seed);
  const dir = -1;
  const Z = (k) => -zg - 0.004 - 0.003 * k;
  const over = (k) => (i) => Z(k + i);
  const lead = hex(look.lead ?? '#1c1a1b');
  const dark = hex(look.bar ?? '#33261f');
  const [pale, edge, sky] = [hexes(look.quarry ?? '#efe3b8,#f5edd0,#e2cf98,#dfe4c6'), hexes(look.border ?? '#b02a2c,#2450b0'), hexes(look.head ?? '#2347a0,#2f62c4,#1c3784,#4a7fd0')];
  const gold = hex(look.gold ?? '#e0ab3c');
  const pick = (list) => () => scale3(list[Math.floor(r.next() * list.length)], 0.85 + r.next() * 0.25);
  const seg = level === 0 ? 5 : 2;
  const gap = level === 0 ? 0.011 : 0;
  const lights = Array.from({ length: n }, (_, k) => ({ cx: -ix + k * (lw + mull) + lw / 2, half: lw / 2, spring: springs[k] }));
  const light = (l, off = 0) => pointedLight(l.cx, l.half, y0, l.spring, seg, off);
  // The head, over the lights: blue panes, but none that would lie behind a light or a round picture.
  const eyes = [[0, eye[0], eye[1]], ...[-1, 1].map((s) => [s * side[0], side[1], side[2]])];
  const head = clipConvex([[-ix, Math.min(...springs)], [ix, Math.min(...springs)], [ix, 99], [-ix, 99]], inner);
  const cell = pane ?? [0.35, 0.46];
  if (level > 0) wallFan(m, head, Z(0), dir, sky[0]);
  else diamondPanes(m, head, cell.map((v) => v * 1.2), gap, Z(0), dir, pick(sky), (pane) => lights.some((l) => pane.every(([x, y]) => inside(light(l), x, y))) || eyes.some((e) => behind(...e)(pane)));
  lights.forEach((l, k) => {
    const [pr, ps] = at[k];
    const [R, W, H] = [0.42, 0.74, 0.9];
    leadedLight(m, r, { ...l, y: y0 }, { seg, gap, b: 0.13, line: 0.035, piece: 0.36, foot: 4, cell }, over(1), dir, { lead, gold, edge, pale }, (pane) => behind(l.cx, pr, R)(pane) || behindShield(l.cx, ps, W, H)(pane), level);
    glassRound(m, rounds[k], l.cx, pr, R, over(5), dir, look, level);
    glassShield(m, shields[k], l.cx, ps, W, H, over(5), dir, look, level);
  });
  // The eye: eight petals round a star; the two smaller rounds beside it.
  {
    const [, cy, R] = eyes[0];
    const c = level === 0 ? 20 : 12;
    const circle = (rr) => arcPts(0, cy, rr, 0, TAU, c).slice(0, c);
    wallFan(m, circle(R), Z(1), dir, lead);
    if (level === 0) for (let i = 0; i < 16; i++) {
      const P = (rr, t) => [rr * Math.cos((t / 16) * TAU), cy + rr * Math.sin((t / 16) * TAU)];
      wallFan(m, [P(R * 0.86 + gap, i + 0.05), P(R - gap, i + 0.05), P(R - gap, i + 0.95), P(R * 0.86 + gap, i + 0.95)], Z(2), dir, i % 2 ? gold : edge[0]);
    }
    for (let i = 0; i < 8; i++) {
      const t = ((i + 0.5) / 8) * TAU;
      const P = (rr, dt) => [rr * Math.cos(t + dt), cy + rr * Math.sin(t + dt)];
      wallFan(m, level === 0 ? [P(R * 0.38, 0), P(R * 0.62, -0.3), P(R * 0.8, -0.24), P(R * 0.84, 0), P(R * 0.8, 0.24), P(R * 0.62, 0.3)] : [P(R * 0.38, 0), P(R * 0.68, -0.3), P(R * 0.84, 0), P(R * 0.68, 0.3)], Z(2), dir, scale3(i % 2 ? sky[1] : edge[0], 0.9 + r.next() * 0.2));
    }
    wallFan(m, arcPts(0, cy, R * 0.36, 0, TAU, 10).slice(0, 10), Z(3), dir, sky[2]);
    glassStar(m, 0, cy, R * 0.3, Z(4), dir, gold);
  }
  for (const [x, y, R] of eyes.slice(1)) glassRound(m, 'star', x, y, R, over(1), dir, look, level);
  // The bars over it all: the mullions up to where the arches spring and to the eye, the arches, the rings.
  const [zb, zt] = [-zg, -zg - 0.07];
  for (let k = 1; k < n; k++) {
    const x = -ix + k * (lw + mull) - mull / 2;
    box(m, [x - mull / 2, y0, zt], [x + mull / 2, 2 * k === n ? eye[0] - eye[1] : Math.max(springs[k - 1], springs[k]), zb], dark, ['ny', 'py', 'pz']);
  }
  for (const l of lights) tracery(m, pointedLight(l.cx, l.half, y0, l.spring, seg, -mull / 2).slice(2), mull * 0.9, zb, zt + 0.006, dark, level);
  for (const [x, y, R] of eyes) {
    const c = level === 0 ? (R > 0.7 ? 20 : 14) : 8;
    tracery(m, arcPts(x, y, R, 0, TAU, c), mull * 0.9, zb, zt + 0.012, dark, level);
  }
}


/** The Great Window's own stonework (`ring`): the splay from both faces of the wall in to the frame, and a band of dressed stones round the opening on each face. */
function greatWindowRing(m, r, { open, wall, band, proud, point, spring, frame, zf }, stone, level) {
  // The head's corners from the right spring over the top to the left one, `top` stones a side, the last one half the keystone.
  const top = [7, 5, 4][level];
  const n = 2 * top;
  const at = (R, i) => {
    const lift = Math.acos(point / (R + point));
    const j = Math.min(i, n - i);
    const a = j === top ? lift : (lift * j) / (top - 0.5);
    return [(i <= top ? 1 : -1) * ((R + point) * Math.cos(a) - point), spring + (R + point) * Math.sin(a)];
  };
  const [R, zw, back] = [open + band, wall / 2 + proud, wall / 2 - 0.02];
  const edge = scale3(stone, 0.8);
  const joint = scale3(stone, 0.5);
  const courses = level === 0 ? 5 : 1;
  const tone = () => scale3(stone, 0.93 + r.next() * 0.12);
  // (From more than 110 m only its outside is ever seen.)
  for (const dir of level === 2 ? [1] : [1, -1]) {
    const flat = (pts, z, colour) => quadN(m, ...pts.map(([x, y]) => [x, y, dir * z]), [0, 0, dir], colour);
    // The splay: the sill, the jambs, the head (it ends a little inside the frame's edge, so no crack shows).
    const [fx, fz] = [frame - 0.02, dir * (zf - 0.01)];
    quadN(m, [-open, 0.03, dir * zw], [open, 0.03, dir * zw], [fx, 0.16, fz], [-fx, 0.16, fz], [0, 1, 0], scale3(stone, 0.95));
    for (const s of [-1, 1]) quadN(m, [s * open, 0, dir * zw], [s * open, spring, dir * zw], [s * fx, spring, fz], [s * fx, 0, fz], [-s, 0, 0], scale3(stone, 0.86));
    let own = stone;
    for (let i = 0; i < n; i++) {
      const [a, b, A, B, C, D] = [at(fx, i), at(fx, i + 1), at(open, i), at(open, i + 1), at(R, i + 1), at(R, i)];
      const [mx, my] = [A[0] + B[0], A[1] + B[1] - 2 * spring];
      const [ux, uy] = [mx / Math.hypot(mx, my), my / Math.hypot(mx, my)];
      quadN(m, [...A, dir * zw], [...B, dir * zw], [...b, fz], [...a, fz], [-ux, -uy, 0], scale3(stone, 0.88 - 0.1 * uy));
      // The band's stones (the keystone's two halves one tone), and its edge back to the wall.
      if (i !== top) own = tone();
      flat([A, B, C, D], zw, own);
      quadN(m, [...D, dir * zw], [...C, dir * zw], [...C, dir * back], [...D, dir * back], [ux, uy, 0], edge);
    }
    for (const s of [-1, 1]) {
      for (let k = 0; k < courses; k++) flat([[s * open, (spring * k) / courses], [s * R, (spring * k) / courses], [s * R, (spring * (k + 1)) / courses], [s * open, (spring * (k + 1)) / courses]], zw, tone());
      quadN(m, [s * R, 0, dir * zw], [s * R, spring, dir * zw], [s * R, spring, dir * back], [s * R, 0, dir * back], [s, 0, 0], edge);
    }
    // Dark joints between the stones.
    if (level > 0) continue;
    for (let i = 0; i <= n; i++) {
      if (i === top) continue;
      const [A, D] = [at(open, i), at(R, i)];
      const [tx, ty] = [(A[1] - D[1]) * (0.016 / band), (D[0] - A[0]) * (0.016 / band)];
      flat([[A[0] - tx, A[1] - ty], [D[0] - tx, D[1] - ty], [D[0] + tx, D[1] + ty], [A[0] + tx, A[1] + ty]], zw + 0.004, joint);
    }
    for (const s of [-1, 1]) for (let k = 1; k < courses; k++) {
      const y = (spring * k) / courses;
      flat([[s * open, y - 0.016], [s * R, y - 0.016], [s * R, y + 0.016], [s * open, y + 0.016]], zw + 0.004, joint);
    }
  }
}

/** The part of the polygon `pts` inside the convex polygon `by` (both counter-clockwise). */
function clipConvex(pts, by) {
  let out = pts;
  for (let i = 0; i < by.length && out.length; i++) {
    const [ax, ay] = by[i];
    const [bx, bZ] = by[(i + 1) % by.length];
    const side = ([x, y]) => (bx - ax) * (y - ay) - (bZ - ay) * (x - ax);
    if (Math.hypot(bx - ax, bZ - ay) < 1e-9) continue;
    const next = [];
    for (let k = 0; k < out.length; k++) {
      const p = out[k];
      const q = out[(k + 1) % out.length];
      const [sp, sq] = [side(p), side(q)];
      if (sp >= 0) next.push(p);
      if (sp > 0 !== sq > 0 && sp !== sq) next.push([p[0] + ((q[0] - p[0]) * sp) / (sp - sq), p[1] + ((q[1] - p[1]) * sp) / (sp - sq)]);
    }
    out = next;
  }
  return out;
}
// <<< great window

// >>> shield lights
/**
 * Narrow lights side by side with a shield in each (`shape: "shields"`, St. Jasper's chapel, owner 2026-12-26: six
 * narrow panels under the gallery, three on each side of the entrance). `shields`: what each holds, left to right from
 * the front (glassShield). Every light is `half` metres either side of its middle, `pitch` apart, `height` to the tip of
 * its stone, under a pointed arch, on one sill: a border of coloured pieces, pale diamond panes, the shield in the
 * middle of them. Like the other windows here it is drawn on both faces of the wall it is set in, the wall solid behind
 * it; its pieces stand in the same places on both, as a real window's do, so turned round it is its own mirror image.
 * Steady colours, lit as the wall is. Collides as nothing.
 */
function shieldLightsMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [half, pitch, H] = [g.half ?? 0.265, g.pitch ?? 0.7, g.height ?? 2.3];
  const n = g.shields.length;
  const rim = pitch / 2 - half;
  const y = 0.07 + rim;
  // The tip of the stone's arch over its springing: its arcs are the light's, `rim` further out.
  const spring = H - Math.sqrt((2 * half + rim) ** 2 - half * half);
  const seg = [5, 3, 1][level];
  const stone = hex(look.stone ?? '#d6d0c2');
  const lead = hex(look.lead ?? '#1c1a1b');
  const gold = hex(look.gold ?? '#e0ab3c');
  const [pale, edge] = [hexes(look.quarry ?? '#efe3b8,#f5edd0,#e2cf98,#dfe4c6'), hexes(look.border ?? '#b02a2c,#2450b0')];
  const [face, wall] = [size[2] / 2, size[2] / 2 - 0.03];
  const X = (n * pitch) / 2;
  for (const dir of [1, -1]) {
    // The same stream for both faces: the same pieces, seen from the other side.
    const r = rng(seed);
    const Z = (k) => dir * (wall + 0.006 + 0.002 * k);
    for (let i = 0; i < n; i++) {
      const cx = (i - (n - 1) / 2) * pitch;
      const inner = pointedLight(cx, half, y, spring, seg);
      const outer = pointedLight(cx, half, y, spring, seg, -rim);
      for (let j = 0; j < inner.length; j++) {
        const k = (j + 1) % inner.length;
        const [a, b, A, B] = [inner[j], inner[k], outer[j], outer[k]];
        quadN(m, [...A, dir * face], [...B, dir * face], [...b, dir * face], [...a, dir * face], [0, 0, dir], scale3(stone, 0.94 + 0.12 * ((j * 7 + i * 3) % 5) / 4));
        if (level > 0) continue;
        const mid = [cx - (a[0] + b[0]) / 2, y + H * 0.4 - (a[1] + b[1]) / 2];
        quadN(m, [...a, dir * face], [...b, dir * face], [...b, Z(0)], [...a, Z(0)], [...mid, 0], scale3(stone, 0.78));
        // The stone's own outer edge, back to the wall (none between two lights).
        if (j > 1 || (j === 1 && i === n - 1)) if (!(j === inner.length - 1 && i > 0)) quadN(m, [...A, dir * face], [...B, dir * face], [...B, dir * wall], [...A, dir * wall], [-mid[0], -mid[1], 0], scale3(stone, 0.85));
      }
      const cy = y + (spring - y) * 0.58;
      const [W, S] = [half * 1.36, half * 1.7];
      if (level === 2) {
        wallFan(m, inner, Z(0), dir, mix3(pale[0], edge[0], 0.35));
        wallFan(m, shieldOutline(W, S, 2).map(([a, b]) => [cx + a, cy - S / 2 + b]), Z(4), dir, hex(look.purple ?? '#5a34a0'));
        continue;
      }
      leadedLight(m, r, { cx, half, y, spring }, { seg, gap: level === 0 ? 0.006 : 0, b: 0.07, line: 0.018, piece: 0.21, foot: 2, cell: [0.165, 0.225] }, Z, dir, { lead, gold, edge, pale }, behindShield(cx, cy, W, S), level);
      glassShield(m, g.shields[i], cx, cy, W, S, (k) => Z(4 + k), dir, look, level);
    }
    // One sill under them all.
    box(m, dir > 0 ? [-X, 0, wall] : [-X, 0, -face], dir > 0 ? [X, 0.07, face] : [X, 0.07, -wall], scale3(stone, 0.9), dir > 0 ? ['nz'] : ['pz']);
  }
  return m;
}
// <<< shield lights

/** A flat ring in the plane z round (cx, cy), radii r0 to r1, facing `dir` along z. */
function annulus2(m, cx, cy, z, r0, r1, seg, dir, colour) {
  for (let k = 0; k < seg; k++) {
    const a0 = (k / seg) * TAU;
    const a1 = ((k + 1) / seg) * TAU;
    const P = (a, rr) => [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, z];
    quadN(m, P(a0, r0), P(a1, r0), P(a1, r1), P(a0, r1), [0, 0, dir], colour);
  }
}

// ---------------------------------------------------------------- the altar

/**
 * An altar before a reredos: a stone altar `altar` ([w, h, d]) in front, a white cloth over its top falling a little at
 * each end, a frontal of cloth on its face (`frontal`), two plain candlesticks (no flame) on it; behind, a reredos, a
 * screen of pale stone with a row of blind arches and a plain cross over the middle, standing on a step. The front is
 * +z. Collides as the altar's box and the reredos's.
 */
export function altarMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const stone = hex(look.stone ?? '#ece7dc');
  const frontal = hex(look.frontal ?? '#2f5a3a');
  const cloth = hex(look.cloth ?? '#f3f1ea');
  const brass = hex(look.brass ?? '#b48a3c');
  const [aw, ah, ad] = g.altar ?? [2.2, 1.0, 0.85];
  const rt = g.reredos ?? 0.3;
  const Z = d / 2;
  const back = -Z;
  const az1 = Z - 0.02;
  const az0 = Z - ad;
  // The reredos: a screen the full width, `rt` deep, against the back.
  box(m, [-w / 2, 0, back], [w / 2, h, back + rt], stone, ['ny']);
  // The altar.
  box(m, [-aw / 2, 0, az0], [aw / 2, ah, az1], scale3(stone, 0.96), ['ny']);
  m.boxes = [[-w / 2, 0, back, w / 2, h, back + rt], [-aw / 2, 0, az0, aw / 2, ah, az1]];
  if (level >= 2) return m;
  // The cloth over its top, a little proud, hanging 0.25 m at each end; the frontal on its face.
  box(m, [-aw / 2 - 0.04, ah, az0 - 0.02], [aw / 2 + 0.04, ah + 0.02, az1 + 0.02], cloth, []);
  for (const s of [-1, 1]) box(m, [s < 0 ? -aw / 2 - 0.04 : aw / 2 + 0.02, ah - 0.25, az0 - 0.02], [s < 0 ? -aw / 2 - 0.02 : aw / 2 + 0.04, ah, az1 + 0.02], cloth, []);
  quadN(m, [-aw / 2 + 0.1, 0.12, az1 + 0.012], [aw / 2 - 0.1, 0.12, az1 + 0.012], [aw / 2 - 0.1, ah - 0.02, az1 + 0.012], [-aw / 2 + 0.1, ah - 0.02, az1 + 0.012], [0, 0, 1], frontal);
  if (level === 0) {
    // An orphrey: a gold band down the frontal's middle, and a plain cross on the reredos over the altar.
    quadN(m, [-0.08, 0.12, az1 + 0.016], [0.08, 0.12, az1 + 0.016], [0.08, ah - 0.02, az1 + 0.016], [-0.08, ah - 0.02, az1 + 0.016], [0, 0, 1], brass);
    const zr = back + rt + 0.01;
    box(m, [-0.06, ah + 0.7, zr - 0.01], [0.06, ah + 1.6, zr + 0.03], brass, ['nz']);
    box(m, [-0.3, ah + 1.25, zr - 0.01], [0.3, ah + 1.37, zr + 0.03], brass, ['nz']);
    // Blind arches along the reredos: shafts and round heads as raised strips.
    const n = g.arches ?? 7;
    const span = w / n;
    for (let k = 0; k < n; k++) {
      const cx = -w / 2 + span * (k + 0.5);
      if (Math.abs(cx) < span * 0.6) continue;
      const top = h - 0.5;
      wallBand(m, [[cx - span * 0.35, 0.3], [cx - span * 0.35, top - span * 0.35], ...arcPts(cx, top - span * 0.35, span * 0.35, Math.PI, 0, 6).slice(1), [cx + span * 0.35, 0.3]], 0.05, zr, 1, scale3(stone, 0.88));
    }
    box(m, [-w / 2, h - 0.2, back + rt], [w / 2, h, back + rt + 0.08], scale3(stone, 0.92), ['ny']);
    // Two candlesticks on the altar, plain, unlit.
    for (const s of [-1, 1]) {
      const at = [s * (aw / 2 - 0.3), ah + 0.02, az0 + 0.2];
      const c = new Mesh();
      lathe(c, [[0.08, 0], [0.07, 0.03], [0.025, 0.05], [0.02, 0.4], [0.05, 0.42], [0.05, 0.45], [0.022, 0.45], [0.022, 0.62]], 8, () => brass);
      for (let i = 0; i < c.P.length; i += 3) {
        c.P[i] += at[0];
        c.P[i + 1] += at[1];
        c.P[i + 2] += at[2];
      }
      append(m, c);
      cyl(m, 1, at[2], at[0], at[1] + 0.45, at[1] + 0.62, 0.02, 6, cloth, { caps: '1' });
    }
  }
  return m;
}

/** `sub` appended to `m` as it is. */
function append(m, sub) {
  const o = m.vertexCount;
  m.P.push(...sub.P);
  m.N.push(...sub.N);
  m.UV.push(...sub.UV);
  m.C.push(...sub.C);
  m.W.push(...sub.W);
  for (const i of sub.I) m.I.push(i + o);
}

// ---------------------------------------------------------------- the organ

/**
 * A pipe organ: a dark wood case on a plinth, three towers of front pipes (tall in the middle, shorter each side, in
 * graded rows), a cornice, and the console standing out in front (a bench, a music desk, two manuals as pale strips).
 * The front is +z. Collides as its box.
 */
export function organMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const r = rng(seed);
  const wood = hex(look.wood ?? '#3d2618');
  const pipe = hex(look.pipe ?? '#b9bcbf');
  const tone = woodTone(wood, r, look, seed);
  const X = w / 2;
  const Z = d / 2;
  const caseD = d - (g.console ?? 0.7);
  const cz1 = -Z + caseD;
  box(m, [-X, 0, -Z], [X, h * 0.3, cz1], tone, ['ny']);
  box(m, [-X, h * 0.3, -Z], [X, h - 0.25, cz1 - 0.15], tone, ['ny']);
  box(m, [-X, h - 0.25, -Z], [X, h, cz1 - 0.05], scale3(wood, 1.1), ['ny']);
  // The console: a cabinet with the manuals and a music desk, and the bench before it.
  box(m, [-0.8, 0, cz1], [0.8, 1.05, cz1 + 0.35], tone, ['ny']);
  if (level >= 2) return m;
  box(m, [-0.7, 0.75, cz1 + 0.35], [0.7, 0.8, cz1 + 0.5], hex('#e8e2d0'), ['ny']);
  box(m, [-0.7, 0.86, cz1 + 0.3], [0.7, 0.9, cz1 + 0.44], hex('#e8e2d0'), ['ny']);
  box(m, [-0.6, 0.45, Z - 0.23], [0.6, 0.5, Z], tone, []);
  for (const s of [-1, 1]) box(m, [s * 0.55 - 0.03, 0, Z - 0.22], [s * 0.55 + 0.03, 0.45, Z - 0.05], tone, ['ny']);
  // Three towers of pipes on the case's face.
  const towers = [[-X * 0.62, X * 0.36, 0.72], [0, X * 0.5, 1], [X * 0.62, X * 0.36, 0.72]];
  const pz = cz1 - 0.15 + 0.08;
  for (const [cx, half, tall] of towers) {
    const n = level === 0 ? Math.max(3, Math.round((half * 2) / 0.16)) : 3;
    for (let k = 0; k < n; k++) {
      const x = cx - half + (2 * half * (k + 0.5)) / n;
      const t = 1 - Math.abs((k + 0.5) / n - 0.5) * 0.8;
      const top = h * 0.3 + (h - 0.6 - h * 0.3) * tall * t;
      const pr = Math.min(0.065, half / n - 0.01);
      cyl(m, 1, pz, x, h * 0.3 + 0.18, top, pr, level === 0 ? 8 : 4, pipe, { caps: '1' });
      if (level === 0) {
        // The pipe's mouth: a dark notch near its foot, and a cone foot.
        quadN(m, [x - pr * 0.6, h * 0.3 + 0.32, pz + pr + 0.002], [x + pr * 0.6, h * 0.3 + 0.32, pz + pr + 0.002], [x + pr * 0.4, h * 0.3 + 0.42, pz + pr + 0.002], [x - pr * 0.4, h * 0.3 + 0.42, pz + pr + 0.002], [0, 0, 1], hex('#1b1c1e'));
      }
    }
  }
  return m;
}

// ---------------------------------------------------------------- our crest

/** The shield's outline (a heater shield), `W` across and `H` high with its top at y = H: [[x, y], …] counter-clockwise. */
function shieldOutline(W, H, n = 8) {
  const X = W / 2;
  const sideTo = H * 0.45;
  const pts = [[-X, H], [-X, sideTo]];
  // The lower sides curve in to the point.
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const a = (t * Math.PI) / 2;
    pts.push([-X * Math.cos(a), sideTo * (1 - Math.sin(a))]);
  }
  for (let i = n - 1; i >= 1; i--) {
    const t = i / n;
    const a = (t * Math.PI) / 2;
    pts.push([X * Math.cos(a), sideTo * (1 - Math.sin(a))]);
  }
  pts.push([X, sideTo], [X, H]);
  // Counter-clockwise seen from +z: start at the top left, go down the left, round the point, up the right.
  return pts.reverse();
}

/** A five-pointed star centred (cx, cy), outer radius R, as triangles in a plane (via `emit(a, b, c)`). */
function star(cx, cy, R, emit) {
  const pts = [];
  for (let k = 0; k < 10; k++) {
    const a = Math.PI / 2 + (k * Math.PI) / 5;
    const rr = k % 2 === 0 ? R : R * 0.42;
    pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]);
  }
  for (let k = 0; k < 10; k++) emit([cx, cy], pts[k], pts[(k + 1) % 10]);
}

/**
 * The game's own crest (no real school's): a heater shield, its upper part royal purple with two gold stars, a gold
 * chevron, below it silver with an open book in purple, a gold border. `form`: 'wall' (the shield on a dark board,
 * its back on −z, face +z) or 'floor' (a roundel inlaid in the floor: the shield in a stone field inside a purple band
 * with a gold laurel round it, a brass rim; lies flat, the top a hair over y = 0). `look`: `field` (the upper part),
 * `metal` (gold), `silver`, `ring` (the band), `stone` (the roundel's field), `board`. Collides as nothing.
 */
export function crestMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const field = hex(look.field ?? '#4b2a84');
  const metal = hex(look.metal ?? '#c9a23a');
  const silver = hex(look.silver ?? '#dcdcd4');
  const floor = g.form === 'floor';
  if (g.form === 'plate') {
    // A cast plate with raised letters (a hall's name, a dedication), as large as its lines need, its middle where a crest's is.
    const [pw, ph] = g.plate ?? [1.1, 0.42];
    castPlate(m, -pw / 2, pw / 2, h / 2 - ph / 2, h / 2 + ph / 2, -d / 2, d / 2 - 0.012, g.lines, look, level);
    return plainCanvas(m, [0, m.P.length / 3]);
  }
  // A drawing plane: (u, v) to 3D and the facing.
  let P;
  let want;
  let layer;
  let S;
  if (floor) {
    const R = Math.min(w, d) / 2;
    want = [0, 1, 0];
    layer = (k) => 0.002 + k * 0.002;
    P = (u, v, k) => [u, layer(k), -v];
    // The roundel: brass rim, purple band, stone field, laurel.
    const seg = level === 0 ? 48 : level === 1 ? 24 : 12;
    const rings = [[R, hex(look.rim ?? '#a8823a')], [R * 0.94, hex(look.ring ?? '#3a2266')], [R * 0.72, hex(look.stone ?? '#d9d3c4')]];
    rings.forEach(([rr, c], k) => {
      const pts = arcPts(0, 0, rr, 0, TAU, seg).slice(0, seg);
      floorPoly(m, pts, layer(k), c);
    });
    if (level < 2) {
      // The laurel: leaves in a ring in the band, two branches meeting at the foot.
      const n = level === 0 ? 28 : 12;
      for (let i = 0; i < n; i++) {
        const side = i < n / 2 ? -1 : 1;
        const t = (i % (n / 2)) / (n / 2);
        const a = -Math.PI / 2 + side * (0.15 + t * 2.6);
        const rr = R * 0.83;
        const cx = rr * Math.cos(a);
        const cy = rr * Math.sin(a);
        const ta = a + side * Math.PI / 2;
        const L = R * 0.09;
        const p0 = [cx - (Math.cos(ta) * L) / 2, cy - (Math.sin(ta) * L) / 2];
        const p1 = [cx + (Math.cos(ta) * L) / 2, cy + (Math.sin(ta) * L) / 2];
        const nx = -Math.sin(ta) * L * 0.3;
        const ny = Math.cos(ta) * L * 0.3;
        for (const s of [1, -1]) triN(m, P(p0[0], p0[1], 3), P(p1[0], p1[1], 3), P((p0[0] + p1[0]) / 2 + s * nx, (p0[1] + p1[1]) / 2 + s * ny, 3), want, metal);
      }
    }
    S = { W: R * 0.86, H: R * 1.0, y0: -R * 0.52, k: 4 };
  } else {
    want = [0, 0, 1];
    const back = -d / 2;
    // Every layer stands off the board's face (back + 0.03) and the one under it: the border once lay on the board's
    // face and shimmered with it (owner, 2026-11-22). 5 mm steps (2.5 mm at the half size by the academy's porch).
    layer = (k) => back + 0.03 + (k + 1) * 0.005;
    P = (u, v, k) => [u, v, layer(k)];
    box(m, [-w / 2, 0, back], [w / 2, h, back + 0.03], hex(look.board ?? '#3b2618'), ['nz']);
    S = { W: w * 0.82, H: h * 0.86, y0: h * 0.07, k: 0 };
  }
  // The shield: border (gold), then the silver field, the purple chief over the chevron, the chevron, stars, the book.
  const { W, H, y0, k } = S;
  const at = (x, y, kk) => P(x, y0 + y, kk);
  const poly = (pts, kk, c) => {
    for (let i = 1; i + 1 < pts.length; i++) triN(m, at(...pts[0], kk), at(...pts[i], kk), at(...pts[i + 1], kk), want, c);
  };
  const outline = shieldOutline(W, H, level === 0 ? 8 : 4);
  poly(outline, k, metal);
  const inner = shieldOutline(W * 0.88, H * 0.9, level === 0 ? 8 : 4).map(([x, y]) => [x, y + H * 0.06]);
  poly(inner, k + 1, silver);
  if (level >= 2) return m;
  const X = (W * 0.88) / 2;
  const top = H * 0.96;
  // The chevron: from the lower sides up to a peak in the middle; the chief above it purple.
  const cw = H * 0.09;
  const peak = H * 0.62;
  const foot = H * 0.36;
  const tri3 = (a, b, c, kk, col) => triN(m, at(...a, kk), at(...b, kk), at(...c, kk), want, col);
  // The chief: the part over the chevron's top edge (three triangles: the notch under the peak).
  tri3([-X, top], [X, top], [0, peak + cw], k + 2, field);
  tri3([X, top], [X, foot + cw], [0, peak + cw], k + 2, field);
  tri3([-X, top], [0, peak + cw], [-X, foot + cw], k + 2, field);
  // The chevron's two arms.
  for (const s of [-1, 1]) {
    const a = [s * X, foot];
    const b = [s * X, foot + cw];
    const c = [0, peak + cw];
    const e = [0, peak];
    tri3(a, b, c, k + 3, metal);
    tri3(a, c, e, k + 3, metal);
  }
  // Two stars in the chief.
  for (const s of [-1, 1]) star(s * X * 0.48, H * 0.8, H * 0.085, (a, b, c) => tri3(a, b, c, k + 4, metal));
  // The open book under the chevron: two pages tilted up to the spine, purple, a gold edge.
  const bw = X * 0.42;
  const by = H * 0.2;
  const bh = H * 0.13;
  for (const s of [-1, 1]) {
    const pts = [[0, by], [s * bw, by + bh * 0.25], [s * bw, by + bh * 1.25], [0, by + bh]];
    const P0 = s > 0 ? pts : pts.slice().reverse();
    tri3(P0[0], P0[1], P0[2], k + 4, field);
    tri3(P0[0], P0[2], P0[3], k + 4, field);
  }
  tri3([-0.012 * W, by - 0.01], [0.012 * W, by - 0.01], [0.012 * W, by + bh + 0.01], k + 5, metal);
  tri3([-0.012 * W, by - 0.01], [0.012 * W, by + bh + 0.01], [-0.012 * W, by + bh + 0.01], k + 5, metal);
  return m;
}

/** Capital letters of straight strokes with cut corners, as a smith bends them, in a cell 4 wide and 6 high: lists of [x0, y0, x1, y1]. */
const IRON_LETTERS = {
  A: [[0, 0, 1.9, 6], [1.9, 6, 3.8, 0], [0.75, 2.1, 3.05, 2.1]],
  D: [[0, 0, 0, 6], [0, 6, 2.2, 6], [2.2, 6, 3.7, 4.6], [3.7, 4.6, 3.7, 1.4], [3.7, 1.4, 2.2, 0], [2.2, 0, 0, 0]],
  E: [[0, 0, 0, 6], [0, 6, 3.4, 6], [0, 3.1, 2.7, 3.1], [0, 0, 3.4, 0]],
  F: [[0, 0, 0, 6], [0, 6, 3.4, 6], [0, 3.1, 2.7, 3.1]],
  I: [[1.8, 0, 1.8, 6]],
  L: [[0, 0, 0, 6], [0, 0, 3.2, 0]],
  P: [[0, 0, 0, 6], [0, 6, 2.6, 6], [2.6, 6, 3.6, 5.2], [3.6, 5.2, 3.6, 3.8], [3.6, 3.8, 2.6, 3], [2.6, 3, 0, 3]],
  R: [[0, 0, 0, 6], [0, 6, 2.6, 6], [2.6, 6, 3.6, 5.2], [3.6, 5.2, 3.6, 3.9], [3.6, 3.9, 2.6, 3.1], [2.6, 3.1, 0, 3.1], [1.9, 3.1, 3.7, 0]],
  ' ': [],
};

/**
 * A bowed iron sign over a gateway (St. Jasper's parade field, the owner's gate of 2026-12-26): two iron rails on one
 * bow, to go between two piers of the map's own; between them a dark plate with gilt letters, the same way round on both
 * faces; our own crest (crestMesh) on its middle, on both faces too. `half`: the bow's reach to either side, `foot`: the
 * height of its lower ends, `rise`: how much higher its middle is, `deep`: the band between the rails, `crest`: the
 * shield's width and height. `words`: capital letters IRON_LETTERS has, and spaces. From far off (level 2) only the
 * plate and a plain shield's place in the crest's colour. Nothing glows. Collides as nothing.
 */
export function gatewaySignMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const { half, foot, rise, deep, words } = g;
  const unknown = [...words].find((ch) => !IRON_LETTERS[ch]);
  if (unknown) throw new Error(`gatewaysign: no letter ${JSON.stringify(unknown)} (it has ${Object.keys(IRON_LETTERS).join('')})`);
  const [iron, plate, gilt] = [hex(look.iron), hex(look.plate), hex(look.metal)];
  // The bow: an arc of radius R through both ends and the middle, its centre at height cy.
  const R = (half * half + rise * rise) / (2 * rise);
  const cy = foot + rise - R;
  const A = Math.asin(half / R);
  const n = [18, 8, 3][level];
  const at = (r, t) => [r * Math.sin(t), cy + r * Math.cos(t)];
  const T = Array.from({ length: n + 1 }, (_, i) => -A + (2 * A * i) / n);
  if (level < 2) for (const r of [R, R + deep]) for (let i = 0; i < n; i++) bar(m, [...at(r, T[i]), 0], [...at(r, T[i + 1]), 0], r === R ? 0.07 : 0.06, iron);
  for (const dir of [1, -1]) for (let i = 0; i < n; i++) quadN(m, [...at(R, T[i]), dir * 0.012], [...at(R, T[i + 1]), dir * 0.012], [...at(R + deep, T[i + 1]), dir * 0.012], [...at(R + deep, T[i]), dir * 0.012], [0, 0, dir], plate);
  const top = foot + rise + deep + 0.02;
  if (level === 2) {
    const [x, y] = [g.crest[0] / 2, top + g.crest[1]];
    for (const dir of [1, -1]) quadN(m, [-x, top, dir * 0.04], [x, top, dir * 0.04], [x, y, dir * 0.04], [-x, y, dir * 0.04], [0, 0, dir], hex(look.field));
    return m;
  }
  // The letters stand along the bow, each upright on it.
  const pitch = ((R + deep / 2) * 2 * A * 0.9) / words.length;
  const [w, h, t] = [pitch * 0.66, deep * 0.58, 0.036];
  for (const dir of [1, -1]) [...words].forEach((ch, k) => {
    // (Who faces the +z side has +x on their left: there the reading runs to −x.)
    const a = (-dir * (k - (words.length - 1) / 2) * pitch) / (R + deep / 2);
    const put = (x, y) => {
      const u = -dir * ((x * w) / 3.8 - w / 2);
      const v = R + deep / 2 - h / 2 + (y * h) / 6;
      return [v * Math.sin(a) + u * Math.cos(a), cy + v * Math.cos(a) - u * Math.sin(a), dir * 0.02];
    };
    for (const [x0, y0, x1, y1] of IRON_LETTERS[ch]) {
      const [p, q] = [put(x0, y0), put(x1, y1)];
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      // (A stroke's ends go half its width further, so that two of them close their corner.)
      const [ex, ey] = [((q[0] - p[0]) / L) * (t / 2), ((q[1] - p[1]) / L) * (t / 2)];
      quadN(m, [p[0] - ex - ey, p[1] - ey + ex, p[2]], [q[0] + ex - ey, q[1] + ey + ex, q[2]], [q[0] + ex + ey, q[1] + ey - ex, q[2]], [p[0] - ex + ey, p[1] - ey - ex, p[2]], [0, 0, dir], gilt);
    }
  });
  // The crest, back to back.
  const c = crestMesh(seed, [...g.crest, 0.06], { form: 'wall' }, { ...look, board: look.iron }, level);
  for (const dir of [1, -1]) {
    const o = m.vertexCount;
    for (let i = 0; i < c.P.length; i += 3) m.vertex([dir * c.P[i], c.P[i + 1] + top, dir * (c.P[i + 2] + 0.03)], [dir * c.N[i], c.N[i + 1], dir * c.N[i + 2]], [0, 0], [c.C[i], c.C[i + 1], c.C[i + 2]]);
    for (const k of c.I) m.I.push(k + o);
  }
  return m;
}

// ---------------------------------------------------------------- the trophy case

/**
 * A glass-fronted trophy case: a wood cabinet base with doors, a display above it (a dark lining, two glass shelves,
 * cups and shields on them), a cornice; the glass is drawn as its frame and glazing bars only (the cups show). The
 * front is +z. Collides as its box.
 */
export function trophyCaseMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const r = rng(seed);
  const wood = hex(look.wood ?? '#4a2c1a');
  const lining = hex(look.lining ?? '#2b1d3d');
  const gold = hex(look.gold ?? '#c9a23a');
  const silverC = hex(look.silver ?? '#c2c5c8');
  const tone = woodTone(wood, r, look, seed);
  const X = w / 2;
  const Z = d / 2;
  const baseH = g.base ?? 0.8;
  box(m, [-X, 0, -Z], [X, baseH, Z], tone, ['ny']);
  box(m, [-X, h - 0.12, -Z], [X, h, Z], scale3(wood, 1.1), level >= 2 ? ['ny'] : []); // (its underside too: from below, the wall behind showed through it)
  if (level >= 2) {
    box(m, [-X, baseH, -Z], [X, h - 0.12, Z - 0.05], lining, ['ny']);
    return m;
  }
  // The display: lining at the back and sides, its floor and two shelves.
  quadN(m, [-X + 0.05, baseH, -Z + 0.04], [X - 0.05, baseH, -Z + 0.04], [X - 0.05, h - 0.12, -Z + 0.04], [-X + 0.05, h - 0.12, -Z + 0.04], [0, 0, 1], lining);
  box(m, [-X, baseH, -Z], [-X + 0.05, h - 0.12, Z], tone, ['ny', 'py']);
  box(m, [X - 0.05, baseH, -Z], [X, h - 0.12, Z], tone, ['ny', 'py']);
  const shelves = [baseH, baseH + (h - baseH - 0.12) * 0.36, baseH + (h - baseH - 0.12) * 0.68];
  // (What isn't wood reads no grain of the case's: the glass shelves, and the metal, which is painted as polished: kit/polish.mjs.)
  const smooth = [];
  const bright = (draw) => {
    const from = m.P.length / 3;
    draw();
    smooth.push([from, m.P.length / 3]);
  };
  for (const y of shelves.slice(1)) bright(() => box(m, [-X + 0.05, y - 0.012, -Z + 0.04], [X - 0.05, y, Z - 0.04], hex('#b9cbd0'), []));
  // The front: a frame and glazing bars.
  // (A little inside the sides' own faces: in one plane with them it would flicker.)
  const [fz, fx] = [Z - 0.024, X - 0.034];
  // (Nor are their ends drawn inside the sides: moved apart farther off, those would push the case's own sides out.)
  for (const x of [-fx, 0, fx]) box(m, [x - 0.03, baseH, fz - 0.02], [x + 0.03, h - 0.12, fz + 0.02], tone, ['ny', 'py', ...(x < 0 ? ['nx'] : x > 0 ? ['px'] : [])]);
  box(m, [-X + 0.004, baseH, fz - 0.018], [X - 0.004, baseH + 0.05, fz + 0.018], tone, ['ny', 'nx', 'px']);
  // Cups and shields on each shelf.
  for (const [si, y] of shelves.entries()) {
    const n = level === 0 ? 4 : 2;
    for (let k = 0; k < n; k++) {
      const x = -X + 0.25 + ((w - 0.5) * (k + 0.5)) / n + r.range(-0.05, 0.05);
      const col = (k + si) % 3 === 2 ? silverC : gold;
      if ((k + si) % 4 === 3) {
        // A shield on a stand: a small plaque leaning on the lining.
        box(m, [x - 0.12, y, -Z + 0.06], [x + 0.12, y + 0.3, -Z + 0.09], tone, []);
        bright(() => polishedPlate(m, x - 0.08, y + 0.06, x + 0.08, y + 0.24, -Z + 0.095, col, { sheen: level === 0 }));
        continue;
      }
      if (g.season && level === 0 && si === 1 && k < 2) continue;
      const s = 0.7 + r.next() * 0.6;
      if (g.season && level === 0) bright(() => polishedPlate(m, x - 0.05, y, x + 0.05, y + 0.035, -Z + 0.318, hex('#a9863f'), { rim: 0.004, sheen: false }));
      // (One looks down into those on the lower shelves.)
      bright(() => cup(m, [x, y, -Z + 0.22], s, col, { mouth: level === 0 && si < 2, plain: level > 0 }));
    }
  }
  if (g.season) {
    // A season's shelf: the team's photograph in the middle, the pennant they won behind the cups over it, and what the case holds on a plate on its top.
    const y = shelves[1];
    const px = -0.48;
    box(m, [px - 0.24, y, -Z + 0.1], [px + 0.24, y + 0.34, -Z + 0.115], hex('#3a2417'), ['nz']);
    const from = m.P.length / 3;
    classPhoto(m, px - 0.225, px + 0.225, y + 0.012, y + 0.328, -Z + 0.117, 11, look.year ?? '1953', level);
    const [py0, py1, z] = [shelves[2] + 0.17, shelves[2] + 0.35, -Z + 0.045];
    triN(m, [0.1, py0, z], [0.9, (py0 + py1) / 2, z], [0.1, py1, z], [0, 0, 1], hex(look.pennant ?? '#7a2730'));
    quadN(m, [0.1, py0, z + 0.001], [0.15, py0 + 0.005, z + 0.001], [0.15, py1 - 0.005, z + 0.001], [0.1, py1, z + 0.001], [0, 0, 1], hex('#e6dcc2'));
    // (Under the top rail, behind the front's own depth.)
    const [ny, nz] = [h - 0.195, Z - 0.045];
    polishedPlate(m, px - 0.32, ny, px + 0.32, ny + 0.075, nz, hex('#a9863f'), { rim: 0.008, sheen: false });
    if (level === 0) letters(m, 'ACADEMY TROPHIES', px, ny + 0.018, nz + 0.002, 0.04, hex('#2b1d12'), { centre: true });
    // (Nor paper, felt and brass.)
    smooth.push([from, m.P.length / 3]);
  }
  return plainCanvas(m, ...smooth);
}

// ---------------------------------------------------------------- the honours board

/**
 * A mesh whose corners in `parts` (each from, to) are painted canvas or metal: they all read (nearly) one spot of the family's detail picture, so
 * no wood grain runs over a painted face; every other corner reads it where it lies, as always (kit/glb.mjs).
 */
function plainCanvas(m, ...parts) {
  m.detail = [];
  for (let v = 0; v < m.P.length / 3; v++) {
    const [x, y, z] = [m.P[v * 3], m.P[v * 3 + 1], m.P[v * 3 + 2]];
    const uv = detailCoords(x, y, z, [m.N[v * 3], m.N[v * 3 + 1], m.N[v * 3 + 2]]);
    m.detail.push(...(parts.some(([from, to]) => v >= from && v < to) ? uv.map((c) => c * 0.02) : uv));
  }
  return m;
}

/** A board, four strips of frame before it, and between them an officer's portrait (paintOfficer, brought to this size); gives the canvas's corners in `m`. */
function framedOfficer(m, [pw, ph, f], py, back, front, gilt, look, level) {
  const z = 0.03;
  box(m, [-pw / 2, py, back], [pw / 2, py + ph, z], gilt, ['nz']);
  for (const s of [-1, 1]) {
    box(m, [s > 0 ? pw / 2 - f : -pw / 2, py, z], [s > 0 ? pw / 2 : -pw / 2 + f, py + ph, front], gilt, ['nz']);
    box(m, [-pw / 2 + f, s > 0 ? py + ph - f : py, z], [pw / 2 - f, s > 0 ? py + ph : py + f, front], gilt, ['nz', 'px', 'nx']);
  }
  const c = new Mesh();
  paintOfficer(c, 0.4, 1, 0.075, z + 0.002, look.sitter, look, level);
  for (let k = 0; k < c.P.length; k += 3) {
    c.P[k] *= (pw - 2 * f) / 0.65;
    c.P[k + 1] = py + f + ((c.P[k + 1] - 0.075) * (ph - 2 * f)) / 0.85;
  }
  const from = m.P.length / 3;
  append(m, c);
  return [from, m.P.length / 3];
}

/**
 * An honours board for a corridor wall: a portrait in a gilt frame between two bronze plaques. The portrait is a dark
 * oil of a figure seen as a head-and-shoulders shape against a warm ground (no face, nobody real); the plaques are cast
 * bronze with a raised border and lines of relief standing for lettering (no words). Its back on −z, face +z. Collides
 * as nothing. `look.sitter` (0 bareheaded, 1 with a cap, 2 older, bearded) paints an officer of nobody's likeness there
 * instead, on a lighter ground one can make out on a white wall, his canvas set back in its frame and without wood grain.
 */
export function honoursMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const r = rng(seed);
  const gilt = hex(look.gilt ?? '#b08d3e');
  const bronze = hex(look.bronze ?? '#6e4f2a');
  const dark = hex(look.ground ?? '#3a2a1c');
  const figure = hex(look.figure ?? '#1d1a18');
  const back = -d / 2;
  const front = d / 2 - 0.006;
  const [pw, ph] = g.portrait ?? [0.8, 1.05];
  const py = (h - ph) / 2;
  const f = 0.08;
  const plate = (z, c) => quadN(m, [-pw / 2 + f, py + f, z], [pw / 2 - f, py + f, z], [pw / 2 - f, py + ph - f, z], [-pw / 2 + f, py + ph - f, z], [0, 0, 1], c);
  const plain = look.sitter === undefined;
  // The portrait: frame, canvas, the figure (shoulders and a head as plain shapes) or a painted officer.
  let paper = null;
  if (g.roll) {
    // A board of names in place of the portrait: a wooden frame, the names in gilt.
    const wood = hex(look.wood ?? '#4a2c1a');
    box(m, [-pw / 2, py, back], [pw / 2, py + ph, front - 0.02], wood, ['nz']);
    if (level < 2) for (const [p, q] of [[[-pw / 2, py], [pw / 2, py + 0.05]], [[-pw / 2, py + ph - 0.05], [pw / 2, py + ph]], [[-pw / 2, py + 0.05], [-pw / 2 + 0.05, py + ph - 0.05]], [[pw / 2 - 0.05, py + 0.05], [pw / 2, py + ph - 0.05]]]) box(m, [p[0], p[1], front - 0.02], [q[0], q[1], front], scale3(wood, 1.2), ['nz']);
    paper = m.P.length / 3;
    rollOfNames(m, -pw / 2 + 0.05, pw / 2 - 0.05, py + 0.05, py + ph - 0.05, front - 0.018, look, level);
  }
  const canvas = g.roll || plain || level >= 2 ? null : framedOfficer(m, [pw, ph, f], py, back, front, gilt, look, level);
  if (!canvas && !g.roll) box(m, [-pw / 2, py, back], [pw / 2, py + ph, front], gilt, ['nz']);
  if (level >= 2) {
    if (!plain && !g.roll) plate(front + 0.002, dark);
    for (const s of [-1, 1]) box(m, [s * (w / 2) - (s > 0 ? 0.5 : 0), py + 0.15, back], [s * (w / 2) + (s < 0 ? 0.5 : 0), py + ph - 0.15, front - 0.02], bronze, ['nz']);
    return m;
  }
  if (plain && !g.roll) {
    plate(front + 0.002, dark);
    const zf = front + 0.004;
    const cx = 0;
    const sh = py + f + 0.02;
    quadN(m, [cx - 0.26, sh, zf], [cx + 0.26, sh, zf], [cx + 0.18, sh + 0.32, zf], [cx - 0.18, sh + 0.32, zf], [0, 0, 1], figure);
    const head = arcPts(cx, sh + 0.5, 0.13, 0, TAU, level === 0 ? 14 : 8).slice(0, -1);
    for (let i = 1; i + 1 < head.length; i++) triN(m, [head[0][0], head[0][1], zf], [head[i][0], head[i][1], zf], [head[i + 1][0], head[i + 1][1], zf], [0, 0, 1], scale3(figure, 1.6));
  }
  // The plaques either side.
  const qw = g.plaque?.[0] ?? 0.5;
  const qh = g.plaque?.[1] ?? 0.7;
  const cast = [];
  for (const s of [-1, 1]) {
    const qx = s * (pw / 2 + 0.15 + qw / 2);
    if (Math.abs(qx) + qw / 2 > w / 2 + 1e-6) continue;
    const qy = py + (ph - qh) / 2;
    const from = m.P.length / 3;
    box(m, [qx - qw / 2, qy, back], [qx + qw / 2, qy + qh, back + d * 0.6], bronze, ['nz', 'pz']);
    polishedPlate(m, qx - qw / 2, qy, qx + qw / 2, qy + qh, back + d * 0.6, bronze, { sheen: level === 0 });
    // Raised border and relief lines.
    const bz = back + d * 0.6 + 0.004;
    wallBand(m, [[qx - qw / 2 + 0.03, qy + 0.03], [qx + qw / 2 - 0.03, qy + 0.03], [qx + qw / 2 - 0.03, qy + qh - 0.03], [qx - qw / 2 + 0.03, qy + qh - 0.03], [qx - qw / 2 + 0.03, qy + 0.03]], 0.02, bz, 1, scale3(bronze, 1.5));
    if (level === 0) {
      const lines = g.lines ?? 7;
      for (let k = 0; k < lines; k++) {
        const y = qy + qh - 0.1 - k * ((qh - 0.18) / lines);
        const len = (qw - 0.14) * (k === 0 ? 0.7 : 0.5 + r.next() * 0.45);
        quadN(m, [qx - len / 2, y - 0.012, bz], [qx + len / 2, y - 0.012, bz], [qx + len / 2, y + 0.012, bz], [qx - len / 2, y + 0.012, bz], [0, 0, 1], scale3(bronze, 1.35));
      }
    }
    cast.push([from, m.P.length / 3]);
  }
  // (No wood grain on the names and the cast plaques.)
  if (paper !== null) return plainCanvas(m, [paper, m.P.length / 3]);
  return plainCanvas(m, ...(canvas ? [canvas] : []), ...cast);
}

// ---------------------------------------------------------------- the gym's vault bay

/**
 * One 8 m bay of a barrel-vaulted hall's roof (the gym, photos 2 and 3): a segmental vault across the room (x) from
 * springing to springing, `rise` high, springing `spring` m over the prop's foot, the length of the bay (z): its boarded
 * underside facing into the room and, over it, a sheet roof facing the sky (so a hall left open at the top, ceiling
 * Open, is roofed by it); a steel bowstring truss across the bay's middle (a curved top chord under the boards, a
 * straight tie at the springing, a zigzag of webs, plates where it bears on the walls); `lamps` pendant lamp shades
 * hung from the tie (looks only: a set piece's light gives the light). `ends: "back"` also fills the vault's end on −z
 * with a wall (the gable over a hall's end wall, `gable` colour). Collides as steps of slabs along the bay, 0.1 m each
 * from the crown out to the walls (the gable, the ribs and the lamps are drawn only).
 */
export function vaultBayMesh(seed, size, g, look, level) {
  if (g.shape === 'truss') return trussBayMesh(seed, size, g, look, level);
  if (g.shape === 'gallery') return galleryFrontMesh(seed, size, g, look, level);
  const [w, h, d] = size;
  const m = new Mesh();
  const boards = hex(look.boards ?? '#c9a77a');
  const steel = hex(look.steel ?? '#3c4045');
  const shade = hex(look.shade ?? '#2c2f33');
  const sheet = hex(look.roof ?? '#55595e');
  const gable = hex(look.gable ?? '#8a4a36');
  const X = w / 2;
  const Z = d / 2;
  const end = -Z + 0.04; // The filled end's middle plane: gable, glass and mullions lie about it, all inside the piece's size.
  const from = g.ends === 'back' ? end - 0.006 : -Z; // (The boards end at the gable: past it their underside showed as a thin broken line.)
  const s0 = g.spring ?? 0;
  const rise = Math.min(g.rise ?? h - s0 - 0.1, h - s0 - 0.06);
  const R = (X * X + rise * rise) / (2 * rise);
  const yc = s0 + rise - R;
  // `planks` (the arch variants: the owner's gym photo, warm pale planks running the hall's length): the near level
  // splits the boards into narrower planks of a few tones with a darker seam between them, the far ones keep 2 tones.
  const planks = look.planks ?? 0;
  const n = level === 0 ? (planks ? 24 * planks : 24) : level === 1 ? 12 : 6;
  const tones = [1, 0.93, 0.86, 0.97, 0.9];
  const a0 = Math.asin(X / R);
  const at = (t, rr = R) => {
    const a = -a0 + 2 * a0 * t;
    return [rr * Math.sin(a), yc + rr * Math.cos(a)];
  };
  for (let i = 0; i < n; i++) {
    const [x0, y0] = at(i / n);
    let [x1, y1] = at((i + 1) / n);
    const c = planks && level === 0 ? scale3(boards, tones[(i * 7 + seed) % tones.length]) : level === 0 && i % 2 ? scale3(boards, 0.9) : boards;
    // The boards, facing down into the room; the sheet roof a little over them, facing up.
    quadN(m, [x0, y0, from], [x1, y1, from], [x1, y1, Z], [x0, y0, Z], [-(x0 + x1) / 2, yc - (y0 + y1) / 2, 0], c);
    if (planks && level === 0) {
      // The seam at the plank's edge: a thin darker strip a hair under the boards.
      const [sx0, sy0] = at(i / n, R - 0.004);
      const [sx1, sy1] = at(i / n + 0.06 / (2 * a0 * R), R - 0.004);
      quadN(m, [sx0, sy0, from], [sx1, sy1, from], [sx1, sy1, Z], [sx0, sy0, Z], [-(sx0 + sx1) / 2, yc - (sy0 + sy1) / 2, 0], scale3(boards, 0.55));
    }
    const [u0, v0] = [x0, y0 + 0.06];
    let [u1, v1] = [x1, y1 + 0.06];
    quadN(m, [u0, v0, -Z], [u1, v1, -Z], [u1, v1, Z], [u0, v0, Z], [(u0 + u1) / 2, (v0 + v1) / 2 - yc, 0], sheet);
    // (The end's gable and lunette keep the 24 segments however many planks: i steps over a whole strip.)
    const step = planks && level === 0 ? planks : 1;
    if (i % step) continue;
    if (step > 1) [x1, y1] = at((i + step) / n), [u1, v1] = [x1, y1 + 0.06];
    if (g.ends === 'back' && g.lunette) {
      // A lunette (the owner's gym photo: a big half-round window in the end under the vault): the segment glazed in
      // pale glass, both faces, 15 mm in front of the gable's, with the mullions standing 20 mm before it on both (below).
      // Coloured glazing (`glass2`, the gym's front in the owner's photo 12): strips of two colours in turn.
      const glass = hex(look.glass2 && (i / step) % 2 ? look.glass2 : look.glass ?? '#bcd3dc');
      const [g0, h0] = at(i / n, R - 0.35);
      const [g1, h1] = at((i + step) / n, R - 0.35);
      for (const dir of [-1, 1]) triN(m, [0, s0 + 0.35, end + dir * 0.02], [g0, Math.max(s0 + 0.35, h0), end + dir * 0.02], [g1, Math.max(s0 + 0.35, h1), end + dir * 0.02], [0, 0, dir], glass);
    }
    if (g.ends === 'back') {
      // The gable on −z: the segment between the arc and the springing line, both faces.
      for (const dir of [-1, 1]) triN(m, [0, s0, end + dir * 0.005], [u0, v0, end + dir * 0.005], [u1, v1, end + dir * 0.005], [0, 0, dir], gable);
      for (const dir of [-1, 1]) triN(m, [0, s0, end + dir * 0.005], [-X, s0, end + dir * 0.005], [X, s0, end + dir * 0.005], [0, 0, dir], gable);
      if (look.fascia && level < 2) {
        // A dark metal fascia following the curve on the end's outer face (photo 12), 0.36 m deep under the roof's edge.
        const [f0, k0] = at(i / n, R - 0.3);
        const [f1, k1] = at((i + step) / n, R - 0.3);
        quadN(m, [f0, k0, -Z + 0.001], [f1, k1, -Z + 0.001], [u1, v1, -Z + 0.001], [u0, v0, -Z + 0.001], [0, 0, -1], hex(look.fascia));
      }
    }
  }
  if (g.ends === 'back' && g.lunette) {
    // The lunette's mullions and sill (from far away their two faces only: without them the window was one sheet of glass).
    const frame = hex(look.rib ?? '#e6e1d6');
    for (let x = -X + 1.6; x < X - 1.4; x += 1.6) {
      const top = yc + Math.sqrt(Math.max(0, R * R - x * x)) - 0.35;
      if (top - s0 < 0.6) continue;
      if (level < 2) box(m, [x - 0.06, s0 + 0.3, -Z], [x + 0.06, top, end + 0.04], frame, []);
      else for (const dir of [-1, 1]) quadN(m, [x - 0.06, s0 + 0.35, end + dir * 0.04], [x + 0.06, s0 + 0.35, end + dir * 0.04], [x + 0.06, top, end + dir * 0.04], [x - 0.06, top, end + dir * 0.04], [0, 0, dir], frame);
    }
    // (The sill as wide as the arc is there: its ends stuck out through the roof's edge.)
    const wide = Math.min(X - 0.4, Math.sqrt(Math.max(0, (R - 0.02) ** 2 - (s0 + 0.37 - yc) ** 2)));
    if (level < 2) box(m, [-wide, s0 + 0.25, -Z], [wide, s0 + 0.37, end + 0.06], frame, []);
  }
  if (level === 0) {
    // Each slab holds its whole stretch of the boards and of the sheet over them: a shot that strikes a prop's box is tested
    // against what is drawn inside that box (shared sim/propShotShapes.ts), so boards outside it would let the shot by.
    // (A millimetre inside its size: a set piece's quarter turn is rounded, and what collides stays inside its footprint.)
    const steps = Math.max(1, Math.round(rise / 0.1));
    const down = (i) => (rise * i) / steps;
    const out = (i) => (i === steps ? X - 0.001 : Math.sqrt(R * R - (R - down(i)) ** 2));
    const [z0, z1] = [-Z + 0.001, Z - 0.001];
    m.boxes = [];
    for (let i = 0; i < steps; i++) {
      const [y0, y1] = [Math.max(s0, s0 + rise - down(i + 1) - 0.01), Math.min(h, s0 + rise - down(i) + 0.07)];
      if (i === 0) m.boxes.push([-out(1), y0, z0, out(1), y1, z1]);
      else m.boxes.push([-out(i + 1), y0, z0, -out(i), y1, z1], [out(i), y0, z0, out(i + 1), y1, z1]);
    }
  }
  if (level >= 2) return m;
  if (g.rib === 'arch') {
    // An arched rib in place of the truss (the owner's gym photo: arched ribs of darker wood under the boards, no tie):
    // a deep rib following the vault across the bay's middle, and the lamps hung from it on rods.
    const rib = hex(look.rib ?? '#e6e1d6');
    const zt = g.at ?? 0;
    const k = level === 0 ? 20 : 10;
    const arc = Array.from({ length: k + 1 }, (_, i) => at(i / k, R - 0.22));
    for (let i = 0; i < k; i++) bar(m, [arc[i][0], arc[i][1], zt], [arc[i + 1][0], arc[i + 1][1], zt], 0.4, rib);
    const lamps = g.lamps ?? 4;
    for (let i = 0; i < lamps; i++) {
      const x = -X + (w * (i + 0.5)) / lamps;
      const top = yc + Math.sqrt(Math.max(0, R * R - x * x)) - 0.3;
      const y1 = Math.max(s0 - 0.6, top - (g.drop ?? 1) - 0.6);
      bar(m, [x, top, zt + 0.6], [x, y1, zt + 0.6], 0.03, rib);
      box(m, [x - 0.3, y1 - 0.12, zt + 0.3], [x + 0.3, y1, zt + 0.9], hex(look.shade ?? '#2c2f33'), []);
    }
    return m;
  }
  const tie = s0 + (g.tie ?? 0);
  const t = 0.12;
  const zt = g.at ?? 0;
  const k = level === 0 ? 16 : 8;
  const chord = Array.from({ length: k + 1 }, (_, i) => at(i / k, R - 0.2)).map(([x, y]) => [x, Math.max(y, tie + 0.05)]);
  for (let i = 0; i < k; i++) bar(m, [chord[i][0], chord[i][1], zt], [chord[i + 1][0], chord[i + 1][1], zt], t, steel);
  bar(m, [-X + 0.3, tie, zt], [X - 0.3, tie, zt], t * 0.8, steel, { ends: true });
  for (let i = 1; i < k; i++) {
    const [x, y] = chord[i];
    const xb = chord[i + (i % 2 ? 1 : -1)][0];
    if (y - tie < 0.15) continue;
    bar(m, [x, y, zt], [xb, tie, zt], t * 0.5, steel);
  }
  for (const s of [-1, 1]) box(m, [s > 0 ? X - 0.3 : -X, tie - 0.3, zt - 0.15], [s > 0 ? X : -X + 0.3, tie + 0.1, zt + 0.15], steel, []);
  // Pendant lamps hung from the tie on rods.
  const lamps = g.lamps ?? 4;
  const drop = Math.min(g.drop ?? 1, tie - 0.32);
  for (let i = 0; i < lamps; i++) {
    const x = -X + (w * (i + 0.5)) / lamps;
    bar(m, [x, tie, zt + 0.6], [x, tie - drop, zt + 0.6], 0.03, steel);
    const c = new Mesh();
    lathe(c, [[0.04, 0.3], [0.12, 0.26], [0.3, 0.02], [0.32, 0]], level === 0 ? 10 : 6, () => shade);
    for (let j = 0; j < c.P.length; j += 3) {
      c.P[j] += x;
      c.P[j + 1] += tie - drop - 0.3;
      c.P[j + 2] += zt + 0.6;
    }
    append(m, c);
    const discPts = arcPts(0, 0, 0.3, 0, TAU, 8).slice(0, 8);
    for (let j = 1; j + 1 < discPts.length; j++) triN(m, [x + discPts[0][0], tie - drop - 0.29, zt + 0.6 + discPts[0][1]], [x + discPts[j][0], tie - drop - 0.29, zt + 0.6 + discPts[j][1]], [x + discPts[j + 1][0], tie - drop - 0.29, zt + 0.6 + discPts[j + 1][1]], [0, -1, 0], hex('#e9e4d4'));
  }
  return m;
}

// >>> truss bay
/**
 * The Timber Truss Bay (`shape: "truss"`, St. Jasper's chapel: a dark timber roof on trusses over a nave 24 m across):
 * one bay of a low open roof seen from inside. Two boarded slopes from the walls' top (`eaves` m over the foot) up to
 * the ridge (`ridge`), purlins along the bay and rafters under them, and one truss at `at` along the bay (a bay's
 * buttress stands on the same line): a tie beam, a king post with raking struts, posts down the walls onto stone
 * corbels at the foot, and curved braces from the posts to the tie. The boards face down only: the roof over them (two
 * tilted blocks) is the piece's own. Collides as nothing.
 */
function trussBayMesh(seed, size, g, look, level) {
  const [w, , d] = size;
  const m = new Mesh();
  const boards = hex(look.boards ?? '#5b3f29');
  const beam = hex(look.beam ?? '#35241a');
  const stone = hex(look.stone ?? '#b8ad98');
  const X = w / 2;
  const Z = d / 2;
  const [ye, yr] = [g.eaves ?? 3.6, g.ridge ?? 5.7];
  const at = g.at ?? 0;
  const y = (x) => yr - ((yr - ye) * Math.abs(x)) / X;
  const r = rng(seed);
  // The boards: strips along the bay, of a few tones.
  const n = level === 0 ? 14 : level === 1 ? 5 : 1;
  for (const s of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      const [x0, x1] = [(s * X * i) / n, (s * X * (i + 1)) / n];
      quadN(m, [x0, y(x0), -Z], [x1, y(x1), -Z], [x1, y(x1), Z], [x0, y(x0), Z], [0, -1, 0], scale3(boards, level === 0 ? 0.82 + r.next() * 0.3 : 0.95));
    }
  }
  const post = 0.36;
  const tie = ye - 0.5;
  // A beam in the plane of the truss, from (x0, y0) to (x1, y1), `t` across.
  const timber = (x0, a, x1, b, t = 0.3, z = at) => bar(m, [x0, a, z], [x1, b, z], t, beam);
  timber(-X, tie, X, tie, 0.42);
  for (const s of [-1, 1]) timber(s * (X - 0.06), ye - 0.28, 0, yr - 0.26, 0.34);
  if (level < 2) {
    // The king post and the raking struts.
    timber(0, tie, 0, yr - 0.2, 0.34);
    for (const s of [-1, 1]) {
      timber(s * 0.3, tie + 0.15, s * X * 0.4, y(X * 0.4) - 0.3, 0.24);
      timber(s * X * 0.66, tie, s * X * 0.66, y(X * 0.66) - 0.3, 0.24);
      // The wall post on its corbel, and the curved brace up to the tie.
      box(m, [Math.min(s * X, s * (X - post)), 0.5, at - post / 2], [Math.max(s * X, s * (X - post)), tie, at + post / 2], beam, ['py', s > 0 ? 'px' : 'nx']);
      box(m, [Math.min(s * X, s * (X - 0.55)), 0.18, at - 0.28], [Math.max(s * X, s * (X - 0.55)), 0.5, at + 0.28], stone, [s > 0 ? 'px' : 'nx']);
      box(m, [Math.min(s * X, s * (X - 0.32)), 0, at - 0.2], [Math.max(s * X, s * (X - 0.32)), 0.18, at + 0.2], stone, [s > 0 ? 'px' : 'nx']);
      const k = level === 0 ? 6 : 3;
      const [bx, by] = [X - post, 0.75];
      const [rx, ry] = [4.2, tie - 0.15 - by];
      const p = Array.from({ length: k + 1 }, (_, i) => [s * (bx - rx + rx * Math.cos((i / k) * (Math.PI / 2))), by + ry * Math.sin((i / k) * (Math.PI / 2))]);
      for (let i = 0; i < k; i++) timber(p[i][0], p[i][1], p[i + 1][0], p[i + 1][1], 0.28);
    }
    // Purlins the length of the bay, the ridge piece, and rafters across the slopes.
    for (const x of [-0.72 * X, -0.4 * X, 0.4 * X, 0.72 * X]) box(m, [x - 0.12, y(x) - 0.34, -Z], [x + 0.12, y(x) - 0.04, Z], beam, ['py', 'pz', 'nz']);
    box(m, [-0.14, yr - 0.36, -Z], [0.14, yr - 0.02, Z], beam, ['py', 'pz', 'nz']);
    if (level === 0) {
      const k = 6;
      for (let i = 0; i < k; i++) {
        const z = -Z + (d * (i + 0.5)) / k;
        for (const s of [-1, 1]) bar(m, [s * (X - 0.03), ye - 0.06, z], [0, yr - 0.06, z], 0.12, scale3(beam, 1.15));
      }
    }
  }
  return m;
}
// <<< truss bay

// >>> gallery front
/**
 * The front of a gallery across the same nave (`shape: "gallery"`; St. Jasper's chapel, owner 2026-12-26: a dark wooden
 * rail of pointed arches with a round clock in the middle): a casing round a parapet a metre high. The foot is the
 * gallery's floor. Towards the nave (+z): a moulding along the foot, a row of `bays` pointed arches cut `deep` metres
 * into the wood, a broad cap; the two middle bays make room for the clock (the school's own clock face, no numerals or
 * name). Towards the gallery (−z): plain boards. The parapet it hides stands `deep` + 5 cm behind the front, 0.12 m
 * thick. The cap's top is at `top`, as near the parapet's as it can be: what looks like cover is cover. Nothing moves.
 * Collides as nothing (the parapet does).
 */
function galleryFrontMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [wood, hollow, trim, inside_] = [look.wood ?? '#5a3a25', look.hollow ?? '#23160f', look.trim ?? '#6b4630', look.inside ?? '#4a3020'].map(hex);
  const X = size[0] / 2;
  const front = size[2] / 2;
  const deep = g.deep ?? 0.09;
  const top = g.top ?? 1.1;
  const cap = top - 0.1;
  const bays = g.bays ?? 36;
  const p = (2 * X) / bays;
  const zf = front - 0.05;
  const zr = zf - deep;
  const zi = zr - 0.19;
  const [foot, sill] = [0.08, 0.16];
  // The mouldings along the foot and the top (a hair behind the clock's own front).
  const zm = front - 0.012;
  box(m, [-X, 0, zr], [X, foot, zm], trim, ['nx', 'px', 'nz']);
  box(m, [-X, cap, zi - 0.03], [X, top, zm], trim, level === 0 ? ['nx', 'px', 'ny'] : ['nx', 'px', 'ny', 'nz']);
  quadN(m, [-X, cap, zf], [X, cap, zf], [X, cap, zm], [-X, cap, zm], [0, -1, 0], scale3(trim, 0.7));
  // The boards towards the gallery.
  quadN(m, [-X, 0, zi], [X, 0, zi], [X, cap, zi], [-X, cap, zi], [0, 0, -1], inside_);
  const half = p * 0.415;
  const spring = cap - 0.07 - half * Math.sqrt(3);
  const gap = [bays / 2 - 1, bays / 2];
  if (level === 0) {
    const r = rng(seed);
    for (let i = 1; i < bays / 2; i++) quadN(m, [-X + i * 2 * p - 0.03, 0, zi - 0.006], [-X + i * 2 * p + 0.03, 0, zi - 0.006], [-X + i * 2 * p + 0.03, cap, zi - 0.006], [-X + i * 2 * p - 0.03, cap, zi - 0.006], [0, 0, -1], scale3(inside_, 0.8));
    quadN(m, [-X, foot, zf], [X, foot, zf], [X, sill, zf], [-X, sill, zf], [0, 0, 1], wood);
    quadN(m, [-X, sill, zr], [X, sill, zr], [X, cap, zr], [-X, cap, zr], [0, 0, 1], hollow);
    for (let i = 0; i < bays; i++) {
      const cx = -X + (i + 0.5) * p;
      const c = scale3(wood, 0.92 + r.next() * 0.16);
      if (gap.includes(i)) {
        quadN(m, [cx - p / 2, sill, zf], [cx + p / 2, sill, zf], [cx + p / 2, cap, zf], [cx - p / 2, cap, zf], [0, 0, 1], wood);
        continue;
      }
      const light = pointedLight(cx, half, sill, spring, 3);
      // The post between two arches, the wood over the arch in two halves, the arch's own edge.
      for (const s of [-1, 1]) {
        const [xo, xi] = [cx + (s * p) / 2, cx + s * half];
        quadN(m, [xo, sill, zf], [xi, sill, zf], [xi, spring, zf], [xo, spring, zf], [0, 0, 1], c);
        const arc = s > 0 ? light.slice(2, 6) : light.slice(5).reverse();
        wallFan(m, [[xo, cap], [xo, spring], ...arc, [cx, cap]], zf, 1, c);
        quadN(m, [xi, sill, zf], [xi, spring, zf], [xi, spring, zr], [xi, sill, zr], [-s, 0, 0], scale3(c, 0.62));
        for (let k = 0; k < 3; k++) quadN(m, [...arc[k], zf], [...arc[k + 1], zf], [...arc[k + 1], zr], [...arc[k], zr], [cx - arc[k][0], -0.4, 0], scale3(c, 0.55));
      }
    }
  } else {
    quadN(m, [-X, foot, zf], [X, foot, zf], [X, cap, zf], [-X, cap, zf], [0, 0, 1], wood);
    if (level === 1) for (let i = 0; i < bays; i++) if (!gap.includes(i)) wallFan(m, pointedLight(-X + (i + 0.5) * p, half, sill, spring, 1), zf + 0.005, 1, hollow);
    if (level === 2) quadN(m, [-X, sill, zf + 0.005], [X, sill, zf + 0.005], [X, cap - 0.1, zf + 0.005], [-X, cap - 0.1, zf + 0.005], [0, 0, 1], mix3(wood, hollow, 0.6));
  }
  // The clock on the rail's middle: the tower's face (its hands are made for 2.6 m) at a smaller scale, no wood grain on it.
  const R = g.clock ?? 0.53;
  const k = R / 1.3;
  const clock = clockFaceMesh(seed, [2.6, 2.6, 0.06 / k], { ring: 0.18, marks: [0.22, 0.07], time: g.time ?? [10, 10] }, { dial: look.dial ?? '#efe8d4', ring: look.ring ?? '#a8823a', marks: look.hands ?? '#1d1e20', hands: look.hands ?? '#1d1e20', grime: 0.1 }, level);
  clock.P = clock.P.map((v) => v * k);
  bare(m, () => shift(m, clock, 0, 0.54 - R, front - 0.03));
  return m;
}
// <<< gallery front

// >>> arched leaves
/**
 * The Arched Double Door standing open (`archleaves`, St. Jasper's chapel: red double doors under a round head): the two
 * leaves of a 3 m wide, 3.6 m high round-headed doorway folded right back against the wall either side of it, so the
 * doorway is clear and the red shows from across the lawn. Boards, black strap hinges and a ring on each leaf. Its back
 * (−z) is the wall's face. Collides as nothing: the leaves lie 14 cm off the wall.
 */
export function archLeavesMesh(seed, size, g, look, level) {
  const [, , d] = size;
  const m = new Mesh();
  const r = rng(seed);
  const wood = hex(look.wood ?? '#a3281f');
  const iron = hex(look.iron ?? '#1f1d1d');
  const [half, spring] = [g.half ?? 1.5, g.spring ?? 2.1];
  const x0 = half + 0.05;
  const zb = -d / 2 + 0.05;
  const zf = zb + 0.08;
  const top = (u) => spring + Math.sqrt(Math.max(0, half * half - (half - u) * (half - u)));
  const n = level === 0 ? 6 : level === 1 ? 3 : 2;
  for (const s of [-1, 1]) {
    const X = (u) => s * (x0 + u);
    for (let i = 0; i < n; i++) {
      const [a, b] = [(half * i) / n, (half * (i + 1)) / n];
      const c = scale3(wood, level === 0 ? 0.88 + r.next() * 0.22 : 1);
      const k = level === 0 ? 2 : 1;
      const pts = [[X(a), 0.03], [X(b), 0.03]];
      for (let j = 0; j <= k; j++) pts.push([X(b + ((a - b) * j) / k), top(b + ((a - b) * j) / k)]);
      wallPoly(m, s > 0 ? pts : pts.slice().reverse(), zf, 1, c);
      for (let j = 0; j < k; j++) {
        const [u0, u1] = [a + ((b - a) * j) / k, a + ((b - a) * (j + 1)) / k];
        if (level < 2) quadN(m, [X(u0), top(u0), zb], [X(u1), top(u1), zb], [X(u1), top(u1), zf], [X(u0), top(u0), zf], [-s * 0.6, 1, 0], scale3(wood, 0.8));
      }
    }
    for (const u of [0, half]) quadN(m, [X(u), 0.03, zb], [X(u), top(u), zb], [X(u), top(u), zf], [X(u), 0.03, zf], [u ? s : -s, 0, 0], scale3(wood, 0.75));
    if (level < 2) {
      for (const y of [0.45, 1.3, 2.05]) box(m, [Math.min(X(0.02), X(1.12)), y, zf], [Math.max(X(0.02), X(1.12)), y + 0.1, zf + 0.02], iron, ['nz']);
      if (level === 0) box(m, [Math.min(X(1.28), X(1.42)), 1.0, zf], [Math.max(X(1.28), X(1.42)), 1.22, zf + 0.04], iron, ['nz']);
    }
  }
  return m;
}
// <<< arched leaves

// ---------------------------------------------------------------- bleachers

/**
 * A run of bleachers: `tiers` steps rising to the back (−z), each `rise` up and `run` deep, a wood plank seat along each
 * step's front, steel risers, end frames. Walked up as stairs (each step no taller than a player steps): it collides as
 * one box a tier, stacked (`bounds: "within"`).
 */
export function bleacherMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const r = rng(seed);
  const plank = hex(look.plank ?? '#c79b62');
  const steel = hex(look.steel ?? '#6b7077');
  const tiers = g.tiers ?? 4;
  const rise = (h - 0.04) / tiers;
  const run = d / tiers;
  const X = w / 2;
  const Z = d / 2;
  const boxes = [];
  for (let i = 0; i < tiers; i++) {
    const top = rise * (i + 1);
    const zf = Z - run * i;
    boxes.push([-X, 0, -Z, X, top, zf]);
    const tone = woodTone(plank, r, look, seed + i);
    // The step: its riser (steel) and its tread (planks); far off, the treads alone.
    if (level < 2) quadN(m, [-X, top - rise, zf], [X, top - rise, zf], [X, top, zf], [-X, top, zf], [0, 0, 1], steel);
    quadN(m, [-X, top, zf], [X, top, zf], [X, top, zf - run], [-X, top, zf - run], [0, 1, 0], tone);
    if (level === 0) {
      // The seat plank along the tread's front, standing a little proud.
      box(m, [-X + 0.05, top, zf - 0.32], [X - 0.05, top + 0.04, zf - 0.02], scale3(plank, 1.08), ['ny']);
      // Plank joints across the tread.
      for (let x = -X + 2; x < X - 0.5; x += 2) quadN(m, [x - 0.01, top + 0.002, zf], [x + 0.01, top + 0.002, zf], [x + 0.01, top + 0.002, zf - run], [x - 0.01, top + 0.002, zf - run], [0, 1, 0], scale3(plank, 0.6));
    }
  }
  // The ends: steel side frames stepping up, and the back.
  for (const s of level < 2 ? [-1, 1] : []) {
    for (let i = 0; i < tiers; i++) {
      const top = rise * (i + 1);
      const zf = Z - run * i;
      quadN(m, [s * X, 0, zf], [s * X, 0, zf - run], [s * X, top, zf - run], [s * X, top, zf], [s, 0, 0], steel);
    }
  }
  quadN(m, [-X, 0, -Z], [X, 0, -Z], [X, rise * tiers, -Z], [-X, rise * tiers, -Z], [0, 0, -1], steel);
  if (level === 0) m.boxes = boxes;
  return m;
}

// ---------------------------------------------------------------- the court's lines

/**
 * A basketball court's lines painted on a floor (`court`: [length along x, width along z]): the outline, the centre
 * line and circle, at each end the key (filled in `key` colour) with its free-throw circle, the three-point line (an
 * arc on short straights), a small box under the basket. Lies on the floor, a hair over it. Collides as nothing.
 */
export function courtLinesMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const line = hex(look.line ?? '#f2f0ea');
  const keyC = look.key ? hex(look.key) : null;
  const [L, W] = g.court ?? [w - 0.2, d - 0.2];
  const lw = g.width ?? 0.05;
  const y = h * 0.5;
  const yk = h * 0.25;
  const X = L / 2;
  const Zs = W / 2;
  const seg = level === 0 ? 24 : level === 1 ? 10 : 6;
  floorBand(m, [[-X, -Zs], [X, -Zs], [X, Zs], [-X, Zs], [-X, -Zs]], lw, y, line);
  floorBand(m, [[0, -Zs], [0, Zs]], lw, y, line);
  floorBand(m, arcPts(0, 0, 1.8, 0, TAU, seg), lw, y, line);
  if (keyC) floorPoly(m, arcPts(0, 0, 1.8, 0, TAU, seg).slice(0, seg), yk, keyC);
  for (const s of [-1, 1]) {
    const kx = s * X;
    const kd = 5.8;
    const kw = 2.45;
    // The key: filled, then its outline.
    const key = [[kx, -kw], [kx - s * kd, -kw], [kx - s * kd, kw], [kx, kw]];
    if (keyC) floorPoly(m, key, yk, keyC);
    floorBand(m, [[kx, -kw], [kx - s * kd, -kw], [kx - s * kd, kw], [kx, kw]], lw, y, line);
    // The free-throw circle at the key's top (not far off).
    if (level < 2) floorBand(m, arcPts(kx - s * kd, 0, 1.8, 0, TAU, seg), lw, y, line);
    // The three-point line: straights 0.9 m in from the sides, then an arc round the basket (1.575 m from the end).
    const bx = kx - s * 1.575;
    const R = 6.75;
    const zs = Zs - 0.9;
    const ang = Math.asin(zs / R);
    const xs = bx - s * R * Math.cos(ang);
    floorBand(m, [[kx, -zs], [xs, -zs]], lw, y, line);
    floorBand(m, [[kx, zs], [xs, zs]], lw, y, line);
    const arc = arcPts(bx, 0, R, s > 0 ? Math.PI + ang : -ang, s > 0 ? Math.PI - ang : ang, seg);
    floorBand(m, arc, lw, y, line);
  }
  // Floorboard joints are the floor's own; nothing else.
  void seed;
  return m;
}

// ---------------------------------------------------------------- the wall hoop

/**
 * A basketball hoop on a wall bracket (the gym's end walls): a steel frame from the wall (−z) out to a backboard
 * `reach` m from it, the board (white with a dark target square), an orange rim at 3.05 m with a net of cords. Collides
 * as nothing (it hangs over the court's end, above everyone's head).
 */
export function hoopMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const steel = hex(look.steel ?? '#4a4f55');
  const board = hex(look.board ?? '#f1f1ee');
  const rimC = hex(look.rim ?? '#d0571f');
  const netC = hex(look.net ?? '#eeeeea');
  const back = -d / 2;
  const reach = g.reach ?? d - 0.6;
  const bz = back + reach;
  const [bw, bh] = g.board ?? [1.8, 1.05];
  const by = g.boardY ?? 2.9;
  const rimY = 3.05;
  // The backboard (a thin box), its frame, the target square.
  box(m, [-bw / 2, by, bz - 0.04], [bw / 2, by + bh, bz], board, []);
  // The bracket: a plate on the wall and four struts to the board's back.
  box(m, [-0.5, by - 0.2, back], [0.5, by + bh + 0.1, back + 0.05], steel, ['nz']);
  for (const [sx, sy] of [[-0.4, by], [0.4, by], [-0.4, by + bh * 0.8], [0.4, by + bh * 0.8]]) bar(m, [sx, sy, back + 0.05], [sx * 0.8, sy, bz - 0.04], 0.06, steel);
  if (level >= 2) return m;
  wallBand(m, [[-0.3, by + 0.15], [0.3, by + 0.15], [0.3, by + 0.6], [-0.3, by + 0.6], [-0.3, by + 0.15]], 0.05, bz + 0.002, 1, hex('#1d1f22'));
  wallBand(m, [[-bw / 2, by], [bw / 2, by], [bw / 2, by + bh], [-bw / 2, by + bh], [-bw / 2, by]], 0.05, bz + 0.002, 1, hex('#1d1f22'));
  // The rim: a ring of short bars 0.23 m round, its back 0.15 m off the board.
  const rr = 0.23;
  const cz = bz + 0.15 + rr;
  const n = level === 0 ? 16 : 8;
  const ring = arcPts(0, cz, rr, 0, TAU, n);
  for (let i = 0; i < n; i++) bar(m, [ring[i][0], rimY, ring[i][1]], [ring[i + 1][0], rimY, ring[i + 1][1]], 0.02, rimC);
  bar(m, [0, rimY, bz], [0, rimY, cz - rr], 0.04, rimC);
  // The net: cords from the rim down to a smaller ring.
  if (level === 0) {
    const lower = arcPts(0, cz, rr * 0.6, 0, TAU, n);
    for (let i = 0; i < n; i++) {
      bar(m, [ring[i][0], rimY, ring[i][1]], [lower[(i + 1) % n][0], rimY - 0.42, lower[(i + 1) % n][1]], 0.012, netC);
      bar(m, [ring[i + 1][0], rimY, ring[i + 1][1]], [lower[i][0], rimY - 0.42, lower[i][1]], 0.012, netC);
    }
  }
  void w;
  void h;
  void seed;
  return m;
}

// ---------------------------------------------------------------- a pool's lanes

/**
 * A pool's lanes (`lanes` across z): lane ropes floating at the water's surface (the prop's top) between the lanes,
 * floats in bands of colour (`colours`, with `ends` near each wall), the lane lines on the floor (dark tile stripes
 * with a T at each end), and a target cross on each end wall. Its foot is the pool's floor; place it in the basin with
 * the water's surface at its top. Collides as nothing (the water and the basin do the work).
 */
export function poolLanesMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const X = w / 2;
  const Z = d / 2;
  const lanes = g.lanes ?? 4;
  const lw = d / lanes;
  const stripe = hex(look.stripe ?? '#1d2a44');
  const cols = (look.colours ?? '#d33b2c,#f2f0ea,#2a5bd7').split(',').map((c) => hex(c.trim()));
  const endC = hex(look.ends ?? '#d33b2c');
  const ropeY = h - 0.06;
  // A pool with a shallow end (`g.ends`): its floor rises toward −x, and steps lead out there. The marks follow that floor.
  const ends = g.ends ?? null;
  if (ends) {
    const mark = hex(look.mark ?? '#7a2730');
    const { from, to, rise, steps } = ends;
    const lay = (x0, y0, x1, y1, z0, z1, c) => quadN(m, [x0, y0 + 0.006, z0], [x1, y1 + 0.006, z0], [x1, y1 + 0.006, z1], [x0, y0 + 0.006, z1], [y0 > y1 ? 0.13 : 0, 1, 0], c);
    const top = steps[0][0] + 0.7;
    for (let i = 0; i < lanes; i++) {
      const z = -Z + lw * (i + 0.5);
      lay(from, 0, X - 2, 0, z - 0.12, z + 0.12, stripe);
      lay(to, rise, from, 0, z - 0.12, z + 0.12, stripe);
      lay(top, rise, to, rise, z - 0.12, z + 0.12, stripe);
      if (level >= 2) continue;
      lay(X - 2.5, 0.001, X - 1.5, 0.001, z - 0.5, z + 0.5, stripe);
      const fx = X - 0.003;
      quadN(m, [fx, 0.3, z - 0.12], [fx, 0.3, z + 0.12], [fx, h - 0.3, z + 0.12], [fx, h - 0.3, z - 0.12], [-1, 0, 0], stripe);
      quadN(m, [fx, h - 0.75, z - 0.5], [fx, h - 0.75, z + 0.5], [fx, h - 0.55, z + 0.5], [fx, h - 0.55, z - 0.5], [-1, 0, 0], stripe);
    }
    // Where the floor begins to fall away, a broad band across; where it is level again, a narrow one.
    lay(to, rise + 0.004, to + 0.3, rise + 0.004, -Z, Z, mark);
    lay(from, 0.004, from + 0.12, 0.004, -Z, Z, mark);
    // Every step has an edge: 6 cm of its tread, 10 cm of its rise.
    for (const [x, y] of steps) {
      lay(x - 0.06, y, x + 0.004, y, -Z, Z, mark);
      quadN(m, [x + 0.004, y - 0.1, -Z], [x + 0.004, y - 0.1, Z], [x + 0.004, y + 0.006, Z], [x + 0.004, y + 0.006, -Z], [1, 0, 0], mark);
    }
  }
  // Lane lines on the floor: a stripe down the middle of each lane, a T near each end; targets on the end walls.
  for (let i = 0; i < (ends ? 0 : lanes); i++) {
    const z = -Z + lw * (i + 0.5);
    floorPoly(m, [[-X + 2, z - 0.12], [X - 2, z - 0.12], [X - 2, z + 0.12], [-X + 2, z + 0.12]], 0.005, stripe);
    if (level >= 2) continue;
    for (const s of [-1, 1]) {
      floorPoly(m, [[s * (X - 2) - 0.5, z - 0.5], [s * (X - 2) + 0.5, z - 0.5], [s * (X - 2) + 0.5, z + 0.5], [s * (X - 2) - 0.5, z + 0.5]], 0.004, stripe);
      // The target on the end wall (x = ±X), facing into the pool.
      const fx = s * (X - 0.003);
      quadN(m, [fx, 0.3, z - 0.12], [fx, 0.3, z + 0.12], [fx, h - 0.3, z + 0.12], [fx, h - 0.3, z - 0.12], [-s, 0, 0], stripe);
      quadN(m, [fx, h - 0.75, z - 0.5], [fx, h - 0.75, z + 0.5], [fx, h - 0.55, z + 0.5], [fx, h - 0.55, z - 0.5], [-s, 0, 0], stripe);
    }
  }
  // The ropes between lanes: a square section 0.1 m across, banded in colour along x.
  const band = level === 0 ? (ends ? 1 : 0.5) : 2;
  for (let i = 1; i < lanes; i++) {
    const z = -Z + lw * i;
    // (With a shallow end they stop before its steps.)
    const foot = ends ? ends.steps[0][0] + 0.1 : -X;
    const long = X - foot;
    const n = Math.max(2, Math.round(long / band));
    for (let k = 0; k < n; k++) {
      const x0 = foot + (long * k) / n;
      const x1 = foot + (long * (k + 1)) / n;
      const near = Math.min(Math.abs(x0 + X), Math.abs(X - x1)) < 5;
      const c = near ? endC : cols[k % cols.length];
      const t = 0.05;
      quadN(m, [x0, ropeY + t, z - t], [x1, ropeY + t, z - t], [x1, ropeY + t, z + t], [x0, ropeY + t, z + t], [0, 1, 0], c);
      quadN(m, [x0, ropeY - t, z + t], [x1, ropeY - t, z + t], [x1, ropeY + t, z + t], [x0, ropeY + t, z + t], [0, 0, 1], c);
      quadN(m, [x0, ropeY - t, z - t], [x1, ropeY - t, z - t], [x1, ropeY + t, z - t], [x0, ropeY + t, z - t], [0, 0, -1], c);
      if (level === 0) quadN(m, [x0, ropeY - t, z - t], [x1, ropeY - t, z - t], [x1, ropeY - t, z + t], [x0, ropeY - t, z + t], [0, -1, 0], scale3(c, 0.7));
    }
    // (Its shallow end closed, and held by a steel post on the floor.)
    if (ends && level < 2) {
      const steel = hex('#c9ccd0');
      quadN(m, [foot, ropeY - 0.05, z - 0.05], [foot, ropeY - 0.05, z + 0.05], [foot, ropeY + 0.05, z + 0.05], [foot, ropeY + 0.05, z - 0.05], [-1, 0, 0], steel);
      bar(m, [foot - 0.03, ends.rise, z], [foot - 0.03, h - 0.01, z], 0.05, steel);
    }
  }
  void seed;
  return m;
}

// ---------------------------------------------------------------- gym and pool fittings

/** A plate (a disc on its side) on a bar along x at (x, y, z): radius r, `t` thick. */
function plateX(m, x, y, z, r, t, seg, colour) {
  cyl(m, 0, y, z, x - t / 2, x + t / 2, r, seg, colour, { caps: '01' });
}

/**
 * St. Jasper's gym and pool (St. Jasper's step 14: the owner's photos 12, 13 and 15 and his notes on the weight room,
 * the mezzanine, the locker rooms and the pool's matches): one family of fittings, each variant a different thing
 * (`g.item`), all drawn inside the family's size [w, h, d] standing on y = 0, a wall piece's back on −z. Nothing
 * collides (the set pieces lay a block where a body should stop: a locker bank, a diving board). Our own shapes and
 * colours: no writing but a pool's depth, no school's or maker's mark; the banner carries the game's own crest.
 *
 * Items: `lockers` (a bank of eight lockers 3.6 m long, 1.95 m tall, 0.45 m deep at the back); `dumbbells` (a two-tier
 * rack of dumbbell pairs, a plate tree); `bench_press` (a padded bench along z, uprights at −z with a loaded bar);
 * `squat_rack` (a power rack 1.16 m square, a pull-up bar on top, a loaded bar on its hooks, plates on its pegs);
 * `pt_bars` (ROTC-style training bars: three pull-up bars stepping up, a dip station); `mats` (folded wrestling mats in
 * three stacks); `starting_blocks` (two starting blocks 2.5 m apart, their fronts +z); `lifeguard_chair` (a tall chair
 * facing +z); `diving_board` (a springboard along +x on its stand, its foot at −x); `banner` (a hanging banner with our
 * crest, its rod at the top); `storage` (a wire shelving unit with balls, cones and boxes at the back); `showers` (two
 * shower stalls side by side at the back: partitions, trays, heads and taps, their curtains drawn aside);
 * `depth_mark` (a row of tiles in a pool's deck with its depth, read walking toward +z);
 * `wall_banner` (a cloth banner in folds on a pole at a wall, plain colours: `kit.wall.banner`).
 */
export function fittingsMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const r = rng(seed);
  const X = w / 2;
  const Z = d / 2;
  const steel = hex(look.steel ?? '#2b2e33');
  const pad = hex(look.pad ?? '#8c2430');
  const seg = level === 0 ? 14 : level === 1 ? 8 : 5;
  const item = g.item;
  if (item === 'lockers') {
    // Eight lockers 0.45 m wide on a dark plinth, their doors with vents and a handle; a sloped top.
    const body = hex(look.body ?? '#7a2730');
    const n = 8;
    const lw = 0.45;
    const x0 = (-n * lw) / 2;
    const z0 = -Z;
    const z1 = -Z + 0.45;
    box(m, [x0, 0, z0], [-x0, 0.12, z1 - 0.04], scale3(steel, 0.8), ['ny']);
    box(m, [x0, 0.12, z0], [-x0, 1.95, z1], body, ['ny', 'nz']);
    if (level < 2) {
      for (let i = 0; i < n; i++) {
        const xa = x0 + i * lw + 0.02;
        const xb = x0 + (i + 1) * lw - 0.02;
        // The door's edge lines, vents and handle, a hair proud of the front.
        const f = z1 + 0.004;
        quadN(m, [xb, 0.16, f], [xb + 0.02, 0.16, f], [xb + 0.02, 1.9, f], [xb, 1.9, f], [0, 0, 1], scale3(body, 0.55));
        if (level === 0) {
          for (let k = 0; k < 4; k++) {
            const y = 1.62 + k * 0.06;
            quadN(m, [xa + 0.08, y, f], [xb - 0.08, y, f], [xb - 0.08, y + 0.025, f], [xa + 0.08, y + 0.025, f], [0, 0, 1], scale3(body, 0.4));
            const yb = 0.3 + k * 0.06;
            quadN(m, [xa + 0.08, yb, f], [xb - 0.08, yb, f], [xb - 0.08, yb + 0.025, f], [xa + 0.08, yb + 0.025, f], [0, 0, 1], scale3(body, 0.4));
          }
          box(m, [xb - 0.07, 1.0, z1], [xb - 0.045, 1.18, z1 + 0.035], hex('#b8bcc2'), ['nz']);
        }
      }
    }
    return m;
  }
  if (item === 'dumbbells') {
    // A two-tier rack 1.8 m long at the back, dumbbells in pairs on each tier (heavier lower down), and a plate tree.
    const rx = -0.5;
    const L = 1.8;
    const zb = -Z + 0.1;
    const zf = -Z + 0.6;
    for (const sx of [-1, 1]) box(m, [rx + sx * (L / 2) - 0.04, 0, zb], [rx + sx * (L / 2) + 0.04, 0.85, zf], steel);
    for (const [y, zz] of [[0.45, zf - 0.08], [0.8, zb + 0.18]]) {
      box(m, [rx - L / 2, y - 0.04, zz - 0.2], [rx + L / 2, y, zz + 0.2], steel);
      const pairs = level === 0 ? 4 : level === 1 ? 3 : 0;
      const hs = level === 0 ? 8 : 6;
      for (let i = 0; i < pairs; i++) {
        const cx = rx - L / 2 + 0.15 + (i * (L - 0.3)) / Math.max(1, pairs - 1);
        const rr = (y < 0.6 ? 0.1 : 0.075) + r.range(-0.01, 0.01);
        // One dumbbell lying along z: two heads and a handle.
        for (const s of [-1, 1]) cyl(m, 2, cx, y + rr, zz + s * 0.12 - 0.04, zz + s * 0.12 + 0.04, rr, hs, hex('#1b1c1f'), { caps: '01' });
        bar(m, [cx, y + rr, zz - 0.1], [cx, y + rr, zz + 0.1], 0.035, hex('#9a9ea4'));
      }
    }
    // The plate tree: a post on a cross foot, plates on its pegs.
    const tx = 1.3;
    box(m, [tx - 0.3, 0, -0.05], [tx + 0.3, 0.05, 0.05], steel);
    box(m, [tx - 0.05, 0, -0.3], [tx + 0.05, 0.05, 0.3], steel);
    box(m, [tx - 0.04, 0, -0.04], [tx + 0.04, 1.3, 0.04], steel);
    if (level < 2) for (const [y, s, rr] of [[0.35, 1, 0.22], [0.75, -1, 0.17], [1.1, 1, 0.12]]) {
      bar(m, [tx, y, 0], [tx + s * 0.22, y, 0], 0.04, steel);
      plateX(m, tx + s * 0.12, y, 0, rr, 0.05, seg, hex('#16171a'));
    }
    return m;
  }
  if (item === 'bench_press') {
    // The bench along z (its head at −z), a padded top; uprights at the head with a loaded bar on their hooks.
    box(m, [-0.06, 0, -0.45], [0.06, 0.38, 0.5], steel, ['ny']);
    box(m, [-0.25, 0, 0.42], [0.25, 0.05, 0.52], steel);
    box(m, [-0.16, 0.38, -0.4], [0.16, 0.46, 0.58], pad, ['ny']);
    for (const sx of [-1, 1]) {
      box(m, [sx * 0.55 - 0.04, 0, -0.5], [sx * 0.55 + 0.04, 1.2, -0.42], steel);
      box(m, [sx * 0.55 - 0.3, 0, -0.52], [sx * 0.55 + 0.3, 0.05, -0.4], steel);
      box(m, [sx * 0.55 - 0.05, 1.02, -0.42], [sx * 0.55 + 0.05, 1.05, -0.32], steel);
    }
    bar(m, [-1.1, 1.08, -0.36], [1.1, 1.08, -0.36], 0.03, hex('#9a9ea4'));
    for (const sx of [-1, 1]) for (const [x, rr] of [[0.82, 0.225], [0.88, 0.225], [0.94, 0.16]]) plateX(m, sx * x, 1.08, -0.36, rr, 0.05, seg, hex(sx > 0 ? '#16171a' : '#16171a'));
    return m;
  }
  if (item === 'squat_rack') {
    // A power rack: four uprights 2.3 m, rails round the top and the foot, a pull-up bar, J-hooks with a loaded bar,
    // plates on pegs at the back.
    const S = Math.min(0.55, Z - 0.05);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(m, [sx * S - 0.04, 0, sz * S - 0.04], [sx * S + 0.04, 2.3, sz * S + 0.04], steel);
    for (const sz of [-1, 1]) {
      box(m, [-S, 2.22, sz * S - 0.04], [S, 2.3, sz * S + 0.04], steel);
      box(m, [-S, 0, sz * S - 0.04], [S, 0.06, sz * S + 0.04], steel);
    }
    for (const sx of [-1, 1]) {
      box(m, [sx * S - 0.04, 2.22, -S], [sx * S + 0.04, 2.3, S], steel);
      box(m, [sx * S - 0.04, 0, -S], [sx * S + 0.04, 0.06, S], steel);
      box(m, [sx * S - 0.06, 1.38, S - 0.035], [sx * S + 0.06, 1.42, S + 0.02], hex('#c23a2c'));
      // Safety arms inside at knee height.
      box(m, [sx * (S - 0.1) - 0.03, 0.62, -S], [sx * (S - 0.1) + 0.03, 0.68, S], hex('#c23a2c'));
    }
    bar(m, [-S - 0.1, 2.15, S - 0.12], [S + 0.1, 2.15, S - 0.12], 0.035, hex('#9a9ea4'));
    const bx = Math.min(1.1, X - 0.02);
    bar(m, [-bx, 1.44, 0.3], [bx, 1.44, 0.3], 0.03, hex('#9a9ea4'));
    for (const sx of [-1, 1]) for (const [x, rr] of [[0.8, 0.225], [0.86, 0.2]]) plateX(m, sx * x, 1.44, 0.3, rr, 0.05, seg, hex('#16171a'));
    if (level < 2) for (const [y, rr] of [[0.4, 0.225], [0.85, 0.16]]) {
      bar(m, [S, y, -S + 0.25], [S + 0.25, y, -S + 0.25], 0.05, steel);
      plateX(m, S + 0.15, y, -S + 0.25, rr, 0.06, seg, hex('#16171a'));
    }
    return m;
  }
  if (item === 'pt_bars') {
    // ROTC-style training bars: posts on foot plates, three pull-up bars at 2.0, 2.2 and 2.4 m in a row along x, then
    // a dip station (two bars at 1.2 m).
    const posts = [-1.75, -0.75, 0.25, 1.25];
    const tops = [2.05, 2.25, 2.45];
    posts.forEach((x, i) => {
      const top = Math.max(tops[Math.min(i, 2)], tops[Math.max(0, i - 1)]);
      box(m, [x - 0.045, 0, -0.045], [x + 0.045, top + 0.05, 0.045], steel);
      box(m, [x - 0.15, 0, -0.25], [x + 0.15, 0.03, 0.25], steel);
    });
    for (let i = 0; i < 3; i++) bar(m, [posts[i], tops[i], 0], [posts[i + 1], tops[i], 0], 0.035, hex('#9a9ea4'));
    for (const sz of [-1, 1]) {
      box(m, [1.55 - 0.04, 0, sz * 0.3 - 0.04], [1.55 + 0.04, 1.2, sz * 0.3 + 0.04], steel);
      box(m, [1.9 - 0.04, 0, sz * 0.3 - 0.04], [1.9 + 0.04, 1.2, sz * 0.3 + 0.04], steel);
      bar(m, [1.5, 1.2, sz * 0.3], [1.95, 1.2, sz * 0.3], 0.045, pad);
    }
    return m;
  }
  if (item === 'mats') {
    // Folded wrestling mats: three stacks of folded panels (blue, a red stack), each panel a slab with a pale edge.
    const blue = hex(look.mat ?? '#2a4f8f');
    const red = hex(look.mat2 ?? '#a3272f');
    const stacks = [[-1.3, 6, blue], [0, 4, red], [1.3, 5, blue]];
    for (const [cx, n, c] of stacks) {
      for (let k = 0; k < n; k++) {
        const y0 = k * 0.13;
        const j = r.range(-0.03, 0.03);
        box(m, [cx - 0.58 + j, y0, -Z + 0.05], [cx + 0.58 + j, y0 + 0.125, Z - 0.05], k % 2 ? scale3(c, 0.92) : c, k ? ['ny'] : []);
        if (level === 0) quadN(m, [cx - 0.58 + j, y0 + 0.055, Z - 0.046], [cx + 0.58 + j, y0 + 0.055, Z - 0.046], [cx + 0.58 + j, y0 + 0.07, Z - 0.046], [cx - 0.58 + j, y0 + 0.07, Z - 0.046], [0, 0, 1], hex('#e8e6df'));
      }
    }
    return m;
  }
  if (item === 'starting_blocks') {
    // Two starting blocks 2.5 m apart: a pedestal, a top sloping down to the front (+z) with a dark grip, a backstroke
    // grip bar under its front, a coloured plate on its front.
    const white = hex(look.body ?? '#e9ebe8');
    for (const cx of [-1.25, 1.25]) {
      box(m, [cx - 0.25, 0, -0.35], [cx + 0.25, 0.6, 0.2], white, ['ny']);
      const t = [[cx - 0.27, 0.78, -0.4], [cx + 0.27, 0.78, -0.4], [cx + 0.27, 0.68, 0.3], [cx - 0.27, 0.68, 0.3]];
      quadN(m, t[0], t[1], t[2], t[3], [0, 1, 0.1], hex('#2c3036'));
      quadN(m, [cx - 0.27, 0.6, 0.3], [cx + 0.27, 0.6, 0.3], t[2], t[3], [0, 0, 1], white);
      quadN(m, [cx - 0.27, 0.6, -0.4], [cx + 0.27, 0.6, -0.4], t[1], t[0], [0, 0, -1], white);
      for (const s of [-1, 1]) triN(m, [cx + s * 0.27, 0.6, -0.4], [cx + s * 0.27, 0.6, 0.3], [cx + s * 0.27, s > 0 ? 0.78 : 0.78, -0.4], [s, 0, 0], white), quadN(m, [cx + s * 0.27, 0.6, 0.3], [cx + s * 0.27, 0.68, 0.3], [cx + s * 0.27, 0.78, -0.4], [cx + s * 0.27, 0.6, -0.4], [s, 0, 0], white);
      box(m, [cx - 0.27, 0.6, -0.4], [cx + 0.27, 0.62, 0.3], white, ['py', 'ny']);
      bar(m, [cx - 0.2, 0.55, 0.32], [cx + 0.2, 0.55, 0.32], 0.03, hex('#c9ccd0'));
      quadN(m, [cx - 0.15, 0.2, 0.204], [cx + 0.15, 0.2, 0.204], [cx + 0.15, 0.45, 0.204], [cx - 0.15, 0.45, 0.204], [0, 0, 1], hex(look.plate ?? '#4b2a84'));
    }
    return m;
  }
  if (item === 'depth_mark') {
    // A row of glazed tiles let into the deck along the water, a word and the depth on it (`g.text`), to be read by whoever
    // walks toward the water (+z).
    const L = Math.min(w, 3.6) / 2;
    const D = 0.17;
    quadN(m, [-L, 0.006, -D], [L, 0.006, -D], [L, 0.006, D], [-L, 0.006, D], [0, 1, 0], hex(look.body ?? '#23407a'));
    if (level === 0) for (const s of [-1, 1]) quadN(m, [-L, 0.008, s * D - 0.012], [L, 0.008, s * D - 0.012], [L, 0.008, s * D + 0.012], [-L, 0.008, s * D + 0.012], [0, 1, 0], hex(look.edge ?? '#f2f4f2'));
    if (level < 2) {
      const tall = 0.2;
      const ink = hex(look.letters ?? '#f2f4f2');
      const F = face([-stencilWidth(g.text, tall) / 2, 0.008, -tall / 2], [1, 0, 0], [0, 0, 1], [0, 1, 0], stencilWidth(g.text, tall), tall, () => ink);
      stencil(m, F, g.text, 0, 0, tall, ink, 0, () => 1, 0);
    }
    return m;
  }
  if (item === 'lifeguard_chair') {
    // A tall white chair facing +z: four splayed legs, a seat at 1.9 m with a back and arms, a footrest, rungs in front.
    const white = hex(look.body ?? '#eef0ee');
    const legs = [[-0.5, -0.55, -0.32, -0.3], [0.5, -0.55, 0.32, -0.3], [-0.5, 0.55, -0.32, 0.25], [0.5, 0.55, 0.32, 0.25]];
    for (const [x0, z0, x1, z1] of legs) bar(m, [x0, 0.03, z0], [x1, 1.85, z1], 0.07, white);
    for (let k = 1; k <= 5; k++) {
      const y = k * 0.33;
      const t = y / 1.85;
      const zf = 0.55 + (0.25 - 0.55) * t;
      const xf = 0.5 + (0.32 - 0.5) * t;
      bar(m, [-xf, y, zf], [xf, y, zf], 0.05, white);
    }
    box(m, [-0.38, 1.85, -0.35], [0.38, 1.92, 0.3], white);
    box(m, [-0.38, 1.92, -0.38], [0.38, 2.5, -0.32], white);
    for (const s of [-1, 1]) box(m, [s * 0.38 - 0.03, 1.92, -0.35], [s * 0.38 + 0.03, 2.2, 0.28], white);
    box(m, [-0.3, 1.3, 0.38], [0.3, 1.34, 0.55], white);
    box(m, [-0.34, 1.95, -0.32], [0.34, 2.0, 0.25], hex(look.pad ?? '#c23a2c'));
    return m;
  }
  if (item === 'diving_board') {
    // A springboard along +x: its stand at the foot (−x) with a fulcrum, the board 0.5 m wide from the foot to the
    // tip 3.6 m out, its top at 0.62 m; short rails either side of the stand.
    const L = Math.min(w - 0.1, 3.6);
    const x0 = -L / 2;
    const blue = hex(look.body ?? '#2f6fa8');
    box(m, [x0, 0, -0.4], [x0 + 0.9, 0.5, 0.4], hex('#d9dbd6'), ['ny']);
    box(m, [x0 + 1.35, 0, -0.3], [x0 + 1.55, 0.5, 0.3], blue, ['ny']);
    box(m, [x0 - 0.02, 0.5, -0.27], [x0 + L, 0.62, 0.27], hex('#eef0ee'));
    quadN(m, [x0 + 0.1, 0.622, -0.2], [x0 + L - 0.1, 0.622, -0.2], [x0 + L - 0.1, 0.622, 0.2], [x0 + 0.1, 0.622, 0.2], [0, 1, 0], hex('#c9c3ae'));
    for (const s of [-1, 1]) {
      bar(m, [x0 + 0.1, 0.5, s * 0.36], [x0 + 0.1, 1.1, s * 0.36], 0.04, hex('#c9ccd0'));
      bar(m, [x0 + 0.8, 0.5, s * 0.36], [x0 + 0.8, 1.1, s * 0.36], 0.04, hex('#c9ccd0'));
      bar(m, [x0 + 0.1, 1.1, s * 0.36], [x0 + 0.8, 1.1, s * 0.36], 0.04, hex('#c9ccd0'));
    }
    return m;
  }
  if (item === 'banner') {
    // A banner on a rod at the top (y 2.5), 1.0 m wide and 2.0 m long ending in a swallowtail, both faces, a gold border
    // and our crest on its face (+z), hung 0.05 m off the wall at the back.
    const cloth = hex(look.cloth ?? '#7a2730');
    const gold = hex(look.metal ?? '#c9a23a');
    const z = -Z + 0.06;
    const W = 0.5;
    const top = 2.45;
    const low = 0.55;
    bar(m, [-0.62, top + 0.03, z], [0.62, top + 0.03, z], 0.04, gold);
    for (const s of [-1, 1]) bar(m, [s * 0.62, top + 0.03, -Z + 0.002], [s * 0.62, top + 0.03, z], 0.03, gold);
    const outline = [[-W, top], [-W, low], [0, low + 0.3], [W, low], [W, top]];
    for (const dir of [1, -1]) {
      const zz = z + dir * 0.004;
      wallPoly(m, [[-W, top], [-W, low], [0, low + 0.3], [0, top]], zz, dir, cloth);
      wallPoly(m, [[0, top], [0, low + 0.3], [W, low], [W, top]], zz, dir, cloth);
    }
    void outline;
    if (level < 2) {
      const zz = z + 0.008;
      const b = 0.05;
      wallPoly(m, [[-W, top - 0.1], [-W, low], [-W + b, low + 0.03], [-W + b, top - 0.1]], zz, 1, gold);
      wallPoly(m, [[W - b, top - 0.1], [W - b, low + 0.03], [W, low], [W, top - 0.1]], zz, 1, gold);
      wallPoly(m, [[-W, top - 0.1], [-W, top - 0.16], [W, top - 0.16], [W, top - 0.1]], zz, 1, gold);
      const crest = crestMesh(seed, [0.66, 0.82, 0.02], { form: 'wall' }, { field: look.field ?? '#4b2a84', metal: look.metal ?? '#c9a23a', silver: look.silver ?? '#dcdcd4', board: look.cloth ?? '#7a2730' }, level);
      for (let i = 0; i < crest.P.length; i += 3) {
        crest.P[i + 1] += 1.35;
        crest.P[i + 2] += zz + 0.012;
      }
      append(m, crest);
    }
    // Banner (front): the same banner moved to the box's front (+z), its face still +z: hung from the top of a wall
    // whose face is the box's front, the box reaching back into the wall.
    if (g.front) for (let i = 2; i < m.P.length; i += 3) m.P[i] += 2 * Z - 0.16;
    return m;
  }
  if (item === 'wall_banner') {
    // A plain cloth banner on a wall: a turned pole on two brackets, the cloth hung over it in folds that deepen
    // toward the foot, a broad stripe down its middle (`look.middle`), a band along the pointed foot and a tassel (`look.metal`).
    // No crest, no letters. Both faces are drawn, the two thin stripes on both, as woven cloth has them; normals follow the folds, so it reads as cloth from near and far.
    // All of the cloth is in the back half of the depth, close to its wall: some maps set the middle of the old banner
    // exactly in a wall's face, its front to the stone, and there the wall cut ours into stripes, a fold each (2026-12-28).
    const cloth = hex(look.cloth ?? '#4b2a84');
    const middle = hex(look.middle ?? look.cloth ?? '#4b2a84');
    const trim = hex(look.metal ?? '#c9a23a');
    const wood = hex(look.wood ?? '#5a3a24');
    const W = 0.63;
    const top = h - 0.075;
    const zp = -Z + 0.034;
    const cols = level === 0 ? 30 : level === 1 ? 18 : 6;
    const rows = level === 0 ? 7 : level === 1 ? 3 : 1;
    const FOLDS = 5;
    const lean = Array.from({ length: FOLDS + 1 }, () => r.range(-0.5, 0.5));
    const deep = level === 2 ? 0 : 1;
    const phase = (u) => {
      const k = Math.min(FOLDS - 1e-9, ((u + 1) / 2) * FOLDS);
      const i = Math.floor(k);
      return Math.PI * 2 * k + lean[i] + (lean[i + 1] - lean[i]) * (k - i);
    };
    const foot = (u) => 0.17 + 0.32 * Math.abs(u);
    const depth = (t) => deep * (0.007 + 0.021 * t);
    const BAND = 0.075;
    // A point of the cloth: `u` −1..1 across, `t` 0 (pole) to 1 (the band's upper edge), `down` metres below that.
    const at = (u, t, down = 0) => {
      const f = Math.sin(phase(u));
      const y0 = foot(u) + BAND;
      return [W * u * (1 - 0.035 * t), top + (y0 - top) * t - down, zp + 0.029 - 0.023 * t + depth(t) * f, f];
    };
    // The same on the cloth as it is drawn, flat between two of its columns.
    const on = (u, t, down) => {
      const k = Math.min(cols - 1, Math.floor(((u + 1) / 2) * cols + 1e-6));
      const f = Math.max(0, ((u + 1) / 2) * cols - k);
      const [a, b] = [at(-1 + (2 * k) / cols, t, down), at(-1 + (2 * (k + 1)) / cols, t, down)];
      return f < 1e-6 ? a : a.map((v, i) => v + (b[i] - v) * f);
    };
    const normalAt = (u, t) => {
      const e = 0.004;
      const [a, b] = [at(Math.max(-1, u - e), t), at(Math.min(1, u + e), t)];
      const [c, q] = [at(u, Math.max(0, t - 0.02)), at(u, Math.min(1, t + 0.02))];
      const [ux, uy, uz] = [b[0] - a[0], 0, b[2] - a[2]];
      const [vx, vy, vz] = [0, c[1] - q[1], c[2] - q[2]];
      const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      const L = Math.hypot(...n) || 1;
      return n.map((v) => v / L);
    };
    // One piece of cloth between two edges of the grid, in one colour, its folds lighter on their crests.
    const sheet = (us, ts, colour) => {
      for (const dir of [1, -1]) {
        const ids = ts.map(([t, down]) => us.map((u) => {
          const [x, y, z, f] = on(u, t, down);
          const n = normalAt(u, t).map((v) => v * dir);
          const shade = (level === 2 ? 0.95 : 0.93 + 0.11 * f * dir) * (dir > 0 ? 1 : 0.85);
          return m.vertex([x, y, z + (dir > 0 ? 0 : -0.004)], n, [0, 0], scale3(colour, shade));
        }));
        for (let k = 0; k + 1 < ts.length; k++) for (let i = 0; i + 1 < us.length; i++) {
          const [a, b, c, q] = [ids[k + 1][i], ids[k + 1][i + 1], ids[k][i + 1], ids[k][i]];
          if (dir > 0) m.quad(a, b, c, q);
          else m.quad(b, a, q, c);
        }
      }
    };
    const T = Array.from({ length: rows + 1 }, (_, k) => [k / rows, 0]);
    const U = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => -1 + (2 * (from + i)) / cols);
    const third = cols / 3;
    // Two thin stripes along the middle one's edges: woven in (the cloth is cut there and coloured), nothing laid over it.
    const edge = level < 2 ? 0.02 : 0;
    for (let s = 0; s < 3; s++) {
      const us = U(s * third, (s + 1) * third);
      if (s > 0) us[0] += edge;
      if (s < 2) us[us.length - 1] -= edge;
      sheet(us, T, s === 1 ? middle : cloth);
    }
    if (edge) for (const s of [-1, 1]) sheet([s / 3 - edge, s / 3, s / 3 + edge], T, trim);
    sheet(U(0, cols), [[1, 0], [1, BAND]], trim);
    // The cloth's sleeve over the pole, the pole with a knob at either end, its brackets, the tassel at the tip.
    const round = level === 0 ? 12 : level === 1 ? 6 : 4;
    for (let s = 0; s < 3; s++) cyl(m, 0, top, zp, -W + (s * 2 * W) / 3, -W + ((s + 1) * 2 * W) / 3, level === 1 ? 0.032 : 0.03, round, scale3(s === 1 ? middle : cloth, 0.98), { caps: s === 0 ? '0' : s === 2 ? '1' : '' });
    cyl(m, 0, top, zp, -X + 0.05, X - 0.05, 0.02, round, wood, { caps: '01' });
    if (level === 2) return m;
    for (const s of [-1, 1]) {
      knob(m, s * (X - 0.035), top, zp, 0.034, round, trim);
      box(m, [s * 0.68 - 0.012, top - 0.032, -Z], [s * 0.68 + 0.012, top - 0.008, zp + 0.012], steel, ['nz']);
      box(m, [s * 0.68 - 0.03, top - 0.06, -Z], [s * 0.68 + 0.03, top + 0.045, -Z + 0.01], steel, ['nz']);
    }
    const tip = at(0, 1, BAND);
    cyl(m, 1, tip[2], tip[0], tip[1] - 0.045, tip[1] + 0.004, 0.014, round, trim, { caps: '0' });
    cyl(m, 1, tip[2], tip[0], tip[1] - 0.15, tip[1] - 0.045, 0.024, round, scale3(trim, 0.86), { caps: '01' });
    return m;
  }
  if (item === 'storage') {
    // A wire shelving unit 1.8 m long and 0.55 m deep at the back, four shelves, with balls, cones and boxes on them.
    const x0 = -0.9;
    const z0 = -Z + 0.05;
    const z1 = z0 + 0.55;
    const wire = hex('#a8adb3');
    for (const sx of [x0, -x0]) for (const sz of [z0, z1]) box(m, [sx - 0.02, 0, sz - 0.02], [sx + 0.02, 2.0, sz + 0.02], wire);
    const shelves = [0.15, 0.7, 1.25, 1.8];
    for (const y of shelves) box(m, [x0, y - 0.02, z0], [-x0, y, z1], wire);
    if (level < 2) {
      const things = ['ball', 'box', 'cone', 'ball', 'box', 'ball', 'cone', 'box'];
      let k = 0;
      for (const y of shelves.slice(0, 3)) {
        for (let i = 0; i < 3; i++) {
          const cx = x0 + 0.3 + i * 0.6;
          const cz = (z0 + z1) / 2;
          const t = things[(k++ + seed) % things.length];
          if (t === 'ball') {
            const c = hex(['#d4651f', '#f1efe8', '#2a4f8f'][(k + seed) % 3]);
            const ball = new Mesh();
            lathe(ball, arcPts(0, 0, 0.12, -Math.PI / 2, Math.PI / 2, level === 0 ? 6 : 3).map(([a, b]) => [Math.max(0.001, a), b]), seg, () => c);
            for (let j = 0; j < ball.P.length; j += 3) {
              ball.P[j] += cx;
              ball.P[j + 1] += y + 0.12;
              ball.P[j + 2] += cz;
            }
            append(m, ball);
          } else if (t === 'cone') {
            for (let j = 0; j < 3; j++) box(m, [cx - 0.15, y + j * 0.04, cz - 0.15], [cx + 0.15, y + j * 0.04 + 0.03, cz + 0.15], hex('#e0702a'));
            bar(m, [cx, y, cz], [cx, y + 0.3, cz], 0.12, hex('#e0702a'));
          } else box(m, [cx - 0.22, y, cz - 0.2], [cx + 0.22, y + 0.3, cz + 0.2], hex('#a8875a'));
        }
      }
    }
    return m;
  }
  if (item === 'showers') {
    // Two shower stalls side by side, 1.9 m wide and 1 m deep at the back, 2.06 m tall: three thin partitions on posts,
    // a rail with a curtain drawn aside in each stall, so one sees in from the room; behind them a low tray with a
    // drain, and at the wall a riser with its head, a mixer and a soap dish.
    const body = hex(look.body ?? '#c9cdc6');
    const tray = hex(look.plate ?? '#e2e4e0');
    const chrome = hex(look.metal ?? '#b6bbc1');
    const cloth = hex(look.cloth ?? '#2a3a58');
    const W = 0.95;
    const zb = -Z;
    const zf = -Z + 1;
    const top = 2.02;
    const edges = [-W + 0.035, 0, W - 0.035];
    const folds = Array.from({ length: 22 }, () => r.range(0, 0.012));
    for (const x of edges) {
      box(m, [x - 0.03, 0.12, zb], [x + 0.03, 1.95, zf - 0.04], body, ['nz', 'pz']);
      box(m, [x - 0.035, 0, zf - 0.04], [x + 0.035, 2.06, zf], chrome, ['ny']);
    }
    bar(m, [edges[0], top, zf - 0.02], [edges[2], top, zf - 0.02], 0.024, chrome);
    for (let s = 0; s < 2; s++) {
      const x0 = edges[s] + 0.035;
      const x1 = edges[s + 1] - 0.035;
      const cx = (x0 + x1) / 2;
      // The tray: a floor 2 cm up inside a rim 5 cm tall, open to the wall.
      if (level === 2) box(m, [x0, 0, zb], [x1, 0.04, zf - 0.04], tray, ['ny', 'nz', 'px', 'nx']);
      else {
        quadN(m, [x0, 0.02, zb], [x1, 0.02, zb], [x1, 0.02, zf - 0.09], [x0, 0.02, zf - 0.09], [0, 1, 0], scale3(tray, 0.94));
        box(m, [x0, 0, zf - 0.09], [x1, 0.05, zf - 0.03], tray, ['ny', 'px', 'nx']);
        cyl(m, 1, zb + 0.45, cx, 0.02, 0.024, 0.05, seg, scale3(chrome, 0.6), { caps: '1' });
      }
      // The curtain, gathered at the outer partition: folds in plan, a little wider at the hem, both faces drawn.
      const n = level === 0 ? 10 : level === 1 ? 5 : 1;
      const out = s === 0 ? 1 : -1;
      const from = s === 0 ? x0 + 0.01 : x1 - 0.01;
      const at = (i, y) => {
        const wide = y < 1 ? 0.3 : 0.26;
        const fold = level === 2 ? 0 : (i % 2 === 0 ? 1 : -1) * (0.028 + folds[s * 11 + i]);
        return [from + out * ((i / n) * wide), y, zf - 0.025 + Math.max(-0.05, Math.min(0.025, fold)) - 0.012];
      };
      for (let i = 0; i < n; i++) {
        const a = at(i, 0.2);
        const b = at(i + 1, 0.2);
        const c = at(i + 1, top - 0.02);
        const d = at(i, top - 0.02);
        const shade = scale3(cloth, i % 2 === 0 ? 1.06 : 0.82);
        quadN(m, a, b, c, d, [0, 0, 1], shade);
        quadN(m, a, b, c, d, [0, 0, -1], scale3(shade, 0.9));
      }
      if (level === 2) continue;
      // The riser with its arm and head, the mixer with two taps, the soap dish.
      const zw = zb + 0.05;
      bar(m, [cx, 1.1, zw], [cx, 1.98, zw], 0.022, chrome);
      bar(m, [cx, 1.97, zw], [cx, 1.93, zw + 0.24], 0.022, chrome);
      cyl(m, 1, zw + 0.24, cx, 1.885, 1.92, 0.07, seg, chrome, { caps: '01' });
      box(m, [cx - 0.1, 1.03, zb], [cx + 0.1, 1.13, zb + 0.06], chrome, ['nz']);
      if (level === 0) {
        for (const k of [-1, 1]) cyl(m, 2, cx + k * 0.065, 1.08, zb + 0.06, zb + 0.1, 0.022, 10, scale3(chrome, 0.85), { caps: '1' });
        box(m, [cx + 0.17, 1.2, zb], [cx + 0.33, 1.215, zb + 0.09], chrome, ['nz']);
        box(m, [cx + 0.21, 1.215, zb + 0.025], [cx + 0.29, 1.24, zb + 0.07], hex('#e9dfc4'), ['ny']);
      }
    }
    return m;
  }
  throw new Error(`fittings: no item ${item}`);
}


// ---------------------------------------------------------------- school and office fittings

/** `mesh` moved by (x, y, z) and appended to `m`. */
function shift(m, mesh, x, y, z) {
  for (let i = 0; i < mesh.P.length; i += 3) {
    mesh.P[i] += x;
    mesh.P[i + 1] += y;
    mesh.P[i + 2] += z;
  }
  append(m, mesh);
}

/** A small ball at (x, y, z). */
function knob(m, x, y, z, rad, seg, colour) {
  const b = new Mesh();
  lathe(b, arcPts(0, 0, rad, -Math.PI / 2, Math.PI / 2, seg > 8 ? 5 : 3).map(([a, c]) => [Math.max(0.001, a), c]), seg, () => colour);
  shift(m, b, x, y, z);
}

/** A turned foot (stepped, `rad` across at the floor) at (x, 0, z). */
function turnedFoot(m, x, z, rad, seg, colour) {
  const b = new Mesh();
  lathe(b, [[rad, 0], [rad, 0.025], [rad * 0.72, 0.04], [rad * 0.6, 0.06], [rad * 0.22, 0.085], [0.001, 0.09]], seg, () => colour, { hard: [1, 2, 3, 4] });
  shift(m, b, x, 0, z);
}

/**
 * What makes one room of a school or its offices differ from the next (St. Jasper's: 23 classrooms and 17 offices were
 * alike): three families, each variant a different thing (`g.item`) drawn inside its family's size [w, h, d], standing on
 * y = 0. The things of one family share one solid shape (`TABLE`, `CABINET`), so that any of them can stand for another;
 * what hangs on a wall has none (`collide: "none"`). Things for a wall have their back on −z and their face +z. Our own
 * shapes: no writing, no real place on the maps, nobody's likeness in the portraits, no school's or maker's mark. Nothing
 * glows or moves.
 *
 * Tables (3 x 1.3 m, 0.92 m high): `lab_bench` (a laboratory island, three stools tucked under either long side:
 * cupboards, a dark top, a shelf of bottles down its middle, a sink with its tap, gas taps, a microscope, a flask, a rack
 * of tubes) and `sand_table` (a model landscape for lessons in the field: hills, a river, a village, markers).
 * Cabinets (2 m wide, 1.35 m high, 0.6 m deep): `filing` (four oak filing cabinets, boxes of papers on them),
 * `specimens` (jars and minerals behind three doors), `drill_rifles` (seven wooden drill rifles locked in a stand),
 * `chair_stacks` (four stacks of chairs) and `piano` (an upright, its cabinet of scores beside it, its stool before it).
 * On a wall: `wall_map` (2.4 m wide, islands nobody will find, on two rods), `key_board` (keys on hooks), `portrait` (an
 * officer of long ago in a gilt frame, `g.who` 0 or 1), and `flag_stand` (our flag furled on a pole with a turned foot).
 * Along a corridor's wall: `picture_row`, three paintings in one piece (`g.pictures` officers or scenes), solid as the three
 * canvases they are.
 */
const TABLE = [-1.5, 0, -0.65, 1.5, 0.92, 0.65];
/** (`z0`: the family's back.) */
const CABINET = (z0) => [-1, 0, z0, 1, 1.35, z0 + 0.6];
/** The three canvases along a corridor's wall, seen from in front: [middle x, width, height] (m). */
const ROW = [[1.85, 0.5, 0.63], [0.25, 0.6, 0.73], [-1.9, 0.4, 0.53]];
/** A cabinet's plain back: it may stand free in a room. */
const plainBack = (m, x0, x1, h, z, colour) => quadN(m, [x1, 0, z], [x0, 0, z], [x0, h, z], [x1, h, z], [0, 0, -1], colour);
/** An officer of long ago on a canvas 2 (X - f) wide from y = f to H - f, painted plainly at depth zc: nobody's likeness. `who` 0 bareheaded, 1 with a cap, 2 older, bearded. */
function paintOfficer(m, X, H, f, zc, who, look, level) {
  const fine = level === 0;
  const plate = (x0, y0, x1, y1, z, c) => quadN(m, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, 1], c);
  plate(-X + f, f, X - f, H - f, zc, hex(look.ground ?? '#3b3a2c'));
  if (level >= 2) return;
  plate(-X + f, H * 0.52, X - f, H - f, zc + 0.002, mix3(hex(look.ground ?? '#3b3a2c'), hex('#7d7350'), 0.35));
  // A young officer of long ago, painted plainly: shoulders, collar, head, hair or cap.
  const coat = hex(look.coat ?? '#2c3350');
  const skin = hex(look.skin ?? '#c99a78');
  const hair = hex(look.hair ?? '#3a2a1e');
  wallPoly(m, [[-0.27, f], [0.27, f], [0.27, 0.28], [0.17, 0.39], [-0.17, 0.39], [-0.27, 0.28]], zc + 0.004, 1, coat);
  wallPoly(m, [[-0.06, 0.34], [0.06, 0.34], [0.055, 0.5], [-0.055, 0.5]], zc + 0.006, 1, scale3(skin, 0.86));
  wallPoly(m, [[-0.075, 0.33], [0.075, 0.33], [0.07, 0.42], [-0.07, 0.42]], zc + 0.008, 1, scale3(coat, 0.7));
  const oval = (cx, cy, a, b, n) => Array.from({ length: n }, (_, k) => [cx + a * Math.cos((k / n) * TAU), cy + b * Math.sin((k / n) * TAU)]);
  wallPoly(m, oval(0, 0.63, 0.13, 0.165, fine ? 16 : 9), zc + 0.0095, 1, hair);
  wallPoly(m, oval(0, 0.585, 0.103, 0.135, fine ? 16 : 9), zc + 0.0115, 1, skin);
  if (who === 1) {
    // A cap with its visor.
    wallPoly(m, [[-0.14, 0.68], [0.14, 0.68], [0.165, 0.79], [-0.165, 0.79]], zc + 0.0135, 1, coat);
    wallPoly(m, [[-0.12, 0.655], [0.12, 0.655], [0.14, 0.69], [-0.14, 0.69]], zc + 0.0155, 1, hex('#17150f'));
  }
  if (who === 2) {
    // An older one: a beard and a moustache.
    wallPoly(m, [[-0.1, 0.56], [-0.075, 0.44], [0, 0.4], [0.075, 0.44], [0.1, 0.56], [0.05, 0.535], [-0.05, 0.535]], zc + 0.0125, 1, scale3(hair, 1.12));
  }
  if (!fine) return;
  // Eyes, brow and mouth as strokes of the brush, two rows of buttons, the shoulder's braid.
  const line = (x0, y0, x1, y1, t, c) => wallBand(m, [[x0, y0], [x1, y1]], t, zc + 0.0135, 1, c);
  const shade = scale3(skin, 0.55);
  for (const s of [-1, 1]) {
    line(s * 0.022, 0.603, s * 0.062, 0.603, 0.013, scale3(skin, 0.35));
    line(s * 0.02, 0.63, s * 0.066, 0.633, 0.009, hair);
    for (let k = 0; k < 4; k++) wallPoly(m, oval(s * 0.075, 0.13 + k * 0.06, 0.011, 0.011, 6), zc + 0.0065, 1, hex('#c9a23a'));
    wallBand(m, [[s * 0.265, 0.29], [s * 0.17, 0.385]], 0.024, zc + 0.0065, 1, hex('#c9a23a'));
  }
  line(0, 0.6, 0.006, 0.553, 0.01, scale3(skin, 0.8));
  line(-0.032, 0.516, 0.032, 0.516, 0.01, shade);
}

/** A small painting on the same canvas: `scene` 0 a lake under mountains, 1 a ship under sail, 2 a lighthouse at dusk. No real place. */
function paintScene(m, X, H, f, zc, scene, level) {
  const [a, b, lo, hi] = [-X + f, X - f, f, H - f];
  const plate = (x0, y0, x1, y1, z, c) => quadN(m, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, 1], hex(c));
  const poly = (pts, k, c) => wallPoly(m, pts, zc + 0.002 * k, 1, hex(c));
  const [sky, low, sea] = [['#8fa9b8', '#d8cfae', '#4f7480'], ['#7e95a3', '#c9c3ab', '#3a5a68'], ['#4d4a63', '#c08a62', '#2c3a4c']][scene];
  plate(a, lo, b, hi, zc, sky);
  plate(a, lo, b, 0.4, zc + 0.002, sea);
  if (level >= 2) return;
  plate(a, 0.4, b, 0.56, zc + 0.002, low);
  if (scene === 0) {
    poly([[a, 0.4], [-0.05, 0.4], [-0.2, 0.72], [a, 0.55]], 2, '#6d7f78');
    poly([[-0.14, 0.4], [b, 0.4], [b, 0.52], [0.1, 0.8]], 3, '#56695f');
    if (level === 0) {
      poly([[0.045, 0.71], [0.155, 0.71], [0.1, 0.8]], 4, '#e4e2d8');
      poly([[-0.24, 0.655], [-0.165, 0.655], [-0.2, 0.72]], 4, '#e4e2d8');
      plate(-0.02, 0.33, 0.24, 0.34, zc + 0.004, '#7f9aa0');
      plate(-0.2, 0.27, 0.02, 0.278, zc + 0.004, '#7f9aa0');
    }
    poly([[a, lo], [b, lo], [b, 0.2], [0.05, 0.13], [a, 0.24]], 3, '#4a5a34');
    for (const [x, y, h] of level === 0 ? [[-0.25, 0.2, 0.34], [-0.16, 0.18, 0.26], [0.25, 0.17, 0.3]] : [[-0.22, 0.19, 0.32], [0.25, 0.17, 0.3]]) poly([[x - h * 0.22, y], [x + h * 0.22, y], [x, y + h]], 5, '#27382a');
  } else if (scene === 1) {
    poly([[-0.2, 0.33], [0.2, 0.33], [0.255, 0.43], [-0.245, 0.43]], 3, '#3a2417');
    if (level === 0) poly([[-0.235, 0.405], [0.24, 0.405], [0.247, 0.418], [-0.24, 0.418]], 4, '#c9a86a');
    for (const [x, top] of [[-0.1, 0.8], [0.08, 0.84]]) poly([[x - 0.007, 0.43], [x + 0.007, 0.43], [x + 0.005, top], [x - 0.005, top]], 3, '#2f1e14');
    poly([[-0.19, 0.46], [-0.02, 0.46], [-0.045, 0.62], [-0.17, 0.62]], 4, '#e8dfc6');
    poly([[-0.01, 0.46], [0.18, 0.46], [0.155, 0.65], [0.015, 0.65]], 4, '#efe7d0');
    if (level === 0) {
      poly([[-0.165, 0.635], [-0.045, 0.635], [-0.06, 0.75], [-0.145, 0.75]], 4, '#dcd2b6');
      poly([[0.02, 0.665], [0.15, 0.665], [0.13, 0.79], [0.035, 0.79]], 4, '#e2d8bd');
      poly([[0.19, 0.44], [0.3, 0.46], [0.185, 0.66]], 4, '#dcd2b6');
      for (const [x, y, w] of [[-0.2, 0.3, 0.2], [0.05, 0.27, 0.22], [-0.28, 0.2, 0.18], [0.0, 0.16, 0.24]]) plate(x, y, x + w, y + 0.008, zc + 0.004, '#8fa5a8');
    }
  } else {
    poly([[a, lo], [0.06, lo], [0.02, 0.3], [-0.06, 0.42], [a, 0.46]], 3, '#2a2523');
    poly([[-0.2, 0.4], [-0.09, 0.4], [-0.105, 0.74], [-0.185, 0.74]], 4, '#d9d2c2');
    poly([[-0.195, 0.5], [-0.0945, 0.5], [-0.0975, 0.58], [-0.1915, 0.58]], 5, '#8c3a2c');
    poly([[-0.175, 0.74], [-0.115, 0.74], [-0.115, 0.8], [-0.175, 0.8]], 4, '#e8c777');
    poly([[-0.185, 0.8], [-0.105, 0.8], [-0.145, 0.85]], 4, '#3a2f2b');
    if (level === 0) {
      plate(-0.19, 0.733, -0.1, 0.743, zc + 0.012, '#3a2f2b');
      for (const [x, y, w] of [[0.08, 0.36, 0.2], [0.12, 0.3, 0.14], [0.1, 0.22, 0.2]]) plate(x, y, x + w, y + 0.008, zc + 0.004, '#c99b72');
      plate(-0.05, 0.62, 0.22, 0.632, zc + 0.004, '#a5765f');
    }
  }
}

export function schoolFittingsMesh(seed, size, g, look, level) {
  const [, , d] = size;
  const Z = d / 2;
  const m = new Mesh();
  const r = rng(seed);
  const wood = hex(look.wood ?? '#6b4428');
  const steel = hex(look.steel ?? '#3a3c40');
  const brass = hex('#b08d4a');
  const fine = level === 0;
  const seg = fine ? 12 : level === 1 ? 7 : 5;
  const solids = [];
  const done = () => {
    if (fine && solids.length) m.boxes = solids;
    return m;
  };
  const item = g.item;
  if (item === 'lab_bench') {
    const X = 1.5;
    const D = 0.65;
    const top = 0.92;
    const slate = hex(look.top ?? '#24282a');
    solids.push(TABLE);
    box(m, [-X, top - 0.045, -D], [X, top, D], slate);
    // Cupboards down the middle, four legs at the corners.
    box(m, [-1.4, 0.08, -0.34], [1.4, top - 0.045, 0.34], wood, ['ny', 'py']);
    if (level < 2) box(m, [-1.36, 0, -0.3], [1.36, 0.08, 0.3], scale3(wood, 0.45), ['ny', 'py']);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(m, [sx * 1.44 - 0.035, 0, sz * 0.59 - 0.035], [sx * 1.44 + 0.035, top - 0.045, sz * 0.59 + 0.035], scale3(wood, 0.85), ['ny', 'py']);
    if (level >= 2) return done();
    if (fine) for (const dir of [-1, 1]) for (let i = 0; i < 6; i++) {
      const [a, b] = [-1.38 + i * 0.46 + 0.015, -1.38 + (i + 1) * 0.46 - 0.015];
      const z = dir * 0.344;
      quadN(m, [a, 0.12, z], [b, 0.12, z], [b, top - 0.09, z], [a, top - 0.09, z], [0, 0, dir], scale3(wood, 1.16));
      const kx = i % 2 ? a + 0.05 : b - 0.05;
      box(m, [kx - 0.012, 0.5, Math.min(z, z + dir * 0.022)], [kx + 0.012, 0.6, Math.max(z, z + dir * 0.022)], brass);
    }
    // A shelf down the middle on three posts, bottles on it.
    const glassy = ['#a7793f', '#3f8f8a', '#7f9a62', '#b8452f', '#d7b84c', '#cfd8d2'];
    for (const x of [-1.25, -0.4, 0.45]) box(m, [x - 0.02, top, -0.02], [x + 0.02, top + 0.3, 0.02], steel, ['ny', 'py']);
    box(m, [-1.3, top + 0.3, -0.09], [0.5, top + 0.325, 0.09], scale3(wood, 1.1));
    for (let i = 0; i < 7; i++) {
      const x = -1.18 + i * 0.26;
      const h = 0.12 + ((i * 5) % 3) * 0.03;
      const c = hex(glassy[(i * 2 + (i >> 1)) % glassy.length]);
      if (fine) {
        cyl(m, 1, (i % 2 ? 1 : -1) * 0.02, x, top + 0.325, top + 0.325 + h, 0.042, 7, c);
        cyl(m, 1, (i % 2 ? 1 : -1) * 0.02, x, top + 0.325 + h, top + 0.35 + h, 0.026, 5, hex('#2c2a26'), { caps: '1' });
      } else box(m, [x - 0.036, top + 0.325, -0.036], [x + 0.036, top + 0.34 + h, 0.036], c, ['ny']);
    }
    // The sink let into the +x end, its tap; gas taps under the shelf.
    const s0 = top + 0.003;
    const plate = (x0, z0, x1, z1, y, c) => quadN(m, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, 1, 0], c);
    plate(0.75, -0.27, 1.3, 0.27, s0, hex('#b9bfc2'));
    plate(0.8, -0.22, 1.25, 0.22, s0 + 0.003, hex('#5e6569'));
    if (!fine) {
      for (const dir of [-1, 1]) for (const x of [-0.95, 0, 0.95]) {
        box(m, [x - 0.14, 0.59, dir * 0.61 - 0.14], [x + 0.14, 0.64, dir * 0.61 + 0.14], scale3(wood, 1.25));
        box(m, [x - 0.05, 0, dir * 0.61 - 0.05], [x + 0.05, 0.59, dir * 0.61 + 0.05], steel, ['ny', 'py']);
      }
      return done();
    }
    const chrome = hex('#c9ced2');
    bar(m, [0.66, top, 0], [0.66, top + 0.32, 0], 0.026, chrome);
    bar(m, [0.65, top + 0.31, 0], [0.9, top + 0.31, 0], 0.024, chrome, { ends: true });
    bar(m, [0.89, top + 0.31, 0], [0.89, top + 0.21, 0], 0.022, chrome, { ends: true });
    for (const x of [-0.82, 0.02]) {
      bar(m, [x, top, 0], [x, top + 0.12, 0], 0.028, brass, { ends: true });
      for (const s of [-1, 1]) bar(m, [x, top + 0.08, 0], [x, top + 0.1, s * 0.1], 0.018, brass, { ends: true });
    }
    // A microscope, a flask, a rack of tubes, two books.
    const mx = -1.12;
    const mz = 0.36;
    box(m, [mx - 0.08, top, mz - 0.11], [mx + 0.08, top + 0.03, mz + 0.11], steel, ['ny']);
    box(m, [mx - 0.025, top + 0.03, mz - 0.1], [mx + 0.025, top + 0.27, mz - 0.05], steel, ['ny']);
    box(m, [mx - 0.07, top + 0.11, mz - 0.05], [mx + 0.07, top + 0.125, mz + 0.08], hex('#8b9196'));
    cyl(m, 1, mz + 0.02, mx, top + 0.16, top + 0.36, 0.024, seg, hex('#d9dcdd'), { caps: '01' });
    box(m, [mx - 0.03, top + 0.22, mz - 0.06], [mx + 0.03, top + 0.27, mz + 0.03], steel);
    const water = hex(look.liquid ?? '#3f8f8a');
    for (const [x, z, c] of [[-0.12, 0.34, water], [-0.72, -0.38, hex('#b8452f')]]) {
      const flask = new Mesh();
      lathe(flask, [[0.075, 0], [0.075, 0.012], [0.045, 0.09], [0.02, 0.14], [0.02, 0.2], [0.026, 0.205]], 8, (p) => (p[1] < 0.1 ? c : hex('#c7d6d6')), { hard: [2] });
      shift(m, flask, x, top, z);
    }
    const rx = 0.32;
    const rz = -0.38;
    box(m, [rx - 0.17, top, rz - 0.04], [rx + 0.17, top + 0.02, rz + 0.04], scale3(wood, 1.3), ['ny']);
    box(m, [rx - 0.17, top + 0.09, rz - 0.04], [rx + 0.17, top + 0.105, rz + 0.04], scale3(wood, 1.3));
    for (const s of [-1, 1]) box(m, [rx + s * 0.16 - 0.01, top + 0.02, rz - 0.04], [rx + s * 0.16 + 0.01, top + 0.09, rz + 0.04], scale3(wood, 1.3), ['ny', 'py']);
    ['#b8452f', '#3f8f8a', '#d7b84c', '#7a57a4', '#5f9a4a'].forEach((c, i) => cyl(m, 1, rz, rx - 0.12 + i * 0.06, top + 0.02, top + 0.16, 0.013, 5, hex(c), { caps: '1' }));
    box(m, [0.38, top, 0.28], [0.62, top + 0.035, 0.46], hex('#6f2d2a'), ['ny']);
    box(m, [0.4, top + 0.035, 0.29], [0.61, top + 0.065, 0.44], hex('#2c4f6b'), ['ny']);
    // Three stools under either long side.
    for (const dir of [-1, 1]) for (const x of [-0.95, 0, 0.95]) {
      const z = dir * 0.61;
      cyl(m, 1, z, x, 0.6, 0.64, 0.165, 9, scale3(wood, 1.25), { caps: '1' });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) bar(m, [x + sx * 0.09, 0.6, z + sz * 0.09], [x + sx * 0.14, 0.004, z + sz * 0.14], 0.022, steel);
    }
    return done();
  }
  if (item === 'sand_table') {
    const X = 1.5;
    const D = 0.65;
    const bed = 0.78;
    const rim = 0.92;
    solids.push(TABLE);
    const river = (x) => 0.16 * Math.sin(x * 2.4 + 0.5) + 0.05;
    const hills = [[-0.95, -0.27, 0.25, 0.33], [-0.35, 0.4, 0.13, 0.27], [0.62, -0.33, 0.2, 0.3], [1.15, 0.36, 0.16, 0.25], [-1.2, 0.35, 0.09, 0.23], [1.25, -0.3, 0.08, 0.24]];
    const lift = (x, z) => {
      let y = 0.03;
      for (const [hx, hz, up, wd] of hills) y += up * Math.exp(-((x - hx) ** 2 + (z - hz) ** 2) / (wd * wd));
      const off = Math.abs(z - river(x));
      return bed + (off < 0.13 ? y * (off / 0.13) ** 2 + 0.008 : y + 0.008);
    };
    const tint = (x, z, y) => {
      if (Math.abs(z - river(x)) < 0.06) return hex('#4f7f94');
      const t = (y - bed) / 0.24;
      return t > 0.62 ? mix3(hex('#8a7a5a'), hex('#a49a84'), Math.min(1, (t - 0.62) * 2.5)) : mix3(hex('#7d8f4e'), hex('#8a7f4d'), Math.max(0, t * 1.4));
    };
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(m, [sx * (X - 0.07) - 0.045, 0, sz * (D - 0.07) - 0.045], [sx * (X - 0.07) + 0.045, bed - 0.1, sz * (D - 0.07) + 0.045], wood, ['ny', 'py']);
    // The tray: four boards and its bottom.
    box(m, [-X, bed - 0.1, D - 0.05], [X, rim, D], wood);
    box(m, [-X, bed - 0.1, -D], [X, rim, -D + 0.05], wood);
    for (const s of [-1, 1]) box(m, [s > 0 ? X - 0.05 : -X, bed - 0.1, -D + 0.05], [s > 0 ? X : -X + 0.05, rim, D - 0.05], scale3(wood, 0.94), ['pz', 'nz']);
    quadN(m, [-X + 0.05, bed - 0.095, -D + 0.05], [X - 0.05, bed - 0.095, -D + 0.05], [X - 0.05, bed - 0.095, D - 0.05], [-X + 0.05, bed - 0.095, D - 0.05], [0, -1, 0], scale3(wood, 0.6));
    const [nx, nz] = fine ? [32, 20] : level === 1 ? [13, 7] : [4, 2];
    const [ix, iz] = [X - 0.05, D - 0.05];
    const ids = [];
    for (let k = 0; k <= nz; k++) for (let i = 0; i <= nx; i++) {
      const x = -ix + (2 * ix * i) / nx;
      const z = -iz + (2 * iz * k) / nz;
      const y = lift(x, z);
      const e = 0.02;
      const n = [(lift(x - e, z) - lift(x + e, z)) / (2 * e), 1, (lift(x, z - e) - lift(x, z + e)) / (2 * e)];
      const L = Math.hypot(...n);
      ids.push(m.vertex([x, y, z], n.map((v) => v / L), [x, z], tint(x, z, y)));
    }
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
      const a = ids[k * (nx + 1) + i];
      const b = ids[k * (nx + 1) + i + 1];
      const c = ids[(k + 1) * (nx + 1) + i + 1];
      const e = ids[(k + 1) * (nx + 1) + i];
      m.tri(a, e, c);
      m.tri(a, c, b);
    }
    if (level >= 2) return done();
    // A village at the river, woods, the two sides' markers, the teacher's pointer on the rim.
    for (const [x, z, s] of [[0.05, 0.36, 0.05], [0.18, 0.42, 0.04], [0.12, 0.27, 0.035], [0.3, 0.3, 0.045]]) {
      const y = lift(x, z) - 0.01;
      box(m, [x - s, y, z - s * 0.7], [x + s, y + s * 1.1, z + s * 0.7], hex('#d8cdb4'), ['ny']);
      box(m, [x - s * 1.12, y + s * 1.1, z - s * 0.8], [x + s * 1.12, y + s * 1.55, z + s * 0.8], hex('#8c3b2c'), ['ny']);
    }
    if (!fine) return done();
    for (let i = 0; i < 22; i++) {
      const x = r.range(-0.65, 0.6) + (i % 2 ? 0.75 : -0.7);
      const z = r.range(-0.55, 0.55);
      if (Math.abs(x) > 1.38 || Math.abs(z - river(x)) < 0.13 || (x > -0.05 && x < 0.4 && z > 0.2)) continue;
      const tree = new Mesh();
      lathe(tree, [[0.028, 0], [0.001, 0.085]], 6, () => hex('#3f5a34'));
      shift(m, tree, x, lift(x, z) - 0.006, z);
    }
    for (const [x, z, c] of [[-0.95, -0.27, '#2f6fa8'], [-1.2, 0.12, '#2f6fa8'], [-0.5, -0.42, '#2f6fa8'], [0.62, -0.33, '#c2562a'], [1.15, 0.36, '#c2562a'], [0.9, 0.12, '#c2562a']]) {
      const y = lift(x, z);
      bar(m, [x, y - 0.01, z], [x, y + 0.13, z], 0.007, hex('#ddd8c8'));
      box(m, [x, y + 0.085, z - 0.002], [x + 0.07, y + 0.13, z + 0.002], hex(c));
    }
    bar(m, [-0.35, rim + 0.009, D - 0.03], [0.55, rim + 0.009, D - 0.02], 0.016, hex('#c9a878'), { ends: true });
    return done();
  }
  if (item === 'filing') {
    const n = 4;
    const cw = 0.5;
    const H = 1.35;
    const z0 = -Z;
    const zf = z0 + 0.6;
    const x0 = (-n * cw) / 2;
    const paint = hex(look.body ?? '#86592f');
    solids.push(CABINET(z0));
    plainBack(m, x0, -x0, H, z0, scale3(paint, 0.9));
    if (level >= 2) {
      box(m, [x0, 0, z0], [-x0, H, zf], paint, ['ny', 'nz']);
      return done();
    }
    for (let i = 0; i < n; i++) {
      const a = x0 + i * cw + 0.004;
      const b = x0 + (i + 1) * cw - 0.004;
      const tone = scale3(paint, 0.95 + r.range(0, 0.09));
      box(m, [a, 0.05, z0], [b, H, zf - 0.02], tone, ['ny', 'nz']);
      box(m, [a + 0.02, 0, z0 + 0.03], [b - 0.02, 0.05, zf - 0.06], scale3(paint, 0.4), ['ny', 'py']);
      for (let k = 0; k < 4; k++) {
        const y = 0.07 + k * 0.318;
        // One drawer in the row stands a hand's breadth open.
        const out = i === 2 && k === 2 ? 0.09 : 0;
        box(m, [a + 0.018, y, zf - 0.02], [b - 0.018, y + 0.3, zf + out], scale3(tone, 1.05), ['nz']);
        if (!fine) continue;
        const cx = (a + b) / 2;
        box(m, [cx - 0.06, y + 0.15, zf + out], [cx + 0.06, y + 0.17, zf + out + 0.025], hex(look.pull ?? '#b8924a'), ['nz']);
        quadN(m, [cx - 0.045, y + 0.205, zf + out + 0.004], [cx + 0.045, y + 0.205, zf + out + 0.004], [cx + 0.045, y + 0.25, zf + out + 0.004], [cx - 0.045, y + 0.25, zf + out + 0.004], [0, 0, 1], hex('#e6e1d0'));
      }
    }
    // Boxes of papers on top.
    for (const [x, w2, c] of [[-0.76, 0.3, '#a8875a'], [-0.36, 0.34, '#8d7048'], [0.6, 0.32, '#a8875a']]) box(m, [x - w2 / 2, H, z0 + 0.1], [x + w2 / 2, H + 0.24, z0 + 0.46], hex(c), ['ny']);
    return done();
  }
  if (item === 'specimens') {
    const X = 1.0;
    const H = 1.35;
    const z0 = -Z;
    const zf = z0 + 0.6;
    solids.push(CABINET(z0));
    plainBack(m, -X, X, H, z0, scale3(wood, 0.8));
    if (level >= 2) {
      box(m, [-X, 0, z0], [X, H, zf], wood, ['ny', 'nz']);
      quadN(m, [-X + 0.08, 0.5, zf + 0.004], [X - 0.08, 0.5, zf + 0.004], [X - 0.08, H - 0.12, zf + 0.004], [-X + 0.08, H - 0.12, zf + 0.004], [0, 0, 1], hex('#a9a58f'));
      return done();
    }
    for (const s of [-1, 1]) box(m, [s > 0 ? X - 0.05 : -X, 0, z0], [s > 0 ? X : -X + 0.05, H, zf], wood, ['ny', 'nz']);
    box(m, [-X + 0.05, H - 0.05, z0], [X - 0.05, H, zf], scale3(wood, 1.06), ['px', 'nx', 'nz']);
    quadN(m, [-X + 0.05, 0.4, z0 + 0.012], [X - 0.05, 0.4, z0 + 0.012], [X - 0.05, H - 0.07, z0 + 0.012], [-X + 0.05, H - 0.07, z0 + 0.012], [0, 0, 1], hex('#c9c2a8'));
    // The drawers below, the shelves above, the door's middle stile.
    box(m, [-X + 0.05, 0, z0 + 0.02], [X - 0.05, 0.4, zf - 0.02], wood, ['px', 'nx', 'nz', 'ny']);
    const ys = [0.4, 0.86];
    for (const y of ys.slice(1)) box(m, [-X + 0.05, y - 0.02, z0 + 0.012], [X - 0.05, y, zf - 0.08], scale3(wood, 1.15), ['px', 'nx', 'nz']);
    for (const x of [-0.32, 0.32]) box(m, [x - 0.025, 0.4, zf - 0.035], [x + 0.025, H - 0.05, zf], wood, ['ny', 'py']);
    if (fine) for (const [a, b] of [[-X + 0.07, -0.34], [-0.3, 0.3], [0.34, X - 0.07]]) {
      quadN(m, [a, 0.07, zf - 0.012], [b, 0.07, zf - 0.012], [b, 0.34, zf - 0.012], [a, 0.34, zf - 0.012], [0, 0, 1], scale3(wood, 1.15));
      box(m, [(a + b) / 2 - 0.05, 0.2, zf - 0.012], [(a + b) / 2 + 0.05, 0.22, zf + 0.012], brass, ['nz']);
    }
    const fluids = ['#a7793f', '#7f9a62', '#b5a35a', '#8c5a4a'];
    const stones = ['#7a57a4', '#8d8f8a', '#b8452f', '#5f8f94', '#c9b277'];
    for (const [k, y] of ys.entries()) {
      for (let i = 0; i < 9; i++) {
        const x = -X + 0.17 + i * 0.207 + r.range(-0.015, 0.015);
        const z = z0 + 0.34 + r.range(-0.07, 0.07);
        if ((i + k) % 3 === 2) {
          // A mineral: a rough turned lump.
          const lump = new Mesh();
          const s = 0.06 + r.range(0, 0.025);
          lathe(lump, [[s * 0.8, 0], [s, s * 0.5], [s * 0.55, s * 1.3], [0.001, s * 1.6]], 5, () => hex(stones[(i * 2 + k) % stones.length]), { hard: [1, 2], phase: i });
          shift(m, lump, x, y, z);
        } else {
          const jh = 0.2 + ((i * 7 + k * 3) % 4) * 0.035;
          const jr = 0.05 + ((i + k) % 2) * 0.014;
          cyl(m, 1, z, x, y, y + jh * 0.78, jr, fine ? 9 : 5, hex(fluids[(i + k * 2) % fluids.length]));
          cyl(m, 1, z, x, y + jh * 0.78, y + jh, jr, fine ? 9 : 5, hex('#cfd8d2'));
          cyl(m, 1, z, x, y + jh, y + jh + 0.02, jr * 1.06, fine ? 9 : 5, hex('#2c2a26'), { caps: '1' });
        }
      }
    }
    // On top: a rock with crystals, a jar as tall as a forearm.
    const rock = new Mesh();
    lathe(rock, [[0.13, 0], [0.16, 0.06], [0.1, 0.17], [0.001, 0.2]], 6, () => hex('#7a57a4'), { hard: [1, 2] });
    shift(m, rock, -0.62, H, z0 + 0.3);
    cyl(m, 1, z0 + 0.32, 0.56, H, H + 0.26, 0.085, fine ? 10 : 6, hex('#b5a35a'));
    cyl(m, 1, z0 + 0.32, 0.56, H + 0.26, H + 0.32, 0.085, fine ? 10 : 6, hex('#cfd8d2'));
    cyl(m, 1, z0 + 0.32, 0.56, H + 0.32, H + 0.345, 0.09, fine ? 10 : 6, hex('#2c2a26'), { caps: '1' });
    return done();
  }
  if (item === 'drill_rifles') {
    const X = 1.0;
    const H = 1.35;
    const z0 = -Z;
    const zf = z0 + 0.6;
    solids.push(CABINET(z0));
    plainBack(m, -X, X, H, z0, scale3(wood, 0.8));
    // A stand open to the front: plinth, back, sides, a top board.
    box(m, [-X, 0, z0], [X, 0.14, zf], wood, ['ny', 'nz']);
    box(m, [-X + 0.05, 0.14, z0], [X - 0.05, H - 0.05, z0 + 0.03], scale3(wood, 0.8), ['nz', 'ny', 'py', 'px', 'nx']);
    for (const s of [-1, 1]) box(m, [s > 0 ? X - 0.05 : -X, 0.14, z0], [s > 0 ? X : -X + 0.05, H - 0.05, zf], scale3(wood, 0.92), ['nz', 'ny', 'py']);
    box(m, [-X, H - 0.05, z0], [X, H, zf], scale3(wood, 1.06), ['nz']);
    box(m, [-X + 0.05, 1.0, z0 + 0.16], [X - 0.05, 1.05, z0 + 0.24], scale3(wood, 1.06), ['px', 'nx']);
    const stock = hex(look.stock ?? '#8a5a32');
    const iron = hex('#4a4e52');
    for (let i = 0; i < 7; i++) {
      const x = -0.78 + i * 0.26;
      const zc = z0 + 0.3;
      const tone = scale3(stock, 0.94 + r.range(0, 0.12));
      if (level >= 2) {
        box(m, [x - 0.03, 0.14, zc - 0.04], [x + 0.03, 1.2, zc + 0.04], tone, ['ny']);
        continue;
      }
      // Butt, wrist, fore-end, barrel; the lock's plate and the guard; a white sling.
      box(m, [x - 0.022, 0.14, zc - 0.07], [x + 0.022, 0.42, zc + 0.06], tone, ['ny']);
      box(m, [x - 0.02, 0.42, zc - 0.02], [x + 0.02, 0.56, zc + 0.045], scale3(tone, 0.95), ['ny', 'py']);
      box(m, [x - 0.022, 0.56, zc - 0.035], [x + 0.022, 1.02, zc + 0.03], tone);
      bar(m, [x, 0.6, zc + 0.012], [x, 1.26, zc + 0.012], 0.024, iron, { ends: true });
      if (!fine) continue;
      box(m, [x - 0.026, 0.58, zc + 0.0], [x + 0.026, 0.72, zc + 0.034], iron);
      box(m, [x - 0.007, 0.5, zc + 0.045], [x + 0.007, 0.6, zc + 0.075], iron);
      bar(m, [x, 0.3, zc + 0.066], [x, 0.98, zc + 0.05], 0.018, hex('#e9e5d8'), { ends: true });
      // The pegs that hold it.
      for (const s of [-1, 1]) box(m, [x + s * 0.045 - 0.012, 1.012, z0 + 0.24], [x + s * 0.045 + 0.012, 1.038, z0 + 0.36], scale3(wood, 0.8), ['nz']);
    }
    // The bar that locks them in.
    if (level < 2) bar(m, [-X + 0.05, 0.8, z0 + 0.4], [X - 0.05, 0.8, z0 + 0.4], 0.024, hex('#6d7277'));
    if (fine) box(m, [0.86, 0.75, z0 + 0.38], [0.94, 0.85, z0 + 0.43], brass);
    return done();
  }
  if (item === 'chair_stacks') {
    const z0 = -Z;
    const shell = hex(look.shell ?? '#2f4a7a');
    solids.push(CABINET(z0));
    for (let k = 0; k < 4; k++) {
      const x = -0.75 + k * 0.5;
      const n = 5 + ((k * 3 + 1) % 3);
      const tone = scale3(shell, 0.94 + r.range(0, 0.12));
      if (level >= 2) {
        box(m, [x - 0.2, 0.4, z0 + 0.08], [x + 0.2, 0.45 + n * 0.085, z0 + 0.5], tone);
        box(m, [x - 0.17, 0.5, z0 + 0.05], [x + 0.17, 0.8 + n * 0.085, z0 + 0.12], tone);
        continue;
      }
      for (let i = 0; i < n; i++) {
        const y = 0.44 + i * 0.085;
        const zz = z0 + 0.1 + i * 0.006;
        box(m, [x - 0.2, y, zz], [x + 0.2, y + 0.025, zz + 0.38], i % 2 ? scale3(tone, 0.94) : tone);
        quadN(m, [x - 0.19, y + 0.12, zz + 0.0], [x + 0.19, y + 0.12, zz + 0.0], [x + 0.18, y + 0.4, zz - 0.05], [x - 0.18, y + 0.4, zz - 0.05], [0, 0.18, 1], i % 2 ? scale3(tone, 0.94) : tone);
        quadN(m, [x - 0.19, y + 0.12, zz - 0.014], [x + 0.19, y + 0.12, zz - 0.014], [x + 0.18, y + 0.4, zz - 0.064], [x - 0.18, y + 0.4, zz - 0.064], [0, -0.18, -1], scale3(tone, 0.8));
        if (fine) for (const s of [-1, 1]) {
          bar(m, [x + s * 0.205, y - 0.06, zz + 0.36], [x + s * 0.205, y + 0.02, zz + 0.36], 0.018, steel);
          bar(m, [x + s * 0.205, y - 0.06, zz + 0.02], [x + s * 0.195, y + 0.34, zz - 0.05], 0.018, steel);
        }
      }
      for (const s of [-1, 1]) for (const zz of [z0 + 0.12, z0 + 0.46]) bar(m, [x + s * 0.205, 0, zz], [x + s * 0.205, 0.46, zz], 0.02, steel);
    }
    return done();
  }
  if (item === 'piano') {
    // (Drawn about its own middle, then moved: the piano 1.5 m wide on the −x side, a cabinet of scores beside it.)
    const whole = m;
    const p = new Mesh();
    solids.push(CABINET(-Z));
    const X = 0.75;
    const z0 = -Z;
    const zk = z0 + 0.6;
    const dark = scale3(wood, 0.72);
    box(p, [-X, 0.04, z0], [X, 1.25, z0 + 0.34], wood, ['ny', 'py', 'nz']);
    box(p, [-X - 0.02, 1.25, z0], [X + 0.02, 1.28, z0 + 0.37], wood);
    box(p, [-X, 0, z0], [X, 0.04, z0 + 0.36], dark, ['ny', 'nz']);
    box(p, [-X + 0.05, 0.6, z0 + 0.34], [X - 0.05, 0.7, zk], wood, ['nz']);
    for (const s of [-1, 1]) {
      const [a, b] = s < 0 ? [-X, -X + 0.05] : [X - 0.05, X];
      box(p, [a, 0.58, z0 + 0.34], [b, 0.82, zk], wood, ['nz']);
      box(p, [a, 0, zk - 0.07], [b, 0.58, zk - 0.01], wood, ['ny', 'py']);
    }
    // The keys, the fall board behind them.
    const k0 = -X + 0.06;
    const k1 = X - 0.06;
    quadN(p, [k0, 0.715, z0 + 0.42], [k1, 0.715, z0 + 0.42], [k1, 0.715, zk - 0.015], [k0, 0.715, zk - 0.015], [0, 1, 0], hex('#ece8dc'));
    quadN(p, [k0, 0.7, zk - 0.015], [k1, 0.7, zk - 0.015], [k1, 0.715, zk - 0.015], [k0, 0.715, zk - 0.015], [0, 0, 1], hex('#cfcabb'));
    quadN(p, [k0, 0.715, z0 + 0.42], [k1, 0.715, z0 + 0.42], [k1, 0.84, z0 + 0.375], [k0, 0.84, z0 + 0.375], [0, 0.35, 1], hex('#17150f'));
    // The stool.
    box(p, [-0.28, 0.43, zk + 0.18], [0.28, 0.5, zk + 0.52], hex(look.pad ?? '#5a2a2e'));
    for (const sx of [-1, 1]) for (const sz of [0.21, 0.49]) box(p, [sx * 0.24 - 0.02, 0, zk + sz - 0.02], [sx * 0.24 + 0.02, 0.43, zk + sz + 0.02], wood, ['ny', 'py']);
    if (level < 2) {
    const keys = 35;
    const kw = (k1 - k0) / keys;
    for (let i = 0; i < keys; i++) {
      const x = k0 + i * kw;
      if (fine && i) quadN(p, [x - 0.0015, 0.7165, z0 + 0.42], [x + 0.0015, 0.7165, z0 + 0.42], [x + 0.0015, 0.7165, zk - 0.016], [x - 0.0015, 0.7165, zk - 0.016], [0, 1, 0], hex('#8d897c'));
      if ([1, 2, 4, 5, 6].includes(i % 7)) box(p, [x - 0.011, 0.7155, z0 + 0.42], [x + 0.011, 0.735, zk - 0.075], hex('#141311'), ['ny', 'nz']);
    }
    // The music desk with a sheet on it, panels, pedals.
    quadN(p, [-0.42, 0.9, z0 + 0.352], [0.42, 0.9, z0 + 0.352], [0.42, 1.16, z0 + 0.344], [-0.42, 1.16, z0 + 0.344], [0, 0, 1], scale3(wood, 1.2));
    box(p, [-0.42, 0.88, z0 + 0.34], [0.42, 0.9, z0 + 0.4], wood, ['nz']);
    for (const [a, b] of [[-0.24, -0.02], [0.02, 0.24]]) quadN(p, [a, 0.902, z0 + 0.375], [b, 0.902, z0 + 0.375], [b, 1.14, z0 + 0.356], [a, 1.14, z0 + 0.356], [0, 0, 1], hex('#ebe6d6'));
    quadN(p, [-X + 0.09, 0.12, z0 + 0.344], [X - 0.09, 0.12, z0 + 0.344], [X - 0.09, 0.52, z0 + 0.344], [-X + 0.09, 0.52, z0 + 0.344], [0, 0, 1], scale3(wood, 1.14));
    for (const x of [-0.06, 0.06]) box(p, [x - 0.02, 0.05, z0 + 0.34], [x + 0.02, 0.07, z0 + 0.45], brass, ['nz']);
    }
    shift(whole, p, -0.23, 0, 0);
    plainBack(m, -0.98, 0.52, 1.25, z0, dark);
    // The cabinet of scores: shelves of thin spines, a metronome on it.
    const [a0, a1] = [0.56, 1.0];
    plainBack(m, a0, a1, 1.35, z0, dark);
    if (level >= 2) {
      box(m, [a0, 0, z0], [a1, 1.35, z0 + 0.45], wood, ['ny', 'nz']);
      return done();
    }
    for (const s of [-1, 1]) box(m, [s > 0 ? a1 - 0.03 : a0, 0, z0], [s > 0 ? a1 : a0 + 0.03, 1.35, z0 + 0.45], wood, ['ny', 'nz']);
    quadN(m, [a0 + 0.03, 0.04, z0 + 0.012], [a1 - 0.03, 0.04, z0 + 0.012], [a1 - 0.03, 1.33, z0 + 0.012], [a0 + 0.03, 1.33, z0 + 0.012], [0, 0, 1], dark);
    for (const y of [0.04, 0.38, 0.72, 1.05, 1.35]) box(m, [a0 + 0.03, y - 0.025, z0], [a1 - 0.03, y, z0 + 0.44], scale3(wood, 1.1), ['px', 'nx', 'nz']);
    const spines = ['#d9d2bd', '#7a2730', '#2c4f6b', '#c9ba8f', '#4f5f3a', '#d9d2bd', '#4b2a84'];
    for (const [k, y] of [0.04, 0.38, 0.72, 1.05].entries()) {
      const nb = fine ? 9 : 3;
      for (let i = 0; i < nb; i++) {
        const w = 0.36 / nb;
        const x = a0 + 0.04 + i * w;
        const h = 0.22 + ((i * 5 + k * 3) % 4) * 0.018;
        box(m, [x, y, z0 + 0.06], [x + w * 0.86, y + h, z0 + 0.36], hex(spines[(i * 3 + k * 2) % spines.length]), ['ny', 'nz']);
      }
    }
    const met = new Mesh();
    lathe(met, [[0.07, 0], [0.03, 0.21], [0.001, 0.225]], 4, () => scale3(wood, 1.3), { hard: [1], phase: 0.5 });
    shift(m, met, 0.78, 1.35, z0 + 0.22);
    return done();
  }
  if (item === 'wall_map') {
    const X = 1.2;
    const H = 1.6;
    const z = -Z + 0.03;
    const paper = hex('#e4d8b8');
    const sea = hex(look.sea ?? '#9fbcc0');
    const ink = hex('#54493a');
    const lands = [hex('#b9b27c'), hex('#c7a76c'), hex('#9caf78')];
    for (const y of [0.03, H - 0.03]) cyl(m, 0, y, z, -X - 0.06, X + 0.06, 0.024, level < 2 ? 8 : 4, wood, { caps: '01' });
    const plate = (x0, y0, x1, y1, zz, c) => quadN(m, [x0, y0, zz], [x1, y0, zz], [x1, y1, zz], [x0, y1, zz], [0, 0, 1], c);
    plate(-X, 0.04, X, H - 0.04, z, paper);
    plate(-X + 0.07, 0.11, X - 0.07, H - 0.11, z + 0.004, sea);
    // The islands: overlapping convex pieces of one colour each.
    const isles = [
      [0, [[-0.92, 0.78], [-0.6, 0.62], [-0.3, 0.74], [-0.34, 1.12], [-0.66, 1.3], [-0.94, 1.14]]],
      [0, [[-0.5, 0.7], [-0.12, 0.6], [-0.04, 0.86], [-0.34, 1.02]]],
      [1, [[0.18, 0.84], [0.5, 0.72], [0.82, 0.86], [0.9, 1.16], [0.6, 1.34], [0.28, 1.22]]],
      [1, [[0.6, 0.5], [0.8, 0.52], [0.86, 0.9], [0.62, 0.9]]],
      [2, [[-0.5, 0.24], [-0.2, 0.2], [0.02, 0.32], [-0.1, 0.46], [-0.42, 0.44]]],
      [2, [[0.24, 0.26], [0.4, 0.22], [0.48, 0.36], [0.32, 0.44]]],
    ];
    for (const [k, [c, pts]] of isles.entries()) if (level < 2 || k % 2 === 0) wallPoly(m, pts, z + 0.008 + k * 0.0012, 1, lands[c]);
    if (level >= 2) return done();
    // Ridges and forests on them, the lines of the grid, a route, a compass star.
    const shades = [[-0.78, 0.98, 0.2, 0.1], [-0.44, 1.08, 0.12, 0.08], [0.42, 1.06, 0.18, 0.1], [0.73, 0.96, 0.11, 0.12], [-0.26, 0.34, 0.12, 0.05]];
    shades.forEach(([x, y, a, b], k) => wallPoly(m, [[x - a, y - b * 0.3], [x, y - b], [x + a, y - b * 0.2], [x + a * 0.5, y + b], [x - a * 0.6, y + b * 0.8]], z + 0.0165, 1, k % 2 ? hex('#7f9a62') : hex('#8f7d56')));
    if (!fine) return done();
    for (const x of [-0.75, -0.375, 0, 0.375, 0.75]) wallBand(m, [[x, 0.11], [x, H - 0.11]], 0.005, z + 0.019, 1, scale3(sea, 0.78));
    for (const y of [0.45, 0.8, 1.15]) wallBand(m, [[-X + 0.07, y], [X - 0.07, y]], 0.005, z + 0.0205, 1, scale3(sea, 0.78));
    const route = [[-0.62, 0.9], [-0.34, 0.8], [-0.1, 0.62], [0.12, 0.6], [0.34, 0.78], [0.54, 0.98]];
    for (let i = 0; i + 1 < route.length; i++) {
      const [[ax, ay], [bx, by]] = [route[i], route[i + 1]];
      for (const [p, q] of [[0.05, 0.4], [0.55, 0.9]]) wallBand(m, [[ax + (bx - ax) * p, ay + (by - ay) * p], [ax + (bx - ax) * q, ay + (by - ay) * q]], 0.018, z + 0.022, 1, hex('#a8322d'));
    }
    const star = [0.86, 0.36];
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const at = (u, v) => [star[0] + c * u - s * v, star[1] + s * u + c * v];
      wallPoly(m, [at(0, 0), at(0.022, -0.022), at(0.12, 0), at(0.022, 0.022)], z + 0.022, 1, k % 2 ? ink : hex('#a8322d'));
    }
    wallBand(m, [[-X + 0.075, 0.115], [X - 0.075, 0.115], [X - 0.075, H - 0.115], [-X + 0.075, H - 0.115], [-X + 0.075, 0.115]], 0.01, z + 0.024, 1, ink);
    return done();
  }
  if (item === 'key_board') {
    const X = 0.5;
    const H = 0.72;
    const z0 = -Z;
    box(m, [-X, 0, z0], [X, H, z0 + 0.03], scale3(wood, 1.1), ['nz']);
    for (const [a, b] of [[[-X, 0], [X, 0.05]], [[-X, H - 0.05], [X, H]]]) box(m, [a[0], a[1], z0 + 0.03], [b[0], b[1], z0 + 0.055], wood, ['nz']);
    for (const s of [-1, 1]) box(m, [s > 0 ? X - 0.05 : -X, 0.05, z0 + 0.03], [s > 0 ? X : -X + 0.05, H - 0.05, z0 + 0.055], wood, ['nz', 'py', 'ny']);
    if (level >= 2) return done();
    for (let k = 0; k < 4; k++) for (let i = 0; i < 9; i++) {
      if ((i * 5 + k * 7 + seed) % 6 === 0) continue;
      const x = -0.38 + i * 0.095;
      const y = 0.6 - k * 0.145;
      if (fine) box(m, [x - 0.005, y, z0 + 0.03], [x + 0.005, y + 0.01, z0 + 0.05], brass, ['nz']);
      box(m, [x - 0.014, y - 0.034, z0 + 0.031], [x + 0.014, y - 0.004, z0 + 0.037], hex(['#c9ced2', '#b08d4a', '#a8322d'][(i + k) % 3]), ['nz']);
      if (fine) box(m, [x - 0.004, y - 0.085, z0 + 0.031], [x + 0.004, y - 0.034, z0 + 0.036], hex('#9a9ea4'), ['nz', 'py']);
    }
    return done();
  }
  if (item === 'portrait') {
    const X = 0.4;
    const H = 1.0;
    const z0 = -Z;
    const gilt = hex(look.frame ?? '#a9863f');
    const f = 0.075;
    box(m, [-X, 0, z0], [X, f, z0 + 0.05], gilt, ['nz']);
    box(m, [-X, H - f, z0], [X, H, z0 + 0.05], gilt, ['nz']);
    for (const s of [-1, 1]) box(m, [s > 0 ? X - f : -X, f, z0], [s > 0 ? X : -X + f, H - f, z0 + 0.05], scale3(gilt, 0.94), ['nz', 'ny', 'py']);
    paintOfficer(m, X, H, f, z0 + 0.02, g.who, look, level);
    return done();
  }
  if (item === 'picture_row') {
    // Three paintings along a corridor, each on its canvas with a gilt slip round it, no frame: they lie on the three plain
    // frames the Admin Bay's corridor was first built with, in the plain canvases' places, as large and as deep (ROW), so
    // what stops a body or a shot there stays; on a bare wall they hang as they are.
    const z0 = -Z;
    const gilt = hex('#a9863f');
    const coats = look.coats ?? ['#2c3350', '#5a5d62', '#38402c'];
    const hairs = look.hairs ?? ['#3a2a1e', '#6b5a44', '#b9b2a4'];
    ROW.forEach(([cx, w, h], i) => {
      const [x0, x1] = [cx - w / 2, cx + w / 2];
      solids.push([x0, 0, z0, x1, h, z0 + 0.05]);
      if (g.pictures === 'classes') {
        // A class photograph in a dark wooden frame, proud of the plain one it lies on.
        const wood = hex(look.frame ?? '#3a2417');
        const f = 0.028;
        box(m, [x0, 0, z0], [x1, h, z0 + 0.05], wood, level === 1 ? ['nz', 'pz'] : ['nz']); // (its front lies behind the mount and the frame)
        if (level < 2) for (const [p, q] of [[[x0, 0], [x1, f]], [[x0, h - f], [x1, h]], [[x0, f], [x0 + f, h - f]], [[x1 - f, f], [x1, h - f]]]) box(m, [p[0], p[1], z0 + 0.05], [q[0], q[1], z0 + 0.064], scale3(wood, 1.25), ['nz']);
        classPhoto(m, x0 + f, x1 - f, f, h - f, z0 + 0.053, (g.first ?? 0) + i, (look.years ?? ['1949', '1962', '1931'])[i], level);
        return;
      }
      box(m, [x0, 0, z0], [x1, h, z0 + 0.05], hex('#cbbf9f'), ['nz', 'pz']);
      if (level < 2) for (const [p, q] of [[[x0, 0], [x1, 0.012]], [[x0, h - 0.012], [x1, h]], [[x0, 0.012], [x0 + 0.012, h - 0.012]], [[x1 - 0.012, 0.012], [x1, h - 0.012]]]) box(m, [p[0], p[1], z0 + 0.05], [q[0], q[1], z0 + 0.068], gilt, ['nz']);
      // The canvas is painted at the single portrait's size and brought to this one's.
      const c = new Mesh();
      if (g.pictures === 'scenes') paintScene(c, 0.4, 1, 0.075, z0 + 0.05, [0, 1, 2][i], level);
      else paintOfficer(c, 0.4, 1, 0.075, z0 + 0.05, i, { ...look, coat: coats[i], hair: hairs[i], ground: ['#3b3a2c', '#33302a', '#2f3430'][i] }, level);
      for (let k = 0; k < c.P.length; k += 3) {
        c.P[k] = cx + (c.P[k] * w) / 0.65;
        c.P[k + 1] = ((c.P[k + 1] - 0.075) * h) / 0.85;
      }
      append(m, c);
    });
    return done();
  }
  if (item === 'flag_stand') {
    const cloth = hex(look.cloth ?? '#4b2a84');
    const silver = hex('#dcdcd4');
    turnedFoot(m, 0, 0, 0.17, seg, brass);
    cyl(m, 1, 0, 0, 0.06, 2.06, 0.014, level < 2 ? 8 : 4, scale3(wood, 1.3));
    knob(m, 0, 2.1, 0, 0.035, seg, brass);
    // The flag hangs furled from the pole's top in pleats, a gold fringe at its foot, a cord with two tassels.
    const pleats = level === 0 ? 10 : level === 1 ? 6 : 4;
    const rows = fine ? 7 : 3;
    const gold = hex('#c9a23a');
    const at = (i, t) => {
      const a = (i / pleats) * TAU;
      const wide = 0.05 + 0.1 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.62);
      const rad = wide * (i % 2 ? 1 : 0.62);
      return [Math.cos(a) * rad + 0.02 * t, 1.96 - 1.22 * t - (i % 2 ? 0.03 * t : 0), Math.sin(a) * rad * 0.8];
    };
    for (let k = 0; k < rows; k++) for (let i = 0; i < pleats; i++) {
      const [p, q, s, u] = [at(i, k / rows), at(i + 1, k / rows), at(i + 1, (k + 1) / rows), at(i, (k + 1) / rows)];
      const mid = ((i + 0.5) / pleats) * TAU;
      // (Every third pleat shows the flag's silver.)
      const c = k === rows - 1 && level < 2 ? gold : i % 3 === 1 && level < 2 ? silver : cloth;
      quadN(m, p, q, s, u, [Math.cos(mid), 0.05, Math.sin(mid)], scale3(c, i % 2 ? 1.06 : 0.84));
    }
    if (fine) for (const s of [-1, 1]) {
      bar(m, [s * 0.02, 1.98, 0.02], [s * 0.06, 1.5 + s * 0.06, 0.13], 0.012, gold);
      box(m, [s * 0.06 - 0.02, 1.39 + s * 0.06, 0.11], [s * 0.06 + 0.02, 1.51 + s * 0.06, 0.15], gold);
    }
    return done();
  }
  if (item === 'desk_group' || item === 'desk_chair' || item === 'table_group') {
    // An office's desk with its chairs, a long table with six: kit/office.mjs.
    (item === 'table_group' ? tableGroup : deskGroup)(m, seed, g, look, level, solids);
    return done();
  }
  throw new Error(`school fittings: no item ${item}`);
}
