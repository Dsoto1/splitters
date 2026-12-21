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

## Built (2026-12-19, lead's go): `wip/clumpperf-paired`

The one test file. The limit stays ×1.35. The rays (< 90 a tick on every seed), kills and steering checks stay at the
same rates, counted over the clumped copy's 480 measured ticks: more than 4 kills per 240 ticks and more than 4
steering thoughts a tick on seed 42.

**Same machine, the built test:**

| | Runs | Ratios | Mean ± sd |
|---|---|---|---|
| Alone | 10 | ×1.006, 1.002, 0.993, 1.010, 1.014, 1.017, 1.007, 1.024, 0.990, 1.009 | ×1.007 ± 0.010 |
| Under load (busy loops on 3 of 4 cores) | 5 | ×0.997, 0.977, 0.977, 1.031, 0.969 | ×0.990 ± 0.025 |

All 15 passed.

**It still catches a real rise.** Local copies only, not committed: a busy-wait of X ms was added to every clumped
tick, in the new test and in the old one, three runs each.

| Injected per clumped tick | New measure | Old measure |
|---|---|---|
| 0 ms | ×0.981, 1.008, 1.007 (sd 0.015) | ×1.280, 1.111, 1.268 (sd 0.094) |
| 1 ms | ×1.197, 1.217, 1.193 | ×1.416, 1.363, 1.362 |
| 3 ms | ×1.659, 1.640, 1.648: over the limit | ×1.774, 1.744, 1.691 |

- **Sensitivity:** the new measure rises +0.20–0.22 per ms of clumped-path cost a tick, about 1 over the spread
  copy's ~5 ms a tick; the old one +0.16–0.17.
- **Where it fails:** the new measure crosses ×1.35 at about 1.6–2 ms a tick, a real rise of about a third, which is
  the limit's meaning; 3 ms fails it every time.
- **The old measure** failed at 1 ms in 3 of 3, but its baseline alone spans ×1.11–1.28 here (×1.10–1.41 in the
  earlier runs), so a single run couldn't tell a 1 ms rise from a noisy second.
- **Noise against signal:** 1 ms moves the new measure by about 13 times its run-to-run sd; the old one by about
  1.7 times.

**Test time:**
- This machine: 62–71 s, was about 33 s.
- On CI: the old test took 36–61 s in `unit (2/3)`, whose job ran 6.6–9.5 min in the last 15 runs against a
  30-minute limit. The doubled test adds at most about a minute, so the shard stays near 10.5 minutes: nowhere near
  its limit.

**Not done here:** tightening the limit toward the true ×1.0. That's a separate proposal, after a week of CI numbers
from this measure.

## The limit moved to ×1.13 (lane B's lead, 2026-12-19)

Kept at ×1.35, the paired measure loosened the gate. The old test failed at +1 ms of clumped cost a tick (×1.36–1.42);
the new one passed there (×1.19–1.22) and failed only near +1.6–2 ms. The gate must catch at least what it caught
before. Derivation:
- the old limit's headroom over the clump's cost as CI saw it: 1.35 / 1.198 (CI's average, 180 runs) = 12.7 %;
- the paired measure reads the same code at about ×1.0, so the same headroom is ×1.13.

**The injection table again, at ×1.13** (`wip/clumpperf-paired` ee7aeeac4, three runs each):

| Injected per clumped tick | Ratios | Result |
|---|---|---|
| 0 ms | ×1.009, 1.009, 1.050 | pass 3 of 3 |
| 0.5 ms | ×1.081, 1.127, 1.104 | pass 3 of 3 |
| 1 ms | ×1.200, 1.194, 1.223 | **fail 3 of 3** |

**Flake margin:** all 21 local runs at 0 ms (10 alone, 5 under load, 6 in the injection tables) read ×0.969–1.050,
mean 1.004, sd 0.019. ×1.13 is 6.6 sd above that mean, less than the "11+ sd" from the 10 quiet runs alone: the ×1.050
run and the loaded runs widen it.
- 0.5 ms (about 10 % more clumped cost) came within 0.003 of the limit once. That is the gate's resolution, not a flake.
- CI's own spread for this measure is not measured yet: CI's runners scattered the old measure about as this machine
  did (sd 0.052 there against 0.094 here), so no worse is expected. It will show in a week of runs.
- If a CI run reads above ×1.10 with no clumped-path change, the first week's numbers decide before the limit does.
