# The city fronts drawn inside out (FACADE-SIDES): pictures and cameras

From the campus session, 2026-12-22, for the owner of the fix (lane B's lead, `wip/fix-facade-sides`) and for core-feel, who takes the
before and after pictures from it. **No game code is changed on this branch.** The cameras are also in `facade-sides-views.json`.

## What is wrong

`packages/client/src/game/cityVisuals.ts`, `instanceFacades`: a front's own transform mirrors it (every model file has that). Drawn as thin copies,
the transform goes into each copy's matrix and the mesh's own is cleared. The engine turns the faces of a mirrored mesh only,
never of mirrored copies, so every front is drawn from its back. Since `59a988171` (2026-10-25), the file's first version.

- **`city/facades.glb`** has two-sided materials, so the front still shows, but its light side points into the wall. On High the ambient
  shading makes it black, near and far. A front that faces the sun gets none, which holds for every level (read on High with the ambient
  shading off).
- **`packs/facades_neon.glb` and `packs/facades_orbital.glb`** are one-sided: the outer faces are left out and one looks at the insides, on every
  level (looked at on Medium).

**Where:** 14 of 90 maps, 4,162 pieces: Riot Junction 867, Diamond Park 474, the coverage map 406, Hollowmere Manor 398, St. Jasper's 376,
Neon Spire 316, Mercy Ward 295, Serene City 234, Halcyon Station 231, Glasswork Office 205, Shingle Point 117, Dead Reel 90,
Underdrain 84, Maple Court 69. Looked at: the four below; the others by count.

**Read on St. Jasper's, High, from `ds-near`:** the normal the ambient shading uses, seen from the eye, is (0.85, 0.18, +0.49) on the black wall and
(0.51, -0.29, -0.81) on the brick beside it. Towards the eye is minus. The depth is right.

## How the pictures were taken

- **Build:** main `e6dba73ca`'s client. The left column is that code; the right column is the same page with the cure switched on while it
  runs: `mesh.sideOrientation` 0 to 1 on each front whose copies have a mirrored matrix.
- **1280 x 720, the game's own camera with all its effects,** moved to the places below. Eye and target in metres, +z is north, +x east; yaw 0
  looks north, 90 east; pitch up is plus; the field of view is the vertical one, in radians.
- **Hour:** St. Jasper's at noon, the day cycle held there. The other three show the sky the map loads with, no day cycle.

### St. Jasper's (`st_johns`): High, 12:00 (noon)

| Picture | What it shows | Eye x, y, z | Looks at x, y, z | Yaw, pitch | Field of view | Today |
|---|---|---|---|---|---:|---|
| ds-near | the corner by the pool stair's door | 152.6, 1.75, 31.6 | 156.2, 0.2, 29.4 | 121.4°, -20.2° | 1.1 | the wall on the right is black, 3 m away |
| gym-south | the gym's south front, in the sun | 128, 2.2, -12 | 134, 4, 4 | 20.6°, +6.0° | 1.1 | black, and no sun on it |
| gym-west | the gym's west front | 92, 2.2, 14 | 108, 3.5, 20 | 69.4°, +4.4° | 1.1 | nothing changes: its walls are not city pieces |
| gym-north | the gym's north front, in the shade | 128, 2.2, 46 | 132, 4, 30 | 166.0°, +6.2° | 1.1 | black |
| gym-above | the gym from the south-west, 34 m up | 92, 34, -24 | 130, 0, 18 | 42.1°, -31.0° | 0.9 | the long front is black from there too |

### Riot Junction (`riot_junction`): High, night, as the map sets it

| Picture | What it shows | Eye x, y, z | Looks at x, y, z | Yaw, pitch | Field of view | Today |
|---|---|---|---|---|---:|---|
| f0 | shop fronts, looking south-east | 107.58, 2, 72.25 | 115.18, 3.2, 66.25 | 128.3°, +7.1° | 1.15 | black |
| f1 | shop fronts, looking north-east | 138.35, 2, 107.58 | 144.35, 3.2, 115.18 | 38.3°, +7.1° | 1.15 | black, cornice and window frames too |
| f2 | shop fronts at the west end, looking south-east | 3.58, 2, 56.33 | 11.18, 3.2, 50.33 | 128.3°, +7.1° | 1.15 | black |
| f3 | a two-storey corner, looking south-west | 144.35, 2, 164.42 | 138.35, 3.2, 156.82 | 218.3°, +7.1° | 1.15 | black |

### Halcyon Station (`halcyon_station`): Medium, space, as the map sets it

| Picture | What it shows | Eye x, y, z | Looks at x, y, z | Yaw, pitch | Field of view | Today |
|---|---|---|---|---|---:|---|
| f0 | the ring from outside, looking south-east | -19.92, 2, 17.25 | -12.32, 3.2, 11.25 | 128.3°, +7.1° | 1.15 | window frames and bands show their inner sides |
| f1 | the ring from outside, looking south-west | 15.65, 2, 27.92 | 9.65, 3.2, 20.32 | 218.3°, +7.1° | 1.15 | the same: the frames look like boxes open to the front |

### Neon Spire (`neon_spire`): Medium, night, as the map sets it

| Picture | What it shows | Eye x, y, z | Looks at x, y, z | Yaw, pitch | Field of view | Today |
|---|---|---|---|---|---:|---|
| f1 | a shop corner, looking south-east | -28.42, 2, -23.75 | -20.82, 3.2, -29.75 | 128.3°, +7.1° | 1.15 | a magenta band shows through where the front hides it |
| f2 | a shop row with more floors above, looking south-west | -2.25, 2, 52.42 | -8.25, 3.2, 44.82 | 218.3°, +7.1° | 1.15 | frames inside out; the light strips between the windows are hidden |
| f3 | the upper floors from 6 m, looking south-west | -17.16, 6, 51.76 | -23.16, 7.2, 44.16 | 218.3°, +7.1° | 1.15 | the same |

Sheets: `pictures/facade-sides-st_johns.jpg`, `facade-sides-riot_junction.jpg`, `facade-sides-halcyon_station.jpg`,
`facade-sides-neon_spire.jpg`.

## What the cure shows

- **The gym's fronts are brick again** from every place, with their cream lintels and sills. At noon the south front reads 51, 36, 30 (0 to 255)
  in the sun; without the sun 45, 31, 26, so the sun reaches it now. Today it reads 2, 2, 3.
- **Riot Junction's shop fronts** have their brick, cornices and shop windows back at night.
- **Halcyon Station's and Neon Spire's** window frames, bands and light strips stand on the outside.
- **All three files wind the normal way** (every triangle agrees with its normals), so one rule fits them all.
- In St. Jasper's scene no other batch has mirrored copies: grass, props and plants, about 11,000 copies, all stand the right way.
