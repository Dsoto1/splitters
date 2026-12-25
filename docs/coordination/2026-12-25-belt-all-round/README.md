# Past the border: every side has its share, and forests stand on the ground (BELT-ALL-ROUND, FOREST-FEET)

Core-feel session, 25 Dec 2026. `wip/belt-all-round` 11bb40aca, two commits; joined in drawing round 4 (`wip/draw-round-4` 5bcc5b037), on main since 13:06 UTC 12-25 (692049b8a). **Before** is main c986655dc, **after** is the joined round, for the woods with the two commits on it that take the dark band out (`wip/belt-band` ceb769dc7, [a page of its own](../2026-12-25-forest-band/README.md)); the pages are built from the same files. (The round's other change to these woods is the mixed forest: how the border's trees cast their shadows on High. On Low the two pages differ by these two commits alone.)

> **12:52 UTC: these pictures and the table of draws are being taken again.** My script moved the camera, not the player, and the border's trees choose their model by the player's own place (props too). So all views show the forest with its far stand-ins, also those marked "near". Before and after are still taken the same way, but a player standing there sees nearer models. Apex Ring on Low and St. Jasper's on High are done with the player at the camera, and right; the others follow. The two market stalls on Apex Ring are the same on both pages (stripes and legs, from three places of the player).

**In two sentences:** on large maps one side of the border stayed bare, because the houses, rocks, trees and props past it were handed out going round from one corner until the number ran out; now the same number goes all the way round. And a forest border now stands on the hills outside instead of at the height of the map's edge, where some of its trees hung in the air and many more were buried.

![St. Jasper's west side from the campus, High, before and after](pair.jpg)

*St. Jasper's, looking west from the campus, High.*

## BELT-ALL-ROUND: things past the border, side by side

Counted on the 72 shipped maps with land outside. Nine change, none has more things than before, and the far scenery stands where it stood on all 72.

| map | north, east, south, west before | after |
|---|---|---|
| St. Jasper's | 308, 398, 456, **8** | 336, 272, 310, 252 |
| Flavius Rule | 141, 143, 120, **1** | 106, 108, 90, 100 |
| Sunstone Crag | 89, 108, 107, **11** | 68, 82, 81, 82 |
| Sandsweep Circuit | 161, 171, 179, **29** | 123, 129, 137, 150 |
| Sandgate | 116, 70, 97, **32** | 98, 58, 82, 76 |
| Eagle Spires | 186, 201, 203, **40** | 145, 159, 159, 167 |
| Practice Range | 182, 202, 188, 148 | 172, 192, 179, 177 |
| Serpent Gorge | 298, 304, 290, 278 | 289, 295, 282, 304 |
| the test map | **0**, 418, 302, **0** | 116, 237, 136, 231 |

**St. Jasper's, High**

![St. Jasper's, High, before and after](st_johns-high.jpg)

**St. Jasper's, Low**

![St. Jasper's, Low, before and after](st_johns-low.jpg)

**Flavius Rule, High**

![Flavius Rule, High, before and after](sandfall_colosseum-high.jpg)

**Flavius Rule, Low**

![Flavius Rule, Low, before and after](sandfall_colosseum-low.jpg)

## FOREST-FEET: a forest border on the land outside

| map | more than 1 m in the air, before | after | more than 2 m deep, before | after |
|---|---|---|---|---|
| Apex Ring | 89 | 0 | 459 | 0 |
| Backwoods | 61 | 0 | 995 | 0 |
| Norman Shores | 25 | 0 | 831 | 0 |
| Cedar Lane | 0 | 0 | 935 | 0 |
| Fernwood Moon | 0 | 0 | 1,289 | 0 |
| Market Town | 0 | 0 | 1,181 | 0 |
| Verdant Ziggurat | 0 | 0 | 983 | 0 |

The dark band that stood among the trees is gone ([why](../2026-12-25-forest-band/README.md)). Beside a shore nothing stands in the water (Norman Shores has 27 things fewer). Over the map's own ground everything is as it was, to the digit.

**Norman Shores, High**

![Norman Shores, High, before and after](norman_shores-high.jpg)

**Norman Shores, Low**

![Norman Shores, Low, before and after](norman_shores-low.jpg)

**Apex Ring, Low**

![Apex Ring, Low, before and after](apex_ring-low.jpg)

**Backwoods, High**

![Backwoods, High, before and after](backwoods-high.jpg)

**Backwoods, Low**

![Backwoods, Low, before and after](backwoods-low.jpg)

## What it costs

Counted while the pictures were taken: every draw of one frame (shadows, depth and the scene), the same places on both pages. The belt has no more things than before; what costs is that a side that was bare has something to draw at last.

**On High one frame doesn't say all.** The round's mixed forest ([measured by the performance session](../../perf/2026-12-22-forest-shadows/README.md)) keeps the shadows of the border's trees and draws them again only now and then. So Backwoods has 105 to 110 draws fewer in every view. Norman Shores' west side from inside has 201 more (475 against 274, with as many things in view as before): probably a frame in which a kept shadow was being drawn again. That is a guess until it is counted over 250 frames, on both pages; the number comes here.

The camera alone moves, not the player, and the game draws the player's start by lot. Trees choose their size by the camera, props by the player: so the stalls on Apex Ring are plain in one picture and striped in the other, other fighters stand on Backwoods' lawn, and a few draws more or less are the lot's, not the change's.

| map | graphics | draws old, all views | new | most added in one view | triangles old | new |
|---|---|---|---|---|---|---|
| apex_ring | low | 426 | 420 | -1 (south, near) | 1,448,439 | 1,394,807 |
| backwoods | high | 1581 | 1151 | -105 (south, near) | 6,306,177 | 3,931,623 |
| backwoods | low | 681 | 699 | +12 (north, high) | 1,385,441 | 1,395,538 |
| norman_shores | high | 1387 | 1487 | +201 (west, near) | 7,303,845 | 6,779,788 |
| norman_shores | low | 495 | 484 | -1 (west, high) | 1,468,102 | 1,468,747 |
| sandfall_colosseum | high | 116 | 135 | +11 (west, near) | 2,062,289 | 2,082,871 |
| sandfall_colosseum | low | 55 | 73 | +10 (west, near) | 1,859,634 | 1,881,642 |
| st_johns | high | 356 | 464 | +105 (west, near) | 1,706,688 | 1,829,074 |
| st_johns | low | 235 | 276 | +36 (west, near) | 1,030,968 | 1,058,286 |
| **all** | low | 1892 | 1952 (+3.2 %) | | 7,192,584 | 7,199,020 (+0.1 %) |
| **all** | high | 3440 | 3237 (-5.9 %) | | 17,378,999 | 14,623,356 (-15.9 %) |

## Tests

`beltGround.test.ts` (without the first commit it fails: 492, 4, 174 and 500 things a side on a map 400 m across) and `borderForest.test.ts` (without the land two of its four cases fail, without the shore's rule a third).
