# St. Jasper’s · Two views, a queue warning and a separate hitch

[Status](STATUS.md) · [Reproduced callback failure](M02.md) · [Earlier M1 Pro runs](M1-BASELINE.md) · [Trace controls](M1-FREEZE.md)

**Fix the late-load error first.** The red errors have an independent reproduction. The yellow warning means the page combined queued simulation updates. The performance export contains a 527.5 ms hitch. The three observations have no shared event timestamp. This evidence cannot establish a common cause.

## What each file covers

Owner-provided captures from December 15, 2026. The game exports report 0.10.0 (`6842bdc`), resolving to [6842bdc8](https://github.com/Dsoto1/splitters/tree/6842bdc8ba80bcee9e5d90aa4a61658d440963ad). The Chrome capture includes matching script names and the same version string. All raw files, screenshots and the private report code stay out of Git.

| Input and SHA-256 prefix | UTC coverage or marker | Useful evidence |
|---|---|---|
| Game recording `3881c8d17d11` | 13:37:17.012–13:38:10.207 | 53.195 s, 2,386 frame intervals, two over 50 ms |
| Game spans `3cec07137f59` | Filename stamped 13:37:22 at initiation, about 10 s of spans | 436 complete frames, two camera passes each |
| DevTools `211ea8f074b2` | Metadata start 13:38:36.738, displayed range 39.246 s | CPU profiling, worker delivery, source text, GC and later rendering |

The [trace button](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/session.ts#L1470-L1480) creates the [filename before collection](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/perfRecorder.ts#L327-L358). The game spans cover roughly seconds 5–16 of the longer recording. Chrome’s recorded start is **26.531 s after the longer recording ended**. Neither detailed trace brackets the large hitch or establishes when the screenshot messages occurred. The two match creation lines in the console also leave the session boundary ambiguous.

## T02 · Verify the requested match size

**P1 · High comparison risk · Strong evidence of two views, limited population coverage.** The owner reported selecting 32v32 and connecting a second gamepad for two players. Every game trace frame contains two [mesh evaluations and two camera-end measurements](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/view.ts#L7724-L7744). This agrees with [split-screen rendering](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/view.ts#L1753-L1765). Camera markers alone cannot confirm both input devices or distinct human slots.

Both [hitch records](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/perfRecorder.ts#L194-L209) carry **22 bots** from the [latest host sample](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/matchHost.ts#L464-L477). With two active humans that would be **24 participants** at those samples. Both headers show 25. This is a display-side estimate because [the recorder adds one](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/session.ts#L978-L985) to the [avatar map size](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/view.ts#L7452-L7455). In split play [local bodies can already be present](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/view.ts#L4423-L4437).

Read-only setup checks used the actual [map’s 12+12 layout](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/maps/st_johns.json#L20882-L20887) and a 64-player device limit. The [map default and quick setup](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/frontend/quickPlay.ts#L56-L73) both produced a 24-player target. An [explicit 32v32 choice](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/frontend/frontEnd.ts#L3023-L3064) produced 64 through [rulesFromSetup](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/shared/src/sim/matchSetup.ts#L961-L973). A default layout with a generic bot preference of 63 still produced 24. Changing maps [resets custom settings](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/frontend/frontEnd.ts#L1815-L1826), and [restricted bot lists](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/shared/src/sim/match.ts#L9564-L9589) can leave places unfilled. These are possible explanations only.

**Next check for the existing setup and recorder owners.** Log the selected layout, final team targets, permitted bot pool, actual humans, bot counts and local slots together. Test direct Custom start, a map change and Again separately. Require 62 bots plus two assigned humans for a full 32v32 comparison. Keep the [63-person Phase 3 test](PHASE3.md) separate. Recording the counters is a small change. Investigate a setup regression only if intent, final rules and population disagree in a controlled run.

## N01 · The 31-snapshot warning

At [60 ticks per second and a snapshot every two ticks](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/shared/src/sim/constants.ts#L25-L34), the [queue](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/snapshotMerge.ts#L94-L135) reports 31 held snapshots as 1.0 s after rounding. The first snapshot is delivered immediately. The warning counts held snapshots, so it cannot establish network latency, 31 lost frames or one continuous one-second task. It can also occur in local play.

Six isolated tests exercised the pinned queue with no live simulation. In each case a burst arrived before the scheduled flush. The results reproduce the exact warning and identify a condition that prevents it.

| Snapshots sent | Consecutive snapshots, largest held group | Warning | With one seat-state message after each snapshot |
|---|---:|---|---|
| 31 | 30 | No | 31 deliveries, no merge |
| 32 | 31 | Yes, 1.0 s | 32 deliveries, no merge |
| 33 | 32 | Yes, 1.1 s | 33 deliveries, no merge |

The [host sends a seat update when extra seats are active](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/matchHost.ts#L411-L418). The [local transport](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/localTransport.ts#L394-L420) routes both through the queue. Each non-snapshot flushes anything waiting. The screenshot alone cannot place the warning inside steady two-seat play. Check the interval before the second seat was assigned, transitions and any prior session. Keep the [existing ordering protections](ARCH-SPLIT.md). For a recurrence, record the session, seat assignment tick, merge count and worker delivery times together.

## R03 · Performance on the captured workload

M1 Pro, Chrome 159, WebGL2 through Metal, 1463 × 958 window, Medium, Auto scaling, uncapped local TDM. The [governor](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/frameGovernor.ts#L5-L24) read 1.0 at all 53 row ends. All 15 histogram totals, the row frame sum and the complete hitch list agreed. No stale first interval was evident.

- **44.85 recorded frames/s** and **22.28 ms mean interval**. Use frame count divided by timestamp duration for throughput. Weight row means by recorded frames for intervals. Both p95 and p99 lie in (25, 30] ms. Of 2,386 intervals, 1,979 exceeded 20 ms and 22 exceeded 30 ms. Excluding only the largest leaves 22.07 ms.
- At 15.78 s one interval reached 56.4 ms. At 25.36 s the other reached **527.5 ms**. Its overlapping 525.7 ms browser entry reports [render start](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/perfRecorder.ts#L116-L126) at 501.9 ms, leaving 23.8 ms. Reported long-task overlap and blocking were zero. The [old probe](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/perfProbe.ts#L150-L166) still pairs different frames. The row ending near 25.4 s shows a maximum host tick of 2.3 ms. The next row shows 176.4 ms. These are [last reported values](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/session.ts#L3864-L3870) and lack an event-level alignment.
- The game trace averaged 22.97 ms over 435 start intervals, p95 27.3 ms and maximum 42.0 ms. The render wrapper averaged 18.95 ms within a 21.98 ms mean frame span and exceeded 16.67 ms on 408 of 436 frames. The two mesh evaluation spans averaged 2.74 and 1.41 ms in pass order. Nested timings can overlap and include waits. They cannot identify GPU time.

The window size, active population and workload differ or remain uncertain relative to the earlier captures. This is unsuitable for estimating a body-culling speedup.

## T01 and M01 · The later Chrome recording

The analyzer processed 739,735 events, selecting the one root frame on renderer main and matching a dedicated worker by unique message IDs. Times below are relative to the visible trace start, 5736374688572 microseconds. An independent streaming pass confirmed the 2,387 matched worker deliveries. Nine unfinished begin records and ten crossing intervals limit exact accounting at boundaries. Use completed spans. No source maps were embedded.

**The longest identified delay occurred while Chrome started profiling.** The main-thread `CpuProfiler::StartProfiling` span ran from +22.572 to +1,106.989 ms, lasting **1,084.417 ms**. The worker’s own profiler start took 166.874 ms. The worker scheduled 61 matched messages during the main profiler start. Their handlers began at +1,167.179 ms or later. The greatest schedule-to-handler delay was 991.001 ms. The trace does not identify payload types for these messages. They cannot be equated with the console’s 31 snapshots.

For a separate view of later behavior, start at +1.3 s after the initial queue drained. Of 2,314 matched messages scheduled from there, p95 delivery delay was 28.215 ms and maximum 48.280 ms. Their handler durations averaged 0.382 ms. Of 1,343 intervals between complete Babylon render callbacks in that window, the longest was 68.444 ms. The capture cannot identify the cause of either the earlier 527.5 ms hitch or the [historical 1,452.6 ms hitch](M1-BASELINE.md).

**GC boundaries.** Two completed renderer major collections started at +19.130481 and +37.319590 s. They lasted 17.199 and 19.260 ms. Between the first end and the next start were 18.171910 s and 53 complete minor collections totaling 85.893 ms. The first major overlapped a 50.069 ms render callback. Neither major overlapped the longest complete callback of 53.455 ms. Chrome reported used heap dropping from 963.2 to 825.2 MiB and from 893.7 to 832.5 MiB across those collections. The two endpoints cannot establish a leak. These events contain no allocation survival stacks and cannot complete Phase 3.

**R05 · P2 · Low observed callback cost, high confidence in count.** Of 12,055 timer installations on the renderer main thread, 10,514 were zero-delay timers from Babylon’s `_deferUnregister`. Of these, 10,261 had `notifyObservers → endFrame` as their immediate callers. All 10,514 matched completed timer callbacks totaling 84.249 ms, maximum 0.112 ms. The installed Babylon `Misc/observable.pure.js` lines 214–224 and 282–293 defer observer removal. This total excludes scheduling and profiler costs. If investigating churn, count end-of-frame observer registrations by caller with a small local probe before considering any change. Preserve callback order and deferred removal during iteration. There is no evidence here to prioritize a framework change.

## Retest order

1. Verify [M02](M02.md) with delayed completions first. That failure is reproducible without a second controller.
2. On an integrated release, verify the actual roster and preserve the moment each seat joins. Warm the profiler before the interval of interest and keep its startup in a separately labeled segment. Retain an unprofiled comparison.
3. Collect the performance export and browser trace concurrently on the same run, with a shared marker or validated time alignment. Capture the lead-in to the reported symptom. Keep timing and allocation sampling separate. Filter source text from runtime evidence and keep raw traces private.

The analysis used existing owner files and isolated tests only. No game was launched, no change was made to another branch, and no Phase 3 result is claimed.
