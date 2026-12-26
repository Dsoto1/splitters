# Walks, distant pines, arches and the thin lines at joints (25 December 2026)

Lane A's lead, with two patches of St. Jasper's Architecture session. Branch `wip/pine-tops`. Drawn things only: no map file, no format number, nothing solid moved (the collision boxes of 94 maps and of 3,720 rooms in every choice are the same as before).

| What | Before | Now |
|---|---|---|
| **Brick walks and cobbled paths** (PATH-BRICKS, `size` in `PATH_LOOKS`) | bricks 53 to 68 cm by 15, setts 34 by 27: twice as large as real ones | bricks 27 to 34 cm by 7.5, setts about 17 by 13.5; the same materials on walls and floors as before |
| **Pines, spruces, larches, cypresses in the distance** (PINE-TOPS) | the third model (70 to 140 m on High, 42 to 84 on Low) was a bare pole with a tuft on top | the crown keeps its height and width |
| **Arched doors, windows and archways on dressed fronts** (ARCH-HOOD-STEPS, Architecture's patch) | the trim climbed round the arch in steps | one ring of stones along the arch's own curve |
| **Half-timbered and Egyptian fronts** (FRONT-BANDS, Architecture's patch) | boards and bands ran across the ground floor's doors and windows | they stop at doors and windows |
| **Joints of curved walls, bent roads, arches, roof ridges** (HIDDEN-EDGES, `clipInOthers` in `map/faces.ts`) | the hidden end of a piece came through the next one as a dotted line one pixel wide | it isn't drawn |

## Walks

Only St. Jasper's has such walks (2 of brick, 15 cobbled). In motion, ten pictures at walking pace, by the share of pixels that jump from one to the next: a brick walk is calmer than before all along (6 to 10 m ahead 66 → 16 % on Low and 70 → 19 % on High, close by 52 → 38 and 54 → 41 %). A cobbled path is calmer from about 10 m on (21 → 15 and 24 → 19 %) and a little busier close by (47 → 52 and 50 → 54 %).

![Walks at St. Jasper's before and now, High](walks-high.jpg)

## Pines

The third model against the second one, by the area it covers and the share of the outline they have in common:

| | Before | Now | Triangles |
|---|---|---|---|
| Tall pine | 1.00 / 0.67 | 0.99 / 0.70 | 138 → 190 |
| Spruce | 0.85 / 0.66 | 1.00 / 0.85 | 174 → 286 |
| Larch | 1.06 / 0.55 | 1.03 / 0.60 | 134 → 176 |
| Cypress | 0.21 / 0.18 | 0.98 / 0.81 | 68 → 228 |

The limit is 300 triangles. In view on Backwoods 2.0 to 2.7 % more triangles on Low and 2.4 to 6.6 % on High; on Apex Ring 0.1 % on Low.

![Distant pines on Backwoods before and now, High](pines-high.jpg)

## Joints

The level is drawn a hair behind whatever lies in its planes, and the more edge-on a surface is seen the further back: up to a pixel's depth. At a joint of a curve the next piece's end lies a few millimetres under that surface and looks at the viewer, so it won: a dotted line. Now a face that ends at most 2 cm under the surface of a piece turned another way is cut there, and one that is hidden whole, by several pieces together as well, isn't drawn. What else is hidden stays, because it shows nowhere and would cost triangles.

Counted by exact rays in twelve pictures of each of 90 maps (960 × 540): 48,300 such pixels before, 10,400 now; those of another material than the wall they show in, 8,500 → 4,600; no map worse; triangles 3.9 % fewer in all (St. Jasper's 423,115 → 407,310). The pass itself takes less time than before: Sandfall Colosseum, the slowest, 15.0 → 12.6 s, St. Jasper's 5.1 → 3.9 s (in turns, on a busy machine). What is left, where it was looked at, is really there: gaps and grooves of a few millimetres between blocks.

![A round tower and an arch at St. Jasper's before and now, Low, enlarged](joints-low.jpg)

Looked at in pairs on 26 December: on Low Undergate, Reactor, St. Jasper's, Citadel, Saltmarsh Harbor and Neon Spire, on High Reactor, Undergate, Market Town and Saltmarsh Harbor. The lines are gone or down to single dots, nothing else changed.

*Tests:* `packages/shared/test/hiddenEdges.test.ts` (five curves, joints of two boxes, slivers, thrown-together blocks, partial updates), beside the older ones for doubled faces, holes and paint.
