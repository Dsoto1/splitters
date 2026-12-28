/**
 * How many spare character bodies a match keeps for the next avatar of their look (View.keepBody), and the counts the
 * performance probes read (docs/PERF_FLAVIUS_MEMORY_2026-11-16.md, "Body pool").
 *
 * A body goes to the pool when its avatar goes (a corpse that sank away, one past MAX_CORPSES, a player who left), and a
 * respawn of that look takes it back at once instead of building a new one (10-25 ms and several MB of garbage each).
 * Small matches keep 16 at most, as before. Big matches keep one for every two players, up to 32 (owner, 2026-11-17,
 * "recs": "about 32"); on a computer, where players keep their looks, three for every four, up to 48 (lane B's lead,
 * 2026-12-28). Measured at St. Jasper's with 64 fighters (docs/perf/2026-12-28-stj-lasting), bodies built a minute once the
 * match is under way: 39 as it was, 28 with 32 and `bodyToDrop`, 6 to 8 with 48.
 *
 * What a kept body costs: about 0.09 MB of heap, and in a picture nothing that could be measured in the scene's walk over
 * its meshes. Its shot and hit clips stay paused on the scene's list of running animations (13 to 24 a body): all 40 kept
 * together, 0 to 0.04 ms a picture in a slow container.
 *
 * Why not everywhere: Roulette deals every life another look, so the pool is always full of bodies that rarely come back
 * (32: about 22 of 160 a minute taken back; 48: about 34 of 155). Phones and tablets have little memory for 64 characters.
 *
 * `?perfoff=bodypool` keeps the old 16 in every match.
 */

import { perfOn } from './perfSwitches.ts';

/** Bodies kept per look: a look's next two lives come back at once. */
export const BODY_POOL_PER_LOOK = 2;
/** In all, in a small match (and with the saving off). */
export const BODY_POOL_SMALL = 16;
/** In all, at most, in a big match on a phone or tablet, or where every life is dealt another look. */
export const BODY_POOL_BIG = 32;
/** In all, at most, in a big match on a computer. */
export const BODY_POOL_MOST = 48;

/**
 * The pool's size in all for a match of `players` other players and NPCs drawn as characters (the most seen so far).
 * `roomy`: a computer, in a mode where players keep their looks (view.ts keepBody).
 */
export function bodyPoolTotal(players: number, on = perfOn('bodypool'), roomy = false): number {
  const probe = (globalThis as { __bodyPoolTotal?: number }).__bodyPoolTotal;
  // A measurement's own size (tools/perf/match-profile.mjs PROF_POOL), set before the page loads.
  if (on && typeof probe === 'number' && probe > 0) return Math.floor(probe);
  if (!on) return BODY_POOL_SMALL;
  // (A match of 32 or fewer keeps 16, wherever it is.)
  if (roomy && players > 2 * BODY_POOL_SMALL) return Math.min(BODY_POOL_MOST, Math.ceil((players * 3) / 4));
  return Math.max(BODY_POOL_SMALL, Math.min(BODY_POOL_BIG, Math.ceil(players / 2)));
}

/**
 * The body that goes when the pool is over its size: the longest-kept of a look that has another one kept; only when no
 * look has two, the longest-kept of all. Every player of a big match wears a look of their own and keeps it for life after
 * life, so a look's only spare is wanted at its next respawn, and a second one rarely is (docs/perf/2026-12-28-stj-lasting:
 * 45 to 49 bodies a minute were built for looks whose spare had just been thrown out). `kept`: longest-kept first.
 * `?perfoff=bodyspare`: always the longest-kept.
 */
export function bodyToDrop<T>(kept: ReadonlyMap<T, string>, on = perfOn('bodyspare')): T | undefined {
  if (on) {
    const count = new Map<string, number>();
    for (const look of kept.values()) count.set(look, (count.get(look) ?? 0) + 1);
    for (const [body, look] of kept) if (count.get(look)! > 1) return body;
  }
  return kept.keys().next().value;
}

/** Since the page loaded: bodies built for an avatar, taken from the pool, put in it, and let go when it was full. */
export const bodyPoolStats = { built: 0, reused: 0, kept: 0, evicted: 0, refused: 0, size: BODY_POOL_SMALL };
(globalThis as unknown as { __bodyPool: typeof bodyPoolStats }).__bodyPool = bodyPoolStats;
