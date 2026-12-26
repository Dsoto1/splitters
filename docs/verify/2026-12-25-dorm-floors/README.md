# St. Jasper's: one hallway on every dorm floor

Lane A's lead, 25 December 2026. The owner's playtest of 19:30 UTC: one continuous hallway on each dorm floor, bedrooms in place of the studies, and something better in the corner by the stairs (up to two bedrooms, or a lounge). **Nothing on the map has changed yet:** the piece is in `wip/next-20261225`, the pictures are of a copy of the map. It goes onto the map once the owner has said yes to the pictures and lane B has handed the map over.

## What was in the way

Every solid thing between 15 cm and 2.3 m over the floor was listed in every dorm hallway on the campus (main 811eeb23c).

| Building | Dorm floors | Across the hallway |
|---|---|---|
| **Harlan Pryce** | all three | on each floor one wall with a shut oak door in the middle; on the ground floor the duty desk behind it as well |
| Wexcombe | second and third (the ground floor is the first) | nothing |
| Aldergrove | first and second | nothing |
| DeVarne | third | nothing |

So only Harlan Pryce changes, and there one piece: the building's middle (`setpiece.barracks_centre`).

## What is new

Three choices of that piece, which any map can use. The first value of each is as before, so no other place changes.

- **Across the hall:** shut fire doors, or open from end to end.
- **Offices:** two, as before, or a duty office on the ground floor and two cadets' rooms above it on each of the two upper floors. The duty office keeps its flag; the officers' homes over the entrance and the washrooms stay as they are.
- **By the ground floor stair:** bare, or a lounge: a sofa, two armchairs, a low table and a rug, clear of the stairs and of the hallway.

On the map that is three `option` steps on one placement (seed 235).

**Why a lounge and no bedroom there:** the free strip beside the stair is 3.3 m deep and 4.8 m long; a furnished cadets' room is 3.9 by 5.6 m. Upstairs the same strip is where the stairs turn, so it stays open.

**The furniture of both rooms stays listed for the school or the library.** The study's (desks, tables, board, crest, bookcase, rug): `docs/map-briefs/st_johns/HANDOVER.md`. The chart room's: `kit.room.office` look 1 (the map table with its chairs and the desk) at (−108, 4, −81.25), turned half round; `kit.library.rug` look 1 at (−109.8, 4, −81.25); the wall map `kit.school.wall` look 0 at (−108, 5.35, −83.3); a ceiling lamp at (−108, 7.3, −80.7). Parts 190 to 192 and 201 of the piece.

## Pictures

Nine places, before and now, from the same spots in the same light, on High and on Low (this container's software browser). Each pair was looked at: right. Five of them:

![Before and now on High](high.jpg)

[The same five on Low](low.jpg) · [the three floors as a plan](plan.jpg)

Seen on the way, and older than this change: thin light lines between an arch's stones (the drawing batch of the same landing takes them away), wood grain on the milky panes of the hall doors (PANE-GRAIN), thin white dashes along the front of the sofa's cushions. The new rooms have no lamp of their own, like the cadets' rooms beside them, and get as much light as those from the lamps around them.

## Measured on the copy

| | Today | New |
|---|---|---|
| Free view along the hallway | 34.5 to 35.6 m | **62.7 m on every floor** |
| A bot's way from end to end | 62.2 m | 60.1 m |
| Places asked that bots reach and come back from | 24 of 24 | 24 of 24 |
| Walks by all three body sizes that got stuck | | 0 of 54 |
| Props, of 1,500 | 1,444 | 1,447 |
| Kinds of props, of 120 | 120 | 120 |
| Lamps, of 256 | 221 | 219 |
| Blocks as a match plays them | 2,858 | 2,858 |

Two tests hold it (`packages/shared/test/setPiecesCampus.test.ts`): bodies and bots walk the new choices like the old ones, and nothing stands across the hall on any floor. 239 set-piece tests pass.

Not measured yet: matches with bots on the changed map, a phone's picture time. Both follow on the map with steps 37 to 39 in it.
