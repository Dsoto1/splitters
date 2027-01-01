/**
 * The EMP's rule (docs/weapons/2026-12-26-emp-plan.md): its burst stops vehicles and turrets and switches mines off, on
 * whichever side, and takes an enemy's minimap, hit markers and ammo count for a while. Match.pulse finds who and what is
 * caught and does it; here are the numbers and the shapes. Every time runs from the last hit: a second one sets the end
 * anew and never adds.
 */
import type { Vec3 } from '../math.ts';

/** What an EMP does where it bursts (ProjectileSpec.emp): how far it reaches (m), how long each kind is off (s), and the damage to a body. */
export interface EmpSpec {
  radius: number;
  vehicle: number;
  turret: number;
  /** Before a mine begins to arm again (for its own full arming time). */
  mine: number;
  /** An enemy's minimap, hit markers and ammo count. */
  display: number;
  damage: number;
}

/** The starting values (settled 26 December 2026, to be tuned by play); `radius` uncharged. */
export const EMP_START: EmpSpec = { radius: 3, vehicle: 4, turret: 6, mine: 4, display: 3, damage: 5 };

/** The point of an upright box (its middle, turned by `yaw`, half extents `half`) nearest to `p`. */
export function nearestOnHull(p: Vec3, mid: Vec3, yaw: number, half: readonly [number, number, number]): Vec3 {
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  const dx = p.x - mid.x;
  const dz = p.z - mid.z;
  const clamp = (v: number, h: number) => Math.max(-h, Math.min(h, v));
  const x = clamp(dx * c - dz * s, half[0]);
  const y = clamp(p.y - mid.y, half[1]);
  const z = clamp(dx * s + dz * c, half[2]);
  return { x: mid.x + x * c + z * s, y: mid.y + y, z: mid.z - x * s + z * c };
}
