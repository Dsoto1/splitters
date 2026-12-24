# Room on the campus, every room furnished

24 December 2026, campus session. **DRAFT, NOT APPLIED; everything here was tried on copies.** The owner's decision of that
day (oversight list, 00:50 UTC): keep the campus fully furnished; every room one can walk into must look equipped for its
purpose, with clear paths and each building's own details; repeated pieces may be combined only if they keep their detail and
their play; only what players can neither reach nor see and what has no effect on play may go; today's limits and map format
stay. DeVarne changes only in one piece, with all its furnishings, never as an empty shell.

## The result

Counted on the finished map, one list after the other on one copy, **every partition standing (A8 stays held) and nothing
hidden anywhere**:

| | Today | The chapel | + the first buildings | + lighter cadet rooms | + Harlan Pryce's middle | + DeVarne, furnished | Limit | Left |
|---|---|---|---|---|---|---|---|---|
| Solid blocks | 3,074 | 2,995 | **3,100** | 2,815 | 2,801 | **2,725** | 3,000 | 275 |
| Props | 1,464 | 1,494 | 1,498 | 1,258 | 1,267 | **1,314** | 1,500 | 186 |
| Kinds of prop | 120 | 120 | 118 | 119 | 117 | **118** | 120 | 2 |
| Lights | 171 | 191 | 208 | 208 | 214 | **214** | 256 | 42 |
| Draws, MapMaker's estimate | 131 | 131 | 129 | 130 | 127 | **128** | 136 | 8 |
| Size of the file | 545 KB | 631 KB | 774 KB | 775 KB | 792 KB | **793 KB** | 3 MB | |

So everything drafted so far fits together under today's limits, with room left for the other halls. The first buildings alone
don't fit: they need the lighter cadet rooms before them or in the same landing. DeVarne alone doesn't fit either (1,541 props,
126 kinds); it comes after the others.

| List | Steps | What it does |
|---|---|---|
| `draft-capacity.json` (`SEED=61`) | 32 | the dorm copies in Aldergrove, Wexcombe and Harlan Pryce take the lighter choices of their piece |
| `draft-devarne-rooms.json` (`SEED=71`) | 14 | DeVarne's 14 hall bays in one change: thirteen rooms furnished for their work, paintings in six halls' frames, its cadet rooms in their lighter pieces |

The pieces come as a patch for lane A's reading (section 6).

## 1. The cadet rooms: the same rooms, fewer things

136 of the campus's 148 cadet rooms hold the same things in the same places. Two choices are new on the four dorm bays, each a
**third** value of an option they have already (the first two stay as they are, so no map changes by itself):

- **`furniture: set`**: the bunk with its chests, the pair of desks and the closet fronts of a room are one prop,
  `kit.room.cadet`. It is not a new, plainer room: the model is put together from the finished models of those pieces, each where
  it stood, at each of their own levels of detail, each with its own grain of wood, and its collision is their own boxes. The sink
  stays a prop of its own (enamel, another surface). A mirrored bay needs the mirrored room, `kit.room.cadet_mirrored`.
- **`roomDoors: slim_room`**: the thin walls of two rooms side by side are part of the floor's tile (`core.room_pair`) instead of
  ten blocks a bay, in the same places and of the same plaster and wood. Section 3 measures it apart from the furniture, because
  it is only worth having if more than the counter falls.

### What stays exactly as it was

| Asked | Result |
|---|---|
| The solid boxes a match is played on (walls, floors, furniture; size, place, material) | 14,864 before and after with the chapel, 15,768 with the first buildings too: every one the same, the furthest corner off by 0.00 mm |
| 200,000 shots from random places at random points in and round every dorm bay: what they strike, what it is made of, where they come out | 199,974 the same. 13 differ and 13 were too short to count: 12 of the 13 strike a face two walls share, one an edge between two triangles, where rounding decides |
| Ways from every start to every flag, hill, pickup and turret | 1,888 of 1,888, the largest difference 0.0 m |
| The same match twice, tick by tick, 24 bots | the same in every tick: two free-for-alls of 3,600 ticks, one capture the flag of 5,400. The test can fail: with every set taken away the matches part at the first tick |
| Does anything in play read the furniture piece by piece? | no: none of it breaks, hides a player, opens or carries a prompt. Breakable things, sandbags and bushes are read by kind, and none of them is in the set |
| Indoor light on the furniture | the same: every piece and every set counts as indoors |

### What one sees

*Still to come: matched pictures from the door, the window, across the hall, from outside at 4 and 26 m and from the lawn, on High and Low.*

One thing changes from far away, and it goes the other way than feared: a prop takes a simpler model only when it is small on the
screen, and one big piece stays large on it longer than its small ones did. So a room seen through its window keeps its full
detail from further off than today.

## 2. DeVarne, furnished

The hall's 14 bays hold 342 solid blocks and 150 props on the map today (and 32 breakable panes, which the map's count leaves
out). Furnished they hold **266 and 197**: 76 blocks fewer, 47 props more. On the finished map that is a net saving of 76 blocks,
and the props come out of what the cadet rooms free.

Today the thirteen offices one can walk into are the same room: a desk, a chair and a bookcase in 8 × 6 m. Each now has a
purpose, from pieces of our own, most of which the campus has already. (The two receptions with the crest in the floor stay as
they are; the five offices whose doors are shut stay shut.)

| Room | Where | What stands in it |
|---|---|---|
| Registrar's office | ground floor, and twice on the second floor | two walnut desks with their chairs, a wide bookcase, a filing cabinet, a chair for visitors, an officer's portrait, a bin |
| Commandant's office | second floor | a dark desk on a red carpet, a leather armchair, two chairs for visitors, a bookcase, a trophy case, a portrait, the honours board, the academy's flag |
| Meeting room | basement, ground floor, second floor | the long table on a blue carpet, a screen, a lectern, a bookcase, two portraits, the flag |
| Waiting room | ground floor, beside the reception | two leather sofas and an armchair round a blue carpet, a trophy case, a portrait, three paintings, a chair, a bin |
| Records office | twice in the basement, once on the second floor | three filing cabinets, one of them free in the room, an archive's bookcase, a clerk's desk with its chair, the honours board, a bin |
| Duty office | basement and ground floor | a desk with its chair, the key board, a filing cabinet, a rack of drill rifles, a wall map over two chairs, a bin |

**The paintings.** The halls' frames held a plain coloured canvas. `kit.school.pictures` puts three painted ones in their places:
officers of the academy, or a lake, a ship and a lighthouse. Painted by our own generator; nobody real.

**Clear paths.** From every door to the windows a lane two metres wide stays free, nothing solid stands within 1.5 m of a door, and
a bot reaches every open spot of every room in every turn of the piece (a test).

*Still to come: the matched pictures for the owner (the offices, the hall, through the windows).*

What changes in play there, as with any new furniture: there is something to stand behind in rooms that were nearly empty. Desks,
chairs, sofas and bookcases break as they do elsewhere; cabinets and tables don't.


## 3. What gets cheaper, and what doesn't

The number of solid blocks is a counter. What it stands for is mostly the time the bots' floor takes to build, so a saving counts
only where a measurement falls. One machine, nothing else running, three runs each:

*Still to come: the table (solid boxes after the physics has joined them, the time for the bots' floor, load, memory, draws and
triangles), for every list and for the walls in the tile apart from the furniture.*

Said plainly: **the cadet rooms' inner walls become cheaper to store and to load, not cheaper for the bots' floor.** The floor is
built from the same boxes, so its time stays. What really falls is the number of things in the map, its size as played, the
page's memory and the time to load.

## 4. Tried and left out

- **Hiding what nobody sees.** I had counted 13 such blocks. Tried from every place a body fits within 45 m, with every door, window
  and piece of furniture taken away: six can't be seen from anywhere (two steps under the lawn at the Gable Annex, four footings
  under the chapel's floor), **seven can** (three pieces of DeVarne's green basement floor, four ceiling boards in the chapel's
  aisles). None is hidden now; six blocks are not worth a list. `draft-old-buildings-room.json` is gone.
- **The 96 double partitions (A8).** They stand. Taking one away changes what a bullet through the wall does.
- **Longer boxes in place of neighbours in one line.** 516 pairs of blocks could be one longer box. Nearly all are neighbours in
  two copies of a bay, or lie in buildings of the Build tool; and the game's physics joins such boxes by itself already. Nothing to win.
- **The Admin Bay's walls in a tile.** Its door stands to one side, and a tile in a piece that can be mirrored must be its own mirror
  image.
- **Harlan Pryce's shut rooms upstairs** keep their furniture and walls. An earlier list hid them for room; it isn't needed.

## 5. How much the next halls need

Rough lines, for the order of the work; 275 blocks, 186 props, 2 kinds and 42 lights are free with everything above in place:

| Hall | Blocks | Props | Kinds | Lights |
|---|---|---|---|---|
| Ravelstone: a middle like Harlan Pryce's, windows on its blank ends | about −15 to +20 | about +10 | 0 | +6 |
| Brennock: 13 of its 23 classrooms by purpose, none left bare | 0 | −17 | +1 | 0 |
| Aldergrove: the long front's three upper bays as large rooms behind arched windows, its main doors (drafted) | about +12 | about +12 | 0 to 1 | 0 |
| Gym and pool, Wexcombe, Lantern Hall | about +20 | about +15 | +1 | +2 |

**Kinds of prop are the tight one now** (118 of 120). The seven kinds of the Kenney and Quaternius packs still on the map leave it as
their in-house pieces come, one for one, so they free nothing; a new kind should replace an old one.

## 6. For lane A

The patch, `patches/capacity-pieces.patch`, comes with the next commit, when all neighbouring tests have run.

- **Third values on two options** (`roomDoors: slim_room`, `furniture: set`) of `setpiece.dorm_bay`, `dorm_bay_closed`,
  `dorm_corner_bay`, `dorm_entry_bay` and of the new `barracks_centre`; parts only added at their ends.
- **One new tile,** `core.room_pair`, its own mirror image.
- **A general generator,** `tools/content/kit/set.mjs`: several finished kit pieces as one prop, for any room that repeats.
- **`kit.room.cadet` and its mirrored twin,** two variants each (lived in, empty), 138 to 163 KB a file; the size limit is raised
  for this kind only (`maxBytesByKind`). Your conditions of 24 December 01:13: *one material for bullets*: every piece in the set is
  wood today (the enamel sink stays a prop of its own); *the same rounds from several sides*: 1,600 a piece, plain and mirrored, from
  sixteen sides, in the tests, and the 200,000 above; *the same boxes and the same bots' map*: above; *names any map can use*: yes;
  *in `farLooks`*: the set's far levels are its pieces' own far looks, already baked, so it isn't baked a second time; *the tile only
  if what is measured falls*: section 3.
- **The offices** as choices of the Admin Bay and of the Admin Entry Bay's north room; the first choice stays today's room to the last
  block. **One of your conditions is not kept, on purpose:** a choice may hold more props than today's room (seven to ten things
  instead of three), because the owner wants every room equipped. None holds a solid block more.
- **The Admin Bay's eighth option,** `pictures`; eight is the most a piece may have.
- Tests: `setPieceLighter.test.ts` (the same boxes, the same rounds), `setPieceRooms.test.ts` (every choice of every room), `stairTreads.test.ts`
  (treads of 0.42 m and more, the stair on whole cells of a map), `kitprops.test.mjs`.

## 7. The order

1. The chapel's map step (its pieces are on main).
2. Lane A's reading of these pieces, of the four step kinds and of Harlan Pryce's middle; then the pieces, on their own.
3. The map: the first buildings together with the lighter cadet rooms; Harlan Pryce; DeVarne's 14 steps as one change. Each with
   its pictures to the owner first, its steps in the browser's MapMaker, the ways, and a phone's cost.
