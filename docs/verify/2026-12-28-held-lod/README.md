# HELD-LOD: guns in other players' hands use their lighter model far off

28 December 2026. Patch on main c9fde31ca: [held-lod.patch](held-lod.patch) (built on fdd842334, merges clean). Pictures and
numbers are from this container's software graphics. No attachment draft piece is in it.

## What changes

Every held gun already ships with a lighter model, but only crowds of 24 and more drew it. Now it is drawn outside crowds too, from
about 14 m, and the full one again from about 10 m. Your own gun in first person is not touched.

- `content/models.ts`: one function beside `attachLods`. `game/view.ts`: the loaders of the held gun, the second gun of a pair and the
  scope model.
- `game/propLod.ts`, **one file more than you named**: on a split screen, props ignore scopes on purpose. Left so, a
  player aiming there would have seen coarse guns enlarged. Now each view's own zoom counts for held guns. Props behave as before.

## Tests

- `packages/client/test/heldLod.test.ts`: 101 tests. Without the changes in `view.ts` five fail; with only the zoom part taken out,
  the split-screen one fails; as in the patch all pass.
- Crowds: a gun in a crowd is still a copy of the shared source, and the new function is not called. That test passes with and
  without the change.
- 65 test files that touch models, props, view, sights or attachments: 796 passed, 1 skipped. Types clean.

## All guns

93 models: 91 have a lighter one. The medkit and the arc cannon's mount have none and stay as they are.

Compared one by one, near model against far model, at the size they have on a 1080p screen from 10.2 m, the closest the far one is
ever drawn there without zoom. Side view:

| | Middle gun | Worst |
| --- | --- | --- |
| Outline shared by both | 98.0% | 91.4% (flintlock pistol, 9 pixels of 99) |
| Colour difference per pixel, of 255 | 7.4 | 20.4 (railgun) |

[The worst ten](worst-ten.jpg), looked at: large near and far, then true size near and far, enlarged. Large, the far ones show torn
patches on the burst rifle's magazine and handguard and the builder's body. At true size the shape holds; what differs is fine
glints: the railgun's top edge and the hand cannon's bright slide go darker.

## In a match

Measured in the training range on Low with seven bots, [pictures](in-a-match.jpg) looked at. Rows: attachments, muzzle flash, faded fighter;
left the full model, right the far one, enlarged by zoom and held far for the picture. Last row: third person, kill camera.

| | Result |
| --- | --- |
| Muzzle flash | sits at the muzzle at both levels (0 mm off); the front of the rifle's two models is the same, 440 mm |
| Attachments | stay where they are. They have no lighter model and are always drawn in full |
| Scope models | change like the gun (tested) |
| Faded (cloaked) fighter | the far gun fades with the body and comes back solid |
| Pair of guns | second gun full at 8 m, far at 20 m |
| Sniper scope, 3.95 times | full at 20 m and 45 m, far at 70 m |
| Third person | your own gun full, 3.7 m from the camera |
| Kill camera | full at 8 m, far at 23 m |

Read in the code, not tried: at death the held gun is hidden, and the dropped one is a pickup with its own loader. The fired look (grapple claw)
exists only on your own gun in first person. A fighter's glow works on the body, not on the gun.

## Cost

Burst rifles in a row at 20 m (five to seven of them), whole picture, before and after in separate page loads:

| | Triangles before | after | Saved | Draws before | after |
| --- | --- | --- | --- | --- | --- |
| Low | 374,505 | 317,207 | 57,000 | 247 | 246 |
| Medium | 771,917 | 647,229 | 125,000 | 384 | 385 |
| High | 1,234,967 | 1,037,003 | 198,000 | 507 | 508 |
| Low, two views | 986,710 | 819,920 | 167,000 | 605 | 604 |
| Medium, two views | 1,473,906 | 1,231,486 | 242,000 | 783 | 780 |
| High, two views | 2,834,961 | 2,441,125 | 394,000 | 1,257 | 1,286 |

At 6 m nothing changes model. The figures there still differ by up to 36,000 triangles between two loads, so read the savings as
rough. The 29 extra draws on High with two views are there at 6 m too (1,255 and 1,288), so they come from the load, not the
far models. On Low, one view, one rifle fewer had loaded in the "after" run when the row was counted; on Medium, two views, one fewer in "before".

## Not proven

- Real graphics hardware. Times are left out: other work ran on this machine meanwhile.
- The change of model in motion for every gun; it was stepped through on the burst rifle earlier.
- The comparison used the Low setting and one light.
- A split screen with someone aiming was tested in the unit test, not in a match.
