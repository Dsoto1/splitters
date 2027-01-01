import { boxQuat, quatRotate, type BoxKind, type Rot, type WorldBox } from './geometry.ts';
import type { Curve } from './catalog.ts';

/**
 * Drawn faces of the level's boxes, worked out once at build time so no two faces ever share a
 * plane on screen (z-fighting: the texture flicker the owner saw at grazing angles and range).
 *
 * Boxes that share a rotation (every axis-aligned box, every box turned by the same yaw, every
 * box tilted the same way) are compared in that rotation's frame, where they are all
 * axis-aligned. For each face, the parts that cannot be seen or would fight are cut away:
 * - inside another box (a wall running through the floor slab above it);
 * - against another box's face, back to back (a wall standing on a floor, two halves of a
 *   shared wall, trim against its wall): neither is ever seen;
 * - in the same plane as another box's face, facing the same way (floors over floors, wall-run
 *   ends at corners, trim and facades flush with walls, pack pieces over core pieces): only one
 *   draws, by a fixed priority (`outranks`).
 * Boxes wholly inside another (the shared wall of two neighbouring rooms) draw nothing.
 * Boxes turned differently are compared where their faces share a plane (`clipAcrossFrames`), and where a face ends inside
 * one of them (`clipInOthers`: the joints of a curved wall, a bent road's deck, an arch, a roof's ridge).
 *
 * Rendering only: physics, navigation and every other user of the boxes is untouched.
 */

type Vec3 = [number, number, number];

/** One face (or the part of a face) to draw. */
export interface RenderFace {
  /** Index of the box in the list given. */
  box: number;
  /** Corners in world space, in the order the other faces run.(Babylon's front face). */
  corners: Vec3[];
  /** Outward normal in world space. */
  normal: Vec3;
  /** The same corners before the box's turn and tilt: texture coordinates are laid out on these. */
  flat: Vec3[];
  /** The normal before the turn (always along an axis). */
  flatNormal: Vec3;
  /** Where it takes its light from, if not from its own normal (WorldBox.lit). */
  lit?: Vec3;
  /** The round wall it is part of (WorldBox.curve). */
  curve?: Curve;
}

/** One place where two boxes' faces lie in the same plane, facing the same way, and overlap. */
export interface CoplanarOverlap {
  /** The two boxes (indices into the list given). */
  a: number;
  b: number;
  /** Overlapping area, m². */
  area: number;
  /** Middle of the overlap, world space. */
  center: Vec3;
  /** The overlap's four corners, world space (for an overlay). */
  corners: Vec3[];
  /** The way both faces face, world space. */
  normal: Vec3;
}

const EPS = 1e-4;
/**
 * Two boxes this near (1.5 mm, and a twentieth more, so that one of exactly 1.5 is not left to the last bit of a sum:
 * HAIR-EDGE) touch (FACES-NEAR). A block stands on whole millimetres, so in a turned wall two that are
 * meant to stand side by side miss each other by up to 1.4 mm. The ends that look at each other across such a hair are
 * hidden like any two back to back (both were drawn, and the level's depth bias brought them through the wall's face as a
 * dark line), and a strip of the surface beside them goes on over it (`overHairs`), so nobody sees through. A joint
 * somebody meant is wider.
 */
const HAIR = 1.55e-3;
/**
 * How far a cut face still reaches under the face that won (0.5 mm): far below a pixel beyond arm's
 * length, so the sliver where both draw never shows, but it covers the joins. Overlaps thinner
 * than SLIVER are not counted as coplanar overlaps.
 */
const SEAM = 5e-4;
export const SLIVER = 1e-3;
/**
 * How far a piece of a face reaches past its edge where the surface goes on in the same plane, in a neighbour's face or
 * in another piece of its own (0.4 mm: with a SEAM beside it, still under a SLIVER). Two wall pieces side by side are
 * each cut their own way (a window's pier in one piece, a door's in four), so their corners don't meet along the join,
 * and rounding on the screen opened a pixel there now and then: a thin dark line flashing as you pass (TRIM-HAIRLINE).
 */
const JOIN = 4e-4;
/**
 * How close under the surface of a box turned another way an edge of a face runs (m), and over what length (m), for that
 * box to cut the face (HIDDEN-EDGES). The level is drawn behind what lies in its planes by up to a pixel's depth
 * (LEVEL_DEPTH_BIAS): a surface seen flat is set back further than a face just under it that looks at the viewer, so at
 * each joint of a curved wall, a bent road's deck, an arch or a ridge the end of one piece came through the next as a
 * line one pixel wide. 2 cm are a pixel's depth 20 m off (1080 lines); what lies deeper shows from further away only.
 * Counted in twelve pictures of each of 90 maps: 48,300 such pixels without it, 10,400 with it, and hardly fewer (9,300)
 * with every hidden part cut.
 */
const SHINE = 0.02;
const SHINE_LONG = 0.1;
const QUARTER = Math.PI / 2;
/** An eighth of a degree: what rings and corners are turned by (a ring of 64 stones by 45 of them each). */
const TURN = QUARTER / 720;
/** How far a stored turn may be from the one it stands for (radians): maps keep a millionth, some set pieces' stones four decimals. At the end of the longest block (64 m) it is 0.6 mm. */
const TURN_STORED = 2e-5;

/** Rendered as level geometry (props draw their model, barriers are invisible). */
export const isDrawnBox = (b: Pick<WorldBox, 'kind'>): boolean => b.kind !== 'prop' && b.kind !== 'barrier';
/** Drawn as the whole box it is: a board with cut ends (WorldBox.cuts) is drawn by itself (cutFaces), and hides nothing. */
const squareEnded = (b: WorldBox): boolean => isDrawnBox(b) && !b.cuts;

/**
 * Which box's face draws where two faces share a plane and facing. Tops: floors (and free blocks)
 * over pack and tile solids over walls over trim, so a floor always shows over the wall tops
 * under it. Everything else: trim (frames, cornices, facades) over solids over walls over
 * floors, so dressing shows over what it dresses. Then a box with its own material (style pack
 * pieces, painted blocks) over one in the theme's, then the later box (placed on top).
 */
const TOP_RANK: Record<BoxKind, number> = { floor: 4, solid: 3, wall: 2, trim: 1, prop: 0, barrier: 0 };
const SIDE_RANK: Record<BoxKind, number> = { trim: 4, solid: 3, wall: 2, floor: 1, prop: 0, barrier: 0 };

export function outranks(boxes: readonly WorldBox[], b: number, a: number, top: boolean): boolean {
  const rank = top ? TOP_RANK : SIDE_RANK;
  const rb = rank[boxes[b]!.kind];
  const ra = rank[boxes[a]!.kind];
  if (rb !== ra) return rb > ra;
  const sb = boxes[b]!.surface ? 1 : 0;
  const sa = boxes[a]!.surface ? 1 : 0;
  if (sb !== sa) return sb > sa;
  return b > a;
}

/** The six faces of an axis-aligned box: corners (clockwise from outside) and outward normal, in the order +x, -x, +y, -y, +z, -z. */
export function axisFaces(min: readonly number[], max: readonly number[]): [Vec3[], Vec3][] {
  const [x0, y0, z0] = min as Vec3;
  const [x1, y1, z1] = max as Vec3;
  return [
    [[[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], [1, 0, 0]],
    [[[x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0]], [-1, 0, 0]],
    [[[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]], [0, 1, 0]],
    [[[x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1]], [0, -1, 0]],
    [[[x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [x0, y0, z1]], [0, 0, 1]],
    [[[x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0]], [0, 0, -1]],
  ];
}

const conj = (q: Rot): Rot => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w });
const rot = (q: Rot, p: readonly number[]): Vec3 => quatRotate(q, p[0]!, p[1]!, p[2]!);
const centre = (b: WorldBox): Vec3 => [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2];
const isIdentity = (q: Rot): boolean => q.x === 0 && q.y === 0 && q.z === 0;

/** A box in its group's frame. */
interface FrameBox {
  i: number;
  min: Vec3;
  max: Vec3;
}

interface Group {
  /** The frame's rotation (world = q · frame). */
  q: Rot;
  members: FrameBox[];
}

/** Which frame a box is compared in: its key (boxes with the same key share it), its turn within a quarter (t), and whether x and z swap. */
function boxFrame(b: WorldBox): { key: string; t: number; swap: boolean } {
  // Tilted: only boxes turned and tilted exactly the same way share a frame.
  if (b.pitch || b.roll) return { key: `t${Math.round(turnOf(b.yaw ?? 0) * 1e6)},${Math.round(b.pitch! * 1e6 || 0)},${Math.round(b.roll! * 1e6 || 0)}`, t: NaN, swap: false };
  // Turned: a quarter turn more or less is the same frame with x and z swapped.
  const yaw = b.yaw ?? 0;
  if (!yaw) return UNTURNED;
  let t = ((yaw % QUARTER) + QUARTER) % QUARTER;
  const n = Math.round(t / TURN);
  if (Math.abs(t - n * TURN) <= TURN_STORED) t = (n % 720) * TURN;
  const k = (((Math.round((yaw - t) / QUARTER) % 4) + 4) % 4) as 0 | 1 | 2 | 3;
  return { key: `y${Math.round(t * 1e6)}`, t, swap: k % 2 === 1 };
}
const UNTURNED = { key: 'y0', t: 0, swap: false } as const;
/**
 * The turn a stored one stands for. It is stored rounded, so two pieces set a quarter turn apart differ in its last places
 * and could end up in two frames (the round towers' rings: strips of their sides drew inside the tower's stones). One that
 * near a whole eighth of a degree is that turn, whichever box comes first, and for a tilted box as for one upright: else a
 * ramp and the walkway it runs on from had sides three millionths apart, which 70 m from the middle of the map no longer
 * counted as one plane, and both drew (Iron Maw's rails).
 */
const turnOf = (yaw: number): number => {
  const n = Math.round(yaw / TURN);
  return Math.abs(yaw - n * TURN) <= TURN_STORED ? n * TURN : yaw;
};
/** The rotation of a frame, from a box in it. */
const frameQuat = (b: WorldBox, t: number): Rot => (Number.isNaN(t) ? boxQuat(turnOf(b.yaw ?? 0), b.pitch, b.roll) : boxQuat(t));

/**
 * The frames of a box list, in the order they first appear in it, each with its rotation (from the first box in it).
 * A pass over part of the list (updateVisibleFaces) given these compares its boxes in the frames a pass over the whole
 * list would, in the same order, so it cuts their faces exactly as that pass does.
 */
export type FaceFrames = ReadonlyMap<string, { q: Rot; order: number }>;
export function faceFrames(boxes: readonly WorldBox[]): FaceFrames {
  const out = new Map<string, { q: Rot; order: number }>();
  for (const b of boxes) {
    if (!squareEnded(b)) continue;
    const f = boxFrame(b);
    if (!out.has(f.key)) out.set(f.key, { q: frameQuat(b, f.t), order: out.size });
  }
  return out;
}

/** Split the drawn boxes into groups sharing a frame, each box as an axis-aligned box in its frame (in `frames`' order and rotations, when given). */
function frameGroups(boxes: readonly WorldBox[], drawn: (b: WorldBox) => boolean, frames?: FaceFrames): Group[] {
  const groups = new Map<string, Group & { order: number }>();
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i]!;
    if (!drawn(b)) continue;
    const { key, t, swap } = boxFrame(b);
    let g = groups.get(key);
    if (!g) {
      const known = frames?.get(key);
      groups.set(key, (g = { q: known?.q ?? frameQuat(b, t), members: [], order: known?.order ?? Infinity }));
    }
    const c = centre(b);
    const fc = isIdentity(g.q) ? c : rot(conj(g.q), c);
    const h: Vec3 = [(b.max[0] - b.min[0]) / 2, (b.max[1] - b.min[1]) / 2, (b.max[2] - b.min[2]) / 2];
    if (swap) [h[0], h[2]] = [h[2], h[0]];
    // Unturned boxes keep their exact numbers (no rounding through the centre).
    const exact = !b.yaw && !b.pitch && !b.roll;
    g.members.push({ i, min: exact ? [...b.min] : [fc[0] - h[0], fc[1] - h[1], fc[2] - h[2]], max: exact ? [...b.max] : [fc[0] + h[0], fc[1] + h[1], fc[2] + h[2]] });
  }
  const list = [...groups.values()];
  if (frames) list.sort((a, b) => a.order - b.order);
  return list.map(({ q, members }) => ({ q, members }));
}

/** Boxes of one frame bucketed on a grid over x and z, to find neighbours quickly. */
class Grid {
  private readonly cells = new Map<number, number[]>();
  private readonly big: number[] = [];
  private readonly seen: Int32Array;
  private stamp = 0;
  private static readonly SIZE = 8;
  /** Every member's extent side by side (min x, y, z, max x, y, z): most of a cell's are turned away by it. */
  private readonly extent: Float64Array;

  constructor(private readonly members: readonly FrameBox[]) {
    this.seen = new Int32Array(members.length);
    this.extent = new Float64Array(members.length * 6);
    members.forEach((m, j) => {
      this.extent.set(m.min, j * 6);
      this.extent.set(m.max, j * 6 + 3);
      const [x0, x1, z0, z1] = this.range(m.min, m.max);
      if ((x1 - x0 + 1) * (z1 - z0 + 1) > 1024) this.big.push(j);
      else for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) this.bucket(x, z).push(j);
    });
  }

  private range(min: readonly number[], max: readonly number[]): [number, number, number, number] {
    const s = Grid.SIZE;
    return [Math.floor((min[0]! - HAIR) / s), Math.floor((max[0]! + HAIR) / s), Math.floor((min[2]! - HAIR) / s), Math.floor((max[2]! + HAIR) / s)];
  }

  private bucket(x: number, z: number): number[] {
    const key = (x + 32768) * 65536 + (z + 32768);
    let list = this.cells.get(key);
    if (!list) this.cells.set(key, (list = []));
    return list;
  }

  /** Members that touch the given box, or lie beside it by no more than a few hairs (each once). */
  near(min: readonly number[], max: readonly number[], visit: (j: number) => void): void {
    this.stamp++;
    const [x0, x1, z0, z1] = this.range(min, max);
    const beside = 4 * HAIR;
    const [ax, ay, az] = [min[0]! - beside, min[1]! - beside, min[2]! - beside];
    const [bx, by, bz] = [max[0]! + beside, max[1]! + beside, max[2]! + beside];
    const e = this.extent;
    const go = (j: number) => {
      const k = j * 6;
      if (e[k]! > bx || e[k + 3]! < ax || e[k + 1]! > by || e[k + 4]! < ay || e[k + 2]! > bz || e[k + 5]! < az || this.seen[j] === this.stamp) return;
      this.seen[j] = this.stamp;
      visit(j);
    };
    if ((x1 - x0 + 1) * (z1 - z0 + 1) > 4096) {
      for (let j = 0; j < this.members.length; j++) go(j);
      return;
    }
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) for (const j of this.cells.get((x + 32768) * 65536 + (z + 32768)) ?? []) go(j);
    for (const j of this.big) go(j);
  }
}

/** A rectangle on a face: [u0, v0, u1, v1] over the face's two in-plane axes. */
type Rect = [number, number, number, number];

/** Rectangles by the squares of 4 m they lie over: which of them may touch another one, in the list's order. */
class Squares {
  private readonly cells = new Map<number, number[]>();
  private readonly all: number[] = [];
  /** Those over so many squares that they are asked every time. */
  private readonly wide: number[] = [];
  private readonly seen: Int32Array;
  private stamp = 0;

  constructor(rects: readonly (Rect | undefined)[]) {
    this.seen = new Int32Array(rects.length);
    rects.forEach((r, i) => {
      if (!r) return;
      this.all.push(i);
      const [x0, y0, x1, y1] = Squares.over(r);
      if ((x1 - x0 + 1) * (y1 - y0 + 1) > 1024) this.wide.push(i);
      else
        for (let x = x0; x <= x1; x++)
          for (let y = y0; y <= y1; y++) {
            const key = Squares.key(x, y);
            const list = this.cells.get(key);
            if (list) list.push(i);
            else this.cells.set(key, [i]);
          }
    });
  }

  private static over(r: Rect): Rect {
    return [Math.floor((r[0] - EPS) / 4), Math.floor((r[1] - EPS) / 4), Math.floor((r[2] + EPS) / 4), Math.floor((r[3] + EPS) / 4)];
  }

  private static key(x: number, y: number): number {
    return (x + 32768) * 65536 + (y + 32768);
  }

  near(r: Rect): readonly number[] {
    const [x0, y0, x1, y1] = Squares.over(r);
    if ((x1 - x0 + 1) * (y1 - y0 + 1) > this.all.length) return this.all;
    this.stamp++;
    const found: number[] = [];
    const take = (list: readonly number[] | undefined) => {
      for (const i of list ?? []) {
        if (this.seen[i] === this.stamp) continue;
        this.seen[i] = this.stamp;
        found.push(i);
      }
    };
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) take(this.cells.get(Squares.key(x, y)));
    take(this.wide);
    return found.sort((a, b) => a - b);
  }
}

/** `rects` minus `cut`, as rectangles (each piece cut into at most four). */
function subtract(rects: Rect[], cut: Rect): Rect[] {
  const out: Rect[] = [];
  for (const r of rects) {
    if (cut[0] >= r[2] - EPS || cut[2] <= r[0] + EPS || cut[1] >= r[3] - EPS || cut[3] <= r[1] + EPS) {
      out.push(r);
      continue;
    }
    // Slivers thinner than EPS are dropped, and the pieces then reach the edge they would have left.
    const v0 = cut[1] - r[1] > EPS ? cut[1] : r[1];
    const v1 = r[3] - cut[3] > EPS ? cut[3] : r[3];
    if (v0 > r[1]) out.push([r[0], r[1], r[2], v0]);
    if (v1 < r[3]) out.push([r[0], v1, r[2], r[3]]);
    if (cut[0] - r[0] > EPS) out.push([r[0], v0, cut[0], v1]);
    if (r[2] - cut[2] > EPS) out.push([cut[2], v0, r[2], v1]);
  }
  return out;
}

/** Join pieces that share a whole edge back into one (cutting leaves a face in more pieces than it needs). */
function merge(rects: Rect[]): Rect[] {
  if (rects.length < 2) return rects;
  const same = (a: number, b: number) => Math.abs(a - b) <= EPS;
  let joined = true;
  while (joined) {
    joined = false;
    for (let a = 0; a < rects.length && !joined; a++) {
      for (let b = a + 1; b < rects.length; b++) {
        const p = rects[a]!;
        const q = rects[b]!;
        let r: Rect | null = null;
        if (same(p[1], q[1]) && same(p[3], q[3]) && (same(p[2], q[0]) || same(q[2], p[0]))) r = [Math.min(p[0], q[0]), p[1], Math.max(p[2], q[2]), p[3]];
        else if (same(p[0], q[0]) && same(p[2], q[2]) && (same(p[3], q[1]) || same(q[3], p[1]))) r = [p[0], Math.min(p[1], q[1]), p[2], Math.max(p[3], q[3])];
        if (r) {
          rects[a] = r;
          rects.splice(b, 1);
          joined = true;
          break;
        }
      }
    }
  }
  return rects;
}

/** The in-plane axes of a face along `axis`. */
const PLANE_AXES: Record<number, [number, number]> = { 0: [1, 2], 1: [0, 2], 2: [0, 1] };

const solid = (m: FrameBox): boolean => m.max[0] - m.min[0] > EPS && m.max[1] - m.min[1] > EPS && m.max[2] - m.min[2] > EPS;

/** Boxes of a group lying wholly inside another (of exact duplicates, the first is kept). */
function containedIn(g: Group, grid: Grid): Set<number> {
  const out = new Set<number>();
  const inside = (p: FrameBox, q: FrameBox) => p.min.every((v, k) => v >= q.min[k]! - EPS) && p.max.every((v, k) => v <= q.max[k]! + EPS);
  g.members.forEach((m, a) => {
    grid.near(m.min, m.max, (b) => {
      if (b <= a) return;
      const o = g.members[b]!;
      if (inside(o, m) && !out.has(a)) out.add(b);
      else if (inside(m, o) && !out.has(b)) out.add(a);
    });
  });
  return out;
}

interface Fragment {
  /** Member index in the group. */
  m: number;
  face: number;
  plane: number;
  rect: Rect;
  /** A strip over a hair, past the box's own edge. */
  strip?: true;
}

/**
 * Of two faces side by side in a plane, whether this one (its edge from a0 to a1) reaches past the join under the other
 * (its edge from b0 to b1): the shorter edge does, so nothing sticks out beside the longer one's face; the later box's
 * when they are as long, or when neither holds the other.
 */
function yields(a0: number, a1: number, b0: number, b1: number, later: boolean): boolean {
  const within = a0 >= b0 - EPS && a1 <= b1 + EPS;
  const holds = b0 >= a0 - EPS && b1 <= a1 + EPS;
  return within === holds ? later : within;
}

/**
 * The pieces of one face, each carried JOIN past those of its edges where the surface goes on: into another piece of
 * the same face, or (`joins`) past the face's own edge into a neighbour's.
 */
function lapJoins(pieces: Rect[], face: Rect, joins: readonly [side: 0 | 1 | 2 | 3, lo: number, hi: number][]): Rect[] {
  if (pieces.length < 2 && !joins.length) return pieces;
  return pieces.map((r, i) => {
    const out: Rect = [...r];
    for (const [side, lo, hi] of joins) {
      const along = side % 2 ? 0 : 1;
      if (Math.abs(r[side] - face[side]) > EPS || Math.min(r[along + 2]!, hi) - Math.max(r[along]!, lo) <= EPS) continue;
      out[side] = r[side] + (side < 2 ? -JOIN : JOIN);
    }
    pieces.forEach((q, j) => {
      if (j === i) return;
      for (const k of [0, 1] as const) {
        const along = 1 - k;
        const before = Math.abs(r[k] - q[k + 2]!) <= EPS;
        if (!before && Math.abs(r[k + 2]! - q[k]) > EPS) continue;
        if (Math.min(r[along + 2]!, q[along + 2]!) - Math.max(r[along]!, q[along]!) <= EPS || !yields(r[along]!, r[along + 2]!, q[along]!, q[along + 2]!, i > j)) continue;
        if (before) out[k] = r[k] - JOIN;
        else out[k + 2] = r[k + 2]! + JOIN;
      }
    });
    return out;
  });
}

/** A hair beside a face: at which edge (as Rect orders them), how wide, the box across it, and whether that one goes on in the face's own plane. */
interface Hair {
  side: 0 | 1 | 2 | 3;
  gap: number;
  o: FrameBox;
  same: boolean;
}

/**
 * The strips of a face that go on over the hairs beside it, JOIN over its own edge and JOIN past the box across. Where
 * more than two faces of one plane meet (`level`, all but this one), two of them close the gap: a box across counts only
 * where no other lies nearer (or as near and draws over it), one that only stands up there only where none lies beside,
 * and of two that end on one line the one that draws. Nothing is drawn where the boxes that stand before the plane
 * (`front`) leave no more than a hair between them. `over`: whether one box's face draws over another's.
 */
function overHairs(m: FrameBox, face: Rect, ua: number, va: number, hairs: readonly Hair[], level: readonly FrameBox[], front: readonly FrameBox[], over: (o: FrameBox, p: FrameBox) => boolean): Rect[] {
  const out: Rect[] = [];
  for (const { side, gap, o, same } of hairs) {
    const [across, along] = side % 2 ? [va, ua] : [ua, va];
    const k = side % 2 ? 0 : 1;
    const low = side < 2;
    // How far past the edge a box begins and ends, and whether it is at the hair at all.
    const near = (q: FrameBox) => (low ? face[side] - q.max[across]! : q.min[across]! - face[side]);
    const far = (q: FrameBox) => (low ? face[side] - q.min[across]! : q.max[across]! - face[side]);
    const there = (q: FrameBox) => near(q) <= gap + HAIR && far(q) >= -HAIR;
    // The stretches that are closed without it.
    const shut: [lo: number, hi: number][] = [];
    for (const q of level) {
      if (q === o || far(q) < -EPS || (far(q) <= EPS && !over(q, m))) continue;
      if (same ? near(q) > gap + EPS || (near(q) >= gap - EPS && !over(q, o)) : near(q) >= HAIR) continue;
      shut.push([q.min[along]!, q.max[along]!]);
    }
    const before = front.filter(there);
    for (const p of before) for (const q of before) if (near(p) <= EPS && far(q) >= gap - EPS && near(q) - far(p) <= HAIR) shut.push([Math.max(p.min[along]!, q.min[along]!), Math.min(p.max[along]!, q.max[along]!)]);
    // From where to where both run, and on over a hair that crosses there.
    const [a, z] = [Math.max(face[k], o.min[along]!), Math.min(face[k + 2]!, o.max[along]!)];
    let [at, end] = [a, z];
    for (const q of [...level.filter(there), ...before]) {
      if (a - q.max[along]! <= HAIR) at = Math.min(at, q.max[along]!);
      if (q.min[along]! - z <= HAIR) end = Math.max(end, q.min[along]!);
    }
    const add = (x: number, y: number) => {
      const from = (low ? face[side] - gap : face[side]) - JOIN;
      const to = from + gap + 2 * JOIN;
      if (y - x > JOIN + EPS) out.push(side % 2 ? [x, from, y, to] : [from, x, to, y]);
    };
    let lap = 0;
    for (const [lo, hi] of shut.sort((p, q) => p[0] - q[0])) {
      if (Math.min(hi, end) - Math.max(lo, at) <= HAIR) continue;
      add(at - lap, lo + JOIN);
      at = hi;
      lap = JOIN;
    }
    add(at - lap, end);
  }
  return out;
}

/** The parts of every face of a group that draw. `draw`: which members' faces are wanted (all of them occlude). */
function clipGroup(boxes: readonly WorldBox[], g: Group, draw: (i: number) => boolean): Fragment[] {
  const grid = new Grid(g.members);
  const gone = containedIn(g, grid);
  const out: Fragment[] = [];
  g.members.forEach((m, a) => {
    if (gone.has(a) || !draw(m.i)) return;
    for (let face = 0; face < 6; face++) {
      const axis = face >> 1;
      const up = face & 1 ? -1 : 1;
      const plane = up > 0 ? m.max[axis]! : m.min[axis]!;
      const [ua, va] = PLANE_AXES[axis]!;
      const rect: Rect = [m.min[ua]!, m.min[va]!, m.max[ua]!, m.max[va]!];
      if (rect[2] - rect[0] <= EPS || rect[3] - rect[1] <= EPS) continue;
      let rects: Rect[] = [rect];
      // The edges to carry past a join: which (as Rect orders them), and the stretch of it the neighbour runs along.
      const joins: [side: 0 | 1 | 2 | 3, lo: number, hi: number][] = [];
      // The same over a hair, the boxes near it with a face in this plane that looks the same way, and those that stand before it.
      const hairs: Hair[] = [];
      const level: FrameBox[] = [];
      const front: FrameBox[] = [];
      // Probe only the face's own slab, so far-off boxes in the same grid cell are skipped early.
      const lo: Vec3 = [m.min[0], m.min[1], m.min[2]];
      const hi: Vec3 = [m.max[0], m.max[1], m.max[2]];
      lo[axis] = hi[axis] = plane;
      // What stands before this face may begin a hair away.
      const above = plane + (up > 0 ? HAIR : EPS);
      const below = plane - (up > 0 ? EPS : HAIR);
      grid.near(lo, hi, (b) => {
        if (b === a || gone.has(b)) return;
        const o = g.members[b]!;
        if (!solid(o)) return;
        const lo2 = o.min[axis]!;
        const hi2 = o.max[axis]!;
        if (lo2 > above || hi2 < below) return;
        const cut: Rect = [Math.max(rect[0], o.min[ua]!), Math.max(rect[1], o.min[va]!), Math.min(rect[2], o.max[ua]!), Math.min(rect[3], o.max[va]!)];
        const same = Math.abs(plane - (up > 0 ? hi2 : lo2)) <= EPS;
        if (same) level.push(o);
        else if (up > 0 ? hi2 > plane + HAIR : lo2 < plane - HAIR) front.push(o);
        const du = cut[2] - cut[0];
        const dv = cut[3] - cut[1];
        if (du <= EPS || dv <= EPS) {
          // Side by side, along more than a corner.
          if (du < -HAIR || dv < -HAIR || Math.max(du, dv) <= HAIR) return;
          const k = du <= EPS ? 0 : 1;
          const along = k ? ua : va;
          const side = (o.max[k ? va : ua]! <= rect[k]! + EPS ? k : k + 2) as 0 | 1 | 2 | 3;
          const gap = Math.max(-du, -dv);
          // In one plane, one of the two reaches past the join (`yields`). Over a hair a face also reaches a box that
          // stands up beside it: they meet in an inside corner, which the hair would leave open.
          if (same && !yields(rect[1 - k]!, rect[3 - k]!, o.min[along]!, o.max[along]!, m.i > o.i)) return;
          if (gap > EPS) {
            if (same || (up > 0 ? lo2 <= plane + EPS && hi2 > plane + EPS : hi2 >= plane - EPS && lo2 < plane - EPS)) hairs.push({ side, gap, o, same });
          } else if (same) joins.push([side, o.min[along]!, o.max[along]!]);
          return;
        }
        const inside = plane > lo2 + EPS && plane < hi2 - EPS;
        // Inside the other box, or back to back with its face (both hidden), or the same plane and facing where it outranks this.
        if (!(inside || !same || outranks(boxes, o.i, m.i, face === 2))) return;
        // Where the cut's edge runs across this face, stop SEAM short of it: this face then reaches just under
        // the other one's edge, so no pixel crack opens along the join (pieces meet in T-junctions there).
        if (cut[0] > rect[0] + EPS) cut[0] += SEAM;
        if (cut[1] > rect[1] + EPS) cut[1] += SEAM;
        if (cut[2] < rect[2] - EPS) cut[2] -= SEAM;
        if (cut[3] < rect[3] - EPS) cut[3] -= SEAM;
        if (cut[2] - cut[0] > EPS && cut[3] - cut[1] > EPS) rects = subtract(rects, cut);
      });
      for (const r of lapJoins(merge(rects), rect, joins)) out.push({ m: a, face, plane, rect: r });
      // (A hidden face closes the hairs beside it too.)
      for (const r of overHairs(m, rect, ua, va, hairs, level, front, (o, p) => outranks(boxes, o.i, p.i, face === 2))) out.push({ m: a, face, plane, rect: r, strip: true });
    }
  });
  return out;
}

/** A fragment as the frame-space box it is a face of (the face's own axis spanning the member's). */
function fragmentBox(m: FrameBox, f: Fragment): { min: Vec3; max: Vec3 } {
  const axis = f.face >> 1;
  const [ua, va] = PLANE_AXES[axis]!;
  const min: Vec3 = [...m.min];
  const max: Vec3 = [...m.max];
  min[ua] = f.rect[0];
  min[va] = f.rect[1];
  max[ua] = f.rect[2];
  max[va] = f.rect[3];
  return { min, max };
}

// ---------------------------------------------------------------- planes shared across frames

type P2 = [number, number];

/** A plane in world space with a 2D basis on it: world = n·d + u·x + v·y. */
interface Plane {
  n: Vec3;
  d: number;
  u: Vec3;
  v: Vec3;
}

const dot = (a: readonly number[], b: readonly number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;

/** The plane of a face with this normal through point p. Horizontal planes use x and z as they are. */
function planeOf(n: Vec3, p: readonly number[]): Plane {
  const d = dot(n, p);
  if (Math.abs(n[1]) > 1 - 1e-9) return { n, d, u: [1, 0, 0], v: [0, 0, 1] };
  const a: Vec3 = Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u0: Vec3 = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]];
  const l = Math.hypot(...u0);
  const u: Vec3 = [u0[0] / l, u0[1] / l, u0[2] / l];
  const v: Vec3 = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
  return { n, d, u, v };
}

const to2 = (pl: Plane, p: readonly number[]): P2 => [dot(pl.u, p), dot(pl.v, p)];
function to3(pl: Plane, q: P2): Vec3 {
  if (pl.u[0] === 1 && pl.v[2] === 1) return [q[0], pl.d * pl.n[1], q[1]];
  return [0, 1, 2].map((k) => pl.n[k]! * pl.d + pl.u[k]! * q[0] + pl.v[k]! * q[1]) as Vec3;
}

const area2 = (p: readonly P2[]) => {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i]!;
    const b = p[(i + 1) % p.length]!;
    s += a[0] * b[1] - b[0] * a[1];
  }
  return s / 2;
};

/** The part of a convex polygon on the left of a→b (side +1) or the right (side -1); points on the line count. */
const halfPlane = (poly: readonly P2[], a: P2, b: P2, side: 1 | -1): P2[] => partWhere(poly, (p) => side * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])));

/** The part of a convex polygon where a linear function is 0 or more. */
function partWhere(poly: readonly P2[], f: (p: P2) => number): P2[] {
  const out: P2[] = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]!;
    const q = poly[(i + 1) % poly.length]!;
    const fp = f(p);
    const fq = f(q);
    if (fp >= -1e-12) out.push(p);
    if ((fp > 1e-12 && fq < -1e-12) || (fp < -1e-12 && fq > 1e-12)) {
      const t = fp / (fp - fq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return out;
}

const ccw = (p: P2[]): P2[] => (area2(p) < 0 ? [...p].reverse() : p);

/** Convex `a` ∩ convex `b`. */
function intersect(a: readonly P2[], b: readonly P2[]): P2[] {
  const c = ccw([...b]);
  let out: P2[] = [...a];
  for (let i = 0; i < c.length && out.length >= 3; i++) out = halfPlane(out, c[i]!, c[(i + 1) % c.length]!, 1);
  return out;
}

/** Convex `a` minus convex `b`, as convex pieces (in a's winding). */
function subtractConvex(a: readonly P2[], b: readonly P2[]): P2[][] {
  const c = ccw([...b]);
  const pieces: P2[][] = [];
  let rest: P2[] = [...a];
  for (let i = 0; i < c.length && rest.length >= 3; i++) {
    const out = halfPlane(rest, c[i]!, c[(i + 1) % c.length]!, -1);
    if (out.length >= 3 && Math.abs(area2(out)) > 1e-9) pieces.push(out);
    rest = halfPlane(rest, c[i]!, c[(i + 1) % c.length]!, 1);
  }
  return pieces;
}

/** A convex polygon with every edge moved `by` inward. */
function shrink(poly: readonly P2[], by: number): P2[] {
  const p = ccw([...poly]);
  const lines = p.map((a, i) => {
    const b = p[(i + 1) % p.length]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / l;
    const ny = (b[0] - a[0]) / l;
    return { a: [a[0] + nx * by, a[1] + ny * by] as P2, d: [b[0] - a[0], b[1] - a[1]] as P2 };
  });
  return lines.map((l1, i) => {
    const l0 = lines[(i + p.length - 1) % p.length]!;
    const den = l0.d[0] * l1.d[1] - l0.d[1] * l1.d[0];
    if (Math.abs(den) < 1e-12) return l1.a;
    const t = ((l1.a[0] - l0.a[0]) * l1.d[1] - (l1.a[1] - l0.a[1]) * l1.d[0]) / den;
    return [l0.a[0] + l0.d[0] * t, l0.a[1] + l0.d[1] * t] as P2;
  });
}

/** Width of a convex polygon (its narrowest extent). */
function width(p: readonly P2[]): number {
  let w = Infinity;
  for (let i = 0; i < p.length; i++) {
    const a = p[i]!;
    const b = p[(i + 1) % p.length]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 1e-12) continue;
    let far = 0;
    for (const q of p) far = Math.max(far, Math.abs((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])) / l);
    w = Math.min(w, far);
  }
  return w === Infinity ? 0 : w;
}

const bounds2 = (p: readonly P2[]): [number, number, number, number] => {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const q of p) {
    x0 = Math.min(x0, q[0]);
    y0 = Math.min(y0, q[1]);
    x1 = Math.max(x1, q[0]);
    y1 = Math.max(y1, q[1]);
  }
  return [x0, y0, x1, y1];
};

/** The plane and convex-polygon helpers above, for the props' contact audit (propFaces.ts). */
export const planeGeometry = { planeOf, to2, to3, intersect, area2, width, bounds2 };

/** Bucket key of a face's plane: its normal and offset, rounded. */
const planeKey = (n: readonly number[], d: number) => `${Math.round(n[0]! * 1e5)},${Math.round(n[1]! * 1e5)},${Math.round(n[2]! * 1e5)}:${Math.round(d / EPS)}`;

/** A whole face of a box in world space (its frame's face, mapped back). */
interface WholeFace {
  box: number;
  frame: number;
  corners: Vec3[];
  normal: Vec3;
}

function wholeFaces(groups: readonly Group[]): WholeFace[] {
  const out: WholeFace[] = [];
  groups.forEach((g, frame) => {
    const ident = isIdentity(g.q);
    for (const m of g.members) {
      for (const [cs, n] of axisFaces(m.min, m.max)) out.push({ box: m.i, frame, corners: ident ? cs : cs.map((p) => rot(g.q, p)), normal: ident ? n : rot(g.q, n) });
    }
  });
  return out;
}

/** A box's yaw to the nearest quarter turn, as a rotation (a box turned a quarter turn lays its texture as a box built that way). */
const quarterOf = (b: WorldBox): Rot => boxQuat(Math.round((b.yaw ?? 0) / (Math.PI / 2)) * (Math.PI / 2), 0, 0);

/**
 * A point of a box where its texture is laid out: the box with its tilt, and its turn past the nearest quarter turn,
 * undone about its centre (so the texture lies square on its faces), while the quarter turns stay. A box turned a
 * quarter or half turn (a tunnel piece's vault, arch or lining turned east-west, or half a turn) therefore lays its
 * texture in world space exactly as an unturned box there would: it runs on from one piece into the next instead of
 * starting again, mirrored or crossways, at every piece (seamless tunnels, owner 2026-11-18). A strip of a vault or an
 * arch says where it lies along its curve (`tex`, on the axis its tilt turns), so the texture runs on across the
 * strips too. A box that is not turned past 45 degrees lays its texture as it always did. A box with a `texOrigin` (a
 * Trim band, ART02-G2) lays it from that point instead of the world's origin, and stretched along itself by its
 * `texStretch` (whole repeats, DYERS-TOOLS C).
 */
export function flatOf(b: WorldBox, p: readonly number[]): Vec3 {
  const o = b.texOrigin;
  if (!b.yaw && !b.pitch && !b.roll) {
    const at: Vec3 = o ? [p[0]! - o[0], p[1]! - o[1], p[2]! - o[2]] : [p[0]!, p[1]!, p[2]!];
    if (o && b.texStretch) at[b.max[0] - b.min[0] >= b.max[2] - b.min[2] ? 0 : 2] /= b.texStretch;
    return at;
  }
  const c = centre(b);
  const d = rot(conj(boxQuat(b.yaw, b.pitch, b.roll)), [p[0]! - c[0], p[1]! - c[1], p[2]! - c[2]]);
  const k = quarterOf(b);
  const e = rot(k, d);
  const out: Vec3 = [c[0] + e[0], c[1] + e[1], c[2] + e[2]];
  if (o) {
    // (ART02-G2) A band's own texture origin, a point of the box before its turn, laid as the box is.
    const f = rot(k, [o[0] - c[0], o[1] - c[1], o[2] - c[2]]);
    for (let i = 0; i < 3; i++) out[i] = out[i]! - (c[i]! + f[i]!);
    if (b.texStretch) {
      // (Along the box as the quarter turns lay it.)
      const long = rot(k, b.max[0] - b.min[0] >= b.max[2] - b.min[2] ? [1, 0, 0] : [0, 0, 1]);
      out[Math.abs(long[0]) > Math.abs(long[2]) ? 0 : 2]! /= b.texStretch;
    }
  }
  if (b.tex !== undefined && (b.roll || b.pitch)) {
    // The axis the tilt turns (x for a roll, z for a pitch), as the quarter turns lay it: tex in place of the centre.
    const a = rot(k, b.roll ? [1, 0, 0] : [0, 0, 1]);
    const j = Math.abs(a[0]) > Math.abs(a[2]) ? 0 : 2;
    out[j] = Math.sign(a[j]) * b.tex + e[j];
  }
  return out;
}

/** A face's normal in that frame (flatOf): always along an axis. */
export function flatNormalOf(b: WorldBox, normal: readonly number[]): Vec3 {
  return rot(quarterOf(b), rot(conj(boxQuat(b.yaw, b.pitch, b.roll)), normal)).map((v) => Math.round(v) + 0) as Vec3;
}

/**
 * Faces of boxes in different frames can still share a plane: the tops of two blocks turned
 * different ways at the same height, the joints of a curved wall's segments. Where they overlap,
 * the face that is outranked is cut away by the other's whole face (less the seam), as polygons.
 * A strip over a hair (`strips`) lies past its box's own face, all the others are cut by: it gives way to any of them.
 */
function clipAcrossFrames(boxes: readonly WorldBox[], groups: readonly Group[], faces: RenderFace[], frameOf: Int32Array, strips: ReadonlySet<RenderFace>): RenderFace[] {
  if (groups.length < 2) return faces;
  // Every whole face by plane, to find the planes more than one frame shares.
  const byPlane = new Map<string, WholeFace[]>();
  for (const w of wholeFaces(groups)) {
    const key = planeKey(w.normal, dot(w.normal, w.corners[0]!));
    let list = byPlane.get(key);
    if (!list) byPlane.set(key, (list = []));
    list.push(w);
  }
  const shared = new Map<string, WholeFace[]>();
  for (const [key, list] of byPlane) {
    const [nk, dk] = key.split(':');
    const near = [...list, ...(byPlane.get(`${nk}:${Number(dk) + 1}`) ?? []), ...(byPlane.get(`${nk}:${Number(dk) - 1}`) ?? [])];
    if (new Set(near.map((w) => w.frame)).size > 1) shared.set(key, near);
  }
  if (!shared.size) return faces;
  // Each shared plane's faces once in 2D (on one basis per plane: it depends on the normal only).
  const flat2 = new Map<string, { pl: Plane; items: { w: WholeFace; poly: P2[]; bb: Rect }[]; squares: Squares }>();
  for (const [key, list] of shared) {
    // In the boxes' own order (CUT-ORDER). The frames come in the order of their first box, and an edit far away can take
    // that one: the same cutters in another order leave the same area in other pieces, so MapMaker's quick pass, which
    // keeps the pieces from before, no longer matched a full one.
    list.sort((a, b) => a.box - b.box);
    const pl = planeOf(list[0]!.normal, list[0]!.corners[0]!);
    const items = list.map((w) => {
      const poly = w.corners.map((p) => to2(pl, p));
      return { w, poly, bb: bounds2(poly) };
    });
    flat2.set(key, { pl, items, squares: new Squares(items.map(({ bb }) => bb)) });
  }
  // A face's plane is looked up by its first corner. Half way between two keys, to the last digit, that corner and its whole
  // face's round to either side: the face found nothing under its own key, and drew over its neighbour (KEY-EDGE).
  const planeFor = (n: Vec3, d: number) => {
    const off = d / EPS - Math.round(d / EPS);
    return flat2.get(planeKey(n, d)) ?? (Math.abs(off) > 0.499 ? flat2.get(planeKey(n, d + Math.sign(off) * EPS)) : undefined);
  };
  const out: RenderFace[] = [];
  for (const f of faces) {
    const plane = planeFor(f.normal, dot(f.normal, f.corners[0]!));
    if (!plane) {
      out.push(f);
      continue;
    }
    const pl = { ...plane.pl, d: dot(plane.pl.n, f.corners[0]!) };
    let pieces: P2[][] = [f.corners.map((p) => to2(pl, p))];
    const fb = bounds2(pieces[0]!);
    let cut = false;
    const frame = frameOf[f.box]!;
    const top = f.normal[1] > 0.5;
    for (const k of plane.squares.near(fb)) {
      const { w, poly, bb } = plane.items[k]!;
      if (bb[0] >= fb[2] - EPS || bb[2] <= fb[0] + EPS || bb[1] >= fb[3] - EPS || bb[3] <= fb[1] + EPS) continue;
      // Whether they lie in one plane goes by the cutter's own normal: the plane here is that of whichever face came first in
      // it, and one turned three millionths more puts two that touch 0.2 mm apart 70 m along the wall.
      if (w.frame === frame || w.box === f.box || Math.abs(dot(w.normal, f.normal) - 1) > 1e-6 || Math.abs(dot(w.normal, w.corners[0]!) - dot(w.normal, f.corners[0]!)) > EPS) continue;
      if (!strips.has(f) && !outranks(boxes, w.box, f.box, top)) continue;
      const [x0, y0, x1, y1] = bb;
      const next: P2[][] = [];
      for (const piece of pieces) {
        const [a0, b0, a1, b1] = bounds2(piece);
        if (x0 >= a1 - EPS || x1 <= a0 + EPS || y0 >= b1 - EPS || y1 <= b0 + EPS) {
          next.push(piece);
          continue;
        }
        const hit = intersect(piece, poly);
        if (hit.length < 3 || width(hit) <= EPS) {
          next.push(piece);
          continue;
        }
        cut = true;
        next.push(...subtractConvex(piece, shrink(poly, SEAM)));
      }
      pieces = next;
    }
    if (!cut) {
      out.push(f);
      continue;
    }
    const b = boxes[f.box]!;
    for (const piece of pieces) {
      if (width(piece) <= EPS) continue;
      const corners = piece.map((q) => to3(pl, q));
      out.push({ box: f.box, corners, normal: f.normal, flat: corners.map((p) => flatOf(b, p)), flatNormal: f.flatNormal, ...(f.lit ? { lit: f.lit } : {}), ...(f.curve ? { curve: f.curve } : {}) });
    }
  }
  return out;
}

// ---------------------------------------------------------------- inside a box of another frame

/** One side of a box on a face's plane: a point (x, y) of the plane is c + a·x + b·y inside it (m), `l` how fast that grows (1: the side stands square on the face). */
interface Side {
  a: number;
  b: number;
  c: number;
  l: number;
}
const depthIn = (s: Side, p: P2): number => s.c + s.a * p[0] + s.b * p[1];

/** A box with its frame and its bounds in the world. */
interface Placed {
  m: FrameBox;
  frame: number;
  lo: Vec3;
  hi: Vec3;
}
const apart = (alo: Vec3, ahi: Vec3, b: Placed): boolean => b.lo[0] > ahi[0] + EPS || b.hi[0] < alo[0] - EPS || b.lo[1] > ahi[1] + EPS || b.hi[1] < alo[1] - EPS || b.lo[2] > ahi[2] + EPS || b.hi[2] < alo[2] - EPS;

/** The boxes near each box (their bounds in the world touch), in the list's order: those of other frames, and those of its own. */
function placedNear(groups: readonly Group[], count: number): (box: number) => { others: Placed[]; own: Placed[] } {
  const at: (Placed | undefined)[] = new Array(count);
  groups.forEach((g, frame) => {
    const axes = axesOf(g.q);
    for (const m of g.members) {
      if (!solid(m)) continue;
      const lo: Vec3 = [0, 0, 0];
      const hi: Vec3 = [0, 0, 0];
      for (let k = 0; k < 3; k++) {
        let c = 0;
        let r = 0;
        for (let j = 0; j < 3; j++) {
          c += (axes[j]![k]! * (m.min[j]! + m.max[j]!)) / 2;
          r += (Math.abs(axes[j]![k]!) * (m.max[j]! - m.min[j]!)) / 2;
        }
        lo[k] = c - r;
        hi[k] = c + r;
      }
      at[m.i] = { m, frame, lo, hi };
    }
  });
  const placed = at.filter((p) => p !== undefined);
  const grid = new Grid(placed.map((p) => ({ i: p.m.i, min: p.lo, max: p.hi })));
  return (box) => {
    const others: Placed[] = [];
    const own: Placed[] = [];
    const me = at[box];
    if (me) {
      const found: number[] = [];
      grid.near(me.lo, me.hi, (j) => {
        if (!apart(me.lo, me.hi, placed[j]!)) found.push(j);
      });
      // (`placed` is in the list's order.)
      for (const j of found.sort((a, b) => a - b)) (placed[j]!.frame === me.frame ? own : others).push(placed[j]!);
    }
    return { others, own };
  };
}

/** A frame's three axes in the world. */
const axesOf = (q: Rot): [Vec3, Vec3, Vec3] => [rot(q, [1, 0, 0]), rot(q, [0, 1, 0]), rot(q, [0, 0, 1])];

/**
 * Faces that end inside a box of another frame: the pieces of a curved wall, of a bent road's deck or of an arch reach
 * into one another at their joints. A face hidden whole by such boxes isn't drawn. One with an edge that runs close under
 * the surface of such a box, the face going down from there, is cut by it (SHINE). What else of a face is hidden stays: it
 * shows nowhere, and to cut it all away would cost a big map a fifth more triangles (St. Jasper's has 423,000; this takes
 * 16,000 off).
 */
function clipInOthers(boxes: readonly WorldBox[], groups: readonly Group[], faces: RenderFace[]): RenderFace[] {
  if (groups.length < 2) return faces;
  const axes = groups.map((g) => axesOf(g.q));
  const near = placedNear(groups, boxes.length);
  const out: RenderFace[] = [];
  let of = -1;
  let { others, own } = near(of);
  for (const f of faces) {
    if (f.box !== of) ({ others, own } = near((of = f.box)));
    const cut = others.length ? cutInOthers(f, others, own, axes) : null;
    if (!cut) {
      out.push(f);
      continue;
    }
    const b = boxes[f.box]!;
    for (const corners of cut) out.push({ box: f.box, corners, normal: f.normal, flat: corners.map((p) => flatOf(b, p)), flatNormal: f.flatNormal, ...(f.lit ? { lit: f.lit } : {}), ...(f.curve ? { curve: f.curve } : {}) });
  }
  return out;
}

/** What is left of a face among the boxes of other frames near it: its pieces (none: it is hidden whole), or null where it stays as it is. `own`: the boxes of its own frame near it. */
function cutInOthers(f: RenderFace, others: readonly Placed[], own: readonly Placed[], axes: readonly (readonly Vec3[])[]): Vec3[][] | null {
  const lo: Vec3 = [Infinity, Infinity, Infinity];
  const hi: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const p of f.corners) {
    for (let k = 0; k < 3; k++) {
      if (p[k]! < lo[k]!) lo[k] = p[k]!;
      if (p[k]! > hi[k]!) hi[k] = p[k]!;
    }
  }
  const reached = others.filter((o) => !apart(lo, hi, o));
  if (!reached.length) return null;
  const pl = planeOf(f.normal, f.corners[0]!);
  const face = f.corners.map((p) => to2(pl, p));
  const met = crossing(f.normal, pl, face, reached, axes);
  // Few faces are hidden whole or cut: what each box takes of one is worked out only where every corner lies in some box,
  // or an edge runs close under one.
  const whole = face.every((p) => met.some((sides) => holds(sides, p)));
  const cutters = met.filter((sides) => runsCloseUnder(face, sides) && hides(sides, face));
  if (!whole && !cutters.length) return null;
  const into = met.filter((sides) => hides(sides, face));
  if (whole && hidden(face, into)) return [];
  if (!cutters.length) return null;
  // Each cut stops SEAM short of the side it is made at, so the face still reaches just under the other's surface, and the
  // pieces of one face lap by JOIN.
  let pieces: P2[][] = [face];
  for (const sides of cutters) pieces = pieces.flatMap((p) => outsideOf(p, sides, SEAM, SEAM - JOIN));
  // What two boxes that meet both leave of it along their joint lies in them all the same (one of them may stand in the
  // face's own frame).
  const beside = crossing(f.normal, pl, face, own.filter((o) => !apart(lo, hi, o)), axes);
  const all = [...into, ...beside.filter((sides) => hides(sides, face))];
  return pieces.filter((p) => !hidden(p, all)).map((p) => p.map((q) => to3(pl, q)));
}

/** Whether a point of a face's plane lies in a box (its sides on that plane). */
const holds = (sides: readonly Side[], p: P2): boolean => sides.every((s) => depthIn(s, p) >= -EPS * s.l);

/** Whether a box (its sides on a face's plane) hides more of the face than a line. */
function hides(sides: readonly Side[], face: P2[]): boolean {
  let hit: P2[] = face;
  for (const s of sides) if (hit.length >= 3) hit = partWhere(hit, (p) => depthIn(s, p));
  return hit.length >= 3 && width(hit) > EPS;
}

/** Those of these boxes that a face may run through, by the sides that cross its plane. */
function crossing(normal: Vec3, pl: Plane, face: P2[], boxes: readonly Placed[], axes: readonly (readonly Vec3[])[]): Side[][] {
  const found: Side[][] = [];
  let frame = -1;
  // The face's plane in a frame's own coordinates, for the first `known` axes: axis k reads c[k] + a[k]·x + b[k]·y there
  // (from low[k] to high[k] over the face), l[k] is how fast that grows and n[k] how far the face looks along the axis.
  let known = 0;
  const a: Vec3 = [0, 0, 0];
  const b: Vec3 = [0, 0, 0];
  const c: Vec3 = [0, 0, 0];
  const l: Vec3 = [0, 0, 0];
  const n: Vec3 = [0, 0, 0];
  const low: Vec3 = [0, 0, 0];
  const high: Vec3 = [0, 0, 0];
  for (const { m, frame: g } of boxes) {
    if (g !== frame) {
      frame = g;
      known = 0;
    }
    // Beside the box, or in the plane of one of its sides: hidden there only if they look at one another (the same way: clipAcrossFrames).
    let beside = false;
    for (let k = 0; k < 3 && !beside; k++) {
      if (k === known) {
        known++;
        const axis = axes[g]![k]!;
        a[k] = dot(axis, pl.u);
        b[k] = dot(axis, pl.v);
        l[k] = Math.hypot(a[k]!, b[k]!);
        n[k] = dot(axis, normal);
        c[k] = n[k]! * pl.d;
        low[k] = Infinity;
        high[k] = -Infinity;
        for (const p of face) {
          const at = c[k]! + a[k]! * p[0] + b[k]! * p[1];
          if (at < low[k]!) low[k] = at;
          if (at > high[k]!) high[k] = at;
        }
      }
      if (l[k]! >= 1e-6) beside = high[k]! <= m.min[k]! + EPS * l[k]! || low[k]! >= m.max[k]! - EPS * l[k]!;
      else beside = n[k]! > 0 ? high[k]! > m.max[k]! - EPS || low[k]! < m.min[k]! - EPS : low[k]! < m.min[k]! + EPS || high[k]! > m.max[k]! + EPS;
    }
    if (beside) continue;
    const sides: Side[] = [];
    for (let k = 0; k < 3; k++) if (l[k]! >= 1e-6) sides.push({ a: -a[k]!, b: -b[k]!, c: m.max[k]! - c[k]!, l: l[k]! }, { a: a[k]!, b: b[k]!, c: c[k]! - m.min[k]!, l: l[k]! });
    found.push(sides);
  }
  return found;
}

/** Whether these boxes hide a face whole between them (each corner in one of them, to begin with; most often all in one). */
function hidden(face: P2[], by: readonly (readonly Side[])[]): boolean {
  if (!face.every((p) => by.some((sides) => holds(sides, p)))) return false;
  if (by.some((sides) => face.every((p) => holds(sides, p)))) return true;
  let left: P2[][] = [face];
  for (const sides of by) left = left.flatMap((p) => outsideOf(p, sides, -EPS, -EPS));
  return !left.length;
}

/** Whether an edge of a face runs inside a box (its sides on the face's plane) close under one of these sides, the face going down from it there. */
function runsCloseUnder(face: readonly P2[], sides: readonly Side[]): boolean {
  const turn = Math.sign(area2(face));
  for (let i = 0; i < face.length; i++) {
    const p = face[i]!;
    const q = face[(i + 1) % face.length]!;
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (long < SHINE_LONG) continue;
    // The stretch of it inside the box, as shares of its length.
    let from = 0;
    let to = 1;
    for (const s of sides) {
      const dp = depthIn(s, p) + EPS * s.l;
      const dq = depthIn(s, q) + EPS * s.l;
      if (dp < 0 && dq < 0) to = -1;
      else if (dp < 0) from = Math.max(from, dp / (dp - dq));
      else if (dq < 0) to = Math.min(to, dp / (dp - dq));
    }
    if ((to - from) * long < SHINE_LONG) continue;
    // The way into the face from the edge.
    const inward: P2 = [(-turn * (q[1] - p[1])) / long, (turn * (q[0] - p[0])) / long];
    for (const s of sides) {
      if (s.a * inward[0] + s.b * inward[1] < -1e-6) continue;
      const dp = depthIn(s, p);
      const dq = depthIn(s, q);
      const d0 = dp + (dq - dp) * from;
      const d1 = dp + (dq - dp) * to;
      const least = Math.min(d0, d1);
      const most = Math.max(d0, d1);
      if (least > SHINE) continue;
      const share = most <= SHINE ? 1 : (SHINE - least) / (most - least);
      if (share * (to - from) * long >= SHINE_LONG) return true;
    }
  }
  return false;
}

/**
 * A convex polygon less what lies inside a box (its sides on the polygon's plane), as convex pieces: each goes on `under`
 * past the side it ends at, the next begins at `rest`. The largest is taken off first: in the sides' own order one that
 * comes out close to the box's corner left a sliver a millimetre wide beside its main piece.
 */
function outsideOf(poly: P2[], sides: readonly Side[], under: number, rest: number): P2[][] {
  let hit: P2[] = poly;
  for (const s of sides) if (hit.length >= 3) hit = partWhere(hit, (p) => depthIn(s, p));
  if (hit.length < 3 || width(hit) <= EPS) return [poly];
  const pieces: P2[][] = [];
  let left: P2[] = poly;
  const open = sides.slice();
  while (left.length >= 3) {
    let most = 0;
    let piece: P2[] = [];
    let at = -1;
    for (let i = open.length - 1; i >= 0; i--) {
      const s = open[i]!;
      if (left.every((p) => depthIn(s, p) >= -EPS * s.l)) {
        open.splice(i, 1);
        if (at > i) at--;
        continue;
      }
      const part = partWhere(left, (p) => under * s.l - depthIn(s, p));
      const area = part.length < 3 ? 0 : Math.abs(area2(part));
      if (at < 0 || area > most) [most, piece, at] = [area, part, i];
    }
    if (at < 0) break;
    const s = open[at]!;
    if (piece.length >= 3 && width(piece) > EPS) pieces.push(piece);
    left = partWhere(left, (p) => depthIn(s, p) - rest * s.l);
    open.splice(at, 1);
  }
  return pieces;
}

/**
 * The faces of a board with cut ends: the box's own, each cut at the planes, and the cuts' own faces. The texture lies
 * along the board on every face (`flat`: how far along it, and how far across the face), so the grain runs its length.
 */
function cutFaces(b: WorldBox, box: number): RenderFace[] {
  const q = boxQuat(b.yaw, b.pitch, b.roll);
  const c = centre(b);
  const alongX = b.max[0] - b.min[0] >= b.max[2] - b.min[2];
  const half: Vec3 = [(b.max[0] - b.min[0]) / 2, (b.max[1] - b.min[1]) / 2, (b.max[2] - b.min[2]) / 2];
  let faces = axisFaces([-half[0], -half[1], -half[2]], half).map(([corners, n]) => ({ corners: corners.map((p) => rot(q, p).map((v, i) => v + c[i]!) as Vec3), normal: rot(q, n) }));
  for (const cut of b.cuts ?? []) {
    const over = (p: Vec3) => (p[0] - cut.at[0]) * cut.n[0] + (p[2] - cut.at[1]) * cut.n[1];
    const rim: Vec3[] = [];
    faces = faces.flatMap((f) => {
      const kept: Vec3[] = [];
      f.corners.forEach((p, i) => {
        const r = f.corners[(i + 1) % f.corners.length]!;
        const [a, d] = [over(p), over(r)];
        if (a <= 0) kept.push(p);
        if (a <= 0 !== d <= 0) {
          const t = a / (a - d);
          const at: Vec3 = [p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t, p[2] + (r[2] - p[2]) * t];
          kept.push(at);
          rim.push(at);
        }
      });
      // (A side the cut only leaves an edge of is gone.)
      const near = (p: Vec3, r: Vec3) => Math.hypot(r[0] - p[0], r[1] - p[1], r[2] - p[2]) < 1e-6;
      const corners = kept.filter((p, i) => !near(p, kept[(i + 1) % kept.length]!));
      return corners.length > 2 ? [{ corners, normal: f.normal }] : [];
    });
    if (cut.met || rim.length < 3) continue;
    // The cut itself: its corners (each on two faces) round their middle, in the order the other faces run.
    const normal: Vec3 = [cut.n[0], 0, cut.n[1]];
    const ring = rim.filter((p, i) => rim.findIndex((o) => Math.hypot(o[0] - p[0], o[1] - p[1], o[2] - p[2]) < 1e-6) === i);
    const mid = [0, 1, 2].map((k) => ring.reduce((s, p) => s + p[k]!, 0) / ring.length);
    const turn = (p: Vec3) => Math.atan2(p[1] - mid[1]!, (p[0] - mid[0]!) * normal[2] - (p[2] - mid[2]!) * normal[0]);
    faces.push({ corners: ring.sort((o, p) => turn(o) - turn(p)), normal });
  }
  return faces.map(({ corners, normal }) => {
    const own = rot(conj(q), normal);
    const side = Math.abs(own[1]) < 0.7;
    const flat = corners.map((p): Vec3 => {
      const l = rot(conj(q), [p[0] - c[0], p[1] - c[1], p[2] - c[2]]);
      const [long, wide] = alongX ? [l[0], l[2]] : [l[2], l[0]];
      const end = side && Math.abs(alongX ? own[0] : own[2]) > 0.5;
      return [end ? long + wide : long, side ? l[1] : wide, 0];
    });
    return { box, corners, normal, flat, flatNormal: [0, 0, 1] };
  });
}

/**
 * The faces to draw for these boxes (props and barriers draw nothing). `draw`, when given, picks
 * the boxes whose faces are wanted; every drawn box still hides and outranks (MapMaker draws one
 * level at a time but the levels still meet). A face is a convex polygon: a rectangle, or a piece
 * of one where a box in another frame cut it. `frames` (faceFrames of a longer list this one is part of): compare
 * the boxes in that list's frames, so their faces come out exactly as a pass over the whole list cuts them.
 */
export function visibleFaces(boxes: readonly WorldBox[], draw: (i: number) => boolean = () => true, frames?: FaceFrames): RenderFace[] {
  const out: RenderFace[] = [];
  const strips = new Set<RenderFace>();
  const groups = frameGroups(boxes, squareEnded, frames);
  const frameOf = new Int32Array(boxes.length).fill(-1);
  groups.forEach((g, k) => {
    for (const m of g.members) frameOf[m.i] = k;
  });
  for (const g of groups) {
    const ident = isIdentity(g.q);
    for (const f of clipGroup(boxes, g, draw)) {
      const m = g.members[f.m]!;
      const b = boxes[m.i]!;
      const fb = fragmentBox(m, f);
      const [corners, n] = axisFaces(fb.min, fb.max)[f.face]!;
      if (ident && !b.yaw && !b.pitch && !b.roll) {
        out.push({ box: m.i, corners, normal: n, flat: b.texOrigin ? corners.map((p) => flatOf(b, p)) : corners, flatNormal: n });
      } else {
        // Back to world, and into the box's own unturned frame for the texture.
        const world = ident ? corners : corners.map((p) => rot(g.q, p));
        const normal = ident ? n : rot(g.q, n);
        const fn = flatNormalOf(b, normal);
        out.push({ box: m.i, corners: world, normal, flat: world.map((p) => flatOf(b, p)), flatNormal: fn });
      }
      const made = out[out.length - 1]!;
      if (b.lit && Math.abs(made.normal[1]) > 0.5) made.lit = b.lit;
      if (b.curve) made.curve = b.curve;
      if (f.strip) strips.add(made);
    }
  }
  const all = clipInOthers(boxes, groups, clipAcrossFrames(boxes, groups, out, frameOf, strips));
  boxes.forEach((b, i) => {
    if (b.cuts && isDrawnBox(b) && draw(i)) all.push(...cutFaces(b, i));
  });
  return all;
}

/**
 * Coplanar overlaps: places where two drawn boxes' faces lie in the same plane, face the same
 * way and overlap by more than SLIVER both ways (each pair of faces once), in any frame. With
 * `faces` (from visibleFaces), the overlaps left among those faces instead: what still draws
 * twice. Smaller than `minArea` (m²) is ignored: a dot of 2 mm, where two strips over hairs cross.
 */
export function coplanarOverlaps(boxes: readonly WorldBox[], o: { faces?: readonly RenderFace[]; minArea?: number } = {}): CoplanarOverlap[] {
  const minArea = o.minArea ?? (HAIR + 2 * JOIN) ** 2;
  const out: CoplanarOverlap[] = [];
  const list: readonly { box: number; corners: readonly Vec3[]; normal: Vec3 }[] = o.faces ?? wholeFaces(frameGroups(boxes, squareEnded));
  interface Item {
    box: number;
    poly: P2[];
    bb: [number, number, number, number];
    pl: Plane;
  }
  const byPlane = new Map<string, Item[]>();
  for (const f of list) {
    const pl = planeOf(f.normal, f.corners[0]!);
    const key = planeKey(f.normal, pl.d);
    const poly = f.corners.map((p) => to2(pl, p));
    let l = byPlane.get(key);
    if (!l) byPlane.set(key, (l = []));
    l.push({ box: f.box, poly, bb: bounds2(poly), pl });
  }
  const check = (p: Item, q: Item) => {
    if (p.box === q.box || Math.abs(dot(p.pl.n, q.pl.n) - 1) > 1e-6 || Math.abs(p.pl.d - q.pl.d) > EPS) return;
    if (p.bb[0] >= q.bb[2] - SLIVER || q.bb[0] >= p.bb[2] - SLIVER || p.bb[1] >= q.bb[3] - SLIVER || q.bb[1] >= p.bb[3] - SLIVER) return;
    // Both on p's plane basis (normals within 1e-6 of each other: the bases agree as closely).
    const hit = intersect(p.poly, q.poly);
    if (hit.length < 3) return;
    const area = Math.abs(area2(hit));
    if (area < minArea || width(hit) <= SLIVER) return;
    const corners = hit.map((c) => to3(p.pl, c));
    const center = [0, 1, 2].map((k) => corners.reduce((s, c) => s + c[k]!, 0) / corners.length) as Vec3;
    out.push({ a: Math.min(p.box, q.box), b: Math.max(p.box, q.box), area, center, corners, normal: p.pl.n });
  };
  for (const [key, items] of byPlane) {
    // Sweep along the plane's first axis so only faces overlapping on it are compared.
    const sorted = [...items].sort((x, y) => x.bb[0] - y.bb[0]);
    for (let x = 0; x < sorted.length; x++) {
      for (let y = x + 1; y < sorted.length; y++) {
        if (sorted[y]!.bb[0] >= sorted[x]!.bb[2] - SLIVER) break;
        check(sorted[x]!, sorted[y]!);
      }
    }
    // Planes that straddle a rounding edge land in neighbouring buckets.
    const [nk, dk] = key.split(':');
    for (const q of byPlane.get(`${nk}:${Number(dk) + 1}`) ?? []) for (const p of items) check(p, q);
  }
  return out;
}
