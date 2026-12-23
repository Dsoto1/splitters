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
