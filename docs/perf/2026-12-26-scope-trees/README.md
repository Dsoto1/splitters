# Trees and ground plants through a scope (finding, no code)

The perf session, 2026-12-26, on the lead's order. Main's code (2e59452cc), headless software drawing: triangles, draw calls and pictures count; the milliseconds only compare one way with another.

## In short

- **Trees: leave them.** Past 140 m on High (84 m on Low) a tree is a flat card, and through 2x, 4x and 10x it is hardly told apart from the full tree. The one flaw found: on Low at 10x, a straight upright seam through a crown at 100 m.
- **Grass is what is missing.** It ends at 60 m on High and 30 m on Low, so a hill at 200 m is bare in the scope. Drawing it out there shows, costs up to twice the triangles on High, and could hide a prone player from the scope.
- **Proposal: build nothing now.** The grass is a gameplay question first (below).

## Pictures

- `close.jpg`: the three clearest differences, full size (The Spillway).
- `spillway-high.jpg`, `spillway-low.jpg`, `primeval-high.jpg`, `primeval-low.jpg`: 100, 200 and 300 m; the eye, then 2x, 4x and 10x, each today and full.

"Full" has the trees at the level their size in the scope would give them **and** the plants drawn as much farther as the scope magnifies. So a difference in the grass is the plants', one in a crown the trees'. In Primeval Park a fence and near grass hide much of the 200 and 300 m trees; those rows say little about trees.

## What stands there

| | 100 m | 200 m | 300 m | Ground grass |
|---|---|---|---|---|
| High, today | light tree (~250 triangles) | flat card (4) | flat card | to 60 m |
| Low, today | flat card | flat card | flat card | to 30 m, about a third as dense |
| High, by size at 2x / 4x / 10x | ~900 / full / full | ~250 / ~900 / full | card / ~250 / full | |
| Low, by size at 2x / 4x / 10x | ~250 / ~900 / full | card / ~250 / ~900 | card / ~250 / ~900 | |

A full tree is about 1,000 to 2,500 triangles. Bushes and tall plants reach a little farther than grass (70 to 130 m on High).

## What it would cost

Millions of triangles in the frame at 4x, the first of two views on each map:

| Map | Graphics | Today | All trees by size | Only trees in the view | In the view, lightest real tree | Plants farther, trees as today |
|---|---|---|---|---|---|---|
| The Spillway | High | 0.88 | 1.10 | 1.10 | 0.96 | 1.76 |
| The Spillway | Low | 0.24 | 0.34 | 0.30 | 0.28 | 0.32 |
| St. Jasper's | High | 1.63 | 4.17 | 1.83 | 1.76 | 1.76 |
| St. Jasper's | Low | 0.78 | 1.15 | 0.85 | 0.82 | 0.81 |
| Market Town | High | 0.89 | 4.66 | 1.23 | 0.93 | 0.85 |
| Market Town | Low | 0.37 | 1.74 | 0.57 | 0.48 | 0.38 |
| Primeval Park | High | 2.73 | 7.17 | 3.15 | 2.96 | 4.66 |
| Primeval Park | Low | 0.62 | 1.07 | 0.81 | 0.78 | 0.99 |

- **At 10x** all trees by size goes to 14.8 M (Primeval Park, High) and 8.2 M (St. Jasper's, High).
- **The change itself**, the first time the scope goes up: all trees up to 160 ms, only those in the view 0.6 to 5.4 ms, the lightest real tree 0.2 to 2.4 ms, plants 0.3 to 2 ms (all views and magnifications).
- **Draw calls at 4x**, both views: trees in the view +2 to +91, the lightest real tree 0 to +44, plants +27 to +143 where there is much grass (The Spillway, Primeval Park).
- Market Town's plants come out a little under today at 4x: its views hold little grass, and something else in the frame changed between counts (up to 18 % fewer triangles in its second view on Low, not looked into). Read small differences there as nothing.
- Runway Nine has no such trees, so there was nothing to count.

## Proposal

1. **Trees: nothing.** Even when only those in the view change, they cost 9 to 71 % more triangles at 4x and 21 to 100 % at 10x, for a picture hardly told apart. If the seam on Low ever bothers someone: the lightest real tree, in the view only, from about 6x up (+7 to 15 % at 10x on Low).
2. **Grass: leave it unless the owner wants it.** For: a hill in the scope looks like the hill one walks on. Against: up to about twice the triangles on High (+114 % at worst, 10x on The Spillway); and grass drawn only for the one with the scope hides a prone target from them alone, and differs between Low (a third of the grass) and High. Today the ground at 200 m is bare in the scope on every setting, so a prone player there has no grass in front of them.
3. **If wanted anyway,** the cheap look is the ground's own colour and texture at that distance, not blades: nothing to hide behind. Not measured. `envScatter.ts` is core-feel's.

## How it was measured

Each view holds still, 60 to 350 m from most of the map's trees in front of it (Market Town: SCOPE-FAR-MODELS' views). The game sets every tree's level again each frame, which undid the first pass; the numbers here are from a second pass with that update held and the levels set by the script. Not measured: real graphics hardware, and frame time in play.
