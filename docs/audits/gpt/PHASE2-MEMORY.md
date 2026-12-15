# M01 · What stays in memory during a match and after leaving

**Phase 2 · 15 December 2026 · [Status](STATUS.md) · [Original finding](AUDIT.md#finding-m01) · [First experiments](BENCHMARKS.md)**

**P1 investigation · Keep the active footprint and return behavior separate.** A two-seat, 63-player Jasper page reached **1,967.5 MiB** at the warm check and fell to **933.8 MiB** before any requested collection. A later census tied 412.08 MiB to distinct buffers. The sample reaches the scale of the owner’s numbers without identifying the cause of the reported freeze. In the independent Maple experiment, the first and latest setup screens stayed reachable. Ten completed matches left ten additional internal textures with no scene texture wrapper. The settled script heap grew by 18.79 MiB from visits 2 to 10, without a surviving sampled match root. The cause of that heap growth remains open.

- For the next owner recording, align readouts, lifecycle events and collection intervals with the particular long frame.
- For client cleanup, investigate the growing texture list independently of the two bounded setup screens. Preserve the accessibility preference and the pause setup. Avoid wholesale cache disposal.
- See [ten returns, setup controls and texture ownership](PHASE2-RETURNS.md) for the second half of M01.

## Scope and controls

The [owner’s M1 Pro baseline](https://github.com/Dsoto1/splitters/blob/70028dc056ea687022d6e18774a80395781d75dc/docs/perf/2026-12-15-real-hardware.md) describes 1.8–2.06 GB in St. Jasper’s split recording and a 1,452.6 ms frame. The recordings used an earlier build, resolution, player counts and GPU. A decrease between per-second samples cannot time a collection against the long frame. The original trace was unavailable. Here the questions are which classes account for large numbers, what changes with population or map, and which objects outlive their owner.

These experiments used the production bundle from [066948e49c](https://github.com/Dsoto1/splitters/tree/066948e49c04dbc02879c09ba0fcf03947039b7f), frozen dependencies, Babylon 9.32.0, Playwright 1.56.1 and headless Chromium 156.0.8078.79 on Debian Linux, Xeon Platinum 8573C, two CPUs of quota and 8 GiB memory limit. WebGL2 via SwiftShader. The browsers could run concurrently. JavaScript, loading, simulation, scene traversal and resource creation ran. A page-only diagnostic suppressed GL draw calls during memory sampling. No load-time, resident process memory, frame-time or physical GPU inference follows.

## M01a · Active match

Each run starts a fresh browser and page. Use the production client on a loopback Vite preview. Set Medium, Sharp, uncapped, 480 × 270 at DPR 1, offline `core.tdm`, `god=1` and `govern=0`. Pass the map ID, total requested population as `bots`, and `seats=2` only for split. Confirm the simulation’s actual count, each assigned slot, playing phase and inventory. Refresh local health, invulnerability and idle state through the diagnostic worker hook. No synthetic duplicate camera. The page-thread control appends `sim=main`. The separate visibility samples start after the worker runs’ memory checkpoints.

### Interpreting the counters

- [`memorySample` and `textureBytes`](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/memoryReadout.ts#L67-L120) report `performance.memory.usedJSHeapSize` and the engine’s texture estimate. The table uses MiB, dividing bytes by 1,048,576 as the game does. Precise memory reporting was enabled. The texture estimate assumes bytes per texel, layers and a mip multiplier. It can include render targets and does not measure driver allocation.
- Pair that sample with the page target’s [CDP `Runtime.getHeapUsage`](https://chromedevtools.github.io/devtools-protocol/tot/Runtime/#method-getHeapUsage) fields `usedSize` and `backingStorageSize`. These are sequential, live reads. Workers run separately. Avoid adding the page readout, backing stores, texture estimate or process totals to each other.
- Poll for prewarm, zero pending scene items and fewer than 30 pending inputs in each seat. Wait 3.5 s after the checkpoint, read again, request two collections through CDP, then read the page and scene again. Additional allocations can occur across these calls. A collection here tests reachability. The process has no fixed steady-state guarantee.
- After this read, walk all distinct registered scene geometries. Group index and vertex data by underlying buffer identity, charge the entire backing store once, then inspect texture caches for additional distinct buffers (`_buffer`, `_bufferView` and the associated texture’s `_buffer`). Record plain array lengths separately. Count tracks and keys by animation identity. Finally, inspect geometry outside the registered scenes via immediately resolved promises in the model library’s containers, merged and whole maps and the character library’s file map. Count only additional buffers using the same identity set. These censuses overlap each other, exclude some container-owned data and sample a moving page. A shared allocation is counted at its first match.

### A large drop inside one active worker match

The following rows reanalyze the four consecutive St. Jasper’s windows R5–R8 in the [phase 1 ledger](BENCHMARKS.md). Same browser page, two seats, 32 requested participants, simulation worker, prewarm complete, 31 warmed characters. R6 and R7 passed the two-poll input check. R5 and R8 fell short. Repositioning, combat and resource loading can change the scene. The rows are time-ordered observations, so they cannot isolate the effect of camera position.

| Window | Page time (s) | Page readout before → after (MiB) | Estimated texture MiB at end | Animation groups at end | Main thread major collections | Longest major event (ms) |
|---|---:|---:|---:|---:|---:|---:|
| R5 near | 160.7–167.3 | 1,434.3 → 1,435.0 | 622.3 | 1,549 | 0 | — |
| R6 separated | 174.6–181.2 | 1,448.2 → 820.3 | 622.4 | 1,771 | 1 | 313.63 |
| R7 covered | 187.8–196.4 | 833.5 → 844.9 | 622.4 | 1,912 | 1 | 115.23 |
| R8 outside | 225.0–231.0 | 879.4 → 882.5 | 622.4 | 2,409 | 0 | — |

The **627.9 MiB** R6 decrease happened while scene ownership continued. The [CDP trace reader](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/tools/perf/cdpSteps.mjs#L91-L149) independently recorded major and minor collection rates of 74.66 and 8.04 MiB/s freed over 6.68 seconds. Those numbers use event-specific before/after heap counters. Time boundaries, allocations and external storage differ from the page readout. Treat the 313.63 ms as a trace event duration on this host. The event cannot be assigned to a particular delayed presentation or extrapolated to the M1.

This supports a substantial transient component in at least one local run. It also shows why neither animation-group count nor the texture estimate alone explains the peak. A sample in the same match after collection still held hundreds of MiB. An allocation profile and retaining paths at that point would distinguish active resources from temporary work.

### Diagnostic exclusions

Two further default-worker attempts ran alongside the repeated menu experiment. Both reached two seats and 32 combatants. With 128 KiB allocation sampling enabled, the first did not reach a usable prewarm checkpoint. The lighter second run still had 102 pending scene items and 120 pending inputs on both seats at 495 seconds. Both attempts were stopped, and neither contributes a settled value. The CPU quota and the instrumentation limit this experiment. The second failure means sampling alone cannot explain the first.


The first fresh 63-player run reached intermission before completing prewarm. We excluded it. For the repeat, the browser’s existing worker automation hook called [`Match.setRules({ scoreLimit: 0 })`](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/shared/src/sim/match.ts#L2134-L2145) in that local match to keep the playing phase active. All other setup choices stayed the same. A timeout guard also allows reporting a labeled non-settled observation if waiting for fewer than 30 pending inputs takes more than 30 s after the first prewarmed, zero-pending-items check. Do not time gameplay or compare FPS under these conditions.

### Fresh-page measurements

Read each row within its own run. In the default worker mode the page measurements exclude the separate local match isolate. In the [supported main-thread mode](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/localTransport.ts#L38-L50), the same page also runs the match and its physics and navigation. Neither is a direct proxy for a physical device’s memory use. The number in each mode label is the measured match population. Each run used two seats. The higher-population test disabled the score limit in its disposable match, as detailed above. Each time is the page’s own sample time, in seconds. Memory columns are MiB.

| Mode | Checkpoint | Time | Game readout | CDP used | CDP backing | Estimated textures | Engine texture entries | Inputs | Pending items |
|---|---|---:|---:|---:|---:|---:|---:|---|---:|
| Worker 32 | Playing | 83.9 | 1,327.2 | 870.1 | 457.14 | 461.7 | 402 | 120 + 120 | 108 |
| Worker 32 | Warm | 126.3 | 1,575.6 | 993.21 | 582.37 | 615 | 559 | 6 + 17 | 0 |
| Worker 32 | Before collection | 130.1 | 1,601.8 | 1014.04 | 587.74 | 615 | 560 | 11 + 12 | 0 |
| Worker 32 | After two collections | 136.7 | 792.3 | 403.24 | 389.07 | 615 | 562 | 15 + 52 | 0 |
| Worker 63 | Playing | 99.7 | 1,304.4 | 854.13 | 450.29 | 431.4 | 406 | 120 + 120 | 152 |
| Worker 63 | Warm | 186.4 | 1,967.5 | 1202.74 | 764.73 | 718.7 | 728 | 11 + 11 | 0 |
| Worker 63 | Before collection | 192.3 | 933.8 | 457.26 | 476.58 | 718.7 | 730 | 57 + 56 | 0 |
| Worker 63 | After two collections | 202.6 | 941.3 | 464.08 | 477.19 | 718.7 | 737 | 102 + 120 | 0 |
| Main 32 | Playing | 184.6 | 1,549.6 | 955.74 | 593.89 | 581.5 | 549 | 24 + 39 | 45 |
| Main 32 | Warm | 227.6 | 958.3 | 536.58 | 421.71 | 625.5 | 563 | 26 + 44 | 0 |
| Main 32 | Before collection | 231.5 | 947.5 | 525.83 | 421.71 | 625.5 | 563 | 20 + 35 | 0 |
| Main 32 | After two collections | 240.3 | 786.2 | 396.99 | 389.17 | 625.5 | 564 | 26 + 45 | 1 |

**What happened at 63 participants.** At the warm check the worker reported 63 combatants, score limit zero and playing phase at tick 9,939. This run passed the first input gate with 11 pending per seat at the following check. The game’s readout fell by **1,033.7 MiB** before the two requested collections. The change spans the normal running game and enabling the heap inspector. There is no timestamped GC trace for this interval. The subsequent readout rose 7.5 MiB across the collection requests. The scene was still changing and the second seat reached 120 pending inputs. The texture estimate stayed at 718.7 MiB across all three checkpoints. Do not attribute a 1 GiB reduction to the requested collections.

**What fell at 32 participants.** Across the two requested collections the 32-player readout fell by **809.5 MiB**. The CDP components fell by about 610.8 MiB in used heap and 198.7 MiB in backing storage. The engine texture estimate stayed at 615.0 MiB. Animation groups rose from 1,466 to 1,540 and scene meshes rose from 3,018 to 3,034. A high value before collection cannot be interpreted as an equal amount of permanently retained data. This is a live before/after comparison. The 6.6 s between readings includes instrumentation, frames and ongoing game work, so it cannot time the collector.

The input and pending-item checks follow the memory calls, so they can differ from the readiness poll. In particular, the main-thread control passed the first poll but had **26 and 44** pending inputs at the separate warm check and one new pending item after collection. It is useful for ownership analysis only. Both seats were active. The main-thread test page crashed during an optional WebAssembly object query after the stored census. No WebAssembly subtotal, whole-page object query or graphics query from that page is used.

### Which memory can be tied to actual objects?

The game readout tracks the sum of the two displayed CDP components closely on these runs. For example, 396.99 + 389.17 MiB agrees with the 786.2 MiB main-thread sample to rounding. Treat the readout as an overlapping total for this Chromium build. The split matters when an apparent heap change could instead come from large backing stores.

| Store or count after collection | Worker 32 | Worker 63 | Main 32 |
|---|---:|---:|---:|
| Registered geometries | 3,086 | 3,397 | 3,050 |
| Distinct geometry stores | 13,055 | 13,446 | 13,132 |
| Geometry subtotal (MiB) | 257.01 | 337.47 | 261.23 |
| ↳ A mesh has a skeleton | 75.25 | 145.88 | 73.05 |
| ↳ static prefix | 60.51 | 66.19 | 64.2 |
| ↳ map prefix | 50.83 | 50.83 | 50.83 |
| ↳ node + digits | 36.59 | 39.75 | 38.47 |
| ↳ envshadow prefix | 14.02 | 14.02 | 14.02 |
| Additional texture buffers (MiB) | 72.37 | 73.02 | 70.8 |
| Additional model and character buffers (MiB) | 1.59 | 1.59 | 1.59 |
| All identifiable stores (MiB) | 330.97 | 412.08 | 333.61 |
| Elements in plain arrays, excluded from byte totals | 1,324,947 | 1,553,413 | 1,284,055 |
| Match animation groups | 1,503 | 3,903 | 1,230 |
| Track bindings | 59,169 | 153,969 | 48,690 |
| Distinct animation objects | 2,533 | 3,941 | 2,387 |
| Key references across bindings | 660,044 | 1,701,386 | 529,528 |
| Keys counted once per animation object | 29,799 | 48,653 | 27,501 |

**Where the worker runs differ.** The 63-player post-collection page readout was 149.0 MiB higher, split across about 60.84 MiB of CDP used heap and 88.12 MiB of backing storage. The later geometry census grew by 80.46 MiB. The greatest increase among the identified buffer groups was **70.63 MiB** in stores first seen on geometries used by skeletal meshes, from 33 to 64 stores. The map prefix and environment shadow buckets were unchanged. This makes buffer sharing and per-character geometry an appropriate next measurement. It does not demonstrate that the files or buffers are redundant.

The engine’s separate estimate rose by 103.7 MiB. Nearly all that difference appears in URL-source entries (294 → 376 entries, 479.40 → 582.73 MiB estimated). `InternalTextureSource.Url` includes inline model textures. It does not identify remote downloads or prove duplicates. The four raw texture arrays stayed at 57.67 MiB estimated and each page reported seven targets. The runs had different rosters, load histories, match clocks and input queues. These are descriptive differences across two pages, with no per-player scaling or savings claim.

Geometry subrows show selected contributors, with names grouped before the first underscore and digits normalized. Mesh names give hints about use. They do not establish exclusive ownership, lifetimes or byte savings. A single file store can serve several geometries. The object walk follows the collection sample. For example the 63-player readout counted 3,431 registered geometries and 3,792 engine-wide animation groups. The later walk saw 3,397 registered geometries and 3,903 groups in the match alone. The samples are sequential and do not form an atomic snapshot. The additional container count includes only previously unseen stores. It says nothing about the total cost of the libraries.

On the main-thread control, four raw texture arrays exposed 43.25 MiB, 243 other raw textures exposed 21.42 MiB and 16 URL-source buffers exposed another 6.12 MiB. The four arrays alone contributed 57.67 MiB to the game’s **separate** texture estimate, including mips. [`arrayTexture` and `mergeLevel`](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/levelMerge.ts#L243-L280) copy pixels into one byte array per group. The 512-pixel color and normal arrays each had 21 layers. Each projects to 28 MiB with mips. The sun shadow texture and its depth attachment accounted for another estimated 32 and 16 MiB.

On the main-thread page the active match’s 48,690 bindings referenced only 2,387 distinct animation objects on that page. [`CharacterLibrary.retarget` and `hipAnim`](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/content/characters.ts#L595-L630) reuse animation objects across targets and cache adjusted pelvis tracks. Counting all key references as independent allocations would exaggerate duplication. The census does not measure the JS cost of groups, target wrappers, runtime animation state or compiled code.

### Recommendation and acceptance

**M01a · P1 observability · Moderate effort.** Confidence is high for measured backing stores and low for the cause of the original hardware stall. Lane B’s next checkpoint can separate memory by class with a sampled buffer census and prewarm, first-control, stabilized, exit and post-drain markers. Record the selected map, player count, seats, real render size and simulation mode. Include exact event timestamps and per-isolate attribution in one owner-side tracing run. Keep forced GC and deep identity walks out of the frame loop.

Use the same map, route, seat order and population for cold and warm runs. Compare independent graphics and population controls. Require two consecutive settled input checks, no unmatched loading stage and comparable asset ownership before attributing a difference. Pair the M1 event with trace intervals before assigning its cause. To test memory reductions, change one ownership path at a time and verify context restoration, correct LOD changes, shadows, shared character reuse, re-entry and late asset completion. CPU copies may be required for rendering features or device recovery. None of these counts is a reclaimable-byte forecast.
