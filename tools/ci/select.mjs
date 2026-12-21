// What a change needs from CI: the e2e flows and unit-test packages mapped (e2e/flowMap.mjs)
// from the files changed since the merge base with origin/main, and the e2e shards for them.
//
//   node tools/ci/select.mjs                  print the plan for this branch (committed + uncommitted changes)
//   node tools/ci/select.mjs --run            run the mapped e2e flows locally (pnpm e2e:changed); needs `pnpm build`
//   node tools/ci/select.mjs --run --all      … even when the change needs the full suite (otherwise a smoke set)
//   node tools/ci/select.mjs --github         CI: committed changes only, outputs to $GITHUB_OUTPUT, plan to the job summary
//   options: --base <ref> (default origin/main), --full (everything), --tour (the browser map tour too: nightly, v* tags,
//            Run workflow), --files a,b (instead of git)
//   CI, a push on top of a commit whose check run was red or cancelled (docs/PROCESS.md, "A push after a red run"):
//            --carry-base <sha> (that commit), --carry-passed <dir> (its run's e2e-timings-<i> artifacts and its
//            e2e-carried: the flows that passed there), --carried-out <file> (what this plan carried over, for the next)
//   --json-out <file>: the e2e plan as JSON too ({ base, files, full, reasons, flows, carried, shards }); the CI01 pilot
//            (tools/ci/altBase.mjs) compares two of them
//
// A change to e2e/run.mjs runs the flows it touches, not every flow (tools/ci/runFlows.mjs).
// A change to a bot measuring script (tools/bots/*.ts) runs typecheck and the bot unit tests (tools/ci/botTools.mjs).
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { FLOW_LISTS, FLOWS, RUN_FILE, selectForPaths, unitJobs, unitTestPaths } from '../../e2e/flowMap.mjs';
import { loadTimings, planShards, shardPlanMode, withNamedMaps } from '../../e2e/shards.mjs';
import { BOT_TOOL_TESTS, selectWithBotTools, unitJobsWith, unitPathsWith } from './botTools.mjs';
import { carriedFlows, passedIn } from './carry.mjs';
import { changedRunFlows } from './runFlows.mjs';

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(name);
const opt = (name) => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
};
const ROOT = new URL('../../', import.meta.url);
const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).trim();

/** Flows a local run uses when the change needs everything (CI runs the rest on the check branch). */
export const SMOKE = ['editor', 'offline', 'online', 'maps'];

/** Paths that differ between a commit and HEAD (a rename is its old path and its new one). */
const diffNames = (from) => git('diff', '--name-only', '--no-renames', from, 'HEAD').split('\n').filter(Boolean);

let mergeBase = null;
function changedFiles(base, withWorktree) {
  try {
    mergeBase = git('merge-base', 'HEAD', base);
  } catch {
    return null; // No common history (shallow clone, unknown base): the caller runs everything.
  }
  const files = new Set(diffNames(mergeBase));
  if (withWorktree) {
    for (const f of git('diff', '--name-only', 'HEAD').split('\n')) if (f) files.add(f);
    for (const f of git('ls-files', '--others', '--exclude-standard').split('\n')) if (f) files.add(f);
  }
  return [...files].sort();
}

/** The flows the runner's change since `ref` touches: { flows } or { full, reason } (tools/ci/runFlows.mjs). */
function runFlowsSince(ref) {
  let before = null;
  try {
    before = execFileSync('git', ['show', `${ref}:${RUN_FILE}`], { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {}
  return changedRunFlows(before, readFileSync(new URL(RUN_FILE, ROOT), 'utf8'), { flows: FLOWS, lists: FLOW_LISTS });
}
/** selectForPaths, the runner's change read by its flows where it can be. Returns the selection and that reading. */
function selectSince(ref, paths) {
  const run = ref && paths.includes(RUN_FILE) ? runFlowsSince(ref) : null;
  const s = selectWithBotTools(paths, (rest) => selectForPaths(rest, mapIds, { tour, runFlows: run && !run.full ? run.flows : null }));
  if (run?.full) s.reasons = s.reasons.map((r) => (r.startsWith(`${RUN_FILE}:`) ? `${RUN_FILE}: ${run.reason}` : r));
  return { sel: s, run };
}

const mapIds = readdirSync(new URL('maps/', ROOT)).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
const base = opt('--base') ?? 'origin/main';
const tour = flag('--tour');
const files = opt('--files') !== undefined ? opt('--files').split(',').filter(Boolean) : flag('--full') ? null : changedFiles(base, !flag('--github'));
const { sel, run } = files === null ? { sel: { ...selectForPaths(['package.json'], mapIds, { tour }), reasons: [flag('--full') ? 'asked for the full suite' : `no merge base with ${base}: everything`] }, run: null } : selectSince(mergeBase, files);

// A push on top of a commit whose check run was red (or cancelled): the flows that passed there, and that nothing
// changed since touches, aren't run again. Only the e2e flows: unit tests, perf and the rest run as planned above.
const carryBase = opt('--carry-base');
let carried = [];
let carryLine = '';
if (carryBase && files !== null && flag('--github')) {
  const short = carryBase.slice(0, 7);
  try {
    git('merge-base', '--is-ancestor', carryBase, 'HEAD');
    const since = selectSince(carryBase, diffNames(carryBase)).sel;
    carried = carriedFlows(sel, since, passedIn(opt('--carry-passed') ?? ''));
    if (since.full) carryLine = `nothing (the change since ${short} runs everything: ${since.reasons[0]})`;
    else carryLine = carried.length ? `${carried.length} flows passed on ${short} and nothing since touches them: ${carried.join(', ')}` : `nothing (no flow that passed on ${short} is left untouched)`;
  } catch {
    carryLine = `nothing (${short} isn't an ancestor of this commit)`;
  }
}
const toRun = sel.flows.filter((f) => !carried.includes(f));
const timings = withNamedMaps(loadTimings(), sel.maps);
// CI-SCHED-a (docs/ci/2026-12-21-shard-trial.md): the whole suite, nothing carried over, may use the trial's plan.
const fullPlan = sel.full && !carried.length;
const planMode = shardPlanMode({ full: fullPlan });
const shards = planShards(toRun, timings, { order: FLOWS, full: fullPlan });
const matrix = shards.map((s, i) => ({ index: i + 1, of: shards.length, flows: s.flows.join(','), seconds: Math.round(s.seconds), maps: s.flows.includes('maps') ? sel.maps.join(',') : '' }));
const units = unitJobsWith(sel, unitJobs(sel.unit));
const unitPaths = sel.unit === 'all' ? [] : unitPathsWith(sel, unitTestPaths(sel.unit));

const lines = [
  `Changed files: ${files === null ? '(not compared)' : files.length}`,
  `Full suite: ${sel.full ? 'yes' : 'no'}${sel.reasons.length ? ` (${sel.reasons.slice(0, 5).join('; ')}${sel.reasons.length > 5 ? '; …' : ''})` : ''}`,
  `Unit tests: ${sel.unit === 'all' ? 'all' : [...sel.unit, ...(sel.botToolTests ? [`the bot unit tests (${BOT_TOOL_TESTS}*; ${sel.botTools.join(', ')})`] : [])].join(', ') || 'none'}${units.length ? ` (${units.length} jobs)` : ''}`,
  ...(run && !run.full ? [`${RUN_FILE}: the flows its change touches (${run.flows.length}): ${run.flows.join(', ') || 'none'}`] : []),
  ...(carryLine ? [`Carried over from the earlier run: ${carryLine}`] : []),
  `E2E flows (${toRun.length}): ${toRun.join(', ') || 'none'}${sel.maps.length ? ` (map tour of ${sel.maps.join(', ')} only)` : ''}`,
  `Browser map tour: ${tour ? 'yes (all parts)' : sel.maps.length ? `the changed maps (${sel.maps.join(', ')})` : 'no (nightly, v* tags and Run workflow)'}`,
  `Perf budget check: ${sel.perf ? 'yes' : 'no'}`,
  `MapMaker times check (pnpm perf:mapmaker): ${sel.mapmaker ? 'yes' : 'no'}`,
  `Bot scorecard check (pnpm bot-report --check): ${sel.bots ? 'yes' : 'no'}`,
  ...(toRun.length ? [`Shard plan: ${planMode.line}`] : []),
  ...matrix.map((s, i) => `  shard ${s.index}/${s.of} (~${Math.round(s.seconds / 60)} min${shards[i].reserve ? `, +${Math.round(shards[i].reserve / 60)} min retry reserve` : ''}): ${s.flows}`),
];
console.log(lines.join('\n'));
if (opt('--json-out')) {
  mkdirSync(dirname(opt('--json-out')), { recursive: true });
  writeFileSync(opt('--json-out'), `${JSON.stringify({ base, mergeBase, files, full: sel.full, reasons: sel.reasons, flows: toRun, carried, maps: sel.maps, shards: matrix }, null, 2)}\n`);
}

if (flag('--github')) {
  const out = process.env.GITHUB_OUTPUT;
  const kv = {
    full: String(sel.full),
    e2e: String(toRun.length > 0),
    flows: toRun.join(','),
    shards: JSON.stringify(matrix),
    // 'all', 'none', or the vitest paths to run.
    unit: sel.unit === 'all' ? 'all' : unitPaths.length ? unitPaths.join(' ') : 'none',
    // The unit-test jobs' matrix: [{ name, args }] (vitest arguments).
    unit_jobs: JSON.stringify(units),
    perf: String(sel.perf),
    // The perf job's checks: the draw-call budget, mass casualty and St. Jasper's draws at High (render code), MapMaker's
    // times (the editor).
    perf_checks: JSON.stringify([...(sel.perf ? ['budget', 'mass', 'stjaspers'] : []), ...(sel.mapmaker ? ['mapmaker'] : [])]),
    // The bot scorecard's quick check (pnpm bot-report --check): a change to the bots, navigation, the sim or its modes.
    bots: String(sel.bots),
    docs_only: String(sel.docsOnly),
  };
  if (out) appendFileSync(out, Object.entries(kv).map(([k, v]) => `${k}=${v}\n`).join(''));
  else console.log(kv);
  // For the next push's plan, should this run go red too: what it took over, so it isn't run again then either.
  const carriedOut = opt('--carried-out');
  if (carriedOut && carried.length) {
    mkdirSync(dirname(carriedOut), { recursive: true });
    writeFileSync(carriedOut, `${JSON.stringify({ base: carryBase, carried }, null, 2)}\n`);
  }
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### CI plan\n\n${lines.map((l) => `- ${l.trim()}`).join('\n')}\n`);
}

if (flag('--run')) {
  let flows = toRun;
  if (sel.full && !flag('--all')) {
    console.log(`\nThis change needs the full suite: CI runs it on the check branch. Running the smoke set here (${SMOKE.join(', ')}); --all runs everything.`);
    flows = SMOKE;
  }
  if (!flows.length) {
    console.log('\nNo e2e flows map to these changes.');
    process.exit(0);
  }
  const r = spawnSync('node', ['e2e/run.mjs'], { cwd: ROOT, stdio: 'inherit', env: { ...process.env, E2E_ONLY: flows.join(','), ...(sel.maps.length ? { E2E_MAPS: sel.maps.join(',') } : {}) } });
  process.exit(r.status ?? 1);
}
