# Bots in lava, and bots that drown

Campus session, 26 December 2026. Answers the lead's points 2 (LAVA-FALLS) and 3 (Norman Shores). Counted on lane A's bot batch `wip/bots-small-20261225` 26843e30e,
bot matches of five minutes with 32 bots; that batch is on main now, and nothing in the bots, the routes or the simulation has changed since. Nothing here is on a
branch of its own: four patches in `patches/`, made on main 763c8949c, to be applied in their order with `git am`
(`brain.ts` and `nav/` are lane A's).

| patch | what it does | my view |
|---|---|---|
| `1-deep-water` | routes go round deep water (page `water-shortcut.md`) | take it |
| `2-lava` | in a fight a bot doesn't step into lava by itself | take it |
| `3-up-for-air` | a bot long under water swims up | take it |
| `4-steep-banks-trial` | routes use banks as steep as a body can walk | **not yet**: see its faults below; only together with 1 and 3 |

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
- Test: `botLava.test.ts`, three matches: 30 bots step into lava in a fight today, 12 allowed with it.

## Point 3: Norman Shores, drowning on the lake's bed

**Both of the lead's guesses are true.** The bot never swims up: nothing in its code does that. And it has no route from there: the bed joins the shore nowhere
(857 of 857 places cut off). Of 33 stays in the water in six matches, 24 ended in drowning.

**How they get in:** 20 of the 33 had been on a jet ski or boat a moment before. One match's first three minutes, ride by ride (`water/ride.mts`): 13 rides, 8 of
them go somewhere; 5, from the berths at (48, 20) and (32, 84), never get further than 2 m from the berth, and after about 14 s the bot gets off, into the lake. Why the
ski sticks there I have not looked into; that, and getting off onto the dock, would be the next cure.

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

## Why the bed has no way out: routes stop at 37°, bodies at 50°

This is larger than the lake. A body walks up 50°. The route map leaves out every slope over about 37°: Recast's ledge filter drops a cell whose neighbours
lie further apart than one step (0.3 m over two cells of 0.2 m). The lake's banks are 46°. `4-steep-banks-trial` lets that filter go to 0.45 m (48°).

- 147,887 routes on 67 maps: **none lost, 359 more arrive** (all Norman Shores), 3,569 get at least 5 % shorter, 246 longer. Search time 47 and 48 µs.
- Bodies walked up to 60 of the changed routes a map, corner to corner without jumping: Frost Basin 50 arrive today, 59 after; Iron Maw 28 and 46; Step Temple 47
  and 54; Shingle Point 54 and 60; Cinder Foundry 33 and 50; Dustwater 56 and 56 (of 56); Coldwater Gulch 57 and 53; **Iron Coast 56 and 45**.
- **It goes against the map's idea:** on Norman Shores the way between the flags is meant to go over the bridge (`nav.test.ts` asks for over 250 m and goes red); with
  4 it is 203 m, through the lake.
- **Its fault, Iron Coast:** bodies slip off beside the ends of two ramps, near (154, 0, −50) and (−108, 10, −38). I have not looked for the cure.
- **Alone it does harm:** without 1, 43 bots a match drown on Norman Shores (three matches), as the way across the bed is then the short one.
- My first limit, 0.5 m, broke two turning stairs on Qasr Medina (two of their steps are 0.5 m); the count of all routes showed it.
- Test: `navSteep.test.ts`: banks of 30°, 40° and 46° have a route and a body walks them (today only 30° has one), 60° has neither.

## Tests on the patches

Patches 1 to 3 on main 763c8949c: 94 bot, route and all-maps test files, 644 tests pass, 3 are skipped, none fails. The other test files have not been run on them.
With 4 on top, the route test files and three bot files: one of 59 red, `nav.test.ts` (the bridge, above).

**Lane A's three points:**

- **Where the deep ground lies is in the key of the kept navmesh** (`navInputKey`), only on maps that have any, and the area's number no longer in every map's.
  Of 90 maps the 25 with deep water get a new key, 65 keep theirs. A test in `botDeepWater.test.ts` holds it; without that line it fails.
- **`botReact` plays further seeds until it has 16 rounds, 20 seeds at the most; no limit lowered.** With patches 1 to 3 it has 17 after its ten, so no further one is
  played today. Never more than 2 change on a tick (5 allowed), 24 of 130 still face the place (65 allowed), no corpse chasers.
- **`botParkedHull` over 48 matches, same seeds, today against patches 1 to 3:** pushes against the aircraft 0.98 and 1.00 a match (+0.02 ± 0.38; 1.5 allowed),
  walking beside it 5.48 and 4.98 (−0.50 ± 1.20). By sixteens, as the test counts: 0.75, 1.38, 0.81 today; 1.00, 0.94, 1.06 with the patches.

Scripts in `water/`: `falls.mts`, `ft.py` (point 2), `hull.mts` (the parked aircraft), `drown.mts`, `dt.py`, `ride.mts` (point 3), `climb.mts`, `gap.mts`, `walkst.mts`, `lost.mts`, `sr.py` (slopes).
