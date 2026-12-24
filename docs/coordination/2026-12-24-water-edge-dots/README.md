# WATER-EDGE-DOTS: no light dots where a wall's top stands before water

Lane B's core-feel session, 2026-12-24. Branch `wip/fix-water-edge-dots` f01c96906, on `wip/fix-shallow-white` 7d5fa1ea2. Not merged with main, no prepush, no check run.

**Cause.** At a wall's edge the water reads the wall's depth in place of its bed's, takes itself for shallow and draws shore foam. **Repair:** a depth more than 0.3 m nearer than the water itself is not its bed (`sceneZ > 0.0 && sceneZ > vViewZ - 0.3`); 0 stays "nothing drawn there".

**How it was compared.** Primeval Park, High, 1600 x 900, software drawing. One build and one frozen moment, drawn with the old rule, the new one, and the new one again (`pan.mjs`). The pan is 5 steps along the wall, 3 cm and 0.34 degrees each: stills, not a film.

| Pixels that change by more than 12 of 255 (of 1,440,000) | Noon | Night | Drawn twice |
| --- | --- | --- | --- |
| Wall's top, 5 steps of the pan | 1,581 to 1,878 | 1,718 to 1,936 | 0 |
| Sloping shore, with the wall's top at the picture's foot | 951 | 872 | 0 |
| Low over open water | 2 | 2 | 0 |
| Two players, wall and shore (noon only) | 0 | not run | 0 |

- `noon.jpg`, `night.jpg`: the white dots are gone in every step of the pan.
- **The shore's foam stays:** in the strip along the sloping shore no pixel changes at all, noon or night. The foam at the wall's foot and round the pier is there in both pictures.
- **Two players:** the shader already draws no such foam there, so nothing changes.
- **What is left:** the same pixels are now a faint step a little lighter than the wall (noon: from 147, 154, 156 to 70, 77, 70; night: from 115, 123, 138 to 37, 42, 47). It can be found in the enlarged pictures when looked for.
