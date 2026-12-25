# St. Jasper's on joined paths (PATH-JUNCTIONS)

25 December 2026, 10:38 to 11:02 UTC. Lane A's `wip/path-junctions` (`4a4f99f53`) rounds the corners where paths meet and lets the road that goes on keep its height. A map's file
doesn't hold the ground under its paths: the game lays it when the map loads. So the same file has other ground on that branch, and a map's number alone doesn't show it. Tried here: `main` (`7d4212bc6`) with that branch, and with lane A's
MapMaker repairs as well (`wip/fixes-20261225-mapmaker`, `7f3aea5d6`); on each the first buildings and Harlan Pryce, and every landing after them.

**It fits our landings, with one step of ours beside it: a lamp post** (step 35 now, in the same train). Pictures: [the same places on both grounds](1-same-places.jpg) (Low, software drawing).

| | Today's map | With the first buildings | With Harlan Pryce |
|---|---|---|---|
| Points of the ground that move by more than 5 mm | 407 | 412 | 414 |
| The most | 63 cm, at (75, −105), in the street by Wexcombe | the same | the same |
| Things on ground that moves by 2 cm or more | 22 | 23 | 22 |
| Bots' ways there, of 1,888 | | 1,888 | 1,888 |

- **What stands on it** are trees, lamps, a low wall, a pier and one old lantern post. All go along by themselves or stay in the ground, but one: **the lamp post at the drive's mouth, (63.5, −12.5), hangs 16 to 21 cm over the ground** and half its
  foot stands on the drive's new corner. That is so on today's map too. One step moves it 1.1 m onto the lawn: `draft-lamp-down.json` (`SEED=158`), only together with PATH-JUNCTIONS or right after it, never before.
- **No block, step, start, pickup or flag** stands on ground that moves by 2 cm or more. Beside the buildings it moves by 6 cm at most: at Ravelstone's end the floor stands 3 to 7 cm over the ground instead of 7 to 11. No grass comes through a floor
  that doesn't today.
- **Bots:** the same ways, in the mean as long as before; one 5.8 m shorter, none more than 17 cm longer; flag to flag 257.7 m as before. No trap, and the map check names the same four small things.
- **The numbers our landings are checked by:** the first buildings' stays. Harlan Pryce's has a second right value there, because two ends of its walks lie 1 and 4 cm otherwise, and so has the gym's (one point of a walk, 6 cm). All the others stay.

Not tried: High, bots in matches, draws and a phone on that ground. All later landings on it: below.

## Every later landing on that ground

25 December 2026, 13:46 to 14:12 UTC, at the word of lane B's lead (13:43 UTC): which things hang or sink by more than 5 cm on the joined paths that didn't before, once the later landings are on the map? Tried with code and map of the next train (`wip/st-jaspers-lamp`, `623eda7dc`: the
joined paths, Harlan Pryce, the small mends and the lamp post as step 35), lane A's small repairs and the third set of pieces, and beside it with the same code laying its paths as today ([`ground-under.mts`](../../map-briefs/st_johns/scripts/ground-under.mts), props, blocks, starts, pickups, flags and mounts).

**None of this session's landings needs a step of its own there, and no number changes.** All nine were landed in a row by their own commands: each changes exactly what it was checked to change (`landing-own.tsv`; the gym's is its second right value, the one named above). One case came up, in the Architecture session's walks.

| Put on, one after the other | Points of the ground that move | What hangs or sinks there and didn't before |
|---|---|---|
| the next train's own map | 414 | nothing; the feet of two banner lamps stand 2 and 4 cm deeper in the lawn, on one side |
| `walk`, the gym with flag and maples, the churchyard with its gate, DeVarne, Brennock, Aldergrove, Wexcombe, Lantern Hall, the lowered starts | 414 to 416 | nothing more |
| the Architecture session's walks | 439 | **Embers' flag: its round plate and ring stand 13 cm deep in the walk's paving.** (An ammunition box by the cairn lies as high over the road as today, and a maple at (13, −64) goes 15 cm deeper into its slope by itself.) |
| its beds, roads, post office, planting, drill field and places | 434 to 446 | nothing more |
| its walks to the front doors | 488 | nothing more |
| the hall and corridor colours, the Athletics session's thirteen indoor lists, the roof stair and the look-outs | 488 to 509 | nothing more |

**For the Architecture session's `steps-walks.json`, two changes:**

1. Its twelfth step goes out. It would set the lamp post, which step 35 has moved onto the lawn, back onto the drive's corner. Their landing script notices and stops on the next train's map (`c115008fde44` in place of `08c3acaf12c8`).
2. A last step comes in: `{"op": "move", "id": "flag_2936", "to": [null, -0.93, null], "what": "Embers' flag comes up with the walk, 14 cm: its round plate and its ring lie on the paving"}`.

The list has 25 steps as before and its number is `c166ef080473` (11 changes), the same on three maps. With it all seven of their landings go on by their own command, and after them the Athletics session's thirteen indoor lists (`735fb010ca83`, as checked); every other number stays.

### On foot at every corner

Every place where paths meet, cross or end and the ground lies 2 cm or more otherwise (55 of 90 on the next train's map): the middle, 3.5 m along each path, four spots on the lawn round it, and every floor, porch and doorstep within 12 m that a player can stand on ([`path-corners.mts`](../../map-briefs/st_johns/scripts/path-corners.mts)).
Bodies of three sizes walk and run between them, both ways, in a real match (Capacity's `walks.ts`).

| Map | Places | Walks in each size | Arrive |
|---|---|---|---|
| the next train's | 1,467 | 8,602 | all but 2 (large: 4) |
| with this session's landings but the lowered starts | 1,442 | 8,434 | all but 2 (large: 4) |
| with everything all four sessions have ready | 1,811 | 10,730 | all but 4 |

**The few that don't arrive are not the paths' doing,** it is the same on today's ground: a ladder in Aldergrove's corner tower that the walker climbs instead of passing, a corner beside the pool half a metre too tight for the large body, and the lorry parked before the gym, which stands in the straight line.
One place has no way at all, the top of the gate 3.6 m up. The least room over any way is 2.25 m.

**Bots on the same ground** (14:42 to 14:44 UTC): no trap on either map, and all 1,888 ways from every start to every flag, hill, pickup and vehicle are there. On the next train's map each is as long as on today's ground (one 2.8 m shorter, none more than 1.7 m longer) and flag to flag stays 257.7 m; with every list on the
copy the ways are 7 m shorter in the mean, flag to flag 258.4 and 263.3 m.
