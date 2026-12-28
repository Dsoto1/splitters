# Drawing round 10: the proof in the browser

27 December 2026, St. Jasper's helper session (lane A), for lane A's lead. The round is `wip/draw-round10-20261227` 35922038e, on c3e89e444: LIGHT-SQUARES and TRIM-THROUGH. Software drawing on a machine with four cores: pictures, draws and triangles count, times don't.

**In short:** both parts hold where I measured them. No board ends in the open on any map, and on Cradle of Idols on High no view is over 650 draws any more; at its three dearest places not one pixel changes. The part left out, and why, is section 5. With two players on one screen a third fewer draws and no difference either (section 3). The first four browser flows pass; the rest go through CI with the landing (section 4).

## Which state each part was taken on

| Part | State |
|---|---|
| Boards along a wall (section 1), Cradle of Idols (section 2), the part left out (section 5) | `wip/draw-round10-20261226` 36e40d640 with main 3eb890453 merged in, on a copy that was not pushed: content check, typecheck and client build exit 0 |
| Two players on one screen (section 3) | e73a67a9a9: the round with main ff095365e merged in |
| The browser flows (section 4) | 380236cc4, the round with main in it, its own client build |

## 1. The boards along a wall end inside the next one (TRIM-THROUGH)

**Every board that got shorter, on every map, by number:** 94 maps, 39,060 board ends cut. Each cut-off end was looked up at 54 points against the walls the map really builds: every one of them lies inside a wall. So no board ends short in the open, and none leaves a hole.

**58 places before and after,** Low, on Riot Junction, St. Jasper's and Sandfall Colosseum: corners of two closed walls, corners with walls going on both ways, with a door or arch, with a half wall or a window round the corner, down at the floor and up under the ceiling, from outside and from inside. All opened: the ticks on the outside are gone, and inside the corners look as before (the few pixels that differ there lie along an edge).

![Twelve of the 58, before and after](sheet-boards.jpg)

## 2. Few of a kind in one draw (LIGHT-SQUARES)

Cradle of Idols (`jungle_steps`) on High, nobody but you, eight starts, six ways round at each. "Off" is the same build with `?perfoff=lightsquares`.

| | Off | On |
|---|---|---|
| Middle view | 410 | **367** |
| Dearest view | 716 | **551** |
| Views over the limit of 650 | 8 of 48 | **none** |

| Start | Dearest view, off | on |
|---|---|---|
| −41, 19 | 716 | 536 |
| −40, 18.5 | 712 | 551 |
| 41, −17 | 711 | 546 |
| −41, −17 | 693 | 532 |
| 40, 18.5 | 687 | 516 |
| 40, −18.5 | 685 | 521 |
| −40, −18.5 | 677 | 516 |
| 41, 19 | 677 | 509 |

- **The cheapest views draw a little more,** up to 21 draws (198 → 219): a kind that is one draw is drawn when any of it is in sight. No view that took more than 317 got dearer.
- **Nothing looks different.** The three dearest places with the world frozen, switch on and off: 0 of the pixels differ (703 → 519, 712 → 526 and 694 → 519 draws, triangles up by 23,000 to 43,000 of 2.2 million).

## 3. Two players on one screen

Cradle on High, each player held at one of the dearest starts, the world frozen, one page with light squares switched off, on, off, on. A build of the round with main ff095365e merged in (e73a67a9a9).

| The two places | Draws for the whole picture, off | on |
|---|---|---|
| −41, 19 and 41, −17 | 1,351 | **919** |
| −40, 18.5 and 40, −18.5 | 1,367 | **942** |

- **The two pictures with it on are the same to the pixel.** The first picture of each place, taken with it off, differs from the next one in one patch at the right-hand edge of the second view (2,677 and 2,117 of 576,000 pixels, at most 32 and 37 of 255). It differs from the second picture *with it off* in the same patch, by the same number and the same amount: so that is the first picture taken after the move, not the light squares. What it is, I didn't look up.
- Looked at: walls, creepers, bushes, banners and shade stand the same in both halves.

![Two players, light squares off above, on below](sheet-two.jpg)

`CHROMIUM=<browser> node two.mjs dist-plain jungle_steps "-41,-0.15,19,120|41,-0.15,-17,300;-40,-0.15,18.5,120|40,-0.15,-18.5,300" <folder for the pictures>` ([two.mjs.txt](two.mjs.txt); a client build with its names kept).

## 4. The browser flows

`warmvariants2`, `physicsfx`, `flashing4` and `coverage` pass on the round's own build (28 December, `E2E_ONLY=<flow> node e2e/run.mjs`; `physicsfx` with CI's waits, `CI=1`: on this machine the match starts later than the flow waits without them, on main's build as well). The others (`vault`, `outpost`, `sandgate`, `citadel`, `canyon`, `scenery`, `setpieces`, `visual`) run in the landing's check on GitHub.

## 5. Left out, and why: the forest's shade in the second view (SEAT-BORDER-SHADE)

It was in the round's first version and goes back to lane B. The rule: with the sun above 28 degrees the trees behind the front row cast into the second view's far shadow only; below 28 degrees they cast near and far, from light shapes.

**First fault: just over 28 degrees a patch of ground has no shade.** Market Town, 30 m in, looking back at the forest: on the cobbles the shade ends at a straight edge and a lit patch lies where there was shade before, up to 67 of 255 brighter. At 27.6 degrees it is in shade as before. So the picture jumps when the sun passes 28 degrees.

![Market Town and Backwoods just over and just under 28 degrees](sheet-seat.jpg)

Share of the second view's pixels that differ from before (4 of 255 or more), at three places each: at the edge, 15 m in, 30 m in.

| Sun | Market Town | Backwoods |
|---|---|---|
| 27.6° | 0; 0; 1.75 % | 0.22; 0.41; 2.24 % |
| 28.4° | 0.49; 0; **3.40 %** | **3.50**; 1.17; 1.22 % |
| 35.4° | 0.40; 0; 2.21 % | 2.15; 0.55; 1.00 % |
| 40.4° | 0.26; 0; 1.77 % | not taken |

At 35.4 degrees the patch is gone: what still differs on the cobbles is the pattern of the leaves' shade, and of the 2.21 % only 0.42 come from the rule by angle; at 40.4 degrees none do.

**Second fault: below 28 degrees the second view draws more, not less.** Draws of the second view's shadow pass at the three busiest places with two players, High; triangles in thousands in brackets.

| Map, sun | Before | Built |
|---|---|---|
| Market Town, 27.6° | 315 (1,794); 282 (1,650); 303 (1,516) | **430** (1,382); **379** (1,268); **403** (1,318) |
| Market Town, 28.4° | 310 (1,767); 280 (1,647); 301 (1,514) | 349 (1,117); 278 (970); 301 (993) |
| Backwoods, 27.6° | 327 (1,766); 374 (1,752); 424 (1,863) | **467** (1,827); **484** (1,691); **589** (2,020) |
| Backwoods, 28.4° | 324 (1,763); 373 (1,741); 418 (1,853) | 371 (1,568); 382 (1,382); 485 (1,734) |

Fewer triangles in ten of the twelve places, but up to 43 % more draws below the angle, and up to 16 % more above it on Backwoods.

## 6. Not tried

A real graphics card, a phone, WebGPU; light squares in pictures on any map but Cradle of Idols; Medium and Low for light squares; the boards on High in pictures.
