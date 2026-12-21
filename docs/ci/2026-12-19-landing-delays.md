# Where landing time went, 16 to 19 Dec 2026

Lane A, 2026-12-19, for the owner's "eliminate unnecessary landing delays". Evidence only: nothing here changes a
workflow file. The window is the 72 hours from 2026-12-16 16:30 UTC to 2026-12-19 16:30 UTC: 176 CI runs (96 on
`check/<name>`, 40 on `check/train-*`, 40 on `main`), 84 Train timer runs, 163 Autoland runs, read from the GitHub
API (runs, each attempt's jobs, the failed jobs' logs and the logs of e2e shards that left an `e2e-flaky-<i>`
artifact). How to reproduce it is at the end.

## The short version

| Where the time went | Count | Cost |
|---|---|---|
| Waiting for a runner (the account runs 20 jobs at once) | 58 of 87 full check runs and 11 of 30 full trains had a shard wait over 15 min to start | a full check's last shard started 27 min (median) after its build, a train's 10 min; trains lost 6.4 h in all |
| Re-runs after a red first attempt | 26 runs (8 trains, 18 checks) | 1,072 min between the first attempt's end and the run's end; 551 of them the re-run itself |
| Flows retried inside a shard | 69 flows passed on their retry | 941 min of shard time for both attempts; 5 shards ran 44 min or more of their 45 |
| Trains that ran and could not land | 4 of 40 | 3 red (116, 69 and 43 min) and one green after a re-run but carrying a held branch (197 min) |
| Faults that were not the code's | 2 trains | +50 min (GitHub checkout failed in 7 jobs), +31 min (an artifact upload timed out) |

36 landings reached main through Autoland. From the train's push to main: median 50 min, a quarter over 64 min, a
tenth over 89 min, the longest 113 min. Six went by the fast lane (the train's code equal to a green check: median
9 min). Green to landed is 1 min (median; Autoland). Between two landings: median 95 min, a tenth over 3.5 h, the
longest 4.5 h.

## 1. Waiting for a runner

The account runs at most 20 jobs at once (docs/ci/2026-12-14-speed-gains.md). In these 72 hours the running jobs
stood at exactly 20 for 27.1 hours, and at 16 to 19 for another 15.3. A full run is 32 jobs and 476 runner-minutes
(median of 119), so one full run alone fills the account for about 24 minutes; 57,964 runner-minutes were used of
the 86,400 there were (67 %): 72 % by check runs, 25 % by trains, 3 % by main.

How long a full run's last e2e shard waited to start after its build finished, by how many other long runs were in
flight at that moment:

| Other long runs in flight | Runs | Median wait | 90th percentile |
|---|---|---|---|
| 0 | 13 | 4.2 min | 5.1 min |
| 1 | 26 | 7.8 min | 27.1 min |
| 2 | 37 | 24.4 min | 51.7 min |
| 3 | 37 | 36.3 min | 54.1 min |
| 4 or 5 | 4 | 46 to 77 min | |

A full check run took 67 min (median) from push to its last shard's end, 96 min at the 90th percentile; its longest
shard ran 33.5 min. The difference is the queue. A third and fourth check in flight do not finish sooner than they
would have by starting later: they wait in the queue, and the train that starts beside them waits with them (a
train's last shard: median 10 min, 90th percentile 32 min, the longest 64 min: train 223814, 102 min in all with
no failure).

## 2. Re-runs

26 runs needed a second attempt. Someone or something pressed re-run quickly (median 1 min after a check's red, 6
min after a train's; the slow ones were 104, 115, 53 and 52 min), so the idle time is small: 451 min in all, 271 of
it in those four. The re-run itself costs more: 551 min, a median of about 27 min each, because a re-run of a failed
e2e shard runs the whole shard again (7 or 8 flows, 25 to 39 min) for the one flow that failed.

What failed on a first attempt, and who has it:

| Failed | Runs | Status |
|---|---|---|
| e2e crashreport | 4 | fixed by lane A on 2026-12-17 (launch recovery); not seen since 12-17 06:20 UTC |
| e2e flashing6 (`farblast`) | 4 | lane B, `wip/fix-farblast-flake`, and the flow's split |
| e2e colourvision | 4 | lane B, `wip/fix-colourvision-redraw` |
| unit, mapRecovery.test.ts (MR06 and the two-tab save) | 4 | lane B, `wip/fix-mr06-race`, `wip/fix-mr06-delete` |
| unit, optics.test.mjs (20 s time-out) | 2 | lane B (fixed in its fix-flakes-b check) |
| e2e dodgeroll, warmvariants, warmvariants2 | 5 | dodgeroll not seen in this shape since 12-17; the warm-up flows were their own branch's work |
| e2e classes, splitscreen, splitscreen2, splitscreen4, splitscreen10, arsenal, chathost, hostpage | 1 each | classes fixed 12-18; the rest lane B's or under diagnosis |
| GitHub: checkout failed (network) in 7 jobs; an artifact upload timed out | 2 trains | not the code |
| The e2e job's 45 minutes ran out (3 flows not run or cut short) | 1 | after colourvision's retry in the same run |

Trains: 8 of 40 needed a re-run, 356 min from the first attempt's end to the run's end. Three more stayed red
(212611: classes twice; 155036: splitscreen2; 184013: the MR06 unit test, which also stopped its perf jobs).

## 3. Flows retried inside a shard

69 flows failed and passed on their retry: 941 min of shard time for both attempts. The most: flashing6 12 times,
392 min (lane B); crashreport 8 times, 79 min (fixed); colourvision 55 min; arsenal 55 min; the joins of a hosted
match (party, lobby, community, hostcontrols, handoff, chathost, hostgame) 16 times, 153 min. A retried flow is
what pushes a shard to its limit: of 2,283 e2e shard jobs the median ran 23.6 min and the 90th percentile 31.6, 11
ran 40 min or more and 5 ran 44 or more.

The hosted-match joins are worth a line because the time was avoidable. The flows waited only for play: a join that
had failed in its first minute cost the whole wait, 4.5 to 9 minutes of the shard each time, and the check then said
"a friend joins…" with no reason, so twelve failures in four days left nothing to root-cause. This batch
(`wip/fixes-20261219-flakes`) makes those waits end when the join ends, with the menu's reason and the page's
warnings in the message; the time allowed is unchanged.

## 4. Trains stopped, refused or wasted

- **Red: 3 of 40** (above). The one policy for a red train (tools/ci/redTrain.mjs) did its one re-run each time.
- **Green but not landable: 1.** Train 234845 went green on its re-run after 197 min and was not landed: it had
  merged `wip/fixes-20261217`, which is held (CI05). The train now leaves out a branch that brings in a held one
  when it is built (seen working on 12-18 21:01: "left out wip/fix-s04-entry brings in held wip/s04-replay-tool").
- **Left out for conflicts:** `wip/notes-lead` twice (docs/QUEUE.md, not a union of added lines), and on 12-18
  21:01 the Train timer found "only notes merge, the landable branches conflict" and started nothing.
- **Train timer:** 84 looks. 35 found the lock free and nothing to do, 38 found it held by a running train, 3
  started a train (two for a branch that had waited 8 h 28 min and 9 h 18 min alone on the list), 1 re-ran a red
  train, 1 gave up on one.
- **Cancelled check runs:** 4 (a newer push, or cancelled while queued to let another go first).
- **A run that reads cancelled with every test green** (lane B's note, run 50503169004): ci.yml's release job uses
  one concurrency group for all check branches, so a waiting release is cancelled when another check queues its own.
  A group per branch, or not reading a cancelled release as red, would end it (CI06's release question, with GPT).

## 5. Three changes, cheapest first, with what each would save

1. **A re-run of a failed e2e shard runs only the flows that did not pass.** On a run's second attempt the shard
   would read its own first attempt's `e2e-timings-<i>` artifact (the flows that passed; `tools/ci/carry.mjs`
   already reads the same file for a push after a red run) and run the rest. In this window 20 of the 26 re-runs
   were one or two e2e flows; each ran 7 or 8 flows for 24 to 39 min where the failed flow alone, with the job's
   set-up, is 5 to 10. About 20 min a re-run: 6 to 7 hours of waiting in 72, and each of the 6 trains that landed
   after a re-run about 20 min sooner. A few lines in the e2e job (an artifact download on `run_attempt > 1`) and
   in the selection; no check is skipped that did not pass on the same commit in the same run.
2. **Two full checks in flight, not four, while the queue is the limit** (CI06 step 2, already planned: these are
   its numbers). `tools/ci/canCheck.mjs` says WAIT at 4. With one other long run in flight a run's last shard
   starts 8 min after its build; with two, 24 min; with three, 36 min. Holding the third and fourth costs them
   nothing (they would have queued anyway) and gives a train the runners: trains lost 6.4 hours to the queue in
   this window, 11 of 30 waiting over 15 min for a shard. One number in canCheck and its test.
3. **A failed upload or checkout is tried again in the step, and the three e2e artifact uploads do not fail the
   job.** Train 123606 went red and lost 31 min because `upload-artifact` timed out after every flow had passed;
   train 195527 lost 50 min to a checkout that could not reach GitHub in 7 jobs. `continue-on-error` on the
   timings, flaky and screenshots uploads (the tests' result is the job's result) and a second try of checkout.
   81 min in this window, and two trains that would have landed first time.

Not proposed, because it is in hand: the flakes that cost the most runner time and the most re-runs (flashing6,
colourvision, the MR06 unit test) are lane B's open branches; crashreport and classes are fixed.

## Data and reproduction

`gh api "repos/<owner>/<repo>/actions/workflows/ci.yml/runs?created=>=2026-12-16"`, then for each run and attempt
`…/actions/runs/<id>/attempts/<n>/jobs?per_page=100` (each job's `created_at`, `started_at`, `completed_at`,
`conclusion`), and `…/actions/jobs/<job>/logs` for failed jobs and for shards with an `e2e-flaky-<i>` artifact
(`FLOW <name> FLAKY|FAIL in <s> s`). The Train timer's and Autoland's one-line results are in their runs' logs
("Train timer: …", "Autoland: …"). A job carried over into a second attempt is counted once (same name and start
time). "Long run": more than 10 min from created to updated. The queue wait is a shard's `started_at` less the
later of the build job's `completed_at` and the shard's `created_at`.
