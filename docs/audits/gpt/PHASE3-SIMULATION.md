# S04 · Mounted route timing and incremental checks

**19 December 2026 · [Phase 3](PHASE3.md) · [Phase 2 driver trace](PHASE2-SIMULATION.md#a-recurring-driver-cost) · [Tested main d6d5677b5](https://github.com/Dsoto1/splitters/tree/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4) · [S04 landing 7a6df0c22](https://github.com/Dsoto1/splitters/tree/7a6df0c22b58e369fdcc08b4a6f7315e1382384d)**

**Verified.** A driver now checks a replacement route over several ticks while following the last accepted route. The separate timer and query counter agree with independent observations. On the landing revision, the four original refreshes took eight ticks each. The fifth event was entry into the vehicle. Its previously validated boarding route was reused.

**Jasper still has slow ticks.** On the later main revision, 210 of 4,500 clumped ticks took over 16.67 ms, including 180 without a mounted check. Phase 2 recorded 54 overruns. The replay and host timings changed. The largest query bursts shrank. This comparison cannot attribute a change in overall timing to S04.

## Builds and method

GitHub main at selection was `d6d5677b5e77b224b8dd4c60667cfdcddb888ce4`. The [landing](https://github.com/Dsoto1/splitters/compare/7a6df0c22b58e369fdcc08b4a6f7315e1382384d...d6d5677b5e77b224b8dd4c60667cfdcddb888ce4) is an ancestor. Both include [body culling](https://github.com/Dsoto1/splitters/commit/051c48a5144a284e00f601dfa31e1ceec4780ca9), [the recorder and T01](https://github.com/Dsoto1/splitters/commit/2cde239039ad8f1387835462021891bc4bbacb27) and [the S04 implementation](https://github.com/Dsoto1/splitters/commit/c7a1cd08459fd4ae4492b276bb94f5e152967929). The [held tool](https://github.com/Dsoto1/splitters/compare/ba1713143cdcfebc6abdeed28e449d69b2348809...7a6df0c22b58e369fdcc08b4a6f7315e1382384d) is outside both histories. Checked the [default](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/perfSwitches.ts#L106-L119), [per-camera selection](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/view.ts#L1480-L1483), [camera counters](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/view.ts#L1531-L1538), [pending frame](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/perfProbe.ts#L169-L202) and [recorded frame](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/perfRecorder.ts#L274-L285). This simulation uses no renderer.

Two clean detached sparse builds in isolated scratch used the integrated shared package and server mesh reader. Verified checked-out bytes against the Git trees, reused the installed dependencies matching the frozen lockfile and checked all 112 distinct shot meshes requested by the two maps. Node 24.22.3, project tsx 4.23.15, Linux Xeon Platinum 8573C, two CPUs of quota and 8 GiB. Serial workloads. Local analysis could share the host. Cgroup throttling increased by 3.47 seconds over the 26 measured windows. These are simulation timings only.

- **Primary runs, 11:23:59–11:28:28 UTC.** Reused the [Phase 2 harness protocol](PHASE2-SIMULATION.md#reproduction-and-limits). Fresh 48v48 TDM, 96 normal bots in profile order, unlimited score and time, watchers 0 and 1, two snapshot streams encoded every second tick. After 300 warm-up ticks, time 301–1200 including step, respawn placement, event handling and snapshot work. Clump within 20 m using seed 7 initially and tick number on respawn.
- **Order.** Jasper then Frost Basin, seeds 42, 41, 43, 44, 45 on each. Spread then clump for even seeds and clump then spread for odd seeds. Second process with three more Jasper 42 pairs, spread first. Verified all 26 runs and 23,400 measured ticks against the saved run order.
- **Independent diagnostics, 11:28–11:30 UTC.** In separate Jasper 42 clump processes, traced each driver, route identity, boarding check, fit slice, ray, box and allowance debit. Also ran an extra clean, unwrapped Jasper 42 spread/clump pair on the landing main at 11:29:42–11:30:17 UTC to recover the two events absent from the later revision. None of these runs enters the primary totals. No branch candidate or lane benchmark output supplied the measurements.

## The five original events

On the landing revision both layouts matched all 900 Phase 2 tick rows on 16 workload counts. The clump trace also matched all 900 unwrapped counter dictionaries. This checks workload agreement within recorded fields. It cannot establish full state identity. All targets are on vehicle 693. Each driver searched once on the indicated tick. The counts come from the trace and the times from the unwrapped clump pair.

| Start · driver | Historical calls in one tick | First tick rays + boxes | Highest calls in any slice | Completion · total rays + boxes | First / total fit ms | First tick wall ms |
|---|---:|---:|---:|---|---:|---:|
| 338 · 75 | 3,335 | 303 + 112 | 436 | 345 · 2,493 + 842 | 1.040 / 9.817 | 16.233 |
| 459 · 75 | 3,001 | 303 + 106 | 420 | 466 · 2,247 + 754 | 1.468 / 10.429 | 9.385 |
| 580 · 75 | 3,247 | 307 + 112 | 460 | 587 · 2,428 + 819 | 3.877 / 11.195 | 20.859 |
| 885 · 28 | 3,167 | Reuse | — | Entered on a validated path | No new fit | 14.787 |
| 1006 · 28 | 3,023 | 305 + 116 | 433 | 1013 · 2,257 + 766 | 2.300 / 13.493 | 10.682 |

**Refresh.** Each of the four checks kept the previous route through seven pending ticks and installed the new route on success. The vehicle moved 1.66, 2.05, 1.86 and 1.41 m respectively during those windows. Total query counts matched the historical bursts. Work moved across ticks. Slot 75 drove from ticks 217–697 with 102.15 m net displacement. Slot 28 drove 885–1200 with 53.01 m net displacement and adopted another refresh at 1134.

**Boarding and entry.** Slot 28 spent 5,693 calls over a separate boarding check from ticks 794–836, including one deferral. At 885 the [reuse check](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/shared/src/bots/brain.ts#L5822-L5829) returned true for the same vehicle, goal, ground version and ten-point route, with under 0.001 m vehicle drift. The driver took the route, recorded one reuse and made no new mounted fit call. Phase 2 tick 885 had 20.15 ms of GC overlap. None of the five new landing start ticks overlapped recorded GC. Slot 75 also reused a check completed at 186 on entry at 217.

## Where the later replay changed

At d6d5677b5 the first observed Jasper 42 clump mismatch was tick 332, with four fire counts against five. Each of its four clump plays had 84 kills and 1,271 navigation queries against 93 and 1,492 previously. The independent trace matched every measured row of the current unwrapped run on all 16 workload counts and the mounted counters.

| Tick | Current driver and result | First rays + boxes | Fit ms at start | Tick wall ms |
|---|---|---:|---:|---:|
| 338 | 75 adopted at 345 after 3,335 calls | 303 + 112 | 1.794 | 26.374 |
| 459 | 75 adopted at 466 after 3,001 calls | 303 + 106 | 2.396 | 17.401 |
| 580 | 75 adopted at 588 after 3,678 calls in nine ticks | 294 + 108 | 3.887 | 27.080 |
| 885 | Vehicle empty, 28 engaging on foot | — | — | 9.406 |
| 1006 | Vehicle empty, 28 investigating on foot | — | — | 6.945 |

No GC overlap at these five indices. Slot 75 moved 104.59 m from 217 to 704. A later check begun at 701 was still pending on the final recorded driver tick at 704 after 1,681 calls. It gets no completion credit. The missing slot 28 events are divergent play and supply no cost estimate.

Across the 20 primary sweep cases only Jasper 45 matched the historical workload throughout both layouts. First differing ticks in seed order 42, 41, 43, 44, 45 were Jasper spread 305 / 303 / 350 / 478 / none and clump 332 / 310 / 321 / 308 / none. Frost spread 302 / 301 / 306 / 301 / 302 and clump 311 / 301 / 306 / 301 / 302. Compared kills, spawns, live combatants, projectiles, nav, navFail, navSearch, los, losShared, move, moveCoarse, botThink, botPerceive, botSteer, botDeferred and fire. All six repeats matched the corresponding current sweep layout on those counts.

## Timer, shared allowance and progression

[The timer](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/shared/src/bots/brain.ts#L5802-L5814) brackets `FitCheck.run`. [Boarding](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/shared/src/bots/brain.ts#L5757-L5779) and [mounted continuation](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/shared/src/bots/brain.ts#L5831-L5845) debit [the same allowance](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/shared/src/nav/index.ts#L1050-L1059). [The generator](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/shared/src/bots/vehicles.ts#L366-L394) finishes its current sample before yielding. [The match](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/shared/src/sim/match.ts#L2920) starts each tick with [400 calls](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/shared/src/sim/match.ts#L10485). The [regression guard](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/shared/test/mountedRefresh.test.ts#L18-L20) allows another 200 for a sample. This guard is a test threshold. The primary runs peaked at 483 mounted calls in one tick.

- **Independent accounting.** Wrapped the two physics methods inside each fit, compared deltas to the fit object, debit and mounted counters, and timed inside `run` and outside `runMountedFit`. All 69 mounted slices had matching rays plus boxes, calls and debits. Every recorded time fell inside those bounds. No path search occurred inside a fit. Aggregate inner / recorder / outer ms were 50.799 / 50.989 / 52.121 on current main and 60.589 / 60.906 / 61.424 at landing. Wrappers add overhead. Only unwrapped timings enter the tables.
- **Boarding.** All 203 executed boarding slices agreed on physical counts and debits, with zero mounted attribution. Peak combined debit was 468 calls in each trace. No tick in these traces charged both paths. At landing 15 boarding checks encountered 123 deferrals. Four passed, one failed and ten were abandoned. Competing claims on the vehicle and other invalidations are possible. Deferral alone does not prove starvation. Fairness under sustained mixed contention remains unmeasured.
- **Independent solo control on current main.** Jasper seed 42, vehicle 693, profile index 3 with exploration and item greed zero and tags empty, goal (−174.999, −1.09, 21.383). No opponents. Entry moved at most 0.0092 m over eight pending ticks, then adopted the first route at 10. Three refreshed routes were adopted at 131, 251 and 373. Net displacement from step 30 through step 423 was 95.83 m. Maximum 476 calls. Consuming the allowance just before the driver at 124 caused one deferral, zero new calls and the same pending object at 411 cumulative calls. It resumed with 420 more the next tick, adopted at 132 and reached the same final displacement.
- **Invalidation.** On separate pending refreshes at 124, changed the goal, incremented the navigation geometry version or removed the driver. All discarded the pending object without installing its candidate. Geometry invalidation charged zero on that tick and replanned with 411 calls at 125. The dismounted bot had no pending check at 125. These are synthetic controls.
- **Local regressions.** All 38 tests in [mountedRefresh](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/shared/test/mountedRefresh.test.ts), [botHeavyBudget](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/shared/test/botHeavyBudget.test.ts), [botVehicles](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/shared/test/botVehicles.test.ts), [vehicleRouteHull](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/shared/test/vehicleRouteHull.test.ts), [vehicleWedge](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/shared/test/vehicleWedge.test.ts) and [clumpPerf](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/shared/test/clumpPerf.test.ts) passed. The five-seed Riot Junction CPU ratio was 1.103 against the 1.35 ceiling. Another 39 tests in [tanks](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/shared/test/tanks.test.ts) and [tankBox](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/shared/test/tankBox.test.ts) passed, including driver and gunner resupply. Vitest 4.1.12 ran serially with one worker. All 77 tests passed by 11:32:48 UTC.

## Timing baseline

Wall times in ms. Each cell gives p95 / p99 / ticks over 1000/60 ms out of measured ticks. Quantiles use sorted index floor(p × n), capped at n−1. Screened rows exclude a recorded GC overlap or a wall minus thread CPU gap over 8 ms. GC entries came from the Node performance observer with two event-loop yields per run. This is a sensitivity check. It cannot remove every host or runtime effect.

| Five-seed sweep | Phase 2 raw | Current raw | Current screened | Current overruns with GC / large gap |
|---|---|---|---|---:|
| Jasper spread | 9.44 / 19.54 / 72 of 4500 | 12.00 / 18.83 / 67 of 4500 | 11.54 / 17.11 / 48 of 4409 | 10 / 11 |
| Jasper clump | 11.68 / 17.18 / 54 of 4500 | 16.35 / 28.71 / 210 of 4500 | 15.76 / 25.84 / 179 of 4388 | 19 / 14 |
| Frost spread | 6.03 / 8.65 / 14 of 4500 | 10.16 / 19.25 / 66 of 4500 | 9.80 / 17.82 / 53 of 4400 | 2 / 12 |
| Frost clump | 7.12 / 9.79 / 9 of 4500 | 11.94 / 17.34 / 51 of 4500 | 11.47 / 15.29 / 28 of 4379 | 8 / 17 |

GC and thread gaps can overlap. Phase 2 Jasper clump screened to 10.71 / 14.80 / 21 of 4369. Of the 179 current screened Jasper clump overruns, 153 had no mounted fit. Even the comparable Jasper 45 clump counts accompanied different tails, with p99 19.46 ms here versus 16.17 previously.

| Jasper 42 pair | Spread raw | Spread screened | Clump raw | Clump screened |
|---|---|---|---|---|
| Primary sweep | 16.44 / 24.04 / 40 of 900 | 15.91 / 23.63 / 34 of 878 | 25.26 / 37.77 / 134 of 900 | 24.09 / 36.22 / 125 of 875 |
| Repeat 1 | 11.25 / 16.03 / 5 of 900 | 11.14 / 14.79 / 2 of 876 | 17.18 / 21.02 / 56 of 900 | 16.08 / 19.58 / 37 of 874 |
| Repeat 2 | 8.55 / 10.70 / 0 of 900 | 8.25 / 10.11 / 0 of 882 | 12.27 / 17.44 / 10 of 900 | 11.75 / 15.49 / 7 of 876 |
| Repeat 3 | 8.29 / 12.42 / 2 of 900 | 8.13 / 11.62 / 2 of 882 | 9.55 / 12.44 / 4 of 900 | 8.66 / 10.62 / 0 of 875 |
| Landing control only | 11.01 / 16.14 / 8 of 900 | 10.56 / 14.99 / 4 of 877 | 17.34 / 28.84 / 59 of 900 | 16.05 / 20.66 / 36 of 858 |

Across the 26 primary runs, 654 of 23,400 ticks contained mounted work, with 248,458 calls, 104 refresh and four entry completions, plus nine reuses. Completion counters include failed checks. On active ticks the median / p95 / p99 mounted times were 1.207 / 3.289 / 5.804 ms. The maximum 29.113 ms was at repeat 2 clump tick 464, with 408 calls in a 162.041 ms tick overlapping 40.990 ms of GC and a 33.022 ms thread gap. Overlap applies to the whole tick. It cannot be assigned to the fit interval alone.

**Next.** Use these results as a simulation baseline for the separate integrated audit. The remaining performance question is why crowded Jasper fights run long, including ticks without a mounted fit. Compare matched workload counts, process order, GC and thread gaps before changing simulation frequency. No additional Phase 3 correction or replay is indicated by these checks. No hardware frame rate, cause on a specific device or deployment is established.
