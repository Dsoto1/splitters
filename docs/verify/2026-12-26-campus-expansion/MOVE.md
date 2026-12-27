# The drill course and the red tower at their new place

26 December 2026, St. Jasper's helper session (lane A). Step 79 (SEED=238) on `wip/stj-rooms-20261226`, on top of [the chapel](CHAPEL.md). The owner chose the place at 18:51 UTC: the tower by the north-west junction, the course along the field side of the north road ([the two places](COURSE-PLACE.md)).

**In short: the same tower and the same 41 pieces at the same distances, turned a quarter; the old site is what it was before steps 41 and 42. All three sizes get over, up, down and through. No start moved.** One thing gets worse, for bots only: at the wheel they no longer set off from the north road to the south-west ([below](#vehicles)).

| Count | Before the move | After it | Limit |
|---|---|---|---|
| Solid blocks | 2,921 | 2,921 | 3,000 |
| Props | 1,497 | 1,497 | 1,500 |
| Kinds of prop | 118 | 118 | 120 |
| Lights | 224 | 224 | 256 |
| Draws (MapMaker's bar) | 131 | 131 | 136 |

## Less levelled lawn than in the draft

- **Second half:** the lawn keeps its own gentle rise of one degree and is only evened out, by at most 19 cm (38 in the draft). The bed under it lies at the same slope, each obstacle stands level at its own middle.
- **First half and tower:** level as in the draft; at most 23 cm under the course, and a hollow under the tower's west side fills by up to 29 cm.
- **The row of ground by the north road and the one by the field are not touched** (in the draft the road's edge moved).

## Checked

| Check | Result |
|---|---|
| Over all twelve obstacles, three body sizes, both ways, running and sprinting, 11 lines each | 1,584 of 1,584; the balancing logs' tops 0.88 m over the track, as at the old place |
| Along the top of the balancing logs; over them from the side | 24 of 24; 264 of 264 |
| Off the deck, down the red wall, three sizes | 18 of 18, at most 1.2 s |
| Along the footpath through the 14 m gap without a jump | 36 of 36 |
| Walks along and round the course, up the tower's stairs, over the crossing, three sizes | 348 of 348; least room on the stairs 2.19 m, the large body stands 2.12 m |
| Starts | all three sizes can stand at all 41 and walk off; none moved |
| Starts seen from the deck | 14 of 41, the nearest 36 m away (17 of 41 at the old place, counted the same way) |
| Bots' ways | 1,888 of 1,888; at most 12.1 m longer, 14.4 m shorter |
| Bots' traps | 0 |
| The old site | the ground, paint and plants there were never changed by steps 41 and 42; the three oaks and the grenades are back exactly; none of the 41 pieces is left |

## Vehicles

Bots at the wheel of the buggy, the hauler and the speeder, eight drives round the junction on both roads, 45 seconds each:

| | Before | After |
|---|---|---|
| Buggy | 8 of 8 | 7 of 8 |
| Hauler | 7 of 8 | 7 of 8 |
| Speeder | 8 of 8 | 7 of 8 |

- **The roads are free.** The lost drive goes from the north road to the south-west; the next part looks at it closely. A player drives round by the road as before.
- From where the five vehicles stand to 14 places on the map, 30 seconds each: 21 of 70 before, 19 after. The two lost ones go to the grenades, whose own place changed back; every other goal is as before.

### The lost drive, looked at closely

Checked again at 21:33 UTC with four seeds each; all four seeds gave the same. **It corrects this page,** which said the bot used to cut across the lawn: it drove round by the junction, on the road.

| Between the north road (−75, 88.8) and the south-west (−193.5, 58) | Before | After |
|---|---|---|
| **To the south-west:** buggy | round by the junction, 133 m, 9.1 s | doesn't set off, gets out after 1 s at (−77.9, 89.1) |
| speeder | round by the junction, 131 m, 6.6 s | doesn't set off, gets out after 1 s at (−77.9, 89.2) |
| hauler | doesn't set off, gets out after 1 s at (−77.6, 89.0) | the same |
| **Back:** buggy | over the lawn at x −93, 155 m, 22.4 s | the same way, 129 m, 14.4 s |
| speeder | over the lawn at x −90, 113 m, 5.8 s | the same |
| hauler | over the lawn at x −91, 115 m, 10.5 s | the same way, 116 m, 11.8 s |

**Why:** before a bot drives, it checks whether its vehicle fits along the walkers' shortest way, 80 m ahead. If not, it gets out. It looks for no other way, though once it drives it follows the road where one leads its way.

| The walkers' way to the south-west | Its corners | Narrowest place | The check |
|---|---|---|---|
| Before, 123 m | (−75, 88.8), (−103, 74.6), (−193.5, 58) | 7.76 m at (−96, 78.2), the oak at (−98.3, 82.5) to the maple at (−94.5, 75.3) | buggy and speeder fit; the hauler (6.8 m long) no longer from (−100.9, 75.7) on, at the bend beside the maple at (−103, 75.8) |
| After, 124 m | (−75, 88.8), (−130.6, 81.8), (−162.2, 65.4), (−193.5, 58) | **3.18 m at (−130.8, 81.7), the oak at (−131.6, 82.7) to the course's log wall at (−129.7, 79.8)** | none fits, from (−129, 82) on: the nose reaches that spot |

**Two ways are wide enough for all three vehicles, on both maps:** round by the junction (149 m, at least 12.7 m free) and through the middle of the course's gap (139 m, at least 13.8 m free). So the place needs no change; the bots' check looks at a way the vehicle doesn't take. Script: `crossing.mts`.

## Matches with bots

32 bots, five minutes, before and after the move: flags and hills two seeds each, team matches ten; 14 matches on each map.

| All 14 matches | Before | After |
|---|---|---|
| Bots across the course's line at the new place: by the gap, over the obstacles, round an end | 3, 7, 2 | 12, 6, 9 |
| On the tower's deck | once | twice, 19 s |
| Killed by someone on the deck | 0 | 0 |
| Killed within 5 s of a start | 51 of 2,868 | 55 of 2,668 |
| Stuck moments at the tower and on its stairs; by the course | 21; none | 4; 6 |
| Stood still for more than 20 s at the tower | twice | never |

- **Bots seldom come here on either map,** so the matches say little about the crossing. Those who came got through.
- **Team matches had fewer kills after the move:** 121 a match instead of 140 (ten seeds, lower in nine). I can't tie it to the course: the missing ones are in the middle of the campus, 100 m and more from both places, where bots spent 9 % less time; near the new place 4 fell, 3 before. It was chance: played again on newer bot code, the same ten seeds gave 128 a match before the move and 128 after it ([the three states side by side](README.md#team-matches-ten-seeds-three-states)).

## Looked at

Eleven places before and after, 15:00: [High](course-moved-high.jpg), [Low](course-moved-low.jpg). Nothing floats, the beds lie flush on the lawn, the footpath is free, the old place is lawn with its oaks. They come from this machine's software browser.

## Not tried

A phone, a real graphics card, the browser tests.
