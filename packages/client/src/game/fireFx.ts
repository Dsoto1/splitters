import type { Vec3 } from '@tiletrigger/shared';
import type { LastingPlace } from './lastingFx.ts';

/**
 * Fire VFX on the things that burn as they fly or lie burning (content/vfx.json map.lasting; docs/LOOK.md, "Fire in
 * flight and burning rings"): one trail of flame per flamethrower shooter's stream (`fire.trail`), a small fireball on a
 * flare or a molotov in flight (`fire.ball`), a burning ring under each fire zone (`fire.ring`) and where a flame trap's
 * jet licks the floor (`fire.trapring`). Each is one lasting effect, pooled by its id (lastingFx.ts: started once and
 * moved, the nearest few by graphics quality), never one per puff or per hit: a stream's puffs stay the instanced
 * spheres they are, and its hits keep the small-splash rule (docs/LOOK.md, "Small splashes").
 *
 * Reduce flashing: none of these flashes (flames rise and fade over a fraction of a second), but the bright ones are
 * calmer: a fireball is held still and dimmer (its core alone, no particles: LastingPlace.steady), the rings are held
 * still (no rippling) and dimmer, a stream's trail is dimmer.
 */
export const FIRE_FX = {
  /** A stream's trail rides the youngest of its puffs at least this old (ms): out along the jet, not at the muzzle. */
  trailAge: 90,
  trail: { level: 0.9, calmLevel: 0.6, range: 45 },
  ball: { level: 1, calmLevel: 0.7, range: 50 },
  ring: { level: 0.85, calmLevel: 0.55, range: 55 },
  /** A flare that hasn't moved for this long (ms) has stuck: it burns as the flare's flame (`fire.flare`), not a ball. */
  stuckMs: 160,
} as const;

/** One flamethrower shooter's stream this frame: the puff its trail rides (`fire.trail`). */
export interface StreamHead {
  at: Vec3;
  born: number;
}

/**
 * Picks the puff each shooter's trail rides: the youngest at least FIRE_FX.trailAge old (out along the jet), else the
 * oldest there is (a stream just started). Call `add` for every flame puff of the frame, then `heads`.
 */
export class StreamHeads {
  private readonly best = new Map<number, StreamHead>();
  constructor(private readonly now: number) {}

  add(shooter: number, at: Vec3, born: number): void {
    if (shooter < 0) return;
    const age = this.now - born;
    const cur = this.best.get(shooter);
    if (!cur) {
      this.best.set(shooter, { at, born });
      return;
    }
    const curAge = this.now - cur.born;
    const old = age >= FIRE_FX.trailAge;
    const curOld = curAge >= FIRE_FX.trailAge;
    // Old enough beats too young; among the old enough the youngest; among the too young the oldest.
    if ((old && !curOld) || (old && curOld && age < curAge) || (!old && !curOld && age > curAge)) this.best.set(shooter, { at, born });
  }

  heads(): ReadonlyMap<number, StreamHead> {
    return this.best;
  }
}

/** A stream's trail (`fire.trail`): its puffs left where they are born. */
export function trailPlace(calm: boolean): LastingPlace {
  return { trail: true, level: calm ? FIRE_FX.trail.calmLevel : FIRE_FX.trail.level, range: FIRE_FX.trail.range };
}

/**
 * A fireball on a round in flight (`fire.ball`): turned so its tail streams behind it (the pack's ball has its white
 * tip at its foot and its flames rising: its up is turned against the way it flies). `moved`: how far it went since the
 * last sample (none yet: upright).
 */
export function ballPlace(moved: Vec3, calm: boolean): LastingPlace {
  const l = Math.hypot(moved.x, moved.y, moved.z);
  const up = l > 1e-4 ? { x: -moved.x / l, y: -moved.y / l, z: -moved.z / l } : undefined;
  return { ...(up ? { up } : {}), level: calm ? FIRE_FX.ball.calmLevel : FIRE_FX.ball.level, range: FIRE_FX.ball.range, ...(calm ? { steady: true } : {}) };
}

/** The burning ring under a fire zone of `radius` m (`fire.ring`), fading with the zone (`fade` 0..1). */
export function ringPlace(radius: number, fade: number, calm: boolean): LastingPlace {
  const level = (calm ? FIRE_FX.ring.calmLevel : FIRE_FX.ring.level) * Math.max(0, Math.min(1, fade));
  return { size: Math.max(0.4, radius), level, range: FIRE_FX.ring.range, ...(calm ? { steady: true } : {}) };
}

/** Where a flame trap's jet meets the floor, in the trap's own frame (m): 3.2 m out along its nozzle, on the floor. */
export const TRAP_RING_AT = { x: 0, y: 0.03, z: 3.2 } as const;
