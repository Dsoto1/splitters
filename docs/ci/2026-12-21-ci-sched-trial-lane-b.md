# CI-SCHED trial: lane B's flows (lane B, weapons session, 2026-12-21)

Lane A leads CI-SCHED and is the only writer of `e2e/shards.mjs`, the planner and `tools/ci/timings.mjs`. This
report reads CI only: no file of lane A's is edited.

Lane B's report, per full run, for its flows:
- planned against observed duration;
- first attempts missed;
- retries not started;
- deadline overruns;
- queue waits.

Scope:
- **Lane B's flows:** `split*` (split screen), `flashing*` (the flicker check), `warmvariants*`.
- **Bots:** they run as CI jobs (`bots`, `bots-scorecard`, `bots nightly`), not e2e flows. Their waits and times are
  in the per-run tables.

Files in `docs/ci/2026-12-21-ci-sched-trial-lane-b/`:
- `baseline-runs.md`: the per-run, per-flow and per-job tables.
- `baseline-per-flow.md`: each flow across the runs.
- The scripts:
  - `jobs.mjs` lists each attempt's jobs;
  - `logs.mjs` pulls each e2e job's flow lines;
  - `analyse.mjs` makes the tables.

## How it is measured

- **Planned:** the flow's seconds in `e2e/timings.json` at the run's own commit. A flow missing from it counts as 60
  s (`UNKNOWN_FLOW_S`).
- **Observed:** the job log's `FLOW <name> <PASS|FLAKY|FAIL> in N s (k attempts)`. It covers every attempt.
- **First attempt missed:** a flow with more than one attempt, or FLAKY or FAIL.
- **Retry not started:** run.mjs's `retry not started … (E2E_JOB_DEADLINE)`.
- **Deadline overrun:** an attempt that `ran into the e2e job's end`.
- **Not run (time up):** `not run, the e2e job's time is up`.
- **Queue wait:** the job's `created_at` to `started_at`, from GitHub's jobs API. A job is created when its needs are
  done, so this is time spent waiting for a runner.
- **Deadline margin:** `E2E_JOB_DEADLINE` minus the job's completion.
- **Re-runs:** a run's attempt 2 that re-ran only its failed jobs counts only those jobs. Jobs carried over from
  attempt 1 have the same start time and are left out.

To repeat this on any run, from this folder:

```bash
printf '<run id>\t<attempts>\n' > runs.tsv && node jobs.mjs runs.tsv jobs.json && node logs.mjs jobs.json e2e.json
```

```bash
node analyse.mjs jobs.json e2e.json <run id>/<attempt>
```

`analyse.mjs` maps a run id to its commit in `shaOf`, and reads `timings-<sha>.json`, saved with
`git show <sha>:e2e/timings.json`.

## Baseline: today's 16-shard full runs

| Run (attempt) | Branch, commit | Lane B flows | Planned s (sum) | Observed s (sum) | First attempts missed | Retries not started | Deadline overruns | Not run (time up) | Stopped by another shard | Queue wait per e2e job, min / median / max s |
|---|---|---|---|---|---|---|---|---|---|---|
| 50831083978 (1) | train-151228, 17ccd22545 | 37 | 9,530 | 10,940 | 0 | 0 | 0 | 0 | 0 | 806 / 1,378 / 1,915 |
| 50846408335 (1) | train-162846, 1f95d252cb | 35 | 8,700 | 9,185 | **1** (splitscreen6) | 0 | 0 | **2** (splitscreen8, splitsun) | 0 | 2 / 3 / 418 |
| 50846408335 (2), shard 7 re-run | same | 4 | 900 | 707 | 0 | 0 | 0 | 0 | 0 | 2 |
| 50863028423 (1) | train-175404, c4f91aa84d | 35 | 8,960 | 8,049 | 0 | 0 | 0 | 0 | 0 | 2 / 2 / 273 |
| 50872318856 (1) | main nightly (dispatch), f96af5d8ad | 35 | 4,485 (the 18 that ran) | 4,349 | **1** (splitlamps) | **1** (splitlamps) | **1** (splitlamps) | 0 | **17** | **1,109 / 3,710 / 4,917** |

### What happened in each lane B miss

**Train 162846, attempt 1, shard 7:**
- splitscreen6 failed both attempts: 1,221 s against 280 planned. This is RECUR-SS6, split-screen's stepped-drive
  check; the fix (A2, with split4) is in work.
- The shard's time was then up for splitscreen8 and splitsun: "not run, the e2e job's time is up, 81 s left".
- The re-run of shard 7 passed all four in 1,239 s.

**Main nightly 50872318856, attempt 1, shard 3:**
- splitlamps started its attempt with 140 s left, ran into the job's end, and its retry was not started: "the attempt
  took 141 s and the e2e job has 59 s left".
- The shard had run 2,469 s against 1,035 planned. Lane A's editorux took 937 s in it, so lane B's flow was the one
  left at the end, not the cause.
- With stop-on-failure on main, 10 other shards were stopped. 17 of lane B's flows have no result in that attempt.

**Train 151228:** its failure was progression in shard 15, not lane B's. Lane B: 37 flows, all on their first
attempt.

### Planned against observed, each flow across the full runs

Each flow has 3 to 5 observations. Full table: `baseline-per-flow.md`.

| Flow | Planned s | Observed s | Median / planned |
|---|---|---|---|
| splitpose | 150 | 598, 585, 599 | **3.99** |
| splitposeshadow | 120 | 364, 360, 556, 351 | **3.02** |
| splitposereverse | 270 | 596 | **2.21** |
| splitbeds | 300 | 636 | **2.12** |
| splitlamps | 80 | 282, 144, 127, 141 | **1.78** |
| splitscreen6 | 280 | 616, 1221, 313, 369 | **1.76** (two attempts in one run) |
| flashing13 | 270 | 444, 501, 231, 385 | 1.54 |
| splitsun | 100 | 149, 140, 140, 110 | 1.40 |
| flashing11 | 210 | 452, 281, 263 | 1.34 |
| warmvariants | 360 | 442, 506, 444, 401 | 1.23 |
| warmvariants2 | 360 | 445, 438, 288, 357 | 1.22 |
| … 26 more flows | | | 0.41–1.17 |
| splitscreen5 | 220 | 90, 91, 88, 98 | 0.41 (most over-planned) |

**Over plan:**
- 11 of lane B's 37 flows ran more than 20 % over their plan.
- The split-screen pose and scene family is under-planned by 2–4×: splitpose, splitposeshadow, splitposereverse,
  splitbeds and splitlamps, about 1,700 s a full run between them. Those are the flows that get squeezed when a shard
  is late.
- The older split-screen flows (splitscreen2, 3, 4, 5, 7, 9) are over-planned at 0.4–0.6×.
- So lane B's total looks about right (planned 8,700–9,530 against observed 8,049–10,940 a run), but it is in the
  wrong places.
- This matches lane A's 16:49 note: CI's own timings table has to move. Lane B doesn't shorten or weaken any flow to
  make it fit.

### Queue waits

- **Trains** 162846 and 175404 started their e2e jobs within seconds; the worst job waited 418 s.
- **Train 151228** waited 806–1,915 s per e2e job. It ran beside check runs at 15:12.
- **Main's dispatched nightly** (18:43) waited 1,109–4,917 s per e2e job (median 3,710 s). Its shards started up
  to 82 minutes apart, beside trains 175404 and the 19:xx checks.
- **bots, plan and build** waited 1–2 s in the trains.
- **The trial** (50879276956, created 19:20 UTC) was still queued at 21:15 UTC, behind main's attempt 2 of
  50872318856, which is also queued. Its queue wait will be the first number in its section below.

## Trial run 50879276956 (check/ci-sched-trial, 1e81761ed3)

Pending: the run was still queued at 21:15 UTC. This section gets the same tables when it completes, with:
- each lane B flow's planned seconds read from the trial commit's `e2e/timings.json` and planner;
- the shard count;
- the same five counts per attempt.

Then it is compared with the baseline, flow by flow: did the late flows move off the end of the slowest shards; were
first attempts missed; was any retry not started.
