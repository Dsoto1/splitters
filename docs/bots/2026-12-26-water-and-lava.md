# Bots in water, in lava, on ladders and between two goals (26 December 2026)

Both lanes: most of it found, measured and drafted by lane B's campus session. Measured as one piece of code (`wip/bots-water-20261226` 215c6ac1e, on
main 5bca1d9e8). Bots only, but for one line: a person's breath, too, now counts from their own body's eyes.

| Repair | In a sentence |
|---|---|
| WATER-SHORTCUT | The floor under deep water is ground of its own and costs a route three times a metre: bots go round where that is not much longer, and through where there is no other way. |
| BED-EXITS, NO-HOP-IN, ASHORE | From a lake's bed there are ways straight out at its edge, bots don't hop into deep water on the way, and one that swims in a fight turns to the shore. |
| LAVA-FALLS | In a fight a bot doesn't step into lava by itself. The guard at an edge took the lava's bed for a floor to land on. |
| UP-FOR-AIR | A bot long under water rises for air, and past a jetty or a ceiling over its head to where there is some. |
| SKI-BERTH | A bot that got onto a jet ski at its berth finds the way out onto the water. |
| FIGHT-TWO-GOALS | In a fight a bot asks for one way only, its order's or its enemy's. Before, it asked for both in turn and stood between them. |
| LADDER-HANG | On a ladder's rungs a bot goes on along its route wherever it looks. Before, a look away stopped it in the middle. |

## The whole row: 368 matches, 75 maps, three minutes each

**Every limit held (20 measures, `packages/server/src/tools/bot-limits.json`).** The scorecard's own table:
[2026-12-26-water-and-lava-scorecard.md](2026-12-26-water-and-lava-scorecard.md). Parts 0 to 3 were played by lane A, 4 to 27 by two of lane B's
sessions; four parts played on two machines agree in every match's kills. Beside it the same matches with the same chance numbers as main plays them
(26843e30e, the [small batch](2026-12-26-small-batch.md)):

| | Main | With these repairs |
|---|---:|---:|
| Stuck, times a bot-minute | 0.91 | **0.73** |
| ... King of the Hill (94 matches) | 1.26 | **0.66** |
| ... Capture the Flag (76) | 0.99 | **0.83** |
| ... Team Deathmatch (146) | 0.80 | 0.82 |
| ... on the 30 maps with water or lava (166) | 0.91 | **0.71** |
| The worst bot of a match, stuck times | 9.4 | 8.1 |
| Bots stuck 20 times or more | 33 | **22** |
| Bots stuck 40 times or more | 5 | 8 |
| Flags brought home, flags taken | 111, 455 | **133, 491** |
| The hill held | 68.2 % | 70.8 % |
| Kills a minute | 30.5 | 30.6 |
| Deaths within 3 s of a start | 1.45 % | 1.36 % |
| Route searches | 2.92 million | **1.26 million** |
| Failed route searches | 22,552 | 22,232 |

Match by match, stuck went down in 182, up in 72 and stayed the same in 114: 0.17 fewer a bot-minute, give or take 0.05. (Counted over the whole match;
the scorecard counts only the time a bot is alive.) More than half the route searches are gone, so a tick's thinking costs less; the times themselves
can't be compared, as different machines played the two rows.

**The lake where it began,** Norman Shores, King of the Hill, six matches of five minutes with 32 bots, a match: stuck 188 before, 49 now; in the water
31 and 9.5; seconds in the water 654 and 222; drowned 20 and none; kills 149 and 162. No trapped bot was traded for a drowned one.

## On the exact join: 240 matches once more

The repairs went to main joined with lane B's gameplay round 14 (7bb89f255). On that exact code 240 matches were played again, on the 40 maps that
water, ladders or towers touch, seeds 1 and 2, three minutes each, beside the same matches of the main before it:

| 240 matches | Main before | The join |
|---|---:|---:|
| Stuck, times a bot-minute | 0.93 | **0.75** |
| ... King of the Hill | 1.34 | **0.72** |
| ... Team Deathmatch | 0.82 | 0.88 |
| The worst bot of a match, stuck times | 9.8 | 8.3 |
| Kills a minute | 32.5 | 32.8 |
| Flags brought home, flags taken | 79, 345 | 73, 368 |
| Deaths within 3 s of a start | 406 | 408 |

**One map got clearly worse, Pharaoh's Reach in Team Deathmatch** (two matches): stuck 67 to 185, kills 149 to 91. Its river is deep and joins the
two halves; a bot in a fight across it went in for its enemy, turned back for air's sake at the edge, and went in again. Every limit over the whole row
held all the same: a row is looked at map by map, kills too. The mend is `wip/bots-beside-20261226` 2672c50c2 (docs/BOTS.md, "The water's edge"): over six
matches stuck 188 before the water batch, 434 with it, 184 with the mend; kills 399, 321, 421.

## The eight bots stuck 40 times or more

| Place | Times | Since when |
|---|---:|---|
| Reactor, the start `spawn_065` | 155 | as before; a map note |
| Iron Tide, the niche at (−2, 43) behind the parked tank, three bots | 92, 51, 42 | as before; a map note |
| Verdant Ziggurat, outside the base's east edge, (44.3, −1.5, 12 to −12) | 75 | an old gap met by chance: it fell over the edge in a fight, the strip there is 1.5 m lower and no way of the bots' map leads back |
| The Spillway, (83.3, 12, 13.6), behind a post beside a stair | 71 | the same kind; filed |
| Riot Junction, a walkway plate under a window, (174.8, 4, 41.6) | 50 | the same kind: out of the window it landed on the plate's corner, and its route's next corner lies straight below |
| Cinder Foundry's deck, (7.6, 8, 18) | 40 | as before; filed |

The three of the same kind are one repair of the next bot batch (docs/QUEUE.md, "places beside the bots' map").

## Tests

`botDeepWater`, `botBerth`, `botLava`, `breath`, `botUpForAir`, `navBedExits`, `botAshore`, `botOneWay`, `botLadderHang`; each fails on the code before it.
No other way of the bots changes: 0 of 147,887 routes on 67 maps.

## Not proven

- The row ran before lane B's gameplay round 14 (ladders whose foot hangs up to 75 cm high, slimmer braces on the watchtowers) was joined in; the ladder
  and tower tests run again on the join, and GitHub plays its own bot checks there.
- All of it is bots among bots, without players, in Node; no browser, no phone.
