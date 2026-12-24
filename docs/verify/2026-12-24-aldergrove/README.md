# Aldergrove, its long front: a draft

24 December 2026, campus session. Game pictures of a copy; **nothing here is on the map.** The draft is `docs/map-briefs/st_johns/draft-aldergrove.json`:
six MapMaker steps on top of the finished copy (the chapel, the first buildings, Harlan Pryce, DeVarne, Brennock). It follows Brennock, which gives
back the pieces of furniture it needs.

**What changes.** On the upper floor over the main door the three bays between the stepped buttresses get one tall arched window each, where two square
ones sit side by side today, and behind each window one large room in place of two cadets' rooms. The main door gets its two arched oak leaves, standing
open against the wall. The hearths of the two corner lounges get a landscape over them in place of a portrait that was nearly black (two steps, added at
23:00 UTC; no block, no prop). The stone, the buttresses, the corner tower, the red brick door, the corridor and all other rooms stay.

| Room, from the left as seen from the lawn | What stands in it |
|---|---|
| Study | a long table with ten chairs on a blue carpet, books on both end walls, a globe, a wall map between the doors |
| Common room | two leather sofas facing each other on a red carpet, an armchair, a piano under three pictures, a trophy case, a plant |
| Cadet officers' room | a desk with its chair at either end, a table with four chairs on a red carpet, a rack of drill rifles, books, an honours board, our flag |

| Sheet | What it shows |
|---|---|
| [1-front-high.jpg](1-front-high.jpg) | the front from the road, along it, straight before it, and the main door: the finished copy and the draft |
| [2-rooms-high.jpg](2-rooms-high.jpg) | the three rooms, from their doors and along their windows |
| [3-low.jpg](3-low.jpg) | five of these places on Low, a phone's setting |

Same places, same afternoon light (15:00). The rooms are choices of the Dorm Bay and the closed Dorm Bay (`patches/aldergrove-rooms.patch`, on
`wip/campus-pieces`). Every piece of furniture is our own. The yellow disc is a weapon to pick up, where it lies today.

## What it costs

| | Finished copy, with Brennock | With this draft | Limit |
|---|---|---|---|
| Solid blocks | 2,764 | **2,776** | 3,000 |
| Props | 1,474 | **1,488** | 1,500 |
| Kinds of props | 118 | 118 | 120 |
| Lights | 216 | 216 | 256 |
| Solid boxes once the physics has joined them | 14,681 | **14,618** | |

(Counted on 24 December, 18:56 UTC, on the copy with the chapel's rounded corners, version A.)

## What was checked, on the copy

| Check | Result |
|---|---|
| Every way a bot takes from each start to each flag, hill, pickup and turret | 1,888 of 1,888, every one as long as without the draft (at most 1 cm) |
| Bodies in three sizes between 14 places: every door of the three rooms, their windows, the corridor, the main door and beside its leaf | 364 of 364 walks arrive in each size |
| Open spots in the three rooms, half a metre apart | 217. A bot walks to 213 of them; the other four, in the common room and the study, it sees from the spots beside them |
| Double partitions between the bays | all of Aldergrove's stand |
| Places to get caught (`nav-audit`) | none |
| MapMaker's map check | passes; its four notes are the known ones |

**In play:** three larger rooms with two doors each, where there were six small ones with one. Whoever holds a window over the lawn can be reached from two
sides. One window 2 m wide stands where two of 1.2 m did: about three quarters of the glass to look and shoot through.

**Not in it:** the one round window of this front. The kit's round window is the chapel's rose, 3.2 m across in a wall 3.5 m high; a small one would be a
piece of its own.
