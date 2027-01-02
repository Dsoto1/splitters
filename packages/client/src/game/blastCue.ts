import type { Vec3 } from '@tiletrigger/shared';

/** How far past its radius (m) a blast can still have hurt someone: their body's reach from its middle, the largest with room. */
const BODY_REACH = 2.5;

/**
 * Whether a blast at `at` of radius `r` can be what hurt someone standing at `feet`: only then does their hurt edge point
 * at it. Before, any blast on the map turned the next loss its way, so a swimmer running out of air was pointed at a
 * stranger's rocket far off (WATER-FIGHT, 2027-01-02).
 */
export function blastReached(at: Vec3, r: number, feet: Vec3): boolean {
  return Math.hypot(at.x - feet.x, at.y - feet.y - 0.9, at.z - feet.z) <= r + BODY_REACH;
}
