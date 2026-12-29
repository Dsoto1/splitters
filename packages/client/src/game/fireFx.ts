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
  /**
   * `falling`: fire from a burst high in the air, coming straight down (sim/match.ts fireFalls), is drawn so many times the size
   * of a flare in flight: people under it see it coming from 14 m and more, against a bright sky too.
   */
  ball: { level: 1, calmLevel: 0.7, range: 50, falling: 1.8 },
  /**
   * The burning ring under a fire zone, kept low and faint (owner, 2026-12-10: "the pulsating and glowing mound under it
   * is moving really fast... if anything it should be really small/subtle low to the ground surface and have opacity so
   * the other texture shows"): at most `level` strong (the pack's rings are mixed over what is under them, so the patch
   * shows through), its rings' rise flattened to `flat` of the pack's (0.2 m at the middle → ~3 cm), its clock at `slow`
   * of the pack's (its rings ripple out at ~0.13 Hz instead of 1.6). Reduce flashing holds it still, as before.
   */
  ring: { level: 0.3, calmLevel: 0.25, flat: 0.15, slow: 0.08, range: 55 },
  /** A flare that hasn't moved for this long (ms) has stuck: it burns as the flare's flame (`fire.flare`), not a ball. */
  stuckMs: 160,
} as const;

/**
 * A fireball on a round in flight (`fire.ball`): turned so its tail streams behind it (the pack's ball has its white
 * tip at its foot and its flames rising: its up is turned against the way it flies). `moved`: how far it went since the
 * last sample (none yet: upright).
 */
export function ballPlace(moved: Vec3, calm: boolean, falling = false): LastingPlace {
  const l = Math.hypot(moved.x, moved.y, moved.z);
  const up = l > 1e-4 ? { x: -moved.x / l, y: -moved.y / l, z: -moved.z / l } : undefined;
  return { ...(up ? { up } : {}), level: calm ? FIRE_FX.ball.calmLevel : FIRE_FX.ball.level, range: FIRE_FX.ball.range, ...(falling ? { size: FIRE_FX.ball.falling } : {}), ...(calm ? { steady: true } : {}) };
}

/** Did a round that went by `moved` go straight down, as fire falling does and nothing thrown or shot? */
export const straightDown = (moved: Vec3): boolean => moved.y < 0 && Math.hypot(moved.x, moved.z) < -moved.y * 0.02;

/** The pack's burning ring's one part (fire_area_03's grid, whose rings rise and fall along its Y). */
const RING_NODES = ['WaveMesh'] as const;

/** The burning ring under a fire zone of `radius` m (`fire.ring`), fading with the zone (`fade` 0..1): low, faint and slow. */
export function ringPlace(radius: number, fade: number, calm: boolean): LastingPlace {
  const level = (calm ? FIRE_FX.ring.calmLevel : FIRE_FX.ring.level) * Math.max(0, Math.min(1, fade));
  return { size: Math.max(0.4, radius), level, range: FIRE_FX.ring.range, stretch: { nodes: RING_NODES, by: FIRE_FX.ring.flat }, ...(calm ? { steady: true } : { slow: FIRE_FX.ring.slow }) };
}

/** Where a flame trap's jet meets the floor, in the trap's own frame (m): 3.2 m out along its nozzle, on the floor. */
export const TRAP_RING_AT = { x: 0, y: 0.03, z: 3.2 } as const;
