# Parked buggies creep (PARKED-CREEP)

Core-feel, 24 December 2026. Found while looking for the `vehicles` flow's cause; nothing is built.

`drivePhysics.test.ts` says a parked, empty vehicle "stays exactly where it is", and tests it on a flat strip. On gentle slopes it
does not. Every map in maps/ with vehicles driven as rigid bodies (47 parked and empty ones), after 3 s to settle, over the next 20 s of a
match with nobody near: 42 stay within 2 cm, 5 do not:

| map | parked at | moved in 20 s | tilt |
|---|---|---|---|
| Coldwater Gulch (two) | -21.6, 84 and 21.6, -84 | 2.44 m each, still going (0.11 m/s) | 3.1 degrees |
| Canyon | -14, -60 | 1.30 m, then asleep | 2.4 degrees |
| Primeval Park | 64, 73.5 | 0.08 m, then asleep | 7.8 degrees |
| Verdant Ziggurat | 26, -17 | 0.06 m, one wheel in the air | 18.4 degrees |

**Likely cause, read in `wheelPhysics.ts` and not yet proven:** a vehicle falls asleep only below 0.08 m/s; nothing brakes an empty one, so on
a slight slope it rolls at about that speed or just over and never counts as still. **What it costs a player:** the ride is a few metres from
where it was put, later in the match, and its box moves under shots. **A mend to try:** an empty vehicle on its wheels holds its brake
below walking speed, until it is pushed. It touches the driving everyone feels, so it needs its own claim and before/after drives.

`park.ts` counts; `canyon-drive.ts` is the 90-drive count behind the `vehicles` entry in docs/FLAKES.md (`A=100` as the flow was, `A=40` as mended).
