// A check run GitHub calls "cancelled" only because its release job was cancelled before it started (the shared
// client-release-check queue; run 50503169004, attempt 2) reads as green: tools/ci/train.mjs's releaseOnlyCancelled,
// applied where runs are fetched, so --ready, --land, Autoland and the train timer agree. Every other cancelled or
// failed shape stays not green.
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { readyVerdict, releaseOnlyCancelled, runAsGitHubSaid, runRefusal, runWithRelease } from '../train.mjs';

const job = (name, conclusion = 'success', over = {}) => ({ name, status: 'completed', conclusion, steps: conclusion === 'skipped' ? [] : [{ name: 'Set up job', conclusion: 'success' }], runner_id: conclusion === 'skipped' ? 0 : 7, runner_name: conclusion === 'skipped' ? '' : 'GitHub Actions 7', ...over });
// As GitHub gave run 50503169004's attempt 2: never given a runner, no steps.
const waiting = job('release', 'cancelled', { steps: [], runner_id: 0, runner_name: '' });
const others = [job('plan'), job('check'), job('unit (1/3)'), job('e2e (1/16)'), job('site'), job('perf', 'skipped'), job('host-release', 'skipped')];
const run = (over = {}) => ({ id: 49000000009, head_sha: 'a'.repeat(40), head_branch: 'check/x', event: 'push', status: 'completed', conclusion: 'cancelled', html_url: 'u/49000000009', ...over });
const list = (jobs) => ({ total_count: jobs.length, jobs });

describe('a release job cancelled before it started', () => {
  it('is the only thing wrong with the run: read as green, and it says so', () => {
    expect(releaseOnlyCancelled(run(), list([...others, waiting]))).toBe(true);
    const r = runWithRelease(run(), list([...others, waiting]));
    expect(r).toMatchObject({ conclusion: 'success', releaseCancelled: true, githubConclusion: 'cancelled' });
    expect(runRefusal({ sha: r.head_sha, branch: 'check/x', run: r })).toBeNull();
    expect(readyVerdict({ entry: { branch: 'wip/x', sha: 'aaaaaaa', run: 49000000009 }, run: r, latest: r, tip: r.head_sha, onMain: false, docsSince: false })).toMatchObject({ ok: true, why: expect.stringMatching(/green on check\/x \(run 49000000009; GitHub says cancelled: only its release job, cancelled before it started\)/) });
    expect(runAsGitHubSaid(r)).toEqual(run());
  });

  it('nothing else is: a release that ran, failed or was cancelled mid-way stays not green', () => {
    const no = (jobs, r = run()) => {
      expect(releaseOnlyCancelled(r, list(jobs))).toBe(false);
      expect(runWithRelease(r, list(jobs))).toBe(r);
    };
    // Cancelled mid-way: it had started (a step, or a runner).
    no([...others, { ...waiting, steps: [{ name: 'Set up job', conclusion: 'success' }, { name: 'Publish', conclusion: 'cancelled' }] }]);
    no([...others, { ...waiting, runner_id: 7, runner_name: 'GitHub Actions 7' }]);
    no([...others, { ...waiting, steps: undefined }]);
    // It ran and failed, or timed out.
    no([...others, job('release', 'failure')]);
    no([...others, job('release', 'timed_out')]);
    // Another job is not green too.
    no([...others, waiting, job('e2e (2/16)', 'cancelled')]);
    no([...others, waiting, job('unit (2/3)', 'failure')]);
    no([...others, waiting, job('e2e (3/16)', 'cancelled', { steps: [], runner_id: 0, runner_name: '' })]);
    no([...others, waiting, { ...job('e2e (4/16)'), status: 'in_progress', conclusion: null }]);
    // Not that shape at all.
    no(others);
    no([...others, waiting, waiting]);
    no([waiting, job('perf', 'skipped')]);
    no([...others, waiting], run({ conclusion: 'failure' }));
    no([...others, waiting], run({ status: 'in_progress', conclusion: null }));
    no([...others, waiting], run({ head_branch: 'main' }));
    no([...others, waiting], run({ event: 'schedule' }));
    // A list that isn't all of the run's jobs, or isn't there, proves nothing.
    expect(releaseOnlyCancelled(run(), { total_count: 40, jobs: [...others, waiting] })).toBe(false);
    expect(releaseOnlyCancelled(run(), null)).toBe(false);
    expect(releaseOnlyCancelled(run(), {})).toBe(false);
    expect(runRefusal({ sha: 'a'.repeat(40), branch: 'check/x', run: run() })).toMatch(/ended cancelled/);
  });
});

describe('the tools agree (scratch repository)', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'relcancel-test-'));
  afterAll(() => rmSync(tmp, { recursive: true, force: true }));
  const origin = join(tmp, 'origin.git');
  const clone = join(tmp, 'clone');
  const bin = join(tmp, 'bin');
  const api = join(tmp, 'api.json');
  mkdirSync(join(tmp, 'tmp'));
  mkdirSync(bin);
  writeFileSync(join(bin, 'gh'), `#!/usr/bin/env node
const fs = require('node:fs');
const path = process.argv[process.argv.length - 1];
const table = JSON.parse(fs.readFileSync(${JSON.stringify(api)}, 'utf8'));
const key = Object.keys(table).filter((k) => path.includes(k)).sort((x, y) => y.length - x.length)[0];
if (!key) process.exit(1);
process.stdout.write(JSON.stringify(table[key]));
`);
  chmodSync(join(bin, 'gh'), 0o755);
  const git = (cwd, ...x) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...x], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const env = { ...process.env, TMPDIR: join(tmp, 'tmp'), PATH: `${bin}:${process.env.PATH}`, TRAIN_ROOT: clone, AUTOLAND_ROOT: clone, GITHUB_REPOSITORY: 'o/r', GH_REPO: 'o/r', TRAIN_SKIP_RUN_COUNT: '1', LANDING_LOCK_NOW: '2026-12-15T16:00:00Z', GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.invalid', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.invalid' };
  delete env.GITHUB_STEP_SUMMARY;
  const cli = (script, ...x) => spawnSync('node', [new URL(`../${script}`, import.meta.url).pathname, ...x], { cwd: clone, env, encoding: 'utf8' });
  git(tmp, 'init', '-q', '--bare', '-b', 'main', origin);
  git(tmp, 'clone', '-q', origin, clone);
  mkdirSync(join(clone, 'docs'));
  writeFileSync(join(clone, 'a.txt'), 'a\n');
  writeFileSync(join(clone, 'docs/QUEUE.md'), '# Q\n\n## Ready to land\n\n## Done\n');
  git(clone, 'add', '-A');
  git(clone, 'commit', '-qm', 'base');
  git(clone, 'push', '-q', 'origin', 'HEAD:main');
  git(clone, 'checkout', '-q', '-b', 'x');
  writeFileSync(join(clone, 'a.txt'), 'a x\n');
  git(clone, 'commit', '-qam', 'x');
  git(clone, 'push', '-q', 'origin', 'HEAD:refs/heads/wip/x', 'HEAD:refs/heads/check/x');
  const x = git(clone, 'rev-parse', 'HEAD');
  git(clone, 'checkout', '-q', '-B', 'm', 'origin/main');
  writeFileSync(join(clone, 'docs/QUEUE.md'), `# Q\n\n## Ready to land\n- \`wip/x\` · ${x.slice(0, 9)} · 49000000009 · ready 2026-12-15T13:00Z\n\n## Done\n`);
  git(clone, 'commit', '-qam', 'ready');
  git(clone, 'push', '-q', 'origin', 'HEAD:main');
  git(clone, 'checkout', '-q', '--detach', 'origin/main');
  const serve = (jobs, over = {}) => {
    const r = { ...run({ head_sha: x, updated_at: '2026-12-15T13:00:00Z', run_attempt: 2 }), ...over };
    writeFileSync(api, JSON.stringify({ 'actions/runs/49000000009': r, 'runs?branch=check%2Fx&': { workflow_runs: [r] }, 'actions/runs/49000000009/jobs': list(jobs) }));
  };

  it('--ready and the timer: landable when only the waiting release job was cancelled; not when it ran', () => {
    serve([...others, waiting]);
    let r = cli('train.mjs', '--ready');
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/LANDABLE\s+wip\/x {2}green on check\/x \(run 49000000009; GitHub says cancelled: only its release job, cancelled before it started\)/);
    let t = cli('trainTimer.mjs', '--dry-run');
    expect(t.status, t.stderr).toBe(0);
    expect(t.stdout).toMatch(/LANDABLE\s+wip\/x/);
    expect(t.stdout).toMatch(/Train timer: start: wip\/x has waited 3 h/);
    serve([...others, job('release', 'cancelled')]);
    r = cli('train.mjs', '--ready');
    expect(r.stdout).toMatch(/NOT YET\s+wip\/x {2}run 49000000009 ended cancelled/);
    t = cli('trainTimer.mjs', '--dry-run');
    expect(t.stdout).toMatch(/NOT YET\s+wip\/x/);
    serve([...others, waiting, job('e2e (2/16)', 'failure')], { conclusion: 'failure' });
    expect(cli('train.mjs', '--ready').stdout).toMatch(/NOT YET\s+wip\/x {2}run 49000000009 ended failure/);
  });

  it('Autoland: lands the lock\'s branch on such a run, and notes a release cancelled mid-way as not green', () => {
    expect(cli('train.mjs', '--lock', '--branch', 'check/x', '--holder', 'lead').status).toBe(0);
    serve([...others, job('release', 'cancelled')]);
    let r = cli('autoland.mjs');
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/Autoland: noted: the latest CI run on check\/x ended cancelled/);
    expect(spawnSync('git', ['merge-base', '--is-ancestor', x, 'main'], { cwd: origin }).status).toBe(1);
  });

  it('Autoland lands it once the run is the waiting-release shape', () => {
    serve([...others, waiting]);
    const before = git(origin, 'rev-parse', 'main');
    const r = cli('autoland.mjs');
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/Autoland: landed: check\/x green at .*GitHub says cancelled: only its release job, cancelled before it started/);
    expect(git(origin, 'rev-parse', 'main')).not.toBe(before);
    expect(spawnSync('git', ['merge-base', '--is-ancestor', x, 'main'], { cwd: origin }).status).toBe(0);
    expect(git(origin, 'log', '-1', '--format=%s', 'landing-lock')).toBe('free');
  });
});
