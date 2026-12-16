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

## Checking (02:45 UTC)

- None of lane A's. In flight (4 of 4): lane B's `check/split-screen-pad-test`, `check/fix-map-format-admission`, `check/fix-char-builds`, and `check/fix-water-marker`.
- Prepared on main 65cf1fd2 (prepush passed, pushed), each waits for a slot: `wip/match-endings` bef6214fe, `wip/fixes-20261215` 9104fe659, `wip/fix-coop-carry` c2f354de8, `wip/save-integrity` 43a1cb354; the picker (`wip/fix-picker-owner` c46d8c625) re-runs too.

## Green and ready to land

- `wip/fix-launch-recovery` 236aef817, run 49696914104.
- `wip/sim-start-progress` 792382f01, run 49696923115 (contains `wip/fix-sim-worker`).
- Train A1 waits for `wip/ci-throughput` (after lane B's pad-test lands) and the picker re-run; if those slip past 2 h, A1 runs with these two alone.

## Blocked

| What | Why | Unblocks it |
|---|---|---|
| `wip/ci-throughput` | splitscreen2 tap timing (lane B's flow) | lane B landing `wip/split-screen-pad-test`; then lane A merges main + the diagnostics and re-checks |
| CI06 staggering trial | waits for CI02/CI04/CI05 to land (owner's go 2026-12-15) | `wip/ci-throughput` landing |
| Custom match fix (b90df4c21 + c626ac968, out of the batch) | a screen kept alive only in CI's full Chromium 141; no retainer path yet | lane A: a heap-snapshot diagnostic in its check printing the retainer chain (script: the lead's scratchpad retainers.mjs), then fix; not urgent |
| Save integrity going live | owner backup and the day's go; production's auto-update timer is off (2026-12-15 23:07 check) | owner, on the box |

## The next two lane A trains (in lane A's turns, after lane B's train check/train-20261216-000440)

Grouped by what tests them and how they'd be rolled back; each branch needs its own green check first.

1. **A1, client and CI (no hub change, rollback = main's previous build):** `wip/ci-throughput` (after the
   splitscreen2 fix), `wip/fix-picker-owner`, `wip/fix-launch-recovery`, `wip/sim-start-progress`. Menu, loading and
   local-match runtime; their flows: menu baselines, crashreport, offline, hostgame, handoff, oneplay, splitscreen2.
   A branch that stays red is dropped; the rest go.
2. **A2, match rules and hub (deploys hub; owner's backup and go first):** `wip/match-endings`, `wip/fix-coop-carry`,
   `wip/save-integrity`. Scoring, host handoff, dedicated travel and saves; the hub restarts once for the three.
   Production's timer is off, so landing doesn't deploy; the owner deploys by hand after the backup.

Then, as their checks go green: the fix batch (`wip/fixes-20261215`: RawTexture, AS5; AS1–AS4 on `wip/fix-async-loads` in the next batch), the menu first-download trim, the
Breakthrough checkpoint fix.

## Needs the owner

- Build the production-drift check (hub reports its build in `/lobby/health`; a scheduled comparison with
  `main-latest` and the newest release)? Not started; it changes the hub.
- Production: `sudo tiletrigger-update --release v0.11.0` after `sudo tiletrigger-backup`, then paste `--status`.
