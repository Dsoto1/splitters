# Past the border: every side has its share, and forests stand on the ground (BELT-ALL-ROUND, FOREST-FEET)

Core-feel session, 25 Dec 2026. `wip/belt-all-round` 11bb40aca, two commits; joined in drawing round 4 (`wip/draw-round-4` 5bcc5b037), on main since 13:06 UTC 12-25 (692049b8a). **Before** is main c986655dc, **after** is the joined round, for the woods with the two commits on it that take the dark band out (`wip/belt-band` ceb769dc7, [a page of its own](../2026-12-25-forest-band/README.md)); the pages are built from the same files. (The round's other change to these woods is the mixed forest: how the border's trees cast their shadows on High. On Low the two pages differ by these two commits alone.)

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

**Apex Ring, Low**

![Apex Ring, Low, before and after](apex_ring-low.jpg)

**Backwoods, High**

![Backwoods, High, before and after](backwoods-high.jpg)

## What it costs

The last table is one frame a view, counted while the pictures were taken. A single frame may hold a one-off redraw of kept shadows, so the views below were counted again over 260 frames each, with every pass of a frame in it (shadows, depth, mirror, scene).

**What is compared:** "before" is main from before drawing round 4, "after" is `wip/belt-band` ceb769dc7, which holds that whole round. So a difference is the round's, not the border's alone. Norman Shores draws less than before, by 117 a frame at W near. The round also brought the forest's shadows into the kept ones, which fits; I have not taken it apart. The dearest view is St. Jasper's west side from inside, 105 draws more on High: there 8 things stood before and 252 stand now.

| view | before: median (most) | after: median (most) | difference |
|---|---|---|---|
| Norman Shores, High, W from inside | 303 (486) | 186 (512) | -117 |
| Norman Shores, High, W from above | 422 (803) | 409 (978) | -13 |
| Norman Shores, High, E from inside | 364 (525) | 298 (530) | -66 |
| Norman Shores, High, E from above | 457 (666) | 443 (782) | -14 |
| Apex Ring, Low, S from inside | 101 (102) | 100 (100) | -1 |
| Apex Ring, Low, S from above | 116 (117) | 115 (116) | -1 |
| Apex Ring, Low, W from inside | 108 (120) | 107 (107) | -1 |
| Apex Ring, Low, W from above | 115 (116) | 114 (114) | -1 |
| St. Jasper's, High, W from inside | 85 (266) | 190 (371) | +105 |
| St. Jasper's, High, W from above | 234 (546) | 237 (548) | +3 |
| Flavius Rule, High, W from inside | 51 (190) | 62 (201) | +11 |
| Flavius Rule, High, W from above | 68 (79) | 81 (261) | +13 |

Backwoods was not counted this way.

**A correction to this page's first version (12:28 UTC).** My script had moved the camera and left the player at their start. The border's trees choose their model by the player's own place, props too, so every view showed the forest as it looks from that start: far stand-ins even where it said "from inside". And because the trees changed their models in frames drawn by hand, shadows that are kept were drawn anew: that is where Norman Shores' 475 against 274 draws came from. With the player there the same view (W, from inside) has 186 against 303, over 260 frames. All pictures and numbers here are taken again. Low was not taken again for Backwoods, Norman Shores and Flavius Rule; their old Low sheets are gone from this page. What they were to show holds: no bare side, no tree in the air or in the ground, no dark band.

In 260 frames each view had at most 5 with kept shadows drawn anew; those are the peaks in the column "most".

The two market stalls on Apex Ring are the same on both pages, stripes and legs, from three places of the player: in the first pictures one was seen from near and one from afar.

| map | graphics | draws old, all views | new | most added in one view | triangles old | new |
|---|---|---|---|---|---|---|
| apex_ring | low | 428 | 425 | +0 (west, high) | 1,436,227 | 1,425,567 |
| backwoods | high | 1647 | 1220 | -104 (north, high) | 6,859,093 | 4,499,893 |
| norman_shores | high | 1915 | 1338 | -15 (west, high) | 8,735,609 | 6,582,619 |
| sandfall_colosseum | high | 118 | 137 | +11 (west, near) | 2,150,983 | 2,171,565 |
| st_johns | high | 327 | 435 | +105 (west, near) | 1,686,376 | 1,808,762 |
| st_johns | low | 241 | 282 | +36 (west, near) | 1,039,441 | 1,066,759 |
| **all** | low | 669 | 707 (+5.7 %) | | 2,475,668 | 2,492,326 (+0.7 %) |
| **all** | high | 4007 | 3130 (-21.9 %) | | 19,432,061 | 15,062,839 (-22.5 %) |

## Tests

`beltGround.test.ts` (without the first commit it fails: 492, 4, 174 and 500 things a side on a map 400 m across) and `borderForest.test.ts` (without the land two of its four cases fail, without the shore's rule a third).
