# Trees at middle distance cost no more leaves than close up (LEAF-FILL)

27 December 2026, St. Jasper's helper session (lane A), for lane A's lead and the perf session. Branch `wip/leaf-fill-20261227`, off main fdd842334.

**In short:**

- **The fault:** from 30 m on, every broadleaf tree took 255 leaf cards of 1.6 times the size, however many leaves it has close up. So it cost *more* to fill further away: an oak 1.16 times, a birch 2.15 times its close level.
- **The cure is five numbers:** smaller cards at that distance, matched to each kind. No tree, no map, no material, no code of the game changes.
- **It looks better, too:** the new middle level is nearer to the close one than today's. The birch no longer turns into a ball.
- **St. Jasper's trees have 31 % less leaf area at middle distance,** other wooded maps 20 to 37 %.

## Pictures

At the distance where the close level gives way (30 m on High, 18 m on Low): left the close level, in the middle today's, right the new one.

![High](sheet-high.jpg)

[Low](sheet-low.jpg)

**Down St. Jasper's avenue and over the green:**

![The avenue](sheet-avenue.jpg)

## Numbers

Measured by drawing the leaf cards with their holes from eight sides (`tools/content/env/leafFill.mjs`), the middle level against the close one (1.00):

| Tree | Cards, size: today → new | To fill: today → new | Picture covered: today → new | Weakest tenth of the crown: today → new |
|---|---|---|---|---|
| Oak | 255 of 1.6 → 255 of 1.35 | 1.16 → **0.82** | 0.98 → 0.96 | 0.90 → 0.89 |
| Maple | 255 of 1.6 → 255 of 1.2 | 1.46 → **0.82** | 1.03 → 0.99 | 0.98 → 0.94 |
| Acacia | 255 of 1.6 → 255 of 1.3 | 1.21 → **0.80** | 1.06 → 0.99 | 0.91 → 0.93 |
| Birch | 255 of 1.6 → 240 of 1.1 | 2.15 → **0.93** | 1.06 → 0.96 | 0.61 → 0.91 |
| Olive | 255 of 1.6 → 240 of 1.15 | 1.88 → **0.91** | 1.00 → 0.97 | 0.90 → 0.92 |

- "To fill": the cards' area as seen from the side, holes and overlaps included. That is what the graphics card goes through.
- "Weakest tenth": the crown cut into ten slices by height; the slice that keeps least of what it covers close up. Slices with next to nothing in them (foot and tip) are left out.
- The jungle tree stays as it is: 0.75 to fill, 0.90 covered.
- Triangles: the same for oak, maple and acacia, 30 fewer for birch and olive. Files: between 1.5 % smaller and 0.8 % larger.

**On the maps** (area of all leaf cards of the placed trees and plants, m², at their middle level):

| Map | Broadleaf trees | Close level | Middle today | Middle new | |
|---|---|---|---|---|---|
| St. Jasper's (main) | 204 | 91,494 | 111,632 | 77,056 | -31 % |
| The Spillway | 330 | 202,317 | 251,176 | 169,996 | -32 % |
| Norman Shores | 194 | 129,336 | 149,911 | 111,910 | -25 % |

## Checks

- A test in `tools/content/test/environment.test.mjs`: at middle distance every broadleaf costs less than its close level to fill and covers as much at every height. On today's numbers it is red (oak: 1.157).
- Size and collision of the five trees are the same as before (the pinned list takes their old entries unchanged).
- Content rebuilt and checked, types, and the 45 test files that read the trees: 615 tests pass.
- The whole unit suite and the browser flows haven't run on this branch: that is GitHub's check.

## Not checked

- **Milliseconds.** This machine has no graphics card. How much of the owner's long pictures this takes away only their computer can say.
- The far level (from 70 m) still has the old, large cards. For birch, olive and maple it now has more leaf area than the middle one. Such trees are small in the picture, so I left it; it could be the next step.
