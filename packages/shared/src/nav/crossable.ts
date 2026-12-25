import type { Vec3 } from '../math.ts';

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
