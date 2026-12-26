# Bots in lava, and bots that drown

Campus session, 26 December 2026. Answers the lead's points 2 (LAVA-FALLS) and 3 (Norman Shores). Counted on lane A's bot batch `wip/bots-small-20261225` 26843e30e,
bot matches of five minutes with 32 bots; that batch is on main now, and nothing in the bots, the routes or the simulation has changed since. Nothing here is on a
branch of its own: eight patches in `patches/`, made on main 763c8949c, for `git am`: 1, 2, 3, 5, 6, 7a, 7b in that order (all seven also apply on main 5bca1d9e86). 4 rests (the lead, 14:20 UTC); it is
made on 1 to 3 alone
(`brain.ts` and `nav/` are lane A's).

| patch | what it does | my view |
|---|---|---|
| `1-deep-water` | routes go round deep water (page `water-shortcut.md`) | take it |
| `2-lava` | in a fight a bot doesn't step into lava by itself | take it |
| `3-up-for-air` | a bot long under water swims up | take it |
| `5-ski-berth` | a craft on water goes round the dock it ran into | take it, after 1 to 3 |
| `6-bed-exits` | one-way ways out of a lake with steep banks | ready; see "Ways out of the lake" |
| `7a-no-hop-in` | no hop off the shore into deep water | ready |
| `7b-ashore` | out of the water first, shooting as it goes | ready; the mark is reached with it |
| `4-steep-banks-trial` | routes use banks as steep as a body can walk | **rests**: on Norman Shores bots then swim across instead of going round the lake (below); only together with 1 and 3 |

## Point 2: deaths in lava, acid or a fall that nobody caused

**One map's trouble, not a habit.** One Team Deathmatch on each of the 67 maps on offer: 60 have none. The others:

| map | own deaths of all | what it is |
|---|---|---|
| Erosion | 511 of 1,091 | the floor crumbles for good and rebuilds every 2.5 minutes; 348 of the 511 were thrown off their starting altar and never stood |
| Sushi Belt Sumo | 109 of 737 | belts carry you off; most were on their way, 13 pushed. Not looked into further |
| Grid Rings | 48 of 760 | 17 backing off in a fight, 14 pushed |
| Cinder Foundry | 41 of 181 | below |
| Void Yard | 18 of 542 | 7 pushed |
| Iron Maw, Undergate Transit | 1 each | |

**Cinder Foundry, what each was doing when it last stood on sound ground** (ten matches, 388 such deaths):

| | today | with `2-lava` |
|---|---|---|
| on its route | 138 | 147 |
| strafing in a fight | 85 | 7 |
| going on along its way in a fight | 69 | 18 |
| closing in | 48 | 10 |
| dodging | 21 | 2 |
| thrown by a blast | 17 | 13 |
| on a parkour jump | 10 | 15 |
| **all, per match** | **38.8** | **21.2 (−17.6 ± 4.4)** |

- The cause: the guard that keeps a side-stepping bot off an edge asks for a floor below it, and the lava's bed was one. Closing in and going on along the
  way had no guard at all.
- Kills by somebody: 177 to 188 a match (+11 ± 10).
- **The guard works in fights only, on purpose.** On every step it saved more (14.7 instead of 21.2), but it looks 1.1 m ahead and routes run 0.8 m from an edge, so
  it also turned bots off good routes: on Sky Islands (retired, with lava) they pushed against the parked aircraft more, 0.98 to 1.50 a match (+0.52 ± 0.41, 48
  matches), and `botParkedHull` went red. In fights only: 1.15 (+0.17 ± 0.38), green.
- What is left: 97 of the 212 last stood on the map's trapdoors and crumbling floors, or within half a metre of them, as many as today; those are meant to drop
  people. The rest, on their route outside a fight, I have not taken apart.
- Acid is left as it is: routes may lead through it, and a guard could stop a bot there for good.
- Test: `botLava.test.ts`, three matches: 30 bots step into lava in a fight today; with it 4 (2, 1 and 1) in each of three runs of the file, 12 allowed.

## Point 3: Norman Shores, drowning on the lake's bed

**Both of the lead's guesses are true.** The bot never swims up: nothing in its code does that. And it has no route from there: the bed joins the shore nowhere
(857 of 857 places cut off). Of 33 stays in the water in six matches, 24 ended in drowning.

**How they get in:** 20 of the 33 had been on a jet ski or boat a moment before. **The berths, found and cured (`5-ski-berth`):**

- A craft on water has no road route, so its bot steers straight for the goal. At the berths the dock lies on that line. The ski runs into it, backs out straight,
  runs into the same place, and after the second time the bot gives up, waits 8 s and gets off. The smallest case is `botBerth.test.ts`: an L of dock and one
  ski; today it never gets away.
- **Why into the lake and not onto the dock:** the places tried for getting off are beside the hull at the hull's own height. The dock's deck is about a metre higher, so
  it is never one of them. That is the match's rule and holds for players too; I left it alone. The map is sound: no map note needed.
- The cure: after a back-out the bot first takes the open way nearest the one it was going for 14 m (its route's next point, or the goal), then goes on as before. A craft that never had to back out goes as before.
- Six matches, the first three minutes of each: of 58 rides 21 never got 5 m away; with the patch 1 of 70. Got off into the water: 23, and 9 with it.
- Whole matches on Norman Shores, 1 to 3 against 1 to 3 and 5: drowned 0.5 and 0.5, kills 71 and 82 (+10 ± 12), seconds in the water 329 and 120 (−209 ± 238).
  Saltmarsh Harbor, three matches: the same in every count.

Other waters, one match each: Saltmarsh Harbor 17 drowned (14 to 30 over six matches), Primeval Park 1, Iron Tide 0 and 1; Sunken Kingdom, Iron Coast,
Shingle Point and The Spillway none.

| per match, six matches each | today | 3 alone | **1 to 3** | 1, 3 and 4 |
|---|---|---|---|---|
| Norman Shores, drowned | 4.0 | 0.7 | **0.5** | 0.3 |
| Norman Shores, kills | 76 | 72 (−4 ± 20) | **71 (−5 ± 11)** | 98 (+22 ± 17) |
| Norman Shores, seconds in the water, all bots | 139 | 198 | **329** | 734 |
| Saltmarsh Harbor, drowned | 21.5 | 0.5 | **0.7** | 0.3 |
| Saltmarsh Harbor, kills | 189 | 201 (+12 ± 12) | **250 (+60 ± 25)** | 255 (+66 ± 16) |

- With 1 to 3 a bot on Norman Shores lives on in the lake, but still doesn't get out: it swims about until somebody shoots it. That takes 4.
- With 4 bots swim across the lake far more often (83 stays a match, before 5.5) and nearly all come out again.
- The first form of 4 was measured here (its limit 0.5 m, now 0.45 m); two matches with the final form: none drowned.
- Test: `botUpForAir.test.ts`: a bot under 4.5 m of water drowns twice in a minute today, never with the patch.

## Ways out of the lake (`6-bed-exits`, `7a-no-hop-in`, `7b-ashore`; 16:29 UTC)

King of the Hill, matches of five minutes with 32 bots, the same seeds, everything per match:

| Norman Shores, six matches | main | 1 to 3 | and 5 | and 6 (first form) | **all, 7a and 7b too** | against main |
|---|---|---|---|---|---|---|
| stuck recoveries | 188 | 341 | 320 | 283 | **158** | −31 ± 54 |
| of them in the water | 31 | 156 | 157 | 93 | **14** | −18 ± 6 |
| seconds in the water, all bots | 654 | 1,685 | 1,366 | 603 | **287** | −368 ± 130 |
| drowned | 20.2 | 2.3 | 2.8 | 1.8 | **0.3** | −20 ± 2 |
| kills | 149 | 134 | 153 | 155 | **170** | +21 ± 11 |

| Saltmarsh Harbor, four matches | main | 1 to 3, 5 | **all** | against main |
|---|---|---|---|---|
| stuck recoveries | 831 | 563 | **382** | −449 ± 264 |
| of them in the water | 134 | 121 | **5.5** | −129 ± 60 |
| seconds in the water | 1,419 | 412 | **103** | −1,316 ± 378 |
| drowned | 12 | 1 | **0** | −12 ± 7 |
| kills | 287 | 383 | **408** | +122 ± 69 |

Capture the Flag on Norman Shores, six matches: drowned 1.5 → 0, seconds in the water 56 → 0, kills 176 → 177, stuck 79 → 92 (+13 ± 30, no difference found).

**What was wrong, each found by following single bots:**

1. **No way out of the bed** (6). A body walks from the bed's edge straight out with the real movement; where it reaches dry ground, a one-way link goes in (57 of them; 593
   places in the lake have a way out, none has a way in). In the first form a body that slid 14 m along the bank made a link no bot could follow, and bots stuck at its foot;
   now one that steers for the end has to get there too.
2. **In after swimming enemies** (7a). 30 hops off dry ground into the lake in six matches: with a way out the bed counts as ground that leads back. Only for bots that stand on
   ground that routes to the main area; one cut off by water may still hop in, as before.
3. **Fighting on the spot in the water** (7b). Now for its order's goal, or the nearest dry place, shooting as it goes; not when that goal lies in the water.
4. **Under the jetty** (7b). A bot that fell in kept its route along the jetty and swam under the next corner, over its head. It plans anew as it gets in.
5. **Up and down the bank** (7b). A route planned halfway up began at the foot. It finishes the climb first, as on a ladder.
6. **At the foot of a ladder** (7b, Saltmarsh Harbor). Aiming at an enemy it never climbed. It faces the ladder and finishes the climb.

**What I had said wrongly at 15:35 UTC:** the 23 % "holding a goal" were on their way to it, with a route, and stuck on points 1 and 4; not standing on station.

**Cost and checks.** Norman Shores' routes take about 1.4 s longer to build, once. No other map gets a link; 0 of 147,887 routes on 67 maps change. 112 test files: 776 pass, 3 are
skipped, none fails. New tests `navBedExits` (3) and `botAshore` (3); points 2 to 6 each fail their test when taken out. Point 1's sliding body has no test of its own, only the matches.
Not measured: thinking time per tick, and maps where players cross water on purpose other than these two.

**Beside lane A's own cure** (FIGHT-TWO-GOALS, 7f1e1e061 on `wip/bots-water-20261226`, on patches 1 to 3, 5 and the first form of 6; numbers from the lead, 16:08 UTC, not
measured here). In a fight a bot asked by turns for the way to its enemy and to its goal, and each new route began at the bank's foot.

| Norman Shores, King of the Hill | main | lane A's cure | 6 (new form), 7a, 7b |
|---|---|---|---|
| stuck recoveries | 188 | **86** | 158 |
| of them in the water | 31 | 39 | **14** |
| drowned | 20.2 | 1.3 | **0.3** |
| kills | 149 | 161 | 170 |

The two have not been tried together. Lane A measures and chooses; point 5 above (`onBankLeg`) may not be needed beside its cure.

## Why the bed has no way out: routes stop at 37°, bodies at 50°

This is larger than the lake. A body walks up 50°. The route map leaves out every slope over about 37°: Recast's ledge filter drops a cell whose neighbours
lie further apart than one step (0.3 m over two cells of 0.2 m). The lake's banks are 46°. `4-steep-banks-trial` lets that filter go to 0.45 m (48°).

- 147,887 routes on 67 maps: **none lost, 359 more arrive** (all Norman Shores), 3,569 get at least 5 % shorter, 246 longer. Search time 47 and 48 µs.
- Bodies walked up to 60 of the changed routes a map, corner to corner, taking the map's own climbs and drops where the route does: **no route that arrives today
  fails after.** Iron Maw 44 arrive today and 57 after, Cinder Foundry 40 and 60, Norman Shores 53 and 60, Shingle Point 57 and 60; Iron Coast, Coldwater Gulch,
  Frost Basin and Step Temple 60 and 60, Dustwater 56 and 56 (of 56), Saltmarsh Harbor 2 and 2 (of 2).
- **Taken back: Iron Coast's two ramp ends are no fault.** I had reported bodies slipping off there (56 arriving today, 45 after). Those places are the walls beside
  two stairs, and the routes climb them by the map's own climbs. My walk had no climbs in it, so it stood before the wall. Coldwater Gulch's 57 and 53 were the same.
- **What it changes on Norman Shores:** flag to flag, bots go 495 m today, round the lake by its north shore (not over the bridge, as I first wrote). With 4 it is 200 m, 53 of them swimming. At a price of 4 to 7 for deep water
  instead of 3 it is 243 m with 37 swum; at 10 it is 478 m with 4 swum. (I had put the way with 4 at 203 m; that is `nav.test.ts`, which builds the map without its
  water, asks for over 250 m and goes red.) Whether bots should swim there is for the leads to say; at another price patch 1 has to be counted anew.
- **Alone it does harm:** without 1, 43 bots a match drown on Norman Shores (three matches), as the way across the bed is then the short one.
- My first limit, 0.5 m, broke two turning stairs on Qasr Medina (two of their steps are 0.5 m); the count of all routes showed it.
- Test: `navSteep.test.ts`: banks of 30°, 40° and 46° have a route and a body walks them (today only 30° has one), 60° has neither.

## Tests on the patches

Patches 1 to 3 on main 763c8949c: 94 bot, route and all-maps test files, 644 tests pass, 3 are skipped, none fails. The other test files have not been run on them.
With 4 on top of 1 to 3, the route test files and three bot files: one of 59 red, `nav.test.ts` (the way round the lake, above).

Patches 1 to 3 and 5: 110 files (the same and those on vehicles, rivers and lakes), 770 tests pass, 3 are skipped, none fails.

**Lane A's three points:**

- **Where the deep ground lies is in the key of the kept navmesh** (`navInputKey`), only on maps that have any, and the area's number no longer in every map's.
  Of 90 maps the 25 with deep water get a new key, 65 keep theirs. A test in `botDeepWater.test.ts` holds it; without that line it fails.
- **`botReact` plays further seeds until it has 16 rounds, 20 seeds at the most; no limit lowered.** With patches 1 to 3 it has 17 after its ten, so no further one is
  played today. Never more than 2 change on a tick (5 allowed), 24 of 130 still face the place (65 allowed), no corpse chasers.
- **`botParkedHull` over 48 matches, same seeds, today against patches 1 to 3:** pushes against the aircraft 0.98 and 1.00 a match (+0.02 ± 0.38; 1.5 allowed),
  walking beside it 5.48 and 4.98 (−0.50 ± 1.20). By sixteens, as the test counts: 0.75, 1.38, 0.81 today; 1.00, 0.94, 1.06 with the patches.

Scripts in `water/`: `drown3.mts`, `ks.py`, `slow.mts`, `sticks.mts`, `hops.mts`, `banks.mts`, `loop.mts` (ways out), `falls.mts`, `ft.py` (point 2), `hull.mts` (the parked aircraft), `drown.mts`, `dt.py`, `ride.mts`, `rt.py`, `stick.mts` (point 3 and the berths), `walkl.mts`, `cost.mts` (patch 4), `climb.mts`, `gap.mts`, `walkst.mts`, `lost.mts`, `sr.py` (slopes).
