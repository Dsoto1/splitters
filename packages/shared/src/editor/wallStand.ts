import type { Side } from '../map/catalog.ts';
import { yawXZ, type WorldBox } from '../map/geometry.ts';
import type { TerrainData } from '../map/terrain.ts';
import type { Vec3 } from '../math.ts';
import { restUnder, surfaceHit, type Rest, type SurfaceHit } from './surfaceSnap.ts';

/**
 * Standing against walls (docs/MAPMAKER_BLOCKS.md section 2): where a prop group, or a prop with **Stand against walls**
 * ticked, comes to stand near a wall: its back flat against it, and in a corner its side against the other one. A wall is
 * anything built (a tile's wall, a building's, a block) with an upright face from the floor to a metre up, turned any way.
 */

/** What stands there, seen from above: so wide and so deep, its middle in the middle, facing +Z (its back at −d/2). */
export interface StandFrame {
  w: number;
  d: number;
}

export interface Stand {
  /** Its middle, on the floor. */
  position: [number, number, number];
  yaw: number;
  /** The walls it touches, by the side of the room they are on: none out in the open, two in a corner. */
  against: Side[];
  /** There is less room between two walls than it needs: it stands in the middle, in both. */
  tight: boolean;
}

/** From this near (metres, over touching) a wall pulls. */
const PULLS = 0.35;
/** A wall reaches down to the floor (this near) and at least so high over it. */
const FOOT = 0.3;
const HIGH = 1;
/** And at least so wide: the end of a wall, a doorway's jamb, a post is none by itself. */
const WIDE = 0.75;
/** So far past its wall a building's corner post shows in the room (metres, with a little to spare). */
const POST = 0.12;
/** So far off a wall it stands (as the kit's own rooms have it): nothing flickers against the wall, and nothing is in it. */
const CLEAR = 0.005;
const QUARTER = Math.PI / 2;

/** An upright face: its outward normal, how far out along that it lies, and from where to where it runs along (nz, −nx). */
interface Face {
  nx: number;
  nz: number;
  out: number;
  from: number;
  to: number;
}

/** The walls' faces within `reach` of a point on the floor at `y`. */
function facesNear(boxes: readonly WorldBox[], x: number, y: number, z: number, reach: number): Face[] {
  const faces: Face[] = [];
  for (const b of boxes) {
    if (b.kind === 'prop' || b.kind === 'trim' || b.kind === 'barrier' || b.pitch || b.roll || b.min[1] > y + FOOT || b.max[1] < y + HIGH) continue;
    const [cx, cz] = [(b.min[0] + b.max[0]) / 2, (b.min[2] + b.max[2]) / 2];
    const [hw, hd] = [(b.max[0] - b.min[0]) / 2, (b.max[2] - b.min[2]) / 2];
    if (Math.hypot(x - cx, z - cz) > Math.hypot(hw, hd) + reach) continue;
    for (const [lx, lz, half, along] of [[0, 1, hd, hw], [0, -1, hd, hw], [1, 0, hw, hd], [-1, 0, hw, hd]] as const) {
      const [nx, nz] = yawXZ(lx, lz, b.yaw ?? 0);
      const mid = cx * nz - cz * nx;
      faces.push({ nx, nz, out: cx * nx + cz * nz + half, from: mid - along, to: mid + along });
    }
  }
  return faces;
}

/** The side of a room a wall is on, by which way its face looks. */
const sideOf = (f: Pick<Face, 'nx' | 'nz'>): Side => (Math.abs(f.nx) > Math.abs(f.nz) ? (f.nx > 0 ? 'W' : 'E') : f.nz > 0 ? 'S' : 'N');

const round3 = (v: number) => Math.round(v * 1000) / 1000 + 0;
const turned = (yaw: number) => Math.round(Math.atan2(Math.sin(yaw), Math.cos(yaw)) * 10000) / 10000 + 0;

/**
 * Where something of this frame comes to stand at a point on the floor. By a wall it turns its back to it (`turn`: and
 * from there by whole quarters) and touches it; in a corner it touches the second wall too. Out in the open it stands at
 * the point, turned by `turn`. `snap` rounds its place in the open and along a wall that is square to the grid.
 */
export function standWhere(boxes: readonly WorldBox[], point: readonly [number, number, number], frame: StandFrame, opts: { turn: number; snap?: (v: number) => number }): Stand {
  const [px, y, pz] = point;
  const snap = opts.snap ?? ((v: number) => v);
  const quarters = Math.round(opts.turn / QUARTER);
  const [along, across] = (quarters % 2 ? [frame.d, frame.w] : [frame.w, frame.d]).map((v) => v / 2 + CLEAR) as [number, number];
  const faces = facesNear(boxes, px, y, pz, Math.max(along * 2, across) + 2 * PULLS);
  let wall: Face | null = null;
  let near = across + PULLS;
  for (const f of faces) {
    const [off, at] = [px * f.nx + pz * f.nz - f.out, px * f.nz - pz * f.nx];
    if (off < -0.02 || off >= near || at < f.from || at > f.to) continue;
    // (What shows of a post at a wall's end, in the room's corner: that wall.)
    const of = f.to - f.from >= WIDE ? f : faces.find((g) => g.to - g.from >= WIDE && g.nx * f.nx + g.nz * f.nz > 0.999 && Math.abs(g.out - f.out) < PULLS && at > g.from - POST && at < g.to + POST);
    if (of) [wall, near] = [of, off];
  }
  if (!wall) return { position: [round3(snap(px)), y, round3(snap(pz))], yaw: turned(opts.turn), against: [], tight: false };

  const { nx, nz } = wall;
  // Along the wall is (nz, −nx), its right hand as one looks out of it.
  const alongIt = (x: number, z: number) => x * nz - z * nx;
  const here = alongIt(px, pz);
  const square = Math.abs(nx) < 1e-6 || Math.abs(nz) < 1e-6;
  const out = wall.out + across;
  /** The nearest wall that ends it on one hand, of those it would reach: which it is, and how far along. */
  const endOn = (hand: 1 | -1): { side: Side; at: number } | null => {
    let end: { side: Side; at: number } | null = null;
    for (const f of faces) {
      if (alongIt(f.nx, f.nz) * hand > -0.999) continue;
      const at = -f.out * hand;
      const gap = (at - here) * hand;
      if (gap < -0.02 || gap > along + PULLS || (end && (end.at - at) * hand <= 0)) continue;
      // (Only one that stands beside it, not one further out in the room.)
      const [a, b] = hand > 0 ? [f.from, f.to] : [-f.to, -f.from];
      if (Math.min(b, out + across) - Math.max(a, out - across) >= 0.05) end = { side: sideOf(f), at };
    }
    return end;
  };
  const [right, left] = [endOn(1), endOn(-1)];
  const tight = !!right && !!left && right.at - left.at < along * 2 - 2 * CLEAR - 1e-6;
  const touches = tight ? [right, left] : right && (!left || right.at - here < here - left.at) ? [right] : left ? [left] : [];
  let to = square ? alongIt(snap(px), snap(pz)) : here;
  if (tight) to = (right!.at + left!.at) / 2;
  else if (touches[0]) to = touches[0] === right ? right.at - along : left!.at + along;
  // (Off what stands out of the wall behind it: a building's corner post, a pilaster.)
  const proud = Math.max(0, ...faces.flatMap((f) => (alongIt(f.nx, f.nz) ** 2 < 1e-4 && f.nx * nx + f.nz * nz > 0 && f.out - wall.out < PULLS && Math.min(f.to, to + along) - Math.max(f.from, to - along) > 2 * CLEAR ? [f.out - wall.out] : [])));
  const off = out + proud;
  return { position: [round3(off * nx + to * nz), y, round3(off * nz - to * nx)], yaw: turned(Math.atan2(nx, nz) + quarters * QUARTER), against: [sideOf(wall), ...touches.map((t) => t.side)], tight };
}

/** A wall is no thicker than this (metres): its top holds nothing one would furnish. */
const THICK = 1;
/** Its foot is asked for this far off its face. */
const BESIDE = 0.15;

/**
 * A wall's top pointed at: the foot of that wall, on the side one looks into (from straight above, the side nearer the
 * pointer), or null where it is no wall, or there is no floor a wall's height below.
 */
function footOf(hit: SurfaceHit, dir: Vec3, boxes: readonly WorldBox[], ground: TerrainData | null): { x: number; y: number; z: number } | null {
  const b = hit.box;
  if (hit.on !== 'top' || !b || b.kind === 'prop' || b.pitch || b.roll) return null;
  const [w, d] = [b.max[0] - b.min[0], b.max[2] - b.min[2]];
  if (Math.min(w, d) > THICK) return null;
  const [nx, nz] = yawXZ(w < d ? 1 : 0, w < d ? 0 : 1, b.yaw ?? 0);
  const off = (hit.point.x - (b.min[0] + b.max[0]) / 2) * nx + (hit.point.z - (b.min[2] + b.max[2]) / 2) * nz;
  const into = dir.x * nx + dir.z * nz;
  const side = (Math.abs(into) > 0.2 ? into : off) < 0 ? -1 : 1;
  // (Clear of the wall itself, which settling lets things overhang a little.)
  const out = Math.min(w, d) / 2 + BESIDE - off * side;
  const [x, z] = [hit.point.x + nx * side * out, hit.point.z + nz * side * out];
  const foot = restUnder(boxes, ground, x, z, hit.point.y);
  return foot && hit.point.y - foot.y >= HIGH ? { x, y: foot.y, z } : null;
}

/**
 * What is built among some boxes (no loose props), once per list: the pointer asks at every move. No list is changed once
 * it is made: an edit, an undo or another level makes a new one (client surfaceBoxes.ts, mapActions.ts surfaceBoxes).
 */
const builtOf = new WeakMap<readonly WorldBox[], readonly WorldBox[]>();
function builtAmong(boxes: readonly WorldBox[]): readonly WorldBox[] {
  let built = builtOf.get(boxes);
  if (!built) builtOf.set(boxes, (built = boxes.filter((b) => b.kind !== 'prop')));
  return built;
}

/** Where something dropped under the pointer's ray stands, and what on (`sourceId`: null, the ground). */
export interface StandDrop extends Stand {
  on: Rest['on'];
  sourceId: string | null;
  hit: SurfaceHit;
}

/**
 * Where a group (or a prop that stands against walls) goes under the pointer: on what is there, as a prop does
 * (surfaceSnap.ts propDrop), and against the wall it points at or stands near. Pointing at a wall, its top too, means the
 * floor at its foot. `walls` off: they pull nothing (Ctrl). Null when the ray meets nothing.
 */
export function standDrop(origin: Vec3, dir: Vec3, boxes: readonly WorldBox[], ground: TerrainData | null, frame: StandFrame, opts: { turn: number; snap?: (v: number) => number; walls?: boolean }): StandDrop | null {
  const hit = surfaceHit(origin, dir, boxes, ground);
  if (!hit) return null;
  let { x, z } = hit.point;
  let y = hit.point.y;
  let from = boxes;
  const built = builtAmong(boxes);
  const wall = opts.walls === false ? null : footOf(hit, dir, built, ground);
  if (wall) [x, y, z, from] = [wall.x, wall.y, wall.z, built];
  else if (hit.on === 'side') {
    const len = Math.hypot(hit.normal[0], hit.normal[2]) || 1;
    [x, z] = [x + (hit.normal[0] / len) * BESIDE, z + (hit.normal[2] / len) * BESIDE];
    // (At a wall's foot: the floor, not the table that stands there.)
    if (hit.box?.kind !== 'prop') from = built;
    const foot = restUnder(from, ground, x, z, y);
    if (!foot) return null;
    y = foot.y;
  }
  const stand = standWhere(opts.walls === false ? [] : built, [x, y, z], frame, opts);
  const rest = restUnder(from, ground, stand.position[0], stand.position[2], y + FOOT);
  if (!rest) return null;
  return { ...stand, position: [stand.position[0], rest.y, stand.position[2]], on: rest.on, sourceId: rest.sourceId, hit };
}

const WALL: Record<Side, string> = { N: 'north', E: 'east', S: 'south', W: 'west' };

/** A stand in words, for the status line: "against the north wall", "in the north-east corner"; null in the open. */
export function standSays(s: Pick<Stand, 'against' | 'tight'>): string | null {
  const [a, b] = s.against;
  if (!a) return null;
  if (s.tight) return `too wide for the space at the ${WALL[a]} wall`;
  if (!b) return `against the ${WALL[a]} wall`;
  const [ns, ew] = a === 'N' || a === 'S' ? [a, b] : [b, a];
  return (ns === 'N' || ns === 'S') && (ew === 'E' || ew === 'W') ? `in the ${WALL[ns]}-${WALL[ew]} corner` : `against the ${WALL[a]} and ${WALL[b]} walls`;
}
