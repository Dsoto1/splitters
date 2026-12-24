# Brennock, the school building: a draft

24 December 2026, campus session. Game pictures of a copy; **nothing here is on the map.** The draft is `docs/map-briefs/st_johns/draft-brennock.json`:
15 MapMaker steps on top of the finished copy (the chapel, the first buildings, the lighter cadet rooms, Harlan Pryce, DeVarne). It follows the first
buildings and Harlan Pryce, as a step of its own.

**What changes.** Both end walls get windows, and 13 of the 23 classrooms, which are the same room today, get a purpose. The other ten stay the
lesson rooms they are. The fieldstone, the square corner tower, the double door to the skyway, every doorway and every wall stay.

| Floor | Rooms with a purpose |
|---|---|
| Ground floor | science · history and maps · field lessons · study hall |
| Second floor | science · history and maps · study hall · music |
| Third floor | science · history and maps · field lessons · study hall · music |

| Sheet | What it shows |
|---|---|
| [1-outside-high.jpg](1-outside-high.jpg) | the street, the court, both ends, the top of the west stair: today and the draft |
| [2-rooms-high.jpg](2-rooms-high.jpg) | one room of each kind: today and the draft |
| [3-all-rooms-high.jpg](3-all-rooms-high.jpg) | all thirteen rooms of the draft |
| [4-low.jpg](4-low.jpg) | six of these places on Low, a phone's setting |

Same places, same afternoon light (15:00). The rooms are choices of the Classroom Bay (`docs/map-briefs/st_johns/ROOMS.md`), the windows a choice the
Stair End Bay has on main already. Every piece of furniture is our own.

## What it costs

| | Finished copy | With this draft | Limit |
|---|---|---|---|
| Solid blocks | 2,769 | 2,769 | 3,000 |
| Props | 1,488 | **1,471** | 1,500 |
| Kinds of props | 118 | **119** (the table for science and field lessons) | 120 |
| Lights | 216 | 216 | 256 |

It gives 17 props back and leaves 29 for the halls after it, and one kind. (Counted again on 24 December, 11:45 UTC, with the first buildings' closed
gables and Harlan Pryce's showers in.)

## What was checked, on the copy

| Check | Result |
|---|---|
| Every way a bot takes from each start to each flag, hill, pickup and turret | 1,888 of 1,888, every one as long as without the draft |
| Places to get caught (`nav-audit`) | none |
| MapMaker's map check | passes; its three notes are the known ones |
| The rooms, on the floor a match gives the bots, in every turn of the bay | nothing solid within 1.5 m of a door, a free lane to the windows, no spot out of a bot's sight (`setPieceRooms.test.ts`) |

**In play:** there is more to stand behind, and other things, in rooms that were all alike. The teachers' desks and the bookcases break as they do
elsewhere; the pupils' desks, the long tables, the cabinets and the globe don't, as today.
