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
 * slope across the shorter span, rising to the north or east side) or cone (drawn as a stepped dome on the rect's
 * middle). Everything stays inside the rect (what collides stays in the piece's footprint).
 */
export function roofShape(kind: 'gable' | 'hip' | 'lean_to' | 'cone', outer: PlanRect, base: number): BlockPart[] {
  // (A centimetre in from the outline: rounding to the millimetre never takes a corner out of the footprint.)
  const r: PlanRect = { x0: outer.x0 + 0.01, x1: outer.x1 - 0.01, z0: outer.z0 + 0.01, z1: outer.z1 - 0.01 };
  if (kind === 'cone') return dome(r, base);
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
  const lift = SKIN / Math.cos(Math.atan(rise / half));
  // The fill: courses, each as wide as the slope leaves room for at its top (2 cm under the skin).
  const n = Math.ceil(rise / COURSE - 1e-6);
  for (let k = 0; k < n; k++) {
    const yb = base + k * COURSE;
    const yt = Math.min(base + (k + 1) * COURSE, base + rise);
    const f = (yt - base) / rise;
    const inset = half * f + 0.02;
    const [va, vb] = lean ? [v0 + inset, v1] : [v0 + inset, v1 - inset];
    const [ua, ub] = hip ? [u0 + inset, u1 - inset] : [u0 + BARGE.inset / 2, u1 - BARGE.inset / 2];
    if (vb - va < 0.1 || ub - ua < 0.1) continue;
    out.push(box(ua, ub, va, vb, yb, yt, 'roof'));
  }
  // The skin: a tilted slab on each slope (a hip's in strips, each as long as the face is wide at its top).
  const strips = hip ? 4 : 1;
  const faces: { from: number; dir: 1 | -1 }[] = lean ? [{ from: v0, dir: 1 }] : [{ from: v0, dir: 1 }, { from: v1, dir: -1 }];
  for (const face of faces) {
    for (let j = 0; j < strips; j++) {
      // (A lean-to's high edge is the outline: its slab ends short of it by what its thickness reaches past its top line.)
      const fb = j === strips - 1 && lean ? 1 - (SKIN * Math.sin(Math.atan(rise / half))) / half : (j + 1) / strips;
      const fa = j / strips;
      const va = face.from + face.dir * half * fa;
      const vb = face.from + face.dir * half * fb;
      const w = hip ? u1 - u0 - 2 * half * fa : u1 - u0;
      if (w < 0.1) continue;
      const um = (u0 + u1) / 2;
      out.push(slopeSlab(P(um, base + rise * fa + lift, va), P(um, base + rise * fb + lift, vb), w, SKIN, slopeAxis, 'roof'));
    }
  }
  if (hip) {
    // The hip ends: the same slope along the ridge, in strips as wide as the end is at their top.
    for (const [from, dir] of [
      [u0, 1],
      [u1, -1],
    ] as const) {
      for (let j = 0; j < strips; j++) {
        const [fa, fb] = [j / strips, (j + 1) / strips];
        const w = span - 2 * half * fa;
        if (w < 0.1) continue;
        const vm = (v0 + v1) / 2;
        out.push(slopeSlab(P(from + dir * half * fa, base + rise * fa + lift, vm), P(from + dir * half * fb, base + rise * fb + lift, vm), w, SKIN, hipAxis, 'roof'));
      }
    }
  } else {
    // Barge boards along each sloped end, over the courses' steps.
    for (const u of [u0 + BARGE.inset / 2, u1 - BARGE.inset / 2]) {
      for (const face of faces) {
        const f = lean ? 1 - (BARGE.depth * Math.sin(Math.atan(rise / half))) / half : 1;
        const top = base + rise * f + lift + BARGE.proud;
        out.push(slopeSlab(P(u, base + lift + BARGE.proud, face.from), P(u, top, face.from + face.dir * half * f), BARGE.inset, BARGE.depth, slopeAxis, 'trim'));
      }
    }
  }
  // A ridge cap where two slopes meet along a line.
  const ridge = hip ? u1 - u0 - span : u1 - u0;
  if (!lean && ridge > 0.2) {
    const vm = (v0 + v1) / 2;
    const um = (u0 + u1) / 2;
    out.push(box(um - ridge / 2, um + ridge / 2, vm - 0.16, vm + 0.16, base + rise + lift - 0.08, base + rise + lift + 0.1, 'trim'));
  }
  return out;
}

/** A stepped dome on a rect's middle: courses of four squares turned by an eighth of a turn each, a finial on top. */
function dome(r: PlanRect, base: number): BlockPart[] {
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

/** A stair's bottom bay, `dir` and the right of `dir` (east of north), as bay steps. */
function frame(s: Pick<BuildingStair, 'bay' | 'dir'>): { x: number; y: number; dx: number; dy: number; rx: number; ry: number } {
  const [x, y] = s.bay.split(',').map(Number) as [number, number];
  const [dx, dy] = SIDE_DIRS[s.dir];
  return { x, y, dx, dy, rx: dy, ry: -dx };
}

/**
 * The bays a stair's socket takes (frame, the bottom one first; MapMaker 2b). A straight flight or ramp: its bay and the
 * next one along `dir` (1 × 2). An L: those and the bay right of the top one (its second flight turns right). A U: 2 × 2,
 * up its bay's column and back down the one to its right. A spiral: 2 × 2 round the corner they share, three quarters
 * of a turn through its bay, the one ahead and the one ahead-right; the fourth (right of its bay) is where you step on
 * and, on the floor above, where you arrive. A ladder: its one bay. (Each flight 3 m wide, so a bot fits on it: the
 * navmesh keeps 0.8 m off every edge.)
 */
export function socketBays(s: Pick<BuildingStair, 'kind' | 'bay' | 'dir'>): [number, number][] {
  const { x, y, dx, dy, rx, ry } = frame(s);
  switch (s.kind) {
    case 'ladder':
      return [[x, y]];
    case 'l':
      return [[x, y], [x + dx, y + dy], [x + dx + rx, y + dy + ry]];
    case 'u':
    case 'spiral':
      return [[x, y], [x + dx, y + dy], [x + dx + rx, y + dy + ry], [x + rx, y + ry]];
    default:
      return [[x, y], [x + dx, y + dy]];
  }
}

/** The socket bays open over a stair on the storey above (its stairwell): all of them but a spiral's way in, where you arrive. */
export function wellBays(s: Pick<BuildingStair, 'kind' | 'bay' | 'dir'>): [number, number][] {
  const bays = socketBays(s);
  return s.kind === 'spiral' ? bays.slice(0, 3) : bays;
}

/** The socket bay a stair's top step is in (you step off it onto the floor above, through that bay's side). */
export function stairTopBay(s: Pick<BuildingStair, 'kind' | 'bay' | 'dir'>): [number, number] {
  const bays = socketBays(s);
  if (s.kind === 'u') return bays[3]!;
  if (s.kind === 'spiral') return bays[2]!;
  return bays[bays.length - 1]!;
}

/**
 * Where you step onto a stair from (MapMaker 2b's Walkable check): a flight, a ramp, an L or a U from the bay behind its
 * bottom one, through that side (the first tread starts at the back edge: from beside it, its first treads are too close to
 * the wall for a bot's 0.8 m); a spiral from the fourth bay of its socket; a ladder from its own bay.
 */
export function stairApproach(s: Pick<BuildingStair, 'kind' | 'bay' | 'dir'>): { bay: [number, number]; side: 'N' | 'E' | 'S' | 'W' | null } {
  const { x, y, dx, dy, rx, ry } = frame(s);
  if (s.kind === 'ladder') return { bay: [x, y], side: null };
  if (s.kind === 'spiral') return { bay: [x + rx, y + ry], side: null };
  const back = (Object.keys(SIDE_DIRS) as ('N' | 'E' | 'S' | 'W')[]).find((k) => SIDE_DIRS[k][0] === -dx && SIDE_DIRS[k][1] === -dy)!;
  return { bay: [x - dx, y - dy], side: back };
}

/** Where a stair arrives on the storey above (MapMaker 2b's exits), as bays to try in order; flights alone fall back to the sides. */
export function stairExits(s: Pick<BuildingStair, 'kind' | 'bay' | 'dir'>): [number, number][] {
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
    default:
      // Straight on past the top, else beside the top (either hand), else beside the bottom (phase 1's landing).
      return [
        [tx + dx, ty + dy],
        [tx - rx, ty - ry],
        [tx + rx, ty + ry],
        [bx - rx, by - ry],
        [bx + rx, by + ry],
      ];
  }
}

/** Kinds a stair can change to keeping its socket and where it arrives ("Change stair type offers only kinds with the same exits"). */
export function sameExitKinds(kind: BuildingStair['kind']): BuildingStair['kind'][] {
  if (kind === 'straight' || kind === 'ramp') return ['straight', 'ramp'];
  return [kind];
}

/**
 * Which of a storey's stairs join into one wide flight (owner, 2026-12-12): a straight flight or a ramp with another of
 * the same kind, climbing the same way, in the bay beside it (left or right of the way it climbs). Each widens to the
 * bay line on that side, so the two read as one staircase; each stays its own part (pick, turn or erase one and the
 * rest narrow again). Keyed by the stair's bay. Derived, nothing stored.
 */
export function stairJoins(stairs: readonly Pick<BuildingStair, 'kind' | 'bay' | 'dir'>[]): Map<string, { left: boolean; right: boolean }> {
  const out = new Map<string, { left: boolean; right: boolean }>();
  const wide = stairs.filter((s) => s.kind === 'straight' || s.kind === 'ramp');
  const at = new Map(wide.map((s) => [s.bay, s] as const));
  for (const s of wide) {
    const f = frame(s);
    const beside = (k: 1 | -1) => {
      const n = at.get(`${f.x + f.rx * k},${f.y + f.ry * k}`);
      return !!n && n.kind === s.kind && n.dir === s.dir;
    };
    const j = { left: beside(-1), right: beside(1) };
    if (j.left || j.right) out.set(s.bay, j);
  }
  return out;
}

/**
 * A stair's parts on a storey whose floor is at y0 (frame), and its top step (what you step off onto the floor above
 * from). `join`: a straight flight or ramp widened to the bay line on a side (stairJoins).
 */
export function stairLayout(s: Pick<BuildingStair, 'kind' | 'bay' | 'dir'>, y0: number, join?: { left: boolean; right: boolean }): { parts: SetPiecePart[]; top: { min: [number, number, number]; max: [number, number, number] } } {
  const [bx, by] = s.bay.split(',').map(Number) as [number, number];
  const [cx, cz] = [bx * BAY - BAY / 2, by * BAY - BAY / 2];
  const [dx, dz] = SIDE_DIRS[s.dir];
  const [rx, rz] = [dz, -dx];
  // u: along `dir` from the bottom bay's back edge; v: to the right of `dir`.
  const [ox, oz] = [cx - (dx * BAY) / 2, cz - (dz * BAY) / 2];
  const P = (u: number, v: number): [number, number] => [ox + dx * u + rx * v, oz + dz * u + rz * v];
  const parts: SetPiecePart[] = [];
  let top: { min: [number, number, number]; max: [number, number, number] } | null = null;
  const lbox = (u0: number, u1: number, v0: number, v1: number, ya: number, yb: number, role: BlockRole = 'stone') => {
    const [x, z] = P((u0 + u1) / 2, (v0 + v1) / 2);
    const [w, d] = dx !== 0 ? [u1 - u0, v1 - v0] : [v1 - v0, u1 - u0];
    const b = block(x, y0 + ya, z, w, yb - ya, d, role);
    parts.push(b);
    top = { min: [r3(x - w / 2), r3(y0 + yb - RISE), r3(z - d / 2)], max: [r3(x + w / 2), r3(y0 + yb), r3(z + d / 2)] };
    return b;
  };
  /** A flight of `n` treads from (u, v) to (u + n·du, …), its first tread's top at `h0`, each RISE higher; slabs where `slab(i)`. */
  /** `reach`: where the last tread ends instead (over a wall's line, onto the floor beyond). */
  const flight = (n: number, uFrom: number, du: number, v0: number, v1: number, h0: number, slab: (i: number) => boolean = () => false, across = false, reach?: number) => {
    for (let i = 0; i < n; i++) {
      const h = h0 + i * RISE;
      const bottom = slab(i) ? h - 0.4 : 0;
      const a = uFrom + i * du;
      const b = i === n - 1 && reach !== undefined ? reach : uFrom + (i + 1) * du;
      if (!across) lbox(Math.min(a, b), Math.max(a, b), v0, v1, bottom, h);
      else lbox(v0, v1, Math.min(a, b), Math.max(a, b), bottom, h);
    }
  };
  const W = BUILD_WALL;
  // A joined flight or ramp reaches the bay line on the side its neighbour is (v: right of `dir`).
  const v0 = join?.left ? -BAY / 2 : -STAIR.width / 2;
  const v1 = join?.right ? BAY / 2 : STAIR.width / 2;
  const vm = (v0 + v1) / 2;
  switch (s.kind) {
    case 'ladder': {
      // Against the bay's far side, facing back into the bay (you climb toward `dir`).
      const reach = BAY / 2 - 0.35;
      parts.push({ kind: 'ladder', position: [r3(cx + dx * reach), r3(y0), r3(cz + dz * reach)], yaw: Math.atan2(-dx, -dz) + 0, height: STOREY, width: 0.9 } as SetPiecePart);
      const [px, pz] = [cx + dx * reach, cz + dz * reach];
      const [hw, hd] = dx !== 0 ? [0.15, 0.45] : [0.45, 0.15];
      top = { min: [r3(px - hw), r3(y0 + STOREY - RISE), r3(pz - hd)], max: [r3(px + hw), r3(y0 + STOREY), r3(pz + hd)] };
      break;
    }
    case 'l': {
      // Eight treads up its bay (3 m wide), a 3 × 3 m landing in the next, then seven treads to the right across the
      // bay right of that one, the last a slab over its far edge's wall line, onto the floor beyond.
      flight(8, W, 0.5, -1.5, 1.5, RISE);
      lbox(W + 4, 2 * BAY - W, -1.5, 1.5, 0, 9 * RISE);
      const t2 = (BAY + 2 - 1.5) / 7;
      flight(7, 1.5, t2, BAY + W, 2 * BAY - W, 10 * RISE, (i) => i === 6, true, BAY + 2);
      break;
    }
    case 'u': {
      // Eight treads up its bay, a landing across the far end of both columns (3 m deep), seven back down the bay to
      // its right, the last a slab over the back wall's line, onto the floor behind.
      flight(8, W, 0.5, -1.5, 1.5, RISE);
      lbox(W + 4, 2 * BAY - W, -1.5, BAY + 1.5, 0, 9 * RISE);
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
      parts.push(block(ccx, y0, ccz, 0.3, STOREY, 0.3, 'stone'));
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
          parts.push(block(ccx + rm * ex, y0, ccz + rm * ez, len, h, rb - ra + 0.02, 'stone', { yaw: r3(-(a + Math.PI / 2)) }));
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
      const run = 2 * BAY - W;
      const tread = run / STAIR.steps;
      for (let i = 1; i < STAIR.steps; i++) lbox(W + i * tread, W + (i + 1) * tread, v0, v1, 0, i * RISE - 0.04);
      const [ax, az] = P(W, vm);
      const [bx2, bz2] = P(2 * BAY, vm);
      parts.push(slopeSlab([ax, y0, az], [bx2, y0 + STOREY, bz2], v1 - v0, SKIN, dx !== 0 ? 'x' : 'z', 'stone'));
      const [tx, tz] = P(2 * BAY - 0.25, vm);
      const [hw, hd] = dx !== 0 ? [0.25, (v1 - v0) / 2] : [(v1 - v0) / 2, 0.25];
      top = { min: [r3(tx - hw), r3(y0 + STOREY - RISE), r3(tz - hd)], max: [r3(tx + hw), r3(y0 + STOREY), r3(tz + hd)] };
      break;
    }
    case 'straight':
    default: {
      // From the inside face of a wall at the bottom bay's back edge toward `dir`, to the far edge of the next bay.
      const run = 2 * BAY - W;
      flight(STAIR.steps, W, run / STAIR.steps, v0, v1, RISE);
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
