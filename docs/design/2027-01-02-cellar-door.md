# The step at a door over a basement (CELLAR-LAWN), measured again

Finding and proposal; no code is changed. Measured on main f2d90d2b93. The fault and its cure are lane A's, of 27 December
2026 (docs/map-briefs/st_johns/patches/cellar-lawn.patch); that patch no longer applies. The one beside this page is the same
cure on `map/settle.ts` as wip/long-building has it (main's lacks the lowest-ground limit beside it, so it wants that branch in).

## What happens

Ground as played before the door, in cm from the ground floor; flat ground made 15 cm under it. A house of 4 by 4 bays with a
door in its south wall, walked at in the game's simulation without a jump, and a bot's way in asked for.

| ground's points | basement | 0.42 m out | 0.8 | 1.5 | 2.5 | person | bot | warned |
|---|---|---|---|---|---|---|---|---|
| every 2 m | none | -15 | -15 | -15 | -15 | in | in | - |
| every 2 m | under all of it, or the door's half | -47 | -39 | -25 | -15 | stopped | none | yes |
| every 2 m | under the other half | -15 | -15 | -15 | -15 | in | in | - |
| every 2 m | the tower, -16 to 16 | -47 | -39 | -25 | -15 | stopped | none | yes |
| every 2.5 m | any of these houses | -15 | -15 | -15 | -15 | in | in | - |
| every 1 m | under all of it, or the door's half | -38 | -23 | -15 | -15 | in | **none** | **no** |

So it is no fault of the long building: one basement does it, on main. New here: with points every 1 m a person gets in, no bot
does, and no warning says so. At 2.5 m this house has no row of points under that wall; where one runs there it would dip
(lane A measured that).

## Which rule

`terrainUnderFloors`, its first pass. A cellar wall ends under the ground floor's slab, 50 cm down, and its top counts as a
floor, so a point of the ground on it goes under that top; the lawn then slopes from there. `stepFeet` has no part in it.
`meetFloors` has to leave those walls out as well, or it brings the ditch back.

## The cure

What stands wholly inside a room the building digs out (`basementCuts`) pulls no ground there: 23 lines in `map/settle.ts`.
With it the lawn is the one of a house without a basement in every case above, the tower too; people and bots walk in.

- Shipped maps, 90, 51 with ground: **one changes**, St. Jasper's, by six points and no prop. 10/67.5 and 10/70 come up by
  4.46 m, inside a room that is dug out; -80/-142.5 and -57.5/-140 come up 2 cm; 165/120 and -140/127.5 go down 10 cm, the
  last 1.5 m from a door.
- Nine test files on ground and buildings: 302 tests pass, 4 fail, all in `doorSills.test.ts`. They use this very fault as
  their example and would be turned round.
- Not done: the full suite, a browser, bots' routes on St. Jasper's, two different builds against each other.

## Why it isn't built

A shipped map changes, and it moves ground both sides of a match stand on: QUEUE has it wait for a map format step, and GPT's
MASTER.md asks for its compatibility to be assessed first. Proposal: land it by itself with the next format step, by the owner
of `settle.ts`, after a look at the six points and the routes on St. Jasper's.

Until then MapMaker's list offers **Put a step there** on such a door. On the tower it adds one block, 3 m by 1 m, its top 20 cm
under the floor ("Put a step before the door"); then a person and a bot walk in, the warning is gone, and undo gives the map
back to the letter.
