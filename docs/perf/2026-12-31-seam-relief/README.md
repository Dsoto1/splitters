# SEAM-RELIEF: the grainy seam under corridor lamps (31 December 2026, trial, not joined)

The owner's report: on St. Jasper's a grainy seam at the top of upstairs corridor walls shimmers while walking. Lane A found
the cause (docs/coordination/2026-12-29-seams.md): the plaster's relief, finer than a pixel and lit almost along the surface.
`wip/seam-relief`; code: `lampNdl` in `packages/client/src/levelMerge.ts`; how it works: docs/LOOK.md, "relief under lamps";
off with `?perfoff=lamprelief`. Pictures: `sheet.jpg`; in motion: `ceiling-walk.mp4` (left today, right trial).

All numbers are from the software browser, today and trial switched in one page. Two runs of "today" were equal to the pixel.

**Later the same day:** the branch now holds a softer fade ("softer" below); the tables after it were taken with the first
trial, a3da707e16. The third floor's seam has a cause of its own and a proposal at the end.

## The softer fade (`three-ways.mp4`: today, first trial, softer; 2400 x 1350)

In the first clip one saw where the relief began: a line on the ceiling that went along with the player. The fade now starts
sooner and ends later (0.2 to 2.5 texels a pixel, 0.5 to 5 over the lamp's height) and a fifth of the relief always stays.

| Second floor's ceiling, High | | glide | pan | grain | brightness |
|---|---|---|---|---|---|
| 2400 x 1350 | today | 40,432 / 31,766 | 22,341 / 12,640 | 16.1 | 124.0 |
| | first trial | 17,921 / 12,574 | 5,365 / 1,961 | 6.9 | (+1.6) |
| | softer | 24,490 / 15,229 | 6,715 / 2,202 | 7.7 | 125.2 |
| 1200 x 675 | today | 7,851 / 5,192 | 3,223 / 1,120 | 13.8 | 127.8 |
| | first trial | 849 / 245 | 18 / 1 | 2.5 | (+1.6) |
| | softer | 1,810 / 609 | 57 / 4 | 4.0 | 129.2 |

(The first trial's rows are from runs of their own; brightness against their own "today".)

- The line is gone in the clip, and far plaster still looks like plaster.
- **It doesn't shimmer as before:** at the owner's size 39 % fewer jumps over 6 and 52 % fewer over 10 in a glide (first
  trial: 56 and 60), 70 and 83 % fewer in a pan (76 and 85).
- A plain wall straight on: from 1 m and 6 m no pixel by more than 2; from 3 m 0.05 % by more than 6.
- Also tried: a wider fade that ends later still (0.25 to 3, 1 to 8) keeps 62 % of the jumps; with 70 % strength, 78 %. Left.

**The four other maps again** (`sheet-softer.jpg`; High, same places as below, on f26e435a68 with main 65b7f1e84c in it):

| Map | pixels changed by more than 6 | first trial | jumps over 6 in a glide | brightness |
|---|---|---|---|---|
| Riot Junction | 0 to 4.5 % | 0 to 6.8 % | 91,952 to 50,655; 96,903 to 58,277 | at most 0.8 % darker |
| Norman Shores | 3.0 to 10.0 % | 4.2 to 12.8 % | 178,780 to 113,868; 176,059 to 111,708 | at most 0.2 % darker |
| Hollowmere Manor | 0 to 0.9 % | 0 to 1.6 % | 45,790 to 42,237; 72,201 to 69,541 | at most 0.2 % either way |
| Bunker Cross | 0 to 0.5 % | 0.1 to 0.8 % | 15,607 to 14,397; 16,179 to 14,741 | the same |

To the eye: far plaster ceilings are still clearly smoother than today, Riot Junction's shop almost without grain; stone, brick, planks and floors look as before.
Medium and Low were not drawn again. On the same commit: types clean, all 6,381 client unit tests and the flow `flashing` green.

## St. Jasper's

Lane A's method: six pictures a row, 12 mm a step (glide) or 0.03 degrees (pan); pixels a step that jump by more than 6 / 10
levels. The eye and the bands are mine (lane A's aren't written down to the pixel), so compare within this table.

| Band | | glide | pan | grain | brightness |
|---|---|---|---|---|---|
| Second floor's ceiling, High, 14,464 pixels | today | 7,862 / 5,207 | 3,225 / 1,125 | 13.8 | 127.9 |
| | trial | 849 / 245 | 18 / 1 | 2.5 | 129.5 |
| Medium | today | 7,940 / 5,370 | 3,369 / 1,285 | 14.8 | 131.5 |
| | trial | 920 / 286 | 14 / 1 | 2.5 | 133.3 |
| Low | today | 7,918 / 5,349 | 3,371 / 1,282 | 14.8 | 134.2 |
| | trial | 902 / 271 | 13 / 1 | 2.5 | 136.0 |
| High at 2400 x 1350, 57,884 pixels | today | 40,461 / 31,842 | 22,433 / 12,748 | 16.2 | 126.5 |
| | trial | 17,900 / 12,588 | 5,393 / 1,974 | 6.9 | 128.1 |
| Third floor's white wall, High, 84,960 pixels | today | 3,260 / 1,373 | 356 / 247 | 8.7 | 149.4 |
| | trial | 3,054 / 1,274 | 319 / 233 | 8.7 | 149.4 |

- **The second floor is mended,** 89 % fewer jumps, 56 % fewer at the size the owner plays in: more of the relief is
  coarser than a pixel there, so more of it stays.
- **The third floor's white seam hardly changes** (6 %). Its cause is the corner shading: see below.
- **The band gets 1.3 % brighter.** Dark sides that a lamp couldn't light no longer count as black. It is not nought.

**A plain wall looked at straight on** (levels changed in the middle of the picture): from 1 m none; from 3 m 0.01 % of the
pixels by more than 6; from 6 m 0.07 %, most of it the player's hand, which moves between the two pictures.

## Four other maps

Nine or ten views beside each map's own lamps, picked by a script; whole picture. In motion, the two views that changed most.

| Map | pixels changed by more than 6, High | jumps over 6 in a glide, High | brightness |
|---|---|---|---|
| Riot Junction (brick, plaster) | 0 to 6.8 % | 97,448 to 49,548; 97,261 to 49,997 | up to 1 % darker |
| Norman Shores (planks, plaster) | 4.2 to 12.8 % | 181,779 to 100,280; 188,335 to 107,096 | up to 0.2 % darker |
| Hollowmere Manor (stone, planks) | 0 to 1.6 % | 47,016 to 43,323; 75,291 to 72,774 | up to 0.3 % brighter |
| Bunker Cross | 0.1 to 0.8 % | 31,678 to 26,982; 33,835 to 27,244 | the same |

- Medium and Low act alike. **Low is not untouched:** on a computer it draws the lamps and the relief too.
- **What one loses:** plaster ceilings that were rough all over look smooth from a few metres on (Riot Junction, Norman
  Shores on the sheet). Stone, brick and floors look as before.
- Not seen here: sand. It lies outdoors, where the sun lights it, and the sun's light is not touched. None of these views
  shows it under a lamp.

## Cost

- **Shaders:** 217 programs at the start, with it and without. The wall's fragment shader grows by 6 to 18 lines of about 1,100.
- **Draws:** the code adds none. Counted 229 and 226 in the corridor (today first, trial second; the three weren't looked
  for), 267 and 267 outdoors.
- **A picture's time,** 12 rounds in turns, two "today" and one trial: corridor 1,840 and 1,859 against 1,865 ms; outdoors
  1,421 and 1,411 against 1,392. Inside the spread of today against today. Software only: it says nothing sure about a real card.

## The third floor's white seam: the corner shading's smoothing (a proposal, `corner-shading.patch`)

Same corridor, x 45, y 9.65, z -84, the right-hand seam beside the lamp, 16,907 pixels, High, 1200 x 675 (`third-floor.jpg`).

| | glide >3 / >6 | pan >3 / >6 | brightness |
|---|---|---|---|
| today | 2,118 / 134 | 467 / 10 | 146.7 |
| corner shading (ambient occlusion) off | 754 / 37 | 22 / 2 | 182.7 |
| radius 0.65 m instead of 1.3 | 1,643 / 79 | 240 / 4 | 160.9 |
| radius 2.6 m | 2,354 / 153 | 572 / 11 | 136.1 |
| 32 samples instead of 16 | 2,188 / 155 | 525 / 14 | 148.8 |
| 64 samples | 2,533 / 216 | 546 / 15 | 153.2 |
| about half the strength (0.6 for 1.15) | 983 / 39 | 64 / 2 | 163.9 |
| **smoothed along the wall** (its own run; today there 2,148 / 134, 415 / 5) | **693 / 22** | **110 / 41** | 147.1 (146.5) |

- **About two thirds of the shimmer is the corner shading** (jumps over 3; there are few larger ones on this wall).
- **No setting mends it.** Those that calm it take the shading itself away; more samples do nothing.
- **Cause:** the smoothing step takes only neighbours at the same depth as the pixel, to about 3 mm. On a wall seen at a slant the
  depth changes more than that from pixel to pixel, so hardly anything is smoothed: streaks along the wall that stand in
  the picture and not on it, so they crawl when you walk.
- **Proposal:** compare with the depth the wall itself would have there (1/depth runs straight across a flat surface's
  picture). As calm as with the shading off, and as dark in the corner as today. At 2400 x 1350: 9,257 / 963 to 4,856 / 556
  in a glide, 2,542 / 177 to 863 / 223 in a pan.
- **One thing gets worse:** with the streaks gone the edge between wall and ceiling is sharp, and a few dozen pixels on it
  jump by more than 6 in a pan (5 to 41; 177 to 223 at the larger size). I couldn't see it in the still pictures; no clip was made.
- **Elsewhere** (whole pictures: this corridor, the court, the lawn with trees, the second floor): as steady as today or a
  little steadier, brightness the same within 0.1. Court and lawn looked at side by side: no difference to the eye.
- **Cost:** four reads more in each of the two smoothing passes (19 instead of 15). A picture's time, 16 rounds in turns:
  corridor 1,661 and 1,701 today, 1,667 with it; outdoors 1,273 and 1,275 today, 1,282 with it (middle difference +8 ms, today
  against today +10). Software: nothing sure about a real card.
- **Only High** has corner shading, and not in split screen. `game/halfShading.ts` is lane A's, so nothing of it is on this branch but the
  patch. Its test "one read a step, fifteen a pass" counts the reads and has to be changed with it; the other five pass.

## Tried and left

- **Filter settings alone** (anisotropy of the relief at 1): half the jumps, 7,871 to 3,921, and it would
  flatten the relief of every floor and ground at a slant, in the sun too. A weaker one (2) does next to nothing.
- **Fading by pixel size alone:** at 1200 x 675 it either leaves half of the seam or would take
  the relief off walls from about 6 m on (worked out, not drawn).
- **By the lamp's angle, without asking for finer than a pixel first:** takes the texture off a rough wall 2 m before the eye.

## Not done

MapMaker and WebGPU draw the level unmerged and keep the grain. Props have materials of their own and are as before.
