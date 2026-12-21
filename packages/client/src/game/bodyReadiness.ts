/**
 * Body readiness, for the perf recorder only (GPT MASTER.md "Safari on Mac", next check; docs/perf/2026-12-19-time-to-
 * body.md): how many characters stand as a capsule (no body yet, the stand-in drawn), how many of those are on screen,
 * the oldest one's age and the uploads waiting in the page's spreader (charWarmup.ts uploadSpread: character maps and
 * late pictures go one a frame in play, and a look's body waits on its maps). Read once a second while a recording runs
 * and not otherwise: nothing here runs when the recorder is off.
 */
export interface BodyReadiness {
  /** Characters standing as a capsule now. */
  standing: number;
  /** Of those, the ones on screen. */
  inView: number;
  /** The oldest capsule's age (ms; 0: none). */
  oldestMs: number;
  /** Uploads waiting for a frame of their own. */
  uploadsWaiting: number;
}

/** What the reading needs of an avatar (view.ts Avatar). */
export interface StandingAvatar {
  /** When it first stood (ms, the page's clock). */
  standAt?: number;
  anim?: unknown;
  placeholder?: { isEnabled(): boolean } | null;
  root: { isEnabled(): boolean };
}

/** The avatars' capsules now; `inView` says whether one is on screen. */
export function readBodies<A extends StandingAvatar>(avatars: Iterable<A>, now: number, inView: (a: A) => boolean, uploadsWaiting: number): BodyReadiness {
  let standing = 0;
  let seen = 0;
  let oldest = now;
  for (const a of avatars) {
    // A body (or a creature) arrived, or the capsule isn't drawn (culled, parked, gone): not a capsule on show.
    if (a.anim || !a.placeholder?.isEnabled() || !a.root.isEnabled()) continue;
    standing++;
    if (inView(a)) seen++;
    if (a.standAt !== undefined && a.standAt < oldest) oldest = a.standAt;
  }
  return { standing, inView: seen, oldestMs: standing ? now - oldest : 0, uploadsWaiting };
}
