// The hub rule, checked by the tools (tools/ci/hubRule.mjs; CLAUDE.md, "Hub changes"): a branch that changes
// packages/server or infra needs a hold or the owner's go in docs/ci/holds.json. The rule itself, then trains,
// --ready and canCheck on a scratch repository: a missing hold, a listed hold, the go, and a clean client change.
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { parseHolds } from '../holds.mjs';
import { goInDate, hubVerdict, isHubPath, parseHubGos } from '../hubRule.mjs';

const now = new Date('2026-12-15T16:00:00Z');
const go = { branch: 'wip/hub', sha: 'abc1234', date: '2026-12-15', go: 'owner: "Land hub train today", after the 15:27 UTC backup' };
const file = (holds = [], hubGo) => JSON.stringify({ holds, ...(hubGo ? { hubGo } : {}) });

describe('the hub rule', () => {
  it('knows the hub\'s folders', () => {
    expect(['packages/server/src/server.ts', 'packages/server/test/a.test.ts', 'packages/server/package.json', 'infra/tiletrigger-update.sh', './infra/x'].every(isHubPath)).toBe(true);
    expect(['packages/shared/src/sim/match.ts', 'packages/serverless/x.ts', 'docs/infra/x.md', 'tools/infra/x', 'infra'].some(isHubPath)).toBe(false);
  });

  it('reads the goes beside the holds, and refuses one it cannot trust', () => {
    expect(parseHubGos(file([], [go]))).toEqual({ gos: [go], errors: [] });
    expect(parseHubGos(file())).toEqual({ gos: [], errors: [] });
    expect(parseHubGos('')).toEqual({ gos: [], errors: [] });
    // The holds reader is not disturbed by the list, nor this one by the holds.
    expect(parseHolds(file([{ branch: 'wip/a', reason: 'x' }], [go]))).toMatchObject({ errors: [], holds: [{ branch: 'wip/a' }] });
    expect(parseHubGos('{').errors[0]).toMatch(/not JSON/);
    expect(parseHubGos(JSON.stringify({ holds: [], hubGo: {} })).errors[0]).toMatch(/not a list/);
    expect(parseHubGos(file([], [{ ...go, branch: 'main' }])).errors[0]).toMatch(/hubGo 1: branch main is not a wip/);
    expect(parseHubGos(file([], [{ ...go, sha: undefined }])).errors[0]).toMatch(/sha \(none\) is not 7 to 40 hex/);
    expect(parseHubGos(file([], [{ ...go, date: '15 Dec' }])).errors[0]).toMatch(/date 15 Dec is not YYYY-MM-DD/);
    expect(parseHubGos(file([], [{ ...go, go: ' ' }])).errors[0]).toMatch(/no go/);
  });

  it('a go is for that day: its date and the UTC day either side', () => {
    const at = (d) => goInDate({ ...go, date: d }, now);
    expect([at('2026-12-14'), at('2026-12-15'), at('2026-12-16')]).toEqual([true, true, true]);
    expect([at('2026-12-13'), at('2026-12-17'), at('2026-11-15')]).toEqual([false, false, false]);
  });

  it('a clean change passes; a hub change needs a hold or a go that covers it', () => {
    const files = ['packages/server/src/tools/gun-report.ts'];
    const { holds } = parseHolds(file([{ branch: 'wip/hub', reason: 'deploys the hub' }]));
    expect(hubVerdict({ names: ['wip/client'], files: [], now })).toMatchObject({ ok: true, hub: false });
    // The missing hold (train 091309).
    expect(hubVerdict({ names: ['wip/hub'], files, now })).toMatchObject({ ok: false, why: expect.stringMatching(/^wip\/hub changes the hub \(packages\/server\/src\/tools\/gun-report\.ts\) with no hold and no go in docs\/ci\/holds\.json/) });
    // A listed hold: it may be checked (a train keeps a held branch out by itself).
    expect(hubVerdict({ names: ['check/hub', 'wip/hub'], files, holds, now })).toMatchObject({ ok: true, hub: true, held: { as: 'held' } });
    expect(hubVerdict({ names: [], sha: 'abc1234def', files, holds: parseHolds(file([{ sha: 'abc1234', reason: 'deploys the hub' }])).holds, now })).toMatchObject({ ok: true, held: { as: 'held' } });
    // The go.
    expect(hubVerdict({ names: ['wip/hub'], files, gos: [go], now })).toMatchObject({ ok: true, hub: true, go, why: expect.stringMatching(/the owner's go of 2026-12-15 covers it at abc1234 \(owner: "Land hub train today"/) });
    expect(hubVerdict({ names: ['wip/other'], files, gos: [go], now }).ok).toBe(false);
    expect(hubVerdict({ names: ['wip/hub'], files, gos: [{ ...go, date: '2026-12-12' }], now })).toMatchObject({ ok: false, why: expect.stringMatching(/no go that covers it \(the go recorded for wip\/hub was for 2026-12-12, and a go is for that day\)/) });
    expect(hubVerdict({ names: ['wip/hub'], files, gos: [go], covers: () => 'and the hub changed since (infra/a.sh)', now })).toMatchObject({ ok: false, why: expect.stringMatching(/the go of 2026-12-15 names abc1234, and the hub changed since \(infra\/a\.sh\)/) });
    // A stale go beside a good one: the good one counts.
    expect(hubVerdict({ names: ['wip/hub'], files, gos: [{ ...go, date: '2026-12-01' }, go], now }).ok).toBe(true);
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
  const cli = (script, ...x) => spawnSync('node', [new URL(`../${script}`, import.meta.url).pathname, ...x], { cwd: clone, env, encoding: 'utf8' });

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
  const setNotes = (holds, hubGo) => commitOn('origin/main', 'wip/notes-lead', { 'docs/ci/holds.json': file(holds, hubGo) }, 'notes');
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

  it('no hold: --ready shows it NOT YET, and the timer leaves it out and trains the rest', () => {
    const r = cli('train.mjs', '--ready');
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/NOT YET\s+wip\/hub {2}wip\/hub changes the hub .* with no hold and no go/);
    expect(r.stdout).toMatch(/Landable, in list order: wip\/client\n/);
    const t = cli('trainTimer.mjs', '--dry-run');
    expect(t.status, t.stderr).toBe(0);
    expect(t.stdout).toMatch(/left out wip\/hub changes the hub/);
    expect(t.stdout).toMatch(/merged wip\/client/);
    expect(t.stdout).not.toMatch(/merged wip\/hub/);
  });

  it('no hold: canCheck says WAIT for the hub branch whatever the runners do, and GO for the client change', () => {
    git(clone, 'checkout', '-q', '-B', 'hub', 'origin/wip/hub');
    let r = cli('canCheck.mjs', '--branch', 'check/hub');
    expect(r.status).toBe(1);
    expect(r.stdout).toMatch(/^WAIT: check\/hub changes the hub \(packages\/server\/src\/tools\/gun-report\.ts\) with no hold and no go/);
    git(clone, 'checkout', '-q', '-B', 'client', 'origin/wip/client');
    r = cli('canCheck.mjs', '--branch', 'check/client');
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/^GO: the lock is free/);
    git(clone, 'checkout', '-q', '--detach', 'origin/main');
  });

  it('a listed hold: it may be checked, and no train takes it', () => {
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
  });

  it("the owner's go, recorded as the hold comes off: the train takes it; the go is for that commit's hub files and that day", () => {
    const goFor = (over = {}) => ({ branch: 'wip/hub', sha: hub.slice(0, 9), date: '2026-12-15', go: 'owner: "go", after the backup', ...over });
    setNotes([], [goFor()]);
    let r = cli('train.mjs', '--no-push', 'wip/client', 'wip/hub');
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/wip\/hub changes the hub \(packages\/server\/src\/tools\/gun-report\.ts\); the owner's go of 2026-12-15 covers it/);
    expect(r.stdout).toMatch(/merged wip\/hub/);
    expect(cli('train.mjs', '--ready').stdout).toMatch(/Landable, in list order: wip\/hub wip\/client\n/);
    // A later commit that leaves the hub alone is covered; one that changes it is not.
    commitOn('origin/wip/hub', 'wip/hub', { 'a.txt': 'a 2\n' }, 'not the hub');
    expect(cli('train.mjs', '--no-push', 'wip/hub').status).toBe(0);
    commitOn('origin/wip/hub', 'wip/hub', { 'packages/server/src/server.ts': 'server 2\n' }, 'the hub again');
    r = cli('train.mjs', '--no-push', 'wip/hub');
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/no go that covers it \(the go of 2026-12-15 names [0-9a-f]{9}, and the hub changed since \(packages\/server\/src\/server\.ts\)/);
    // Last week's go.
    setNotes([], [goFor({ sha: git(origin, 'rev-parse', 'wip/hub'), date: '2026-12-08' })]);
    r = cli('train.mjs', '--no-push', 'wip/hub');
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/was for 2026-12-08, and a go is for that day/);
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
  });
});
