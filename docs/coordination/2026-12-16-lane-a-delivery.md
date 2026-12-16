# Lane A delivery board (2026-12-16, 00:30 UTC; the lead keeps it current)

Owner, 2026-12-16: land the accumulated fixes efficiently with every gate kept; resolve the CI throughput blocker
with lane B; CI02/CI04/CI05 first, then the CI06 trial; measure against GPT's baseline
(docs/ci/2026-12-15-throughput-trial.md on `wip/ci-throughput`).

## The CI throughput blocker (splitscreen2)

- `check/ci-throughput` bddfe1445, run 49649092193, job 152934981786: `splitscreen2` failed on both attempts at
  `couchJoin`, `page.fill('#couch-type-2')` waiting 90 s. Only that flow failed.
- **Same failure as lane B's fix.** Lane B's `wip/split-screen-pad-test` 24eccc020 (commit 7a84114c5, not on main) says
  it: on a slow runner the test's tap of A lasted past READY_HOLD_MS (600 ms), counted as the hold to be ready, and a
  ready player's Y opens no name keyboard. Lane B owns the flow; the branch waits on lane B's list, unchecked.
- **Why it failed silently:** couchJoin records the keyboard's wait as `open = false` and goes straight on to
  `page.fill`, which waits 90 s (each attempt ~5 min). Lane A's helper builds `wip/couch-fail-fast` on top of lane B's
  branch: a missing prerequisite throws at once with card 2's state; offered to lane B to take or merge.
- **Plan (owner relaying lane B, 2026-12-16):** lane B lands `wip/split-screen-pad-test` itself (the tap and the held
  bots), its check right after lane B's current train. Then `wip/ci-throughput` merges main and carries only
  `wip/couch-fail-fast`'s diagnostics, and re-checks.

## Being built

| Branch | What | Owner |
|---|---|---|
| `wip/couch-fail-fast` | couchJoin fails fast with diagnostics (on lane B's pad-test fix) | lane A helper |

## Prepared, waiting for a check slot (merge main + prepush, then `check/<name>` between trains)

Checked one at a time by the lead's chain, at most 4 runs across both lanes, none while a train holds the lock.
Branches contained in another are not checked separately (one run instead of two).

| Branch | Tip | Contains | Notes |
|---|---|---|---|
| `wip/fix-picker-owner` | c46d8c625 | I02, I04, T02 | its check started 00:04 as lane B's train took the lock; cancelled to keep "no checks under a train"; re-run between trains |
| `wip/fix-launch-recovery` | 236aef817 | LD02, LD03 | |
| `wip/sim-start-progress` | b849912b3 | WK01, WK02, WK03 link-ups + WK03 progress/cancel (owner-approved) | contains `wip/fix-sim-worker` 2885c39a8 |
| `wip/match-endings` | 6f60373d6 | ME01–ME03 + HC01, HC02, HC04, BT03, LR02 merge, `hv` (owner-approved) | contains `wip/host-continuity` dfa895d11 and `wip/match-integrity` |
| `wip/fix-coop-carry` | a01e0ca76 | BT05 | **deploys hub** (packages/server) |
| `wip/save-integrity` | 6006013d8 | SV01–SV12 | **deploys hub**; owner backup first (docs/SAVE_INTEGRITY.md) |
| `wip/fixes-20261215` | 797698112 | RawTexture, AS5 | Custom match fix dropped (revert commit): its own new memory check reads "old screens 1 → 1" only on CI's Chromium 141 (runs 49514450726, 49599756797, every attempt), never locally (0 → 0 on Chromium 153 and the 141 headless shell, throttled, CI=1) |
| `wip/ci-throughput` | 3fc662b5b | CI01 pilot, CI02, CI04, CI05, trial doc | red on splitscreen2 (above) |

## Landed (14:35 UTC)

- **Train A1** (check/train-20261216-134634, run 49811472340, Autoland): main c8634f80 → 0f7188a57. Lane A: `wip/fix-launch-recovery`, `wip/sim-start-progress`, `wip/ci-throughput` (CI02/04/05, couch fail-fast), `wip/menu-trim` (menu first download 808.2 → 734.9 kB gzip), `wip/fix-picker-owner`, `wip/fixes-20261215` (RawTexture, AS5); lane B: `wip/fix-graphics-recovery`; both notes branches.
- The first run (check/train-20261216-124057, run 49798989985) was red on `crashreport` only: the train's union merge of e2e/run.mjs put sim-start-progress's slow-start check inside launch-recovery's new function, out of `HUB_PORT`'s scope. Fixed on the branch (the check is its own part, given the port; launch-recovery merged in by hand), `crashreport` passed locally, then green.

## Checking (16:45 UTC)

- `check/save-integrity` at 2423ddd8d (main 0f7188a57 merged; prepush passed), run 49835685790. CI06 log: ready 15:40, pushed 15:40, canCheck "GO" with 2 of 4 in flight.
- `wip/fix-coop-carry`: main merged at fe9fa6d69 (one conflict in chain.test.ts's test hello: kept both `mf` and `pk`); prepush running, then its check.
- `wip/match-endings` (71917c5a3, main merged): its first prepush was cut off by a time limit mid unit tests (no failure); running again after coop carry.

- Lane B (17:20 UTC): its hub fixes `wip/fix-spectator-release` (762e414bd), `wip/fix-held-places` and `wip/fix-listing-format` carry the same hub hold on wip/notes-b. One hub train for all six (A2 plus these three) after lane B's train 172032 lands: lane A's turn, run by lane A's lead once each branch is green on the latest main. The owner's backup is done (15:27 UTC); that day's go covers the whole hub train, then one deploy. Lane B's train 165742 has Autoland off and won't land.

## Blocked

| What | Why | Unblocks it |
|---|---|---|
| Train A2 landing | it deploys the hub | the owner's backup and that day's go |
| Custom match fix (b90df4c21 + c626ac968, out of the batch) | a screen kept alive only in CI's full Chromium 141; no retainer path yet | lane A: a heap-snapshot diagnostic in its check printing the retainer chain, then fix; not urgent |

## The next two lane A trains

1. **A2, match rules and hub (deploys hub; owner's backup and go first):** `wip/match-endings`, `wip/fix-coop-carry`,
   `wip/save-integrity`. Scoring, host handoff, dedicated travel and saves; the hub restarts once for the three.
   Production's timer is off, so landing doesn't deploy; the owner deploys by hand after the backup.
2. **A3, client fixes (no hub change):** the next fix batch (AS1–AS4 on `wip/fix-async-loads`) and the Breakthrough
   checkpoint fix, as their checks go green.

CI06 (staggered e2e starts) is next on CI now that CI02/04/05 are on main: a one-week trial measured against
docs/ci/2026-12-15-throughput-trial.md's baseline.

## Needs the owner

- Build the production-drift check (hub reports its build in `/lobby/health`; a scheduled comparison with
  `main-latest` and the newest release)? Not started; it changes the hub.
- Production: `sudo tiletrigger-update --release v0.11.0` after `sudo tiletrigger-backup`, then paste `--status`.
