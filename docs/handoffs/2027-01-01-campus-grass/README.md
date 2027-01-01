# The campus lawns: fuller grass, and no line at the edge

1 January 2027. `grass-size.patch` goes on top of `wip/grass-past-edge` 71f46c200e (perf's edge, kept as it was). It changes two sizes in `packages/client/src/groundGrass.ts`, adds one test and one CHANGELOG line. Nothing on the map, no new plants. Pictures and times are from this container: **software drawing**.

![Size](sheet-size.jpg)
![Edge](sheet-edge.jpg)

## Recommended
| | Original | Today | **Recommended** |
|---|---|---|---|
| Carpet tufts, width x height | 1 x 1 | 0.7 x 0.6 | **0.9 x 0.87** |
| Taller tufts | 1 x 1 | 0.85 x 0.95 | **0.95 x 1** |
| Part of the picture the tufts cover, original = 100 (five views; High by day, High at dusk, Medium by day) | 100 | 42 to 52 | **78 to 86** |

The suspicion was right: as many plants (36,254), each smaller, covered about half. The step between (0.8 x 0.75, 0.9 x 0.97) gives 60 to 70 and still looks thin. The ground picture at 2.2 m, looked at without tufts beside 3 m, is finer and a little smoother close up; it isn't what makes the lawn look bare, so it stays.

## The edge
Perf's rule holds. Of the plants near the edge 1,370 now stand past it, mirrored, in step with the lawn at the seam.

| Metres from the edge (2 m bands) | 12-10 in | 10-8 in | 8-6 in | 6-4 in | 4-2 in | 2-0 in | 0-2 out | 2-4 | 4-6 | 6-8 | 8-10 | 10-12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Plants before | 1198 | 1074 | 1021 | 1045 | 1114 | 1251 | 0 | 0 | 0 | 0 | 0 | 0 |
| Plants after | 1192 | 1026 | 876 | 785 | 732 | 722 | 529 | 382 | 260 | 145 | 48 | 6 |

- **Price:** the last 8 m inside hold 14 to 42 % fewer plants, which follows from a fixed count. With the larger tufts they still cover about as much as today or more.
- Looked at on High by day: south side, west side, one corner, two road ends, from 14 m up, and six steps along the edge. By night and at dusk: along the south edge and the green, by night also from above. No second line, no floating tuft; nothing came or went between the six steps.
- All 1,370 were probed from above for what stands there: all on the ground as it is drawn, none on paving; 15 lie under a boulder, where the stone hides them. (The probe does find trees, rocks and walls farther out.)

## Time
Milliseconds a frame, medians of five rounds, the same page; "again" is today's state a second time.

| View, preset, players | Today | Again | Edge only | **Recommended** | Draws, today / recommended |
|---|---|---|---|---|---|
| Green, Medium, 1 | 981 | 1042 | 1042 | **990** | 162 / 162 |
| South edge, Medium, 1 | 635 | 632 | 667 | **641** | 117 / 119 |
| Green, High, 1 | 1159 | 1124 | 1144 | **1155** | 195 / 194 |
| South edge, High, 1 | 757 | 745 | 750 | **741** | 98 / 100 |
| Green, Medium, 2 | 1519 | 1525 | 1683 | **1572** | 320 / 320 |
| South edge, Medium, 2 | 1155 | 1021 | 1030 | **1038** | 209 / 209 |
| Green, High, 2 | 1563 | 1831 | 1719 | **1553** | 351 / 351 |
| South edge, High, 2 | 1045 | 1075 | 1043 | **1067** | 181 / 181 |
| Green, Low, 1 | 767 | 766 | 750 | **783** | 164 / 164 |
| South edge, Low, 1 | 376 | 368 | 374 | **373** | 114 / 114 |

No cost shows, but the same thing twice differs by up to 17 % (two players, High), so this cannot rule out a few per cent. At the edge one player gets **two draws more**.

## To decide
**Low:** plant count, distance and shadows are untouched there, but Low gets the larger tufts and the edge too, because the size is worked out once for all presets. Recommended: leave it so; no cost shows. If Low's picture must stay exactly as it is, both need a switch there.

## Tests
groundGrass, terrainDraw, pathDepth, foliage: 50 pass; typecheck done. The new test fails on today's sizes (0.42 of the original face, wanted over 0.75). Editor flow: passes (318 s).

## Not proven
A real graphics card; walking in real time (steps were looked at, not a film); the north side only by the probe. `?perfoff=grasspast` takes the edge off.

Scripts: `shot.mjs` (pictures and times), `rocks2.mjs` (the probe); raw times `time-*.json`. They use the helper file in `docs/perf/2027-01-01-lamps-through-walls/`.
