// Pushing a cut version (tools/ci/cutPush.mjs): its check starts only when one may, and an old cut is never replaced.
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cutMessage, cutSummary, cutVerdict } from '../cutPush.mjs';

const A = 'a'.repeat(40);
const B = 'b'.repeat(40);
const GO = 'GO: the lock is free and 1 of 4 check runs are in flight: check/y (in_progress, run 1).\n';
const WAIT = 'WAIT: the landing lock is held by lead: no new check runs while a train holds the lock.\n';

describe('what to push', () => {
  it('both branches on GO; the working branch alone on WAIT, with the reason', () => {
    expect(cutVerdict({ code: 0, said: GO, from: A, main: A })).toMatchObject({ push: 'both' });
    expect(cutVerdict({ code: 1, said: WAIT, from: A, main: A })).toEqual({ push: 'wip', why: 'the landing lock is held by lead: no new check runs while a train holds the lock' });
  });
  it('the working branch alone when main moved since the cut, whatever the gate says', () => {
    for (const [code, said] of [[0, GO], [1, WAIT]]) expect(cutVerdict({ code, said, from: A, main: B })).toEqual({ push: 'wip', why: 'main has moved since the cut (aaaaaaaaa to bbbbbbbbb)' });
  });
  it("nothing when the gate can't tell, crashes or says nothing, or main isn't read", () => {
    expect(cutVerdict({ code: 2, said: "CAN'T TELL: GitHub did not answer (gh api): count the runs.\n", from: A, main: A })).toEqual({ push: null, why: 'GitHub did not answer (gh api): count the runs' });
    expect(cutVerdict({ code: 0, said: '', from: A, main: A }).push).toBeNull();
    expect(cutVerdict({ code: null, said: GO, from: A, main: A }).push).toBeNull();
    expect(cutVerdict({ code: 0, said: GO, from: A, main: null })).toMatchObject({ push: null, why: expect.stringMatching(/main/) });
  });
  it("the reason stays with the branch and in the run's summary; a started check needs none", () => {
    const wait = { push: 'wip', why: 'a train holds the lock' };
    expect(cutMessage('0.13.0', wait)).toMatch(/^Version 0\.13\.0: .*\n\nIts check was not started: a train holds the lock\.\n$/);
    expect(cutMessage('0.13.0', { push: 'both', why: 'x' }).trim().split('\n')).toHaveLength(1);
    expect(cutSummary('0.13.0', B, wait)).toMatch(/its check was not started[\s\S]*bbbbbbbbb[\s\S]*a train holds the lock[\s\S]*canCheck\.mjs --branch check\/release-0\.13\.0/);
    expect(cutSummary('0.13.0', B, { push: 'both', why: 'x' })).toMatch(/being checked on `check\/release-0\.13\.0`/);
  });
});

describe('in a scratch repository', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'cutpush-test-'));
  afterAll(() => rmSync(tmp, { recursive: true, force: true }));
  const origin = join(tmp, 'origin.git');
  const bin = join(tmp, 'bin');
  const api = join(tmp, 'api.json');
  const git = (cwd, ...x) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...x], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const env = (root) => ({ ...process.env, PATH: `${bin}:${process.env.PATH}`, TRAIN_ROOT: root, GH_REPO: 'o/r', GITHUB_STEP_SUMMARY: join(root, '../summary.md'), GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.invalid', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.invalid' });
  const answer = (runs) => writeFileSync(api, JSON.stringify(runs === null ? {} : { workflow_runs: runs }));
  const branches = () => git(origin, 'for-each-ref', '--format=%(refname:short)', 'refs/heads').split('\n').filter((b) => /release/.test(b));
  let n = 0;
  /** A fresh checkout of main with a cut staged, and the push run on it (`between`: what happens while it is cut). */
  const cut = (version, between = () => {}) => {
    const home = join(tmp, `cut${n++}`);
    mkdirSync(home);
    const root = join(home, 'clone');
    git(tmp, 'clone', '-q', origin, root);
    git(root, 'remote', 'add', 'land', origin);
    const from = git(root, 'rev-parse', 'HEAD');
    writeFileSync(join(root, 'version.txt'), `${version}\n`);
    git(root, 'add', '-A');
    between(root);
    const r = spawnSync('node', [new URL('../cutPush.mjs', import.meta.url).pathname, '--version', version, '--from', from, '--remote', 'land'], { cwd: root, env: env(root), encoding: 'utf8' });
    let summary = '';
    try {
      summary = readFileSync(join(home, 'summary.md'), 'utf8');
    } catch {
      // (Nothing was said.)
    }
    return { ...r, summary, root };
  };

  beforeAll(() => {
    mkdirSync(bin);
    writeFileSync(join(bin, 'gh'), `#!/usr/bin/env node
const t = JSON.parse(require('node:fs').readFileSync(${JSON.stringify(api)}, 'utf8'));
if (!t.workflow_runs) process.exit(1);
process.stdout.write(JSON.stringify({ workflow_runs: t.workflow_runs.filter((r) => process.argv.at(-1).includes('status=' + r.status)) }));
`);
    chmodSync(join(bin, 'gh'), 0o755);
    git(tmp, 'init', '-q', '--bare', '-b', 'main', origin);
    const seed = join(tmp, 'seed');
    git(tmp, 'clone', '-q', origin, seed);
    writeFileSync(join(seed, 'a.txt'), 'a\n');
    git(seed, 'add', '-A');
    git(seed, 'commit', '-qm', 'base');
    git(seed, 'push', '-q', 'origin', 'HEAD:main');
    answer([]);
  });

  it('GO: both branches at the one commit, on main as it is', () => {
    const r = cut('0.13.0');
    expect(r.status, r.stderr).toBe(0);
    expect(branches()).toEqual(['check/release-0.13.0', 'wip/release-0.13.0']);
    expect(git(origin, 'rev-parse', 'check/release-0.13.0')).toBe(git(origin, 'rev-parse', 'wip/release-0.13.0'));
    expect(git(origin, 'show', 'wip/release-0.13.0:version.txt')).toBe('0.13.0');
    expect(r.summary).toMatch(/being checked on `check\/release-0\.13\.0`/);
  });

  it('cut again while that one waits: refused, and the waiting branches stay as they are', () => {
    const was = git(origin, 'rev-parse', 'wip/release-0.13.0');
    const r = cut('0.13.0', (root) => {
      writeFileSync(join(root, 'other.txt'), 'x');
      git(root, 'add', '-A');
    });
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/cut-push: git push failed/);
    expect(branches()).toEqual(['check/release-0.13.0', 'wip/release-0.13.0']);
    expect(git(origin, 'rev-parse', 'wip/release-0.13.0')).toBe(was);
  });

  it('WAIT at four check runs: the working branch alone, and it says why', () => {
    answer([1, 2, 3, 4].map((id) => ({ id, head_branch: `check/${id}`, status: 'in_progress', event: 'push' })));
    const r = cut('0.14.0');
    answer([]);
    expect(r.status, r.stderr).toBe(0);
    expect(branches()).toContain('wip/release-0.14.0');
    expect(branches()).not.toContain('check/release-0.14.0');
    expect(git(origin, 'log', '-1', '--format=%B', 'wip/release-0.14.0')).toMatch(/Its check was not started: 4 check runs in flight/);
    expect(r.summary).toMatch(/its check was not started/);
  });

  it('main moved while it was cut: the working branch alone', () => {
    const r = cut('0.15.0', (root) => {
      const other = join(root, '../other');
      git(tmp, 'clone', '-q', origin, other);
      writeFileSync(join(other, 'b.txt'), 'b\n');
      git(other, 'add', '-A');
      git(other, 'commit', '-qm', 'landed meanwhile');
      git(other, 'push', '-q', 'origin', 'HEAD:main');
    });
    expect(r.status, r.stderr).toBe(0);
    expect(branches()).toContain('wip/release-0.15.0');
    expect(branches()).not.toContain('check/release-0.15.0');
    expect(git(origin, 'log', '-1', '--format=%B', 'wip/release-0.15.0')).toMatch(/main has moved since the cut/);
  });

  it("GitHub doesn't answer: nothing is pushed or committed, and it fails", () => {
    answer(null);
    const r = cut('0.16.0');
    answer([]);
    expect(r.status).toBe(2);
    expect(branches().filter((b) => /0\.16/.test(b))).toEqual([]);
    expect(git(r.root, 'log', '--oneline').split('\n').some((l) => /0\.16/.test(l))).toBe(false);
    expect(r.summary).toMatch(/Nothing pushed: .*GitHub did not answer/);
  });
});
