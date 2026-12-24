# The map's first buildings, made again: the draft

23 December 2026, campus session. **DRAFT, NOT APPLIED.** The owner asked for a simple refresh of the old red church, the
hall and the health centre south of Tamarack Street and all the neighbourhood houses (23 December, 20:14 UTC), with room for
extra touches of ours that serve play. **The owner has approved the look of all nine, as on the four picture sheets** (23
December, 23:49 UTC, recorded in the oversight list). **Still open:** their placement and what changes in play are reviewed
next; nothing here is on the map. It goes there in a landing of its own, behind the chapel's. Publishing stays the owner's.

## The pictures

Game pictures, today on the left, the draft on the right, the same camera and the same afternoon light:
[the old red church](pictures/old-1-church.jpg) · [the neighbourhood houses](pictures/old-2-houses.jpg) ·
[the health centre and the hall](pictures/old-3-health-hall.jpg) · [the new rooms from inside](pictures/old-4-inside.jpg)

## What it is

Nine buildings and a belfry made with MapMaker's own Build tool, at the old ones' places and in their footprints. **No new
piece, no new model, no map format number.** Two lists, run on the map as it will be with the new chapel on it:

| List | What it does |
|---|---|
| `draft-old-buildings.json` (559 steps, `SEED=31`) | takes the old boxes and their things away, builds the new ones, furnishes them |
| `draft-old-buildings-room.json` (56 steps, `SEED=41`) | hides 96 partitions that stand twice in the halls and 13 blocks nobody can see: the room the houses need under the limit of 3,000 solid blocks. Nothing visible changes |

| Building | Was | Now | Blocks that go / come |
|---|---|---|---|
| **The old red church** and its belfry (x 92 to 132, z −68 to −52) | painted boxes; inside, shop counters for pews, gravestones and a spruce standing on the floor | red boards with white corners, a slate roof on open trusses, pews, altar and lectern, a stained window over the altar, a rose window over the door, lanterns; a belfry with a bell; headstones and two angels in the churchyard | 114 / 85 |
| **Six houses:** the farmhouse, the brick house, the cottage, the gable house and the long house on the north street, the rectory below the church | closed boxes without a door or a window | whitewash, red brick, blue boards, old brick, green boards, cream boards; porches, chimneys, painted front doors, sash windows; a few pieces of furniture in each; the long house has a garage | 36 / 302 |
| **The health centre** (x −60 to −32, z −148 to −128) | grey boxes, a flat roof, a couch and a media cabinet inside | fieldstone, slate gables, white tiles, two ward beds, a front desk, a green cross over each main door | 85 / 56 |
| **The hall** (x −96 to −72, z −144 to −112) | grey boxes and a solid tower, five beds and shop shelves inside | fieldstone with battlements to the street, a tower one can enter, a lounge, a snack counter, mess tables, a white ceiling, a dark roof | 177 / 74 |

**Whose pieces.** Eight kinds that are neither ours nor allowed any longer leave this map for good: three shapes of gravestone,
the obelisk, the altar, a couch, a round table and a bed. Four more kinds of our own stand nowhere else on it and go too (a
checkout, a snack shelf, a stall counter, a media cabinet). Ten kinds come. Eight are our own: headstones, angels, bell,
stained window, double bed, sofa, round table, the car in the garage. Two are allowed third-party pieces with their record in
the content provenance: the ward bed and the bench in the health centre.

**Which house is the health centre:** the stone house between the hall and the tennis courts, x −60 to −33. If the owner meant
another one, it is one list less and one list more.

## Touches for play, each with its reason

| Touch | Why | What it does to the ways and the bots |
|---|---|---|
| Every house can be entered and has two ways out | today they are solid boxes: big shapes one can only run round | bots walk through all of them; nobody can be shut in |
| The brick house and the gable house have an upper floor with windows | a reason to go north: a view over the street | the nearest start is 17 m away and is seen from five of the brick house's eight upper windows, the next at 36 to 52 m; the tide flag at 117 m from one. **Measured, no shutters needed:** see "The start near the windows" |
| The church has two more doors on its north side, windows one can climb through, and a walk behind the iron fence | it had one way in; now it can't be held by one player | the two brick walks, which ended in the grass, lead to the new doors |
| The hall's two wings are joined by an arch; five doors | the short wing was a dead end | ways through instead of round |
| The health centre's west wing is open and has a door of its own | it was closed | a third way in |
| The large health pack lies in the health centre's ward, the explosive ammunition in the hall | each building has a reason to be visited, and the health pack lies where one looks for it | mean way from all starts: large health 209 → 202 m, explosive ammunition 195 → 208 m |
| The health centre's cobbled walk runs beside its west wall | it went through the new wall | none |

## What it costs

Counted on the finished map, all lists run one after the other on one copy (24 December); the last column but one adds Harlan
Pryce's new middle (`HALL_PIECES.md`), a review of its own:

| | Today | With the chapel | With these buildings | And Harlan Pryce | Limit |
|---|---|---|---|---|---|
| Solid blocks | 3,074 | 2,995 | **2,991** | 2,988 | 3,000 |
| Props | 1,464 | 1,494 | **1,498** | 1,499 | 1,500 |
| Kinds of props | 120 | 120 | **118** | 115 | 120 |
| Draws, MapMaker's estimate | 131 | 131 | **129** | 126 | 136 |
| Lights | 171 | 191 | **208** | 214 | 256 |
| Tiles | 265 | 255 | **255** | 250 | 1,500 |
| Size of the file | 545 KB | 631 KB | **777 KB** | 794 KB | 3 MB |

### On a phone

Low, 844 × 390 (a phone held sideways), a finished build of each map, drawn in software: the counts are exact, the speed on a real phone is not in
them. Fifteen views from the same places on all three maps:

| Mean of | Draws: today | with the chapel | with these too | Triangles, millions |
|---|---|---|---|---|
| two views over the whole campus | 346 | 358 | **390** | 1.22 · 1.24 · **1.32** |
| five at and in the chapel | 239 | 250 | **273** | 0.87 · 0.92 · **0.96** |
| eight at and in these buildings | 118 | 118 | **132** | 0.47 · 0.48 · **0.52** |
| all fifteen | 189 | 194 | **213** | 0.70 · 0.73 · **0.77** |

The largest rise is in the chapel's nave seen from its door, 228 to 281 draws: five of these buildings stand in the same direction, behind its east
wall. The most in these fifteen views are 390 draws (351 today). Pictures in memory go down a little, 448 to 443 MB; the page's own memory goes up from about 735 to 782 MB.

## What was checked, on a copy

Everything below is measured on the map with the chapel, these buildings and the hidden blocks, in that order.

| Check | Result |
|---|---|
| Every way a bot takes from each start to each flag, hill, pickup and turret | 1,888 of 1,888 found. Against the map with the chapel alone: 0.18 m shorter in the mean; to the flags 0.06 m shorter, one of 84 more than 5 m shorter, none longer; flag to flag 257.73 m both ways, as today |
| Places to get caught (`nav-audit`) | none |
| MapMaker's map check | passes; its three notes are named under "Known" |
| Every door and every way between the rooms, walked both ways | 38 of 38 right |
| Every square metre of the new floors: can one leave it? | yes, but for a few narrow squares beside beds, sofas and the front desk, which are too narrow for a bot and open to a player |
| The lawn against the floor, round every building | 1 to 9 cm below the floor, at the church 5 to 23 cm: no gap under a wall, no step too high |
| Pictures | 27 places, today beside the draft, by day; every one looked at |

## The start near the windows

The brick house's upper windows look at one start, 17 m away (`spawn_2924`, used in free-for-all). Twelve free-for-all matches on each map,
24 bots, five minutes, the same seeds and settings:

| | With the chapel alone | With these buildings |
|---|---|---|
| Arrivals, all starts | 2,394 | 2,348 |
| Killed within 5 s of arriving | 31 (1.29 %) | 30 (1.28 %) |
| Arrivals at that start | 104 | 107 |
| Killed there within 5 s | 1 | 1, by someone on the ground 28 m south |
| Killed from the upper floors | | nobody |

Bots don't wait at windows, so the other half was tried directly: an enemy stands at each window from which the start can be seen (five of the brick
house's eight), and the game is asked 400 times where the next player arrives, with 2, 8 and 24 players. **It never gives that start: 0 of 400 every
time** (with nobody at a window 17 to 29 of 400). The game's own rule does it: a start an enemy can see loses to every start that
nobody sees. Whoever arrives anywhere also has three seconds in which nobody can hurt them. So the windows need no shutters.

## What must come first

1. The chapel's pieces and the chapel's own map step: these lists run on top of it.
2. Four small step kinds for the list runner (`patches/building-steps.patch`: name a building, dress it, set its height, set how
   the lawn meets it). MapMaker's page has all four as fields already, only the lists could not say them. Lane A's. The patch refuses what
   the page's card could not do either; its test cases are one clean list of 18 steps, saved and opened again, and 29 steps that must be
   refused with the map untouched (`packages/shared/test/fixtures/steps/building-card.json` and `building-card-refused.json` in the patch).
3. The review of the placement and of what changes in play. (The look is approved.)
4. Then as with the chapel: the lists step by step in the browser's MapMaker, the fixtures, matched pictures before and after,
   and a landing of its own.

## Known, and left as it is

- MapMaker's check names four "floating" things: the church's four roof bays, which hang on its walls. **Don't press "Settle on
  ground" there.**
- It also says of the farmhouse and of the hall, whose outlines are L-shaped, that their way in doesn't face the outline's
  edge. That is a message about the outline, nothing is wrong with the two; a line to lane A.
- The Build tool's gables end in small steps under the white boards; from close by one sees small dark notches. A wish to
  lane A.
- A building's walls have one material inside and outside, so the brick houses are brick inside too. Also a wish.
- Beside some beds and sofas a corner of the floor is too narrow for bots. Players can stand there; nobody can get stuck.
- The post office and the tennis court are from the same first build. The owner didn't name them; they stay unless they ask.
