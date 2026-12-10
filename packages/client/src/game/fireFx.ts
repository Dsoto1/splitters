import type { Vec3 } from '@tiletrigger/shared';
import type { LastingPlace } from './lastingFx.ts';

/**
 * Fire VFX on the things that burn as they fly or lie burning (content/vfx.json map.lasting; docs/LOOK.md, "Fire in
 * flight and burning rings"): a small fireball on a flare or a molotov in flight (`fire.ball`), a burning ring under
 * each fire zone (`fire.ring`) and where a flame trap's jet licks the floor (`fire.trapring`). Each is one lasting effect, pooled by its id (lastingFx.ts: started once and
 * moved, the nearest few by graphics quality), never one per puff or per hit. Where the pack's fire is drawn it stands
 * in for the game's own shapes (a flare's glow, a flame trap's jet), which stay as the fallback where it isn't (beyond
 * the nearest few).
 *
 * Reduce flashing: none of these flashes (flames rise and fade over a fraction of a second), but the bright ones are
 * calmer: a fireball is held still and dimmer (its core alone, no particles: LastingPlace.steady), the rings are held
 * still (no rippling) and dimmer.
 */
export const FIRE_FX = {
  ball: { level: 1, calmLevel: 0.7, range: 50 },
  ring: { level: 0.6, calmLevel: 0.4, range: 55 },
  /** A flare that hasn't moved for this long (ms) has stuck: it burns as the flare's flame (`fire.flare`), not a ball. */
  stuckMs: 160,
} as const;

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
