# The water mirror in split screen (WM01), 2026-12-20

Lane B, the split-screen session, for the lead (11:05 UTC: "the water mirror at High in split screen, measurement only"). SPLIT_SCREEN.md's "Not yet" asked whether High's water mirror renders once a view before cutting it. Measured on `wip/perf-split-mirror` (main 0336accaa plus opt-in counters; nothing changes by default).

## Short answer

- **It renders once a frame, not once a view, and always from seat 1's eye.** Babylon draws `scene.customRenderTargets` once a frame, before the camera loop, from the scene's active camera at that moment (scene.pure.js, `render`). In split screen that is seat 1's camera every time. Seats 2-4 sample a reflection made for seat 1's eye.
- **The cost is small and doesn't grow with views:** 1 pass a frame, 18 draws, 1.2-1.7 ms of the page's render time a pass in software, at 1, 2, 3 and 4 views. That is 1-6 % of the frame's draws and 2-3 % of its render time.
- **A bigger finding on the way: High's water also reads a scene depth map drawn only from seat 1's eye** (waterVisuals.ts `sceneDepth`, one `DepthRenderer` for `scene.activeCamera`: 1 pass a frame, "for camera"). The water uses it for shallows and shore foam. In seats 2-4 it is compared against the wrong view, so their water turns white and mottled wherever seat 1's depth says "shallow" (pictures). With the mirror off the white stays, and at Medium (no scene depth) it's gone. So it comes from the depth, not the mirror. **This is a visible bug at High with two or more views, on every map with still water.**

## How it was measured

- **The tool:** `tools/perf/client-perf.mjs` in `PERF_SEATS` mode (a real `?seats=N` match), with three new opt-in options:
  - `PERF_MIRROR=1`: the mirror's passes a frame, the camera each pass is drawn for, and its draws and time a pass. It also counts the scene depth maps' passes and their cameras.
  - `PERF_AT=x,z,yaw[,pitch];…`: each seat at its own point and heading.
  - `PERF_SHOTS=<folder>`: a picture of the screen at the end of a seats run.
- **The switch:** `?perfoff=watermirror` (game/perfSwitches.ts) builds no mirror, so High's still water reflects the sky picture as Medium's does.
- **The map:** Saltmarsh Harbour (an 84 × 52 m harbour basin, still water: the mirror's case). Settings: 0 bots (the map's own 10-11 remain), the governor held at 0, 1280 × 720, SwiftShader. 20 s per run after 10 s of warm-up.
- **The matrix runs' placement:** the seats stood at their spawns. The first version of `PERF_AT` searched for ground at the wrong height (fixed before the pictures). Water was still in some view in 14-22 of 15-22 frames, so the mirror was drawn.
- **Software rendering:** frame times on this machine swing by tens of percent between runs (at 3 and 4 views the run without the mirror came out slower). Draws and passes are what compare. The time a pass is the page's own CPU time for it.

## The numbers

| Views | Graphics | Median frame, ms | Render, ms | Draws a frame | Mirror passes a frame | Mirror draws a pass | Mirror ms a pass | Drawn for |
|---|---|---|---|---|---|---|---|---|
| 1 | High | 1168 | 47.8 | 324 | 1.00 | 18 | 1.66 | camera |
| 1 | High, mirror off | 888 | 34.9 | 266 | - | - | - | - |
| 1 | Medium | 549 | 27.8 | 201 | - | - | - | - |
| 2 | High | 956 | 50.5 | 764 | 1.00 | 18 | 1.25 | camera |
| 2 | High, mirror off | 797 | 35.7 | 714 | - | - | - | - |
| 2 | Medium | 562 | 25.9 | 248 | - | - | - | - |
| 3 | High | 1066 | 68.8 | 1223 | 1.00 | 18 | 1.43 | camera |
| 3 | High, mirror off | 1003 | 62.3 | 1250 | - | - | - | - |
| 3 | Medium | 576 | 32.5 | 354 | - | - | - | - |
| 4 | High | 1509 | 87.2 | 1730 | 1.00 | 18 | 1.46 | camera |
| 4 | High, mirror off | 1606 | 83.7 | 1859 | - | - | - | - |
| 4 | Medium | 808 | 45.7 | 607 | - | - | - | - |

Here `camera` is seat 1's camera; seats 2-4 are `camera2`-`camera4`. Raw lines: `2026-12-20-split-mirror/matrix.jsonl` and `mm-<views>-<case>.txt`.

- **Share of the split frame:** the mirror's 18 draws are 1 % of the draws at 4 views (18 of 1,730) and 2 % at 2 views. Its 1.2-1.5 ms is about 2-3 % of the page's render time at 2-4 views. The draw totals between runs with and without the mirror differ by more than 18. That is the run-to-run spread (seats at spawns, bots moving), not the mirror.
- **Scene depth** (`ms-f.txt`, `ms-h.txt`): one map (34 meshes near the water), 1.00 pass a frame, drawn for `camera` only. Medium has none.
- **One tier down (Medium):** no mirror and no scene depth; the water uses its baked depth and the sky picture. It is right in every view.

## The pictures (`2026-12-20-split-mirror/`)

- `A-2views-high.jpg`: two views at High, both seats on the quay facing the basin. Seat 1's (top) reflections sit under the pier as they should (`E-seat1-water-zoom.jpg`: on against off). Seat 2's water has a white mottled band on the right.
- `C-1view-high-seat2spot.jpg`: the reference, one view standing where seat 2 stands. The same water is dark, with the brick building reflected. No white band.
- `F-2views-high-seat1-away.jpg`: seat 2 unchanged, seat 1 turned to face the land. Seat 2's whole basin turns white and mottled.
- `H-2views-high-nomirror-seat1-away.jpg`: the same as F with `?perfoff=watermirror`. Still white, so the mirror isn't the cause.
- `I-2views-medium-seat1-away.jpg`: the same at Medium. Seat 2's water is right.
- `G-seat2-follows-seat1.jpg` and `J-seat2-water-comparison-small.jpg`: these side by side (G: seat 2's water, zoomed in, with seat 1 facing the water, then turned away, then with the mirror off; J: the reference, then seat 2 in A, F, H and I).

The reflection itself in seats 2-4 is made for seat 1's eye. With both seats looking the same way across the basin (A) it is close enough not to stand out at this size; with them looking different ways it would be misplaced. The depth error is the one a player sees.

## Proposal (no change made; any visual change comes to the lead as comparison pictures first)

**The mirror.** The lead's three options:

1. **Keep it as it is.** It is cheap (18 draws, about 1.5 ms, the same for any number of views), but wrong for seats 2-4: their water reflects seat 1's surroundings from seat 1's angle.
2. **One mirror per view.** Each seat's own pass (the camera's own `customRenderTargets`, and the water's sampler switched to that seat's texture before its view draws), so every view is right. Cost: 18 draws and about 1.5 ms more for each extra seat, about 54 draws and 4.5 ms at four views. The work: the water's materials are shared between views, so the texture is swapped per camera (`onBeforeCameraRenderObservable`), in the way the seats' shadow cascades already are.
3. **Off above one view (recommended).** With two or more views the water reflects the sky picture, as at Medium. It is consistent across seats and cheaper than today. It fits the view budget's rule that each view gives up the costly extras. The trade-off: seat 1 loses the scene in its water's reflection (pier and boats), so split screen at High looks like Medium on the water. `?perfoff=watermirror` already shows the look (B and H).

**The scene depth (the bug; it needs the lead's and maybe GPT's call, since it is a fix rather than a cut):**

- **(a) Medium's baked depth for the water with two or more views (recommended):** each view uses the water's own baked depth (what Medium uses, picture I). It is right everywhere and saves one depth pass. The loss: wading players and moving things no longer cut their outline into the water's foam in split screen.
- **(b) A depth map per view:** right everywhere, keeps the live depth, and costs one depth pass (about 34 meshes) per extra seat.

To check before either: High's height fog shares this depth map on misty maps (`wholeSceneDepth`). If so it has the same seat 1 error in seats 2-4. Not measured here.

**T03** (the view budget's triangle remeasure) waits for T03's fix on main; SPLIT_SCREEN.md still marks it pending.

## How to run it again

From `wip/perf-split-mirror`, after `pnpm build`:

```bash
PERF_SEATS=2 PERF_GRAPHICS=high PERF_MIRROR=1 PERF_BOTS=0 PERF_SECONDS=20 PERF_WARM=10 PERF_SIZE=1280x720 node tools/perf/client-perf.mjs saltmarsh_harbor
```

Add `PERF_QUERY=perfoff=watermirror` for the run without the mirror, and `PERF_AT='-30,-4,0,-0.15;10,-4,0,-0.15' PERF_SHOTS=<folder>` for the pictures (seat 1 turned away: `-30,-4,3.1416,-0.15` first).
