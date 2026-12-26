# SEA-MEETS-SEA: the trial as it stands (26 December, paused until the lead writes)

Branch `proto/sea-meets-sea` 36d0d48ac (on main 7ae144523), switch `?perfoff=seasky`. Not ready for the owner: right on Iron Coast, **wrong on Norman Shores**.

**What it does (Medium and High):** the sea outside reflects the same sky as the map's own water, takes that water's colour, light and tone curve near the eye (200 m, passing into the engine's by 900 m), and is cut round the map's water.

**Found on the way, an older fault:** the sea outside lay 2 cm under the map's own water. On High that water took it for a shore and foamed all over; from above the two showed through each other in patches. Seen by hiding one thing at a time; the cut cures it on Iron Coast.

**Iron Coast (`iron-coast.jpg`):** the dark band is gone, the two meet almost without an edge, and the far end meets the sky softly.

**Norman Shores (`norman-shores.jpg`):** hills and trees stand behind its sea, and the reflection knows only the sky: a white sheet in front of dark trees, worse than today. The seam also stays, now the other way round. To solve before anything else: the reflection must know what stands behind the sea, or stay off where land does.

**Measured so far:** frozen frames, software drawing, one run a side with other work beside them, so rough: Iron Coast Medium 259–550 ms old, 290–646 new; High 1354–1564 old, 1268–1416 new. Three new tests for the cut and 39 border tests pass, types clean.

**Missing:** Saltmarsh Harbor and Shingle Point; Low equal to the pixel (the water moves between two runs, so the two differ by a little; the code leaves Low alone, one test says so for the cut); the cost measured in pairs, and with two seats on High; the flicker measure when turning; WebGPU. Only four shipped maps have a border sea, so the "two other maps" would be Iron Tide and Ironhold Prison: their sea is the backdrop's own and untouched. Scripts for cost and turning are written, not run.

## FOREST-OVER-WATER (waits): cause and smallest case

Where a map's surroundings are water, the land outside is one flat sheet at sea level (`backdrop.ts` `buildGround`), while the forest side plants its trees at the height of the map's edge. Smallest case: a flat map 6 m up with a forest to the north. Grass outside: 0 of 433 trees more than 1 m in the air. Water outside: 433 of 433. Iron Coast 785 of 785, 20 m; Shingle Point 475 of 475, 23 m (medians). The cure's size, not built: a sheet of land under such a side in `borderVisuals.ts`, some 40 lines, one mesh.
