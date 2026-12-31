# LOW-BARREL-FIRE: a still flame for the burn barrel and the burning wreck

On Low neither piece showed any fire. Each now carries a still flame of its own, a few folded tongues in the model:
golden heart, orange, darker tips. It is one mesh in its own unlit material, so it takes no light and has nothing that moves.

- `low.jpg`: both pieces on Low at 3, 10 and 30 m, noon and night, today beside the draft (30 m: the middle, enlarged twice).
- `high.jpg`: the same on High, and at 78 m (enlarged five times).
- `maps.jpg`: Low on Iron Compound and Iron Coast, from places a player stands or wades in (written over each picture).

"Today" is the same page with the still flame hidden, a moment apart. The moving flames in `high.jpg` wear main's colours; the camp
fire's new colours (`wip/campfire-flame`) are not in this branch.

## Medium and High

- **Within reach of the moving flame nothing changes.** In all twelve near views on High the moving flame is drawn and the still one is off.
  At 3 m the pictures with and without it differ only in the swaying trees.
- **Past about 70 m**, where no moving flame is drawn, the still one shows (High and Medium, both looked up at 78 m).

## Cost, four of each piece in view

| | Draw calls today | with the flame | Triangles today | with the flame |
|---|---|---|---|---|
| Low | 32 | 34 | 76,530 | 77,322 |
| High | 78 | 78 | 217,208 | 217,208 |

A barrel's flame is 90 triangles, the wreck's 108.

## Nothing pulses

Over 90 drawn frames no pixel of either still flame changes at all (barrel 1,594 pixels, wreck 30,588; Low, night). With Reduce
flashing off it is the same.

That was measured with the scene's colour setting held still, because an **older fault, not from this branch**, does move it. On Low at
night, with the day running, the whole picture (hands, walls, flame) loses colour for about 1.5 s of every 5 s and then gets it back in
one step. Two places write the same setting, the curves' `globalSaturation`:

- the sky's grade (`skyGradeView.ts`: -37 at night), written only while the day's light eases to its next step;
- the low-health grey (`GameView.setGradeSaturation`, asked for every frame), which writes the plain -12 and forgets the sky's part.

In 600 frames at night: -12, -37 for 90 frames, -12 for 209, -37 for 90, -12 (4 jumps). At noon none, as the noon sky asks for no
change. The flame pixels moved by up to 25 of 255 with each jump. It follows that between steps a night or storm sky's own
loss of colour doesn't show in a match. Nothing is mended here.

## Shots, size and bots

- Size, collision box, contacts and surface of both pieces are the same as main's: in the three generated tables only the two flame
  entries differ (the still material's name). Bots plan on those tables, so their paths can't change; no bots were walked for it.
- Wreck: 300,000 rays, old model against new: none ends elsewhere.
- Barrel: its flame stops no shot either (next section).

## No flame stops a shot (31 December)

A shot is tested against the triangles a prop is drawn with, and a prop's own flame was among them, so a brazier's fire stopped
bullets. Now the flame materials the catalogue already names (`flame.hide`) are left out of the shot shape, in both places that
make one: a server's (`propShotShapes.ts`) and the page's (`propShotModels.ts`), by one shared list (`flameMaterials`).

50,000 shots for each prop, from standing eyes 4 to 12 m away, each at a random point of the flame's own surface:

| Prop | On our maps | Stopped by the flame, before | of all shots: would have flown past the prop | Stopped by the flame, now |
|---|---|---|---|---|
| ge_writing_desk (candle) | 2 | 94.7 % | 65.1 % | 0 |
| jg_brazier | 19 | 75.7 % | 59.3 % | 0 |
| sv_campfire | 5 | 79.9 % | 59.8 % | 0 |
| sv_torch_stand | 16 | 94.0 % | 74.3 % | 0 |
| dg_woodfire | 5 | 36.0 % | 13.8 % | 0 |
| burn_barrel (this branch's flame) | 5 | 19.4 % | 8.7 % | 0 |
| landing_craft_wreck_burning (this branch's flame) | 2 | 0 | 0 | 0 |
| im_brazier | 0 | 65.2 % | 51.3 % | 0 |
| im_altar | 1 | 81.1 % | 57.4 % | 0 |
| eg_torch | 14 | 62.5 % | 61.8 % | 0 |
| mv_forge | 0 | 99.9 % | 67.1 % | 0 |
| jt_fire_bowl | 31 | 79.4 % | 55.5 % | 0 |
| jt_altar_fire | 7 | 64.9 % | 53.6 % | 0 |

- Every one of these props keeps solid parts; none was only a flame.
- Nothing else changes: of 3,128 prop and kit models 3,112 give the very same triangles. The other 16 are these 13 and three
  wall and hanging fires that have no collision, so shots never met them.
- Movement, sight lines and the bots' paths go by the boxes, which are untouched.
- An earlier figure for the barrel, 1.48 %, was for shots into a square of 60 cm round the flame, not at the flame itself.

### Fired in the running game (`shots.jpg`)

The built page on Low, the match in its own worker, from 8 m with a wall 6 m behind; "now" is the round 4204924aca, "today" main
573d828936. Where the match and the page put the marks:

| 10 rounds each | Rifle, today | Rifle, now | Pistol, today | Pistol, now |
|---|---|---|---|---|
| Fire bowl's flame | 7 leave a mark in the flame, all 10 reach the wall | **10 on the wall only** | 10 stopped in the flame | **10 on the wall** |
| Torch stand's flame | 10 mark the flame, 1 stops there | **10 on the wall only** | 10 stopped in the flame | **10 on the wall** |
| Barrel's flame | 10 on the wall (main has no flame there) | 10 on the wall | not fired | not fired |
| The bowl itself | 5 stop in it, 5 on the wall | the same | 10 stop | 10 stop |
| The torch's holder | 10 mark it, 5 go on to the wall | 10 mark it, 10 go on to the wall | 6 of 6 stop | 6 of 6 stop |
| The barrel itself | 10 stop | 9 stop, all that were fired | not fired | not fired |

A rifle round goes through thin things and loses force on the way, so it left its mark in a flame and flew on; a pistol round stopped
there. The torch's holder lets a rifle round out behind it more often now, as the flame no longer lies in its way. The middle of the
barrel's flame stands above its box, so shots there passed before this change too. No guest online was tried: a guest's page reads
the shapes with the same code as this one.

## Checks

- 186 tests in 8 files (props, shot shapes, atlas, surfaces, wedges) and the type check pass. One new test in `propFlames.test.ts`.
- For the shots: four new tests (`propShotShapes.test.ts`, `propShotModels.test.ts`); three fail without the change. 165 tests in
  5 files and the type check pass.
- `pnpm content:check` fails on one thing: the palette pictures of these two pieces are out of date. They are not made here.
