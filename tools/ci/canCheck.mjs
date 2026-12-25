#!/usr/bin/env node
// May I push a check now? (CLAUDE.md, "Landing", items 1 and 7; GPT's CI audit, CI04.) Run it right before
// `git push origin HEAD:check/<name>`:
//
//   node tools/ci/canCheck.mjs [--branch check/<name>]     exit 0: go; exit 1: wait (it says why); exit 2: can't tell
//
// It says wait when:
//   - a train holds the landing lock (its runs go first: on 2026-12-15 a check pushed 16 minutes into a train's run
//     took runners from it), or
//   - 4 or more check runs are in flight: CI push runs on check/ branches that are queued, waiting or in progress
//     (both lanes; trains count). Run 46932668681 is left out (stuck in the queue since 2026-12-08; GitHub never ends it).
// A push to a check branch whose own run is still going replaces that run (CI cancels the older one), so it adds
// nothing to the count: name it with --branch and it is not counted against you.
//
// A lock held "by hand" (a hand landing, no check branch) counts as a train too: main is about to move.
//
// The hub rule (tools/ci/hubRule.mjs; CLAUDE.md, "Hub changes"): when this checkout's change against origin/main touches
// packages/server/ or infra/, it says wait unless docs/ci/holds.json (main's copy, or a notes branch's) has a hold on
// the branch (it may be checked; it won't land) or the owner's go for it. The branch is known by its own name, by
// --branch's check/<name> and by wip/<name>. Asked first, since no wait cures it: the hold has to be written.
// It only reads (the lock branch and `gh api`). Tested in tools/ci/test/canCheck.test.mjs.
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readHolds } from './holds.mjs';
import { hubCheck, readHubGos } from './hubRule.mjs';
import { describeLock, readLock } from './landingLock.mjs';
import { repoSlug } from './repoSlug.mjs';

/** At most this many check runs in flight across both lanes (CLAUDE.md, "Landing", item 1). */
export const MAX_IN_FLIGHT = 4;
/** Runs GitHub never ends (a queued run from 2026-12-08), left out of the count. */
export const IGNORED_RUNS = new Set([46932668681]);
/** The run statuses that hold or wait for runners. */
export const LIVE_STATUSES = ['queued', 'in_progress', 'waiting', 'pending', 'requested'];

/** The check runs in flight: push runs on check/ branches, live, not ignored, one per id. */
export function inFlightRuns(runs) {
  const seen = new Set();
  return runs.filter((r) => {
    if (seen.has(r.id)) return false;
    seen.add(r.id);
    return r.event === 'push' && /^check\//.test(r.head_branch ?? '') && LIVE_STATUSES.includes(r.status) && !IGNORED_RUNS.has(r.id);
  });
}

/**
 * The verdict. `lock`: parseLock's state; `runs`: inFlightRuns(); `branch`: the check branch about to be pushed (its
 * own live run is replaced, not added). Returns { ok, why, runs }.
 */
export function checkVerdict({ lock, runs, branch = null, now = new Date() }) {
  const counted = runs.filter((r) => r.head_branch !== branch);
  const list = counted.map((r) => `${r.head_branch} (${r.status}, run ${r.id})`).join(', ');
  if (lock?.held) return { ok: false, why: `${describeLock(lock, now)}: no new check runs while a train holds the lock (CLAUDE.md, "Landing", item 7). Check again once it is free`, runs: counted };
  if (counted.length >= MAX_IN_FLIGHT) return { ok: false, why: `${counted.length} check runs in flight (at most ${MAX_IN_FLIGHT}): ${list}. Wait for one to finish`, runs: counted };
  const replaced = branch && runs.some((r) => r.head_branch === branch) ? ` (your push replaces ${branch}'s running check)` : '';
  return { ok: true, why: `the lock is free and ${counted.length} of ${MAX_IN_FLIGHT} check runs are in flight${counted.length ? `: ${list}` : ''}${replaced}`, runs: counted };
}

/** The live CI runs from GitHub (every live status), or null when GitHub doesn't answer. */
export function liveRuns(slug, gh = (path) => execFileSync('gh', ['api', path], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })) {
  const all = [];
  for (const status of LIVE_STATUSES) {
    let out;
    try {
      out = gh(`repos/${slug}/actions/workflows/ci.yml/runs?status=${status}&per_page=100`);
    } catch {
      return null;
    }
    all.push(...(JSON.parse(out).workflow_runs ?? []));
  }
  return inFlightRuns(all);
}

/**
 * The hub rule for the checkout at `root` (its HEAD against origin/main; fetches main and the notes branches):
 * { ok, hub, why }, or { errors } when the holds file doesn't read. `branch`: the check branch about to be pushed.
 */
export function hubRuleHere(root, branch = null, now = new Date()) {
  const holds = readHolds(root);
  const gos = readHubGos(root);
  if (holds.errors.length || gos.errors.length) return { errors: [...new Set([...holds.errors, ...gos.errors])] };
  const head = spawnSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: root, encoding: 'utf8' }).stdout.trim();
  const names = [...new Set([head !== 'HEAD' && /^(wip|check|claude)\//.test(head) ? head : null, branch, branch ? branch.replace(/^check\//, 'wip/') : null].filter(Boolean))];
  return hubCheck(root, { ref: 'HEAD', names, holds: holds.holds, gos: gos.gos, now });
}

/** The slug of `root`'s origin (GH_REPO first). */
export function slugAt(root) {
  if (process.env.GH_REPO) return process.env.GH_REPO;
  const r = spawnSync('git', ['remote', 'get-url', 'origin'], { cwd: root, encoding: 'utf8' });
  return r.status === 0 ? repoSlug(r.stdout.trim()) : null;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  const i = args.indexOf('--branch');
  const branch = i >= 0 ? args[i + 1] : null;
  if (i >= 0 && !/^check\//.test(branch ?? '')) {
    console.error('canCheck: --branch takes a check/ branch');
    process.exit(2);
  }
  const root = process.env.TRAIN_ROOT || fileURLToPath(new URL('../../', import.meta.url));
  try {
    const now = process.env.LANDING_LOCK_NOW ? new Date(process.env.LANDING_LOCK_NOW) : new Date();
    const hub = hubRuleHere(root, branch, now);
    if (hub.errors) {
      console.log(`CAN'T TELL: the holds file doesn't read (${hub.errors.join('; ')}): fix it first.`);
      process.exit(2);
    }
    if (!hub.ok) {
      console.log(`WAIT: ${hub.why}. Write the hold on your notes branch, then check.`);
      process.exit(1);
    }
    if (hub.hub) console.log(`Hub change: ${hub.why}.${hub.held ? ' It may be checked; it does not land until the hold is lifted on the owner\'s go.' : ''}`);
    const slug = slugAt(root);
    const runs = slug ? liveRuns(slug) : null;
    if (!runs) {
      console.log('CAN\'T TELL: GitHub did not answer (gh api): count the runs on the Actions page before pushing.');
      process.exit(2);
    }
    const v = checkVerdict({ lock: readLock(root).state, runs, branch, now });
    console.log(`${v.ok ? 'GO' : 'WAIT'}: ${v.why}.`);
    process.exit(v.ok ? 0 : 1);
  } catch (e) {
    console.error(`canCheck: ${e.stderr?.toString() || e.message}`);
    process.exit(2);
  }
}
