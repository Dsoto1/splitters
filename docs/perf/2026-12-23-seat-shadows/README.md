# The second view's shadows in split screen on High: a caster only where it can show

Perf session, 23 Dec 2026, last added to 12:08 UTC. Branch `wip/fix-seat-cascade-rule` 3ccb683f1, from main 10138c591.
**Software drawing:** pictures and counts, nothing about frame rate.

## In short

- Each view has a shadow map of three parts (near, middle, far). The first view's map leaves a caster out of a part where its
  shadow can't show. The second view's had no such rule and drew every caster into all three. Now it asks the same rule.
- **Sunstone Crag: no shadow is missing with the rule.** Far trees look different, and there the rule is right: they now match
  the first view's own picture.
- **St. Jasper's and Market Town, as far as drawn: the same.** What changes most is the edges of trees' shadows (below).
- How much it saves: being counted again (below).

## The pictures, Sunstone Crag

The very same frame on a made clock: with the rule, without, and with it again as the control. Pixels of the second view (of
518,400) that change by more than 8 of 255.

| Place of the second player (x, z) | Day: rule / control | Second sun: rule / control |
|---|---:|---:|
| 1: -112, -12 | 385 / 4 | 359 / 0 |
| 1 and 2 swapped: 112, 12 | 4 / 1 | 15 / 6 |
| 2: 112, 12, the first player elsewhere | 4 / 0 | 8 / 0 |
| 2, swapped: 20, 0 | 0 / 0 | 0 / 0 |
| 3: 20, 0 | 0 / 0 | 0 / 0 |
| 4: 108.7, -12.1 | 65 / 10 | 79 / 4 |

The map's own sun stands about 9 degrees up, the second one about 12: the day is the harder case here.

- `sunstone-day.jpg`: place 1. Top: without, with. Middle: the first view's own picture of that place, and the difference made
  six times brighter. Bottom: place 4 with the rule, and its difference.
- `sunstone-trees.jpg`: the row of far trees at place 1, enlarged: without, with, the first view. Without the rule two shadow
  sets of each tree are drawn over each other and its crown is too dark.
- `sunstone-low-sun.jpg`: place 1 under the second sun, laid out as the first two rows of the day sheet.

## St. Jasper's and Market Town

The run ended at its time limit: 9 of 12 frames on St. Jasper's, 3 of 12 on Market Town. Control 0 to 6 pixels everywhere.

- **Market Town by day:** 0, 3,902 and 4,186 pixels. The 3,902 are the edge of a tree's shadow on the cobbles
  (`market-town-day.jpg`: without, with, the first view, the difference). There 270 pixels differ from the first view's own
  picture with the rule, 2,501 without it.
- **St. Jasper's by day:** 47 to 197 pixels in each of six frames; not looked at one by one.
- **St. Jasper's, the sun lowered:** 60, 3,260 and 3,259 pixels. The larger ones are a strip of road and a spot by a door
  (`st-jaspers-strip.jpg`, enlarged: without left, with right). Letting the left-out shapes back in by halves named them:
  five, each a tree's shadow set for another part of the map (maple, oak, pine). No building or prop among them.

## A fault the pictures caught

The first version (2ae6ca98d) lost a crate's shadow near the second player: 23,522 pixels at place 1. A prop placed many times
draws its copies through a low-detail shape parked far under the map; only its source says it has copies, so the rule judged it
by its parked place. Cured in 3ccb683f1, with a test that failed first. Whether the first view's own rule loses such shadows on
main is the next part.

## LOD-SHADOW: the first view's own rule, on main

Main 04b5b43ac, Sunstone Crag, High, one player, looked at only; nothing is changed. The view stands 4 m beyond the distance where
such a prop goes to its lower level; the same frame as it is, with the parked shapes let in, and as it is again.

| Prop | Distance | Pixels that change | Control |
|---|---:|---:|---:|
| Red steel drum | 24 m | 352 | 1 |
| Pine crate | 24 m | 136 | 0 |
| Long pine crate | 38 m | 65 | 1 |

**So main loses these shadows, for one player too.** They are small in the picture (`lod-shadow-sunstone.jpg`: drum above, crate
below; today left, let in right). On this map 8 placed props in 3 kinds can have it. Letting them in cost 3 more shadow draws
in the frame. Market Town and St. Jasper's: to come.

## How much it saves

**Written off:** 62 % of the second map's draws on Sunstone Crag, 72 % on St. Jasper's, 39 % on Market Town. They counted the
parked shapes as droppable, so they are too high. To be counted again on 3ccb683f1.

## To repeat

From a worktree with a build of the branch, `CHROMIUM=<path>`:

    node seat-look.mjs <map> <site dir> <pictures prefix>
