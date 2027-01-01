# St. Jasper's expansion, stage 3: five rooms, the washstands, the gatehouse and Aldergrove's landing

26 December 2026, St. Jasper's helper session (lane A). Steps 80 to 83 on `wip/stj-rooms-20261226`, on top of [the chapel](CHAPEL.md) and [the move](MOVE.md), laid by `land-parts.sh`, a commit each.

**In short: the rooms look as approved, every count is within its limit, bots and players get everywhere they did before, and nothing else in the buildings moved.**

| Step | What | List's seed | Owner's yes (26 December) |
|---|---|---|---|
| 80 | The gatehouse: its street lamp 4 m west and a spruce 3.5 m off the walk, a cobbled walk from the street through the passage to the court | 218 | 16:44 UTC, all the rest of the campus |
| 81 | The washstands of two neighbouring bedrooms as one prop, in the 35 bays that have both | none, it makes nothing new | 16:30 UTC, with the five rooms |
| 82 | Aldergrove's upper stair landing: two sofas, a rug, a row of paintings | 219 | 16:44 UTC |
| 83 | Five bare rooms: DeVarne's office on the ground floor and its east stair hall, Harlan Pryce's sitting corner, Aldergrove's place to read, Brennock's entrance | 237 | 16:30 UTC |

The washstands come before the landing: they give 50 props back, and without them the landing's four would pass the limit.

| Count | Before (8feea921e) | With the rooms | Limit |
|---|---|---|---|
| Solid blocks | 2,921 | 2,921 | 3,000 |
| Props | 1,497 | 1,474 | 1,500 |
| Kinds of prop | 118 | 119 | 120 |
| Lights | 224 | 224 | 256 |
| Draws (MapMaker's bar) | 131 | 132 | 136 |

## Checked

| Check | Result |
|---|---|
| Bots' ways | 1,888 of 1,888; one 7.2 m longer, the others at most 5 m longer; the best one 15.9 m shorter |
| Bots' traps | 0 |
| Stairs of all halls and Harlan Pryce, three body sizes, walking and running, both ways | 168 of 168; least room over a way 2.50 m, the large body stands 2.12 m |
| Through the gatehouse from the street to the court, three sizes | 36 of 36 |
| Bodies let loose for 20 s in each furnished room and two bedrooms, three sizes | 3,024 bodies in seven places: nobody caught, nobody shut in |
| Starts | all three sizes can stand at all 41 and walk off; none moved |
| Things stand at the height their step gave | 25 of 26 to the millimetre; the spruce stands 21 cm lower than its step says, on the lawn, as it should |
| Washstands | 123 before and after: 50 pairs and 23 single. In all 35 bays everything solid stands exactly where it stood (224,000 places compared, 10 cm apart) |
| Types, content check | exit 0 on 97b7b3b6f, the rooms with the drafts' page |
| Unit tests that the change reaches | 1,038 files with 12,310 tests, 12 content files with 182 and the three big ones with 341: all green. Two tests (one each in `facesNear` and `raceSettingsV39`) ran over their 20 s at first, while pictures were made on this machine; both files alone: 33 of 33 in 18 s |

## Looked at

Thirteen places before and after, 15:00, on both qualities: High, [the five rooms](rooms-high-1.jpg) and [landing, gatehouse, washstands](rooms-high-2.jpg); Low, [the five rooms](rooms-low-1.jpg) and [landing, gatehouse, washstands](rooms-low-2.jpg). They come from this machine's software browser.

- The five rooms look like the sheet the owner approved at 16:30 UTC. Nothing floats, no piece stands in a doorway or on a stair.
- The washstands can't be told apart, in Aldergrove and in two bedrooms side by side in Harlan Pryce.
- The gatehouse's walk meets the paving on both sides; the lamp no longer stands before the arch.

## Not tried

A phone, a real graphics card, the browser tests, matches with bots on this last step.
