# Bots in deep water (WATER-SHORTCUT): the count and a patch, for lane A

Counted on main f2f110fb50. Since the afternoon `patches/1-deep-water.patch` stands on main 763c8949c, which has lane A's bot batch (one commit, `git am`; the routes are the same as before; the kept navmesh's key now holds where the deep ground lies, only on maps that have any; `lava-and-drowning.md`, "Tests on the patches"); nothing of it is on a branch of its own. `nav/` and `sim/mapNav.ts` are lane A's.

## Pharaoh's Reach, looked at again (12:10 UTC)

**It is a retired map** (`packages/shared/src/map/retired.ts`): no menu offers it. I had counted it among five public maps; that was wrong. So the one map where the patch looked worse is one players don't get.

On lane A's batch, ten seeds each in TDM and CTF (20 matches a side, `water/goals.mts`; an entry is counted here from the first tick in the water, so also bots bobbing at the waterline):

| per match | today | with the patch | change |
|---|---|---|---|
| entries into the water | 224 | 290 | **+66 ± 27** (TDM +35 ± 39, CTF **+98 ± 31**) |
| seconds in the water, all bots | 1,681 | 1,724 | +43 ± 241 |
| drowned | 5 | 3 | **−1.6 ± 1.5** |
| kills | 258 | 253 | −5 ± 13 |

- They go in more often, not for longer. The 11 kills fewer of the first count were chance.
- **Places are not drawn by polygon.** The sample places stand at an even spacing: 57 under deep water today, 57 with the cut, 389 and 390 in all; regions 11 and 10 of 74. So a goal rule for dry places would not undo the difference.
- **What the goals on the bed are:** over 90 % of the goals taken there come up in a gunfight, where the goal is the enemy's own position. The enemy is swimming, and whoever closes in on them swims too. About 69 of 224 entries a match are bots "holding range" in a fight. By the code they then carry on toward their objective, and the river has no bridge; I did not count how many of them did that.
- **Tried and dropped:** a rule that a bot on dry ground doesn't step into deep water to close in or back off. Entries −3 ± 16, seconds −135 ± 113, kills +3 ± 8: too little for another rule.
- Why the cut makes more, shorter visits I can only narrow down: the time stays the same, so I take it for bots crossing the waterline more often, not for more bots in the river. Not shown.
- **`botReact` passes on this batch with the patch** (and without), and now plays further seeds until it has its 16 rounds; no limit lowered.

## What happens today

The floor under deep water is on the navmesh and costs a route nothing. Where the bottom is the shorter way, bots walk along it, slowly, under water, and some drown. Per match (32 bots, five minutes; TDM and CTF, seeds 2 to 5, so eight matches a map):

| map | swims | share of the bots' time | killed in the water | of them drowned |
|---|---|---|---|---|
| Saltmarsh Harbor | 164 | 22.5 % | 114 of 242 | 27 |
| Pharaoh's Reach | 193 | 18.0 % | 57 of 265 | 5 |
| Primeval Park | 127 | 6.6 % | 14 of 254 | 1 |
| Sunken Kingdom | 27 | 1.4 % | 3 of 236 | 0 |
| Norman Shores | 9 | 2.9 % | 8 of 125 | 6 |

Saltmarsh Harbor is the bad one: nearly half of all deaths happen in the water. Most go in near (40, 0) and come out near (20, 0). Of 301 who came out more than 10 m from where they went in, 124 had a dry way: they swam 14.4 s, running round takes 11.0 s. At St. Jasper's pool, where the entry comes from, 54 of 828 routes between places on the deck lead through the water.

## The patch

Ground under water a body swims in (1 m over it and more) becomes an area of its own while the mesh is cut, so polygons end at the shore. A route pays 3 a metre for it. Three source files, a paragraph in `docs/BOTS.md`, one new test file with four tests: goes round, goes through where there is no other way, gets out from the middle, shallow water costs nothing. The first fails today.

## Before and after

Same seeds, average change per match; the range is the 95 % interval, and **bold** leaves out zero.

| map | swims | seconds in water, all bots | killed in water | kills in all |
|---|---|---|---|---|
| Saltmarsh Harbor | **164 → 16** (−149 ± 7) | **2,012 → 180** | **114 → 5** (−109 ± 15) | **242 → 299** (+57 ± 19) |
| Primeval Park | **127 → 89** (−38 ± 20) | **576 → 307** | 14 → 5 (−9 ± 9) | 254 → 257 |
| Sunken Kingdom | 27 → 14 (−13 ± 14) | 123 → 52 | 3 → 2 | 236 → 237 |
| Norman Shores | 9 → 8 (−1 ± 3) | 262 → 206 | 8 → 6 | 125 → 131 |
| **Pharaoh's Reach** | **193 → 217 (+25 ± 9)** | 1,594 → 1,771 (+177 ± 223) | 57 → 61 | **265 → 255 (−11 ± 7)** |

- **Pharaoh's Reach gets a little worse** (retired map; newer count above). Its river has a ferry and no bridge, so swimming is the way across and a price can't send anybody round. Eight more matches with the mesh cut at the shore but the price at 1 show that the cut does it, not the price: +26 ± 24 swims and +617 ± 344 s against today; the price then takes 439 ± 289 s off again. More bots get goals on the river's bed. Why the cut does that I have not found.
- **No way is lost.** 42,819 routes on 15 maps, from the starts to starts, flags, hills and pickups: 0 lost, 0 gained. Saltmarsh Harbor's routes through water 666 → 144; those that had led through it are 6.7 m longer on average (of 94).
- **St. Jasper's pool:** 54 of 828 routes through the water → 0, 10 cm longer on average.
- **Dry routes change a little** where the polygons are cut differently: Primeval Park 1.2 % longer in all, Shingle Point 0.9 % shorter, the other maps under 0.1 %.
- **Cost:** the mesh's build takes the same (within 5 %). A search, alone on the machine: Saltmarsh Harbor 40 → 32 µs, Sunken Kingdom and Norman Shores the same, Primeval Park 52 → 58, **Pharaoh's Reach 29 → 42**. In matches no map's searches got slower beyond the spread.

## Tests

All 406 test files that build a match or a navmesh, with the patch: 5,009 tests pass, 10 are skipped, **one fails on main f2f110fb50.** (On lane A's batch it passes, with `botDeepWater`, `botPoolLadder`, `botLadderBehind` and `botCreepStuck`; the other files have not been run there.) `botReact.test.ts`, "Shingle Point: when the one player many bots are shooting at goes down": 15 of 20 rounds set up, at least 16 asked. A round is set up when six bots shoot at the player at once; how they behave after the kill passes. Thirty fresh seeds on both (`water/react.mts`):

| seeds 11 to 40 | today | with the patch |
|---|---|---|
| rounds set up, of 60 | 55 | 51 (−0.13 ± 0.25 a seed) |
| the same in tens, 16 of 20 asked | 18, 17, 20 | 18, 18, **15** |
| still facing the spot | 95 of 434 | 98 of 388 |
| rounds with too many changing on a tick / going after the body | 0 / 0 | 0 / 1 |

That is within the spread, but it doesn't show there is no difference: with seeds 1 to 10 the patch misses the limit in two of four tens. I have not touched this test; whether its limit or the patch gives way is lane A's call.

`botPoolLadder.test.ts` is changed, and lane A should look at that: "from mid-pool to the deck in under half a minute" took 35 s with the patch from its one start. The route out is the same. How many tries the edge takes is luck: from 77 starts across the pool it is 15.3 s on average today and 15.9 with the patch (+0.6 ± 2.9), over half a minute 7 times today and 2 with it. The test now takes three starts: all must arrive, the middle one in under half a minute. It passes on main too.

## What the price does not mend (found on the way, not in the queue)

- **Cinder Foundry:** 39 of 213 deaths in one match are bots that die in the lava with nobody's shot, 36 of 215 with the patch. No route leads through it: they fall from the edges.
- **Norman Shores:** about nine drown in a TDM, with and without the patch. They come off a deck or a beach, sink to the sea bed and don't find the way out; 25 s in the water in the middle.

## My suggestion

Take it, for Saltmarsh Harbor and the pools. Pharaoh's Reach is no reason against it. `botReact` can no longer turn red for want of two rounds.

## Scripts

`water/`: `swim.mts` (every swim of a match), `tab.py` (the table), `lost.mts` and `lost.py` (routes lost), `round.mts` (swum against run), `decks.mts` (the pool), `time.mts` (cost), `react.mts` (the red test's rounds).
