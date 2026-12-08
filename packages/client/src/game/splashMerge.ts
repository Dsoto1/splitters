/**
 * A stream's small splashes merged (docs/LOOK.md, "Small splashes"): a flamethrower lands a flame 20 times a second, so
 * one look (and one sound) per shooter stands for those that follow it within `ms` and `reach` metres of it. A stream
 * swept along a wall still shows where it reaches (each new spot past `reach` gets its own); one held on a spot shows
 * about eight a second. Nothing in the match changes: every splash still burns, slows and hurts.
 */
export const SPLASH_MERGE = {
  /** Within this long (ms) of the last one drawn for the same shooter and weapon... */
  ms: 120,
  /** ...and this close (m) to it, a splash is left to that one. */
  reach: 1.2,
  /** Reduce flashing: at most one every 0.4 s per shooter, wherever it lands (each also dimmed and faded in: View.splash). */
  calmMs: 400,
} as const;

interface Last {
  weapon: string;
  t: number;
  x: number;
  y: number;
  z: number;
}

export class SplashMerge {
  private readonly last = new Map<number, Last>();

  /** Whether the splash of `shooter`'s `weapon` at `at` gets its own look (true) or is left to the last one (false). */
  take(shooter: number, weapon: string, at: { x: number; y: number; z: number }, now: number, calm = false): boolean {
    const p = this.last.get(shooter);
    if (p && p.weapon === weapon && now - p.t >= 0) {
      const since = now - p.t;
      if (calm ? since < SPLASH_MERGE.calmMs : since < SPLASH_MERGE.ms && Math.hypot(at.x - p.x, at.y - p.y, at.z - p.z) < SPLASH_MERGE.reach) return false;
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

  /** Forget everyone (a new match). */
  clear(): void {
    this.last.clear();
  }
}
