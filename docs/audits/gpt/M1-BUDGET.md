# M1 Pro · Frame time needed for 30, 45 and 60 FPS

[Status](STATUS.md) · [R03](AUDIT.md#finding-r03) and [R01](AUDIT.md#finding-r01) · P1 measurement · High performance impact in the historical sample · High confidence in the arithmetic

**Measure scene work on both maps first, then character work on Maple.** In the two presumed split-screen runs, a 30 FPS mean requires saving 11.58 ms per frame on Maple and 6.33 ms on Jasper. Even halving both timers in a hypothetical calculation leaves both means above the 45 FPS time budget. Keep the investigation of Jasper’s long stall separate.

This is a calculation on the [four historical captures](https://github.com/Dsoto1/splitters/blob/1fc9d4c9455c3d4d5dee7a856772ba7970086a5b/docs/audits/gpt/M1-BASELINE.md), all before body culling. A and B denote the earlier and later local TDM run on each map. The brief implies solo and split. The files omit seat counts and cannot establish equal rosters, view paths or drawing-buffer sizes. These targets are comparison points only.

## Mean frame budgets

Each target cell gives **recorded mean minus budget in ms / required cut as a share of the recorded mean**. Negative gaps indicate spare time at the mean. Budgets use 1,000 divided by FPS. Percentages use unrounded means.

| Run | Valid intervals | Mean ms | 30 FPS · 33.33 ms | 45 FPS · 22.22 ms | 60 FPS · 16.67 ms |
|---|---:|---:|---:|---:|---:|
| Maple A | 3,931 | 19.71 | −13.62 / 0% | −2.51 / 0% | 3.04 / 15.4% |
| Maple B | 1,660 | 44.91 | 11.58 / 25.8% | 22.69 / 50.5% | 28.24 / 62.9% |
| Jasper A | 6,903 | 19.52 | −13.81 / 0% | −2.70 / 0% | 2.85 / 14.6% |
| Jasper B | 1,924 | 39.67 | 6.33 / 16.0% | 17.44 / 44.0% | 23.00 / 58.0% |

Both A runs have spare time at the 45 FPS mean but their p95 intervals lie in (25, 30] ms. Maple B’s p95 is 55.5 ms and Jasper B’s lies in (40, 50] ms. Even dropping every interval over 50 ms leaves B means of 42.71 and 38.34 ms. Dropping only Jasper’s 1,452.6 ms interval leaves 38.93 ms.

### Why ordinary frames matter

**Even making every hitch free would miss 30 FPS in both B runs.** Keep the count of valid intervals fixed and replace each interval over 50 ms with zero. The remaining durations divided by the full count give 35.02 ms on Maple and 37.12 ms on Jasper. Worst-case rounding uncertainty from the exported means and hitch durations is below 0.015 ms in either case. This artificial lower bound tests a narrow claim about eliminating hitches. It assumes no change to the other intervals.

| Additional check | Maple B | Jasper B |
|---|---:|---:|
| Valid intervals at or below 50 ms | 1,361 | 1,863 |
| Additional cut per interval at or below 50 ms, assuming zero time for all hitches | 2.06 ms | 3.91 ms |
| Intervals known to exceed 40 ms | 1,298 | 683 |
| Intervals known to exceed 25 ms | 1,660 | 1,924 |

The [histogram boundaries](https://github.com/Dsoto1/splitters/blob/cbbb4411f49c767ef5d9c895483b3ee6987effc1/packages/client/src/game/perfRecorder.ts#L20-L23) put the 33.33 ms target inside the 30–40 ms bucket. Avoid giving an exact missed-frame count at that target. All usable B intervals exceeded even the 22.22 ms target.

**Check the uncertain parts of the recordings.** Drop the whole first row in both runs. Stop Maple after the row ending at 71.8 s, before the first 63-bot observation at 72.70 s. In Jasper also omit the entire row ending near 9.0 s that contains the freeze. These cuts leave 1,580 and 1,880 intervals respectively. Means remain 44.83 and 39.07 ms, with scene timers of 20.71 and 20.81 ms and character timers of 12.20 and 5.95 ms. The nested hand placement timer still reads 4.96 versus 1.12 ms. These comparisons support measuring hand placements on Maple even after cutting the uncertain end of the run. The cuts cannot establish identical participant counts or explain the timing difference.

## Which changes could cover the gap?

The following means use the same retained records as the budgets. The final columns show the percentage reduction needed **across scene plus characters combined** if all other elapsed time stays fixed.

| Run | Scene ms | Characters ms | Other top-level timers ms | Unassigned ms | 30 FPS | 45 FPS | 60 FPS |
|---|---:|---:|---:|---:|---:|---:|---:|
| Maple B | 20.73 | 12.27 | 8.82 | 3.09 | 35.1% | 68.7% | 85.6% |
| Jasper B | 20.79 | 5.92 | 7.94 | 5.01 | 23.7% | 65.3% | 86.1% |

At 30 FPS, relying on character work alone would require 94.3% of its recorded time on Maple and 106.9% on Jasper. Even with character time halved, scene time would still need to fall 26.2% and 16.2% respectively. Shadow and effects timers together account for 4.45 and 3.70 ms.

**Hypothetical sensitivity.** Subtract the stated fractions of both parent timers from each row’s mean. Hold the rest fixed and assume every millisecond saved reaches the frame interval. The counts show aggregate rows still exceeding 33.33 ms at their mean. Rows vary in duration and include the final partial row. Counts cannot predict the number of late frames.

| Scene cut / character cut | Maple B mean ms | Rows over / 73 | Jasper B mean ms | Rows over / 74 |
|---|---:|---:|---:|---:|
| 0% / 0% | 44.91 | 73 | 39.67 | 71 |
| 25% / 25% | 36.66 | 65 | 32.99 | 30 |
| 50% / 25% | 31.48 | 17 | 27.79 | 3 |
| 50% / 50% | 28.41 | 4 | 26.31 | 1 |

**Decision.** Keep lane B’s order. Measure per-camera draw families on both maps, then count hand placements and their cost on Maple before proposing a scheduling change. This is a medium measurement task. Changing work without measuring it risks missing the bottleneck or degrading visible motion. A 25% reduction in both timers would put Jasper’s mean just inside 30 FPS with 30 rows still over budget. Avoid declaring pacing fixed from a mean alone. For 45 or 60, require evidence of additional savings before choosing a single optimization. Rebaseline on the integrated build with verified seats, roster, both seat orders, matched routes and settings, and a recorder-off control. Compare raw p95, hitches, input response and image quality alongside the mean.

## Checks and limits

- Verify the four SHA-256 fingerprints, all histogram totals and complete hitch lists. Sum row means times frame counts. For each of the three verified stale first intervals, remove its duration, its [logged timer values](https://github.com/Dsoto1/splitters/blob/cbbb4411f49c767ef5d9c895483b3ee6987effc1/packages/client/src/game/perfRecorder.ts#L180-L211) and one count. Divide by retained count. Excluding entire first rows instead reproduces the earlier timer table and changes either B mean by less than 0.14 ms. The displayed scenario row counts hold across the export’s rounding bounds.
- Follow [frameSplit](https://github.com/Dsoto1/splitters/blob/cbbb4411f49c767ef5d9c895483b3ee6987effc1/packages/client/src/game/perfOverlay.ts#L26-L77). Culling sits inside scene time. Animation and skinning sit inside character time, with hands inside animation. Other timers cover shadows, post, effects, ragdolls, flames, HUD, messages and game. Exclude server ticks and the outside-time estimate from the sum.
- The [probe](https://github.com/Dsoto1/splitters/blob/cbbb4411f49c767ef5d9c895483b3ee6987effc1/packages/client/src/game/perfProbe.ts#L150-L165) pairs start-to-start intervals with current work. Unassigned time is an arithmetic remainder. No inference about GPU time, CPU occupancy, current builds or other devices follows. No game ran.
- Seven offline checks passed, covering timer nesting, weighting, invalid input and the original files. Two aggregate runs matched byte for byte. A separate decimal calculation reproduced all twelve frame gaps and every top-level timer mean. The scratch entry points are `python3 cost_model.py CAPTURE_DIRECTORY` and `python3 bounds.py` with the local controls.
