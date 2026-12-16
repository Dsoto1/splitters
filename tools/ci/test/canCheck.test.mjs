// May a check be pushed now (tools/ci/canCheck.mjs), Ready to land lines' ready time, and the fast-path report
// (tools/ci/train.mjs; GPT's CI audit, CI04).
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { checkVerdict, inFlightRuns, liveRuns, MAX_IN_FLIGHT } from '../canCheck.mjs';
import { moveToDone } from '../autoland.mjs';
import { readyEntries, readyLine, readyTime } from '../train.mjs';

const now = new Date('2026-12-15T16:00:00Z');
const r = (id, branch, status = 'in_progress', event = 'push') => ({ id, head_branch: branch, status, event });

describe('may I push a check?', () => {
  it('counts live push runs on check/ branches, queued ones too, leaving out the stuck run and other branches', () => {
    const runs = inFlightRuns([r(1, 'check/a'), r(2, 'check/b', 'queued'), r(2, 'check/b', 'queued'), r(3, 'main'), r(4, 'check/c', 'completed'), r(46932668681, 'check/old', 'queued'), r(5, 'check/d', 'waiting'), r(6, 'check/e', 'in_progress', 'workflow_dispatch')]);
    expect(runs.map((x) => x.id)).toEqual([1, 2, 5]);
  });

  it('go under 4 with the lock free; wait at 4, or while a train holds the lock', () => {
    const three = [r(1, 'check/a'), r(2, 'check/b'), r(3, 'check/train-1')];
    expect(checkVerdict({ lock: { held: false }, runs: three, now })).toMatchObject({ ok: true, why: expect.stringMatching(/3 of 4 check runs/) });
    const four = [...three, r(4, 'check/c', 'queued')];
    expect(MAX_IN_FLIGHT).toBe(4);
    expect(checkVerdict({ lock: { held: false }, runs: four, now })).toMatchObject({ ok: false, why: expect.stringMatching(/4 check runs in flight .*check\/c \(queued, run 4\)/) });
    const lock = { held: true, holder: 'lane B lead', train: 'check/train-20261215-153000', at: new Date('2026-12-15T15:30:00Z') };
    expect(checkVerdict({ lock, runs: [], now })).toMatchObject({ ok: false, why: expect.stringMatching(/held by lane B lead.*30 min.*no new check runs while a train holds the lock/) });
  });

  it("doesn't count the branch being pushed: its new run replaces the running one", () => {
    const four = [r(1, 'check/a'), r(2, 'check/b'), r(3, 'check/c'), r(4, 'check/mine')];
    expect(checkVerdict({ lock: { held: false }, runs: four, branch: 'check/mine', now })).toMatchObject({ ok: true, why: expect.stringMatching(/replaces check\/mine's running check/) });
  });

  it('asks GitHub for every live status, and says so when it cannot', () => {
    const asked = [];
    const gh = (path) => {
      asked.push(path.replace(/.*status=(\w+).*/, '$1'));
      return JSON.stringify({ workflow_runs: path.includes('queued') ? [r(7, 'check/q', 'queued')] : path.includes('in_progress') ? [r(8, 'check/p')] : [] });
    };
    expect(liveRuns('o/r', gh).map((x) => x.id)).toEqual([7, 8]);
    expect(asked).toEqual(['queued', 'in_progress', 'waiting', 'pending', 'requested']);
    expect(liveRuns('o/r', () => {
      throw new Error('offline');
    })).toBeNull();
  });
});

describe('Ready to land lines carry their ready time', () => {
  it('reads it after the run, inside or after the backticks, and writes it', () => {
    const e = readyEntries(['## Ready to land', '- `wip/a` · 1234567 · 49000000001 · ready 2026-12-15T14:05Z (lane A)', '- `wip/b · 89abcde · 49000000002 · ready 2026-12-15T15:00Z` (lane B, notes)', '- `wip/c` · fedcba9 · 49000000003 (no time)'].join('\n'));
    expect(e.map((x) => [x.branch, x.readyAt?.toISOString() ?? null, x.notes])).toEqual([
      ['wip/a', '2026-12-15T14:05:00.000Z', '(lane A)'],
      ['wip/b', '2026-12-15T15:00:00.000Z', '(lane B, notes)'],
      ['wip/c', null, '(no time)'],
    ]);
    expect(readyTime(' · ready 2026-13-45T99:99Z x').readyAt).toBeNull();
    const line = readyLine({ branch: 'wip/a', sha: '1234567abcdef', run: 49000000001, at: new Date('2026-12-15T14:05:31Z'), notes: '(lane A)' });
    expect(line).toBe('- `wip/a` · 1234567ab · 49000000001 · ready 2026-12-15T14:05Z (lane A)');
    expect(readyEntries(`## Ready to land\n${line}`)[0]).toMatchObject({ branch: 'wip/a', sha: '1234567ab', run: 49000000001, notes: '(lane A)' });
  });

  it('Autoland writes ready → main minutes into the Done line', () => {
    const q = '## Ready to land\n- `wip/a` · 1234567 · 49000000001 · ready 2026-12-15T14:05Z (lane A)\n- `wip/b` · 89abcde · 49000000002\n\n## Done (last week)\n';
    const entries = readyEntries(q);
    const out = moveToDone(q, { entries, date: '2026-12-15', branch: 'check/train-20261215-150000', sha: 'a'.repeat(40), runId: 5, holder: 'lead', landedAt: new Date('2026-12-15T16:00:00Z') });
    expect(out).toContain('for lead: `wip/a` (lane A) [ready→main 115 min]; `wip/b`.');
  });
});

describe('the fast path, reported (scratch repository)', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'cancheck-test-'));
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
  const env = { ...process.env, TMPDIR: join(tmp, 'tmp'), PATH: `${bin}:${process.env.PATH}`, TRAIN_ROOT: clone, GH_REPO: 'o/r', LANDING_LOCK_NOW: '2026-12-15T16:00:00Z', GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.invalid', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.invalid' };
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
  git(clone, 'push', '-q', 'origin', 'HEAD:refs/heads/wip/x');
  const x = git(clone, 'rev-parse', 'HEAD');
  const run = { id: 49000000001, head_sha: x, head_branch: 'check/x', status: 'completed', conclusion: 'success', updated_at: '2026-12-15T15:40:00Z' };
  writeFileSync(api, JSON.stringify({ 'actions/runs/49000000001': run, 'runs?branch=check%2Fx&': { workflow_runs: [run] }, 'runs?status=': { workflow_runs: [] }, 'runs?status=in_progress': { workflow_runs: [{ id: 1, head_branch: 'check/y', status: 'in_progress', event: 'push' }] } }));
  const setQueue = (text, msg) => {
    git(clone, 'fetch', '-q', 'origin');
    git(clone, 'checkout', '-q', '-B', 'm', 'origin/main');
    writeFileSync(join(clone, 'docs/QUEUE.md'), text);
    git(clone, 'commit', '-qam', msg);
    git(clone, 'push', '-q', 'origin', 'HEAD:main');
  };
  setQueue(`# Q\n\n## Ready to land\n- \`wip/x\` · ${x.slice(0, 9)} · 49000000001 · ready 2026-12-15T15:45Z\n\n## Done\n`, 'ready');

  it('one ready branch whose green commit holds main: FAST PATH, with its ready time', () => {
    const out = cli('train.mjs', '--ready');
    expect(out.status, out.stderr).toBe(0);
    expect(out.stdout).toMatch(/LANDABLE\s+wip\/x\s+green on check\/x .*; ready 15 min ago; code-equal to its green check on current main/);
    expect(out.stdout).toMatch(/FAST PATH: wip\/x/);
    expect(cli('train.mjs', '--no-push', 'wip/x').stdout).toMatch(/One branch: the candidate's code equals wip\/x's tip/);
  });

  it('main moved with code: no fast path, and it says which paths', () => {
    git(clone, 'checkout', '-q', '-B', 'm', 'origin/main');
    writeFileSync(join(clone, 'b.txt'), 'b\n');
    git(clone, 'add', '-A');
    git(clone, 'commit', '-qm', 'code');
    git(clone, 'push', '-q', 'origin', 'HEAD:main');
    const out = cli('train.mjs', '--ready');
    expect(out.stdout).toMatch(/main changed code since \(b\.txt\)/);
    expect(out.stdout).not.toMatch(/FAST PATH/);
    expect(cli('train.mjs', '--no-push', 'wip/x').stdout).toMatch(/differs from wip\/x's tip in code \(b\.txt: main moved\)/);
  });

  it('canCheck says GO under the limit, WAIT while a train holds the lock', () => {
    let out = cli('canCheck.mjs', '--branch', 'check/x');
    expect(out.status, out.stderr).toBe(0);
    expect(out.stdout).toMatch(/^GO: the lock is free and 1 of 4 check runs are in flight: check\/y/);
    expect(cli('train.mjs', '--lock', '--branch', 'check/train-20261215-155000', '--holder', 'lead').status).toBe(0);
    out = cli('canCheck.mjs');
    expect(out.status).toBe(1);
    expect(out.stdout).toMatch(/^WAIT: the landing lock is held by lead/);
  });
});
