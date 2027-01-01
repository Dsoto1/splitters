# A vehicle's blast, drawn as fire (core-feel, 2026-12-31)

**The newest pictures and the clip are under "Second pass", below.** What follows first is 84070c26dd.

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

# Second pass: smoke, chunks, ring, embers (49b053961f; drawing code eb47f2f9bf)

Clip, 3 s at real speed, noon, Medium, 12 m, today beside new: [vehicle-blast.mp4](second/vehicle-blast.mp4); nine of its
pictures: [clip-frames.jpg](second/clip-frames.jpg).

- **Puffs and dust**: soft cards (the damaged vehicle's smoke, a picture we have). They show after the fire's first tenth of a
  second and thin out within 7 m of the eye, to a fifth at 2 m.
- **Chunks**: about half as big when the blast is 5 m away, full size from 14 m; lit, not near black; thrown out red-hot, cooling in
  0.4 s. The whole chunk glows, not its edge: an edge would need a shader of its own.
- **The white bar** was the ring on the ground: now the fire's orange, thinner, unlit.
- **A fault found:** the embers' smoke trail was never joined to the embers. The packs' data writes the link as
  `{"@NodePath": [...]}`, godotVfx.ts reads only plain text, so the trail smokes on the blast's own spot: the grey clump at the
  fire's foot. Mended for the ball of fire only. **Eight blast effects have the same fault** (all but the bomb's), and the
  wide fire's smoke (fire_05) isn't joined either. Reading the link everywhere is one line and changes how they all look: not done.
- No draw, pass or picture file more, by how it is built: the same pieces, one for one. Not counted on the GPU.

| Nearly white, at its most (0.05 to 0.8 s), Reduce flashing off | High, today | High, new | Medium, today | Medium, new |
|---|---|---|---|---|
| Noon 5 m | 12.4 % | 0 | 29.6 % | 0.7 % |
| Night 5 m | 0.1 % | 0 | 30.4 % | 0.8 % |
| 20 m, noon and night | 1.5 % | 0 | 1.6 % | 0.01 % |

Reduce flashing on: 0 in every new picture. Medium at 5 m is 0.3 % higher than the first pass (the hot chunks).

`wreck` passes on eb47f2f9bf: Low, High, and Low with two views; setting on 0 changes a second, off 1 change in 2 s, 0 flashes.
171 tests pass, types clean. No prepush, no check run.

**To weigh: the fighter behind it.** 1.6 m behind the wreck, seen from 5 m, they are a faint outline in the fire at 0.12 s and plain
to see at 0.35 s, as the fire opens; on Medium that is more than today, where the flat yellow balls and grey puffs covered them.

![High, 5 m](second/high-5m.jpg)
![High, 20 m](second/high-20m.jpg)
![Medium, 5 m](second/medium-5m.jpg)
![Medium, 20 m](second/medium-20m.jpg)
![Reduce flashing on](second/calm.jpg)
![The first moment](second/first.jpg)

# The tank's shell (6a70cd85dd, a commit of its own on top of 49b053961f)

The same ball of fire, embers and soft dust. It never had the vehicle's chunks, puffs or ground ring. Clip, 3 s at real speed, noon,
Medium, 12 m, today beside new: [tank-shell.mp4](tank/tank-shell.mp4); nine of its pictures: [clip-frames.jpg](tank/clip-frames.jpg).

| Nearly white, at its most (0.05 to 0.8 s), Reduce flashing off | High, today | High, new | Medium, today | Medium, new |
|---|---|---|---|---|
| Noon 5 m | 46.8 % | 0 | 61.9 % | 0.6 % |
| Night 5 m | 0.8 % | 0 | 61.9 % | 0.5 % |
| 20 m, noon and night | 2.1 % | 0 | 2.9 % | 0.1 % |

Reduce flashing on: at most 2.4 % today (20 m), 0 in every new picture.

Its ball is smaller on the screen at 5 m than the vehicle's, so it has no flicker moment of its own. `wreck` on this commit: passes on
Low and High; setting on 0 changes; off 1 change in 2 s on Low, 2 on High (one flash; three a second is the limit).

![Medium, 5 m](tank/medium-5m.jpg)
![Medium, 20 m](tank/medium-20m.jpg)
![High, 5 m](tank/high-5m.jpg)
![High, 20 m](tank/high-20m.jpg)
![Reduce flashing on](tank/calm.jpg)
![The first moment](tank/first.jpg)

# The other blasts' embers (tried, dropped: today's look stays)

`wip/ember-trail` c546cefe19, kept unmerged. Medium, noon, 8 m, three moments, seven blasts; the eighth effect is the tank's and the
vehicle's, mended there.

- **The link alone** (9479d2a8c9): hard grey flakes fly behind the embers. Rocket, grenade and air burst (four embers) worse, the disc,
  barrel, orb and trap (one ember) hardly changed.
- **With the ball of fire's soft trail** (c546cefe19): the flakes are gone, and at 8 m the trail can hardly be seen. None of the
  seven is clearly better, none worse. Dropped by the lead's measure.
- Draws the same in all seven, at all three moments (lowest of six pictures: 21 at most for the grenade and barrel). Nearly white the same within 0.13 %
  (rocket 9.4 %, the others 2.3 % or less).
- The rings stand at other heights in the pairs. The trail takes its share of the blast's random numbers, which I take to be why; not the look.
- The wide fire (fire_05): every use leaves its smoke out on purpose, so its link shows nowhere.

![Four embers: grenade, ROCKET, air burst](embers/four-embers.jpg)
![One ember: disc, barrel, orb, trap](embers/one-ember.jpg)
![0.12 s](embers/first.jpg)
