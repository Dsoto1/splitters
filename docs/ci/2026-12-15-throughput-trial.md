# CI throughput trial, from 2026-12-15

Lane A's part of the CI improvement initiative (owner approved, 2026-12-15). The source is GPT's audit,
`docs/audits/gpt/CI-THROUGHPUT.md` on `wip/gpt-engine-audit` (CI01–CI06). Lane B owns E2E reliability (flow bodies,
splitscreen9, test splits, CI03). Every gate stays: the combined-candidate train check, the Reduce flashing checks,
save and map compatibility. A change becomes permanent only with evidence against the baseline below.

Built on `wip/ci-throughput`, one commit per item. Process detail is in docs/PROCESS.md.

## Baseline (GPT, CI runs created 8 Dec 18:30 → 15 Dec 18:30 UTC)

| Measure | Value |
|---|---|
| Runs read | 379 (239 branch checks, 71 trains, 63 main pushes, 6 scheduled) |
| Landings | 60 in 7 days (57 trains, 3 alone), 8.6 a day |
| Check submission → main, exact branch matches (n = 70) | median 206 min, p90 327.5 min |
| Branch check green → winning train created | median 47.6 min, p90 223.6 |
| Branch check green → main | median 122.6 min, p90 289.0; 20 of 70 waited over 2 h |
| Winning train CI created → green (n = 57) | median 55.8 min, p90 97.7 |
| Final candidate green → main (Autoland) | median 1.6 min, p90 3.5 |
| Main push → main workflow done | median 10.2 min, p90 17.3 |
| Trains | 71: 43 green first attempt, 15 on retry, 11 red, 2 cancelled |
| Lock-hours on trains that never landed | 15.8 of 74.2 |
| Winning code trains, workflow time | median 41.8 min first-attempt green, 87.8 green on retry |
| Single-tip winning trains | 9 of 30 reused a green check: median 9 min 21 s, against 60 min 52 s for the other 21 |
| Runner time | 1,899.5 runner-hours in 9,012 jobs; E2E 1,533.6 h (80.7%) |
| E2E job wait by overlapping E2E runs | 1 run 0.1 min · 2 runs 5.8 · 3 runs 17.5 · 4–5 runs 30.1 (p90 51.7); execution ~20 min throughout |
| Flow retries (week) | 24,750 flows: 269 passed on retry, 117 failed both tries; second tries ~29.2 runner-hours |
| Last 24 h | 50 retries, 12,468 s (1.54% of flow time); splitscreen9 10 of 16 persistent failures |
| Time left after the first confirmed failure | median 12.0 min (p90 33.0) until the run's last job ended |
| Checks started under a train's lock | 11 of 112 after the train-first rule (7 while the train's workflow ran) |
| CI01 replay | 3 of 99 eligible plans selected fewer flows against a newer green main; the camera check 106 → 6 flows |

## What each change does

### 1. CI02: failure reporting (commit 83e358aac)

`e2e/run.mjs` (the runner's RETRY/FLOW block only) prints a GitHub annotation from `e2e/annotate.mjs`:

- at a flow's **retry**, a `::warning` titled `e2e <flow> retrying (shard i/n)`: the first failed check (trimmed to
  300 characters), `Observed:` and `Expected:` where the check's text gives them (a trailing `(…)` is what was seen;
  `(at most N)` and `expected X, got Y` are read too), how many more checks failed, "provisional: the retry may pass",
  the shard and the sha;
- at the **final failure**, a `::error` titled `e2e <flow> FAILED (shard i/n)`: the same for the last attempt, and
  whether attempt 1 failed at the same check.

Annotations go to the job's check run while it runs, so they show on the run's page (Summary → Annotations) before the
other shards end; the job summary table is still written at the end. Tested in tools/ci/test/e2eAnnotate.test.mjs, and
locally with a deliberately failing two-check flow (not committed): the warning at RETRY, the error at FLOW FAIL.

### 2. CI05: holds and one red-train policy (commit c4f28fca1)

- `docs/ci/holds.json` (tools/ci/holds.mjs): held branch or sha, dependents, reason, next action, owner, date.
  `train.mjs` (`--ready`, trains by hand), `trainTimer.mjs` and `autoland.mjs` read it. A held branch or a dependent
  never enters a train; a branch whose merge brings a held commit in is refused (an unlisted dependent); Autoland
  refuses a green train that merged or holds a held commit (a hold added while it ran). Main's copy counts, plus holds a
  `wip/notes-*` branch added. A file that doesn't read stops every train. Seeded with the real hold:
  `wip/terrain-waterfalls` at 67d720c68 (map format v77 collides with `wip/map-match-defaults`; renumber to v79 after
  that lands, check again, then clear).
- `tools/ci/redTrain.mjs`, the same for the timer and a session (`train.mjs --after-red --holder X [--apply]`): red
  once, the failed jobs run once more; red again, the one branch whose own change selects every failed flow is dropped
  (`Dropped: branch@sha` in the lock, so it doesn't ride again at that commit) and the rest train again; anything else
  goes to the leads.

### 3. CI04: the wait before the winning train (commit 69bd05909)

- `node tools/ci/canCheck.mjs --branch check/<name>` before every check push: WAIT while a train holds the lock or
  4 check runs are in flight (queued, waiting or running push runs on `check/`, run 46932668681 left out). `train.mjs`
  shows the count and warns at 4 (trains still go first).
- Ready to land lines carry `· ready YYYY-MM-DDTHH:MMZ`; `--ready` shows each entry's wait; Autoland writes
  `[ready→main N min]` into the Done line.
- `--ready` marks entries whose green commit already holds main's code and prints `FAST PATH` for a single one; a
  one-branch train says whether its code equals the branch tip.

### 4. CI01 pilot: log only (commit c168cb97f)

On single-branch checks, the plan job prints the e2e plan against the newest green main commit under the head beside
the real one ("CI01 pilot" in the summary). Same selector, flow map and shard planner; full fallback on any doubt
(no green main under the head in 30 commits, GitHub silent, an unknown commit, the selection rules changed since).
Nothing about what runs changes.

## How to measure the effect (GPT's scorecard)

Record a week with the changes in place and compare with the baseline above, one policy change at a time.

| Measure | Source | Keep if |
|---|---|---|
| branch ready → submission → first green → declared ready → winning train → main, and served build, each median and p90 | check and train runs (`gh api …/actions/workflows/ci.yml/runs`), the ready times on Ready to land lines, Autoland's `[ready→main N min]` | the end-to-end p90 improves |
| Oldest pending age (Ready to land), landings a day, distinct work tips a day | QUEUE history, main's first-parent log | the queue doesn't grow, volume doesn't drop |
| First-try greens; repeated clean-flow seconds (flows run again after passing); lock-hours on unsuccessful trains | run attempts and jobs, `FLOW`/`RETRY` lines, the landing-lock log | down |
| Time to diagnosis: from the first `RETRY` that ends red to the first annotation seen, against the run's last job end | annotation and job timestamps | the owner reads the failure before the run ends |
| Missed failures and regressions after landing | red main or nightly runs on code a check passed | none |
| CI01: flows the alternative would leave out, and any that failed in the same run | the "CI01 pilot" summary lines against the run's failures | no missed failure over a week; then the owner decides |
| Holds | trains, `--ready` and Autoland output; `Dropped:` lines in the lock | no held tip in any train |

**CI01, runs noted by hand** (the plan as it ran, and what the pilot's line says for the newest green main):

| Run | What it held | As it ran | Against the newest green main |
|---|---|---|---|
| 50984027692 (22 Dec, lane B; cancelled before a shard ended) | one test file | 128 flows, 20 shards, 26,281 s | 1 flow, 687 s |
| 51218525107 (23 Dec, HIDDEN-LAMPS) | two code files, one changelog line, documents | 196 files, 130 flows, 20 shards, 27,495 s | 35 files, 22 flows, 6 shards, 4,520 s |

Both had merged main into the branch, so main's green commits stood behind the second parent.

Separate urgent work, code-equivalent (fast path) trains and stacked branches. GPT's baseline exact-match submission →
main p90 is 327.5 min; it omits time held before submission and unlanded work, which the ready times now record.

**Keep a change only if** the end-to-end p90 improves without growing the pending queue or lowering comparable delivery
volume. **Revert** on missed coverage, a bypassed hold or a new release regression.

## CI06: staggering full E2E checks (a plan; not enabled)

GPT: with 4–5 overlapping E2E runs the median job waited 30.1 min to start; execution stayed near 20 min. The trial is
for after items 1–3 have landed, **and only with the owner's go**:

1. **Log first** (one week, no behaviour change): for each check push, the time the branch was ready to check, the live
   check runs across both lanes (canCheck's count, queued included), the lock holder, the first job's start and the
   oldest waiting sha. canCheck already prints the count and the lock; the leads paste its line into HANDOFF's
   "Checking" line.
2. **The trial** (one week): while two full E2E runs are active, a third and fourth full check wait (canCheck says
   WAIT) until one finishes; within the existing 4-run ceiling; the oldest eligible change goes next; urgent fixes as
   today. No runner is held by waiting jobs, no useful check is cancelled, the landing lock is never taken to reserve a
   slot, and the next lane keeps preparing locally.
3. **Count against it** the extra waiting before submission, so moving the wait outside Actions can't look like a gain.
   Compare median and p90 job wait, last-shard finish, and ready → main with the logged week.

Needs: the owner's go (item 2 changes when checks may be pushed), and a canCheck option for the 2-full-runs rule
(full = the plan's E2E shard count at the maximum).

## Open decisions

- **Owner:** CI06's trial (above) once items 1–3 land; whether `docs/ci/holds.json` (docs: no CI to add or clear a hold)
  is the right home rather than `tools/ci/`.
- **Leads (A and B):** the red-train policy drops a branch only when exactly one branch's own change selects every
  failed flow; a shared failure (splitscreen9 on a train of unrelated changes) goes to review, never dropped by guess.
  CLAUDE.md's "Landing" item 1 could name `canCheck.mjs`, and item 2 the ready time.
