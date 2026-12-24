# Hand-set flowers and tufts in wide squares

Capacity and validation, 24 December 2026, for lane B's lead. **One line of the game's drawing, its test and a changelog line:** [`wide-squares.patch`](wide-squares.patch),
a finished commit on main 5b25bd824b. No map, no piece and no picture changes. Counted and drawn in software, in a container; no real phone has run it.

**No map loses by it, on Low, Medium or High.** The Spillway, which holds nearly two thirds of all these plants, wins most: 126 draws a picture instead of 208 on Low, 257 instead
of 338 on High. St. Jasper's with its new flower beds needs 238 instead of 246, and 344 instead of 351. The price is a few more triangles, 5 to 7 % on The Spillway and at most
0.3 % on the others.

## What it changes

The game draws hand-set plants in batches, one for each kind, part, level of detail and square of ground. A tree's squares grow with its distance, from 64 m close by to 256 m and
more far away. Flowers, tufts, ferns, pebbles and agaves have a single level of detail, so theirs stayed at 64 m however far they were. From now on they start at 256 m. A wide
square is drawn whole as soon as a corner of it is in view: that is where the few triangles come from.

## Map by map

The five maps with the most such plants (`plants-by-map.py`: 19 maps have any, four were left unopened) and St. Jasper's with the finished copy, the chapel's outside and the grounds.
27 to 45 places a map: two from above, all over the starts, the fullest beds from 9 m, into the sun, by the water. At each place both ways were counted one after the other in the same match.

**Low, 844 x 390**

| Map | Flowers and tufts | Draws, mean | | Places with fewer, with more | Best, worst | Dearest place | Triangles, mean | |
|---|---|---|---|---|---|---|---|---|
| The Spillway | 1,536 | 208 → **126** | −39 % | 29 and 0 of 29 | −170, −3 | 319 → 149 | 0.24 → 0.26 M | +6.6 % |
| Shingle Point | 208 | 168 → **155** | −7 % | 23 and 0 of 29 | −29, 0 | 292 → 265 | 0.69 → 0.69 M | +0.2 % |
| Primeval Park | 162 | 286 → **279** | −3 % | 28 and 0 of 29 | −12, 0 | 377 → 365 | 0.69 → 0.69 M | +0.2 % |
| Coldwater Gulch | 155 | 180 → **168** | −6 % | 26 and 0 of 27 | −19, 0 | 211 → 192 | 0.71 → 0.71 M | +0.1 % |
| Backwoods | 95 | 276 → **269** | −3 % | 26 and 1 of 29 | −17, +1 | 363 → 351 | 0.50 → 0.50 M | +0.1 % |
| St. Jasper's with the new grounds | 365 | 246 → **238** | −3 % | 32 and 7 of 45 | −29, +6 | 460 → 432 | 0.99 → 0.99 M | +0.3 % |

**High, 1280 x 720**

| Map | Flowers and tufts | Draws, mean | | Places with fewer, with more | Best, worst | Dearest place | Triangles, mean | |
|---|---|---|---|---|---|---|---|---|
| The Spillway | 1,536 | 338 → **257** | −24 % | 26 and 3 of 29 | −183, +13 | 510 → 335 | 0.92 → 0.97 M | +5.3 % |
| Shingle Point | 208 | 287 → **275** | −4 % | 24 and 0 of 29 | −28, 0 | 500 → 486 | 1.56 → 1.56 M | +0.1 % |
| Primeval Park | 162 | 684 → **670** | −2 % | 28 and 0 of 29 | −29, 0 | 929 → 910 | 2.51 → 2.51 M | +0.0 % |
| Coldwater Gulch | 155 | 258 → **247** | −4 % | 27 and 0 of 27 | −19, −1 | 368 → 352 | 1.38 → 1.38 M | +0.0 % |
| Backwoods | 95 | 571 → **564** | −1 % | 25 and 3 of 29 | −17, +3 | 732 → 719 | 2.23 → 2.23 M | +0.0 % |
| St. Jasper's with the new grounds | 365 | 351 → **344** | −2 % | 28 and 14 of 45 | −28, +6 | 607 → 580 | 1.59 → 1.60 M | +0.3 % |

On Medium (three maps): The Spillway 219 → 140, Shingle Point 200 → 188, St. Jasper's 262 → 255.

**Where it costs something.** On St. Jasper's 7 of 45 places on Low and 14 on High get 1 to 6 draws more, where a wide square shows and a small one wouldn't have; none of them is among
the dear ones on Low (218 at the most), on High the dearest of them goes from 392 to 395. On The Spillway three places on High get 6 to 13 more: two beds seen from close by, with little else
in view (109 → 122 draws and 70,000 triangles more; 153 → 159), and a look into the sun (218 → 225). On Backwoods it is one place on Low (+1) and three on High (at most +3). The
dearest places of every map win.

**Not the flowers' doing:** at two places of Coldwater Gulch on High the count shows 23,000 and 32,000 triangles more, although all its 155 plants together have 4,961. Named mesh by mesh (`WHO=1`)
it is a turning box of rifle ammunition (30,424 triangles) and a health kit (4,846) in the sun shafts' own small picture: they come and go there by themselves, with narrow squares as well.
The Spillway's own rise on High can pass its flowers' 62,717 triangles (88,005 at the most) because High draws them a second time, for the depth picture of the haze (`skyEffects.ts`, `wholeDepth`).

## Why 256 m

| Squares | The Spillway, Low | places with more | St. Jasper's, Low | places with more |
|---|---|---|---|---|
| 64 m, as it is | 208 | | 246 | |
| 128 m | 164 | 3, up to 19 | 241 | 8 |
| **256 m** | **126** | none | **238** | 7 |
| 512 m | 126 | none | 238 | 7 |

Wider than 256 m gains nothing: the squares' corners meet in the middle of the map, so it always falls into four.

## Does it save time?

The engine's own work for one picture, on the processor, with the browser's draw calls left empty; Low, five rounds each way in turns, the least and the most in brackets:

| Place | Draws | As it is | With wide squares |
|---|---|---|---|
| The Spillway, from above | 319 → 149 | 7.2 ms (6.6 to 8.5) | **4.9 ms** (4.7 to 5.9) |
| The Spillway, a far start | 308 → 159 | 7.2 ms (6.7 to 7.3) | **5.3 ms** (4.9 to 5.3) |
| The Spillway, start 3 | 239 → 132 | 5.9 ms (5.7 to 5.9) | **4.6 ms** (4.4 to 4.8) |
| St. Jasper's, from above | 426 → 397 | 9.3 ms (8.9 to 9.9) | 9.2 ms (8.6 to 9.5) |
| St. Jasper's, the far start | 461 → 433 | 9.7 ms (9.2 to 10.1) | 9.5 ms (8.7 to 9.9) |
| St. Jasper's, Harlan Pryce's corridor | 386 → 360 | 9.7 ms (9.0 to 11.9) | 9.0 ms (8.5 to 10.9) |
| St. Jasper's, the old hall inside | 112 → 117 | 5.9 ms (5.6 to 6.1) | 5.9 ms (5.7 to 6.5) |

**On The Spillway yes:** a fifth to a third less work, 12 to 14 microseconds for every draw saved, outside the spread. **On St. Jasper's not proven:** 25 to 30 draws fewer lie within the spread. There it
counts as fewer draws, not as time won.

## How far to trust it

- The rule was switched in the running game (`squares.mjs`), with the browser's own draw calls left empty while the engine counts: that makes a place a matter of a second. On every map two places
  were also drawn for real. The counts agree but for the shadows of things that move, which the game stops drawing again once they stand still.
- On St. Jasper's two real builds, without and with the patch, gave the same: 247.0 → 238.9 draws over the same 45 places on Low, the switched rule 245.8 → 237.8.
- Every plant is drawn both ways (all 1,536 on The Spillway, all 365 on St. Jasper's).
- Looks of one species that share a batch have the same levels of detail, in all 99 models, so a batch's squares always agree.
- **Pictures** of The Spillway, seven places with three each (as it is, wide, as it is again), all looked at. **On Low both flower beds are the same to the last point.** From above and from a start only the water and
  a turning weapon differ, and they do so between two pictures without any change as well. On High the grass sways, so no two pictures are alike: 0.2 to 5.2 % of the points differ clearly without
  the change, 0.2 to 4.5 % with it, and I see nothing missing or moved. A weak spot of the test: at one of the two beds the camera stands close behind a rock and shows few flowers.
- **Tests:** the patch's own test fails without the line (four batches instead of one) and passes with it; the 58 unit test files the change touches pass, 663 tests; the client's typecheck is clean.
  CI's four flows for this file, run here on main with the patch, pass: `environment`, `scenery`, `visual`, `webgpu` (43 checks).

**Not proven:** what a real phone gains.

## To put it in

The commit is a file here because this session may push only its own branch. On `wip/env-wide-squares` from main 5b25bd824b:

```
git fetch origin wip/stj-capacity
git show origin/wip/stj-capacity:docs/verify/2026-12-24-stj-capacity/wide-squares.patch | git am
```

It touches `packages/client/src/environment/environmentVisuals.ts` (one line and its comment), the new `packages/client/test/envWideSquares.test.ts` and one line of CHANGELOG's Unreleased. No format number, no hub
file. CI would run the client's unit tests and the flows `environment`, `scenery`, `visual` and `webgpu`.
