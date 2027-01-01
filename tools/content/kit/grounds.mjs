// Grounds pieces (St. Jasper's step 4; docs/map-briefs/st_johns, PLAN_2026-11-12.md §3.2 C and §3.5): the entrance's
// fieldstone cairn and its kerbed island bed, fieldstone gate piers (one with a caged globe lamp) and low fieldstone
// walls, a row of parking bays before such a wall, a black lamp post with a banner, a dark marker stone, a stone bench. All generated here from seeds: our own
// shapes and colours, nothing downloaded, nothing drawn from a photograph; banners and the marker carry no school mark.
//
// Fieldstone (`fieldFace`): rows of rounded stones of mixed colour laid on a face, each a stone face standing a few
// centimetres proud of a dark mortar ground and bevelled back to it at the nearest level; lighter levels lay the
// stones flat on the ground (no bevels), the farthest only the face's ground in the stones' mean colour.
//
// Every piece stands on y = 0 centred on its footprint, its front +z. Collision: the walls, piers, marker and bench
// as their box; the cairn, the lamp pier, the lamp post and the island bed as boxes written here (stepped or the solid
// part only). Nothing glows or blinks: the globe and the lantern are paint (a light entity beside them lights them).

import { rng } from '../env/rng.mjs';
import { detailCoords } from './glb.mjs';
import { Mesh, bar, bare, box, cyl, groundShade, hex, lathe, mix3, ovalDisc, ovalShell, quadN, scale3, standIn, triN, wirePanel } from './geom.mjs';
import { turned } from './train.mjs';
import { fill, tube } from './vessel.mjs';
import { bronzePlate } from './plaques.mjs';
import { pane, shining } from './lamps.mjs';
import { roundTierBoxes, roundTiers } from './tiers.mjs';

const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const lerp = (p, q, t) => p + (q - p) * t;

/** A stone colour from the look's palette, jittered. */
function stoneTone(r, look) {
  const pal = (look.stones ?? ['#8d877c']).map(hex);
  const c = pal[r.int(0, pal.length - 1)];
  return scale3(c, 1 + r.range(-1, 1) * (look.jitter ?? 0.1));
}

/** The joints' share of the stones' mean colour on the middle model (JOINTS-FLICKER, docs/verify/2026-12-31-joints-flicker). */
export const FAR_JOINT = 0.42;

/**
 * The colour between the stones. On the middle model the joints are thinner than a pixel, and near black they flickered as
 * one walked past: a shade darker than the stones there, unless the mortar is lighter than that anyway.
 */
export function jointTone(look, level) {
  const mortar = hex(look.mortar ?? '#4a4640');
  if (level !== 1) return mortar;
  const stones = (look.stones ?? ['#8d877c']).map(hex);
  const joint = [0, 1, 2].map((k) => (stones.reduce((s, c) => s + c[k], 0) / stones.length) * FAR_JOINT);
  return joint[0] + joint[1] + joint[2] > mortar[0] + mortar[1] + mortar[2] ? joint : mortar;
}

/**
 * Fieldstone laid on a face. The face is a trapezoid: `at(s, t)` gives its point at s ∈ [−1, 1] across and t ∈ [0, 1]
 * up; `n` is its outward normal. Rows `row` m high ([min, max]), stones `wide` m ([min, max]); `H` the face's height,
 * `W(t)` its width at t. `skip(s, t)`: leave a stone out (a niche). Level 0: proud stones with bevels; 1: flat stones;
 * 2: the ground only.
 */
function fieldFace(m, r, look, { at, n, H, W, row = [0.26, 0.4], wide = [0.3, 0.6], proud = 0.04, level, skip, behind }) {
  const mortar = jointTone(look, level);
  const a = at(-1, 0);
  const b = at(1, 0);
  const c = at(1, 1);
  const d = at(-1, 1);
  if (level >= 2) {
    quadN(m, a, b, c, d, n, mix3(stoneTone(r, look), mortar, 0.2));
    return;
  }
  quadN(m, a, b, c, d, n, mortar);
  const gap = 0.018;
  let t0 = 0;
  while (t0 < 0.999) {
    const h = Math.min(1 - t0, r.range(row[0], row[1]) / H);
    const t1 = 1 - t0 - h < (row[0] * 0.6) / H ? 1 : t0 + h;
    const tm = (t0 + t1) / 2;
    const w = W(tm);
    let s0 = -1;
    let first = true;
    while (s0 < 0.999) {
      const sw = (2 * r.range(first ? wide[0] * 0.5 : wide[0], wide[1])) / w;
      first = false;
      const s1 = 1 - s0 - sw < (wide[0] * 1.2) / w ? 1 : s0 + sw;
      const sm = (s0 + s1) / 2;
      if (!skip?.(sm, tm)) {
        const gs = (2 * gap) / w;
        const gt = gap / H;
        const [sa, sb, ta, tb] = [s0 + gs, s1 - gs, t0 + gt, t1 - gt];
        // (A stone behind a plaque draws its tone from a stream of its own: the others stay as they were without it.)
        const q = behind?.at(sm, tm) ? behind.r : r;
        const col = stoneTone(q, look);
        if (level === 0) {
          // A pillow: the stone's foot on the ground, its face smaller and proud, the sides sloping between (shared
          // corners, so it shades round).
          const lift = proud * q.range(0.65, 1);
          const bs = Math.min(0.35 * (sb - sa), (0.07 * 2) / w);
          const bt = Math.min(0.35 * (tb - ta), 0.07 / H);
          const foot = [[sa, ta], [sb, ta], [sb, tb], [sa, tb]].map(([u, t]) => at(u, t));
          const face = [[sa + bs, ta + bt], [sb - bs, ta + bt], [sb - bs, tb - bt], [sa + bs, tb - bt]].map(([u, t]) => add3(at(u, t), mul3(n, lift)));
          const mid = mul3(add3(add3(face[0], face[1]), add3(face[2], face[3])), 0.25);
          const vn = (p, k) => {
            const d = [p[0] - mid[0], p[1] - mid[1], p[2] - mid[2]];
            const q = add3(mul3(n, k), d);
            const L = Math.hypot(...q) || 1;
            return q.map((v) => v / L);
          };
          const ids = [...foot.map((p) => m.vertex(p, vn(p, 0.25), [0, 0], scale3(col, 0.7))), ...face.map((p) => m.vertex(p, vn(p, 1.6), [0, 0], col))];
          const front = (i, j, k) => {
            // Wind each triangle to face out of the face.
            const [A, B, C] = [i, j, k].map((x) => [m.P[x * 3], m.P[x * 3 + 1], m.P[x * 3 + 2]]);
            const c = [(B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]), (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]), (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])];
            if (c[0] * n[0] + c[1] * n[1] + c[2] * n[2] < 0) m.tri(i, k, j);
            else m.tri(i, j, k);
          };
          front(ids[4], ids[5], ids[6]);
          front(ids[4], ids[6], ids[7]);
          for (let k = 0; k < 4; k++) {
            const k2 = (k + 1) % 4;
            front(ids[k], ids[k2], ids[4 + k2]);
            front(ids[k], ids[4 + k2], ids[4 + k]);
          }
        } else {
          const P = (u, t) => add3(at(u, t), mul3(n, 0.004));
          quadN(m, P(sa, ta), P(sb, ta), P(sb, tb), P(sa, tb), n, col);
        }
      }
      s0 = s1;
    }
    t0 = t1;
  }
}

/** The four faces of a square shaft, half width `hw(y)`, from y0 to y1, round its axis; `skip` for the +z face. */
function fieldShaft(m, r, look, y0, y1, hw0, hw1, level, opts = {}) {
  const H = y1 - y0;
  const hw = (t) => lerp(hw0, hw1, t);
  const faces = [
    [(s, t) => [s * hw(t), y0 + t * H, hw(t)], [0, (hw0 - hw1) / H, 1]],
    [(s, t) => [-s * hw(t), y0 + t * H, -hw(t)], [0, (hw0 - hw1) / H, -1]],
    [(s, t) => [hw(t), y0 + t * H, -s * hw(t)], [1, (hw0 - hw1) / H, 0]],
    [(s, t) => [-hw(t), y0 + t * H, s * hw(t)], [-1, (hw0 - hw1) / H, 0]],
  ];
  faces.forEach(([at, nn], i) => {
    const L = Math.hypot(...nn);
    fieldFace(m, r, look, { at, n: nn.map((v) => v / L), H, W: (t) => 2 * hw(t), level, skip: i === 0 ? opts.skipFront : undefined, behind: i === 0 ? opts.behind : undefined, ...(opts.face ?? {}) });
  });
}

// ---------------------------------------------------------------- the cairn

/**
 * The entrance's fieldstone cairn: a dressed plinth, a shaft of rounded field stones tapering from `foot` to `head`
 * (m across) up to `shaft` m, a pointed-arched niche with dressed edges near the top of the +z face, a dressed cap.
 * Settings `g`: `plinth` (height), `foot`, `head`, `shaft` (the shaft's top), `niche` ([width, sill, crown]).
 * `look`: `stones` (hex list), `mortar`, `dressed` (the plinth, cap and niche edges), `niche` (the recess), `jitter`.
 * Collides as the plinth and three steps up the shaft.
 */
export function cairnMesh(seed, size, g, look, level) {
  if (g.form === 'arch') return archCairnMesh(seed, size, g, look, level);
  const [w, h] = size;
  const r = rng(seed);
  const m = new Mesh();
  const dressed = hex(look.dressed ?? '#b9b2a2');
  const P = g.plinth;
  const top = g.shaft;
  const hw0 = g.foot / 2;
  const hw1 = g.head / 2;
  const hw = (y) => lerp(hw0, hw1, (y - P) / (top - P));
  if (level === 0) {
    const steps = [0, 1, 2, 3, 4, 5, 6].map((k) => lerp(P, top, k / 6));
    m.boxes = [[-w / 2, 0, -w / 2, w / 2, P, w / 2], ...[0, 1, 2, 3, 4, 5].map((k) => {
      // (The stones stand out of the shaft's slope a little: the step holds them at its foot. The plinth under it is wider still.)
      const e = Math.min(w / 2, hw(steps[k]) + 0.05);
      return [-e, steps[k], -e, e, steps[k + 1], e];
    })];
  }
  // The plinth: two dressed courses, the upper set back.
  box(m, [-w / 2, 0, -w / 2], [w / 2, P * 0.55, w / 2], scale3(dressed, 0.92), ['ny']);
  box(m, [-w / 2 + 0.08, P * 0.55, -w / 2 + 0.08], [w / 2 - 0.08, P, w / 2 - 0.08], dressed, ['ny']);
  // The niche on the +z face, in face coordinates: s ∈ [−nw, nw] of the half width there, t up the shaft.
  const [nw, sill, crown] = g.niche;
  const H = top - P;
  const tS = (sill - P) / H;
  const tC = (crown - P) / H;
  const inNiche = (s, t) => {
    const half = nw / 2 + 0.2;
    return t > tS - 0.25 / H && t < tC + 0.2 / H && Math.abs(s * hw(P + t * H)) < half;
  };
  fieldShaft(m, r, look, P, top, hw0, hw1, level, { skipFront: inNiche, face: { row: [0.3, 0.46], wide: [0.4, 0.72] } });
  if (level < 2) {
    // The niche: a dark recess under a pointed arch, its outline dressed stone.
    const slope = (hw0 - hw1) / H;
    const face = (x, y, inset) => [x, y, hw(y) - inset];
    const spring = lerp(sill, crown, 0.55);
    // A pointed arch: two arcs, each centred on the springing line on the far side of the middle, meeting at the crown.
    const half = nw / 2;
    const Hc = crown - spring;
    const R = (Hc * Hc + half * half) / (2 * half);
    const c = R - half;
    const N = level === 0 ? 5 : 2;
    const a1 = Math.acos(Math.min(1, c / R));
    const arc = [];
    for (let k = 0; k <= N; k++) {
      const ang = (a1 * k) / N;
      arc.push([-c + Math.cos(ang) * R, spring + Math.sin(ang) * R]);
    }
    // Round the outline: the sill, up the right side, over the crown, down the left (the right arc mirrored).
    const ring = [[-half, sill], [half, sill], ...arc, ...arc.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
    const fn = [0, slope, 1];
    const L = Math.hypot(...fn);
    const nrm = fn.map((v) => v / L);
    const recess = scale3(hex(look.niche ?? '#2c2925'), 1);
    const depth = 0.22;
    const cxy = [0, lerp(sill, crown, 0.45)];
    const back = (p) => face(p[0] * 0.92, p[1], depth);
    for (let k = 0; k < ring.length; k++) {
      const p = ring[k];
      const q = ring[(k + 1) % ring.length];
      triN(m, back(cxy), back(p), back(q), nrm, recess);
      // The reveal: from the face into the recess.
      const out = [-(p[0] + q[0]) / 2, -((p[1] + q[1]) / 2 - cxy[1]), 0];
      quadN(m, face(p[0], p[1], -0.01), face(q[0], q[1], -0.01), back(q), back(p), out, scale3(dressed, 0.6));
      // The dressed surround: a band round the outline, proud of the stones.
      const grow = (v, k2) => [cxy[0] + (v[0] - cxy[0]) * k2, cxy[1] + (v[1] - cxy[1]) * k2];
      const po = grow(p, 1.28);
      const qo = grow(q, 1.28);
      quadN(m, face(p[0], p[1], -0.045), face(q[0], q[1], -0.045), face(qo[0], qo[1], -0.045), face(po[0], po[1], -0.045), nrm, dressed);
    }
  }
  // The cap: a dressed slab and a low pyramid to the top.
  const ct = top + 0.12;
  box(m, [-hw1 - 0.06, top, -hw1 - 0.06], [hw1 + 0.06, ct, hw1 + 0.06], dressed, ['ny']);
  const apex = [0, h, 0];
  const e = hw1 + 0.02;
  const cs = [[-e, ct, e], [e, ct, e], [e, ct, -e], [-e, ct, -e]];
  for (let k = 0; k < 4; k++) triN(m, apex, cs[k], cs[(k + 1) % 4], [cs[k][0] + cs[(k + 1) % 4][0], 0.5, cs[k][2] + cs[(k + 1) % 4][2]], scale3(dressed, 0.95));
  return m;
}

/**
 * The cairn's `arch` form (St. Jasper's, the owner's photos 3 to 5 of the entrance cairn): the dressed plinth, a shaft
 * of rounded field stones tapering from `foot` to `head` up to `shaft`, and over it an open pointed arch of dressed
 * blocks (`blocks`: hex list, reddish and grey) as deep as the shaft's head, open through front to back, a small iron
 * bowl with a painted flame standing in it; a bronze plate on a dark slab low on the +z face (`plaque`: [w, h, y]). Settings as the
 * cairn's, and `ring` (the arch's thickness), `spring` (the springing's height over the shaft). Collides as the plinth,
 * steps up the shaft, the arch in steps round its opening and the bowl.
 */
function archCairnMesh(seed, size, g, look, level) {
  const [w, h] = size;
  const r = rng(seed);
  const m = new Mesh();
  const dressed = hex(look.dressed ?? '#b9b2a2');
  const P = g.plinth;
  const top = g.shaft;
  const hw0 = g.foot / 2;
  const hw1 = g.head / 2;
  const hw = (y) => lerp(hw0, hw1, (y - P) / (top - P));
  const t = g.ring ?? 0.34;
  const spring = top + (g.spring ?? 0.5);
  if (level === 0) {
    const steps = [0, 1, 2, 3, 4, 5, 6].map((k) => lerp(P, top, k / 6));
    m.boxes = [[-w / 2, 0, -w / 2, w / 2, P, w / 2], ...[0, 1, 2, 3, 4, 5].map((k) => {
      // (The stones stand out of the shaft's slope a little: the step holds them at its foot. The plinth under it is wider still.)
      const e = Math.min(w / 2, hw(steps[k]) + 0.05);
      return [-e, steps[k], -e, e, steps[k + 1], e];
    }), [-hw1 - 0.04, top - 0.08, -hw1 - 0.04, hw1 + 0.04, top + 0.04, hw1 + 0.04]];
    // The arch over it: its legs, then its two sides in steps up to the crown, open between them; the iron bowl in the opening.
    const side = (half, y) => {
      const Hc = h - spring - (half === hw1 ? 0 : t * 1.15);
      const R = (Hc * Hc + half * half) / (2 * half);
      return y >= spring + Hc ? 0 : Math.max(0, half - R + Math.sqrt(R * R - (y - spring) ** 2));
    };
    const rows = [top + 0.04, ...[0, 1, 2, 3, 4, 5, 6].map((k) => lerp(spring, h, k / 6))];
    for (let k = 0; k + 1 < rows.length; k++) {
      const [y0, y1] = [rows[k], rows[k + 1]];
      const out = k ? side(hw1, y0) : hw1;
      const within = k ? side(hw1 - t, y1) : hw1 - t;
      if (within > 0) m.boxes.push([-out, y0, -hw1 - 0.004, -within, y1, hw1 + 0.004], [within, y0, -hw1 - 0.004, out, y1, hw1 + 0.004]);
      else m.boxes.push([-out, y0, -hw1 - 0.004, out, y1, hw1 + 0.004]);
    }
    m.boxes.push([-0.24, top + 0.04, -0.24, 0.24, top + 0.52, 0.24]);
  }
  box(m, [-w / 2, 0, -w / 2], [w / 2, P * 0.55, w / 2], scale3(dressed, 0.92), ['ny']);
  box(m, [-w / 2 + 0.08, P * 0.55, -w / 2 + 0.08], [w / 2 - 0.08, P, w / 2 - 0.08], dressed, ['ny']);
  const [pw, ph, py] = g.plaque ?? [0.5, 0.6, 1.3];
  const H = top - P;
  fieldShaft(m, r, look, P, top, hw0, hw1, level, { behind: { at: (sx, tt) => Math.abs(sx * hw(P + tt * H)) < pw / 2 + 0.06 && Math.abs(P + tt * H - py) < ph / 2 + 0.06, r: rng(seed + 77) }, face: { row: [0.3, 0.46], wide: [0.4, 0.72] } });
  // The plaque: a dark slab standing before the stones, a cast bronze plate with raised letters on it.
  const slope = (hw0 - hw1) / H;
  // (Upright on a shaft that leans in: far enough out for its foot to stand clear of the stones round it.)
  const zf = hw(py - ph / 2) + 0.05;
  if (level < 2) {
    box(m, [-pw / 2, py - ph / 2, zf - 0.2], [pw / 2, py + ph / 2, zf], hex(look.plaque ?? '#1f1e1c'), ['nz']);
    const y0 = py - ph / 2 + 0.02;
    bronzePlate(m, [-pw / 2 + 0.02, y0, pw / 2 - 0.02, py + ph / 2 - 0.02], zf, 0.016, [["ST. JASPER'S", 0.048, y0 + 0.455], ['MILITARY', 0.04, y0 + 0.38], ['ACADEMY', 0.04, y0 + 0.315], ['IN MEMORY', 0.056, y0 + 0.185], ['1921 - 1962', 0.044, y0 + 0.09]], hex(look.plate ?? '#5c4f2c'), level);
  }
  // A slab over the shaft's head, the arch's bed.
  if (level < 2) box(m, [-hw1 - 0.04, top - 0.08, -hw1 - 0.04], [hw1 + 0.04, top + 0.04, hw1 + 0.04], dressed, ['ny']);
  // The arch: outline points (outer, inner) round a pointed arch, x across, y up; extruded through z ∈ [−hw1, hw1].
  const blocks = (look.blocks ?? ['#8a5a48', '#9b948a', '#7d6a5e', '#a5998a']).map(hex);
  const pointed = (half, n) => {
    const Hc = h - spring - (half === hw1 ? 0 : t * 1.15);
    const R = (Hc * Hc + half * half) / (2 * half);
    const c = R - half;
    const a1 = Math.acos(Math.min(1, c / R));
    const right = [];
    for (let k = 0; k <= n; k++) {
      const ang = (a1 * k) / n;
      right.push([-c + Math.cos(ang) * R, spring + Math.sin(ang) * R]);
    }
    // From the right foot up over the crown and down to the left foot.
    return [[half, top + 0.04], ...right, ...right.slice(0, -1).reverse().map(([x, y]) => [-x, y]), [-half, top + 0.04]];
  };
  const n = level === 0 ? 5 : level === 1 ? 3 : 1;
  const outer = pointed(hw1, n);
  const inner = pointed(hw1 - t, n);
  const Z = hw1;
  for (let k = 0; k < outer.length - 1; k++) {
    const col = scale3(blocks[(k * 3 + seed) % blocks.length], 1 + r.range(-1, 1) * 0.05);
    const [o0, o1, i0, i1] = [outer[k], outer[k + 1], inner[k], inner[k + 1]];
    for (const z of [Z, -Z]) quadN(m, [o0[0], o0[1], z], [o1[0], o1[1], z], [i1[0], i1[1], z], [i0[0], i0[1], z], [0, 0, z], col);
    const mo = [(o0[0] + o1[0]) / 2, (o0[1] + o1[1]) / 2 - spring, 0];
    quadN(m, [o0[0], o0[1], -Z], [o1[0], o1[1], -Z], [o1[0], o1[1], Z], [o0[0], o0[1], Z], mo, scale3(col, 0.95));
    quadN(m, [i0[0], i0[1], -Z], [i1[0], i1[1], -Z], [i1[0], i1[1], Z], [i0[0], i0[1], Z], mo.map((v) => -v), scale3(col, 0.8));
    // A mortar joint between blocks on both faces (the nearest level).
    if (level === 0 && k > 0) for (const z of [Z + 0.003, -Z - 0.003]) quadN(m, [o0[0], o0[1], z], [o0[0] + (i0[0] - o0[0]) * 0.02, Math.min(h, o0[1] + 0.03), z], [i0[0], Math.min(h, i0[1] + 0.03), z], [i0[0], i0[1], z], [0, 0, z], hex(look.mortar ?? '#4c4740'));
  }
  // The legs' feet close the ring at the bed.
  // The bowl and its flame, standing in the opening (paint: nothing glows).
  if (level < 2) {
    const iron = hex(look.iron ?? '#262422');
    cyl(m, 1, 0, 0, top + 0.04, top + 0.34, 0.06, 6, iron, { caps: '01' });
    lathe(m, [[0.04, top + 0.34], [0.22, top + 0.4], [0.24, top + 0.52], [0.0, top + 0.52]], level === 0 ? 10 : 6, () => iron);
    lathe(m, [[0.16, top + 0.52], [0.12, top + 0.75], [0.05, top + 0.95], [0.0, top + 1.05]], level === 0 ? 8 : 5, () => hex(look.flame ?? '#f0a030'));
  }
  return m;
}

/**
 * The iron look of the posts and chains (the ones round the field gun's pad, slimmer): round posts on a small foot, a collar the chain hangs from, a ball
 * for a cap; near by the chain's links lie flat and on edge by turns. Bare iron: the family's wood grain stays off it.
 */
function ironPostsMesh(size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const iron = hex(look.iron);
  const black = (k) => (p, n) => scale3(iron, k * (0.85 + 0.3 * n[1]) * groundShade(p[1], 0.2, 0.85));
  const [q, foot, ball] = [0.026, d / 2, 0.042];
  const hang = h - 2 * ball - 0.04;
  const n = g.posts ?? 3;
  const xs = Array.from({ length: n }, (_, i) => -w / 2 + foot + ((w - 2 * foot) * i) / (n - 1));
  const rows = level === 0
    ? [[foot, 0], [foot, 0.014], [q * 1.25, 0.04], [q, hang - 0.02], [q * 1.45, hang - 0.014], [q * 1.45, hang + 0.014], [q * 0.8, hang + 0.03], [ball * 0.87, h - ball * 1.5], [ball, h - ball], [ball * 0.7, h - ball * 0.29], [0, h]]
    : level === 1 ? [[foot * 0.7, 0], [q, 0.05], [q, h - 2 * ball], [ball, h - ball], [0, h]] : [[q * 1.2, 0], [q * 1.2, h - 0.03], [0, h]];
  bare(m, () => {
    for (const x of xs) turned(m, 'y', [x, 0, 0], rows, [8, 6, 4][level], black(1));
    for (let i = 0; i + 1 < n; i++) {
      const at = (u) => [lerp(xs[i] + q, xs[i + 1] - q, u), hang - (g.sag ?? 0.16) * 4 * u * (1 - u), 0];
      if (level === 0) {
        const links = 24;
        for (let k = 0; k < links; k++) {
          const [a, b] = [at(Math.max(0, (k - 0.12) / links)), at(Math.min(1, (k + 1.12) / links))];
          const wide = (v) => (k % 2 ? [v, 0.007] : [0.007, v]);
          tube(m, [a, [0, 1, 2].map((j) => (a[j] + b[j]) / 2), b], [wide(0.007), wide(0.024), wide(0.007)], 4, black(k % 2 ? 1.2 : 0.9));
        }
      } else {
        const parts = level === 1 ? 5 : 3;
        for (let k = 0; k < parts; k++) {
          const [a, b] = [at(k / parts), at((k + 1) / parts)];
          if (level === 1) bar(m, a, b, 0.026, black(1));
          else for (const f of [-1, 1]) quadN(m, ...[[a, -1], [b, -1], [b, 1], [a, 1]].map(([p, u]) => [p[0], p[1] + u * 0.016, 0]), [0, 0, f], black(1));
        }
      }
    }
  });
  return fill(m, size);
}

/**
 * A walk's post-and-chain edging (St. Jasper's, the owner's photo 5: wooden posts linked by chains along the walk to
 * the entrance): square timber `posts` (count, end to end along x) with pyramid tops, a black chain hung between their
 * tops sagging `sag` m. It fills `size` (length along x, the posts' height, their thickness). Looks only (collides as
 * nothing: a player steps over it; it edges a walk, it is not cover or a wall). `look`: `wood`, `chain`.
 */
export function chainPostMesh(seed, size, g, look, level) {
  if (g.iron) return ironPostsMesh(size, g, look, level);
  const [w, h, d] = size;
  const m = new Mesh();
  const wood = hex(look.wood ?? '#6b4a2f');
  const chain = hex(look.chain ?? '#1d1c1b');
  const n = g.posts ?? 3;
  const pw = d / 2;
  const xs = Array.from({ length: n }, (_, i) => -w / 2 + pw + ((w - 2 * pw) * i) / (n - 1));
  const capY = h - pw;
  for (const x of xs) {
    box(m, [x - pw, 0, -pw], [x + pw, capY, pw], wood, ['ny']);
    const cs = [[x - pw, capY, pw], [x + pw, capY, pw], [x + pw, capY, -pw], [x - pw, capY, -pw]];
    if (level < 2) for (let k = 0; k < 4; k++) triN(m, [x, h, 0], cs[k], cs[(k + 1) % 4], [cs[k][0] + cs[(k + 1) % 4][0] - 2 * x, 0.5, cs[k][2] + cs[(k + 1) % 4][2]], scale3(wood, 0.9));
    else box(m, [x - pw, capY, -pw], [x + pw, h, pw], wood, ['ny']);
  }
  if (level < 2) {
    const yTop = capY - 0.08;
    const seg = level === 0 ? 8 : 3;
    for (let i = 0; i < n - 1; i++) {
      const a = xs[i] + pw;
      const b = xs[i + 1] - pw;
      const pts = Array.from({ length: seg + 1 }, (_, k) => {
        const u = k / seg;
        return [lerp(a, b, u), yTop - (g.sag ?? 0.18) * 4 * u * (1 - u), 0];
      });
      for (let k = 0; k < seg; k++) bar(m, pts[k], pts[k + 1], level === 0 ? 0.03 : 0.04, chain);
    }
  }
  return m;
}

// ---------------------------------------------------------------- piers and low walls

/**
 * A fieldstone gate pier: a square shaft of field stones under a dressed cap, a bronze plaque on its +z face; with
 * `lamp`, a round globe in an iron cage on a short iron stem on the cap. Settings `g`: `pier` (the shaft's top),
 * `cap` (the cap's height), `plaque` ([w, h, y]), `lamp` (the globe's radius, or 0). `look`: `stones`, `mortar`,
 * `dressed`, `bronze`, `iron`, `globe`, `jitter`. Without a lamp it collides as its box; with one, as the pier and a
 * box round the lamp.
 */
export function pierMesh(seed, size, g, look, level) {
  const [w, h] = size;
  const r = rng(seed);
  const m = new Mesh();
  const dressed = hex(look.dressed ?? '#b9b2a2');
  const capTop = g.pier + g.cap;
  const sw = w / 2 - 0.05;
  if (level >= 2) {
    box(m, [-sw, 0, -sw], [sw, g.pier, sw], mix3(stoneTone(r, look), hex(look.mortar ?? '#4a4640'), 0.2), ['ny']);
    box(m, [-w / 2, g.pier, -w / 2], [w / 2, capTop, w / 2], dressed, ['ny']);
    if (g.lamp) {
      const [R, gy, iron] = [g.lamp, capTop + 0.16 + g.lamp, hex(look.iron ?? '#1e1f21')];
      box(m, [-0.05, capTop, -0.05], [0.05, gy - R * 0.8, 0.05], iron, ['ny', 'py']);
      shining(m, 0.8, () => lathe(m, [[0.05, gy - R], [R * 0.92, gy - R * 0.4], [R * 0.92, gy + R * 0.4], [0.05, gy + R]], 6, () => hex(look.globe ?? '#efe6cf')));
      lathe(m, [[0.12, gy + R * 0.9], [0.03, gy + R + 0.08], [0.01, h]], 4, () => iron);
    }
    return m;
  }
  if (level === 0 && g.lamp) m.boxes = [[-w / 2, 0, -w / 2, w / 2, capTop, w / 2], [-g.lamp - 0.04, capTop, -g.lamp - 0.04, g.lamp + 0.04, h, g.lamp + 0.04]];
  const plaque = g.plaque;
  const pTop = plaque[2] + plaque[1] / 2 + 0.05;
  const pBot = plaque[2] - plaque[1] / 2 - 0.05;
  fieldShaft(m, r, look, 0, g.pier, sw, sw, level, { skipFront: (s, t) => Math.abs(s * sw) < plaque[0] / 2 + 0.05 && t * g.pier > pBot && t * g.pier < pTop });
  // The cap: a dressed slab with a weathered top.
  box(m, [-w / 2, g.pier, -w / 2], [w / 2, capTop - 0.04, w / 2], dressed);
  box(m, [-w / 2 + 0.05, capTop - 0.04, -w / 2 + 0.05], [w / 2 - 0.05, capTop, w / 2 - 0.05], scale3(dressed, 1.05), ['ny']);
  // The plaque: a bronze plate (blank: raised border and lines, no words) on a dressed panel.
  const pz = sw;
  box(m, [-plaque[0] / 2 - 0.05, pBot, pz - 0.02], [plaque[0] / 2 + 0.05, pTop, pz + 0.01], dressed, ['ny', 'nz']);
  const bronze = hex(look.bronze ?? '#6e5a34');
  box(m, [-plaque[0] / 2, plaque[2] - plaque[1] / 2, pz], [plaque[0] / 2, plaque[2] + plaque[1] / 2, pz + 0.025], bronze, ['nz']);
  if (level === 0)
    for (let k = 0; k < 3; k++) {
      const y = plaque[2] + plaque[1] * (0.22 - k * 0.2);
      box(m, [-plaque[0] * 0.32, y - 0.008, pz + 0.025], [plaque[0] * 0.32, y + 0.008, pz + 0.032], scale3(bronze, 1.5), ['nz']);
    }
  if (g.lamp) {
    const iron = hex(look.iron ?? '#1e1f21');
    const R = g.lamp;
    const y0 = capTop;
    const gy = y0 + 0.16 + R;
    const seg = level === 0 ? 12 : 6;
    // A stem with a collar, the globe, the cage's ribs and rings, a cap and finial.
    lathe(m, [[0.09, y0], [0.07, y0 + 0.06], [0.045, y0 + 0.08], [0.045, y0 + 0.14], [0.08, y0 + 0.16]], seg, () => iron);
    const globe = hex(look.globe ?? '#efe6cf');
    const rows = level === 0 ? 7 : 4;
    const prof = Array.from({ length: rows + 1 }, (_, k) => {
      const a = -Math.PI / 2 + (Math.PI * k) / rows;
      return [Math.max(0.01, Math.cos(a) * R * 0.97), gy + Math.sin(a) * R * 0.97];
    });
    shining(m, 0.8, () => lathe(m, prof, seg, (p) => scale3(globe, 0.85 + 0.15 * ((p[1] - gy) / R + 1) / 2)));
    const ribs = level === 0 ? 6 : 4;
    for (let k = 0; k < ribs; k++) {
      const a = (k / ribs) * Math.PI * 2;
      const pts = Array.from({ length: 5 }, (_, j) => {
        const b = -Math.PI / 2 + (Math.PI * j) / 4;
        const rr = Math.cos(b) * R + 0.015;
        return [Math.cos(a) * rr, gy + Math.sin(b) * (R + 0.015), Math.sin(a) * rr];
      });
      for (let j = 0; j < 4; j++) bar(m, pts[j], pts[j + 1], 0.018, iron);
    }
    if (level === 0) lathe(m, [[R + 0.02, gy - 0.012], [R + 0.025, gy], [R + 0.02, gy + 0.012]], seg, () => iron);
    lathe(m, [[0.1, gy + R - 0.02], [0.12, gy + R + 0.02], [0.03, gy + R + 0.06], [0.03, h - 0.06], [0.04, h - 0.03], [0.005, h]], seg, () => iron);
  }
  return m;
}

/**
 * A low fieldstone wall: rounded field stones on both faces and the ends, a cap of rough flat stones. Settings `g`:
 * `cap` (the cap's thickness). `look`: `stones`, `mortar`, `cap` (hex), `jitter`. Collides as its box.
 */
export function fieldWallMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const r = rng(seed);
  const capC = hex(look.cap ?? '#9d968a');
  if (level >= 2) return standIn(size, capC, mix3(stoneTone(r, look), hex(look.mortar ?? '#4a4640'), 0.2));
  const m = new Mesh();
  const X = w / 2;
  const Z = d / 2;
  const y1 = h - g.cap;
  const inset = 0.045;
  // (An end left out stands against another length of wall: the faces run on to it.)
  const [xa, xb, za, zb] = [g.ends && !g.ends[0] ? -X : -X + inset, g.ends && !g.ends[1] ? X : X - inset, -Z + inset, Z - inset];
  const [mid, hw] = [(xa + xb) / 2, (xb - xa) / 2];
  const faces = [
    [(s, t) => [mid + s * hw, t * y1, zb], [0, 0, 1], hw * 2],
    [(s, t) => [mid - s * hw, t * y1, za], [0, 0, -1], hw * 2],
    [(s, t) => [xb, t * y1, -s * zb], [1, 0, 0], zb * 2],
    [(s, t) => [xa, t * y1, s * zb], [-1, 0, 0], zb * 2],
  ].filter((_, k) => k < 2 || !g.ends || g.ends[k === 2 ? 1 : 0]);
  for (const [at, n, W] of faces) fieldFace(m, r, look, { at, n, H: y1, W: () => W, row: g.row ?? [0.2, 0.32], wide: g.wide ?? [0.25, 0.5], level });
  // The cap: flat stones edge to edge, each its own tone and a few millimetres of height, over a dark bed.
  box(m, [xa, y1 - 0.01, za], [xb, y1 + 0.01, zb], jointTone(look, level), ['ny', ...(g.ends && !g.ends[0] ? ['nx'] : []), ...(g.ends && !g.ends[1] ? ['px'] : [])]);
  let x = -X;
  while (x < X - 0.01) {
    const sw = Math.min(X - x, r.range(0.35, 0.7));
    const x1 = X - (x + sw) < 0.2 ? X : x + sw;
    const top = x === -X ? h : h - r.range(0, 0.025);
    box(m, [x === -X ? x : x + 0.008, y1, -Z], [x1 === X ? X : x1 - 0.008, top, Z], scale3(capC, 1 + r.range(-1, 1) * 0.08), ['ny']);
    x = x1;
  }
  return m;
}

// ---------------------------------------------------------------- the lamp post with a banner

/** A square's corners round its middle, [x, z]. */
const PM = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

/**
 * A row of parking bays against a low fieldstone wall: the wall along the back (−z), a strip of ground left open before
 * it, then `bays` bays side by side, open to +z. Each has its painted lines and one short concrete wheel stop near the
 * wall. The ground between is the map's own (lay it on level asphalt); the lines are paint, a centimetre over it.
 * `size` is [bays' wall, wall height, wall to the bays' open end]; `g.bay` a bay's width, `g.depth` its length,
 * `g.wall` the wall's thickness, `g.stop` a wheel stop's [length, height, width, distance from the bay's end].
 */
export function parkingRowMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const back = -d / 2;
  // The wall, made as the Low Fieldstone Wall is, set against the back.
  const m = fieldWallMesh(seed, [w, h, g.wall], g, look, level);
  for (let i = 2; i < m.P.length; i += 3) m.P[i] += back + g.wall / 2;
  if (level === 0) m.boxes = [[-w / 2, 0, back, w / 2, h, back + g.wall]];
  const r = rng(seed + 1);
  const paint = hex(look.paint ?? '#dbd9d0');
  const z0 = d / 2 - g.depth;
  const y = level >= 2 ? 0.02 : 0.012;
  const run = (g.bay * g.bays) / 2;
  for (let k = 0; k <= g.bays; k++) {
    const x = -run + k * g.bay;
    const n = level === 0 ? 5 : 1;
    for (let i = 0; i < n; i++) {
      const [a, b] = [z0 + (g.depth * i) / n, z0 + (g.depth * (i + 1)) / n];
      quadN(m, [x - g.line / 2, y, a], [x + g.line / 2, y, a], [x + g.line / 2, y, b], [x - g.line / 2, y, b], [0, 1, 0], scale3(paint, 1 - r.range(0, 0.16)));
    }
  }
  // The wheel stops: slim kerbs with sloped shoulders, a flat face at the ends.
  const [sl, sh, sw, off] = g.stop;
  const zs = z0 + off;
  for (let k = 0; k < g.bays; k++) {
    const x = -run + (k + 0.5) * g.bay;
    const c = scale3(hex(look.stop ?? '#b4b1a8'), 1 + r.range(-1, 1) * 0.06);
    const under = scale3(c, 0.8);
    const [xa, xb] = [x - sl / 2, x + sl / 2];
    if (level === 0) m.boxes.push([xa, 0, zs - sw / 2, xb, sh, zs + sw / 2]);
    if (level >= 2) {
      box(m, [xa, 0, zs - sw / 2], [xb, sh, zs + sw / 2], (p, n) => (n[1] > 0.5 ? c : under), ['ny']);
      continue;
    }
    const t = sw * 0.28; // the top's half width
    for (const s of [-1, 1]) quadN(m, [xa, 0, zs + (s * sw) / 2], [xb, 0, zs + (s * sw) / 2], [xb, sh, zs + s * t], [xa, sh, zs + s * t], [0, 0.2, s], under);
    quadN(m, [xa, sh, zs - t], [xb, sh, zs - t], [xb, sh, zs + t], [xa, sh, zs + t], [0, 1, 0], c);
    for (const [e, s] of [[xa, -1], [xb, 1]]) quadN(m, [e, 0, zs - sw / 2], [e, 0, zs + sw / 2], [e, sh, zs + t], [e, sh, zs - t], [s, 0, 0], under);
  }
  return m;
}

/**
 * A fountain corner: a low fieldstone wall bent round a corner (toward +z), a small round fountain inside the bend and
 * straight stone tiers to sit on opposite it (toward −z), all in one piece; the paving between is the map's own.
 * `g.at` is the fountain's z; `g.wall` {radius, turn (degrees of the bend), parts, leg, thick, high}; `g.tiers`
 * {from (their front edge's distance from the fountain), deep, high, count, wide, slabs}. Three plain steps of 40 cm:
 * whoever walks up to them walks up them. With `turn` (degrees) and `sections` they bend round the fountain instead (tiers.mjs).
 */
export function fountainCornerMesh(seed, size, g, look, level) {
  const r = rng(seed);
  const m = new Mesh();
  const F = g.at;
  const W = g.wall;
  const joinTurned = (part, a, x, z) => {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    for (const [q, move] of [[part.P, 1], [part.N, 0]]) for (let i = 0; i < q.length; i += 3) [q[i], q[i + 2]] = [q[i] * c + q[i + 2] * s + move * x, -q[i] * s + q[i + 2] * c + move * z];
    m.append(part);
  };
  // The wall: flat lengths round the bend, a straight one at either end.
  const half = (W.turn * Math.PI) / 360;
  const step = (2 * half) / W.parts;
  const long = 2 * (W.radius + W.thick / 2) * Math.tan(step / 2) + 0.012;
  const lengths = Array.from({ length: W.parts }, (_, i) => { const a = -half + (i + 0.5) * step; return { a, x: W.radius * Math.sin(a), z: F + W.radius * Math.cos(a), w: long, ends: [0, 0] }; });
  for (const s of [-1, 1]) {
    const a = s * half;
    const o = W.leg / 2 - 0.09; // (well into the bend: the two meet at half a step's angle, their ends there are left out)
    lengths.push({ a, x: W.radius * Math.sin(a) + s * o * Math.cos(a), z: F + W.radius * Math.cos(a) - s * o * Math.sin(a), w: W.leg, ends: s < 0 ? [1, 0] : [0, 1] });
  }
  lengths.forEach((l, i) => joinTurned(fieldWallMesh(seed + 7 * i + 1, [l.w, W.high, W.thick], { cap: 0.1, row: g.row, wide: g.wide, ends: l.ends }, look, level), l.a, l.x, l.z));
  // The tiers: slabs side by side, each its own tone, the risers a shade darker.
  const stone = hex(look.stone ?? '#b9b3a5');
  const T = g.tiers;
  if (T.turn) roundTiers(m, seed, T, { F, n: T.sections, stone, level });
  else {
    const X = T.wide / 2;
    const n = level === 0 ? T.slabs : level === 1 ? 2 : 1;
    const tone = Array.from({ length: n * (T.count + 1) }, () => 1 + r.range(-1, 1) * (level === 2 ? 0 : 0.055));
    const back = F - T.from - T.deep * T.count;
    for (let k = 0; k < T.count; k++) {
      const [z1, y0, y1] = [F - T.from - T.deep * k, T.high * k, T.high * (k + 1)];
      for (let i = 0; i < n; i++) {
        const [x0, x1] = [-X + (T.wide * i) / n, -X + (T.wide * (i + 1)) / n];
        const c = scale3(stone, tone[k * n + i]);
        quadN(m, [x0, y1, z1 - T.deep], [x1, y1, z1 - T.deep], [x1, y1, z1], [x0, y1, z1], [0, 1, 0], scale3(c, 1.05));
        quadN(m, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], (p) => scale3(c, p[1] > y0 + 0.2 ? 0.92 : 0.72));
      }
      for (const s of [-1, 1]) quadN(m, [s * X, 0, z1 - T.deep], [s * X, 0, z1], [s * X, y1, z1], [s * X, y1, z1 - T.deep], [s, 0, 0], (p) => scale3(stone, 0.88 * groundShade(p[1], 0.4, 0.75)));
    }
    for (let i = 0; i < n; i++) quadN(m, [-X + (T.wide * i) / n, 0, back], [-X + (T.wide * (i + 1)) / n, 0, back], [-X + (T.wide * (i + 1)) / n, T.high * T.count, back], [-X + (T.wide * i) / n, T.high * T.count, back], [0, 0, -1], (p) => scale3(stone, 0.9 * tone[T.count * n + i] * groundShade(p[1], 0.4, 0.75)));
  }
  // The fountain: a round basin with a rounded rim, a small bowl on a turned foot, still water in both.
  const fountain = new Mesh();
  const old = (k) => (p) => scale3(stone, k * groundShade(p[1], 0.3, 0.72));
  const near = level === 0;
  const seg = [18, 10, 8][level];
  lathe(fountain, near ? [[1.42, 0], [1.42, 0.09], [1.34, 0.13], [1.34, 0.4], [1.42, 0.44], [1.46, 0.5], [1.42, 0.57], [1.32, 0.6], [1.22, 0.58], [1.17, 0.52], [1.16, 0.42]] : [[1.4, 0], [1.36, 0.42], [1.46, 0.5], [1.32, 0.6], [1.16, 0.44]], seg, old(1), { hard: near ? [1, 2, 3] : [] });
  if (level < 2) lathe(fountain, near ? [[0.3, 0.44], [0.27, 0.52], [0.13, 0.6], [0.1, 0.84], [0.19, 0.93], [0.5, 1.04], [0.57, 1.11], [0.55, 1.16], [0.47, 1.14], [0.42, 1.09]] : [[0.24, 0.44], [0.12, 0.62], [0.12, 0.88], [0.57, 1.1], [0.46, 1.15]], near ? 10 : 6, old(1.02));
  else box(fountain, [-0.4, 0.44, -0.4], [0.4, 1.15, 0.4], stone, ['ny']);
  if (near) lathe(fountain, [[0.09, 1.09], [0.07, 1.18], [0.1, 1.24], [0.06, 1.3], [0, 1.33]], 6, old(1.05));
  const water = (R, y, k) => { const c = hex(look.water ?? '#3f6f74'); for (let i = 0; i < k; i++) { const [a, b] = [(i / k) * Math.PI * 2, ((i + 1) / k) * Math.PI * 2]; triN(fountain, [0, y, 0], [Math.cos(a) * R, y, Math.sin(a) * R], [Math.cos(b) * R, y, Math.sin(b) * R], [0, 1, 0], (p) => scale3(c, Math.hypot(p[0], p[2]) < 0.1 ? 0.82 : 1.12)); } };
  const from = m.vertexCount + fountain.vertexCount;
  water(1.18, 0.47, seg);
  if (level < 2) water(0.45, 1.11, near ? 10 : 6);
  const to = m.vertexCount + fountain.vertexCount;
  joinTurned(fountain, 0, 0, F);
  // No stone's grain over the water (campus.mjs does the same for a painted canvas).
  m.detail = [];
  for (let v = 0; v < m.vertexCount; v++) {
    const uv = detailCoords(m.P[v * 3], m.P[v * 3 + 1], m.P[v * 3 + 2], [m.N[v * 3], m.N[v * 3 + 1], m.N[v * 3 + 2]]);
    m.detail.push(...(v >= from && v < to ? uv.map((x) => x * 0.03) : uv));
  }
  if (level === 0) m.boxes = cornerBoxes(g);
  return m;
}

/** What a fountain corner collides as: the bent wall in strips across (each holds the wall over its width), the tiers, the fountain. */
function cornerBoxes(g) {
  const { at: F, wall: W, tiers: T } = g;
  const half = (W.turn * Math.PI) / 360;
  const [inner, outer] = [W.radius - W.thick / 2, W.radius + W.thick / 2];
  const cm = (v) => Math.round(v * 1000) / 1000;
  // The wall's outer and inner line as z over |x|: the circle to where the bend ends, then straight on.
  const line = (R) => (x) => (x <= R * Math.sin(half) ? Math.sqrt(R * R - x * x) : R * Math.cos(half) - (x - R * Math.sin(half)) * Math.tan(half));
  const [lo, hi] = [line(inner), line(outer)];
  const end = outer * Math.sin(half) + W.leg * Math.cos(half);
  const tip = W.radius * Math.cos(half) - W.leg * Math.sin(half) - (W.thick / 2) * Math.cos(half);
  const boxes = [];
  for (let x = 0; x < end - 0.02; ) {
    let x1 = Math.min(end, x + 0.12);
    while (x1 < end && hi(x) - hi(x1 + 0.04) < 0.24) x1 = Math.min(end, x1 + 0.04);
    if (end - x1 < 0.1) x1 = end;
    const [z0, z1] = [Math.max(tip, lo(Math.min(x1, end - 0.02))), hi(x)];
    for (const s of x === 0 ? [0] : [-1, 1]) boxes.push([cm(s === 0 ? -x1 : s < 0 ? -x1 : x), 0, cm(F + z0), cm(s === 0 ? x1 : s < 0 ? -x : x1), W.high, cm(F + z1)]);
    x = x1;
  }
  if (T.turn) boxes.push(...roundTierBoxes(T, F, T.sections, 0.15));
  else for (let k = 0; k < T.count; k++) boxes.push([-T.wide / 2, 0, cm(F - T.from - T.deep * (k + 1)), T.wide / 2, cm(T.high * (k + 1)), cm(F - T.from - T.deep * k)]);
  for (const [x, z] of [[1.42, 0.55], [1.12, 0.94], [0.55, 1.42]]) boxes.push([-x, 0, cm(F - z), x, 0.58, cm(F + z)]);
  boxes.push([-0.13, 0.58, cm(F - 0.13), 0.13, 0.96, cm(F + 0.13)], [-0.45, 0.96, cm(F - 0.45), 0.45, 1.16, cm(F + 0.45)], [-0.08, 1.16, cm(F - 0.08), 0.08, 1.33, cm(F + 0.08)]);
  return boxes;
}

/**
 * A black lamp post with a lantern head and a banner arm: a fluted base, a slim round shaft, a four-sided lantern
 * under a cap and finial at the top; an arm at `arm` m reaching +x carries a banner of two colours with a chevron
 * (plain colours of the map's own, no mark). Settings `g`: `base` (its height), `shaft` (the lantern's foot),
 * `arm` (the arm's height), `banner` ([x0, x1, y0]: its sides and foot). `look`: `iron`, `glass` (the lantern's
 * panes), `banner` (hex), `band` (hex: the chevron and border), `trim` (hex, optional: a thin edge round the sides and
 * foot; none when unset). Collides as the post (its base's box to the top) and the lantern.
 */
export function bannerPostMesh(seed, size, g, look, level) {
  const [w, h] = size;
  const m = new Mesh();
  const iron = hex(look.iron ?? '#1b1c1e');
  const seg = level === 0 ? 10 : level === 1 ? 6 : 4;
  const b = g.base;
  // (Its lantern is wider than the post and hangs over everybody's head. The banner stays drawn only: cloth.)
  if (level === 0) m.boxes = [[-0.17, 0, -0.17, 0.17, h, 0.17], [-0.24, g.shaft - 0.03, -0.24, 0.24, h - 0.1, 0.24]];
  if (level >= 2) {
    box(m, [-0.12, 0, -0.12], [0.12, g.shaft, 0.12], iron, ['ny', 'py']);
    shining(m, 0.7, () => box(m, [-0.17, g.shaft, -0.17], [0.17, h - 0.32, 0.17], scale3(hex(look.glass ?? '#d9cfb4'), 0.95), ['ny', 'py']));
    for (let k = 0; k < 4; k++) triN(m, [0, h, 0], [0.24 * PM[k][0], h - 0.32, 0.24 * PM[k][1]], [0.24 * PM[(k + 1) % 4][0], h - 0.32, 0.24 * PM[(k + 1) % 4][1]], [PM[k][0] + PM[(k + 1) % 4][0], 1, PM[k][1] + PM[(k + 1) % 4][1]], iron);
    const [bx0, bx1, by0] = g.banner;
    for (const side of [1, -1]) quadN(m, [bx0, by0, side * 0.01], [bx1, by0, side * 0.01], [bx1, g.arm, side * 0.01], [bx0, g.arm, side * 0.01], [0, 0, side], hex(look.banner ?? '#7b2027'));
    return m;
  }
  box(m, [-0.17, 0, -0.17], [0.17, b * 0.25, 0.17], iron, ['ny']);
  lathe(m, [[0.14, b * 0.25], [0.12, b * 0.6], [0.09, b * 0.8], [0.07, b], [0.055, b + 0.05], [0.05, g.shaft - 0.15], [0.07, g.shaft - 0.08], [0.06, g.shaft]], seg, () => iron);
  // The lantern: a tapered four-sided case of glass between iron posts, a cap and a finial.
  const L0 = g.shaft;
  const L1 = h - 0.32;
  const lw0 = 0.13;
  const lw1 = 0.19;
  const glass = hex(look.glass ?? '#d9cfb4');
  const corners = (y, s) => [[-s, y, -s], [s, y, -s], [s, y, s], [-s, y, s]];
  const lo = corners(L0, lw0);
  const hi = corners(L1, lw1);
  for (let k = 0; k < 4; k++) {
    const k2 = (k + 1) % 4;
    const out = [lo[k][0] + lo[k2][0], 0, lo[k][2] + lo[k2][2]];
    const from = m.vertexCount;
    pane(m, [lo[k], lo[k2], hi[k2], hi[k]], out, glass, level === 0);
    for (let v = from; v < m.vertexCount; v++) [m.C[v * 3], m.C[v * 3 + 1], m.C[v * 3 + 2]] = glass; // (by day the glass it always had, in one tone; only the night's light is brightest in the middle)
    bar(m, lo[k], hi[k], 0.025, iron);
  }
  box(m, [-lw0 - 0.01, L0 - 0.03, -lw0 - 0.01], [lw0 + 0.01, L0, lw0 + 0.01], iron);
  const capPts = corners(L1, lw1 + 0.05);
  box(m, [-lw1 - 0.05, L1, -lw1 - 0.05], [lw1 + 0.05, L1 + 0.03, lw1 + 0.05], iron);
  const apex = [0, h - 0.1, 0];
  for (let k = 0; k < 4; k++) triN(m, apex, capPts[k].map((v, i) => (i === 1 ? L1 + 0.03 : v)), capPts[(k + 1) % 4].map((v, i) => (i === 1 ? L1 + 0.03 : v)), [capPts[k][0] + capPts[(k + 1) % 4][0], 0.6, capPts[k][2] + capPts[(k + 1) % 4][2]], iron);
  lathe(m, [[0.02, h - 0.1], [0.035, h - 0.06], [0.004, h]], Math.max(4, seg / 2), () => iron);
  // The arm and a brace, and the banner hung from a rod under it.
  const [bx0, bx1, by0] = g.banner;
  const ay = g.arm;
  bar(m, [0.04, ay, 0], [bx1 + 0.04, ay, 0], 0.04, iron, { ends: true });
  bar(m, [0.04, ay - 0.35, 0], [bx0 + 0.15, ay, 0], 0.025, iron);
  const banner = hex(look.banner ?? '#7b2027');
  const band = hex(look.band ?? '#c9a54a');
  const rodY = ay - 0.08;
  bar(m, [bx0 - 0.03, rodY, 0], [bx1 + 0.03, rodY, 0], 0.02, iron, { ends: true });
  for (const x of [bx0 + 0.02, bx1 - 0.02]) bar(m, [x, rodY, 0], [x, ay - 0.02, 0], 0.012, iron);
  // The cloth both ways: a field, a border band at its foot and a chevron (flat, a hair proud of the field each side).
  const yTop = rodY - 0.02;
  const yFoot = by0;
  for (const side of [1, -1]) {
    const z = side * 0.006;
    const zz = side * 0.009;
    quadN(m, [bx0, yFoot, z], [bx1, yFoot, z], [bx1, yTop, z], [bx0, yTop, z], [0, 0, side], banner);
    if (level < 2) {
      quadN(m, [bx0, yFoot, zz], [bx1, yFoot, zz], [bx1, yFoot + 0.09, zz], [bx0, yFoot + 0.09, zz], [0, 0, side], band);
      const mx = (bx0 + bx1) / 2;
      const cy = lerp(yFoot, yTop, 0.45);
      const ww = (bx1 - bx0) / 2 - 0.05;
      const t = 0.07;
      quadN(m, [mx - ww, cy, zz], [mx, cy + 0.32, zz], [mx, cy + 0.32 + t, zz], [mx - ww, cy + t, zz], [0, 0, side], band);
      quadN(m, [mx, cy + 0.32, zz], [mx + ww, cy, zz], [mx + ww, cy + t, zz], [mx, cy + 0.32 + t, zz], [0, 0, side], band);
      // `trim`: a thin edge down both sides and along the foot (a variant without one has none: its look unchanged).
      if (look.trim) {
        const trim = hex(look.trim);
        const e = 0.03;
        const z3 = side * 0.011;
        quadN(m, [bx0, yFoot, z3], [bx0 + e, yFoot, z3], [bx0 + e, yTop, z3], [bx0, yTop, z3], [0, 0, side], trim);
        quadN(m, [bx1 - e, yFoot, z3], [bx1, yFoot, z3], [bx1, yTop, z3], [bx1 - e, yTop, z3], [0, 0, side], trim);
        quadN(m, [bx0, yFoot, z3], [bx1, yFoot, z3], [bx1, yFoot + e, z3], [bx0, yFoot + e, z3], [0, 0, side], trim);
      }
    }
  }
  void w;
  return m;
}

// ---------------------------------------------------------------- marker stone, bench

/**
 * A dark polished marker stone on a low base: its top sloped back, a border and a plain star cut into its face
 * (lighter, a hair proud). Settings `g`: `base` (the base's height), `slope` (how much lower the back edge is).
 * `look`: `stone`, `cut` (the cut lines), `base`. Collides as its box.
 */
export function markerMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const stone = hex(look.stone ?? '#2a2b2e');
  const baseC = hex(look.base ?? '#6c6a66');
  if (level >= 2) return standIn(size, scale3(stone, 1.2), stone);
  const m = new Mesh();
  const X = w / 2;
  const Z = d / 2;
  const b = g.base;
  box(m, [-X, 0, -Z], [X, b, Z], baseC, ['ny']);
  const sx = X - 0.06;
  const sz = Z - 0.06;
  const yb = h - g.slope;
  // The block: sides, a sloped top (high at the front).
  const A = [[-sx, b, sz], [sx, b, sz], [sx, h, sz], [-sx, h, sz]];
  quadN(m, A[0], A[1], A[2], A[3], [0, 0, 1], stone);
  quadN(m, [-sx, b, -sz], [sx, b, -sz], [sx, yb, -sz], [-sx, yb, -sz], [0, 0, -1], scale3(stone, 0.9));
  for (const s of [-1, 1]) quadN(m, [s * sx, b, -sz], [s * sx, b, sz], [s * sx, h, sz], [s * sx, yb, -sz], [s, 0, 0], scale3(stone, 0.95));
  quadN(m, [-sx, h, sz], [sx, h, sz], [sx, yb, -sz], [-sx, yb, -sz], [0, 1, 0.3], scale3(stone, 1.2));
  if (level < 2) {
    const cut = hex(look.cut ?? '#8c8b86');
    const z = sz + 0.003;
    const fr = [[-sx + 0.06, b + 0.06], [sx - 0.06, b + 0.06], [sx - 0.06, h - 0.06], [-sx + 0.06, h - 0.06]];
    for (let k = 0; k < 4; k++) {
      const p = fr[k];
      const q = fr[(k + 1) % 4];
      const dx = q[0] - p[0];
      const dy = q[1] - p[1];
      const L = Math.hypot(dx, dy);
      const nx = (-dy / L) * 0.012;
      const ny = (dx / L) * 0.012;
      quadN(m, [p[0] - nx, p[1] - ny, z], [q[0] - nx, q[1] - ny, z], [q[0] + nx, q[1] + ny, z], [p[0] + nx, p[1] + ny, z], [0, 0, 1], cut);
    }
    // A five-pointed star in the middle (the nearest level only).
    if (level > 0) return m;
    const cy = (b + h) / 2;
    const R = Math.min(sx, (h - b) / 2) * 0.42;
    const pts = Array.from({ length: 10 }, (_, k) => {
      const a = Math.PI / 2 + (k * Math.PI) / 5;
      const rr = k % 2 ? R * 0.4 : R;
      return [Math.cos(a) * rr, cy + Math.sin(a) * rr, z];
    });
    for (let k = 0; k < 10; k++) triN(m, [0, cy, z], pts[k], pts[(k + 1) % 10], [0, 0, 1], cut);
  }
  return m;
}

/**
 * A stone bench: a dressed slab on two plinths. Settings `g`: `slab` (its thickness), `leg` (a plinth's width along
 * x), `inset` (the plinths in from the ends). `look`: `stone`, `jitter`. Collides as its box.
 */
export function stoneBenchMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const stone = hex(look.stone ?? '#b3ac9d');
  if (level >= 2) return standIn(size, scale3(stone, 1.06), scale3(stone, 0.9));
  const m = new Mesh();
  const X = w / 2;
  const Z = d / 2;
  const ys = h - g.slab;
  box(m, [-X, ys, -Z], [X, h, Z], (p, n) => scale3(stone, n[1] > 0.5 ? 1.06 : 0.92));
  for (const s of [-1, 1]) {
    const x0 = s * (X - g.inset);
    const x1 = x0 - s * g.leg;
    box(m, [Math.min(x0, x1), 0, -Z + 0.06], [Math.max(x0, x1), ys, Z - 0.06], scale3(stone, 0.86), ['ny', 'py']);
  }
  if (level === 0) box(m, [-X + 0.02, ys - 0.02, -Z + 0.02], [X - 0.02, ys, Z - 0.02], scale3(stone, 0.6), ['py', 'ny']);
  return m;
}

// ---------------------------------------------------------------- the island bed

/**
 * The cairn's island: an oval bed in the drive, a concrete kerb round a low wall of field stones, mulch inside with
 * clumps of flowers and low shrubs (the cairn stands in its middle: a separate prop). It fills `size` (the oval's
 * width and length, the wall's height). Settings `g`: `kerb` ([width, height]), `wall` ([width, height]: the wall's
 * height is the size's), `clumps` (how many flower clumps), `clear` (the radius left bare round the middle for the
 * cairn's plinth). `look`: `kerb`, `stones`, `mortar`, `mulch`, `flowers` (hex list), `leaf`, `jitter`. Collides as
 * three boxes stepped round the oval, the wall's height.
 */
export function islandBedMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const r = rng(seed);
  const m = new Mesh();
  const rx = w / 2;
  const rz = d / 2;
  const seg = level === 0 ? 40 : level === 1 ? 20 : 12;
  const [kw, kh] = g.kerb;
  const [ww, wh] = g.wall;
  if (level === 0) m.boxes = [[0.92, 0.42], [0.72, 0.72], [0.42, 0.92]].map(([kx, kz]) => [-rx * kx, 0, -rz * kz, rx * kx, wh, rz * kz]);
  const kerbC = hex(look.kerb ?? '#a7a49c');
  // The kerb: its outer face, its top, and its inner face down to the wall's foot.
  ovalShell(m, [[1, 0], [1, kh]], seg, kerbC, { rx, rz });
  const k1 = 1 - kw / Math.min(rx, rz);
  ovalShell(m, [[1, kh], [k1, kh]], seg, scale3(kerbC, 1.06), { rx, rz });
  // The wall: field stones round the oval (each a facet of its own tone), a rough top.
  const k2 = k1;
  const k3 = k1 - ww / Math.min(rx, rz);
  const tones = Array.from({ length: seg }, () => stoneTone(r, look));
  let s = 0;
  ovalShell(m, [[k2, kh], [k2, wh - 0.04], [k2 * 0.99, wh]], seg, (p) => {
    const a = Math.atan2(p[2] / rz, p[0] / rx);
    const i = Math.floor((((a / (Math.PI * 2)) % 1) + 1) % 1 * seg) % seg;
    return scale3(tones[i], p[1] < kh + 0.05 ? 0.75 : 1);
  }, { rx, rz, smooth: false });
  ovalShell(m, [[k2 * 0.99, wh], [k3, wh]], seg, scale3(hex(look.cap ?? '#9d968a'), 1), { rx, rz, smooth: false });
  ovalShell(m, [[k3, wh], [k3, wh - 0.1]], seg, scale3(hex(look.mortar ?? '#4a4640'), 1), { rx, rz, smooth: false });
  // The mulch, a little under the wall's top.
  const mulch = hex(look.mulch ?? '#4a3426');
  ovalDisc(m, rx * k3, rz * k3, wh - 0.1, seg, (p) => scale3(mulch, 0.9 + 0.2 * ((Math.abs(p[0] * 7.3 + p[2] * 3.1) % 1))), {});
  void s;
  if (level >= 2) return m;
  // Clumps: flowers and low leaf mounds in two rings, clear of the middle.
  const flowers = (look.flowers ?? ['#c23b4a', '#e8c547', '#f2f0e6', '#8a4fa8']).map(hex);
  const leaf = hex(look.leaf ?? '#3f6131');
  const n = level === 0 ? g.clumps : Math.ceil(g.clumps / 3);
  const y0g = wh - 0.1;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r.range(-0.15, 0.15);
    const k = lerp(g.clear / Math.min(rx, rz) + 0.12, k3 - 0.08, r.range(0.15, 0.95));
    const cx = Math.cos(a) * rx * k;
    const cz = Math.sin(a) * rz * k;
    const cw = r.range(0.18, 0.32);
    const ch = Math.min(r.range(0.15, 0.32), (h - y0g) / 1.0);
    const y0 = wh - 0.1;
    box(m, [cx - cw, y0, cz - cw], [cx + cw, y0 + ch * 0.7, cz + cw], scale3(leaf, r.range(0.8, 1.1)), ['ny']);
    if (level === 0 && i % 3 !== 2) {
      const fc = flowers[r.int(0, flowers.length - 1)];
      box(m, [cx - cw * 0.7, y0 + ch * 0.7, cz - cw * 0.7], [cx + cw * 0.7, y0 + ch, cz + cw * 0.7], fc, ['ny']);
    }
  }
  return m;
}

// ---------------------------------------------------------------- the guard post (St. Jasper's step 4b: the Cadet Post)

/**
 * A small stone guard post by a gate: a dressed base course, walls of thin layered stone (lannonstone) with a wide
 * window to the front (+z), a window on the −x side and a door on the +x side, a dressed lintel band round the top, a
 * white fascia under a low hipped slate roof that overhangs the walls on every side. The windows are dark glass in
 * white frames (paint: nothing glows). Settings `g`: `walls` ([half width, half depth] of the walls), `base` (the
 * base course's height), `sill` (the windows' sill), `head` (their head and the door's), `band` (the lintel band's
 * top), `eave` (the fascia's top), `door` ([z0, z1] on the +x face), `side` ([z0, z1]: the −x window). `look`:
 * `stones` (hex list), `mortar`, `dressed`, `fascia`, `roof`, `glass`, `frame`, `door`, `jitter`. Collides as its box.
 */
export function guardPostMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const r = rng(seed);
  const m = new Mesh();
  const X = w / 2;
  const Z = d / 2;
  const [wx, wz] = g.walls;
  const dressed = hex(look.dressed ?? '#c9c0ad');
  const fascia = hex(look.fascia ?? '#e9e6dd');
  const roof = hex(look.roof ?? '#3d4248');
  const glass = hex(look.glass ?? '#2f3d47');
  const frame = hex(look.frame ?? '#ece9e1');
  const doorC = hex(look.door ?? '#2d4a3a');
  const { base, sill, head, band, eave } = g;
  const [dz0, dz1] = g.door;
  const [sz0, sz1] = g.side;
  const fx = wx - 0.35; // the front window's half width
  // The openings on each face, in the face's own (s across, y up) terms; s runs along the face's `along` axis.
  const faces = [
    { n: [0, 0, 1], at: (s, y) => [s, y, wz], half: wx, holes: [[-fx, fx, sill, head]] },
    { n: [0, 0, -1], at: (s, y) => [-s, y, -wz], half: wx, holes: [] },
    { n: [1, 0, 0], at: (s, y) => [wx, y, -s], half: wz, holes: [[-dz1, -dz0, base, head]] },
    { n: [-1, 0, 0], at: (s, y) => [-wx, y, s], half: wz, holes: [[sz0, sz1, sill, head]] },
  ];
  // The base course: a dressed plinth a little proud of the walls.
  const bp = 0.05;
  box(m, [-wx - bp, 0, -wz - bp], [wx + bp, base, wz + bp], (p, n) => scale3(dressed, n[1] > 0.5 ? 1.04 : 0.9 * groundShade(p[1], 0.3, 0.8)), ['ny']);
  // The walls between base and band: laid stone, the openings left out.
  const H = band - base;
  for (const f of faces) {
    const inHole = (s, y) => f.holes.some(([a, b, y0, y1]) => s > a - 0.02 && s < b + 0.02 && y > y0 - 0.02 && y < y1 + 0.02);
    const at = (s, t) => f.at(s * f.half, base + t * H);
    if (level >= 2) {
      // Far: the face's ground, the openings as dark panels on it.
      quadN(m, at(-1, 0), at(1, 0), at(1, 1), at(-1, 1), f.n, mix3(stoneTone(r, look), hex(look.mortar ?? '#4a4640'), 0.2));
      for (const [a, b, y0, y1] of f.holes) {
        const o = f.n.map((v) => v * 0.01);
        const P = (s, y) => add3(f.at(s, y), o);
        quadN(m, P(a, y0), P(b, y0), P(b, y1), P(a, y1), f.n, f === faces[2] ? doorC : glass);
      }
      continue;
    }
    fieldFace(m, r, look, { at, n: f.n, H, W: () => 2 * f.half, row: [0.12, 0.22], wide: [0.35, 0.8], proud: 0.025, level, skip: (s, t) => inHole(s * f.half, base + t * H) });
    // Each opening: a recessed panel (glass or the door), a dressed surround standing a little proud, glazing bars.
    for (const [a, b, y0, y1] of f.holes) {
      const isDoor = f === faces[2];
      const back = f.n.map((v) => v * -0.06);
      const P = (s, y, o = back) => add3(f.at(s, y), o);
      quadN(m, P(a, y0), P(b, y0), P(b, y1), P(a, y1), f.n, isDoor ? doorC : glass);
      // The reveal: the opening's sides, head and sill, back to the panel.
      const out = f.n.map((v) => v * 0.03);
      const along = sub3(f.at(1, 0), f.at(0, 0));
      quadN(m, P(a, y0, out), P(a, y1, out), P(a, y1), P(a, y0), along, scale3(dressed, 0.8));
      quadN(m, P(b, y0, out), P(b, y1, out), P(b, y1), P(b, y0), mul3(along, -1), scale3(dressed, 0.8));
      quadN(m, P(a, y1, out), P(b, y1, out), P(b, y1), P(a, y1), [0, -1, 0], scale3(dressed, 0.7));
      if (!isDoor) quadN(m, P(a, y0, out), P(b, y0, out), P(b, y0), P(a, y0), [0, 1, 0], scale3(dressed, 1.05));
      // The surround: a dressed frame 0.1 m wide on the face, round the opening.
      const t = 0.1;
      const strips = isDoor ? [[a - t, a, y0, y1 + t], [b, b + t, y0, y1 + t], [a, b, y1, y1 + t]] : [[a - t, a, y0 - t, y1 + t], [b, b + t, y0 - t, y1 + t], [a, b, y1, y1 + t], [a, b, y0 - t, y0]];
      for (const [s0, s1, v0, v1] of strips) quadN(m, P(s0, v0, out), P(s1, v0, out), P(s1, v1, out), P(s0, v1, out), f.n, dressed);
      if (level > 0) continue;
      // Glazing bars on the windows (painted frames, a hair in front of the glass); the door a glazed top panel.
      const bars = isDoor ? [] : Array.from({ length: Math.max(1, Math.round((b - a) / 0.6)) - 1 }, (_, k) => a + ((k + 1) * (b - a)) / Math.max(1, Math.round((b - a) / 0.6)));
      const front = f.n.map((v) => v * -0.055);
      for (const s of bars) quadN(m, P(s - 0.025, y0, front), P(s + 0.025, y0, front), P(s + 0.025, y1, front), P(s - 0.025, y1, front), f.n, frame);
      if (!isDoor) {
        const ym = y0 + (y1 - y0) * 0.62;
        quadN(m, P(a, ym - 0.025, front), P(b, ym - 0.025, front), P(b, ym + 0.025, front), P(a, ym + 0.025, front), f.n, frame);
      } else {
        const m0 = a + 0.12;
        const m1 = b - 0.12;
        quadN(m, P(m0, y1 - 0.75, front), P(m1, y1 - 0.75, front), P(m1, y1 - 0.15, front), P(m0, y1 - 0.15, front), f.n, glass);
        quadN(m, P(m1 - 0.12, base + 0.95, front), P(m1 - 0.04, base + 0.95, front), P(m1 - 0.04, base + 1.0, front), P(m1 - 0.12, base + 1.0, front), f.n, hex('#b59a52'));
      }
    }
  }
  // The lintel band: dressed stone all round, flush with the base course.
  box(m, [-wx - bp * 0.6, band - 0.0001, -wz - bp * 0.6], [wx + bp * 0.6, band + 0.25, wz + bp * 0.6], (p, n) => scale3(dressed, n[1] < -0.5 ? 0.7 : 1), ['py']);
  // The fascia (white) under the eaves, and its soffit.
  const y0 = band + 0.25;
  box(m, [-X, y0, -Z], [X, eave, Z], (p, n) => (n[1] < -0.5 ? scale3(fascia, 0.75) : fascia));
  // The roof: a low hip from the eaves to a ridge along x.
  const ridge = Math.max(0.05, X - Z);
  const A = [[-X, eave, -Z], [X, eave, -Z], [X, eave, Z], [-X, eave, Z]];
  const hr = level === 0 ? h - 0.035 : h; // the ridge cap's top is the size's
  const R0 = [-ridge, hr, 0];
  const R1 = [ridge, hr, 0];
  const slate = (p, n) => scale3(roof, 0.9 + 0.12 * n[1] + (level === 0 ? 0.04 * Math.sin(p[1] * 40) : 0));
  quadN(m, A[2], A[3], R0, R1, [0, 1, 1], slate);
  quadN(m, A[0], A[1], R1, R0, [0, 1, -1], slate);
  triN(m, A[1], A[2], R1, [1, 1, 0], slate);
  triN(m, A[3], A[0], R0, [-1, 1, 0], slate);
  if (level === 0) {
    // A ridge cap and hip rolls (a shade darker).
    const cap = scale3(roof, 0.7);
    bar(m, R0, R1, 0.07, cap, { ends: true });
    for (const [p, q] of [[A[0], R0], [A[3], R0], [A[1], R1], [A[2], R1]]) bar(m, add3(p, [-Math.sign(p[0]) * 0.06, 0.03, -Math.sign(p[2]) * 0.06]), q, 0.05, cap);
  }
  void d;
  return m;
}

// ---------------------------------------------------------------- the volleyball net and court

/**
 * A volleyball net between two steel posts: the posts on small foot plates at ±(w/2 − plate/2), the net a band `net`
 * m deep hung with its top at `top` m, a white tape along its top and foot and down its sides, a cord grid between
 * (dark), guy cords from the tape's ends to the posts. Settings `g`: `top`, `net` (its depth), `span` (the net's
 * width), `post` (a post's width), `plate`, `cell` (the grid's mesh, m). `look`: `post`, `tape`, `cord`, `plate`.
 * Collides as its posts and the net's band (boxes: a lattice to sight, as the chain-link fence is).
 */
export function volleyNetMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const postC = hex(look.post ?? '#3c5e7c');
  const tape = hex(look.tape ?? '#f1efe8');
  const cord = hex(look.cord ?? '#1f2124');
  const plateC = hex(look.plate ?? '#5b5d60');
  const px = w / 2 - g.plate / 2;
  const hp = g.post / 2;
  const nx = g.span / 2;
  const y1 = g.top;
  const y0 = g.top - g.net;
  if (level === 0) m.boxes = [[-px - g.plate / 2, 0, -d / 2, -px + g.plate / 2, h, d / 2], [px - g.plate / 2, 0, -d / 2, px + g.plate / 2, h, d / 2], [-nx, y0, -0.03, nx, y1, 0.03]];
  for (const s of [-1, 1]) {
    const x = s * px;
    box(m, [x - g.plate / 2, 0, -d / 2], [x + g.plate / 2, 0.02, d / 2], plateC, ['ny']);
    if (level >= 2) box(m, [x - hp, 0.02, -hp], [x + hp, h, hp], postC, ['ny', 'py']);
    else cyl(m, 1, 0, x, 0.02, h - 0.03, hp, level === 0 ? 8 : 4, postC, { caps: '1' });
    // A cap on the post's top (fills the height).
    box(m, [x - hp * 1.15, h - 0.03, -hp * 1.15], [x + hp * 1.15, h, hp * 1.15], scale3(postC, 0.8));
  }
  // Fill the size's depth exactly: the foot plates are `d` deep (above). The net: tapes, then the cord grid.
  const tw = 0.07;
  const zf = 0.004;
  for (const side of [1, -1]) {
    const z = side * zf;
    quadN(m, [-nx, y1 - tw, z], [nx, y1 - tw, z], [nx, y1, z], [-nx, y1, z], [0, 0, side], tape);
    quadN(m, [-nx, y0, z], [nx, y0, z], [nx, y0 + 0.05, z], [-nx, y0 + 0.05, z], [0, 0, side], tape);
    for (const sx of [-1, 1]) quadN(m, [sx * nx - (sx > 0 ? 0.05 : 0), y0, z], [sx * nx + (sx < 0 ? 0.05 : 0), y0, z], [sx * nx + (sx < 0 ? 0.05 : 0), y1, z], [sx * nx - (sx > 0 ? 0.05 : 0), y1, z], [0, 0, side], tape);
  }
  if (level >= 2) {
    // Far: the net as one dark see-through-looking band (both faces).
    for (const side of [1, -1]) quadN(m, [-nx, y0 + 0.05, side * 0.002], [nx, y0 + 0.05, side * 0.002], [nx, y1 - tw, side * 0.002], [-nx, y1 - tw, side * 0.002], [0, 0, side], scale3(cord, 1.4));
  } else {
    const cell = level === 0 ? g.cell : g.cell * 2.5;
    const nu = Math.max(1, Math.round((2 * nx) / cell) - 1);
    const nv = Math.max(1, Math.round((y1 - tw - (y0 + 0.05)) / cell) - 1);
    wirePanel(m, [-nx, y0 + 0.05, 0], [nx, y0 + 0.05, 0], [-nx, y1 - tw, 0], [nx, y1 - tw, 0], nu, nv, level === 0 ? 0.012 : 0.03, cord);
    // Guy cords from the tape's ends to the posts, top and foot.
    for (const sx of [-1, 1]) for (const y of [y1 - 0.03, y0 + 0.02]) bar(m, [sx * nx, y, 0], [sx * (px - hp), y, 0], 0.012, cord);
  }
  return m;
}

/**
 * A sand court laid on the ground: a shallow sand bed `size` (its width, thickness and length) with a bevelled edge,
 * in patches of slightly different tone, and painted boundary lines round the court `court` ([width, length], m)
 * centred on it, with a centre line across (under the net). Settings `g`: `court`, `line` (the lines' width),
 * `patch` (the tone patches' size). `look`: `sand`, `line`, `jitter`. No collision: it is walked on as the ground.
 */
export function courtMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const r = rng(seed);
  const m = new Mesh();
  const sand = hex(look.sand ?? '#cdb78f');
  const lineC = hex(look.line ?? '#f2f1ec');
  const X = w / 2;
  const Z = d / 2;
  const b = Math.min(0.12, X / 4); // the bevel's width
  if (level >= 2) {
    // Far: the bed's top alone.
    quadN(m, [-X, h, -Z], [X, h, -Z], [X, h, Z], [-X, h, Z], [0, 1, 0], sand);
    return m;
  }
  // The bevel round the bed, from the ground up to the top.
  const lo = [[-X, 0, -Z], [X, 0, -Z], [X, 0, Z], [-X, 0, Z]];
  const hi = [[-X + b, h - 0.004, -Z + b], [X - b, h - 0.004, -Z + b], [X - b, h - 0.004, Z - b], [-X + b, h - 0.004, Z - b]];
  for (let k = 0; k < 4; k++) {
    const k2 = (k + 1) % 4;
    const out = [lo[k][0] + lo[k2][0], 0.5, lo[k][2] + lo[k2][2]];
    quadN(m, lo[k], lo[k2], hi[k2], hi[k], out, scale3(sand, 0.82));
  }
  // The top: tone patches at the nearest level, one face farther off (the lines a hair over it reach the size's top).
  const top = h - 0.004;
  if (level === 0) {
    const nxp = Math.max(1, Math.round((2 * (X - b)) / g.patch));
    const nzp = Math.max(1, Math.round((2 * (Z - b)) / g.patch));
    for (let i = 0; i < nxp; i++) {
      for (let j = 0; j < nzp; j++) {
        const x0 = -X + b + ((2 * (X - b)) * i) / nxp;
        const x1 = -X + b + ((2 * (X - b)) * (i + 1)) / nxp;
        const z0 = -Z + b + ((2 * (Z - b)) * j) / nzp;
        const z1 = -Z + b + ((2 * (Z - b)) * (j + 1)) / nzp;
        quadN(m, [x0, top, z0], [x1, top, z0], [x1, top, z1], [x0, top, z1], [0, 1, 0], scale3(sand, 1 + r.range(-1, 1) * (look.jitter ?? 0.05)));
      }
    }
  } else {
    quadN(m, hi[0], hi[1], hi[2], hi[3], [0, 1, 0], sand);
  }
  // The lines: a hair over the sand, the court's outline and its centre line (across, at z = 0).
  const [cw, cl] = g.court;
  const lw = g.line;
  const y = top + 0.004;
  const cx = cw / 2;
  const cz = cl / 2;
  const strip = (x0, z0, x1, z1) => quadN(m, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, 1, 0], lineC);
  strip(-cx, -cz, cx, -cz + lw);
  strip(-cx, cz - lw, cx, cz);
  strip(-cx, -cz + lw, -cx + lw, cz - lw);
  strip(cx - lw, -cz + lw, cx, cz - lw);
  strip(-cx + lw, -lw / 2, cx - lw, lw / 2);
  return m;
}
