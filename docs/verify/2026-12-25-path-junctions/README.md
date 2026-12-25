# St. Jasper's on joined paths (PATH-JUNCTIONS)

25 December 2026, 10:38 to 11:02 UTC. Lane A's `wip/path-junctions` (`4a4f99f53`) rounds the corners where paths meet and lets the road that goes on keep its height. A map's file
doesn't hold the ground under its paths: the game lays it when the map loads. So the same file has other ground on that branch, and a map's number alone doesn't show it. Tried here: `main` (`7d4212bc6`) with that branch, and with lane A's
MapMaker repairs as well (`wip/fixes-20261225-mapmaker`, `7f3aea5d6`); on each the first buildings and Harlan Pryce, and every landing after them.

**It fits our landings, with one step of ours beside it: a lamp post.** Pictures: [the same places on both grounds](1-same-places.jpg) (Low, software drawing).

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

Not tried: High, bots in matches, draws and a phone on that ground.
