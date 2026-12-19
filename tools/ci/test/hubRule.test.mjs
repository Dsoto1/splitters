// The hub rule, checked by the tools (tools/ci/hubRule.mjs; CLAUDE.md, "Hub changes"): a branch that changes
// packages/server or infra needs a hold or the owner's go in docs/ci/holds.json. The rule itself (the go's window to
// the second, revocation), then on a scratch repository, in train.mjs and canCheck.mjs alike: a missing hold, an active
// hold, the go, a hub file changed after it, a clean client change; and the rule asked again at landing (--land,
// Autoland, --lock, the timer's list) when a go ran out or was revoked after the train was built.
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { parseHolds } from '../holds.mjs';
import { autoland } from '../autoland.mjs';
import { goWindow, hubVerdict, isHubPath, parseHubGos } from '../hubRule.mjs';

const now = new Date('2026-12-15T16:00:00Z');
const raw = { branch: 'wip/hub', sha: 'abc1234', from: '2026-12-15T15:30:00Z', until: '2026-12-16T00:00:00Z', backup: "the owner's backup, 15:27 UTC", go: 'owner: "Land hub train today"' };
const file = (holds = [], hubGo) => JSON.stringify({ holds, ...(hubGo ? { hubGo } : {}) });
const read = (...entries) => parseHubGos(file([], entries)).gos;
const go = read(raw)[0];

describe('the hub rule', () => {
  it('knows the hub\'s folders', () => {
    expect(['packages/server/src/server.ts', 'packages/server/test/a.test.ts', 'packages/server/package.json', 'infra/tiletrigger-update.sh', './infra/x'].every(isHubPath)).toBe(true);
    expect(['packages/shared/src/sim/match.ts', 'packages/serverless/x.ts', 'docs/infra/x.md', 'tools/infra/x', 'infra'].some(isHubPath)).toBe(false);
  });

  it('reads the goes beside the holds: branch, sha, the window, the backup and the owner\'s words, all needed', () => {
    expect(parseHubGos(file([], [raw]))).toEqual({ gos: [{ ...raw, from: Date.parse(raw.from), until: Date.parse(raw.until) }], errors: [] });
    expect(parseHubGos(file())).toEqual({ gos: [], errors: [] });
    expect(parseHubGos('')).toEqual({ gos: [], errors: [] });
    expect(read({ ...raw, from: '2026-12-15T15:30Z' })[0].from).toBe(Date.parse(raw.from));
    // The holds reader is not disturbed by the list, nor this one by the holds.
    expect(parseHolds(file([{ branch: 'wip/a', reason: 'x' }], [raw]))).toMatchObject({ errors: [], holds: [{ branch: 'wip/a' }] });
    const err = (over) => parseHubGos(file([], [{ ...raw, ...over }])).errors.join(' | ');
    expect(parseHubGos('{').errors[0]).toMatch(/not JSON/);
    expect(parseHubGos(JSON.stringify({ holds: [], hubGo: {} })).errors[0]).toMatch(/not a list/);
    expect(err({ branch: 'main' })).toMatch(/hubGo 1: branch main is not a wip/);
    expect(err({ sha: undefined })).toMatch(/sha \(none\) is not 7 to 40 hex/);
    expect(err({ backup: ' ' })).toMatch(/no backup/);
    expect(err({ go: undefined })).toMatch(/no go/);
    expect(err({ revoked: '' })).toMatch(/revoked is empty/);
    // The window is written out, in UTC, and can't be stretched: no bare date, no local time, at most 24 hours.
    expect(err({ from: undefined })).toMatch(/from \(none\) is not a UTC time/);
    expect(err({ until: '2026-12-16' })).toMatch(/until 2026-12-16 is not a UTC time/);
    expect(err({ from: '2026-12-15T15:30:00+01:00' })).toMatch(/from .* is not a UTC time/);
    expect(err({ until: '2026-11-31T00:00:00Z' })).toMatch(/until 2026-11-31T00:00:00Z is not a UTC time/);
    expect(err({ until: raw.from })).toMatch(/is not after from/);
    expect(err({ until: '2026-12-15T12:00:00Z' })).toMatch(/is not after from/);
    expect(err({ until: '2026-12-16T15:30:01Z' })).toMatch(/longer than 24 hours/);
    expect(err({ until: '2026-12-16T15:30:00Z' })).toBe('');
    expect(err({ until: '2026-12-22T00:00:00Z' })).toMatch(/longer than 24 hours/);
  });

  it('the window to the second: not before from, not at or after until; midnight is the end, not the next day', () => {
    const at = (t) => goWindow(go, new Date(t));
    expect([at('2026-12-15T15:29:59Z'), at('2026-12-15T15:30:00Z'), at('2026-12-15T15:30:01Z')]).toEqual(['early', 'ok', 'ok']);
    expect([at('2026-12-15T23:59:59Z'), at('2026-12-16T00:00:00Z'), at('2026-12-16T00:00:01Z')]).toEqual(['ok', 'expired', 'expired']);
    expect([at('2026-12-14T16:00:00Z'), at('2026-12-16T16:00:00Z')]).toEqual(['early', 'expired']);
    // A window that opens at midnight: one second each side.
    const day = read({ ...raw, from: '2026-12-16T00:00:00Z', until: '2026-12-17T00:00:00Z' })[0];
    expect([goWindow(day, new Date('2026-12-15T23:59:59Z')), goWindow(day, new Date('2026-12-16T00:00:01Z')), goWindow(day, new Date('2026-12-16T23:59:59Z')), goWindow(day, new Date('2026-12-17T00:00:01Z'))]).toEqual(['early', 'ok', 'ok', 'expired']);
  });

  it('a clean change passes; a hub change needs a hold or a go in force that covers it', () => {
    const files = ['packages/server/src/tools/gun-report.ts'];
    const { holds } = parseHolds(file([{ branch: 'wip/hub', reason: 'deploys the hub' }]));
    expect(hubVerdict({ names: ['wip/client'], files: [], now })).toMatchObject({ ok: true, hub: false });
    // The missing hold (train 091309).
    expect(hubVerdict({ names: ['wip/hub'], files, now })).toMatchObject({ ok: false, why: expect.stringMatching(/^wip\/hub changes the hub \(packages\/server\/src\/tools\/gun-report\.ts\) with no hold and no go in docs\/ci\/holds\.json/) });
    // An active hold: it may be checked; it never lands.
    expect(hubVerdict({ names: ['check/hub', 'wip/hub'], files, holds, now })).toMatchObject({ ok: true, hub: true, held: { as: 'held' } });
    expect(hubVerdict({ names: ['check/hub', 'wip/hub'], files, holds, now, landing: true })).toMatchObject({ ok: false, why: expect.stringMatching(/held: deploys the hub: a held branch does not land/) });
    expect(hubVerdict({ names: [], sha: 'abc1234def', files, holds: parseHolds(file([{ sha: 'abc1234', reason: 'deploys the hub' }])).holds, now })).toMatchObject({ ok: true, held: { as: 'held' } });
    // The go.
    expect(hubVerdict({ names: ['wip/hub'], files, gos: [go], now, landing: true })).toMatchObject({ ok: true, hub: true, go, why: expect.stringMatching(/the owner's go covers it at abc1234 until 2026-12-16T00:00:00Z \(owner: "Land hub train today"; backup: the owner's backup, 15:27 UTC\)/) });
    expect(hubVerdict({ names: ['wip/other'], files, gos: [go], now }).ok).toBe(false);
    expect(hubVerdict({ names: ['wip/hub'], files, gos: [go], covers: () => 'the hub changed since (infra/a.sh)', now })).toMatchObject({ ok: false, why: expect.stringMatching(/the go for wip\/hub at abc1234 doesn't cover it: the hub changed since \(infra\/a\.sh\)/) });
    // Not yet, and no longer: each says which, with both times.
    expect(hubVerdict({ names: ['wip/hub'], files, gos: [go], now: new Date('2026-12-15T15:29:59Z') })).toMatchObject({ ok: false, why: expect.stringMatching(/no go in force \(the go for wip\/hub at abc1234 is not valid yet: it starts 2026-12-15T15:30:00Z, and it is 2026-12-15T15:29:59Z\)/) });
    expect(hubVerdict({ names: ['wip/hub'], files, gos: [go], now: new Date('2026-12-15T23:59:59Z') }).ok).toBe(true);
    expect(hubVerdict({ names: ['wip/hub'], files, gos: [go], now: new Date('2026-12-16T00:00:00Z') })).toMatchObject({ ok: false, why: expect.stringMatching(/the go for wip\/hub at abc1234 has expired: it ran until 2026-12-16T00:00:00Z, and it is 2026-12-16T00:00:00Z/) });
    // An expired go beside one in force: the one in force counts.
    expect(hubVerdict({ names: ['wip/hub'], files, gos: [...read({ ...raw, from: '2026-12-01T00:00Z', until: '2026-12-02T00:00Z' }), go], now }).ok).toBe(true);
  });

  it('revoking a go: a hold on the branch or the sha, a revoked entry in any copy, or the entry gone', () => {
    const files = ['infra/update.sh'];
    const ok = (over) => hubVerdict({ names: ['wip/hub'], sha: 'abc1234def', files, gos: [go], now, landing: true, ...over });
    expect(ok({}).ok).toBe(true);
    // A hold always wins over a go.
    expect(ok({ holds: parseHolds(file([{ branch: 'wip/hub', reason: 'the owner said stop' }])).holds })).toMatchObject({ ok: false, why: expect.stringMatching(/held: the owner said stop/) });
    expect(ok({ holds: parseHolds(file([{ sha: 'abc1234', reason: 'that commit' }])).holds }).ok).toBe(false);
    // The same go marked revoked in another copy of the file (a notes branch's) cancels it in every copy.
    const revoked = read({ ...raw, revoked: 'owner, 16:40: not today' })[0];
    expect(ok({ gos: [go, revoked] })).toMatchObject({ ok: false, why: expect.stringMatching(/no go in force \(the go for wip\/hub at abc1234 was revoked \(owner, 16:40: not today\)\)/) });
    expect(ok({ gos: [revoked] })).toMatchObject({ ok: false, why: expect.stringMatching(/was revoked/) });
    expect(ok({ gos: [go, read({ ...raw, sha: 'abc1234def0', revoked: 'x' })[0]] }).ok).toBe(false);
    // A revoked go for another commit of the branch leaves this one alone.
    expect(ok({ gos: [go, read({ ...raw, sha: 'fff0000', revoked: 'x' })[0]] }).ok).toBe(true);
    // The entry taken out.
    expect(ok({ gos: [] })).toMatchObject({ ok: false, why: expect.stringMatching(/no hold and no go/) });
  });
});

describe('the hub rule on a scratch repository', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'hubrule-test-'));
  afterAll(() => rmSync(tmp, { recursive: true, force: true }));
  const origin = join(tmp, 'origin.git');
  const clone = join(tmp, 'clone');
  const bin = join(tmp, 'bin');
  mkdirSync(join(tmp, 'tmp'));
  mkdirSync(bin);
  const runs = {};
  const api = join(tmp, 'api.json');
  writeFileSync(join(bin, 'gh'), `#!/usr/bin/env node
const fs = require('node:fs');
const path = process.argv[process.argv.length - 1];
const table = JSON.parse(fs.readFileSync(${JSON.stringify(api)}, 'utf8'));
const key = Object.keys(table).filter((k) => path.includes(k)).sort((x, y) => y.length - x.length)[0];
if (!key) process.exit(1);
process.stdout.write(JSON.stringify(table[key]));
`);
  chmodSync(join(bin, 'gh'), 0o755);
  const serve = () => {
    const table = { 'runs?status=': { workflow_runs: [] } };
    for (const r of Object.values(runs)) {
      table[`actions/runs/${r.id}`] = r;
      table[`runs?branch=${encodeURIComponent(r.head_branch)}&`] = { workflow_runs: [r] };
    }
    writeFileSync(api, JSON.stringify(table));
  };
  const git = (cwd, ...x) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...x], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const env = { ...process.env, TMPDIR: join(tmp, 'tmp'), PATH: `${bin}:${process.env.PATH}`, TRAIN_ROOT: clone, GH_REPO: 'o/r', TRAIN_SKIP_RUN_COUNT: '1', LANDING_LOCK_NOW: now.toISOString(), GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.invalid', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.invalid' };
  const cliAt = (at, script, ...x) => spawnSync('node', [new URL(`../${script}`, import.meta.url).pathname, ...x], { cwd: clone, env: { ...env, LANDING_LOCK_NOW: at }, encoding: 'utf8' });
  const cli = (script, ...x) => cliAt(now.toISOString(), script, ...x);

  git(tmp, 'init', '-q', '--bare', '-b', 'main', origin);
  git(tmp, 'clone', '-q', origin, clone);
  const write = (files) => {
    for (const [f, t] of Object.entries(files)) {
      mkdirSync(dirname(join(clone, f)), { recursive: true });
      writeFileSync(join(clone, f), t);
    }
  };
  write({ 'a.txt': 'a\n', 'packages/server/src/server.ts': 'server\n', 'packages/server/src/tools/gun-report.ts': 'report\n', 'infra/update.sh': 'update\n', 'packages/client/src/hud.ts': 'hud\n', 'docs/QUEUE.md': '# Q\n\n## Ready to land\n\n## Done\n', 'docs/ci/holds.json': file() });
  git(clone, 'add', '-A');
  git(clone, 'commit', '-qm', 'base');
  git(clone, 'push', '-q', 'origin', 'HEAD:main');
  const commitOn = (ref, name, files, msg = name) => {
    git(clone, 'fetch', '-q', 'origin');
    git(clone, 'checkout', '-q', '-B', `tmp-${name.replace(/\//g, '-')}`, ref);
    write(files);
    git(clone, 'add', '-A');
    git(clone, 'commit', '-qm', msg);
    git(clone, 'push', '-q', '--force', 'origin', `HEAD:refs/heads/${name}`);
    const sha = git(clone, 'rev-parse', 'HEAD');
    git(clone, 'checkout', '-q', '--detach', 'origin/main');
    return sha;
  };
  const setNotes = (holds, hubGo, branch = 'wip/notes-lead') => commitOn('origin/main', branch, { 'docs/ci/holds.json': file(holds, hubGo) }, 'notes');
  // A report tool under packages/server, no server runtime code: train 091309's case.
  const hub = commitOn('origin/main', 'wip/hub', { 'packages/server/src/tools/gun-report.ts': 'report 2\n' });
  const box = commitOn('origin/main', 'wip/box', { 'infra/update.sh': 'update 2\n' });
  const client = commitOn('origin/main', 'wip/client', { 'packages/client/src/hud.ts': 'hud 2\n' });
  const green = (id, sha, branch) => (runs[id] = { id, head_sha: sha, head_branch: branch, status: 'completed', conclusion: 'success', updated_at: '2026-12-15T15:50:00Z', run_attempt: 1, html_url: `u/${id}` });
  green(47000000001, hub, 'check/hub');
  green(47000000002, client, 'check/client');
  serve();
  const entry = (b, s, id) => `- \`${b}\` · ${s.slice(0, 9)} · ${id}`;
  commitOn('origin/main', 'main', { 'docs/QUEUE.md': `# Q\n\n## Ready to land\n${entry('wip/hub', hub, 47000000001)}\n${entry('wip/client', client, 47000000002)}\n\n## Done\n` }, 'ready');
  const hold = { branch: 'wip/hub', reason: 'deploys the hub (gun-report.ts)', next: "the owner's backup and that day's go", owner: 'lane B lead', since: '2026-12-15' };

  const goFor = (over = {}) => ({ branch: 'wip/hub', sha: hub.slice(0, 9), from: '2026-12-15T15:30:00Z', until: '2026-12-16T00:00:00Z', backup: "the owner's backup, 15:27 UTC", go: 'owner: "go"', ...over });
  const lockSubject = () => git(origin, 'log', '-1', '--format=%s', 'landing-lock');

  it('no hold: a train by hand refuses the server and the infra branch, and takes a clean client change', () => {
    let r = cli('train.mjs', '--no-push', 'wip/client', 'wip/hub');
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/not merged \(the hub rule\):\n {2}wip\/hub changes the hub \(packages\/server\/src\/tools\/gun-report\.ts\) with no hold and no go in docs\/ci\/holds\.json/);
    r = cli('train.mjs', '--no-push', 'wip/box');
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/wip\/box changes the hub \(infra\/update\.sh\)/);
    r = cli('train.mjs', '--no-push', 'wip/client');
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/merged wip\/client/);
    expect(r.stdout).not.toMatch(/hub/);
  });

  it('no hold: --ready and the timer\'s own list show it NOT YET, and the timer trains the rest without it', () => {
    const r = cli('train.mjs', '--ready');
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/NOT YET\s+wip\/hub {2}wip\/hub changes the hub .* with no hold and no go/);
    expect(r.stdout).toMatch(/Landable, in list order: wip\/client\n/);
    // Two hours on, the one landable branch starts a train: the client change alone.
    const t = cliAt('2026-12-15T18:00:00Z', 'trainTimer.mjs', '--dry-run');
    expect(t.status, t.stderr).toBe(0);
    expect(t.stdout).toMatch(/NOT YET\s+wip\/hub {2}wip\/hub changes the hub/);
    expect(t.stdout).toMatch(/LANDABLE\s+wip\/client/);
    expect(t.stdout).toMatch(/merged wip\/client/);
    expect(t.stdout).not.toMatch(/merged wip\/hub/);
  });

  it('no hold: canCheck says WAIT for the hub branch whatever the runners do, and GO for the client change', () => {
    git(clone, 'checkout', '-q', '-B', 'hub', 'origin/wip/hub');
    let r = cli('canCheck.mjs', '--branch', 'check/hub');
    expect(r.status).toBe(1);
    expect(r.stdout).toMatch(/^WAIT: check\/hub changes the hub \(packages\/server\/src\/tools\/gun-report\.ts\) with no hold and no go/);
    // By hand, the lock isn't given to a checkout that would land it either.
    r = cli('train.mjs', '--lock', '--holder', 'lead');
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/not taking the landing lock: .* changes the hub .* with no hold and no go/);
    git(clone, 'checkout', '-q', '-B', 'client', 'origin/wip/client');
    r = cli('canCheck.mjs', '--branch', 'check/client');
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/^GO: the lock is free/);
    expect(r.stdout).not.toMatch(/Hub change/);
    git(clone, 'checkout', '-q', '--detach', 'origin/main');
  });

  it('an active hold: it may be checked, and no train takes it', () => {
    setNotes([hold]);
    git(clone, 'checkout', '-q', '-B', 'hub', 'origin/wip/hub');
    const c = cli('canCheck.mjs', '--branch', 'check/hub');
    expect(c.status, c.stderr).toBe(0);
    expect(c.stdout).toMatch(/^Hub change: check\/hub changes the hub .*held: deploys the hub \(gun-report\.ts\).*It may be checked; it does not land/);
    expect(c.stdout).toMatch(/^GO: /m);
    git(clone, 'checkout', '-q', '--detach', 'origin/main');
    const r = cli('train.mjs', '--no-push', 'wip/client', 'wip/hub');
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/held, not merged:\n {2}wip\/hub: held: deploys the hub/);
    expect(cli('train.mjs', '--ready').stdout).toMatch(/NOT YET\s+wip\/hub {2}held: deploys the hub/);
    // A hold beside a go: the hold wins, in both tools' words.
    setNotes([hold], [goFor()]);
    expect(cli('train.mjs', '--no-push', 'wip/hub').stderr).toMatch(/held, not merged/);
    git(clone, 'checkout', '-q', '-B', 'hub', 'origin/wip/hub');
    expect(cli('canCheck.mjs', '--branch', 'check/hub').stdout).toMatch(/held: deploys the hub/);
    git(clone, 'checkout', '-q', '--detach', 'origin/main');
  });

  it("the owner's go, recorded as the hold comes off: both tools take it inside its window, to the second, and not outside", () => {
    setNotes([], [goFor()]);
    let r = cli('train.mjs', '--no-push', 'wip/client', 'wip/hub');
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/wip\/hub changes the hub \(packages\/server\/src\/tools\/gun-report\.ts\); the owner's go covers it at [0-9a-f]{9} until 2026-12-16T00:00:00Z/);
    expect(r.stdout).toMatch(/merged wip\/hub/);
    expect(cli('train.mjs', '--ready').stdout).toMatch(/Landable, in list order: wip\/hub wip\/client\n/);
    const train = (at) => cliAt(at, 'train.mjs', '--no-push', 'wip/hub');
    expect(train('2026-12-15T15:29:59Z').stderr).toMatch(/is not valid yet: it starts 2026-12-15T15:30:00Z, and it is 2026-12-15T15:29:59Z/);
    expect(train('2026-12-15T15:30:00Z').status).toBe(0);
    expect(train('2026-12-15T23:59:59Z').status).toBe(0);
    expect(train('2026-12-16T00:00:00Z').stderr).toMatch(/has expired: it ran until 2026-12-16T00:00:00Z, and it is 2026-12-16T00:00:00Z/);
    expect(train('2026-12-16T00:00:01Z').status).toBe(1);
    git(clone, 'checkout', '-q', '-B', 'hub', 'origin/wip/hub');
    const check = (at) => cliAt(at, 'canCheck.mjs', '--branch', 'check/hub');
    expect(check('2026-12-15T23:59:59Z').stdout).toMatch(/^Hub change: check\/hub changes the hub .*the owner's go covers it.*\nGO: /);
    expect(check('2026-12-16T00:00:01Z')).toMatchObject({ status: 1, stdout: expect.stringMatching(/^WAIT: .*has expired/) });
    expect(check('2026-12-15T15:29:59Z')).toMatchObject({ status: 1, stdout: expect.stringMatching(/^WAIT: .*is not valid yet/) });
    git(clone, 'checkout', '-q', '--detach', 'origin/main');
  });

  it('a go is for the commit it names: a later commit that leaves the hub alone is covered, a hub file changed after it is not', () => {
    const first = hub;
    commitOn('origin/wip/hub', 'wip/hub2', { 'a.txt': 'a 2\n' }, 'not the hub');
    setNotes([], [goFor({ branch: 'wip/hub2' })]);
    expect(cli('train.mjs', '--no-push', 'wip/hub2').status).toBe(0);
    commitOn('origin/wip/hub2', 'wip/hub2', { 'packages/server/src/server.ts': 'server 2\n' }, 'the hub again');
    const r = cli('train.mjs', '--no-push', 'wip/hub2');
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(new RegExp(`the go for wip/hub2 at ${first.slice(0, 9)} doesn't cover it: the hub changed since \\(packages/server/src/server\\.ts\\)`));
    git(clone, 'checkout', '-q', '-B', 'hub2', 'origin/wip/hub2');
    expect(cli('canCheck.mjs', '--branch', 'check/hub2')).toMatchObject({ status: 1, stdout: expect.stringMatching(/^WAIT: .*the hub changed since/) });
    git(clone, 'checkout', '-q', '--detach', 'origin/main');
    // A go for another branch is none for this one.
    setNotes([], [goFor({ branch: 'wip/box', sha: box.slice(0, 9) })]);
    expect(cli('train.mjs', '--no-push', 'wip/hub').status).toBe(1);
    expect(cli('train.mjs', '--no-push', 'wip/box').status).toBe(0);
  });

  it('a go that does not read stops every train, like a hold that does not', () => {
    setNotes([], [{ branch: 'wip/hub' }]);
    const r = cli('train.mjs', '--no-push', 'wip/client');
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/holds file doesn't read.*hubGo 1: sha \(none\)/s);
    git(clone, 'checkout', '-q', '-B', 'client', 'origin/wip/client');
    const c = cli('canCheck.mjs', '--branch', 'check/client');
    expect(c.status).toBe(2);
    expect(c.stdout).toMatch(/^CAN'T TELL: the holds file doesn't read/);
    git(clone, 'checkout', '-q', '--detach', 'origin/main');
  });

  // The rule asked again at landing. A train built at 16:00 inside the go's window, green; then the clock, a
  // revocation or a hold changes before main moves.
  let trainBranch;
  let trainTip;
  const getRun = () => runs[47000000009];
  const mainNow = () => git(origin, 'rev-parse', 'main');

  it('a train built inside the window: --land and Autoland stop once the go has expired; main stays, the lock stays', () => {
    setNotes([], [goFor()]);
    const r = cli('train.mjs', '--holder', 'lead', 'wip/client', 'wip/hub');
    expect(r.status, r.stderr).toBe(0);
    trainBranch = /Pushed [0-9a-f]+ to (check\/train-\S+):/.exec(r.stdout)[1];
    trainTip = git(origin, 'rev-parse', trainBranch);
    green(47000000009, trainTip, trainBranch);
    serve();
    const before = mainNow();
    // One second past the window.
    const late = cliAt('2026-12-16T00:00:01Z', 'train.mjs', '--land', trainTip, '--branch', trainBranch, '--holder', 'lead');
    expect(late.status).toBe(1);
    expect(late.stderr).toMatch(/not landing: wip\/hub changes the hub .*the go for wip\/hub at [0-9a-f]{9} has expired: it ran until 2026-12-16T00:00:00Z, and it is 2026-12-16T00:00:01Z/);
    expect(late.stderr).toMatch(/main is not moved and the lock stays yours/);
    const a = autoland({ root: clone, getRun, canLand: true, now: new Date('2026-12-16T00:00:01Z') });
    expect(a).toMatchObject({ act: 'noted', why: expect.stringMatching(/has expired: it ran until 2026-12-16T00:00:00Z.*Record the owner's new go and run Autoland again/) });
    expect(mainNow()).toBe(before);
    expect(lockSubject()).toMatch(/^held by lead, train check\/train-/);
    expect(git(origin, 'log', '-1', '--format=%B', 'landing-lock')).toMatch(/Not landed by CI: wip\/hub changes the hub .*has expired/);
    expect(cliAt('2026-12-16T00:00:01Z', 'train.mjs', '--lock-status').stdout).toMatch(/has expired/);
  });

  it('revoked after the train was built: a revoked entry on another notes branch, or a hold, stops both landings', () => {
    const before = mainNow();
    setNotes([], [goFor({ revoked: 'owner, 16:40: not today' })], 'wip/notes-b');
    const r = cli('train.mjs', '--land', trainTip, '--branch', trainBranch, '--holder', 'lead');
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/not landing: .*the go for wip\/hub at [0-9a-f]{9} was revoked \(owner, 16:40: not today\)/);
    expect(autoland({ root: clone, getRun, canLand: true, now })).toMatchObject({ act: 'noted', why: expect.stringMatching(/was revoked/) });
    // The revocation withdrawn, a hold instead: --land had no hold check of its own before.
    setNotes([], [], 'wip/notes-b');
    setNotes([hold], [goFor()]);
    const h = cli('train.mjs', '--land', trainTip, '--branch', trainBranch, '--holder', 'lead');
    expect(h.status).toBe(1);
    expect(h.stderr).toMatch(/not landing: .*held: deploys the hub \(gun-report\.ts\).*a held branch does not land/);
    expect(autoland({ root: clone, getRun, canLand: true, now })).toMatchObject({ act: 'noted', why: expect.stringMatching(/held wip\/hub/) });
    expect(mainNow()).toBe(before);
    expect(lockSubject()).toMatch(/^held by lead/);
  });

  it('the go in force again, one second before it ends: Autoland lands the train and frees the lock', () => {
    setNotes([], [goFor()]);
    const a = autoland({ root: clone, getRun, canLand: true, now: new Date('2026-12-15T23:59:59Z') });
    expect(a.act, a.why).toBe('landed');
    expect(spawnSync('git', ['merge-base', '--is-ancestor', hub, 'main'], { cwd: origin }).status).toBe(0);
    expect(lockSubject()).toBe('free');
  });

  it('--land inside the window lands; a train with no hub change is never asked for a go', () => {
    // wip/box under its own go, landed by hand with --land.
    setNotes([], [goFor({ branch: 'wip/box', sha: box.slice(0, 9) })]);
    let r = cli('train.mjs', '--holder', 'lead', '--no-autoland', 'wip/box');
    expect(r.status, r.stderr).toBe(0);
    const b = /Pushed [0-9a-f]+ to (check\/train-\S+):/.exec(r.stdout)[1];
    const tip = git(origin, 'rev-parse', b);
    green(47000000010, tip, b);
    serve();
    r = cliAt('2026-12-15T23:59:59Z', 'train.mjs', '--land', tip, '--branch', b, '--holder', 'lead');
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/Hub change: wip\/box changes the hub \(infra\/update\.sh\); the owner's go covers it/);
    expect(r.stdout).toMatch(/main fast-forwarded/);
    // No go anywhere, a client-only train a day later: lands.
    setNotes([], []);
    const c = commitOn('origin/main', 'wip/client2', { 'packages/client/src/hud.ts': 'hud 3\n' });
    r = cliAt('2026-12-16T10:00:00Z', 'train.mjs', '--holder', 'lead', '--no-autoland', 'wip/client2');
    expect(r.status, r.stderr).toBe(0);
    const cb = /Pushed [0-9a-f]+ to (check\/train-\S+):/.exec(r.stdout)[1];
    const ctip = git(origin, 'rev-parse', cb);
    green(47000000011, ctip, cb);
    serve();
    r = cliAt('2026-12-16T10:05:00Z', 'train.mjs', '--land', ctip, '--branch', cb, '--holder', 'lead');
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).not.toMatch(/Hub change/);
    expect(spawnSync('git', ['merge-base', '--is-ancestor', c, 'main'], { cwd: origin }).status).toBe(0);
  });

  it('a single check branch: --lock refuses it without a go in force, Autoland asks again when it lands', () => {
    const solo = commitOn('origin/main', 'wip/solo', { 'packages/server/src/server.ts': 'server solo\n' });
    git(clone, 'push', '-q', 'origin', `${solo}:refs/heads/check/solo`);
    green(47000000012, solo, 'check/solo');
    serve();
    let r = cli('train.mjs', '--lock', '--branch', 'check/solo', '--holder', 'lead');
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/not taking the landing lock: check\/solo changes the hub \(packages\/server\/src\/server\.ts\) with no hold and no go/);
    expect(lockSubject()).toBe('free');
    setNotes([], [goFor({ branch: 'wip/solo', sha: solo.slice(0, 9) })]);
    r = cli('train.mjs', '--lock', '--branch', 'check/solo', '--holder', 'lead');
    expect(r.status, r.stderr).toBe(0);
    const before = mainNow();
    const get = () => runs[47000000012];
    expect(autoland({ root: clone, getRun: get, canLand: true, now: new Date('2026-12-16T00:00:00Z') })).toMatchObject({ act: 'noted', why: expect.stringMatching(/check\/solo changes the hub .*the go for wip\/solo at [0-9a-f]{9} has expired/) });
    expect(mainNow()).toBe(before);
    expect(autoland({ root: clone, getRun: get, canLand: true, now: new Date('2026-12-15T23:59:59Z') }).act).toBe('landed');
    expect(lockSubject()).toBe('free');
  });

  it('a hand landing: --unlock names the hub changes main gained under the lock (it cannot stop them)', () => {
    git(clone, 'fetch', '-q', 'origin');
    git(clone, 'checkout', '-q', '--detach', 'origin/main');
    expect(cli('train.mjs', '--lock', '--holder', 'lead').status).toBe(0);
    commitOn('origin/main', 'main', { 'infra/update.sh': 'update by hand\n' }, 'by hand: the box script');
    const r = cli('train.mjs', '--unlock', '--holder', 'lead');
    expect(r.status, r.stderr).toBe(0);
    expect(r.stderr).toMatch(/WARNING: main gained hub changes \(packages\/server, infra\) while this lock was held: [0-9a-f]+ by hand: the box script/);
    expect(r.stdout).toMatch(/Freed the landing lock/);
  });
});
