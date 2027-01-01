# The planted Riot Shield in its true shape

1 January 2027. `shield-deployed.patch` is the whole change, one commit on main 65de1fcc9 (`git apply --index`). Pictures: `planted-shield-high.jpg` and `planted-shield-low.jpg`, before on the left, the same views after on the right, from a real offline match on the campus map (software drawing; looked at).

## What was wrong
- **The stretch.** The model was built 0.95 m tall and pulled 1.45 x across and 2.05 x up to fill the cover.
- **The pale thing** is the shield's own windows; it is there with nobody and nothing near. The original has white "glass" painted on both faces and a pale haze round it on the back. The build made only some of those triangles clear, so a torn hole with white patches was left, and two panes stood one behind the other.

## What it is now
- The owner's original model, built anew from the full download at one even scale. It gets its height from one more of its own hexagon rows in the middle and in each wing, and from a taller window, whose straight sides are the only thing drawn longer. The wings tuck in 11 cm behind the middle.
- Three real openings with rims and one clear pane each. The middle one runs from 1.43 to 1.83 m, across a standing player's eye.
- Cover and collision are the same numbers; only notes changed in the weapon's file.

| | before | after |
|---|---|---|
| Stretch in the game, across / up | 1.45 / 2.05 | 1.00 / 1.00 |
| Triangles, near / from 12 m | 6,000 / 1,200 | 5,998 / 1,198 |
| File | 518,224 bytes | 516,156 bytes |
| Maps | 512, 512, 256 px | the same |
| Making one when planted, Low (software) | 1.5 ms | 1.5 ms |
| Making one when planted, High (software) | not taken | 1.5 ms |

The file is fetched ahead while you carry the shield, as before, and the code that plants it is unchanged.

## Flaws and what isn't proven
- Close up from behind, the lines are soft: the colour map is still 512 px, so that Low stays as cheap.
- From behind, the pointed ends of the wing windows are a little pale.
- The middle is about 2 cm narrower than its cover on each side above the wings (6 cm before).
- Whoever stands behind the window can be seen through it, and more of them than before, as it is taller and clear.
- No real graphics card and no person yet; the browser flows were not run.

Tests: `packages/client/test/plantedShield.test.ts` (fails on the old model at 1.446, passes now) and five in `tools/content/test/rows.test.mjs`; 144 tests in the twelve files it touches, the content check and the type check pass.

## Other weapons drawn stretched (list only, nothing changed)
| Weapon | Factor | Where |
|---|---|---|
| Spear | shaft 0.45 as thick, 0.95 as long: 2.1 to 1 | in others' hands and as a pickup, on purpose (a thinner shaft) |
| Battle Rifle, Burst Rifle, Desert Carbine, Assault Rifle | magazine 1.54, 1.52, 1.59, 1.47 | only the magazine, only with the extended magazine |
| Riot Shield, held | 1.10 (1.21 up, 1.10 across) | everywhere |
| Zulu Shield | 1.06 (1.46 across, 1.38 up) | everywhere |

All other weapons are drawn at one even scale. Looking through a scope also flattens the gun for that moment; that is the optic's view, not its model.
