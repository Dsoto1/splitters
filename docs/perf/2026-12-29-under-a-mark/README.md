# What it costs to find the surfaces under a mark

Marks are blood, scorch, oil and goo on the ground (`splatDecals.ts`). St. Jasper's, 32v32 CTF, Chaos, High, the eye put into the thick of the fight every four seconds; software browser with the draw calls left out. My machine, so read shares. No game code changed.

**In short:** marks cost about 0.3 ms a picture in such a fight, half of it finding the surfaces. The search looks at far more than it needs: **485 things for each mark, of which 10 are under it**. It isn't slow sums, it is reading hundreds of objects scattered over memory: the same search done again at once takes a thirtieth for a small drop. Two small changes should take away over half of the search, about 0.1 ms a picture, and 0.4 ms of each mark in a burst. Worth doing, but behind the far chunks' cheap flight.

(In EFFECTS-SPIKE I wrote that a blood drop of 20 cm asks some 30 meshes. Over 400 marks it is 10 meshes looked into, out of the 485.)

## The numbers

A search, mean ms (count of marks):

| | in the fight | the same place again, a picture apart | again at once |
| --- | --- | --- | --- |
| blood under 1 m (181) | 0.83 | 0.13 | 0.02 |
| blood 1 to 4 m (46) | 0.88 | 0.23 | 0.06 |
| scorch over 4 m (65) | 1.43 | 1.03 | 0.71 |
| oil over 4 m (33) | 1.48 | 1.44 | 1.07 |

Where the time goes in the fight (a profile of 50 s, 400 marks, 354 ms in all):

| | share |
| --- | --- |
| asking each of the 485 for its box and whether it is on | 35 % |
| finding which copies of a batch are near (5 or 6 batches a mark, hundreds of copies each) | 22 % |
| the triangles themselves: 340 looked at, 80 kept | 12 % |
| the list of the 485 | 10 % |
| the rest | 21 % |

## What I would change (`splatSurfaces.ts`, `splatDecals.ts`, both ours; one switch each)

1. **The boxes of what stands still kept side by side** in one array with the index that already holds them: only what truly meets the mark's box is then asked itself. A third of the search or more.
2. **A batch's copies found by cell**, as a big mesh's triangles are: most of the 22 %. The trees' farthest level, cards of four triangles over the whole map, is asked for every third mark or so and could be left out altogether, if we agree that a card in the distance takes no mark.

The same marks before and after would be compared triangle by triangle.

## Built (08:05 UTC 12-29, `wip/marks-boxes` 2fa178a23, on 3f684d4f1): both

1. **`markboxes`**: the boxes of what has a frozen place (819 meshes here) lie side by side. Batches, whose box follows their copies, are still asked themselves. More than half of the list were things that never take a mark: held guns, dropped ones, tracers, sparks, stand-ins of bodies. They are no longer listed.
2. **`copycells`**: a batch of 48 copies or more is listed by squares of 8 m. Built anew when its matrices are written.

In the fight, switched every 15 s in one page, twelve stretches:

| | before | with 1 | with both |
| --- | --- | --- | --- |
| things asked for each mark | 347 to 358 | 67 | 77 |
| a search, mean ms | 0.82 | 0.61 | **0.48** |
| median ms | 0.6 | 0.5 | **0.3** |
| laying marks, ms a picture (about 20 pictures a second here) | 1.0 to 1.3 | 1.0 | **0.6** |

The column "with 1" is from a run of its own (before: 1.3 there; 1.0 in the run with both). At 40 pictures a second, half as many marks fall on each, so expect about 0.1 to 0.2 ms a picture; not measured at that pace.

**The same marks:** 1,200 marks of the fight laid both ways at the same moment, 199,439 triangles, not one different.

**In the same picture** gone from the kept boxes and lists, each with a test (`splatsBoxes.test.ts`): a frozen mesh that is moved, hidden, shown again or thrown away; a copy that breaks, comes back, moves, or a batch with fewer copies. One that moves is found at its new place too, which before took up to two and a half seconds beyond its 16 m square. Not covered: a frozen mesh whose shape is changed where it stands (nothing in the game does that in play, as far as I found); it is seen when the list is next made, within two and a half seconds.

## The page's 44 to 46 MB a second, by its biggest sources

The same fight, on `wip/bodies-cost` 3f684d4f1, two samples of 30 s (`a / b`). The parts before that branch: docs/perf/2026-12-29-garbage-2.

| part | MB a second | where, and whose |
| --- | --- | --- |
| drawing the meshes | 7.8 / 8.1 | Babylon's own render loop: lights, shadows and matrices bound for each mesh |
| **hands and guns posed on the bodies** | **6.5 / 5.9** | `characterAnimator.ts` 2761 `pose`, most of it in 2847 `placeHands`: lane A |
| **clips playing and starting** | **5.3 / 4.6** | Babylon's `_interpolate` and `beginDirectAnimation`, asked for by `characterAnimator.ts` (1631 `driveClipGait`, `play`): lane A, `wip/clips-kept-20261229` |
| many small ones in the frame | 5.7 / 5.5 | none over 0.35 |
| bodies, `updateAvatars` | 3.9 / 3.4 | `view.ts`, 1.2 of it in the function itself: lane A |
| the rest of the effects (fires, blood) | 2.6 / 3.1 | ours |
| impacts and blasts as they begin | 2.2 / 1.7 | mixed |
| choosing what to draw | 2.2 / 2.1 | Babylon's walk over the meshes: lane A |
| the packs' effects | 1.3 / 1.7 | ours (4.4 / 5.4 before) |
| marks | 1.2 / 1.2 | ours |
| messages from the match | 1.0 / 0.8 | core-feel |
| the rest | 6.8 / 5.9 | |

Outside our files two sources are over 4 MB a second, the two in bold, both lane A's. By single function the largest is 2.3 (Babylon's loops over lists), so there is no one line that makes it.
