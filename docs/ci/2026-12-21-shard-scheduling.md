# CI-SCHED: e2e shard scheduling review (2026-12-21)

Lane A, read-mostly review. Trigger: train 151228 ([run 50831083978](https://github.com/Dsoto1/splitters/actions/runs/50831083978), e2e 15/16 [job 156882000116](https://github.com/Dsoto1/splitters/actions/runs/50831083978/job/156882000116)) ran out of `E2E_JOB_DEADLINE`. Lane B owns the flows (`e2e/run.mjs`, `e2e/flowMap.mjs`, their `e2e/timings.json` entries) and the split4 correction; lane A owns `tools/ci`. Nothing here re-does B's split4 work.

Data: the plan, every e2e shard and the timings job of 17 consecutive check/train runs, 20 Dec 18:23 to 21 Dec 15:12 UTC (attempt 1, plus attempt 2 of 50799015848 and 50766295380): 272 shard jobs, 2,116 passing flow runs. Estimate of a flow = the value in the table its run's plan used (the "old" side of that run's timings-job merge line; for a flow that didn't pass, the source table's value). Planned and actual are seconds of flows on the shard (+15 s start-up for planned).

Runs: 50662746118, 50684626271, 50689805619, 50717844819, 50736756645, 50748975234, 50761277953, 50766295380, 50769220530, 50774388445, 50784851012, 50799015848, 50817170895, 50817365839, 50831083978 (and 50713442897, which ran no e2e).

## 1. How the shards are planned and the table refreshed

- **Packer**: `e2e/shards.mjs` `planShards`, called by `tools/ci/select.mjs` in the plan job. Longest-processing-time first (sorted by estimate, each flow to the least-loaded shard), the fewest shards whose longest shard is within `TARGET_SHARD_S` = 300 s, capped at `MAX_SHARDS` = 16. No headroom, no retry reserve, no variance term. Unknown flow: `UNKNOWN_FLOW_S` = 60 s.
- **Every run in the sample was the full suite** (129 flows, "Full suite: yes": `session.ts`, `hud.ts`, `engine.ts`, `content/materials.json` are "shared code or infrastructure"; `fxMap.ts`, `glNames.ts`, `loopAudio.ts`, `shadowCache.ts`, `muzzleFlash.ts` have "no rule"). About 25,000 s of flows can't meet 300 s on 16 shards, so the cap binds and **every shard is planned at 24-28 min** against a 42-minute deadline (45-minute job less 3). The 300 s target is never what happens; the real fill is ~62 % of the deadline, before setup (40-212 s between the deadline step and the first flow).
- **Table**: the plan job downloads the newest `e2e-timings` artifact of the last 30 completed CI runs (any branch) over `e2e/timings.json`. The timings job merges that run's per-shard `E2E_TIMINGS` into the table its plan used: `new = round((old + latest) / 2)` (`tools/ci/timings.mjs`), i.e. an exponential mean with weight 0.5, one sample per run, latest run wins. Attempt-1 and retried jobs alike, but **only flows with status PASS** are written (`run.mjs` `timingsOut`): a FLAKY or FAIL flow, or one cut by the deadline, is never measured, so the flows that blow budgets are exactly the ones the table doesn't learn from. Parallel runs fork the chain (each merges into the table its own plan used; the next plan takes whichever finished last).
- **New flows: hand estimates never reached the plan (fixed here).** The artifact *replaces* `e2e/timings.json`, so a flow missing from CI's table plans at 60 s whatever the branch committed. Run [50817365839](https://github.com/Dsoto1/splitters/actions/runs/50817365839) (check/fixes-b-split4) had `splitbeds: 300` and `splitposereverse: 270` committed, planned both at **60 s**, and measured 368 and 359 s. The next run planned them at 368/359 and measured 636/596 on a slow runner. Also: **edits to an existing flow's committed estimate have no effect on CI** while an artifact exists (committed `splitscreen6` 280 and `characters4` 260; CI's table had 353 and 517). The lead's "280 s / 300 s / 260 s estimated" numbers came from the committed file, not from what the plan used.

## 2. Are actual durations above the estimates?

On average, no. On the tail, yes, and mostly because of the runner.

| | p10 | median | p90 | p99 | max |
|---|---|---|---|---|---|
| shard actual / planned (272 shards) | 0.76 | 0.97 | 1.32 | 1.60 | 1.70 |
| shard elapsed, deadline step to last flow (s) | | 1,545 | 2,078 | | 2,461 (deadline 2,520) |

Per run the mean shard ratio is 0.93-1.12: the estimates are unbiased. The spread is the problem: 31 of 272 shards had the **median** flow ratio ≥ 1.3 and 9 ≥ 1.4, i.e. every flow on the runner was slow (a slow runner), while 69 had it ≤ 0.85 (fast runners). With a plan at ~62 % of the deadline, a 1.6× runner exhausts it.

Shards that hit or nearly hit the deadline (flow `actual/estimate`):

| Run, shard (job) | Planned → actual | Shard median ratio | Cause | Flows |
|---|---|---|---|---|
| [50831083978](https://github.com/Dsoto1/splitters/actions/runs/50831083978) 15/16 (156882000116) | 1,540 → 2,417 s (1.57×), red | **1.63** | slow runner, no retry | editorpieces 397/241, outpost 40/30, tracers3 290/186, classes 139/87, splitscreen2 261/160, splitscreen6 616/353, splitbeds 636/368, progression cut with 38 s left |
| [50799015848](https://github.com/Dsoto1/splitters/actions/runs/50799015848) 6/16 (156771705702) | 1,606 → 2,402 s (1.50×), red | **1.75** | slow runner; a real failure couldn't retry | characters 310/162, characters4 882/517, flashingSplit4 508/283, dodgeroll 55/39, splitscreen 234/184, splitscreen10 212/105, splitscreen11 FAIL 201 ("retry not started … 58 s left"), armory not run |
| [50766295380](https://github.com/Dsoto1/splitters/actions/runs/50766295380) 10/16 (156670372908) | 1,599 → 2,409 s, red | 1.32 | a long flow's retry | warmvariants FAIL twice, 1,388 s against 360; then flashing12 cut, practicerange, horde, setupscreens not run |
| [50684626271](https://github.com/Dsoto1/splitters/actions/runs/50684626271) 5/16 (156399442666) | 1,366 → 2,326 s, red | 0.85 | a long flow's retry (real failure, last on its shard) | sceneretention FAIL twice, 1,402 s against 400 |
| [50689805619](https://github.com/Dsoto1/splitters/actions/runs/50689805619) 6/16 (156416252651) | 1,422 → 2,406 s, green, 65 s spare | 1.28 | a long flow's retry | sceneretention FLAKY, 1,168 s against 400 |

So the four busts split evenly: **two slow runners** (every flow 1.25-2.0×) and **two retries of a ~700 s flow** (a retry doubles it; the packer reserves nothing for it). The characters4 882 s case is the slow runner, not characters4: the CI table had it at 517 s, and on that shard characters ran 1.9× and splitscreen10 2.0×.

Flows that were >1.5× their estimate more than once in 15 runs, with how many of those were on a normal shard (shard median < 1.25):

| Flow | Runs | Est. (last) | Actual p50 | p90 | max | >1.5× | of them on a normal shard |
|---|---|---|---|---|---|---|---|
| characters5 | 15 | 441 | 289 | 888 | 895 | 3 | **3** (bimodal: 143-401 s or 507-895 s) |
| splitbeds, splitposereverse | 2 | 368, 359 | 636, 596 | | | 2 each | 1 each (first run planned at 60 s) |
| splitscreen6 | 15 | 353 | 376 | 616 | 662 | 3 | 0 |
| splitscreen3 | 15 | 114 | 155 | 204 | 205 | 3 | 1 |
| splitscreen10 | 15 | 106 | 110 | 189 | 212 | 3 | 1 |
| editorbuild | 15 | 244 | 236 | 366 | 399 | 3 | 1 |
| splitscreen5, splitscreen11, iphone | 15 | 85, 195, 135 | | | | 2 | 2 |

Only **characters5** is genuinely mis-estimated everywhere (its time swings 3× with the runner state, not the runner speed); the rest are mostly slow-runner hits. Retries: a retried flow's whole time (both attempts) lands in its shard's budget, which the packer never assumed; the retry is started whenever the first attempt took less than the time left, even when that leaves the shard's later flows unrun (50766295380 10/16: four flows lost to one 690 s retry that failed anyway).

## 3. Split-screen and two-seat flows

Not systematically 2×. Across 243 passing split* runs the ratio to estimate is median **1.02**, p90 **1.49** (other flows: 0.97 / 1.35). Against the median of the non-split flows on the same shard: median 1.02, p90 1.28 (others 1.00 / 1.17). Two renderers make them **more sensitive to a slow runner** (higher variance), not slower on average; the table has already absorbed their cost.

| Flow | Runs | Est. (last) | p50 | p90 | max | ratio p50 | ratio max |
|---|---|---|---|---|---|---|---|
| splitscreen | 15 | 169 | 210 | 231 | 234 | 1.18 | 1.49 |
| splitscreen2 | 15 | 160 | 168 | 255 | 261 | 1.03 | 1.63 |
| splitscreen4 | 15 | 135 | 121 | 166 | 175 | 1.06 | 1.48 |
| splitscreen6 | 15 | 353 | 376 | 616 | 662 | 0.81 | 1.75 |
| splitscreen10 | 15 | 106 | 110 | 189 | 212 | 1.01 | 2.02 |
| splitpose | 6 | 781 | 796 | 1,037 | 1,037 | 1.35 | 1.54 |
| splitlamps | 15 | 191 | 226 | 279 | 282 | 1.13 | 1.54 |
| flashingSplit4 | 15 | 255 | 284 | 400 | 508 | 1.01 | 1.80 |

## 4. What doesn't help: a better estimator alone

Replaying the 17 runs with other table rules (prediction for each passing flow from the table before that run):

| Table rule | flow median abs. log error | shard actual/planned p90 | p99 | max |
|---|---|---|---|---|
| today: mean of old and latest | 0.177 | 1.32 | 1.60 | 1.64 |
| same, samples divided by their shard's runner speed | 0.162 | 1.44 | 1.64 | 1.78 |
| median of the last 5 | 0.176 | 1.34 | 1.60 | 1.67 |

The shard-level tail is the runner, which no per-flow estimate predicts. And with the 16-shard cap binding, **p90 estimates would only scale every number by ~1.33**: the same packing, every plan reading ~35 min, nothing faster or safer. The levers are capacity per shard and retry handling.

## 5. Recommendations

### Lane A (tools/ci)

1. **Done on this branch: committed estimates fill CI's table** (`tools/ci/timings.mjs fill`, the plan job runs it; `tools/ci/test/timings.test.mjs`). A new flow plans at its hand estimate until CI measures it (splitbeds 300 instead of 60: the 50817365839 shards would have been planned 240 and 210 s heavier). CI's own measurement still wins for flows it knows.
2. **Plan capacity to the slow-runner tail** (needs the `e2e/shards.mjs` constants; the packer is shared, so with B's OK). Budget per shard = deadline − setup (≤ 212 s seen) ≈ 2,300 s; worst slow runner seen 1.75× → plan ≤ ~1,300 s per shard. For today's ~25,000 s full suite that is **19-20 shards** instead of 16. Two of the four busts (both slow-runner ones: 2,417 and 2,402 s actual on 1,540/1,606 s plans) would have had ~1,300 s plans and finished in ~2,150-2,300 s. Cost: 3-4 more jobs a run, each ~1-3 min of setup (+~5 % runner time); the repo runs 20 jobs at a time and e2e starts already spread over up to 27 min when check runs overlap, so in busy hours the extra shards queue; in quiet hours each shard finishes sooner. Plan line to add in `select.mjs`: "longest shard ~N min = X % of the 42-minute deadline", and a warning above 55 %.
3. **A retry reserve for long flows in the packer**: a flow whose estimate is ≥ 400 s (≥ ~15 % of the deadline: sceneretention, warmvariants, characters4/5, splitpose, splitscreen6, editorux parts…) goes on a shard whose plan plus that flow fits the budget, i.e. its retry fits. Evidence: the other two busts (1,388 and 1,402 s for two attempts) and the near miss at 2,455 s. With item 2's ~1,300 s plans, a 700 s retry fits on a normal runner (2,000 s).
4. **Report, don't hide, the tail**: the plan summary lists flows whose last CI time was > 1.5× their table value, and `flakes.mjs`'s report counts "ran into the e2e job's end" and "retry not started" lines separately from real failures (both hit in this sample were counted as red without saying the deadline did it).
5. Keep the job deadline at 45 min. Raising it (say to 55) would absorb a 1.75× runner on today's plans but costs: a hung shard holds one of the 20 runner slots 10 more minutes, a red train reports 10 min later, and it hides retries eating the budget instead of fixing them. Item 2 is the same safety without slower red runs.

### Lane B (its flows and run.mjs)

1. **Defer retries to the end of the shard** (`e2e/run.mjs`): run every flow's first attempt, then the retries, each only if it fits. 50766295380 10/16 would have run practicerange, horde, setupscreens and a full flashing12 (~660 s) before retrying warmvariants. Lane B's file; the biggest single gain for retries.
2. **characters5**: bimodal 143-401 / 507-895 s on normal runners; find what makes it wait (the 360 s unmet wait fixed on 30 Nov looks back) or split it. It is the one flow mis-estimated everywhere.
3. **Flows near or past ~600 s** (sceneretention p50 626 / max 872, splitpose 796 / 1,037, splitscreen6 p90 616, characters4 595 / 882): split so a retry fits, as done for flashing and physicsfx.
4. **flowMap rules for the "no rule" files** (`fxMap.ts`, `glNames.ts`, `loopAudio.ts`, `shadowCache.ts`, `muzzleFlash.ts`): every run in this sample was the full suite; any run that isn't frees whole shards.
5. **Timings edits**: with item A1 in, a new flow's committed estimate counts until CI measures it; a corrected estimate for a flow CI already knows (the split4 correction) still doesn't change CI's table. To force one, it needs CI to measure it (or a lane-A `fill --override` if B asks for it).
