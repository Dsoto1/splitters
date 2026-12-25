# A new middle for the barracks halls: what it is, for lane A's review

23 December 2026, last changed on 24 December, evening. Written by the campus session. **The pieces are on main since 24 December, 19:54 UTC** (`5b25bd824b`; lane A has read them, all 134
browser tests green): the palette has them, **the map doesn't.** The owner has approved the look as pictured (24 December, 00:40 UTC, the oversight list) and decided the wide offices
(19:17 UTC), and placing it as the third step, after the chapel and the first buildings, once its checks pass (25 December, 02:01 UTC, same list); changes to other halls and publishing are separate decisions. No map format number, no change in the engine, no new model or picture.

**Three patches are newer** (below, "Offices, landings and washrooms"): `patches/pryce-offices.patch` and the small `patches/office-portraits.patch` are in lane B's second set of campus pieces
(`wip/campus-pieces-2`, `b553868a65`); `patches/pryce-details.patch` comes after them. `node tools/content/kitprops.mjs` and `pnpm content:rebuild` make the tables and locks.

The map's side of it is three lists of MapMaker steps, tried on a scratch copy: `draft-pryce-hall.json` (32 steps, SEED 11) and right after it `draft-old-showers.json` (19 steps, SEED 121) and `draft-old-showers-pool.json` (10 steps, SEED 122). They run after the
chapel's steps, the map's first buildings (`OLD_BUILDINGS.md`) and the lighter cadet rooms (`CAPACITY.md`, which gives the whole order). Thirty-three more, the swaps of old
pieces in other halls, stood in it until 24 December; they land earlier now, in `draft-old-pieces-out.json`.

Pictures, today on the left, the draft on the right, as the owner approved them on 24 December (three sheets: outside, inside, the other halls):
[the hall from outside](pictures/pryce-middle-front.jpg) ·
[the rooms in other halls where an old piece is replaced](pictures/pryce-middle-swaps.jpg). After the mends and with the
showers, High and Low: [docs/verify/2026-12-24-pryce-middle](../../verify/2026-12-24-pryce-middle/README.md). **As it stands now:**
[docs/verify/2026-12-24-pryce-offices](../../verify/2026-12-24-pryce-offices/README.md).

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
| and its end walls (`barracks-end-walls.patch`) | 60 | 11 | 95 | 15 |
| **with the choice "Two doors, furnished"** (`pryce-offices.patch`) | **60** | 11 | **100** | **20** |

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
and plays well comes before being true to the reference. What follows from it is below.

| Checked with the walls back | Result |
|---|---|
| Double partitions, by the Capacity session's own script | 93 of 96, no half left over |
| Bodies in three sizes between 49 places in the hall | 14,112 of 14,112 arrive |
| All ways on the finished map | 1,888 of 1,888, every one to the centimetre as long as with the piece as it was, without these walls |
| Map check, traps for bots | 3 known notes, 0 traps |
| Tests of the pieces (barracks, part index, rooms, treads, expanding, lighter rooms, slim doors) | 97 of 97 in nine files |

## Offices, landings and washrooms (24 December, evening)

**The case.** The owner kept the wide offices and asked for a hall that looks good and works. The wide office was its weakest room: one desk on eight metres of bare floor, and one door, so a dead
end, good only for whoever waited in it. The landings upstairs were bare white walls, the visitors' room by the entrance dim and half empty, and two spruces hid the windows beside the arch.

**The answer is a choice on the piece,** "Offices and landings" (`offices`). "One door, one desk" stays the default and is what it was, part for part; the map's list sets "Two doors, furnished". All new parts
stand at the piece's end, so no part's number changes.

| Place | What is there now |
|---|---|
| Every office | two halves: a desk with two chairs before it, on a rug, a board on the wall behind; a long table with six chairs, a chalkboard beside it. Its second door stands at the other end: in at one, out at the other |
| Ground floor | the duty officer's: orders, a lamp, a telephone, a cap on the desk, papers at every place, the ledgers and our flag furled on its stand |
| Second floor | the chart room, turned about, so that the desk stands at the other end: rolled charts, one large chart of islands nobody will find, a map between the windows, a blue rug |
| Top floor | the study: books on desk and table, a walnut bookcase, our crest behind the desk |
| Landings | second floor an honours board and a trophy case, top floor the officers' pictures over two benches, our crest: one knows the floor by its landing |
| Entrance | a rug and a lamp in the visitors' room, a lamp in the duty room |
| Outside | the two spruces stand a window further out: arch, crest and banners are free from the walk |

**An office is one prop,** `kit.room.office`, a room set like the cadets' (`content/kitprops/room.json`): three variants with the same boxes, made of a new desk group and a new table group
(`kit.school.desk_group`, `kit.school.table_group`; `tools/content/kit/office.mjs`), a board, and behind the desk our crest or an officer's portrait between two plaques. It does not break, so the cover in the middle of the room stays. 1,572, 1,574 and 1,377
triangles near, 686 to 699 further off, 188 to 226 from afar; 166 to 181 KB a file. Rug and lamp stay things of their own.

**The portraits are painted ones** (`patches/office-portraits.patch`, 24 December, 22:20 UTC, after the offices' patch): the first pictures showed a nearly black silhouette on the ground floor's office wall and on
the second floor's landing, the honours board's oldest look, a hole on a white wall. Now an officer with a cap hangs on the ground floor, one in white in the chart room, the old bearded one on the landing: two more
looks at the end of `kit.sign.honours`, nobody's likeness, no writing. A test keeps the black one out of the furnished offices and gives each office another face.

**Five details of the middle, mended after a second look** (`patches/pryce-details.patch`, 24 December, 23:43 UTC; one piece and two tiles, parts changed in place, none added or renumbered, no block, prop, kind or light more):

| Where | What was odd | Now |
|---|---|---|
| The stair | pale steel rails, where every other stair of the campus has black ones; bare pale boards along the flights | wrought iron; a walnut board along each flight |
| Under its upper flight | a plain yellowish slab over the second floor's landing | plaster, like the ceiling beside it |
| The arches in the hall | made for a taller room: under a ceiling of 3.5 m their ring of stones was cut off, only its two feet showed | the arch sits half a metre lower, with its whole ring and keystone. 5 m wide as before, 2.8 m high at its crown, 2.2 m at its feet |
| The doors of the officers' homes, second and top floor | the open leaf stood against the rail of the stair hole | doorway and leaf 1.3 m further along the wall, clear of the rail |
| The top floor's bay window | a dark strip under the lights: an oak seat, hidden behind a couch | a plastered seat with a red cushion; the couch stands at the west wall and faces the hearth |

**What was chosen differently, and why.** The long table is 2.1 m and not 2.4, and the bookcases are narrow ones: so the largest body gets round desk and table. No cabinet under the map: it would have
closed the way along the windows. The second door costs one leaf, a prop, on each floor and no block: the wall between office and corridor is one block with four doorways now.

**The new kind of prop is paid for by an old one** (`draft-old-showers.json`, `draft-old-showers-pool.json`): the campus's twelve old showers, the last washroom pieces of another pack, make room for six pairs of our own stalls (`kit.sport.fittings`, `showers`),
two in Aldergrove, two in Wexcombe beside the clock tower, two in the pool's locker rooms, as Harlan Pryce's washrooms have them already. That family stops nothing by itself, so a thin partition block stands in every
drawn one that stands free: a body and a shot are stopped where the old showers stopped them. Six props come free by it.
**The pool has a list of its own** because the Athletics session's new locker wing brings its own stalls. Harlan Pryce goes on the map before the gym, so its landing takes all three lists: `draft-pryce-hall.json` (32 steps,
`SEED=11`), `draft-old-showers.json` (19, 121) and `draft-old-showers-pool.json` (10, 122). Without the last one the map stands at 121 kinds of prop, one over the limit; with it at 120 (2,780 blocks, 1,443 props). The gym's
landing begins with `draft-old-showers-pool-off.json` (one step, 123), which takes the pool's stalls out again. Tried in that order on 25 December, 00:32 UTC: nothing is refused, no landing goes over a limit (`CAPACITY.md`).

**Two pairs of stalls could hold a large player fast; mended on 25 December.** The game keeps 2 cm between a body and everything it walks beside, so the largest one, 94 cm wide, sticks between two walls 94 to 98 cm apart.
Bodies let loose for twenty seconds found two such places: one of 144 beside the partition in Wexcombe's stall, one to two of 144 in the mouth of the wider stall in each of Harlan Pryce's washrooms. There a player
gets away only crouched and jumping (18 of 48 tries, in Wexcombe 2 of 48), by no other way of moving.
In Wexcombe the partition is 3 cm thicker toward the wall (`draft-old-showers.json`, two steps changed); nobody of that size gets into 92 cm. In Harlan Pryce the pair of stalls stands 2.5 cm further along in the piece itself
(`patches/stall-gaps.patch`, six numbers, no part more; it comes with the third set of pieces, or with Harlan Pryce if that lands first): one stall is 1.00 m wide now, which the largest body walks into and out of, the other 0.92. The search for narrow gaps finds none in these
washrooms any more, and with the seeds that had caught somebody nobody is caught. The usual body and the small one had room before and have it now.
**The same patch moves one sofa by 4 cm** (since 25 December, 04:54 UTC): beside it, on the ground floor by the room's wall, 94 cm stood open, the largest body's own width. Nobody was caught there (the Athletics session found the place);
it is 90 cm now, and a test holds it.

**Found on the way, mended in the same patch:**

- **Furniture stood in, or hidden behind, a closed end wall.** Where an Admin Bay ends a hall (DeVarne's basement today, `setpiece_p14lhym3jh`), its end wall is 44 cm thick, and bookcases, benches and pictures of six
  of its room kinds hung on the place where the thin wall stands otherwise: half in the wall or out of sight. With the closed end they stand 44 cm further in now (22 parts, each with a twin at the end of the piece).
- **Two things shimmered:** the new chairs' top rails ended in one plane with their posts, and the duster on the chalkboard's ledge had its felt drawn inside its wood. Both are apart now, and the chalkboard is
  off the list of known cases (`tools/content/test/kitprops.test.mjs`).

| Checked | Result |
|---|---|
| Bodies in three sizes between 55 places in the hall | 5,940 of 5,940 arrive, each size |
| Round the desk, round the table, in at one door and out at the other, both ways, three floors | 18 of 18, each size |
| The three washrooms with new stalls | all 540 walks of small and standard bodies arrive, and they step into every stall and out; the largest body is wider than a stall, as it was wider than the old ones |
| Bots | a way between all 55 places (2,970); all 1,888 ways on the map found, 1 cm longer in the mean, 8 more than 5 m longer (none to a flag; at most 10.2 m on 277), 2 shorter; flag to flag 257.73 m both ways |
| Double partitions | 93 of 96, no half left over, as decided |
| Map check, traps for bots, hairlines | 4 known notes, 0 traps, 0 hairlines |
| Tests of the pieces | campus 61, rooms 39, expanding 23, kit 104, generator 17, play 13, check 7, part index 1, coverage map 11 with its step (`steps-pryce-offices-coverage.json`, SEED 26): all green; both type checks clean. Once more with the five details in (24 December, 23:54 UTC): campus 71, treads 5, play 13, tiles 14, coplanar faces and headroom 214, expanding and part index 25, pieces 63, paint 75, rooms 83, kit 104: all green |

## The third set: a corridor's own paint, the teacher's desk (25 December)

Asked for by lane B's lead (03:02 UTC). Two patches, each by itself, for lane A to read, because `academy.json` is theirs: `patches/corridor-paint.patch` and `patches/teacher-desk.patch`.
[The page with pictures, checks and what to run when they land](../../verify/2026-12-25-third-set/README.md).

- **The cadets' corridors take their hall's colour** by one click in MapMaker, for no block. White until somebody paints them, and no list and no map does that today. `draft-corridor-colours.json` (87 steps, `SEED=136`)
  is the proposal that uses it, after `draft-hall-colours.json`.
- **The teacher's desk** in the classroom bays stands across the corner by the hall instead of 26 cm from the board. The parts keep their numbers, so Brennock's lists stay as they are.

## What the map's list does, in its order

1. Today's middle out, the new one in its place.
2. Its choice "Two doors, furnished" (above).
3. The walk to the door and two banner lamps moved 4 m, before the arch; two spruces a window further out.
4. A low wing on the west end, one floor high, with two round arches to the lawn and a dark double door.
5. Windows on both blank ends (an option the end bays have).
6. Three panes in the bay window.

Then `draft-old-showers.json` and `draft-old-showers-pool.json`: the old showers hidden, our stalls and their partitions in their place.

### How it lands: the third landing, after the chapel and the first buildings

The owner has approved placing it as the third step, once its checks pass (25 December, 02:01 UTC, oversight list); it isn't on the map yet. On main before it: the second set of pieces with the three patches named at the top; the small `patches/stall-gaps.patch` comes with it (the script below takes it along).

| | List | Steps | `SEED` |
|---|---|---|---|
| 1 | `draft-pryce-hall.json` | 32 | 11 |
| 2 | `draft-old-showers.json` | 19 | 121 |
| 3 | `draft-old-showers-pool.json`; out again with the gym (`draft-old-showers-pool-off.json`, one step, 123) | 10 | 122 |

**In one command** (a minute; tried on top of the two others, 25 December): `bash docs/map-briefs/st_johns/scripts/landing.sh <a checkout of main> pryce`, from a checkout of this branch. It stops if its lists change
anything else than they did on the map these checks were made on, and writes the map, both records, the lists under the next free step numbers and the changelog's line. It commits nothing.

The result, with the tennis court's fence on the map since the chapel (25 December, 03:50 UTC): 2,782 solid blocks, 1,444 props, 120 kinds of prop, 221 lights, 258 tiles; the content number the Capacity session's counter gives it
is `9b5f34d45962` (`f8795200bcff` without the court: 2,780 blocks, 1,443 props, 119 kinds). 93 of the 96 double partitions stand, as the owner decided. MapMaker's audit finds no trap, and every start's way to every goal
is there (1,888 of 1,888), in the mean as long as before this step: 17 more than 5 m longer, 21 more than 5 m shorter.

**Afterwards, one step,** the first of the small mends (`draft-small-mends.json`; alone in `draft-pryce-pier.json`). In the low west wing's back corner a strip of smooth cream stone shows over the red cap of the old hall's buttress (the Capacity session's find). It is the wing's own corner pier; the step gives it the walls'
rough stone ([before and after](../../verify/2026-12-24-pryce-offices/5-wing-pier.jpg)). It isn't in this landing, whose maps are checked as they are (lane B's lead, 25 December, 08:42 UTC). The little red cap itself stays: it belongs to the old wall.

**In the same commit:** the two records every map step rewrites (`paint-looks.ts --write`; `UPDATE_PART_INDEX=1` with `setPiecePartIndex.test.ts`), the picture of `setpiece.barracks_centre` in MapMaker's palette (`pnpm content:rebuild`, because of the stalls' mend) and a line in `CHANGELOG.md`, for example: "St. Jasper's
Military Academy: Harlan Pryce has a new middle, a round arch and a bay window outside, a hall with a straight stair inside, furnished offices with two doors each, and showers in the washrooms." The stairs' test
that walked the old middle is mended in the second set already (`patches/bot-stairs-test.patch`). The menu's picture doesn't show this hall. Browser flows that follow this map: `ipad`, `warmvariants2`.

**Tests.** Every unit test that reads this map was run with this landing's map in its place, on top of the two others and on the second set of pieces (`abf130824`, with both shared cures of the second landing; 25 December,
02:51 UTC): 54 files. 52 pass as they are; the two others, `paintLooks` and `setPiecePartIndex`, pass once their records are written anew. The content check passes whole. The stalls' mend came a moment later:
with it all 1,888 ways are there, no trap, and the campus pieces' own tests pass (71 of 71).

**In MapMaker's own page:** all three lists were taken there step by step, on the browser's own result of the chapel and the first buildings (25 December, 00:28 to 00:55 UTC). Nothing was refused and the
map is the same, but for the generated names and the six stored path heights of the first buildings' new walks, which change nothing one sees or walks on (`OLD_BUILDINGS.md`).

The shut rooms upstairs keep their furniture and their walls (an earlier list took them out for room; it isn't needed any more).

**Rooms outside this hall that change** (by `draft-old-pieces-out.json`, which lands first): Aldergrove's entry (a rug and two pot plants), its corner lounges on two floors (a sofa, two armchairs
and a pot plant each), its washrooms on two floors (two toilets each); Wexcombe's entry halls on the second and third floor (a rug each); the
gym's washroom and the pool's locker rooms (two toilets each). The pot plants are our own (`kit.plant.potted`, in `patches/capacity-pieces.patch`). Each new piece stands in the old one's place, about as large;
no way changes by more than 1 cm, and none of them stops a shot today's would let through or the other way round. **Only in the two lounges it is otherwise**
(24 December, 22:04 UTC): rug, sofa and armchairs stand round the hearth instead of 7 to 10 m from it. In the old places our own armchairs, broader than the old
ones, left the bots no way to the hearth's half; the Capacity session found it. Now they reach every room they reach today.

**Numbers of parts these lists hide** (a hide step names a copy's parts by number, so whoever adds to one of these set
pieces adds at its end; and lane A's later replacements shouldn't count on these parts):

| Set piece | Copies and hidden parts |
|---|---|
| `dorm_corner_bay` | `setpiece_c35wf9iphd`, `setpiece_gnormrx3xx`: 51, 55 (the chapel's list), 57, 58, 60; by the showers' list 62, 63; `setpiece_ibntkot7vo`, `setpiece_zw3189sk6p`: by the showers' list 37, 38 |
| `dorm_entry_bay` | `setpiece_tb0jpttlgd`: 32, 37, 38; `setpiece_jskflel3oh`, `setpiece_0yc4cexu1k`: 32 |
| `gym_front` | `setpiece_ythybqd2qr`: 118, 119 |
| `pool_locker_wing` | `setpiece_n1ivu5wo3p`: 26, 37; by the showers' list 24, 25, 35, 36 |
