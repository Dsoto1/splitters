# SEA-MEETS-SEA: the trial as it stands (26 December, paused until the lead writes)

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
