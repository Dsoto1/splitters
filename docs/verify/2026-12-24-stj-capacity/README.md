# St. Jasper's: what the common copy really holds and costs

Capacity and validation, 24 December 2026. Counted and measured with the scripts in this folder, on `wip/stj-baseline` 7dede70d. Nothing
here is on the map. Times and pictures are this container's (4 cores, drawn in software): they compare two copies, they don't say
how fast a phone is.

## In short

- **The counters on the team's page are right**, all of them, on all five stages.
- **15 of the 96 double partitions don't stand on the common copy.** They go with Harlan Pryce's new middle (stage 3).
- **The counters fall, the cost doesn't.** 250 solid blocks fewer, but 855 solid boxes more in the physics, and about a quarter more
  draws on Low. The bots' floor takes the same time within the spread.
- **The page's content number can't confirm a copy:** Export stamps a new version id and date on every run. `weigh.ts` leaves those two
  out; then three runs give one number.

## The counts

| Copy | Solid blocks | Props | Kinds | Lights | Draws, MapMaker's estimate | Tiles | File | Content, stamps left out |
|---|---|---|---|---|---|---|---|---|
| `0-today` | 2,995 | 1,494 | 120 | 191 | 131 | 255 | 631 KB | 090c69b3b688 |
| `1-front` | 2,838 | 1,415 | 120 | 210 | 131 | 255 | 834 KB | dc0a712a2645 |
| `2-chapel` | 2,814 | 1,414 | 119 | 210 | 130 | 255 | 814 KB | a117822da50c |
| `3-pryce` | 2,803 | 1,444 | 119 | 216 | 130 | 250 | 827 KB | 1ab45616541b |
| **`4-base`** | **2,745** | **1,491** | **116** | **216** | **127** | **250** | **828 KB** | **9f7b0a5cbda7** |

## What it costs, today's map beside the common copy

| | Today | Common copy | |
|---|---|---|---|
| Solid boxes before the physics joins them | 15,013 | 16,033 | +1,020 |
| after | 13,441 | 14,296 | **+855, 6 % more** |
| Colliders, with trees, rocks and ground | 14,471 | 15,324 | +853 |
| Bots' floor, 7 rounds in turns | 2.75 s (2.17 to 3.58) | 2.76 s (2.42 to 3.20) | no difference to tell |
| Opening the file | 304 ms (239 to 403) | 341 ms (317 to 405) | about 40 ms more |
| Building the physics | 118 ms (101 to 141) | 131 ms (118 to 160) | about 13 ms more |
| All of it | 3.16 s (2.56 to 4.09) | 3.22 s (2.95 to 3.66) | within the spread |
| Held in memory: objects; physics and floor (one run each) | 25.6; 64.5 MB | 28.9; 67.2 MB | +6 MB |
| The floor's data | 915 KB | 998 KB | +9 % |
| Ways found, of 1,888 | 1,888 | 1,888 | |
| Places a bot can't leave | 0 | 0 | |
| Map check | nothing | 3 warnings | below |

In brackets the least and the most. The ways: 997 changed by over a centimetre, in the mean 0.3 m shorter. The large changes (up to 69 m)
belong to three pickups the lists move (the large health kit, the explosive ammunition, a small health kit), not to a blocked way.

**Draws on Low at 844 × 390**, one build with each map in it, weapon in the picture. Counts, not times.

| Place | Draws today | Common copy | Triangles today | Common copy |
|---|---|---|---|---|
| west front | 315 | 370 | 1.10 M | 1.16 M |
| nave from the door | 252 | 316 | 0.89 M | 0.93 M |
| church nave | 154 | 178 | 0.52 M | 0.56 M |
| houses from above | 107 | 158 | 0.42 M | 0.46 M |
| hall street | 119 | 135 | 0.58 M | 0.63 M |
| hall inside | 105 | 122 | 0.47 M | 0.56 M |
| dv out-court-far | 226 | 287 | 1.06 M | 1.16 M |
| dv hall-long | 161 | 187 | 0.81 M | 0.92 M |
| dv z0y-7-south-door | 260 | 341 | 1.12 M | 1.22 M |
| hp way | 130 | 166 | 0.64 M | 0.76 M |
| hp corridor | 332 | 424 | 1.28 M | 1.42 M |
| hp cadet | 123 | 148 | 0.66 M | 0.74 M |
| dorm room, basin | 200 | 244 | 0.91 M | 0.96 M |
| dorm corridor | 160 | 221 | 0.75 M | 0.77 M |
| dorm outside | 269 | 318 | 1.13 M | 1.26 M |
| **Mean of 15** | **194** | **241** | **0.82 M** | **0.90 M** |

Every place draws more, 13 to 48 %. Materials go from 717 to 768. The measuring tool's own four views are left out: it picks them from the
map, and one of them isn't the same place on both. MapMaker's estimate says 131 and 127: **it falls while the real draws rise**, because it
counts kinds of prop and nothing else.

## The 96 double partitions

`pairs.ts` finds the pairs from where the walls stand, without anybody's list, and then sets the held list beside them. Today's map has 99
pairs; the list names one wall each of 96. The three it leaves out: (-12, -80.5) as its text says, and two at (20, -88.7), first and
second floor.

| Copy | Pairs that stand | One wall left | None |
|---|---|---|---|
| `0-today`, `1-front`, `2-chapel` | **96** | 0 | 0 |
| `3-pryce`, `4-base` | **81** | 12 | 3 |

All 15 are Harlan Pryce's: the old middle (`setpiece.hall_centre`) goes out as a whole, and its 18 walls with it.

- **Twelve** stood against the bays that stay: x -100 and -116, z -80.7 and -71.3, on three floors. One 6 cm wall is left of the two, so a
  bullet loses less there than today.
- **Three** stood inside the old middle, at (-108, -80.7) on three floors, both walls its own. Nothing stands there now.

**Hiding the 96 would save nothing.** Tried on a copy: 96 fewer on the counter, and the same 13,441 boxes in the physics, which joins each
pair already.

## Beside CAPACITY.md

| CAPACITY.md | Counted here |
|---|---|
| "every partition standing" at every step | not from Harlan Pryce on: 81 of 96 |
| file 826, 839, 840 KB from stage 2 on | 814, 827, 828 KB. The other counts are the same; its table is older than the last lists |
| 14,471 boxes joined on today's map | the same, but that number is the colliders, trees and rocks included; joined boxes are 13,441 |
| 14,816 boxes before joining | 15,013. I don't know what it left out |
| finished map 15,435 joined | 15,324. It was counted before the chapel's new layout |
| memory of the loaded map 17.7 and 19.6 MB | 25.6 and 28.9 MB of objects: mine holds the physics' and the floor's own objects as well |
| a quarter more draws on a phone (215 to 266, 34 views) | the same finding: 194 to 241 over 15 places |
| the bots' floor as long as before | the same finding |

## The map check's warnings on the common copy

- Two of the map's own pieces (`local.building_4`, `local.building_11`) have a port that faces their own cell.
- 13 props "float": eight paintings and boards and one honours board on walls, and four roof pieces of the church at (104 to 128, 4.6, -60).
  Things hung on a wall may be meant so. I haven't looked at the roof pieces.

## Not proven

A real phone; how the page loads in a browser, and its memory there; bodies walking (my walks come with the first handover); MapMaker's Test
start.

## The scripts

| | |
|---|---|
| `weigh.ts` | counts, load times in turns, memory |
| `pairs.ts` | the 96 partitions on any copy |
| `ways.ts` | the 1,888 ways, and what changed between two copies |
| `draws.sh`, `views.json` | draws from fixed places |
| `same-boxes.ts`, `shots.ts`, `same-match.ts` | is play the same on two copies: boxes, rounds, a match tick by tick |
