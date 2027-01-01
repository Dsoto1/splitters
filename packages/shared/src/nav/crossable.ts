import { hypot, type Vec3 } from '../math.ts';
import { PLAYER } from '../sim/constants.ts';
import type { PhysicsWorld } from '../sim/physics.ts';

/** How far above or below its feet (m) a body's own ground on the navmesh lies at most: it runs smooth over stairs and bumps. */
export const OWN_LEVEL = 1;

/**
 * Whether a body gets from `a` to `b` in one go: straight across at the higher one's level, nothing in the way at `heights`
 * (m, the last the highest) over it, and between that and the lower one's ground nothing either. Two places over each other
 * have a clear line across and a floor between them: a bot hopped on the spot over a room it wanted to get to, seconds on
 * end. `free`: nothing solid on the line between two points.
 */
export function crossable(free: (a: Vec3, b: Vec3) => boolean, a: Vec3, b: Vec3, heights: readonly number[]): boolean {
  const top = Math.max(a.y, b.y);
  for (const h of heights) if (!free({ x: a.x, y: top + h, z: a.z }, { x: b.x, y: top + h, z: b.z })) return false;
  const low = a.y < b.y ? a : b;
  return top - low.y < OWN_LEVEL || free({ x: low.x, y: top + heights[heights.length - 1]!, z: low.z }, { x: low.x, y: low.y + 0.5, z: low.z });
}

/** Over the ground (m) from where a body needs room to walk: over a step. */
const ROOM_FROM = PLAYER.maxStepHeight + 0.05;
/** How far apart (m) the way across is checked for room for the body, and how much slimmer it is taken than it is (m). */
const ROOM_STEP = 0.3;
const ROOM_GRAZE = 0.02;

/**
 * Whether a whole standing body (`k`: its size, BODY_SIZES) gets from `a` to `b` in one go: `crossable`'s way with room for its shoulders
 * and its head all along it. A line passes where a body doesn't: beside the corner of the plate it stands on, straight down (Riot
 * Junction), or under a slab at its forehead (The Spillway): bots walked at both, stuck, until they died.
 */
export function bodyCrosses(physics: PhysicsWorld, a: Vec3, b: Vec3, k = 1): boolean {
  const top = Math.max(a.y, b.y);
  const radius = PLAYER.radius * k - ROOM_GRAZE;
  const room = (x: number, low: number, z: number): boolean => physics.headroom({ x, y: low + ROOM_FROM * k, z }, top - low + (PLAYER.height - ROOM_FROM) * k, radius);
  const n = Math.ceil(hypot(b.x - a.x, b.z - a.z) / ROOM_STEP);
  for (let i = 1; i <= n; i++) if (!room(a.x + ((b.x - a.x) * i) / n, top, a.z + ((b.z - a.z) * i) / n)) return false;
  const low = a.y < b.y ? a : b;
  return top - low.y < OWN_LEVEL || room(low.x, low.y, low.z);
}
