# Process tools

The owner's process improvements of 2026-11-18 ("a" to all). The rules themselves are in CLAUDE.md, "Git workflow"; this page says how each tool works.

CI never runs on pull requests (public repo; owner, 2026-12-05): `.github/workflows/ci.yml` has no `pull_request` trigger and no workflow uses `pull_request` or `pull_request_target`; checks run on pushes to `check/*`, `main` and `v*` tags, nightly and from Run workflow.

## HANDOFF stays short

HANDOFF.md keeps the current state: the notes for each lane, live claims, the "Checking" lines and the last couple of days of Landed notes and owner answers. History (older Landed notes, finished claims, old owner-answer blocks, the earlier sessions' "Start here" sections) moves to `docs/history/handoff-<YYYY-MM>.md`, every line kept. Move a block there once its work has landed and it is more than about two days old; the slimming is a docs-only commit straight to `main`.

## Which branches are ready: `train.mjs --ready`

```
node tools/ci/train.mjs --ready                      
node tools/ci/train.mjs --ready --run --holder "<session>"
```

It reads QUEUE's "Ready to land" entries (`` `branch` · sha · run ``) from origin/main's copy, and confirms each from GitHub with the same `gh api` access `--land` uses:

- the entry's run is for that sha, completed and successful;
- it is still the latest push run on its check branch (a newer run for another commit means check again);
- the branch on origin is still at that sha, or has only docs (`*.md`) commits on top;
- the sha isn't on main yet (if it is, the entry is stale: take it off the list).

Each entry prints `LANDABLE` or `NOT YET` with the reason, then the landable branches in list order. `--run` starts a train on exactly those (taking the landing lock, as any train; `--no-push` builds the candidate only).

## Ready to land lines carry their ready time

GPT's CI audit (CI04, 2026-12-15) measured branch green → main at a median 122.6 min and p90 289 min, but couldn't see when a branch was declared ready. So a Ready to land line now ends its fixed part with the UTC minute it went on the list:

```
- `wip/a` · 1234567ab · 49000000001 · ready 2026-12-15T14:05Z (lane A, notes)
- `wip/a · 1234567ab · 49000000001 · ready 2026-12-15T14:05Z` (lane A, notes)
```

- `ready` and a UTC time `YYYY-MM-DDTHH:MMZ`, after the run, inside or after the backticks; notes follow as before. A line without it still reads (it is optional for the tools, expected of the leads).
- `--ready` prints each landable entry's wait (`ready 1 h 5 min ago`, or `no ready time on its line`), and Autoland writes `[ready→main N min]` after each entry in its Done line: the scorecard's ready → main time (docs/ci/2026-12-15-throughput-trial.md).
- The fast path (below, "Trains first", item 4) is reported, not left to memory: `--ready` marks an entry `code-equal to its green check on current main` (main gained only docs since its green commit left it) or names the code paths main changed since; with exactly one landable branch that is code-equal it prints `FAST PATH: …` (run the train now: CI skips it, Autoland lands it in minutes). A one-branch train (`--no-push` too) says whether the candidate's code equals the branch's tip.

## Before pushing a check: `tools/ci/canCheck.mjs`

```
node tools/ci/canCheck.mjs --branch check/<name>   # GO (exit 0), WAIT (1, with why), CAN'T TELL (2)
```

Run it right before `git push origin HEAD:check/<name>` (CLAUDE.md, "Landing", items 1 and 7). WAIT when a train (or a hand landing) holds the landing lock, or when 4 check runs are in flight: CI push runs on `check/` branches that are queued, waiting or in progress, both lanes and trains (run 46932668681, stuck queued since 2026-12-08, is left out). A push to a branch whose own run is still going replaces it, so `--branch` keeps it out of the count. It says WAIT first of all when the checkout changes `packages/server` or `infra` and holds.json has neither a hold nor the owner's go for the branch (below, "The hub rule"). A train itself is never stopped by the count (trains first); `train.mjs` prints how many check runs are in flight and warns at 4, since its jobs will queue behind them. Tested in tools/ci/test/canCheck.test.mjs.

## Green trains land themselves: the Autoland workflow

Owner, 2026-12-01 ("1 and 2 sound good"; a green train once sat an hour holding the lock while its holder was away). `.github/workflows/autoland.yml` runs `tools/ci/autoland.mjs` each time a CI push run on a `check/` branch completes (and from Actions → Autoland → Run workflow; never on a schedule). It reads the landing lock and lands the branch the lock names, the way the lead does by hand.

**Who opts in.** The lock's train is the marker:
- every train (`train.mjs --holder X wip/a …`, `--ready --run`) takes the lock for its `check/train-*` branch, so it lands itself;
- a single branch: `node tools/ci/train.mjs --lock --branch check/<name> --holder X` marks it. If its run is already green, start Autoland by hand (Run workflow), since nothing else wakes it;
- `--lock --holder X` with no branch (train "by hand") is never landed by CI.

**Opting out:** `--no-autoland` on the train (or on `--ready --run`), or later `--lock --branch <its check branch> --no-autoland --holder X` (same holder, same train: it records the change). The lock commit then says `Autoland: off`, and `--lock-status` shows "(autoland off)". Then `--land` as before.

**When it lands.** These are the rules of `--land` (shared code: `runRefusal` in train.mjs):
- the lock is held for that check branch and not opted out; the run that woke it is on that branch;
- the branch's latest CI push run is for its tip, completed and successful (a re-run that passes counts);
- main is an ancestor of the tip, or main moved only by docs since the merge base (e2e/flowMap.mjs's `isDocPath`: `docs/`, top-level and package `*.md`, the same "docs" CI's already-green check ignores).

**What it does.** It works in a temporary worktree at the green sha:
1. If main gained docs, it merges main in. Conflicts only in HANDOFF.md and docs/QUEUE.md are resolved as a train resolves them (tools/ci/docMerge.mjs: the green side plus main's added lines); any other conflict stops it.
2. QUEUE's "Ready to land" entries whose green sha the train contains (and main didn't already have) leave the list. One dated line goes at the top of "Done (last week)": `**date** train check/train-… (sha, run N), landed by CI (autoland) for <holder>: \`wip/a\` (notes); \`wip/b\``, or for a single branch `… (green sha, run N on check/x), landed alone by CI (autoland) for <holder>`.
3. It checks the result's code equals the green commit's (tools/ci/greenTree.mjs), pushes it to main (a fast-forward, never forced), and frees the lock ("landed by CI (autoland): main at …"). CI on main then finds the commit already green and skips the suite, as after a hand landing, and publishes main-latest. Prune branches runs too.

**When it doesn't land,** main is left alone and the reason goes into the lock as a child commit with the same held line plus `Not landed by CI: <reason>`. It is written once per reason, and `--lock-status` shows it. The reasons: the run is red; main moved with code (the paths are named: run the train again); a hub change whose go isn't in force at that moment (expired, revoked, held, or none: below, "The hub rule"); a docs conflict outside the notes; the branch is gone; the push failed; autoland isn't set up. The lock stays the holder's, who fixes, re-runs or drops branches as for any red train (a passing re-run lands it). Waiting cases change nothing: no run yet, the run still going, or a newer push whose run hasn't finished.

**Tokens and settings.** The lock is written with the run's own `GITHUB_TOKEN` (`contents: write`). Its pushes start no workflows, so nothing loops. main is pushed with the repository secret **`AUTOLAND_TOKEN`**: a fine-grained personal access token (or GitHub App token) for this repository with **Contents: read and write** and **Workflows: read and write** (a train that changes `.github/workflows/` can't be pushed without it). A push with `GITHUB_TOKEN` would start neither CI on main (so no main-latest or vX.Y.Z release) nor Prune branches. Without the secret, Autoland never pushes main: it writes "autoland isn't set up" into the lock and the holder lands it with `--land`. main has no branch protection or rulesets today. If some are added, the token's owner must be allowed to push to main directly. The workflow runs from main's copy (workflow_run always does), so it starts working once it has landed.

Tested in tools/ci/test/autoland.test.mjs (the decision for every case; QUEUE's move; whole landings against scratch repositories: unmoved main, docs-only main with notes merged, red, code on main, an opt-out, a docs conflict) and tools/ci/test/landingLock.test.mjs (the opt-out and note lines).

## Trains start themselves: the Train timer workflow

Owner, 2026-12-12 ("Ok" to the bottleneck report's fix: a green branch waited 5 hours at the 75th percentile and 9 at the 90th for a session to start a train). `.github/workflows/train-timer.yml` runs `tools/ci/trainTimer.mjs` every 30 minutes (and from Actions → Train timer → Run workflow, where "dry run" only says what it would do). Sessions still run trains by hand whenever they like; the timer only acts when nobody else holds the landing lock.

```
node tools/ci/trainTimer.mjs --dry-run    # what the timer would do now, and the candidate it would build
node tools/ci/trainTimer.mjs              # one look, as the workflow does it
```

**One look.**
- `docs/QUEUE.md` on main has a line starting `Trains: hold`: nothing. That is the switch (the owner's or the lead's) for a release day or a broken main; take the line out to start again.
- The lock is held by a session: nothing. Theirs goes first.
- The lock is free: it reads the Ready to land entries from main's QUEUE and from the notes branches (`wip/notes-*`, where Ready to land lines wait until a train carries them to main), confirms each from GitHub as `train.mjs --ready` does, and starts a train when **2 or more are landable, or one has been green for 2 hours** (CLAUDE.md, "Landing", step 3). The train is an ordinary one, held by `train timer`: the landable branches in list order, then the notes branches that hold only docs. Autoland lands it when green.
- A branch that conflicts with the candidate is **left out** and the others go on (a train by hand stops there). The run's summary names it and its files; its owner merges main and re-checks, as after any conflict.

**Its own train, red.** Autoland writes why it didn't land a train into the lock; on its next look the timer acts on that:
- red on the first attempt: the failed jobs run once more (the one re-run a known flake gets); a passing re-run lands by Autoland as usual;
- red twice, and exactly one branch's own change selects every failed flow (below, "A red train: one policy"): that branch is dropped (the free commit says `Dropped: branch@sha`, so it doesn't ride again at that commit) and the rest start a new train in the same look;
- red twice otherwise: the lock is freed and that Train timer run fails, which is the signal (Actions shows it red, with the train's run linked). The free commit records the set (`Timer set: branch@sha …`), and the timer doesn't start that same set again: it waits until a branch is fixed, leaves the list, or a new one is ready. A session drops or fixes the failing branch as for any red train (CLAUDE.md, "A red train");
- main moved with code under it: the lock is freed and a new train starts in the same look;
- anything else (a docs conflict, a failed push, Autoland not set up): freed, and the run fails.

**Recovery on Autoland's word (CI07, owner 2026-12-18; GPT's MASTER.md, "CI05 event-driven recovery for failed trains").** GitHub ran the schedule hours late (17 Dec: 5 looks of 48; train 234845 waited about 3 h for its re-run), so the workflow also runs on `workflow_run` of **Autoland** (completed, on main; a skipped or cancelled Autoland run is ignored) and takes a recovery-only look, `trainTimer.mjs --recover`: the red-train steps above for the timer's own train once Autoland has written its note, and nothing else; it never starts a train from the queue (a drop or a restart still starts the replacement in the same look). Not on CI's completion: CI can finish before Autoland writes the note. The 30-minute schedule stays for queue pickup and for an event that never came. Every look, whatever started it, runs one at a time (the `train-timer` concurrency group) and reads everything afresh:
- the train's latest run must be for the train branch's tip (a run for an older sha: wait); a run going again: wait;
- the one re-run is checked against GitHub just before it is asked for, so two looks that both read attempt 1 as red re-run it once (the second says "re-running already"); the same note seen again on attempt 2 is the second red, never a second re-run;
- a green re-run whose only note is older than the attempt waits up to 30 minutes for Autoland's word on it (it lands, or names a hold or main's move); a hold Autoland names frees the lock, as before: the timer never lands anything itself, so holds, CI and owner approvals stay Autoland's;
- a session's lock, a free lock and a lock with no note are left alone.
The event chain is CI → Autoland → Train timer, within GitHub's three-level `workflow_run` limit; `AUTOLAND_TOKEN` reaches it (workflow_run runs main's copy, with the repository's secrets). Queue-pickup triggers (CI completing on `check/*`, pushes to `wip/notes-*`) are a follow-up, only if measured to help. Tested in tools/ci/test/trainTimer.test.mjs (the decisions) and tools/ci/test/trainTimerRecover.test.mjs (whole recovery looks: a free lock, a session's lock, no note yet, an older sha, simultaneous looks, a missed event, the same note twice).

**What makes an entry landable** (two fixes of 2026-12-12, found setting this up: `--ready` read none of main's eight entries):
- an entry reads with the backticks around the branch (`` `wip/a` · sha · run ``) or around the whole entry (`` `wip/a · sha · run` ``, as the list's heading shows it);
- `claude/…` branches may ride a train, beside `wip/…` and `check/…` (the owner's project sessions work on them);
- a newer run on the check branch doesn't unseat the green one when it is green too and only docs were added since (the Ready to land line itself, pushed to the check branch).
A session's own branch still goes on the list only when it should land: the timer takes the list at its word.

**Token.** It pushes the lock and the `check/train-*` branch with `AUTOLAND_TOKEN` (above, "Tokens and settings"): a push with `GITHUB_TOKEN` would start no CI run on the train. Without the secret it stops and says so. It never pushes main; Autoland does.

Tested in tools/ci/test/trainTimer.test.mjs (the decision for every case; whole looks on scratch repositories: waiting, the hold line, a session's lock, a conflict left out, red then re-run then given up, the same set not tried again, a changed set starting a new train).

## Holds: `docs/ci/holds.json`

GPT's CI audit (CI05, 2026-12-15): the v77 hold on `wip/terrain-waterfalls` was a line of prose in QUEUE that `--ready` couldn't read, so nothing kept a green entry for it out of a train. Holds are now one file:

```json
{ "holds": [ { "branch": "wip/x", "sha": "abc1234", "dependents": ["wip/y", "def5678"],
               "reason": "why it must not land", "next": "what clears it", "owner": "who", "since": "2026-12-15" } ] }
```

- **Who reads it.** `train.mjs --ready` (a held entry is `NOT YET` with the hold's reason), every train (`train.mjs` by hand refuses a held branch or a listed dependent; the timer leaves them out), and Autoland (a green train that holds a held commit doesn't land: a hold added while it was checked). Not only by name: a train refuses a branch whose merge brings a held commit in (a dependent nobody listed), and Autoland refuses a train that merged a held branch by name.
- **Where.** main's copy, plus any hold a `wip/notes-*` branch added since it left main: a hold is notes, rides the next train, and counts at once. A hold a notes branch only still carries (main has taken it off) doesn't count. It is under `docs/`, so adding or clearing a hold runs no CI.
- **Clearing.** Take the entry out once its `next` step is done and the branch is green again (a fresh check). A held commit that reached main holds nothing more. A "deploys hub" hold comes off with the owner's go written in its place (`hubGo`: its window, the backup, the owner's words; below, "The hub rule"): without it the train refuses the branch, and outside its window nothing lands it.
- **A file that doesn't read** (bad JSON; a hold with no branch or sha, or no reason) stops every train, `--ready` and Autoland until it is fixed: a typo never drops a hold.

Tested in tools/ci/test/holds.test.mjs (a held branch in the ready list, a dependent listed and not, a hold removed, a notes branch's hold, main moving, Autoland and a late hold).

## The hub rule, checked by the tools (`tools/ci/hubRule.mjs`)

Lane B's request (2026-12-19; GPT's MASTER.md, "CI05 · A owns tooling"): train 091309 landed `wip/bot-weapon-bands`, which changes `packages/server/src/tools/gun-report.ts`, with no "deploys hub" hold and no go. Nothing but the leads' own look at the file list applied the rule (CLAUDE.md, "Hub changes"). Now a branch whose change against main (since their merge base) touches `packages/server/` or `infra/`, tools and tests included, needs one of two records in `docs/ci/holds.json`:

- **A hold on it** (above). It may be checked (`canCheck.mjs` says so and goes on to the lock and the runners); no train takes it.
- **The owner's go for it**, written by the lead in the same docs commit that takes the hold off:

```json
{ "holds": [],
  "hubGo": [ { "branch": "wip/x", "sha": "abc1234",
               "from": "2026-12-17T15:30:00Z", "until": "2026-12-18T00:00:00Z",
               "backup": "the owner's backup, 15:27 UTC",
               "go": "owner: \"Land hub train today\"" } ] }
```

  All six fields are needed (GPT's review, MASTER.md "CI05 · A": an explicit record of the backup and the go, tied to branch, sha and unchanged hub files, matching the window actually authorized).
  - **The window** is written out, never worked out from a date: the go counts from `from` up to, not including, `until` (UTC, `YYYY-MM-DDTHH:MM[:SS]Z`). One second before `from` it is "not valid yet"; at `until` it "has expired"; the tools' message says which, with both times. A window longer than 24 hours, an `until` not after `from`, a bare date or a local time doesn't read. "Go for today" is the time of the go to the end of the owner's day, as UTC.
  - **What it covers:** the branch's hub files as they were at `sha`. Later commits that leave `packages/server` and `infra` alone (a merge of main without hub changes, notes) are covered; a later hub change needs a new go naming its commit.
  - **Taking it back:** a hold on the branch or the sha (a hold always wins over a go, and counts at once from a notes branch); or `"revoked": "why"` added to the entry in any copy of the file, which cancels that branch-and-sha's go in every copy; or the entry taken out of every copy (main's and each notes branch's).

With neither a hold nor a go in force:

- **Before a check:** `canCheck.mjs` says `WAIT` (exit 1) before it looks at the lock or the runners: write the hold on the notes branch first. It reads the checkout it runs in (HEAD against origin/main) and knows the branch by its own name, `--branch`'s `check/<name>` and `wip/<name>`.
- **As a train is built:** `train.mjs` by hand stops: `not merged (the hub rule): wip/x changes the hub (…) with no hold and no go in docs/ci/holds.json`. The timer leaves the branch out and trains the rest. `--ready` and the timer's own list show it `NOT YET` with the reason.
- **At landing, asked again with the clock of that moment** (a go can run out, be revoked, or a hold arrive between a train's push and its landing). A train's hub files are accounted for merge by merge: each merged branch that brought hub files needs its own go in force for the commit the train merged; a single check branch answers for itself.
  - `train.mjs --land` refuses: `not landing: … the go for wip/x at abc1234 has expired: it ran until …, and it is …`. main is not moved and the lock stays the holder's: record the owner's new go and `--land` again, or `--unlock` and run the train without that branch. (`--land` now refuses a held branch with hub files too; it had no hold check of its own.)
  - **Autoland** doesn't land: it writes `Not landed by CI: <the same reason>` into the lock, which stays the holder's (`--lock-status` shows it); a new go and Actions → Autoland → Run workflow lands it. For the timer's own train, its next look frees the lock and fails, as for any note that isn't a red run.
  - `--lock --branch check/<name>` (a single branch for Autoland) is refused before the lock is taken; so is `--lock` by hand when the checkout it runs in changes the hub. `--unlock` after a hand landing warns, naming them, when main gained hub changes under that lock: it can't stop a hand push, only say so.

**Where the goes are read:** main's copy and every `wip/notes-*` branch's, like a hold a notes branch adds. A `hubGo` entry that doesn't read stops trains, `--ready`, landings and canCheck (`CAN'T TELL`) until fixed. A branch stacked on a hub branch changes the hub too and needs its own record. A branch git can't compare with main is refused.

**What it doesn't do.** A push to main made outside these tools (the urgent single-branch path, `git push origin HEAD:main` without `--lock`) isn't seen: main has no branch protection. It reads the two folders only: a hub change made from elsewhere (a shared file the server imports) is still the leads' call, as before. It doesn't deploy and gives no deployment permission: the record is the lead's transcription of the owner's words, and the tools can't check that the backup happened. Old goes can stay in the file: they are inert once expired or landed.

Tested in tools/ci/test/hubRule.test.mjs: the window one second each side of `from`, of `until` and of midnight; revocation by hold, by a revoked entry on another notes branch and by removal; on a scratch repository, in `train.mjs` and `canCheck.mjs` alike, a missing hold, an active hold, the go, a hub file changed after the go's sha and a clean client-only change; and at landing, `--land`, Autoland (a train and a single branch), `--lock`, `--unlock` and the timer's list.

## A red train: one policy (`tools/ci/redTrain.mjs`)

The same for a session's train and the timer's (CI05):

1. **Red on its first attempt:** the failed jobs run once more (the one re-run a known transient gets).
2. **Red again:** the failed flows are read from the e2e jobs' annotations (`e2e <flow> FAILED`). A branch is implicated when its own change (its diff from the train's base, through e2e/flowMap.mjs's rules) selects a failed flow. **Exactly one implicated, and only e2e flows failed:** that branch is dropped, recorded in the lock's free commit (`Dropped: branch@sha8`; `--ready` and the timer then skip it at that commit; a new push rides again), and the rest go in a new train. **Anything else** (several branches or none implicated, a unit/build/perf job red, no flow named): nothing is dropped by guess; the lane leads review it.

A session runs it on its own train with `node tools/ci/train.mjs --after-red --holder X` (says what it would do) and `--apply` (does it: the re-run, or the drop and the new train under the same holder). The timer does it in its look.

## Notes ride the next landing (owner, 2026-12-02)

"Wouldn't it be smarter to collect the notes and make one big batch update?" On 2026-12-02, 14 of main's 28 commits were notes only: landing bookkeeping and standalone notes (blueprint notes, decisions, a Ready to land line). They cost no CI (docs run nothing), but each one moved main: a hand `--land` refuses once main moved, every branch merges main again, and each push starts the Prune branches workflow. So:

- **No notes-only pushes to `main`.** Notes (QUEUE, HANDOFF, docs, the owner's decisions, Ready to land lines) go on a pushed notes branch: `wip/notes-<lane>` (e.g. `wip/notes-lead`), or the wip branch of the work they're about. Pushed, so a restart loses nothing.
- **They reach main inside the next train.** Add the notes branch to the train's list (last); a train merges notes-only conflicts by itself (below). Trains run several times a day, so notes reach main within hours.
- **Landing records come with the landing.** Autoland moves Ready to land entries to Done in its own commit; a hand landing writes its Done line in the landing commit, not a separate push.
- **Exception:** an urgent claim or decision the other lane must see at once may go to main alone (say why in the commit).
- Not a count of items (the owner's first idea was 10): the other lane reads claims and decisions on main, and hours late is fine where a day late isn't.

## Trains first (owner, 2026-12-12)

"How do we start landing these safely and efficiently?" On 2026-12-12 main went three hours without a landing while ten
branches waited. Three things cost the time:

- **Trains waited for runners.** Every check run shares the account's runners. Lane B's train (run 48988548270, attempt 1)
  had jobs waiting 21–56 min to start while 3–4 other check runs ran; a whole run with the runners to itself took 54 min
  (run 48981077716).
- **Trains stopped on conflicts.** Each landing changed the same game files (`session.ts`, the split-screen flows), and the
  other lane's next train stopped on a conflict, twice that day.
- **One flaky check sank a whole run** (the split-screen pause, a real timing bug: four trains and checks).

So (owner, "recs"):

1. **While a train holds the landing lock, no new check runs start**, in either lane. Checks go between trains; the
   4-in-flight limit still holds then.
2. **The lanes take turns with the lock**: one lane's train, then the other's.
3. **Merged before the turn.** Before its turn a lane merges `origin/main` into each of its branches and runs
   `pnpm prepush` (and may trial-merge them onto the running train's candidate, which is about to be main), so its train
   never stops on a conflict. After a version was cut meanwhile, the branch's own changelog lines may have slid into the
   finished section: the prepush refuses that and names the line (`releasedNotesRefusal`, 2026-12-28).
4. **The fast lane.** A branch whose green check commit already holds the latest main lands in minutes: the train's code
   equals the green commit, so CI skips it (lane B's split-screen fix landed this way in 9 minutes). Use it when one
   branch is ready alone; batch the rest into one train.

## Trains resolve notes-only conflicts

When a branch's merge into the train's candidate conflicts only in HANDOFF.md and docs/QUEUE.md, the train resolves it (tools/ci/docMerge.mjs): for each conflicting hunk it keeps the candidate's side and adds the lines the branch added there, unless the candidate already has them. That holds when the branch only added lines in that hunk. If the branch changed or removed a line there, it isn't a simple union: the train stops as before, naming the branch and the files, and says the notes need a hand merge. Tested in tools/ci/test/docMerge.test.mjs and the scratch-repository train test.

The e2e lists too (owner, 2026-11-30): nearly every feature branch adds an e2e flow, so trains kept stopping in e2e/flowMap.mjs, e2e/run.mjs and e2e/timings.json. When every conflicted file is one of the notes or these three, the train resolves them as well (tools/ci/e2eMerge.mjs):
- **e2e/timings.json:** the candidate's table (CI's timings job refreshes it after the landing), plus the branch's times for flows the candidate has none for. A flow with no time at all is still scheduled, at e2e/shards.mjs's `UNKNOWN_FLOW_S`.
- **e2e/flowMap.mjs and e2e/run.mjs:** only where both sides only added. A hunk with no base lines (both added lines in the same place, such as two new flow functions) becomes the candidate's lines, then the branch's. A line both sides changed (FLOWS, a path rule's flow list, run.mjs's one-line `flows` table) is merged item by item: cut before each `,` `]` `}` `)`, each side's insertions kept (the candidate's first), as long as neither changed or removed an item. A hunk that edits or deletes an existing line stops the train, naming the files.
- **Then the result is checked:** `node --check` on both files, flowMap.mjs imports, no flow twice in FLOWS or in run.mjs's `flows` table, and every flow the table names is in FLOWS. If that fails, the train stops and says why.

The train's output names every file it resolved. A conflict in any other file (style.css, say) stops it as always. Tested in tools/ci/test/e2eMerge.test.mjs and the scratch-repository train test.

CHANGELOG.md too (owner, 2026-12-11): every branch adds its line at the top of Unreleased, the same pattern, so it is one of the files a train (and Autoland's merge of main's docs) resolves by the notes' rule. One more rule there: a hunk where either side brings a heading is never resolved. That is the case after a version was cut (`## 0.11.0 (date)` now sits under Unreleased): a union would file the branch's line under the released version, so the train stops and the branch's owner merges it by hand (the line goes under Unreleased).

## Versions cut themselves: the Cut version workflow

Owner, 2026-12-11 ("Releases and flakes first"). The weekly rule (CLAUDE.md, "Weekly versions") had no tool, and no version was cut between 0.10.0 (2026-11-17) and that day. `.github/workflows/cut-version.yml` runs on Mondays (14:17 UTC) and from Actions → Cut version → Run workflow (a patch between weeks: choose "patch"; "dry run" only says what it would cut).

```
node tools/ci/cutVersion.mjs               # the next minor: package.json and CHANGELOG
node tools/ci/cutVersion.mjs --bump patch
node tools/ci/cutVersion.mjs --dry-run
```

**What it does.** From main: `packages/client/package.json` gets the next version, CHANGELOG's Unreleased becomes `## X.Y.Z (date)` under an empty Unreleased, and the menu's picture (`e2e/baselines/menu.png`; the menu shows the version) is made again from that build, the other scenes' pictures left alone. One commit on `wip/release-X.Y.Z`, pushed to `check/release-X.Y.Z` as well, so CI checks it.

**Its check starts only when a check may start** (`tools/ci/cutPush.mjs`; on 2026-12-21 a cut begun with the lock free pushed its check into a train's run). Right before it pushes it asks `canCheck.mjs`. WAIT (a train holds the lock, or four checks are running), or main moved while the version was cut: only `wip/release-X.Y.Z` is pushed, the reason in its commit message and the run's summary. The lead then brings main in, runs `pnpm prepush` and pushes `check/release-X.Y.Z` between trains. When the gate can't tell, nothing is pushed and the run fails. It never waits, tries again or replaces a branch by itself.

**What it never does.** It doesn't touch main, tag or release. The branch lands like any other: on QUEUE's Ready to land list for the next train once its run is green, or alone (`train.mjs --lock --branch check/release-X.Y.Z --holder X`). When main reaches it, CI releases `vX.Y.Z` as for a version cut by hand (tools/ci/client-release.sh). The lead still looks at the menu picture before it lands (CLAUDE.md, "Pictures").

**When it does nothing** (the run's summary says which):
- main's newest commit has no green CI run (the run fails, so it is seen: run it again once main is green);
- Unreleased is empty;
- docs/QUEUE.md has a line starting `Release: hold` (the owner's switch to skip a week; take the line out to release again);
- `wip/release-X.Y.Z` or `check/release-X.Y.Z` is already there, waiting to land (so a second week's cut never replaces the first);
- the timer started it and a minor version was cut within the last five days. GitHub starts timers late (22:06 instead of 14:17 on 2026-12-21): a session may cut at the set time by Run workflow, and the timer then finds the week's version made.

**Token.** It pushes the two branches with the `AUTOLAND_TOKEN` secret (below, "Tokens and settings"): a push with `GITHUB_TOKEN` would start no CI run on the check branch. Without the secret it stops before pushing and says so.

A long section is fine for the release page: client-release.sh keeps the first 110,000 characters and links the full list.

Tested in tools/ci/test/cutVersion.test.mjs (the next number, the section, the hold line, a cut of the real files) and cutPush.test.mjs (which branches are pushed, in a scratch repository).

## A change to the e2e runner runs the flows it touches

`e2e/run.mjs` is one file of about 250 functions and nearly every branch edits it (a new flow, a fixed wait). Any change to it used to run every flow. Now the plan compares the file before and after (`tools/ci/runFlows.mjs`; `tools/ci/select.mjs` calls it, so `pnpm ci:plan` and `pnpm e2e:changed` show and run the same):

- It cuts the file into its top-level statements and follows who uses what by name. A flow is touched when its entry in the `flows` table changed, or anything that entry reaches did: its function, a helper, a constant, an import. A comment above a function counts as the function.
- A helper most flows use (`check`, `startMatch`) still runs most flows. A new flow runs that flow. The six flicker flows share their table of moments, so a new moment runs all six.
- It runs everything when it can't be sure: the runner's own code changed outside the `flows` table (the loop, the retries, the report), a changed helper is one the runner itself uses, the table doesn't match flowMap's `FLOWS`, the table isn't one line, or a statement doesn't stand by itself. Names are matched as words, comments and strings included, so a use can be seen where there is none (more flows run), never missed.
- There is no parser (the plan job installs nothing): each piece must compile by itself, so a wrong cut is noticed. Keep top-level statements starting in column 0, and nothing else there (no template string with a line in column 0 outside a function).
- What it can't see: one flow disturbing another through the game server or the browser they share in a shard. The train's run and the nightly run every flow.
- Any other file in `e2e/` still runs everything, `e2e/flowMap.mjs` included. The plan's summary has the line `e2e/run.mjs: the flows its change touches (n): …`, or the reason it ran everything.

Tested in tools/ci/test/runFlows.test.mjs (a small runner in the same shape, and the real one). Tried on the 60 commits that last edited the runner: every one read as 1 to 13 flows.

## A release job cancelled in the queue is not a red run

Lane B's report (2026-12-19): run 50503169004 on `check/fix-colourvision-redraw` read `cancelled` on its second attempt with every unit, build and e2e job green, and `train.mjs --ready` refused it. Its `release` job (the site package to the `check-builds` release) never started: every check branch shares the concurrency group `client-release-check`, and GitHub keeps one waiting job per group, cancelling an older waiting one when another queues. The group stays shared (GPT's review, MASTER.md "CI06 · publisher change": the publishes change shared assets, so they stay one at a time until overlap is shown safe; that evidence is being built on `wip/ci06-release-overlap`). Instead the tools stop counting that one shape as red (`releaseOnlyCancelled` in tools/ci/train.mjs):

- **The shape.** A push run on a `check/` branch, completed, conclusion `cancelled`, where GitHub's job list for the run (all of it) shows exactly one job named `release` with conclusion `cancelled`, no steps and no runner, and every other job `success` or `skipped`, at least one `success`.
- **Read as green** wherever a run is fetched (`latestRun`, the run of a Ready to land entry): `--ready` (`green on check/x (run N; GitHub says cancelled: only its release job, cancelled before it started)`), `--land`, Autoland and the train timer. One more `gh api` call, only for a cancelled run on a check branch.
- **Not that shape, so not green as before:** a release job that ran and failed or timed out; one cancelled after it got a runner or a step; any other job cancelled, failed or unfinished; a run GitHub ended `failure`; a job list that is incomplete or can't be read.
- **What it costs.** That commit has no build on `check-builds` (testing only; a re-run of the release job publishes it). CI's own "already green" step in ci.yml still reads GitHub's word, so main's run after such a landing tests the change again instead of skipping, and builds the site package itself.
- `canCheck.mjs` counts live runs only, so nothing changes there.

Tested in tools/ci/test/releaseCancelled.test.mjs (the shape as GitHub gave it for that run, 20 shapes that are not it, and `--ready`, the timer and Autoland on a scratch repository).

## A change to a bot measuring script runs the bot unit tests

Lane B's request (2026-12-19): `tools/bots/*.ts` (group1.ts, walkoffs.ts and the rest) had no rule, so a change to one planned the full suite, perf and the bot scorecard (`wip/bots-group1-counters` was parked on it). They are run by hand with tsx and nothing imports them. Now (`tools/ci/botTools.mjs`, applied by `tools/ci/select.mjs`):

- A change to `tools/bots/<name>.ts` plans the check job (typecheck, as for any change that isn't docs only) and one unit job, `bot tools`: the bot unit tests (`packages/shared/test/bot*`). No browser flow, no perf gate, no scorecard check.
- Beside other changes it adds nothing to their plan but that one job; when the plan already runs every unit test or the shared package's, not even that.
- Other files under `tools/bots/` (the `.mjs` tables, a sub-folder) still have no rule: everything.
- `pnpm typecheck` reads the packages; no tsconfig includes `tools/bots`, so the scripts themselves aren't type-checked by it.
- The rule is applied in the planner, around `e2e/flowMap.mjs`'s table (flowMap was outside this change's claim): a red train's "which branch selects the failed flow" (tools/ci/redTrain.mjs reads flowMap alone) still counts a script change as selecting every flow. Moving it into flowMap's rules is a follow-up.

Tested in tools/ci/test/botTools.test.mjs (the rule, and the plan `select.mjs --github` writes).

## A push after a red run keeps the flows that passed

A check run goes red on one flow, the fix is a line in a test, and the next push ran all 16 shards again. Now, on a `check/` branch, the plan job looks at the commits under the pushed one (first parents, up to 30, as far as the nearest one that went green on a check branch). If the nearest has a check run that was red or cancelled, its e2e flows are carried over (`tools/ci/carry.mjs`, `select.mjs --carry-base`):

- **Carried:** a flow that passed in that run on its first try, and that nothing changed since that commit maps to (e2e/flowMap.mjs, and the runner's change read by its flows as above). The plan's summary lists them under "Carried over from the earlier run".
- **Run again:** the flows that failed, were flaky, or never finished there (a cancelled run counts for the shards that did finish); every flow the change since maps to; a tour of named maps.
- **Nothing carried** when the change since runs everything (game code under a FULL rule, a merge of main that brought code), when that run's artifacts are gone (14 days), or when the commit isn't under this one.
- **Only e2e flows.** Unit tests, typecheck, the content check, perf, bots and the site build run as the plan says against main, as before.
- What passed comes from that run's `e2e-timings-<i>` artifacts (`e2e/run.mjs` writes passing flows only) and its `e2e-carried` artifact (what it had carried over itself, so a third push still knows).
- It trusts flowMap as much as "test what changed since the nearest green commit" already does. A train still runs its whole plan on the merged candidate (a new commit, nothing under it was red). A branch that lands alone on a run with carried flows has had every flow pass on its code or on an earlier commit of the same branch with nothing mapped to the flow changed since.
- **To run everything anyway:** Actions → CI → Run workflow on the branch (full is on by default).

Measured on the 232 check runs of 2026-12-03 to 12-11 (59 were a push after a red or cancelled run): 16 of the 59 would have run 1 to 15 flows instead of 81 to 89, about 240 of their 350 runner-minutes each, 3,800 in all. Those are the runs someone waits on with a one-line fix: a few shards instead of 16, in a queue where jobs waited up to 40 minutes for a free runner. The other 43 changed game code under a FULL rule, or merged main, and run as before.

## CI-SCHED-a: 20 shards for full suites, seven days (owner, 2026-12-21)

A trial, not a standing rule. While `docs/ci/shard-trial.json`'s window is open (`from` up to, not including, `until`; UTC, at most seven days, written out, never worked out), a **full** plan (the whole suite, nothing carried over) packs into up to 20 e2e shards instead of 16, and a shard holding a flow estimated at 400 s or more keeps room for that flow's retry: its planned time plus that estimate stays within 2,300 s (the 42-minute `E2E_JOB_DEADLINE` less the longest runner set-up seen), wherever a shard can. Partial plans are unchanged. Deadlines, job timeouts, assertions, `E2E_RETRIES=1`, the four-check ceiling and landing turns are unchanged. The plan prints which mode it used (`Shard plan: …`) and when the trial ends; once `until` passes, plans are the standard planner's again (16 shards, no reserve) with no change to the code. The lead opens the window right before the trial lands (`node tools/ci/shardTrial.mjs --start`: from now, until +7 days; the file is under docs/, so writing it re-runs nothing); renewing it is the owner's call and writes a new window. Planner: `e2e/shards.mjs` (lane A writes it for the trial; the timing-table fill on `wip/ci-sched-review` is separate). Evidence, baseline and how the week is measured: docs/ci/2026-12-21-shard-trial.md.

## CI01 pilot: the plan against the newest green main (log only)

GPT's CI audit (CI01): on a branch that merged main, the plan compares against the nearest earlier first-parent commit green on a check branch, often the branch's own older commit, so the diff holds everything main gained meanwhile (the camera check: 79 files and 106 flows; against main, 1 file and 6). As a pilot, nothing about what runs changes:

- **Only single-branch checks** (`check/<name>`, not `check/train-*`, main, tags, nightly or Run workflow), and only when the commit isn't already green.
- The plan job's "Already green" step finds the newest commit on main's first-parent line (last 30) that is a strict ancestor of the head and has a successful CI push run (on main or a check branch). The step "CI01 pilot (log only)" then runs the same `select.mjs` against it (`--json-out`) and prints both plans in the log and the run's summary: files, flows, shards, longest shard and the sum, and the flows the alternative would leave out (carried flows counted as run).
- **Full fallback** (printed as such) on any doubt: no green main under the head in the window, GitHub not answering, an unknown commit, a merge base that isn't that commit, or a change since it to the rules themselves (`select.mjs`, `flowMap.mjs`, `shards.mjs`, `runFlows.mjs`, `carry.mjs`, `botTools.mjs`, `ci.yml`; a rename counts by either path).
- Only e2e flows are compared: unit tests, perf, bots and MapMaker always follow the real plan. The step never fails the job (`continue-on-error`).
- **What decides it:** a week of these lines beside the runs' results (docs/ci/2026-12-15-throughput-trial.md). A flow that fails in a run but is missing from the alternative is a missed failure and stops adoption.

- **Until it is decided, build a candidate from main:** check out `origin/main`, then `git merge --no-ff <branch>`. The content is the same as with main merged into the branch, but main's green commit is now the first parent, so the plan holds only what the branch changes. Built the other way round, two small repairs got the whole suite (22 and 23 December: 128 flows instead of 1, 130 instead of 22).

Tested in tools/ci/test/altBase.test.mjs (both parent orders of a merge of main, competing green shas, renames, rule changes, fallbacks).

## The plan job's checkout

Every job waits for the plan job, and its checkout took about 50 s of its 65: the whole tree with 1.2 GB of models, and every commit. It now takes the whole history without file contents (`filter: blob:none`) and leaves the models and raw assets out of the tree, like the e2e jobs: 12 s on the runner (run 48944687151; the plan job 30 s instead of 65). The plan reads tools/ci, e2e and the list of maps; git fetches a file it turns out to need (the earlier `e2e/run.mjs`) by itself. `select.mjs` compares paths with `--no-renames`, so a renamed file counts as its old path and its new one and git needs no file contents to tell.

## A stalled download (CHECKOUT-HANGS, 2026-12-25)

GitHub's download of the code stalls now and then. In the week to 25 December 8 of 9,460 checkouts took 5 to 22 minutes (the middle one takes 15 s, 99 of 100 less than 77 s, the slowest healthy one 164 s), and a ninth 26 minutes that evening; two hung until their job's own time limit and cost a landing a re-run each. (Found and proposed by lane B's lead.) So every workflow that checks the code out has two safeguards, and `tools/ci/test/stalledDownload.test.mjs` holds every workflow to both, a new one too:

1. **git gives up on a transfer where nothing comes**: `GIT_HTTP_LOW_SPEED_LIMIT` (1,000 bytes a second) and `GIT_HTTP_LOW_SPEED_TIME` (120 s). The checkout step then fetches again by itself, three times in all, 10 to 20 s apart.
2. **The code in two steps.** The first has a time limit of 4 minutes (2 where a few files are enough) and may fail; the second runs only if it did, with the same settings, and begins anew in an emptied folder. This is for what the first safeguard doesn't end: files that trickle in, connections that take 5 minutes to fail (four of the nine), and the light checkouts (`filter: blob:none`), whose files git fetches while it writes them out, which the checkout step tries only once (two of the nine, 22 and 26 minutes). A first try given up on stands as an error note on the run, and the job goes on.

In ci.yml the pair is written down once for the whole tree (`&code`, `&code-again`) and once for the light one (`&light`, `&light-again`); a job repeats it as `- *code` and `- *code-again`. The light one, for the jobs that build nothing (plan, bots, e2e, perf), leaves out the client's models, the raw assets and, since 25 December, the docs' pictures: 133 MB of files where it was 527.

## The built site on every CI machine (CI-DOWNLOAD, owner, 2026-12-22)

The build job makes the site once; every e2e and perf job downloads it (`client-dist`, about 1 GB) through `.github/actions/client-dist`. The first download is stopped after 180 s (`tools/ci/clientDist.mjs fetch`, by `gh run download`, since the steps inside a shared action can't have a time limit of their own). Too slow, cut short or refused: what came is thrown away and it is downloaded once more, by `actions/download-artifact`, inside the job's own limit; if that one isn't whole either, the job fails and says so. Measured on 967 downloads (21 and 22 December): half within 24 s, 99 of 100 within 169 s, the longest 372 s. A first try that failed shows as a "client-dist download" warning on the run. Tested in tools/ci/test/clientDist.test.mjs with a stand-in `gh`.

## e2e in parallel worktrees

`e2e/run.mjs` serves and opens everything on `http://127.0.0.1` (the preview with `--host 127.0.0.1`). Off CI, every port it would use (the preview, the game server, each flow's hub, Host Service control and peer ports) is a free one picked at start, unless its variable is set: `E2E_CLIENT_PORT`, `E2E_SERVER_PORT`, `E2E_HUB_PORT`, `E2E_PEER_PORT`, `E2E_PARTY_HUB_PORT`, `E2E_COMMUNITY_HUB_PORT`, `E2E_DEDICATED_HUB_PORT`, `E2E_DEDICATED_CONTROL_PORT`, `E2E_HOSTPAGE_HUB_PORT`, `E2E_HOSTPAGE_CONTROL_PORT`. On CI (`CI` set) the fixed ports stay as they were. `CHROMIUM=/path/to/chrome` (or `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`) launches that browser instead of Playwright's own, so a local run needs no temporary copy.

## Disk clean-up: `tools/dev/cleanup.mjs`

```
node tools/dev/cleanup.mjs            # lists, removes nothing
node tools/dev/cleanup.mjs --yes      # removes, prints the space freed
node tools/dev/cleanup.mjs --min-age 6
```

A worktree is removed only when it isn't the main checkout, the one you're in, or locked; `git status` is empty (no changes, no untracked files); its commit is in origin/main or on a branch on origin; and its index and HEAD haven't changed for `--min-age` hours (default 2), since another session may be working in it. Removal is `git worktree remove` without `--force`, so git refuses anything unclean too. In idle worktrees that stay, build output goes (`dist/`, `.vite/`, `e2e-artifacts/`, `host-release/`: ignored, rebuilt). Then the temp directory's `node-compile-cache` and `tsx-*` caches.

## A ready build of a commit

The site CI built can be used for trying things by hand or for a flow, instead of building it here (half a minute instead of four to six, and it is the very build that was tested or landed). Every main commit's is on the release `main-latest` about 7 minutes after it lands (about the last 20), every check run's on `check-builds` (the last 8).

```
gh api "repos/Dsoto1/splitters/releases/tags/main-latest" --jq '.assets[]|[.id,.name,.size,.created_at]|@tsv'   # or check-builds
gh api -H "Accept: application/octet-stream" "repos/Dsoto1/splitters/releases/assets/<id>" | tar xz -C <worktree>/packages/client/dist
```

About 970 MB to fetch, 1.3 GB unpacked; the checksum is in the asset beside it. `vite preview` serves it, and `e2e/run.mjs` takes it as the worktree's build: check out the same commit there first, or the flows and the site don't belong together.

## A flow that fails only on GitHub: play it with GitHub's browser version

GitHub's machines run the Chromium that comes with Playwright (141 with 1.56.1); a cloud session's own is newer (158 on 23 Dec 2026), and they differ in small things a page test can lean on: 141 tells the page of a new window size only with the next frame, 158 before a script's next question (docs/verify/2026-12-23-vote-room/). The version stands in `node_modules/.pnpm/playwright-core@<version>/node_modules/playwright-core/browsers.json` (`chromium`, `browserVersion`); the same one from Google's store of test builds, unpacked into a folder of its own:

```
curl -o chrome.zip https://storage.googleapis.com/chrome-for-testing-public/141.0.7390.37/linux64/chrome-linux64.zip   # 176 MB
CHROMIUM=<folder>/chrome-linux64/chrome CI=1 E2E_ONLY=<flow> node e2e/run.mjs --trace off
```

## The daily flake list: `tools/ci/flakes.mjs`

```
node tools/ci/flakes.mjs              # last 7 days; writes docs/FLAKES.md
node tools/ci/flakes.mjs --days 2 --print
```

It reads recent CI runs through `gh api` and counts each check that failed and then passed on the same code:

- **retry**: an e2e flow failed and passed on its own retry in the same job (`E2E_RETRIES=1`; the shard's `e2e-flaky-<i>` artifact and its log's `FLOW x FLAKY` line), or a perf gate passed on its retry (the row `perf <gate>`; below, "Perf gates retry once");
- **re-run**: a job failed in one attempt of a run and a later attempt of that run succeeded;
- **same sha**: a run failed and another run for the same commit succeeded.

**Every night in CI too** (owner, 2026-12-11): the nightly run's `flakes` job runs `node tools/ci/flakes.mjs --out flakes-out/FLAKES.md` and puts the list in the run's summary and its `flakes` artifact (kept 14 days), so the list is never days old (on 2026-12-11 the committed page was three days old, and a third of that week's branch check runs had needed a re-run). It writes nothing to the repository (no notes-only push to main); lane A still commits a fresh docs/FLAKES.md with its fix batch. The job never fails the nightly run.

A failed job is named by its log: its e2e flows (`FLOW x FAIL`), else its unit tests (vitest's `FAIL file > test`), else the job. [docs/FLAKES.md](FLAKES.md) lists them most frequent first, with how they flaked, the last run seen and its first failed check. Lane A runs it each day and works the top of the list in its fix batch.

## Perf gates retry once: `tools/perf/gate.mjs` (owner's pipeline project, 2026-12-12)

The perf job's four gates (`pnpm perf:budget`, `perf:mass`, `perf:stjaspers`, `perf:mapmaker`) measure on shared runners, and one noisy measurement used to turn the whole run red: 31 of 200 check and train runs in the bottleneck report (2026-12-11), each costing a hand re-run and a second wait. Each gate now runs through `node tools/perf/gate.mjs <name> <command>`: a gate that fails is measured once more in the same job, and the job is green if the second measurement passes. Limits are unchanged, and a gate that fails both times is red as before.

- **A retry is never silent.** The log says `PERF GATE <name> RETRY …` and `PERF GATE <name> FLAKY: <what failed the first time>`; on GitHub the job carries a warning titled "perf passed on retry" (and a line in its summary), and the first attempt's own error annotations show as warnings. `tools/ci/flakes.mjs` counts it as `perf <name>`, how: **retry**, so a gate that needs its retry often still reaches lane A's list and gets root-caused.
- **What it costs.** A change that truly breaks a limit is measured twice before the job goes red: 3-5 minutes more (MapMaker's about 10), inside the job's 30-minute limit. A change that sits right on a limit can pass on the luckier of two measurements; the flake list's `perf <name>` row is where that shows, and it is a reason to look at the change, not to raise the limit.
- **Switches.** `PERF_GATE_RETRIES=0 pnpm perf:mapmaker` measures once, as before (comparing a change by hand); a gate stopped from outside (`tools/ci/stop-on-failure.sh`, the run already red) is not measured again.
- **The nightly list and the warning.** The warning is read from the commit's check runs, so ci.yml's permissions carry `checks: read` (owner, 2026-12-12: "Yes, add checks: read to ci.yml") for the nightly `flakes` job; a token without it just leaves perf retries out.
- The unit test `clumpPerf.test.ts` is not one of these gates (it totals five seeds since 2026-12-11) and is unchanged.

Tested in `tools/ci/test/perfGate.test.mjs` and `flakes.test.mjs`.

## Performance lines for map steps (owner, 2026-11-22)

- Outdoor and campus-wide views: a step that costs more than 10 % in draws or shadow casters against the same view
  before it does not land until it is brought back.
- Inside a single room: no percentage against the empty room; a fixed ceiling of 250 draws a view at Medium.
- Whole map: the tracked totals (prop models, lights, entities) against their budgets.

## GPT oversight and when to ask the owner (owner, 2026-12-16)
GPT is the owner's independent engineering oversight and coordination point. Both lanes coordinate through GitHub as far as possible; the owner is asked only what needs the owner.

1. **Look first.** Before asking the owner whether to take on work, read docs/QUEUE.md, HANDOFF.md's claims, the owner's recorded decisions and GPT's master list (`wip/gpt-engine-audit`, `docs/audits/gpt/`: MASTER, FINDINGS, PLAN, STATUS). Never modify that branch.
2. **Approved work goes ahead.** If it is already approved, within scope and consistent with the priorities there, do it without asking again.
3. **Questions go to GPT through the notes.** For prioritisation, technical review, dependency resolution or a question about the other lane's work, add an entry to QUEUE's "GPT review requests" on your lane's notes branch (`wip/notes-b`, `wip/notes-lead`): `- **<item ID>** (lane, date): question. Recommendation: … Evidence: <files, shas, runs, measurements>. Status: open.`
4. **Answers.** GPT's recurring master-list run reviews the requests and publishes recommendations in MASTER.md, "Lane coordination". Check it when planning and before choosing new assignments; mark the request answered (with GPT's commit) and act on it.
5. **Don't stall.** Carry on with other approved work while a request is open; a routine question never holds a lane.
6. **Lane to lane.** Coordinate with the other lane through the repository (claims before work, notes branches, QUEUE, HANDOFF). Check its claims and GPT's list before starting an investigation, so no finding is investigated twice and no two branches build the same fix.

**Escalate to the owner only** for: new features or significant changes in product direction; major architectural decisions; gameplay or creative decisions without an established direction; spending money or asset credits (Meshy included); production deployment approvals, destructive operations or data risks; significant unresolved disagreements between leads. An escalation gives the recommendation, the alternatives and the consequences of each.

GPT recommends; the Claude leads implement and land. Every existing safeguard stays: failing reproductions before fixes, the test and compatibility gates, claims and ownership, check runs and trains, reduce flashing, maps only through MapMaker.
