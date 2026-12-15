# Freeze diagnostics · Reading a Chrome Performance trace

[Audit status](STATUS.md) · [Historical timing](M1-BASELINE.md) · [T01](AUDIT.md#finding-t01) and [M01](PHASE2-MEMORY.md) · P1 diagnosis · High severity if reproduced

**Device evidence received.** The [later Jasper recording](M1-JASPER.md) shows Chrome starting its CPU profiler and two major collections. Its window excludes both the 527.5 ms hitch and the earlier 1,452.6 ms stall. Their causes remain unresolved. The controlled Chromium experiment below used a separate non-game page.

## Using a real trace

A trace from the affected run can establish what happened on that build. A later trace can show a recurrence. The original Jasper B export recorded a 1,452.6 ms interval and an overlapping 1,462.0 ms long animation frame. Rendering began 1,415.9 ms into that entry. The [legacy event fields](https://github.com/Dsoto1/splitters/blob/cbbb4411f49c767ef5d9c895483b3ee6987effc1/packages/client/src/game/perfRecorder.ts#L115-L129) and [overlap matching](https://github.com/Dsoto1/splitters/blob/cbbb4411f49c767ef5d9c895483b3ee6987effc1/packages/client/src/game/perfRecorder.ts#L211-L232) cannot distinguish time spent in a collection, a message callback, decoding, other main-thread work or a wait.

For a new capture, follow the [single-session plan](https://github.com/Dsoto1/splitters/blob/6d6338570f3db665f32dd2053e8173d39c9d87b3/docs/perf/2026-12-15-gpt-m1-review.md#L102-L108) once the build is available. In Chrome DevTools, open **Performance** and record about 60 seconds starting just before the two-seat St. Jasper’s match. Keep CPU and network throttling off. Stop after the symptom and recovery, then use **Save profile**. Keep any screenshots and URLs private. Record version, settings, whether DevTools changed the viewport, approximate symptom time and any missing data. Run the ordinary performance comparison and the allocation profiler separately to avoid mixing their overhead.

A game export from the same run helps locate a stall. Require a common timestamp or at least two matched landmarks and check drift before combining clocks. Trace timestamps use a monotonic clock, game hitch times are relative to recording start, and the game file’s UTC time is a different clock again. Without a defensible alignment, analyze each independently. Do not carry a timestamp from one session into another.

## What the control proved

Chromium 156.0.8078.79 recorded 20,643 events without reported data loss on an isolated page. The page deliberately held the main thread in a worker reply for 85 ms and a same-window callback for 61 ms. It then requested 500 synchronous layout reads, allocated 50,000 objects, explicitly requested GC and decoded a canvas image. The worker’s own 70 ms loop ran off the main thread.

For renderer process 47383, thread 47383, the two user marks bounded **577.476 ms**. The 7,012 intersecting synchronous spans covered 271.118 ms. The remaining 306.358 ms had no timed main-thread span. The longest such gap, 80.052 ms, overlapped a deliberate wait. A gap alone cannot diagnose a stall.

| Main-thread label | Inclusive union, ms | Exclusive, ms |
|---|---:|---:|
| Worker message | 85.657 | 0.250 |
| Same-thread message | 61.415 | 0.053 |
| Unattributed message | 0 | 0 |
| JavaScript | 265.209 | 188.726 |
| Garbage collection | 19.199 | 19.153 |
| Image decoding | 2.376 | 2.373 |
| Rendering and layout | 57.056 | 53.450 |
| Compilation | 0 | 0 |
| Other recognized activity | 271.118 | 2.858 |
| Unknown labels | 182.635 | 4.255 |

**Only the exclusive column adds up.** The worker delivery included 84.922 ms of nested JavaScript. The outer event identifies the context. Its full duration cannot be charged to worker execution, serialization or dispatch overhead. The largest merged task window, 112.919 ms, included 52.482 ms exclusive rendering and 19.153 ms exclusive GC. This mixed control deliberately invoked collection. It provides no natural-GC evidence. Other threads in the process showed 13.883 ms of image decoding, counted separately.

**Independent cross-check.** A second calculation marked every covered microsecond from the selected thread’s complete events in a separate bitmap. Its union agreed exactly with the 271.118 ms above. Three task windows of at least 50 ms covered 261.615 ms. The two message handlers matched the original scheduling IDs on different source threads. User marks inside the callbacks spanned 84.988 and 61.172 ms. The trace contained a 9.166 ms minor GC and a 9.926 ms major GC labeled `testing`. The broader GC category includes additional internal spans. Confidence is high for this test. Chrome versions can expose different labels or omit linkage.

## Reproduction and controls

The analyzer and trace stay in local audit scratch. Run `python3 selftest.py` with Python 3.10 or later. Ten offline tests passed, including 100 seeded overlap cases checked against a separate discrete timeline, nested begin/end records, incomplete spans, thread ambiguity, ambiguous and late message links, gzip and both time units.

1. Run `python3 freeze.py TRACE --list`. Accept Chrome JSON event arrays or a `traceEvents` object, optionally gzipped. Match the tab, root frame, process, renderer main thread and time range. If several renderer mains appear, select explicitly. A metadata-free choice needs independent verification.
2. Run `python3 freeze.py TRACE --pid PID --tid TID --start-ms A --end-ms B --json`. Relative milliseconds start at the earliest timestamped nonmetadata record with thread IDs. Use `--start-us A --end-us B` instead for absolute Chrome timestamps. Chrome event timestamps and durations default to microseconds even when the viewer displays milliseconds. Reserve `--units ms` for converted inputs.
3. To repeat the control, select process and thread 47383 and replace numeric bounds with `--start-mark lab-origin --end-mark lab-end`. The absolute timestamps were 42629201874 and 42629779350 microseconds. Capture SHA-256 was `d35f6dde86f475f311326660e83d213663b8a0122d95b73b3e1187ecd1ae2fcd`.

The analyzer clips complete X and paired synchronous B/E spans. Within each category it unions overlaps. Across categories it gives each covered slice to the latest start, then earliest end, with fixed category order breaking exact ties. Crossings and incomplete records are flagged. Asynchronous flow records add no duration. Overlapping task wrappers merge before applying the 50 ms threshold. Adjacent tasks stay separate. Animation callback spacing is distinct from displayed frame timing.

A worker link requires one preceding or simultaneous `SchedulePostMessage` on a named worker and one `HandlePostMessage` with the same trace ID. A main-thread self-send has its own category. Missing, conflicting, duplicate or late evidence stays unattributed. A worker link alone cannot identify a game subsystem.

## Handoff to Claude

The first review is a small diagnostic task. Obtain a Performance export spanning the symptom and recovery, the build SHA, browser and device, map, seats, approximate freeze point and any capture-loss indication. Keep the raw export private. Compare the selected interval with a neighboring stable interval on the same thread. Inspect long task boundaries, nested work, unknown labels and parallel threads before proposing a fix. If a worker callback dominates, identify the actual handler and inspect its nested stack. For a gap, inspect scheduler, compositor, GPU and missing capture data first. Assign an optimization only after the same signature recurs under equivalent conditions.
