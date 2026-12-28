# Things lying about, and windows' bars (St. Jasper's, 45 FPS)

Lane A, helper 3, 28 December 2026, for STJ-FRAMES: what the scene draws and nobody can see. Three steps, each with a switch of its own. High's picture stays as it was.

**Counted** on High over 164 views (all 41 starts, four ways each), the draws and triangles of these things alone, a mean view. `views.cjs.txt` counts them in the engine's own draw call. Both columns are the same build, the first with the three switches off; the base without the change gave the same numbers.

COUNTTABLE

## The steps

- **`?perfoff=pickuplod`: a pickup far off is its model's lighter level.** Every copy on the map was drawn at full detail, however far. Now it changes 12 m off (out at 14, in again at 10; through a scope farther, in split screen nearer), by the helpers and the distance of the guns in others' hands (HELD-LOD, propLod.ts). The guns had a lighter model already. The medkit, the ammo cache and the eight typed ammo boxes had none: ours is made from the files as shipped with the gun tool's own `lod` (`content/guns.json`), a fifth of the triangles, three tenths for the five tactical boxes, whose side tore at a fifth. The full models are the same to the byte. The ten files grow by 609 kB together (23 to 89 kB each).
- **`?perfoff=pickupview`: a view draws only the pickups it can see,** in the sun's shafts and the water's depth map too. Those went by the batch's bounds, which reach over the whole map: a medkit was in the depth map of every view.
- **`?perfoff=barshadows`: the windows' sash bars are kept with the still casters.** 2,726 bars in one mesh were drawn into all three shadow maps in every picture. Now they cast by 64 m squares (ten of them) that say when they change. How often that is: three headless matches of 64 bots, five minutes each, broke 13 and 17 barred windows a minute with the Chaos set and 14 with Standard, so one every four to five seconds on the whole map. Such a break has only the maps drawn again that its square is in, one a picture.

## Pictures

![Each lighter model beside its full one, close up and as it looks 12 m off](lighter-models.jpg)

![In the match on High, the full model above, the lighter one below, the clock held: energy cells and a rocket launcher at 14 m, a medkit at 14 m, a rifle box at 14 m, an ammo cache at 14 and 20 m](in-the-match.jpg)

![The sun through barred windows: before, now, and with the new shadow meshes switched off](bar-shadows.jpg)

The sun patches are the same before and now, to the point; with the shadow meshes off the bars' shadow is gone, so it is these that draw it.

## Tried and left out

- **The bars without their two hidden ends** (12 triangles to 8, no draw saved): at the arched windows an end shows from close by.
- **The panes in 64 m squares** instead of 32: 6.4 draws to 4.1. But split screen leaves far windows out of a view by those squares, and it would have left out other ones.

**Not tried:** a real graphics card, a match with other people, the time a frame takes.
