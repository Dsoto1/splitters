# M01 · What stays in memory during a match and after leaving

**Phase 2 · 15 December 2026 · [Status](STATUS.md) · [Original finding](AUDIT.md#finding-m01) · [First experiments](BENCHMARKS.md)**

**P1 investigation · Keep the active footprint and return behavior separate.** A live Jasper page carried over 300 MiB of identifiable buffer storage. The same match can shed hundreds of MiB as it runs. In the independent Maple experiment, the first and latest setup screens stayed reachable. Ten completed matches left ten additional internal textures with no scene texture wrapper. The settled script heap grew by 18.79 MiB from visits 2 to 10, without a surviving sampled match root. The cause of that heap growth remains open.

- For the next owner recording, align readouts, lifecycle events and collection intervals with the particular long frame.
- For client cleanup, investigate the growing texture list independently of the two bounded setup screens. Preserve the accessibility preference and the pause setup. Avoid wholesale cache disposal.
- See [ten returns, setup controls and texture ownership](PHASE2-RETURNS.md) for the second half of M01.

## Scope and controls

The [owner’s M1 Pro baseline](https://github.com/Dsoto1/splitters/blob/70028dc056ea687022d6e18774a80395781d75dc/docs/perf/2026-12-15-real-hardware.md) describes 1.8–2.06 GB in St. Jasper’s split recording and a 1,452.6 ms frame. The recordings used an earlier build, resolution, player counts and GPU. A decrease between per-second samples cannot time a collection against the long frame. The original trace was unavailable. Here the questions are which classes account for large numbers, what changes with population or map, and which objects outlive their owner.

These experiments used the production bundle from [066948e49c](https://github.com/Dsoto1/splitters/tree/066948e49c04dbc02879c09ba0fcf03947039b7f), frozen dependencies, Babylon 9.32.0, Playwright 1.56.1 and headless Chromium 156.0.8078.79 on Debian Linux, Xeon Platinum 8573C, two CPUs of quota and 8 GiB memory limit. WebGL2 via SwiftShader. The browsers could run concurrently. JavaScript, loading, simulation, scene traversal and resource creation ran. A page-only diagnostic suppressed GL draw calls during memory sampling. No load-time, resident process memory, frame-time or physical GPU inference follows.

## M01a · Active match

Each run starts a fresh browser and page. Use the production client on a loopback Vite preview. Set Medium, Sharp, uncapped, 480 × 270 at DPR 1, offline `core.tdm`, `god=1` and `govern=0`. Pass the map ID, total requested population as `bots`, and `seats=2` only for split. Confirm the simulation’s actual count, each assigned slot, playing phase and inventory. Refresh local health, invulnerability and idle state through the diagnostic worker hook. No synthetic duplicate camera. The page-thread control appends `sim=main`. The separate visibility sample starts after the worker run’s memory checkpoints.

### Interpreting the counters

- [`memorySample` and `textureBytes`](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/memoryReadout.ts#L67-L120) report `performance.memory.usedJSHeapSize` and the engine’s texture estimate. The table uses MiB, dividing bytes by 1,048,576 as the game does. Precise memory reporting was enabled. The texture estimate assumes bytes per texel, layers and a mip multiplier. It can include render targets and does not measure driver allocation.
- Pair that sample with the page target’s [CDP `Runtime.getHeapUsage`](https://chromedevtools.github.io/devtools-protocol/tot/Runtime/#method-getHeapUsage) fields `usedSize` and `backingStorageSize`. These are sequential, live reads. Workers run separately. Avoid adding the page readout, backing stores, texture estimate or process totals to each other.
- Poll for prewarm, zero pending scene items and fewer than 30 pending inputs in each seat. Wait 3.5 s after the checkpoint, read again, request two collections through CDP, then read the page and scene again. Additional allocations can occur across these calls. A collection here tests reachability. The process has no fixed steady-state guarantee.
- After this read, walk all distinct registered scene geometries. Group index and vertex data by underlying buffer identity, charge the entire backing store once, then inspect texture caches for additional distinct buffers (`_buffer`, `_bufferView` and the associated texture’s `_buffer`). Record plain array lengths separately. Count tracks and keys by animation identity. Finally, inspect geometry outside the registered scenes via immediately resolved promises in the model library’s containers, merged and whole maps and the character library’s file map. Count only additional buffers using the same identity set. These censuses overlap each other, exclude some container-owned data and sample a moving page. A shared allocation is counted at its first match.

### A large drop inside one active worker match

The following rows reanalyse the four consecutive St. Jasper’s windows R5–R8 in the [phase 1 ledger](BENCHMARKS.md). Same browser page, two seats, 32 requested participants, simulation worker, prewarm complete, 31 warmed characters. R6 and R7 passed the two-poll input check. R5 and R8 fell short. Repositioning, combat and resource loading can change the scene. The rows are time-ordered observations, so they cannot isolate the effect of camera position.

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

### Fresh-page measurements

Read each row within its own run. In the default worker mode the page measurements exclude the separate local match isolate. In the [supported main-thread mode](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/game/localTransport.ts#L38-L50), the same page also runs the match and its physics and navigation. Neither is a direct proxy for a physical device’s memory use. Each run used 32 actual participants and two seats. Each time is the page’s own sample time, in seconds. Memory columns are MiB.

| Mode | Checkpoint | Time | Game readout | CDP used | CDP backing | Estimated textures | Engine texture entries | Inputs | Pending items |
|---|---|---:|---:|---:|---:|---:|---:|---|---:|
| Worker | Playing | 83.9 | 1,327.2 | 870.1 | 457.14 | 461.7 | 402 | 120 + 120 | 108 |
| Worker | Warm | 126.3 | 1,575.6 | 993.21 | 582.37 | 615 | 559 | 6 + 17 | 0 |
| Worker | Before collection | 130.1 | 1,601.8 | 1014.04 | 587.74 | 615 | 560 | 11 + 12 | 0 |
| Worker | After two collections | 136.7 | 792.3 | 403.24 | 389.07 | 615 | 562 | 15 + 52 | 0 |
| Main | Playing | 184.6 | 1,549.6 | 955.74 | 593.89 | 581.5 | 549 | 24 + 39 | 45 |
| Main | Warm | 227.6 | 958.3 | 536.58 | 421.71 | 625.5 | 563 | 26 + 44 | 0 |
| Main | Before collection | 231.5 | 947.5 | 525.83 | 421.71 | 625.5 | 563 | 20 + 35 | 0 |
| Main | After two collections | 240.3 | 786.2 | 396.99 | 389.17 | 625.5 | 564 | 26 + 45 | 1 |

**What fell in the isolated worker run.** Across the two requested collections the 32-player readout fell by **809.5 MiB**. The CDP components fell by about 610.8 MiB in used heap and 198.7 MiB in backing storage. The engine texture estimate stayed at 615.0 MiB. Animation groups rose from 1,466 to 1,540 and scene meshes rose from 3,018 to 3,034. A high value before collection cannot be interpreted as an equal amount of permanently retained data. This is a live before/after comparison. The 6.6 s between readings includes instrumentation, frames and ongoing game work, so it cannot time the collector.

The input and pending-item checks follow the memory calls, so they can differ from the readiness poll. In particular, the main-thread control passed the first poll but had **26 and 44** pending inputs at the separate warm check and one new pending item after collection. It is useful for ownership analysis only. Both seats were active. The main-thread test page crashed during an optional WebAssembly object query after the stored census. No WebAssembly subtotal, whole-page object query or graphics query from that page is used.

### Which memory can be tied to actual objects?

The game readout tracks the sum of the two displayed CDP components closely on these runs. For example, 396.99 + 389.17 MiB agrees with the 786.2 MiB main-thread sample to rounding. Treat the readout as an overlapping total for this Chromium build. The split matters when an apparent heap change could instead come from large backing stores.

| Store or count after collection | Worker | Main |
|---|---:|---:|
| Registered geometries | 3,086 | 3,050 |
| Distinct geometry stores | 13,055 | 13,132 |
| Geometry subtotal (MiB) | 257.01 | 261.23 |
| ↳ A mesh has a skeleton | 75.25 | 73.05 |
| ↳ static prefix | 60.51 | 64.2 |
| ↳ map prefix | 50.83 | 50.83 |
| ↳ node + digits | 36.59 | 38.47 |
| ↳ envshadow prefix | 14.02 | 14.02 |
| Additional texture buffers (MiB) | 72.37 | 70.8 |
| Additional model and character buffers (MiB) | 1.59 | 1.59 |
| All identifiable stores (MiB) | 330.97 | 333.61 |
| Elements in plain arrays, excluded from byte totals | 1,324,947 | 1,284,055 |
| Match animation groups | 1,503 | 1,230 |
| Track bindings | 59,169 | 48,690 |
| Distinct animation objects | 2,533 | 2,387 |
| Key references across bindings | 660,044 | 529,528 |
| Keys counted once per animation object | 29,799 | 27,501 |

Geometry subrows show selected contributors, with names grouped before the first underscore and digits normalized. Mesh names give hints about use. They do not establish exclusive ownership, lifetimes or byte savings. A single file store can serve several geometries. The additional container count includes only previously unseen stores. It says nothing about the total cost of the libraries.

On the main-thread control, four raw texture arrays exposed 43.25 MiB, 243 other raw textures exposed 21.42 MiB and 16 URL-source buffers exposed another 6.12 MiB. The four arrays alone contributed 57.67 MiB to the game’s **separate** texture estimate, including mips. [`arrayTexture` and `mergeLevel`](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/levelMerge.ts#L243-L280) copy pixels into one byte array per group. The 512-pixel color and normal arrays each had 21 layers. Each projects to 28 MiB with mips. The sun shadow texture and its depth attachment accounted for another estimated 32 and 16 MiB.

The active match’s 48,690 bindings referenced only 2,387 distinct animation objects on that page. [`CharacterLibrary.retarget` and `hipAnim`](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/client/src/content/characters.ts#L595-L630) reuse animation objects across targets and cache adjusted pelvis tracks. Counting all key references as independent allocations would exaggerate duplication. The census does not measure the JS cost of groups, target wrappers, runtime animation state or compiled code.

### Recommendation and acceptance

**M01a · P1 observability · Moderate effort.** Confidence is high for measured backing stores and low for the cause of the original hardware stall. Lane B’s next checkpoint can separate memory by class with a sampled buffer census and prewarm, first-control, stabilized, exit and post-drain markers. Record the selected map, player count, seats, real render size and simulation mode. Include exact event timestamps and per-isolate attribution in one owner-side tracing run. Keep forced GC and deep identity walks out of the frame loop.

Use the same map, route, seat order and population for cold and warm runs. Compare independent graphics and population controls. Require two consecutive settled input checks, no unmatched loading stage and comparable asset ownership before attributing a difference. Pair the M1 event with trace intervals before assigning its cause. To test memory reductions, change one ownership path at a time and verify context restoration, correct LOD changes, shadows, shared character reuse, re-entry and late asset completion. CPU copies may be required for rendering features or device recovery. None of these counts is a reclaimable-byte forecast.
