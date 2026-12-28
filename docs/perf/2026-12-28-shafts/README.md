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
