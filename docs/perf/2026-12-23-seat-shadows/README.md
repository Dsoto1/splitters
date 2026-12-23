# The second view's shadows in split screen on High: a caster only where it can show

Perf session, 23 Dec 2026, last added to 08:47 UTC. Branch `wip/fix-seat-cascade-rule` 3ccb683f1, from main 10138c591.
**Software drawing:** pictures and counts, nothing about frame rate.

## In short

- Each view has a shadow map of three parts (near, middle, far). The first view's map leaves a caster out of a part where its
  shadow can't show. The second view's had no such rule and drew every caster into all three. Now it asks the same rule.
- **Sunstone Crag: no shadow is missing with the rule.** Far trees look different, and there the rule is right: they now match
  the first view's own picture.
- St. Jasper's and Market Town: to come. How much it saves: being counted again (below).

## The pictures, Sunstone Crag

The very same frame on a made clock: with the rule, without, and with it again as the control. Pixels of the second view (of
518,400) that change by more than 8 of 255.

| Place of the second player (x, z) | Day: rule / control | Second sun: rule / control |
|---|---:|---:|
| 1: -112, -12 | 385 / 4 | 359 / 0 |
| 1 and 2 swapped: 112, 12 | 4 / 1 | 15 / 6 |
| 2: 112, 12, the first player elsewhere | 4 / 0 | 8 / 0 |
| 2, swapped: 20, 0 | 0 / 0 | 0 / 0 |
| 3: 20, 0 | 0 / 0 | to come |
| 4: 108.7, -12.1 | 65 / 10 | to come |

The map's own sun stands about 9 degrees up, the second one about 12: the day is the harder case here.

- `sunstone-day.jpg`: place 1. Top: without, with. Middle: the first view's own picture of that place, and the difference made
  six times brighter. Bottom: place 4 with the rule, and its difference.
- `sunstone-trees.jpg`: the row of far trees at place 1, enlarged: without, with, the first view. Without the rule two shadow
  sets of each tree are drawn over each other and its crown is too dark.
- `sunstone-low-sun.jpg`: place 1 under the second sun, laid out as the first two rows of the day sheet.

## A fault the pictures caught

The first version (2ae6ca98d) lost a crate's shadow near the second player: 23,522 pixels at place 1. A prop placed many times
draws its copies through a low-detail shape parked far under the map; only its source says it has copies, so the rule judged it
by its parked place. Cured in 3ccb683f1, with a test that failed first. Whether the first view's own rule loses such shadows on
main (LOD-SHADOW) is a question of its own: in these pictures letting those shapes in changed nothing.

## How much it saves

**Written off:** 62 % of the second map's draws on Sunstone Crag, 72 % on St. Jasper's, 39 % on Market Town. They counted the
parked shapes as droppable, so they are too high. To be counted again on 3ccb683f1.

## To repeat

From a worktree with a build of the branch, `CHROMIUM=<path>`:

    node seat-look.mjs <map> <site dir> <pictures prefix>
