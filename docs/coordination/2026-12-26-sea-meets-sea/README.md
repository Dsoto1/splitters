# SEA-MEETS-SEA and FOREST-OVER-WATER

## Built, 28 December: two branches, to land together after TREE-LIGHT

![Six places, before and after both](owner-both.jpg)

High, player's eye height but for the last pair. `wip/sea-meets-sea` ca13b1d67 (one commit) and `wip/forest-over-water` 41180c634 (three), both on f41520b7f; they merge with each other without a conflict. `perfSwitches.ts` probably conflicts a little with TREE-LIGHT.

- **The sea (Medium and High; Low as it was):** as in the trial below: it reflects the sky and is cut round the map's own water.
- **The forest (every setting):** beside open water a border forest stands on land that slopes down to the sea, following the map's ground where that runs on (Shingle Point, Iron Coast). The far scenery trees leave out places in a shore's sea (Norman Shores).
- **Norman Shores' pale sheet** no longer jumps out now that no trees stand in it: it meets the hills in one line. No fade, as the lead said.

**What flashes at Norman Shores** when one turns round once a second, High, in the water (2 changes of light a second before, 4 now, 6 allowed): the first two are the sun's bright side of the water passing, as before. The two new ones are at the horizon, where bright water (mean light 0.22 to 0.25 towards the sun, 0.05 to 0.10 away from it) now stands where dark trees and ground were (0.03 to 0.10).

**Flow `flashing`, both branches together: 16 of 16 pass.** Forest 119 tests and sea 59 pass, types clean. No check run, no prepush.

**WebGPU on Iron Coast:** started with `?renderer=webgpu`, software drawing, new beside old (`?perfoff=seasky`).
- **Medium draws.** The sea outside reflects the sky there too: its new shader compiles and shows on WebGPU, no error. Between its two parts lies a dark band, new to the eye: the hole where the map's own water belongs. That water isn't drawn on WebGPU here, before or after: it is still written in GLSL, the engine asks cdn.babylonjs.com for the translator, this machine's network refuses that, and the water never becomes ready (WEBGPU-GLSLANG on the bug list). Before, the old sea 2 cm beneath filled the hole in the same dark colour. Not seen: WebGPU with the translator there.
- **Low** draws; the reflection is off there, as on WebGL.
- **High draws nothing but the sky's colour, before and after alike**, so nothing of this change can be seen there. Chrome's message: `Total fragment input variables count (17 = 16 (user-defined) + 1 (front_facing)) exceeds the maximum (16)`. Materials with 17 on this map: `kit_wood`, `kit_concrete`, `kit_painted_wood`, `burlap_fabric`, `rustDeep_metal`, `env_env.leaf_fade`, `env_env.rock_fade` among others. With all those with 16 or more hidden the picture stayed blank, so there is a second cause, not looked for.
- WebGPU is a trial only; everybody plays on WebGL.

**Seen and left alone:** two pale rocks at the foot of Norman Shores' south-east headland (the border's rocks in the sun's haze; on main too); Iron Coast's 13 coast shrubs stand up to 0.73 m over the ground (`border_coast`, on main too).

---

## The trial (26 and 27 December)

## Measured whole, 27 December evening (trial `proto/sea-meets-sea` 85c7b20aa, switch `?perfoff=seasky`)

![Six places, old left, new right](sheet.jpg)

All pictures: [High, four maps](high.jpg), [Medium, four maps](medium.jpg), [Norman Shores under a clear sky](norman-clear-sky.jpg). Low sun: Iron Coast, Norman Shores; overcast: Saltmarsh Harbor, Shingle Point. All looked at.

**Better, on Medium and High, on all four maps:** the dark or turquoise band outside, High's white strips and the turquoise wedges at Saltmarsh Harbor are gone. The far end meets the sky without a pale band or a hard line.

**Not right:**
- **Norman Shores: the outside sea does not reflect the hills or the far trees,** only the sky. At eye level it is a pale sheet in front of a dark tree line (High "water" and "along" most; a clear sky does the same, darker). The far trees standing in the water are on main too, but show more on the lighter sea. That is what the lead asked to be right, and it is not.
- A faint straight edge stays where the two waters meet: Iron Coast and Shingle Point from above, Shingle Point and Norman Shores from the water.

**Cost** (software drawing, frozen frames, the reflection on and off in turn in one page, medians in ms; the cut of the sea is in both, so it is not in these numbers):

| | headland | water | high | along |
|---|---|---|---|---|
| Iron Coast Medium | 574 → 572 | 233 → 249 | 353 → 368 | 296 → 300 |
| Norman Shores Medium | 396 → 406 | 413 → 412 | 481 → 502 | 1018 → 1009 |
| Iron Coast High | 1512 → 1526 | 1384 → 1391 | 1484 → 1508 | 1457 → 1453 |
| Norman Shores High | 1581 → 1575 | 1603 → 1609 | 1680 → 1692 | 2044 → 2062 |
| Iron Coast High, two seats | 646 → 658 | 652 → 640 | 652 → 662 | 4521 → 4501 |

Medium: up to 7 % where the sea fills 40 % of the picture, otherwise within about 4 %. High: within 2 % either way, two seats too. The change touches 4 to 50 % of the picture.

**Turning quickly** (30 pictures a second, 1.5 s, once round a second, or to and fro through 180° at 1.5 a second; the flicker measure: changes of light a second over a quarter of the screen / within a 10° field; **a flash is two changes, and the flicker check allows 6, three flashes**. Until 22:55 UTC on 27 December this page and my message called the changes flashes: twice too many):

| | round, old → new | to and fro, old → new |
|---|---|---|
| Iron Coast Medium, water | 7/19 → 3/7 | 6/20 → 2/14 |
| Iron Coast High, water | 15/19 → 3/7 | 19/23 → 3/10 |
| Norman Shores Medium, water | 2/7 → 2/7 | 0/15 → 0/13 |
| Norman Shores High, water | 2/8 → **4/8** | 0/12 → 0/11 |
| both maps, headland | the same | the same, field 11 → 10 once |

Calmer or equal but for one: Norman Shores High, once round a second, 2 → 4 changes, one flash → two, under the limit. Iron Coast's water on High was over it before (15 and 19 changes), and is not now (3 and 3). The picture is 2 to 10 % brighter on average (19 to 21 % at Iron Coast Medium's water). The measure takes the game's own picture; Reduce flashing was not set, and the sea does nothing different with it.

**Low: equal to the pixel.** 16 of 16 pictures ([four maps, four views](low.jpg)) have the same bytes old and new, with the waves and ripples held still and pickups and people hidden in both. (Left running, the map's own ripples differ between two loads of the page; a first round held only the shader's waves and showed exactly that.) On Low the hills and the far shore show no reflection, as on main.

**Not run:** WebGPU, the regular flicker flows, any check run. 59 tests pass, types clean (on 85c7b20aa).

## Earlier on 27 December (same trial, before the pictures were whole)

![Norman Shores, main and trial, Medium and High](norman-shores-2.jpg)

Newer than the text below. The outside sea has the colour of the map's own water it meets (its tint; MapMaker draws it anew when that changes), no shallows where that water is already deep, that water's haze close by and the engine's from 150 to 500 m, and waves that lean 0.1 to the eye (0.22 before).

- **Better on every view of Norman Shores:** the seam is faint, High's strip of foam is gone, the sun's glitter stays.
- **Not right yet:** the outside sea reflects only the sky, not the far trees or hills. At eye level it is a pale sheet before the dark tree line (High "water" and "along" most). A larger lean darkens it but brings the seam back; reflecting the shore would need more than this shader has.
- **Trees standing in the water** (seen from above) are as on main, but plainer to see on the lighter water: FOREST-OVER-WATER.
- **Not done:** the other three maps' pictures of this version looked at only on Medium at neighbouring leans; High and clear sky taken in part; Low equality, cost, two seats, turning and WebGPU not run. No shipped map has a sea outside without water of its own near it: only four maps have a sea side.


Branch `proto/sea-meets-sea` 36d0d48ac (on main 7ae144523), switch `?perfoff=seasky`. Not ready for the owner: right on Iron Coast, **wrong on Norman Shores**.

**What it does (Medium and High):** the sea outside reflects the same sky as the map's own water, takes that water's colour, light and tone curve near the eye (200 m, passing into the engine's by 900 m), and is cut round the map's water.

**Found on the way, an older fault:** the sea outside lay 2 cm under the map's own water. On High that water took it for a shore and foamed all over; from above the two showed through each other in patches. Seen by hiding one thing at a time; the cut cures it on Iron Coast.

**Iron Coast (`iron-coast.jpg`):** the dark band is gone, the two meet almost without an edge, and the far end meets the sky softly.

**Norman Shores (`norman-shores.jpg`):** hills and trees stand behind its sea, and the reflection knows only the sky: a white sheet in front of dark trees, worse than today. The seam also stays, now the other way round. To solve before anything else: the reflection must know what stands behind the sea, or stay off where land does.

**Measured so far:** frozen frames, software drawing, one run a side with other work beside them, so rough: Iron Coast Medium 259–550 ms old, 290–646 new; High 1354–1564 old, 1268–1416 new. Three new tests for the cut and 39 border tests pass, types clean.

**Missing:** Saltmarsh Harbor and Shingle Point; Low equal to the pixel (the water moves between two runs, so the two differ by a little; the code leaves Low alone, one test says so for the cut); the cost measured in pairs, and with two seats on High; the flicker measure when turning; WebGPU. Only four shipped maps have a border sea, so the "two other maps" would be Iron Tide and Ironhold Prison: their sea is the backdrop's own and untouched. Scripts for cost and turning are written, not run.

## FOREST-OVER-WATER (waits): cause and smallest case

Where a map's surroundings are water, the land outside is one flat sheet at sea level (`backdrop.ts` `buildGround`), while the forest side plants its trees at the height of the map's edge. Smallest case: a flat map 6 m up with a forest to the north. Grass outside: 0 of 433 trees more than 1 m in the air. Water outside: 433 of 433. Iron Coast 785 of 785, 20 m; Shingle Point 475 of 475, 23 m (medians). The cure's size, not built: a sheet of land under such a side in `borderVisuals.ts`, some 40 lines, one mesh.

**Norman Shores is a second cause (read in the code, 27 December, not tried):** its land outside is grass, and its trees in the water are the far "forest" scenery: `backdrop.ts` `trees` plants 1,800 of them in a ring all round the map, all at one height (half a metre under the floor), whatever lies there, so over the south side's sea too. The likely cure, not built: leave out those whose ground lies under a shore's sea, as `forest` in `borderVisuals.ts` does already (`wet`); a few lines, fewer trees drawn, nothing changes on maps without a sea side. The hills behind stay, so whether the sheet before them then looks right needs a picture.

## Both on one branch: `wip/shore-round` ea84f7b70 (28 December)

The sea ca13b1d67, the forest 41180c634 and main c9fde31ca with TREE-LIGHT. One conflict, in `perfSwitches.ts`: both sides had added a line and a name; both are kept. The 52 test files that name what the round touches: 616 of 616 pass; types clean; flow `flashing` on its page 16 of 16. No new pictures: the owner's sheet was made before TREE-LIGHT was in, so trees and grass on Low are lighter now than on it.

With main 2e6b0943f (next13 and the drawing round) merged in, ea84f7b70: 585 of 585 tests in the 50 files that name what the round touches, types clean. `flashing` passed on 1642565d6, the commit before the drawing round came in.

**Form: High the approved one, Medium form A below, Low's sea as on main.** Every view here is from inside the map's line.

![Iron Coast on High and Norman Shores on Medium, today and the round](round-sheet.jpg)

(Pictures from 1642565d6; "today" is main d9d3b17a5. Under each: x, z.)

### Medium: form A, scaled back

![Today, A and B, from places a player can reach](medium-inside.jpg)

Left: Iron Coast, x -100, z -157, looking east along the map's line. Right: x 180, z -157, looking out from the shore's corner. The map ends at z -160, at an invisible wall. (An earlier sheet and table here were from z -190, 30 m outside the map where no player gets: withdrawn.)

- **A** (1aae05a87, on the branch): on Medium the outer sea lies where main has it and only takes the matching colour. In some directions a line shows where the waves stop.
- **B** (419c17531, the form first approved): the outer sea is sunk beneath the map's water, waves to its edge.

Main hides part of the map's own water by mistake: its sea lies 2 cm below, and a rounding error over triangles kilometres long puts it on top in some directions. With the same sea cut into 10 m tiles main draws the waves to the edge too. On a graphics card without that error A looks like B and costs what main costs there, plus the reflection.

Median ms a picture, software drawing at 800 x 450, one view. **All three forms in one page, switched in turn, 9 rounds:** two loads of the same page differ by up to 10 % here, so loads can't be compared for this. In brackets the median of the rounds' differences from main.

| Iron Coast | main | A | B |
|---|---|---|---|
| at the line, looking out aslant | 157 | 158 (+0.4 %) | 167 (+7.3 %) |
| straight out | 145 | 150 (+2.9 %) | 156 (+6.8 %) |
| towards the south-west | 178 | 179 (+0.9 %) | 183 (+3.2 %) |
| the shore's corner | 109 | 113 (+3.6 %) | 126 (+14.2 %) |
| along the line | 278 | 278 (-0.8 %) | 289 (+3.1 %) |

Norman Shores, the same five views at its line: A -0.4 to +1.1 %, B -0.7 to +2.2 %. Draws equal within 1 on both maps.

Shingle Point: A +0.4 to +1.7 %, B +2.2 to +11.3 %. Saltmarsh Harbor: A -0.1 to +2.1 %, B +1.4 to +2.9 %.

### High, and two and four views

All in one page, as above. What the branch draws, against main's sea:

| | the median differences, view by view | draws |
|---|---|---|
| High, Iron Coast (approved form) | +0.8 to +1.6 % | the same, one view +1 |
| High, Iron Coast, on the merged ea84f7b70 | +0.2 to +1.7 % | the same |
| Medium, Iron Coast, on the merged ea84f7b70 (four of the five views) | +0.6 to +2.0 % | the same |
| High, Norman Shores | -0.4 to +1.0 % | within 2 |
| High, Iron Coast, two views | +0.7 to +2.1 % | the same, one view -2 |
| High, Iron Coast, four views | +0.7 to +3.8 % | the same |
| Medium, Iron Coast, two views | -0.1 to +3.8 % | the same, one view -1 |
| Medium, Iron Coast, four views | -0.1 to +0.6 % | the same |

High needs the cut round the map's water: without it that water is a white sheet of foam. It costs no more than leaving the sea flat there.

### Moving along the shore

One metre a picture, 60 pictures, page against page (so good to about 10 %): no run on Medium in Iron Coast had more than one picture over 1.5 times its middle, on main or on the branch. Norman Shores is uneven on both: on High 13 such pictures of 60 on main, 13 and 15 on the branch; on Medium with two views none on main, 4 and 3 on the branch, whose middle was lower there (546 and 553 ms against 612 and 622) with the slowest 5 % alike (819 and 820 against 840 and 850).

### Low

The sea's shape, colours and material are the same numbers as on main on all four maps. Iron Coast's pictures are equal; elsewhere they differ by the trees that are gone and by the waves of the map's own water caught at another moment.

### Not measured

A real graphics card. And the forest's change by itself within one page: page against page, Norman Shores was level or quicker with the trees gone.
