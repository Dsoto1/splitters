# The finished campus in play: every waiting list laid, beside today's map

**Done, 26 December 2026. Nothing on the finished copy stops a player or a mode. Two differences repeat, both in CTF and both small or welcome: flags are taken far more often, and the west's small lead in kills goes (about 51 to 49 of 100). The rough places to look at are the gym's ladder and its gallery.**

Rules written down before the first match (06:22 UTC). Code: `wip/stj-halls` 071267fc8f for both maps (the first half of today's matches ran on 9ed9a56457, which differs only in a room look that map does not have). Today: `de9c985e4a38`. Finished (`d0c40a811890`): all lists of [waiting-lists.md](waiting-lists.md) on the combined map, Aldergrove's room as lane A's bedroom for four cadets. 32 bots, five minutes, seeds 1 to 16 each of TDM, CTF and DM on both maps.

How it is judged:
1. **The whole map:** kills in each mode, stuck moments in each mode, captures, the west's share of kills in TDM and CTF, early deaths (within 5 s of arriving) over all modes. A difference counts as seen when its 95 % interval, paired by seed, leaves out zero. It counts as found only if the same holds on fresh seeds 17 to 32 by themselves.
2. **A start is named** if at least five who arrived there were killed within 5 s and that is more than 5 % of its arrivals.
3. **A halting place is named** if bots got stuck there (within 2.5 m) at least ten times in the 48 matches and at least three times as often as today.
4. **At once, without waiting for the end:** a way that doesn't stand, a start that shuts anyone in, a flag nobody can take, a match that breaks off.

**Added after seeds 1 to 16, before the fresh ones (07:14 UTC):** seen on them were the west's share of kills in CTF (51.9 to 49.9 %) and, not on the list above but too large to pass over, how often a flag is taken in CTF (1.75 to 5.94 times a match). Both are played again on seeds 17 to 32, CTF on both maps, and count only if the interval leaves out zero there too, in the same direction.

## Result: 128 matches

Mean of a match, today to finished; the range is the 95 % interval of the difference.

| | Seeds 1 to 16 | Fresh seeds 17 to 32 | Found? |
|---|---|---|---|
| TDM kills | 143.8 to 144.0, +0.3 ± 14.6 | | no |
| DM kills | 252.6 to 254.6, +2.0 ± 8.9 | | no |
| CTF kills | 263.3 to 265.0, +1.8 ± 7.5 | 268.4 to 259.5, -8.9 ± 8.1 | no |
| Stuck moments, TDM | 78.2 to 80.9, +2.8 ± 9.3 | | no |
| Stuck moments, DM | 79.4 to 82.4, +3.0 ± 8.3 | | no |
| Stuck moments, CTF | 74.6 to 82.3, +7.6 ± 9.6 | 73.2 to 80.0, +6.8 ± 6.5 | no, but both point the same way |
| CTF captures | 0.44 to 0.56, +0.13 ± 0.30 | 0.31 to 1.00, +0.69 ± 0.46 | no, but both point the same way |
| **CTF flag takes** | 1.75 to 5.94, +4.19 ± 0.95 | 1.56 to 5.94, +4.38 ± 1.75 | **yes** |
| **West's share of kills, CTF** | 51.9 to 49.9 %, -2.0 ± 1.2 | 50.9 to 49.0 %, -1.9 ± 1.3 | **yes** |
| West's share of kills, TDM | 49.7 to 49.5 %, -0.2 ± 2.3 | | no |
| Killed within 5 s of arriving, all modes | 1.59 to 1.74 %, +0.15 ± 0.31 | | no |

The first set of the combined map (60681937a, one code step earlier) had 1.75 takes a match as well. What moves the east flag into the gym, and the east's starts with it, is the gym's landing with `FLAG=yes`. That is the likely cause of both; the gym's landing alone was not played here.

**Ways and walks:** 1,888 of 1,888 ways, on average 7.4 m shorter than today; 89 are over 5 m longer, 331 over 5 m shorter. No new floor without a way to the flag (790 m², as on the combined map). All 41 starts stand free in every body size.

## How the halls and the gym are used

Seeds 1 to 16, all three modes: share of everyone's living time, bots of 32 who came by, and deaths there, a match.

| | Time, % | Came by | Deaths |
|---|---|---|---|
| DeVarne | 2.12 to 1.53 (less) | 10.1 to 8.8 | 1.5 to 1.3 |
| Brennock | 1.52 to 2.36 (more) | 7.5 to 7.7 | 1.1 to 1.5 |
| Wexcombe | 4.56 to 4.24 | 12.4 to 12.1 | 6.2 to 6.1 |
| Aldergrove | 2.33 to 2.34 | 13.6 to 14.7 | 1.9 to 2.2 |
| Lantern Hall | 2.04 to 2.00 | 15.9 to 16.5 | 4.2 to 4.5 |
| **Gym** | **1.60 to 5.29 (more)** | **8.8 to 17.0 (more)** | **2.9 to 9.8 (more)** |
| Pool | 2.70 to 2.12 (less) | 13.6 to 12.8 | 5.2 to 4.5 |
| Churchyard | 1.44 to 0.48 (less) | 7.8 to 4.4 (less) | 0.7 to 0.5 |

"More" and "less" stand where the interval leaves out zero. With twenty-four rows looked at, one or so may do that by chance; only the gym's are far beyond it. The bedroom for four in Aldergrove is hardly visited (0.06 % of the time), like the same place today (0.08 %).

## Starts

Named by the rule: **`spawn_2915`**, which the gym's landing brings to the pool's side (166, -4): 7 of 121 arrivals killed within 5 s, 5.8 %. Six of the seven are in DM (6 of 15 arrivals there), five of them in the first seconds, when all 32 arrive at once. In TDM it is 1 of 26, in CTF 0 of 80. Today's named start, `spawn_2933`, goes from 5.7 to 4.2 %.

**Played again, written down before (07:35 UTC):** DM on the finished copy, seeds 17 to 32. Arrivals at the opening (the first 5 s of the match) and later ones are counted apart. `spawn_2915` counts as a poor start in DM if at least 5 of its arrivals there are killed within 5 s and its share is at least three times that of all other starts, opening against opening and later against later.

**Result (16 matches, 07:47 UTC):** it isn't a poor start by that rule.

| DM, killed within 5 s | `spawn_2915` | All other starts |
|---|---|---|
| Opening, seeds 17 to 32 | 3 of 8 | 46 of 515 (8.9 %) |
| Later, seeds 17 to 32 | 0 of 13 | 39 of 3,985 (1.0 %) |
| Opening, seeds 1 to 16 | 5 of 8 | 51 of 521 (9.8 %) |
| Later, seeds 1 to 16 | 1 of 7 | 34 of 4,020 (0.8 %) |

Three of eight is still often, but too few to tell, and neighbours do as badly in single sets (`spawn_2910` 3 of 4, `spawn_2918` 3 of 7). The opening itself is hard everywhere, today as well (37 of 518, 7.1 %): 32 bots arrive at once.

## Where bots halt

36 places meet the rule. Taken together they hardly add up: the stuck moments of a match are not found to be more. The ones worth a look:

| Place | Today | Finished | What is seen |
|---|---|---|---|
| Gym, foot of the ladder and on it (153, 0 to 4, 5.4) | 7 | 73 | the same ladder as today. Explained below: bots' code |
| Red tower's stair and deck (-182, -40) | 0 | 62 | the tower isn't on today's map; approved, seen with the drill course |
| Wexcombe's east end outside (73, 0.1, -72) | 1 | 22 | bots creep along at half a metre a second for about 3 s and go on. Explained below: bots' code |
| Brennock, hall door (-19.6, 0, -77.8) | 4 | 26 | 24 of them one bot in one TDM match for 41 s (seed 12), at a door that is the same today |

**Holding still for over 20 s:** fewer than today, 8.4 to 6.3 times a match. New are the gym's gallery, at the west end (114.5, 3, 7: 27 times, 21 to 48 s) and at the ladder's head (153, 4.7, 5.4: 16 times, 20 to 48 s): defenders over the flag.

### Two of them explained: the bots' code, not a list

**Wexcombe's east end: a sniper crawls back to its post.** A sniper that has reached its post and then leaves it for a moment (to look into a noise, say) goes back lying down, at half pace: 5.2 x 0.22 x 0.5 = 0.57 m/s. The stuck counter wants 0.6 m in a second. So each second counts as stuck, the route is thrown away, and after the third the post is given up for two minutes. It also goes straight at the post, not by a route. Code: `brain.ts`, `actPost` (last lines) and `checkStuck`. To see it: TDM seed 5, bot 17, 219 to 223 s; the same kind in DM seed 13, bot 9, 18 to 21 s.

No list brings it. The bots choose 72 posts over the whole map, on every map here, and any change shuffles the choice. A post at this end is there already after Aldergrove's landing, before Wexcombe or the walks change, gone after the walks, and back at the end. Over the whole map it is a small part of the stuck moments and no more than today: 46 of 862 today, 47 of 950 on the finished copy (12 matches each, TDM and CTF, seeds 1 to 6).

**The gym's ladder: a bot takes it from the wrong side.** Not traffic: in the 19 moments of those 12 matches nobody else stood within 1.3 m. A bot that comes from beneath the gallery passes beside the ladder, counts its foot as reached while it stands next to it (152.16, not yet at 151.75), turns to the top of the ladder and walks through under the ledge to 153.6. There it stands below the place it wants. The new route leads back through the ladder, so it gets on from behind and hangs at 1.0 and 1.7 m until it gives up. Over all 80 matches on the finished copy: 29 bots in 27 matches, half of them for 3 s or less. Today's map shows the same once in 64 matches (TDM seed 15, bot 3, 14 s). The flag in the gym only sends more bots that way. To see it: CTF seed 3, bot 1, 147 to 159 s.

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

## What this doesn't show

Bots, not players. No pictures, no browser, no other modes. The map's own test files were not run on the finished copy. Scripts: `comb-matches.mts` (one match), `fin-table.mjs` (the tables), `fin-stuck.mjs` (who halts where), `start-dm.mjs` (one start in DM), `trace.mts` (one bot, step by step), `posts.mts` (the bots' posts near a place).
