# CI-SCHED-a: 20 e2e shards for full suites, a seven-day trial

Owner approval (2026-12-21, GPT MASTER.md "CI-SCHED-a"): for seven days, up to 20 shards on full suites, with retry
capacity reserved for flows estimated at 400 s or longer. Deadlines, assertions, retry limits, the four-check ceiling
and landing turns are unchanged. Back to 16 and the prior retry planning after seven days unless renewed. Evidence:
docs/ci/2026-12-21-shard-scheduling.md (on `wip/ci-sched-review`; 17 full runs, 272 shards). Lane A writes
`e2e/shards.mjs` for the trial; the timing-table fill (`timings.mjs fill`, same review branch) is separate and not here.

## Activation and expiry

| | |
|---|---|
| Config | `docs/ci/shard-trial.json`: `from`, `until` (UTC, written out), `maxShards` 20, `retryReserveFrom` 400, `retryBudgetS` 2,300 |
| Activation | `from`: set by the lead right before landing, `node tools/ci/shardTrial.mjs --start` (from = now, until = from + 7 days). Committed empty: until then every plan is the standard one. |
| Expiry | `until` = `from` + 7 days. From that second the planner is the standard one again (16 shards, no reserve); no code change, no push needed. Renewal is the owner's call and writes a new window. |
| Guards | A window longer than 7 days, `until` not after `from`, a non-UTC or bare-date time, `maxShards` outside 17-20 or a budget past the deadline doesn't read: standard plan, and the plan line says why. |
| Seen in | the plan job's log and summary: `Shard plan: CI-SCHED-a trial: up to 20 shards, … until <until>` or `Shard plan: standard: up to 16 shards, no retry reserve (<why>)`; trial shard lines add `+N min retry reserve`. `node tools/ci/shardTrial.mjs` prints the state. |
| Activated / expires | from 2026-12-21T22:11:36Z until 2026-12-28T22:11:36Z (opened by the lead as lane A's train was put together; landed in main 387b53f15 at 23:13 UTC, 2026-12-21; first full run on 20 shards: 50911611033) |

## What the planner does

- **Which plans.** A full plan: `select.mjs`'s selection is the whole suite (`sel.full`) and nothing was carried over
  from a red run (a carried run is a partial plan). Nightly, tags and Run workflow are full too. Partial plans: exactly
  the standard planner (tested byte-identical).
- **Up to 20 shards.** Same search as before (fewest shards whose longest is within max(300 s, longest flow)); a full
  suite (~25,000 s) never meets 300 s, so it takes all 20.
- **Retry reserve.** Flows are packed longest first, each to the least-loaded shard (as before), but a shard holding a
  flow estimated at ≥ 400 s only takes a flow while its planned seconds plus that long flow's estimate (one retry, of
  its longest such flow) stay within `retryBudgetS` = 2,300 s (the 42-minute `E2E_JOB_DEADLINE`, 2,520 s, less the
  longest runner set-up seen, 215 s). If no shard can, the flow goes where planned + reserve ends lowest (nothing is
  dropped). Defined in `assignTrialShards`, `e2e/shards.mjs`.
- **A first version balanced planned + reserve instead** (each long flow's estimate counted as load). Replayed on the
  sample it spent the 4 extra shards on reserves: longest shard 1,488-1,715 s, no lighter than at 16. Dropped before
  landing (commit b6b31315e).
- Unchanged: `E2E_JOB_DEADLINE` and the 45-minute job timeout, `E2E_RETRIES=1` and run.mjs's retry rule, assertions,
  the 300 s target, the timings table and its refresh, `e2e/run.mjs`'s own `E2E_SHARD` (local) packing.
- Tests: `tools/ci/test/shardTrial.test.mjs` (window, guards, mode line, ≤ 20 shards when active, byte-identical to
  main's planner after `until`, before `from`, with no or a bad file, and for partial plans; reserve fits the budget;
  determinism; `--start`).

## Replay: the 17 sampled full runs at 16 (standard) and 20 (trial)

Inputs per run: the flows of its plan (plan log), the estimates its plan used (the timings job's "old" values; for a
flow that didn't pass, the source run's merged table, else main's committed table), and the measured time of every flow
on CI (each attempt separately: attempt 1 to its `RETRY` line, then the retry). A flow cut or never run: its estimate ×
its shard's median measured/estimate ratio. Each replayed shard is then run through run.mjs's rules: 48 s set-up (the
median seen), 2,520 s to the deadline, a retry only if attempt 1 took less than the time left. Planned times include
the table's 15 s start-up. Seconds.

Columns: **longest** = the plan's longest shard; **over (lost)** = shards that hit the deadline (flows cut, not run or
retry not started); **slow** = the longest shard on the slowest runner seen (215 s set-up + 1.75 × planned; > 2,520
busts); **retry fits** = every shard with a ≥ 400 s flow has 215 + planned + that flow ≤ 2,520; **+reserve** = the
largest planned + reserve of a shard with a long flow.

| Run | flows / ≥ 400 s | 16: longest | 16: over (lost) | 16: slow | 16: retry fits | 20: longest | 20: +reserve | 20: over (lost) | 20: slow | 20: retry fits |
|---|---|---|---|---|---|---|---|---|---|---|
| 50662746118 | 124 / 7 | 1,425 | 0 (0) | 2,709 | yes | 1,140 | 2,009 | 0 (0) | 2,211 | yes |
| 50684626271 | 124 / 9 | 1,439 | 0 (0) | 2,734 | yes | 1,162 | 1,981 | 0 (0) | 2,249 | yes |
| 50689805619 | 124 / 11 | 1,499 | 0 (0) | 2,839 | yes | 1,208 | 1,991 | 0 (0) | 2,330 | yes |
| 50717844819 | 124 / 9 | 1,490 | 0 (0) | 2,823 | yes | 1,200 | 1,960 | 0 (0) | 2,316 | yes |
| 50736756645 | 124 / 11 | 1,496 | 0 (0) | 2,834 | yes | 1,207 | 1,904 | 0 (0) | 2,328 | yes |
| 50748975234 | 124 / 13 | 1,512 | 0 (0) | 2,862 | yes | 1,220 | 1,955 | 0 (0) | 2,351 | yes |
| 50761277953 | 124 / 13 | 1,571 | 0 (0) | 2,965 | no | 1,265 | 2,061 | 0 (0) | 2,429 | yes |
| 50766295380 | 124 / 9 | 1,560 | 1 (1) | 2,946 | no | 1,258 | 2,120 | 0 (0) | 2,417 | yes |
| 50766295380 (attempt 2) | 124 / 9 | 1,555 | 0 (0) | 2,937 | no | 1,253 | 2,104 | 0 (0) | 2,408 | yes |
| 50769220530 | 127 / 11 | 1,628 | 0 (0) | 3,065 | no | 1,314 | 2,162 | 0 (0) | 2,515 | yes |
| 50774388445 | 124 / 9 | 1,555 | 0 (0) | 2,937 | no | 1,253 | 2,106 | 0 (0) | 2,408 | yes |
| 50784851012 | 127 / 13 | 1,582 | 0 (0) | 2,984 | no | 1,274 | 2,088 | 0 (0) | 2,445 | yes |
| 50799015848 | 127 / 16 | 1,608 | 1 (2) | 3,030 | no | 1,296 | 2,039 | 0 (0) | 2,484 | yes |
| 50799015848 (attempt 2) | 127 / 16 | 1,608 | 0 (0) | 3,030 | no | 1,296 | 2,039 | 0 (0) | 2,484 | yes |
| 50817170895 | 127 / 13 | 1,567 | 0 (0) | 2,958 | no | 1,260 | 2,025 | 0 (0) | 2,421 | yes |
| 50817365839 | 129 / 13 | 1,574 | 0 (0) | 2,970 | no | 1,268 | 2,027 | 0 (0) | 2,435 | yes |
| 50831083978 | 129 / 10 | 1,549 | 1 (1) | 2,926 | no | 1,245 | 2,025 | 0 (0) | 2,394 | yes |
| **All 17** | | 1,425-1,628 | **3 (4)** | 17 of 17 bust | 11 of 17 no | **1,140-1,314** | 1,904-2,162 | **0 (0)** | 0 bust (max 2,515) | 17 of 17 |

- At 16 the replay reproduces the three deadline busts of the sample (50766295380 10/16, 50799015848 6/16,
  50831083978 15/16). Its packing equals the real plan in 11 of 17 runs; in the other 6 the reconstructed estimates
  differ slightly from the table the plan read (flows that didn't pass), so the shards differ a little.
- At 20 no replayed shard hits the deadline, the longest shard is 19-20 % shorter, and every long flow keeps room for
  its retry on a normal runner.
- **Limits of the replay.** A flow keeps its measured time wherever it moves, so a slow runner's flows stay slow on
  their new shards; really a slow runner slows whatever shard it gets. The "slow" column is the other bound: the
  slowest runner seen (1.75×) on the longest shard just fits at 20 (2,211-2,515 s) and never at 16. Two retried long
  flows on the same shard, or a long flow that fails twice at its p90 time (warmvariants 1,388 s for two attempts
  against a 360 s estimate), can still bust; deferring retries to the end of the shard is lane B's (`e2e/run.mjs`).
- **Cost.** Per e2e job, the time that isn't flows (set-up, report, artifacts) was median 56 s, p90 116 s (the 272
  sampled jobs): 4 more shards add ~4-8 runner-minutes to a full run of ~443 e2e runner-minutes (1-2 %). They also take
  4 more of the 20 runner slots the repo gets at once: one full run now fills them all, so overlapping runs queue more.
  That is what the queue-time comparison below watches.

Replay scripts and data (not committed): the review's run list; per run `gh api …/actions/runs/<id>/attempts/<n>/jobs`
and each plan, e2e and timings job's log (`gh api …/actions/jobs/<id>/logs`), then the planner imported from this
branch (`planShards` at 16, `planTrialShards` at 20 with reserve 400 s and budget 2,300 s).

## Baseline at 16: the last 7 days

Window: CI (ci.yml) runs created 2026-12-14 19:00 → 2026-12-21 19:00 UTC: 408 runs (399 push, 8 schedule, 1
workflow_dispatch; 321 on check branches incl. trains, 87 on main), every attempt. "Full" = the plan job's log says
`Full suite: yes` (301 runs; 19 said no; the rest skipped as already green).

| Measure | Baseline (all runs) | of it, full runs | Where it comes from |
|---|---|---|---|
| E2E jobs | 5,746 (5,714 logs read) | 5,588 | the runs' jobs (`gh api …/runs/<id>/attempts/<n>/jobs`), every attempt, cancelled ones included |
| Flow runs | 38,679 | 38,541 | `FLOW x PASS/FLAKY/FAIL` lines in the e2e logs |
| Missed first attempts | 329 | 329 | `RETRY x (attempt 2)` lines plus `retry not started` lines |
| Retries that never started | 12 | 12 | `RETRY x: retry not started` lines (all for want of time before `E2E_JOB_DEADLINE`) |
| Deadline overruns (jobs) | 15 | 15 | jobs with a `LIMIT x:` line (cut at the deadline), a flow `FAIL in 0 s` (never run), a retry refused for the time left, or "exceeded the maximum execution time" |
| Runner minutes, all jobs | 164,179 | 162,235 | sum of each job's completed − started |
| Runner minutes, e2e | 133,968 | 133,239 (~443 a full run) | the same, e2e jobs |
| E2E job length p50 / p90 (min) | 23.0 / 31.6 | 23.2 / 31.6 | the same |
| E2E queue time p50 / p90 (min) | 9.9 / **40.5** | 10.4 / 40.9 | each e2e job's started − created |
| Ready → main p50 / p90 (min) | **124 / 393** (160 branches) | | per `check/<name>` branch (not trains), its last green run's completion to the first main CI run whose commit contains that sha (`git merge-base --is-ancestor`); 5 green branches not on main yet left out. Autoland's `[ready→main N min]` had no entries on main in the window. |

## Trial runs so far

| Full run | e2e jobs | longest / median job (min) | first attempts missed | retries never started | deadline cuts | e2e runner minutes | queue median / p90 / longest (min) |
|---|---|---|---|---|---|---|---|
| 50911611033 (lane A's train 221154, green, attempt 1) | 20 | 29.4 / 20.9 | 0 of 127 flows | 0 | 0 | 438 | 7.5 / 28.9 / 30.0 |
| 50923489650 (lane B's `fixes-b-client`, green, attempt 1) | 20 | 29.6 / 23.8 | 0 of 127 | 0 | 0 | 470 | 6.0 / 12.2 / 18.3 |
| 50954993385 (release 0.12.0, green, attempt 1) | 20 | 32.0 / 20.8 | 0 of 127 | 0 | 0 | 447 | 0.1 / 10.9 / 15.7 |
| 50963404994 (train 032818, green, attempt 1) | 20 | 30.3 / 21.4 | 1 of 127 (`sandgate`) | 0 | 0 | 458 | 0.1 / 6.8 / 7.4 |
| 50974058178 (`stj-flagpole`, green, attempt 1) | 20 | 33.3 / 20.8 | 2 of 128 (`hostgame`, `splitscreen8`) | 0 | 0 | 443 | 0.0 / 6.5 / 7.8 |
| 50975105983 (`fixes-b-20261222`, red: `splitscreen6`) | 20 | 33.1 / 23.0 | 2 of 130 (`breakthrough`, `splitscreen6`) | **1** (`splitscreen6`: 852 s for the attempt, 867 s left) | 0 | 456 | 22.6 / 38.4 / 40.6 |
| 50975470404 (`art02-frieze`, green, attempt 1) | 20 | 31.3 / 21.0 | 0 of 127 | 0 | 0 | 456 | 13.4 / 41.5 / 47.3 |
| 50981897734 (`cq01-recoil-r2`, green, attempt 1) | 20 | **40.4** / 27.4 | 1 of 127 (`sceneretention`) | 0 | 0 | 528 | 20.5 / 25.1 / 29.6 |
| 50995418248 (lane A's train 065810, green, attempt 1) | 20 | 31.4 / 22.3 | 0 of 127 | 0 | 0 | 468 | 0.1 / 7.4 / 12.0 |
| 51005274925 (`fix-mm-save`, green, attempt 1) | 20 | 30.9 / 22.6 | 0 of 127 | 0 | 0 | 456 | 0.1 / 9.1 / 12.0 |

Left out: runs cancelled by a newer push, runs with a partial plan (1 to 2 jobs), and 50912461192 (release 0.12.0's first
commit, 16 jobs: it was made before the trial's file reached it).

**After ten full runs (08:50 UTC, 22 Dec).** No job was cut at the deadline. Six flows of 1,274 missed their first
attempt (4.7 per 1,000; the baseline's 38,541 flow runs: 8.5); five passed on their retry. The two newest ran alone, 45 and
48 minutes from push to green, with no miss. One retry never started:
`splitscreen6` is estimated at about 280 s, so no retry is kept for it (the reserve starts at 400 s), and its failing attempt took 852 s
of the job. The 40-minute job was `sceneretention`'s two attempts (1,615 s together) on R2's shard 2: the reserve held, with 1 minute
45 seconds to spare. **Overlap is what costs:** alone, a full run took 42 to 60 minutes;
the three that ran side by side between 05:00 and 07:00 UTC took 85 to 104, because each wants all 20 runners. The work
done is the same, so two full runs at once finish no sooner than one after the other.

## Measuring the trial week

Run the same reads over the trial window (`from` → `until`) and the 7 days before `from`:

```sh
# Runs in the window (REST; GraphQL is refused here)
gh api --paginate "repos/Dsoto1/splitters/actions/workflows/ci.yml/runs?created=<from>..<until>&per_page=100" \
  --jq '.workflow_runs[] | [.id,.run_attempt,.event,.head_branch,.conclusion,.created_at,.updated_at,.head_sha] | @tsv'
# Each attempt's jobs: runner minutes, queue time (started − created), e2e jobs
gh api --paginate "repos/Dsoto1/splitters/actions/runs/<id>/attempts/<n>/jobs?per_page=100" \
  --jq '.jobs[] | [.id,.name,.conclusion,.created_at,.started_at,.completed_at] | @tsv'
# The plan's mode and fullness (plan job), and each e2e job's flows, retries and deadline lines
gh api repos/Dsoto1/splitters/actions/jobs/<plan job id>/logs | grep -E 'Full suite:|Shard plan:'
gh api repos/Dsoto1/splitters/actions/jobs/<e2e job id>/logs \
  | grep -E 'FLOW \w+ (PASS|FLAKY|FAIL)|RETRY |LIMIT |exceeded the maximum execution time'
# Ready → main: per check branch, its last green run's sha against main's runs
git merge-base --is-ancestor <green sha> <main run sha>
```

Compare, trial week against baseline, per full run where it applies: missed first attempts and retries never started
per 1,000 flow runs, deadline-overrun jobs per full run, e2e runner minutes per full run, e2e queue time p90, Ready →
main p50/p90, and the share of full plans that printed `CI-SCHED-a trial` (it should be all of them). Expected: deadline
overruns and retries never started fall towards 0; runner minutes up ~1-2 %; queue p90 is the risk (20 slots, one full
run fills them). A week of more red runs or a longer Ready → main is a reason not to renew; the owner decides.
