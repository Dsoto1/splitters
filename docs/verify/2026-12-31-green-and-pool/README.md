# St. Jasper's: the wall by Harlan Pryce (step 181), memorials and benches (182), the pool's stair (183)

31 December, wishes of the owner (17:09 UTC).

## Step 181: one wall in place of six sections

![Before and now, from above, both faces, along the bend, and the entrance; High, then Low](1-wall.jpg)

- The six loose sections of old dry stone are gone. In their place a wall of six stretches in the entrance's own stone with the same pale cap, on nearly
  the same curve (sagitta 1.9 m over 10.8 m). Each stretch meets the next corner to corner and is 8 to 14 cm lower, so it steps down with the ground.
  It ends in a pier like the one at the entrance, at the west end.
- 1.2 to 1.3 m high over the ground all along; the old one was 1.0 to 1.4 m.
- **Shots:** 20,196 from both sides at six heights and three angles. Through the old wall went 320, at three places 4.2, 6.2 and 8.2 m from the pier.
  Through the new one none.
- **Ways:** the 4 m entrance, the lanterns and the cobbled way are as they were. Bots of the usual and the largest size, four at a time, both ways:
  through the entrance, round the west end, along both faces: all there.

## Step 182: memorials and benches

![From above, before and now](2-green-plan.jpg)

![At eye height, before and now](3-green.jpg)

- **The main walk:** four class stones a side, 17 m from one to the next along the walk's bends, 5.1 m from its middle line, each square to the walk.
  No stone stands within 5 m of the diagonal path's mouth or the east crossing. Their own shrubs and flowers came along.
- **The inner curve is gone.** One memorial to a lawn pocket, each facing its path from 3.5 to 8 m: the class of 1958 west of the diagonal path and a wreath
  east of it; an open book by the dirt track; the class of 1962 by the east way; the other book and the parade marker by the north way.
- **Benches:** the same twelve. Six under the trees along the main walk, midway between stones; four in the shade by a memorial, to its side; one under a tree by
  the dirt track; one at the bend of the brick path, looking over the lawn.
- Moved only: no piece came or went. Names, years and bases as they were. Parade field, eagle, churchyard and Heritage Court untouched.
- **Bots:** 96 of 96 with the usual body and 96 of 96 with the largest, over twelve routes both ways.

## Step 183: from the pool to the gallery

![Before and now, High and Low](4-pool.jpg)

- **Stair:** ten rises of 25 cm along the blank brick wall, from the deck by the shallow end (1.5 m) to a level landing at the gallery's height (4 m), then
  through a gap of 2 m at the end of the oak half wall. White tiles with the pool's dark red step edges, a black handrail and middle rail.
- **In MapMaker:** Pool Hall has a choice "Stair to the gallery", Pool Locker Wing "Gallery's half wall". Both leave a saved map as it was.
- 2 m wide. At 1.5 m the bots' map left it out: it keeps 80 cm from every wall and drop.
- **Room:** 2 m or more over every step. Past the foot the north deck is 3.2 m deep and dry; beside the stair 0.9 m of deck stays, and the largest body
  walks it both ways.
- **The lane flags** at that end stand 2.9 m further along the pool, with both poles, for one pole stood in that strip.
- Seats, steps out of the water, ladder, outside stair and the way to the gym are as they were.
- **A person's walk** with no jump, usual and largest body: up in 2.6 and 2.8 s, down in 2.4 and 2.5 s. The rails hold on the stair and on the landing.
- **Bots** both ways: deck to gallery 12.5 m, 54 m before; out of the water and up; to the outside stair; to the gym; 64 of 64 for each size.
- **Test:** `packages/shared/test/poolGalleryStair.test.ts`.

## Counts

| | before | after 181 | after 182 | after 183 | limit |
|---|---|---|---|---|---|
| Props | 1,420 | 1,414 | 1,414 | 1,414 | 1,500 |
| Kinds | 117 | 116 | 116 | 116 | 120 |
| Solid blocks | 2,836 | 2,850 | 2,850 | 2,886 | 3,000 |
| Lights | 237 | 237 | 237 | 237 | 256 |
| Plants placed | 1,492 | 1,492 | 1,492 | 1,492 | 4,000 |
| File, bytes | 1,389,666 | 1,393,967 | 1,393,925 | 1,393,980 | |

The map opens again and saves the same bytes after each step.

**Draw calls** in play, twelve directions from each of six spots (both ends of the walk, the green, the wall, two in the pool), median and most:

| | before | after 182 | after 183 |
|---|---|---|---|
| High | 213, 379 | 214, 376 | 210, 372 |
| Low | 184, 303 | 182, 301 | 182, 299 |

Not measured: frame time on a real card, Medium, a phone.
