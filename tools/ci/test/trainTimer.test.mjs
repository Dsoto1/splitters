// Trains start on a timer (tools/ci/trainTimer.mjs): the decision for every case, and whole looks on scratch
// repositories with a stand-in `gh`.
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { readyEntries, readyVerdict, trainBranch } from '../train.mjs';
import { TIMER_HOLDER, mergeEntries, redSets, setKey, timerDecision, trainsHeld } from '../trainTimer.mjs';

const script = new URL('../trainTimer.mjs', import.meta.url).pathname;
const trainScript = new URL('../train.mjs', import.meta.url).pathname;
const now = new Date('2026-12-12T12:00:00Z');
const ago = (min) => new Date(now.getTime() - min * 60000);
const a = { branch: 'wip/a', tip: 'a'.repeat(40), greenAt: ago(10) };
const b = { branch: 'wip/b', tip: 'b'.repeat(40), greenAt: ago(20) };
const free = { held: false };
const mine = { held: true, holder: TIMER_HOLDER, train: 'check/train-1', at: ago(50) };

describe('the timer decision', () => {
  it('starts with two landable branches, or one that has waited 2 hours', () => {
    expect(timerDecision({ lock: free, landable: [a, b], now }).act).toBe('start');
    expect(timerDecision({ lock: free, landable: [a], now })).toMatchObject({ act: 'wait', why: expect.stringMatching(/10 min of 2 h/) });
    expect(timerDecision({ lock: free, landable: [{ ...a, greenAt: ago(121) }], now })).toMatchObject({ act: 'start', why: expect.stringMatching(/waited 2 h 1 min/) });
    expect(timerDecision({ lock: free, landable: [], now }).act).toBe('none');
  });

  it("does nothing on a hold line or under someone else's lock", () => {
    expect(timerDecision({ hold: true, lock: free, landable: [a, b], now })).toMatchObject({ act: 'none', why: expect.stringMatching(/Trains: hold/) });
    expect(timerDecision({ lock: { held: true, holder: 'splitters lead', train: 'by hand', at: ago(5) }, landable: [a, b], now })).toMatchObject({ act: 'none', why: expect.stringMatching(/splitters lead/) });
    expect(trainsHeld('# Q\nTrains: hold (owner, a release day)\n')).toBe(true);
    expect(trainsHeld('- **Trains: hold**\n')).toBe(true);
    expect(trainsHeld('# Q\nNo trains: holding nothing\n')).toBe(false);
  });

  it('waits on its own train, re-runs a red one once, then gives it up', () => {
    const red = { id: 7, status: 'completed', conclusion: 'failure', run_attempt: 1 };
    const note = 'the latest CI run on check/train-1 ended failure (u)';
    expect(timerDecision({ lock: mine, run: { status: 'in_progress' }, now }).act).toBe('wait');
    expect(timerDecision({ lock: { ...mine, note }, run: red, now }).act).toBe('rerun');
    expect(timerDecision({ lock: { ...mine, note }, run: { ...red, status: 'in_progress', conclusion: null, run_attempt: 2 }, now }).act).toBe('wait');
    expect(timerDecision({ lock: { ...mine, note }, run: { ...red, run_attempt: 2 }, now })).toMatchObject({ act: 'giveup', fail: true });
    expect(timerDecision({ lock: { ...mine, note: 'main moved with code since check/train-1 was built (x.ts): run the train again' }, run: { ...red, conclusion: 'success' }, now }).act).toBe('restart');
    expect(timerDecision({ lock: { ...mine, note: "check/train-1 is green, but autoland isn't set up" }, run: { ...red, conclusion: 'success' }, now })).toMatchObject({ act: 'giveup', fail: true });
  });

  describe('recovery on Autoland\'s word (CI07)', () => {
    const tip = 't'.repeat(40);
    const note = 'the latest CI run on check/train-1 ended failure (u)';
    const red = { id: 7, head_sha: tip, status: 'completed', conclusion: 'failure', run_attempt: 1, run_started_at: '2026-12-12T11:20:00Z', updated_at: '2026-12-12T11:40:00Z' };
    const noted = { ...mine, note };
    const noteAt = new Date('2026-12-12T11:41:00Z');

    it('an unchanged failure reason seen twice re-runs only once', () => {
      expect(timerDecision({ lock: noted, run: red, tip, noteAt, recover: true, now }).act).toBe('rerun');
      // The same note again (Autoland writes a reason once): attempt 2 going, then red; no second re-run.
      const second = { ...red, run_attempt: 2, run_started_at: '2026-12-12T11:45:00Z' };
      expect(timerDecision({ lock: noted, run: { ...second, status: 'in_progress', conclusion: null }, tip, noteAt, recover: true, now }).act).toBe('wait');
      expect(timerDecision({ lock: noted, run: { ...second, updated_at: '2026-12-12T11:58:00Z' }, tip, noteAt, recover: true, now })).toMatchObject({ act: 'giveup', fail: true });
      expect(timerDecision({ lock: noted, run: second, tip, noteAt, now, blame: { act: 'drop', branch: 'wip/a', why: 'only wip/a' } })).toMatchObject({ act: 'drop', branch: 'wip/a' });
    });

    it('a missed event: the scheduled look recovers the same way', () => {
      expect(timerDecision({ lock: noted, run: red, tip, noteAt, now }).act).toBe('rerun');
    });

    it('ignores an event for an older train sha, a session lock, and a free lock', () => {
      expect(timerDecision({ lock: noted, run: { ...red, head_sha: 'o'.repeat(40) }, tip, noteAt, recover: true, now })).toMatchObject({ act: 'wait', why: expect.stringMatching(/is for oooooooo, the train is at tttttttt/) });
      expect(timerDecision({ lock: { held: true, holder: 'lane B lead', train: 'check/train-2', at: ago(5), note }, run: red, recover: true, now })).toMatchObject({ act: 'none', why: expect.stringMatching(/theirs goes first/) });
      expect(timerDecision({ lock: free, landable: [a, b], recover: true, now })).toMatchObject({ act: 'none', why: expect.stringMatching(/starts no train/) });
    });

    it("a green re-run waits for Autoland's word on it; a hold Autoland names still frees the lock, never lands", () => {
      const green = { ...red, conclusion: 'success', run_attempt: 2, run_started_at: '2026-12-12T11:45:00Z', updated_at: '2026-12-12T11:58:00Z' };
      expect(timerDecision({ lock: noted, run: green, tip, noteAt, recover: true, now })).toMatchObject({ act: 'wait', why: expect.stringMatching(/after Autoland's last word/) });
      // Autoland's word never came (30 min on): act on the word there is, as before.
      expect(timerDecision({ lock: noted, run: green, tip, noteAt, now: new Date('2026-12-12T12:30:00Z') })).toMatchObject({ act: 'giveup', fail: true });
      const held = { ...mine, note: 'check/train-1 holds held wip/x (abc12345): reason. Drop it from the train and run the train again' };
      expect(timerDecision({ lock: held, run: green, tip, noteAt: new Date('2026-12-12T11:59:00Z'), recover: true, now })).toMatchObject({ act: 'giveup', why: expect.stringMatching(/holds held wip\/x/) });
    });
  });

  it("doesn't start the set it gave up on until the set changes", () => {
    const gaveUp = redSets(['free', `Was: x; freed by the train timer: red twice`, `Timer set: ${setKey([a, b])}`, ', 2026.']);
    expect(gaveUp).toEqual([`wip/a@aaaaaaaa wip/b@bbbbbbbb`]);
    expect(timerDecision({ lock: free, landable: [a, b], gaveUp, now })).toMatchObject({ act: 'none', why: expect.stringMatching(/red twice/) });
    expect(timerDecision({ lock: free, landable: [a, { ...b, tip: 'c'.repeat(40) }], gaveUp, now }).act).toBe('start');
    expect(timerDecision({ lock: free, landable: [{ ...a, greenAt: ago(200) }], gaveUp, now }).act).toBe('start');
  });

  it('reads Ready to land from main and the notes branches, each branch once', () => {
    const q = (...l) => `## Ready to land\n${l.join('\n')}\n## Maps\n`;
    const e = mergeEntries([q('- `wip/a` · abcdef1 · 44000000001'), q('- `wip/a` · abcdef9 · 44000000009', '- `wip/n` · abcdef2 · 44000000002')]);
    expect(e.map((x) => [x.branch, x.sha])).toEqual([['wip/a', 'abcdef1'], ['wip/n', 'abcdef2']]);
  });
});

describe('Ready to land, as it is written', () => {
  it('reads an entry inside one pair of backticks, and a claude/ branch', () => {
    const e = readyEntries('## Ready to land\n- `wip/a · 1576d7e93 · 48996109363` (lane B, notes)\n- `claude/project-thread-8cboex · abbb5cecf · 48944687151` (notes)\n- `main · abbb5cecf · 48944687151`');
    expect(e.map((x) => [x.branch, x.sha, x.run, x.notes])).toEqual([['wip/a', '1576d7e93', 48996109363, '(lane B, notes)'], ['claude/project-thread-8cboex', 'abbb5cecf', 48944687151, '(notes)'], [undefined, undefined, undefined, undefined]]);
    expect(e[2].error).toMatch(/not a wip/);
    expect(trainBranch('claude/x')).toBe('claude/x');
  });

  it('a newer green run for the same code plus docs keeps the entry landable', () => {
    const full = 'abcdef12' + 'f'.repeat(32);
    const green = { id: 1, head_sha: full, head_branch: 'check/a', status: 'completed', conclusion: 'success' };
    const newer = { ...green, id: 2, head_sha: 'e'.repeat(40) };
    const base = { entry: { branch: 'wip/a', sha: 'abcdef12', run: 1 }, run: green, tip: 'e'.repeat(40), onMain: false, docsSince: true };
    expect(readyVerdict({ ...base, latest: newer }).why).toMatch(/newer run/);
    expect(readyVerdict({ ...base, latest: newer, latestDocsOnly: true }).ok).toBe(true);
    expect(readyVerdict({ ...base, latest: { ...newer, conclusion: 'failure' }, latestDocsOnly: true }).why).toMatch(/newer run/);
  });
});

describe('whole looks on a scratch repository', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'timer-looks-test-'));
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
  let clock = '2026-12-12T12:00:00Z';
  // Its own temp directory: train.test.mjs looks for leftover train-* worktrees in the shared one.
  mkdirSync(join(tmp, 'tmp'));
  const env = () => ({ ...process.env, TMPDIR: join(tmp, 'tmp'), PATH: `${bin}:${process.env.PATH}`, TRAIN_ROOT: clone, GH_REPO: 'o/r', LANDING_LOCK_NOW: clock, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.invalid', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.invalid' });
  const timer = (...x) => spawnSync('node', [script, ...x], { cwd: clone, env: env(), encoding: 'utf8' });
  const trainCli = (...x) => spawnSync('node', [trainScript, ...x], { cwd: clone, env: env(), encoding: 'utf8' });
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
  const clash = branchOff('wip/clash', 'a.txt', 'a clash\n');
  const run = (id, sha, branch, updated, more = {}) => ({ id, head_sha: sha, head_branch: branch, status: 'completed', conclusion: 'success', updated_at: updated, run_attempt: 1, html_url: `u/${id}`, ...more });
  const runs = { 44000000001: run(44000000001, one, 'check/one', '2026-12-12T11:30:00Z'), 44000000002: run(44000000002, two, 'check/two', '2026-12-12T11:40:00Z'), 44000000003: run(44000000003, clash, 'check/clash', '2026-12-12T11:45:00Z') };
  const serve = (extra = {}) => {
    const table = {};
    for (const r of Object.values(runs)) {
      table[`actions/runs/${r.id}`] = r;
      table[`runs?branch=${encodeURIComponent(r.head_branch)}&`] = { workflow_runs: [r] };
    }
    writeFileSync(api, JSON.stringify({ ...table, ...extra }));
  };
  serve();
  // The Ready to land lines wait on a notes branch, as the lanes write them; main's list is empty.
  const entry = (bname, sha, id) => `- \`${bname} · ${sha.slice(0, 9)} · ${id}\` (notes)`;
  const notes = (...lines) => branchOff('wip/notes-lead', 'docs/QUEUE.md', `# Q\n\n## Ready to land\n${lines.join('\n')}\n\n## Done\n`);
  notes(entry('wip/one', one, 44000000001));
  git(clone, 'checkout', '-q', '--detach', 'origin/main');
  const mainBefore = git(origin, 'rev-parse', 'main');

  it('one branch, green for half an hour: waits; nothing is written', () => {
    const r = timer();
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/nothing to do: wip\/one is the only landable branch and has waited 30 min of 2 h/);
    expect(trains()).toEqual([]);
  });

  it('a hold line on main stops it', () => {
    clock = '2026-12-12T14:00:00Z';
    git(clone, 'checkout', '-q', '-B', 'hold', 'origin/main');
    writeFileSync(join(clone, 'docs/QUEUE.md'), '# Q\n\nTrains: hold\n\n## Ready to land\n\n## Done\n');
    git(clone, 'commit', '-qam', 'hold');
    git(clone, 'push', '-q', 'origin', 'HEAD:main');
    expect(timer().stdout).toMatch(/Trains: hold/);
    git(origin, 'update-ref', 'refs/heads/main', mainBefore);
    git(clone, 'checkout', '-q', '--detach', 'origin/main');
    expect(trains()).toEqual([]);
    clock = '2026-12-12T12:00:00Z';
  });

  it("someone else's lock goes first", () => {
    notes(entry('wip/one', one, 44000000001), entry('wip/two', two, 44000000002), entry('wip/clash', clash, 44000000003));
    git(clone, 'checkout', '-q', '--detach', 'origin/main');
    expect(trainCli('--lock', '--holder', 'splitters lead').status).toBe(0);
    const r = timer();
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/held by splitters lead.*theirs goes first/);
    expect(trains()).toEqual([]);
    expect(trainCli('--unlock', '--holder', 'splitters lead').status).toBe(0);
  });

  it('a dry run shows the candidate and starts nothing', () => {
    const r = timer('--dry-run');
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/start: 3 branches are landable/);
    expect(r.stdout).toMatch(/left out wip\/clash: conflicts in a.txt/);
    expect(trains()).toEqual([]);
    expect(lockLine()).toBe('free');
  });

  let train;
  it('starts a train of the landable branches and the notes, leaving a conflicting branch out; main untouched', () => {
    const r = timer();
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/Started check\/train-20261212-120000 at [0-9a-f]{8}: wip\/one, wip\/two, wip\/notes-lead\. Left out .*wip\/clash \(a\.txt\)/);
    [train] = trains();
    expect(git(origin, 'show', `${train}:a.txt`)).toBe('a one');
    expect(git(origin, 'show', `${train}:b.txt`)).toBe('b two');
    expect(git(origin, 'show', `${train}:docs/QUEUE.md`)).toMatch(/wip\/two/);
    expect(lockLine()).toBe(`held by ${TIMER_HOLDER}, train ${train}, 2026-12-12T12:00:00.000Z`);
    expect(git(origin, 'rev-parse', 'main')).toBe(mainBefore);
  });

  it('while its train is checked it waits; red, it re-runs the failed jobs once; red again, it frees the lock and fails', () => {
    const tip = git(origin, 'rev-parse', train);
    const latest = (more) => serve({ [`runs?branch=${encodeURIComponent(train)}&`]: { workflow_runs: [run(45, tip, train, '2026-12-12T12:30:00Z', more)] } });
    clock = '2026-12-12T12:30:00Z';
    latest({ status: 'in_progress', conclusion: null });
    expect(timer().stdout).toMatch(/nothing to do: the timer's train .* is being checked/);
    // Autoland's word, written into the lock as it writes it.
    latest({ conclusion: 'failure' });
    const lockTip = git(origin, 'rev-parse', 'landing-lock');
    const noted = git(clone, 'commit-tree', '4b825dc642cb6eb9a060e54bf8d69288fbee4904', '-p', lockTip, '-m', `${lockLine()}\n\nNot landed by CI: the latest CI run on ${train} ended failure (u/45)`);
    git(clone, 'push', '-q', 'origin', `${noted}:refs/heads/landing-lock`);
    let r = timer();
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/rerun: .* is red/);
    expect(execFileSync('cat', [calls], { encoding: 'utf8' })).toBe('repos/o/r/actions/runs/45/rerun-failed-jobs\n');
    latest({ conclusion: 'failure', run_attempt: 2 });
    clock = '2026-12-12T13:00:00Z';
    r = timer();
    expect(r.status).toBe(1);
    expect(r.stdout).toMatch(/giveup: .* is red twice/);
    expect(lockLine()).toBe('free');
    expect(git(origin, 'log', '-1', '--format=%B', 'landing-lock')).toContain(`Timer set: wip/one@${one.slice(0, 8)} wip/two@${two.slice(0, 8)}`);
  });

  it("doesn't start the same set again (the rest of the list still conflicts); a changed set starts a new train", () => {
    clock = '2026-12-12T13:30:00Z';
    let r = timer();
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/nothing to do: what merges is the set that went red twice/);
    expect(trains()).toEqual([train]);
    expect(lockLine()).toBe('free');
    // wip/two is fixed and green again: a new set.
    git(clone, 'checkout', '-q', '-B', 'two-fix', 'origin/wip/two');
    writeFileSync(join(clone, 'b.txt'), 'b two, fixed\n');
    git(clone, 'commit', '-qam', 'fix');
    git(clone, 'push', '-q', 'origin', 'HEAD:refs/heads/wip/two');
    const fixed = git(clone, 'rev-parse', 'HEAD');
    runs[44000000004] = run(44000000004, fixed, 'check/two', '2026-12-12T13:20:00Z');
    delete runs[44000000002];
    serve();
    notes(entry('wip/one', one, 44000000001), entry('wip/two', fixed, 44000000004), entry('wip/clash', clash, 44000000003));
    git(clone, 'checkout', '-q', '--detach', 'origin/main');
    r = timer();
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/Started check\/train-20261212-133000/);
    expect(git(origin, 'show', 'check/train-20261212-133000:b.txt')).toBe('b two, fixed');
    expect(git(origin, 'rev-parse', 'main')).toBe(mainBefore);
  });
});
