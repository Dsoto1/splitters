#!/usr/bin/env node
// Batch landing: merge several green branches onto origin/main as one candidate, test it on a check branch,
// then fast-forward main to it once that run is green.
//
//   node tools/ci/train.mjs wip/a wip/b check/c    candidate from origin/main, each branch merged in that order,
//                                                  pushed to check/train-<UTC timestamp> (CI runs there)
//   node tools/ci/train.mjs --no-push wip/a ...    the same, without pushing (prints the candidate's sha)
//   node tools/ci/train.mjs --ready                which of QUEUE's "Ready to land" entries (on origin/main) GitHub
//                                                  confirms: the entry's run is completed+success for its sha and
//                                                  is its check branch's latest, the branch still at that sha
//                                                  (docs-only commits since are fine), not on main yet
//   node tools/ci/train.mjs --ready --run --holder X   the same, then a train of the landable ones, in list order
//   node tools/ci/train.mjs --land <sha> [--branch check/train-…]
//                                                  fast-forward main to <sha>, only if the latest CI run on its
//                                                  check/train-* branch is for <sha>, completed and successful,
//                                                  and origin/main is an ancestor of <sha>
//
// The landing lock (tools/ci/landingLock.mjs: the branch `landing-lock`): a train takes it as it starts and keeps it
// while its check runs; --land frees it once main is fast-forwarded; a train that stops before pushing (a conflict, a
// refusal) frees it. Every train and landing names its holder: --holder "<session>" or LANDING_LOCK_HOLDER.
//   node tools/ci/train.mjs --lock-status          who holds it, which train, for how long
//   node tools/ci/train.mjs --lock --holder X      take it for a landing by hand (merge, check, push main yourself)
//   node tools/ci/train.mjs --unlock --holder X    free it (only X's own)
//   node tools/ci/train.mjs --force-unlock --holder X   free anyone's lock held for 3 h or more (a warning is printed)
//
// Green trains land themselves (owner, 2026-12-01): the lock's train names the check branch CI's Autoland workflow
// (.github/workflows/autoland.yml, tools/ci/autoland.mjs) lands when its run goes green, as --land would, merging
// main's docs if only docs reached main meanwhile. A train opts in by taking the lock (every train with --holder);
// --no-autoland (on a train, or --lock --branch <check branch>) opts out. A single check branch opts in with
// --lock --branch check/<name> --holder X.
//
// A merge that conflicts only in HANDOFF.md and docs/QUEUE.md is resolved by itself (tools/ci/docMerge.mjs: the
// candidate's notes plus the lines the branch added, where that is a simple union). So is one in e2e/timings.json
// (the candidate's table) and in e2e/flowMap.mjs and e2e/run.mjs where both sides only added (tools/ci/e2eMerge.mjs:
// the union, then checked: both parse, flowMap loads, no flow twice). Anything else stops the train and names the
// branch and files; the output names every file the train resolved.
//
// Holds (docs/ci/holds.json, tools/ci/holds.mjs): a held branch or sha, and its dependents, never enter a train. --ready
// shows them NOT YET with the hold's reason; a train by hand refuses them (the timer leaves them out); and a branch
// whose merge would bring a held commit in is refused too (left out, for the timer). A holds file that doesn't read
// stops every train.
// The hub rule (tools/ci/hubRule.mjs): a branch whose change against main touches packages/server/ or infra/ enters a
// train only with the owner's go recorded for it ("hubGo" in docs/ci/holds.json, written when its "deploys hub" hold is
// taken off: branch, sha, the window from/until, the backup, the owner's words). With neither a hold nor a go in force
// that covers it, a train by hand refuses it, the timer leaves it out and --ready shows it NOT YET. It is asked again
// at landing, with the clock of that moment: --land refuses (main is not moved, the lock stays yours) when a go has
// run out, was revoked or a hold arrived since the train was built; --lock refuses a single check branch, or the
// checkout a hand landing starts from, the same way; --unlock names any hub change main gained under a hand lock.
//   node tools/ci/train.mjs --after-red --holder X [--apply]
//                                                  your red train, by the same policy as the timer's
//                                                  (tools/ci/redTrain.mjs): a re-run of the failed jobs once, then the
//                                                  one implicated branch dropped and the rest trained again, or the
//                                                  leads review it. Without --apply it only says which.
//
// It never force-pushes, never changes your checkout (the merges happen in a temporary worktree) and pushes
// only to check/train-* (new branches), main (a fast-forward) and landing-lock (a child commit). Tested in
// tools/ci/test/train.test.mjs, tools/ci/test/e2eMerge.test.mjs and tools/ci/test/landingLock.test.mjs.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOC_FILES, resolveDocConflict } from './docMerge.mjs';
import { E2E_CODE_FILES, E2E_FILES, checkE2e, resolveE2eConflict } from './e2eMerge.mjs';
import { isDocPath } from '../../e2e/flowMap.mjs';
import { checkVerdict, liveRuns, slugAt } from './canCheck.mjs';
import { applyHolds, carriedHold, describeHold, heldCommits, holdOn, readHolds } from './holds.mjs';
import { fetchForHubRule, hubCheck, hubLanding, hubOnMainSince, readHubGos } from './hubRule.mjs';
import { LockError, describeLock, freeLock, readLock, takeLock } from './landingLock.mjs';
import { DROPPED_PREFIX, droppedKeys, redTrainStep, runFailures, trainBranches, trainNotes } from './redTrain.mjs';

// TRAIN_ROOT: another clone (the tests' scratch repositories).
const ROOT = process.env.TRAIN_ROOT || fileURLToPath(new URL('../../', import.meta.url));

/**
 * A branch the train may merge: wip/… or check/…, or claude/… (the owner's project sessions work on those; one sat on
 * Ready to land unread, 2026-12-12). An "origin/" prefix is fine. Null when not allowed.
 */
export function trainBranch(name) {
  const b = String(name).replace(/^origin\//, '');
  return /^(wip|check|claude)\/[A-Za-z0-9._\/-]+$/.test(b) && !b.includes('..') ? b : null;
}

/** check/train-YYYYMMDD-HHMMSS (UTC). */
export function trainBranchName(date = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `check/train-${date.getUTCFullYear()}${p(date.getUTCMonth() + 1)}${p(date.getUTCDate())}-${p(date.getUTCHours())}${p(date.getUTCMinutes())}${p(date.getUTCSeconds())}`;
}

/**
 * May main be fast-forwarded to `sha`? `run`: the latest CI run on the check branch (GitHub's workflow run
 * object, or null), `isAncestor`: whether origin/main is an ancestor of `sha`. Returns null (yes) or the reason.
 */
export function landRefusal({ sha, branch, run, isAncestor }) {
  if (!/^check\/train-/.test(branch ?? '')) return `${branch}: only check/train-* branches land`;
  const r = runRefusal({ sha, branch, run });
  if (r) return r;
  if (!isAncestor) return `origin/main is not an ancestor of ${sha.slice(0, 7)} (main moved: run the train again)`;
  return null;
}

/**
 * Is `run` (the latest CI push run on `branch`) a green run for `sha`? Null (yes) or the reason. Shared by --land and
 * CI's Autoland (tools/ci/autoland.mjs).
 */
export function runRefusal({ sha, branch, run }) {
  if (!run) return `no CI run on ${branch} yet`;
  if (run.head_sha !== sha) return `the latest CI run on ${branch} is for ${String(run.head_sha).slice(0, 7)}, not ${sha.slice(0, 7)}`;
  if (run.status !== 'completed') return `the latest CI run on ${branch} is ${run.status}: wait for it (${run.html_url ?? ''})`;
  if (run.conclusion !== 'success') return `the latest CI run on ${branch} ended ${run.conclusion} (${run.html_url ?? ''})`;
  return null;
}

/**
 * Is this the one cancelled shape that is no failure? A push run on a check/ branch that GitHub ended "cancelled",
 * where every job succeeded (or was skipped by its `if`) except one job named `release`, cancelled before it started:
 * no runner, no steps. That is the shared client-release-check queue at work (ci.yml: GitHub keeps one waiting job per
 * concurrency group and cancels an older waiting one), and it cost a re-run each time (run 50503169004, attempt 2).
 * `jobs`: GitHub's answer for the run's jobs ({ total_count, jobs }); a list that isn't the whole run proves nothing.
 * A release that ran and failed, or was cancelled after it started, is not this; nor is any other job cancelled.
 */
export function releaseOnlyCancelled(run, jobs) {
  if (!run || run.status !== 'completed' || run.conclusion !== 'cancelled') return false;
  if ((run.event ?? 'push') !== 'push' || !/^check\//.test(run.head_branch ?? '')) return false;
  const list = jobs?.jobs;
  if (!Array.isArray(list) || jobs.total_count !== list.length) return false;
  const release = list.filter((j) => j.name === 'release');
  if (release.length !== 1) return false;
  const r = release[0];
  if (r.conclusion !== 'cancelled' || !Array.isArray(r.steps) || r.steps.length || r.runner_id || r.runner_name) return false;
  const rest = list.filter((j) => j !== r);
  return rest.every((j) => j.status === 'completed' && (j.conclusion === 'success' || j.conclusion === 'skipped')) && rest.some((j) => j.conclusion === 'success');
}

/** The note a run read as green this way carries wherever it is named. */
export const RELEASE_CANCELLED_NOTE = 'GitHub says cancelled: only its release job, cancelled before it started';

/** `run`, read as green when releaseOnlyCancelled (marked `releaseCancelled`, GitHub's word kept); else `run` itself. */
export function runWithRelease(run, jobs) {
  return releaseOnlyCancelled(run, jobs) ? { ...run, conclusion: 'success', releaseCancelled: true, githubConclusion: run.conclusion } : run;
}

/** The run as GitHub gave it (undoes runWithRelease). */
export function runAsGitHubSaid(run) {
  if (!run?.releaseCancelled) return run;
  const { releaseCancelled, githubConclusion, ...rest } = run;
  return { ...rest, conclusion: githubConclusion };
}

/** A fetched run, its jobs asked for only when GitHub says cancelled on a check branch (one more `gh api` call then). */
function readRun(slug, run) {
  if (!run || run.status !== 'completed' || run.conclusion !== 'cancelled' || !/^check\//.test(run.head_branch ?? '')) return run;
  const r = spawnSync('gh', ['api', `repos/${slug}/actions/runs/${run.id}/jobs?per_page=100`], { encoding: 'utf8' });
  if (r.status !== 0) return run;
  try {
    return runWithRelease(run, JSON.parse(r.stdout));
  } catch {
    return run;
  }
}

/** owner/repo from a GitHub remote URL (https or ssh). */
export function repoSlug(url) {
  const m = /github\.com[/:]([^/]+)\/([^/]+?)(?:\.git)?\/?$/.exec(url.trim());
  return m ? `${m[1]}/${m[2]}` : null;
}

// `branch` · sha · run, the run as a number (`44224399843`, `run 44224399843`) or as a link to it
// (`[44224399843](https://…/runs/44224399843)`, `[run 44224399843](…)`, `run [44224399843](…)`): the lead writes links,
// and a pattern that took only the bare number read every linked entry as malformed (QUEUE Bugs, 2026-12-02: Autoland
// moved none of them).
// The whole entry inside one pair of backticks reads too (`branch · sha · run`, as the list's own heading shows it):
// on 2026-12-12 all eight entries on main were written that way and --ready read none of them.
const READY_LINE = /^\s*-\s+`([^`\s·]+)`?\s*·\s*([0-9a-f]{7,40})\s*·\s*(?:run\s+)?(?:\[(?:run\s+)?(\d{6,})\]\([^)\s]*\)|(\d{6,}))`?/;

/**
 * The ready time after an entry's run (docs/PROCESS.md, "Ready to land lines"): `· ready 2026-12-15T14:05Z`, inside or
 * after the backticks. Returns { readyAt (a Date, or null), notes (the rest) }.
 */
export function readyTime(rest) {
  const m = /^\s*·\s*ready\s+(\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?Z)`?/.exec(rest);
  const readyAt = m ? new Date(m[1]) : null;
  return { readyAt: readyAt && !Number.isNaN(readyAt.getTime()) ? readyAt : null, notes: (m ? rest.slice(m[0].length) : rest).replace(/^`/, '').trim() };
}

/** A Ready to land line, with its ready time: `- \`branch\` · sha9 · run · ready <UTC minute>`. */
export const readyLine = ({ branch, sha, run, at = new Date(), notes = '' }) => `- \`${branch}\` · ${String(sha).slice(0, 9)} · ${run} · ready ${at.toISOString().slice(0, 16)}Z${notes ? ` ${notes}` : ''}`;

/**
 * QUEUE's "Ready to land" entries: `- \`branch\` · sha · run (notes)`, in list order. An entry line that doesn't
 * read that way comes back with `error`.
 */
export function readyEntries(queue) {
  const lines = String(queue).split('\n');
  const start = lines.findIndex((l) => /^##\s+Ready to land\b/i.test(l));
  if (start < 0) return [];
  const out = [];
  for (const line of lines.slice(start + 1)) {
    if (/^##\s/.test(line)) break;
    if (!/^\s*-\s/.test(line)) continue;
    const m = READY_LINE.exec(line);
    if (!m) {
      out.push({ line: line.trim(), error: 'not `branch` · sha · run' });
      continue;
    }
    const branch = trainBranch(m[1]);
    const { readyAt, notes } = readyTime(line.slice(m[0].length));
    out.push(branch ? { branch, sha: m[2], run: Number(m[3] ?? m[4]), ...(readyAt ? { readyAt } : {}), notes, line: line.trim() } : { line: line.trim(), error: `${m[1]}: not a wip/, check/ or claude/ branch` });
  }
  return out;
}

/**
 * May a Ready to land entry go in the next train? `run`: GitHub's run object for the entry's run id (or null),
 * `latest`: the latest push run on that run's branch, `tip`: the branch's sha on origin (null: gone), `onMain`:
 * the green sha is in origin/main already, `docsSince`: the commits from the green sha to the tip touch only docs,
 * `latestDocsOnly`: the same for the commits from the green sha to the latest run's commit.
 * Returns { ok, why }.
 */
export function readyVerdict({ entry, run, latest, tip, onMain, docsSince, latestDocsOnly = false }) {
  const short = (s) => String(s ?? '').slice(0, 8);
  if (entry.error) return { ok: false, why: entry.error };
  if (!run) return { ok: false, why: `run ${entry.run} not found` };
  if (!String(run.head_sha).startsWith(entry.sha)) return { ok: false, why: `run ${entry.run} is for ${short(run.head_sha)}, not ${entry.sha}` };
  if (run.status !== 'completed') return { ok: false, why: `run ${entry.run} is ${run.status}` };
  if (run.conclusion !== 'success') return { ok: false, why: `run ${entry.run} ended ${run.conclusion}` };
  // A newer run that is green for the same code plus docs commits (the Ready to land line itself, pushed to the check
  // branch) changes nothing: three entries waited a day behind such runs (2026-12-12).
  if (latest && latest.id !== run.id && latest.head_sha !== run.head_sha && !(latestDocsOnly && latest.status === 'completed' && latest.conclusion === 'success')) return { ok: false, why: `${run.head_branch} has a newer run (${latest.id}, for ${short(latest.head_sha)}, ${latest.conclusion ?? latest.status})` };
  if (latest && latest.id === run.id && (latest.status !== 'completed' || latest.conclusion !== 'success')) return { ok: false, why: `run ${entry.run} was re-run and is now ${latest.conclusion ?? latest.status}` };
  if (onMain) return { ok: false, why: `${short(run.head_sha)} is on main already (landed: take it off the list)` };
  if (!tip) return { ok: false, why: `${entry.branch} is not on origin` };
  if (tip !== run.head_sha && !docsSince) return { ok: false, why: `${entry.branch} moved past the green sha to ${short(tip)} with code changes: check it again` };
  return { ok: true, why: `green on ${run.head_branch} (run ${run.id}${run.releaseCancelled ? `; ${RELEASE_CANCELLED_NOTE}` : ''})${tip !== run.head_sha ? `; docs only since, at ${short(tip)}` : ''}` };
}

const git = (args, cwd = ROOT) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const gitOk = (args, cwd = ROOT) => spawnSync('git', args, { cwd, stdio: 'ignore' }).status === 0;
class TrainError extends Error {}
// Thrown, not exit(): the temporary worktree is removed on the way out.
const die = (msg) => {
  throw new TrainError(msg);
};

/** The time the lock sees (LANDING_LOCK_NOW: the tests' clock). */
const now = () => (process.env.LANDING_LOCK_NOW ? new Date(process.env.LANDING_LOCK_NOW) : new Date());
const lockCall = (fn) => {
  try {
    return fn();
  } catch (e) {
    if (e instanceof LockError) die(e.message);
    throw e;
  }
};

/**
 * A train of `branches`. `skipConflicts` (the train timer): a branch that conflicts is left out and the train goes on
 * without it, instead of stopping. Returns { branch, sha, merged, skipped } (skipped: [{ branch, files }]).
 */
export function train(branches, { push, holder, autoland = true, skipConflicts = false, holds = null }) {
  let names = branches.map((b) => trainBranch(b) ?? die(`${b}: not a wip/, check/ or claude/ branch`));
  if (!names.length) die('name the branches to merge (wip/…, check/… or claude/…)');
  // Holds: by name first (a held branch or a listed dependent), then by what a merge brings in (candidate()).
  const h = holds ?? readHolds(ROOT);
  if (h.errors.length) die(`the holds file doesn't read, so no train (fix it first):\n  ${h.errors.join('\n  ')}`);
  const heldNames = names.map((b) => ({ b, on: holdOn(h.holds, { branch: b }) })).filter((x) => x.on);
  if (heldNames.length && !skipConflicts) die(`held, not merged:\n  ${heldNames.map((x) => `${x.b}: ${x.on.why}`).join('\n  ')}\nTake it off the list (or clear the hold in docs/ci/holds.json once its next step is done and it is green again).`);
  for (const x of heldNames) console.log(`  left out ${x.b}: ${x.on.why}`);
  names = names.filter((b) => !heldNames.some((x) => x.b === b));
  if (!names.length) die('every branch is held: no train');
  // The hub rule: a branch that changes packages/server or infra rides only with the owner's go recorded for it.
  const hubOut = hubRefusals(names, h.holds);
  if (hubOut.length && !skipConflicts) die(`not merged (the hub rule):\n  ${hubOut.map((x) => x.held).join('\n  ')}\nTake it off the list until its hold and the owner's go are in docs/ci/holds.json.`);
  for (const x of hubOut) console.log(`  left out ${x.held}`);
  names = names.filter((b) => !hubOut.some((x) => x.branch === b));
  if (!names.length) die('every branch is held or changes the hub without the owner\'s go: no train');
  const held = heldCommits(ROOT, h.holds);
  if (!push) return candidate(names, { push, skipConflicts, held, left: hubOut });
  if (!holder) die('a train takes the landing lock: name yourself with --holder "<session>" (or LANDING_LOCK_HOLDER)');
  const branch = trainBranchName(now());
  // Trains go first (CLAUDE.md, "Landing", item 7), so a full runner queue doesn't stop one; it is said, since the
  // train's jobs will wait behind those runs.
  const runSlug = process.env.TRAIN_SKIP_RUN_COUNT ? null : slugAt(ROOT);
  const live = runSlug ? liveRuns(runSlug) : null;
  if (live) {
    const v = checkVerdict({ lock: { held: false }, runs: live, now: now() });
    console.log(v.ok ? `Check runs in flight: ${live.length}.` : `WARNING: ${v.why.replace(/\. Wait for one to finish$/, '')}: this train's jobs will queue behind them.`);
  }
  const took = lockCall(() => takeLock(ROOT, { holder, train: branch, now: now(), autoland }));
  console.log(took.taken ? `Took the landing lock for ${branch}.` : `You hold the landing lock already (${branch}).`);
  try {
    return candidate(names, { push, branch, autoland, skipConflicts, held, left: hubOut });
  } catch (e) {
    // Stopped before pushing: the lock goes back.
    lockCall(() => freeLock(ROOT, { holder, now: now() }));
    console.error('Freed the landing lock (the train stopped before pushing).');
    throw e;
  }
}

/**
 * The branches the hub rule keeps out (tools/ci/hubRule.mjs): [{ branch, files: [], held: why }], as candidate()'s
 * skipped entries. A branch that isn't on origin is left to the merge, which names it.
 */
function hubRefusals(names, holds, { say = true } = {}) {
  fetchForHubRule(ROOT, names);
  const g = readHubGos(ROOT);
  if (g.errors.length) die(`the holds file doesn't read, so no train (fix it first):\n  ${g.errors.join('\n  ')}`);
  const out = [];
  for (const b of names) {
    if (!gitOk(['rev-parse', '--verify', '--quiet', `refs/remotes/origin/${b}^{commit}`])) continue;
    const v = hubCheck(ROOT, { ref: `refs/remotes/origin/${b}`, names: [b], holds, gos: g.gos, now: now(), landing: true });
    if (!v.ok) out.push({ branch: b, files: [], held: v.why });
    else if (v.hub && say) console.log(`  ${v.why}`);
  }
  return out;
}

function candidate(names, { push, branch, autoland = true, skipConflicts = false, held = [], left = [] }) {
  const merged = [];
  const skipped = [...left];
  git(['fetch', '--quiet', '--no-tags', 'origin', '+refs/heads/main:refs/remotes/origin/main', ...names.map((b) => `+refs/heads/${b}:refs/remotes/origin/${b}`)]);
  const dir = mkdtempSync(join(tmpdir(), 'train-'));
  try {
    git(['worktree', 'add', '--quiet', '--detach', dir, 'origin/main']);
    console.log(`Candidate from origin/main (${git(['rev-parse', '--short', 'HEAD'], dir)})`);
    // A merge that brings a held commit in (a dependent nobody listed, or a branch that merged the held one) is undone:
    // the train stops (by hand) or goes on without it (the timer). True when it was left out.
    const bringsHeld = (b, before) => {
      const carried = carriedHold(dir, 'HEAD', held);
      if (!carried) return false;
      git(['reset', '--quiet', '--hard', before], dir);
      const why = `${b} brings in held ${carried.id} (${carried.sha.slice(0, 8)}): ${describeHold(carried.hold)}`;
      if (!skipConflicts) die(`${why}\nTake ${b} off the list until the hold is cleared.`);
      skipped.push({ branch: b, files: [], held: why });
      console.log(`  left out ${why}`);
      return true;
    };
    for (const b of names) {
      const before = git(['rev-parse', 'HEAD'], dir);
      const r = spawnSync('git', ['merge', '--no-ff', '--no-edit', '-m', `Train: merge ${b}`, `origin/${b}`], { cwd: dir, encoding: 'utf8' });
      if (r.status !== 0) {
        const files = git(['diff', '--name-only', '--diff-filter=U'], dir).split('\n').filter(Boolean);
        // Only the shared notes and the e2e lists: resolve them (the candidate's side plus the branch's additions),
        // check the e2e files still load, and go on.
        const autoOnly = files.length > 0 && files.every((f) => DOC_FILES.includes(f) || E2E_FILES.includes(f));
        const unresolved = autoOnly ? files.filter((f) => !(DOC_FILES.includes(f) ? resolveDocConflict(dir, f) : resolveE2eConflict(dir, f))) : files;
        const problems = autoOnly && !unresolved.length && files.some((f) => E2E_CODE_FILES.includes(f)) ? checkE2e(dir) : [];
        if (autoOnly && !unresolved.length && !problems.length && gitOk(['commit', '--quiet', '--no-edit'], dir)) {
          if (bringsHeld(b, before)) continue;
          merged.push(b);
          console.log(`  merged ${b} (resolved ${files.join(', ')}: the candidate's side plus ${b}'s added lines${files.includes('e2e/timings.json') ? '; e2e/timings.json: the candidate\'s, plus times for its new flows' : ''})`);
          continue;
        }
        gitOk(['merge', '--abort'], dir);
        if (skipConflicts) {
          skipped.push({ branch: b, files });
          console.log(`  left out ${b}: ${files.length ? `conflicts in ${files.join(', ')}` : 'its merge failed'}`);
          continue;
        }
        const why = !autoOnly ? '' : problems.length
          ? `(resolved as additions, but the result fails its check: ${problems.join('; ')})\n`
          : `(only notes and e2e lists, but not as a simple union of added lines in ${unresolved.join(', ')}: merge them by hand)\n`;
        die(files.length
          ? `${b} conflicts with the candidate (origin/main + ${names.slice(0, names.indexOf(b)).join(', ') || 'nothing yet'}) in:\n  ${files.join('\n  ')}\n${why}Merge origin/main (and the branches before it) into ${b}, re-check it, then run the train again.`
          : `merging ${b} failed:\n${r.stderr || r.stdout}`);
      }
      if (bringsHeld(b, before)) continue;
      merged.push(b);
      console.log(`  merged ${b}`);
    }
    const sha = git(['rev-parse', 'HEAD'], dir);
    if (!merged.length) die(`every branch conflicts with origin/main: no train (${skipped.map((s) => s.branch).join(', ')})`);
    if (merged.length === 1) {
      const tip = git(['rev-parse', `refs/remotes/origin/${merged[0]}`], dir);
      const diff = git(['diff', '--name-only', '--no-renames', tip, sha], dir).split('\n').filter(Boolean);
      const code = diff.filter((p) => !isDocPath(p));
      console.log(code.length
        ? `One branch: the candidate differs from ${merged[0]}'s tip in code (${code.slice(0, 5).join(', ')}${code.length > 5 ? ', …' : ''}: main moved), so CI checks it in full.`
        : `One branch: the candidate's code equals ${merged[0]}'s tip (${tip.slice(0, 8)}): if that commit went green on its check branch, CI skips this train (the fast path).`);
    }
    if (!push) {
      console.log(`Candidate ${sha} (not pushed: --no-push)`);
      return { branch: null, sha, merged, skipped };
    }
    // A new branch: a plain push (no force) fails rather than replace anything already there.
    git(['push', '--quiet', 'origin', `${sha}:refs/heads/${branch}`]);
    console.log(`Pushed ${sha.slice(0, 7)} to ${branch}: CI runs there. You hold the landing lock until it lands.\n${autoland
      ? `When it's green, CI lands it itself (the Autoland workflow: main fast-forwarded, QUEUE's entries to Done, the lock freed). If it can't, it says why in the lock: --lock-status.\nTo land it yourself instead: --lock --branch ${branch} --no-autoland --holder "<you>", then --land ${sha} --branch ${branch} --holder "<you>"`
      : `Autoland off. When it's green: node tools/ci/train.mjs --land ${sha} --branch ${branch} --holder "<you>"`}\nIf it goes red: fix or drop a branch and run the train again (the lock stays yours), or --unlock.`);
    return { branch, sha, merged, skipped };
  } finally {
    gitOk(['worktree', 'remove', '--force', dir]);
    rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * The latest CI (ci.yml) push run on `branch`, or null. A check run whose only blemish is a release job cancelled
 * before it started comes back green (releaseOnlyCancelled), for --ready, --land, Autoland and the timer alike.
 */
export function latestRun(slug, branch) {
  const out = execFileSync('gh', ['api', `repos/${slug}/actions/workflows/ci.yml/runs?branch=${encodeURIComponent(branch)}&event=push&per_page=1`], { encoding: 'utf8' });
  return readRun(slug, JSON.parse(out).workflow_runs?.[0] ?? null);
}

function getRun(slug, id) {
  const r = spawnSync('gh', ['api', `repos/${slug}/actions/runs/${id}`], { encoding: 'utf8' });
  return r.status === 0 ? readRun(slug, JSON.parse(r.stdout)) : null;
}

export const slugOf = () => process.env.GH_REPO || repoSlug(git(['remote', 'get-url', 'origin'])) || die('cannot tell the GitHub repository from origin: set GH_REPO=owner/repo');

/**
 * Ready to land entries, each confirmed or not from GitHub: [{ entry, ok, why, greenAt, tip }], in order. `greenAt`:
 * when the entry's run finished (a Date, or null), `tip`: the branch's sha on origin.
 */
export function checkReady(entries) {
  const branches = [...new Set(entries.filter((e) => e.branch).map((e) => e.branch))];
  for (const b of branches) gitOk(['fetch', '--quiet', '--no-tags', 'origin', `+refs/heads/${b}:refs/remotes/origin/${b}`]);
  const slug = entries.some((e) => !e.error) ? slugOf() : null;
  return entries.map((entry) => {
    if (entry.error) return { entry, ...readyVerdict({ entry }), greenAt: null, tip: null };
    const run = getRun(slug, entry.run);
    const latest = run?.head_branch ? latestRun(slug, run.head_branch) : null;
    const tip = gitOk(['rev-parse', '--verify', '--quiet', `refs/remotes/origin/${entry.branch}`]) ? git(['rev-parse', `refs/remotes/origin/${entry.branch}`]) : null;
    const sha = run?.head_sha;
    const known = sha && gitOk(['cat-file', '-e', `${sha}^{commit}`]);
    const onMain = !!known && gitOk(['merge-base', '--is-ancestor', sha, 'origin/main']);
    const docsOnly = (to) => !!known && !!to && gitOk(['cat-file', '-e', `${to}^{commit}`]) && gitOk(['merge-base', '--is-ancestor', sha, to]) && git(['diff', '--name-only', sha, to]).split('\n').filter(Boolean).every((f) => f.endsWith('.md'));
    const docsSince = docsOnly(tip);
    if (latest && latest.head_sha !== sha && run.head_branch !== entry.branch) gitOk(['fetch', '--quiet', '--no-tags', 'origin', `+refs/heads/${run.head_branch}:refs/remotes/origin/${run.head_branch}`]);
    const latestDocsOnly = !!latest && latest.head_sha !== sha && docsOnly(latest.head_sha);
    const greenAt = run?.updated_at ? new Date(run.updated_at) : null;
    return { entry, ...readyVerdict({ entry, run, latest, tip, onMain, docsSince, latestDocsOnly }), greenAt, tip, green: sha ?? null };
  });
}

/** QUEUE's Ready to land entries (origin/main's copy), each confirmed or not from GitHub; prints them; returns the landable branches. */
function ready() {
  git(['fetch', '--quiet', '--no-tags', 'origin', '+refs/heads/main:refs/remotes/origin/main']);
  const entries = readyEntries(git(['show', 'origin/main:docs/QUEUE.md']));
  if (!entries.length) {
    console.log('QUEUE has nothing under "Ready to land".');
    return [];
  }
  const holds = readHolds(ROOT);
  if (holds.errors.length) die(`the holds file doesn't read, so nothing is landable (fix it first):\n  ${holds.errors.join('\n  ')}`);
  const landable = [];
  const dropped = droppedFromLock();
  const equal = [];
  for (const { entry, ok, why, green } of withHubRule(withDropped(applyHolds(checkReady(entries), holds.holds), dropped), holds.holds)) {
    const extra = [];
    if (ok) {
      extra.push(entry.readyAt ? `ready ${lockAgeOf(entry.readyAt)} ago` : 'no ready time on its line');
      const code = mainCodeSince(green);
      if (code && !code.length) {
        extra.push('code-equal to its green check on current main');
        equal.push(entry.branch);
      } else if (code) extra.push(`main changed code since (${code.slice(0, 3).join(', ')}${code.length > 3 ? ', …' : ''})`);
    }
    console.log(`${ok ? 'LANDABLE' : 'NOT YET '}  ${entry.branch ?? entry.line.slice(0, 60)}  ${why}${extra.length ? `; ${extra.join('; ')}` : ''}`);
    if (ok && !landable.includes(entry.branch)) landable.push(entry.branch);
  }
  console.log(landable.length ? `\nLandable, in list order: ${landable.join(' ')}` : '\nNothing landable yet.');
  // The fast path (docs/PROCESS.md, "Trains first", item 4): one ready branch whose green commit holds main's code.
  if (landable.length === 1 && equal.includes(landable[0])) console.log(`FAST PATH: ${landable[0]} is the only landable branch and its green commit already holds main's code: a train of it alone is code-equal to its green check, so CI skips it and Autoland lands it in minutes. Run it now (--ready --run), don't wait for a second branch.`);
  return landable;
}

/** How long ago, as the lock says it. */
const lockAgeOf = (at) => {
  const min = Math.max(0, Math.round((now().getTime() - at.getTime()) / 60000));
  return min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`;
};

/** The non-docs paths main changed since `green` left it ([] when main is under it or moved only by docs), or null. */
export function mainCodeSince(green, root = ROOT) {
  if (!green || !gitOk(['cat-file', '-e', `${green}^{commit}`], root)) return null;
  const base = spawnSync('git', ['merge-base', 'refs/remotes/origin/main', green], { cwd: root, encoding: 'utf8' }).stdout.trim();
  if (!base) return null;
  return git(['diff', '--name-only', '--no-renames', base, 'refs/remotes/origin/main'], root).split('\n').filter((p) => p && !isDocPath(p));
}

/** The `branch@sha8` keys dropped from red trains (the lock's recent commits; tools/ci/redTrain.mjs). */
export function droppedFromLock(root = ROOT) {
  lockCall(() => readLock(root));
  return gitOk(['rev-parse', '--verify', '--quiet', 'refs/remotes/origin/landing-lock'], root) ? droppedKeys(git(['log', '-60', '--format=%B', 'refs/remotes/origin/landing-lock'], root).split('\n')) : [];
}

/** Ready to land results with a branch dropped from a red train at the same commit turned NOT YET. */
export function withDropped(results, dropped) {
  return results.map((r) => (r.ok && dropped.includes(`${r.entry.branch}@${String(r.tip ?? '').slice(0, 8)}`) ? { ...r, ok: false, why: `dropped from a red train at ${String(r.tip).slice(0, 8)}: fix it and push (a new commit rides again)` } : r));
}

/**
 * The hub rule as main is about to move to `ref` (tools/ci/hubRule.mjs, hubLanding): null, or why it must not.
 * `branch`: the check branch landing. Reads the holds and the goes afresh, with the clock of this moment.
 */
function hubLandingRefusal(ref, branch) {
  fetchForHubRule(ROOT);
  const h = readHolds(ROOT);
  const g = readHubGos(ROOT);
  if (h.errors.length || g.errors.length) return `the holds file doesn't read (${[...new Set([...h.errors, ...g.errors])].join('; ')}): fix it first`;
  const v = hubLanding(ROOT, { ref, branch, holds: h.holds, gos: g.gos, now: now() });
  if (v.ok && v.hub) console.log(`Hub change: ${v.why}`);
  return v.ok ? null : v.why;
}

/** Ready to land results with a branch the hub rule keeps out (tools/ci/hubRule.mjs) turned NOT YET. */
export function withHubRule(results, holds) {
  const out = hubRefusals([...new Set(results.filter((r) => r.ok).map((r) => r.entry.branch))], holds, { say: false });
  return results.map((r) => {
    const x = r.ok && out.find((o) => o.branch === r.entry.branch);
    return x ? { ...r, ok: false, why: x.held } : r;
  });
}

/**
 * Your red train, by the timer's policy (tools/ci/redTrain.mjs). Says what to do; `apply` does it: re-runs the failed
 * jobs, or frees the lock recording the dropped branch and trains the rest (same holder, same autoland).
 */
function afterRed(holder, apply) {
  if (!holder) die('name yourself with --holder "<session>" (or LANDING_LOCK_HOLDER)');
  const lock = lockCall(() => readLock(ROOT)).state;
  if (!lock.held || lock.holder !== holder) die(`the landing lock isn't yours: ${describeLock(lock, now())}`);
  if (!/^check\/train-/.test(lock.train ?? '')) die(`your lock's train is ${lock.train}: not a check/train-* branch`);
  git(['fetch', '--quiet', '--no-tags', 'origin', '+refs/heads/main:refs/remotes/origin/main']);
  const slug = slugOf();
  const run = latestRun(slug, lock.train);
  const branches = trainBranches(ROOT, lock.train);
  const second = run?.status === 'completed' && run.conclusion !== 'success' && (run.run_attempt ?? 1) >= 2;
  const step = redTrainStep({ run, branches, ...(second ? runFailures(slug, run) : {}) });
  console.log(`${lock.train}: ${step.act}: ${step.why}`);
  if (step.act === 'review') process.exitCode = 1;
  if (!apply || !['rerun', 'drop'].includes(step.act)) {
    if (['rerun', 'drop'].includes(step.act)) console.log('Add --apply to do it.');
    return step;
  }
  if (step.act === 'rerun') {
    execFileSync('gh', ['api', '-X', 'POST', `repos/${slug}/actions/runs/${run.id}/rerun-failed-jobs`], { stdio: ['ignore', 'ignore', 'inherit'] });
    console.log(`Re-running the failed jobs of run ${run.id}.`);
    return step;
  }
  const gone = branches.find((b) => b.branch === step.branch);
  const rest = [...branches.filter((b) => b.branch !== step.branch).map((b) => b.branch), ...trainNotes(ROOT, lock.train)];
  lockCall(() => freeLock(ROOT, { holder, now: now(), why: `freed by ${holder}: ${lock.train} red twice; ${step.why}\n${DROPPED_PREFIX} ${step.branch}@${gone.tip.slice(0, 8)}\n` }));
  console.log(`Dropped ${step.branch} (back to its owner); freed the lock.`);
  if (!rest.length) return step;
  train(rest, { push: true, holder, autoland: lock.autoland !== false });
  return step;
}

function land(shaArg, branchArg, holder) {
  if (!holder) die('landing frees the landing lock: name yourself with --holder "<session>" (or LANDING_LOCK_HOLDER)');
  const lock = lockCall(() => readLock(ROOT)).state;
  if (lock.held && lock.holder !== holder) die(`not landing: ${describeLock(lock, now())}`);
  git(['fetch', '--quiet', '--no-tags', 'origin', '+refs/heads/main:refs/remotes/origin/main', '+refs/heads/check/train-*:refs/remotes/origin/check/train-*']);
  const sha = gitOk(['cat-file', '-e', `${shaArg}^{commit}`]) ? git(['rev-parse', `${shaArg}^{commit}`]) : die(`${shaArg}: no such commit (fetched origin)`);
  let branch = branchArg && trainBranch(branchArg);
  if (branchArg && !branch) die(`${branchArg}: not a check/train-* branch`);
  if (!branch) {
    const tips = git(['for-each-ref', '--format=%(objectname) %(refname:strip=3)', 'refs/remotes/origin/check/train-*']).split('\n').filter(Boolean).map((l) => l.split(' '));
    const hits = tips.filter(([s]) => s === sha).map(([, b]) => b);
    if (hits.length !== 1) die(hits.length ? `${sha.slice(0, 7)} is the tip of ${hits.join(', ')}: name one with --branch` : `${sha.slice(0, 7)} is the tip of no check/train-* branch: name it with --branch`);
    branch = hits[0];
  }
  const slug = slugOf();
  const refusal = landRefusal({ sha, branch, run: latestRun(slug, branch), isAncestor: gitOk(['merge-base', '--is-ancestor', 'origin/main', sha]) });
  if (refusal) die(`not landing: ${refusal}`);
  // The hub rule, asked again now: a go that ran out (or was revoked, or a hold that arrived) since the train was built.
  const hub = hubLandingRefusal(sha, branch);
  if (hub) die(`not landing: ${hub}\nmain is not moved and the lock stays yours: record the owner's new go and --land again, or --unlock and run the train without that branch.`);
  // A fast-forward: without force, the push itself refuses anything else.
  git(['push', '--quiet', 'origin', `${sha}:refs/heads/main`]);
  console.log(`main fast-forwarded to ${sha.slice(0, 7)} (green on ${branch}); its CI run skips as already green.`);
  const freed = lockCall(() => freeLock(ROOT, { holder, now: now() }));
  console.log(freed.freed ? 'Freed the landing lock.' : 'The landing lock was free.');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    main(process.argv.slice(2));
  } catch (e) {
    console.error(`train: ${e instanceof TrainError ? e.message : e.stderr?.toString() || e.message}`);
    process.exit(1);
  }
}

function main(argv) {
  const opt = (name) => {
    const i = argv.indexOf(name);
    if (i < 0) return undefined;
    const v = argv[i + 1];
    if (!v || v.startsWith('--')) die(`${name} needs a value`);
    argv.splice(i, 2);
    return v;
  };
  const landSha = opt('--land');
  const branch = opt('--branch');
  const holder = opt('--holder') ?? process.env.LANDING_LOCK_HOLDER ?? null;
  const flags = ['--no-push', '--lock', '--unlock', '--force-unlock', '--lock-status', '--ready', '--run', '--no-autoland', '--after-red', '--apply'];
  const on = (f) => argv.includes(f);
  const rest = argv.filter((a) => !flags.includes(a));
  const unknown = rest.find((a) => a.startsWith('--'));
  if (unknown) die(`unknown option ${unknown}`);
  const lockOps = ['--lock', '--unlock', '--force-unlock', '--lock-status'].filter(on);
  if (lockOps.length > 1) die(`one of ${lockOps.join(', ')} at a time`);
  if (lockOps.length) {
    if (rest.length || landSha) die(`${lockOps[0]} takes no branches and no --land`);
    if (on('--lock-status')) return console.log(describeLock(lockCall(() => readLock(ROOT)).state, now()));
    if (on('--lock')) {
      const autoland = !on('--no-autoland');
      // The hub rule, where a landing by lock can be asked: the check branch it names, or (by hand) this checkout,
      // which is what a hand landing is about to push. Autoland asks again as it lands.
      const target = branch && trainBranch(branch);
      if (target) fetchForHubRule(ROOT, [target]);
      const ref = target ? (gitOk(['rev-parse', '--verify', '--quiet', `refs/remotes/origin/${target}^{commit}`]) ? `refs/remotes/origin/${target}` : null) : 'HEAD';
      const head = git(['rev-parse', '--abbrev-ref', 'HEAD']);
      const hub = ref ? hubLandingRefusal(ref, target || (trainBranch(head) ?? null)) : null;
      if (hub) die(`not taking the landing lock: ${hub}\nNothing lands under the lock without the owner's go in force.`);
      const r = lockCall(() => takeLock(ROOT, { holder, train: branch ?? 'by hand', now: now(), autoland }));
      const marked = branch && autoland && /^check\//.test(branch)
        ? ` CI lands ${branch} itself when its run is green (Autoland). Already green? Start it: Actions → Autoland → Run workflow.`
        : ` Free it when main is pushed: --unlock --holder "${holder}"`;
      return console.log(r.taken ? `Took the landing lock (${holder}, ${branch ?? 'by hand'}${autoland ? '' : ', autoland off'}).${marked}` : 'You hold the landing lock already.');
    }
    if (on('--force-unlock')) {
      const was = lockCall(() => readLock(ROOT)).state;
      if (was.held) console.warn(`WARNING: forcing the landing lock free: ${describeLock(was, now())}. Make sure that train isn't still landing.`);
    }
    // A hand landing can't be stopped here (main is pushed by then): what it brought to the hub is at least said.
    const before = lockCall(() => readLock(ROOT)).state;
    if (before.held && !/^check\//.test(before.train ?? '') && before.at) {
      fetchForHubRule(ROOT);
      const hubLanded = hubOnMainSince(ROOT, before.at);
      if (hubLanded.length) console.warn(`WARNING: main gained hub changes (packages/server, infra) while this lock was held: ${hubLanded.map((c) => `${c.sha} ${c.subject}`).join('; ')}. A hand landing isn't checked by the tools: the owner's backup and go must have covered them (docs/PROCESS.md, "The hub rule").`);
    }
    const r = lockCall(() => freeLock(ROOT, { holder, force: on('--force-unlock'), now: now() }));
    return console.log(r.freed ? 'Freed the landing lock.' : 'The landing lock was free.');
  }
  if (on('--apply') && !on('--after-red')) die('--apply goes with --after-red');
  if (on('--after-red')) {
    if (rest.length || landSha) die('--after-red reads your train from the landing lock: name no branches');
    return afterRed(holder, on('--apply'));
  }
  if (on('--run') && !on('--ready')) die('--run goes with --ready');
  if (on('--ready')) {
    if (rest.length || landSha) die('--ready reads its branches from QUEUE: name none, and no --land');
    const landable = ready();
    if (!on('--run')) return;
    if (!landable.length) die('nothing landable: no train');
    return train(landable, { push: !on('--no-push'), holder, autoland: !on('--no-autoland') });
  }
  if (landSha) {
    if (rest.length) die('--land takes a sha (and --branch), not branches to merge');
    land(landSha, branch, holder);
  } else train(rest, { push: !on('--no-push'), holder, autoland: !on('--no-autoland') });
}
