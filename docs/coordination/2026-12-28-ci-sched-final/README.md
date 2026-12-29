# CI-SCHED-a: the trial's end (lane B's part)

Window: 21 Dec 22:11:36 to 28 Dec 22:11:36 UTC, up to 20 machines for a full plan with room kept for a retry of long flows.
Every check run in it that wasn't cancelled (the list: `window-runs.tsv`, every run: `table.md`), read from GitHub with
`docs/ci/2026-12-21-ci-sched-trial-lane-b/` `jobs.mjs`, `logs.mjs`, `trial.mjs`. Before: the six earlier full first attempts.

| Full runs, first attempts | 16 machines, before | up to 20, the trial |
|---|---|---|
| runs | 6 | 107 |
| browser flows started | 733 | 14,946 |
| flows in a full plan | 127 to 129 | 127, growing to 155 |
| first attempts missed or failed, per 1,000 flows | 8.2 (6) | 7.4 (111) |
| runs' shards that ran into the 42 min limit | 2 in 6 runs | 6 in 107 runs |
| retries that could not start any more | 3 | 12 |
| flows not run because time was up | 2 | 15 |
| longest browser job, min / median / max | 36 / 39 / 41 min | 27 / 33 / 41 min |
| whole run, min / median / max | 46 / 70 / 145 min | 40 / 50 / 104 min |
| machine minutes, median | 543 | 579 |

- The six before are few, and some of them overlapped (145 min); read the first column as an order of size. (The trial's own
  summary line for 16 machines counts eleven runs; it takes in later partial plans, so it isn't used here.)
- The machine minutes grew with the suite (about a fifth more flows), not with the number of machines.
- The six that ran out: `splitscreen5`, `colourvision2` (23 Dec), `sceneretention`, `flashing11` (25 Dec), `teamsetup` (27 Dec),
  `flashingSplit2` (28 Dec). Each was a late flow on a slow machine or a second attempt of a long one.

## What the return to 16 means today

The suite has 154 flows. 16 machines are now planned at about **31 min each** (24 to 27 before the trial: docs/ci/2026-12-21-shard-trial.md), the limit is 42. Lane A
measured in December how much longer a shard takes than planned: one in ten 1.32 times, the worst 1.70 times. 31 min at 1.32 is
41 min, with nothing left for a retry. So a run cut off by the clock, not by a fault, becomes likely in many full runs. The first
full run on 16 was `check/guns-round-20261228`, run 52400087205 (22:34 to 23:23 UTC on 28 Dec): green, but **the slowest
machine ended with 63 s left** of its 42 minutes, with no retry in it; five more ended with 320 to 444 s left, too little for a
long flow's second attempt.

## Recommendation, for the owner

**Keep up to 20 machines and the retry room for full plans, without an end date.** The repository is public, so the minutes cost
nothing; GitHub runs 20 of our jobs at a time, so with two checks at once the second one waits. That is no change to deadlines,
assertions, retries, the four-run ceiling or the landing turns. If yes: lane A changes `e2e/shards.mjs` and
`docs/ci/shard-trial.json` (its writer). If no: 16 stays, and the suite needs flows split or a smaller full plan soon.
