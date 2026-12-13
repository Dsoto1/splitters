// Shipping containers (kit-prop family `container`; docs/PROCEDURAL_ENVIRONMENT.md §11 Phase 6 part 3; the in-house
// set that replaced the Meshy containers, 2026-12-13): a steel box of corrugated walls between corner posts and top and
// bottom rails, corner castings, a ribbed roof, a pair of doors with locking bars, cams, hinges, a header, a sill, a
// data plate and stencilled marks at one end. It runs along its longer ground axis.
//
// Three builds from one generator (settings `g`):
// - closed (default): it fills its bounds, [-w/2, w/2] × [0, h] × [-d/2, d/2]; collision is the box (solid cover you
//   can stand on);
// - `open` (degrees): the doors stand open at that angle (0 shut, 90 square to the end, 180 back along the sides); the
//   box is hollow, a plank floor inside, and its width and length come out of the footprint (the leaves' tips reach its
//   edges). Collides as its floor, walls, back end, roof and each leaf (three boxes along it);
// - `office` (a site office): a box `body` wide along the footprint's −v side, with `windows` barred windows and a
//   doorway in its +v long side and a steel step in front of the doorway out to the footprint's edge. Hollow; collides
//   as its walls round the openings, floor, ends, roof and the step.
//
// Weathering is crisp (each wall strip's own cuts, so the edges stay sharp at 1 m): rust up from the bottom rail to a
// ragged line, streaks down from the top rail, and spots, all by `rusty`; the painted-metal detail map tiles over it.
// Level 1 keeps the frame, the openings and the doors' outline on flat walls; level 2 is the box in the paint's colour.

import { rng } from '../env/rng.mjs';
import { noise3 } from '../env/noise.mjs';
import { Mesh, box, clamp01, groundShade, hex, mix3, quadN, scale3, standIn } from './geom.mjs';

/**
 * Settings `g`: `post` (corner post width, m), `rail` (top and bottom rail height), `pitch` (one corrugation, m),
 * `deep` (how far it folds in), `casting` (corner casting size), `bars` (locking bars a door leaf), `open` (degrees,
 * hollow with its doors open), `office` (true: a site office), `body` (an office's box width, m), `windows` (an
 * office's windows), `step` (an office's step height, m). `look`: `paint`, `frame` (hex: posts and rails, default a
 * darker paint), `rust` (hex), `rusty` (0–1), `grime`, `band` (hex: a painted band along both sides), `doorPaint`
 * (hex), `marks` (hex: the stencilled marks, default white or black by the paint), `inside` (hex: an office's walls).
 * `boxes: false`: a closed box collides as its bounds with no boxes of its own.
 */
export function containerMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const paint = hex(look.paint);
  if (level >= 2) return standIn(size, scale3(paint, 0.85), paint);
  const alongZ = d >= w;
  const L = alongZ ? d : w;
  const T = alongZ ? w : d;
  const m = new Mesh();
  const r = rng(seed);
  const n = noise3(seed);
  const open = g.open ? (g.open * Math.PI) / 180 : 0;
  const office = !!g.office;
  const hollow = !!open || office;
  const LEAF_T = 0.05;
  // How far the leaves' headers stand off their faces: an open leaf's outer corner, which reaches the footprint's edge.
  const PROUD = 0.012;
  // The box: its width (an office's own; doors open: what leaves the leaves' tips on the footprint's edge) and where
  // it stands (u along, v across, in the footprint's frame).
  const Tb = office ? g.body : open ? (T - 2 * (LEAF_T + PROUD) * Math.sin(open)) / (1 - Math.cos(open)) : T;
  const leaf = Tb / 2;
  const Lb = open ? L - leaf * Math.sin(open) : L;
  const uc = -L / 2 + Lb / 2;
  const vc = office ? -T / 2 + Tb / 2 : 0;
  const P = (u, y, v) => (alongZ ? [vc + v, y, uc + u] : [uc + u, y, vc + v]);
  const D = (u, y, v) => (alongZ ? [v, y, u] : [u, y, v]);
  const rust = hex(look.rust ?? '#6e3f24');
  const rusty = look.rusty ?? 0.2;
  const grime = look.grime ?? 0.3;
  const frame = hex(look.frame ?? look.paint);
  // (The painted-metal detail map darkens what it lies on: the paint is laid on brighter to come out as its hex.)
  const GAIN = 1.4;
  const shade = (p) => GAIN * groundShade(p[1], 0.5, 1 - grime * 0.45) * (1 - 0.07 * clamp01(n(p[0] * 6, p[1] * 6, p[2] * 6)));
  const tone = (c, k0 = 1) => (p) => {
    // A soft fade of the paint towards rust in blotches and low down (the crisp rust is its own cuts, below).
    const blot = clamp01(n(p[0] * 0.9, p[1] * 0.9, p[2] * 0.9) * 0.5 + 0.5);
    const low = clamp01(1 - p[1] / (h * 0.3));
    const t = clamp01(rusty * 0.55 * (blot * 1.3 - 0.35 + low * 0.5));
    return scale3(mix3(c, rust, t), k0 * shade(p));
  };
  // Rust itself: dark and orange by turns.
  const rustDark = scale3(rust, 0.55);
  const rustTone = (p) => scale3(mix3(rust, rustDark, clamp01(n(p[0] * 3.1, p[1] * 3.1, p[2] * 3.1) * 0.7 + 0.5)), shade(p));
  const bx = (u0, y0, v0, u1, y1, v1, colour, skip = []) => box(m, P(Math.min(u0, u1), y0, Math.min(v0, v1)), P(Math.max(u0, u1), y1, Math.max(v0, v1)), colour, skip);
  const post = g.post;
  const rail = g.rail;
  const cast = level === 0 ? g.casting : 0;
  const frameTone = tone(scale3(frame, look.frame ? 1 : 0.82));
  const lb = Lb / 2;
  const tb = Tb / 2;
  // Corner posts and the four long rails, the frame the walls sit in.
  for (const su of [-1, 1])
    for (const sv of [-1, 1]) {
      const u0 = su * (lb - post);
      const v0 = sv * (tb - post);
      bx(u0, cast, v0, su * lb, h - cast, sv * tb, frameTone, cast ? ['ny', 'py'] : ['ny']);
      if (cast) {
        // Corner castings: the blocks a crane's twist-locks take, a shade darker.
        const c = tone(scale3(frame, 0.6));
        bx(su * (lb - post * 1.15), 0, sv * (tb - post * 1.15), su * lb, cast, sv * tb, c, ['ny']);
        bx(su * (lb - post * 1.15), h - cast, sv * (tb - post * 1.15), su * lb, h, sv * tb, c);
      }
    }
  // (The rails run between the castings, not into them: a casting's face and a rail's would share a plane.)
  const cp = cast ? post * 1.15 : post;
  for (const sv of [-1, 1]) {
    bx(-lb + cp, 0, sv * (tb - post * 0.8), lb - cp, rail, sv * tb, frameTone, ['ny']);
    bx(-lb + cp, h - rail, sv * (tb - post * 0.8), lb - cp, h, sv * tb, frameTone);
  }
  for (const su of [-1, 1]) {
    bx(su * (lb - post * 0.8), 0, -tb + cp, su * lb, rail, tb - cp, frameTone, ['ny']);
    bx(su * (lb - post * 0.8), h - rail, -tb + cp, su * lb, h, tb - cp, frameTone);
  }
  const deep = level === 0 ? g.deep : 0;
  const y0 = rail;
  const y1 = h - rail;
  const band = look.band ? hex(look.band) : null;
  const wallTone = tone(paint);
  const bandTone = band ? tone(band) : null;
  const span = Lb - post * 2;
  const folds = level === 0 ? Math.max(4, Math.round(span / g.pitch)) : 1;
  const step = span / folds;
  // An office's openings in its +v side, on whole corrugations: [u0, u1, bottom, top]; the doorway near the +u end.
  const holes = [];
  if (office) {
    const snap = (u) => -lb + post + Math.round((u + lb - post) / (span / Math.max(4, Math.round(span / g.pitch)))) * (span / Math.max(4, Math.round(span / g.pitch)));
    const doorU = snap(lb - 1.6);
    holes.push({ u0: doorU, u1: snap(doorU + 0.9), y0: 0, y1: 2.05, door: true });
    const nw = g.windows ?? 3;
    const room = doorU - 0.5 - (-lb + 0.7);
    for (let k = 0; k < nw; k++) {
      const c = -lb + 0.7 + (room * (k + 0.5)) / nw;
      holes.push({ u0: snap(c - 0.55), u1: snap(c + 0.55), y0: 1.15, y1: 2.0 });
    }
  }
  const holeAt = (sv, u) => (sv > 0 ? holes.find((o) => u > o.u0 + 1e-4 && u < o.u1 - 1e-4) : undefined);
  // Weathering cuts for one wall strip: segments [y0, y1, colour] from the bottom up. `at`: where the strip is (metres
  // along its face, each face its own range), so neighbours share blotches. `flat`: an outer or inner flat (streaks run
  // down flats; the ragged rust line and the blotches cross every strip).
  const weather = (lo, hi, at, flat, base) => {
    let segs = [[lo, hi, base]];
    const paintOver = (a, b, colour) => {
      if (b <= a + 0.01) return;
      const out = [];
      for (const [s0, s1, c] of segs) {
        if (s1 <= a || s0 >= b) out.push([s0, s1, c]);
        else {
          if (s0 < a) out.push([s0, a, c]);
          out.push([Math.max(s0, a), Math.min(s1, b), colour]);
          if (s1 > b) out.push([b, s1, c]);
        }
      }
      segs = out;
    };
    if (level > 0 || rusty <= 0) return segs;
    // Blotches: where a slow noise over the face passes a threshold `rusty` lowers, cut on a 8 cm grid up the strip,
    // rust showing through the paint (strongest in their middles).
    const blot = (y) => n(at * 1.1 + 13.7, y * 1.4, (seed % 53) + 0.5);
    const thr = 0.82 - rusty * 0.85;
    const STEP = 0.08;
    let from = null;
    for (let y = lo; y <= hi + 1e-6; y += STEP) {
      const inside = y < hi - 1e-6 && blot(y + STEP / 2) > thr;
      if (inside && from === null) from = y;
      if (!inside && from !== null) {
        paintOver(from, Math.min(hi, y), (p) => mix3(base(p), rustTone(p), clamp01(0.72 + (blot(p[1]) - thr) * 3)));
        from = null;
      }
    }
    // The ragged rust line up from the bottom rail (higher where the noise says, by `rusty`).
    const k = n(at * 1.6, 1.7, seed % 97);
    const line = lo + rusty * (0.06 + 0.32 * clamp01(k * 0.7 + 0.5) + 0.12 * r.next());
    if (lo < 0.5 && line > lo + 0.02) paintOver(lo, line, rustTone);
    // A streak down from the top rail, fading into the paint.
    if (flat && r.next() < rusty * 0.55) {
      const len = (0.15 + 0.9 * r.next()) * (0.4 + rusty);
      const top = hi;
      const bot = Math.max(lo + 0.3, top - len);
      paintOver(bot, top, (p) => mix3(base(p), rustTone(p), clamp01((p[1] - bot) / Math.max(0.05, top - bot)) ** 0.8));
    }
    return segs;
  };
  // A vertical strip of wall from (ua, va) to (ub, vb), its y segments, facing `normal`.
  const strip = (ua, va, ub, vb, segs, normal) => {
    for (const [s0, s1, c] of segs) quadN(m, P(ua, s0, va), P(ub, s0, vb), P(ub, s1, vb), P(ua, s1, va), normal, c);
  };
  // A strip's paint, weathered, with the band painted across the middle where there is one (over any streak).
  const wallSegs = (lo, hi, at, flat) => {
    const segs = weather(lo, hi, at, flat, wallTone);
    if (!band || level > 0) return segs;
    const out = [];
    const [b0, b1] = [h * 0.42, h * 0.58];
    for (const [s0, s1, c] of segs) {
      if (s1 <= b0 || s0 >= b1) out.push([s0, s1, c]);
      else {
        if (s0 < b0) out.push([s0, b0, c]);
        out.push([Math.max(s0, b0), Math.min(s1, b1), bandTone]);
        if (s1 > b1) out.push([b1, s1, c]);
      }
    }
    return out;
  };
  // The long walls: corrugated (a flat strip out, a slope in, a flat strip in, a slope out) between the rails; an
  // office's openings leave their strips out between the sill and the head.
  for (const sv of [-1, 1]) {
    const out = sv * tb - sv * 0.004;
    const inn = out - sv * deep;
    const part = (ua, va, ub, vb, normal, flat) => {
      const hole = holeAt(sv, (ua + ub) / 2);
      const pieces = hole ? [[y0, Math.max(y0, hole.y0)], [Math.min(y1, hole.y1), y1]].filter(([a, b]) => b > a + 1e-4) : [[y0, y1]];
      for (const [a, b] of pieces) strip(ua, va, ub, vb, a === y0 ? wallSegs(a, b, (ua + ub) / 2 + (sv > 0 ? 100 : 0), flat) : [[a, b, wallTone]], normal);
    };
    for (let i = 0; i < folds; i++) {
      const u = -lb + post + step * i;
      if (!deep) {
        part(u, out, u + step, out, D(0, 0, sv), true);
        continue;
      }
      const a = step * 0.3;
      const s = step * 0.2;
      part(u, out, u + a, out, D(0, 0, sv), true);
      part(u + a, out, u + a + s, inn, D(0.5, 0, sv), false);
      part(u + a + s, inn, u + 2 * a + s, inn, D(0, 0, sv), true);
      part(u + 2 * a + s, inn, u + step, out, D(-0.5, 0, sv), false);
    }
  }
  // The closed end (−u): corrugated the same way across the width (flat from the first lighter level on); an office's
  // +u end too (its doors are at −u: the end you see from the step is plain).
  const endFolds = level === 0 ? Math.max(3, Math.round((Tb - post * 2) / g.pitch)) : 1;
  const es = (Tb - post * 2) / endFolds;
  const corrugatedEnd = (su) => {
    const out = su * (lb - 0.004);
    const inn = out - su * deep;
    const q = (va, ua, vb, ub, normal, flat) => strip(ua, va, ub, vb, wallSegs(y0, y1, (va + vb) / 2 + 200 + su * 50, flat), normal);
    for (let i = 0; i < endFolds; i++) {
      const v = -tb + post + es * i;
      if (!deep) {
        q(v, out, v + es, out, D(su, 0, 0), true);
        continue;
      }
      const a = es * 0.3;
      const s = es * 0.2;
      q(v, out, v + a, out, D(su, 0, 0), true);
      q(v + a, out, v + a + s, inn, D(su, 0, 0.5), false);
      q(v + a + s, inn, v + 2 * a + s, inn, D(su, 0, 0), true);
      q(v + 2 * a + s, inn, v + es, out, D(su, 0, -0.5), false);
    }
  };
  corrugatedEnd(office ? 1 : -1);
  const steel = tone(hex(look.steel ?? '#8b8d8f'));
  const half = tb - post;
  const doorPaint = tone(hex(look.doorPaint ?? look.paint), 0.96);
  const dark = scale3(paint, 0.25);
  const light = (paint[0] + paint[1] + paint[2]) / 3 > 0.35;
  const markTone = hex(look.marks ?? (light ? '#26282a' : '#e6e4dc'));
  // One door leaf, built shut in its own frame: across from its hinge edge (a = 0) to its meeting edge (a = 1), up
  // y, out from its face (o = 0 on the face). `at(a, y, o)` places a point; `side` −1 or 1, the leaf's hinge side.
  const doorLeaf = (at, nrm, side, width) => {
    const quadL = (a0, ya, a1, yb, o, c) => quadN(m, at(a0, ya, o), at(a1, ya, o), at(a1, yb, o), at(a0, yb, o), nrm(), c);
    const boxL = (a0, ya, o0, a1, yb, o1, c) => {
      // A small box on the leaf: its front, top, bottom and two sides (the back lies on the leaf).
      quadL(a0, ya, a1, yb, o1, c);
      quadN(m, at(a0, yb, o0), at(a1, yb, o0), at(a1, yb, o1), at(a0, yb, o1), [0, 1, 0], c);
      quadN(m, at(a0, ya, o0), at(a1, ya, o0), at(a1, ya, o1), at(a0, ya, o1), [0, -1, 0], c);
      for (const aa of [a0, a1]) {
        const p0 = at(aa, ya, o0);
        const p1 = at(aa, ya, o1);
        const p2 = at(aa, yb, o1);
        const p3 = at(aa, yb, o0);
        const mid = at((a0 + a1) / 2, ya, o0);
        quadN(m, p0, p1, p2, p3, [p0[0] - mid[0], 0, p0[2] - mid[2]], c);
      }
    };
    const ya = y0;
    const yb = y1;
    // The leaf: its face in vertical panels (shallow corrugation), rust up from the bottom.
    const panels = level === 0 ? 4 : 1;
    for (let k = 0; k < panels; k++) {
      const a0 = k / panels;
      const a1 = (k + 1) / panels;
      const recess = level === 0 ? 0.012 : 0;
      const edge = level === 0 ? 0.035 / width : 0;
      const segs = weather(ya, yb, 300 + side * 20 + (a0 + a1) * width * 0.5, true, doorPaint);
      for (const [s0, s1, c] of segs) {
        quadL(a0, s0, a0 + edge, s1, 0, c);
        quadL(a0 + edge, s0, a1 - edge, s1, -recess, c);
        quadL(a1 - edge, s0, a1, s1, 0, c);
      }
      if (recess) {
        // The panel's sides, stepping in.
        for (const [aa, s] of [[a0 + edge, 1], [a1 - edge, -1]]) {
          const p = at(aa, ya, 0);
          const q = at(aa + s * 0.01, ya, 0);
          quadN(m, p, at(aa, yb, 0), at(aa, yb, -recess), at(aa, ya, -recess), [q[0] - p[0], 0, q[2] - p[2]], doorPaint);
        }
      }
    }
    if (level > 0) return;
    // The header and sill across the leaf's top and bottom, its rubber seal down the meeting edge.
    // (Less proud than the bars, which cross them; the seal between them, not beside them.)
    boxL(0, yb - 0.06, 0, 1, yb, 0.012, doorPaint);
    boxL(0, ya, 0, 1, ya + 0.06, 0.012, doorPaint);
    boxL(0.985, ya + 0.06, 0, 1, yb - 0.06, 0.008, dark);
    // Locking bars with their cams top and bottom and handles across at hand height.
    const bars = Math.max(1, g.bars ?? 2);
    for (let k = 0; k < bars; k++) {
      const a = 1 - (k + 0.6) / (bars + 0.4);
      const bw = 0.018 / width;
      boxL(a - bw, ya + 0.02, 0, a + bw, yb - 0.02, 0.018, steel);
      boxL(Math.min(a, a - 0.22 / width), h * 0.42, 0.018, Math.max(a, a - 0.22 / width), h * 0.42 + 0.03, 0.03, steel);
      for (const yy of [ya + 0.07, yb - 0.12]) boxL(a - 0.04 / width, yy, 0, a + 0.04 / width, yy + 0.05, 0.026, steel);
    }
    // Hinges down the hinge edge.
    for (let k = 0; k < 4; k++) {
      const yy = ya + ((yb - ya) * (k + 0.5)) / 4;
      boxL(0, yy - 0.04, 0, 0.05 / width, yy + 0.04, 0.016, steel);
    }
    return { boxL, quadL };
  };
  // The door end (+u, or −u for an office): two leaves, shut, or standing open.
  const du = office ? -1 : 1;
  {
    // (Set back so the bars and handles, 3 cm proud, stay inside the bounds.)
    const face = du * (lb - 0.032);
    const legs = [];
    for (const side of [-1, 1]) {
      const hingeV = side * half;
      if (!open) {
        // Shut: the leaf runs from its hinge (outer edge) to the middle, its face out along +u (−u for an office).
        const at = (a, y, o) => P(face + du * o, y, hingeV * (1 - a));
        legs.push(doorLeaf(at, () => D(du, 0, 0), side, half));
      } else {
        // Open: turned about the hinge at the corner post's outer edge, out past the end.
        const hv = side * tb;
        const ang = open;
        const dirU = Math.sin(ang);
        const dirV = -side * Math.cos(ang);
        const nU = Math.cos(ang);
        const nV = side * Math.sin(ang);
        // (The face is the leaf's outer side when shut: +u turned with it. A thickness behind it, its inside.)
        const at = (a, y, o) => P(lb + dirU * leaf * a + nU * (o + LEAF_T), y, hv + dirV * leaf * a + nV * (o + LEAF_T));
        legs.push(doorLeaf(at, () => D(nU, 0, nV), side, leaf));
        // Its inside face and edges (seen once it stands open), in the inside's darker paint.
        const inside = tone(mix3(scale3(paint, 0.7), rust, rusty * 0.5));
        const ai = (a, y) => P(lb + dirU * leaf * a, y, hv + dirV * leaf * a);
        quadN(m, ai(0, y0), ai(1, y0), ai(1, y1), ai(0, y1), D(-nU, 0, -nV), inside);
        const ao = (a, y) => at(a, y, 0);
        quadN(m, ai(1, y0), ao(1, y0), ao(1, y1), ai(1, y1), D(dirU, 0, dirV), inside);
        quadN(m, ai(0, y1), ao(0, y1), ao(1, y1), ai(1, y1), [0, 1, 0], inside);
        quadN(m, ai(0, y0), ao(0, y0), ao(1, y0), ai(1, y0), [0, -1, 0], inside);
        if (level === 0) {
          // The leaf collides as three boxes along it, each its third's bounds (a turned box's own extents, unturned,
          // would reach past the footprint).
          for (let k = 0; k < 3; k++) {
            const pts = [k / 3, (k + 1) / 3].flatMap((a) => [0, LEAF_T].map((o) => P(lb + dirU * leaf * a + nU * o, 0, hv + dirV * leaf * a + nV * o)));
            const xs = pts.map((p) => p[0]);
            const zs = pts.map((p) => p[2]);
            (m.leafBoxes ??= []).push([Math.min(...xs), 0, Math.min(...zs), Math.max(...xs), y1, Math.max(...zs)]);
          }
        }
      }
    }
    if (!open) bx(face, y0 + 0.06, -0.008, face + du * 0.004, y1 - 0.06, 0.008, dark);
    if (level === 0 && !open) {
      // Stencilled marks: the owner's code and number in blocks of strokes near the top of the right leaf, the data
      // plate low on the left.
      const right = legs[1];
      if (right) {
        let a = 0.25;
        for (let k = 0; k < 10; k++) {
          const wdt = (k === 4 ? 0.06 : 0.035 + 0.02 * r.next()) / half;
          if (k !== 4) right.quadL(a, h * 0.78, a + wdt * 0.75, h * 0.78 + 0.11, 0.0015, markTone);
          a += wdt;
        }
        right.quadL(0.25, h * 0.73, 0.25 + 0.42 / half, h * 0.73 + 0.06, 0.0015, markTone);
      }
      const left = legs[0];
      if (left) left.boxL(0.18, h * 0.3, 0, 0.18 + 0.3 / half, h * 0.3 + 0.2, 0.006, tone(hex('#9a9c98')));
    }
  }
  // The roof: a sheet just under the top rails' tops, with shallow ribs across it.
  const roofY = h - 0.012;
  const roofTone = tone(scale3(paint, 0.9));
  quadN(m, P(-lb + post * 0.8, roofY, -tb + post * 0.8), P(lb - post * 0.8, roofY, -tb + post * 0.8), P(lb - post * 0.8, roofY, tb - post * 0.8), P(-lb + post * 0.8, roofY, tb - post * 0.8), D(0, 1, 0), roofTone);
  if (level === 0) {
    const ribs = Math.max(3, Math.round(span / (g.pitch * 3)));
    for (let i = 0; i < ribs; i++) {
      const u = -lb + post + (span * (i + 0.5)) / ribs;
      bx(u - 0.03, roofY, -tb + post * 0.8, u + 0.03, h, tb - post * 0.8, roofTone, ['ny']);
    }
  }
  const FLOOR = 0.14;
  if (!hollow) {
    quadN(m, P(-lb, 0, -tb), P(lb, 0, -tb), P(lb, 0, tb), P(-lb, 0, tb), D(0, -1, 0), scale3(paint, 0.3));
    // (As one box of its own unless `boxes: false`: the Kenney container it plays collided as finer boxes, the Meshy ones
    // as their bounds.)
    if (g.boxes !== false) m.boxes = [[-w / 2, 0, -d / 2, w / 2, h, d / 2]];
    return m;
  }
  // Hollow: the inside of the walls and roof, flat, and a floor of planks (an office's of boards, lighter).
  const wallIn = tb - deep - 0.012;
  const inside = office ? (p) => scale3(hex(look.inside ?? '#b9b3a6'), GAIN * 0.8 * groundShade(p[1] - FLOOR, 0.4, 0.8)) : tone(mix3(scale3(paint, 0.62), rust, rusty * 0.6));
  const inU0 = -lb + post;
  const inU1 = open ? lb : lb - post;
  const ceil = h - rail * 0.6;
  for (const sv of [-1, 1]) {
    const v = sv * wallIn;
    // Cut round an office's openings, whole corrugations at a time (as the outside is).
    const cuts = [inU0, ...holes.filter(() => sv > 0).flatMap((o) => [o.u0, o.u1]), inU1].sort((a, b) => a - b);
    for (let k = 0; k + 1 < cuts.length; k++) {
      const a = cuts[k];
      const b = cuts[k + 1];
      const hole = holeAt(sv, (a + b) / 2);
      const pieces = hole ? [[FLOOR, Math.max(FLOOR, hole.y0)], [Math.min(ceil, hole.y1), ceil]].filter(([p, q]) => q > p + 1e-4) : [[FLOOR, ceil]];
      for (const [p, q] of pieces) quadN(m, P(a, p, v), P(b, p, v), P(b, q, v), P(a, q, v), D(0, 0, -sv), inside);
    }
  }
  for (const su of office ? [-1, 1] : [-1]) {
    const u = su * (lb - deep - 0.012);
    quadN(m, P(u, FLOOR, -wallIn), P(u, FLOOR, wallIn), P(u, ceil, wallIn), P(u, ceil, -wallIn), D(-su, 0, 0), inside);
  }
  quadN(m, P(inU0, ceil, -wallIn), P(inU1, ceil, -wallIn), P(inU1, ceil, wallIn), P(inU0, ceil, wallIn), D(0, -1, 0), office ? inside : scale3(paint, 0.35));
  // Floor boards along the box, a crisp line between each.
  const boards = level === 0 ? Math.max(4, Math.round((wallIn * 2) / 0.16)) : 1;
  const wood = hex(office ? '#6a5a48' : '#5c4632');
  for (let k = 0; k < boards; k++) {
    const v0 = -wallIn + (wallIn * 2 * k) / boards;
    const v1 = -wallIn + (wallIn * 2 * (k + 1)) / boards;
    const c = scale3(wood, GAIN * (0.82 + 0.25 * r.next()) * (1 - grime * 0.3));
    quadN(m, P(inU0, FLOOR, v0 + 0.004), P(inU1, FLOOR, v0 + 0.004), P(inU1, FLOOR, v1 - 0.004), P(inU0, FLOOR, v1 - 0.004), D(0, 1, 0), c);
    if (level === 0) quadN(m, P(inU0, FLOOR - 0.004, v1 - 0.004), P(inU1, FLOOR - 0.004, v1 - 0.004), P(inU1, FLOOR - 0.004, v1 + 0.004), P(inU0, FLOOR - 0.004, v1 + 0.004), D(0, 1, 0), scale3(c, 0.35));
  }
  quadN(m, P(-lb, 0, -tb), P(lb, 0, -tb), P(lb, 0, tb), P(-lb, 0, tb), D(0, -1, 0), scale3(paint, 0.3));
  // An office's openings: jambs, sills and heads through the wall; bars and a hood over each window; the step.
  if (office) {
    const vOut = tb;
    const jamb = tone(scale3(frame, 0.75));
    for (const o of holes) {
      const top = Math.min(o.y1, y1);
      const bot = o.door ? FLOOR : o.y0;
      // (Standing 4 mm into the room off the inside wall, so their backs and its face never share a plane.)
      const jIn = wallIn - 0.004;
      bx(o.u0 - 0.03, bot, jIn, o.u0, top, vOut + 0.01, jamb);
      bx(o.u1, bot, jIn, o.u1 + 0.03, top, vOut + 0.01, jamb);
      bx(o.u0 - 0.03, top, jIn, o.u1 + 0.03, top + 0.04, vOut + 0.01, jamb);
      if (!o.door) {
        bx(o.u0, bot - 0.03, jIn, o.u1, bot, vOut + 0.03, jamb);
        if (level === 0) {
          // Bars, and a hood shading the window.
          const nb = Math.max(2, Math.round((o.u1 - o.u0) / 0.14));
          for (let k = 1; k < nb; k++) {
            const u = o.u0 + ((o.u1 - o.u0) * k) / nb;
            bx(u - 0.01, bot, vOut - 0.03, u + 0.01, top, vOut - 0.01, steel);
          }
          bx(o.u0, bot + (top - bot) * 0.5 - 0.01, vOut - 0.028, o.u1, bot + (top - bot) * 0.5 + 0.01, vOut - 0.012, steel);
          bx(o.u0 - 0.08, top + 0.04, vOut, o.u1 + 0.08, top + 0.07, vOut + 0.28, jamb);
        }
      } else {
        // The doorway's threshold, level with the floor.
        bx(o.u0, 0, wallIn, o.u1, FLOOR, vOut - 0.005, jamb, ['ny']);
      }
    }
    const door = holes.find((o) => o.door);
    if (door) {
      // The step: a steel landing out to the footprint's edge, a tread plate on top.
      const sh = g.step ?? 0.2;
      const su0 = door.u0 - 0.2;
      const su1 = door.u1 + 0.2;
      const sTone = tone(hex('#6d6f70'));
      bx(su0, 0, vOut, su1, sh, T / 2 - vc, sTone, ['ny']);
      if (level === 0) for (let k = 1; k < 7; k++) {
        const v = vOut + ((T / 2 - vc - vOut) * k) / 7;
        bx(su0 + 0.04, sh, v - 0.006, su1 - 0.04, sh + 0.006, v + 0.006, scale3(sTone(P(0, sh, v)), 0.8));
      }
    }
  }
  // Collision: the floor, the long walls (an office's round its openings), the ends, the roof; the leaves; the step.
  if (level === 0) {
    const WT = 0.1;
    const B = (u0, ya, v0, u1, yb, v1) => {
      const p = P(Math.min(u0, u1), ya, Math.min(v0, v1));
      const q = P(Math.max(u0, u1), yb, Math.max(v0, v1));
      return [Math.min(p[0], q[0]), ya, Math.min(p[2], q[2]), Math.max(p[0], q[0]), yb, Math.max(p[2], q[2])];
    };
    const boxes = [B(-lb, 0, -tb, lb, FLOOR, tb), B(-lb, h - 0.1, -tb, lb, h, tb), B(-lb, FLOOR, -tb, lb, h - 0.1, -tb + WT), B(-lb, FLOOR, -tb, -lb + WT, h - 0.1, tb)];
    if (office) {
      boxes.push(B(lb - WT, FLOOR, -tb, lb, h - 0.1, tb));
      const cuts = [-lb, ...holes.flatMap((o) => [o.u0, o.u1]).sort((a, b) => a - b), lb];
      for (let k = 0; k + 1 < cuts.length; k++) {
        const hole = holeAt(1, (cuts[k] + cuts[k + 1]) / 2);
        if (!hole) boxes.push(B(cuts[k], FLOOR, tb - WT, cuts[k + 1], h - 0.1, tb));
        else {
          if (!hole.door) boxes.push(B(cuts[k], FLOOR, tb - WT, cuts[k + 1], hole.y0, tb));
          boxes.push(B(cuts[k], Math.min(hole.y1, h - 0.1), tb - WT, cuts[k + 1], h - 0.1, tb));
        }
      }
      const door = holes.find((o) => o.door);
      if (door) boxes.push(B(door.u0 - 0.2, 0, tb, door.u1 + 0.2, g.step ?? 0.2, T / 2 - vc));
    } else boxes.push(B(-lb, FLOOR, tb - WT, lb, h - 0.1, tb));
    m.boxes = [...boxes, ...(m.leafBoxes ?? [])];
    delete m.leafBoxes;
  }
  return m;
}
