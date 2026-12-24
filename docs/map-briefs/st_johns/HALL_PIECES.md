# A new middle for the barracks halls: what it is, for lane A's review

23 December 2026. Written by the campus session. **Nothing of this is in the game. The owner has approved the look as pictured**
(24 December, 00:40 UTC, the oversight list); the placement, changes to other halls and publishing are separate decisions. Lane A has read
the pieces, and they stand on lane B's `wip/campus-pieces`, waiting for their landing: `patches/hall-pieces.patch`, the sources and tests;
**`patches/hall-rooms.patch`,** which mends rooms no bot could enter and doors that stood out in the corridor (below, "Found on 24 December");
`patches/showers.patch`. **One is newer and not on that branch yet: `patches/barracks-end-walls.patch`** (below, "Its double walls").
`pnpm content:rebuild` makes the tables and locks. No map format number, no change in the engine, no new model or picture.

The map's side of it is `draft-pryce-hall.json`: 31 MapMaker steps, tried on a scratch copy. They run after the chapel's steps, the map's
first buildings (`OLD_BUILDINGS.md`) and the lighter cadet rooms (`CAPACITY.md`, which gives the whole order). Thirty-three more, the swaps of old
pieces in other halls, stood in it until 24 December; they land earlier now, in `draft-old-pieces-out.json`.

Pictures, today on the left, the draft on the right, as the owner approved them on 24 December (three sheets: outside, inside, the other halls):
[the hall from outside](pictures/pryce-middle-front.jpg) ·
[the rooms in other halls where an old piece is replaced](pictures/pryce-middle-swaps.jpg). **As it stands now, after the mends and with the
showers,** High and Low: [docs/verify/2026-12-24-pryce-middle](../../verify/2026-12-24-pryce-middle/README.md).

## The three pieces

| Piece | What it is | Size | Boxes |
|---|---|---|---|
| tile `core.hall_front`, "Hall Front (3 floors)" | the middle of a long stone hall's front: a round arch 4.4 m wide, a band of eight small windows over it, a bay window on the top floor, its own higher battlement | two cells wide, one deep, three floors; nothing of it stands past its own two cells, the neighbours' fronts go on from there | 455 |
| tile `core.stairs_side`, "Side Stair (3 floors)" | two straight flights, one over the other, along one side of a hall; the rest of every floor stays free | one cell, three floors | 201 |
| `setpiece.barracks_centre`, "Barracks Centre (3 floors)" | the whole middle of a barracks hall: front, entrance hall, stair, and on every floor an office, a washroom and two cadets' rooms; over the entrance two officers' homes | 2 × 3 cells, three floors | 747 as played, of them 242 of its furniture |

**It fits where today's `setpiece.hall_centre` fits:** the same six cells on the same three floors, and the same twelve mouths to
the bays beside it, side, cell and floor alike. The one difference is the front door: today's stands in the right-hand
front cell, the arch in the middle, across both.

| One copy | Blocks | Tiles | Props | Lights |
|---|---|---|---|---|
| today's Hall Centre | 72 | 16 | 67 | 10 |
| the Barracks Centre, as first drawn | 45 | 11 | 86 | 15 |
| with a cadet room's furniture as one prop (`CAPACITY.md`) | 45 | 11 | 74 | 15 |
| and every room furnished (`hall-rooms.patch`) | 45 | 11 | 92 | 15 |
| and its showers (`showers.patch`) | 48 | 11 | 95 | 15 |
| **and its end walls** (`barracks-end-walls.patch`) | **60** | 11 | 95 | 15 |

**Whose furniture:** our own kit, but for six toilets (`prop.hh_toilet`, a household piece the map has already, not made
in-house). They give way when lane A's toilet comes. **The showers stand since 24 December:** two stalls a washroom, our own,
a new variant of the Gym and Pool Fittings (`kit.sport.fittings`, `showers`; `patches/showers.patch`): partitions, trays, heads and
taps, the curtains drawn aside, so that nobody is hidden in one from people while bots see them. 566, 282 and 78 triangles by distance,
73 KB, no writing, no kind of prop more. It collides as nothing, like its family; a thin wall inside the middle partition is solid.

## What lane A asked for

| Asked | Answer |
|---|---|
| the same footprint and ports as today's Hall Centre | yes, but for the front door (above) |
| only our own pieces | yes, but for the toilets (above) |
| its step on the coverage map in the same patch | `steps-pryce-coverage.json`, one step, after the chapel's list; `coverageMap.test.ts` 11 of 11 with both |
| bots sent up its stair, as on the turret | the test walks them through every room of all three floors and up both flights, in all four turns; since `hall-rooms.patch` with the furniture in the way, too |
| a new straight stair only if none of ours fits | none does; see below |

**Two tiles in `core.json`, no piece in `window.json`:** the bay window and the band are part of the front's wall, with
their sills, corbel and dressings, so they are the front tile's own boxes and stop a shot where one sees stone.

**Why none of our stairs fits.** The hall is 10.65 m from wall to wall, and the owner's plan asks for a straight run in the middle,
with rooms and a passage beside it:

| Stair | Why not |
|---|---|
| `core.stairs` (7 m wide), `core.stairs_open` (4 m), `core.stairs_grand` (15.2 m) | 8 m long with their 0.5 m treads: they fill the cell from end to end, no landing stays inside the hall, and no second flight can stand over the first with the passage beside it |
| `core.stairwell` | turns half round; the plan has those at the hall's two ends |

## One finding for every stair

**A straight stair's treads must be at least 0.42 m deep, or bots climb it in one place and not in the next,** while players
climb it everywhere. The bots' map is a grid of 0.2 m that starts at the lowest corner of what a map has built, and a square between
two rises, more than a step in all, reads as a ledge. My first stair had 0.30 m treads: no bot took it anywhere; they went 72 m round to
the floor above, and nothing reported it, because a way round exists. The second had 0.40 m and passed my own tests, in all four turns
and on steps of the grid; **lane A then stood it on whole cells of a map and found 464 of 1,312 ways up and down missing**, all where the
treads' edges fall on the grid's own lines and rounding decides. From 0.41 m on none is missing.

So the stair has **0.42 m** now (each flight from x 3.9 to -2.82; the holes in the floors and the rails moved with it), and the test
looks at both: `packages/shared/test/stairTreads.test.ts` says no tile has a flight with treads under 0.42 m, and sends bots up and
down both flights in every turn on 22 cells of a map, the map's lowest corner on a cell's edge and 5, 10 and 15 cm past it. All
1,408 ways are found. With the 0.40 m treads 184 of the 352 with the corner 10 cm out are missing and none of the others: many
walls' outer faces lie just there, and my own cells never did. No tile on main is affected (the shallowest, the stairwells and
the tower, have 0.45 m). It is a rule for our pieces only; nothing in the bots' code or in their map changes.

## What was checked

On the scratch copy with the chapel's draft and this list:

- **The map check:** no issue. **MapMaker's headroom check:** no warning. **The bots' audit:** no trap.
- **All 1,888 ways** from the starts to every flag, hill and pickup are found; on average 1 cm longer than with the chapel's draft
  alone. Flag to flag 257.73 m both ways, as today. Of the 207 to a flag or a hill three get more than 5 m longer, the longest
  9.2 m (152.5 to 161.7); of the others 13 get more than 5 m longer (at most 10.6 m) and 20 more than 5 m shorter, the
  marksman rifle upstairs by up to 20 m (69.6 to 49.5).
- **Players' own bodies in three sizes,** once more with the 0.42 m treads, on the copy with every list on it: 11,352 walks between 44 places, all
  arrive; 36 of 36 up and down the stair. Set down at random and asked 629 times whether they can still walk out, every one can
  (that one with the 0.40 m treads).
- **Shots:** 4.8 million from every room in every direction leave only by the arch and the windows. The corridor's longest clear line
  falls from 62 to 35 m, because the middle now has fire doors, shut, and the way on leads round by the stair.
- **The front is the same left and right of its middle** in 122,670 shots from the lawn.
- **The limits,** counted after the lists before it, every partition standing, on lane A's tools batch (closed gables) and with the showers:
  2,827 solid blocks of 3,000, 1,288 props of 1,500, 120 kinds of 120 (118 once DeVarne follows), 216 lights of 256 (`CAPACITY.md`).
- **The tests on that joined build** (24 December, 12:16 UTC: `wip/tools-batch` and all seven patches): 556 of 557. The one is the palette's picture
  sheet, which misses the ten new pieces until `pnpm content:rebuild` runs at the landing. Shared and client type checks are clean.
- **On the copy with every list on it** (24 December, every partition standing, DeVarne furnished): all 1,888 ways are found, 0.18 m
  shorter in the mean than with the chapel alone; one of 84 to a flag and two of 123 to a hill get more than 5 m longer, at most 9.2 m.
  Flag to flag 257.73 m both ways.

## Found on 24 December: rooms no bot could enter, and doors that stood in the corridor

**The case.** On the finished map bots couldn't enter eight rooms of this middle: the two rooms beside the entrance and all three rooms of
each officer's home over it; with their grid laid elsewhere some offices were shut to them, too. Players could go everywhere. And eleven
of its open doors stood 0.92 m out in the corridor, frame and all, instead of in their walls. The doors are in the approved pictures; I had looked at
those myself and hadn't seen it.

**Why.** An open oak door's frame stands 0.92 m behind the middle of its prop; I had set the middle into the wall. And a desk, a sofa and
a bookcase stood in or right behind doorways, two metres wide, where a bot's body needs 1.6 m of clear floor.

**Why no check said so.** The pieces' tests build the bots' floor from what can't break. Desks, sofas and bookcases can, so the tests walked
through them; a match's own floor counts them. All 1,888 ways on the map end at starts, flags, hills and pickups, and none of those lies in these rooms.

**The mend, `patches/hall-rooms.patch`** (`content/setpieces/campus.json` and one test file; parts only added at the end, no block, no tile):

- The eleven doors stand in their walls, and nothing solid stands within 1.5 m behind one.
- The rooms were furnished once more, each for what it is: in the offices a desk by the windows, a filing cabinet, the archive's shelves; in
  the officers' homes a hearth between two sofas, a kitchen with stove, sink, fridge and a table for two, a bedroom with an armchair, books and a
  rug; in the duty room a filing cabinet and the key board; in the visitors' room an armchair, a plant and a wall map. Eighteen props more.
- Two looks replace a nearly black portrait: the hearths have a landscape over them, the honours board by the entrance an officer one can make out.

**What holds it.** The hall's walks now count the furniture, as a match does; bots walk into every room and out again with their grid laid
in four places; and every open oak door of the whole campus family must stand with both posts in a wall. On the old layout all three fail.
The other 130 tests of the campus's and the academy's pieces pass with their furniture counted, too.

| Checked again | Result |
|---|---|
| Ways between the entrance hall and 36 places in the rooms, their grid laid in 64 places and turns | 4,608 of 4,608 (1,686 were missing) |
| Floors a player can walk to and a bot can't, on the finished map | none left in this hall (124 m² before) |
| Players' own bodies in three sizes, walking and running between 49 places, the furniture counted | 14,112 of 14,112 arrive |
| All ways on the finished map | 1,888 of 1,888 |
| Every open door of every piece with every option, 406 in all (double doors, which have no posts, left out) | one stands free in a wider opening: the entrance bay's (`BUILDINGS.md`), on the map since November; none of these |

## Its double walls (24 December, 17:00 UTC)

**The case.** Where two bays of a hall meet, each brings a thin wall (6 cm) and the two stand back to back; there are 96 such pairs on the campus, and all
of them are to stay (owner, oversight list). Today's middle had 15 of them. The Barracks Centre left them out and I hadn't noticed: twelve pairs had one
half left, against the bays beside it, and three were gone. The Capacity session counted it (`wip/stj-capacity`, `a973595ff`, `pairs.ts`). It
matters: a bullet through half a wall loses half as much.

**Twelve are back,** `patches/barracks-end-walls.patch`: the middle brings its own end walls, twelve blocks at the end of its parts (169 to 180), in the same places,
as thick and of the same plaster as today's. The wash basin by the west wall moves 5 cm into its room on each floor, or it would stand in the new wall. A test holds
it: three floors, both ends, either side of the corridor, each wall on the piece's own edge, no furniture inside one. It fails without the walls and
fails with the basins at their old place.

**Three can't be without changing what the owner approved.** They stood at x −108, between the two middle cadets' rooms of today, one on each floor. In the approved
layout those two rooms are one office, 8 m wide: the wall would cut it in two, between its windows and through its desk ([one
picture](../../verify/2026-12-24-pryce-middle/7-three-walls.jpg)). No other wall takes its part: the office's own two walls, at x −104 and −112, stand there
today as well, single and 12 cm thick. To a bullet they are what a pair is: one surface, 12 cm of plaster, measured on all three floors on both maps.

**The owner has decided** (24 December, about 19:17 UTC, through lane B's lead): the wide offices stay, on all three floors, with 93 of the 96 double walls.
That is an exception for this hall alone; everywhere else all pairs stay. In the same answer they asked for the hall to "look good and work": what looks good
and plays well comes before being true to the reference. What follows from it is being built (`STATUS.md`, row 2).

| Checked with the walls back | Result |
|---|---|
| Double partitions, by the Capacity session's own script | 93 of 96, no half left over |
| Bodies in three sizes between 49 places in the hall | 14,112 of 14,112 arrive |
| All ways on the finished map | 1,888 of 1,888, every one to the centimetre as long as with the piece as it was, without these walls |
| Map check, traps for bots | 3 known notes, 0 traps |
| Tests of the pieces (barracks, part index, rooms, treads, expanding, lighter rooms, slim doors) | 97 of 97 in nine files |

## What the map's list does, in its order

1. Today's middle out, the new one in its place.
2. The walk to the door, two spruces and two banner lamps moved 4 m, before the arch.
3. A low wing on the west end, one floor high, with two round arches to the lawn and a dark double door.
4. Windows on both blank ends (an option the end bays have).
5. Three panes in the bay window.

The shut rooms upstairs keep their furniture and their walls (an earlier list took them out for room; it isn't needed any more).

**Rooms outside this hall that change** (by `draft-old-pieces-out.json`, which lands first): Aldergrove's entry (a rug and two pot plants), its corner lounges on two floors (a pot plant
each), its washrooms on two floors (two toilets each); DeVarne's entry halls on the second and third floor (a rug each); the
gym's washroom and the pool's locker rooms (two toilets each). The pot plants are our own (`kit.plant.potted`, in `patches/capacity-pieces.patch`). Each new piece stands in the old one's place, about as large;
no way changes by more than 1 cm, and none of them stops a shot today's would let through or the other way round.

**Numbers of parts these lists hide** (a hide step names a copy's parts by number, so whoever adds to one of these set
pieces adds at its end; and lane A's later replacements shouldn't count on these parts):

| Set piece | Copies and hidden parts |
|---|---|
| `dorm_corner_bay` | `setpiece_c35wf9iphd`, `setpiece_gnormrx3xx`: 51, 55 (the chapel's list), 57, 58, 60 |
| `dorm_entry_bay` | `setpiece_tb0jpttlgd`: 32, 37, 38; `setpiece_jskflel3oh`, `setpiece_0yc4cexu1k`: 32 |
| `gym_front` | `setpiece_ythybqd2qr`: 118, 119 |
| `pool_locker_wing` | `setpiece_n1ivu5wo3p`: 26, 37 |
