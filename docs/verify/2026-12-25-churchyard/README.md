# The churchyard by the old parish church, as full as today

25 December 2026, campus session, for lane B's lead. **All on copies. Not on the map; it needs the owner's yes.**

## In short

- The refresh of the map's first buildings takes 29 old gravestones and two obelisks out for good (they came from a pack we no longer use) and brings 14 headstones and two angels. That
  leaves the churchyard half empty.
- **This list fills it again:** fourteen rows of three weathered headstones, a new piece of our own, in the places of the fourteen single stones; and **two obelisks in the same weathered
  stone** in the places of the two angels, whose wings are plain white slabs from the side. The lead chose both (07:02 UTC).
- **The old church's two gables** come with it (lane A's find, 07:21 UTC): the wall under the white boards rises in steps, and below the boards each step left a small notch open, on Low a
  row of bright red spots. The boards are 16 cm deeper now and cover them all.
- **It costs nothing the map counts:** props, kinds of prop, solid blocks, lights and draws stay as they are after the first buildings' landing.
- Fourteen rows make it fuller than today. Ten rows, 30 stones, would be as many as today and give four props back: leave out any four rows of the list.
- The other way I tried was seven more of the single stones. It needs no new piece, but it costs seven props, and on the finished campus those are the last seven.

![Today, after the first buildings, seven more single stones, and rows of three](1-churchyard.jpg)

![The rows close, and on Low](2-rows-close.jpg)

![The two angels and the two obelisks, each from the front, from the side and in the yard](3-obelisks.jpg)

The first two sheets were taken before the obelisks: the angels still stand in them.

![The old church's east gable before and after, on Low and on High](4-gables.jpg)

## The numbers

| | On the map today | After the first buildings' landing | Seven single stones more | **This list: rows and obelisks** |
|---|---:|---:|---:|---:|
| Headstones | 29 | 14 | 21 | 42 |
| Large figures (obelisks; angels; obelisks) | 2 | 2 | 2 | 2 |
| Both, within 25 m of the start in the churchyard | 16 | 8 | 15 | 22 |
| Props on the map, of 1,500 | 1,494 | 1,415 | 1,422 | 1,415 |
| Kinds of prop, of 120 | 120 | 120 | 120 | 120 |
| Props on the finished campus | | | 1,500 | 1,493 |
| Draws, MapMaker's estimate, of 136 | 131 | 131 | 131 | 131 |
| The map's size | 605 KB | 802 KB | 804 KB | 802 KB |

Solid blocks (2,765) and lights (210) are the same in the last three columns. The row's three models are 305 KB together, 772 to 1,204 triangles close by and 108 to 148 far off; the obelisk's
two are 126 KB, 494 triangles close by and 112 far off.

**The start there** (`spawn_2934`). I looked from 48 directions, 30 and 45 m off, at somebody standing on it:

| | Today | After the first buildings | Seven more | **This list** |
|---|---:|---:|---:|---:|
| Directions that see the start, 30 m / 45 m | 19 / 12 | 25 / 17 | 24 / 16 | 23 / 14 |
| Way to the nearest cover for a crouching player | 1.6 / 1.6 m | 1.6 / 1.2 m | 1.3 / 0.9 m | 1.8 / 1.2 m |

Cover lies within 9 m against every one of those directions in all four.

## Checked, with the obelisks

| | Result |
|---|---|
| Walks between fifteen places in and round the churchyard, there and back, bodies of three sizes | 420 of 420 for each size |
| Fifty bodies of each size let loose between the stones for 30 s, 996 times asked whether they can get away | all of them could |
| Bots' ways on the whole map (with the rows, before the obelisks) | 1,888 of 1,888, on average as long as before |
| Places nobody can leave; the map check | none; OK, the same four old remarks |
| Tests | eight for the two pieces (every body runs between the stones and past them, on the flat and sunk into a slope; nobody is caught; a stone hides who crouches behind it, an obelisk who stands behind it), two for their drawing |
| Every test that reads the map, with the yard in its final form on top of Harlan Pryce and the gym, on main as of 08:11 UTC | 54 of 54 files |
| All 28 steps taken by mouse and keyboard in MapMaker's own page (a script at the controls, 08:07 UTC) | none refused, the same map as the step tool's |

None of them breaks, as most of today's stones don't.

## The gables

Four blocks of the first buildings' list change (`block_u76kbudnox`, `block_1sbay1agd8`, `block_rkmfzlz8b9`, `block_bb60gg5s8h`): 0.70 m deep instead of 0.54, at y 8.606, with z -55.840 and
-64.160, so that their upper edge stays where it is. Rays from four places on the lawn, 168 in all, end on the boards everywhere; before, they went in under them. The flicker check finds no face
drawn twice on the whole map.

- **Lane A had proposed 0.74 m at y 8.669.** A tilted block turns about the middle of its box, so with that depth the upper edge stays put at y 8.569; at 8.669 the boards sit 10 cm higher and twelve
  of the rays still pass under them. 0.70 m covers every notch with 2 to 5.5 cm to spare and leaves more room over the stained window.
- **The stained window in the east gable is 4 % smaller** (scale 0.73 instead of 0.76, outside and inside): its tip would have come within 5 cm of the deeper boards, and so it keeps the 24 cm it has
  today.
- Where the two boards meet at the top, a line of single bright points shows when the picture is enlarged six times. It is there today as well; it comes from the cut between the two tilted boards.

## The pieces

`kit.monument.headstones` (a Row of Old Headstones) and `kit.monument.obelisk` (an Old Stone Obelisk, 3.2 m on two steps, a small cut cross and plain cut lines, no words), both in
`content/kitprops/monument.json`; their shapes come from `tools/content/kit/graves.mjs`. The row has three looks (limestone, slate, mossy) and five outlines (round, pointed, shouldered, gabled, a
cross), the obelisk two looks. On a slope a row is let into the lawn by its lower end or turned along the hill. The same generator makes
[single stones](../2026-12-25-single-headstones/README.md) too, in the exact places of the old gravestones on the other maps.

**Files:** `draft-churchyard.json` (28 steps, SEED=34) with `patches/headstones.patch`, which brings both pieces. After the first buildings' landing, before or after Harlan Pryce and the gym: the
kinds stay at 120 in every order. `scripts/landing.sh <checkout> yard` does the whole landing in about 40 seconds and refuses without the owner's yes. The pieces need their pictures in MapMaker's
palette (`pnpm content:rebuild`).

## What I don't like, and what isn't proven

- There are only three looks of the row, so the same one comes back four or five times. From the start one sees all three; from above the repetition shows.
- On the steepest part some bases sink into the lawn altogether. For old stones that looks right to me.
- The pictures are software renders at 12:30. A real graphics card and a phone have not drawn it.
