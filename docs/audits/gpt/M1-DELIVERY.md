# St. Jasper’s · When Chrome presented the two views

[Audit status](STATUS.md) · [Capture windows and measured population](M1-JASPER.md) · [Split-screen controls](PHASE4-SPLIT.md) · [Recorder prerequisites](PHASE3.md)

**Start with the time between submissions.** Each of the 23 presentation gaps near 50 ms followed a gap longer than 33.336 ms between submissions to Chrome’s compositor. The two major collections overlap two of those submission intervals. In 19 of the 23, there was no recorded major or minor collection on the renderer main thread. Optimizing collection pauses alone would leave most of these cases unexplained.

This is a second offline analysis of the owner's December 15 Chrome 159 Performance trace, SHA-256 prefix `211ea8f074b2`, on the M1 Pro. The recorded client was [6842bdc8](https://github.com/Dsoto1/splitters/tree/6842bdc8ba80bcee9e5d90aa4a61658d440963ad). The [performance export](M1-JASPER.md) ended 26.531 seconds before the Chrome recording began. Keep these timings separate from that export’s 44.85 recorded intervals per second, its 527.5 ms hitch and the earlier 1,452.6 ms stall. This trace does not verify 64 participants, explain either stall or predict unprofiled frame rates. The trace and offline tools stay outside Git.

## T04 · P1 · Uneven pacing at the presentation stage

A browser animation frame can include both views. The trace has 1,348 completed Babylon callbacks, 1,348 animation frames and 1,348 main-thread commits with a WebGL drawing buffer mailbox event. There were 1,346 matching presentation markers. The last two frames lack those markers before capture ends. After excluding animation frames starting before +1.300 s to isolate profiler startup, 1,342 matched presentations span 37.852355 s.

| Gap between presentations | Intervals | Time in these intervals | Median gap between the corresponding submissions |
|---|---:|---:|---:|
| About 16.67 ms | 434 | 7.234 s | 26.100 ms |
| About 33.34 ms | 884 | 29.468 s | 28.341 ms |
| About 50.00 ms | 23 | 1.150 s | 39.466 ms |
| All | 1,341 | 37.852 s | 27.609 ms |

The mean gap was **28.227 ms**. Of 1,340 consecutive pairs of gaps, 774 switched directly between one and two refresh intervals. A player could see uneven movement at that cadence. Chrome's presentation feedback cannot establish panel scanout, whether each pixel changed or what a particular player noticed.

| Time from one event to another in the same frame | Median | p95 | Maximum |
|---|---:|---:|---:|
| Babylon callback start to callback end | 25.586 ms | 32.390 ms | 53.455 ms |
| Compositor submission to presentation | 28.387 ms | 36.055 ms | 41.133 ms |
| Babylon callback start to presentation | 55.591 ms | 66.412 ms | 84.505 ms |

These spans overlap across frames. They include waits and instrumentation. They cannot measure GPU execution time or input-to-display latency. A presentation gap equals the submission gap plus the **change** in submission-to-presentation delay from the previous frame. This is why one refresh interval can separate two presentations even when the two submissions were more than 16.67 ms apart.

- Of 137 submission gaps over 33.336 ms, 114 still ended with a two-refresh presentation gap. All 23 longer presentation gaps followed 34.303–56.059 ms between submissions. Only 12 of their later Babylon callbacks exceeded 33.336 ms individually.
- In 19 of those 23 intervals, submission-to-presentation delay grew. In four it shrank. At +37.190 s a 56.059 ms submission gap lost 6.055 ms of delay, yielding a 50.004 ms presentation gap. At +24.790 s a 34.303 ms submission gap gained 15.700 ms, yielding 50.003 ms.
- The two major collection starts at +19.130 and +37.320 s each fell between successive submissions with a three-refresh gap. Two other such intervals contained a minor collection. This associates time windows only. The number of comparable collections is too small for a causal estimate.

**Decision for the existing recorder and renderer owners.** High confidence in the timing joins, moderate confidence in representativeness. Medium implementation effort for a diagnostic correlation, high risk of incorrect prioritization if raw counters are used. On the integrated client, align frame identifiers with the recorder and a short same-window Chrome trace. Inspect the longest submission gaps by callback, intervening work and compositor delay. Preserve an unprofiled control at the same roster and viewport. Require matched counts, disclosed exclusions and unchanged output before drawing optimization conclusions.

## N11 · P1 measurement · The worker usually posted while the render callback was running

Match one schedule to one handler by trace ID, direction and thread. In the segment scheduled from +1.300 s, the two input post stacks correspond to [the first player](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/session.ts#L5309-L5311) and [the extra seat](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/seatPlayer.ts#L817-L818). These post counts can include empty input batches. They do not count player actions.

| Path | Timed messages | Median queue delay | p95 | Maximum |
|---|---:|---:|---:|---:|
| First input path to worker | 1,344 | 0.020 ms | 1.509 ms | 3.224 ms |
| Extra seat input path to worker | 1,344 | 0.019 ms | 1.409 ms | 2.879 ms |
| Worker to page, all payload types | 2,314 | 14.375 ms | 28.215 ms | 48.280 ms |

Two outbound links, one per path, reported −1 and −4 microseconds and were excluded from delay calculations. The trace shows both input paths posting within each of 1,344 complete Babylon callbacks starting after the cutoff. Their median separation was 1.852 ms. Two of these callbacks lack presentation feedback at the right edge.

For **2,219 of 2,314** worker messages, the worker posted during a Babylon callback. Every one of those handlers started after that callback ended. The median remaining delay after callback end was 1.298 ms. Time from posting until callback end totaled 29.382 of 33.969 seconds of summed message delay. Several messages can wait through the same callback, so this is a fraction of message wait, never elapsed frame time. The handlers themselves averaged 0.382 ms. Among the 95 other messages, some waited as long as 40.610 ms.

**Decision for the split-screen owner.** Shorter uninterrupted page callbacks are a plausible way to reduce the age of updates before use. Preserve [reconciliation and life-boundary controls](ARCH-SPLIT.md). First extend the existing delivery measurement to label the payload, tick and seat, then measure arrival to the first frame that used it. Small counter change, moderate responsiveness risk, high confidence in scheduling overlap. The trace cannot identify individual payloads or connect them to the console warning. A worker simulation slowdown remains a separate hypothesis.

## R05 · P2 · Changing one prop can replace unrelated draw state

**Investigate unnecessary index uploads before changing Babylon timers.** All 10,514 deferred cleanup timers in the [earlier count](M1-JASPER.md) fired. The callback durations totaled 84.249 ms. The 10,514 distinct renderer tasks containing them totaled 94.496 ms. Grouping whole tasks by start between the submissions for each of the 23 long gaps gave a maximum of 0.514 ms in any such interval. These totals exclude installation, the work that requested cleanup and any later rebuilds.

The trace shows 365 `TimingTools.SetImmediate` timer installations on renderer main. In 167, the initiating stack contains `showLevels → setIndices → _createGlobalSubMesh → releaseSubMeshes → dispose → resetDrawCache`. Of those, 87 came directly through the prop update and 80 via a fade. The next Babylon callback after each of those 167 timer firings scheduled 13–112 end-of-frame removals, 7,106 of the 10,261 in the trace. A single scheduling call can serve multiple sources. The stack identifies the first request in the batch. These counts do not assign all 7,106 timers to props.

[Level changes](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/propBatches.ts#L477-L492) and [finished fades](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/propBatches.ts#L777-L796) flag a whole cell. [The cell groups meshes by material and other draw properties](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/propBatches.ts#L517-L544). [showLevels](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/propBatches.ts#L583-L592) recomputes [visible indices](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/propMerge.ts#L142-L156) for each mesh and sets them again whenever nonempty. Even an identical list causes [Babylon 9.32.0](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/pnpm-lock.yaml#L141-L143) to replace the index buffer and rebuild submeshes by default.

### Independent reproduction without rendering

Use a Babylon NullEngine scene, a cell with 1, 8 or 24 synthetic meshes, two indexed triangles per mesh, two eligible items and no faded copies. Clear cached geometry as in [buildCell](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/propBatches.ts#L558-L580), restore dynamic index counting and run the real `PropBatches.showLevels` once. Drain setup through `TimingTools.SetImmediate`. Give each submesh zero, one or two real draw wrappers with instrumented effect stand-ins. Mark only the second item of the first mesh as fading. Count actual index calls, submesh replacements by identity, registered observers and deferred removals. Drain the two timer stages around `engine.endFrame()`. No frame was drawn.

| Fixture with two populated wrappers per mesh | Index calls | Replaced submeshes | End-of-frame removals |
|---|---:|---:|---:|
| One changed mesh out of one | 1 | 1 | 2 |
| One changed mesh out of eight | 8 | 8 | 16 |
| One changed mesh out of 24 | 24 | 24 | 48 |
| Same 24, supply only the changed member | 1 | 1 | 2 |
| All eight hidden | 0 | 0 | 0 |

In all nine pairs of sizes and wrapper counts the reduced-input control yielded identical index contents, counts and enable flags. The real path replaced every nonempty submesh even with zero populated wrappers, which produced zero observer removals. With populated wrappers, one batched timer preceded one removal per disposed effect wrapper. All registered observers were released. A separate equal-length permutation changed the triangle order, so comparing lengths alone is unsafe. Twenty cases reproduced on repeat. These controlled mesh counts are illustrative. The browser trace does not contain per-cell membership or actual duplicate upload counts.

Inspect the locked dependency at `Meshes/geometry.js` lines 490–507, `Meshes/mesh.pure.js` lines 1252–1286, `Meshes/subMesh.pure.js` lines 91–105, `Materials/drawWrapper.js` lines 67–82, `Misc/timingTools.js` lines 10–23 and `Misc/observable.pure.js` lines 214–224 and 283–290. The source of `propBatches.ts` is unchanged between the captured revision and [main 3a2b25e9](https://github.com/Dsoto1/splitters/tree/3a2b25e944c39a076ad95b14a5716018caf7daa1).

**Decision for the renderer owner.** High confidence in the mechanism, unknown game cost. Medium complexity and moderate risk of stale geometry. Count changed memberships, rebuilt bytes, draw cache misses and the complete cost on the integrated build. If significant, test tracking only affected mesh memberships. Cover two camera orders, reversible fades, stale cells, empty-to-visible transitions, material sharing and late joins. Compare exact visible index streams and images. Preserve deferred removal and disposal ordering. No engine patch or predicted speedup follows from this result.

## How to reproduce the timing analysis

1. Read the 739,735 events in the private Chrome trace. Restrict to the recorded renderer main thread, its layer tree 1 compositor and the matched dedicated worker. Use the DevTools range start of 5,736,374,688,572 microseconds. Separate process and thread before pairing asynchronous spans. All percentiles use nearest rank.
2. Pair `AnimationFrame` begin and end records. Require a complete `Re._boundRenderFunction` within each, a matching `Commit` by begin sequence and a `DrawingBuffer::prepareMailbox` inside the commit. Link `AnimationFrame::Presentation` by `args.id`. Its begin-frame sequence can describe a later compositor draw. Using that sequence as the original animation identity gave **zero** matching IDs.
3. Resolve `PipelineReporter` by local async ID and span boundaries. Match the original frame's source and sequence to `STATE_PRESENTED_ALL` and the presentation sequence to `STATE_PRESENTED_PARTIAL`. Both ends match the presentation marker for all 1,346. Nest `SubmitCompositorFrameToPresentationCompositorFrame` inside its full reporter. An independent pass also linked flow start and finish records. The first two flow finishes disagree with marker time during startup. Excluding starts before +1.300 s removes both. All three routes agree on the remaining 1,342.
4. Measure consecutive presentation gaps. The nearest multiples of 16,667 microseconds fit within 3 microseconds throughout. This quantization describes the trace. `DroppedFrame` appears 1,010 times in the full file, including 1,006 marked `hasPartialUpdate`. Of 955 compositor reporter drops, 41 share a sequence with a full report. Counting the raw drop markers would misstate how many game frames went missing.
5. Link timer installation and firing by timer ID and identify the first later completed callback by time. Use unique worker trace IDs and reject negative delays. The second streaming pass independently matched the 37.852355 s span, all gap counts, message wait totals and the 167 / 7,106 timer association. No raw trace, URLs from the capture, source dumps or player data are included.
