# Far trees seen from many sides: the trial (step 1), 31 December

Three kinds (oak, maple, spruce; every season look, 7 in all), off unless the address says `?fartrees=1`. Without it nothing changes
in the game but 0.46 MB of files that nobody downloads.

## How it works

Today a far tree is two crossed cards, each a picture from one side with the light painted in. In the trial it is **one card turned to
the eye**. It shows pictures of the tree taken from 8 sides at 3 heights (level, 30° and 65° up). Between two views it shows both, each as much
as the eye is near it. What is shown follows from where the eye stands alone: no clock, no noise, no swap.
The pictures hold plain colours and the way the surface faces, so sun, dusk and night light them live.

- The pictures: `tools/content/env/impostor.mjs` (`viewAtlas`), switched on for a kind by `"views": true` in `content/environment/*.json`.
- The drawing: `packages/client/src/environment/farTrees.ts`; two lines in `environmentVisuals.ts` use it. `envMaterials.ts` is untouched.

## Pictures

On a flat test field (not a map of the game). Each pair: today on the left, trial on the right. **At 40 and 80 m the far tree is shown on purpose:
in the game the near model stands there** (High changes at 140 m, Low at 84 m).

![High](sheet-high.jpg)
![Low](sheet-low.jpg)

Rows 1 and 2: round an oak at 100 m, magnified. Rows 3 and 4: walking up from 142 to 128 m.

![Round an oak, and walking up](walk.jpg)

- From the ground and from a roof: no seam down the middle any more, and the colours are those of the near model.
- From the air: today's trees fall apart into crosses; in the trial they stay trees.
- Close up the trial is softer than today's card (a view is 128 px high, today's card 256). At its real distance I can't see it at 960 × 540.

## The change into the near model

The same place, near model against far tree, at the distance where they change. Pixels that change clearly (by more than 40 of 255):

| | noon | dusk | night |
|---|---|---|---|
| High (140 m), today | 8,003 | 6,792 | 2,306 |
| High, trial | 3,530 | 3,282 | 831 |
| Low (84 m), today | 9,978 | 7,344 | 3,828 |
| Low, trial | 3,907 | 3,321 | 1,572 |

So it is less than half as strong, but still a change in one frame. A short fade could take the rest away; not built.

Steadiness: with the eye moved by 1 to 2 cm at 150 m, 948 to 1,171 pixels change in the trial, 991 to 1,205 today.

## Cost

St. Jasper's, 7 places (gate, green, roof, air …), 960 × 540, today against trial:

| | High | Low |
|---|---|---|
| Draw calls | the same at all 7 (145 to 271) | the same at all 7 (120 to 255) |
| Triangles | about 3,600 fewer | about 3,800 fewer |
| Shaders built on a way across the map (12 stops) | 0 | 0 |
| Shaders built at the load | 2 more | 2 more |

- **Area drawn** (the cards' size, mean over all sides, level): oak 71 % of today's, maple 75 %, spruce 57 % (before the pictures reached
  0.3 m under the ground, which adds about 3 %).
- **Picture reads a pixel:** today 1. Trial: 4 from level, up to 6 from above. Whether the smaller area pays for that is
  only known on a real graphics card.
- **Memory:** 2.6 MB a look for a tree, against 0.3 to 0.7 MB today. All 52 looks of the 25 kinds that have a far card (of the
  43): about 91 MB against 19 MB, worked out with views of half the size for bushes. No map has them all: the most placed on one map is 8 (St. Jasper's, Norman Shores, Primeval Park; the forest round a map may add some), so about 21 MB.
- **Download:** 0.46 MB for the 7 looks. All 52: about 3.5 MB at most, and today's card pictures (3.1 MB) would go, so
  about the same size as now. The limit is 6 MB.
- **Building the content:** 11 s more for the 7 looks; all 52 would take over a minute more, so the tests that build it twice need another way.

## Not done, not known

- No real graphics card, no iPad, no phone: **the frame rate is not measured.**
- WebGPU keeps the crossed cards (the shader is for WebGL2 only).
- Medium, split screen, scopes and the flicker flows were not run. No whole match.
- The other 22 kinds. In the trial today's card pictures are still downloaded beside the new ones.

## My advice

Go on, in this order: a look at the frame rate on a real card with `?fartrees=1` on St. Jasper's; then the memory (one direction picture for all
looks of a kind of the same shape, or packed pictures, which take a quarter); then the other kinds, with today's cards taken out.
