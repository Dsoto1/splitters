# FACADE-SIDES: five maps looked at, and a second mesh with the same fault (perf session, 2026-12-22)

On `wip/lane-b-next-2` b6ad727fb8, High, 1280 x 720, software rendering, the game's own camera moved. One load gives both sides: the
meshes with mirrored copies as shipped (after), then turned back (before). Places were tried by the dozen and the ones where turning
changes the picture most kept (`facade-shot.mjs.txt`).

| Map | Fronts | Copies turned | Sheet |
|---|---|---|---|
| Glasswork Office (night) | right | 400 | glasswork_office.jpg |
| Hollowmere Manor (storm, day) | right | 634 | hollowmere_manor.jpg |
| Express Lobby, skyline (night) | right | 834 | express_lobby.jpg |
| Capitol Mall, skyline (sunset) | right | 2,551 | capitol_mall.jpg |
| Apex Ring, skyline (day) | right | 1,948 | apex_ring.jpg |

Fronts in the sun: Apex Ring's second pair is the nearest to it; no front was measured lit against unlit.

## Not part of the change: the skyline's tall blocks are inside out too
On Capitol Mall and Apex Ring the blocks above and behind the fronts stay near black. `border_skyline` (`borderVisuals.ts` `Geo.quad` and
`Geo.block`): all 2,834 triangles wind with their normals, while the engine takes the other way round as the front, and the material is
two-sided, so the ambient shading (High) reads a surface facing away. Tested in one load on Capitol Mall (`skyline-blocks.jpg`), mean
colour of the blocks' pixels, 0 to 255:

| | R, G, B |
|---|---|
| As they are | 3.0, 2.7, 2.4 |
| `sideOrientation` turned | 22.4, 19.5, 18.0 |
| As they are, ambient shading off | 22.5, 20.3, 19.4 |

Turned, the sun also falls on the side that faces it (the towers behind). Not looked into: Hollowmere's dark gabled wing; the border's
other generated surfaces (cliffs, canopy, coast), which wind their triangles by another way (`Geo.orient`).
