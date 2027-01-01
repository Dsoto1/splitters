# Why one bay of the dormitory corridor looks coarser (CORRIDOR-BAY-LIGHT)

29 December 2026, St. Jasper's, Wexcombe's third-floor corridor, on a22e138a5 (software renderer, High). Nothing was changed.

The coarse, beige bay is the wall as it should look. The smooth, white bays are over-lit.

The level's material cuts the summed light off at 1, each colour by itself, before it multiplies the wall's picture (Babylon's StandardMaterial,
`default.fragment.js`: `clamp(diffuseBase*diffuseColor+…, 0.0, 1.0)*baseColor.rgb`). Near a lamp all three colours pass 1. The grain is only light on
bumps, so it is cut off, and so is the lamp's warm colour: the wall turns flat and neutral white. Farther from the lamp the sum is below 1 and both show.

![Full lamps left, lamps at 0.35 right](full-and-dimmed.jpg)

Left: the lamps as they are. Right: every lamp at 0.35 of its strength. Top from x 60, bottom from x 56 (y 8.05, z −84), looking west.
Dimmed, every bay has the same grain and the same warm tone, walls and ceiling.

![Lamps off](lamps-off.jpg)

The same two places with `?roomlights=0`: every bay looks alike.

- Not the wall itself: each point asked was one mesh (`map_merged_512_2`), one material (`mat_level_512`), White Plaster without tint.
- The lamps stand 8 m apart (x 40, 48, 56), strength 0.9, reach 9 m, in a corridor 2.4 m wide. The hard edges seen fall at door openings.
- Not found out: why the pattern shifts with the place one stands in. Low and other maps weren't looked at.

A mend at the source lets the light run into its limit softly, the three colours together, so grain and lamp colour fade instead of being cut. It changes
walls near lamps on every map, and belongs to the drawing code.
