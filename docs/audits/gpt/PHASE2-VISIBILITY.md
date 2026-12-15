# R02 · Can one wall hide enough static scenery to matter?

**Phase 2 · 15 December 2026 · [Status](STATUS.md) · [Original finding](AUDIT.md#finding-r02)**

**P2 research · Medium potential · High confidence in geometric counts, low confidence in frame-time benefit.** Runtime source and content at [066948e49c](https://github.com/Dsoto1/splitters/tree/066948e49c04dbc02879c09ba0fcf03947039b7f). The offline experiment uses no renderer hooks. It changes no maps, runtime culling or gameplay.

**Keep R02 in research.** Eight nearby faces covered about half the individual prop bounds tested from each indoor eye. The practical opportunity depends on heading, distance and what the renderer can actually skip. On Glasswork Office, only **one of 85** repeated-model group bounds passed from inside. On St. Jasper’s, one view toward distant buildings accounted for 743 of the 820 indoor positives. Start with counters on existing batches before investing in a room graph, new chunks or per-copy filtering.

**Independent browser result.** [Four two-seat frames](#completed-query-results) yielded 1,686 completed draw comparisons. Of those, 278 passed only with depth testing disabled. In both camera orders the same 41,643-triangle map mesh passed outdoors and failed on depth indoors. This is a concrete case against sharing a rejection based on one camera. Neither the number of mostly hidden props nor the number of depth failures predicts a frame-time gain.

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

## Actual two-seat WebGL checks on St. Jasper’s

The offline test above answers a geometry question. This separate diagnostic observes the commands the browser actually sends. It ran after [the active-match memory checkpoints](PHASE2-MEMORY.md) in the same browser sessions. We restored native draws for sampled game frames with both cameras, while the frames between samples still skipped GL draw calls. This is a diagnostic of individual submissions. It is unsuitable for measuring throughput, temporal effects, comparative FPS or GPU savings.

### Method

1. Use the production worker client from the pinned revision, Chromium 156.0.8078.79, WebGL2 with ANGLE SwiftShader, Medium, Sharp at DPR 1, governor off, uncapped, 480 × 270, local TDM with two actual seats. Keep both players active. Use the worker’s nav projection near (107.6, 2.48, −59.2) and (−32, −0.032, −32) and set yaw through the two local inputs. Check actual camera position and orientation at draw time. Each seat occupies one 480 × 135 half. The observed projection used vertical FOV 0.96733 rad, matrix X and Y scales 0.53543 and 1.90375. The outdoor Y is slightly different from the synthetic test.
2. At the scene’s render and camera events, associate calls with the current camera and skip render-target events for the visibility test. Tag the rendering mesh at Babylon’s `_processRendering` boundary. Select nonskeletal mesh prefixes `env`, `foliage`, `map`, `path` and `static`. Names are grouping hints. No claim of one-to-one correspondence with the offline prop list. Require depth test enabled, some color writes, no stencil, no rasterizer discard and no existing query of this target.
3. Bracket each eligible original draw with a WebGL2 [`ANY_SAMPLES_PASSED` query](https://developer.mozilla.org/en-US/docs/Web/API/WebGL2RenderingContext/beginQuery). Immediately replay the same command with the depth test disabled and all color writes masked, then restore depth and the previous mask. The replay cannot change color or depth. It is excluded from the draw counts. Query A asks if any samples passed at this point in draw order. Query B asks the same question without depth rejection.
4. Count **A=0, B=1** as a whole submission rejected by the depth already present in this pass. A=1, B=1 means a sample passed even if a later draw overwrote it. A=0, B=0 is ambiguous, including clipping, back faces, subpixel coverage and shader discard. A=1, B=0 fails the control. This test cannot identify the blocking surface. It cannot prove that disabling a draw in future frames is safe, or that a visibility method can find it cheaply.

### Availability check and rejected samples

On the 32-player page, polling reached its 300-check limit on three frames before all results were ready. We stopped that probe and changed the synchronization for the next run. A separate WebGL2 control drew a visible triangle, then the same triangle at equal depth with LESS, then replayed with depth disabled and color masked. Before availability all three results read zero. Once ready they read **1, 0, 1**, as expected, with no GL error. Every unfinished frame was excluded from the depth analysis. The following counts of original commands were captured independently of the query values.

| Frame | Actual yaw in radians, inside / outside | Original draws by camera | Target or unassigned | Eligible inside / outside |
|---|---|---:|---:|---:|
| 444 | 0 / 0 | 343 / 281 | 43 | 211 / 169 |
| 470 | 1.571 / 1.409 | 230 / 483 | 45 | 122 / 275 |
| 501 | 3.141 / 3.142 | 237 / 295 | 49 | 146 / 180 |

The two eyes were at (107.6, 4.10, −59.2) under cover and (−32.1, 1.597, −32.3) in the open. Their queues ranged from 74 to 120 pending inputs. The second camera in frame 470 missed its requested yaw. These rows cannot be matched to the offline counts or compared as synchronized routes.

<a id="completed-query-results"></a>

### Completed query results

For the repeat, use the 63-player worker setup with the score limit disabled. After each measured frame, flush GL and read one RGBA pixel to force completion, then wait for **every query** to report available before reading values. Reject a frame on any GL error or availability failure. The readback exists only to force completion. Its pixel is never used for classification. Native commands perform the regular scene work in the sampled frame and each selected command has one extra diagnostic replay.

| Frame | Position | Eye XYZ (m) | Yaw / pitch (rad) | Inputs | Main draws | Selected | Pass | Depth only | Neither | Invalid | Depth-only triangles / selected |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 670 | Inside · seat 1 | 107.600, 4.100, -59.200 | -1.571 / 0 | 30 | 480 | 292 | 142 | 64 | 86 | 0 | 111,200 / 1,016,129 |
| 670 | Outside · seat 2 | -32.100, 1.597, -32.300 | -1.571 / 0 | 30 | 283 | 141 | 76 | 30 | 35 | 0 | 17,645 / 515,397 |
| 908 | Inside · seat 1 | 111.389, 4.100, -63.145 | 0 / 0 | 120 | 392 | 231 | 116 | 32 | 83 | 0 | 75,336 / 785,608 |
| 908 | Outside · seat 2 | -35.272, 1.847, -20.952 | 0 / 0 | 120 | 295 | 175 | 94 | 12 | 69 | 0 | 79,320 / 743,349 |
| 1069 | Outside · seat 1 | -32.100, 1.597, -32.300 | -1.570 / -0.004 | 120 | 286 | 146 | 78 | 32 | 36 | 0 | 17,167 / 530,961 |
| 1069 | Inside · seat 2 | 107.600, 4.100, -59.200 | -1.571 / 0 | 120 | 527 | 298 | 145 | 62 | 91 | 0 | 109,600 / 1,020,837 |
| 1359 | Outside · seat 1 | -35.396, 1.859, -22.811 | 0 / 0 | 120 | 302 | 178 | 96 | 14 | 68 | 0 | 86,188 / 762,892 |
| 1359 | Inside · seat 2 | 107.600, 4.100, -59.200 | 0 / 0 | 120 | 380 | 225 | 114 | 32 | 79 | 0 | 40,001 / 825,697 |

Across the four frames, 1,686 of 2,945 camera draw calls met the selection criteria. A further 177 calls occurred during target work or outside an assigned camera. “Depth only” counts the 0/1 query pairs. Triangle counts are submitted elements or vertices times instance count divided by three for TRIANGLES mode. These counts include the instances within one submission. Neither triangle count nor query result measures GPU time.

| Mesh-name family | Selected | Pass | Depth only | Neither | Invalid | Depth-only triangles / selected |
|---|---:|---:|---:|---:|---:|---:|
| env | 522 | 214 | 167 | 141 | 0 | 56,570 / 278,042 |
| foliage | 382 | 52 | 16 | 314 | 0 | 1,266 / 934,508 |
| map | 176 | 100 | 58 | 18 | 0 | 423,462 / 2,896,370 |
| path | 194 | 158 | 6 | 30 | 0 | 2,188 / 296,600 |
| static | 412 | 337 | 31 | 44 | 0 | 52,971 / 1,795,350 |
| Total | 1,686 | 861 | 278 | 547 | 0 | 536,457 / 6,200,870 |

The largest number of depth-only draws came from `env` (167). The largest number of triangles in fully depth-rejected draws came from `map` (423,462). That distinction matters for the next experiment. A reduction in submission overhead and a reduction in submitted triangles are different targets. Keep the 547 ambiguous 0/0 results out of the opportunity estimate, including 314 on foliage.

### What the renderer can test next

The two players can move between frames. We swapped their requested locations and checked the actual eyes. The +Z captures are independent observations, with visible displacement from the requested points. Several queues reached the client’s limit of 120 pending inputs. The measurements show the fate of the submitted geometry for those particular camera transforms. They cannot measure a gain from switching seats, the cost at a real display resolution, or a causal difference between inside and outside.

For the following table, match the family and Babylon mesh ID **within the same frame** across both cameras. An ID is depth rejected for one camera only when every selected draw for that ID fails the original test and passes the replay. The other camera must have at least one passing draw. Count observations independently across frames. Submeshes, instance selections and ordering may differ.

| Frame | IDs in both views | Only seat 1 depth rejected | Only seat 2 depth rejected | Both depth rejected |
|---|---:|---:|---:|---:|
| 670 | 141 | 14 | 4 | 24 |
| 908 | 144 | 16 | 5 | 7 |
| 1069 | 145 | 4 | 13 | 24 |
| 1359 | 147 | 7 | 14 | 7 |

**A repeatable split-screen counterexample.** In both −X captures the actual indoor and outdoor eyes returned to the same positions, with a small angular difference outdoors. The map mesh `map_merged_128_-1:-1` (local ID 26417) submitted 124,929 indices in a single instance, or 41,643 triangles, to each camera. In frame 670 the indoor submission gave 0/1 and the outdoor submission 1/1. In frame 1069 the seats swapped. The same ID gave 1/1 outdoors and 0/1 indoors. In frame 908 it gave 0/0 in both. The result follows the camera here. A single decision based on the first seat could incorrectly remove the second seat’s geometry.

The −X indoor eye rejected 13 map submissions totaling 83,214 triangles in **each** order. The exterior rejected five map submissions totaling 5,293 triangles in each order. All selected families combined had 94 depth-only submissions in both −X frames, even though the candidate sets and the per-seat totals varied. The result is specific to these poses, this depth order and these samples. No final-pixel test was made.

**Next measurement for lane B.** Start with [merged level geometry](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/levelMerge.ts#L259-L309) and the existing per-seat candidate lists. Count the intersection between conservatively covered **whole render batches** and depth-only submissions by camera and pass. Keep the full list for ambiguous and mixed batches. A proposal only earns a moving-camera experiment if it finds repeatable removals at low selection cost, including once the body-culling and split work is integrated. Preserve uncertainty around transparent surfaces, depth prepasses, moving occluders, different LODs and shadows. The geometric test used rigid prop boxes, whereas the query test also saw merged level meshes, paths, scenery and other meshes. Their denominators cannot be multiplied.

The diagnostic uses synchronous reads and repeated draw calls to establish counts. Do not ship this probe in the frame loop. Favor offline evaluation and counters first. On physical devices, compare the ordinary uninstrumented image and frame cost against a candidate across motion, both orders, openings and destructible changes. Require zero missing references in a per-view visible-ID comparison and check depth, color, shadows and reflections separately.
