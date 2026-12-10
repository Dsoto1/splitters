import { SMALL_SPLASH_MERGE, SplashThin } from '@tiletrigger/shared';

/**
 * A stream's small splashes merged (docs/LOOK.md, "Small splashes"): a flamethrower lands a flame 20 times a second, so
 * one look (and one sound) per shooter stands for those that follow it within `ms` and `reach` metres of it. A stream
 * swept along a wall still shows where it reaches (each new spot past `reach` gets its own); one held on a spot shows
 * about eight a second. Nothing in the match changes: every splash still burns, slows and hurts.
 *
 * The match already sends only these (shared sim/smallSplash.ts, Match.explode); the client merges again for a host on
 * an older build, and for Reduce flashing's slower pace. Times are the snapshot's (its tick), not arrival, so the
 * network's jitter never merges two the match sent apart.
 */
export const SPLASH_MERGE = {
  ...SMALL_SPLASH_MERGE,
  /** Reduce flashing: at most one every 0.4 s per shooter, wherever it lands (each also dimmed and faded in: View.splash). */
  calmMs: 400,
} as const;

export class SplashMerge {
  private readonly thin = new SplashThin();

  /** Whether the splash of `shooter`'s `weapon` at `at` (time `now`, ms) gets its own look (true) or is left to the last one (false). */
  take(shooter: number, weapon: string, at: { x: number; y: number; z: number }, now: number, calm = false): boolean {
    return this.thin.take(shooter, weapon, at, now, calm ? SPLASH_MERGE.calmMs : 0);
  }

  /** Forget everyone (a new match). */
  clear(): void {
    this.thin.clear();
  }
}
