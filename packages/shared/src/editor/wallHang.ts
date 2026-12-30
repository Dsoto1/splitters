/**
 * (DYERS-TOOLS E) Hang on walls: a wall piece (a banner, a board, an awning, a vine curtain) goes on the wall where the
 * pointer is, its back flat on it, at that height, over floor, water or nothing; a drag along the wall makes a row of
 * them, side by side. What is saved are ordinary props, as if placed one by one, and "Settle all" leaves them hanging
 * (map/settle.ts hangsThere). Everything that isn't a wall piece is placed on what is under the pointer, as ever.
 */
import { getProp } from '../content/props.ts';
import { isEnvModel } from '../content/environment.ts';
import { HANGING_PROPS } from '../map/settle.ts';
import { yawXZ, type WorldBox } from '../map/geometry.ts';
import type { TerrainData } from '../map/terrain.ts';
import type { Vec3 } from '../math.ts';
import { surfaceHit } from './surfaceSnap.ts';

/** The deepest thing that hangs (an awning), and how much of its width its depth may be. */
const DEEPEST = 1.5;
const SLENDER = 0.45;
/** What has a body, or is no wider than deep, hangs only as thin as this. */
const THIN = 0.2;
/** So far off the wall (as what stands against one): nothing flickers against it. */
const CLEAR = 0.005;
/** The most a drag hangs. */
export const HANG_MOST = 40;
const QUARTER = Math.PI / 2;

/**
 * Whether a prop is a piece for a wall: upright and flat, or slender with nothing to bump into. (A chandelier hangs from
 * its ceiling; a rug lies; a market stall's canopy stands on its own posts.)
 */
export function wallPiece(model: string): boolean {
  const def = getProp(model);
  if (!def || isEnvModel(model) || HANGING_PROPS.has(model)) return false;
  const [thick, wide] = [Math.min(def.size[0], def.size[2]), Math.max(def.size[0], def.size[2])];
  if (def.size[1] < thick / 5 || def.size[1] < 0.15) return false;
  return thick <= THIN ? def.size[1] > thick && thick <= wide * 0.8 : !def.collision && thick <= DEEPEST && thick <= wide * SLENDER;
}

/** A piece hung: its place (its foot's middle) and turn, and the wall: its outward way, how far out it lies, and the size it takes along it. */
export interface Hung {
  position: [number, number, number];
  yaw: number;
  /** The wall's outward normal (x, z). */
  n: readonly [number, number];
  /** Along the wall, a piece's width. */
  width: number;
}

const round3 = (v: number) => Math.round(v * 1000) / 1000 + 0;
const turned = (yaw: number) => Math.round(Math.atan2(Math.sin(yaw), Math.cos(yaw)) * 10000) / 10000 + 0;
/** What can be hung on: what is built, no loose prop and no trim. */
const walls = (boxes: readonly WorldBox[]) => boxes.filter((b) => b.kind !== 'prop' && b.kind !== 'barrier' && b.kind !== 'trim');

/**
 * Its size along the wall, how far its middle stands off it (every catalogue piece fills its box, its flat
 * back at -z), and the quarter turns that lay its flat side on it: its own, and the `turn` asked for.
 */
function laid(model: string, scale: number, turn: number): { width: number; off: number; height: number; quarters: number } {
  const [w, h, d] = getProp(model)!.size;
  const quarters = Math.round(turn / QUARTER) + (w < d ? 1 : 0);
  const [width, depth] = quarters % 2 ? [d, w] : [w, d];
  return { width: width * scale, off: (depth * scale) / 2, height: h * scale, quarters };
}

/**
 * Where a wall piece hangs under the pointer's ray: its back on the wall, its middle at the height pointed at. `snap`
 * rounds its place along a wall that is square to the grid, and its height. Null: the ray meets no wall first.
 */
export function hangAt(origin: Vec3, dir: Vec3, boxes: readonly WorldBox[], ground: TerrainData | null, prop: { model: string; scale: number; turn: number }, snap: (v: number) => number = (v) => v): Hung | null {
  if (!wallPiece(prop.model)) return null;
  const hit = surfaceHit(origin, dir, boxes, ground);
  if (hit?.on !== 'side' || !hit.box || hit.box.kind === 'prop' || hit.box.pitch || hit.box.roll) return null;
  const len = Math.hypot(hit.normal[0], hit.normal[2]);
  if (len < 0.99) return null;
  const n = [hit.normal[0] / len, hit.normal[2] / len] as const;
  const { width, off, height, quarters } = laid(prop.model, prop.scale, prop.turn);
  // Along the wall is (nz, -nx), its right hand as one looks out of it.
  const out = hit.point.x * n[0] + hit.point.z * n[1] + off + CLEAR;
  const square = Math.abs(n[0]) < 1e-6 || Math.abs(n[1]) < 1e-6;
  const [sx, sz] = square ? [snap(hit.point.x), snap(hit.point.z)] : [hit.point.x, hit.point.z];
  const at = sx * n[1] - sz * n[0];
  return { position: [round3(out * n[0] + at * n[1]), round3(snap(hit.point.y - height / 2)), round3(out * n[1] - at * n[0])], yaw: turned(Math.atan2(n[0], n[1]) + quarters * QUARTER), n, width };
}

/** Whether the pointer's ray meets something built that is tilted (a pitched roof's edge): nothing hangs there, and MapMaker says so. */
export function tiltedHere(origin: Vec3, dir: Vec3, boxes: readonly WorldBox[], ground: TerrainData | null): boolean {
  const box = surfaceHit(origin, dir, boxes, ground)?.box;
  return !!box && box.kind !== 'prop' && !!(box.pitch || box.roll);
}

/** Whether a wall stands behind a hung piece, from side to side, at half its height. */
function backed(boxes: readonly WorldBox[], h: Hung, position: Hung['position'], off: number, height: number): boolean {
  const y = position[1] + height / 2;
  return [-0.4, 0.4].every((s) => {
    const [x, z] = [position[0] - h.n[0] * (off + 0.05) + h.n[1] * s * h.width, position[2] - h.n[1] * (off + 0.05) - h.n[0] * s * h.width];
    return boxes.some((b) => {
      if (y < b.min[1] || y > b.max[1]) return false;
      const [lx, lz] = yawXZ(x - (b.min[0] + b.max[0]) / 2, z - (b.min[2] + b.max[2]) / 2, -(b.yaw ?? 0));
      return Math.abs(lx) <= (b.max[0] - b.min[0]) / 2 + 1e-3 && Math.abs(lz) <= (b.max[2] - b.min[2]) / 2 + 1e-3;
    });
  });
}

export interface HungRow {
  at: Hung[];
  /** Why it is shorter than the drag, in words, or null. */
  stopped: string | null;
}

/**
 * A row along the wall from a hung piece to where the pointer's ray meets that wall's plane now: each beside the one
 * before it, as many as fit up to the pointer. It ends where the wall does, at HANG_MOST, and at `room` (what the map
 * still takes).
 */
export function hangRow(first: Hung, origin: Vec3, dir: Vec3, boxes: readonly WorldBox[], prop: { model: string; scale: number; turn: number }, room = Infinity): HungRow {
  const { off, height } = laid(prop.model, prop.scale, prop.turn);
  const [nx, nz] = first.n;
  const face = first.position[0] * nx + first.position[2] * nz;
  const into = dir.x * nx + dir.z * nz;
  const t = Math.abs(into) < 1e-6 ? -1 : (face - origin.x * nx - origin.z * nz) / into;
  const along = t < 0 ? 0 : (origin.x + dir.x * t - first.position[0]) * nz - (origin.z + dir.z * t - first.position[2]) * nx;
  const wanted = Math.floor(Math.abs(along) / first.width + 0.5);
  const built = walls(boxes);
  const at: Hung[] = [first];
  const hand = Math.sign(along);
  for (let i = 1; i <= wanted; i++) {
    if (at.length >= room) return { at, stopped: 'the map is full' };
    if (at.length >= HANG_MOST) return { at, stopped: `${HANG_MOST} is the most one drag hangs` };
    const by = hand * i * first.width;
    const position: Hung['position'] = [round3(first.position[0] + nz * by), first.position[1], round3(first.position[2] - nx * by)];
    if (!backed(built, first, position, off, height)) return { at, stopped: 'the wall ends there' };
    at.push({ ...first, position });
  }
  return { at, stopped: null };
}
