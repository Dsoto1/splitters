/**
 * A model file that fails to load (a dropped connection, a stalled stream, a texture that wouldn't decode, the
 * browser short of memory for a moment) is tried again after a pause, twice, before its caller is told: on an iPad's
 * first visit to a big map, one failed file stayed missing for the whole match (a cached rejection), a hole in a
 * building (QUEUE Bugs "St. Jasper's on an iPad", 2026-11-28). `alive` false (the scene went) stops the retries.
 */
export const RETRY_DELAYS_MS: readonly number[] = [1500, 5000];

export function retrying<T>(start: () => Promise<T>, alive: () => boolean, delays: readonly number[] = RETRY_DELAYS_MS, wait: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms))): Promise<T> {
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
