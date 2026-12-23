# "Outside the play area": where the watch says it, over all maps

Core-feel, 23 Dec 2026, 05:11 UTC, headless on 96d87d358. The ground inside every map's bounds, a point each 2 m on every floor
(up to six floors). A real body walked and jumped at each patch of outside ground from the play area around it (up to 24 starts
a patch, straight at it), then tried to walk back. Tool and full output: `2026-12-23-outside-watch/`.

**1. A fault: the answer depends on who asks first.** `NavWorld.escapes` keeps one answer for a whole polygon of the navmesh,
but works it out from the places near the first point asked. On a large polygon a far corner has no hop off near it while
the rest has. Stand in that corner first and the whole polygon is outside for as long as the answer is kept; stand elsewhere
first and all of it is in play. Dustwater's rock top is that: asked at (10, 86) first, all six test points are outside; asked
at (12, 79) first, all six are inside; each asked fresh, only (10, 86) is outside.
**17 of 90 maps have polygons like that, with 430 points that are in play when asked fresh** (underdrain 244 of them). Whether a player
gets onto each of them was not tried.

**2. Ground called outside that a body gets onto:** 15 of 90 maps, 27 patches, 1,671 points; from 24 patches a body also got back. Nobody has
looked at the spots yet: some may be ground past a fence, which the watch is for.

| Map | Points outside | In patches reached | Largest | First reached at | Order decides (points) | e.g. |
|---|---|---|---|---|---|---|
| blackout | 100 |  |  |  | 14 | -5,0,17 |
| canyon | 803 | 304 | 152 | 36,16,-114 jump (152) |  |  |
| cedar_lane | 21 |  |  |  | 11 | -5,5,7 |
| citadel | 181 | 1 | 1 | -7,0,-40 walk (1) | 1 | -8,0,-40 |
| crossroads | 1328 | 1 | 1 | 63,1,19 jump NO WAY BACK (1) | 4 | 63,4,23 |
| dead_reel | 512 | 512 | 512 | 5,0,51 jump (512) |  |  |
| dustwater | 63 | 4 | 4 | -93,-0,53 walk (4) | 1 | -91,-0,53 |
| express_lobby | 17 | 9 | 6 | -9,32,3 jump (6) | 2 | 9,40,3 |
| flatpack_depot | 1 |  |  |  | 15 | -35,0,-3 |
| iron_coast | 95 | 21 | 20 | 187,2,87 walk (20) | 2 | 94,0,-40 |
| iron_maw | 75 | 24 | 16 | 158,8,-202 walk (16) | 21 | -171,0,127 |
| jungle_steps | 765 |  |  |  | 9 | -5,-4,31 |
| rail_stockyard | 491 | 485 | 485 | 82,0,51 walk (485) |  |  |
| reactor | 416 | 5 | 3 | 29,-0,52 walk (3) | 31 | 13,-0,55 |
| serpent_gorge | 449 |  |  |  | 7 | 9,-3,73 |
| step_temple | 708 | 198 | 87 | 119,33,-58 jump (87) | 6 | -78,20,60 |
| sunken_kingdom | 106 | 11 | 10 | 83,4,62 walk (10) | 7 | -87,4,-23 |
| sushi_belt_sumo | 7 | 7 | 7 | -31,0,3 walk NO WAY BACK (7) |  |  |
| test_coverage | 9485 | 85 | 85 | 28,0,-148 walk (85) | 54 | -142,3,-95 |
| the_spillway | 4162 | 4 | 4 | 137,19,-93 jump (4) |  |  |
| underdrain | 837 |  |  |  | 244 | -10,-1,-4 |
| whiteout_station | 17 |  |  |  | 1 | 19,0,27 |

**Limits.** Straight runs only, so "not reached" is no proof, and "no way back" isn't either: with a point each 3 m the same tool
got onto Dustwater's patch at (75, 0, -47), with 2 m it didn't. At most 40 patches a map (test_coverage has 421, step_temple 59, serpent_gorge 70). Vehicles,
ziplines and jump pads not tried. No browser.

**Smallest cure for 1 (not built):** keep an answer "there is a way off" for the polygon, but "none" only for the spot asked. It
costs more searches on ground with no way off; to be measured. `strict` (where waves rise) and the bots go through the same
kept answers, so they have the fault too (read in the code, not measured).

## Does any point of a patch have a way off? (06:28 UTC)

b77150a0a, headless, nothing changed. The whole connected ground (navmesh polygons that all route to each other) under the
place first reached was asked the watch's own question every metre, each time fresh. A point counts where a body can stand.

**Yes, 11 of 27:** Crossroads (63, 1, 19), Dustwater (-93, 0, 53), Express Lobby (-9, 32, 3) and (9, 40, 3), Iron Maw (158, 8, -202) and
(201, 7, -196), Step Temple (84, 17, -63), Sunken Kingdom (-88, 4, -23); retired: Citadel, Reactor (29, 0, 52); and the coverage map.

**No, 16 of 27:** Canyon (36, 16, -114) and (37, 16, 114), Iron Coast (187, 2, 87) and (188, 3, 90) (the same ground), Rail Stockyard (82, 0, 51),
Step Temple (119, 33, -58), (17, 28, -96), (123, 33, -49), (126, 34, -48), (17, 24, -90), (121, 33, -52) (four grounds), Sunken Kingdom (83, 4, 62),
Sushi Belt Sumo (-31, 0, 3), The Spillway (137, 19, -93); retired: Dead Reel, Reactor (47, -4, 5).
Without the retired maps: 14 patches, 11 grounds, 7 maps.

Express Lobby's two are ledges too small for the metre grid on the polygon itself; their yes comes from the first pass (points
round the patch that stand on it: 1 of 26 and 7 of 26; patches-first.txt).

**Cost, fresh, this machine:** Rail Stockyard's ground is 1,386 m², 49 polygons, 1,663 points: 458 ms for all of it (591 ms in the first
pass), 0.3 ms a point, the longest 3.1 ms; nobody there has a way off, so the full price is paid. Where there is one, the
first yes came after 0.1 to 14 ms on the maps in the game. Asking only the polygons' middles costs 15 ms on Rail Stockyard but misses
Iron Maw's second patch and Sunken Kingdom's.

## How far is it to a point with a way off? (06:35 UTC)

The 8 grounds in the game, standing points every half metre, the walk over standing ground, then a player's own body running it
with the watch's question every half second (walk.mts.txt; b77150a0a). The watch puts a player back after 6 s.

| Ground | From the place first reached | From the farthest point | Body from the farthest |
|---|---|---|---|
| Crossroads (63, 1, 19) | on a block 1.1 m high: running off it, 7 of 8 directions are in play within 1 s | 8.9 m | 1.5 s |
| Dustwater (-93, 0, 53) | 0.5 m | 5.0 m | 1.0 s |
| Express Lobby (-9, 32, 3) | 3.0 m | 12.4 m | 2.0 s |
| Express Lobby (9, 40, 3) | 1.0 m | 4.7 m | 1.0 s |
| Iron Maw (158, 8, -202) | 0.3 m | 5.2 m | 1.0 s |
| Iron Maw (201, 7, -196) | 0 m | 4.8 m | 1.0 s |
| Step Temple (84, 17, -63) | 2.0 m | 4.3 m | 1.0 s |
| Sunken Kingdom (-88, 4, -23) | 1.0 m | 3.5 m | 0.5 s |

So nobody walking the right way is put back. **Closed by the lead: the watch's rule stays.** Not walked: 26 standing points at Crossroads and 2 at
Sunken Kingdom (block tops with a drop of more than 0.6 m), at most 4.3 m in a straight line from a point with a way off.

## The sheet of the 11 grounds with no way off (09:00 UTC): a question for GPT, nothing built on it

`docs/coordination/2026-12-23-looks/outside-11-grounds.jpg` on `proto/mode-rows-looks`. One row a ground: the plan (red: the watch says outside; green: in play;
white squares: start places; pink ring: where the pictures stand), from above, and from the player's eyes both ways. By eye only:

| Ground | Looks like |
|---|---|
| 1, 2 Canyon (36, 16, -114), (37, 16, 114) | past the edge: a shelf in the rock wall above the bases |
| 3 Iron Coast (187, 2, 87) | past the edge: a strip between the bank and the border forest |
| 11 The Spillway (137, 19, -93) | past the edge: a notch high in the rock wall |
| 4 Rail Stockyard (82, 0, 51) | part of the map: a hall round the station, with openings into it (its picture from above is blocked by the roof: see the plan) |
| 5 to 8 Step Temple (119, 33, -58), (126, 34, -48), (17, 28, -96), (17, 24, -90) | part of the map: the same terraces as the ones in play beside them |
| 9 Sunken Kingdom (83, 4, 62) | part of the map: a small painted room in the middle of play |
| 10 Sushi Belt Sumo (-31, 0, 3) | part of the map: one dish among the others |

Where it is part of the map the watch is wrong to send people back, and the ground wants a way off when that map is reworked.
