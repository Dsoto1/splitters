# A body pressed under a sloped ceiling: it slides on instead of sticking (WEDGE-STICKS)

Core-feel session, 25 Dec 2026. **A trial on `proto/wedge-sticks` da798e0f2, on top of the lead's SLIP-UNDER (a76ffd000). Nothing of it is on a product branch**; it can only follow once SLIP-UNDER is on main (the same place in `packages/shared/src/sim/physics.ts`). "Before" below is a76ffd000.

**The recommendation:** take it in, after SLIP-UNDER, as a commit of its own. Under a sloped block that comes down to the floor a push at a slant now goes on along the slope's foot at full pace; nobody gets through or into a block who didn't before; on ordinary floors 67 of 49,620 pushes go another way and none goes worse.

## What was wrong

Where a sloped block meets the floor (the underside of a ramp or a stair, a buttress, a leaning slab), a body that pushes into the wedge at a slant takes each step a little deeper under the slope than the guard against slipping through blocks allows, or the engine's own controller gives up between slope and floor. The whole step was then refused, tick after tick: the body stood still although one of the ways it pushed was free. To the player it feels like glue.

## What the trial does

Only when a step has been refused, or the controller has given up (ten contacts or more and less than half of the way made): the push is turned along the foot of what the body leans against, and the controller is asked once more. The place it answers must pass the same guard as every other. Nothing else in the way a body moves is touched; pushing straight in still stops, pulling out is as fast as before.

## How much it frees

**On the test slopes** (25°, 35° and 45°; small, standard and large bodies; lying, crouched, standing; a block 40 m long; each figure a share of the open floor's pace):

| push | before | now |
|---|---|---|
| at 30° and 60° to the slope's foot | 4 to 49 %; 0 of 54 cases keep 90 % | 97 to 105 %; 54 of 54 |
| at 80° | 16 to 103 %; 9 of 27 | 98 to 103 %; 27 of 27 |
| straight sideways after pressing straight in | 9 of 27 can't move (2 to 18 %) | 97 to 101 %; 27 of 27 |
| straight back out | 1.1 m in the time (lying) | the same, to the centimetre |

The same on rows of 5 m and of 8 m blocks (every joint is crossed; the least 93 % and 95 %), and none of it shakes: never off the ground, 4 slow ticks in 6,480 where there were 595.

**On the shipped maps** (bodies of the usual size, standing, crouched and lying, set down round the sloped blocks, and on ordinary floors within 25 m of a start; each holds forward for 0.75 s in twelve directions):

| | sloped blocks, 45 maps | ordinary floors, 88 maps |
|---|---|---|
| pushes | 100,032 | 49,620 |
| go another way than before | 1,411 | 67 |
| stood still for a third of a second or more | 2,260 → 1,549 | 178 → 158 |
| freed altogether | 678 | 19 |
| further by 10 cm or more | 838 | 45 |
| **less far, or stiller** | **3** (by 2 to 3 cm: Diamond Park, Iron Tide, Neon Spire) | **0** |
| end 30 cm higher or lower | 4 (Citadel 1, Fernwood Moon 1, St. Jasper's 2) | 0 |
| end where the body doesn't fit | 0 → 0 | 0 → 0 |

Most is freed at Fernwood Moon (108 pushes stood still, now 9), Iron Coast (115, now 24), Whiteout Station (102, now 29), Market Town (100, now 38), Pantry Raid (79, now 20), Cedar Lane (76, now 32) and Verdant Ziggurat (62, now 19). What still stands still is mostly right to: a push straight in, a corner, a shelf too low for the body. Ten maps don't gain (Qasr Medina 61 and Rail Stockyard 54 stand as before): their standing pushes are of that kind or have another cause, not looked into one by one.

## What it must not do, and doesn't

- **Nobody gets through or into a block.** Three draws of 3,000 blocks of any size, turned any way, pushed at from outside: deeper than 1 mm none before, none now. (Standing still in that same test: 1,663, 1,661 and 1,654 of 2,000 under slopes before, now 56, 40 and 47; under low walls 784, 807 and 766 of 1,000 before, now 26, 24 and 22.)
- **A match without a wedge in it is the same to the last tick.** Ten maps, two matches of a minute each with twelve bots: 14 of 20 the same to the last digit. Six differ, each from the moment a bot was first pressed under something.
- **It costs next to nothing.** A step on open floor and along walls costs what it did; straight into the wedge 290 µs before, 263 now; at 30° 173 and 172; at 60° 112 and 144. Only bodies in a wedge pay it.
- Steep slopes, ramps, fine steps and floors: the four older checks answer the same to the letter.

## Before it can go in

1. SLIP-UNDER on main first; then this as one commit on it, with its test (`packages/shared/test/slideUnderSlope.test.ts`: seven cases, six fail without it).
2. **The lead's test "nor into a block of any size, turned any way, anywhere on a map" gets slower with it** (about 17 s before, 28.7 and 33 s now on my loaded machine, over its limit of 20 s), because bodies now slide on instead of standing still, and a sliding body asks more. The limit should stay: its 540 tries can be shared out over several cases, none left out. It is the lead's file, so the lead's choice.
3. Online, a guest whose page is older than the host's would be set right by the host while it slides, as with SLIP-UNDER and every change to how a body moves.
