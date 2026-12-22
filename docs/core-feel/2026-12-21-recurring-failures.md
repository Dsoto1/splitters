# Recurring failures, lane B (RECURRING-B), 2026-12-21

The core-feel session. The lead's order of 12:10 UTC. Lane A's flows get evidence only.

## 1. NIGHTLY-KOTH-IDLE: the nightly bots-scorecard red

### What fails

The nightly's `bots-scorecard` fails on "core.koth: idle out of a fight", over the 8.00% limit:

| Night | Commit | Result |
|---|---|---|
| 12-19 | 01dd9f772 | 8.22% |
| 12-20 | 280252986 | 8.26% |
| 12-21 | 92a41eda5 | 8.05% |

The nights 12-11 to 12-18 read 4.8–6.0%. A scorecard failure stops the night's e2e shards (stop-on-failure), so the nightly flake list is cut short too.

### Drift, not noise

It is drift. The bot report is deterministic, and on my machine it gives the nightly's per-map numbers exactly: `pnpm bot-report halcyon_station twin_spires --mode=core.koth --seeds=1,2 --seconds=180`, about 40 s.

Idle out of a fight, before and after:

| Map | dba6f4c16 (12-18 nightly) | 01dd9f772 (12-19 nightly) |
|---|---|---|
| halcyon_station | 7.0% | 54.6% |
| twin_spires | 3.1% | 39.6% |

### Bisect

The bisect ran `git bisect --first-parent dba6f4c16..01dd9f772`, on halcyon_station, failing over 25%:

| Commit | Idle |
|---|---|
| 3930f828b | 7.0% |
| 19d2cd940 | 7.0% |
| a3d9befc2 | 7.0% |
| 7a6df0c22 | 7.0% |
| **cc63bfb28** | **54.6%** |

**The first bad landing is cc63bfb28, `Train: merge wip/group1-rolls`** (the weapons session, lane B).

Inside it:

| Change | halcyon | twin_spires |
|---|---|---|
| The Lumen aim change (bots/aim.ts) reverted | 54.6% | 39.6% (no change) |
| **"inverter" taken out of the Sci-fi and Chaos sets' grenades** (weaponSets.generated.ts as of 7a6df0c22) | **7.0%** | **3.1%** |

So the cause is the Gravity Inverter as a spawn grenade in Sci-fi and Chaos. halcyon_station and twin_spires play Sci-fi.

### Mechanism (halcyon_station, seed 1)

The idle comes from `hazard`:
- 26.9% of alive time;
- 24 of the 28 idle spells of 10 s or more;
- the longest is 48 s, three bots at once, by (3, 0, -3), on the hill at (4, -1).

1. Bots lay Inverters near the hill (considerInverter, while holding it).
2. Bots that know of one stop in front of it (brain.ts ~3709: `hazardAhead`, `moveYaw = null`, doing `hazard`). Their way out is to shoot it (`popPlan`), but only `if (… && this.canPop(view))`.
3. `canPop` (brain.ts ~7859) accepts only `held.def.kind === 'hitscan'`. Its own comment says "a hitscan or projectile weapon, not a melee one or a launcher", and projectiles do pop mines in the sim (match.ts ~5464, Match.shootMines).
4. The Sci-fi set's main gun is the Plasma Rifle, a projectile: 31 of the match's kills. A bot holding it can't pop, so it stands until the mine goes or it dies.

### Experiment, not a fix

I let `canPop` take any non-melee gun, in a scratch worktree, and changed nothing else:

| Map | Before | With the change |
|---|---|---|
| halcyon_station | 54.6% | 17.5% |
| twin_spires | 39.6% | 8.1% |

On halcyon seed 1, `hazard` idle went from 26.9% to 9.0%, and the 10 s+ spells from 28 to 1 (longest 11 s).

The rest is the bot stopping in front of a known mine rather than stepping round it: its own side's mine waits OWN_MINE_WAIT (4 s), and a pop can miss. So this is the main cause, but not all of it.

### Open, for the lead

- The fix is a bot-behaviour change in brain.ts (canPop for projectile guns, launchers excluded; possibly stepping round a known mine rather than standing). That is the weapons session's code (bot-inverter, group1-rolls).
- The limit (8.00%) and the seeds stay as they are.
- Before any fix: a failing reproduction (the koth bot report, or a unit with a planted inverter ahead and a projectile gun).

### The fix (lead's option a, 12:21 UTC): `wip/fix-bot-inverter-pop`

Files: brain.ts and botMines.test.ts only.

**Step 1: the pop path.** Its own failing test comes first: 4d0dce9e4, a bot holding the Plasma Rifle hemmed in by enemy Inverters never pops one (8 of 8 left on main). The fix is d2088c28d:
- `canPop` takes projectile guns, unless their blast at the mine would reach the bot (splash + body + 0.5 m), so launchers are out.
- **A second cause in the same path:** the Railgun winds up for 24 ticks, and the pop pressed fire every other tick, so the wind-up went +1, −2 and never fired. In matches, bots stood "popping" with the magazine never dropping. The pop now holds the trigger for a gun that winds up. Its test, the Railgun hemmed in, fails on the old brain.ts.

**Measured.** The koth suite as the nightly plays it: 47 maps, seeds 1 and 2, 180 s, 94 matches each. Main 92a41eda5 against step 1:

| | main | step 1 |
|---|---|---|
| idle out of a fight (koth) | 8.0% (the nightly's 8.05) | **5.6%** (12-11..12-18 nights: 4.8–6.0) |
| 10 s+ idle spells a match | 5.3 | 2.1 |
| frozen | 2.2% | 1.2% |
| stuck a bot-minute | 1.92 | 1.80 |
| kills a minute | 41.2 | 42.8 |

| Map | main | step 1 | 12-18 nightly |
|---|---|---|---|
| halcyon_station | 50.8 | 17.8 | 7.0 |
| twin_spires | 42.9 | 7.7 | 3.1 |
| serene_city | 22.1 | 10.6 | 3.4 |
| express_lobby | 52.6 | 38.3 | 30.5 |
| coldwater_gulch | 15.1 | 4.6 | 1.6 |
| fernwood_moon | 18.6 | 5.5 | 4.7 |
| undergate_transit | 22.2 | 11.5 | 9.0 |

**Step 2: going round, tried and not shipped.** Kept on `proto/bot-inverter-round-b`, never merges.
- It had its own failing test: an own-side Inverter in open ground; the bot stood, then shot it.
- `roundMine` goes off its way, the side away from the mine first. The way must be clear of known mines and traps, with ground there and no wall within 1.2 m.
- It is used both by the route check and by the step guard that refuses any step onto a known Inverter. That guard is the weapons session's point (i), brain.ts ~3835: a teammate's nudge toward a mine held bots there.
- halcyon seed 1: hazard idle 26.9% (main), 9.0% (step 1), 3.7% (step 2).

On the whole suite, step 2 against step 1:

| Measure | Step 1 | Step 2 |
|---|---|---|
| Idle out of a fight | 5.6% | 5.4% |
| 10 s+ spells a match | 2.1 | 1.7 |
| Stuck a bot-minute | 1.80 | 1.89 |
| Think | 0.75 ms | 0.78 ms |

Per map it is mixed (halcyon 17.1, undergate 14.7, express 30.8, fernwood 9.8). No better than step 1 beyond noise, and the maps over 8% stay over, so step 1 ships alone (as agreed with the lead).

**What is left on halcyon.** Bots stand within 1–2 m of their own side's Inverters, with 6–9 of them down round the hill at once (considerInverter lays them while holding). A Plasma Rifle can't pop one that close without its blast reaching the bot. That is how many Inverters get laid, the weapons session's area, not the pop. Evidence only.


**Check (lead's go 13:59 and conditions).** Whole scorecard on the step-1 code (368 matches, the nightly's settings; shard 2 re-run as 2/8 + 6/8 after the machine killed it for memory, checked: no duplicates or overlaps, 368 exactly): "Every limit held (20 measures)". Idle out of a fight against the 12-21 nightly on main: koth 5.6 (8.0), ctf 4.3 (5.3), tdm 7.6 (8.0), bomb 13.0 (13.7), hostage 11.4 (12.8), elim and forts unchanged; halcyon tdm 8.3 (20.8), twin_spires ctf 6.5 (13.6), twin_spires tdm 9.6 (14.7). prepush passed on 9b26123db (main 3dcd041de7 merged, CHANGELOG line); `check/fix-bot-inverter-pop` run 50830835854.

## 2. Every recurring failure: flow, count, owner, state (2026-12-21 15:31 UTC)

From `node tools/ci/flakes.mjs` as on main (3dcd041de7; 452 runs, the last 7 days): every check that failed and then passed on the same code more than 3 times. Owners and states come from HANDOFF and QUEUE on main, `wip/notes-lead` and `wip/notes-b`, lane A's triage (docs/coordination/2026-12-20-lane-a-findings-triage.md, "CI"), docs/FLAKES.md and the landing commits. "Recurred" means a failure after the fix's landing.

**A tool note first.** A list made with an older checkout's flakes.mjs (before 62876cc7e, "a job stopped for another job's failure is not a flake") shows two more rows, `job e2e` 36 and `job perf (budget)` 6. Every one of the 36 is a shard of main's nightlies 12-19, 12-20 and 12-21 stopped by stop-on-failure after bots-scorecard went red (or after a shard that was itself stopped): read from each job's log ("another job of this run failed (…): stopping this one"). They are the nightly's koth red (section 1), not flakes; main's flakes.mjs already leaves them out. Make the list from a current main.

| Check | Times (7 d) | Last seen | Owner | State |
|---|---|---|---|---|
| e2e arsenal | 18 | 12-21 | lane A (the flow; QUEUE "S · A", triage CI02); lane B weapons did its step fixes | Two step-timing shapes fixed (lane B, train 162400, 12-20). The client draw checks ("the fallen bot's core.rifle drops at its body") **open**; lane A's `seenAt` fix (triage batch E item 4) not built. Lane A's: evidence only. |
| e2e splitscreen9 | 18 | 12-20 | lane B, split-screen session | SS9-MASK landed in train 223919 (6a977924c, 12-20 23:30); last failure before it. **Probably fixed**, watch. → **Closed** (§6 scan, weapons). |
| e2e flashing6 | 18 | 12-19 | lane B, split-screen session | farblast fix (train 091309, d6d5677b5, 12-19) and the CI03 splits; none since. **Probably fixed.** → **Closed** (§6 scan, weapons). |
| perf mapmaker | 17 | 12-21 | lane A (QUEUE Bugs "S · A"; lane B weapons gave data) | "Save with 10 copies" over 600 ms on slow runners; median-of-10 proposal not built. **Open.** Lane A's. |
| e2e splitscreen10 | 14 | 12-20 | lane B (the lead's helper's `wip/fix-splitscreen-flakes`, landed 12-17) | **Recurred** 12-19/12-20 ("one shot, one hole, where they drew it": `holes 0, dropped 3`). No note or claim since. **Nobody on it.** → **Fix built** (§3): test cause, a spawn on the line of fire. `wip/fix-recur-ss10` a4e437c72 is in `wip/fixes-b-corefeel2-20261221` (core-feel), which checks on the lead's go. |
| e2e splitscreen6 | 13 | 12-20 | lane B (same) | **Recurred** 12-20 after c9282b4ab (12-17); new shape: the second player's cockpit view at the wheel. **Nobody on it.** → **Reopened** (lead 17:27, §6): it failed with the SS9-MASK read in, in train 162846 (run 50846408335), on a new check ("their left stick drives the buggy…"). Owner: the split-screen session. Cause known: the flow's stick release is bound to the frame rate. |
| e2e crashreport | 13 | 12-17 | lane B, core-feel session | `wip/fix-crashreport-slow` landed 12-17 (train 074110); none since. **Fixed.** → **Closed** (§6 scan, weapons). |
| e2e party | 12 | 12-21 | lane A, hosted joins | Not root-caused; join diagnostics on main since 12-19, first captures 12-21 (lane B's evidence on notes-b HANDOFF). **Open**, lane A's. |
| e2e chat | 12 | 12-17 | lane B lead | `wip/fix-flakes-b` landed 12-17 (a501fa7fc); none since. **Fixed.** → **Closed** (§6 scan, weapons). |
| e2e hostgame | 11 | 12-19 | lane A, hosted joins | as party. **Open**, lane A's. |
| e2e classes | 11 | 12-18 | lane A (triage CI02) | `wip/fixes-20261218-flakes` (train 092149, 12-18); triage: partly fixed. None since 12-18. **Probably quiet.** → **Closed** (§6 scan, weapons). |
| e2e teams | 10 | 12-20 | lane B lead (collation) | Current shape "a card's Random changes that team only, still apart, focus kept" (Onyx → Vortex / Tide): no note, branch or claim. **Nobody on it.** → **Root-caused** (§4): 2 of the 10 are this product shape. Fix: lane A, randomTeam.ts. Failing test `wip/test-recur-teams` 7cb6a1505. The other 8 are the phone shape, fixed 12-16. |
| e2e splitscreen2 | 9 | 12-18 | lane A on paper (GR-A1); fixed by lane B split-screen | `wip/fix-splitscreen2-ctf` landed 12-18 (train 195527); none since. **Fixed.** → **Closed** (§6 scan, weapons). |
| e2e flashing5 | 9 | 12-16 | lane A | lootlight fix landed 12-17; dusk moved to flashing11. **Fixed.** → **Closed** (§6 scan, weapons). |
| e2e ctf | 8 | 12-21 | lane A (triage "ctf scoreboard") | "your row is visible on the scoreboard" (`hidden: true`, playing); diagnostics on main (dc429ffe4), not root-caused; recurred 12-21. **Open, nobody on it**; lane A's. |
| e2e slidepeek | 7 | 12-14 | lane B lead | fixed 12-15; none since. **Fixed.** → **Closed** (§6 scan, weapons). |
| e2e colourvision | 6 | 12-19 | lane B, split-screen session | redraw + teammate hold (train 002418) and the per-palette split (train 050526); none since. **Probably quiet.** → **Closed** (§6 scan, weapons). |
| job perf (mapmaker) | 5 | 12-20 | lane A (as perf mapmaker) | whole-job re-runs of the same Save. **Open**, lane A's. |
| e2e lobby | 5 | 12-20 | lane A, hosted joins | as party. **Open**, lane A's. |
| e2e fireteams | 5 | 12-20 | lane A (triage) | 8656ae6d2 (12-16) then **recurred** 12-20 ("your squadmate's assist": `mate 0`). **Nobody on it**; lane A's. |
| e2e dodgeroll | 5 | 12-19 | lane A (check); lane B rendering evidence | diagnostics proposed (batch E item 5), not built. **Open.** |
| optics.test.mjs "the 2x optic is a magnifying tube" | 5 | 12-17 | lane B, blast-pass session | 87cfae065 landed 12-17; last failure on that branch before it. **Fixed.** → **Closed** (§6 scan, weapons). |
| perf budget (frost_basin medium: starting explosion 42.4 ms > 40) | 4 | 12-20 | **none** | only old notes (11-28 GC cause, 12-07 lane B helper). **Unowned.** |
| e2e vehicles | 4 | 12-19 | lane A | cause found by lane B (one long frame covers the air ticks; f144b8f4d), test-side fix proposed, not built. **Open**, lane A's. |
| job unit | 4 | 12-18 | **none** | all four from one train run (50376505282), whole-run re-runs; nothing since 12-18. **Unowned, probably quiet.** |
| e2e splitscreen4 | 4 | 12-18 | lane B, split-screen session (lane A bisects) | ping diagnostic landed 12-18 (train 062101); waiting for a failing trace; none since. **Waiting.** → **Closed** (§5, lead 17:08): 132 clean runs since the diagnostic; it reopens on the next failure, with that failure's pingWhy line. |

**Lane B, after the §3–6 work (17:58 UTC):** splitscreen10 has a fix built (core-feel); splitscreen6 is reopened, owned by the split-screen session, cause known; teams is lane A's product fix; splitscreen4 and the ten rows §6 scanned are closed. **Unowned in either lane:** perf budget (4), job unit (4). Lane A's open rows (arsenal, perf mapmaker, party/hostgame/lobby, ctf, fireteams, dodgeroll, vehicles) get evidence only from lane B. (As first written: splitscreen10 (14), splitscreen6 (13) and teams (10) had nobody on them.)

## 3. RECUR-SS10: e2e splitscreen10 "one shot, one hole, where they drew it" (claim df089d3e5)

**Cause: the test.** The flow's second player stands at (0, −32) and shoots at a wall at yaw 0.39. Iron Compound has a spawn point at (1.6, −28.8): it lies 3.5 m along that line of fire, 0.25 m off it. A held bot standing there takes the rounds. The match then reports the hit as `body`, and all three rounds are `dropped` (`tally {kept 0, dropped 3}`).

The 12-17 fix was for a different cause, late events.

**CI** (every e2e log since 2026-12-17 00:45 UTC that ran the flow, all attempts: 214 flow runs):
- 210 passed on the first attempt.
- 4 were FLAKY: 49944337833, 50002962147, 50026760506 (main) and 50554755792.
- All 4 have this one shape: `dropped` 3 (one run 2), the rounds stopping at x ≈ 2.4–2.9, z ≈ −25.9, on the body in the line.

**Reproduced.** A held bot moved to (1.6, 0.2, −28.8) makes main fail exactly that way.

**Fix:** `wip/fix-recur-ss10` a4e437c72, e2e/run.mjs only.
- The flow reads the other bodies' positions and the map's spawn points.
- It picks a wall in front of open ground with nobody within 1.5 m of the line of fire. The new line is yaw 1.96, 9.15 m to the wall.
- The check is unchanged, and so are the check's limits.
- Results:
  - fixed flow: 6/6 plain runs, and 2/2 with the bot forced into the old line;
  - base main: 6/6 plain runs;
  - prepush passed (main 3dcd041de merged).
- Not checked on CI yet: that waits for the lead's go.

## 4. RECUR-TEAMS: e2e teams "a card's Random changes that team only, still apart" (claim df089d3e5)

**Cause: the product, 1 draw in 200.** After Random teams (six teams or fewer), the Random button on one card can draw an identity that sits in a close group with another card's, or clashes with its colour. The draw has two steps:
1. `randomChoices` (randomTeam.ts) leaves out identities that are taken, the card's own, in a close group with another card, or clashing in colour.
2. When nothing is left, `randomTeam` falls back to the "furthest" free identity, and that one can be close or clashing.

**Count:** 4000 draws (seeds 1–1200 × n = 2–6 teams, Random teams then each card's Random) gave 20 empty-choice falls (0.5 %): 13 clashing, 7 in a close group. The shapes match CI's (Onyx → Vortex, Onyx → Tide).

**Failing test:** `wip/test-recur-teams` 7cb6a1505, teamIdentities.test.ts. It fails on main with 13 bad seeds, e.g. seed 119 "cinder, surge, rift, reign, onyx, wraith, card 4 → tide". It is evidence for the fix and lands with it, not alone.

**CI, why the list says 10:** the 10 in 7 days (flakes.mjs on current main, each event listed) are three shapes:
- **6 + 1 re-run: phone 900 × 415 "Start stays in view…"** (12-15/16: 49635217748, 49696923115, 49697607491, 49719320661, 49733657566, 49733774363, re-run 49687101029). Root-caused as the test and landed 12-16 at c8634f80ca (`wip/fix-teams-phone-start`). None since.
- **1 re-run, 12-14** (49266114705, check/mapmaker-tiles-phase4): the failed job's name only, from before the phone fix.
- **2: this shape**, 12-17 Onyx → Tide (50095463369) and 12-20 Onyx → Vortex (50558475632).

**Since 12-14 15:00** (every e2e log that ran the flow, all attempts: 95 flow runs):
- this shape once (the other Onyx → Tide is older than the window my scan started at);
- one shard stopped with the browser closed (12-20 nightly 50607942080, not a flake);
- nothing else.

So the flow fails on this shape about 2 in 100 runs. It draws several cards each run, which fits 0.5 % a draw.

**Recommendation (lead's option a):** a product fix in randomTeam.ts, lane A's file (Custom match teams). At six teams or fewer, Random teams draws again until every card keeps a clean alternative, and the test above turns green. Lane B gives evidence only and does not change the file or the check.

## 5. splitscreen4 (the pings check): no failure since the diagnostic

The ping diagnostic (`pingWhy`) landed 2026-12-18 06:21 UTC (054256981). I scanned every e2e log since then that ran the flow, all attempts: 116 CI runs, **132 flow runs**.
- All 132 passed on their first attempt.
- No `FAIL pings` and no `pingWhy` cause appears.
- Gaps: 63 requests got errors (404 for logs that are gone, 504 timeouts), so a few logs were not read.

The flake list's 4 (3 retries, 1 re-run) are all from before 12-18 06:21; the last is 50186602907, at 03:06.

**State: closed** (lead 17:08 UTC) under the 20-first-attempt-passes rule: 132 clean flow runs since the diagnostic. The diagnostic stays in place, and the entry reopens on the next failure, with that failure's `pingWhy` line as the trace.

## 6. RECUR-SS6 and the closing scans of §2's fixed or quiet rows (weapons session, lead 17:14 UTC)

**Method.** I listed every CI workflow run created 2026-12-14 00:00 to 2026-12-21 16:29 UTC (453 runs, 516 run attempts) with every job of every attempt. Then I read the log of every e2e and unit job that finished success or failure: 8,253 logs. None were refused or missing.
- A flow's own line counts: `FLOW <name> PASS` means it passed on its first try in the job. `FLAKY` means it failed and then passed on the in-job retry. `FAIL` means every try failed.
- A run counts as "since the fix" when the fix commit is an ancestor of the run's head sha (`git merge-base --is-ancestor`). That covers the fix's own check, its train, main and every branch that merged main after it. It is not a wall-clock cut-off: a branch that never merged the fix does not count.
- **Control.** The same parser on runs without the fix finds every row's known failures (for example splitscreen6: 12 FLAKY and 2 FAIL, the last 12-20 16:30 on `check/train-20261220-162400`, "at the wheel the second player's own view is the cockpit…").
- Scripts and raw lines are kept in the session's scratch only (not committed).

| Check | Fix counted from | Since the fix: flow runs (first try passed / retried / failed) | of which run attempt 1 | CI runs | Last failure (any commit) | State |
|---|---|---|---|---|---|---|
| e2e splitscreen6 | 56d1ce562 (SS9-MASK read, train 223919) | 33 / 0 / 0 in the scan window | 30 | 30 | **12-21 ~16:50, with the fix** (train 162846, see below and §7) | **Reopened 12-21 17:14, new shape, owner split-screen** |
| e2e splitscreen9 | 56d1ce562 | 34 / 0 / 0 | 31 | 31 | 12-20 19:33, without the fix | **Closed** |
| e2e flashing6 | 04540466a (farblast), 0d5e892b0 (night moments → flashing9) | 110 / 0 / 0 (101 since 0d5e892b0) | 94 | 94 | 12-19 05:05, without | **Closed** |
| e2e crashreport | 1048f78a4 | 197 / 0 / 0 | 167 | 168 | 12-17 05:49, without | **Closed** |
| e2e chat | 2add9c799 | 193 / 0 / 0 | 164 | 165 | 12-17 00:28, without | **Closed** |
| e2e slidepeek | 0c9663334 | 328 / 0 / 0 | 276 | 277 | 12-14 20:06, without | **Closed** |
| e2e splitscreen2 | 44a9de1a8 | 135 / 0 / 0 | 116 | 117 | 12-18 15:58, without | **Closed** |
| e2e flashing5 | 24595a029 (lootlight), 996712fce (dusk → flashing11) | 196 / 0 / 0 (57 since 996712fce) | 167 | 168 | 12-16 10:31, without | **Closed** |
| e2e colourvision | 9d12c2708 (redraw + hold), 226aeaee1 (per-setting split) | 78 / 0 / 0 (69 since 226aeaee1) | 65 | 65 | 12-19 21:23, without | **Closed** |
| e2e classes | aecc8d353 | 152 / 0 / 0 | 130 | 131 | 12-18 10:20, main dba6f4c16, without | **Closed** |
| unit optics.test.mjs "the 2x optic is a magnifying tube" | 87cfae065 | 197 file runs passed / 0 failed | — | — | 12-17 05:34, without | **Closed** |

The flows split out of these rows have also been clean since their split: colourvision2 69/0/0, colourvision3 68/0/0, flashing9 70/0/0, flashing11 69/0/0, flashing10 69/0/0.

**Reopened (lead, 17:27 UTC).** A run still in progress when I listed jobs failed afterwards: train `check/train-20261221-162846` run 50846408335 attempt 1, job 156935224171 (e2e 7/16). splitscreen6 failed both in-flow attempts (1221 s together) on a different check from the 12-20 one: "their left stick drives the buggy … stopped, it is drawn where the match has it". The readings were: driving fromMiddle 5.86 / 5.69; after the stop 3.98 / 3.94, where the check wants more than 5 and less than 20; drawnOff 0.01. The same job's chase reading at rest was 12.03. The mechanism is being worked under RECUR-SS6 (weapons session); this table's count stands for the 12-20 cockpit shape only.

**The note below was written before the reopening:** RECUR-SS6 is closed with no reproduction needed. The 12-20 cockpit failures (two retried, 13:03 and 16:30 UTC) both ran on commits without 56d1ce562. The lead's note matches this: body:true read on a commit without the SS9-MASK read fix. Since the fix, splitscreen6 passed 33 times out of 33 on its first try, with no failure on any attempt. Counting by time instead of ancestry, 41 runs have passed since the last failure. As with splitscreen4, the entry reopens on the next failure, starting from that failure's log.

**Page error at E2E_THROTTLE=4 (local, not CI):** `ktx2/babylon.ktx2Decoder.js` importScripts failed in the worker. This is an artefact of my own runs: they overlapped, and with CI=1 both serve on port 4173 (see §7). Not a finding unless seen in a lone run.

**Aside, not in this list:** flashing12 failed once with the fix in (12-21 09:51, `check/as-setpiece-roles` 3df39a7c6, run 50766295380, a feature branch's own check). It has passed 13 times since. This is not a recurring row.

**Read (FLASH12-AS, lead 17:40 item 2): flashing12 did not fail on a moment.** In job 156670372908 (e2e 10/16), `warmvariants` ran first in the shard and took 1388 s over two attempts. Both failed on "a bot 78 m off firing draws its muzzle's star after the warm-up" (`draws 0, shots 1, noMuzzle 4`): the far-star miss that perf's R03-FAR-STAR (`wip/fix-r03-far-star`, starFlashOn keeps the sure frame while the gun has no muzzle) explains and fixes. flashing12 then started with 249 s left, ran into E2E_JOB_DEADLINE, and was closed mid-run. practicerange, horde and setupscreens were not run at all. The branch (lane A's AS-E1/AS-E2 set-piece work) changes only MapMaker set-piece code: setPieceAuthor, setPieceDefEdit, setPieceTools, editor.css and their test. Nothing for lane A; it counts under R03-FAR-STAR.

## 7. RECUR-SS6 reopened: the "stopped, it is drawn where the match has it" check (weapons session, lead 17:27 UTC)

**Failure.** Train `check/train-20261221-162846`, run 50846408335, job 156935224171. splitscreen6 failed both in-flow attempts, with readings `after.fromMiddle` 3.98 and 3.94; the check (e2e/run.mjs ~25100) wants more than 5 and less than 20. In the same job the chase camera at rest read 12.03.

**What `fromMiddle` measures after the stop.** It is the distance from the second seat's camera to the middle of the buggy's box. In the chase view that camera is placed by `VehicleCamera.update` (packages/client/src/game/vehicleCamera.ts):
- It stands `dist` behind and above a pivot. `dist` is 11.65 in this flow's half-height view at rest.
- A ray is cast back from the pivot. Where it hits world geometry, the camera stands at `hit − 0.4` (`reach`).
- So the reading is the distance to whatever stands behind the buggy where it comes to rest. Under 5 means a wall about 4 m behind.

**It is not a frame-rate-bound spring.** I logged the camera's `dist` and `reach` and the buggy's pose every 2 s for 12 s after the stop. They stay constant to 0.01 m: the obstacle is really there.

**Why it depends on the runner.** It depends on where the buggy stops:
- The flow holds the left stick until a 100 ms node poll (`simWait`) sees the buggy more than 4 m from its start. Then `state()` waits for a drawn frame, and only then `stick(0)`. The buggy reaches 18 m/s, and the later the release, the faster it is going.
- Then it coasts about 25 m along Cedar Lane (from x −8 to about x 21).
- Released early (in-page, on the first frame past 4 m), it stays straight: yaw 1.57, camera clear, 11.65.
- Released later (about 6 m or more), it is going fast enough to clip something near x 21 and turns to yaw ≈ 0.72–0.84. The chase orbit follows it, and the camera's ray then meets the south houses' front (the camera stops at z ≈ −3.92 in every such run).

**Local runs** (main 3dcd041de, CI=1, with an uncommitted probe in the flow plus a page-side watcher that lets go of the stick D m from the start; one browser at a time except where marked):

| Run | Released at x | Buggy at rest (x, z, yaw) | after.fromMiddle |
|---|---|---|---|
| flow as is, unthrottled | (late) | 21.71, 0.21, 0.83 | 6.8 (reach 6.34) |
| flow as is, E2E_THROTTLE=4 | (late) | 21.73, 0.19, 0.83 | 6.7 (reach 6.27) |
| flow as is, E2E_THROTTLE=6 | (late) | 21.70, 0.23, 0.84 | 6.88 |
| D = 4 | −3.9 | 21.26, 1.35, **1.57** | **≈ 12 (reach 11.65)** |
| D = 5 | 5.83 | 21.53, −0.37, 0.72 | **5.30** |
| D = 6 † | 10.13 | — | 5.74 |
| D = 7 | 7.57 | — | 5.42 |
| D = 8 | 7.09 | 21.52, −0.32, 0.75 | 5.6 (reach 5.03) |
| D = 8, THROTTLE=6 † | 15.41 | 21.86, 0.04, 0.73 | 5.90 |
| D = 9 / 10 | 7.80 / 7.95 | — | 5.48 / 5.46 |
| D = 12 / 16 / 20 | 8.98 / 12.75 / 20.72 | about 21.6, −0.2, 0.75 | 5.8–5.9 (reach 5.29–5.43) |

† These two ran at the same time (my mistake). With CI=1 both serve on port 4173, which explains the `ktx2/babylon.ktx2Decoder.js` importScripts page errors in D = 6 and in the earlier THROTTLE=4 run, failing a later check. Those errors are my runs' artifact, not a finding.

**No local run went under 5.** The closest was 5.30, 0.3 m over the line. CI's slow runner found a pose about 1.3 m closer to the wall.

**CI distribution** (per run, 12-17 to 12-21, 222 readings: `2026-12-21-recurring-failures/ss6-fromMiddle-per-run.tsv`). These are the "after" readings in 172 passing splitscreen6 logs, 12-18 to 12-21:
- 11–13 (clear behind): 17 runs.
- Obstructed: 5–7 m in 63 runs, 7–9 m in 54, 9–11 m in 38.
- Lowest before today: 5.87.

So the check has been passing 1–1.5 m above its line for days, on most runners. The driving reading also changed on 12-20 22:45, from 12.04 to about 7: from then on SS9-MASK's `state()` waits for a drawn frame, so the buggy has moved further when it is read.

**Conclusion.** This is a test-scenario fault, not a product bug. The chase camera correctly comes in front of a wall. The check assumes open ground behind a stop whose place depends on how late the stick is let go. The fix belongs to the split-screen session (the flow is theirs under its 16:45 claim). Options, not built and no threshold or timeout touched:
- (a) Let go of the stick in-page on the frame the buggy passes 4 m. Locally that kept it straight and clear (11.65); on fast runners it matches the 12.0 that CI reads.
- (b) Read the expected distance from the camera's own cast at the stop (`reach` versus `dist`), and check that the camera follows the buggy rather than a fixed distance.
- (c) Drive it away from the houses.

A failing reproduction under 5 was not reached locally. The next step to force one would be to set the buggy's stop pose to put the wall 4 m behind (a scenario edit in their flow): theirs to choose.

## 8. RECUR-SS6 fixed in the test: the drive is stepped (split-screen session, the lead's A2, 18:34 UTC)

**History, for the count in §2.** splitscreen6 ran in 161 CI runs from 12-17 to 12-21 and failed in 3:
- two on 12-20, both the cockpit check reading `body: true`: a read between frames that saw a late-loaded character model before the next frame's `maskSeats` put it on its seat's layer. That was SS9-MASK (`state()` reads after a drawn frame since 56d1ce562, landed 12-20 22:39); none since;
- one in train 162846 (§7): the chase camera at rest 3.98 / 3.94.
The flow's slow times (606 and 616 s against 284–315 s) are slow runners, not retries.

**The mechanism, one step further than §7.** On a slow page the drive is bound by drawn frames, not distance:
- Letting go from the page on the first frame the buggy is drawn past 4 m (the lead's option A, with E2E_THROTTLE=6): it was let go at 6.6 m and 5.9 m/s and then coasted about 23 m on drag alone into the south garage (at rest x 21.5, 29.6 m on). Passed, at 5.73 driving / 5.48 stopped.
- Braking from the same frame hook (the stick back from 4 m until under 0.3 m/s): the page drew **two frames between 6.1 m and 28.5 m** (the match runs in real time; at 6× a frame took over a second). The buggy stopped at (19.9, −1.9), yaw 0.35, against the garage: chase reach **3.11 driving, 2.77 stopped → the check failed**. This is the local failing reproduction, with the test's drive altered (a brake added), so labelled.
- So no page-side release can bound the drive on a slow runner, and Cedar Lane has no 30 m of clear street (64 m across; props in the street either way: prop_070 at x −15).

**The fix (test only; no assertion, bound or timeout changed): `wip/fixes-b-split4-20261221` 05226100e, corrected by 91278ba5d.**
- The flow runs with the match on the page and the e2e frame clock (`splitRide(…, { stepped: true })`, as splitpose does).
- For the drive the clock is frozen and stepped 50 ms a frame: the stick held until the buggy is drawn, and the match has it, past 4 m (the driving read is taken on the next frame); then the stick back until under 0.3 m/s; let go; stepped on until it is drawn where the match has it (the "settled" check), and the stopped read is taken.
- Then a worker's timer steps the page on by the real time since the step before (at most 250 ms a frame), so the rest of the flow runs in real time as before; any error thrown in those frames fails the flow's last check (the frame clock catches them, so `pageerror` would not see them).
- **What it no longer covers, and what keeps it:** with the match on the page, splitscreen6 no longer drives seat 2 in real time with the match in its worker. That was the only browser check of predicted driving with a worker match, for either player (`vehicles` runs its match on the page). It is now a flow of its own, **`splitdrive`** (Cedar Lane): in play, seated at the wheel in the cockpit, predicted, driven past 4 m, the cockpit camera with it. Where it stops is not checked. 05226100e had it as a second page at the end of splitscreen6: too long, and it never passed at 10×. splitscreen7 could not take it: only the Troop Buggy's driving is predicted, and Iron Compound has none.

**Results** (local, CI=1, one browser at a time; software rendering):

| Flow | Throttle | Passed | Flow time |
|---|---|---|---|
| splitscreen6 (stepped drive) | 1× | 1 of 1 | 187 s |
| splitscreen6 | 6× | 3 of 3 | 300–308 s |
| splitdrive | 1× | 1 of 1 | 75 s |
| splitdrive | 6× | 3 of 3 | 131–146 s |
| splitdrive | 10× | 1 of 1 | 306 s |

splitscreen6's buggy stopped at (1.36, 1.40), yaw 1.57, every time, reach 13.0 driving / 13.1 stopped. The present splitscreen6 was not run at 10×; the same stepped drive passed there inside 05226100e. Fault proof: a stick that never reaches the match fails splitdrive's drive check.

**SS6-EYE** ("each view has its own eye adaptation", run 50895310579: the first player's half 65.2 → 46.1 between two pictures). The match had ended: Team Deathmatch ends at 600 s, the attempt was slower, and the first player's Match XP panel opened over their half. Forcing the end gave 62.5 → 45.4, the second player's half unchanged, the cameras unmoved. splitscreen6 and splitdrive now lift the limit, as other flows do, and `vehicles` does in its own commit. **Any long flow on a timed mode that doesn't lift it is exposed on a slow runner.**

**SS6-SHOT** (the same last step, `page.screenshot: Timeout 90000ms exceeded`, run 50975105983, 22 December). Not made by the rewrite: main's version comes as near the limit. Reproduced by slowing the browser's graphics process alone tenfold (stopped 360 ms of every 400, from "R3 again" on); pinning the whole browser to 2 cores, or 1, doesn't show it (the page slows with the graphics; screenshots 4-6 s). One run each:

| | last step | whole flow | the two screenshots |
|---|---|---|---|
| main's version | 379 s | 540 s | 85 s, 72 s |
| stepped drive, page stepped on by a worker's timer (the red run's) | 292 s | 512 s | 68 s, 77 s |
| now | 165 s | 386 s | none (the canvas read: 77 s, 80 s, no limit of its own) |

None of the three timed out here; the screenshot alone came to 85 s of its 90. `resume()` in place of the timer didn't cure it (61 s for the first). The fix: `resume()` after the drive (e2e/frameClock.mjs, unit-tested), then the clock stopped again for the eye check, the same 8 frames stepped and the drawn frame read off the canvas (`grabStill`). Same bounds on what it checks.

**Said openly:** reading the frame isn't much quicker (77-80 s against 85): it waits for the graphics to finish the same frames. What changed there is that Playwright's 90 s action limit no longer sits on it. The step as a whole is quicker (379 → 165 s) because nothing else is drawn while it waits. Against a hang the read has a limit of its own, 400 s, which names the step: 80 s slowed tenfold, about 230 s on the red run's CI runner (an estimate: its pace up to the screenshot was about three times slower than the slowed runs here), and two reads fit in the 900 s a flow may go without a check.

**What the canvas doesn't show:** the HUD, panels and anything else the page lays over the game. Nothing this step asserts needs them. Put back, a lift that never reaches the second view fails the check, and so does one that brightens the first; the match ending does not, and shouldn't: SS6-EYE was the Match XP panel lying over the first player's half.

Idea, not now (the lead's): if the eye needs the simulated time and not eight drawn pictures, stepping without drawing would make this step and the flashing flows much cheaper.

**Limits.** The unaltered old drive never failed locally: CI's failure is matched by mechanism, not by the same run. Why the old second page stalled at 10× is not known. In a match already over RB seats nobody (shown at 1×), but splitdrive was seated 273 s in at 10×, well inside the limit, so that isn't shown to be the cause.
