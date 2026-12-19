# clumpPerf at its limit: noise in the measure, not slower clumps (2026-12-19)

Lane B's perf session, asked by lane B's lead. The test: `packages/shared/test/clumpPerf.test.ts`, "clumped 96-bot match
costs at most about a third more CPU a tick than spread out". Its limit is ×1.35, the summed clumped CPU a tick over
the summed spread-out CPU across seeds 41–45. The weapons session measured ×1.402 in a parallel prepush and ×1.322
alone on main 01dd9f772. The limit stays as it is; this note finds why the ratio sat near it.

## Answer

Clumps did not get slower. The measure is noisy, and it's biased upward by how it measures.

- **CI, every run since 12-15** (180 runs that ran the test, `2026-12-19-clumpperf/ci-ratios.csv`): mean ×1.198,
  standard deviation 0.052, p50 ×1.204, p90 ×1.264, p99 ×1.316, max ×1.345 (check/bot-inverter, 12-18). The
  per-day mean holds at ×1.19–1.21 from 12-15 to 12-19, with no drift. Older logs have expired.
- **The simulation is deterministic:** seed 42 gives 58 sight rays and 15 kills a tick in every CI run. The work is
  the same each time; only the timing moves.
- **Same code, this machine (4 cores), the test alone, three runs:** ×1.104, ×1.100, ×1.409. The third fails the
  limit. The same seed's spread phase took 4.38 ms of main-thread CPU a tick in one run and 8.32 ms in another.

## Why the measure is noisy

1. **Short windows.** Each phase is 240 ticks, 1–2 s of wall time, so one slow second on a shared machine moves a
   seed's ratio by 0.3 or more.
2. **Fixed order and different moments.** Spread is measured first, right after a 5 s warm-up; clumped comes after
   it, 8 s later in the match. The two phases see different JIT tiers and machine conditions, and different states
   of the match. Seed 41 averages ×1.52 on CI this way; measured at the same moment (below), it's ×0.82–0.90.
3. **Process CPU counts helper threads.** `process.cpuUsage()` includes V8's background compile and GC threads:
   30–60 % above main-thread CPU here (seed 41: 8.68 vs 5.51 ms), and varying run to run.

## A sound measure (proposed to the lead; not changed)

Paired and interleaved, per seed:
- two identical matches, one spread and one clumped;
- both warmed up 5 s, then both stepped 4 s after the clump;
- then 16 pairs of 30-tick blocks, alternating which match goes first;
- each block timed with main-thread CPU (`process.threadCpuUsage()`, Node 22).

The ratio is the summed clumped CPU over the summed spread CPU across the five seeds, as now. Prototype:
`2026-12-19-clumpperf/paired-probe.test.ts.txt`.

| On this machine, same code | Current measure | Paired measure |
|---|---|---|
| Alone, 5 runs (current: 3) | ×1.104, ×1.100, ×1.409 | ×0.964, ×0.978, ×0.988, ×1.018, ×0.991 |
| Under load (busy loops on 3 of 4 cores), 2 runs | ×1.058, ×1.126 | ×0.979, ×0.997 |
| Seed 41 across runs | ×1.32–1.57 (CI ×1.52 mean) | ×0.82–0.90 |

- **Steadier:** a range of 0.05 against 0.31, unaffected by load.
- **Lower:** the true clumped-to-spread cost reads about ×1.0, so the ×1.35 limit catches a real 35 % clump cost
  rise rather than a noisy second.
- **Cost:** one test about twice as long (two matches a seed; about 60 s against 33 s here).

The checks on sight rays (< 90 a tick), kills and steering for seed 42 stay as they are, on the clumped match.

Probe with thread CPU, wall time and per-seed numbers: `2026-12-19-clumpperf/threadcpu-probe.test.ts.txt`. Its GC
column read 0 throughout: the GC observer's entries arrive asynchronously and weren't flushed. Not used.
