# The finished campus in play: every waiting list laid, beside today's map

**Open. Rules written down before the first match (06:22 UTC, 26 December 2026).** Code: `wip/stj-halls` 071267fc8f for both maps (the first half of today's matches ran on 9ed9a56457, which differs only in a room look that map does not have). Today: `de9c985e4a38`. Finished (`d0c40a811890`): all lists of [waiting-lists.md](waiting-lists.md) on the combined map, Aldergrove's room as lane A's bedroom for four cadets. 32 bots, five minutes, seeds 1 to 16 each of TDM, CTF and DM on both maps.

How it is judged:
1. **The whole map:** kills in each mode, stuck moments in each mode, captures, the west's share of kills in TDM and CTF, early deaths (within 5 s of arriving) over all modes. A difference counts as seen when its 95 % interval, paired by seed, leaves out zero. It counts as found only if the same holds on fresh seeds 17 to 32 by themselves.
2. **A start is named** if at least five who arrived there were killed within 5 s and that is more than 5 % of its arrivals.
3. **A halting place is named** if bots got stuck there (within 2.5 m) at least ten times in the 48 matches and at least three times as often as today.
4. **At once, without waiting for the end:** a way that doesn't stand, a start that shuts anyone in, a flag nobody can take, a match that breaks off.

**Added after seeds 1 to 16, before the fresh ones (07:14 UTC):** seen on them were the west's share of kills in CTF (51.9 to 49.9 %) and, not on the list above but too large to pass over, how often a flag is taken in CTF (1.75 to 5.94 times a match). Both are played again on seeds 17 to 32, CTF on both maps, and count only if the interval leaves out zero there too, in the same direction.

## `washstand-pairs` on the finished copy

Athletics' list for the cadet rooms' washstands (`docs/verify/2026-12-24-stj-athletics/SINKS.md` on `wip/stj-athletics`), laid last. On no landing.

| | Finished copy | With the pairs |
|---|---|---|
| Props of 1,500 | 1,494 | **1,444** |
| Kinds of prop of 120 | 118 | 119 |
| Draws of 136, the map check's estimate | 131 | 132 |
| Solid blocks, lights, tiles | 2,922, 224, 258 | the same |
| Washstands | 123 | 123: 50 pairs and 23 single ones |
| Bots' 1,888 ways | | not one changes |
| Map check | 3 warnings | the same 3 |

**The patch no longer applies as written,** because the bedroom for four stands in the same lines. [patches/washstand-pair-with-four-cadets.patch](patches/washstand-pair-with-four-cadets.patch) is the same patch on 071267fc8f, with the change to the kit's list of names in it. After it: `node tools/content/kitprops.mjs`, `node tools/content/setpieces.mjs`, then the 35 steps. The kit's own tests pass (21 of 21). Of `setPieceLighter.test.ts` 31 of 33 pass; the two that fail do so on 071267fc8f without this patch as well. `pnpm content:rebuild` was not run whole.
