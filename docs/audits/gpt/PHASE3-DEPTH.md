# R02 · Per-camera body culling and depth on St. Jasper’s

**16 December 2026 · [Phase 3](PHASE3.md) · [Phase 2 comparison](PHASE2-VISIBILITY.md) · [Tested main 65cf1fd2b](https://github.com/Dsoto1/splitters/tree/65cf1fd2be2065b8e424b9fbbc82e07a48e4e930)**

**Both cameras actively culled bodies.** In four two-seat frames, C1 excluded 34 body boxes and omitted 68 mesh candidates. C2 excluded 35 and omitted 70. All 280 box decisions agreed with independent plane tests. Three indoor passes tested every registered body and excluded none. In those passes no box was wholly outside any single plane. A zero omission count alone cannot tell whether culling ran.

**Depth still depends on the eye.** C1 yielded 139 depth-only rejections in 816 comparisons. C2 yielded 139 in 817. Both had zero GL errors, zero missing results and zero impossible controls. Across the **1,633** comparisons, **278** failed only with depth on, accounting for **369,802 submitted triangles**. Facing −X, the same 41,643-triangle map mesh failed on depth indoors and passed outdoors in both seat orders. Facing +Z, it failed both tests in both views. The latter result cannot establish depth occlusion.

**Keep the indoor and outdoor pair as a regression test.** A single shared decision to drop that mesh would remove visible geometry outdoors. Any candidate for skipping merged static geometry needs a conservative per-camera decision and a fallback when visibility is uncertain. The earlier 278 of 1,686 and this 278 of 1,633 have different denominators, populations of submitted geometry and actual poses. The coincidence cannot quantify the effect of body culling. The static sample excludes skinned bodies by design.

## Controls and independence

Same [pinned production build, static assets, browser and population](PHASE3-MEMORY.md) as the census. The [Phase 2 controls](PHASE2-VISIBILITY.md) were replayed offline to confirm 1,686 pairs, 278 failing only with depth on and 536,457 submitted triangles in those draws. Their raw results never enter this run. No runtime culling switch was disabled.

The first depth attempt followed the census. It tested 56 bodies at each camera in frame 730. The indoor −X pass excluded zero, the outdoor pass excluded 48. A probe requiring at least one exclusion in every pass stopped there. That condition could reject a valid view. This one-frame attempt is excluded from every total below. The completed fixture used a fresh match without requested collections or allocation sampling. It captured the six planes and every live body box for each camera.

For each box independently enumerate its eight corners. Mark it outside if all eight are strictly negative on any one plane. Compare every flag and the sum to the [running test](https://github.com/Dsoto1/splitters/blob/65cf1fd2be2065b8e424b9fbbc82e07a48e4e930/packages/client/src/game/meshSelection.ts#L248-L255). Check the two cameras used different planes on the same body list. Read [omitted meshes](https://github.com/Dsoto1/splitters/blob/65cf1fd2be2065b8e424b9fbbc82e07a48e4e930/packages/client/src/game/meshSelection.ts#L58-L74) separately, require positive exclusions and omissions on each camera over the fixture and compare kept plus omitted counts across each pair. Registration is selective [in the view](https://github.com/Dsoto1/splitters/blob/65cf1fd2be2065b8e424b9fbbc82e07a48e4e930/packages/client/src/game/view.ts#L4666-L4669). Counts exclude many local, seated and falling bodies. The box check validates the recorded inputs and decisions. It cannot establish that every animated pose fits its box.

## Poses and workload

Use the original nav requests at (107.6, 2.48, −59.2) and (−32, −0.032, −32). Set level pitch and yaw −π/2 then 0 for both eyes. Reverse the placements and repeat. C1 has the upper half, C2 the lower half of the 480 × 270 target. Both viewports are full width, FOV 0.96733 radians, projection X/Y about 0.53543/1.90375. Positions and angles below are observed. The location column names the requested anchor.

| Frame and camera | Aim | Anchor | Eye xyz | Yaw | Pitch | Roof | Room | Inputs |
|---|---|---|---|---|---|---|---|---|
| 1181 C1 | −X | Inside | 107.600, 4.100, -59.200 | -1.5708 | 0 | True | True | 15 |
| 1181 C2 | −X | Outside | -32.100, 1.597, -32.300 | -1.5708 | 0 | False | False | 15 |
| 1304 C1 | +Z | Inside | 107.600, 4.100, -59.200 | 0 | 0 | True | True | 9 |
| 1304 C2 | +Z | Outside | -32.100, 1.597, -32.300 | 0 | 0 | False | False | 8 |
| 1331 C1 | −X | Outside | -32.100, 1.597, -32.300 | -1.5708 | 0 | False | False | 6 |
| 1331 C2 | −X | Inside | 107.600, 4.100, -59.200 | -1.5708 | 0 | True | True | 7 |
| 1476 C1 | +Z | Outside | -32.100, 1.597, -32.300 | 0 | 0 | False | False | 5 |
| 1476 C2 | +Z | Inside | 107.600, 4.100, -59.200 | 0 | 0 | True | True | 5 |

At warm, slots [0, 62] had [11, 12] pending inputs, zero pending scene items and 891,907 suppressed draw calls. The worker advanced from tick 15,786 to 25,445. It sampled the roster 204 times with maximum gap 1033.0 ms and maximum interval since tick progress 1033.0 ms. The page reported 37 checks and a maximum gap of 58.26 s. Synchronous software readback interrupts the page. The worker check continues separately, with fresh host reads around each frame. These are diagnostics under heavy instrumentation.

## Per-camera culling

| Frame and camera | Eligible bodies | Outside | Omitted meshes | Kept candidates | Skin draws | Main draws | Skipped eligible | GL error |
|---|---|---|---|---|---|---|---|---|
| 1181 C1 | 47 | 0 | 0 | 817 | 68 | 560 | 0 | 0 |
| 1181 C2 | 47 | 23 | 46 | 771 | 45 | 351 | 0 | 0 |
| 1304 C1 | 22 | 3 | 6 | 650 | 45 | 330 | 0 | 0 |
| 1304 C2 | 22 | 12 | 24 | 632 | 36 | 286 | 0 | 0 |
| 1331 C1 | 41 | 16 | 32 | 665 | 51 | 256 | 0 | 0 |
| 1331 C2 | 41 | 0 | 0 | 697 | 67 | 460 | 0 | 0 |
| 1476 C1 | 30 | 15 | 30 | 658 | 43 | 288 | 0 | 0 |
| 1476 C2 | 30 | 0 | 0 | 688 | 58 | 351 | 0 | 0 |

For all eight views, match each plane set to its recorded eye. Side-plane distance at the eye was below 0.00001 m. The forward-facing depth plane had signed distance −0.1 m within 0.00001 m, consistent with [reverse depth](https://github.com/Dsoto1/splitters/blob/65cf1fd2be2065b8e424b9fbbc82e07a48e4e930/packages/client/src/engine.ts#L82) and [camera setup](https://github.com/Dsoto1/splitters/blob/65cf1fd2be2065b8e424b9fbbc82e07a48e4e930/packages/client/src/game/view.ts#L1621-L1624). The near normal matched forward, the side normal dot products agreed with the projection factors to within 0.00001 and the recorded angles matched the forward vectors. This also guards against assigning one camera’s planes to the other.

Across 280 tests, the corner check produced 69 exclusions. Omission counts come from the client’s `bodyCull.left` counter. Mesh ownership was not independently reconstructed. Omitted meshes count candidates removed before submission. Visibility, masks and batching can change subsequent work. Neither the candidate count nor skin draws give a counterfactual number of draws saved.

## Paired static draws

Restore native WebGL2 draws only on these four scene frames. Track the processed mesh and active seat. Exclude render targets, unassigned draws and skinned meshes. Use the five Phase 2 name prefixes. Require depth testing on, stencil and rasterizer discard off, a color channel writable and no active overlapping query. Place `ANY_SAMPLES_PASSED` around each original draw. Immediately repeat with depth disabled and color writes masked, then restore state. Flush and read one pixel, wait for both query results, check errors and reject the impossible 10 outcome.

**11** passed both. **01** failed only with depth enabled. **00** failed both and remains ambiguous. **10** would invalidate the comparison. The T columns count all submitted triangles in each draw class including instances. No pixel coverage, saved triangles or hardware frame time can be inferred from those totals.

| Group | Pairs | 11 | 01 | 00 | 10 | T all | T11 | T01 | T00 | T10 |
|---|---|---|---|---|---|---|---|---|---|---|
| 1181 C1 | 291 | 142 | 62 | 87 | 0 | 948750 | 710390 | 121412 | 116948 | 0 |
| 1181 C2 | 142 | 76 | 30 | 36 | 0 | 555634 | 421873 | 19771 | 113990 | 0 |
| 1304 C1 | 211 | 114 | 32 | 65 | 0 | 783167 | 501190 | 39845 | 242132 | 0 |
| 1304 C2 | 171 | 100 | 16 | 55 | 0 | 752140 | 446145 | 13115 | 292880 | 0 |
| 1331 C1 | 143 | 77 | 30 | 36 | 0 | 517834 | 390673 | 14971 | 112190 | 0 |
| 1331 C2 | 291 | 145 | 61 | 85 | 0 | 997378 | 777214 | 107776 | 112388 | 0 |
| 1476 C1 | 171 | 100 | 15 | 56 | 0 | 738364 | 432345 | 13055 | 292964 | 0 |
| 1476 C2 | 213 | 116 | 32 | 65 | 0 | 834795 | 551190 | 39857 | 243748 | 0 |
| C1 | 816 | 433 | 139 | 244 | 0 | 2988115 | 2034598 | 189283 | 764234 | 0 |
| C2 | 817 | 437 | 139 | 241 | 0 | 3139947 | 2196422 | 180519 | 763006 | 0 |
| Total | 1633 | 870 | 278 | 485 | 0 | 6128062 | 4231020 | 369802 | 1527240 | 0 |

| Group | Pairs | 11 | 01 | 00 | 10 | T all | T11 | T01 | T00 | T10 |
|---|---|---|---|---|---|---|---|---|---|---|
| env | 514 | 212 | 169 | 133 | 0 | 273148 | 150088 | 54520 | 68540 | 0 |
| foliage | 324 | 56 | 17 | 251 | 0 | 921406 | 440344 | 1488 | 479574 | 0 |
| map | 176 | 98 | 58 | 20 | 0 | 2896370 | 2098238 | 247246 | 550886 | 0 |
| path | 194 | 160 | 4 | 30 | 0 | 296600 | 255932 | 864 | 39804 | 0 |
| static | 425 | 344 | 30 | 51 | 0 | 1740538 | 1286418 | 65684 | 388436 | 0 |

Each cell below gives eligible pairs followed by 01 pairs.

| Frame and camera | env | foliage | map | path | static |
|---|---|---|---|---|---|
| 1181 C1 | 89 / 37 | 64 / 3 | 27 / 13 | 31 / 1 | 80 / 8 |
| 1181 C2 | 40 / 20 | 30 / 1 | 17 / 5 | 20 / 1 | 35 / 3 |
| 1304 C1 | 67 / 20 | 38 / 3 | 23 / 5 | 25 / 0 | 58 / 4 |
| 1304 C2 | 61 / 7 | 30 / 2 | 21 / 6 | 21 / 0 | 38 / 1 |
| 1331 C1 | 40 / 20 | 30 / 1 | 17 / 5 | 20 / 1 | 36 / 3 |
| 1331 C2 | 89 / 38 | 64 / 3 | 27 / 13 | 31 / 1 | 80 / 6 |
| 1476 C1 | 61 / 7 | 30 / 1 | 21 / 6 | 21 / 0 | 38 / 1 |
| 1476 C2 | 67 / 20 | 38 / 3 | 23 / 5 | 25 / 0 | 60 / 4 |

### Matching the same geometry across views

Match the game’s mesh ID within a frame. Count an ID as depth-rejected only if every observed pair there was 01. The other camera needs at least one 11 for a contrast.

| Frame | Shared IDs | C1 rejected and C2 passed | C2 rejected and C1 passed | Both rejected |
|---|---|---|---|---|
| 1181 | 142 | 12 | 3 | 24 |
| 1304 | 137 | 13 | 5 | 8 |
| 1331 | 143 | 4 | 12 | 24 |
| 1476 | 137 | 5 | 13 | 8 |

All submissions matching `map_merged_128_-1:-1` are below. All used GL triangles. Mesh IDs are local to this session.

| Frame and camera | ID | Method | Indices | Instances | Triangles | Pair |
|---|---|---|---|---|---|---|
| 1181 C1 | 26916 | drawElements | 124929 | 1 | 41643 | 01 |
| 1181 C2 | 26916 | drawElements | 124929 | 1 | 41643 | 11 |
| 1304 C1 | 26916 | drawElements | 124929 | 1 | 41643 | 00 |
| 1304 C2 | 26916 | drawElements | 124929 | 1 | 41643 | 00 |
| 1331 C1 | 26916 | drawElements | 124929 | 1 | 41643 | 11 |
| 1331 C2 | 26916 | drawElements | 124929 | 1 | 41643 | 01 |
| 1476 C1 | 26916 | drawElements | 124929 | 1 | 41643 | 00 |
| 1476 C2 | 26916 | drawElements | 124929 | 1 | 41643 | 00 |

## Frame reconciliation

All counts original calls before paired replays. Render-target (RT) draws are separate. The four final fields are GL error codes. Readback time includes synchronization with software rendering.

| Frame | Tick before | Tick after | All | RT C1 | RT C2 | RT other | Unassigned | Extra polls | Read ms | Start | End | Read | Result |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1181 | 16220 | 19717 | 1168 | 255 | 1 | 0 | 1 | 0 | 36562 | 0 | 0 | 0 | 0 |
| 1304 | 19965 | 20858 | 649 | 32 | 1 | 0 | 0 | 0 | 13412 | 0 | 0 | 0 | 0 |
| 1331 | 21040 | 23315 | 744 | 26 | 1 | 0 | 1 | 0 | 22131 | 0 | 0 | 0 | 0 |
| 1476 | 23975 | 25286 | 669 | 29 | 1 | 0 | 0 | 0 | 13145 | 0 | 0 | 0 | 0 |

Local capture SHA-256 `e2502d1ad17bc48ed78717f9bdacbb6de167cef737d1fe3ccbcae4fdd0a77b32`. [Phase 3](PHASE3.md) · [Status](STATUS.md)
