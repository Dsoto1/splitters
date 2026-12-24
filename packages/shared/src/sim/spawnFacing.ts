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

/** Ground that can be walked straight on for this far (m) is a way, whatever its rise hides at eye height: stairs, a ramp, a slope. */
export const FACING_WALK = 4.5;
/** The walk is felt out every this far (m), up a rise of at most this much a pace: steeper isn't stairs. */
const PACE = 0.4;
const RISE = 0.5;

/** Metres to the first solid thing from `from` along `dir`, null with none within `max`. */
export type FacingRay = (from: Vec3, dir: Vec3, max: number) => number | null;

/**
 * Whether one can walk FACING_WALK straight ahead from `pos` along `yaw`: a floor under every pace (a finger to either
 * side too: a ray down the very seam of a terrain finds none), and nothing at knee height between two paces.
 */
function walksOn(pos: Vec3, yaw: number, ray: FacingRay): boolean {
  const [sx, sz] = [Math.sin(yaw), Math.cos(yaw)];
  /** The floor under the pace `d` ahead, coming from height `y`; null: none within a step up or a drop of a metre. */
  const floor = (d: number, y: number): number | null => {
    for (const side of [0, 0.1, -0.1]) {
      const down = ray({ x: pos.x + sx * d + sz * side, y: y + 1.2, z: pos.z + sz * d - sx * side }, { x: 0, y: -1, z: 0 }, 2.2);
      if (down !== null) return y + 1.2 - down;
    }
    return null;
  };
  let y = floor(0, pos.y);
  if (y === null) return false;
  for (let d = PACE; d <= FACING_WALK + 1e-9; d += PACE) {
    const next = floor(d, y);
    if (next === null || next - y > RISE) return false;
    const len = Math.hypot(PACE, next - y);
    const from = { x: pos.x + sx * (d - PACE), y: y + 0.75, z: pos.z + sz * (d - PACE) };
    if (ray(from, { x: (sx * PACE) / len, y: (next - y) / len, z: (sz * PACE) / len }, len) !== null) return false;
    y = next;
  }
  return true;
}

/**
 * Whether a fixed start looks at a wall: something solid within 3 m straight ahead that isn't stairs or a slope one walks
 * up. Asked of the level as built, before doors and what can be broken are in it: those open, or are shot, and beyond
 * them is the way.
 */
export function looksAtWall(pos: Vec3, yaw: number, ray: FacingRay): boolean {
  const eye = { x: pos.x, y: pos.y + EYE, z: pos.z };
  return ray(eye, { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) }, FACING_WALL) !== null && !walksOn(pos, yaw, ray);
}

/**
 * Where a start that looks at a wall turns: the direction nearest its own with 8 m free (of two just as near, always the
 * one to the greater yaw), or its own where there is none. Asked with everything in its place, so nobody is turned to a
 * console or a shut door. With `half` (radians) a direction counts only when nothing stands within 3 m that far to both
 * sides either, so the way that just slips past a corner isn't taken; where no direction is that open, the first rule
 * decides.
 */
export function openFacing(pos: Vec3, yaw: number, ray: FacingRay, half = FACING_HALF): number {
  const eye = { x: pos.x, y: pos.y + EYE, z: pos.z };
  const free = (a: number, max: number) => (ray(eye, { x: Math.sin(a), y: 0, z: Math.cos(a) }, max) ?? max) >= max;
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
