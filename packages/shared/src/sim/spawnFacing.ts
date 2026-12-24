import type { Vec3 } from '../math.ts';

/** Less than this free straight ahead (m), and a start looks at a wall. */
export const FACING_WALL = 3;
/** A direction with at least this much free (m) is one to turn to. */
export const FACING_FREE = 8;
/** How finely the directions round a start are tried (radians). */
const STEP = (5 * Math.PI) / 180;
const EYE = 1.6;
/** How far to both sides of the new direction nothing may stand within 3 m (radians); 0 is the rule as first worded. */
export const FACING_HALF = (15 * Math.PI) / 180;

/** Metres to the first solid thing from `from` along `dir`, null with none within `max`. */
export type FacingRay = (from: Vec3, dir: Vec3, max: number) => number | null;

/**
 * Where a fixed start looks: its own way, unless something solid stands within 3 m straight ahead; then the direction
 * nearest its own with 8 m free (of two just as near, always the one to the greater yaw), or its own where there is
 * none. With `half` (radians) a direction counts only when nothing stands within 3 m that far to both sides either, so
 * the way that just slips past a corner isn't taken; where no direction is that open, the first rule decides.
 */
export function openFacing(pos: Vec3, yaw: number, ray: FacingRay, half = FACING_HALF): number {
  const eye = { x: pos.x, y: pos.y + EYE, z: pos.z };
  const free = (a: number, max: number) => (ray(eye, { x: Math.sin(a), y: 0, z: Math.cos(a) }, max) ?? max) >= max;
  if (free(yaw, FACING_WALL)) return yaw;
  const nearest = (wide: number): number | null => {
    for (let k = 1; k <= 36; k++) {
      for (const side of [1, -1]) {
        const a = yaw + side * k * STEP;
        if (!free(a, FACING_FREE)) continue;
        let clear = true;
        for (let d = STEP; clear && d <= wide + 1e-9; d += STEP) clear = free(a + d, FACING_WALL) && free(a - d, FACING_WALL);
        if (clear) return a;
      }
    }
    return null;
  };
  return (half > 0 ? nearest(half) : null) ?? nearest(0) ?? yaw;
}
