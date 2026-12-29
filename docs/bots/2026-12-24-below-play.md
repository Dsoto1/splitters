# OUT-OF-PLAY-BELOW: the unseen floor under a map (24 December 2026)

Branch `wip/fix-below-play`, from main ff4c4b8e1. Nothing in any map file changes, and no rule is for one map.

**Fault.** The game lays an unseen floor 5 cm under a map's lowest one, to the map's edge (`map/geometry.ts`, `groundBoxes`). Where a map has a cellar, that is metres under its yard. Whoever stepped off the open
edge landed there and never got out: the out-of-play watch asks the navmesh, there is none down there, and no navmesh counted as "in play".

**Rule** (`packages/shared/src/sim/catchFloor.ts`, used by `Match.standsInPlay`). For a body on that floor and off the navmesh: does a way on foot, up a jump or climb, by a ladder or a jump pad lead back to the main
area? If not, the watch's own count runs as anywhere outside: told after 1 s, put back after 6 s. The search is made once for ground that joins up, a share each tick, and draws no random numbers.

## Every map
29 of 90 maps have such a floor; on 17 of them part of it leads nowhere, and those places change side. Counted at 138,941 places with room to stand:

| map | floor, m | places | on the navmesh | a way back: stay in play | in open water: stay in play | **no way back: now out** | search, ticks |
|---|---|---|---|---|---|---|---|
| riot_junction | -4.05 | 9456 | 148 | 0 | 0 | 9308 | 256 |
| concrete_annex | -4.05 | 8798 | 408 | 6 | 0 | 8384 | 89 |
| vinefall_sanctum | -4.05 | 7707 | 177 | 59 | 0 | 7471 | 114 |
| underdrain | -17.05 | 8101 | 1024 | 20 | 0 | 7057 | 125 |
| serene_city | -4.05 | 7218 | 1295 | 50 | 0 | 5873 | 115 |
| razor_edge | -4.05 | 4312 | 340 | 4 | 0 | 3968 | 58 |
| silo_complex | -0.05 | 5364 | 1281 | 179 | 0 | 3904 | 72 |
| ravenscroft_hall | -4.05 | 3298 | 70 | 28 | 0 | 3200 | 40 |
| m4_outpost | -0.05 | 3660 | 484 | 40 | 0 | 3136 | 56 |
| m3_vault | -0.05 | 3581 | 579 | 58 | 0 | 2944 | 54 |
| phase0_arena | -0.05 | 2030 | 294 | 8 | 0 | 1728 | 37 |
| pump_tower | -0.05 | 1916 | 737 | 27 | 0 | 1152 | 36 |
| grand_marquee | -0.05 | 5600 | 4474 | 82 | 0 | 1044 | 77 |
| flatpack_depot | -0.05 | 6725 | 5665 | 175 | 0 | 885 | 87 |
| neon_spire | -0.05 | 6185 | 5084 | 248 | 0 | 853 | 70 |
| iron_compound | -0.05 | 5969 | 5182 | 99 | 0 | 688 | 73 |
| market_town | -2.05 | 546 | 221 | 13 | 0 | 312 | 424 |
| jade_sanctum | -1.55 | 3220 | 19 | 3201 | 0 | 0 | 134 |
| maple_court | -0.05 | 7017 | 5940 | 1075 | 0 | 0 | 11 |
| training_range | -0.55 | 406 | 0 | 406 | 0 | 0 | 2 |
| pharaohs_reach | -4.05 | 6845 | 21 | 6824 | 0 | 0 | 69 |
| glasswork_office | -0.05 | 6346 | 5116 | 1230 | 0 | 0 | 47 |
| neon_galleria | -0.05 | 7047 | 4500 | 2547 | 0 | 0 | 23 |
| erosion | -16.05 | 3749 | 0 | 0 | 3749 | 0 | 0 |
| qasr_medina | -0.05 | 6675 | 6395 | 280 | 0 | 0 | 2 |
| verdant_ziggurat | -1.55 | 904 | 0 | 904 | 0 | 0 | 4 |
| express_lobby | -0.05 | 2364 | 2202 | 162 | 0 | 0 | 1 |
| cedar_lane | -1.85 | 850 | 18 | 832 | 0 | 0 | 17 |
| mercy_ward | -0.05 | 3052 | 1508 | 1544 | 0 | 0 | 18 |

**One body alone in a running match**, a player and a bot each, on one place of either kind a map:
- No way back: on all 17 maps both are put back, after 6.5 to 10.0 s (Market Town and Riot Junction the slowest: the first one down there waits for the search, 4 to 7 s at most; the count runs on beneath it only up to the warning).
- A way back: nobody is moved, on any map. The bots walk out by themselves on most. (M4 Outpost: both died there within 2 s, in the match's own fighting or hazards; not looked into. Erosion's floor is under open water:
  in play before and now, a bot dies in it at once, before and now.)

## Two faults of the first version, found in this comparison
1. **Large floors.** Riot Junction's is 45,000 m²; step by step the search took 2,256 ticks (38 s). Ground with nothing on it is now taken in 2 m blocks: 256 ticks. Same answer as the step-by-step search at all 138,941 places.
2. **Walking along a wall.** One of the four steps round the body lies inside the wall, so every half metre was a new, unknown place and the count stood still: whoever kept walking along Iron Compound's outer wall was never put
   back. Now 7 s. A step behind a wall no longer counts as unknown ground.

## Cost
Nothing until somebody stands on such a floor. Then, once a match for ground that joins up: 1.4 to 1.8 ms a tick on average (95 % under 3.2 ms, single ticks up to 13.5 ms) while the search lasts, on this machine. I had aimed for 0.5 ms;
less a tick would mean a longer wait. The share is one number (`SHARE`).

## Tests
`packages/shared/test/outOfBounds.test.ts`, "the unseen floor under a map", each failing before its change: Ravenscroft Hall (player and bot, the crypt stays in play), Riot Junction within ten seconds, Iron Compound walking along
the wall; and a map all on one level, where nobody is moved. **When Ravenscroft Hall's refresh is completed, check it again there** (owner; the list is in docs/QUEUE.md, "Map by map").

Not done: the 368 scorecard matches; they come with the joined round.
