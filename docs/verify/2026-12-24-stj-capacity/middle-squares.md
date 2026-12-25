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

No map's dearest place rises. These counts come from trial builds of the same two forms, before they were put on the drawing round.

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

Being counted again (the pool's mirror needs a player who has stood there for a while); the table comes here.

## Not looked at yet

Every public map (six so far), pictures side by side with shadows, two and four views, and a lost graphics context. Paths and roads still lie on the old grid.
