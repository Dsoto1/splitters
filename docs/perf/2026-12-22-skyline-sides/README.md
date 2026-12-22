# SKYLINE-SIDES: pictures (perf session, 2026-12-22)

`wip/fix-skyline-sides` ea83d8364b, 1280 x 720, software rendering. One load gives both sides: as fixed, and with the skyline's faces
turned back (`sky-shot.mjs.txt`). Medium and Low are being taken.

High: brightness is the mean of red, green and blue over the blocks' own pixels, 0 to 255.

| Map | Brightness before → fixed, view by view | Looks |
|---|---|---|
| Serene City (day) | 5 → 46, 2 → 55, 9 → 46, 20 → 38 | right |
| Capitol Mall (sunset) | 2 → 37, 3 → 20, 6 → 17 | right |
| Apex Ring (day) | 1 → 23, 2 → 46, 21 → 38 | right |
| Express Lobby (night) | none in view, 1 → 1, 3 → 32 | the near blocks' lit windows are bright now |
| Diamond Park (night) | 10 → 11, 2 → 12, 10 → 13 | the same |
| Mercy Ward (night) | 3 → 12, 2 → 6, 0 → 9 | the same |

- No face missing; walls, roofs and water tanks there; windows upright. Draw calls and triangles equal in every view.
- **At night the picture does change on High:** the ambient shading put out the near blocks' lit windows, so only far towers had them.
  Fixed, near and far are alike: big plain light squares above the roofs of the nearest street.
- Creeping camera (5 mm a step): flickering pixels about as before (most: Apex Ring 404 → 416, Diamond Park 150 → 188 of 921,600).
- One hairline, a pixel wide and 3 levels lighter, on the diagonal of Serene City's nearest wall. Left as it is (lead).

Triangles wound against their stored normals (`faces-count.test.ts.txt`: every border kind on four sides, eleven shipped maps; library
models not counted): on ea83d8364b none in any border mesh; on b6ad727fb8 all of `border_skyline` and 3 of 16 of the fence signs.
