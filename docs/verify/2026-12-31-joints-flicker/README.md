# JOINTS-FLICKER: thin stone joints from 55 m on (31 December)

Measured in the game itself, with trial shaders and trial models served to the measuring page only. Then built as recommended: see "Built", at the end.

## How it was measured

- A walk past the piece at 56 and 66 m: it slides a quarter pixel sideways and an eighth down per picture, 33 pictures, 13:00, 720 lines,
  the player's own field of view. Each point of the piece is compared with itself in the picture before.
- Numbers: share of points that change by more than 12 / 25 / 40 of 255 from one picture to the next. The box round a piece holds some
  background too, so only pairs in one row group compare.
- Software graphics card. Not measured: a real card, a phone, Medium.

## "Centroid" does nothing here

| | High, today | High, centroid | Low, today | Low, centroid |
|---|---|---|---|---|
| Fieldstone wall, 56 m | 8.18 / 6.28 / 3.62 | 8.13 / 6.24 / 3.54 | 9.23 / 2.28 / 0.93 | 9.31 / 2.26 / 0.93 |
| Fieldstone wall, 66 m | 7.25 / 5.52 / 2.94 | 7.24 / 5.48 / 2.87 | 8.06 / 2.11 / 0.87 | 8.14 / 2.11 / 0.90 |
| Low stone wall, 56 m | 3.29 / 2.14 / 0.32 | 3.28 / 2.10 / 0.32 | 2.00 / 1.42 / 1.17 | 2.03 / 1.43 / 1.15 |
| Garden wall, 56 m | 4.78 / 2.03 / 1.26 | 4.77 / 2.01 / 1.24 | 3.60 / 0.86 / 0.49 | 3.63 / 0.86 / 0.49 |
| Gate pier, 56 m | 4.95 / 3.60 / 2.58 | 4.94 / 3.58 / 2.53 | 4.41 / 1.23 / 0.50 | 4.42 / 1.23 / 0.50 |
| St. Jasper's, four places | 19.32 / 13.35 / 8.75 | 19.39 / 13.28 / 8.62 | 21.05 / 9.14 / 2.81 | 20.58 / 8.95 / 2.74 |
| Sandgate, two domes | 7.46 / 3.89 / 2.09 | 7.41 / 3.85 / 2.08 | 8.07 / 2.35 / 0.79 | 8.42 / 2.43 / 0.79 |

(Centroid on every value handed from corner to point. On the vertex colour alone, the field gives the same.) A control drawing shows that this
card honours centroid: 805 wrong points without it, none with it. Why nothing changes: the fieldstone wall's middle model, the one drawn there,
has one flat colour on each of its 230 triangles, so a colour read outside a face is the same colour. Drawing cost: no difference beyond the
spread between runs. Breakyard's, Backwoods' and Gallows Yard's stone walls can't be seen from 56 m, so Sandgate is the second map.

## What does it: the joints' own colour

The joints are near black and thinner than a pixel. Trial: the same middle models of the wall and the pier, only their joints recoloured to a share of the
stones' mean colour. The other pieces, left alone, measured the same as before (within 0.05).

| | today | middle, 0.42 | lighter, 0.62 |
|---|---|---|---|
| Fieldstone wall, 56 m, High | 8.18 / 6.28 / 3.62 | 7.93 / 5.47 / 1.55 | 6.96 / 3.32 / 0.52 |
| Fieldstone wall, 56 m, Low | 9.23 / 2.28 / 0.93 | 6.28 / 1.66 / 0.81 | 4.79 / 1.46 / 0.79 |
| Gate pier, 56 m, High | 4.95 / 3.60 / 2.58 | 4.13 / 2.52 / 1.14 | 3.51 / 1.68 / 0.99 |
| Gate pier, 56 m, Low | 4.41 / 1.23 / 0.50 | 2.97 / 1.03 / 0.47 | 2.49 / 0.99 / 0.44 |

![At a player's own view, enlarged: today, middle, lighter; High above, Low below](three-shades.png)

- The middle model is in use at 45 m on the pier and at 66 m on the wall; at 35 and 55 m the near one still is, unchanged. A scope keeps the near one.
- 0.62 is what our laid stone walls have (`tools/content/kit/laidstone.mjs`). On the pier it comes out paler than the near model.
- **Recommended: 0.42.** The black bars at 45 m are gone, and the pier keeps the near model's tone.

## Built (the lead's go, 31 December)

`jointTone` in `tools/content/kit/grounds.mjs`: on the middle model the colour between the stones is 0.42 of the stones' mean, unless the mortar
is lighter than that anyway. Near and far models, triangles and collision are unchanged. Test: `tools/content/test/kitprops.test.mjs`, "near-black
joints"; it failed on the old code.

Ten pieces use it: fieldstone wall (4 m, 2 m), parking row, gate pier (plain, with lamp), cairn (plain, with arch), both fountain corners, guard
post. The class beds and the island bed don't (an earlier version of this page named the beds).

The walk again on the shipped models (12 / 25 / 40 of 255):

| | before | now |
|---|---|---|
| Fieldstone wall, 56 m, High | 8.18 / 6.28 / 3.62 | 8.00 / 5.66 / 1.87 |
| Fieldstone wall, 66 m, High | 7.25 / 5.52 / 2.94 | 7.10 / 4.96 / 1.40 |
| Fieldstone wall, 56 m, Low | 9.23 / 2.28 / 0.93 | 6.57 / 1.74 / 0.83 |
| Gate pier, 56 m, High | 4.95 / 3.60 / 2.58 | 4.56 / 3.28 / 1.68 |
| Gate pier, 56 m, Low | 4.41 / 1.23 / 0.50 | 3.38 / 1.11 / 0.47 |

(The pier gains less than in the trial: its trial joints were mixed with the pale cap's colour too, so they were lighter.)

Each piece just before and just after its model changes, today and new, at a player's own view, enlarged:

![High](all-high.png)

![Low](all-low.png)

The two fountain corners show their seats' backs there, so the new models from the wall's side as well (High left, Low right):

![Fountain corners](fountains.png)

No piece turns pale or washed out as it changes, so none is left at the old value. The other colour variants (limestone, grey) are covered by the test, not
by pictures.
