# Phase 3 · Integrated build verification

[Status](STATUS.md) · [Phase 2 measurements](PHASE2-MEMORY.md) · [Lane B review](https://github.com/Dsoto1/splitters/blob/99d62f9c90d320305803ff9dee32e9539654ad35/docs/perf/2026-12-15-gpt-phase2-review.md)

**Awaiting integration.** The following checks establish the baseline and test the diagnostic methods. The integrated game has yet to be measured. A source check, a synthetic pass or a replay of stored observations cannot pass a game fix.

## Which build qualifies

For the first two checks, an integrated build means a fresh client built from one GitHub main commit that contains both enabled body culling and the full recorder with correct frame timing. A user testing a deployed copy also needs that site to serve the matching version. The other checks each require their own fixes on main.

The latest [main revision checked](https://github.com/Dsoto1/splitters/tree/6842bdc8ba80bcee9e5d90aa4a61658d440963ad) includes [body culling enabled in the renderer](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/view.ts#L1421-L1423). The [probe](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/perfProbe.ts#L150-L166) still pairs the previous interval with the current work. The [recorder](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/perfRecorder.ts#L46-L68) lacks the new camera fields. Neither the [T01 commit](https://github.com/Dsoto1/splitters/commit/2cde239039ad8f1387835462021891bc4bbacb27) nor equivalent behavior is present. The later proposal for richer diagnostics is independent of this prerequisite.

For each check, verify ancestry and current implementation or an equivalent integrated change. Pin a clean main commit, rebuild with frozen dependencies and verify the runtime asset version. Confirm that the recorder closes the previous frame against the next start and reports camera counts separately. Keep builds and tests away from the lane worktrees. Use separate processes for heavy browser runs and simulation timing. Report the exact commit, runtime, controls, exclusions and evidence for each result.

## 1 · St. Jasper’s allocation profile

**Calibration completed on a synthetic workload.** Chromium 156.0.8078.79 on Linux emitted a major collection labeled `sampling profiler` during every one of three intermediate CDP profile reads, plus another at stop. A test that repeatedly reads a live profile could manufacture its own cycle boundaries.

Two subsequent synthetic runs used minified JavaScript, an external TypeScript source map, 32 KiB mean allocation sampling and a single profile read at stop. Each recorded five natural major events and four complete intervals before the stop marker. The temporary function dropped its reference immediately. The held function kept a group of allocations through several iterations and released it periodically.

| Synthetic run | Minor events before stop | First complete interval, minor events | Held function, sampled MiB | Temporary function, sampled MiB |
|---|---:|---:|---:|---:|
| Omit objects discarded by minor GC | 81 | 13 | 97.81 | 0 |
| Include objects discarded by minor GC | 84 | 9 | 73.79 | 214.98 |

The last two columns cover only samples bracketed inside the first complete interval and before its last minor event. They are sampling estimates from **different** intervals. Zero means no qualifying samples. The counts validate that the filter can distinguish the two controls. Later samples in both runs resolved to their common caller alone. Keep that attribution at caller level. No game allocations, rates or leak estimates appear in this table.

### P1 measurement risk · Profiler stop can enter the GC totals

Lane B’s [survivor probe](https://github.com/Dsoto1/splitters/blob/8c1192eb4e4fc6790c74d9400272e1d5c074cc4a/tools/perf/client-perf.mjs#L745) launches two equal-duration operations concurrently. [The CDP steps](https://github.com/Dsoto1/splitters/blob/8c1192eb4e4fc6790c74d9400272e1d5c074cc4a/tools/perf/cdpSteps.mjs#L127-L169) stop sampling and tracing independently. The summary includes every main-thread major event without checking its reason. If sampling stops first, a profiler-induced pause can enter that summary.

**Independent control.** On each new synthetic page, allocate 50,000 small objects, keep them reachable and run a 25 ms counter to expose renderer activity. Use 8 KiB sampling with major discards included and minor discards excluded. Start both 500 ms operations concurrently with the same tracing categories and main-thread filter. In one of six fresh pages the only reported major event was a **12.629 ms** collection explicitly labeled `sampling profiler`. In six more fresh pages that ended tracing before stopping sampling, none appeared. A separate series of six trials per order reusing one active page recorded none in either order. Idle-page attempts without a renderer marker were unsuitable for this comparison. These short probes demonstrate possibility, without estimating frequency in a game.

**Recommendation for lane B.** Keep the event reason and raw time boundaries. Mark the end of the gameplay interval before stopping sampling and discard profiler collections from natural pause statistics. Exclude uncertain boundary events and disclose any gap between profiler and trace coverage. This small tooling change would protect the major count and maximum pause. Verify with both a quiet page and a real long-running cycle. Confidence is high in the Chromium mechanism. Impact on any specific recording is unknown.

**New workload check.** The [roster fixture](M1-INTEGRITY.md) rejected 26 adverse host cases before game measurement. Require direct readings for two assigned humans and 61 bots. Keep a 64-person control separate. The [browser trace reader](M1-FREEZE.md) is ready for device evidence. Its forced collection is a diagnostic control only.

### Game measurement to run

1. Repeat the [Phase 2 census](PHASE2-MEMORY.md) in local worker mode on `st_johns`, TDM, 63 total combatants, two real assigned seats, Medium, Sharp, 480 × 270, DPR 1, uncapped, governor off. Keep the local score-limit override and check live population, both input queues, phase, prewarm and pending items. Record any draw suppression. Keep the forced-GC census separate from the profile runs. Measure page heap, backing stores, identifiable distinct buffers and texture estimates separately.
2. Use the production build with matching local source maps. Enable the integrated recorder and trace page-thread GC alongside timestamp marks. Sample one uninterrupted window with [HeapProfiler.startSampling](https://chromedevtools.github.io/devtools-protocol/tot/HeapProfiler/#method-startSampling) retaining major discards and filtering minor discards. Repeat under the same setup with both discard classes included. Read heap usage separately. Stop sampling only after marking the end. Exclude all profiler or requested collections. Reject lost trace events or incomplete cycles.
3. Match the page process and thread to the marks. Take adjacent natural majors, count fully enclosed minor events and record before/after heap and cycle time. The profiler reports ordinals, without allocation timestamps. Bracket them with named, sampled marker arrays and trace marks. Exclude marker stacks, disclose their footprint and report inner and outer sample bounds near both edges. Use the last interior marker before the last minor to exclude allocations that may never have faced a minor collection.
4. Map the full recorded stack through the exact bundle maps. Publish sample counts, weighted bytes, rates, mapping coverage and unresolved frames. Separate application, engine and instrument stacks. Allocations still represented in the filtered cohort escaped minor reclamation. They may include direct old-space allocations and objects later freed by a major GC. This cannot prove promotion, permanent retention or the cause of the owner's M1 freeze.

## 2 · Per-camera depth queries

Repeat the [paired WebGL fixture](PHASE2-VISIBILITY.md) on the same population. Keep the two positions, two headings and seat reversal. Log actual eye transforms, viewports and input queues. For each camera observe [candidate filtering](https://github.com/Dsoto1/splitters/blob/051c48a5144a284e00f601dfa31e1ceec4780ca9/packages/client/src/game/meshSelection.ts#L32-L73), registered bodies, out-of-frustum bodies, omitted meshes, submitted families and render targets separately. A default switch alone cannot prove that either pass exercised culling.

Restore native GL draws for each sampled frame. Preserve the earlier five static families. Wait for both WebGL results and reject errors, incomplete pairs and the impossible pass-then-fail control. Report pass/pass, fail/pass and fail/fail counts and triangles per camera. Recheck `map_merged_128_-1:-1` by mesh name and topology in both orders. Use 278 of 1,686 only as the prior descriptive count. A different scene or pose prevents a direct savings estimate. The static query set excludes skinned meshes.

## 3 · Mounted route fit

The [mounted refresh](https://github.com/Dsoto1/splitters/blob/051c48a5144a284e00f601dfa31e1ceec4780ca9/packages/shared/src/bots/brain.ts#L5462-L5479) still runs clearance synchronously. The existing boarding check does not qualify. Require both a timer separating mounted clearance from pathfinding and an incremental periodic refresh.

Rebuild the [26-run replay](PHASE2-SIMULATION.md) using Jasper then Frost, 96 combatants, seeds 42, 41, 43, 44 and 45, ticks 301 through 1200 after 300 warm-up ticks. For both maps run spread first for 42 and 44, clump first for 41, 43 and 45. Repeat the Jasper 42 pair three times, spread first. Check mount 693 in the Jasper 42 clump case.

| Tick | Slot | Previous rays plus boxes | Interpretation |
|---:|---:|---:|---|
| 338 | 75 | 3,335 | Mounted decision |
| 459 | 75 | 3,001 | 121 ticks later |
| 580 | 75 | 3,247 | 121 ticks later |
| 885 | 28 | 3,167 | Entry, with 20.15 ms GC overlap |
| 1006 | 28 | 3,023 | 121 ticks later |

Compare independent query and time measurements with the new timer. Follow each check through completion, including calls charged, delay, invalidation, route progress and stalls. Publish raw and GC-screened tails. Separate first entry from periodic refresh. If the simulation diverges, record the first difference and analyze equivalent later events separately. Never score a missing event as zero work.

## 4 · Resource lifetime

[Raw texture path](https://github.com/Dsoto1/splitters/blob/051c48a5144a284e00f601dfa31e1ceec4780ca9/packages/client/src/game/scenarioVisuals.ts#L1709-L1725) · [Setup callback](https://github.com/Dsoto1/splitters/blob/051c48a5144a284e00f601dfa31e1ceec4780ca9/packages/client/src/frontend/frontEnd.ts#L1962-L1967) · [Setup panel](https://github.com/Dsoto1/splitters/blob/051c48a5144a284e00f601dfa31e1ceec4780ca9/packages/client/src/frontend/frontEnd.ts#L2312) · [Original controls](PHASE2-RETURNS.md)

**Detector check completed.** Replaying the stored Phase 2 observations flagged the leaked internal texture ID 53 and old setup screens 1 and 10. After the earlier listener intervention, the detector still flagged screen 10. It accepted the empty set after the second intervention. These were saved diagnostics from the old build. A synthetic control also exercised the page hooks with unrelated cache growth and missing-effect cases.

- **Texture pass condition.** In Low, 8+8 Maple Court TDM, confirm the actual unshaded surface, nonempty texture input and moving UV offsets. Compare engine IDs and scene owners before entry and after delayed disposal over warmed returns. Require zero extra effect-owned IDs. Investigate ambiguous IDs separately. Missing effects are inconclusive. Check field and gravity variants separately when applicable.
- **Setup pass condition.** Track weak references to each setup screen and panel through ten Custom match → Back visits and warmed match returns. At Home, after delayed collection checks, require zero old reachable screens and panels, no stale panel pointer, working Reduce flashing and successful setup re-entry. Distinguish a live current panel from an obsolete detached one.

Publish separate verdicts as fixes integrate. Shared production sources and lane branches remain untouched.
