# Things lying about, and windows' bars (St. Jasper's, 45 FPS)

Lane A, helper 3, 28 December 2026, for STJ-FRAMES: what the scene draws and nobody can see. Three steps, each with a switch of its own. High's picture stays as it was.

**Counted** on High over 164 views (all 41 starts, four ways each), the draws and triangles of these things alone, a mean view. `views.cjs.txt` counts them in the engine's own draw call. Both columns are the same build, the first with the three switches off; the base without the change gave the same numbers.

| | switches off | on |
| --- | --- | --- |
| Pickups in the picture | 12.05 draws, 138,692 triangles | 7.76 draws, 19,688 |
| Pickups in the water's depth map | 1.81 draws, 32,899 | 0.05 draws, 38 |
| Pickups in the sun's shafts | 2.24 draws, 21,187 | 0.03 draws, 137 |
| Pickups in the sun's shadow maps | 0.96 draws, 4,261 | the same |
| Windows' bars in the sun's shadow maps | 2.80 draws, 91,753 | 0.02 draws, 65 |
| Windows' bars in the picture | 0.87 draws, 28,523 | the same |
| Window panes in the picture | 6.19 draws, 2,040 | the same |

## The steps

- **`?perfoff=pickuplod`: a pickup far off is its model's lighter level.** Every copy on the map was drawn at full detail, however far. Now it changes 12 m off (out at 14, in again at 10; through a scope farther, in split screen nearer), by the helpers and the distance of the guns in others' hands (HELD-LOD, propLod.ts). The guns had a lighter model already. The medkit, the ammo cache and the eight typed ammo boxes had none: ours is made from the files as shipped with the gun tool's own `lod` (`content/guns.json`), a fifth of the triangles, three tenths for the five tactical boxes, whose side tore at a fifth. The full models are the same to the byte. The ten files grow by 609 kB together (23 to 89 kB each).
- **`?perfoff=pickupview`: a view draws only the pickups it can see,** in the sun's shafts and the water's depth map too. Those went by the batch's bounds, which reach over the whole map: a medkit was in the depth map of every view. The box told for a pickup (sideCopies.ts, for whoever leaves out what can't be seen) holds it at every turn and its whole bob: as far round its upright axis as its farthest corner reaches, and 17 cm above and below the height it was measured at (the bob is 16 cm from end to end). It is checked each time the pickup is placed, so one put elsewhere has a new box in that same picture. (Counted before that step, with a box that turned along.)
- **`?perfoff=barshadows`: the windows' sash bars are kept with the still casters.** 2,726 bars in one mesh were drawn into all three shadow maps in every picture. Now they cast by 64 m squares (ten of them) that say when they change. How often that is: three headless matches of 64 bots, five minutes each, broke 13 and 17 barred windows a minute with the Chaos set and 14 with Standard, so one every four to five seconds on the whole map. Such a break has only the maps drawn again that its square is in, one a picture.

## Pictures

![Each lighter model beside its full one, close up and as it looks 12 m off](lighter-models.jpg)

![In the match on High, the full model above, the lighter one below, the clock held: energy cells and a rocket launcher at 14 m, a medkit at 14 m, a rifle box at 14 m, an ammo cache at 14 and 20 m](in-the-match.jpg)

(Taken with the tactical boxes' first cut, a fifth of the triangles; they ship with three tenths.)

![The sun through barred windows: before, now, and with the new shadow meshes switched off](bar-shadows.jpg)

The sun patches are the same before and now, to the point; with the shadow meshes off the bars' shadow is gone, so it is these that draw it.

## Tried and left out

- **The bars without their two hidden ends** (12 triangles to 8, no draw saved): at the arched windows an end shows from close by.
- **The panes in 64 m squares** instead of 32: 6.4 draws to 4.1. But split screen leaves far windows out of a view by those squares, and it would have left out other ones.

**Not tried:** a real graphics card, a match with other people, the time a frame takes.
