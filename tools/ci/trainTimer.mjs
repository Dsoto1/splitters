#!/usr/bin/env node
// Trains start on a timer (owner, 2026-12-12; docs/PROCESS.md, "Trains start themselves"). A green branch waited
// 5 hours at the 75th percentile for a session to start a train by hand. CI's Train timer workflow
// (.github/workflows/train-timer.yml) runs this every 30 minutes; a session may run it too.
//
//   node tools/ci/trainTimer.mjs             look, and act (start a train, re-run a red one once, or give it up)
//   node tools/ci/trainTimer.mjs --dry-run   only say what it would do
//   node tools/ci/trainTimer.mjs --recover   recovery only (the workflow, when Autoland finishes): act on the timer's
//                                            own train once Autoland has said why it didn't land it; never start a
//                                            train from the queue (the schedule does that)
//
// One look:
//   - docs/QUEUE.md on main has a line starting "Trains: hold": nothing (the owner's and the lead's switch).
//   - The landing lock is held by someone else: nothing. Sessions' trains and hand landings go first, always.
//   - Holds (docs/ci/holds.json, tools/ci/holds.mjs): a held branch or a dependent is never landable, and the train
//     leaves out a branch whose merge would bring a held commit in. A holds file that doesn't read: no train, the look
//     fails.
//   - The lock is free: QUEUE's "Ready to land" entries are read from main and from the notes branches
//     (wip/notes-*: Ready to land lines wait there until a train carries them to main), each confirmed from GitHub as
//     `train.mjs --ready` does. A train starts when 2 or more are landable, or one has been green for 2 hours
//     (CLAUDE.md, "Landing", step 3). It is an ordinary train held by "train timer": the landable branches in list
//     order, then the notes branches that hold only docs, pushed to check/train-<time>; Autoland lands it when green.
//     A branch that conflicts is left out (its owner merges main and re-checks), the others go on.
//   - The lock is held by the timer's own train, and CI's Autoland said why it didn't land it ("Not landed by CI"):
//       red, first attempt: the failed jobs are re-run once (a known flake gets one re-run);
//       red again, and one branch's own change selects every failed flow (tools/ci/redTrain.mjs, the same policy as
//       `train.mjs --after-red` for a session's train): that branch is dropped (the free commit says
//       "Dropped: branch@sha"; it doesn't ride again at that commit) and the rest start a new train in the same look;
//       red again otherwise (a shared failure, several branches, a unit or build job): the lock is freed and the look fails (a red run of the Train timer workflow is the signal). The same
//       set of branches is not tried again: the free commit records it, and the timer waits until the set changes
//       (a branch fixed, dropped from the list, or a new one ready). A session can still run any train by hand;
//       main moved with code: the lock is freed and a new train starts in the same look;
//       anything else (a docs conflict, a failed push, autoland not set up): freed, and the look fails.
//     No word from Autoland yet: the train is still being checked, nothing to do. Each look rechecks the run's latest
//     attempt against the train's tip: a run for an older sha, a run going again, or Autoland's word that predates
//     a green re-run (Autoland hasn't spoken on it yet) is waited out, so a late or doubled event changes nothing.
//
// When (CI07, owner 2026-12-18): every 30 minutes (queue pickup, and recovery an event missed), and with --recover
// as soon as an Autoland run finishes (GitHub ran the schedule hours late: a red train waited 3 h for its re-run).
//
// It writes nothing but what a train writes: the landing lock and a new check/train-* branch. Never main. Tested in
// tools/ci/test/trainTimer.test.mjs.
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { isDocPath } from '../../e2e/flowMap.mjs';
import { LOCK_BRANCH, describeLock, freeLock, lockAge, readLock } from './landingLock.mjs';
import { applyHolds, readHolds } from './holds.mjs';
import { DROPPED_PREFIX, droppedKeys, implicated, runFailures, trainBranches } from './redTrain.mjs';
import { checkReady, latestRun, readyEntries, slugOf, train, withDropped, withHubRule } from './train.mjs';

export const TIMER_HOLDER = 'train timer';
/** A train starts with this many landable branches... */
export const MIN_BRANCHES = 2;
/** ...or when one has been green this long. */
export const MAX_WAIT_MS = 2 * 60 * 60 * 1000;
const SET_PREFIX = 'Timer set:';
const HOLD = /^\s*(?:[-*]\s+)?(?:\*\*)?Trains:\s*hold\b/im;

const ROOT = process.env.TRAIN_ROOT || fileURLToPath(new URL('../../', import.meta.url));
const git = (args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const gitOk = (args) => spawnSync('git', args, { cwd: ROOT, stdio: 'ignore' }).status === 0;
const now = () => (process.env.LANDING_LOCK_NOW ? new Date(process.env.LANDING_LOCK_NOW) : new Date());

/** A green re-run whose only word from Autoland is older than it: wait this long for Autoland, then act on the word. */
export const NOTE_GRACE_MS = 30 * 60 * 1000;

/** Does QUEUE say "Trains: hold"? */
export const trainsHeld = (queue) => HOLD.test(String(queue ?? ''));

/** The set a train is made of, as one line: `branch@sha8 branch@sha8`, in list order. */
export const setKey = (landable) => landable.map((l) => `${l.branch}@${String(l.tip ?? '').slice(0, 8)}`).join(' ');

/** The sets the timer gave up on, from the lock's recent commit messages. */
export function redSets(messages) {
  return messages.flatMap((m) => String(m).split('\n')).map((l) => l.trim()).filter((l) => l.startsWith(SET_PREFIX)).map((l) => l.slice(SET_PREFIX.length).trim());
}

/** Ready to land entries from several QUEUE copies (main's first), one per branch: the first one seen. */
export function mergeEntries(queues) {
  const seen = new Set();
  const out = [];
  for (const q of queues) {
    for (const e of readyEntries(q)) {
      const key = e.branch ?? e.line;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(e);
    }
  }
  return out;
}

/**
 * What one look does. `hold`: QUEUE says "Trains: hold"; `lock`: parseLock's state; `run`: the latest CI push run on
 * the lock's train (the timer's own train only); `landable`: [{ branch, tip, greenAt }] in list order; `gaveUp`: the
 * set keys the timer gave up on; `now`: a Date. `tip`: the lock's train branch on origin (when known: a run for another
 * sha is waited out); `noteAt`: when Autoland's note was written (a Date, when known); `recover`: a recovery-only look
 * (the Autoland event): it never starts a train from the queue.
 * Returns { act, why }: 'none' and 'wait' change nothing; 'start' starts a train of `landable`; 'rerun' re-runs the
 * red train's failed jobs; 'giveup' frees the lock for good on that set (`fail`: the look ends red); 'restart' frees
 * the lock and looks again (main moved with code).
 */
export function timerDecision({ hold = false, lock, run = null, landable = [], gaveUp = [], now = new Date(), blame = null, tip = null, noteAt = null, recover = false }) {
  if (hold) return { act: 'none', why: 'docs/QUEUE.md says "Trains: hold"' };
  if (lock?.held && lock.holder !== TIMER_HOLDER) return { act: 'none', why: `${describeLock(lock, now)}: theirs goes first` };
  if (lock?.held) {
    const train = lock.train;
    if (!lock.note) {
      return { act: 'wait', why: `the timer's train ${train} is being checked (${run ? run.status : 'no run yet'}; held for ${lockAge(lock.at, now)}); Autoland lands it when green` };
    }
    if (run && tip && run.head_sha && run.head_sha !== tip) return { act: 'wait', why: `the latest CI run on ${train} is for ${String(run.head_sha).slice(0, 8)}, the train is at ${tip.slice(0, 8)}: waiting for its run` };
    if (run && run.status !== 'completed') return { act: 'wait', why: `the timer's train ${train} is running again (attempt ${run.run_attempt ?? '?'})` };
    // Autoland's word predates this attempt, and the attempt is green: Autoland lands it or says why (a hold, main
    // moved). Its note on the red attempt says nothing about this one.
    const started = run?.run_started_at ? new Date(run.run_started_at) : null;
    const ended = run?.updated_at ? new Date(run.updated_at) : null;
    if (run?.conclusion === 'success' && noteAt && started && noteAt < started && !(ended && now - ended >= NOTE_GRACE_MS)) {
      return { act: 'wait', why: `${train} is green on attempt ${run.run_attempt ?? '?'}, after Autoland's last word (${lock.note}): Autoland lands it or says why` };
    }
    if (/main moved with code/.test(lock.note)) return { act: 'restart', why: `main moved with code under ${train}: a new train` };
    const red = run && run.status === 'completed' && run.conclusion !== 'success';
    if (red && (run.run_attempt ?? 1) < 2) return { act: 'rerun', why: `${train} is red (${run.html_url ?? `run ${run.id}`}): its failed jobs run once more` };
    // Red twice: the policy of tools/ci/redTrain.mjs (`blame`: its implicated() for this run).
    if (red && blame?.act === 'drop') return { act: 'drop', branch: blame.branch, why: `${train} is red twice (${run.html_url ?? `run ${run.id}`}): ${blame.why}; dropping it, the rest go again` };
    if (red) return { act: 'giveup', fail: true, why: `${train} is red twice (${run.html_url ?? `run ${run.id}`})${blame?.why ? `: ${blame.why}` : ''}: a session drops or fixes the failing branch` };
    return { act: 'giveup', fail: true, why: `${train} wasn't landed: ${lock.note}` };
  }
  if (recover) return { act: 'none', why: `${lock?.held ? 'no train of the timer to recover' : 'the landing lock is free'}: a recovery look starts no train (the 30-minute look picks up the queue)` };
  if (!landable.length) return { act: 'none', why: 'nothing landable on Ready to land' };
  const key = setKey(landable);
  if (gaveUp.includes(key)) return { act: 'none', why: `this same set went red twice on a timer train and hasn't changed (${key}): fix or drop the failing branch, or run a train by hand` };
  if (landable.length >= MIN_BRANCHES) return { act: 'start', why: `${landable.length} branches are landable` };
  const oldest = Math.min(...landable.map((l) => (l.greenAt ? l.greenAt.getTime() : now.getTime())));
  const waited = now.getTime() - oldest;
  if (waited >= MAX_WAIT_MS) return { act: 'start', why: `${landable[0].branch} has waited ${lockAge(new Date(oldest), now)}` };
  return { act: 'wait', why: `${landable[0].branch} is the only landable branch and has waited ${lockAge(new Date(oldest), now)} of 2 h` };
}

/** The notes branches on origin that are ahead of main by docs only (they ride the train, last). */
function notesBranches() {
  gitOk(['fetch', '--quiet', '--no-tags', '--prune', 'origin', '+refs/heads/wip/notes-*:refs/remotes/origin/wip/notes-*']);
  const all = git(['for-each-ref', '--format=%(refname:strip=3)', 'refs/remotes/origin/wip/notes-*']).split('\n').filter(Boolean);
  return all.map((b) => {
    const ahead = Number(git(['rev-list', '--count', `origin/main..origin/${b}`]));
    const base = ahead ? git(['merge-base', 'origin/main', `origin/${b}`]) : null;
    const docsOnly = !!base && git(['diff', '--name-only', base, `origin/${b}`]).split('\n').filter(Boolean).every(isDocPath);
    return { branch: b, rides: ahead > 0 && docsOnly };
  });
}

const show = (ref) => {
  const r = spawnSync('git', ['show', ref], { cwd: ROOT, encoding: 'utf8' });
  return r.status === 0 ? r.stdout : '';
};

/** One run by id from GitHub, or null. */
function runById(id) {
  const r = spawnSync('gh', ['api', `repos/${slugOf()}/actions/runs/${id}`], { encoding: 'utf8' });
  if (r.status !== 0) return null;
  try {
    return JSON.parse(r.stdout);
  } catch {
    return null;
  }
}

function look({ dryRun, recover = false }) {
  const say = (line) => {
    console.log(line);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${line}\n\n`);
  };
  for (let round = 0; round < 2; round++) {
    git(['fetch', '--quiet', '--no-tags', 'origin', '+refs/heads/main:refs/remotes/origin/main']);
    const mainQueue = show('origin/main:docs/QUEUE.md');
    const hold = trainsHeld(mainQueue);
    const { tip: lockTip, state: lock } = readLock(ROOT);
    const at = now();
    const mine = lock.held && lock.holder === TIMER_HOLDER;
    // Only the first round is recovery-only: a drop or a restart goes on to a new train in the same look.
    const recoverOnly = recover && round === 0;
    let run = null;
    let tip = null;
    let noteAt = null;
    let landable = [];
    let notes = [];
    let gaveUp = [];
    let blame = null;
    let trained = [];
    if (!hold && mine) {
      run = latestRun(slugOf(), lock.train);
      if (lock.train && gitOk(['fetch', '--quiet', '--no-tags', 'origin', `+refs/heads/${lock.train}:refs/remotes/origin/${lock.train}`])) tip = git(['rev-parse', `refs/remotes/origin/${lock.train}`]);
      if (lock.note && lockTip) noteAt = new Date(git(['log', '-1', '--format=%cI', lockTip]));
    }
    if (!hold && mine && lock.note && run?.status === 'completed' && run.conclusion !== 'success' && (run.run_attempt ?? 1) >= 2) {
      trained = trainBranches(ROOT, lock.train);
      blame = implicated({ branches: trained, ...runFailures(slugOf(), run) });
    }
    if (!hold && !lock.held && !recoverOnly) {
      notes = notesBranches();
      const entries = mergeEntries([mainQueue, ...notes.map((n) => show(`origin/${n.branch}:docs/QUEUE.md`))]);
      const holds = readHolds(ROOT);
      if (holds.errors.length) {
        say(`Train timer: no train: the holds file doesn't read (${holds.errors.join('; ')}).`);
        return 1;
      }
      const lockLog = gitOk(['rev-parse', '--verify', '--quiet', `refs/remotes/origin/${LOCK_BRANCH}`]) ? git(['log', '-60', '--format=%B', `refs/remotes/origin/${LOCK_BRANCH}`]).split('\n') : [];
      for (const { entry, ok, why, greenAt, tip } of withHubRule(withDropped(applyHolds(checkReady(entries), holds.holds), droppedKeys(lockLog)), holds.holds)) {
        console.log(`${ok ? 'LANDABLE' : 'NOT YET '}  ${entry.branch ?? entry.line.slice(0, 60)}  ${why}`);
        if (ok && !landable.some((l) => l.branch === entry.branch)) landable.push({ branch: entry.branch, tip, greenAt });
      }
      gaveUp = redSets(lockLog);
    }
    const d = timerDecision({ hold, lock, run, landable, gaveUp, now: at, blame, tip, noteAt, recover: recoverOnly });
    say(`Train timer: ${d.act === 'none' || d.act === 'wait' ? 'nothing to do' : d.act}: ${d.why}.`);
    if (d.act === 'none' || d.act === 'wait') return 0;
    const names = [...landable.map((l) => l.branch), ...notes.filter((n) => n.rides).map((n) => n.branch)];
    if (d.act === 'start') {
      // The candidate first, unpushed: which branches merge and which conflict. What merges is the set: if the timer
      // gave up on exactly that (the rest of the list conflicts), it isn't tried again.
      let trial;
      try {
        trial = train(names, { push: false, skipConflicts: true });
      } catch (e) {
        say(`Train timer: no train: ${e.message}.`);
        return 0;
      }
      const key = setKey(landable.filter((l) => trial.merged.includes(l.branch)));
      if (!key || gaveUp.includes(key)) {
        say(key ? `Train timer: nothing to do: what merges is the set that went red twice on a timer train (${key}); the rest conflicts.` : 'Train timer: nothing to do: only notes merge, the landable branches conflict.');
        return 0;
      }
    }
    if (dryRun) {
      say('Dry run: nothing started, nothing changed.');
      return 0;
    }
    if (d.act === 'rerun') {
      // Once only: two looks close together (the event and the schedule) may both have read attempt 1 as red. The
      // run as GitHub has it now: going again, or a later attempt, means the other look re-ran it.
      const already = (r) => r && (r.status !== 'completed' || (r.run_attempt ?? 1) > (run.run_attempt ?? 1));
      if (already(runById(run.id))) {
        say(`Train timer: nothing to do: ${lock.train} is re-running already.`);
        return 0;
      }
      const r = spawnSync('gh', ['api', '-X', 'POST', `repos/${slugOf()}/actions/runs/${run.id}/rerun-failed-jobs`], { encoding: 'utf8', stdio: ['ignore', 'ignore', 'pipe'] });
      if (r.status !== 0) {
        if (already(runById(run.id))) {
          say(`Train timer: nothing to do: ${lock.train} is re-running already.`);
          return 0;
        }
        throw new Error(`re-running run ${run.id} failed: ${(r.stderr || '').trim()}`);
      }
      return 0;
    }
    if (d.act === 'drop') {
      const gone = trained.find((t) => t.branch === d.branch);
      freeLock(ROOT, { holder: TIMER_HOLDER, now: at, why: `freed by the train timer: ${d.why}\n${DROPPED_PREFIX} ${d.branch}@${String(gone?.tip ?? '').slice(0, 8)}\n` });
      say(`Freed the landing lock; ${d.branch} goes back to its owner.`);
      continue;
    }
    if (d.act === 'giveup' || d.act === 'restart') {
      // The set, so the same one isn't tried again: the branches the train merged, at the commits it merged.
      const set = d.act === 'giveup' && run?.conclusion && run.conclusion !== 'success' ? trainSet(lock.train) : '';
      freeLock(ROOT, { holder: TIMER_HOLDER, now: at, why: `freed by the train timer: ${d.why}${set ? `\n${SET_PREFIX} ${set}\n` : ''}` });
      say('Freed the landing lock.');
      if (d.act === 'giveup') return d.fail ? 1 : 0;
      continue;
    }
    // start
    const r = train(names, { push: true, holder: TIMER_HOLDER, skipConflicts: true });
    say(`Started ${r.branch} at ${r.sha.slice(0, 8)}: ${r.merged.join(', ')}.${r.skipped.length ? ` Left out (conflicts or holds; their owners merge main and re-check, or wait for the hold): ${r.skipped.map((s) => `${s.branch} (${s.held ?? s.files.join(', ')})`).join('; ')}.` : ''}`);
    return 0;
  }
  return 0;
}

/** The set key of a timer train on origin: what it merged ("Train: merge <branch>", the merge's second parent). */
function trainSet(trainBranch) {
  if (!gitOk(['fetch', '--quiet', '--no-tags', 'origin', `+refs/heads/${trainBranch}:refs/remotes/origin/${trainBranch}`])) return '';
  const lines = git(['log', '--first-parent', '--merges', '--reverse', '--format=%P%x09%s', `origin/main..origin/${trainBranch}`]).split('\n').filter(Boolean);
  const parts = [];
  for (const l of lines) {
    const [parents, subject] = l.split('\t');
    const m = /^Train: merge (\S+)$/.exec(subject ?? '');
    if (m && !/^wip\/notes-/.test(m[1])) parts.push({ branch: m[1], tip: parents.split(' ')[1] });
  }
  return setKey(parts);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  const unknown = args.find((a) => a !== '--dry-run' && a !== '--recover');
  if (unknown) {
    console.error(`trainTimer: unknown option ${unknown}`);
    process.exit(2);
  }
  try {
    process.exit(look({ dryRun: args.includes('--dry-run'), recover: args.includes('--recover') }));
  } catch (e) {
    console.error(`trainTimer: ${e.stderr?.toString() || e.message}`);
    process.exit(1);
  }
}
