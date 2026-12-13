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
   never stops on a conflict.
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

**What it never does.** It doesn't touch main, tag or release. The branch lands like any other: on QUEUE's Ready to land list for the next train once its run is green, or alone (`train.mjs --lock --branch check/release-X.Y.Z --holder X`). When main reaches it, CI releases `vX.Y.Z` as for a version cut by hand (tools/ci/client-release.sh). The lead still looks at the menu picture before it lands (CLAUDE.md, "Pictures").

**When it does nothing** (the run's summary says which):
- main's newest commit has no green CI run (the run fails, so it is seen: run it again once main is green);
- Unreleased is empty;
- docs/QUEUE.md has a line starting `Release: hold` (the owner's switch to skip a week; take the line out to release again);
- `check/release-X.Y.Z` is already there, waiting to land.

**Token.** It pushes the two branches with the `AUTOLAND_TOKEN` secret (below, "Tokens and settings"): a push with `GITHUB_TOKEN` would start no CI run on the check branch. Without the secret it stops before pushing and says so.

A long section is fine for the release page: client-release.sh keeps the first 110,000 characters and links the full list.

Tested in tools/ci/test/cutVersion.test.mjs (the next number, the section, the hold line, a cut of the real files).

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
