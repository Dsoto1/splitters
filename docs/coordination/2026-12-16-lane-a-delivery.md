# Lane A delivery board (16 and 17 December 2026; history)

**No longer kept (lane A lead, 22 December 2026).** What is in flight, ready, held or waiting is in docs/QUEUE.md; claims,
checks and lock turns are in HANDOFF.md; the holds are in docs/ci/holds.json. Below is the board as it stood on
17 December: don't plan from it.

**Rolling pipeline (owner, 2026-12-16):** each lane keeps three stages going at once when capacity allows:
**landing** (tested work onto main), **preparing** (dependencies, local checks, the next CI batch), **developing**
(the next approved, highest-priority work). Waiting on CI or the other lane's landing never stops local work. At most
two completed, unlanded batches per lane beyond the one landing (critical fixes and dependency work excepted); when
building is capped, research, design, diagnostics and approved prototypes continue. Feature readiness is reassessed
after every successful landing (below). Every gate stays: tests, the 4-run ceiling, the landing lock and turns,
ownership, compatibility, hub holds, backups and deploy approvals.

## Landing

- **The hub train (lane A's turn, after lane B's train 172032):** `wip/match-endings` (ME01–ME03, HC01, HC02, HC04,
  BT03; carries match-integrity HU01/HU07/HU08), `wip/fix-coop-carry` (BT05), `wip/save-integrity` (SV01–SV12), and
  lane B's `wip/fix-spectator-release` (BT01), `wip/fix-held-places` (BT02), `wip/fix-listing-format`. One train, one
  hub restart, one deploy. The owner's backup is done (15:27 UTC); it waits for that day's go and all six green.
- Green, held: `wip/save-integrity` 2423ddd8d run 49835685790; `wip/fix-coop-carry` fe9fa6d69 run 49850629347. **`wip/match-endings` run 49877999673 (71917c5a3, pushed 18:56 on GO, 0 of 4): red, e2e `splitscreen` only** (shard 13), "paused by the second player, Switch team is theirs": the button read "Teams locked for this match". The flow reaches that step past two minutes of live play on a slow runner, where this branch's team lock (the owner's rule) has closed switching. Fixed in 831667cf7 (the step resets the lock's clock through `sim()`, the worker's match; the rule untouched); `splitscreen` passed locally (123 s), prepush passed on f8c96ed92. **01:36: the hub train stopped on a conflict** (`wip/fix-held-places` against save integrity in server.ts' "match full" line); the six merged as `wip/hub-train-20261217` 8febfdd2d with that line resolved (both changes kept), prepush, then its train with notes-lead. Lane B: your three ride in it as they are. **Owner's go, 2026-12-17 ~00:35 UTC: "Land hub train today"** (the six). Done: landing lock by hand, a holds-only commit on main 515ca544e clearing the six (lane B's three were on main's holds file, so the train could not take them otherwise), lock freed 00:43:28; lane B's train check/train-20261217-004345 (notes-b, far-glass, splitscreen-flakes; no hub fixes) took the lock 19 s later. The hub train (save integrity, coop carry, match endings, spectator release, held places, listing format, notes-lead) starts the moment that lock frees. Retained builds and drift stay held (their own go; drift's re-run). **Results 00:05 UTC 12-17:** match-endings and retained-builds green (on Ready to land, held); gr-a2-drift red only on e2e `crashreport` (shard 10, both attempts, `page.click` timeout at run.mjs:22340, the tutorial's slow-code Back): the same failure on lane B's `check/fix-map-recovery` 49831479448, and drift changes no client code, so a known flake: failed job re-run once (00:04). If it fails again, crashreport goes into the next fix batch with a root cause first. flakes2 check pushed (run 49937273602, 0e2ebe242 on main c5b7e00ed). Dress: main merged (7026f5788; topBar imports and the editorux block: lane B's remembered panes kept with Dress's B/C checks), editorux locally, prepush, check on GO. Pushed 22:01: `wip/match-endings` 831667cf7 run 49915809886; `wip/fix-retained-builds` 1f0e1ca02 run 49915821948; `wip/gr-a2-drift` 4dac0c2e4 run 49915836331 (both prepushed on f8c96ed92).

## Preparing

- `wip/fixes-20261216-flakes` (built 9a45ff613): hostgame (the pair check scans from the floor under the friend, spawn points as fallback; cause not proven, diagnostics added), arsenal (a real bug: a quick melee press dropped with a backlog of inputs now carries over like Dodge; unit test failed first), fireteams (the assist foe could already be low and die to the squadmate's hit; full health now, stricter check), classes (not root-caused; diagnostics only). Merge main, prepush, check.
- `wip/fixes-20261216-match` (built: 8bde53ba4 Breakthrough's round, sector, pool, clock, charges and the first attack's time carried in the host checkpoint as optional `bt` (older successors ignore it, a checkpoint without it restarts the round as today); c95a6b26f BT04 `MatchAwards.forget(slot)` on removal, a reclaimed own body keeps its tally). Tests failed first. **Depends on the hub train:** after `wip/match-endings` lands, merge main and raise its `CHECKPOINT_READS` 3 → 4 so a host prefers a successor that reads `bt`; and fix `matchIntegrity.test.ts`'s `kills()` helper (it kills one body n times: stand the victim up between kills); then prepush (full unit suite: shared code) and its check. Third fix in (5e6e47cd4): `Match.kill` ignores a dead victim, so a death counts once (no second kill, score, feed line or award; respawned victims, vehicle crews, later burn kills and mutual burns still count); test failed first.
- `wip/gr-a2-drift` (built: 94b694f89): `/lobby/health` reports commit, version, timer, channel and the last update's result (fields only added); an hourly Drift workflow (`tools/ci/drift.mjs`, sparse checkout, ~1 billed minute a run) opens one `production-drift` issue when the timer is on and production is over 90 min behind, closes it when caught up; timer off is a summary line; unreachable/unknown opens an issue only after 6 h. Hub hold added. Deploy soon after landing, or disable the workflow until the deploy.
- `wip/fix-retained-builds` (built 19:00 UTC: be323ebff; LD01 e2f4e91fd, LD04 be323ebff; site.ts serves a kept build's hashed files and a `?v=` build's own file; no infra or CloudFront change, rollback unchanged; hub hold added). Its check runs the full suite (unlockPicture.ts has no flow rule). Deploy: `sudo tiletrigger-update` after the owner's go.
- `wip/fix-async-loads` (AS1–AS4, client only; 437 behind main): merge main, prepush when the chain is free, check
  after the hub group. Lands in lane A's next train (A3) with the developing batches below as they go green.

## Developing (3 helpers, the cap)

| Branch | What | Priority |
|---|---|---|
| `wip/mapmaker-dress-32` (built f50bb0605; pictures docs/pictures/dress-32-*.jpg, looked at by the lead) | MapMaker 3.2 Dress: the Dress workspace, Change style (C), style cards with pictures, Look → Style, chips to the Map card; no map format change. Left for 3.3: Storey scope, `upper`, My styles' `building` section, the `editordress` flow. Merge main, prepush, check on GO (22:20 UTC, with flakes2) | feature (plan item 3b) |
| `wip/fixes-20261216-flakes2` (built 0be687a25, from 0f7188a57) | flashing5 fixed (24595a029: the lootlight moment stood 15 cm above the ground, frames from two heights; now settled and checked still); ctf and progression diagnostics only (dc429ffe4, 0be687a25); community not reached; perf mapmaker measured, proposal (true median of 10 rounds after a warm-up, budget 600 ms kept) for the next batch. Next: merge main, prepush, check | stability (1) |

## Blocked

| What | Why | Unblocks it |
|---|---|---|
| The hub train | deploys the hub | all six green, the owner's go for the day (backup done) |
| Custom match fix (b90df4c21 + c626ac968) | a screen kept alive only in CI's Chromium 141; no retainer path yet | a heap-snapshot diagnostic in its check; not urgent |

## Next

1. The hub train once the six are green and the owner says go; then the deploy steps to the owner.
2. A3 (no hub change): `wip/fix-async-loads`, `wip/fixes-20261216-match`, `wip/fixes-20261216-flakes`, as each is
   green; `wip/fix-retained-builds` waits for its own hub go.
3. The next flake batch: ctf (11), progression (9), community (8), flashing5 (17), perf mapmaker (9 + 11 re-runs).
4. LD05 after lane B's display change.
5. MapMaker 3.2 Dress being built (the feature slot).

## Feature readiness (reassessed after every landing)

**2026-12-16 20:20 UTC (after lane B's train 172032 landed, main f8c96ed92, CI green):** (1) yes, (2) yes, (3) yes,
(4) yes (the feature slot is MapMaker 3.2 Dress) → unchanged: one lane A feature in progress.

**2026-12-16 19:50 UTC (no landing since; reassessed as the match batch finished):** (1) yes, unchanged. (2) yes:
save integrity and coop carry green on a named hold, match endings checking. (3) yes: main green; every FLAKES entry
over 3 has an owner and a branch (lane A `wip/fixes-20261216-flakes`, `-flakes2`; lane B `wip/fix-flakes-b`,
`wip/fix-splitscreen-flakes`). (4) yes: the match batch is built, the rest of the P0/P1 work is staffed or prepared,
one helper slot is free. → **Lane A's feature starts: MapMaker 3.2 Dress** (`wip/mapmaker-dress-32`; the plan's
order, docs/MAPMAKER_DRESS.md; owner "recs" 2026-12-12; no map format number). A new P0 takes the slot back.

**2026-12-16 18:30 UTC (after train A1, main 0f7188a57):**
1. Every open P0 has an owner and a branch, none waiting 24 h without a named blocker: **yes.** SV01/02/04/10
   (`wip/save-integrity`), ME01, BT03, HC01, HC02 (`wip/match-endings`), lane B's MR01/MR02 (`wip/fix-map-recovery`,
   in train 172032); the hub group's blocker is named (the owner's go).
2. No Ready to land entry waiting over 4 h without a named blocker: **yes.** The list is empty; the hub branches are on
   named holds.
3. Main green and no FLAKES test over 3 failures in 7 days without an owner: **no.** Main is green (CI on 0f7188a57).
   docs/FLAKES.md (18:13 UTC, 429 runs): owners now named for every entry over 3: lane A's batch above and the next
   one; lane B's `wip/fix-flakes-b` (slidepeek 33, chat 29, flashing4 8, characters3 16) and the split-screen flows
   (splitscreen2/6/9 and splitscreen, teams). Answers yes once those branches exist (the next flake batch has none yet).
4. A helper slot free after the P0/P1 work in hand: **no.** All three slots hold stability, integrity and P1 work.

→ No lane A feature starts yet. Proposed change to condition 4: GR-A3 in QUEUE.

## History today

### Landed (14:35 UTC)

- **Train A1** (check/train-20261216-134634, run 49811472340, Autoland): main c8634f80 → 0f7188a57. Lane A: `wip/fix-launch-recovery`, `wip/sim-start-progress`, `wip/ci-throughput` (CI02/04/05, couch fail-fast), `wip/menu-trim` (menu first download 808.2 → 734.9 kB gzip), `wip/fix-picker-owner`, `wip/fixes-20261215` (RawTexture, AS5); lane B: `wip/fix-graphics-recovery`; both notes branches.
- The first run (check/train-20261216-124057, run 49798989985) was red on `crashreport` only: the train's union merge of e2e/run.mjs put sim-start-progress's slow-start check inside launch-recovery's new function, out of `HUB_PORT`'s scope. Fixed on the branch (the check is its own part, given the port; launch-recovery merged in by hand), `crashreport` passed locally, then green.

### Earlier today

- The CI throughput blocker (splitscreen2) was settled with lane B (GR-A1); CI02/04/05 landed in A1.

**2026-12-17 04:20 UTC.** The hub train landed (main b2f41d975, run 49960298027; its tests all passed, the check-build release job was cancelled waiting behind another branch's release and re-run). Lane B: your spectator release, held places and listing format landed inside `wip/hub-train-20261217`; your three branches are untouched and can go. Not deployed; the owner deploys by hand. Drift green on its one re-run, flakes2 green: both on Ready to land (drift held). Dress 3.2 hit crashreport (the third branch in two days: drift, lane B's map recovery, Dress) and is on its one re-run. **crashreport, owned by lane A's next fix batch:** the timeout is `page3.click` on the tutorial's slow panel (e2e/run.mjs, routeRecoveryPart) right after `page3.clock.install()`: the button resolves but never passes Playwright's visible/enabled/stable wait; reproduce first, then fix.

**2026-12-17 14:20 UTC. Production and the master list.**
- **Production:** the owner deployed main 4f129d351, which carries the hub train's six (b2f41d975): backup taken, hub health passed, rollback build kept. No other deploy is authorized; retained builds (LD01/LD04) and drift (GR-A2) stay held, each for its own go.
- **Since 04:20:** lane B landed four trains (041935, 074110, 104605, 123606). They carried lane A's flakes2 (093157) and lane B's crashreport root cause (`wip/fix-crashreport-slow`: page3's clock stopped before the tutorial loads and driven by jumps). So crashreport moves from lane A's fix-batch list to done.
- **Missed:** Dress 3.2 went green at 04:40 but sat off Ready to land until 14:20. It rides lane A's next train.

Reconciled with MASTER.md (12:54 UTC). Each lane A row, and what lane A does:

| MASTER.md row | Lane A action now |
|---|---|
| A2 · 6/6 deployed; integrated acceptance open | Helper verifying SAVE_INTEGRITY.md's duplicate-credit and restart checks on pinned main with throwaway data (`wip/a2-acceptance` if a test is missing). Co-op, match endings, spectator release, held places and listing stay open as acceptance items. |
| Rolling pipeline · Preparing A3 | Stability batch 1 and async loads (AS1–AS4): merging main and prepush, then checks as canCheck allows. Match batch: a helper merges main (HC03's takeover tests, the ledger), checks `bt` against `tl`/`ot`/`kt` through writing, validation and restore (older hosts too), `CHECKPOINT_READS`, and the `kills()` helper. Covers QA48's order 1. |
| Developing · Dress 3.2 | Green; Ready to land. 3.3 stays deferred. |
| GR-A2 · drift | Green, held. Before it lands: align its alerts and public fields as MASTER.md asks (unknown status stays a warning, not an issue). |
| LD01/LD04 · retained builds | Green, held for the owner's go. |
| LD05 · first-launch writes | Use lane B's shared writer (graphicsSettings.ts) once the backlog is under target; it's a fix, so it may start sooner if a slot frees. |
| CI06 · shared release queue | The A2 train's release job was cancelled while pending in the `client-release-check` group (cancel-in-progress is off, but a pending job is replaced by a newer one); one job re-run turned the run green. Proposal for both lanes: give check-build releases a per-branch group, or let Autoland treat a cancelled release job as success when every test job passed. Not changed without agreement; it touches ci.yml. |
| CL01–CL04, CM01/CM02 | Review only; lane A reviews host/join compatibility before any writer change. No work assigned. |
| GR-A3 | Still a proposal; check 4 unchanged. |

Backlog: three completed batches unlanded beyond the landing one (Dress, stability batch 1, async loads), so lane A is above the target of two and no feature starts. The match batch is being refreshed.

**2026-12-17 · A2 acceptance (saves), verified on main 18f2e404a.** packages/server is the same as in production's 4f129d351. Run on a local hub.ts with throwaway data and a local stand-in for Cognito; no production access. Both checks pass, no bug found:
- **(a) A duplicated match counts once.** Sending the same `POST /api/v1/profile/match` id twice took matches from 0 to 1; the second reply said `duplicate`, with the same receipt. The id still counts once after a restart. Covered by profileIntegrity.test.ts:21–45 and careerReceipts.test.ts.
- **(b) Progress survives a restart.** After a SIGTERM restart it was unchanged. After a SIGKILL right after the 200 reply, the match was kept, because it is written before the reply. Covered by careerRestart.test.ts:10–54 and profiles.test.ts.
- **Known limits (documented, not bugs):** pages opened before the update send no id until reloaded; an id older than the last 500 would count again.
- **Gap:** no test starts the real hub.ts process (its SIGTERM flush and environment wiring), so a process-level server test is a candidate for a later fix batch.

Co-op carry, match endings, spectator release, held places and listing format stay open as acceptance items.
