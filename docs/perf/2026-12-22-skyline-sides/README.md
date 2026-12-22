# SKYLINE-SIDES: pictures (perf session, 2026-12-22)

`wip/fix-skyline-sides` ea83d8364b, 1280 x 720, software rendering. One load gives both sides: as fixed, and with the skyline's faces
turned back (`sky-shot.mjs.txt`). Six maps on High and Medium,
Serene City on Low.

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
- The round's own build b6ad727fb8 beside it on Capitol Mall: the same draw calls and triangles, and the same picture as "before".

## Medium and Low
- **By day** the blocks weren't black here (no ambient shading), but the sun lay on their wrong sides. Fixed, the sides that were dark are
  lit and the other way round: some streets get lighter (Serene City's second place 22 -> 52), some darker (Capitol Mall's third 22 -> 15).
- **At night nothing changes** (Express Lobby, Diamond Park, Mercy Ward: equal within 0.1). The near lit windows were bright on Medium all
  along; the fix makes High look like Medium there.
- No face missing, draw calls and triangles equal, flicker as before.

## The electric fence's sign (`fence-sign-high.jpg`, Iron Compound, High)
The face that had no bolt before has its black lightning bolt now, on the near sign and on the one behind it. Not pictured: the other face.

## The hairline
A line one pixel wide on the diagonal of Serene City's nearest wall: 9 levels of 255 lighter than the wall on High, 7 on Medium (over the
dark windows about 3), hardly there before the fix (1 or less); not on Low. With the sun's light off it is gone (0.3); without shadows, with one-sided light or with back faces left out
it stays 7.2 (`sky-hair.mjs.txt`). Not found out why, nor whether a real graphics card draws it.

Triangles wound against their stored normals (`faces-count.test.ts.txt`: every border kind on four sides, eleven shipped maps; library
models not counted): on ea83d8364b none in any border mesh; on b6ad727fb8 all of `border_skyline` and 3 of 16 of the fence signs.
