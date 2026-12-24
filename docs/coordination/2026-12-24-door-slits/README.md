# Light through shut doors (DOOR-SLITS)

Core-feel, 11:40 UTC 24 December 2026. `wip/fix-door-slits` 42e91dec5, from main 01958a957; for the drawing round after 57ddd643c.

**What was wrong:** the plank door's boards stood 2 cm apart and the arched door's 1.5 cm, with gaps at the posts; the two leaves
of the sliding and the blast door 2 cm. On the arched door light also came over the stepped tops of the boards, beside the hinge.

**What changed** (`scenarioVisuals.ts`, no new mesh): boards and leaves touch each other, the posts and the lintel; each board of the
arched door rises to the arch at its inner edge, its outer corner inside the stone. Open sliding leaves stand 1 cm inside the wall.

**Pictures:** `shut.jpg` (today above, repaired below, a lit panel 0.5 m behind each door), `open.jpg` (nothing stands out of the wall).
On the coverage map, software rendering. Drawn with the built page, whose old expressions were swapped for the new ones as it
loaded (each found exactly once): `doors.mjs`. The branch itself has not been built yet; its typecheck and the 47 tests of the
files that use it pass.

**Pixels of the panel seen through the shut door**, 640 x 480, from both sides (a, b), straight on and at a slant:

| door | view | High | Low |
|---|---|---|---|
| plank | a front | 578 -> 32 | 1,885 -> 0 |
| plank | a slant | 1,046 -> 40 | 1,003 -> 0 |
| plank | b front | 652 -> 92 | 1,093 -> 27 |
| plank | b slant | 1,082 -> 90 | 1,004 -> 0 |
| arched | a front | 1,972 -> 67,805 | 2,701 -> 3 |
| arched | a slant | 2,408 -> 74 | 2,838 -> 8,997 |
| arched | b front | 1,894 -> 0 | 2,707 -> 0 |
| arched | b slant | 2,393 -> 92 | 3,225 -> 0 |
| sliding | a front | 800 -> 199 | 1,365 -> 0 |
| sliding | a slant | 104 -> 120 | 0 -> 0 |
| sliding | b front | 992 -> 430 | 1,370 -> 6 |
| sliding | b slant | 55 -> 70 | 0 -> 0 |
| blast | a front | 696 -> 21 | 1,364 -> 0 |
| blast | a slant | 30 -> 26 | 0 -> 0 |
| blast | b front | 780 -> 90 | 1,364 -> 0 |
| blast | b slant | 160 -> 88 | 13 -> 0 |

- The arched door's two large numbers after the repair are a ride that drives through that doorway and stood in the view (red and
  black in the picture), lit by the panel or not: no light comes between the boards there.
- What is left on High (20 to 430) shows as no line in the pictures; moving grass and drifting light change between the two
  drawings. On Low, with little of that, 12 of 16 views read 0, three 3, 6 and 27, the last is the ride. I did not trace every one of those pixels.
- The second arched door of the map was left out: from one side the camera would stand inside a small room.
- The blast door was not drawn open (it opens by its button only); its leaves move as the sliding door's.
