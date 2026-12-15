# Split-screen measurement calibration

**15 December 2026 UTC · [main `3a2b25e9`](https://github.com/Dsoto1/splitters/tree/3a2b25e944c39a076ad95b14a5716018caf7daa1) · [Master](MASTER.md) · [Status](STATUS.md)**

**Lane B can keep the frame draw counts. Recheck per-seat triangle budgets and pose alarms before using them to accept a change.** A camera that drew nothing inherited 12 triangles. A body with zero submissions generated a bind-pose report. These extend [T03](AUDIT.md#finding-t03) and [A02](AUDIT.md#finding-a02). Both are measurement issues. This run establishes no new gameplay regression.

Two independent Chromium 156.0.8078.79 launches on WebGL2 ANGLE SwiftShader with Babylon 9.32.0 produced identical normalized logs. Each ran **36 synthetic cases, 528 measured scene frames, 1,488 draw commands and zero observed GL errors**. The fixture used isolated geometry, no game session, WIP code, hardware timing or Phase 3 measurement.

At [`43d6a48f`](https://github.com/Dsoto1/splitters/commit/43d6a48fc7054d708ec0a5efc022886d4926d456), Git blob IDs matched the tested revision for `client-perf.mjs`, `view.ts`, `characterAnimator.ts`, `poseCheck.ts` and `pnpm-lock.yaml`. The map integration changed `session.ts`, outside this fixture. The test pin remains `3a2b25e9`.

## T03 · An empty second view inherits the first view’s work

I ran the exact [camera observers](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/tools/perf/client-perf.mjs#L585-L648) and recorded each frame’s contribution before [averaging](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/tools/perf/client-perf.mjs#L669-L672). Independently I wrapped WebGL array, element, range and instanced draws, forwarded the calls and counted triangle-list vertices or indices × instances ÷ 3. I recorded camera boundaries, framebuffer binding and Babylon’s index counter on both edges. The engine draw tally matched the WebGL call count in every measured frame.

Use a 320 × 160 canvas, two half-width viewports and forward-facing cameras at (−8, 1, −4) and (8, 1, −4). A sees a unit cube. B sees two 0.8-unit planes at x = 8 ± 0.6. All geometry sits at z = 0. Warm through scene readiness and a further render. Repeat each geometry case over three measured renders. Pairs below are in **render order**.

| Case | GL calls | GL triangles | Current `tris` | Counter change ÷ 3 |
|---|---:|---:|---:|---:|
| A only | 1 | 12 | 12 | 12 |
| B only | 2 | 4 | 4 | 4 |
| A then B | 1 / 2 | 12 / 4 | 12 / 16 | 12 / 4 |
| B then A | 2 / 1 | 4 / 12 | 4 / 16 | 4 / 12 |
| Two cameras at A, either order | 1 / 1 | 12 / 12 | 12 / 24 | 12 / 12 |
| A then empty B | 1 / 0 | 12 / 0 | 12 / 12 | 12 / 0 |
| Empty B then A | 0 / 1 | 0 / 12 | 0 / 12 | 0 / 12 |

**Subtraction fixes carryover. Pass ownership needs a separate check.** The remaining controls ran in both orders.

- A 64² directional shadow map added one 12-triangle caster to whichever camera ran first. Camera deltas became 24 / 4 or 16 / 12. Masking the caster out of the main views left the shadow draw intact. In A-first order A had 12 shadow triangles and zero main triangles.
- A 64² scene target drew the three meshes before either camera. The tool charged three target draws to the first camera, outside its camera draw total. Attaching the target to A instead put the same three draws **inside** A’s four. Each frame had six calls. Adding all target counts to camera counts gives six in one case and nine in the other.
- An empty A with one pass-through post-process submitted a two-triangle quad and had zero index delta. One line gave ⅔ by the counter and zero GL triangles. The unindexed cube and two instanced cubes gave the expected 12 and 24 respectively.

**Prior evidence.** Flag the [13 December split rows](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/docs/perf/2026-12-13-split-baseline.md#L45-L70), including Maple near `0.9 + 1.5` M and Jasper near `1.3 + 2.4` M. Do not sum these as independent seats or reconstruct exact per-view geometry from rounded means. Frame draws remain useful. [Frame-level index samples](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/tools/perf/client-perf.mjs#L1076-L1081) remain estimates. [Phase 2’s paired depth queries](PHASE2-VISIBILITY.md) measured individual commands independently of this counter.

## A02 · A reported hold can include zero submitted frames

I extracted [`checkPoses`](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/view.ts#L4927-L4951), its sphere test, [first-camera restoration](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/view.ts#L7627-L7636) and [`drawnBindPose`](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/characterAnimator.ts#L2136-L2168). I used the real [watcher](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/poseCheck.ts#L91-L134) with synthetic avatar keys on the cube and one plane, prefilled three-slot matrix probes and a local report sink. The geometry establishes submission only. The matrices were injected, so no real rig or visible character defect is implied.

I sampled every 10 frames starting at frame 0, immediately before rendering, with a synthetic 25 ms step over 41 renders unless specified. The [250 ms poll and 30-frame minimum](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/poseCheck.ts#L19-L34) first allowed a bind report at 750 ms.

| Control | Result |
|---|---|
| Identity palettes, both proxies submitted 41 times | Only A reported in AB. Only B reported in BA. |
| Mask A from the camera throughout, then separately enable A only on poll frames | A reported a 30-frame hold in both cases. A submitted in 0/41 and 5/41 frames. |
| Zero matrix, NaN matrix, or moving palette plus a second rigid palette | All three produced a bind report. |
| Differing joint rotation and advancing pose count | No report. Freezing the count with the same differing rotations produced `unposed` at 1,000 ms / 40 frames. |
| Eight keys sharing one masked proxy for 40 frames, then a fresh key submitted for 41 frames | All eight report slots went to masked keys. The later rigid key got no report. |

Direct [matrix controls](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/poseCheck.ts#L182-L190) returned true for translation alone, false for a 0.6 radian rotation of one joint and null for one available slot.

## Acceptance on a combined build

1. Pin the revision and repeat the controls. Report exclusive counts for each main view, shared and per-view targets, post-processing and any unassigned calls. Record execution order separately. Require zero unexplained residual calls, stable main-view geometry after reversal and a distinct field for the legacy estimate.
2. For sampled bodies, join seat, life, scene frame, selected mesh and validated palette to the actual main-pass submission. Separate invalid matrices and startup samples from play. Require seat-two-only coverage, no reported continuous hold across missing submissions and a usable play-time report budget. Compare a positive case against a frame capture before calling it visible. A clean watcher log alone cannot verify A01.
