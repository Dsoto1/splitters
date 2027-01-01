import type { Vector3 } from '@babylonjs/core/Maths/math.vector';

/**
 * Things that stand still, told their place in every picture. To Babylon a place set again is a new place, the same
 * numbers or not: the node's matrix, its bounds and all below it are worked out anew, and the kept shadows look at it
 * again (game/stillCasters.ts). So: set only what differs (docs/perf/2026-12-28-parts-at-rest).
 */

/** `put`, but only when what it is given differs from the last time. */
export function ifChanged(put: (v: number) => void): (v: number) => void {
  let at = NaN;
  return (v) => {
    if (v === at) return;
    at = v;
    put(v);
  };
}

/** `v.set(x, y, z)`, but only when that differs from where it is: for a node's position, rotation or scaling. */
export function putAt(v: Vector3, x: number, y: number, z: number): void {
  if (v.x !== x || v.y !== y || v.z !== z) v.set(x, y, z);
}
