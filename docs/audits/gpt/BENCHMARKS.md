# Benchmark ledger and reproduction notes

**15 December 2026 · [Engineering report](AUDIT.md) · [Status](STATUS.md)**

All new observations refer to [066948e49c04dbc02879c09ba0fcf03947039b7f](https://github.com/Dsoto1/splitters/tree/066948e49c04dbc02879c09ba0fcf03947039b7f) unless explicitly marked WIP. Documentation commits do not change the runtime. Interpret the original deployment and historical agent recordings separately. The environment and measurement limits are in section 10 of the report. No private captures, application code or instrumentation patches are checked into this branch.

## Repository tools

These commands describe the runs from the package root. Use a separate checkout for [47a6ac0868ab33afb8c1eedfde6c5f8d79ef6ac7](https://github.com/Dsoto1/splitters/tree/47a6ac0868ab33afb8c1eedfde6c5f8d79ef6ac7). Focused tests used Bash expansion and one Vitest worker. Initial main and WIP selections and the codec run used clean source snapshots with frozen dependencies. Game browser runs used the full main checkout and assets. The WIP test selection was the only WIP execution.

```bash
pnpm install --frozen-lockfile
NODE_OPTIONS="--max-old-space-size=5500 --max-semi-space-size=96" pnpm build
pnpm exec vitest run --maxWorkers=1 packages/client/test/{perfSplit,animBlend,animLod,poseCheck,snapshotMerge,snapshotBinaryLocal,frameGovernor,prediction,viewSeats}.test.ts
pnpm exec vitest run --maxWorkers=1 packages/client/test/{charWarmup,peerZip,mapChecksWorker,reconcileOnce}.test.ts packages/shared/test/{scenario,snapshotBinary,rateLimit}.test.ts
pnpm exec vitest run --maxWorkers=1 packages/shared/test/scenario.test.ts
DRIVE_TRACE=/tmp/tt-drive-results pnpm exec vitest run --maxWorkers=1 packages/shared/test/{clumpPerf,drivePerf}.test.ts
pnpm bench 32 10 maps/maple_court.json --mode=core.tdm --warmup=4 --viewers=2 --spikes=16.67
pnpm bench 96 15 maps/st_johns.json maps/frost_basin.json --mode=core.tdm --warmup=5 --viewers=2 --variants=spread,clump --spikes=16.67
pnpm --filter @tiletrigger/server snapshot-bench st_johns 96 12
```

For WIP alone, with its own frozen install, the command was as follows.

```bash
pnpm exec vitest run --maxWorkers=1 packages/client/test/{bodyCull,perfRecorderFixes,perfSplit,meshSelection,snapshotMerge}.test.ts
```

### Wall time in the headless benchmark

The report contains all percentiles. These are mean milliseconds per tick from the tool and counts over each window. Nav is inside bots. “Projectiles” is the broader span described in S03. Watchers correspond to two of the bots, without additional human seats.

| Case | Bots (nav) | Players | Mounts and ambient | Projectiles | Scenario | Snapshot | Path queries / failures | Sight rays per tick | Eliminations |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Maple spread 32 | 2.10 (0.05) | 1.71 | 0.00 | 0.10 | 0.12 | 0.24 | 231 / 0 | 4 | 0 |
| Jasper spread 96 | 2.68 (0.04) | 1.61 | 2.08 | 0.11 | 0.09 | 0.48 | 209 / 0 | 1 | 1 |
| Jasper clump 96 | 4.47 (0.11) | 2.41 | 1.99 | 0.34 | 0.12 | 0.56 | 1,492 / 0 | 52 | 93 |
| Frost spread 96 | 2.39 (0.06) | 1.46 | 0.69 | 0.31 | 0.07 | 0.40 | 374 / 3 | 3 | 2 |
| Frost clump 96 | 2.64 (0.07) | 1.82 | 0.46 | 0.40 | 0.09 | 0.40 | 917 / 3 | 36 | 52 |

## Game browser instrumentation

For an ordinary full-render baseline, start with the repository's unchanged seat tool. This command illustrates the nearest stock invocation for R0. It does not add the audit counters. Keep the tool's long settle default on a normal machine. Check the actual seat slots, settings and parked-camera state in every run.

```bash
CHROMIUM=/usr/bin/chromium PERF_SIZE=480x270 PERF_SEATS=2 PERF_BOTS=16 PERF_GRAPHICS=medium PERF_GOVERN=0 PERF_PLACE=near PERF_SETTLE_MAX=20 PERF_WARM=6 PERF_SECONDS=9 node tools/perf/client-perf.mjs maple_court
```

The audit used disposable copies of `tools/perf/client-perf.mjs::measureSeats` with these differences.

- R0 kept WebGL rendering. R1 onward replaced the context draw methods for arrays, elements, range and instanced draws with no-ops before navigation. Frame, camera, renderer, target and skeleton observers ran in the production app. This is a census. No FPS or driver utilization claim follows. Browser rendering windows are live, with uncontrolled combat phases and no guarantee of identical yaw at sample start.
- R0 and R1 injected the worker timestamp while serving its module locally. Later runs installed it in the simulation worker when attached. Only messages observed with finite timestamps count. A page listener recorded arrival before the usual consumer. Repeated rows in the same page reuse that listener and startup history. Values sampled at readiness and later in play are distinct from the application's logged warning.
- Hold both seats invulnerable, keep them active and reposition periodically. Rotate in opposite directions. Hold the governor at zero except R4, held at one. R1 used a 12 s settle ceiling, up to 30 s for prewarm, 3 s warm and 7 s measurement. R2–9 used 10 s settle, up to 13 s for prewarm, 2 s warm and 6 s measurement. A busy renderer can exceed these requested durations. Unsettled runs retain their counts and lose steady-state eligibility.
- R2–4 were successive windows in one Maple match. R5–8 were successive windows in one Jasper match. R7 used a ray beneath a lamp and room geometry. R8 used an uncovered ground ray. Final eyes confirm both interiors and exteriors. These are point samples. R9 was a fresh Low Maple run. Closing the page prevented its last pending read. On fresh pages after the initial series, R10 repeated the timed-out Medium run with `perfoff=splitreach`, and R11 repeated Low with default reach. Both used a 22 s settle ceiling, up to 13 s for prewarm, 2 s warm and 6 s measurement. The run ceilings were 410 and 360 s respectively. The underlying tool's ordinary active-index read is cumulative. Compare against deltas and inspect the per-camera rendering interval.
- Count scene renders separately from complete start-to-start intervals. Hook the engine draw counter, mesh rendering, target render entry, native skeleton matrix computation and matrix texture update. Record camera starts and ends plus scene frame ID. Compare palette arrays only against the previous update for the same object and frame. Mesh-name grouping is approximate. Shared calls outside the two camera boundaries and partial interval boundaries explain small residuals. Instrumentation itself adds work.
- During the first 139 observed scene renders, after rendering, count eligible enabled bodies with enabled character roots, excluding hidden-self and culled bodies. Record the current bind-arm predicate, pending data, clock, evaluation signal, loading veil and phase. This hook is independent of the game's watcher. It cannot establish a final pixel or continuous visibility.

The full-render run ceiling was 170 s per case. The initial structural multi-window ceiling was 245 s per configuration. Timeouts, absent counters and readiness failures are part of the result. The initial Low and switch attempts overlapped other tests. Never infer a timing gain by comparing these rows.

### Camera and startup checks

A dash indicates unavailable data. R0 is the only fully rendered row. The remaining rows count work with GL draws suppressed. All statistics from a shared match before the sample are cumulative. Timing below describes test readiness, never player performance. The last two columns give final eye positions in metres, rounded to a tenth. R0 and R1 did not log eye vectors.

| Run | Case | Playing s | Settle s | Under-30 checks | Prewarmed before | Pending at end | Eye 1 | Eye 2 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| R0 | Maple Med near GL | 65.67 | 38 | 0 | No | 0 + 45 | — | — |
| R1 | Maple Med solo | 76.74 | 14 | 1 | Yes | 10 | — | — |
| R2 | Maple Med near | 45.97 | 3 | 2 | Yes | 9 + 15 | 50.0, 1.6, 120.0 | 54.0, 1.6, 120.0 |
| R3 | Maple Med far | 45.97 | 3 | 2 | Yes | 3 + 9 | 50.0, 1.6, 120.0 | 7.0, 1.6, -1.0 |
| R4 | Maple Med near g1 | 45.97 | 3 | 2 | Yes | 0 + 8 | 50.0, 1.6, 120.0 | 54.0, 1.6, 120.0 |
| R5 | Jasper Med near | 91.20 | 12 | 0 | Yes | 21 + 21 | -175.0, 0.5, 21.4 | -171.0, 0.2, 21.4 |
| R6 | Jasper Med far | 91.20 | 3 | 2 | Yes | 15 + 15 | -175.0, 0.5, 21.4 | 189.3, -5.5, -71.3 |
| R7 | Jasper Med inside | 91.20 | 3 | 2 | Yes | 45 + 45 | 107.6, 4.1, -59.2 room roof | 111.5, 3.7, -59.1 room roof |
| R8 | Jasper Med outside | 91.20 | 12 | 1 | Yes | 0 + 15 | -32.1, 1.7, -32.3 | -28.1, 1.0, -32.3 |
| R9 | Maple Low near | 79.98 | 16 | 0 | No | — | 20.0, 1.6, 128.0 | 24.0, 1.6, 128.0 |
| R10 | Maple Med near reach off | 57.69 | 3 | 2 | Yes | 0 + 12 | 80.0, 1.6, 118.0 | 84.0, 1.9, 118.0 |
| R11 | Maple Low near | 42.23 | 3 | 2 | Yes | 3 + 13 | 80.0, 1.6, 118.0 | 84.0, 1.6, 118.0 |

### Draw family and pass census

I intercepted Babylon's draw counter increments, labeled mesh work while its rendering function ran, and tracked named render targets through their render entry. The following are full-window counts divided by scene renders. Values sum across seats. Main is everything outside a recognized target. When the initial shadow target was unavailable the prototype hook was unavailable too. A zero for classified shadow does not certify the absence of all other target work. Family names group by the first mesh-name component. SKIN denotes any skinned mesh. The main columns below sum to main before rounding. “Other” includes remaining prefixes and draws with no recognized mesh. Shadow SKIN is nested in Sun. All includes residual calls outside the camera boundaries.

| Run | All | Main | Sun | Tile mask | Shadow SKIN | Main SKIN | env | static | foliage | path | map | sc | pickupBatch | gv effects | Other main |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| R0 | 854.0 | 803.2 | 48.8 | 2.0 | 0.0 | 28.0 | 30.5 | 73.0 | 0.0 | 0.0 | 11.0 | 32.5 | 31.0 | 516.5 | 80.8 |
| R1 | 270.7 | 194.9 | 74.8 | 1.0 | 14.6 | 23.1 | 37.8 | 24.0 | 0.0 | 0.0 | 4.9 | 11.6 | 11.4 | 33.2 | 49.0 |
| R2 | 379.8 | 309.9 | 67.8 | 2.0 | 11.7 | 34.0 | 70.5 | 53.7 | 0.0 | 0.0 | 9.9 | 25.0 | 27.7 | 13.9 | 75.2 |
| R3 | 436.7 | 337.7 | 97.0 | 2.0 | 16.4 | 37.4 | 62.4 | 54.4 | 0.0 | 0.0 | 9.9 | 24.6 | 25.7 | 30.7 | 92.6 |
| R4 | 395.5 | 328.3 | 65.1 | 2.0 | 12.1 | 40.8 | 69.1 | 57.3 | 0.0 | 0.0 | 9.9 | 25.0 | 28.0 | 14.6 | 83.7 |
| R5 | 575.0 | 534.5 | 38.5 | 2.0 | 2.4 | 35.6 | 99.7 | 86.5 | 52.6 | 38.2 | 34.1 | 11.1 | 26.4 | 58.8 | 91.4 |
| R6 | 550.9 | 502.7 | 46.3 | 2.0 | 1.5 | 55.7 | 112.7 | 73.2 | 64.7 | 34.5 | 31.3 | 10.6 | 27.3 | 20.5 | 72.2 |
| R7 | 547.6 | 478.7 | 66.9 | 2.0 | 2.8 | 42.2 | 116.6 | 71.7 | 57.6 | 34.2 | 29.2 | 11.8 | 24.8 | 21.4 | 69.1 |
| R8 | 601.8 | 519.5 | 80.2 | 2.0 | 9.4 | 60.7 | 109.0 | 95.7 | 50.8 | 44.2 | 36.6 | 13.2 | 26.4 | 8.2 | 74.7 |
| R9 | 420.3 | 420.3 | 0.0 | 0.0 | 0.0 | 30.4 | 77.4 | 66.0 | 0.0 | 0.0 | 10.7 | 26.4 | 26.1 | 54.1 | 129.3 |
| R10 | 437.9 | 367.0 | 69.0 | 2.0 | 12.7 | 34.4 | 80.2 | 60.2 | 0.0 | 0.0 | 10.1 | 27.3 | 29.9 | 30.6 | 94.4 |
| R11 | 308.7 | 308.7 | 0.0 | 0.0 | 0.0 | 34.0 | 61.0 | 54.7 | 0.0 | 0.0 | 10.0 | 25.2 | 27.4 | 14.7 | 81.7 |

### Palette and camera counters

These are window totals, except for per-camera average target draws and the two average camera-two index estimates. A skeleton-frame is one distinct skeleton object and scene frame with a native matrix computation. An update is a matching 1,056-float matrix texture update, the 65-bone layout plus a sentinel. Each update after the first on a texture that frame is compared element by element to the immediately preceding values on the same texture. Identical and changed partition those repeats. The hook used the first appropriate prototype available. Other skeleton sizes or paths may be missed. No driver transfer measurement is implied.

| Run | Renders | Computes | Skeleton-frames | Updates | Texture-frames | Same | Changed | Target draws per camera | Camera 2 raw / corrected index estimate |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| R0 | 4 | 119 | 80 | 149 | 87 | 61 | 1 | 49.8 + 1.0 | 1,983,106 / 885,481 |
| R1 | 67 | 319 | 316 | 1245 | 1005 | 105 | 135 | 75.8 | — |
| R2 | 46 | 870 | 504 | 1792 | 828 | 816 | 148 | 68.8 + 1.0 | 1,346,688 / 561,295 |
| R3 | 49 | 932 | 540 | 1852 | 853 | 774 | 225 | 98.0 + 1.0 | 1,316,363 / 496,166 |
| R4 | 63 | 814 | 501 | 2484 | 1114 | 947 | 423 | 66.1 + 1.0 | 1,348,552 / 541,532 |
| R5 | 34 | 360 | 244 | 1102 | 529 | 522 | 51 | 39.5 + 1.0 | 2,007,382 / 874,671 |
| R6 | 23 | 345 | 232 | 1127 | 511 | 569 | 47 | 47.3 + 1.0 | 2,008,291 / 969,905 |
| R7 | 24 | 243 | 173 | 595 | 298 | 297 | 0 | 67.9 + 1.0 | 2,281,225 / 924,887 |
| R8 | 32 | 479 | 307 | 1461 | 619 | 686 | 156 | 81.2 + 1.0 | 2,721,259 / 1,157,214 |
| R9 | 31 | 505 | 286 | 795 | 383 | 411 | 1 | 1.0 + 1.0 | 989,606 / 449,714 |
| R10 | 40 | 624 | 372 | 1620 | 713 | 744 | 163 | 70.0 + 1.0 | 1,353,060 / 580,420 |
| R11 | 131 | 1689 | 1106 | 5357 | 2358 | 1258 | 1741 | 1.0 + 1.0 | 913,289 / 420,408 |

### Snapshot and allocation observations

Age measures the elapsed time from immediately before the worker post to the page's message listener. Consecutive gaps of at most 10 ms at receipt define a group. For each cumulative page observation the table shows the group with the highest message count. The age maximum need not fall in that group. Rows in the same page share startup history and must not be summed. CPU heap and estimated texture footprint are the game's end-of-window readings, before forced collection. They are neither peak usage nor driver residency. GC figures come from CDP, in milliseconds per second within its own trace window. Dash means no corresponding trace metric.

| Run | Stamped | Max age ms | Max send gap ms | Group count | Send span ms | Receive span ms | Merged / most / late | Heap MiB | Est. textures MiB | Targets | Minor / major GC ms/s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| R0 | 4241 | 40882 | 165 | 138 | 4529.2 | 51.5 | 52 / 29 / 0 | 553.7 | 279.2 | 7 | 27.22 / — |
| R1 | 2945 | 16733 | 504 | 125 | 4131.1 | 24.3 | 2709 / 32 / 9 | 686.5 | 343.6 | 7 | 10.14 / — |
| R2 | 1689 | 7067 | 161 | 33 | 1062.9 | 38.4 | 56 / 29 / 0 | 608.6 | 387.1 | 7 | 20.62 / — |
| R3 | 2085 | 7067 | 161 | 33 | 1062.9 | 38.4 | 56 / 29 / 0 | 625.2 | 371.2 | 7 | 11.48 / — |
| R4 | 2449 | 7067 | 170 | 33 | 1062.9 | 38.4 | 56 / 29 / 0 | 663.2 | 365.9 | 7 | 16.37 / — |
| R5 | 4379 | 19352 | 300 | 121 | 3996.7 | 28.3 | 304 / 31 / 2 | 1435 | 622.3 | 7 | 29.27 / — |
| R6 | 4743 | 19352 | 300 | 121 | 3996.7 | 28.3 | 304 / 31 / 2 | 820.3 | 622.4 | 7 | 36.28 / 46.97 |
| R7 | 5110 | 19352 | 300 | 121 | 3996.7 | 28.3 | 304 / 31 / 2 | 844.9 | 622.4 | 7 | 7.67 / 16.69 |
| R8 | 6023 | 19352 | 300 | 121 | 3996.7 | 28.3 | 304 / 31 / 2 | 882.5 | 622.4 | 7 | 2.64 / — |
| R9 | 5945 | 27884 | 426 | 59 | 1966.2 | 35.6 | 63 / 31 / 1 | 634.2 | 268.7 | 3 | 37 / — |
| R10 | 1838 | 7214 | 203 | 50 | 1628.1 | 21.3 | 89 / 30 / 0 | 611.7 | 373.8 | 7 | 14.11 / — |
| R11 | 1364 | 4100 | 148 | 57 | 1858.7 | 62.1 | 56 / 29 / 0 | 517.4 | 303.7 | 3 | 7.03 / — |

## Test outcomes and scope

| Selection | Result | Interpretation |
|---|---|---|
| Main animation, split, prediction, local snapshots and governor | 94 passed in 9 files | Focused unit coverage only. |
| Recorder WIP, including body culling | 29 passed in 5 files | Same test names can overlap main. No WIP browser measurement. |
| Temporary Babylon NullEngine characterization | 6 passed | The assertions reproduce defects and controls. They do not certify correct behavior. |
| Main warm-up, peer transport, map-check worker, reconciliation, scenario, snapshot and rate-limit tests | 79 of 80 passed in the combined run across 7 files | The full Vault match test took 22.593 s against 20 s under competing browsers. |
| Main scenario file alone | 20 of 20 passed, unchanged timeout | All 20 scenario tests completed in 12.26 s of test time. This rerun does not establish the suite is flake-free. |

The first seven-file result and the isolated retry are both retained. The additional five-seed and vehicle checks use the existing tests on Riot Junction and Norman Shores respectively.

### Existing simulation checks

Both tests passed. The clump gate uses 96 normal bots, four watchers, TDM, five seconds of warm-up and successive four-second spread and 40 m clump windows in each Riot Junction world. It measures process CPU, unlike the separate wall-time runs in the report.

| Seed | Spread CPU ms/tick | Clump CPU ms/tick | Clump sight rays/tick | Clump eliminations |
|---|---:|---:|---:|---:|
| 41 | 10.77 | 17.37 | 66 | 11 |
| 42 | 15.70 | 9.97 | 58 | 15 |
| 43 | 7.42 | 10.35 | 59 | 15 |
| 44 | 6.48 | 11.39 | 53 | 14 |
| 45 | 8.81 | 6.12 | 54 | 15 |

The ratio of summed clump CPU to summed spread CPU was **1.122**, under the 1.35 gate. The mean of the five individual ratios was 1.219. Large individual swings and a shared host make the distinction important. This gate does not test the St. Jasper's absolute p99.

The driving fixture used Norman Shores, eight driven vehicles and the test's own in-memory placement, initialization seed 1 and driving seed 3. A 120-tick rigid warm-up preceded two passes of 600 ticks per configuration. Each row reports mean / p95 wall milliseconds for the whole step. The hull column is an internal mean within the rigid step.

| Pass | Classic | Own solver | Rapier body | Rapier hull mean |
|---|---:|---:|---:|---:|
| 1 | 6.678 / 34.847 | 2.672 / 6.321 | 6.641 / 36.700 | 4.330 |
| 2 | 3.315 / 6.006 | 2.097 / 3.312 | 5.447 / 17.224 | 3.490 |

The eight vehicles covered 1,205 / 941 / 1,192 m respectively in each pass. The solvers produce different trajectories. Do not swap physics implementations on this timing basis. The fixture is a profiling test without a pass/fail latency threshold. Browser diagnostics overlapped portions of the run. Repeat in isolation and capture suspension, contact and rigid-step work before changing policy.

## External reproductions

These were local diagnostics. The following specifications let the next engineer implement tests independently without incorporating an audit patch into the product.

### Animation

In a temporary Vitest project, load the local GLBs from `packages/client/public` as byte arrays through Babylon's normal loader, as in `packages/client/test/frozenFreshBody.test.ts`. Use a NullEngine scene with constant animation delta. Aim a free camera from (0, 1.5, −80) at (0, 1, 0). Use an atlas-enabled library and four concurrent Dale creations, each with an independent animator. Compare a new ready scene, one with a pending token, one with another asynchronous rig load, one with `scene.animate()` before adding the token and one with two identical cameras. Keep the additional load in flight through the synchronous frame loop and await at frame 60. For the token cases remove the token there.

For frames 0–86 pass frame × 20, band, frame and (slot × 37) modulo 100 to `stepAt`. Use shares 0.2, 0.02, 0.2, 0.02 in slot order. Set character root enabled from `posed`. On due steps update with band frames divided by 50 seconds, alive, stationary, zero pitch and angle, airborne in slots 0–1. Every thirteenth frame before rendering, call `PoseWatch.observe` with that root's enabled state and the arm predicate. Bracket scene rendering with wrapper and native computation counters. Check the first non-bind frame after rendering.

| Scene | Slot 0 jump | Slot 1 jump smooth | Slot 2 idle | Slot 3 idle smooth | Warnings |
|---|---|---|---|---|---:|
| Fresh pending or held load | 0 / 0 / 60 / 60 | 3 / 3 / 64 / 61 | 0 / 0 / 60 / 60 | 1 / 1 / 62 / 61 | 4 each |
| Ready, late token or ready dual camera | 0 / 0 / 0 / 0 | 3 / 3 / 3 / 0 | 0 / 0 / 0 / 0 | 1 / 1 / 1 / 0 | 0 each |

The four values are first enabled, first counted pose, first non-bind arm palette and total enabled frames with bind-like arms. In the held-load case at frame 59 the smoothed jumping body had a finite 65-bone palette, one pending item, 15 counted poses and an unstarted scene clock. The body was unarmed and the far mesh selected. The left upper-arm quaternion was approximately (0.18027, 0.68385, −0.17984, 0.68375). At 63 it was (0.09534, 0.69908, −0.28442, 0.64907) while the palette still read bind. Check the next frame as well. A separate synthetic check passed two 48-element arrays, zero and NaN respectively, and indices 0, 1 and 2 to `rigidAlike`. Both returned true. These tests intentionally asserted the observed defects.

### Recorder and local ordering

Reset the production probe, drive begins at 100, 116, 206, 222 and 60,000 ms, set render durations to 4, 83, 4, 4 and 4 ms and end at 105, 204, 211, 227 and 60,005 ms. Inspect `last` and compute the current recorder's residual. The long final gap is synthetic. Restart behavior across consumers also needs a real recording lifecycle test.

Pass an array-backed marker scheduler to `SnapshotCoalescer`. Push 32 public snapshots with ticks 0 through 62 by twos, acknowledgements 0–31 and empty player arrays. Drain the marker only at the end. In one trial include one visual and one spawn event per snapshot. The first delivered pair was ack 0 with 2 events, the last ack 31 with 32 events. The warning printed in about 1.09 ms of total runtime. With empty events, compare the public-only stream against one with an empty same-tick seat state after each public snapshot. Section 5 gives the exact outcomes. This controls ordering independently of worker scheduling.

### Simulation and authoring

- Riot Junction, TDM, normal bots, seed 42, 48/48 team capacity, no score or time limit. In a 96-bot case step 60 times, invoke the ordinary death path on the final 36 live slots, wrap brain calls, step once and distinguish live from dead. Separately use two 48-bot worlds. At the first naturally owed movement, invoke kill, immediate spawn, promote to watcher and apply a single ordinary forward input. Clear only the second instance's debt in memory immediately before that input. The movement comparison in S02 is independent of TDM respawn timing.
- In an isolated origin open the editor fixtures from E01 and E04 through the real panel with a minimal host. Forward updates to `EditHistory` and redraw on commit. Test the shared validator, serialization, storage writes, library, latest version and draft reopening separately. Use only disposable storage. Compare IndexedDB to the controlled localStorage fallback.
- In the one-room fixture, set N to 30, 31 or 32. On match start add one to the same variable N times. On that variable changing, test whether it is at least N and increment the completion variable once. Invoke match start at tick zero and inspect completion and the warning. In the wildcard fixture, fire the named button while the rule's target is null.
- The terrain trial ran under Node with exposed GC. At each checkpoint collect twice and subtract the post-load heap baseline. Use the exact map, brush and history pattern in E03. Count option tags and descendants in E04 immediately after opening the panel, independently of wall-clock timing.

## Missing comparisons

The full game was not run on physical GPUs, Safari, Firefox, WebGPU or four simultaneous seats. No post-bodycull hardware A/B, complete online session, 96-person browser qualification, device memory measurement, raw historical trace reconstruction or complete campaign pass was performed. See section 13 for the continuation protocol.

## Publication checks and runtime reproducibility

The production build and game measurements used Node 24.22.3. Local `pnpm prepush --e2e` on the documentation revision `d2a35197` passed all four package type checks, then reported an environment asset mismatch at the content step. The repo's workflow uses Node 22. On this machine with the same dependencies, Node 22.24.0 passed `node tools/content/environment.mjs --check` for all 104 files across 46 species.

To isolate C05, call the exported load, validate and build functions in `tools/content/environment.mjs` for just the species whose generator kind is conifer. Hold the output buffers in memory and compare with `packages/client/public/env`. Read the GLB JSON and BIN chunk offsets, map divergent bytes to the buffer views and accessors using their offsets and interleaved strides, and inspect each changed 32-bit word. No regeneration command or writes to the project are needed.

| GLB family | Byte differences under Node 24.22.3 | Under Node 22.24.0 |
|---|---|---|
| pine_tall summer / snow | 5 / 5 | 0 / 0 |
| spruce summer / snow / alpine | 2 / 2 / 2 | 0 / 0 / 0 |
| larch summer / autumn | 3 / 3 | 0 / 0 |
| cypress green / dry | 2 / 2 | 0 / 0 |
| mountain_pine summer / snow | 0 / 0 | 0 / 0 |

All differing little-endian words were the second component of NORMAL. Sixteen were `0x00000000` on disk and `0x80000000` in Node 24 output, ten the reverse. The output length was unchanged. The content tool also warned about older grip-fit measurements. Those were left intact.

**Final verification.** Running `pnpm content:check` separately under Node 22.24.0 with the same dependencies returned exit 0 and `content OK`, including byte-identical results for 104 environment files and 821 kit-prop files. After that result I stopped the superseded Node 24 pre-push run while it was still in kit props. The full pre-push sequence did not pass. The standalone Vite build had already passed. Under Node 22 the separate `pnpm ci:plan`, `pnpm e2e:changed` and `pnpm test:changed --maxWorkers=1` checks found no flows or unit files mapped to the documentation diff. All focused tests above were selected explicitly.

While verification ran, main advanced from `066948e49c` to `cf93faba35` in the water-moment train. Its diff touched the E2E runner and coordination or design documents. The audit branch remains pinned to the tested parent. Publication is a documentation handoff for oversight, with no readiness claim for a check branch or landing.
