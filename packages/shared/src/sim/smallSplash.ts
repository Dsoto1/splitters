import { blastKnockback } from './impact.ts';
import type { ProjectileSpec, WeaponDefinition } from './weapons.ts';

/**
 * Small splashes (docs/LOOK.md, "Small splashes"): a projectile's splash that throws no one in the match (impact.ts
 * `blastKnockback` 0: under 35 splash damage and no `knockback` of its own), such as a flamethrower's flame, a goo
 * blob, an acid bubble's pop, a plasma bolt's or a flare's. The client draws them as small impacts, a stream's merged
 * per shooter; the match sends only the ones the client would draw (SplashThin), so a flamethrower is not 20 `explode`
 * events a second on the wire. One rule for both: the weapon's own numbers, never the map.
 */
export const SMALL_SPLASH_MERGE = {
  /** Within this long (ms) of the last one shown for the same shooter and weapon... */
  ms: 120,
  /** ...and this close (m) to it, a splash is left to that one. */
  reach: 1.2,
} as const;

/** The projectile of `weapon` whose splash has this radius (its main fire's or its alt's), or null. */
export function splashSpecOf(weapon: string | undefined, radius: number, lookup: (id: string) => WeaponDefinition | undefined): ProjectileSpec | null {
  const def = weapon ? lookup(weapon) : undefined;
  if (!def) return null;
  const near = (p: ProjectileSpec | undefined) => !!p && p.splashRadius > 0 && Math.abs(p.splashRadius - radius) < 1e-3;
  if (near(def.projectile)) return def.projectile!;
  if (near(def.alt?.projectile)) return def.alt!.projectile!;
  return null;
}

/** Whether the splash of `weapon` with this radius is a small splash (drawn as a small impact, never a blast). */
export function smallSplash(weapon: string | undefined, radius: number, lookup: (id: string) => WeaponDefinition | undefined): boolean {
  const spec = splashSpecOf(weapon, radius, lookup);
  return !!spec && blastKnockback(spec) === 0;
}

interface Last {
  weapon: string;
  /** In ms (the match's ticks, or the snapshot's on the client). */
  t: number;
  x: number;
  y: number;
  z: number;
}

/**
 * One shown per shooter for a stream's splashes: a splash within SMALL_SPLASH_MERGE.ms and .reach of the last one shown
 * for the same shooter and weapon is left to it (not shown, not sent); every other one is shown and becomes the last.
 * The match uses it for its `explode` events (Match.explode), the client again for its looks and sounds (splashMerge.ts:
 * a host on an older build still sends them all). Only what is shown changes: every splash still hurts, burns and slows.
 */
export class SplashThin {
  private readonly last = new Map<number, Last>();
  /** Splashes left to an earlier one (the match counts them: perf tools). */
  merged = 0;

  /**
   * Whether the splash of `shooter`'s `weapon` at `at` at time `now` (ms) is shown (true) or left to the last one (false).
   * `minMs`: with Reduce flashing, the client shows at most one per shooter this often, wherever it lands.
   */
  take(shooter: number, weapon: string, at: { x: number; y: number; z: number }, now: number, minMs = 0): boolean {
    const p = this.last.get(shooter);
    if (p && p.weapon === weapon && now - p.t >= 0) {
      const since = now - p.t;
      if (minMs > 0 ? since < minMs : since < SMALL_SPLASH_MERGE.ms && Math.hypot(at.x - p.x, at.y - p.y, at.z - p.z) < SMALL_SPLASH_MERGE.reach) {
        this.merged++;
        return false;
      }
    }
    if (p) {
      p.weapon = weapon;
      p.t = now;
      p.x = at.x;
      p.y = at.y;
      p.z = at.z;
    } else this.last.set(shooter, { weapon, t: now, x: at.x, y: at.y, z: at.z });
    return true;
  }

  /** Forget a shooter (they left), or everyone (a new match). */
  clear(shooter?: number): void {
    if (shooter === undefined) this.last.clear();
    else this.last.delete(shooter);
  }
}
