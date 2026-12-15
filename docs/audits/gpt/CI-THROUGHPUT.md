# Tile Trigger · CI and engineering throughput

[Master list](MASTER.md) · [Findings](FINDINGS.md) · [Audit status](STATUS.md) · 15 December 2026 UTC

**Keep the branch check and the combined train check.** First contain the repeated camera failure, use the existing fast path for eligible singletons and protect the train’s runner time. Investigate a smaller E2E plan in parallel without skipping tests. The largest apparent saving in a four-run replay came from one camera change.

| From the last seven days | What it means for the leads |
|---|---|
| 60 landings. In 70 exact branch matches, median check submission → main was **206 minutes**. The last green candidate → main took **1.6 minutes** across 60 landings. | Focus on checks and waits before the last green. Keep Autoland. |
| Median E2E job wait rose from **0.1 to 30.1 minutes** between one and four or more overlapping E2E runs. Median execution stayed near 20 minutes. | Test staggering full runs. Count time waiting outside GitHub too. |
| **15.8 lock-hours** went to trains that never landed. In the final day `splitscreen9` accounted for **10 of 16** completed E2E failures after the built-in retry. | Diagnose the shared failure once. Avoid sending independent fixes through the same failure repeatedly. |
| A more recent comparison point reduced the number of selected flows in **3 of 99** eligible plans. | The opportunity is concentrated. Keep the present gates while recording both plans. |

## Evidence and limits

I read [CI](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/.github/workflows/ci.yml) runs created from **8 Dec 18:30 UTC inclusive to 15 Dec 18:30 UTC exclusive**, job attempts and logs, landing locks and Git history from [the preceding main](https://github.com/Dsoto1/splitters/commit/12c5d66cd25ac00f3b42997ebba51b569c32aa50) through [3a2b25e9](https://github.com/Dsoto1/splitters/commit/3a2b25e944c39a076ad95b14a5716018caf7daa1). All 379 run IDs were distinct. The sample includes 239 individual branch pushes, 71 train pushes, 63 main pushes and six scheduled runs. Two runs were still open at collection. The [earlier lane B study](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/docs/ci/2026-12-14-speed-gains.md#L7-L50) spans a different period and job mix. Its runner limit is context for this analysis.

A train combines changes for a single checked landing. An E2E shard is a job running several browser tests called flows. Durations across runners add up to machine time. A wall-clock delay measures elapsed time for one job, run or branch. These overlap, so adding the savings would double count. Medians and p90s use linear interpolation. I started no GitHub jobs, games or deployments. The replay used planning code from the pinned main with historical sources as data. The historical counts stay frozen. For example, [rejoin](https://github.com/Dsoto1/splitters/actions/runs/49607117937) completed at 18:46 UTC and is reflected separately in the master list.

## CI01 · Compare against the right green revision

**Pilot only.** The [workflow](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/.github/workflows/ci.yml#L81-L144) first checks for green identical code. Otherwise it looks up to 30 first-parent commits back for a green check. On a branch that has merged main, this may reach an old branch commit while the newer green main is on the other parent. [Passing that base](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/.github/workflows/ci.yml#L208-L223) to the [selector](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/tools/ci/select.mjs#L35-L91) brings unrelated shared files into scope.

### Four recent branch checks

All four contained [main 3a2b25e9 with checked code](https://github.com/Dsoto1/splitters/actions/runs/49586768413/job/152692762407) before submission. I reconstructed both diffs with `git diff --name-only --no-renames`, including old and new paths for renames, applied the [runner parser](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/tools/ci/runFlows.mjs), [flow map](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/e2e/flowMap.mjs) and [planner](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/e2e/shards.mjs) with their original timing artifacts. All **64 original shards matched** the logged flow membership and order. Each pair shows original → using main. Times are planner estimates in seconds.

| Plan and head | Old base | Files | Flows | Shards | Longest shard | Sum of shards |
|---|---|---:|---:|---:|---:|---:|
| [Camera 191a4c79](https://github.com/Dsoto1/splitters/actions/runs/49610256750/job/152777295949) | ab04e666 | 79 → 1 | 106 → 6 | 16 → 3 | 1,315 → 556 | 20,885 → 1,393 |
| [Rejoin d428e22e](https://github.com/Dsoto1/splitters/actions/runs/49607117937/job/152766000890) | c6465ca3 | 87 → 13 | 106 → 106 | 16 → 16 | 1,249 → 1,249 | 19,815 → 19,815 |
| [Cleanup 3df59a3c](https://github.com/Dsoto1/splitters/actions/runs/49599756797/job/152739733226) | 0388ef18 | 97 → 12 | 106 → 92 | 16 → 16 | 1,246 → 1,059 | 19,798 → 16,761 |
| [Release 3646b9b4](https://github.com/Dsoto1/splitters/actions/runs/49592921376/job/152714981198) | c6465ca3 | 81 → 3 | 106 → 106 | 16 → 16 | 1,246 → 1,246 | 19,798 → 19,798 |

Timing sources by row were [49592921376](https://github.com/Dsoto1/splitters/actions/runs/49592921376), [49586869726](https://github.com/Dsoto1/splitters/actions/runs/49586869726) and [49570235824](https://github.com/Dsoto1/splitters/actions/runs/49570235824) for both remaining rows. The model falls from 80,296 to 57,767 E2E seconds, **6.26 runner-hours** across these four checks, before startup and queueing. The camera change alone accounts for 87% of that difference. This is a projection for those plans only.

- The camera diff touches just `e2e/run.mjs`. The selector retains `splitscreen6` through `splitscreen10` and `splitlamps`. Rejoin still touches shared client code. The version change still touches `packages/client/package.json`.
- Cleanup still runs [offline](https://github.com/Dsoto1/splitters/actions/runs/49599756797/job/152759909537), which failed twice with one old setup screen remaining, and the retried `flashing6`. Keep that zero-survivor assertion. No evidence here attributes the failure to a specific commit.
- **Changing the base globally also changes other gates.** The camera plan would drop from five unit jobs to one and lose perf, bots and MapMaker checks. Cleanup would drop from five to two and lose bots and MapMaker. Preserve the original non-E2E plan.

### Seven-day cross-check

Of 239 individual check pushes, 165 contained the latest preceding main push and its CI had already succeeded. Excluding 18 cancelled checks left 147. Each of the 42 distinct main runs had an explicit green check or code-equivalence notice. I required the recorded green base to be a **strict ancestor** of that main. This left 99. The other 48 had no recorded base (9), the same one (1), a later one (5) or a different line of history (33).

In 93 of 99 cases the newer base reduced changed-file count. Of 96 full plans, **92 still needed full coverage** under today’s rules. Only three plans selected fewer flows. Besides the camera and cleanup cases, [backdrop](https://github.com/Dsoto1/splitters/actions/runs/48322533112) went from 89 to 18, including four flow names absent from the original selection. That older comparison mixes rule versions. The fourth full-to-targeted plan still selected 91 flows. Two plans had already carried forward 89 and 103 earlier passes. Preserve that optimization.

Only 14 of 99 had identical workflow, selector, runner parser, flow map, shard planner and bot limits to pinned main. Two of those 14 narrowed. Across all 99 I checked 8,742 completed first-attempt flow records. All 121 failures or retry recoveries had a flow name in the alternate plan, including 11 in the version-matched set. This is a **name check**, with no results counted for the two open runs. It cannot establish coverage of unexecuted paths, map variants or future regressions.

**Safe trial.** Record the alternative alongside the ordinary plan on individual branches only. Require ancestry, completed prior green evidence and identical selection rules. Retain previous failing, retried and incomplete flows, named maps and applicable safety checks. Keep a full fallback for ambiguous history, missing proof, changed shared helpers and unknown paths. Do not change train, main, release or nightly policy. Require fixtures for both parent orders, competing green SHAs, renames, stale carry data and missing logs. Any missed failure or unaccounted change blocks adoption.

## CI02 · Fix the largest recurring retry cost first

**High priority.** The full week contained 214 individual branch and 69 train runs that concluded success or failure. Their first GitHub attempts logged 24,750 completed flows. Of these, 24,364 passed outright, 269 passed after the built-in retry and 117 failed both times. The second tries alone consumed about 29.2 runner-hours. These figures exclude cancelled and still-open runs.

| Flow | Week completions | Recovered | Failed both tries | Of those, on trains |
|---|---:|---:|---:|---:|
| splitscreen9 | 33 | 7 | 10 | 5 |
| editortools | 254 | 3 | 10 | 2 |
| physicsfx | 255 | 16 | 8 | 1 |
| slidepeek | 254 | 27 | 6 | 0 |
| hostgame | 255 | 22 | 0 | 0 |

All ten persistent `splitscreen9` failures were in the final day. Distinguish repeat failures from recoveries and from the [existing work on the earlier top five](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/docs/QUEUE.md#L84-L86). Historical counts include earlier versions of the tests. The ten persistent `editortools` failures had three different initial reasons. Six were [Shift+F5 facing](https://github.com/Dsoto1/splitters/actions/runs/49121657818/job/151110574381), three were [a disposed scene still in memory](https://github.com/Dsoto1/splitters/actions/runs/48688771354/job/149661465353) and one was [a 480-second timeout](https://github.com/Dsoto1/splitters/actions/runs/49055406591/job/150895910334). None of the six facing revisions contained the [later facing fix](https://github.com/Dsoto1/splitters/commit/07c020eb692ba8e39a40d842c8db29f7b0667e8b). Treat these as historical until reproduced on current code.

### Last 24 hours

I read the attempt-specific Actions log archives for all 43 `check/*` pushes created in the last 24 hours of the study that had concluded success or failure. These span 43 different commits, 31 individual checks and 12 trains. In each archive I used only the top-level E2E job logs. The 650 first-attempt shard jobs emitted 4,209 completed `FLOW` records totaling 811,483 seconds, or 225.4 hours across runners. The total excludes setup, queues and unfinished flows, including two local site startup timeouts in [152697021362](https://github.com/Dsoto1/splitters/actions/runs/49586792130/job/152697021362) and [152697021486](https://github.com/Dsoto1/splitters/actions/runs/49586792130/job/152697021486).

The [runner](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/e2e/run.mjs#L27963-L28016) includes both tries in one duration. Measuring log time from `RETRY` to the matching `FLOW` gives about **12,468 seconds across 50 retries** (1.54% of flow time). This excludes cleanup before the retry marker. Of these, 34 recovered and 16 still failed.

| Flow | Completed | Passed on retry | Still failed | Second-try seconds |
|---|---:|---:|---:|---:|
| splitscreen9 | 28 | 4 | 10 | 3,481 |
| arsenal | 40 | 4 | 0 | 1,229 |
| flashing6 | 41 | 2 | 0 | 1,087 |
| classes | 40 | 5 | 0 | 526 |

For `splitscreen9`, the first reported failure involved the wall nine times and R3 five times. All nine wall logs showed `squeezed=false` alongside a close camera and hidden body at the same wall target `[-4, 0.2, 0]` with yaw 0. [Job 152698114234](https://github.com/Dsoto1/splitters/actions/runs/49586869726/job/152698114234) shows both tries. Check the [current positioning wait and later view read](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/e2e/run.mjs#L23455-L23472) on the integrated revision. Capture placement error, view state and both seats’ visibility on the same frame through timeout. Keep the thresholds and require a deliberately obstructed setup to fail. Historical signatures alone cannot establish a cause or whether a later fix worked.

**Separate GitHub job reruns** added 18,003 flow-seconds in 13 re-executed shards across 11 runs. Matching on run and flow name, 55 of 89 completions reran flows that had already passed cleanly, consuming 8,440 seconds. In seven shards where only `splitscreen9` failed initially, 41 such repeats accounted for 6,518 seconds. Six such flows took 798 seconds in [job 152740634197](https://github.com/Dsoto1/splitters/actions/runs/49586869726/job/152740634197) before the same red result. Treat this as an upper bound on avoidable rework. One earlier pass [needed a retry](https://github.com/Dsoto1/splitters/actions/runs/49486791114/job/152390605409) on replay. Pilot isolating `splitscreen9` within the shard cap, tracking extra setup, last-job finish and failures caught. Keep the existing one-retry limit.

### Give the branch owner a head start

Over the full week, in 77 first attempts that logged a final flow failure, the median interval from the earliest retry that ultimately failed to the last completed success or failure job was **18.0 minutes**. Even after the first confirmed flow failure, **12.0 minutes** remained at the median (p90 33.0). The [cleanup job](https://github.com/Dsoto1/splitters/actions/runs/49599756797/job/152759909537) retried at 17:46:28 UTC, logged failure at 17:50:15 and the last job finished at 18:12:45.

Keep [all-shard results on checks](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/.github/workflows/ci.yml#L37-L45). Emit a concise job annotation at retry with the first assertion, observed value, expected value, scenario, revision and shard, and update the diagnosis at final failure. Let the branch owner start reading it while other jobs run. The retry is provisional. Measure time to diagnosis before claiming a time saving.

## CI03 · Split expensive checks at existing boundaries

**Medium priority.** In the same final 24 hours, the three flows below cost 81,489 seconds together in the original jobs. Every observed completion of those three passed on the first try. Splitting helps scheduling and targeted selection. Running every part still costs the underlying work.

| Flow and candidate parts | Observations | Median whole flow | Approximate part medians, seconds |
|---|---:|---:|---:|
| [editorux](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/e2e/run.mjs#L1717-L1727) · initial page / interface and layout / remaining helpers | 40 | 667 s | 261 / 162 / 245 |
| [editortools](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/e2e/run.mjs#L6951-L6968) · helpers 1–4 / 5–8 / 9–16 | 40 | 598 s | 161 / 171 / 263 |
| [flashing4](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/e2e/run.mjs#L18379-L18402) · night / day | 41 | 558 s | 203 / 363 |

To reproduce the estimates, subtract the rounded duration from the end timestamp. Cut at the first and third [editorux](https://github.com/Dsoto1/splitters/actions/runs/49599756797/job/152759909648) and fourth and eighth [editortools](https://github.com/Dsoto1/splitters/actions/runs/49599756797/job/152759909572) `PASS no page errors` lines, and the fourth [flashing4](https://github.com/Dsoto1/splitters/actions/runs/49599756797/job/152759909537) recorded moment. Medians are independent. Only three of these 121 observations ran on the last E2E shard to finish in the first attempt. Prioritize targeted selection over splitting solely for wall time.

Start with [flashing6](https://github.com/Dsoto1/splitters/actions/runs/49599756797/job/152759909556) for retry savings. [Both retries](https://github.com/Dsoto1/splitters/actions/runs/49486469048/job/152353532141) followed the `noticed` activity check in the no-uniform-buffer scene. Replaying the other scenes through the `water` result took about 317 and 362 seconds. Give the existing no-uniform-buffer scene its own flow. Keep the [activity threshold](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/e2e/run.mjs#L20188) and record unrounded values for diagnosis. Require identical moment names, modes, frames, thresholds and assertions before and after, then compare total runner time and last-shard finish on the same selections.

## CI04 · Measure the wait before the winning train

**Main received 60 landings in seven days** (57 trains and three standalone, 8.6/day). The other three main pushes were [one HANDOFF claim](https://github.com/Dsoto1/splitters/commit/cb95583000db6c545b0d2f47e5e4552b99702ba8), [another](https://github.com/Dsoto1/splitters/commit/6ed877616ef4100022e901efb3e77238d94cee6f) and [one notes-only train](https://github.com/Dsoto1/splitters/commit/5a17febca5b0165ae34f4a5f4b394f4562c04f2d). I checked each push against the previous main and [the final SHA](https://github.com/Dsoto1/splitters/commit/3a2b25e944c39a076ad95b14a5716018caf7daa1) by Git ancestry. Every counted push equals or descends from a successful candidate. A landing may contain multiple changes, including tooling or tests.

| Elapsed minutes, including retries | n | Median | p90 |
|---|---:|---:|---:|
| Branch check green → eventual winning train created | 70 | 47.6 | 223.6 |
| Branch check green → main push | 70 | 122.6 | 289.0 |
| Winning train CI created → green | 57 | 55.8 | 97.7 |
| Final candidate green → main push | 60 | 1.6 | 3.5 |
| Main push → main workflow finishes | 60 | 10.2 | 17.3 |

The windows use push-run `created_at` as a proxy for push time and completed-run `updated_at` for the end, with linear percentile interpolation. The main workflow runs after integration. For branch waits I matched the latest successful in-window check on the exact second-parent SHA of a train merge, excluding notes and known reports. This covers 70 of 110 such branch entries. Omitted cases include later documentation commits and stacked work. The interval includes earlier failed trains and time before readiness was declared. The [two-hour timer rule](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/docs/PROCESS.md#L54-L67) applies only to an eligible singleton when the lock is free and was introduced during the week.

**20 of 70 waited over two hours.** Other landings and attempts held the lock for 67.6 of 111 summed branch-hours of waiting. Overlaps can count the same minute for multiple branches. After the [train-first rule reached main](https://github.com/Dsoto1/splitters/commit/3959c6affdd8d1d28dc019080ae1d418274e31a1), 11 of 112 new branch checks were created under train locks, seven while the train workflow itself was active. [One check](https://github.com/Dsoto1/splitters/actions/runs/49536380212) started 16 minutes into [this lock’s train](https://github.com/Dsoto1/splitters/actions/runs/49534097156). Some starts were near-simultaneous or urgent. Record readiness time and check the live lock before admitting heavy jobs. Track p90 from readiness to main alongside landings/day so moving the wait outside Actions cannot masquerade as a gain.

### Why the fast path matters

Of 30 winning trains carrying one work tip, **nine** had explicit green code reuse in the plan log. Their median CI duration was **9 min 21 s** against **60 min 52 s** for the other 21. Compare [a reuse plan](https://github.com/Dsoto1/splitters/actions/runs/49064277781/job/150922845350) and [a rebuilt candidate](https://github.com/Dsoto1/splitters/actions/runs/49543358211/job/152538099204). This is an observed difference between groups with different workloads.

I compared the train tree against the tip it took using the [repository’s code-equivalence rule](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/tools/ci/greenTree.mjs#L1-L27). All nine reused trains matched. Of the other 21, 18 had non-documentation differences. Three matched their incoming tip but had no exact green branch SHA in the sample. For example, the [green terrain check](https://github.com/Dsoto1/splitters/actions/runs/49456579671) preceded a [main merge](https://github.com/Dsoto1/splitters/commit/8d200e5afd68bde1fc37cfdf37e7446339426c9d) that changed code. A matching incoming tip alone is insufficient.

Use the [existing fast path](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/docs/PROCESS.md#L109-L117) promptly when one eligible branch is ready on current main and has green proof. Record whether the next candidate still matches, and which non-doc paths broke the match if it changed. Keep batching independent ready work and checking the combined result. Do not split every batch to chase the faster median.

## CI05 · Isolate failures while retaining the merged-candidate check

Of 71 distinct train runs, 43 passed on attempt one, 15 passed on retry, 11 failed and two were cancelled. These include the successful notes-only run. The 13 unsuccessful trains held the landing lock for **15.8 of 74.2 train-lock hours**. I counted [lock acquisitions](https://github.com/Dsoto1/splitters/commit/dadba5dacafd592b45ee26970138b01a6c6125ce) through release or [reassignment](https://github.com/Dsoto1/splitters/commit/5a91a321f69a331a9ef1106e56c0ba0e7f6064a0), ignoring repeated notes. Among the 57 winning code trains, median workflow time was 41.8 minutes on first-attempt successes and 87.8 on retry successes. This difference includes varying workloads.

On Dec 15, [flashing5 failed](https://github.com/Dsoto1/splitters/actions/runs/49560779988/job/152605365503) on a four-branch [candidate](https://github.com/Dsoto1/splitters/commit/a0a4eb82b3f684c78e2d8a5761546d31b20c2fcc). The [replacement](https://github.com/Dsoto1/splitters/commit/7f8133ad4607f420186c234fb2da8fbd30604525) omitted `perf-splitanim` and retained the same three other work tips. [splitscreen2](https://github.com/Dsoto1/splitters/actions/runs/49570235824/job/152638055727) and [splitscreen9](https://github.com/Dsoto1/splitters/actions/runs/49570235824/job/152638055738) then failed and [both](https://github.com/Dsoto1/splitters/actions/runs/49570235824/job/152670672142) [passed](https://github.com/Dsoto1/splitters/actions/runs/49570235824/job/152670672199) on retry. The three reached [main](https://github.com/Dsoto1/splitters/actions/runs/49586768413) 119 minutes after the first train started. The sequence alone cannot identify the cause of the first failure.

Keep the [lock and checked-code safeguard](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/tools/ci/autoland.mjs#L153-L169). With a recorded failure on its own train, the [timer](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/tools/ci/trainTimer.mjs#L83-L105) retries a first non-success unless main moved with code and remembers only an exact rejected set. Only [one train](https://github.com/Dsoto1/splitters/commit/14193c68babcac33d9c282dab4cd23a275a5242d) was timer-owned this week. Apply the same policy to manual and timer trains. Retry a known transient once. For a reproduced failure, hold the implicated SHA and dependents, then check the independent remainder together. Ask the lane leads to review ambiguous combinations. Make holds machine-readable across lane notes. For example, the [v77 hold](https://github.com/Dsoto1/splitters/blob/d8b1bc65655dc69da643f357f84c76b495ab3bb8/docs/QUEUE.md#L105-L107) is prose that the [ready parser](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/tools/ci/train.mjs#L110-L126) cannot use to veto a valid entry elsewhere. Verify a held tip stays out even when another branch joins. Clear the hold after the stated prerequisite and a fresh green check.

## CI06 · Protect runners for the next landing

**High priority.** Across all 379 runs, I took attempt 1 explicitly for reruns, excluded skipped, cancelled and unfinished jobs and kept successes and failures that finished by the cutoff. The 9,012 jobs used **1,899.5 runner-hours**, including 1,533.6 hours of E2E (80.7%), 142.2 of unit tests and 108.6 of perf jobs. The 120 branch runs green on attempt one took a median 68.3 minutes. The 38 that went green after a rerun took 97.2 minutes including the wait to rerun. Another 56 ended red, 23 were cancelled and two were open.

| E2E runs overlapping at job creation, including itself | Shards | Median wait | p90 wait | Median execution |
|---|---:|---:|---:|---:|
| 1 | 1,240 | 0.1 min | 7.3 min | 19.4 min |
| 2 | 1,347 | 5.8 min | 25.3 min | 19.8 min |
| 3 | 1,136 | 17.5 min | 41.3 min | 19.8 min |
| 4–5 | 671 | 30.1 min | 51.7 min | 20.0 min |

For the 4,394 E2E jobs I counted distinct runs between their first E2E job creation and last E2E completion in this sample (282 runs). Wait is job creation to start. Execution is start to finish. This measures the number of overlapping E2E stages, including queued shards. Other workflows and later attempts also compete for runners. Large overlaps may reflect long waits as well as cause them. These comparisons cannot predict the effect of changing concurrency.

**Proposed trial between trains.** Keep the [existing four-check ceiling, alternating lanes, train priority and urgent exceptions](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/CLAUDE.md#L24-L33). First log when a branch is ready for a check, active runs across both lanes, lock holder, first job start and oldest waiting SHA. Count live Actions runs including queued work. With owner approval, trial staggering the third and fourth full E2E submissions while two are active, within the existing limit. Give the oldest eligible change the next opportunity. Do not occupy runners with waiting jobs, cancel useful checks or take the landing lock to reserve a slot. Keep preparing the next lane locally. Count additional waiting before submission against the trial.

## Recommended sequence for the leads

These are recommendations for review. No new assignments or changes to the [owner’s priorities](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/docs/QUEUE.md#L39-L40) were made.

| Order | Suggested lead | Smallest useful step | Evidence to proceed |
|---|---|---|---|
| 1 | B, existing camera owner | Finish the [current camera follow-up](https://github.com/Dsoto1/splitters/actions/runs/49610256750). Keep the shared failure separate from product fixes. | Same-frame evidence, a negative control and the affected candidates rechecked. Check for different failure signatures. |
| 2 | A with B | Surface the first reason for a retry and the first confirmed failure immediately. Record ready times and lock conflicts. Use the current fast path when eligible. | Diagnostic available before job end, complete final results, green code equivalence and no stale ready entry. |
| 3 | A, for both leads to review | Simulate holds across notes, dependent changes, timer retries and changes to main. Then trial staggered full checks if approved. | Held work stays out when the set changes. Track throughput from before submission. |
| 4 | CI maintainer agreed by both lanes | Compare both selectors without changing execution. Measure one isolated flow or scene at a time. | No missing failures, maps or safety checks. Lower total cost without a longer last shard. |

**Scorecard for a trial.** Record a baseline first, then change one policy for a comparable week. Report branch-ready → submission → first green → declared ready → winning train → main and served build separately. Include median and p90, oldest pending age, landings and distinct work tips per day, first-try greens, repeated clean-flow seconds, lock-hours on unsuccessful trains, missed failures and regressions after landing. Separate urgent work, code-equivalent trains and stacked branches. This week’s exact-match check submission → main p90 was **327.5 minutes**. It omits time held before submission and work still unlanded.

**Keep a change only if** the end-to-end p90 improves without growing the pending queue or lowering comparable delivery volume. Revert the trial on missed coverage, a bypassed hold or a new release regression. Compare groups of similar size and risk before attributing an improvement. Do not trade away the [Reduce flashing checks](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/AGENTS.md), save compatibility, map migrations or the combined-candidate check.

### Reproduction notes

Use the repository’s `actions/workflows/ci.yml/runs` endpoint with `created=2026-12-08T18:30:00Z..2026-12-15T18:29:59Z`, all pages, keyed by run ID. Read attempt-specific jobs and log archives under `actions/runs/{id}/attempts/{attempt}`. Count only the root job logs, ignoring duplicate per-step files. Match `RETRY` to `FLOW` by job and flow. Count GitHub reruns separately by attempt and job ID. A retry recovery means the second try passed. It does not establish why the first failed. Run status can change after this snapshot and Actions artifacts expire.

For landing analysis walk main’s first-parent history between the pinned endpoints, match Autoland subjects to successful check runs and join each train merge’s second parent to its last green branch run before train creation. Compare candidate and tip with `git diff --no-renames --name-only` and the pinned documentation filter. Pair lock commits by holder, train and acquisition time until release or reassignment. For plan replay use the historical plan’s `GREEN_BASE`, file lists, map names, runner sources and `e2e-timings`, then repeat with the proven main base. Do not execute historical branches.
