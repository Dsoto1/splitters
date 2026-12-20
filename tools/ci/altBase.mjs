#!/usr/bin/env node
// CI01 pilot (GPT's CI audit; docs/ci/2026-12-15-throughput-trial.md): log only, no execution change.
//
// On a single-branch check (a check/ branch, not a train), the plan job compares the change against the nearest
// earlier first-parent commit that went green on a check branch. On a branch that merged main, that is often the
// branch's own older commit, and the diff then holds everything main gained meanwhile (the camera check: 79 files,
// 106 flows; against main, 1 file and 6 flows). This computes the e2e plan against the newest green main commit that
// is a strict ancestor of the head, with the same selector, flow map and shard planner (the same select.mjs run with
// another --base), and prints it beside the real plan in the plan job's log and summary. The real plan still runs.
//
//   node tools/ci/altBase.mjs --real <plan.json> [--alt-base <sha> | --why <no alternative, because>] [--out <alt.json>]
//
// Full fallback (the alternative is "everything", printed as such) on any ambiguity: no green main commit under the
// head within the window, GitHub not answering, an unknown sha, a merge base that isn't the alternative itself, or a
// change since the alternative to the selection rules themselves (the selector, the flow map, the shard planner, the
// runner's flow reader, the workflow). Only e2e flows are compared: unit tests, perf, bots and MapMaker keep the real
// plan (GPT: a global base change would also drop those).
//
// Tested in tools/ci/test/altBase.test.mjs (both parent orders, competing green shas, renames, rule changes).
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** How far back main's first-parent line is searched for a green commit under the head. */
export const WINDOW = 30;
/** The files whose change makes two plans incomparable (the rules themselves). */
export const RULE_FILES = ['tools/ci/select.mjs', 'e2e/flowMap.mjs', 'e2e/shards.mjs', 'tools/ci/runFlows.mjs', 'tools/ci/carry.mjs', 'tools/ci/botTools.mjs', '.github/workflows/ci.yml'];

/** Is this push a single-branch check (the pilot's only case)? */
export const singleBranchCheck = (ref, event = 'push') => event === 'push' && /^refs\/heads\/check\//.test(ref ?? '') && !/^refs\/heads\/check\/train-/.test(ref);

/**
 * The alternative base: the newest of `mainShas` (main's first-parent line, newest first) that is a strict ancestor of
 * the head (`isAncestor(sha)`, sha ≠ head) and green (`isGreen(sha)`: a successful CI run for that commit, on main or
 * a check branch). Both may be async. Returns { base } or { full: true, why }.
 */
export async function pickAltBase({ head, mainShas, isAncestor, isGreen, window = WINDOW }) {
  if (!mainShas?.length) return { full: true, why: 'no main history to compare against' };
  let underHead = 0;
  for (const sha of mainShas.slice(0, window)) {
    if (sha === head) continue;
    if (!(await isAncestor(sha))) continue;
    underHead++;
    const green = await isGreen(sha);
    if (green === null) return { full: true, why: `GitHub didn't say whether ${sha.slice(0, 8)} is green` };
    if (green) return { base: sha, why: `${sha.slice(0, 8)}: the newest green main commit under the head` };
  }
  return { full: true, why: underHead ? `none of the ${underHead} main commits under the head in the last ${window} is green` : `no main commit in the last ${window} is under the head` };
}

/** The rule files a set of changed paths touches (renames count both paths, as select.mjs's --no-renames gives them). */
export const rulesChanged = (paths) => paths.filter((p) => RULE_FILES.includes(p));

/** Estimated seconds: the longest shard and the sum. */
const cost = (shards) => ({ longest: Math.max(0, ...shards.map((s) => s.seconds ?? 0)), sum: shards.reduce((a, s) => a + (s.seconds ?? 0), 0) });

/**
 * The comparison's lines (log and summary). `real`, `alt`: select.mjs --json-out plans (alt null: the fallback,
 * `why` says why).
 */
export function compareLines(real, alt, why = '') {
  const r = cost(real.shards);
  const lines = [`Real plan: base ${String(real.mergeBase ?? real.base).slice(0, 8)}, ${real.files?.length ?? '?'} files, ${real.flows.length} flows${real.carried?.length ? ` (+${real.carried.length} carried over)` : ''}, ${real.shards.length} shards, longest ~${Math.round(r.longest)} s, sum ~${Math.round(r.sum)} s`];
  if (!alt) {
    lines.push(`Against the newest green main: full fallback (${why}): the same as the real plan or more; nothing to gain here.`);
    return lines;
  }
  const a = cost(alt.shards);
  // Carried flows ran (or passed) already; compare what each plan would run, carry left aside on both sides.
  const realAll = new Set([...real.flows, ...(real.carried ?? [])]);
  const altAll = new Set(alt.flows);
  const dropped = [...realAll].filter((f) => !altAll.has(f));
  const added = [...altAll].filter((f) => !realAll.has(f));
  lines.push(`Against the newest green main: base ${String(alt.mergeBase ?? alt.base).slice(0, 8)}, ${alt.files?.length ?? '?'} files, ${alt.flows.length} flows${alt.full ? ' (full suite)' : ''}, ${alt.shards.length} shards, longest ~${Math.round(a.longest)} s, sum ~${Math.round(a.sum)} s`);
  lines.push(`Difference: ${dropped.length} flows the alternative would not run${dropped.length ? ` (${dropped.slice(0, 20).join(', ')}${dropped.length > 20 ? ', …' : ''})` : ''}; ${added.length} it would add${added.length ? ` (${added.join(', ')})` : ''}; sum ${Math.round(a.sum - r.sum) >= 0 ? '+' : ''}${Math.round(a.sum - r.sum)} s`);
  lines.push('Log only (CI01 pilot): the real plan runs. A flow that fails in this run but is missing from the alternative is a missed failure: note it in docs/ci/2026-12-15-throughput-trial.md.');
  return lines;
}

/** select.mjs's plan against `base`, as JSON (the same selector, flow map and shard planner). */
function planAgainst(root, base) {
  const out = join(mkdtempSync(join(tmpdir(), 'altplan-')), 'alt.json');
  const env = { ...process.env };
  delete env.GITHUB_OUTPUT;
  delete env.GITHUB_STEP_SUMMARY;
  const r = spawnSync('node', ['tools/ci/select.mjs', '--github', '--base', base, '--json-out', out], { cwd: root, env, encoding: 'utf8', maxBuffer: 64 << 20 });
  if (r.status !== 0) throw new Error(`select.mjs against ${base.slice(0, 8)} failed: ${(r.stderr || r.stdout).trim().split('\n').pop()}`);
  return JSON.parse(readFileSync(out, 'utf8'));
}

/** The alternative plan, or { fallback: why }. */
export function altPlan(root, altBase) {
  const git = (args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 << 20 }).trim();
  const ok = (args) => spawnSync('git', args, { cwd: root, stdio: 'ignore' }).status === 0;
  if (!ok(['cat-file', '-e', `${altBase}^{commit}`])) return { fallback: `${altBase.slice(0, 8)} is not a known commit` };
  if (!ok(['merge-base', '--is-ancestor', altBase, 'HEAD'])) return { fallback: `${altBase.slice(0, 8)} is not under the head` };
  if (git(['rev-parse', 'HEAD']) === git(['rev-parse', `${altBase}^{commit}`])) return { fallback: 'the head is that commit' };
  const paths = git(['diff', '--name-only', '--no-renames', altBase, 'HEAD']).split('\n').filter(Boolean);
  const rules = rulesChanged(paths);
  if (rules.length) return { fallback: `the selection rules changed since ${altBase.slice(0, 8)} (${rules.join(', ')})` };
  const plan = planAgainst(root, altBase);
  if (plan.mergeBase !== git(['rev-parse', `${altBase}^{commit}`])) return { fallback: `the merge base came out as ${String(plan.mergeBase).slice(0, 8)}, not ${altBase.slice(0, 8)}` };
  return { plan };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const argv = process.argv.slice(2);
  const opt = (n) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : undefined);
  const root = process.env.ALT_ROOT || fileURLToPath(new URL('../../', import.meta.url));
  const say = (lines) => {
    console.log(lines.join('\n'));
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### CI01 pilot: the plan against the newest green main (log only)\n\n${lines.map((l) => `- ${l}`).join('\n')}\n\n`);
  };
  try {
    const real = JSON.parse(readFileSync(opt('--real'), 'utf8'));
    const base = opt('--alt-base');
    if (!base) say(compareLines(real, null, opt('--why') || 'no green main commit found'));
    else {
      const r = altPlan(root, base);
      say(compareLines(real, r.plan ?? null, r.fallback));
    }
  } catch (e) {
    // Never fails the plan: the pilot only logs.
    say([`CI01 pilot: no comparison (${e.message.split('\n')[0]})`]);
  }
}
