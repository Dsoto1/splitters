# CLIMB-BY-A-HAIR: a climb onto a wall that leans towards you goes on

Lane B's core-feel session, 2026-12-24. Branch `wip/fix-climb-hair` 0d67097a4, on main 6dcd0faf2. No prepush, no check run.

**What was wrong.** A body going up along a face that leans out slides along it and rises a little less than its step: 0.2 mm a tick at half a degree, up to 20 mm at 8 degrees. The movement took every short rise for a bumped ceiling and set the upward speed to nothing. Only a body close to the wall meets it: from a run-up the same climb went well. So it is not one hair but any small lean.

**What it does now.** Only on the way up a ledge: when the rise comes up short, it asks whether the body has 10 cm of room over its head. With room the climb goes on; without, it ends as before. Every other jump is as it was. How high a ledge may be (2.1 m) is unchanged.

**Tests.** `mantle.test.ts`: walls leaning 0, 0.5, 1, 3 and 8 degrees, 1.7 and 1.9 m high, from 12 places each: fails on main (11 climbs), passes now. A ceiling over the wall still ends the climb (fails if the room is not asked for). All 42 test files that name the movement function: 741 tests pass.

**Paths, old against new** (3,840 climbs per lean, half of them deep walls, with and without a ceiling): upright walls and walls that lean away are the same to the last bit; walls that lean out by 1 and 3 degrees now miss as often as upright ones.

## On the shipped maps

All 90 maps, 57,105 of 62,220 walkable places, 16 directions, four distances from the wall, jump held for 2 s; both rules in the same world (`climbs-on-maps.ts`, with a known upright and a known leaning wall as its control).

| | |
| --- | --- |
| Climbs tried | 19,644 |
| Got up before and now, or neither, with a different way there | 1,192 |
| **Get up now, did not before** | **308** on 33 maps |
| **Got up before, do not now** | **1** |

- The one that is lost: Apex Ring, 6.22, 8.97, -80.70, looking 112.5 degrees, 1 cm from the wall. It is no lost ledge: of 212 more climbs round that spot (other angles, sides and distances) 209 get up by both rules, 1 only now, none only before.
- Of the 308, 197 are at ledges that no old climb of the same run got onto within 1.5 m. 195 of these are at most 1.2 m high, about a jump. The other two: Sunken Kingdom 1.92 m (66.6, 1.95, -88.3) and The Spillway 1.94 m (25.9, 6.0, 7.8). Both could be reached before too: of 112 and 18 more climbs round them the old rule got up in 3 and 1, the new one in 2 and 0 (a matter of the angle to the centimetre by either rule). So no tall ledge is newly open.
- **All 197 are in play** (asked 08:00 UTC): `match.inPlay`, strict too, and the out-of-play watch say yes to every one, Sunken Kingdom's 1.92 m and The Spillway's 1.94 m among them. The same question says no at many other places on 19 of these 21 maps. For 115 of the 197 that yes is only the default, as no walkable mesh lies near, so each climb was followed on (`where-they-lead.ts`): from where the body lands, 16 directions, walking, hopping and with jump held, 3 s each. **Nowhere does it come to stand out of play, and nowhere is it caught:** it gets at least 6.6 m away from every one. At 164 of the 197 it goes over the thing and lands behind it; at 18 it stands on top; at 15 (Qasr Medina 8, Market Town 7) it comes down just past the edge and has to turn aside.
- A climb is tried straight at a grid of angles, not along the wall's own normal, and 3 of the largest maps were sampled at every second place.

| Map | Climbs | Now up | Lost | Of these, no old climb beside it |
| --- | --- | --- | --- | --- |
| st_johns | 309 | 51 | 0 | 32 |
| env_showcase | 130 | 27 | 0 | 26 |
| saltmarsh_harbor | 180 | 24 | 0 | 24 |
| qasr_medina | 435 | 24 | 0 | 19 |
| market_town | 516 | 21 | 0 | 21 |
| the_spillway | 172 | 20 | 0 | 5 |
| iron_coast | 421 | 17 | 0 | 16 |
| fernwood_moon | 476 | 14 | 0 | 1 |
| norman_shores | 108 | 12 | 0 | 4 |
| neon_spire | 789 | 9 | 0 | 9 |
| whiteout_station | 195 | 9 | 0 | 8 |
| backwoods | 108 | 8 | 0 | 3 |
| dustwater | 146 | 8 | 0 | 8 |
| sunken_kingdom | 523 | 8 | 0 | 5 |
| pharaohs_reach | 623 | 7 | 0 | 0 |
| express_lobby | 152 | 6 | 0 | 6 |
| primeval_park | 208 | 5 | 0 | 0 |
| citadel | 186 | 4 | 0 | 0 |
| step_temple | 270 | 4 | 0 | 2 |
| vinefall_sanctum | 333 | 4 | 0 | 2 |
| capitol_mall | 161 | 3 | 0 | 0 |
| diamond_park | 297 | 3 | 0 | 1 |
| jungle_steps | 182 | 3 | 0 | 0 |
| iron_maw | 489 | 3 | 0 | 0 |
| cedar_lane | 96 | 2 | 0 | 2 |
| coldwater_gulch | 64 | 2 | 0 | 0 |
| sandsweep | 37 | 2 | 0 | 0 |
| sunstone_crag | 400 | 2 | 0 | 0 |
| test_coverage | 645 | 2 | 0 | 2 |
| apex_ring | 2307 | 1 | 1 | 0 |
| frost_basin | 43 | 1 | 0 | 1 |
| ironworks | 51 | 1 | 0 | 0 |
| shingle_point | 390 | 1 | 0 | 0 |

## The bots' card (368 matches, 75 maps, seeds 1 and 2; 10:58 UTC 12-24)

- **New code: every one of the 20 limits held.** The same 368 were then played on main's `movement.ts` (6dcd0faf2), nothing else changed.
- **302 of the 368 agree in kills, deaths, weapons, objectives, coverage and failed ways; 66 matches on 27 maps differ.** One climb that now succeeds sends a match down another path, so single matches move either way.
- **Over all of them nothing leans:** stuck a bot-minute CTF 1.40 -> 1.39, King of the Hill 1.64 -> 1.64, Team Deathmatch 1.06 -> 1.03; idle out of a fight 4.8 -> 4.7, 5.2 -> 5.2, 7.4 -> 7.4 %; kills a minute 36.3 -> 36.3, 43.0 -> 43.1, 25.0 -> 24.9; the hill held 67.5 -> 66.9 %. Fort Wars' cover in fights reads 20.2 -> 13.0 %, from only 4 matches with 1.8 kills a minute: too few to say anything.
