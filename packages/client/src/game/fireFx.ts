import type { Vec3 } from '@tiletrigger/shared';
import type { LastingPlace } from './lastingFx.ts';

/**
 * Fire VFX on the things that burn as they fly or lie burning (content/vfx.json map.lasting; docs/LOOK.md, "Fire in
 * flight and burning rings"): one trail of flame per flamethrower shooter's stream (`fire.trail`), a small fireball on a
 * flare or a molotov in flight (`fire.ball`), a burning ring under each fire zone (`fire.ring`) and where a flame trap's
 * jet licks the floor (`fire.trapring`). Each is one lasting effect, pooled by its id (lastingFx.ts: started once and
 * moved, the nearest few by graphics quality), never one per puff or per hit. Where the pack's fire is drawn it stands
 * in for the game's own shapes (a stream's puffs, a flare's glow, a flame trap's jet), which stay as the fallback where
 * it isn't (beyond the nearest few, or a stream whose shooter isn't known); hits keep the small-splash rule
 * (docs/LOOK.md, "Small splashes").
 *
 * Reduce flashing: none of these flashes (flames rise and fade over a fraction of a second), but the bright ones are
 * calmer: a fireball is held still and dimmer (its core alone, no particles: LastingPlace.steady), the rings are held
 * still (no rippling) and dimmer, a stream's trail is dimmer.
 */
export const FIRE_FX = {
  trail: { level: 0.9, calmLevel: 0.6, range: 45 },
  ball: { level: 1, calmLevel: 0.7, range: 50 },
  ring: { level: 0.6, calmLevel: 0.4, range: 55 },
  /** A flare that hasn't moved for this long (ms) has stuck: it burns as the flare's flame (`fire.flare`), not a ball. */
  stuckMs: 160,
} as const;

/** One flamethrower shooter's stream this frame: the puff its trail rides (`fire.trail`). */
export interface StreamHead {
  /** The ridden puff (its projectile id). */
  id: number;
  at: Vec3;
  born: number;
  /** Still the puff it rode last frame. */
  riding: boolean;
}

/**
 * Picks the puff each shooter's trail rides. A trail rides one puff from the muzzle until that puff ends, then jumps
 * back to the newest one: as it rides out along the jet it leaves its flame behind it (the trail's particles stay
 * where they are born, 0.4 s), so the whole stream burns, from the muzzle to where it reaches, with one effect.
 * `ridden` (shooter: puff id) carries over from frame to frame; call `add` for every flame puff of the frame, then
 * `heads`, which updates `ridden`.
 */
export class StreamHeads {
  private readonly best = new Map<number, StreamHead>();
  constructor(private readonly ridden: Map<number, number>) {}

  add(shooter: number, id: number, at: Vec3, born: number): void {
    if (shooter < 0) return;
    const cur = this.best.get(shooter);
    if (this.ridden.get(shooter) === id) {
      if (cur) Object.assign(cur, { id, at, born, riding: true });
      else this.best.set(shooter, { id, at, born, riding: true });
      return;
    }
    // Not riding one yet: the newest (at the muzzle).
    if (!cur) this.best.set(shooter, { id, at, born, riding: false });
    else if (!cur.riding && born > cur.born) Object.assign(cur, { id, at, born });
  }

  heads(): ReadonlyMap<number, StreamHead> {
    for (const s of this.ridden.keys()) if (!this.best.has(s)) this.ridden.delete(s);
    for (const [s, h] of this.best) this.ridden.set(s, h.id);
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
