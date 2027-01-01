# The sun's shafts read their map only where the sun is within reach (28 December 2026)

Part of the owner's 45 frames a second at St. Jasper's on High (STJ-FRAMES). Switch: `?perfoff=shaftreach` (as before). High only, as the
shafts are. Code: `packages/client/src/game/shaftReach.ts`, `addRays` in `skyEffects.ts`.

## What was wasted

The engine's pass walks from every pixel of the picture towards the sun in 64 steps and adds up what it reads in the shafts' map: 65 reads a
pixel, at the picture's full size, in every picture. That map is black but for the sun's disc, and the disc is small (2.3° wide). The walk
ends a tenth of the way short of the sun, so a pixel more than ten of the disc's radii away from it never finds anything; with the sun
behind you no pixel does.

## What it does now

The page works out where the disc's light can lie in the picture (`sunReach`: the disc as wide as the view draws it there, and three pixels
of the map). A pixel begins its walk at the first step that can come that near to the sun; most never begin one. What is added up is the
same.

Reads a pixel, worked out for 2400 × 1197 (65 before, always):

| The sun from the middle of the view | Normal view | Through a scope (17° high) |
|---|---|---|
| in the middle | 0.5 | 1.3 |
| 23° to the side | 0.6 | 0 (out of the picture) |
| 52° to the side, at the picture's edge | 1.6 | 0 |
| behind you | 0 | 0 |

## Is it the same picture?

Yes, but for rounding. St. Jasper's on High, 960 × 540, six places (open ground, under trees, by walls), six ways to look at each (at the
sun, a little and far to the side, through a scope, away from it): 36 pictures drawn three times in the same moment, with everything held
still: as it is now, with every pixel walking the whole way as before, and as it is now once more.

- In 30 of the 36 the shafts put light into the picture: up to 1.17 million of its 1.55 million colour values change by them, by as much as
  207 of 255.
- Between the short walk and the whole one at most 7 values differ, each by 1 of 255; in 18 of the 36 none.
- The same picture drawn twice: no value differs in any of the 36.

(A first round said that 12 of 36 differed. That was the test's fault: leaves moved on between two drawings, because the engine keeps its last
time step when a picture is drawn by hand. Held still, they don't.)

## What it saves

The chip's work, which only a real graphics card can weigh. In software, whose time goes by the pixel, a whole picture at 1600 × 900 took:

| View | before, ms | now, ms |
|---|---|---|
| the sun in the middle | 2000 | 1084 |
| the sun at the edge | 2453 | 1499 |
| a low sun | 2574 | 1629 |
| the sun through a tree | 2747 | 1755 |
| the sun behind a wall | 2268 | 1215 |
| the sun out of the picture | 2470 | 1343 |

Read these as a direction, not as milliseconds on a graphics card: "Compare graphics passes" (Pause → Settings → Advanced: performance) gives
the pass its real number.
