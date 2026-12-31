# SEAM-RELIEF: the grainy seam under corridor lamps (31 December 2026, trial, not joined)

The owner's report: on St. Jasper's a grainy seam at the top of upstairs corridor walls shimmers while walking. Lane A found
the cause (docs/coordination/2026-12-29-seams.md): the plaster's relief, finer than a pixel and lit almost along the surface.
`wip/seam-relief`; code: `lampNdl` in `packages/client/src/levelMerge.ts`; how it works: docs/LOOK.md, "relief under lamps";
off with `?perfoff=lamprelief`. Pictures: `sheet.jpg`; in motion: `ceiling-walk.mp4` (left today, right trial).

All numbers are from the software browser, today and trial switched in one page. Two runs of "today" were equal to the pixel.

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
- **The third floor's white seam hardly changes** (6 %). Lane A's table lays most of its shimmer to ambient occlusion.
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

## Tried and left

- **Filter settings alone** (anisotropy of the relief at 1): half the jumps, 7,871 to 3,921, and it would
  flatten the relief of every floor and ground at a slant, in the sun too. A weaker one (2) does next to nothing.
- **Fading by pixel size alone:** at 1200 x 675 it either leaves half of the seam or would take
  the relief off walls from about 6 m on (worked out, not drawn).
- **By the lamp's angle, without asking for finer than a pixel first:** takes the texture off a rough wall 2 m before the eye.

## Not done

MapMaker and WebGPU draw the level unmerged and keep the grain. Props have materials of their own and are as before.
