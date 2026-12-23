/**
 * A model file that fails to load (a dropped connection, a stalled stream, a texture that wouldn't decode, the
 * browser short of memory for a moment) is tried again after a pause, twice, before its caller is told: on an iPad's
 * first visit to a big map, one failed file stayed missing for the whole match (a cached rejection), a hole in a
 * building (QUEUE Bugs "St. Jasper's on an iPad", 2026-11-28). `alive` false (the scene went) stops the retries.
 */
export const RETRY_DELAYS_MS: readonly number[] = [1500, 5000];

const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

export function retrying<T>(start: () => Promise<T>, alive: () => boolean, delays: readonly number[] = RETRY_DELAYS_MS, wait = pause): Promise<T> {
  const attempt = (n: number): Promise<T> =>
    start().catch(async (e: unknown) => {
      if (n >= delays.length || !alive()) throw e;
      console.warn(`load failed, again in ${delays[n]! / 1000} s:`, e instanceof Error ? e.message : e);
      await wait(delays[n]!);
      if (!alive()) throw e;
      return attempt(n + 1);
    });
  return attempt(0);
}

/** How long after a file has failed all those tries what needs it is made anew (ms): a line that was away is back by then. */
export const LATE_MS: readonly number[] = [10_000, 30_000, 60_000];

/** A file that didn't come, or came broken, by Babylon's own code for it (Misc/error.js): not a fault in our code. */
const fileFailed = (e: unknown): boolean => ((e as { errorCode?: number } | null)?.errorCode ?? 0) >= 2000;

/**
 * What is made once and stays for the match (a character's body, your own arms, a piece of the map, a vehicle, a gun in
 * a hand), made again after LATE_MS as long as it is `wanted` and only a file of it is missing; null when it never came.
 * One lost connection used to leave a capsule standing there until the match ended, or a hole you couldn't walk through,
 * and offered the player a crash report for it (CHARACTER-REFUSED, PIECE-REFUSED, 2026-12-23). Any other error is thrown
 * at once. (`make` is told how often it was made before.)
 */
export async function madeLater<T>(make: (n: number) => Promise<T>, wanted: () => boolean, delays: readonly number[] = LATE_MS, wait = pause): Promise<T | null> {
  for (let n = 0; ; n++) {
    try {
      return await make(n);
    } catch (e) {
      if (!fileFailed(e)) throw e;
      const ms = delays[n];
      if (ms === undefined) console.warn('never came, left out:', (e as Error).message);
      if (ms === undefined || !wanted()) return null;
      await wait(ms);
      if (!wanted()) return null;
    }
  }
}
