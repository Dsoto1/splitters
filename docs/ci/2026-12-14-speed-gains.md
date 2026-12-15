# CI speed: which changes would give a sure gain (measured 2026-12-14)

Lane B helper, measurement only: no CI code was changed and nothing was run on CI. The owner asked for faster tests "if we
know we will obtain positive gains", so every number below comes from the last 10.7 days of the CI workflow's own
records (runs, jobs, job logs), with the estimates marked **(est.)**.

**Period:** 2026-12-04 00:11 to 2026-12-14 16:00 UTC (10.66 days), 482 runs of workflow "CI": 287 check branch runs,
98 trains (`check/train-*`), 87 main pushes, 10 nightly runs. "A week" is the period's figure × 7 / 10.66.

**What CI costs now:** 2,310 machine-hours of job time in the period (**1,517 h a week**), and jobs waited 1,243 h to
start (816 h a week). E2E shards are 1,860 h of that (80 %). A run that executes the suite costs about 6.4 machine-hours
and takes 54 min wall-clock at the median (p90 99 min) when it passes first time.

## The table

| Change | Machine-hours a week saved | Wall-clock minutes saved per run | Risk | Confidence |
|---|---|---|---|---|
| 1. Skip the check run, the train is the only check | **451 h gross**; about **250 h net** (est.) after re-running red trains | **66 min** less lead time per branch (its check's median wall time); the train itself is unchanged | **High**: about **31 extra red trains a week** (est.), against about 46 trains a week that run CI today. Each one holds the landing lock about an hour more and costs every branch riding with it a re-run | High for the gross figure, medium for the red-train count |
| 2. Narrower test selection: the 10 files that pull in the most flows mapped only to the flows that use them | **20 to 23 h** (est.) | **About 0** for a typical check (it still runs the full suite); 5 to 10 min (est.) for the 4 to 5 % of checks that stop being full | Low to medium: a narrowed rule can miss a flow a change breaks, which then shows up in the nightly run or on main | Medium |
| 3. Fix the flaky checks | **31 h** for the top 10 in docs/FLAKES.md; **46 h** for every flake (upper bound) | **About 5 min** on average; **+26 min** (median) on each run that needs a re-run, which is 1 run in 5 | **None** (it removes failures) | High (measured from 553 job logs) |
| 4. Reuse a loaded game within a shard | **58 h** (est.) by reusing a started page; at most about 250 h if every match load could be reused, which it can't (different maps and settings) | 1 min (est.); 4 min at the upper bound | Medium to high: state carried from one flow into the next is a new source of flakes, and it is a large change to a 27,000-line runner | Low |
| (Queue) | not a change: it measures how much the others matter | each extra overlapping run adds about 5 min of median wait per job | | High |

**Recommendation: fix the top flakes first** (physicsfx, flashing4, slidepeek, chat, characters3, flashing5, vehicles,
editortools, hostgame and the two perf gates, mapmaker and budget). Of the four changes, it is the only gain that is
certain and comes with no risk. It saves about 31 machine-hours a week, takes 26 minutes off 1 run in 5, and it also
removes the flake-red trains: 15 train runs in the period went red on a flake, 3 of them to the end. Don't make the
train the only check. The 451 h it saves gross are mostly given back to red trains, and the landing lock would be held
about twice as long.

## Queue wait (it decides what machine time costs)

- The account runs **at most 20 jobs at once**. Running jobs sat at exactly 20 for 62 hours of the 256-hour period,
  and at 18 or more for 32 % of it. One full run asks for about 28 jobs (16 e2e shards, 3 to 5 unit, 4 perf, build,
  site, check, bots), so it fills the cap by itself.
- Over the period, jobs **waited 1,243 h and ran 2,310 h** (wait = 0.54 × run).
- How the wait grows with the number of CI runs in progress when a job is queued (e2e, unit and perf jobs, 8,667 jobs):

| Runs in progress | Jobs | Median wait | p90 wait | Mean wait |
|---|---|---|---|---|
| 1 | 1,889 | 0.0 min | 0.7 min | 0.3 min |
| 2 | 2,133 | 0.1 min | 10.8 min | 3.0 min |
| 3 | 1,568 | 3.0 min | 17.7 min | 6.2 min |
| 4 | 1,415 | 9.2 min | 32.2 min | 13.5 min |
| 5 | 955 | 13.2 min | 41.4 min | 17.7 min |
| 6 | 606 | 19.5 min | 49.0 min | 22.8 min |

  So above two runs at once, every further run adds about 5 minutes of median wait per job, and more at the tail. That
  is why machine-hours matter here even though the runners are free: an hour saved anywhere is queue time saved for
  whatever runs beside it. The 4-in-flight limit (CLAUDE.md) sits where the median wait is already 9 minutes.

## 1. Double running: check, then train

**Method.** For each of the 98 trains, its first-parent chain of `Train: merge <branch>` commits gives the branches
and the tip each one rode with. Each tip was matched to the check run on the same commit, or on an ancestor that only
added `*.md` commits (the Ready to land line). Notes branches, which have no check, were left out. 146 of 176
branch-rides matched a check run. The other 30 were docs-only branches, branches pre-merged by a lane
(`wip/lane-a-train*`), or tips pushed again without a new check.

- 28 of the 98 trains cost almost nothing (6 machine-minutes): their code equalled a green check commit, so CI skipped
  them (the fast lane). Those branches already run only once.
- **70 trains ran the suite**, 453 machine-hours in all, median 46 min wall. Their 107 distinct branch commits (a
  branch that rode two trains counts once) had check runs costing **687 machine-hours**, or **451 h a week**. That is
  the double running: what skipping the check would save gross. Each of those checks took a median **66 min** of wall
  time.

**Branches green on their own check that then made a train red with their own code:** 8 of 107 (7.5 %), or 5.3 a
week. From the failed jobs' logs and the HANDOFF/QUEUE notes:

| Train | Branch | What failed |
|---|---|---|
| 20261204-114325 | `wip/perf-round5` | the menu bundle budget, with the newer main (main alone was at 809.94 of 810 kB) |
| 20261206-000322 | `wip/structure-designer-b1` | Save timing on CI, `editorstructure` |
| 20261208-010145 | `wip/perf-battles-2` | `editoradapt` (the branch then fixed its own test's wait) |
| 20261210-201319 | `wip/char-warmup-a` (with `menus-p1`) | `teams`: a latent main bug made visible by the combined load |
| 20261211-223930 | `wip/bot-notice` | clumpPerf 1.44 against 1.35 (its check had passed at 1.354 after a trim) |
| 20261212-113350 | `wip/core-feel-move` | two bot unit tests, green on an older main |
| 20261212-122403 | `wip/core-feel-guns` | a unit threshold (0.218 against 0.22) |
| 20261213-071134 | `wip/core-feel-easy-start` | `editortools` Shift+F5, the same failure again on the next train |

Four of the eight came from the check having run on an older main. A check can't catch those, and making the train
the only check doesn't change them.

**The real risk of making the train the only check** is the failures checks catch today. In the period, 74 check runs
ended red. From their logs: 33 had a flow fail that isn't on the flaky list, 14 a unit, build or other failure, 15 only
known-flaky flows and 12 only perf. So about **47 red runs from the branch's own code (31 a week, est.)** would land in
trains instead. Each one costs a train re-run without the culprit (about 6.5 machine-hours and 50 to 60 min holding the
lock), so roughly 200 h a week comes back (est.), giving the **net ≈ 250 h**. On top of that, the lock time for trains
(today about 46 runs a week at roughly 50 min) would about double, and every branch riding with a red one waits a
cycle. The gain is real in machine time but is paid for in landing latency, so it is not a sure positive.

## 2. Narrower test selection

**Method.** Each run's planner log (`Full suite`, `E2E flows (N)`) was read for all 474 runs. Then the planner was
re-run (e2e/flowMap.mjs `selectForPaths`, and tools/ci/runFlows.mjs for e2e/run.mjs as select.mjs does) one file at a
time on each check run's diff. That diff was taken against the green base its plan named, or else against its merge
base with main. The current flowMap.mjs was used, so rules added during the period count for every run.

- **Flows run:** of the 118 flows (14 of them the map tour, which runs only nightly and on tags), a check ran **81 to
  104, median 90.5**. **267 of 272 check runs (98 %) were full-suite runs**, and so were all 70 trains. The numbers
  differ only because flows were added during the period.
- **Why full:** the median check changed **52 files**. 210 of 272 touched `packages/shared/` (the shared simulation,
  full by rule) and 152 touched session.ts, hud.ts, main.ts or style.css. **173 runs had 10 or more files** that each
  alone would make the suite full.
- **The files that made runs full most often** (runs out of 272): e2e/run.mjs 213 (when shared helpers change,
  runFlows can't narrow it), e2e/flowMap.mjs 158 (a new flow or rule), client session.ts 139, shared sim/match.ts 114,
  shared index.ts 105, style.css 100, hud.ts 88, fxMap.generated.ts 84 (no rule: it falls to the safe default),
  shared editor/buildTool.ts 78, shared editor/building.ts 77.
- **Counterfactual (est.).** Conservative assumptions:
  - e2e/run.mjs and flowMap.mjs map to the flows they change (taken as 10 each);
  - hud.ts maps to the match-renderer set (89 flows);
  - fxMap.generated.ts maps to the effects set (content/vfx.json's rule, 15);
  - buildTool.ts maps to MapMaker's flows (20);
  - session.ts, match.ts, index.ts, style.css and building.ts stay full: every match flow uses them.

  Under these, **10 of 272 checks stop being full**, and the period drops 625 flow-runs: a mean of 2.3 flows per check,
  **0 for the median check**. At the measured 2.9 machine-minutes per flow, that is about **30 h in the period, 20 h a
  week**. With everything narrowed, including session.ts and style.css to the 89 match flows and run.mjs and flowMap.mjs
  to 5, it is 14 checks, 712 flow-runs and **23 h a week**.
- The lever isn't the top files but branch size: a check that touches the shared simulation needs the whole suite, and
  most branches do. Splitting branches (smaller checks) would narrow more than any rule change, but that is a process
  change this measurement doesn't cover.

## 3. Flakes

**Method.** Logs were downloaded for every e2e shard that left an `e2e-flaky-<i>` artifact and for every failed e2e
job (553 logs, 3,020 flow results), and each was parsed with run.mjs's own lines (`RETRY <flow> (attempt 2)` and then
`FLOW <flow> FLAKY|FAIL in N s (2 attempts)`).
- **The cost of a retry** is the time from the RETRY line to the FLOW line: the second attempt.
- **The cost of a re-run** is the next attempt of a failed job: GitHub re-runs only the failed jobs, and the ones it
  copies keep their old times, which this measurement leaves out. A re-run's cost is split between the flows that
  failed in that job.
- **Same sha** is a run that failed where another run of the same commit passed: its whole machine time.

docs/FLAKES.md was not regenerated: its 2026-12-11 list gives the top 10 below, and the costs are measured here over
the longer period.

| FLAKES.md top 10 | Retries | Retry time | Re-runs | Re-run time | Total (period) |
|---|---|---|---|---|---|
| e2e physicsfx | 22 | 94 min | 9 | 165 min | 259 min |
| job e2e (same sha: re-pushed runs) | | | 3 runs | 1,278 min | 1,278 min |
| e2e hostgame | 32 | 82 min | 1 | 25 min | 108 min |
| job perf (mapmaker) | | | 25 | 213 min | 213 min |
| job perf (budget) | | | 25 | 191 min | 191 min |
| e2e characters3 | 16 | 76 min | 6 | 71 min | 147 min |
| e2e flashing4 | 16 | 170 min | 3 | 67 min | 238 min |
| e2e chat | 28 | 108 min | 2 | 56 min | 163 min |
| e2e fireteams | 18 | 54 min | 1 | 9 min | 62 min |
| e2e slidepeek | 29 | 57 min | 6 | 116 min | 172 min |
| **Top 10** | | | | | **2,831 min = 47 h → 31 h a week** |

- Others costing more than an hour in the period: flashing5 134 min, vehicles 123, editortools 117 (and 129 min more
  in retries that failed again: the Shift+F5 check), editorenv 81, hostcontrols 80, splitscreen 62 (and 81 in
  double failures: the split-screen pause bug). Shard re-runs where no flow failed (runner shutdown, a 429 on artifact
  download, the server not starting) cost 100 min.
- **Every flake together** in the period: 25.0 h of retries, 16.5 h of e2e re-runs that then passed, 7.4 h of perf
  re-runs and 21.3 h of same-sha runs, which is 70 h, **46 h a week, the upper bound** of what fixing flakes saves.
  Many perf re-runs are collateral: stop-on-failure.sh stops perf when an e2e shard fails, so the perf job is re-run
  too.
- **Wall clock:** 70 runs (1 in 5 runs that execute the suite) were rescued by a re-run, at a median **+26 min** after
  the first attempt ended, which includes waiting for someone to press Re-run. Averaged over every run, that is about
  5 min. A retry inside a shard adds the flow's time again (median about 3 min) and lengthens the run only when that
  shard is the last to finish.
- **Not counted:** retries that failed again (14.2 h, 201 flows). Most of them are real failures, and fixing a flake
  doesn't save them.

## 4. Start-up share of the longest flows

**Method.** Run.mjs keeps one browser for a shard and gives each flow fresh contexts and pages. Start-up was
measured from the logs' timestamps: in each flow, the gap before a check that says a page, map or match came up
("the scene plays (MapMaker TEST)", "in play", "loaded", "Enter starts", "the teams wear …"). Six passing runs of each
flow were measured. Each flow's code was also read for its page loads (`goto`), and judgement was used where the log
can't tell. The shard's own set-up (checkout, artifact download, browser) is only **5.4 %** of e2e job time, a median
of 47 s per job, so it isn't the target.

| Flow | Median time | Start-up share | Note |
|---|---|---|---|
| editorux | 859 s | 6 % | one MapMaker load, then checks |
| editortools | 756 s | 7 % | |
| flashing4 | 667 s | 11 % | two scenes built and started (49 s + 18 s) |
| flashing3 | 628 s | 5 % | |
| colourvision | 588 s | ~95 % (est.) | 3 starts of Grand Marquee with 7 bots, about 3 min each; the checks inject kills |
| characters4 | 494 s | ? (20 % assumed) | the log prints only at the end |
| editorenv | 494 s | 9 % | |
| ipad | 468 s | ~70 % (est.) | match loads at High, one per ambient-occlusion check |
| mobile | 459 s | ~10 % | several devices |
| teams | 456 s | 33 % | several match starts |
| vehicles | 452 s | 11 % | |
| flashing5 | 416 s | 7 % | |
| hostcontrols | 382 s | 46 % | hosts and joins |
| characters5 | 378 s | ? (20 % assumed) | |
| arsenal | 374 s | 14 % | |
| flashing | 353 s | 7 % | |
| splitscreen6 | 350 s | 37 % | |
| offline | 330 s | 15 % | |
| flashing2 | 330 s | 3 % | |
| party | 308 s | 16 % | |

The 20 longest flows take 159 machine-minutes a run, and **about 22 % of it (35 min) is start-up (est.)**. Across all
flows, the time to a flow's first check (page boot plus its first load) has a median of 15 s and sums to 34 min a run.

**If a loaded game were reused within a shard (est.):** most start-up is a map and match coming up, and that isn't
reusable. Each flow needs its own map, mode, device or settings, and shards are packed by time, not by map. What can
be reused is a booted page: about 5 s a load, by the time the menu or a phone's first screen is checked after a flow
starts, times 150 to 230 page loads a full run (run.mjs's `goto` calls, direct or through helpers). That is **about 15
machine-minutes a run, 58 h a week**, and about 1 min of wall clock, since shards are balanced at about 18 min. The
upper bound, where every match load is reused, is about 22 % of e2e time, roughly 250 h a week, and needs flows
regrouped by map. Both carry the risk of state leaking from one flow into the next.

The cheap, safe piece inside this is **colourvision**. It loads the same match three times, once for each palette, and
could switch the setting in one match instead: about 6 machine-minutes on every run that includes it (est.).

## Data and reproduction

Everything was read with `gh api` REST:
- runs: `actions/workflows/ci.yml/runs?created>=2026-12-04`;
- jobs with every attempt: `runs/{id}/jobs?filter=all`;
- artifacts: `runs/{id}/artifacts`;
- job logs: `actions/jobs/{id}/logs`, for the 474 plan jobs, the 57 failed train jobs and 553 e2e shards.

The planner was re-run from e2e/flowMap.mjs and tools/ci/runFlows.mjs at main 087229ea8c. On a re-run, GitHub copies
the jobs that passed into the new attempt with their original times. Those copies were left out of machine time and
wait time (a job counts as copied when it started more than 30 s before it was created).
