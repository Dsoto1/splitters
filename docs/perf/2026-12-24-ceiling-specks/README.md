# CEILING-SPECKS: does the level's depth bias make the specks, or only show them? (01:26 UTC, 24 December)

**There are two faults. The dark lines and dotted rows on walls: the bias brings most of them out. The sky-coloured pixels where wall and ceiling meet: real hair
holes, the same with and without it.** Evidence only, nothing changed.

Main b1ba2126a, St. Jasper's, one player, 1200 x 675, software, High, Medium and Low; `specks.mjs`. One frozen frame a place: with `LEVEL_DEPTH_BIAS` (factor
1, units 2), with both set to 0 on the level's materials, both again with the sky painted magenta, and with the bias once more (the control).
Places: the hall (three cameras, two of them the campus session's) and the old red church, both of turned blocks. The session's draft is a list of steps and not
a map, so main's own buildings were taken. `sheet.png`.

**1. Lines and dotted rows where two blocks of a wall meet.** A pixel that stands out from its neighbours with the bias and not without it, against the other way round:

| | High | Medium | Low |
|---|---:|---:|---:|
| Hall, first camera | 1,003 against 130 | 603 against 159 | 661 against 155 |
| Hall, second | 811 against 118 | 540 against 114 | 570 against 123 |
| Hall, looking up | 187 against 36 | 261 against 228 | 281 against 240 |

(Counted over the whole picture, what is seen through the windows too.) They keep their colour when the sky is magenta, so they aren't holes: something stands
behind the wall's face and wins against it. They are the blocks' end faces (named 01:39 UTC, at three joints, by rays through the drawn faces). `visibleFaces` cuts such ends away, on
blocks turned alike too, but only within 0.1 mm: here rounded places leave 0.38 to 0.43 mm between two blocks of the very same turn, so both ends stay. The bias pushes the wall back by its slope over a pixel, and the end face, seen almost edge-on, comes through. Without the bias a few dots stay on High, and on Low part of a line, fainter.

**2. Single sky-coloured pixels along the line where the hall's wall meets the ceiling.** They turn magenta: one sees the sky through them. At least 6 on High and 14 on
Medium and on Low in the camera that looks up, the same ones with and without the bias (at most one differs). So the bias has nothing to do with them; edges that
meet without sharing corners are the likely cause, as with the shadow strips (SUN-STRIP-ENDS).

**Not found here:** light dots in a regular grid in the middle of a ceiling or roof, and the first report's two rows on a ceiling of 15.7 x 39.4 m (that
block isn't on main's map by its size). Those stay open; the magenta sky would tell which of the two they are.

**What could be tried, nothing decided:** for (1) counting ends up to about a millimetre apart as touching (`faces.ts`), closing the gaps on the map, or a bias without the slope share, as walks and roads
have since WALK-UNDER-FLOOR (`pathDepthBias`); the second must be looked at against what the bias is for, rugs and signs that flicker. For (2) letting the wall reach
a few millimetres into the ceiling, in the map or in how the faces are cut. Without the bias the whole picture is 3 to 5 levels darker; why wasn't looked into.
