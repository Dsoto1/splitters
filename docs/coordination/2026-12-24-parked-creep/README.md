# Parked buggies creep (PARKED-CREEP)

Core-feel, 24 December 2026. Found while looking for the `vehicles` flow's cause; mended on `wip/fix-parked-creep` c0f104a26.

`drivePhysics.test.ts` says a parked, empty vehicle "stays exactly where it is", and tests it on a flat strip. On gentle slopes it
does not. Every map in maps/ with vehicles driven as rigid bodies (47 parked and empty ones), after 3 s to settle, over the next 20 s of a
match with nobody near: 42 stay within 2 cm, 5 do not:

| map | parked at | moved in 20 s | tilt |
|---|---|---|---|
| Coldwater Gulch (two) | -21.6, 84 and 21.6, -84 | 2.44 m each, still going (0.11 m/s) | 3.1 degrees |
| Canyon | -14, -60 | 1.30 m, then asleep | 2.4 degrees |
| Primeval Park | 64, 73.5 | 0.08 m, then asleep | 7.8 degrees |
| Verdant Ziggurat | 26, -17 | 0.06 m, one wheel in the air | 18.4 degrees |

**Cause, proven.** Nothing held a vehicle across its tyres but the ease of their slip (`corner`, 9 and 8 a second): on a slope to its
side it slides at gravity's pull over that. Measured on Coldwater Gulch: 0.136 m/s sideways at a side slope of 3.9 degrees and 0.001
m/s along; on Canyon 0.082 at 2.35 degrees; both the same pull over the same ease. A vehicle falls asleep only below 0.08 m/s. The one on
Verdant Ziggurat stands on three wheels, and sleep asked for all four.

**Mend** (`wheelPhysics.ts`): empty, on its wheels (one may hang) and slower than 1 m/s, its tyres carry gravity's pull along the slope, up
to their grip; one resting with a wheel over a dip falls asleep too. Tried first and dropped: stopping the slip outright at the
tyre, which rocked the body and moved more buggies than before.

**After:**

| | main | mended |
|---|---|---|
| 47 parked ones, 20 s | 5 move over 2 cm, most 2.44 m | none moves at all |
| Coldwater Gulch, pushed at 0.5 / 1 / 3 / 8 m/s, after 2 s | 0.34 / 0.41 / 0.79 / 3.00 m | 0.09 / 0.16 / 0.57 / 2.82 m (what is missing is mostly the creep) |
| driver jumps out at 16.5 m/s | rolls on 21.71 m | 21.68 m |
| driven 40 s (throttle, steering, handbrake, standing, reverse), four places | | bit for bit the same path in three |

The fourth (Canyon, z 60) is the same for 2,246 ticks and parts by 15 mm at a touch of the hull. That is Rapier's memory of where the
buggy stood before, not the mend: main itself, with the buggy stood 9 mm aside beforehand, parts at the same tick.

**Host and page:** the page predicts only the vehicle you drive, always as piloted, where nothing changed; an empty one is moved by the
host alone. **A behaviour to know:** an empty one now
also stands on a slope steeper than its idle brake held alone (12 against gravity's 20: about 37 degrees), as far as its tyres' grip goes.
Read from the numbers, not driven; no parked one on our maps stands so steep.

Tests: `packages/shared/test/parkedCreep.test.ts` (its four slope cases fail on main); 171 vehicle tests pass. No build, no check yet.
`before-after.ts` makes the second table (`ROOT=` a checkout).

`park.ts` counts; `canyon-drive.ts` is the 90-drive count behind the `vehicles` entry in docs/FLAKES.md (`A=100` as the flow was, `A=40` as mended).
