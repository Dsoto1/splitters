# S04 · Why 96-bot ticks run long on St. Jasper’s

**Phase 2 · 15 December 2026 · [Status](STATUS.md) · [Original finding](AUDIT.md#finding-s04) · [Baseline](BENCHMARKS.md)**

**P1 for measurement · High confidence in the recurring workload, medium confidence in its contribution to tail latency.** The boarding check already spreads work over multiple ticks. An active driver follows a separate path on a periodic route refresh.

**Recommendation for lane A.** Keep general bot cadence unchanged. Investigate the driver’s periodic route clearance check. A separate probe found over 3,000 physics queries per selected tick from whichever bot was driving mount 693. Report fresh-process and repeated-match timings separately. A one-off tail measurement cannot establish a lasting capacity limit.

The phase 1 audit recorded clump p95 of 17.413 ms and 56 of 900 ticks over the 60 Hz budget. In this independent sweep, all five Jasper clump p95s were below budget, yet four seeds had at least one overrun even after screening. The highest raw p95 was 14.80 ms. Seed 42 fell from 28 overruns to zero across three consecutive repeats in a second process without a gameplay change. The timing varies with map, layout and process history. These measurements cannot assign causes to the earlier run.

## Five-seed sweep

Each cell gives wall p95, p99 in milliseconds and the count over 16.67 ms per 900 measured ticks.

| Seed | Jasper spread | Jasper clump | Frost spread | Frost clump |
|---:|---:|---:|---:|---:|
| 42 | 19.33 / 32.05 / 68 | 14.80 / 22.22 / 27 | 7.19 / 10.63 / 3 | 7.74 / 10.18 / 2 |
| 41 | 7.40 / 12.32 / 2 | 12.25 / 18.56 / 14 | 5.51 / 7.84 / 4 | 7.17 / 9.86 / 2 |
| 43 | 7.02 / 9.76 / 0 | 8.55 / 11.42 / 1 | 6.05 / 12.92 / 5 | 7.31 / 9.32 / 0 |
| 44 | 7.06 / 12.74 / 1 | 9.06 / 14.37 / 4 | 5.41 / 6.63 / 1 | 6.83 / 9.24 / 4 |
| 45 | 5.93 / 8.33 / 1 | 11.14 / 16.17 / 8 | 4.55 / 5.50 / 1 | 6.61 / 10.19 / 1 |

The pooled figures below include all 4,500 ticks per row. The last two columns separately show sensitivity to excluding ticks with any observed GC overlap or a wall minus thread CPU gap above 8 ms. All times are milliseconds.

| Layout | Median | p95 | p99 | Max | Over budget | Screened p95 / p99 | Screened over / total |
|---|---:|---:|---:|---:|---:|---:|---:|
| Jasper spread | 4.62 | 9.44 | 19.54 | 131.13 | 72 | 8.95 / 18.56 | 63 / 4,399 |
| Jasper clump | 6.09 | 11.68 | 17.18 | 142.06 | 54 | 10.71 / 14.80 | 21 / 4,369 |
| Frost spread | 3.35 | 6.03 | 8.65 | 152.17 | 14 | 5.81 / 7.77 | 9 / 4,411 |
| Frost clump | 4.33 | 7.12 | 9.79 | 71.78 | 9 | 6.94 / 9.26 | 5 / 4,398 |

Jasper clump was more expensive at the median on every seed. It generated 416 kills versus five in spread, 53.41 versus 0.64 counted sight rays per tick and 6,760 versus 966 calls timed by `NavWorld.findPath`. The first Jasper spread run alone contributed 68 of 72 over-budget ticks. Removing the first pair for a separate check leaves spread at p95 7.01 ms and four over budget, clump at 10.32 ms and 27 over in 3,600 ticks each. Frost ran second and produced fewer kills in clump (270). Neither ordering nor combat intensity was matched across maps.

## Same seed, same order

A separate process played the same Jasper seed 42 pair three times. The original sweep pair is shown for reference. Each entry is p95 / p99 / count over budget. The final column is the clump bot phase alone.

| Pair | Spread | Clump | Clump bot p95 (ms) |
|---|---:|---:|---:|
| Original sweep | 19.33 / 32.05 / 68 | 14.80 / 22.22 / 27 | 7.31 |
| Replay 1 | 9.67 / 14.71 / 3 | 13.96 / 20.28 / 28 | 6.70 |
| Replay 2 | 7.20 / 9.37 / 2 | 10.89 / 16.26 / 8 | 4.00 |
| Replay 3 | 6.57 / 11.12 / 1 | 8.70 / 12.08 / 0 | 3.38 |

Per-tick counts matched across all four plays of each layout for kills, spawns, live combatants, projectiles and 12 simulation counters including thinks, steering, deferrals, navigation and movement. This checks workload consistency only. It cannot certify full state equality. Clump had 93 kills and 1,492 timed path queries each time. Of 900 clump tick indices, 36 exceeded budget once, nine twice and three three times. None exceeded it every time. Process history and host variance are large enough to change the result of a single pass/fail test.

## What happened on the 54 Jasper clump overruns

- The simulation step alone exceeded budget on 43 ticks. Eleven more crossed the threshold after respawn placement, event queuing and snapshot work were included. A snapshot was the largest increase above a normal tick of that parity just twice.
- Bots showed the largest increase 33 times, players 10, mounts five and the projectile group four. Of the 54 ticks, 22 overlapped GC and 14 showed a CPU gap above 8 ms. Three had both flags. At seed 44 tick 582 the 142.06 ms wall interval had 38.20 ms of GC overlap and a 51.37 ms gap. Charging all 76.72 ms of the bot span to game logic would be unsafe. At seed 41 tick 576 the slowest recorded think lasted 70.30 ms in a 78.06 ms tick with 70.05 ms of GC overlap.
- Among the 21 unflagged overruns, bots led 14, players three, mounts three and the projectile group one. A 4 ms gap cutoff leaves 17 and a 12 ms cutoff leaves 24. Bots remain first under both cutoffs. Twelve of the 21 came from the first seed.
- Median bot time rose from 2.26 ms across all clump ticks to 10.24 ms on those 21, while median full thinks rose from 45 to 47 and counted sight rays fell from 52 to 49. The longest individual think timer exceeded 5 ms on seven. Across all bots combined, the `findPath` timer exceeded 1 ms just once. Other routing and physics queries can fall outside that timer.
- A separate class of slow ticks remains. At seed 45 tick 1061 the 32.53 ms tick had 11.70 ms in mounts, 11.11 ms in the projectile group and only 2.54 ms in bots. The nested physics commit timer reached 10.92 ms across the tick. The projectile group also covers drops, bullets, zones, boxes, statuses and ice. Its time cannot establish the cost of actor enumeration.

## A recurring driver cost

In the screened Jasper clump sweep, the single slowest think timer exceeded 5 ms on 18 ticks, including seven overruns. Thirteen of those 18 belonged to eight pairs exactly 121 ticks apart within the same seed. They spanned four seeds. Zero pairs were 120 or 122 ticks apart. Jasper spread had 11 pairs at 121 and Frost clump had zero. This is an exploratory comparison selected after looking at the data.

That spacing matches [`BotBrain.thinkMounted`](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/shared/src/bots/brain.ts#L5456-L5479). An active driver can refresh a route when the old one is **more than** two seconds old. At 60 Hz that is 121 ticks. It calls `findPath` and then runs `vehicleRouteFits` synchronously up to `FIT_AHEAD` (80 m). Only the former is in the nav timer. A bot still considering boarding uses [`carryOnFit`](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/shared/src/bots/brain.ts#L5392-L5406), which charges calls against the shared allowance of 400 per tick. See [the two fit paths](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/shared/src/bots/vehicles.ts#L345-L393) and [the tick budget](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/shared/src/sim/match.ts#L9970-L9977).

A separate seed 42 clump replay wrapped methods on the BotBrain, NavWorld and PhysicsWorld prototypes only during the five ticks below. It counted `PhysicsWorld.raycastHit` and `boxClear` calls whose nearest traced bot method was `thinkMounted`. The trace covered every full think on those ticks. All 900 ticks matched the original workload counters. Each driver invoked `findPath` once and `spendFit` zero times.

| Tick | Driver slot | Mount index | Rays | Boxes | Combined | Sweep wall (ms) | Sweep slowest think (ms) |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 338 | 75 | 693 | 2,493 | 842 | 3,335 | 27.04 | 13.30 |
| 459 | 75 | 693 | 2,247 | 754 | 3,001 | 20.02 | 11.36 |
| 580 | 75 | 693 | 2,428 | 819 | 3,247 | 19.42 | 10.59 |
| 885 | 28 | 693 | 2,361 | 806 | 3,167 | 37.57 | 30.79 |
| 1006 | 28 | 693 | 2,257 | 766 | 3,023 | 17.03 | 10.58 |

On each selected tick, one driver issued 7.5–8.3 times the entire boarding allowance. The 400-call allowance applies to boarding. The comparison illustrates scale. The measured counts cover the mounted decision and may include other queries within it. The two timing columns come from the original sweep, which recorded the maximum across bots without a slot ID. Tick 885 included 20.15 ms of GC overlap. The recurring call burst is verified. Its exact share of elapsed time and prevalence beyond these selected ticks remain open.

## Next steps for the existing owners

1. **Lane A bots and vehicles · medium effort, gameplay risk.** Separate mounted route fit counts and time from path search in the existing S03/S04 tooling. Compare the same seeds and tick indices. If the new timer confirms a material tail cost, try resuming only periodic refreshes with the existing `FitCheck` machinery while the old route is still usable. Never steer onto an unchecked route. Invalidate on changed goals, lost seats or changed geometry. Check boarding starvation, narrow passages, resupply, exits, stuck rates and route progress with `drivePerf.test.ts` plus the same replay. Require a lower p99 and fewer raw overruns across repeat blocks without regressions in these outcomes.
2. **Server benchmark owner · small effort, low runtime risk.** Preserve raw wall tails and publish first-pair and repeated-pair results separately. Rotate map and seed order across fresh processes on a stable runner. Compare per-tick counters and ordered events before interpreting a timing change. Keep the ratio and behavior checks in `clumpPerf.test.ts` and monitor absolute tails on both sides. Averages alone miss the observed spikes.

## Reproduction and limits

Tested runtime `066948e49c04dbc02879c09ba0fcf03947039b7f` from a checkout at `5db4818fd9e5cf19a09335f69f13f8f3dba42008` with documentation changes only. Linux Xeon Platinum 8573C VM, two CPUs of cgroup quota, 8 GiB memory limit, Node 24.22.3 with V8 13.6.233.17-node.63, frozen project dependencies and project tsx. No competing game browser or scheduled benchmark during timing. The host was shared, brief analysis work overlapped parts of the sweep and cgroup throttling occurred. The separate call probe ran under load. Only counts from that probe are used.

The stock command below exercises seed 42 from the repository root. [`benchMap`](https://github.com/Dsoto1/splitters/blob/066948e49c04dbc02879c09ba0fcf03947039b7f/packages/server/src/tools/bench.ts) hardcodes that seed. For the full experiment an external recorder used the same match construction and varied its third constructor argument. No runtime source changes.

```sh
pnpm bench 96 15 maps/st_johns.json maps/frost_basin.json \
  --mode=core.tdm --warmup=5 --viewers=2 --variants=spread,clump --spikes=16.6667
```

1. Run Jasper then Frost in a single process. For each map play seeds 42, 41, 43, 44 and 45 in order. For even seeds run spread then clump, reverse for odd. In a second process repeat the Jasper seed 42 pair three times.
2. Start fresh 48v48 TDM matches with normal bots, two watched bot slots, two snapshot streams, normal prop shapes, no extra NPCs or wire compression. After 300 warm-up steps, clump with `clumpArea(m,20)` and `clumpInto` seed 7, returning respawns to the fight. Measure ticks 301–1200 as fast as possible. The 1000/60 ms threshold measures budget exposure. It counts neither dropped updates nor rendered frames.
3. Reset `simProfile` before every step. Time `Match.step`, clump respawns plus event queuing, and snapshot creation plus encoding every second tick. Bracket wall time with `process.threadCpuUsage()`. Save counts and times after the interval. Retain rows in memory and yield twice after each run to collect GC entries. Recording can affect allocation and optimization.
4. Use sorted index floor(p × n), capped at n−1. Compare each span with its run median on the same even/odd tick parity. Recompute medians after screening. Include residual step time and both outer spans. Count the largest increase once per slow tick. Keep nested timers separate. `packages/shared/src/sim/match.ts` lines 2574–2619 define the laps. Lines 2869–2955 time a full think starting before view construction and possible steering fallback.
5. Intersect each `perf_hooks` GC interval with the measured wall interval. Flag any overlap. Also flag wall minus thread CPU above 8 ms because CPU readings were often quantized near 4 ms. Flags can overlap. Screening checks sensitivity only. Neither measurement tells how long GC blocked the thread, why a wait occurred or whether JIT compilation contributed.
