#!/usr/bin/env node
// Green trains land themselves (QUEUE Features, owner, 2026-12-01: a green train once sat an hour holding the lock
// while its holder was away). CI's Autoland workflow (.github/workflows/autoland.yml) runs this when a CI run on a
// check/ branch completes (and from Run workflow). It lands the train the landing lock names, the way the lead does by
// hand, under the same rules as `train.mjs --land`:
//
//   - the lock is held for a check/ branch (a train takes it for its check/train-* branch; a single branch is marked
//     with `train.mjs --lock --branch check/<name>`), and its holder didn't opt out (`--no-autoland`);
//   - the latest CI push run on that branch is for the branch's tip, completed and successful;
//   - main is an ancestor of the tip (a fast-forward), or main moved only by docs since (e2e/flowMap.mjs's isDocPath,
//     the same "docs" CI's already-green check skips): main is merged in, HANDOFF.md and docs/QUEUE.md conflicts
//     resolved as a train does (tools/ci/docMerge.mjs), anything else stops it.
//
// Landing: QUEUE's "Ready to land" entries whose green sha the train contains move to "Done (last week)" as one dated
// line naming the branch, sha and run; main is pushed (a fast-forward, never forced); the lock is freed. When it
// doesn't land (red, main moved with code, a docs conflict, not set up), it changes nothing on main and writes the
// reason into the lock as "Not landed by CI: …" (`train.mjs --lock-status` shows it), once per reason. Waiting cases
// (no run yet, the run still going, a newer push) are left alone. Tested in tools/ci/test/autoland.test.mjs.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDocPath } from '../../e2e/flowMap.mjs';
import { DOC_FILES, resolveDocConflict } from './docMerge.mjs';
import { differingPaths, sameCode } from './greenTree.mjs';
import { describeLock, freeLock, noteLock, readLock } from './landingLock.mjs';
import { carriedHold, describeHold, heldCommits, mergedHold, readHolds } from './holds.mjs';
import { fetchForHubRule, hubLanding, readHubGos } from './hubRule.mjs';
import { repoSlug } from './repoSlug.mjs';
import { RELEASE_CANCELLED_NOTE, latestRun, readyEntries, runRefusal } from './train.mjs';

const short = (s) => String(s ?? '').slice(0, 8);

/**
 * The decision, from what CI sees. `lock`: parseLock's state; `trigger`: the branch whose run woke us (null: any);
 * `tip`: the locked branch's sha on origin (null: gone); `run`: the latest CI push run on it; `onMain`: the tip is in
 * main already; `mainMove`: 'none' (main is an ancestor of the tip), 'docs' or 'code' since the merge base;
 * `codePaths`: the non-docs paths main changed; `canLand`: a token that may push main is set up.
 * Returns { act: 'none' | 'note' | 'land', why, branch?, sha? }: 'none' changes nothing (waiting, or not ours),
 * 'note' tells the holder through the lock, 'land' lands.
 */
export function autolandDecision({ lock, trigger = null, tip = null, run = null, onMain = false, mainMove = 'none', codePaths = [], canLand = true }) {
  const none = (why) => ({ act: 'none', why });
  if (!lock?.held) return none('the landing lock is free: no train is marked for landing');
  const branch = lock.train;
  if (!branch || !/^check\/[A-Za-z0-9._/-]+$/.test(branch)) return none(`the lock is held by ${lock.holder}, train ${branch ?? '?'}: not a check branch, nothing for CI to land`);
  if (trigger && trigger !== branch) return none(`${trigger} isn't the train the lock names (${branch})`);
  if (lock.autoland === false) return none(`autoland is off for ${branch}: ${lock.holder} lands it`);
  const note = (why) => ({ act: 'note', why, branch });
  if (!tip) return note(`${branch} is not on origin`);
  if (onMain) return none(`${branch} (${short(tip)}) is in main already`);
  if (!run) return none(`no CI run on ${branch} yet: waiting`);
  if (run.head_sha !== tip) return none(`${branch} is at ${short(tip)}, its latest CI run is for ${short(run.head_sha)}: waiting for the newer one`);
  if (run.status !== 'completed') return none(`the CI run on ${branch} is ${run.status}: waiting`);
  const red = runRefusal({ sha: tip, branch, run });
  if (red) return note(red);
  if (mainMove === 'code') {
    const more = codePaths.length > 5 ? ` and ${codePaths.length - 5} more` : '';
    return note(`main moved with code since ${branch} was built (${codePaths.slice(0, 5).join(', ')}${more}): run the train again`);
  }
  if (!canLand) return note(`${branch} is green, but autoland isn't set up (no AUTOLAND_TOKEN secret): land it with --land`);
  return { act: 'land', branch, sha: tip, why: `${branch} green at ${short(tip)} (run ${run.id}${run.releaseCancelled ? `; ${RELEASE_CANCELLED_NOTE}` : ''})${mainMove === 'docs' ? '; only docs on main since: merging them' : ''}` };
}

/** What follows the run in a Ready to land line (its notes), or ''. */
const entryNotes = (e) => e.notes ?? '';

/**
 * Which Ready to land entries a landing takes off the list. `landed`: those whose green sha the train contains and
 * main didn't; `stale`: those main had already (an earlier landing left them behind). `contains(sha, ref)`: git's
 * ancestry. A green sha is the check run's commit; the train may hold the branch's later tip (docs commits after it,
 * the Ready to land line itself among them): the green sha is then still an ancestor of the train.
 */
export function landedEntries(entries, { contains, train, oldMain }) {
  const landed = [];
  const stale = [];
  for (const e of entries) {
    if (!e.sha) continue;
    if (contains(e.sha, oldMain)) stale.push(e);
    else if (contains(e.sha, train)) landed.push(e);
  }
  return { landed, stale };
}

/**
 * QUEUE with `entries` (readyEntries' objects) taken off "Ready to land" and one dated line for the landing at the top
 * of "Done (last week)". `branch`, `sha`, `runId`: the check branch, its green sha and run; `holder`: the lock's.
 * `stale`: entries already on main before this landing, taken off too but not named as landed by it.
 */
export function moveToDone(queue, { entries, stale = [], date, branch, sha, runId, holder, landedAt = null }) {
  const lines = String(queue).split('\n');
  const start = lines.findIndex((l) => /^##\s+Ready to land\b/i.test(l));
  const gone = new Set([...entries, ...stale].map((e) => e.line));
  const out = [];
  let inReady = false;
  for (let i = 0; i < lines.length; i++) {
    if (i === start) inReady = true;
    else if (inReady && /^##\s/.test(lines[i])) inReady = false;
    if (inReady && gone.has(lines[i].trim())) continue;
    out.push(lines[i]);
  }
  // Ready → main, for the throughput scorecard (docs/ci/2026-12-15-throughput-trial.md): from the line's ready time.
  const waited = (e) => (e.readyAt && landedAt ? ` [ready→main ${Math.max(0, Math.round((landedAt.getTime() - e.readyAt.getTime()) / 60000))} min]` : '');
  const what = entries.map((e) => `\`${e.branch}\`${entryNotes(e) ? ` ${entryNotes(e)}` : ''}${waited(e)}`).join('; ');
  const day = `- **${date}**`;
  const line = /^check\/train-/.test(branch)
    ? `${day} train ${branch} (${short(sha)}, run ${runId}), landed by CI (autoland) for ${holder}${what ? `: ${what}` : ''}.`
    : `${day} ${what || `\`${branch}\``} (green ${short(sha)}, run ${runId} on ${branch}), landed alone by CI (autoland) for ${holder}.`;
  const done = out.findIndex((l) => /^##\s+Done\b/i.test(l));
  if (done < 0) return `${out.join('\n').replace(/\n*$/, '')}\n\n## Done (last week)\n${line}\n`;
  out.splice(done + 1, 0, line);
  return out.join('\n');
}

class LandError extends Error {}

/** Git in `cwd`, with CI's identity when none is set. */
function runGit(cwd, args, { ok = false } = {}) {
  const env = { ...process.env };
  if (!env.GIT_AUTHOR_NAME && spawnSync('git', ['config', 'user.name'], { cwd }).status !== 0) {
    const who = { name: 'github-actions[bot]', email: '41898282+github-actions[bot]@users.noreply.github.com' };
    Object.assign(env, { GIT_AUTHOR_NAME: who.name, GIT_AUTHOR_EMAIL: who.email, GIT_COMMITTER_NAME: who.name, GIT_COMMITTER_EMAIL: who.email });
  }
  if (ok) return spawnSync('git', args, { cwd, env, encoding: 'utf8', maxBuffer: 64 << 20 });
  return execFileSync('git', args, { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 << 20 }).trim();
}
const gitOk = (cwd, args) => runGit(cwd, args, { ok: true }).status === 0;

/** How main moved since `tip` was built: { onMain, mainMove, codePaths }. */
export function mainMoveSince(root, tip) {
  if (gitOk(root, ['merge-base', '--is-ancestor', tip, 'refs/remotes/origin/main'])) return { onMain: true, mainMove: 'none', codePaths: [] };
  if (gitOk(root, ['merge-base', '--is-ancestor', 'refs/remotes/origin/main', tip])) return { onMain: false, mainMove: 'none', codePaths: [] };
  const base = runGit(root, ['merge-base', 'refs/remotes/origin/main', tip]);
  const paths = runGit(root, ['diff', '--name-only', '--no-renames', base, 'refs/remotes/origin/main']).split('\n').filter(Boolean);
  const codePaths = paths.filter((p) => !isDocPath(p));
  return { onMain: false, mainMove: codePaths.length ? 'code' : 'docs', codePaths };
}

/** Build the landing commit in a temporary worktree and push it to main. Returns its sha; LandError when it can't. */
function landIt(root, { branch, sha, run, holder, landRemote, date, landedAt = null }) {
  const oldMain = runGit(root, ['rev-parse', 'refs/remotes/origin/main']);
  const dir = mkdtempSync(join(tmpdir(), 'autoland-'));
  try {
    runGit(root, ['worktree', 'add', '--quiet', '--detach', dir, sha]);
    if (!gitOk(dir, ['merge-base', '--is-ancestor', oldMain, 'HEAD'])) {
      const r = runGit(dir, ['merge', '--no-ff', '--no-edit', '-m', `Autoland: main's docs into ${branch}`, oldMain], { ok: true });
      if (r.status !== 0) {
        const files = runGit(dir, ['diff', '--name-only', '--diff-filter=U']).split('\n').filter(Boolean);
        const notesOnly = files.length > 0 && files.every((f) => DOC_FILES.includes(f));
        if (!(notesOnly && files.every((f) => resolveDocConflict(dir, f)) && gitOk(dir, ['commit', '--quiet', '--no-edit']))) {
          gitOk(dir, ['merge', '--abort']);
          throw new LandError(files.length ? `main's docs conflict with ${branch} in ${files.join(', ')}${notesOnly ? ' (not a simple union of added lines)' : ''}: merge them by hand` : `merging main into ${branch} failed: ${(r.stderr || r.stdout).trim()}`);
        }
      }
    }
    const queueFile = join(dir, 'docs/QUEUE.md');
    if (existsSync(queueFile)) {
      const queue = readFileSync(queueFile, 'utf8');
      const contains = (a, b) => gitOk(dir, ['merge-base', '--is-ancestor', a, b]);
      const { landed, stale } = landedEntries(readyEntries(queue), { contains, train: sha, oldMain });
      const next = moveToDone(queue, { entries: landed, stale, date, branch, sha, runId: run.id, holder, landedAt });
      if (next !== queue) {
        writeFileSync(queueFile, next);
        runGit(dir, ['commit', '--quiet', '-m', `Autoland: ${branch} landed (QUEUE: Ready to land → Done)`, '--', 'docs/QUEUE.md']);
      }
    }
    const head = runGit(dir, ['rev-parse', 'HEAD']);
    // The same code as the green commit, or CI on main would test (and maybe release) something nothing tested.
    const diff = differingPaths(sha, head, dir);
    if (diff === null || !sameCode(diff)) throw new LandError(`the landing commit differs from ${short(sha)} in code (${(diff ?? ['?']).filter((p) => !isDocPath(p)).join(', ')}): land it by hand`);
    const push = runGit(dir, ['push', '--quiet', landRemote, `${head}:refs/heads/main`], { ok: true });
    if (push.status !== 0) throw new LandError(`pushing main failed (main moved meanwhile, or no right to push): ${(push.stderr || '').trim().split('\n').pop()}`);
    return head;
  } finally {
    gitOk(root, ['worktree', 'remove', '--force', dir]);
    rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * One look at the lock and, when it's time, a landing. `getRun(branch)`: the latest CI push run on it. Returns
 * { act, why, landed? } (act 'landed', 'noted', or the decision's 'none'; 'note' that was already written: 'none').
 */
export function autoland({ root, getRun, trigger = null, landRemote = 'origin', canLand = true, now = new Date() }) {
  const lockNow = readLock(root);
  const lock = lockNow.state;
  const branch = lock.train;
  // Not ours to look at (free, by hand, another train, opted out): decided from the lock alone.
  if (!lock.held || !/^check\//.test(branch ?? '') || (trigger && trigger !== branch) || lock.autoland === false) return autolandDecision({ lock, trigger });
  runGit(root, ['fetch', '--quiet', '--no-tags', 'origin', '+refs/heads/main:refs/remotes/origin/main']);
  const f = runGit(root, ['fetch', '--quiet', '--no-tags', 'origin', `+refs/heads/${branch}:refs/remotes/origin/${branch}`], { ok: true });
  const tip = f.status === 0 ? runGit(root, ['rev-parse', `refs/remotes/origin/${branch}`]) : null;
  const run = tip ? getRun(branch) : null;
  const d = autolandDecision({ lock, trigger, tip, run, canLand, ...(tip ? mainMoveSince(root, tip) : {}) });
  const tell = (why) => (noteLock(root, { expectTip: lockNow.tip, note: why }) ? { act: 'noted', why } : { act: 'none', why: `${why} (the lock says so already, or moved)` });
  if (d.act === 'none') return d;
  if (d.act === 'note') return tell(d.why);
  // Holds (docs/ci/holds.json): a train that holds a held commit doesn't land, even green (a hold added while it was
  // checked, or a dependent the train didn't know about). A holds file that doesn't read lands nothing.
  const holds = readHolds(root);
  if (holds.errors.length) return tell(`the holds file doesn't read (${holds.errors.join('; ')}): fix it, then run Autoland again`);
  const byName = mergedHold(root, d.sha, holds.holds);
  if (byName) return tell(`${branch} merged held ${byName.id}: ${describeHold(byName.hold)}. Drop it from the train and run the train again`);
  const carried = carriedHold(root, d.sha, heldCommits(root, holds.holds));
  if (carried) return tell(`${branch} holds held ${carried.id} (${carried.sha.slice(0, 8)}): ${describeHold(carried.hold)}. Drop it from the train and run the train again`);
  // The hub rule, asked again as it lands (tools/ci/hubRule.mjs): the owner's go must be in force now, not only when
  // the train was built. Not landed otherwise; the lock stays the holder's, with the reason in it.
  fetchForHubRule(root);
  const gos = readHubGos(root);
  if (gos.errors.length) return tell(`the holds file doesn't read (${gos.errors.join('; ')}): fix it, then run Autoland again`);
  const hub = hubLanding(root, { ref: d.sha, branch, holds: holds.holds, gos: gos.gos, now });
  if (!hub.ok) return tell(`${hub.why}. Record the owner's new go and run Autoland again (Actions → Autoland → Run workflow), or drop the branch and run the train again`);
  let landed;
  try {
    landed = landIt(root, { branch, sha: d.sha, run, holder: lock.holder, landRemote, date: now.toISOString().slice(0, 10), landedAt: now });
  } catch (e) {
    if (e instanceof LandError) return tell(e.message);
    throw e;
  }
  let freed = '';
  try {
    // Only the lock for this train: the holder may have moved on to another meanwhile.
    const again = readLock(root).state;
    if (again.held && again.holder === lock.holder && again.train === branch) freeLock(root, { holder: lock.holder, now, why: `landed by CI (autoland): main at ${short(landed)}, ${branch} green in run ${run.id}` });
    else freed = ` (the lock had moved on: ${describeLock(again, now)}; left as it is)`;
  } catch (e) {
    freed = ` (freeing the lock failed: ${e.message})`;
  }
  return { act: 'landed', why: `${d.why}; main is at ${short(landed)}${freed}`, landed };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const root = process.env.AUTOLAND_ROOT || fileURLToPath(new URL('../../', import.meta.url));
  try {
    const slug = process.env.GITHUB_REPOSITORY || repoSlug(runGit(root, ['remote', 'get-url', 'origin']));
    const r = autoland({
      root,
      getRun: (b) => latestRun(slug, b),
      trigger: process.env.TRIGGER_BRANCH || null,
      landRemote: process.env.LAND_REMOTE || 'origin',
      canLand: process.env.AUTOLAND_CAN_LAND !== 'no',
    });
    const line = `Autoland: ${r.act}: ${r.why}`;
    console.log(line);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${line}\n`);
  } catch (e) {
    console.error(`autoland: ${e.stderr?.toString() || e.message}`);
    process.exit(1);
  }
}
