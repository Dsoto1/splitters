# A new middle for the barracks halls: what it is, for lane A's review

23 December 2026. Written by the campus session. **Nothing of this is in the game. The owner has approved the look as pictured**
(24 December, 00:40 UTC, the oversight list); the pieces wait for lane A's reading, and the placement, changes to other halls and
publishing are separate decisions. The pieces stand in a throwaway checkout. `patches/hall-pieces.patch` holds their sources and
tests; it applies to main since the chapel's pieces are there (`9f8429ea4`) and only adds lines. `pnpm content:rebuild` then makes the
tables and locks. No map format number, no change in the engine, no new model or picture.

The map's side of it is `draft-pryce-hall.json`: 63 MapMaker steps, tried on a scratch copy. They run after the chapel's 212 steps,
the map's first buildings (`OLD_BUILDINGS.md`) and the lighter cadet rooms (`CAPACITY.md`).

Pictures, today on the left, the draft on the right: [the hall from outside](pictures/pryce-middle-front.jpg) ·
[the rooms in other halls where an old piece is replaced](pictures/pryce-middle-swaps.jpg).

## The three pieces

| Piece | What it is | Size | Boxes |
|---|---|---|---|
| tile `core.hall_front`, "Hall Front (3 floors)" | the middle of a long stone hall's front: a round arch 4.4 m wide, a band of eight small windows over it, a bay window on the top floor, its own higher battlement | two cells wide, one deep, three floors; nothing of it stands past its own two cells, the neighbours' fronts go on from there | 455 |
| tile `core.stairs_side`, "Side Stair (3 floors)" | two straight flights, one over the other, along one side of a hall; the rest of every floor stays free | one cell, three floors | 201 |
| `setpiece.barracks_centre`, "Barracks Centre (3 floors)" | the whole middle of a barracks hall: front, entrance hall, stair, and on every floor an office, a washroom and two cadets' rooms; over the entrance two officers' homes | 2 × 3 cells, three floors | 726 as played, of them 236 of its furniture |

**It fits where today's `setpiece.hall_centre` fits:** the same six cells on the same three floors, and the same twelve mouths to
the bays beside it, side, cell and floor alike. The one difference is the front door: today's stands in the right-hand
front cell, the arch in the middle, across both.

| One copy | Blocks | Tiles | Props | Lights |
|---|---|---|---|---|
| today's Hall Centre | 72 | 16 | 67 | 10 |
| the Barracks Centre | 45 | 11 | 86 | 15 |

**Whose furniture:** our own kit, but for six toilets (`prop.hh_toilet`, a household piece the map has already, not made
in-house). They give way when lane A's toilet comes. The showers' place in the washrooms is left empty until there is
a shower stall of our own (`kit.sport.fittings`, a variant of its own, as agreed); nothing else waits for it.

## What lane A asked for

| Asked | Answer |
|---|---|
| the same footprint and ports as today's Hall Centre | yes, but for the front door (above) |
| only our own pieces | yes, but for the toilets (above) |
| its step on the coverage map in the same patch | `steps-pryce-coverage.json`, one step, after the chapel's list; `coverageMap.test.ts` 11 of 11 with both |
| bots sent up its stair, as on the turret | the test walks them through every room of all three floors and up both flights, in all four turns |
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
- **The limits,** counted after the lists before it, every partition standing: 2,801 solid blocks of 3,000, 1,267 props of 1,500, 117
  kinds of 120, 214 lights of 256 (`CAPACITY.md`).
- **On the copy with every list on it** (24 December, every partition standing, DeVarne furnished): all 1,888 ways are found, 0.18 m
  shorter in the mean than with the chapel alone; one of 84 to a flag and two of 123 to a hill get more than 5 m longer, at most 9.2 m.
  Flag to flag 257.73 m both ways.

## What the map's list does, in its order

1. Today's middle out, the new one in its place.
2. The walk to the door, two spruces and two banner lamps moved 4 m, before the arch.
3. A low wing on the west end, one floor high, with two round arches to the lawn and a dark double door.
4. Windows on both blank ends (an option the end bays have).
5. Three old kinds of prop go from the whole map, to stay inside 120 kinds: see below.
6. Three panes in the bay window.

The shut rooms upstairs keep their furniture and their walls (an earlier list took them out for room; it isn't needed any more).

**Rooms outside this hall that change:** Aldergrove's entry (a rug and two pot plants), its corner lounges on two floors (a pot plant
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
