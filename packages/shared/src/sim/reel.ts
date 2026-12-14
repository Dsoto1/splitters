import { TICK_RATE } from './constants.ts';

/**
 * The Harpoon Bolter's pull (owner, 2026-12-13: "your recs are good, go with them"; docs/ARSENAL.md, "New guns, the
 * other sixteen"). A harpoon that hits a player or bot who lives through it reels them up to HARPOON_PULL_METRES
 * toward the shooter over about HARPOON_PULL_SECONDS, never closer than HARPOON_PULL_GAP: a tug, not all the way. The
 * pull is a push velocity each tick (the same one the Grapple Hook's reel and a disc's knock use), so walls and the
 * level stop it as they stop walking; it breaks when the line between them is blocked, when either goes (dead, in a
 * seat, held in ice, on a zipline), or when its time is up. Heavy targets aren't pulled: anyone in a vehicle or turret
 * seat, held in a freeze blast's ice, or HARPOON_HEAVY_SIZE or bigger (a giant); vehicles themselves only take the hit.
 */

/** How far a harpoon reels its target in at most (m, along the ground). */
export const HARPOON_PULL_METRES = 3.5;
/** Over about this long (s): the reel's speed is metres / seconds. */
export const HARPOON_PULL_SECONDS = 0.35;
/** It never pulls them closer to the shooter than this (m, along the ground). */
export const HARPOON_PULL_GAP = 1.5;
/** A target stuck on something gets this long at most before the line lets go (s). */
export const HARPOON_PULL_MAX_SECONDS = 0.6;
/** Bodies this big or bigger (Combatant.size: a Roulette giant) are too heavy to pull. */
export const HARPOON_HEAVY_SIZE = 1.5;

export const HARPOON_PULL_SPEED = HARPOON_PULL_METRES / HARPOON_PULL_SECONDS;
export const HARPOON_PULL_MAX_TICKS = Math.round(HARPOON_PULL_MAX_SECONDS * TICK_RATE);

/** A pull under way on its target: who reels (`by`), metres still to go, ticks left, and where the target last stood. */
export interface Reel {
  by: number;
  left: number;
  ticks: number;
  last: { x: number; z: number };
  weapon: string;
}

/** How far a fresh pull goes: HARPOON_PULL_METRES, less whatever would bring them inside HARPOON_PULL_GAP. */
export function reelLength(flatDistance: number): number {
  return Math.max(0, Math.min(HARPOON_PULL_METRES, flatDistance - HARPOON_PULL_GAP));
}

/**
 * The reel's push velocity along the ground toward the shooter (shared with the Grapple Hook's reel: Match.fireGrapple
 * launches along the same flat line) at `speed`, slowed for the last of `left` so it stops where it should, not past.
 * [0, 0] when they are on top of each other.
 */
export function reelVelocity(dx: number, dz: number, speed: number, left = Infinity): [number, number] {
  const h = Math.hypot(dx, dz);
  if (h < 1e-6) return [0, 0];
  const v = Math.min(speed, Math.max(0, left) * TICK_RATE);
  return [(dx / h) * v, (dz / h) * v];
}

/** How far they came toward the shooter (m, along the flat line to them) between `from` and `to`; never negative. */
export function reelProgress(from: { x: number; z: number }, to: { x: number; z: number }, dx: number, dz: number): number {
  const h = Math.hypot(dx, dz);
  if (h < 1e-6) return 0;
  return Math.max(0, ((to.x - from.x) * dx + (to.z - from.z) * dz) / h);
}
