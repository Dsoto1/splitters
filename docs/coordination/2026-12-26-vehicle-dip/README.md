# VEHICLE-DIP: real in the mover, not in play

Core-feel session, 26 December 2026, code of main 763c8949c (`moveVehicle` has not changed since). Nothing is built. **My advice: leave it.**

## The cause

A vehicle that uses the plain drive is carried by an upright capsule (`PhysicsWorld.moveVehicle`). Each step ends by snapping down onto the floor. On the exact line from one corner of a floor to the other, Rapier's cast down sometimes misses the floor's face, and the capsule ends up to 28 cm in the floor. Walkers have a guard for this (DIAGONAL-STOP); vehicles have one only for a move that ends too high.

**Smallest case:** one floor of 16 × 16 m, the tank's capsule at 12 m/s on the line: the first step ends 6.8 cm in the floor, the third is back on top.

**How narrow the line is** (three capsule sizes, three speeds, 3,600 runs each):

| beside the line | runs that dip more than 5 cm |
|---|---|
| exactly on it | 1,200 |
| 1 mm | 997 |
| 3 mm | 98 |
| 1 cm | 0 |

Turned from it by 0.001 rad (0.06°): 480 runs. By 0.01 rad (0.6°): 10.

The game joins neighbouring floor tiles into larger floors, so the line is the joined floor's, not each tile's. My count of 22 December was made on lone floors and says nothing about how often it happens in play.

## In play: not once

A real match with a driver at the wheel, on a joined floor of 40 × 40 m, started exactly on its line, both lines, both ways. The nine ground vehicles that use this move, 24 drives each: **0 of 216 drives dip more than 5 cm** (the deepest 3.6 cm), and none ever stops. A real drive wanders off the line by a few millimetres. The troop buggy drives on its own rigid body: 24 drives, nothing.

## The guard I tried, and what it does on real maps

If a step ends lower and inside the level, while the same step at the old height is free, keep the old height.

- On the lone test floors it cures everything: 0 dips and 0 stops in 1,200 runs for each vehicle.
- On the maps in `maps/` (90; joined floors of 12 m and more, the bare mover put exactly on the line, no driver): 2,001 of 16,224 drives dip today, 139 with the guard. But **69 drives get shorter by more than 10 cm.** One I followed: a hover bike scraping up a railing on Blackout hangs there.
- My first version, without "the same step at the old height is free", was much worse: it took a doorway's jamb for the floor and stopped vehicles in doorways they pass today.

So the guard would change what every driver's vehicle does at rails and edges, to mend something I could not bring about in a match.

Not covered: only flat floors, only with the forward key held from a standing start, and no pictures, since there was nothing to picture.
