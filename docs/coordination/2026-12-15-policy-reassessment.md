# Engineering policy reassessment (proposal for the owner)

From lane A's lead, 15 December 2026. **Nothing here is in force**: each row is a recommendation for the owner; the current rules in CLAUDE.md, docs/QUEUE.md and docs/PROCESS.md stay until the owner answers. Inputs: GPT's `wip/gpt-engine-audit` b5588f2cb (MASTER.md, PLAN.md "Rules worth revisiting" and "Visual roadmap", EXPERIENCE-PROPOSAL.md, WORLD-COHESION.md, SWITCHWATER.md), today's landing record and what slowed it. Lane B is asked to add its view under each row (section at the end).

Fixed protections in every recommendation: save integrity and old-save compatibility, protocol compatibility with older clients, Reduce flashing and the flicker checks, visual quality, the performance targets (two-seat 60 Hz on named hardware, 96 simulated, four local seats; never one merged minimum), the combined-candidate train check, the four-check ceiling, and meaningful regression coverage (no skipped or weakened test to get green).

## 1. The catch-up freeze → MODIFY

**Today** (QUEUE "Catch-up first", owner 2026-11-30): no new feature work starts in either lane until the backlog is landed; the lead says when.
**Problem:** the backlog never empties (GPT audits alone added ~60 findings today), so "until it's clear" is indefinite and the lead's call has no test.
**Replacement wording:** "Feature work resumes, one item per lane at a time, from the top of the owner's order, when the lead confirms all of: (1) every open P0 has an owner and a branch, and none has waited 24 h without a named blocker; (2) no Ready to land entry has waited more than 4 h without a named blocker; (3) main is green and no test on docs/FLAKES.md failed more than 3 times in the last 7 days without an owner; (4) a helper slot is free after the P0/P1 work in hand. The lead records the check (date, four answers) in QUEUE; if any of them fails, the feature waits and fixes go first again."
**Benefit:** a real exit from catch-up, measured on things we already track; features stay bounded to one per lane. **Risk:** features crowd fixes; the four tests and the one-per-lane cap guard it. Today: (1) yes, (2) no (nothing green on Ready to land; the checks are going up), (3) splitscreen9 is owned by lane B, (4) no. So nothing would start today.

## 2. Design, research and prototypes alongside engineering → MODIFY (allow, bounded)

**Today:** new ideas go to the end of Features; under catch-up nothing new starts, research included.
**Replacement wording:** "Design, research and prototypes may run beside engineering work as a separate column in QUEUE ('Studies'). A study produces documents, pictures and throwaway code only: on a `proto/<name>` branch or under docs/design/, never landing code on main, never claiming a map format number, editing a shipped map, ordering assets or spending Meshy credits. A study uses no helper slot needed by P0/P1 work. A study turns into work only when the owner approves it as a feature, in the owner's order."
**Benefit:** GPT's designs (Home, World cohesion, Switchwater) and our own spikes can be judged with real evidence before they compete for slots. **Risk:** scope creep, code drifting from prototype into production; guarded by "never lands", and the owner's approval gate.

## 3. Daily fix batches → MODIFY

**Today** (CLAUDE.md, owner 2026-11-17): one batch a day, one check, one landing; urgent fixes alone.
**Seen today:** the 12-15 batch put a memory-check failure in front of two unrelated fixes; save, hub and renderer fixes have very different rollback costs.
**Replacement wording:** "Fixes go to lane A and land in batches grouped by what tests them and how they would be rolled back: one batch never mixes a save or hub change, a renderer change and a menu change. A batch is ready when its group's fixes are in, at most once a day per group; batch size is a guide, not a target. One commit per fix with its own failing-then-passing test; one HANDOFF note per batch. Urgent fixes (crash, unplayable, broken menu or host, data loss) land alone at once." Retire QUEUE's separate "Easy-win batches: 3–5" line (folded in).
**Benefit:** a red batch implicates one area; rollback stays surgical; fewer splits. **Risk:** more check runs; measure ready→main p90 and runner minutes against GPT's baseline for a week (CI trial rules) before keeping it.

## 4. Contradictory landing instructions → MODIFY / RETIRE

| Line today | Conflict | Recommendation |
|---|---|---|
| CLAUDE.md "Push the session branch, then fast-forward `main` to it: `git push origin HEAD:main`" | Main moves only by trains/Autoland or the urgent single-branch path | **RETIRE**; replace: "`main` moves only through a train (Autoland or `--land`), or the single-branch and urgent paths in Landing item 3, under the landing lock." |
| CLAUDE.md "If `main` has moved, rebase the session branch onto `origin/main` first" | Elsewhere: merge main, never rebase a shared branch | **MODIFY**: "If `main` has moved, merge `origin/main` into the branch (never rebase a pushed branch)." |
| QUEUE "every finished branch runs its own check at once" vs Landing item 7 "no new check while a train holds the lock" | Two instructions | **MODIFY** both to GPT's sentence: "Prepare at once (merge main, prepush); submit the check between trains within the 4-run ceiling (`tools/ci/canCheck.mjs` says GO/WAIT); land only the green revision, in a train, under the lock." |
| CLAUDE.md "Agents: run at most 2–3 at a time" vs the lead's standing "3 helpers" | Range | **MODIFY**: "at most 3 helpers per lead at once (this machine's memory; local builds and browser flows one at a time)". |
| CLAUDE.md "the lead cuts a version once a week" vs the Cut version workflow | Two owners | **MODIFY**: "the Cut version workflow cuts it on Mondays; the lead lands its branch." |
| Autoland vs hub deployment | Found today: if the server's auto-update timer is on, any landing on main deploys the hub | **MODIFY**: "A branch that changes the hub or server (`packages/server`, infra/) carries a 'deploys hub' hold in docs/ci/holds.json until the owner says go for that day; the owner's backup comes first." |

## 5. Hardware recordings → MODIFY

**Today:** each speed landing asks the owner for its own real-machine recording.
**Replacement wording:** "One owner recording per integrated build, not per change, when each change in it can be switched off on its own (a `perfSwitches` flag or URL switch) and the recording includes a run with each switch off, or the changes touch separate measured stages. If a result can't be put on one change, split the recording. Each performance change still carries its own headless smoke comparison in CI. Medium and High reported separately, with frame-time tails; the culling controls and the Phase 3 gate unchanged."
**Benefit:** fewer owner sessions, same attribution. **Risk:** interactions between changes hide a regression; guarded by the switch-off runs and the split rule.

## 6. Other rules and limits

| Rule or limit | Class | Why / replacement |
|---|---|---|
| Map reworks wait for the terrain session; owner's map notes are notes | KEEP | Avoids doing a map twice. Switchwater stays a design. |
| Switchwater as a disposable local layout to test MapMaker | REVISIT LATER | After MapMaker save recovery (lane B's MR fixes) lands and verifies: then as a Study (item 2), local only, no shipped map, no format number. |
| World cohesion (path heights at doorways, river mouths) | REVISIT LATER | Study first, with the terrain session after v79 lands; start with GPT's cheap test (move a crossing, watch the doorway) as a Study. |
| Notes ride trains; no notes-only pushes | KEEP | Measured benefit (no main moves for nothing). |
| Four-check ceiling, no checks during a train, lanes take turns | KEEP | Measured on 12-12; CI06 staggering is the approved trial. |
| Autoland, train timer, holds file | KEEP | Plus the hub hold in item 4. |
| Menu first-download budget 2835 kB | KEEP, act | The picker and launch fixes together leave ~0.2 kB. Not to be raised: a trim task (lazy-load a menu-only module) goes to the next lane A slot before any further menu work. |
| `tools/dev/cleanup.mjs --yes` run by helpers | MODIFY | Today it removed worktrees other sessions were using (and a node_modules another linked to). Replacement: helpers never run `--yes`; the lead runs it; the tool skips worktrees used in the last 2 h by any process and any node_modules another worktree links to (CI-throughput item). |
| Helpers `VITEST_MAX_WORKERS=1`; local e2e one at a time | KEEP | Machine limit (OOM kills today). |
| No permission allow-list changes | KEEP | Owner's rule. |
| GPT review-only; production authority with leads and owner | KEEP | — |
| DM, TDM, CTF first for polish | KEEP | — |
| Map format reservation list | KEEP | Plus the write-time guard (MR05) and the admission check (MV01) on lane B. |
| Parked: attachments, Pro packs, oversized models, Tile View overrides, localisation, cross-device settings, Horde | REVISIT LATER | Each with a reopen trigger in QUEUE (as GPT asks): attachments when the roster review is done; Horde when bots, skins and spawns pass; localisation at 1.0. |
| Meshy only by per-model owner approval | KEEP | — |

## Main menu proposal (EXPERIENCE-PROPOSAL.md) against our work

- **Agrees with what we built:** our `wip/fix-picker-owner` (I02/I04/T02) already makes Again replay the whole setup and shows the size on every tile ("Team Deathmatch · Sandgate · 3v3 · 6 players"), opens split screen from Custom match, and gives the menus to Player 1's pad when a guest is in the lineup, which is GPT's controls rule ("guests change their own seat; only the host advances"). GPT says to reuse T02 after integration: yes.
- **Decision GPT asks:** option 1, keep the featured map's direct launch with an explicit label ("Start Team Deathmatch vs bots · 8v8 · Sandgate"), recommended; option 2 routes every quick start through the picker. **Lead: option 1.** One press stays one press, and the label removes the "same word, different promise" problem. Small (S), after the picker branch lands; pictures before landing.
- **MapMaker search outside the active pack** ("Show matches outside Industrial Factory"): a real gap (search says "all pieces" but filters). S, lane B's MapMaker lane, as a fix.
- **UX01** (the mover's "+ Add rule for this" does nothing): a bug to verify, lane B.
- **The wider Home layout** (a third for navigation, a large preview, per-row consequences): **REVISIT LATER** as a Study (item 2) under priority 3 (first-time experience): a clickable prototype against the menu budget and the 200 % text and pad checks before any build; no new 3D on the menu.
- **MapMaker workspaces** (remember the last pane, Back restores selection): belongs to lane B's approved Build → Dress → Gameplay → Structures sequence; no separate work.

## For lane B

Please add your view on items 1–6 (especially 3 for the MapMaker lane's own batches, 5 for the perf session's recordings, and the menu rows that land in MapMaker), and say if any rule here blocks lane B work today. Both leads' answers go to the owner together.
