// What to do with a red train, the same for a session's train and the timer's (GPT's CI audit, CI05; docs/PROCESS.md,
// "A red train: one policy").
//
//   1. First red attempt: re-run the failed jobs once (the one re-run a known transient gets).
//   2. Red again: find the implicated branch. A branch is implicated when its own change (its diff from the train's
//      base, e2e/flowMap.mjs's rules) selects a flow that failed. Exactly one implicated branch, and nothing but e2e
//      flows failed: drop that branch and check the rest together again. Anything else (no branch or several
//      implicated, a unit/build/perf job red, no failed flow named) is for the lane leads to review: nothing is dropped
//      by guess.
//
// The timer acts on it by itself (tools/ci/trainTimer.mjs); a session asks with `train.mjs --after-red --holder X`
// (and `--apply` to do it). Tested in tools/ci/test/redTrain.test.mjs.
import { execFileSync, spawnSync } from 'node:child_process';
import { selectForPaths } from '../../e2e/flowMap.mjs';

/**
 * The flows the failed e2e jobs name, from their annotations: [{ path, title, annotation_level }] (GitHub's check-run
 * annotations). e2e/annotate.mjs's titles (`e2e <flow> FAILED (shard i/n)`) and the older ones (`e2e <flow>`); the
 * retry warnings and the runner's own `e2e run` error are not flows.
 */
export function failedFlowsOf(annotations) {
  const out = new Set();
  for (const a of annotations ?? []) {
    if (a.annotation_level && a.annotation_level !== 'failure') continue;
    const m = /^e2e (\S+)(?: FAILED\b.*)?$/.exec(String(a.title ?? '').trim());
    if (m && m[1] !== 'run') out.add(m[1]);
  }
  return [...out].sort();
}

/**
 * Which branches a red train's failures point at. `branches`: [{ branch, paths }] (each branch's own changed paths);
 * `failedFlows`: flow names; `otherJobs`: names of failed jobs that aren't e2e shards.
 * Returns { act: 'drop', branch, why } or { act: 'review', why, implicated }.
 */
export function implicated({ branches, failedFlows = [], otherJobs = [] }) {
  if (otherJobs.length) return { act: 'review', implicated: [], why: `jobs other than e2e failed (${otherJobs.join(', ')}): the leads review which branch` };
  if (!failedFlows.length) return { act: 'review', implicated: [], why: 'no failed flow is named (no annotations): the leads review the run' };
  const hits = branches
    .map(({ branch, paths }) => {
      const sel = selectForPaths(paths);
      return { branch, flows: failedFlows.filter((f) => sel.flows.includes(f)) };
    })
    .filter((h) => h.flows.length);
  if (hits.length === 1) return { act: 'drop', branch: hits[0].branch, implicated: hits, why: `only ${hits[0].branch}'s change selects the failed flow${hits[0].flows.length > 1 ? 's' : ''} ${hits[0].flows.join(', ')}` };
  if (!hits.length) return { act: 'review', implicated: [], why: `no branch's own change selects ${failedFlows.join(', ')}: a shared failure (the leads review it; nothing dropped)` };
  return { act: 'review', implicated: hits, why: `several branches select the failed flows (${hits.map((h) => `${h.branch}: ${h.flows.join(', ')}`).join('; ')}): the leads review it` };
}

/**
 * The step for a completed red train run (`run`: GitHub's run object). Returns { act: 'rerun' | 'drop' | 'review',
 * why, branch? }; 'wait' while it runs, 'none' when it is green.
 */
export function redTrainStep({ run, branches = [], failedFlows = [], otherJobs = [] }) {
  if (!run) return { act: 'wait', why: 'no run yet' };
  if (run.status !== 'completed') return { act: 'wait', why: `the run is ${run.status} (attempt ${run.run_attempt ?? 1})` };
  if (run.conclusion === 'success') return { act: 'none', why: 'the run is green' };
  if ((run.run_attempt ?? 1) < 2) return { act: 'rerun', why: `red on attempt ${run.run_attempt ?? 1}: its failed jobs run once more (one re-run of a known transient)` };
  return implicated({ branches, failedFlows, otherJobs });
}

// --- GitHub and git: what a red train run says, and what the train merged ---


/** The lock line that records a branch dropped from a red train, so it doesn't ride again at the same commit. */
export const DROPPED_PREFIX = 'Dropped:';

/** The `branch@sha8` keys dropped from red trains, from the lock's recent commit messages. */
export function droppedKeys(messages) {
  return messages.flatMap((m) => String(m).split('\n')).map((l) => l.trim()).filter((l) => l.startsWith(DROPPED_PREFIX)).map((l) => l.slice(DROPPED_PREFIX.length).trim().split(/\s+/)[0]);
}

const ghJson = (path) => {
  const r = spawnSync('gh', ['api', path], { encoding: 'utf8' });
  if (r.status !== 0) return null;
  try {
    return JSON.parse(r.stdout);
  } catch {
    return null;
  }
};

/** A completed run's latest attempt, read: { failedFlows, otherJobs } (unknown when GitHub doesn't answer: both empty). */
export function runFailures(slug, run) {
  const jobs = ghJson(`repos/${slug}/actions/runs/${run.id}/attempts/${run.run_attempt ?? 1}/jobs?per_page=100`)?.jobs ?? [];
  const failed = jobs.filter((j) => j.conclusion === 'failure' || j.conclusion === 'timed_out');
  const flows = new Set();
  const otherJobs = [];
  for (const j of failed) {
    if (!/^e2e \(/.test(j.name ?? '')) {
      otherJobs.push(j.name);
      continue;
    }
    const named = failedFlowsOf(ghJson(`repos/${slug}/check-runs/${j.id}/annotations?per_page=100`) ?? []);
    // An e2e shard red with no flow named (a setup step, the site didn't start): not a flow's failure.
    if (!named.length) otherJobs.push(j.name);
    for (const f of named) flows.add(f);
  }
  return { failedFlows: [...flows].sort(), otherJobs };
}

/**
 * What a train branch merged ("Train: merge <branch>" on its first-parent line), notes branches left out:
 * [{ branch, tip, paths }], `paths`: that branch's own change (from its merge base with the train's base).
 */
export function trainBranches(root, trainBranch) {
  const git = (args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 << 20 }).trim();
  if (spawnSync('git', ['fetch', '--quiet', '--no-tags', 'origin', `+refs/heads/${trainBranch}:refs/remotes/origin/${trainBranch}`], { cwd: root }).status !== 0) return [];
  const lines = git(['log', '--first-parent', '--merges', '--reverse', '--format=%P%x09%s', `refs/remotes/origin/main..refs/remotes/origin/${trainBranch}`]).split('\n').filter(Boolean);
  const base = lines.length ? lines[0].split('\t')[0].split(' ')[0] : null;
  const out = [];
  for (const l of lines) {
    const [parents, subject] = l.split('\t');
    const m = /^Train: merge (\S+)$/.exec(subject ?? '');
    if (!m || /^wip\/notes-/.test(m[1])) continue;
    const tip = parents.split(' ')[1];
    const from = git(['merge-base', base, tip]);
    out.push({ branch: m[1], tip, paths: git(['diff', '--name-only', '--no-renames', from, tip]).split('\n').filter(Boolean) });
  }
  return out;
}

/** The notes branches a train merged (they ride again in its replacement). */
export function trainNotes(root, trainBranch) {
  const out = spawnSync('git', ['log', '--first-parent', '--merges', '--format=%s', `refs/remotes/origin/main..refs/remotes/origin/${trainBranch}`], { cwd: root, encoding: 'utf8' }).stdout ?? '';
  return out.split('\n').map((s) => /^Train: merge (wip\/notes-\S+)$/.exec(s)?.[1]).filter(Boolean).reverse();
}
