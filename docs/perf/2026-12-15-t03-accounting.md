# T03: each view's own draws and triangles (2026-12-15)

GPT audit T03 (docs/audits/gpt/PERFORMANCE-CALIBRATION.md at 189b3adc9): the split benchmark's per-camera triangles
were `scene.getActiveIndices()` read at each camera's end. Babylon keeps that count for the whole frame, so the second
view's figure held the first view's triangles and the shadow map's. The split baseline's per-camera triangle columns
(Maple 0.9 + 1.5 M, Jasper 1.3 + 2.4 M) must not be summed per seat (caveat added there). The frame draw counts stay
valid.

## The fix: one owner for each draw and index

`tools/perf/cameraAccount.mjs`, printed by `client-perf.mjs` as the `accounting:` line (docs/PERF_TOOLS.md, "Split
screen: each view's own draws and triangles"):

- **shared targets**: target passes before any camera;
- each view's **own targets**: target passes inside its turn (the shadow map, drawn in the first view's turn);
- each view's **post** quads (at most one per enabled post-process; they draw no indices);
- each view's **main** pass: the rest of its turn's draws, and its index delta less its targets';
- **unassigned**: frame draws nobody owns, by where they fall (before the cameras, between, after).

`legacy` is still printed (the old cumulative reading). `PERF_CAMERA_ORDER=reverse` draws the views the other way.

Unit test (`packages/client/test/cameraAccount.test.ts`, a fake scene driving Babylon's observables in its order):
the old reading gives 12 / 16 M and 12 / 12 M for two views of 12 and 4 (and 12 and 0) in either order; the
accountant gives 12 / 4 and 12 / 0 in both orders, with a shadow map, a shared target and a post quad, and 0
unassigned. A draw outside every pass is counted unassigned.

## In the game

Maple Court, two seats 4 m apart, 63 combatants (2 humans + 61 bots, the host's roster), Medium, 480 × 270, governor
off, SwiftShader (counts carry over, times don't). Live bots: the two runs see different scenes, so compare each
run's two views, not the runs.

| Order | View | Main draws | Main tris | Own targets (draws / tris) | Legacy tris |
|---|---|---|---|---|---|
| camera first | camera | 246.3 | 0.8 M | 97.6 / 0.3 M (shadow map) | 1.0 M |
| | camera2 | 245.7 | 0.7 M | 1 / 0 | **1.8 M** |
| camera2 first | camera2 | 168.7 | 0.5 M | 83.1 / 0.2 M (shadow map) | 0.8 M |
| | camera | 187.1 | 0.6 M | 1 / 0 | **1.4 M** |

- The legacy figure follows the order: whichever view draws second reads 1.4–1.8 M, more than twice its own main
  pass (0.6–0.7 M). Main triangles stay with the view (0.7–0.8 M and 0.5–0.6 M a view, whichever goes first).
- The shadow map moves with the first view (97.6 or 83.1 draws, 0.2–0.3 M); the second view's own target is 1 draw.
- No post-process quads at Medium.
- **Unassigned: 0.5 draws a frame, all before the first camera** (0 between, 0 after), in both orders: one draw every
  other frame. Named with `PERF_UNASSIGNED=1` on an unminified build: the cloud layer's shade picture
  (`cloudLayer.ts`, `cloud_shade`, a `ProceduralTexture` of one quad, `refreshRate` 2 below High, 1 at High), drawn by
  Babylon's procedural-texture stage (`_beforeClear`) before the cameras and outside the render-target observables.
  A shared pass of one quad: expected, not a leak. At High it would read 1 a frame.

Earlier run (same map, far: seats 123 m apart): main 184.1 + 167.3 draws, 0.5 + 0.4 M; legacy 0.8 + 1.3 M; unassigned
0.5.

## What this means for earlier numbers

Per-view triangle figures in the split baseline and in reports that quote them (the second view's "1.5 M", "2.4 M")
are frame running totals. Draw counts per frame, and the draw split per camera's turn, are unaffected.
