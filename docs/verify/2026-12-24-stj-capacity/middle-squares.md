# Squares about the map's middle (MIDDLE-SQUARES, 25 December 2026)

Trees and walls are drawn in batches, one batch for each square of ground, so that what lies behind you isn't drawn. The squares used to lie on a grid through
the world's 0. Nearly every map lies round that 0, so the grid cut it in four there, however wide the squares were: St. Jasper's is 400 × 300 m, its far trees lie
in squares of 512 m, and they were still drawn up to four times over.

Now the squares lie about the middle of the things themselves, as few as cover them (`packages/client/src/squares.ts`). A map off the world's 0, or without
bounds, gets the same. Nothing is left out and nothing looks different by design; only which copies share a draw changes. `?perfoff=middlesquares` puts the old grid back.

## The rule

| | Low | Medium and High |
|---|---|---|
| Trees, near levels of detail | about the middle; the third level in wide squares too | the old grid |
| Trees, the farthest level (flat stand-ins) | about the middle | about the middle |
| Walls, floors, roofs | about the middle | about the middle |

It goes by the quality setting, never by a map's name. Why High keeps the old grid near by: a wider square brings along trees that stand out of view. The flat
stand-ins cost next to nothing, but the third level still has over a hundred triangles a tree and is drawn again for the sun's shafts. With every level about the middle,
High saved about twice as many draws, but Backwoods got 14 % more triangles and took 5 to 6 % longer to draw in software. So High takes the smaller, clean half.

## Draws and triangles, map by map

Draws in one picture, old grid → middle; the mean over the map's places, then its dearest place. "Worst" is the single place that got dearer by most (a minus: every place got cheaper).

| Low | Mean | Dearest place | Worst | Triangles |
|---|---|---|---|---|
| St. Jasper's (47 places) | 222 → 189 | 398 → 349 | −5 | −0.9 % |
| Backwoods | 268 → 208 | 350 → 271 | −5 | +4.6 % |
| The Spillway | 126 → 92 | 169 → 127 | +1 | +5.8 % |
| Primeval Park | 282 → 234 | 369 → 309 | −2 | +1.0 % |
| Coldwater Gulch | 169 → 143 | 195 → 161 | +2 | none |
| Shingle Point | 155 → 149 | 268 → 252 | +7 | +0.4 % |

| High | Mean | Dearest place | Worst | Triangles |
|---|---|---|---|---|
| St. Jasper's (47 places) | 331 → 315 | 540 → 506 | +5 | +0.3 % |
| Backwoods | 440 → 420 | 591 → 560 | −4 | +0.7 % |
| The Spillway | 257 → 248 | 337 → 305 | +4 | +0.7 % |
| Primeval Park | 673 → 635 | 923 → 873 | +2 | +0.1 % |
| Coldwater Gulch | 249 → 244 | 353 → 347 | +8 | −0.2 % |
| Shingle Point | 235 → 230 | 366 → 360 | +2 | −0.6 % |

No dearest place rises on these six. These counts come from trial builds of the same two forms, before they were put on the drawing round.

## Backwoods in time

The map with the most trees, so the one that had to show it. The drawing round with this change, four loads each way in turns, the upper of the two middle loads; "page" is the page's own work with the
browser's draw calls empty, "drawn" is the picture really drawn, by software.

| Milliseconds a picture | High, old grid | High, middle | Low, old grid | Low, middle |
|---|---|---|---|---|
| North end, page | 16.0 | 14.8 | 10.0 | 8.0 |
| South end, page | 16.3 | 14.5 | 8.7 | 8.0 |
| Walk through the woods, page | 16.5 | 14.0 | 8.9 | 8.3 |
| Longest picture of the walk | 32.3 | 29.2 | 18.3 | 15.8 |
| North end, drawn | 2095 | 2161 | 316 | 322 |
| South end, drawn | 2382 | 2399 | 395 | 406 |
| Trees on the card, MB | 134 | 129 | 87 | 85 |

The page's side gets quicker. Drawing in software takes 1 to 3 % longer on High and 2 to 3 % on Low; the loads of the two overlap
everywhere, at the south end on High only just. Low's page times scatter widely from load to load, so take only their direction. All of it is this container's processor: **no phone and no graphics chip has run it.**

## St. Jasper's east rim at night

The five starts nearest the gate's limit of 650 draws (`pnpm perf:stjaspers`: High, 64 players). The drawing round b031d34057 with this change, one build and its
switches, two runs each way. Beside the squares stands the round's other saving there: the pool's mirror isn't drawn while walls hide all of the water (MIRROR-UNSEEN).

| Start | Neither | Squares alone | Mirror alone | Both |
|---|---|---|---|---|
| 2911 | 693, 686 | 657, 657 | 656, 645 | **627, 622** |
| 2912 | 684, 682 | 652, 645 | 649, 637 | **618, 616** |
| 2918 | 679, 675 | 646, 640 | 643, 632 | **614, 610** |
| 2934 | 637, 634 | 606, 601 | 642, 631 | **611, 606** |
| 2935 | 670 | 640 | 644, 623 | **597, 598** |

With both, all five lie under 650 by 23 to 53 draws; two runs of the same start differ by 5 at most (up to 21 with the mirror alone).

The mirror's word: it is 36 to 40 draws at 2911, 2912, 2918 and 2935, and with the fix it stops there after 37 or 38 pictures of standing still, in every run that noted it. None of these four
keeps the water in view. At 2934 it isn't drawn at all, fix or no fix.

**Counted again on the true round.** The build behind this table, and behind Backwoods' times above, had the round's page but the shared code of play-round-7 (with the joined
paths): a wrong link in my scratch copy, found on 26 December. On a build of exactly b031d34057 with this change, "both" gives 618 and 622 at 2911, 620 and 624 at 2912, 615 and 619 at 2918,
616 (one run) at 2934 and 612 (one run) at 2935; "neither" gives 696, 698 and 693 at the first three. So the finding stands, by 26 to 35 draws. Backwoods' times weren't taken again; both sides had the same mixture.

What this table is, and isn't:

- **It counts somebody who has stood there for 40 to 60 pictures.** Whoever has just appeared still pays for the mirror over the first 37 or so, well under a second on a
  quick machine. Counted after two to five pictures, with both changes, 2911 had 655 and 687 draws and 2912 had 656 and 695; the other three had 602 to 647.
- The gate itself, read and not tried, stands about that briefly too, so it may not see the mirror's saving.
- The player was made invulnerable (a dead player's picture is the killer's). A count is the mean of four or five pictures.
- 2935 was counted in runs of its own: counted last, the match had by then given the player a new life facing the other way. Its "neither" and "squares alone" are one run each.

## Every public map (26 December)

86 maps on Low and High, main 2e59452cc, one build with the switch off and on, about 15 to 65 places a map (28 of them on Low on drawing round 7, which draws the same). Left out of the numbers: what lies or moves there by chance (dropped
guns, pickups, marks of fights, moving trains). Four of the campaign's maps were left unopened.

**19 of the 86 are retired** (`packages/shared/src/map/retired.ts`: their files stay for tests, nobody is offered them). They are counted because the code is the same; a retired map's line is no finding. They carry a † below.

| | Draws | Triangles | By the phone's cost, mean a map |
|---|---|---|---|
| Low, all 86 | −13.6 % | +1.9 % | −0.59 ms |
| Low, the 67 not retired | −13.2 % | +1.7 % | −0.61 ms |
| High, all 86 | −4.0 % | +0.2 % | −0.30 ms |
| High, the 67 not retired | −3.9 % | +0.2 % | −0.31 ms |

The last column is worked out, not measured: 0.033 ms a draw and 1.22 ms a million triangles, the fit from the owner's phone on St. Jasper's.

- **Low: no map's dearest place rises.** Best: Jade Sanctum −42 %, Concrete Annex −37 %, Sandgate −34 %, Silo Complex −33 %, Cedar Lane† −32 %. Two gain nothing: Ironworks (+0.6 draws) and Reactor† (+0.3).
- **High: the dearest place rises on five maps, one of them retired, by 1 to 4 draws:** Dockside Depot 163 → 167, Dustwater 161 → 164, Frost Basin 164 → 166, Reactor† 188 → 189, Fort Meadow 254 → 255. Only square edges falling differently. Best: Saltmarsh Harbor −19 %.
- **More than 5 % more triangles:** 17 maps on Low, 13 of them not retired; two on High, one of them retired. Each has a line here; by the phone's cost every one of them still gets cheaper.

| Map | Triangles | Which | Place with the largest rise | Draws, mean | ms by the phone |
|---|---|---|---|---|---|
| backwoods (low) | 322k → 344k (+7.0 %) | plants, level 3 +4 %, plants, level 2 +2 % | start 3, 357k → 428k | 246 → 187 | −1.95 |
| cedar_lane† (low) | 239k → 252k (+5.4 %) | plants, level 2 +3 %, plants, level 3 +2 % | into the sun 3, 238k → 272k | 151 → 102 | −1.61 |
| concrete_annex (low) | 109k → 119k (+9.3 %) | joined furniture +4 %, plants, level 3 +3 % | start 5, 111k → 133k | 71 → 45 | −0.88 |
| fort_meadow (low) | 79k → 90k (+13.9 %) | plants, level 2 +8 %, plants, level 3 +6 % | eye, far spawn, 76k → 97k | 94 → 69 | −0.80 |
| jade_sanctum (low) | 170k → 180k (+5.8 %) | plants, level 2 +3 %, plants, level 3 +2 % | start 12, 158k → 182k | 91 → 53 | −1.27 |
| market_town (low) | 208k → 221k (+5.8 %) | plants, level 3 +3 %, plants, level 2 +2 % | start 9, 174k → 204k | 127 → 90 | −1.21 |
| phase0_arena† (low) | 46k → 53k (+15.1 %) | plants, level 2 +11 %, plants, level 3 +3 % | start 7, 41k → 61k | 41 → 28 | −0.41 |
| practice_range (low) | 69k → 77k (+11.0 %) | plants, level 3 +10 %, other +1 % | start 1, 66k → 78k | 109 → 91 | −0.59 |
| pump_tower (low) | 99k → 108k (+8.9 %) | plants, level 2 +4 %, plants, level 3 +4 % | into the sun 2, 86k → 103k | 78 → 61 | −0.57 |
| qasr_medina (low) | 136k → 150k (+10.2 %) | walls and floors +6 %, plants, level 3 +3 % | start 9, 78k → 124k | 79 → 59 | −0.64 |
| ravenscroft_hall (low) | 108k → 121k (+12.0 %) | plants, level 3 +7 %, plants, level 2 +3 % | start 12, 66k → 95k | 165 → 125 | −1.32 |
| sandsweep† (low) | 117k → 127k (+8.3 %) | plants, level 3 +9 %, plants, level 1 +1 % | into the sun 3, 107k → 125k | 72 → 53 | −0.60 |
| silo_complex (low) | 65k → 71k (+9.1 %) | plants, level 2 +5 %, plants, level 3 +4 % | start 2, 59k → 74k | 67 → 45 | −0.72 |
| the_spillway (low) | 207k → 221k (+7.0 %) | plants, level 1 +6 %, plants, level 3 +1 % | into the sun 2, 129k → 188k | 116 → 83 | −1.08 |
| training_range (low) | 74k → 80k (+8.1 %) | plants, level 3 +8 %, walls and floors +1 % | at the water 1, 69k → 85k | 223 → 201 | −0.73 |
| verdant_ziggurat† (low) | 322k → 339k (+5.1 %) | plants, level 3 +3 %, plants, level 2 +2 % | into the sun 2, 276k → 318k | 196 → 135 | −2.02 |
| vinefall_sanctum (low) | 261k → 275k (+5.4 %) | plants, level 3 +2 %, plants, level 2 +2 % | into the sun 2, 229k → 281k | 202 → 149 | −1.76 |
| obsidian_orb† (high) | 87k → 94k (+7.7 %) | walls and floors +10 % | start 3, 74k → 98k | 109 → 99 | −0.31 |
| qasr_medina (high) | 249k → 263k (+5.6 %) | walls and floors +6 %, plants, level 4 +0 % | into the sun 3, 206k → 254k | 112 → 107 | −0.17 |

"Which" is the share of the map's triangles by kind; level 1 is the nearest look of a plant, level 4 the flat stand-in.

**The Spillway and Backwoods on Low: keep the new squares for the third level too.** Backwoods saves 59 draws a picture for 22,000 triangles, The Spillway 33 for 14,000 (and there the third level is only 1 of the 7 %): about 1.9 and 1.1 ms a picture by the phone's cost. Of all their places one is
dearer, The Spillway's first bed, by 0.1 ms. The old grid there would cost more than it saves, unless a phone turns out to be much weaker at triangles than the owner's.

`middle-maps.py` makes these numbers from the raw counts of `squares.mjs`.

## Looked at: shadows, two and four views, a lost context (26 December)

Main 5431830532 against itself with `?perfoff=middlesquares`. Eleven places on four maps (St. Jasper's, Backwoods, The Spillway, Vinefall Sanctum), near and from above, Low and High, High with its shadows. The old grid was taken twice, so the
second run shows what differs by itself. Every pair was looked at. Drawn in software here, no phone or graphics chip.

![Old grid, squares, squares after a lost context, and the difference](middle-squares.jpg)

- **Low: the same picture.** At most 0.04 % of the pixels differ, on moving water and small things that move; old against old 0.14 %.
- **High: the same but for grass in the wind and the edge of moving water.** Up to 3.9 % of the pixels, old against old up to 4.7 %. At The Spillway's water the squares differ by 2.3 % and old against old by 0.4 %: all of it is grass, caught at another moment of the wind. No tree, wall or shadow is missing or moved.
- **Two and four views: the same.** Both of the script's scenes on St. Jasper's (four views on Low, two and four on High) and Backwoods (two and four on Low, two on High). What differs is a weapon's sway, floating pickups, leaves and grass, and on Backwoods on High the smoke of a fire. Backwoods in four views on Low
  was taken again on the old grid: 0.6 % differ, with the squares 0.7 %. The other scenes have no such second run.
- **A lost graphics context: it comes back, with the squares as without.** 24 losses of 24, the picture after about 2 s; the characters later (up to 15 s on Low and 75 s on High, on this slow machine). Draws afterwards are within 2 % of before on Low, but for Backwoods (from above 14 to 15 more); on High within 4 %, but for St. Jasper's gym walk, 43 to 44 fewer. Both grids alike in each case, and why wasn't looked into.

| Draws, all views together | Old grid | Squares |
|---|---|---|
| Backwoods, Low, two views | 706 and 934 | 537 and 702 |
| Backwoods, Low, four views | 1650 and 1647 | 1217 and 1214 |
| St. Jasper's, Low, four views | 1439 and 1424 | 1233 and 1218 |
| Backwoods, High, two views | 1487 and 1687 | 1383 and 1576 |
| St. Jasper's, High, two views | 1333 and 1723 | 1270 and 1513 |
| St. Jasper's, High, four views | 3158 and 3147 | 3037 and 3088 |

One run each. On High the first view also carries the shadows' redraws, which fall differently from run to run: the 210 at St. Jasper's in two views aren't all the squares'.

**Two flaws after a lost context on High that are not the squares':** the lower part of the lamp post on St. Jasper's brick walk comes back nearly black, on both grids; Vinefall's floors, from above, come back brighter in both runs of the old grid and not in the one with the squares. The causes aren't known.

Paths and roads still lie on the old grid.
