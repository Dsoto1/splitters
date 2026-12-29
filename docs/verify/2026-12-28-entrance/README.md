# The east entrance: road, parking, gate walls and the gym side (steps 104 to 106)

The owner's map instructions of 28 December 2026 (14:52 and 14:55 UTC), placed with MapMaker's steps on `wip/stj-walk-20261228`. The lists: `docs/map-briefs/st_johns/steps-104-…`, `-105-…`, `-106-…`.

![from above, before and after](above.jpg)
![from eye height, before and after](eye.jpg)

(Low graphics, noon. Each pair is taken from the same spot.)

**As it stands at the end** (after step 118; High on the left, Low on the right): the drive toward the entrance, the bend at Tamarack Street, down to it from the frontage.

![the entrance at the end](final.jpg)

| Step | What stands there now |
|---|---|
| 104, the road | The visitor road runs on past the brick entrance to Tamarack Street, 7 m wide with the same lines. The drive from the east meets it opposite the entrance: a T. Along the hall frontage the road stands 3.8 m nearer the halls than before, so that the bays open straight onto it. It passes between the two rows of maples and goes down 5 m in a cutting, 11.6° at its steepest. |
| 105, walls and parking | From each lamp pier 12 m of the low capped fieldstone wall, then 4 m turned in toward the halls. (At first there was a gap of 2.2 m before the turned end; step 114 closed it, because a bot in the buggy took it for its road and got stuck. One walks round the ends now, 6 m and more wide. The first two pictures show the gaps.) In front of each wall four bays 2.9 m wide, a slim concrete wheel stop in each, empty ones too. The Beetle and the pickup stand in the north row, the offroader in the south row. |
| 106, the gym side | The old parking strip is lawn. A cobbled path 3 m wide runs from the junction into the curved gym walk. Seen toward the halls: on the left one soft L of low wall, on the right a short leg beside the drive and one along the cross street, the path open between them. Low bushes behind the walls. |

**The parking row is one piece** (`kit.wall.parking_row`): the wall, the lines and the four stops together, so a row costs one prop. Its kind takes the place of the plain gate pier, which stood once on the map, at the end of the west wall; two blocks of the same stone stand there now, without the pier's blank bronze plaque.

**Moved to make room:** the short hedge at (79, -48) into the line of the two long ones; the oak at (73, -1) to the south end of the south row; the maple by the new corner of Tamarack Street 2.6 m east.

**Left out, both optional:** the bronze crest (the one on the map is 1.5 m high, the wall 0.9 m) and the planter beside the diagonal.

## Checked, after step 106

| | Before | Now |
|---|---|---|
| Props (limit 1,500) | 1,491 | 1,496 |
| Kinds of prop (120) | 120 | 120 |
| Paths (64) | 61 | 63 |
| Solid blocks (3,000) | 2,983 | 2,985 |
| Map check, notes | 2 | the same 2 |
| Starts free, three body sizes | 41 of 41 | 41 of 41 |
| Places one can get into and not out of | 0 | 0 |
| Bots' ways from every start and flag to every flag, hill, pickup and vehicle | 1,888 | 1,888, mean +0.10 m; longest +17.2 m, shortest -29.9 m; flag to flag the same |

The hauler and the buggy by the chapel were each driven out once by a bot to the T, to Tamarack Street, to the east road and to the north road: 8 of 8 arrive (`scripts/drives-out.mts`). The buggy's way to the T takes 8.6 s instead of 4.2 s: it goes round the new L of wall.

Draw counts and the later steps are on [the page of steps 107 to 116](../2026-12-28-campus-list/README.md). Not tried: a match.
