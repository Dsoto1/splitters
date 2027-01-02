/**
 * The shapes MapMaker's adapting rules build from (MapMaker 2b, docs/MAPMAKER_SHELL.md "Adapting"): the solid wedge
 * that roofs and ramps are made of, the fitted stairs in their sockets, the supports under a storey standing in the air
 * and the rails round a stairwell. Pure geometry in a building's own frame (metres from its anchor cell's centre, y from
 * its datum), written as ordinary block parts, so expansion, collision, the navmesh, faces and the server see blocks as
 * they always have. building.ts's derive calls these; nothing here knows about maps.
 *
 * **The solid wedge** (decision 3 of docs/MAPMAKER_PARTS.md) is made of two things the engine already has: horizontal
 * courses that fill the wedge's volume (so it is solid: nothing hollow to stand in, shots and grenades stop in it, the
 * navmesh has no floor inside) and a tilted slab over them (the smooth sloped face you see and walk on; blocks tilt up
 * to 45°, BlockEntity.pitch/roll), with a board along each sloped end covering the courses' steps.
 */
import { SIDE_DIRS, type Side } from '../map/catalog.ts';
import { boxQuat, quatRotate } from '../map/geometry.ts';
import type { BuildingStair, SetPiecePart } from '../map/schema.ts';

/** A bay's size (m): half a cell. */
export const BAY = 4;
/** A storey's height (m): one level. */
export const STOREY = 4;
/** Wall thickness (m): the kit's (WALL_THICKNESS). */
export const BUILD_WALL = 0.5;
/** Floor and roof slab thickness (m): the kit's floorThickness. */
export const BUILD_SLAB = 0.5;

export const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
export type BlockPart = Extract<SetPiecePart, { kind: 'block' }>;
export type BlockRole = 'stone' | 'floor' | 'roof' | 'trim' | 'wood';

/** A block part: its bottom face's middle at (x, y, z), its size, a material role. */
export const block = (x: number, y: number, z: number, w: number, h: number, d: number, role: BlockRole, extra: Partial<BlockPart> = {}): BlockPart =>
  ({
    kind: 'block',
    position: [r3(x), r3(y), r3(z)],
    size: [r3(w), r3(h), r3(d)],
    yaw: 0,
    material: { role },
    tint: null,
    behaviour: 'solid',
    trigger: 'step',
    delaySeconds: 0.8,
    respawnSeconds: 8,
    health: 120,
    ...extra,
  }) as BlockPart;

/** The most a map's block may measure along and across (m; map/schema.ts BlockEntity `size`). */
export const BLOCK_LENGTH = 64;
/** And up (m): a post under what hangs high on a long building goes past it. */
export const BLOCK_HEIGHT = 32;
/**
 * A block as a map can hold it: one longer or wider than BLOCK_LENGTH (the floor, parapet or roof of a building more
 * than 16 bays long) is several equal ones, end to end. They lie in the plane the one would, turned and tilted with it,
 * and a texture lies in world metres (map/faces.ts flatOf), so nothing shows where they meet.
 */
export function blockLengths(q: BlockPart): BlockPart[] {
  const [w, h, d] = q.size;
  if (h > BLOCK_HEIGHT && !q.pitch && !q.roll) {
    // (Equal ones, one on the other, in whole centimetres as its foot and top are.)
    const n = Math.ceil(h / BLOCK_HEIGHT);
    const at = (i: number) => (i === n ? h : Math.round((h * i * 100) / n) / 100);
    return Array.from({ length: n }, (_, i) => blockLengths({ ...q, position: [q.position[0], r3(q.position[1] + at(i)), q.position[2]], size: [w, r3(at(i + 1) - at(i)), d] })).flat();
  }
  if (w <= BLOCK_LENGTH && d <= BLOCK_LENGTH) return [q];
  const spans = (len: number): [number, number][] => {
    const n = Math.ceil(len / BLOCK_LENGTH);
    const at = (i: number) => r3((len * i) / n) - len / 2;
    return Array.from({ length: n }, (_, i) => [at(i), at(i + 1)]);
  };
  const turn = boxQuat(q.yaw, q.pitch, q.roll);
  return spans(d).flatMap(([z0, z1]) =>
    spans(w).map(([x0, x1]) => {
      const to = quatRotate(turn, (x0 + x1) / 2, 0, (z0 + z1) / 2);
      // (To a tenth of a millimetre: a piece an odd number of millimetres long keeps both its ends.)
      const position = q.position.map((v, k) => Math.round((v + to[k]!) * 1e4) / 1e4 + 0) as [number, number, number];
      return { ...q, position, size: [r3(x1 - x0), h, r3(z1 - z0)] };
    }),
  );
}

/** A rectangle in plan (metres, the building's frame). */
export interface PlanRect {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

type V3 = readonly [number, number, number];

/**
 * A tilted slab whose top face's middle line runs from `a` to `b` (both on the same x, or the same z), `width` across
 * that line and `thick` deep under it. Tilted about x (a pitch: `along` z) or z (a roll: `along` x), at most 45°.
 */
export function slopeSlab(a: V3, b: V3, width: number, thick: number, along: 'x' | 'z', role: BlockRole): BlockPart {
  const dh = along === 'x' ? b[0] - a[0] : b[2] - a[2];
  const dy = b[1] - a[1];
  const len = Math.hypot(dh, dy);
  const t = Math.atan(dy / dh);
  const mid: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  // The slab's up (its own +y, turned): a pitch lifts its +z end, a roll its +x end (map/geometry.ts boxQuat).
  const up: V3 = along === 'x' ? [-Math.sin(t), Math.cos(t), 0] : [0, Math.cos(t), -Math.sin(t)];
  const c: V3 = [mid[0] - (up[0] * thick) / 2, mid[1] - (up[1] * thick) / 2, mid[2] - (up[2] * thick) / 2];
  const size: [number, number, number] = along === 'x' ? [len, thick, width] : [width, thick, len];
  return block(c[0], c[1] - thick / 2, c[2], size[0], size[1], size[2], role, along === 'x' ? { roll: r3(t) || undefined } : { pitch: r3(t) || undefined });
}

// ---------------------------------------------------------------- roofs

/** A pitched roof's pitch (gable and hip; a lean-to's is lower), and the most it rises over its roof slab (m). */
export const ROOF_PITCH = { gable: (35 * Math.PI) / 180, lean_to: (25 * Math.PI) / 180 } as const;
export const ROOF_MAX_RISE = STOREY - 0.5;
/** A course of the wedge's fill (m), the sloped skin's thickness, the barge boards. */
const COURSE = 0.5;
const SKIN = 0.25;
const BARGE = { inset: 0.2, depth: 0.45, proud: 0.04 } as const;
/** The lining right under a gable's or a lean-to's skin (m): its top so far inside the skin, its low end behind the skin's, its ends before the courses'. */
const LINING = { into: 0.02, back: 0.005, proud: 0.02 } as const;
/** How thick the last strip of a lean-to's high wall is, up to the skin (m). */
export const ROOF_STRIP = 0.16;
/**
 * A hip roof's slopes narrow upward, and only boxes are to be had: each is laid in strips so `deep` (m; at most `most` of
 * them), as wide as the slope is at `wide` of their depth. Over it their corners stand out across the hip line, under it
 * they fall short of it: a board along each hip line covers both, `side` past the furthest corner, `clear` over the highest
 * (nearer to its top they would shine through it from afar: LEVEL_DEPTH_BIAS), and so far `into` the slopes at its edges.
 * `lap`: how far a strip runs on into the next one up (slopeStrips).
 */
const HIP = { deep: 0.5, most: 12, wide: 0.6, lap: 0.003, side: 0.02, clear: 0.05, into: 0.03 } as const;

/** How high a roof of `kind` over a rect rises (m over its slab): the pitch over half the short span (a lean-to: all of it), capped under a storey. */
export function roofRise(kind: 'gable' | 'hip' | 'lean_to' | 'cone', r: PlanRect): number {
  const span = Math.min(r.x1 - r.x0, r.z1 - r.z0);
  // (A dome's finial stands 0.5 m over it: all of it under a storey.)
  if (kind === 'cone') return Math.min(span / 2 - 0.1, ROOF_MAX_RISE - 0.5);
  if (kind === 'lean_to') return Math.min(span * Math.tan(ROOF_PITCH.lean_to), ROOF_MAX_RISE);
  return Math.min((span / 2) * Math.tan(ROOF_PITCH.gable), ROOF_MAX_RISE);
}

/**
 * A roof of the solid wedge over one rectangle of a storey's roofed bays, standing on its roof slab's top at `base`:
 * gable (the ridge along the longer side), hip (sloped on all four sides; a square one is a pyramid), lean-to (one
 * slope across the shorter span, rising to the north or east side) or cone (a dome on the rect's
 * middle). Everything stays inside the rect (what collides stays in the piece's footprint).
 *
 * `older` (building.ts deriveStored): a gable or a lean-to as it was made until 2026-12-24, without the lining under its
 * skin and without the last strip of a lean-to's high wall (one saw right through the roof under the boards, by a step
 * beside each course of the fill, and along a lean-to's whole high side); a hip as it was made until 2026-12-25, in four
 * strips a side as wide as the slope is at their lower edge, whose corners stood out over the slope beside them like the
 * teeth of a saw, by a metre on a house 8 m deep; a dome as it was made until 2026-12-31 (starDome).
 */
export function roofShape(kind: 'gable' | 'hip' | 'lean_to' | 'cone', outer: PlanRect, base: number, older = false): BlockPart[] {
  // (A centimetre in from the outline: rounding to the millimetre never takes a corner out of the footprint.)
  const r: PlanRect = { x0: outer.x0 + 0.01, x1: outer.x1 - 0.01, z0: outer.z0 + 0.01, z1: outer.z1 - 0.01 };
  if (kind === 'cone') return older ? starDome(r, base) : dome(r, base);
  const out: BlockPart[] = [];
  // u: along the ridge (the longer side), v: across it (the slope). `x` ridges run along x.
  const alongX = r.x1 - r.x0 >= r.z1 - r.z0;
  const [u0, u1, v0, v1] = alongX ? [r.x0, r.x1, r.z0, r.z1] : [r.z0, r.z1, r.x0, r.x1];
  const span = v1 - v0;
  const rise = roofRise(kind, r);
  const lean = kind === 'lean_to';
  const half = lean ? span : span / 2;
  const hip = kind === 'hip';
  // A point (u, y, v) in the frame, and a box from u, v ranges.
  const P = (u: number, y: number, v: number): V3 => (alongX ? [u, y, v] : [v, y, u]);
  const box = (ua: number, ub: number, va: number, vb: number, y0: number, y1: number, role: BlockRole) =>
    alongX ? block((ua + ub) / 2, y0, (va + vb) / 2, ub - ua, y1 - y0, vb - va, role) : block((va + vb) / 2, y0, (ua + ub) / 2, vb - va, y1 - y0, ub - ua, role);
  const slopeAxis: 'x' | 'z' = alongX ? 'z' : 'x';
  const hipAxis: 'x' | 'z' = alongX ? 'x' : 'z';
  const pitch = Math.atan(rise / half);
  const lift = SKIN / Math.cos(pitch);
  // The fill: courses, each as wide as the slope leaves room for at its top (2 cm under the skin). A gable's and a
  // lean-to's show at their ends (and a lean-to's on its high side): wall there, so they take the walls' material
  // (MapMaker 3.0); a hip's are all under its skin and keep the roof's.
  const fill: BlockRole = hip ? 'roof' : 'stone';
  const n = Math.ceil(rise / COURSE - 1e-6);
  let filled = base;
  for (let k = 0; k < n; k++) {
    const yb = base + k * COURSE;
    const yt = Math.min(base + (k + 1) * COURSE, base + rise);
    const f = (yt - base) / rise;
    const inset = half * f + 0.02;
    const [va, vb] = lean ? [v0 + inset, v1] : [v0 + inset, v1 - inset];
    const [ua, ub] = hip ? [u0 + inset, u1 - inset] : [u0 + BARGE.inset / 2, u1 - BARGE.inset / 2];
    if (vb - va < 0.1 || ub - ua < 0.1) continue;
    out.push(box(ua, ub, va, vb, yb, yt, fill));
    filled = yt;
  }
  // The skin: a tilted slab on each slope (a hip's in strips, HIP).
  const strips = !hip ? 1 : older ? 4 : Math.min(HIP.most, Math.ceil(half / HIP.deep - 1e-6));
  const inset = (j: number): number => (2 * half * (j + (older ? 0 : HIP.wide))) / strips;
  const faces: { from: number; dir: 1 | -1 }[] = lean ? [{ from: v0, dir: 1 }] : [{ from: v0, dir: 1 }, { from: v1, dir: -1 }];
  // (A slope of a hip: from the middle of its eaves up to its ridge or its tip.)
  const cut = (at: (out: number, y: number) => V3, wide: number, axis: 'x' | 'z') => slopeStrips(at(0, base + lift), at(half, base + rise + lift), wide, axis, strips, inset);
  for (const face of faces) {
    if (hip && !older) {
      out.push(...cut((v, y) => P((u0 + u1) / 2, y, face.from + face.dir * v), u1 - u0, slopeAxis));
      continue;
    }
    for (let j = 0; j < strips; j++) {
      // (A lean-to's high edge is the outline: its slab ends short of it by what its thickness reaches past its top line.)
      const fb = j === strips - 1 && lean ? 1 - (SKIN * Math.sin(pitch)) / half : (j + 1) / strips;
      const fa = j / strips;
      const va = face.from + face.dir * half * fa;
      const vb = face.from + face.dir * half * fb;
      const w = hip ? u1 - u0 - inset(j) : u1 - u0;
      if (w < 0.1) continue;
      const um = (u0 + u1) / 2;
      out.push(slopeSlab(P(um, base + rise * fa + lift, va), P(um, base + rise * fb + lift, vb), w, SKIN, slopeAxis, 'roof'));
    }
  }
  if (hip) {
    // The hip ends: the same slope along the ridge, in the same strips.
    for (const [from, dir] of [
      [u0, 1],
      [u1, -1],
    ] as const) {
      if (!older) {
        out.push(...cut((u, y) => P(from + dir * u, y, (v0 + v1) / 2), span, hipAxis));
        continue;
      }
      for (let j = 0; j < strips; j++) {
        const [fa, fb] = [j / strips, (j + 1) / strips];
        const w = span - inset(j);
        if (w < 0.1) continue;
        const vm = (v0 + v1) / 2;
        out.push(slopeSlab(P(from + dir * half * fa, base + rise * fa + lift, vm), P(from + dir * half * fb, base + rise * fb + lift, vm), w, SKIN, hipAxis, 'roof'));
      }
    }
  } else {
    // Barge boards along each sloped end, over the courses' steps.
    for (const u of [u0 + BARGE.inset / 2, u1 - BARGE.inset / 2]) {
      for (const face of faces) {
        const f = lean ? 1 - (BARGE.depth * Math.sin(pitch)) / half : 1;
        const top = base + rise * f + lift + BARGE.proud;
        out.push(slopeSlab(P(u, base + lift + BARGE.proud, face.from), P(u, top, face.from + face.dir * half * f), BARGE.inset, BARGE.depth, slopeAxis, 'trim'));
      }
    }
  }
  if (hip && !older) return [...out, ...hipLines({ u0, u1, v0, v1 }, base, half, rise, strips, P, box)];
  // A ridge cap where two slopes meet along a line.
  const ridge = hip ? u1 - u0 - span : u1 - u0;
  if (!lean && ridge > 0.2) {
    const vm = (v0 + v1) / 2;
    const um = (u0 + u1) / 2;
    out.push(box(um - ridge / 2, um + ridge / 2, vm - 0.16, vm + 0.16, base + rise + lift - 0.08, base + rise + lift + 0.1, 'trim'));
  }
  if (older) return out;
  // (2026-12-24, GABLE-STEPS) The lining: a slab of the wall's material under each slope's skin, as deep as the courses'
  // steps go (a course under 10 cm wide is left out), so that nothing is open beside or over them. It shows at the ends as a
  // band under the boards and closes the eaves under the skin's lower edge. Last, so the other parts keep the numbers their
  // paint is held by. (Not courses that reach up into the skin: the level is drawn a hair behind what stands on it, by a
  // pixel's depth on a slope (LEVEL_DEPTH_BIAS), and from 20 m on what lies 3 cm under a roof's top shines through it.)
  const [sin, cos, tan] = [Math.sin(pitch), Math.cos(pitch), rise / half];
  const deep = COURSE * cos + 0.1 * sin + LINING.into;
  // Its low end stays inside the roof slab it reaches into, 5 cm from the ceiling under that; on a flat slope it starts further up.
  const low = Math.max((SKIN - LINING.into) * sin + LINING.back * cos, (deep * cos - (BUILD_SLAB - 0.05) - LINING.into / cos) / tan);
  // At a ridge the two cross, as the skins do. On a lean-to's high side it stops inside the wall.
  const high = lean ? half - deep * sin - 0.01 : half;
  const at = (v: number): number => base + LINING.into / cos + v * tan;
  const um = (u0 + u1) / 2;
  for (const face of faces) out.push(slopeSlab(P(um, at(low), face.from + face.dir * low), P(um, at(high), face.from + face.dir * high), u1 - u0 - BARGE.inset + 2 * LINING.proud, deep, slopeAxis, fill));
  if (lean) out.push(box(u0 + BARGE.inset / 2, u1 - BARGE.inset / 2, v1 - ROOF_STRIP, v1, filled, base + rise, fill));
  return out;
}

/**
 * A hip's slope from `a` at the eaves up to `b`, `wide` there, in `n` strips across, the next one up each narrower
 * (`inset`: by how much, all told). They are cut from one slab and kept to a hundredth of a millimetre, so their tops lie
 * in one plane, and each runs on by HIP.lap into the next one up. Laid one by one on whole millimetres, some stood up to
 * 0.9 mm over the one below them or as far apart: from above, those edges and slits, in the shade, showed as rows of dark
 * dots on a light roof.
 */
function slopeStrips(a: V3, b: V3, wide: number, axis: 'x' | 'z', n: number, inset: (j: number) => number): BlockPart[] {
  const slab = slopeSlab(a, b, wide, SKIN, axis, 'roof');
  const [k, across] = axis === 'x' ? ([0, 2] as const) : ([2, 0] as const);
  const r5 = (v: number): number => Math.round(v * 1e5) / 1e5 + 0;
  const tilt = r5(Math.atan((b[1] - a[1]) / (b[k] - a[k])));
  const turn = axis === 'x' ? { roll: tilt } : { pitch: tilt };
  const q = boxQuat(0, turn.pitch, turn.roll);
  const long = Math.hypot(b[k] - a[k], b[1] - a[1]);
  // (The slab's own middle, not rounded: its top's is halfway from `a` to `b`.)
  const down = quatRotate(q, 0, -SKIN / 2, 0);
  const mid = a.map((v, i) => (v + b[i]!) / 2 + down[i]!);
  const out: BlockPart[] = [];
  for (let j = 0; j < n; j++) {
    const w = wide - inset(j);
    if (w < 0.1) continue;
    const [from, to] = [(long * j) / n, (long * (j + 1)) / n + (j + 1 < n ? HIP.lap : 0)];
    // Along the slope from its middle: its own axis runs up it where it rises that way, else down.
    const along = Math.sign(tilt) * ((from + to - long) / 2);
    const off = quatRotate(q, axis === 'x' ? along : 0, 0, axis === 'x' ? 0 : along);
    const size: [number, number, number] = [0, SKIN, 0];
    size[k] = r3(to - from);
    size[across] = r3(w);
    out.push({ ...slab, ...turn, position: [r5(mid[0]! + off[0]), r5(mid[1]! + off[1] - SKIN / 2), r5(mid[2]! + off[2])], size });
  }
  return out;
}

/**
 * (2026-12-25, HIP-TEETH) What closes a hip roof where its slopes meet: a board along each hip line, from the eaves'
 * corners up to the ends of the ridge; the cap along the ridge, as wide as they are, and past both ends so far that they
 * run into it before they cross (a pyramid's is a square on its tip); and the foot, a flat course over the whole roof, up
 * to the skin's edge at the eaves: it shuts the slit under that, and the boards end on its corners. `half`, `rise`: in
 * from the eaves to the ridge, and up; `strips`: a slope's.
 */
function hipLines(
  { u0, u1, v0, v1 }: { u0: number; u1: number; v0: number; v1: number },
  base: number,
  half: number,
  rise: number,
  strips: number,
  P: (u: number, y: number, v: number) => V3,
  box: (ua: number, ub: number, va: number, vb: number, y0: number, y1: number, role: BlockRole) => BlockPart,
): BlockPart[] {
  const tan = rise / half;
  const pitch = Math.atan(tan);
  const eaves = base + SKIN / Math.cos(pitch);
  const deep = half / strips;
  // Half as wide as a board is, its top over the hip line, its underside under it (the slopes fall away to both sides).
  const side = Math.max(HIP.wide, 1 - HIP.wide) * deep * Math.SQRT1_2 + HIP.side;
  const top = ((1 - HIP.wide) * deep * tan) / 2 + HIP.clear;
  const under = side * tan * Math.SQRT1_2 + HIP.into;
  // It rises along the diagonal of the plan. (Its lower end square to that: it starts where its corners are inside the outline.)
  const [t0, t1] = [side, half * Math.SQRT2];
  const tilt = Math.atan(tan * Math.SQRT1_2);
  const thick = (top + under) * Math.cos(tilt);
  const out: BlockPart[] = [];
  for (const [u, du] of [
    [u0, 1],
    [u1, -1],
  ] as const) {
    for (const [v, dv] of [
      [v0, 1],
      [v1, -1],
    ] as const) {
      const [dx, , dz] = P(du, 0, dv);
      const yaw = Math.atan2(dx, dz);
      const turn = boxQuat(yaw, tilt);
      const to = quatRotate(turn, 0, thick / 2, 0);
      const t = ((t0 + t1) / 2) * Math.SQRT1_2;
      const mid = P(u + du * t, eaves + t * tan + top, v + dv * t);
      out.push(block(mid[0] - to[0], mid[1] - to[1] - thick / 2, mid[2] - to[2], 2 * side, thick, (t1 - t0) / Math.cos(tilt), 'trim', { yaw: r3(yaw), pitch: r3(tilt) || undefined }));
    }
  }
  const [um, vm] = [(u0 + u1) / 2, (v0 + v1) / 2];
  const ridge = (u1 - u0) / 2 - half;
  const [long, wide] = [ridge + side * Math.SQRT2, ridge > 0.1 ? side : side * Math.SQRT2];
  // (Its top 2 cm over theirs.)
  out.push(box(um - long, um + long, vm - wide, vm + wide, eaves + rise - wide * tan - HIP.into, eaves + rise + top + 0.02, 'trim'));
  // (Out to the outline, in one plane with the roof slab under it.)
  out.push(box(u0 - 0.01, u1 + 0.01, v0 - 0.01, v1 + 0.01, base, eaves + 0.02, 'roof'));
  return out;
}

/**
 * (2026-12-25, GABLE-FOOT) What closes the ends of a gable's or a lean-to's barge board `q`, in the piece's frame. Drawn
 * only, with the building's trim and in the board's own look (map/setPieces.ts): no part, so no number changes and no shot
 * or body meets anything new. A board is cut square to its slope: under that cut, at the eaves, one looked past it at the
 * dark low end of the skin, and at a lean-to's high wall the skin's end stood out past the board. An upright block there, as
 * thick as the board and in its planes, takes it on to the outline. Empty: `q` is none of these boards (nothing else of a
 * building slopes and is as thick and as deep).
 *
 * (HIP-TEETH) A hip's board, the one kind of part of its roof that is both turned and tilted, has the same cut at its lower
 * end, with the corners of the skin's strips under it: a block there down into the foot, a centimetre inside its sides.
 */
export function boardEnds(q: BlockPart, roof: 'gable' | 'lean_to' | 'hip'): BlockPart[] {
  if (roof === 'hip') {
    if (!q.yaw || !q.pitch) return [];
    const [wide, thick, long] = q.size;
    const [sin, cos] = [Math.sin(q.pitch), Math.cos(q.pitch)];
    const out = (-long * cos) / 2;
    const foot = q.position[1] + (thick - long * sin - thick * cos) / 2 - 0.05;
    return [block(q.position[0] + Math.sin(q.yaw) * out, foot, q.position[2] + Math.cos(q.yaw) * out, wide - 0.02, thick * cos + 0.05, thick * sin, 'trim', { yaw: q.yaw })];
  }
  const turn = q.pitch || q.roll || 0;
  const [k, across] = q.pitch ? ([2, 0] as const) : ([0, 2] as const);
  if (!turn || q.size[across] !== BARGE.inset || q.size[1] !== BARGE.depth) return [];
  // How far its cut reaches along and up, and half of how far the whole board does (it rises to +k for a turn above 0).
  const [deep, high] = [BARGE.depth * Math.sin(Math.abs(turn)), BARGE.depth * Math.cos(turn)];
  const [far, tall] = [(q.size[k] * Math.cos(turn) + deep) / 2, (q.size[k] * Math.sin(Math.abs(turn)) + high) / 2];
  const mid = q.position[1] + BARGE.depth / 2;
  const at = (end: 1 | -1, y: number): BlockPart => {
    const v = q.position[k] + end * Math.sign(turn) * (far - deep / 2);
    return k === 2 ? block(q.position[0], y, v, BARGE.inset, high, deep, 'trim') : block(v, y, q.position[2], deep, high, BARGE.inset, 'trim');
  };
  // (The low one starts at the board's lowest corner, inside the roof slab.)
  return [at(-1, mid - tall), ...(roof === 'lean_to' ? [at(1, mid + tall - high)] : [])];
}

/** A dome's rings of tilted panels: how many a ring, where the rings begin and end on its curve (degrees up from the foot), their thickness (m), and the rise from which there are more. */
const DOME = { small: 8, large: 12, rings: [0, 36, 70], thick: 0.4, from: 2.5 } as const;

/**
 * A dome on a rect's middle (DOME-STARS): two rings of tilted panels, a core in as many corners that stands on the
 * roof and closes them with its flat top (no hollow middle), a finial on it. Each panel is as wide as its ring is at the foot, so at its head it laps over the ones beside it by a few
 * centimetres and no joint stands open.
 */
function dome(r: PlanRect, base: number): BlockPart[] {
  const cx = (r.x0 + r.x1) / 2;
  const cz = (r.z0 + r.z1) / 2;
  const rise = roofRise('cone', r);
  const m = rise > DOME.from ? DOME.large : DOME.small;
  const half = Math.PI / m;
  // (The corners of the lowest ring stand 10 cm inside the rect.)
  const rad = (Math.min(r.x1 - r.x0, r.z1 - r.z0) / 2 - 0.1) * Math.cos(half);
  const top = Math.sin((DOME.rings[2] * Math.PI) / 180);
  const [foot, middle, head] = DOME.rings.map((deg) => [rad * Math.cos((deg * Math.PI) / 180), base + (rise * Math.sin((deg * Math.PI) / 180)) / top] as const) as [readonly [number, number], readonly [number, number], readonly [number, number]];
  const out: BlockPart[] = [];
  for (const [[r0, y0], [r1, y1]] of [[foot, middle], [middle, head]] as const) {
    const long = Math.hypot(r0 - r1, y1 - y0);
    const slope = Math.atan2(y1 - y0, r0 - r1);
    // Its middle, half its thickness in from the slope.
    const away = (r0 + r1) / 2 - (Math.sin(slope) * DOME.thick) / 2;
    const y = (y0 + y1) / 2 - (Math.cos(slope) * DOME.thick) / 2;
    // (A block tilts by 45° at most: a steeper panel is an upright one leaning in.)
    const steep = slope > Math.PI / 4;
    const [h, d] = steep ? [long, DOME.thick] : [DOME.thick, long];
    const pitch = r3(steep ? slope - Math.PI / 2 : slope);
    for (let q = 0; q < m; q++) {
      const yaw = 2 * half * q;
      out.push(block(cx - Math.sin(yaw) * away, y - h / 2, cz - Math.cos(yaw) * away, 2 * r0 * Math.tan(half), h, d, 'roof', { pitch, ...(q ? { yaw: r3(yaw) } : {}) }));
    }
  }
  // (Bars through the middle, each as wide as one side: together a flat with a side at every panel's head.)
  for (let q = 0; q < m / 2; q++) out.push(block(cx, base, cz, 2 * head[0] * Math.tan(half), head[1] - base, 2 * head[0], 'roof', q ? { yaw: r3(2 * half * q) } : {}));
  out.push(block(cx, base + rise, cz, 0.3, 0.5, 0.3, 'trim'));
  return out;
}

/** A dome as it was made until 2026-12-31 (roofShape's `older`), a heap of stars: courses of four squares turned by an eighth of a turn each, a finial on top. */
function starDome(r: PlanRect, base: number): BlockPart[] {
  const out: BlockPart[] = [];
  const cx = (r.x0 + r.x1) / 2;
  const cz = (r.z0 + r.z1) / 2;
  const rad = Math.min(r.x1 - r.x0, r.z1 - r.z0) / 2 - 0.1;
  const rise = roofRise('cone', r);
  const step = 0.4;
  const n = Math.ceil(rise / step - 1e-6);
  for (let k = 0; k < n; k++) {
    const yb = base + k * step;
    const yt = Math.min(yb + step, base + rise);
    const rr = rad * Math.sqrt(Math.max(0, 1 - ((yb - base) / rise) ** 2));
    // (A square's corners reach √2 of its half side: four of them turned make a round course inside rr.)
    const s = r3(rr * Math.SQRT2 * 0.98);
    if (s < 0.2) break;
    for (let q = 0; q < 4; q++) out.push(block(cx, yb, cz, s, yt - yb, s, 'roof', q ? { yaw: r3((q * Math.PI) / 8) } : {}));
  }
  out.push(block(cx, base + rise, cz, 0.3, 0.5, 0.3, 'trim'));
  return out;
}

// ---------------------------------------------------------------- fitted stairs

/** A straight flight's treads (16 × 0.25 m: under the 0.3 m a player steps up), its width. */
export const STAIR = { steps: 16, width: 3 } as const;
const RISE = STOREY / STAIR.steps;

/** What a stair's socket, exits and parts are worked out from: its kind, bottom bay and way up, and (v67) its options. */
export type StairShape = Pick<BuildingStair, 'kind' | 'bay' | 'dir'> & Partial<Pick<BuildingStair, 'turn' | 'long' | 'exit' | 'wide' | 'look' | 'open' | 'rails' | 'storeys'>>;
/** A ladder climbs up to this many storeys in one run (24 m; docs/MAPMAKER_SUPPORTS_LADDERS.md part B). */
export const LADDER_MAX_STOREYS = 6;
/** (v67) Kinds that turn (so can turn left), and kinds that can run over three bays. */
export const TURNING_STAIRS: ReadonlySet<BuildingStair['kind']> = new Set(['l', 'u', 'spiral']);
export const LONG_STAIRS: ReadonlySet<BuildingStair['kind']> = new Set(['straight', 'ramp']);
/** Bays a flight runs over: two, or (v67) three for a long straight stair or ramp. */
/** (v67) Kinds that can step off to a side at the top, from a landing in their top bay. */
export const SIDE_EXIT_STAIRS: ReadonlySet<BuildingStair['kind']> = new Set(['straight']);
/**
 * Its landing: the whole third bay of a long stair, so the flight keeps its 0.5 m treads over the first two (a flight
 * squeezed to make room in two bays had treads under 0.4 m, which the navmesh reads as a ledge: no bot climbed it).
 */
const SIDE_LANDING = BAY;
/** (v67) Kinds that can be two bays wide (the bay and the one to the right of `dir`, one flight across both). */
export const WIDE_STAIRS: ReadonlySet<BuildingStair['kind']> = new Set(['straight', 'ramp']);
/** Whether a stair is two bays wide. */
export const isWide = (s: StairShape): boolean => !!s.wide && WIDE_STAIRS.has(s.kind);
/** Whether a stair steps off to a side: a long straight one with `exit` set (a wide one goes straight on). */
export const sideExit = (s: StairShape): 'left' | 'right' | null => (s.kind === 'straight' && s.long && s.exit && !s.wide ? s.exit : null);
const runBays = (s: StairShape): number => (s.long && LONG_STAIRS.has(s.kind) ? 3 : 2);
/** −1 when it turns left (v67), else 1: the hand `rx, ry` point to. */
const hand = (s: Pick<StairShape, 'turn'> & { kind?: BuildingStair['kind'] }): 1 | -1 => (s.turn === 'left' && (!s.kind || TURNING_STAIRS.has(s.kind)) ? -1 : 1);

/** A stair's bottom bay, `dir` and the hand it turns to (right of `dir`: east of north; v67 left when it turns left), as bay steps. */
function frame(s: Pick<StairShape, 'bay' | 'dir' | 'turn'> & { kind?: BuildingStair['kind'] }): { x: number; y: number; dx: number; dy: number; rx: number; ry: number } {
  const [x, y] = s.bay.split(',').map(Number) as [number, number];
  const [dx, dy] = SIDE_DIRS[s.dir];
  const m = hand(s);
  return { x, y, dx, dy, rx: dy * m, ry: -dx * m };
}

/**
 * The bays a stair's socket takes (frame, the bottom one first; MapMaker 2b). A straight flight or ramp: its bay and the
 * next one along `dir` (1 × 2). An L: those and the bay right of the top one (its second flight turns right). A U: 2 × 2,
 * up its bay's column and back down the one to its right. A spiral: 2 × 2 round the corner they share, three quarters
 * of a turn through its bay, the one ahead and the one ahead-right; the fourth (right of its bay) is where you step on
 * and, on the floor above, where you arrive. A ladder: its one bay. (Each flight 3 m wide, so a bot fits on it: the
 * navmesh keeps 0.8 m off every edge.)
 */
export function socketBays(s: StairShape): [number, number][] {
  const { x, y, dx, dy, rx, ry } = frame(s);
  switch (s.kind) {
    case 'ladder':
      return [[x, y]];
    case 'l':
      return [[x, y], [x + dx, y + dy], [x + dx + rx, y + dy + ry]];
    case 'u':
    case 'spiral':
      return [[x, y], [x + dx, y + dy], [x + dx + rx, y + dy + ry], [x + rx, y + ry]];
    default: {
      const col: [number, number][] = runBays(s) === 3 ? [[x, y], [x + dx, y + dy], [x + 2 * dx, y + 2 * dy]] : [[x, y], [x + dx, y + dy]];
      // (v67) Two bays wide: its own column first, then the one to its right.
      return isWide(s) ? [...col, ...col.map(([a, c]): [number, number] => [a + rx, c + ry])] : col;
    }
  }
}

/** The socket bays open over a stair on the storey above (its stairwell): all of them but a spiral's way in, where you arrive. */
export function wellBays(s: StairShape): [number, number][] {
  const bays = socketBays(s);
  return s.kind === 'spiral' ? bays.slice(0, 3) : bays;
}

/** The socket bay a stair's top step is in (you step off it onto the floor above, through that bay's side). */
export function stairTopBay(s: StairShape): [number, number] {
  const bays = socketBays(s);
  if (s.kind === 'u') return bays[3]!;
  if (s.kind === 'spiral') return bays[2]!;
  if (isWide(s)) return bays[runBays(s) - 1]!;
  return bays[bays.length - 1]!;
}

/**
 * Where you step onto a stair from (MapMaker 2b's Walkable check): a flight, a ramp, an L or a U from the bay behind its
 * bottom one, through that side (the first tread starts at the back edge: from beside it, its first treads are too close to
 * the wall for a bot's 0.8 m); a spiral from the fourth bay of its socket; a ladder from its own bay.
 */
export function stairApproach(s: StairShape): { bay: [number, number]; side: 'N' | 'E' | 'S' | 'W' | null } {
  const { x, y, dx, dy, rx, ry } = frame(s);
  if (s.kind === 'ladder') return { bay: [x, y], side: null };
  if (s.kind === 'spiral') return { bay: [x + rx, y + ry], side: null };
  const back = (Object.keys(SIDE_DIRS) as ('N' | 'E' | 'S' | 'W')[]).find((k) => SIDE_DIRS[k][0] === -dx && SIDE_DIRS[k][1] === -dy)!;
  return { bay: [x - dx, y - dy], side: back };
}

/** Where a stair arrives on the storey above (MapMaker 2b's exits), as bays to try in order; flights alone fall back to the sides. */
export function stairExits(s: StairShape): [number, number][] {
  const { x: bx, y: by, dx, dy, rx, ry } = frame(s);
  const [tx, ty] = stairTopBay(s);
  switch (s.kind) {
    case 'l':
      // Right of its top bay (the second flight's way).
      return [[tx + rx, ty + ry]];
    case 'u':
      // Behind the bay its second flight comes back down to.
      return [[tx - dx, ty - dy]];
    case 'ramp':
      return [[tx + dx, ty + dy]];
    case 'spiral':
      // Over its way in, the fourth bay of its socket.
      return [[bx + rx, by + ry]];
    case 'ladder':
    case 'straight':
    default: {
      // Straight on past the top, else beside the top (either hand), else beside the bottom (phase 1's landing).
      // (v67) A flight that steps off to a side: that side of its top bay first.
      const off = sideExit(s);
      const side: [number, number][] = off ? [off === 'left' ? [tx - rx, ty - ry] : [tx + rx, ty + ry]] : [];
      return [
        ...side,
        [tx + dx, ty + dy],
        [tx - rx, ty - ry],
        [tx + rx, ty + ry],
        [bx - rx, by - ry],
        [bx + rx, by + ry],
      ];
    }
  }
}

/** (v67) The second bay a two-bay-wide stair steps off into at its top: past the top of its right column. Null: not wide. */
export function wideExit(s: StairShape): [number, number] | null {
  if (!isWide(s)) return null;
  const { dx, dy, rx, ry } = frame(s);
  const [tx, ty] = stairTopBay(s);
  return [tx + dx + rx, ty + dy + ry];
}

/** Kinds a stair can change to keeping its socket and where it arrives ("Change stair type offers only kinds with the same exits"). */
export function sameExitKinds(kind: BuildingStair['kind']): BuildingStair['kind'][] {
  if (kind === 'straight' || kind === 'ramp') return ['straight', 'ramp'];
  return [kind];
}

/** A flight widened to the bay line on a side, where another flight is beside it (stairJoins). */
export type StairJoin = { left: boolean; right: boolean };
/**
 * Which of a storey's stairs join into one wide flight (owner, 2026-12-12: stairs side by side "would just join into a
 * wider staircase"): a straight flight or a ramp with another of the same kind, climbing the same way and as long, with
 * the same treads (open or solid), in the bay beside it, left or right of the way it climbs (a two-bay-wide one counts
 * both its bays). One that steps off to a side stays apart. Each widens to the bay line on that side and has no handrail
 * there, so they read as one staircase; each stays its own stair (pick, turn or erase one and the rest narrow again).
 * Keyed by the stair's bay. Derived, nothing stored.
 */
export function stairJoins(stairs: readonly StairShape[]): Map<string, StairJoin> {
  const out = new Map<string, StairJoin>();
  const can = stairs.filter((s) => (s.kind === 'straight' || s.kind === 'ramp') && !sideExit(s));
  // Every bottom bay a flight covers (a wide one two), to its stair.
  const at = new Map<string, StairShape>();
  const col = (s: StairShape, k: number): string => {
    const f = frame({ bay: s.bay, dir: s.dir });
    return `${f.x + f.rx * k},${f.y + f.ry * k}`;
  };
  for (const s of can) for (let k = 0; k < (isWide(s) ? 2 : 1); k++) at.set(col(s, k), s);
  for (const s of can) {
    const beside = (k: number): boolean => {
      const n = at.get(col(s, k));
      return !!n && n !== s && n.kind === s.kind && n.dir === s.dir && !!n.long === !!s.long && !!n.open === !!s.open;
    };
    const j = { left: beside(-1), right: beside(isWide(s) ? 2 : 1) };
    if (j.left || j.right) out.set(s.bay, j);
  }
  return out;
}

/** (v67) Kinds that can stand over the same stair on the storey below (a stair tower, a fire escape): each arrives where the next one is stepped onto. */
export const STACKING_STAIRS: ReadonlySet<BuildingStair['kind']> = new Set(['u', 'spiral']);

/**
 * A stair's parts on a storey whose floor is at y0 (frame), and its top step (what you step off onto the floor above from).
 * `hang`: it stands over the stairwell of a stair below, so nothing of it reaches down to the floor line (its flights are
 * slabs, its landing a deck, a spiral's treads boards): the flight under it keeps its headroom.
 * `join`: a straight flight or ramp widened to the bay line on a side, with no handrail there (stairJoins).
 */
export function stairLayout(s: StairShape, y0: number, hang = false, join?: StairJoin, older = false): { parts: SetPiecePart[]; top: { min: [number, number, number]; max: [number, number, number] } } {
  const [bx, by] = s.bay.split(',').map(Number) as [number, number];
  const [cx, cz] = [bx * BAY - BAY / 2, by * BAY - BAY / 2];
  const [dx, dz] = SIDE_DIRS[s.dir];
  const m = hand(s);
  const [rx, rz] = [dz * m, -dx * m];
  // (v67) Its look: stone, wood or metal (the trim role's dark metal).
  const ROLE: BlockRole = s.look === 'wood' ? 'wood' : s.look === 'metal' ? 'trim' : 'stone';
  const open = !!s.open;
  const RAIL = { h: 0.95, t: 0.1 } as const;
  const RAIL_ROLE: BlockRole = s.look === 'wood' ? 'wood' : 'trim';
  // u: along `dir` from the bottom bay's back edge; v: to the right of `dir` (the left when it turns left).
  const [ox, oz] = [cx - (dx * BAY) / 2, cz - (dz * BAY) / 2];
  const P = (u: number, v: number): [number, number] => [ox + dx * u + rx * v, oz + dz * u + rz * v];
  const parts: SetPiecePart[] = [];
  let top: { min: [number, number, number]; max: [number, number, number] } | null = null;
  const lbox = (u0: number, u1: number, v0: number, v1: number, ya: number, yb: number, role: BlockRole = ROLE) => {
    const [x, z] = P((u0 + u1) / 2, (v0 + v1) / 2);
    const [w, d] = dx !== 0 ? [u1 - u0, v1 - v0] : [v1 - v0, u1 - u0];
    const b = block(x, y0 + ya, z, w, yb - ya, d, role);
    parts.push(b);
    top = { min: [r3(x - w / 2), r3(y0 + yb - RISE), r3(z - d / 2)], max: [r3(x + w / 2), r3(y0 + yb), r3(z + d / 2)] };
    return b;
  };
  /**
   * A tilted bar whose top runs from (u0, ha) to (u1, hb) at `v` (or along v at `u` when `across`): stringers and
   * handrails. Cut square to its slope, its foot stands out over its top's upper end: `within`, it ends that much
   * sooner, and 5 mm (its angle is kept to a thousandth), so that all of it stays short of `u1`.
   */
  const sloped = (u0: number, ha: number, to: number, high: number, v: number, width: number, thick: number, across: boolean, role: BlockRole, within = false) => {
    const back = within ? (thick * (high - ha)) / Math.hypot(to - u0, high - ha) + 0.005 : 0;
    const u1 = to - Math.sign(to - u0) * back;
    const hb = high - (back * (high - ha)) / Math.abs(to - u0);
    const [ax, az] = across ? P(v, u0) : P(u0, v);
    const [bx2, bz2] = across ? P(v, u1) : P(u1, v);
    parts.push(slopeSlab([ax, y0 + ha, az], [bx2, y0 + hb, bz2], width, thick, Math.abs(bx2 - ax) > Math.abs(bz2 - az) ? 'x' : 'z', role));
  };
  /** (v67) A landing: solid to the floor, or (open treads) a deck on four posts. */
  const landing = (u0: number, u1: number, v0: number, v1: number, h: number) => {
    if (hang) return void lbox(u0, u1, v0, v1, h - 0.2, h);
    if (!open) return void lbox(u0, u1, v0, v1, 0, h);
    for (const [u, v] of [[u0 + 0.1, v0 + 0.1], [u0 + 0.1, v1 - 0.1], [u1 - 0.1, v0 + 0.1], [u1 - 0.1, v1 - 0.1]] as const) lbox(u - 0.08, u + 0.08, v - 0.08, v + 0.08, 0, h - 0.2);
    lbox(u0, u1, v0, v1, h - 0.2, h);
  };
  /** A flight of `n` treads from (u, v) to (u + n·du, …), its first tread's top at `h0`, each RISE higher; slabs where `slab(i)`. */
  /**
   * `reach`: where the last tread ends instead (over a wall's line, onto the floor beyond). `edge`: its far end is the
   * bay line, which may be the building's edge: nothing of it reaches over that (its last tread's near line is on a
   * 2 mm grid, so its middle and size are whole millimetres; what slopes under and over it ends short).
   */
  const flight = (n: number, uFrom: number, du: number, v0: number, v1: number, h0: number, slab: (i: number) => boolean = () => false, across = false, reach?: number, edge = false) => {
    for (let i = 0; i < n; i++) {
      const h = h0 + i * RISE;
      // (v67 open treads: a 0.12 m board each, the flight's stringers under them.)
      const bottom = open ? h - 0.12 : slab(i) || hang ? h - 0.4 : 0;
      // (A long flight's near line to the nearest 2 mm, as since v67; the others' a hair into the tread before.)
      const a = i !== n - 1 || (!s.long && !edge) ? uFrom + i * du : (s.long ? Math.round : Math.floor)((uFrom + i * du) * 500) / 500;
      const b = i === n - 1 && reach !== undefined ? reach : uFrom + (i + 1) * du;
      if (!across) lbox(Math.min(a, b), Math.max(a, b), v0, v1, bottom, h);
      else lbox(v0, v1, Math.min(a, b), Math.max(a, b), bottom, h);
    }
    const kept = top;
    const uEnd = reach ?? uFrom + n * du;
    // (v67) Open treads: two stringers under the boards, from the second tread's front to the last one's back.
    if (open && n > 1) for (const v of [v0 + 0.2, v1 - 0.2]) sloped(uFrom + du, h0 - 0.12, uEnd, h0 + (n - 1) * RISE - 0.12, v, 0.12, 0.22, across, ROLE, edge);
    // (v67) Handrails: a rail 0.95 m over the treads down each side, a post at each end.
    if (s.rails)
      for (const v of [...(join?.left && !across ? [] : [v0 + 0.06]), ...(join?.right && !across ? [] : [v1 - 0.06])]) {
        sloped(uFrom, h0 - RISE / 2 + RAIL.h, uEnd, h0 + (n - 0.5) * RISE + RAIL.h, v, RAIL.t, RAIL.t, across, RAIL_ROLE, edge);
        const post = (u: number, base: number, upTo: number) => (across ? lbox(v - RAIL.t / 2, v + RAIL.t / 2, u - RAIL.t / 2, u + RAIL.t / 2, base, upTo, RAIL_ROLE) : lbox(u - RAIL.t / 2, u + RAIL.t / 2, v - RAIL.t / 2, v + RAIL.t / 2, base, upTo, RAIL_ROLE));
        const inset = Math.sign(du) * 0.1;
        post(uFrom + inset, h0, h0 - RISE / 2 + RAIL.h);
        post(uEnd - inset, h0 + (n - 1) * RISE, h0 + (n - 0.5) * RISE + RAIL.h);
      }
    top = kept;
  };
  const W = BUILD_WALL;
  // (v67) Across a flight: 3 m in its bay, or (two bays wide) on to 1.5 m short of the far side of the bay to its right.
  // (Joined to a flight beside it: on to the bay line on that side.)
  const [V0, V1] = [join?.left ? -BAY / 2 : -STAIR.width / 2, (isWide(s) ? BAY : 0) + (join?.right ? BAY / 2 : STAIR.width / 2)];
  switch (s.kind) {
    case 'ladder': {
      // Against the bay's far side, facing back into the bay (you climb toward `dir`).
      const reach = BAY / 2 - 0.35;
      // (One run through every storey it climbs: the floors it passes are open over its bay, a shaft.)
      const rise = STOREY * Math.max(1, Math.min(LADDER_MAX_STOREYS, s.storeys ?? 1));
      parts.push({ kind: 'ladder', position: [r3(cx + dx * reach), r3(y0), r3(cz + dz * reach)], yaw: Math.atan2(-dx, -dz) + 0, height: rise, width: 0.9 } as SetPiecePart);
      const [px, pz] = [cx + dx * reach, cz + dz * reach];
      const [hw, hd] = dx !== 0 ? [0.15, 0.45] : [0.45, 0.15];
      top = { min: [r3(px - hw), r3(y0 + rise - RISE), r3(pz - hd)], max: [r3(px + hw), r3(y0 + rise), r3(pz + hd)] };
      break;
    }
    case 'l': {
      // Eight treads up its bay (3 m wide), a 3 × 3 m landing in the next, then seven treads to the right across the
      // bay right of that one, the last a slab over its far edge's wall line, onto the floor beyond.
      flight(8, W, 0.5, -1.5, 1.5, RISE);
      landing(W + 4, 2 * BAY - W, -1.5, 1.5, 9 * RISE);
      const t2 = (BAY + 2 - 1.5) / 7;
      flight(7, 1.5, t2, BAY + W, 2 * BAY - W, 10 * RISE, (i) => i === 6, true, BAY + 2);
      break;
    }
    case 'u': {
      // Eight treads up its bay, a landing across the far end of both columns (3 m deep), seven back down the bay to
      // its right, the last a slab over the back wall's line, onto the floor behind.
      // (Over the stairwell of the one below there is no floor before its first tread: a strip of deck from the bay line.)
      if (hang) lbox(0, W, -1.5, 1.5, -0.2, 0);
      flight(8, W, 0.5, -1.5, 1.5, RISE);
      landing(W + 4, 2 * BAY - W, -1.5, BAY + 1.5, 9 * RISE);
      flight(7, W + 4, -(W + 4) / 7, BAY - 1.5, BAY + 1.5, 10 * RISE, (i) => i === 6, false, 0);
      break;
    }
    case 'spiral': {
      // Sixteen treads in three quarters of a turn round a newel at the corner its four bays share: from the line
      // between its bay and the way in (the bay to its right), through its bay, the one ahead and the one ahead-right,
      // to the line back to the way in, over which you step off onto the floor. Each tread three rings, each as long as
      // its own outer arc (a wedge, near enough: catalog.ts spiral, the kit's that bots climb).
      const sweep = (3 * Math.PI) / 2;
      const d = sweep / STAIR.steps;
      const r0 = 0.15;
      const r1 = BAY - W - 0.25;
      const [ccx, ccz] = P(BAY, BAY / 2);
      parts.push(block(ccx, y0, ccz, 0.3, STOREY, 0.3, ROLE));
      // θ in the (u, v) frame (0 = along `dir`, π/2 = to the right), as a world direction.
      const world = (t: number): [number, number] => [dx * Math.cos(t) + rx * Math.sin(t), dz * Math.cos(t) + rz * Math.sin(t)];
      for (let k = 1; k <= STAIR.steps; k++) {
        const t = Math.PI + (k - 0.5) * d;
        const [ex, ez] = world(t);
        const a = Math.atan2(ez, ex);
        const h = k * RISE;
        for (let i = 0; i < 3; i++) {
          const ra = r0 + ((r1 - r0) * i) / 3;
          const rb = r0 + ((r1 - r0) * (i + 1)) / 3;
          const len = 2 * rb * Math.sin(d / 2) + 0.04;
          const rm = (ra + rb) / 2;
          parts.push(block(ccx + rm * ex, open || hang ? y0 + h - 0.12 : y0, ccz + rm * ez, len, open || hang ? 0.12 : h, rb - ra + 0.02, ROLE, { yaw: r3(-(a + Math.PI / 2)) }));
        }
        if (k === STAIR.steps) {
          const rm = (r0 + r1) / 2;
          const hw = (r1 - r0) / 2;
          const [mx, mz] = [ccx + rm * ex, ccz + rm * ez];
          top = { min: [r3(mx - hw), r3(y0 + h - RISE), r3(mz - hw)], max: [r3(mx + hw), r3(y0 + h), r3(mz + hw)] };
        }
      }
      break;
    }
    case 'ramp': {
      // The solid wedge: courses under a tilted slab from the back wall's inside face up to the far edge.
      const far = runBays(s) * BAY;
      const run = far - W;
      const tread = run / STAIR.steps;
      if (!open) for (let i = 1; i < STAIR.steps; i++) lbox(W + i * tread, W + (i + 1) * tread, V0, V1, 0, i * RISE - 0.04);
      const vm = (V0 + V1) / 2;
      const [ax, az] = P(W, vm);
      const [bx2, bz2] = P(far, vm);
      parts.push(slopeSlab([ax, y0, az], [bx2, y0 + STOREY, bz2], V1 - V0, SKIN, dx !== 0 ? 'x' : 'z', ROLE));
      if (s.rails) for (const v of [...(join?.left ? [] : [V0 + 0.06]), ...(join?.right ? [] : [V1 - 0.06])]) sloped(W, RAIL.h, far, STOREY + RAIL.h, v, RAIL.t, RAIL.t, false, RAIL_ROLE);
      const [tx, tz] = P(far - 0.25, vm);
      const [hw, hd] = dx !== 0 ? [0.25, (V1 - V0) / 2] : [(V1 - V0) / 2, 0.25];
      top = { min: [r3(tx - hw), r3(y0 + STOREY - RISE), r3(tz - hd)], max: [r3(tx + hw), r3(y0 + STOREY), r3(tz + hd)] };
      break;
    }
    case 'straight':
    default: {
      // From the inside face of a wall at the bottom bay's back edge toward `dir`, to the far edge of the next bay.
      const far = runBays(s) * BAY;
      const off = sideExit(s);
      if (off) {
        // (v67) Stepping off to a side: fifteen treads up its first two bays to a landing at the floor above's height
        // in its third, and a slab from the landing over that side's wall line, onto the floor beside it.
        const end = far - SIDE_LANDING;
        const n = STAIR.steps - 1;
        flight(n, W, Math.round(((end - W) / n) * 1000) / 1000, -STAIR.width / 2, STAIR.width / 2, RISE, undefined, false, end);
        landing(end, far, -STAIR.width / 2, STAIR.width / 2, STOREY);
        const [v0, v1] = off === 'left' ? [-BAY / 2, -STAIR.width / 2] : [STAIR.width / 2, BAY / 2];
        lbox(end, far, v0, v1, STOREY - 0.4, STOREY);
        break;
      }
      flight(STAIR.steps, W, (far - W) / STAIR.steps, V0, V1, RISE, undefined, false, s.long || !older ? far : undefined, !older);
    }
  }
  return { parts, top: top! };
}

// ---------------------------------------------------------------- supports and rails

/** Supports (MapMaker 2b; the sizes of phase 0's Add supports, timber or stone): post, beam, brace, footing (m). */
export const SUPPORT = { post: 0.3, beam: [0.3, 0.25] as const, brace: 0.16, footing: [0.7, 0.3] as const, kneeDrop: 3, braceClear: 2.25, knee: 1.2 } as const;

/** A rail along a stairwell's edge (the railing edge style's pieces on a thin block): from a to b along x or z, on the floor at y, `side` the floor's side of the line. */
export function stairRail(o: 'h' | 'v', line: number, a: number, b: number, side: 1 | -1, y: number, h: number): BlockPart {
  const t = 0.2;
  const [c0, c1] = side === 1 ? [line - t, line] : [line, line + t];
  const mid = (a + b) / 2;
  const across = (c0 + c1) / 2;
  const doorways = [{ style: 'railing', at: 0, half: r3(Math.max(0.5, (b - a) / 2)) }];
  return o === 'h' ? block(mid, y, across, b - a, h, t, 'stone', { doorways } as Partial<BlockPart>) : block(across, y, mid, t, h, b - a, 'stone', { doorways } as Partial<BlockPart>);
}
