# R02 · Can one wall hide enough static scenery to matter?

**Phase 2 · 15 December 2026 · [Status](STATUS.md) · [Original finding](AUDIT.md#finding-r02)**

**P2 research · Medium potential · High confidence in geometric counts, low confidence in frame-time benefit.** Runtime source and content at [066948e49c](https://github.com/Dsoto1/splitters/tree/066948e49c04dbc02879c09ba0fcf03947039b7f). The offline experiment uses no renderer hooks. It changes no maps, runtime culling or gameplay.

**Keep R02 in research.** Eight nearby faces covered about half the individual prop bounds tested from each indoor eye. The practical opportunity depends on heading, distance and what the renderer can actually skip. On Glasswork Office, only **one of 85** repeated-model group bounds passed from inside. On St. Jasper’s, one view toward distant buildings accounted for 743 of the 820 indoor positives. Start with counters on existing batches before investing in a room graph, new chunks or per-copy filtering.

## Measured geometry

St. Jasper’s (`st_johns`) expands from zero classic tiles and 423 props in the source file to 265 tiles and 1,729 props in play. The probe used 1,392 rigid prop placements and found 8,082 eligible rectangles among 164,043 clipped faces. It treated 482 panes as transparent. Glasswork Office retained 136 tiles and 285 props. Its sample covered 170 rigid props, 927 eligible rectangles, 11,050 clipped faces and 25 transparent panes. Six doors were assumed open.

The two fixed Jasper eyes were (107.6, 4.1, −59.2) and (−32.1, 1.66, −32.3) in world XYZ, approximately the browser fixture’s intended locations. These are independent samples. The Office eyes were 1.6 m above spawns 168 and 149 at (48, 1.6, 32) and (40, 1.6, −2). The first eye on each map is under cover. Every eye used +Z, +X, −Z and −X with zero pitch and adjusted vertical FOV 0.96733 rad.

Each placement can count once per heading. K is the number of highest-ranked rectangles considered. A hit means a single rectangle covers the entire padded box. Near uses a 32 m center-distance cutoff for sensitivity. Counts measure geometry only.

| Eye | In frustum | K=1 | K=4 | K=8 | K=16 | Near at K=8 | Repeated groups at K=8 |
|---|---:|---:|---:|---:|---:|---:|---:|
| Jasper inside | 1,707 | 556 | 776 | 820 | 852 | 3 / 49 | 44 / 207 |
| Jasper outside | 2,155 | 41 | 59 | 164 | 257 | 14 / 121 | 4 / 228 |
| Office inside | 255 | 43 | 105 | 128 | 154 | 75 / 147 | 1 / 85 |
| Office outside | 259 | 14 | 27 | 27 | 27 | 0 / 21 | 0 / 60 |

**Orientation matters.** Restricting walls to the world X and Z axes gave zero eligible faces around the Jasper indoor eye. Nearby walls include a 0.01745 rad turn. Respecting the face normals produced 34/277, 13/104, 30/74 and 743/1,252 positives in that heading order at K=8. The outdoor +Z and +X views retained all 999 candidates. No blanket “indoors” or “outdoors” rule follows. At K=8 the individual tests alone required 17,304 box-to-face comparisons over eight Jasper views and 2,515 over eight Office views, excluding face selection and grouping.

**Batch granularity matters.** Group by GLB file and 128 m XZ square, enclose all placements in one box and run the same frustum and panel tests. The table’s last column uses groups with at least two placements. Including singletons, 101/615 Jasper and 9/169 Office group tests passed. These are proxies for spatial grouping. The real renderer can combine materials across models, separate shadow flags and LODs, use 256 or 512 m sectors, leave individual instances and run fades. No count here predicts a corresponding drop in draws, vertices or milliseconds.

**Each eye needs its own answer.** Across all 16 heading pairs, mark a placement absent from shared work only if every eye where it intersects the frustum has coverage. That admitted 2,661 possible removals out of 12,784 Jasper placement tests over the paired frustum unions, and 407/1,682 on Office. Rejecting on either eye alone would have removed an additional 1,117 and 189 without support from the other view. For Jasper with both facing +X, all 13 indoor positives still had to stay.

## What fails

Every one of 1,405 positive placement or group bounds within the first 16 panels passed both intersection checks on all eight corners, 11,240 rays in total. Two shortcuts fail even against this limited geometric model.

- **Center only.** A center ray with no inset would have added 289 Jasper and 46 Office exclusions over K=8. In 173 and 34 cases a corner missed all eight panels. Looking +Z indoors on Jasper, `block_2110` intercepted the center of `prop_xydkdiq81y` at (66, 0.26, −18.5). A triangle centroid at (66.2282, 0.0443, −16.7194) cleared every static level face.
- **Opaque window.** Looking +Z from the Office exterior, a ray to a bookshelf triangle on `prop_380` at (28.5463, 1.6833, 26.14) crossed pane `tile_048:0,0,0:S` and cleared all static level faces. Filling the opening would lose that line of sight. Neither ray proves a final pixel was visible.

**Recommendation to lane B · Medium effort for counters, high effort for a runtime method.** Count actual surviving mesh and submesh IDs, index counts, passes and state changes on matching views. Reuse resolved face data and spatial lookup. Preserve the full candidate list on unknown materials, stale geometry, camera changes or uncertain edges. Keep shadow and reflection passes separate. Stop if whole-batch opportunities disappear or selection and buffer churn consume the savings. Before any culling, require repeatable gains against unfiltered frames, both camera orders, and zero missing pixels or object IDs along moving paths through windows, open doors, stairs, destructible transitions and outdoor views.

## What was tested

A room graph would have to model tall openings, portals between storeys, windows and mixed construction. A cheaper question to answer first is how much a few nearby, unbroken level faces could hide. The test considers one face at a time. Any uncertain target stays.

1. Run the normal `loadMap` path for each file in `maps/`. Use `buildMapGeometry`, `buildMapDecor` and `visibleFaces` on the static level with breakable sections removed. This retains the pieces around doorways and the real cutouts on each visible face. Static blocks are included once. Doors, moving or switchable blocks, glass, force fields, prop collision shapes and trim cannot qualify as occluders. Keep upright rectangular sides at any yaw from tiles or static blocks, both dimensions at least 0.5 m, area at least 1 m². Require four actual corner extremes. Skip missing, emissive, grating and potentially transparent styles. Use the resolved material ID on each candidate face.
2. Construct independent prop bounds from the shipped variant GLBs. Union the transformed position-accessor boxes across primitives and levels of detail. Decode normalization, apply node transforms, mirror X as the game imports glTF, then use the placement scale, yaw, position, hanging lift and flush offset. Pad the result by 3 cm on each side. Exclude environment species, moving, breakable, flaming, potentially terrain-tilted and non-rigid or billboard models. These are conservative geometric proxies for the selected rigid placements. No claim is made that all placements are loaded, on the same LOD or individually submitted.
3. Test a horizontal camera in each cardinal direction with a 480 × 135 split viewport, default 1.35 rad adjusted by `viewFov`, near 0.1 and far 4000. For each eye and heading, shortlist front-facing rectangles overlapping the frustum, center within 24 m and normal distance above 0.5 m. Rank by area × normal distance / center distance³. Require every point in a candidate's box to lie at least 5 cm beyond the wall and project at least 2 cm inside that **same** face. Four planes through the eye and inset rectangle edges plus one depth plane enclose this volume. Test the least favorable corner for each plane, which bounds every point of the box. Edge crossings and straddling boxes stay.
4. For each successful test within the first 16 faces, check all eight corners again by line-plane intersection and two-sided ray tests against the actual clipped face triangles. For counterexamples, sample full-detail triangle centroids on the props against every static level face. These checks concern geometric coverage by level faces. Other props, terrain, dynamic geometry, backface orientation of the target, material alpha, depth bias, clipping, LOD, raster precision and pixel coverage can all affect the final image.

## Reproduce

The offline experiment used Node 24.22.3 with the project’s frozen dependencies on Linux, Xeon Platinum 8573C, two CPUs of quota, 8 GiB memory. Load the two JSON files with the shipped variant GLBs. Apply the four tests above, accumulating once per (map, eye, heading, placement), then repeat over the 128 m group bounds. For every heading pair take the union of the two frustum sets and retain the union of the two sets lacking a coverage proof. `underCover` only labels the point. It never authorizes exclusion. The following input hashes and row counts make the calculation independently checkable.

“Panels” counts all eligible local faces before taking up to eight. “Tests” counts box-to-face comparisons at that limit. Paired cells show covered in all relevant views / union of candidates. The number in parentheses counts extra unsupported rejections if either eye could remove a shared placement.

**`maps/st_johns.json`** · SHA-256 `8a63f873e1b40ffc0533a82bb259cba0aa7022d88ddfda972748e5cc14488f77`

| Eye | Facing | Panels | Covered / in view | Near | Whole repeated groups | Tests | Center-only extras |
|---|---|---:|---:|---:|---:|---:|---:|
| Inside | +Z | 34 | 34 / 277 | 0 / 4 | 3 / 54 | 2,070 | 30 |
| Inside | +X | 61 | 13 / 104 | 1 / 32 | 2 / 20 | 742 | 10 |
| Inside | -Z | 30 | 30 / 74 | 2 / 13 | 1 / 19 | 413 | 13 |
| Inside | -X | 27 | 743 / 1252 | 0 / 0 | 38 / 114 | 5,279 | 92 |
| Outside | +Z | 0 | 0 / 180 | 0 / 3 | 0 / 29 | 0 | 0 |
| Outside | +X | 0 | 0 / 819 | 0 / 6 | 0 / 95 | 0 | 0 |
| Outside | -Z | 113 | 93 / 756 | 7 / 59 | 1 / 66 | 5,857 | 80 |
| Outside | -X | 115 | 71 / 400 | 7 / 53 | 3 / 38 | 2,943 | 64 |

| Inside facing | Outside +Z | Outside +X | Outside −Z | Outside −X |
|---|---:|---:|---:|---:|
| +Z | 20 / 288 (+14) | 8 / 839 (+26) | 127 / 1033 (+0) | 105 / 677 (+0) |
| +X | 13 / 284 (+0) | 0 / 819 (+13) | 106 / 860 (+0) | 84 / 504 (+0) |
| -Z | 30 / 254 (+0) | 1 / 820 (+29) | 97 / 777 (+26) | 101 / 474 (+0) |
| -X | 726 / 1259 (+17) | 493 / 1392 (+250) | 326 / 1252 (+422) | 424 / 1252 (+320) |

**`maps/glasswork_office.json`** · SHA-256 `246d42db66cdfd610e29accb982c80d7a85fb28265ce9d36c2c5c227d5cab9c0`

| Eye | Facing | Panels | Covered / in view | Near | Whole repeated groups | Tests | Center-only extras |
|---|---|---:|---:|---:|---:|---:|---:|
| Inside | +Z | 36 | 40 / 88 | 22 / 40 | 0 / 24 | 476 | 11 |
| Inside | +X | 69 | 54 / 104 | 33 / 66 | 1 / 23 | 542 | 9 |
| Inside | -Z | 56 | 10 / 17 | 7 / 13 | 0 / 15 | 74 | 4 |
| Inside | -X | 54 | 24 / 46 | 13 / 28 | 0 / 23 | 264 | 9 |
| Outside | +Z | 19 | 27 / 164 | 0 / 13 | 0 / 30 | 1,159 | 13 |
| Outside | +X | 0 | 0 / 84 | 0 / 4 | 0 / 21 | 0 | 0 |
| Outside | -Z | 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 | 0 |
| Outside | -X | 0 | 0 / 11 | 0 / 4 | 0 / 9 | 0 | 0 |

| Inside facing | Outside +Z | Outside +X | Outside −Z | Outside −X |
|---|---:|---:|---:|---:|
| +Z | 10 / 164 (+48) | 27 / 153 (+13) | 40 / 88 (+0) | 39 / 98 (+1) |
| +X | 31 / 168 (+50) | 11 / 105 (+43) | 54 / 104 (+0) | 54 / 115 (+0) |
| -Z | 29 / 167 (+8) | 2 / 89 (+8) | 10 / 17 (+0) | 9 / 26 (+1) |
| -X | 21 / 166 (+15) | 24 / 130 (+0) | 24 / 46 (+0) | 22 / 46 (+2) |

## Source references at the measured revision

- [Map expansion](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/shared/src/map/validate.ts#L70-L129), [static blocks and openings](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/shared/src/map/geometry.ts#L789-L837), [clipped world faces](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/shared/src/map/faces.ts#L627-L659), [pane geometry](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/shared/src/sim/glass.ts#L70-L145).
- [Level construction](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/view.ts#L1922-L1942), [face materials](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/mapMeshes.ts#L361-L370), [GLB transform convention](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/tools/content/prop-contacts.mjs#L38-L59), [prop placement and lifts](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/view.ts#L2003-L2054), [batch sizes](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/propBatches.ts#L71-L103), [sector membership](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/propBatches.ts#L636-L648), [split FOV](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/viewsProbe.ts#L27-L39).
