# The map's first buildings, made again: the draft

23 December 2026, campus session. **DRAFT, NOT APPLIED.** The owner asked for a simple refresh of the old parish church, the
hall and the health centre south of Tamarack Street and all the neighbourhood houses (23 December, 20:14 UTC), with room for
extra touches of ours that serve play. **The owner has approved the look of all nine, as on the four picture sheets** (23
December, 23:49 UTC, recorded in the oversight list) **and placing them all together after the chapel, once that step's checks
pass** (25 December, 02:01 UTC, same list). Nothing here is on the map yet. Publishing stays the owner's.

## The pictures

Game pictures, today on the left, the draft on the right, the same camera and the same afternoon light:
[the old parish church](pictures/old-1-church.jpg) · [the neighbourhood houses](pictures/old-2-houses.jpg) ·
[the health centre and the hall](pictures/old-3-health-hall.jpg) · [the new rooms from inside](pictures/old-4-inside.jpg)

## What it is

Nine buildings and a belfry made with MapMaker's own Build tool, at the old ones' places and in their footprints. **One small new
piece, no map format number:** a pair of pews with room to walk between them (`patches/pew-pairs.patch`), which the chapel's new layout uses too.
Two lists: `draft-old-buildings.json` (602 steps, `SEED=31`), run on main's map, which has
the new chapel since 24 December, takes the old boxes and their things away and builds the new ones, with a first piece or two of furniture in
each; `draft-front-rooms.json` (178 steps, `SEED=91`) equips every room for what it is, and sets six old things beside the new buildings on their ground again.

**By themselves these buildings don't fit,** twice over. They bring 128 solid blocks more than they free, so the map with the chapel's new layout and them
has 3,047, forty-seven over its limit; that room comes from lighter cadet rooms in the halls, with nothing taken away
(`draft-capacity.json`, `draft-room-pair.json`). And the furnished rooms bring five kinds of prop the map doesn't have yet (plants, armchairs, cabinets,
painted pictures, wall maps and flags), which would make 125 kinds of 120 (found 24 December, 13:50 UTC, when the lists were run in the order they would land in);
that room comes from the last five old kinds of furniture in the halls, which give way to kinds the campus keeps, nearly all of them our own (`draft-old-pieces-out.json`; since 24 December, 23:45 UTC, it lands with the chapel, which goes first and needs it as well). **So these lists land together,
in the order of `CAPACITY.md`, "In which order they land".** An earlier version of this page made
the room by hiding 96 partitions that stand twice and 13 blocks "nobody can see". Both were wrong and are gone: a wall less changes
what a bullet through it does (the held list A8), and seven of the 13 blocks can be seen after all.

| Building | Was | Now | Blocks that go / come |
|---|---|---|---|
| **The old parish church** and its belfry (x 92 to 132, z −68 to −52) | painted boxes; inside, shop counters for pews, gravestones and a spruce standing on the floor | red boards with white corners, a slate roof on open trusses, pews one can walk between, altar and lectern, a stained window over the altar, a rose window over the door, lanterns; a belfry with a bell; headstones and two angels in the churchyard | 114 / 87 |
| **Six houses:** the farmhouse, the brick house, the cottage, the gable house and the long house on the north street, the rectory below the church | closed boxes without a door or a window | whitewash, red brick, blue boards, old brick, green boards, cream boards; porches, chimneys, painted front doors, sash windows; every room furnished (see "The rooms"); the long house has a garage | 36 / 319 |
| **The health centre** (x −60 to −32, z −148 to −128) | grey boxes, a flat roof, a couch and a media cabinet inside | fieldstone, slate gables, white tiles, a waiting room, a ward and a doctor's room, a green cross in the gable at either end | 85 / 60 |
| **The hall** (x −96 to −72, z −144 to −112) | grey boxes and a solid tower, five beds and shop shelves inside | fieldstone with battlements to the street, a tower one can enter, a lounge, a snack counter, a dining room, a white ceiling, a dark roof | 177 / 74 |

**Whose pieces.** Eight kinds that are neither ours nor allowed any longer leave this map for good: three shapes of gravestone,
the obelisk, the altar, a couch, a round table and a bed. Four more kinds of our own stand nowhere else on it and go too (a
checkout, a snack shelf, a stall counter, a media cabinet). Eleven kinds come. Nine are our own: headstones, angels, bell,
stained window, double bed, sofa, round table, the pair of pews, the car in the garage. Two are allowed third-party pieces with their record in
the content provenance: the ward bed and the bench in the health centre.

**Which house is the health centre:** the stone house between the hall and the tennis courts, x −60 to −33. If the owner meant
another one, it is one list less and one list more.

## The rooms

The owner's decision of 24 December: every room one can walk into must look equipped for its purpose, with clear paths. The approved
draft had a piece or two in each room; the second list adds 153, **all of kinds the campus already uses**, so no kind of prop, no block
and no lamp more. Together with the draft's own pieces:

| Building | Rooms | What stands in them |
|---|---|---|
| Farmhouse | kitchen and dining room, sitting room with a bed | stove, sink, fridge and two cupboards along the walls, a long table; a hearth, sofa, armchair and books round a red rug, a double bed beside a blue one, paintings |
| Brick house | sitting room and kitchen, a large bedroom upstairs | hearth, sofa and armchair on a red rug, a table with chairs on a blue one, stove, sink and fridge; upstairs two double beds, a desk, bookcases, paintings, a runner along the stair |
| Cottage | kitchen and sitting room, bedroom | hearth with a small sofa on a blue rug, cupboard, stove and fridge, a round table with two chairs; a double bed, a desk, an armchair and books on a red rug |
| Gable house | sitting room and kitchen, a large bedroom upstairs | hearth, sofa and armchair on a red rug, a kitchen with a small table; upstairs a double bed, a sofa and an armchair by the windows, bookcases, paintings, a runner |
| Long house | kitchen and sitting room, garage | a kitchen with a table on a red rug, sofa and armchair on a blue one, books, paintings; the car, three shelves of boxes, a workbench |
| Rectory | study, kitchen and bedroom | hearth, desk, globe and bookcases, a sofa and an armchair on a red rug; a kitchen along the wall, a table and a double bed on rugs |
| Health centre | waiting room, ward, doctor's room | a double front desk with its filing cabinet, four benches, plants, a green runner; five beds with cupboards between them, a shelf of bottles, the nurse's desk, a wash basin; at the doctor's a bed between bottles and books, a desk, a chair for visitors, a wash basin |
| Hall | lounge, snack counter, dining room, tower | two leather sofas and two armchairs round a red rug and a round table, the library's bookcases under the officers' portraits, a wall map, trophies, the honours board, a piano; the counter, the drinks and three small tables; three long tables, a sideboard, a second trophy case, the flag; stacked chairs in the tower, which has a lamp of its own now |

The low walls round the two open stairs are white boards now, not brick.

**Clear paths.** All 36 openings still work both ways and every pickup stands free. Straight before every outer door the way is clear for
3 m: three porches had a post right in front of the door (gable house, long house, rectory); it is two posts now, one on either side. All 1,888 ways are found; the furniture makes them
0.04 m longer in the mean. One start's way to the small health pack in the hall's lounge is 9.9 m longer (its next is 2.7 m), three
starts' ways to the quad bike beside the hall are 7 m shorter.

**The church's pews** (24 December). The approved draft had fourteen rows a side, 0.33 m apart, as the chapel has them today, where the owner found
that nobody gets into a row. Tried with the players' own movement, turning in from the aisle, both ways, walking and running: a small body came through 24
of 312 times, a usual and a large one never. Now there are eight rows a side, 1.8 m apart (1.18 m clear), an aisle along each wall and a way across, from one side door
to the other: **every row, every aisle, all three body sizes**; bots go across from door to door and round, as the rows themselves are narrower than the 2 m they want.

## Touches for play, each with its reason

| Touch | Why | What it does to the ways and the bots |
|---|---|---|
| Every house can be entered and has two ways out | today they are solid boxes: big shapes one can only run round | bots walk through all of them; nobody can be shut in |
| The brick house and the gable house have an upper floor with windows | a reason to go north: a view over the street | the nearest start is 17 m away and is seen from five of the brick house's eight upper windows, the next at 36 to 52 m; the tide flag at 117 m from one. **Measured, no shutters needed:** see "The start near the windows" |
| The church has two more doors on its north side, windows one can climb through, and a walk behind the iron fence | it had one way in; now it can't be held by one player | the two brick walks, which ended in the grass, lead to the new doors |
| The hall's two wings are joined by an arch; five doors | the short wing was a dead end | ways through instead of round |
| The health centre's west wing is open and has a door of its own | it was closed | a third way in |
| The large health pack lies in the health centre's ward, the explosive ammunition in the hall | each building has a reason to be visited, and the health pack lies where one looks for it | mean way from all starts: large health 209 → 202 m, explosive ammunition 195 → 213 m. The start inside the hall (`spawn_2927`) stands 3.7 m from the ammunition; today it stands 6.3 m from the large health pack. The ammunition serves only who carries a launcher, and none lies in the hall |
| The health centre's cobbled walk runs beside its west wall | it went through the new wall | none |

## What it costs

Counted on copies, every partition standing, the lists run in the order they would land in, on top of the chapel's new layout, with the second set of campus pieces, whose turrets are lighter (24 December, 23:55 UTC); the later halls are in `CAPACITY.md`:

| | Today | The chapel's landing, before them | **With these buildings, every room furnished** (all lists together) | Limit |
|---|---|---|---|---|
| Solid blocks | 2,939 | 2,919 | **2,763** | 3,000 |
| Props | 1,494 | 1,493 | **1,414** | 1,500 |
| Kinds of props | 120 | 119 | **120** | 120 |
| Draws, MapMaker's estimate | 131 | 130 | **131** | 136 |
| Lights | 191 | 191 | **210** | 256 |
| Tiles | 255 | 263 | **263** | 1,500 |
| Size of the file | 631 KB | 604 KB | **801 KB** | 3 MB |

### On a phone

Low, 844 × 390 (a phone held sideways), a finished build with lane A's tools and all the campus pieces, drawn in software: the counts are exact, the speed on
a real phone is not in them. 34 views from the same places on three maps (24 December): today's, today's with these buildings alone, and the finished campus with every
hall furnished:

| Mean of | Draws: today | with these buildings | the finished campus | Triangles, millions |
|---|---|---|---|---|
| two views over the whole campus | 358 | **390** | **448** | 1.24 · **1.32** · **1.39** |
| from the middle start | 361 | **305** | **335** | 1.25 · **1.07** · **1.09** |
| from the far start | 363 | **366** | **411** | 1.21 · **1.37** · **1.43** |
| five at and in the chapel | 250 | **273** | **304** | 0.92 · **0.96** · **0.97** |
| eight at and in these buildings | 118 | **132** | **150** | 0.48 · **0.52** · **0.54** |
| twelve at and in DeVarne | 236 | **257** | **299** | 1.10 · **1.16** · **1.21** |
| five at and in Harlan Pryce | 172 | **183** | **215** | 0.81 · **0.85** · **0.91** |
| **all 34** | **215** | **231** | **266** | 0.90 · **0.95** · **0.99** |

**Said plainly: a phone draws more, not less.** These buildings by themselves cost 7 in a hundred more draws and 5 in a hundred more triangles; the whole finished campus 24
and 10. The most in any view goes from 363 to 390 and to 451. Pictures in memory stay as they are (444 MB today, 443 after); the page's own memory lies between 717 and 836 MB today,
764 and 897 with these, 782 and 888 at the end. Measured before the church's pews were set apart and the last old pieces changed; that moves a few things, not the sums. How fast a real
phone draws it can only be told on one.

## What was checked, on a copy

**On the very map the five lists make** (24 December, 13:55 UTC, nothing hidden, on lane A's tools with the campus pieces): MapMaker's map check passes, no trap for bots, all 1,888 ways
found, 0.25 m shorter in the mean than today, to the flags 0.09 m shorter and none more than 5 m longer, flag to flag 257.73 m both ways as today. The table below was measured on earlier states of the draft
and is still right where it isn't corrected here; the start near the windows was tried with everything on the map, too (below).

| Check | Result |
|---|---|
| Every way a bot takes from each start to each flag, hill, pickup and turret | 1,888 of 1,888 found. Against the map with the chapel alone: 0.18 m shorter in the mean; to the flags 0.06 m shorter, one of 84 more than 5 m shorter, none longer; flag to flag 257.73 m both ways, as today |
| Places to get caught (`nav-audit`, and bodies of three sizes let loose) | none; the one that was there is closed ("How it lands") |
| MapMaker's map check | passes; its three notes are named under "Known" |
| The outer doors, walked both ways | 38 of 38 right |
| **Every opening, the arches inside too** (24 December, a stricter check) | 35 of 36 right at first: in the hall the drinks stood in the arch between lounge and café, and bots walked 31 m round. Mended, **36 of 36 right** |
| What stands straight before an outer door? (24 December, the lead's find) | a porch post, 1.9 m before three front doors. Mended: two posts, 2.4 m apart in the clear, in place of each |
| Things on the lawn round the new buildings (24 December, the lead's find) | the lawn rises with the church's new floor when the map is played, and its iron fence stood 10 to 45 cm too deep. Mended: every panel's foot 5 cm in the grass, as today. Nothing else sits differently by more than 7 cm |
| Every lamp and every pickup: does it stand free? (24 December) | the hall's middle lamp and the explosive ammunition sat inside the new inner wall. Mended, all free |
| Every square metre of the new floors: can one leave it? | yes, but for a few narrow squares beside beds, sofas and the front desk, which are too narrow for a bot and open to a player |
| The lawn against the floor, round every building | 1 to 9 cm below the floor, at the church 5 to 23 cm: no gap under a wall, no step too high |
| The steps in MapMaker itself, in a browser, on main's own code (`5b25bd824b`, 24 December, 20:01 to 23:38 UTC) | **the five lists of this landing and the rectory's repair, 895 steps one after the other, every room furnished: the same map as the step tool gives.** Only the stored heights of six new points on two roads differ, by 1 to 11 cm: what a click gives them. **Nothing one sees or walks on depends on them** (25 December, 00:42 UTC): these roads don't shape the ground, they are drawn on it wherever there is some, and the ground as played is the same at all 20,387 of its points. The church's taller tower (2 steps, a choice of its own) was taken after them: the same |
| Does anything cut through anything else? (24 December, the lead's find at the sign) | a walk round all nine, from the street and from the garden, 40 pictures. The health centre's cross stood in the cornice, half of it behind the moulding: it hangs in the gable now, clear of it. An oak grew through the end of the farmhouse's new porch roof, and two more reached over the eaves of the cottage and the long house: they stand 2 to 4 m further off. Nothing else |
| Pictures | 27 places, today beside the draft, by day; every one looked at |

## The start near the windows

The brick house's upper windows look at one start, 17 m away (`spawn_2924`, used in free-for-all). Four rounds of free-for-all matches, 24 bots,
five minutes each: 48 matches on the map as it is with the chapel, 72 with these buildings (24 with them alone and then with Harlan Pryce, DeVarne and
all furniture, too), the same seeds and settings in a round:

| | With the chapel alone | With these buildings |
|---|---|---|
| Arrivals, all starts | 9,169 | 13,374 |
| Hit within 5 s of arriving | 966 (10.5 %) | 1,487 (11.1 %): no difference one can tell from chance |
| Killed within 5 s | 81 (0.9 %) | 132 (1.0 %): the same |
| Arrivals at that start | 420 | 651 |
| Hit there within 5 s | 12 (2.9 %) | **52 (8.0 %)** |
| Killed there within 5 s | 2 | 5 |

**In these rounds that start was busier than before, and still a calm one** (newer rounds below don't show it any more). It was the calmest of the map's 41 starts; now twelve are calmer, and it
stays below the map's middle (10 %). Every one of the 25 hits there that were followed back came along a line that is just as open on today's map:
the new buildings uncover nothing. There is simply more fighting on that street, because bots can now go into the houses. Nobody was killed from the
upper floors in the first round's matches.

**Looked at again on 24 December, 22:20 UTC,** on main's own code (`5b25bd824b`): 24 more pairs of the same matches, today's map against this whole landing with every room furnished.

| | Today's map | With this landing |
|---|---|---|
| Arrivals, all starts | 4,533 | 4,486 |
| Hit within 5 s of arriving | 449 (9.9 %) | 424 (9.5 %) |
| Killed within 5 s | 38 (0.8 %) | 26 (0.6 %) |
| Arrivals at that start | 223 | 200 |
| Hit there within 5 s | 8 (3.6 %) | 9 (4.5 %) |
| Killed there within 5 s | 1 | 0 |

This time the two maps don't differ at that start by more than chance.

**And once more on the landings' final maps, 25 December, 02:58 UTC:** the chapel's landing against this one on top of it, with the second set of pieces, 24 pairs with fresh seeds.

| | With the chapel's landing | With this one on top |
|---|---|---|
| Arrivals, all starts | 4,596 | 4,560 |
| Hit within 5 s of arriving | 471 (10.2 %) | 439 (9.6 %) |
| Killed within 5 s | 48 (1.0 %) | 40 (0.9 %) |
| Arrivals at that start | 203 | 199 |
| Hit there within 5 s | 8 (3.9 %) | 4 (2.0 %) |
| Killed there within 5 s | 0 | 0 |

**So the finished version isn't busier at that start:** in the last two rounds, both with every room furnished, 13 of 399 were hit (3.3 %) against 16 of 426 before (3.8 %). The first four rounds' rise is not explained;
it hasn't come back. All six together: 65 of 1,050 (6.2 %) against 28 of 846 (3.3 %), under the map's 10 % either way.
**None of the shots came from a house** (fifth round). All of them came at ground level from the chapel's side of the street, 25 to 69 m away, and those they hit had already run 5 to 31 m from the start
toward the fight. Nobody was hit where they arrive. From the brick house's upstairs 23 of 343 standing spots (7 %) see somebody at the start; 5 to 8 m nearer the house it would be 3 to 7 spots. Moving the
start is one step, and it is not in the lists: the owner's to ask for.

Bots don't wait at windows, so the other half was tried directly: an enemy stands at each window from which the start can be seen (five of the brick
house's eight), and the game is asked 400 times where the next player arrives, with 2, 8 and 24 players. **It never gives that start: 0 of 400 every
time** (with nobody at a window 17 to 29 of 400). The game's own rule does it: a start an enemy can see loses to every start that
nobody sees. Whoever arrives anywhere also has three seconds in which nobody can hurt them, until they shoot. So the windows need no shutters. If that
start should be as quiet as before, it would want something to stand behind; that belongs to the map's cover (C3), which waits for the owner.

## How it lands: the second landing, on top of the chapel

**Done.** The look of all nine is approved (23 December, 23:49 UTC). The chapel's own map step is on main, and so are the step kinds these lists use, the
closed gables (lane A, 16:26 UTC on 24 December) and the campus pieces (19:54 UTC). The matches at the brick house's start are played (above).

**By night** (23:00, today and after, High and Low, looked at 25 December, 02:41 UTC): the white trim and the round window show the church's shape, the cottage has light in its windows and at its open door, the health
center's sign and gables can be made out; indoors every room is lit. Out of doors it is as dark as today; nothing is too dark to see where one is going.

**Left.** The landing's commit (this session prepares it on the lead's word), and the same views on a real phone.

**The chapel lands before them** (lane B's lead, 24 December, 23:45 UTC, as the owner wants it) and takes `draft-old-pieces-out.json` with it; right after it comes the tennis court's new fence
(Architecture session, `steps-court.json`, `SEED=202`). Then this landing is six lists, each run on the result of the one before (why the first five together: `CAPACITY.md`, "In which order they land"), with the seeds of the team's common copy
(`docs/coordination/2026-12-24-stj-team/base.sh`):

| | List | Steps | `SEED` |
|---|---|---|---|
| | *with the chapel, before:* `draft-old-pieces-out.json` | 52 | 111 |
| | *with the chapel, before:* the tennis court's `steps-court.json` | 22 | 202 |
| 1 | `draft-old-buildings.json` | 602 | 31 |
| 2 | `draft-capacity.json` | 32 | 61 |
| 3 | `draft-room-pair.json` | 30 | 101 |
| 4 | `draft-front-rooms.json` | 178 | 91 |
| 5 | `draft-rectory-windows.json`, the rectory (made by the Architecture session, there `steps-front.json`) | 3 | 32 |
| 6 | `draft-front-two-cars.json`: two other cars, one kind of prop less | 4 | 33 |

**Why the sixth** (25 December, 03:36 UTC): the court's fence is a kind of prop of its own. With it on the map these buildings would have brought 121 kinds, one over the limit, and so would Harlan Pryce. The family car on the
drive and in the garage was a kind this landing brought itself, for two pieces; they are a pickup and a small old car now, kinds the campus has already. [Before and after](../../verify/2026-12-24-front-rooms/18-two-cars.jpg).
All 72 bots' ways round them are there, every walk arrives in three body sizes (432 of 432), and nobody of 120 let loose there stays caught. The four steps were taken in MapMaker's own page as well, each by hand: the same map (25 December, 04:50 UTC). The Architecture session found another way (`steps-court-pier.json`: the one plain gate pier
before Harlan Pryce becomes the kind with a lamp); it frees a second kind should one be needed.

**In one command** (a minute and a half; tried on top of the chapel's and the court's, 25 December): `STARTS=no bash docs/map-briefs/st_johns/scripts/landing.sh <a checkout of main> front`, from a checkout of this branch. It stops if the map
before or after isn't the one these checks were made on, and writes the map, both records, the lists under the next free step numbers, the changelog's line, the number in `indoors.test.ts` and the menu's picture with its card. If another small
step has gone on the map in between, `ANYWAY=1` goes on and names the difference. It commits nothing. `STARTS=yes` takes one more list along, `draft-starts-down.json` (4 steps, `SEED=155`, the Athletics session's find): three starts and the
small health pack east of the pool, which hang about a metre over the ground, come straight down onto it. Nothing else moves, and no later list changes by it; it is a choice to be said because the oversight list asks for the starts to stay where they are (25 December).
With `STARTS=no` they can come down later by a landing of their own (`landing.sh <a checkout of main> starts`, whenever it suits): the same things stand on the map then, only
listed in another order, so its number is another one; the table knows both. One more start beside that health pack hangs by 79 cm; the gym's flag
list moves it to the west door anyway, so it is left out here.

Should these buildings go first after all, the old pieces' list runs between 3 and 4, as it did in the browser: the same map either way, compared thing by thing.

`SEED=<number> node --experimental-transform-types --no-warnings tools/maps/apply-steps.ts <map before> <map after> <list>`. The Architecture session's
taller church tower, `steps-front-tower.json` (2, `SEED=201`), is a choice of its own and not in it.

**The result, on top of the chapel's landing and the court** (25 December, 03:50 UTC): 2,765 solid blocks, 1,415 props, 120 kinds of prop, 210 lights, 263 tiles; the content number the Capacity session's counter gives it is
`962feb370edd` (`3569b04d399b` without the court: 2,763 blocks, 1,414 props, 119 kinds). Both numbers are those of a checkout with lane A's drawn arches, which cut eight pieces of wall beside three arches 1 to 6 cm elsewhere; the walls and
openings are the same without them. All 96 double partitions stand. MapMaker's audit finds no trap. Every start's way to every goal is there (1,888 of 1,888): against the chapel's landing with the court 0.25 m shorter in the
mean, 54 more than 5 m longer and 111 more than 5 m shorter; to the flags none more than 5 m longer, one of 84 more than 5 m shorter; flag to flag 257.73 m both ways, as today. Against today's map, both landings
together: 0.46 m longer in the mean, 147 longer and 147 shorter by more than 5 m. The largest changes are ways to one pickup, the explosive ammunition that now lies in the hall.

**Two patches of roof that were drawn twice,** found on 25 December by the stricter flicker audit that lands with the chapel (`zfight.test.ts`): the two slabs that join the farmhouse's roofs ended in one plane. MapMaker writes a
quarter turn with three decimals (1.571), so 144 m from the map's middle the drawing code took that plane for two. The patches, 50 cm² each, lie inside the attic, where nobody sees them; the landing's check would still have been red. One slab is 4 cm
narrower now (one number in `draft-old-buildings.json`), both its ends still lie inside the roofs beside it, and nothing is drawn twice on the chapel's, this, Harlan Pryce's or the finished copy.

**One place that could hold a player,** found by the Capacity session: behind the cottage's open front door 0.83 m were left to the wall, just wide enough to get in and too narrow to move (45 of 396 tries of mine ended in there; 4 of 144 bodies let loose
on the spot stayed). That corner is boxed in now, in the wall's own boards: one block, the last two steps of `draft-front-rooms.json`. No body of any of the three sizes gets in by any of eleven ways of moving, none let loose there stays,
and every way is as long as before to the centimetre. Both steps were taken in MapMaker's page as well, on the browser's own copy of the rest: the same map (25 December, 02:12 UTC). The Capacity session's whole
check on the common copy finds nothing (02:12 UTC). [Before and after](../../verify/2026-12-24-front-rooms/17-cottage-door.jpg). The door itself keeps its place: its frame is exactly as wide as the opening, so moved
aside it would leave a slit.

**On main before it:** `patches/face-frames.patch` together with lane A's 0eb25f54f (see "Tests" below): **both are on main** since 25 December, 04:19 UTC (`38c288c1b3`); and the mend of the content check that the chapel's landing needs as well (`CHAPEL_PIECES.md`, "How the new layout and outside land").

**Tried from end to end** (25 December, 04:00 UTC): `scripts/landing.sh <checkout> front` and, on top of it, `… pryce`, in a checkout of main with the second set of pieces, lane A's drawing batch and the court. Both give the maps the checks were made on, in 56 and 48 seconds, with the
records, the changelog's lines, the menu's picture and its card.

**What changes in the same commit, or tests go red:**

- The fixtures: `node --experimental-transform-types --no-warnings tools/maps/paint-looks.ts --write`, and the part index
  (`UPDATE_PART_INDEX=1`, `packages/shared/test/setPiecePartIndex.test.ts`).
- `packages/shared/test/indoors.test.ts`, line 43: it wants more than 150 pieces of furniture in Aldergrove, as a sign that it looks at a furnished
  hall. A cadets' room is one piece from this landing on, so there are 105 (101 to 114 after the later ones). The `150` becomes `80`.
- The map's picture on the menu: today's shows the old red church from the street. The new one is `pictures/menu-chapel-rear.jpg`: the chapel's rear in the noon sun, with its rose window, the tiled roofs and the rounded corner,
  Wexcombe's clock tower behind. The landing script puts it in its place and makes the card (`node tools/content/map-cards.mjs`). It is a frame of the built game on this landing's map, from (30, 9, 84), looking at
  (8, 9.5, 60): yaw −2.3996, pitch 0.0154, the map's own noon. Twenty-five places were looked at. Taken with a copy of `tools/content/capture-map-shots.mjs` that holds the view for about twenty seconds first: the tool itself takes its
  one picture while the rose window's near model is still on its way, and shows a plain blue disc in its place. **Whoever takes this picture again, please look at the window.** To keep the place for later pictures, MapMaker holds it under Map properties → Card shot; that is a change of the map and not in these lists.
- One line in `CHANGELOG.md`, for example: "St. Jasper's Military Academy: the old parish church, the hall, the health center and the six houses are new inside
  and out, with furnished rooms and more ways in."

**Tests.** Every unit test that reads this map was run with this landing's map in its place, on top of the chapel and on the second set of pieces (25 December, 01:04 UTC): 54 files. 50 pass as they are.
Two are the records above and pass once written anew; `indoors.test.ts` passes with its new number; and **`zfight.test.ts` needs `patches/face-frames.patch`** (request 39 in `MAPMAKER_REQUESTS.md`; on main now): the face
check takes random points, and on this map one of them hits a strip inside a round tower's stone that nobody sees. With the patch and lane A's 0eb25f54f it passes, at its own start and at 12 others; with the patch alone 4 of the 13 are red. The mended content check passes too.
**Once more with the cottage's corner, on the newest second set** (`abf130824`, 25 December, 02:17 UTC): the same 54 files, the same result; the content check passes whole. (On 24 December, without the chapel, all but the first three passed; the Capacity session found no fault in the map with everything on it: 2,873 tests, `wip/stj-capacity`, `own-tests.md`.)

**Browser flows** that follow this map: `ipad`, `warmvariants2`.

**The nightly check of draws** (`pnpm perf:stjaspers`, at most 650 with 64 players on High; a landing doesn't start it, the night after does) **passes with drawing round 3 in.** The Capacity session measured 18 fixed
starts with it, before the cottage's corner (25 December, 01:58 UTC): 521 in the mean and 612 at the dearest start, against 482 and 565 on today's map; the finished campus 523 and 623. Without that round one run of the finished campus had 669.

## Known, and left as it is

- MapMaker's check names 13 "floating" things: the church's four roof bays, which hang on its walls, and nine pictures and boards on walls. **Don't press
  "Settle on ground" there.**
- It also says of the farmhouse and of the hall, whose outlines are L-shaped, that their way in doesn't face the outline's
  edge. That is a message about the outline, nothing is wrong with the two; a line to lane A.
- **The gables are closed since 24 December.** What looked like dark or white notches under the boards was daylight: the Build tool's roofs
  were open at their ends, and one could see and shoot right through them. Lane A has cured it in the tool (`6e6dc73b69`), at two blocks more a
  roof, twenty here. Tried on these ten roofs with 100,802 level shots along the ridges, 5 cm apart: 5,152 went right through before; now none
  does under a roof (120 pass outside, in the open air under the tips of the eaves).
  Looked at on High and Low, near and far (`docs/verify/2026-12-24-front-rooms/`, sheets 11 and 12). **For lane A, small, nothing broken:** right under a
  whitewashed end one sees a dark line as thin as a hair along the lining's lower edge ([picture](../../verify/2026-12-24-front-rooms/13-seam-high.jpg):
  the farmhouse's west and east ends, High, from 6.5 m). The lining stands 2 cm proud of the wall (x -151.91 against -151.89), and that is the shaded
  underside of the step. From the street it can't be seen. The small dark triangle at the slate's foot is gone.
- A building's walls have one material inside and outside, so the brick houses are brick inside too. Also a wish.
- A landscape hangs over every hearth (24 December); over three of them hung a portrait that was nearly black.
- Beside some beds and sofas a corner of the floor is too narrow for bots. Players can stand there; nobody can get stuck.
- Where the lawn lies only 2 cm under a floor (in the cottage, at the church's pews), MapMaker takes a thing on the floor for one that
  stands on the grass, and beds it 5 cm deeper: a rug vanished under the boards. The lists set the height of those things once more,
  last. A wish to lane A: on a floor, the floor counts.
- Two hearths reach 10 cm into the ceiling above them, unseen.
- The post office and the tennis court are from the same first build. The owner didn't name them; they stay unless they ask.
