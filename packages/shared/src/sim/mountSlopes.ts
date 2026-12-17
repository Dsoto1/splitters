import { MOUNT_DEFS, type MountDef } from './mounts.ts';

/**
 * How steep a slope each ground vehicle drives up (degrees), for MapMaker's Ramp verdict (docs/MAPMAKER_TERRAIN.md, T2).
 * The sim has no slope limit for vehicles: they climb by their driving model, so these are measured, not set. Measured
 * 2026-12-15 in the sim on a straight terrain ramp 30 m along the ground, from a standstill at its foot, full throttle,
 * 25 s to reach the top: the Troop Buggy (the rigid body with wheels, sim/wheelPhysics.ts) climbs 39° and not 40°;
 * every other ground vehicle and hovercraft climbs 64° and not 66°. The numbers here are those less a margin, and
 * `mountSlopes.test.ts` drives each vehicle up its number (and fails it a little past the measured limit), so a
 * change to driving that moves a limit shows there.
 */
export const VEHICLE_CLIMB_DEGREES = { rigid: 37, other: 60 } as const;

/** The steepest ramp this mount drives up (degrees); null for what does not drive on the ground (turrets, sentries, flyers). */
export function vehicleClimbDegrees(def: MountDef): number | null {
  if (def.kind !== 'vehicle' || !def.vehicle || def.vehicle.fly) return null;
  return def.vehicle.rigid?.on ? VEHICLE_CLIMB_DEGREES.rigid : VEHICLE_CLIMB_DEGREES.other;
}

/** The ground vehicles, each with the steepest ramp it drives up. */
export function groundVehicles(): { def: MountDef; climbDegrees: number }[] {
  const out: { def: MountDef; climbDegrees: number }[] = [];
  for (const def of Object.values(MOUNT_DEFS) as MountDef[]) {
    const climbDegrees = vehicleClimbDegrees(def);
    if (climbDegrees !== null) out.push({ def, climbDegrees });
  }
  return out;
}

/** Who cannot drive a slope: the ground vehicles it is too steep for (their names), and whether that is all of them. */
export function vehiclesStoppedBy(slopeDegrees: number): { names: string[]; all: boolean } {
  const all = groundVehicles();
  const stopped = all.filter((v) => slopeDegrees > v.climbDegrees);
  return { names: stopped.map((v) => v.def.displayName), all: stopped.length === all.length };
}
