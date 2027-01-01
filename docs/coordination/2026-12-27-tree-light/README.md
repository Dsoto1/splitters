# TREE-LIGHT: the sun and the sky on leaves (core-feel, 2026-12-27)

`wip/tree-light` 476b887ca, two commits on main f6401ccbd, behind `?perfoff=plantlight`. Not checked, not landed.

**Recommendation:** plants take twice the light (`directIntensity` 2) with their sheen as it was, on every map and every
graphics setting. One number, no rule for night or snow. Lane A's 2.4 is a little too much, and its second number does nothing on Low.

## The cause
- The third is real, and it isn't about leaves. Trees, bushes and grass are physical materials, and the engine divides
  every light on those by pi. Walls and ground are plain materials and take the light whole, up to their own colour.
- It is not the normals, not the two-sided leaves, not a value somebody chose.
- `environmentIntensity` is the sky's reflection alone. Low has no such picture, so 0.9 changes nothing there.
- By the sums, level with a wall is 1.9 to 2 by day in sun and shade, and 2.3 to 2.5 in snow; a night bush in shade needs less.

## The pictures
- [sheet-low.jpg](sheet-low.jpg): today beside the pick on Low, near and at some 40 m: the campus at noon, Gallows Yard (night), Glacier Line (snow), Verdant Ziggurat (jungle), Norman Shores (low sun).
- [sheet-medium-high.jpg](sheet-medium-high.jpg): the same maps on Medium and High.
- [sheet-far.jpg](sheet-far.jpg): the far trees, Low and High.

Tried at 1.6, 2 and 2.4. At 1.6 shaded crowns are still dull. At 2 they stand level with the lawn, and snow on a branch is as
white as snow on the ground. At 2.4 crowns begin to outshine the lawn, by day and along the night's skyline.

## What could get worse
| | Found |
|---|---|
| Burnt-out leaves | None: no plant pixel near white in any of the 45 views, at 2.4 either. |
| Glowing trees at night | No. The skyline's trees go from black to a dark green, no lighter than the grass hill under them. |
| Near and far trees | Both rise by the same share (one material value for all levels of detail), so the change-over shows no more than today. |
| People before leaves (low sun, Low) | Dark figures stand out more (colour distance 24 to 32 and 59 to 69 of 255), a light one a little less (54 to 50). On the campus and at night they hardly change. |
| A blast beside a hedge | Barely changes: the share of the picture that brightens by a flash's measure stays 0.3 % at night on Low (0.1 to 0.3 % on High); a flash counts from 25 %. |
| Cost | None: the same draws, lights, materials and shaders in nine views (campus and night on Low, night on High). |

## Good to know
- Rocks keep their own gain. People are physical materials too and are as dark as leaves were; not touched here.
- The flicker flows were not played; they belong to the round's check. The baseline pictures with plants in them (canyon, envlab, perhaps arena and mapmaker) will need to be made again.
- Tests: `plantLight.test.ts` (near, far and all settings the same; rocks left alone) and five neighbouring files pass; types clean.
- The sheets were made on a page of main f6401ccbd with the value set live. The built branch was checked against them with the switch on and off, on the campus and at night on Low: the same average brightness to 0.2 of 255 in all twelve pictures, and draws the same to within one or two as pickups come and go.
