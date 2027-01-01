# The campus lawns: fuller grass, and no line at the edge

1 January 2027. `grass-size.patch` goes on top of `wip/grass-past-edge` 71f46c200e. Second version, 1 January 22:00 UTC: **Low is exactly as it was**, and the plants past the edge are taken **evenly from the whole lawn**, no longer from its last metres. Nothing on the map, no new plants. Pictures and times are from this container: **software drawing**.

![Size](sheet-size.jpg)
![Edge](sheet-edge.jpg)

## Recommended
| | Original | Today | **Recommended** |
|---|---|---|---|
| Carpet tufts, width x height | 1 x 1 | 0.7 x 0.6 | **0.9 x 0.87** |
| Taller tufts | 1 x 1 | 0.85 x 0.95 | **0.95 x 1** |
| Part of the picture the tufts cover, original = 100 (five views; High by day, High at dusk, Medium by day) | 100 | 42 to 52 | **78 to 86** |

The suspicion was right: as many plants (36,254), each smaller, covered about half. The step between (0.8 x 0.75, 0.9 x 0.97) gives 60 to 70 and still looks thin. The ground picture at 2.2 m, looked at without tufts beside 3 m, is finer and a little smoother close up; it isn't what makes the lawn look bare, so it stays.

## The edge (Medium and High)
Every tuft at the very edge has a fellow about its mirror image outside (up to 1.5 m aside, so the sides are no picture of each other), further out fewer and fewer, unevenly, none past 8 to 12 m; the corners are filled too. 2,001 stand outside. As many of the same model are taken from the whole lawn by a fixed draw: the same ones every time, 5.5 % of 36,254, more than the 4 % first thought of because the lawn now goes on as dense as it is at the seam.

| Metres from the edge | rest | 12-10 in | 10-8 in | 8-6 in | 6-4 in | 4-2 in | 2-0 in | 0-2 out | 2-4 | 4-6 | 6-8 | 8-10 | 10-12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Plants before | 29,551 | 1198 | 1074 | 1021 | 1045 | 1114 | 1251 | 0 | 0 | 0 | 0 | 0 | 0 |
| Plants now | 27,896 | 1134 | 1021 | 963 | 991 | 1065 | 1183 | 1017 | 588 | 263 | 101 | 30 | 2 |
| Share left | 94 % | 95 % | 95 % | 94 % | 95 % | 96 % | 95 % | | | | | | |

- Looked at, this version: on High along the south edge, from 14 m up, two corners; on Medium and by night on High along the south edge. No line, no bare strip or corner, no floating tuft. (Dusk, a walk of six steps and the road ends were looked at with the first version.)
- All 2,001 probed from above: on the ground as it is drawn, none on paving. 20 lie under a boulder and two under a broken wall, where the stone hides them.

## Low and a change of preset
Low keeps today's sizes and nothing past the edge: a test compares every plant. The preset is the one the match started with, as for everything the lawn draws. In the real game, started on each of the three presets, another was chosen in the middle of the match and everything grown again, and back: 36,254 plants each time, the same ones, none doubled, no mesh left over; the next match takes the new preset (test: Low, Medium, Low).

## Time
**This version at the south edge:**

| View, preset, players | Today | Again | **Now** | Draws, today / now |
|---|---|---|---|---|
| Along the edge, Medium, 2 (nine rounds) | 952 | 935 | **954** | 269 / 269 |
| Along the edge, High, 1 (three rounds) | 769 | 761 | **754** | 126 / 126 |
| Across the edge, High, 1 (three rounds) | 865 | 765 | **815** | 95 / 97 |

**The first version, all views** (same sizes; on Low, which no longer changes, left out):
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

No cost shows, but the same thing twice differs by up to 17 % (two players, High), so this cannot rule out a few per cent. At the edge one player gets **two draws more**.

## Tests
groundGrass, terrainDraw, pathDepth, foliage: 51 pass; typecheck done. The new test fails on today's sizes (0.42 of the original face, wanted over 0.75). Editor flow: passes (290 s).

## Not proven
A real graphics card; walking in real time (steps were looked at, not a film); the north side only by the probe. `?perfoff=grasspast` takes the edge off.

Scripts: `shot.mjs` (pictures and times), `shot3.mjs` and `rocks3.mjs` (this version: pictures and times; change of preset, bands, probe); raw times `time-*.json`. They use the helper file in `docs/perf/2027-01-01-lamps-through-walls/`.
