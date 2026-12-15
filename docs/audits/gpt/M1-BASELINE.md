# M1 Pro · What the four original recordings establish

[Audit status](STATUS.md) · [Recorder findings](AUDIT.md#finding-t01) · [Integrated checks](PHASE3.md) · [Follow-up fixtures](PHASE4.md)

**Two problems need different tests.** Maple Court’s later recording had sustained slow frames. In St. Jasper’s later recording a severe stall sits on top of sustained load. Even after removing that single interval, the mean is about **38.93 ms**, well above the 16.67 ms budget at 60 Hz. The browser entry places most of the long delay **before rendering began**. This changes where to look in the next trace.

These are the owner’s December 15 exports from [0.10.0 at cbbb441](https://github.com/Dsoto1/splitters/tree/cbbb4411f49c767ef5d9c895483b3ee6987effc1), before per-camera body culling. The four runs agree on M1 Pro, Chrome 159, Metal through ANGLE, WebGL2, Medium, Auto, uncapped, 1920 × 958 window and local team deathmatch. The historical brief and [original hardware report](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/docs/perf/2026-12-15-real-hardware.md#L13-L19) identify A as solo and B as split-screen. Those labels are inferred from order and the matching results. The JSON omits seat count, drawing-buffer size, per-camera counts and feature flags. These runs cannot establish a before/after gain. The raw files remain private.

## Playback reconstructed from the exports

| Run · UTC end | Recorded frames / elapsed s | Recorded frames per second | Valid intervals | Intervals >50 ms | Worst valid ms | Mean valid ms |
|---|---:|---:|---:|---:|---:|---:|
| Maple A · 00:33:38 | 3,931 / 77.503 | 50.72 | 3,931 | 2 (0.05%) | 53.1 | 19.71 |
| Maple B · 00:36:32 | 1,661 / 74.609 | 22.26 | 1,660 | 299 (18.01%) | 131.8 | 44.91 |
| Jasper A · 00:41:06 | 6,904 / 134.758 | 51.23 | 6,903 | 4 (0.06%) | 63.9 | 19.52 |
| Jasper B · 00:44:28 | 1,925 / 76.353 | 25.21 | 1,924 | 61 (3.17%) | 1,452.6 | 39.67 |

Use the [recorded count and timestamps](https://github.com/Dsoto1/splitters/blob/cbbb4411f49c767ef5d9c895483b3ee6987effc1/packages/client/src/game/perfRecorder.ts#L272-L301) for recording throughput. A row closes on a frame after about one second, with a partial row at shutdown. Jasper B’s row ending near 9 s spans about 1.9 s. Dividing the count by the number of rows overstates throughput. Physical display presentation was not measured.

**T02 · Three stale intervals.** Each starts before its recording. Their logged end times fall within 40 ms of recording start. Maple B, Jasper A and Jasper B respectively reported 99,396.1, 139,083.2 and 125,726.4 ms. The preceding stop-to-start gaps were 99,370, 139,024 and 125,701 ms. This matches the [probe carrying its last start across sessions](https://github.com/Dsoto1/splitters/blob/cbbb4411f49c767ef5d9c895483b3ee6987effc1/packages/client/src/game/perfProbe.ts#L150-L165). Exclude one duration from each affected run, retaining the rest of the first row. The recorded frame count stays intact. **14,418 usable intervals and 366 hitches** remain from 14,421 frames.

**How the totals were checked.** Match each of the 15 histograms and the sum of row frame counts to the file total. Require the count above the 50 ms bucket to match both `hitchCount` and the full list before cleaning. All four passed. Compute the approximate mean as the sum of row frame count times row mean, less the stale duration, divided by valid interval count. Rounded inputs limit precision. The [histograms use inclusive upper edges](https://github.com/Dsoto1/splitters/blob/cbbb4411f49c767ef5d9c895483b3ee6987effc1/packages/client/src/game/perfRecorder.ts#L157-L178). Subtract stale samples from the overflow bin too. The 95th percentile by nearest rank is in (25, 30] ms on both A runs, (40, 50] ms on Jasper B and **55.5 ms** on Maple B. Maple’s rank falls in the fully retained individual hitch list. Medians of one-second p95s answer a different question.

## P1 · Investigate sustained load separately from outliers

| Run | Intervals over 30 ms | Over 40 ms | Over 100 ms | Mean after excluding all >50 ms |
|---|---:|---:|---:|---:|
| Maple A | 70 | 8 | 0 | 19.69 ms |
| Maple B | 1,660 | 1,298 | 2 | 42.71 ms |
| Jasper A | 87 | 9 | 0 | 19.49 ms |
| Jasper B | 1,888 | 683 | 3 | 38.34 ms |

All 1,660 usable intervals in Maple B and 98.13% in Jasper B exceeded 30 ms. **Every usable interval in both B recordings exceeded 20 ms.** Removing slow intervals is a sensitivity check only. It cannot predict what an optimization would save.

For comparison with the [earlier table](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/docs/perf/2026-12-15-real-hardware.md#L20-L36), exclude each entire first row for the next table only and weight the remaining row values by their frames. The [two mesh fields](https://github.com/Dsoto1/splitters/blob/cbbb4411f49c767ef5d9c895483b3ee6987effc1/packages/client/src/game/perfRecorder.ts#L42-L67) must be distinguished by position.

| Run | Draws / frame | Scene timer ms | Character timer ms | Maximum server tick among included rows, ms |
|---|---:|---:|---:|---:|
| Maple A | 378.7 | 7.91 | 4.13 | 7.1 |
| Maple B | 956.7 | 20.73 | 12.26 | 6.7 |
| Jasper A | 381.0 | 8.47 | 3.12 | 7.8 |
| Jasper B | 1,056.7 | 20.80 | 5.95 | 11.2 |

The B runs have similar scene times and sharply different character times. This puts Maple first for a character workload comparison. Both warrant a per-camera draw comparison. [Timer nesting](https://github.com/Dsoto1/splitters/blob/cbbb4411f49c767ef5d9c895483b3ee6987effc1/packages/client/src/game/perfOverlay.ts#L54-L77) makes it unsafe to add culling to scene time or the animation detail to character time. These elapsed spans can include waits. No GPU time, CPU occupancy or scaling law follows from these pairs.

## T01 · Where the Jasper pause occurred

**High confidence in timing semantics. Cause unresolved.** At 9.03 s Jasper B recorded a 1,452.6 ms start-to-start interval. Its overlapping browser long animation frame lasts 1,462.0 ms.

| Value in the record | Meaning |
|---|---|
| `render = 1415.9` ms | [The exported expression](https://github.com/Dsoto1/splitters/blob/cbbb4411f49c767ef5d9c895483b3ee6987effc1/packages/client/src/game/perfRecorder.ts#L115-L129) is `renderStart − startTime`. Rendering began this far into the browser entry. |
| 46.1 ms | 1,462.0 − 1,415.9. This is the remainder from render start to the end of the entry, including animation callbacks. It cannot be read as GPU duration. |
| `blocking = 1411.8` ms | Browser blocking-duration metric for that entry. |
| `longTasks = 1407.6` ms | Overlap with long tasks within the recorder’s estimated interval. The [matching code](https://github.com/Dsoto1/splitters/blob/cbbb4411f49c767ef5d9c895483b3ee6987effc1/packages/client/src/game/perfRecorder.ts#L211-L232) includes entries on any overlap. |
| `busy = 44.1` ms and `outside = 1408.5` ms | The [probe](https://github.com/Dsoto1/splitters/blob/cbbb4411f49c767ef5d9c895483b3ee6987effc1/packages/client/src/game/perfProbe.ts#L150-L165) paired a previous start interval with the current frame’s work. The [residual](https://github.com/Dsoto1/splitters/blob/cbbb4411f49c767ef5d9c895483b3ee6987effc1/packages/client/src/game/perfRecorder.ts#L180-L199) cannot partition the stall by cause. |

This corrects the [prior interpretation of 1,416 ms spent rendering](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/docs/perf/2026-12-15-real-hardware.md#L67-L74). See also [the browser’s renderStart definition](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceLongAnimationFrameTiming/renderStart). The same 1,462 ms entry values occur again in the 9.12 s hitch. Count one candidate episode and retain both matching intervals. The original entry start and ID are absent. In Maple B, 29 usable hitches even have `busy > dt`.

The [heap samples](https://github.com/Dsoto1/splitters/blob/cbbb4411f49c767ef5d9c895483b3ee6987effc1/packages/client/src/memoryReadout.ts#L76-L82) near 6.1, 7.1 and 9.0 s read 2,060.6, 1,803.2 and 1,816.9 MiB. No file has heap snapshots, allocation stacks or collection boundaries. The difference between samples cannot locate or exclude GC during the pause. Correlate a future trace by timestamp with long tasks, animation callbacks, V8 collections, renderer and compositor events and worker delivery. Preserve entry start, render start and end so a single entry can be matched across hitches. The console warning cannot be tied to this frame from the files.

## A matching workload needs a roster check

**High confidence in counter definitions.** The header’s 59 on Maple and 63 on Jasper come from [avatar count plus one](https://github.com/Dsoto1/splitters/blob/cbbb4411f49c767ef5d9c895483b3ee6987effc1/packages/client/src/game/session.ts#L985-L997). That count is [the view’s avatar map size](https://github.com/Dsoto1/splitters/blob/cbbb4411f49c767ef5d9c895483b3ee6987effc1/packages/client/src/game/view.ts#L7398-L7400). The [local host counts actual bots separately](https://github.com/Dsoto1/splitters/blob/cbbb4411f49c767ef5d9c895483b3ee6987effc1/packages/client/src/game/matchHost.ts#L464-L477). The [hitch export](https://github.com/Dsoto1/splitters/blob/cbbb4411f49c767ef5d9c895483b3ee6987effc1/packages/client/src/game/perfRecorder.ts#L199-L209) retains bots but drops the human count.

- Both valid Maple A hitches and all four Jasper A hitches report 63 bots. All 61 Jasper B hitches report 62 bots.
- In Maple B, 287 valid hitches report 62 bots, followed by 12 with 63 from 72.70 s. This is a change in the sampled bot counter. The recordings cannot explain the transition.

The header therefore cannot certify the historical participant total. A 64-player match would be consistent with many of these samples if A had one active human and B had two. Keep the owner’s **63-combatant, two-seat** Phase 3 target unchanged and verify 61 bots plus two active local humans from the simulation. If a historical comparison needs 62 bots plus two humans, report it as a separate 64-player control. Preserve the original labels for provenance.

## Next measurement and provenance

On integrated main, compare the same two-seat route in both seat orders with culling enabled and disabled. Keep settings, roster, window, drawing buffer, build, phase and input schedule matched. Run a recorder-off control. Track time to input and per-camera counts alongside throughput and tail intervals. Follow the [hardware procedure](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/docs/perf/2026-12-15-owner-benchmark.md#L1-L25) with the updated recorder. Software rendering can validate counts. A physical device is necessary for a performance comparison with these files.

For matching the originals without republishing them, SHA-256 prefixes in table order are `bab0339133e3`, `67fdc9f50d44`, `5ceaaa377b70` and `51e71272bad4`. Two independent local calculations checked the principal counts, elapsed rates and timing interpretation. No current game ran for this analysis.
