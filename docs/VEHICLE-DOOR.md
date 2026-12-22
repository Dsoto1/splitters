# VEHICLE-DOOR: what a door should do with a vehicle in its way (prototype, 22 December 2026, lane A)

Prototype branch `proto/vehicle-door-guard` only (from main 4032b904c). Nothing here is meant to land as it is: the
switch is a global a test sets, the default is today's door. Lane B's failing test (`vehicleDoor.test.ts`, their
`proto/vehicle-door` 0bca30a7d) is copied in unchanged.

## When it goes wrong today

A door only waits for a living player or bot standing in it. What happens to a vehicle depends on whether it has gone
to sleep (about half a second after it stops, its physics are skipped until something touches it):

- **Asleep:** the leaves close straight through it and it doesn't move. Open the door and it drives off. But if someone
  gets in while the door is shut through it, it wakes inside the leaves, is lifted 1 m and is stuck for good.
- **Just stopped, or its driver has just got out:** the leaves throw it at 6 to 9 m/s, up to 3 m sideways and 1.2 m
  up, into the wall. Mostly stuck for good.
- **Driver aboard but sitting past the doorway, the hull still in it:** thrown the same way, driver and all.

The troop buggy is the one that gets thrown. The gun jeep, armored rover and hover bike stood still in every case.

## Three doors compared

15 cases, 3 m doorway, 0.6 s doors; "drives" is how far it gets in 3 s of reverse or forward once the door is open
again. `vehicleDoorCases.test.ts` prints this table.

| Case (troop buggy unless named) | Today | The door waits | Set out on the nearer side |
|---|---|---|---|
| Asleep in the middle | shuts through it, drives 10.7 m | waits | out in 1.7 s, shuts, 10.7 m |
| Just stopped | thrown 3 m, 1 m up, drives 2.3 m | waits, 10.7 m | 1.7 s, 10.7 m |
| Driver out 0.2 s ago | thrown, **stuck** | waits, 10.7 m | 1.7 s, 10.7 m |
| Asleep, someone gets in while shut | lifted 1 m, **stuck** | waits, 10.7 m | 1.7 s, 10.7 m |
| 1.2 m past the middle, or 1.2 m short | shoved 1.1 m at 6.7 m/s | waits | out on that side in 1.2 s |
| Turned 25 degrees | thrown, **stuck** | waits, 5.8 m | 1.8 s, 2.8 m (it rubs the wall beside the door) |
| Far side blocked | **stuck** | waits, 6.3 m | tries far, then near: 2.6 s, 6.3 m |
| Both sides blocked | **stuck** | waits | waits (moved 0.9 m, 0.2 m up) |
| Driver aboard, middle | waits | waits | waits |
| Driver aboard, 1.6 m past | thrown at 6.9 m/s | waits | waits |
| Gun jeep, rover, hover bike | shuts through them | waits | 1.3 to 1.7 s |

## Recommendation

**Set an empty vehicle out on the nearer side; wait for one with someone aboard.** Nothing is ever stuck, and the door
still shuts, about a second later. The plain "door waits" is simpler and as safe, but anyone could then keep an
objective's gate open for a whole match by parking in it.

**For the owner, because it touches gates:** with the recommended rule a gate can still be held open in two ways, both
by the vehicle rather than by accident: someone stays aboard (as a player standing in a doorway holds it today), or both
ways out are blocked. Closing on it instead is what strands it. The alternative for a blocked pair is to let the leaves
push after some seconds and accept a stuck vehicle.

## Second round, 22 December: other vehicles, people in the way, moving blocks (GPT's follow-up)

`vehicleDoorMore.test.ts` and `vehicleMover.test.ts` print these (set `DOOR_OUT` to a file).

- **Tank** (2.94 m wide, so it fits the 3 m doorway by 3 cm a side; the first version of this page said it didn't),
  **troop truck, supply buggy, speeder, snow sled:** today the door shuts straight through them and they never move, a
  driver just out or not; they drive off later. Only the troop buggy is thrown. With the recommended rule they are out in
  1.3 s (sled) to 1.9 s (tank), straight, no climb. A nose just in the doorway is backed out in 0.8 s.
- **The hauler** is 3.2 m wide and can't get into a 3 m doorway; its nose is set back in 0.8 s.
- **No promise of two seconds.** The slowest is 2.6 s (the first side blocked, then the other), and a vehicle that rubs
  the wall can take longer.
- **Someone standing where the vehicle comes out:** it slides through them at 2.5 m/s (the game never pushes a person
  below 5 m/s, run-over speed). They aren't hurt or moved, they end up inside the hull and can walk out. It looks wrong,
  so the rule should count a person in its path as a blocked side: try the other side, else wait. Not built.
- **A moving block (a gate made of blocks) has the same fault and this rule doesn't cover it:** it passes through a
  sleeping vehicle, and a troop buggy someone gets into while the block is inside it stays stuck after the block has
  gone (from the side, 3 m/s). Tank and hover bike drive off. The common cause is a solid body standing inside a
  sleeping vehicle that is then woken. Its own item, after the owner's choice on doors.

## Left before it could land

- The numbers belong in one place with a name each (2.5 m/s, a third of a second without progress, 0.12 m of climb).
- Bots waiting for a door: they already wait for one held by a body; the extra second should be checked on a map.
- A person in the vehicle's path counts as a blocked side (above). Moving blocks are a separate item.
- Maps with both doors and vehicles near them (within 40 m): Fernwood Moon, Flatpack Depot, Glacier Line, Iron Compound,
  Ironhold Prison, Neon Galleria, Obsidian Orb, Primeval Park, Runway Nine and the coverage map.
