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

**When it doesn't land,** main is left alone and the reason goes into the lock as a child commit with the same held line plus `Not landed by CI: <reason>`. It is written once per reason, and `--lock-status` shows it. The reasons: the run is red; main moved with code (the paths are named: run the train again); a docs conflict outside the notes; the branch is gone; the push failed; autoland isn't set up. The lock stays the holder's, who fixes, re-runs or drops branches as for any red train (a passing re-run lands it). Waiting cases change nothing: no run yet, the run still going, or a newer push whose run hasn't finished.

**Tokens and settings.** The lock is written with the run's own `GITHUB_TOKEN` (`contents: write`). Its pushes start no workflows, so nothing loops. main is pushed with the repository secret **`AUTOLAND_TOKEN`**: a fine-grained personal access token (or GitHub App token) for this repository with **Contents: read and write** and **Workflows: read and write** (a train that changes `.github/workflows/` can't be pushed without it). A push with `GITHUB_TOKEN` would start neither CI on main (so no main-latest or vX.Y.Z release) nor Prune branches. Without the secret, Autoland never pushes main: it writes "autoland isn't set up" into the lock and the holder lands it with `--land`. main has no branch protection or rulesets today. If some are added, the token's owner must be allowed to push to main directly. The workflow runs from main's copy (workflow_run always does), so it starts working once it has landed.

Tested in tools/ci/test/autoland.test.mjs (the decision for every case; QUEUE's move; whole landings against scratch repositories: unmoved main, docs-only main with notes merged, red, code on main, an opt-out, a docs conflict) and tools/ci/test/landingLock.test.mjs (the opt-out and note lines).

## Notes ride the next landing (owner, 2026-12-02)

"Wouldn't it be smarter to collect the notes and make one big batch update?" On 2026-12-02, 14 of main's 28 commits were notes only: landing bookkeeping and standalone notes (blueprint notes, decisions, a Ready to land line). They cost no CI (docs run nothing), but each one moved main: a hand `--land` refuses once main moved, every branch merges main again, and each push starts the Prune branches workflow. So:

- **No notes-only pushes to `main`.** Notes (QUEUE, HANDOFF, docs, the owner's decisions, Ready to land lines) go on a pushed notes branch: `wip/notes-<lane>` (e.g. `wip/notes-lead`), or the wip branch of the work they're about. Pushed, so a restart loses nothing.
- **They reach main inside the next train.** Add the notes branch to the train's list (last); a train merges notes-only conflicts by itself (below). Trains run several times a day, so notes reach main within hours.
- **Landing records come with the landing.** Autoland moves Ready to land entries to Done in its own commit; a hand landing writes its Done line in the landing commit, not a separate push.
- **Exception:** an urgent claim or decision the other lane must see at once may go to main alone (say why in the commit).
- Not a count of items (the owner's first idea was 10): the other lane reads claims and decisions on main, and hours late is fine where a day late isn't.

## Trains resolve notes-only conflicts

When a branch's merge into the train's candidate conflicts only in HANDOFF.md and docs/QUEUE.md, the train resolves it (tools/ci/docMerge.mjs): for each conflicting hunk it keeps the candidate's side and adds the lines the branch added there, unless the candidate already has them. That holds when the branch only added lines in that hunk. If the branch changed or removed a line there, it isn't a simple union: the train stops as before, naming the branch and the files, and says the notes need a hand merge. Tested in tools/ci/test/docMerge.test.mjs and the scratch-repository train test.

The e2e lists too (owner, 2026-11-30): nearly every feature branch adds an e2e flow, so trains kept stopping in e2e/flowMap.mjs, e2e/run.mjs and e2e/timings.json. When every conflicted file is one of the notes or these three, the train resolves them as well (tools/ci/e2eMerge.mjs):
- **e2e/timings.json:** the candidate's table (CI's timings job refreshes it after the landing), plus the branch's times for flows the candidate has none for. A flow with no time at all is still scheduled, at e2e/shards.mjs's `UNKNOWN_FLOW_S`.
- **e2e/flowMap.mjs and e2e/run.mjs:** only where both sides only added. A hunk with no base lines (both added lines in the same place, such as two new flow functions) becomes the candidate's lines, then the branch's. A line both sides changed (FLOWS, a path rule's flow list, run.mjs's one-line `flows` table) is merged item by item: cut before each `,` `]` `}` `)`, each side's insertions kept (the candidate's first), as long as neither changed or removed an item. A hunk that edits or deletes an existing line stops the train, naming the files.
- **Then the result is checked:** `node --check` on both files, flowMap.mjs imports, no flow twice in FLOWS or in run.mjs's `flows` table, and every flow the table names is in FLOWS. If that fails, the train stops and says why.

The train's output names every file it resolved. A conflict in any other file (style.css, say) stops it as always. Tested in tools/ci/test/e2eMerge.test.mjs and the scratch-repository train test.

## A change to the e2e runner runs the flows it touches

`e2e/run.mjs` is one file of about 250 functions and nearly every branch edits it (a new flow, a fixed wait). Any change to it used to run every flow. Now the plan compares the file before and after (`tools/ci/runFlows.mjs`; `tools/ci/select.mjs` calls it, so `pnpm ci:plan` and `pnpm e2e:changed` show and run the same):

- It cuts the file into its top-level statements and follows who uses what by name. A flow is touched when its entry in the `flows` table changed, or anything that entry reaches did: its function, a helper, a constant, an import. A comment above a function counts as the function.
- A helper most flows use (`check`, `startMatch`) still runs most flows. A new flow runs that flow. The six flicker flows share their table of moments, so a new moment runs all six.
- It runs everything when it can't be sure: the runner's own code changed outside the `flows` table (the loop, the retries, the report), a changed helper is one the runner itself uses, the table doesn't match flowMap's `FLOWS`, the table isn't one line, or a statement doesn't stand by itself. Names are matched as words, comments and strings included, so a use can be seen where there is none (more flows run), never missed.
- There is no parser (the plan job installs nothing): each piece must compile by itself, so a wrong cut is noticed. Keep top-level statements starting in column 0, and nothing else there (no template string with a line in column 0 outside a function).
- What it can't see: one flow disturbing another through the game server or the browser they share in a shard. The train's run and the nightly run every flow.
- Any other file in `e2e/` still runs everything, `e2e/flowMap.mjs` included. The plan's summary has the line `e2e/run.mjs: the flows its change touches (n): …`, or the reason it ran everything.

Tested in tools/ci/test/runFlows.test.mjs (a small runner in the same shape, and the real one). Tried on the 60 commits that last edited the runner: every one read as 1 to 13 flows.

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

## The plan job's checkout

Every job waits for the plan job, and its checkout took about 50 s of its 65: the whole tree with 1.2 GB of models, and every commit. It now takes the whole history without file contents (`filter: blob:none`) and leaves the models and raw assets out of the tree, like the e2e jobs: about 6 s for the same clone and checkout from a cloud machine (not yet timed on a runner). The plan reads tools/ci, e2e and the list of maps; git fetches a file it turns out to need (the earlier `e2e/run.mjs`) by itself. `select.mjs` compares paths with `--no-renames`, so a renamed file counts as its old path and its new one and git needs no file contents to tell.

## e2e in parallel worktrees

`e2e/run.mjs` serves and opens everything on `http://127.0.0.1` (the preview with `--host 127.0.0.1`). Off CI, every port it would use (the preview, the game server, each flow's hub, Host Service control and peer ports) is a free one picked at start, unless its variable is set: `E2E_CLIENT_PORT`, `E2E_SERVER_PORT`, `E2E_HUB_PORT`, `E2E_PEER_PORT`, `E2E_PARTY_HUB_PORT`, `E2E_COMMUNITY_HUB_PORT`, `E2E_DEDICATED_HUB_PORT`, `E2E_DEDICATED_CONTROL_PORT`, `E2E_HOSTPAGE_HUB_PORT`, `E2E_HOSTPAGE_CONTROL_PORT`. On CI (`CI` set) the fixed ports stay as they were. `CHROMIUM=/path/to/chrome` (or `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`) launches that browser instead of Playwright's own, so a local run needs no temporary copy.

## Disk clean-up: `tools/dev/cleanup.mjs`

```
node tools/dev/cleanup.mjs            # lists, removes nothing
node tools/dev/cleanup.mjs --yes      # removes, prints the space freed
node tools/dev/cleanup.mjs --min-age 6
```

A worktree is removed only when it isn't the main checkout, the one you're in, or locked; `git status` is empty (no changes, no untracked files); its commit is in origin/main or on a branch on origin; and its index and HEAD haven't changed for `--min-age` hours (default 2), since another session may be working in it. Removal is `git worktree remove` without `--force`, so git refuses anything unclean too. In idle worktrees that stay, build output goes (`dist/`, `.vite/`, `e2e-artifacts/`, `host-release/`: ignored, rebuilt). Then the temp directory's `node-compile-cache` and `tsx-*` caches.

## The daily flake list: `tools/ci/flakes.mjs`

```
node tools/ci/flakes.mjs              # last 7 days; writes docs/FLAKES.md
node tools/ci/flakes.mjs --days 2 --print
```

It reads recent CI runs through `gh api` and counts each check that failed and then passed on the same code:

- **retry**: an e2e flow failed and passed on its own retry in the same job (`E2E_RETRIES=1`; the shard's `e2e-flaky-<i>` artifact and its log's `FLOW x FLAKY` line);
- **re-run**: a job failed in one attempt of a run and a later attempt of that run succeeded;
- **same sha**: a run failed and another run for the same commit succeeded.

A failed job is named by its log: its e2e flows (`FLOW x FAIL`), else its unit tests (vitest's `FAIL file > test`), else the job. [docs/FLAKES.md](FLAKES.md) lists them most frequent first, with how they flaked, the last run seen and its first failed check. Lane A runs it each day and works the top of the list in its fix batch.

## Performance lines for map steps (owner, 2026-11-22)

- Outdoor and campus-wide views: a step that costs more than 10 % in draws or shadow casters against the same view
  before it does not land until it is brought back.
- Inside a single room: no percentage against the empty room; a fixed ceiling of 250 draws a view at Medium.
- Whole map: the tracked totals (prop models, lights, entities) against their budgets.
