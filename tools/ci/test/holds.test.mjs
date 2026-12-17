// Holds (tools/ci/holds.mjs, docs/ci/holds.json) and the red-train policy (tools/ci/redTrain.mjs): the rules, and
// fixtures on scratch repositories for a held branch in the ready list, a dependent (listed and not), a hold removed,
// a hold on a notes branch, main moving, and Autoland refusing a green train that holds a held commit.
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { applyHolds, effectiveHolds, holdOn, parseHolds } from '../holds.mjs';
import { droppedKeys, failedFlowsOf, implicated, redTrainStep } from '../redTrain.mjs';
import { TIMER_HOLDER, timerDecision } from '../trainTimer.mjs';
import { autoland } from '../autoland.mjs';

const file = (...holds) => JSON.stringify({ holds });
const waterfalls = { branch: 'wip/terrain-waterfalls', sha: '67d720c68', dependents: ['wip/lake-card', 'abcdef123'], reason: 'v77 collides', next: 'renumber to v79', owner: 'map rework', since: '2026-12-15' };

describe('the holds file', () => {
  it('reads holds, and refuses one it cannot trust', () => {
    const { holds, errors } = parseHolds(file(waterfalls));
    expect(errors).toEqual([]);
    expect(holds[0]).toMatchObject({ branch: 'wip/terrain-waterfalls', sha: '67d720c68', dependents: ['wip/lake-card', 'abcdef123'] });
    expect(parseHolds('').holds).toEqual([]);
    expect(parseHolds('{').errors[0]).toMatch(/not JSON/);
    expect(parseHolds(file({ reason: 'x' })).errors[0]).toMatch(/no branch and no sha/);
    expect(parseHolds(file({ branch: 'wip/a' })).errors[0]).toMatch(/no reason/);
    expect(parseHolds(file({ branch: 'main', reason: 'x' })).errors[0]).toMatch(/not a wip/);
    expect(parseHolds(file({ branch: 'wip/a', reason: 'x', dependents: ['main'] })).errors[0]).toMatch(/neither/);
  });

  it('names a held branch, its sha, and its dependents (by branch or sha)', () => {
    const { holds } = parseHolds(file(waterfalls));
    expect(holdOn(holds, { branch: 'wip/terrain-waterfalls' })).toMatchObject({ as: 'held', why: expect.stringMatching(/^held: v77 collides; next: renumber to v79; owner: map rework; since 2026-12-15/) });
    expect(holdOn(holds, { branch: 'wip/other', sha: '67d720c68d59f66bc67b583d217cf54acde76ed5' })?.as).toBe('held');
    expect(holdOn(holds, { branch: 'wip/lake-card' })).toMatchObject({ as: 'dependent', why: expect.stringMatching(/depends on held wip\/terrain-waterfalls/) });
    expect(holdOn(holds, { branch: 'wip/x', tip: 'abcdef1234567' })?.as).toBe('dependent');
    expect(holdOn(holds, { branch: 'wip/terrain' })).toBeNull();
  });

  it('turns a held entry in the ready list NOT YET, the others stay landable', () => {
    const { holds } = parseHolds(file(waterfalls));
    const r = applyHolds([{ entry: { branch: 'wip/terrain-waterfalls', sha: '67d720c68' }, ok: true, why: 'green' }, { entry: { branch: 'wip/b', sha: '1234567' }, ok: true, why: 'green' }, { entry: { branch: 'wip/lake-card', sha: '7654321' }, ok: false, why: 'red' }], holds);
    expect(r.map((x) => [x.entry.branch, x.ok])).toEqual([['wip/terrain-waterfalls', false], ['wip/b', true], ['wip/lake-card', false]]);
    expect(r[0].why).toMatch(/^held:/);
    expect(r[2].why).toBe('red');
  });

  it("counts main's holds and those a notes branch added; not one a notes branch only still carries after main took it off", () => {
    const a = { branch: 'wip/a', reason: 'a' };
    const b = { branch: 'wip/b', reason: 'b' };
    // main took a off; the notes branch left main before that (its base had a) and added b.
    const e = effectiveHolds(file(), [{ branch: 'wip/notes-lead', text: file(a, b), baseText: file(a) }]);
    expect(e.holds.map((h) => [h.branch, h.from])).toEqual([['wip/b', 'wip/notes-lead']]);
    expect(effectiveHolds(file(a), []).holds.map((h) => h.branch)).toEqual(['wip/a']);
    expect(effectiveHolds(file(), [{ branch: 'wip/notes-b', text: '{', baseText: '' }]).errors[0]).toMatch(/on wip\/notes-b is not JSON/);
  });
});

describe('a red train: one policy for the timer and a session', () => {
  const branches = [
    { branch: 'wip/split', paths: ['e2e/run.mjs'] },
    { branch: 'wip/server', paths: ['packages/server/src/hub.ts'] },
    { branch: 'wip/docs', paths: ['docs/x.md'] },
  ];
  const red = (attempt) => ({ id: 1, status: 'completed', conclusion: 'failure', run_attempt: attempt });

  it('re-runs once, then drops only the one branch whose change selects the failed flow', () => {
    expect(redTrainStep({ run: red(1), branches, failedFlows: ['hostgame'] }).act).toBe('rerun');
    expect(redTrainStep({ run: { ...red(2), status: 'in_progress' } }).act).toBe('wait');
    expect(redTrainStep({ run: { ...red(2), conclusion: 'success' } }).act).toBe('none');
    // hostgame: the server branch's rule selects it, and the runner change (no runFlows here) selects every flow.
    expect(redTrainStep({ run: red(2), branches: branches.slice(1), failedFlows: ['hostgame'] })).toMatchObject({ act: 'drop', branch: 'wip/server' });
  });

  it('sends everything else to the leads: several branches, none, a unit job, no flow named', () => {
    expect(implicated({ branches, failedFlows: ['hostgame'] })).toMatchObject({ act: 'review', why: expect.stringMatching(/several branches/) });
    expect(implicated({ branches: [branches[2]], failedFlows: ['hostgame'] })).toMatchObject({ act: 'review', why: expect.stringMatching(/shared failure/) });
    expect(implicated({ branches, failedFlows: ['hostgame'], otherJobs: ['unit (server)'] })).toMatchObject({ act: 'review', why: expect.stringMatching(/other than e2e/) });
    expect(implicated({ branches, failedFlows: [] }).act).toBe('review');
  });

  it("reads the failed flows from the e2e jobs' annotations, old and new titles, not retries", () => {
    expect(failedFlowsOf([
      { title: 'e2e splitscreen9 FAILED (shard 3/16)', annotation_level: 'failure' },
      { title: 'e2e offline', annotation_level: 'failure' },
      { title: 'e2e arsenal retrying (shard 2/16)', annotation_level: 'warning' },
      { title: 'e2e run', annotation_level: 'failure' },
    ])).toEqual(['offline', 'splitscreen9']);
    expect(droppedKeys(['free\n\nWas: x; freed by the train timer: red\nDropped: wip/a@abcdef12\n, 2026.'])).toEqual(['wip/a@abcdef12']);
  });

  it('the timer drops on the same evidence, and gives up otherwise', () => {
    const lock = { held: true, holder: TIMER_HOLDER, train: 'check/train-1', at: new Date(), note: 'the latest CI run ended failure' };
    expect(timerDecision({ lock, run: red(2), blame: { act: 'drop', branch: 'wip/server', why: 'only wip/server…' } })).toMatchObject({ act: 'drop', branch: 'wip/server' });
    expect(timerDecision({ lock, run: red(2), blame: { act: 'review', why: 'several branches' } })).toMatchObject({ act: 'giveup', fail: true, why: expect.stringMatching(/several branches/) });
    expect(timerDecision({ lock, run: red(1), blame: null }).act).toBe('rerun');
  });
});

describe('holds on scratch repositories', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'holds-test-'));
  afterAll(() => rmSync(tmp, { recursive: true, force: true }));
  const origin = join(tmp, 'origin.git');
  const clone = join(tmp, 'clone');
  const bin = join(tmp, 'bin');
  const api = join(tmp, 'api.json');
  mkdirSync(join(tmp, 'tmp'));
  const git = (cwd, ...x) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...x], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  mkdirSync(bin);
  writeFileSync(join(bin, 'gh'), `#!/usr/bin/env node
const fs = require('node:fs');
const path = process.argv[process.argv.length - 1];
if (process.argv.includes('POST')) process.exit(0);
const table = JSON.parse(fs.readFileSync(${JSON.stringify(api)}, 'utf8'));
const key = Object.keys(table).filter((k) => path.includes(k)).sort((x, y) => y.length - x.length)[0];
if (!key) process.exit(1);
process.stdout.write(JSON.stringify(table[key]));
`);
  chmodSync(join(bin, 'gh'), 0o755);
  const env = { ...process.env, TMPDIR: join(tmp, 'tmp'), PATH: `${bin}:${process.env.PATH}`, TRAIN_ROOT: clone, GH_REPO: 'o/r', LANDING_LOCK_NOW: '2026-12-15T16:00:00Z', GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.invalid', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.invalid' };
  const cli = (script, ...x) => spawnSync('node', [new URL(`../${script}`, import.meta.url).pathname, ...x], { cwd: clone, env, encoding: 'utf8' });

  git(tmp, 'init', '-q', '--bare', '-b', 'main', origin);
  git(tmp, 'clone', '-q', origin, clone);
  mkdirSync(join(clone, 'docs/ci'), { recursive: true });
  for (const [f, t] of Object.entries({ 'a.txt': 'a\n', 'b.txt': 'b\n', 'c.txt': 'c\n', 'docs/QUEUE.md': '# Q\n\n## Ready to land\n\n## Done\n' })) writeFileSync(join(clone, f), t);
  git(clone, 'add', '-A');
  git(clone, 'commit', '-qm', 'base');
  git(clone, 'push', '-q', 'origin', 'HEAD:main');
  const commitOn = (ref, name, files, msg = name) => {
    git(clone, 'fetch', '-q', 'origin');
    git(clone, 'checkout', '-q', '-B', `tmp-${name.replace(/\//g, '-')}`, ref);
    for (const [f, t] of Object.entries(files)) writeFileSync(join(clone, f), t);
    git(clone, 'add', '-A');
    git(clone, 'commit', '-qm', msg);
    git(clone, 'push', '-q', '--force', 'origin', `HEAD:refs/heads/${name}`);
    const sha = git(clone, 'rev-parse', 'HEAD');
    git(clone, 'checkout', '-q', '--detach', 'origin/main');
    return sha;
  };
  const setMainHolds = (...holds) => commitOn('origin/main', 'main', { 'docs/ci/holds.json': file(...holds) }, 'holds');
  const held = commitOn('origin/main', 'wip/held', { 'a.txt': 'a held\n' });
  const free = commitOn('origin/main', 'wip/free', { 'b.txt': 'b free\n' });
  // Built on the held branch, and not listed as its dependent: the train must still keep it out.
  const rider = commitOn('origin/wip/held', 'wip/rider', { 'c.txt': 'c rider\n' });
  const listed = commitOn('origin/main', 'wip/listed', { 'c.txt': 'c listed\n' });
  const hold = { branch: 'wip/held', dependents: ['wip/listed'], reason: 'format collision', next: 'renumber', owner: 'lane B', since: '2026-12-15' };

  const runs = {};
  const serve = () => {
    const table = {};
    for (const r of Object.values(runs)) {
      table[`actions/runs/${r.id}`] = r;
      table[`runs?branch=${encodeURIComponent(r.head_branch)}&`] = { workflow_runs: [r] };
    }
    writeFileSync(api, JSON.stringify(table));
  };
  const green = (id, sha, branch) => (runs[id] = { id, head_sha: sha, head_branch: branch, status: 'completed', conclusion: 'success', updated_at: '2026-12-15T15:50:00Z', run_attempt: 1, html_url: `u/${id}` });
  green(47000000001, held, 'check/held');
  green(47000000002, free, 'check/free');
  green(47000000003, listed, 'check/listed');
  serve();
  const entry = (b, s, id) => `- \`${b}\` · ${s.slice(0, 9)} · ${id}`;
  commitOn('origin/main', 'main', { 'docs/QUEUE.md': `# Q\n\n## Ready to land\n${entry('wip/held', held, 47000000001)}\n${entry('wip/free', free, 47000000002)}\n${entry('wip/listed', listed, 47000000003)}\n\n## Done\n` }, 'ready');

  it('a held branch and a listed dependent in the ready list: NOT YET with the reason; the others landable', () => {
    setMainHolds(hold);
    const r = cli('train.mjs', '--ready');
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/NOT YET\s+wip\/held {2}held: format collision; next: renumber; owner: lane B/);
    expect(r.stdout).toMatch(/NOT YET\s+wip\/listed {2}depends on held wip\/held/);
    expect(r.stdout).toMatch(/Landable, in list order: wip\/free\n/);
  });

  it('a train by hand refuses a held branch, a listed dependent, and an unlisted one that brings the held commit in', () => {
    let r = cli('train.mjs', '--no-push', 'wip/free', 'wip/held');
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/held, not merged:\n {2}wip\/held: held: format collision/);
    r = cli('train.mjs', '--no-push', 'wip/listed');
    expect(r.stderr).toMatch(/wip\/listed: depends on held wip\/held/);
    r = cli('train.mjs', '--no-push', 'wip/free', 'wip/rider');
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(new RegExp(`wip/rider brings in held wip/held \\(${held.slice(0, 8)}\\)`));
  });

  it("the timer leaves them out and trains the rest (another branch joining doesn't let the held tip in)", () => {
    const r = cli('trainTimer.mjs', '--dry-run');
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/NOT YET\s+wip\/held/);
    expect(r.stdout).toMatch(/Train timer: nothing to do: wip\/free is the only landable branch/);
    // The rider made ready too: still out, by what it would bring in.
    green(47000000004, rider, 'check/rider');
    serve();
    commitOn('origin/main', 'main', { 'docs/QUEUE.md': `# Q\n\n## Ready to land\n${entry('wip/held', held, 47000000001)}\n${entry('wip/free', free, 47000000002)}\n${entry('wip/rider', rider, 47000000004)}\n\n## Done\n` }, 'ready 2');
    const t = cli('trainTimer.mjs', '--dry-run');
    expect(t.status, t.stderr).toBe(0);
    expect(t.stdout).toMatch(/start: 2 branches are landable/);
    expect(t.stdout).toMatch(/left out wip\/rider brings in held wip\/held/);
    expect(t.stdout).toMatch(/merged wip\/free/);
  });

  it('main moving: the hold still holds on the new main; once the held commit is on main it holds nothing more', () => {
    commitOn('origin/main', 'main', { 'd.txt': 'd moved on main\n' }, 'code on main');
    let r = cli('train.mjs', '--no-push', 'wip/rider');
    expect(r.stderr).toMatch(/brings in held wip\/held/);
    // The held commit reaches main (its hold done, the file not yet cleared): a branch built on it is free to go.
    git(clone, 'fetch', '-q', 'origin');
    git(clone, 'checkout', '-q', '-B', 'tmp-land', 'origin/main');
    git(clone, 'merge', '-q', '--no-ff', '--no-edit', 'origin/wip/held');
    git(clone, 'push', '-q', 'origin', 'HEAD:main');
    git(clone, 'checkout', '-q', '--detach', 'origin/main');
    r = cli('train.mjs', '--no-push', 'wip/rider');
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/merged wip\/rider/);
  });

  it('a hold removed: the branch is landable again; a hold a notes branch adds counts at once', () => {
    setMainHolds();
    let r = cli('train.mjs', '--ready');
    expect(r.stdout).not.toMatch(/wip\/listed {2}depends/);
    expect(r.stdout).toMatch(/LANDABLE\s+wip\/free/);
    commitOn('origin/main', 'wip/notes-lead', { 'docs/ci/holds.json': file({ branch: 'wip/free', reason: 'owner said wait' }) });
    r = cli('train.mjs', '--ready');
    expect(r.stdout).toMatch(/NOT YET\s+wip\/free {2}held: owner said wait; on wip\/notes-lead/);
  });

  it('a holds file that does not read stops every train', () => {
    commitOn('origin/main', 'wip/notes-lead', { 'docs/ci/holds.json': '{ "holds": [ { "branch": "wip/free" } ] }' });
    const r = cli('train.mjs', '--no-push', 'wip/free');
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/holds file doesn't read.*no reason/s);
    commitOn('origin/main', 'wip/notes-lead', { 'docs/ci/holds.json': '{ "holds": [] }\n' });
  });

  it('Autoland: a green train that holds a commit held after it started does not land', () => {
    // The train was built while nothing held wip/free; then a hold arrives.
    git(clone, 'fetch', '-q', 'origin');
    git(clone, 'checkout', '-q', '-B', 'tmp-train', 'origin/main');
    git(clone, 'merge', '-q', '--no-ff', '-m', 'Train: merge wip/free', 'origin/wip/free');
    git(clone, 'push', '-q', 'origin', 'HEAD:refs/heads/check/train-20261215-160000');
    const tip = git(clone, 'rev-parse', 'HEAD');
    git(clone, 'checkout', '-q', '--detach', 'origin/main');
    expect(cli('train.mjs', '--lock', '--branch', 'check/train-20261215-160000', '--holder', 'lead').status).toBe(0);
    setMainHolds({ branch: 'wip/free', reason: 'found a save bug' });
    const mainBefore = git(origin, 'rev-parse', 'main');
    const run = { id: 9, head_sha: tip, head_branch: 'check/train-20261215-160000', status: 'completed', conclusion: 'success' };
    const r = autoland({ root: clone, getRun: () => run, canLand: true, now: new Date('2026-12-15T16:30:00Z') });
    expect(r).toMatchObject({ act: 'noted', why: expect.stringMatching(/merged held wip\/free: found a save bug/) });
    expect(git(origin, 'rev-parse', 'main')).toBe(mainBefore);
    expect(git(origin, 'log', '-1', '--format=%B', 'landing-lock')).toMatch(/Not landed by CI: .*held wip\/free/);
  });

  it('--after-red: the same policy for a session: one re-run, then the one implicated branch dropped and recorded', () => {
    setMainHolds();
    const train = 'check/train-20261215-160000';
    const tip = git(origin, 'rev-parse', train);
    const runAt = (attempt) => ({ id: 9, head_sha: tip, head_branch: train, status: 'completed', conclusion: 'failure', run_attempt: attempt, html_url: 'u/9' });
    const table = (attempt) => writeFileSync(api, JSON.stringify({
      ...Object.fromEntries(Object.values(runs).flatMap((r) => [[`actions/runs/${r.id}`, r], [`runs?branch=${encodeURIComponent(r.head_branch)}&`, { workflow_runs: [r] }]])),
      [`runs?branch=${encodeURIComponent(train)}&`]: { workflow_runs: [runAt(attempt)] },
      'actions/runs/9/attempts/2/jobs': { jobs: [{ id: 77, name: 'e2e (1/2)', conclusion: 'failure' }, { id: 78, name: 'unit (all)', conclusion: 'success' }] },
      'check-runs/77/annotations': [{ title: 'e2e hostgame FAILED (shard 1/2)', annotation_level: 'failure' }, { title: 'e2e hostgame retrying (shard 1/2)', annotation_level: 'warning' }],
    }));
    table(1);
    let r = cli('train.mjs', '--after-red', '--holder', 'lead');
    expect(r.stdout).toMatch(/rerun: red on attempt 1/);
    expect(r.stdout).toMatch(/Add --apply/);
    expect(cli('train.mjs', '--after-red', '--holder', 'someone').stderr).toMatch(/isn't yours/);
    table(2);
    r = cli('train.mjs', '--after-red', '--holder', 'lead', '--apply');
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/drop: only wip\/free's change selects the failed flow hostgame/);
    expect(git(origin, 'log', '-1', '--format=%B', 'landing-lock')).toContain(`Dropped: wip/free@${free.slice(0, 8)}`);
    expect(git(origin, 'log', '-1', '--format=%s', 'landing-lock')).toBe('free');
    // Not again at that commit, by hand (--ready) or by the timer.
    serve();
    expect(cli('train.mjs', '--ready').stdout).toMatch(/NOT YET\s+wip\/free\s+dropped from a red train/);
  });
});
