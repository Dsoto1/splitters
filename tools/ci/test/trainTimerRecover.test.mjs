// The Train timer's recovery look on Autoland's word (CI07; tools/ci/trainTimer.mjs --recover, run by the Train timer
// workflow when an Autoland run finishes): whole looks on a scratch repository with a stand-in `gh`.
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { TIMER_HOLDER } from '../trainTimer.mjs';

const script = new URL('../trainTimer.mjs', import.meta.url).pathname;
const EMPTY_TREE = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';

describe('recovery looks on a scratch repository', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'timer-recover-test-'));
  afterAll(() => rmSync(tmp, { recursive: true, force: true }));
  const origin = join(tmp, 'origin.git');
  const clone = join(tmp, 'clone');
  const bin = join(tmp, 'bin');
  const api = join(tmp, 'api.json');
  const calls = join(tmp, 'calls.txt');
  const git = (cwd, ...x) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...x], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  // A stand-in `gh api`: answers from api.json (the longest key the path contains), records POSTs.
  mkdirSync(bin);
  writeFileSync(join(bin, 'gh'), `#!/usr/bin/env node
const fs = require('node:fs');
const args = process.argv.slice(2);
const path = args[args.length - 1];
if (args.includes('POST')) { fs.appendFileSync(${JSON.stringify(calls)}, path + '\\n'); process.exit(0); }
const table = JSON.parse(fs.readFileSync(${JSON.stringify(api)}, 'utf8'));
const key = Object.keys(table).filter((k) => path.includes(k)).sort((x, y) => y.length - x.length)[0];
if (!key) process.exit(1);
process.stdout.write(JSON.stringify(table[key]));
`);
  chmodSync(join(bin, 'gh'), 0o755);
  mkdirSync(join(tmp, 'tmp'));
  const clock = '2026-12-12T15:00:00Z';
  const env = { ...process.env, TMPDIR: join(tmp, 'tmp'), PATH: `${bin}:${process.env.PATH}`, TRAIN_ROOT: clone, GH_REPO: 'o/r', LANDING_LOCK_NOW: clock, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.invalid', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.invalid' };
  const timer = (...x) => spawnSync('node', [script, ...x], { cwd: clone, env, encoding: 'utf8' });
  const posts = () => (existsSync(calls) ? readFileSync(calls, 'utf8').split('\n').filter(Boolean) : []);
  const lockLine = () => git(origin, 'log', '-1', '--format=%s', 'landing-lock');
  const trains = () => git(origin, 'for-each-ref', '--format=%(refname:strip=2)', 'refs/heads/check/train-*').split('\n').filter(Boolean);

  git(tmp, 'init', '-q', '--bare', '-b', 'main', origin);
  git(tmp, 'clone', '-q', origin, clone);
  mkdirSync(join(clone, 'docs'));
  mkdirSync(join(clone, 'e2e'));
  for (const [f, t] of Object.entries({ 'a.txt': 'a\n', 'b.txt': 'b\n', 'docs/QUEUE.md': '# Q\n\n## Ready to land\n\n## Done\n' })) writeFileSync(join(clone, f), t);
  git(clone, 'add', '-A');
  git(clone, 'commit', '-qm', 'base');
  git(clone, 'push', '-q', 'origin', 'HEAD:main');
  const branchOff = (name, file, text) => {
    git(clone, 'checkout', '-q', '-B', name.replace(/\//g, '-'), 'origin/main');
    writeFileSync(join(clone, file), text);
    git(clone, 'add', '-A');
    git(clone, 'commit', '-qm', name);
    git(clone, 'push', '-q', '--force', 'origin', `HEAD:refs/heads/${name}`);
    return git(clone, 'rev-parse', 'HEAD');
  };
  const one = branchOff('wip/one', 'a.txt', 'a one\n');
  const two = branchOff('wip/two', 'b.txt', 'b two\n');
  const train = 'check/train-20261212-120000';
  const trainTip = branchOff(train, 'a.txt', 'a one, b two\n');
  const older = git(clone, 'rev-parse', 'HEAD~1');
  const run = (id, sha, branch, more = {}) => ({ id, head_sha: sha, head_branch: branch, status: 'completed', conclusion: 'success', updated_at: '2026-12-12T11:00:00Z', run_attempt: 1, html_url: `u/${id}`, ...more });
  // Two landable branches on a notes branch's Ready to land list: enough for the schedule to start a train.
  const landable = { 44000000001: run(44000000001, one, 'check/one'), 44000000002: run(44000000002, two, 'check/two') };
  branchOff('wip/notes-lead', 'docs/QUEUE.md', `# Q\n\n## Ready to land\n- \`wip/one · ${one.slice(0, 9)} · 44000000001\`\n- \`wip/two · ${two.slice(0, 9)} · 44000000002\`\n\n## Done\n`);
  git(clone, 'checkout', '-q', '--detach', 'origin/main');
  /** The train's latest run (the list), and the same run read by id (GitHub as it is now). */
  const serve = (latest, byId = latest) => {
    const table = {};
    for (const r of Object.values(landable)) {
      table[`actions/runs/${r.id}`] = r;
      table[`runs?branch=${encodeURIComponent(r.head_branch)}&`] = { workflow_runs: [r] };
    }
    if (latest) table[`runs?branch=${encodeURIComponent(train)}&`] = { workflow_runs: [latest] };
    if (byId) table[`actions/runs/${byId.id}`] = byId;
    writeFileSync(api, JSON.stringify(table));
  };
  /** The lock as it would be: a new child of its tip with this message. */
  const setLock = (message) => {
    const tip = spawnSync('git', ['rev-parse', '--verify', '--quiet', 'refs/heads/landing-lock'], { cwd: origin, encoding: 'utf8' }).stdout.trim();
    const sha = git(clone, 'commit-tree', EMPTY_TREE, ...(tip ? ['-p', tip] : []), '-m', message);
    git(clone, 'push', '-q', 'origin', `${sha}:refs/heads/landing-lock`);
  };
  const held = (holder, note) => `held by ${holder}, train ${train}, 2026-12-12T12:00:00.000Z${note ? `\n\nNot landed by CI: ${note}` : ''}`;
  const redNote = `the latest CI run on ${train} ended failure (u/45)`;
  const red = run(45, trainTip, train, { conclusion: 'failure', run_started_at: '2026-12-12T12:01:00Z', updated_at: '2026-12-12T12:40:00Z' });

  beforeEach(() => rmSync(calls, { force: true }));

  it('a free lock: the recovery look starts no train, though the schedule would', () => {
    setLock('free');
    serve(null);
    const r = timer('--recover');
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/nothing to do: the landing lock is free: a recovery look starts no train/);
    expect(trains()).toEqual([train]);
    expect(lockLine()).toBe('free');
    expect(timer('--dry-run').stdout).toMatch(/start: 2 branches are landable/);
  });

  it("a session's lock, noted by Autoland: ignored", () => {
    setLock(held('lane B lead', redNote));
    serve(red);
    const r = timer('--recover');
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/held by lane B lead.*theirs goes first/);
    expect(posts()).toEqual([]);
  });

  it("the timer's train, no word from Autoland yet: waits", () => {
    setLock(held(TIMER_HOLDER));
    serve(red);
    const r = timer('--recover');
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/nothing to do: the timer's train .* is being checked/);
    expect(posts()).toEqual([]);
  });

  it('an event for an older train sha: waits, re-runs nothing', () => {
    setLock(held(TIMER_HOLDER, redNote));
    serve({ ...red, head_sha: older });
    const r = timer('--recover');
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/is for [0-9a-f]{8}, the train is at [0-9a-f]{8}: waiting for its run/);
    expect(posts()).toEqual([]);
  });

  it('red on attempt 1: the event re-runs it once; a simultaneous second look finds it re-running and does nothing', () => {
    setLock(held(TIMER_HOLDER, redNote));
    serve(red);
    let r = timer('--recover');
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/rerun: .* is red/);
    expect(posts()).toEqual(['repos/o/r/actions/runs/45/rerun-failed-jobs']);
    // The second look (the schedule, or a doubled event) right after: the run list still reads attempt 1 red, GitHub
    // has the run going again.
    serve(red, { ...red, status: 'queued', conclusion: null, run_attempt: 2 });
    r = timer('--recover');
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/re-running already/);
    expect(posts()).toEqual(['repos/o/r/actions/runs/45/rerun-failed-jobs']);
    // Both read it going: wait.
    serve({ ...red, status: 'in_progress', conclusion: null, run_attempt: 2 });
    expect(timer('--recover').stdout).toMatch(/running again \(attempt 2\)/);
    expect(timer().stdout).toMatch(/running again \(attempt 2\)/);
    expect(posts()).toEqual(['repos/o/r/actions/runs/45/rerun-failed-jobs']);
  });

  it('a missed event: the scheduled look re-runs it', () => {
    setLock(held(TIMER_HOLDER, redNote));
    serve(red);
    const r = timer();
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/rerun: .* is red/);
    expect(posts()).toEqual(['repos/o/r/actions/runs/45/rerun-failed-jobs']);
  });

  it('red again with the same note: no second re-run; the lock is freed and the look fails', () => {
    setLock(held(TIMER_HOLDER, redNote));
    serve({ ...red, run_attempt: 2, run_started_at: '2026-12-12T12:45:00Z', updated_at: '2026-12-12T13:20:00Z' });
    const r = timer('--recover');
    expect(r.status).toBe(1);
    expect(r.stdout).toMatch(/giveup: .* is red twice/);
    expect(posts()).toEqual([]);
    expect(lockLine()).toBe('free');
    expect(trains()).toEqual([train]);
  });
});
