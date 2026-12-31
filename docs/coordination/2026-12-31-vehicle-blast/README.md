# A vehicle's blast, drawn as fire (core-feel, 2026-12-31)

Branch `wip/vehicle-blast` 84070c26dd, on top of `wip/shading-over-fire` 718fc2dcd0. **Joins nothing before the owner has
seen the sheets.** `?perfoff=fireball` plays today's.

Place: Sandgate, the lane before a start, eyes of a standing player; the wreck 5 m or 20 m ahead, a fighter 1.6 m behind it.
Script: `pictures.mjs` (the whole blast, the clock stepped by hand; drawn in software).

## What was wrong

Two faults, one over the other. The pack's ball is one flat white with a hard, jagged edge that breaks into white ribbons.
Over it lay eight plain glowing balls of our own (`vehicleExplosion`), flat white and yellow.

## What changed

- The ball is fire: a small white heart gone within a tenth of a second, yellow, orange, a red rim, smoke, a soft edge.
- The plain balls are drawn only where the pack's blast doesn't play. **Eight draws less** (seven with Reduce flashing on).
- High's corner shading no longer shows through it. No pass and no picture file more. Only the vehicle's blast changes.

## Nearly white share of the picture, the whole blast, at its most (0.05 to 0.8 s)

| | High, today | High, new | Medium, today | Medium, new |
|---|---|---|---|---|
| Noon 5 m, Reduce flashing off | 12.4 % | 0 | 29.6 % | 0.5 % |
| Night 5 m, off | 0.1 % | 0 | 30.4 % | 0.5 % |
| Noon 20 m, off | 1.5 % | 0 | 1.6 % | 0.1 % |
| Night 20 m, off | 0.2 % | 0 | 1.4 % | 0.1 % |
| Noon 20 m, on | 1.4 % | 0 | 1.8 % | 0 |
| Night 20 m, on | 0.1 % | 0 | 1.6 % | 0 |
| 5 m, on, noon and night | 0 | 0 | 0 | 0 |

The 42.5 % quoted before was the pack's part alone, without our plain balls, which hid some of its white behind yellow. That
part alone went from 44.4 % to 3.1 % (High, noon, 5 m).

## Checked

- The flicker check has a new moment, `wreck` (flow flashing3, about half a minute): two vehicles 5 m and 7 m away, 0.9 s
  apart, at night. Passes on Low and High; on Low also with two views (tried by hand: it is not in the split flows).
  Reduce flashing on: 0 changes a second; off: 1 change in 2 s, 0 flashes.
- Also passed on this branch: blast, barrels, oil fire and ammo box on High, blast with two views on Low. The other flicker
  moments and the full flows were not run; they are the round's check on GitHub.
- 158 tests in 13 files, types clean. The test for the plain balls fails without the change. No prepush, no check run.

## What stays

- While the fire stands (0.05 and 0.12 s) the fighter behind it is hidden on High. At 0.35 s their legs show dimly through
  the dying flames, as today. With Reduce flashing on the blast is smaller and thinner, by that setting's own rule.
- The smoke puffs and chunks close by are still plain shapes with hard edges, and stand out more now that nothing covers them.
- The tank's shell has the same white ball (27 to 33 % nearly white). One line in `content/vfx.json` gives it this cure; not done.

## Sheets

![High, 5 m](high-5m.jpg)
![High, 20 m](high-20m.jpg)
![Medium, 5 m](medium-5m.jpg)
![Medium, 20 m](medium-20m.jpg)
![Reduce flashing on](calm.jpg)
![The first moment](first.jpg)
