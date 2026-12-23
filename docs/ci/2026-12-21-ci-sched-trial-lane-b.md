# CI-SCHED trial: lane B's flows (lane B, weapons session, 2026-12-21)

**Correction, 22:00 UTC.** The first version (21:15) read "planned" from the committed `e2e/timings.json`. CI doesn't
plan from that file while a newer `e2e-timings` artifact exists. So its claims that splitpose ran 3.99× over plan,
splitposeshadow 3.02×, splitlamps 1.78× and that 11 flows were under-planned **were wrong**: CI already knew those
times. Observed times, misses and queue waits were right. The tables here are redone.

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
- `baseline-runs.md`: the per-run, per-flow and per-job tables (the baseline, main's attempt 2 and the check run).
- `baseline-per-flow.md`: each flow across the runs.
- `trial-50911611033.md`: the trial's first run.
- The scripts:
  - `jobs.mjs` lists each attempt's jobs;
  - `logs.mjs` pulls each e2e job's flow lines;
  - `tables.mjs` rebuilds the plan's table;
  - `analyse.mjs` makes the tables;
  - `retryroom.mjs` counts the flows a retry would not have fitted.

## How it is measured

- **Planned:** the flow's seconds in the table the run's plan really used: the newest `e2e-timings` artifact of an
  earlier run (the plan log names it), not the committed `e2e/timings.json`. `tables.mjs` rebuilds it from that run's
  timings job log (`old → new s`). Each shard's sum matches the minutes CI's own plan printed, but for one shard
  (50846408335 10/16, 1 min off: progression isn't in the source log, so the committed value stands in).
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

`tables.mjs <run/attempt> <source run's timings job log> <committed table> plan-table-<run>-<attempt>.json` makes the
planned table `analyse.mjs` reads.

## Baseline: today's 16-shard full runs

| Run (attempt) | Branch, commit | Lane B flows | Planned s (sum) | Observed s (sum) | First attempts missed | Retries not started | Deadline overruns | Not run (time up) | Stopped by another shard | Queue wait per e2e job, min / median / max s |
|---|---|---|---|---|---|---|---|---|---|---|
| 50831083978 (1) | train-151228, 17ccd22545 | 37 | 8,909 | 10,940 | 0 | 0 | 0 | 0 | 0 | 806 / 1,355 / 1,915 |
| 50846408335 (1) | train-162846, 1f95d252cb | 35 | 8,702 (the 33 that ran) | 9,185 | **1** (splitscreen6) | 0 | 0 | **2** (splitscreen8, splitsun) | 0 | 2 / 3 / 418 |
| 50846408335 (2), shard 7 re-run | same | 4 | 1,028 | 707 | 0 | 0 | 0 | 0 | 0 | 2 |
| 50863028423 (1) | train-175404, c4f91aa84d | 35 | 8,632 | 8,049 | 0 | 0 | 0 | 0 | 0 | 2 / 2 / 273 |
| 50872318856 (1) | main nightly (dispatch), f96af5d8ad | 35 | 4,193 (the 18 that ran) | 4,349 | **1** (splitlamps) | **1** (splitlamps) | **1** (splitlamps) | 0 | **17** | **1,109 / 3,428 / 4,917** |
| 50872318856 (2), 9 shards re-run | same | 19 | 3,400 (the 14 that ran) | 4,314 | **1** (splitpose) | **1** (splitpose) | **1** (splitpose) | 0 | **5** | 66 / 2,005 / 3,406 |

### What happened in each lane B miss

**Train 162846, attempt 1, shard 7:**
- splitscreen6 failed both attempts: 1,221 s against 485 planned. This is RECUR-SS6, split-screen's stepped-drive
  check; the fix (A2, with split4) is in work.
- The shard's time was then up for splitscreen8 and splitsun: "not run, the e2e job's time is up, 81 s left".
- The re-run of shard 7 passed all four in 1,239 s.

**Main nightly 50872318856, attempt 1, shard 3:**
- splitlamps started its attempt with 140 s left, ran into the job's end, and its retry was not started: "the attempt
  took 141 s and the e2e job has 59 s left".
- The shard had run 2,469 s against about 1,850 planned. Lane A's editorux took 937 s in it, so lane B's flow was the
  one left at the end, not the cause.
- With stop-on-failure on main, other shards were stopped. 17 of lane B's flows have no result in that attempt.

**Main nightly 50872318856, attempt 2** (failure; the 9 shards that hadn't passed). Of the 17 flows without a result:
- **11 passed**, each on its first attempt: flashing3, 5, 8, 9, 11, flashingSplit4, splitscreen, splitscreen4, 6, 8,
  splitwater. splitlamps, which failed in attempt 1, also passed (157 s).
- **1 failed: splitpose**, shard 4, on the deadline. It started with 875 s left and was cut at 878 s, still drawing: its
  first three checks had passed (the last at about 694 s). It took 585–599 s in the four runs where it finished, so
  this runner was slow for it (619 s planned). No check of its own is seen failing. Its retry was not started (58 s
  left).
- **5 have no result again**, stopped by that failure: flashing4, flashingSplit2, splitscreen3, splitscreen7,
  splitscreen11. So main f96af5d8ad has no result for these five in this run.

**Train 151228:** its failure was progression in shard 15, not lane B's. Lane B: 37 flows, all on their first
attempt.

### Planned against observed, each flow

All runs here, the check run included; most flows have 5 observations. Full table: `baseline-per-flow.md`.

| Flow | Planned → observed s | Median observed / planned |
|---|---|---|
| splitbeds | 368 → 636 | 1.73 (one run only) |
| splitposereverse | 359 → 596 | 1.66 (one run only) |
| flashing3 | 206 → 167, 187 → 263, 225 → 202, 214 → 270, 214 → 322 | 1.26 |
| flashingSplit3 | 252 → 381, 317 → 214, 266 → 203, 235 → 295, 235 → 375 | 1.26 |
| splitscreen6 | 353 → 616, 485 → 1,221 (two failed attempts), 485 → 313, 399 → 369, 384 → 319, 384 → 599 | 1.24 |
| splitscreen9 | 105 → 132, 119 → 91, 105 → 135, 120 → 91, 120 → 145 | 1.21 |
| flashingSplit4 | 255 → 240, 248 → 310, 279 → 244, 262 → 323, 262 → 316 | 1.21 |
| the other 30 | | 0.83–1.19 |
| splitpose, for comparison | 781 → 598, 690 → 585, 638 → 599, 619 → 878 (cut), 619 → 599 | 0.94 |

- **The plan is about right for most of lane B's flows.** 7 of 37 have a median over plan by more than 20 %, two of
  them from a single run; none is under by more than 20 %.
- **What moves is the same flow from run to run**: flashing11 took 235–452 s, splitscreen6 313–616 s when it passed.
  A better average can't plan for that; room at the end of the shard can.
- **Both of main's lane B failures were that**: a flow late in its shard, no time left, no retry.

### Queue waits

- **Trains** 162846 and 175404 started their e2e jobs within seconds; the worst job waited 418 s.
- **Train 151228** waited 806–1,915 s per e2e job. It ran beside check runs at 15:12.
- **Main's dispatched nightly** (18:43) waited 1,109–4,917 s per e2e job (median 3,428 s). Its shards started up
  to 82 minutes apart, beside trains 175404 and the 19:xx checks.
- **bots, plan and build** waited 1–2 s in the trains.

## Run 50879276956 (check/ci-sched-trial, 1e81761ed3): success, attempt 1

**This run did not test the trial's 20 shards.** Its plan log says: `standard: up to 16 shards, no retry reserve
(CI-SCHED-a has no window yet)`. The window is opened just before landing (`tools/ci/shardTrial.mjs --start`), so the
check planned as today. It shows the trial's code passes with the window shut, and adds one more 16-shard run to the
baseline. **There is no measurement yet of what 20 shards and the retry reserve do.** That needs a full run planned
inside the window.

**Every number in this section is one run only.**

| Lane B flows | Planned s | Observed s | First attempts missed | Retries not started | Deadline overruns | Not run (time up) | Stopped by another shard | Queue wait per e2e job, min / median / max s |
|---|---|---|---|---|---|---|---|---|
| 35 | 8,348 | 9,405 (1.13×) | 0 | 0 | 0 | 0 | 0 | 1,559 / 2,650 / 4,399 |

- **Shards:** 16, planned 1,524–1,534 s each; ran 1,156–2,274 s. The least time left before the deadline was 249 s
  (shard 2).
- **A retry would not have fitted everywhere:** shard 13 ended with 277 s left and holds splitscreen6 (599 s), so a
  failure there late in the job would have had no retry. The reserve is meant for that case.
- **Queue:** plan waited 992 s, build 690 s, bots 1,714 s. The e2e jobs waited 26–73 min beside main's attempt 2 and
  the other checks. At 20 shards a full run asks for 4 more runners, so this is the number to watch.

Per flow and per job: `baseline-runs.md`.

## Trial run 1: 50911611033 (check/train-20261221-221154, 34cdd76ad), success, attempt 1

**The first full run planned inside the window. It is one run**, with its own changes and its own runners, and it ran
beside corefeel2's re-run (50895310579) and the 0.12.0 release check (50912461192), so its queue numbers are not the
trial's alone. The release check planned 16 shards (its main had no trial) and isn't a trial run.

Its plan log: `CI-SCHED-a trial: up to 20 shards, a retry reserved beside each flow estimated at 400 s or more (planned
+ retry within 2300 s), until 2026-12-28T22:11:36Z`. All 20 shards were planned at about 22 min.

| Lane B flows | Planned s | Observed s | First attempts missed | Retries not started | Deadline overruns | Not run (time up) | Stopped by another shard | Queue wait per e2e job, min / median / max s |
|---|---|---|---|---|---|---|---|---|
| 35 | 9,540 | 8,968 (0.94×) | 0 | 0 | 0 | 0 | 0 | 190 / 474 / 1,801 |

No flow of either lane needed a second attempt, so **the retry reserve wasn't used**. What can be measured is whether
it was there.

### Room for a retry at the end of each shard

A flow counts here if a repeat as long as its own run would not have fitted after the shard's last flow
(`retryroom.mjs`, with run.mjs's rule of 60 s to spare).

| Run | Shards | Time left, min / median s | Flows without room for a retry | Shards with such a flow |
|---|---|---|---|---|
| 50831083978/1 | 16 | 56 / 947 | 24 of 129 | 6 |
| 50846408335/1 | 16 | 75 / 1035 | 9 of 127 | 3 |
| 50863028423/1 | 16 | 392 / 1100 | 6 of 127 | 4 |
| 50879276956/1 | 16 | 249 / 686 | 16 of 127 | 8 |
| 50911611033/1 | 20 | 759 / 1292 | 0 of 127 | 0 |

The last row is the trial. In every 16-shard run some flows had no room; here none did, and the tightest shard (8/20)
still had 759 s.

### Cost

| Run | Shards | Runner minutes, whole run | of it e2e | Longest e2e job | Queue wait, median / max s | Run created to last job done |
|---|---|---|---|---|---|---|
| 50831083978 | 16 | 551 | 468 | 41 min | 1,378 / 1,915 | 70 min |
| 50846408335 (1), failed | 16 | 513 | 426 | 41 min | 3 / 418 | 46 min |
| 50863028423 | 16 | 499 | 417 | 36 min | 2 / 273 | 46 min |
| 50879276956 | 16 | 562 | 467 | 38 min | 2,872 / 4,399 | 145 min |
| **50911611033, trial** | **20** | **519** | **438** | **29 min** | 474 / 1,801 | 60 min |

- **Runner minutes:** inside the 16-shard runs' range (499–562). No sign that four more jobs cost more; one run can't
  show a small difference.
- **Longest job:** 29 min against 36–41.
- **Queue:** 14 of the 20 e2e jobs started within 13 min; the other six waited 21–30 min. That is where 20 shards could
  cost time when other runs are going. This run can't separate it from the two runs beside it.
- **Whole run:** 60 min, slower than the two trains that had the runners to themselves (46 min) and faster than the two
  that queued (70 and 145).

### Lane B's flows against plan

- **Longest over plan:** splitscreen10 1.49, flashing5 1.45, splitsun 1.43, flashingSplit4 1.39, flashing11 1.36.
- **splitpose** was planned at 826 s and took 595: the estimate still carried main's slow, cut run.
- Whole shards ran within 0.77–1.31 of plan (16-shard runs: 0.68–1.58).

Per flow and per job: `trial-50911611033.md`. (Its shard 2 reads 956 s planned because sceneretention has no measured
time in the source log and `analyse.mjs` counts it as 60 s; CI's own plan had the shard at about 22 min.)

**So far:** the reserve does what it was built for, at no visible runner cost. Not known yet: the queue cost on a busy
evening, and a real retry running inside the reserve.

## The window so far: 21 full runs, measured 00:30 UTC, 23 Dec 2026

Every full run planned on the trial from 21 Dec 22:12 UTC to 23 Dec 00:01 UTC, both lanes' and all flows, beside the six
full runs on 16 shards (the baseline's five and the 0.12.0 release's first check). First attempts only: a re-run repeats
just what failed. All rows: `window-so-far.md`.

| | 20 shards, 21 runs | 16 shards, 6 runs |
|---|---|---|
| Flows with a result (lane B's) | 2,706 (771) | 733 (195) |
| Needed a second attempt, or failed | 10 (8 passed on the second; `story` and `splitscreen6` failed) | 6 |
| **Retries not started** | **1** | **3** |
| **Deadline overruns** | **0** | **2** |
| **Flows left out because the time was up** | **0** | **2** |
| Flows a repeat would not have fitted for, after their shard's last one | 47 (1.7 %) | 78 (10.6 %) |
| Longest e2e job, min / median / max | 29 / 32 / 40 min | 36 / 41 / 41 min |
| Whole run, min / median / max | 42 / 50 / 104 min | 46 / 71 / 145 min |
| Runner minutes, min / median / max | 519 / 557 / 621 | 499 / 543 / 562 |

- **The one retry that wasn't started:** `splitscreen6` on the first fixes-b check (50975105983, shard 15). Its attempt took
  852 s, twice the 7 minutes the shard kept in reserve for it, and 867 s were left; run.mjs wants 60 s to spare. So the
  reserve holds for a flow that takes as long as planned, not for one that fails slowly.
- **The queue still decides how long a run takes.** The three longest (85, 94 and 104 minutes) ran beside each other on
  22 Dec from 04:47 UTC, up to four runs at once. The other 18 took 42 to 60 minutes. The old runs had the same trouble
  (145 minutes in the worst), so the two whole-run rows don't compare the plans by themselves.
- **Runner minutes:** the median is 14 higher; the suite has also grown (127 to 131 flows).
- **`splitpose`, lane B's longest flow, varies most:** 595 s in the trial's first run, 1,036 s in the last (618 planned).
  SPLITPOSE-TIME is in QUEUE.

To repeat it, with the newer runs added to `window-runs.tsv`: `node jobs.mjs window-runs.tsv jobs.json && node logs.mjs
jobs.json e2e.json && node trial.mjs window-runs.tsv jobs.json e2e.json`. The closeout is due when the window ends, 28 Dec
22:11 UTC.

## Next

The same tables for each further full run inside the window, to 28 December.
