// The site package CI publishes and the Lightsail box installs (tools/ci/client-release.sh package), and its publish
// step when several check runs publish at once (ci.yml's release job: one concurrency group per commit).
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const root = new URL('../../../', import.meta.url).pathname;
const script = join(root, 'tools/ci/client-release.sh');
const sha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root }).toString().trim();
const tmp = mkdtempSync(join(tmpdir(), 'tt-release-'));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

function fakeDist(dir, touch = 0) {
  mkdirSync(join(dir, 'assets'), { recursive: true });
  writeFileSync(join(dir, 'index.html'), '<script type="module" src="/assets/index-abc.js"></script>');
  writeFileSync(join(dir, 'assets', 'index-abc.js'), 'console.log(1)');
  writeFileSync(join(dir, 'assets', 'b.txt'), 'b');
  // Files written at another time, in another order: the package must not change.
  if (touch) execFileSync('touch', ['-d', '2001-01-01', join(dir, 'assets', 'b.txt'), join(dir, 'index.html')]);
}

const pack = (dist, out) => execFileSync('bash', [script, 'package', dist, out], { cwd: root, env: { ...process.env, SHA: sha, VITE_HUB: 'self' } }).toString();

describe('client release package', () => {
  const one = join(tmp, 'one');
  const two = join(tmp, 'two');
  fakeDist(join(tmp, 'dist1'));
  fakeDist(join(tmp, 'dist2'), 1);
  pack(join(tmp, 'dist1'), one);
  pack(join(tmp, 'dist2'), two);
  const name = `tiletrigger-client-${sha}`;

  it('is reproducible: same files, same bytes', () => {
    expect(readFileSync(join(one, `${name}.tar.gz`)).equals(readFileSync(join(two, `${name}.tar.gz`)))).toBe(true);
  });

  it('lists its checksums in sha256sum format, and they match', () => {
    const sums = readFileSync(join(one, `${name}.sha256`), 'utf8').trim().split('\n');
    expect(sums.map((l) => l.replace(/^[0-9a-f]{64} {2}/, ''))).toEqual([`${name}.tar.gz`, `${name}.json`]);
    expect(() => execFileSync('sha256sum', ['--strict', '-c', `${name}.sha256`], { cwd: one, stdio: 'pipe' })).not.toThrow();
  });

  it('describes the build: commit, version, hub, tarball hash', () => {
    const build = JSON.parse(readFileSync(join(one, `${name}.json`), 'utf8'));
    const version = JSON.parse(readFileSync(join(root, 'packages/client/package.json'), 'utf8')).version;
    expect(build).toMatchObject({ name: 'tiletrigger-client', sha, version, hub: 'self', tarball: `${name}.tar.gz`, files: 3 });
    expect(build.sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it('holds only plain files and folders, owned by root, with relative paths', () => {
    const list = execFileSync('tar', ['-tvzf', join(one, `${name}.tar.gz`)]).toString().trim().split('\n');
    for (const line of list) {
      expect(line[0]).toMatch(/[-d]/);
      expect(line).toMatch(/ 0\/0 /);
      expect(line).toMatch(/ \.\/\S*$/);
    }
  });
});

// Publishing to `check-builds` from several check runs at once (ci.yml's release job: one concurrency group per
// commit for check branches). A release that remembers stands in for GitHub (fixtures/fakeGhRelease.mjs).
describe('client release publish, check runs at once', () => {
  const exts = ['tar.gz', 'json', 'sha256', 'sigstore.json'];
  const filesOf = (commit) => exts.map((e) => `tiletrigger-client-${commit}.${e}`);
  const other = execFileSync('git', ['rev-parse', 'HEAD~1'], { cwd: root }).toString().trim();
  const old = 'a'.repeat(40);
  const bin = join(tmp, 'ghbin');
  mkdirSync(bin, { recursive: true });
  writeFileSync(join(bin, 'gh'), `#!/usr/bin/env bash\nNODE_NO_WARNINGS=1 exec node "${join(root, 'tools/ci/test/fixtures/fakeGhRelease.mjs')}" "$@"\n`);
  chmodSync(join(bin, 'gh'), 0o755);
  let n = 0;
  /** One run's package of a commit (each run's build.json differs: its build time). */
  const packageOf = (commit) => {
    const dist = join(tmp, `cdist${++n}`);
    const out = join(tmp, `cout${n}`);
    fakeDist(dist);
    execFileSync('bash', [script, 'package', dist, out], { cwd: root, env: { ...process.env, SHA: commit, VITE_HUB: 'self' } });
    writeFileSync(join(out, `tiletrigger-client-${commit}.sigstore.json`), `{"run":${n}}`);
    return out;
  };
  /** A release holding an older commit's four files. */
  const release = () => {
    const state = join(tmp, `state${++n}`);
    mkdirSync(join(state, 'check-builds'), { recursive: true });
    for (const f of filesOf(old)) writeFileSync(join(state, 'check-builds', f), 'old');
    writeFileSync(join(state, 'check-builds.order'), `${filesOf(old).join('\n')}\n`);
    return state;
  };
  const envOf = (state, commit, id, more = {}) => {
    const env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, GH_STATE: state, PUB_ID: id, GITHUB_REPOSITORY: 'o/r', GITHUB_REF: `refs/heads/check/${id}`, GITHUB_SHA: commit, KEEP_CHECK: '1', ...more };
    delete env.GITHUB_STEP_SUMMARY;
    return env;
  };
  const publish = (state, commit, out, id = 'a', more = {}) => spawnSync('bash', [script, 'publish', out], { cwd: root, encoding: 'utf8', env: envOf(state, commit, id, more) });
  /** Two publishes started together; resolves with both results. */
  const together = (state, jobs, more) =>
    Promise.all(jobs.map(([commit, out, id]) => new Promise((done) => {
      const p = spawn('bash', [script, 'publish', out], { cwd: root, env: envOf(state, commit, id, more) });
      let stdout = '';
      let stderr = '';
      p.stdout.on('data', (d) => (stdout += d));
      p.stderr.on('data', (d) => (stderr += d));
      p.on('close', (status) => done({ status, stdout, stderr }));
    })));
  const held = (state) => readdirSync(join(state, 'check-builds')).sort();
  const calls = (state, verb) => readFileSync(join(state, 'calls.log'), 'utf8').split('\n').filter((l) => l.split(' ')[2] === verb);
  /** The release's files of a commit are one run's set: the checksums it lists match the files beside it. */
  const consistent = (state, commit) => spawnSync('sha256sum', ['--strict', '--quiet', '-c', `tiletrigger-client-${commit}.sha256`], { cwd: join(state, 'check-builds') }).status === 0;

  it('ci.yml: the release job waits in one group for main, one for tags, and one per commit for check branches', () => {
    const yml = readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8');
    const job = yml.slice(yml.indexOf('\n  release:\n'), yml.indexOf('\n  host-release:\n'));
    const group = /\n    concurrency:\n      group: (.*)\n      cancel-in-progress: false\n/.exec(job)?.[1];
    expect(group).toBe("client-release-${{ startsWith(github.ref, 'refs/tags/') && 'tags' || github.ref == 'refs/heads/main' && 'main' || format('check-{0}', github.sha) }}");
  });

  it('keeps more check builds than check runs can publish at once (8 kept, 4 runs in flight at most)', () => {
    // A publish prunes every commit past the keep count but its own: with fewer kept than publishing at once, one
    // run's prune would take another's fresh build.
    expect(readFileSync(script, 'utf8')).toContain('keep="${KEEP_CHECK:-8}"');
    expect(readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8')).not.toMatch(/KEEP_CHECK/);
  });

  it('alone: uploads its four files, prunes the older commit, keeps its own', () => {
    const state = release();
    const r = publish(state, sha, packageOf(sha));
    expect(r.status, r.stderr).toBe(0);
    expect(held(state)).toEqual(filesOf(sha).sort());
    expect(consistent(state, sha)).toBe(true);
    expect(r.stdout).toMatch(new RegExp(`published tiletrigger-client-${sha} to check-builds`));
  });

  it('two commits uploading at the same moment: both sets arrive whole, neither prunes the other', async () => {
    const state = release();
    const [a, b] = await together(state, [[sha, packageOf(sha), 'a'], [other, packageOf(other), 'b']], { GH_BARRIER: 'upload:2', KEEP_CHECK: '2' });
    expect(a.status, a.stderr).toBe(0);
    expect(b.status, b.stderr).toBe(0);
    // Both are among the newest two, so only the old commit goes (the keep count must cover the publishes at once).
    expect(held(state)).toEqual([...filesOf(sha), ...filesOf(other)].sort());
    expect(consistent(state, sha)).toBe(true);
    expect(consistent(state, other)).toBe(true);
  });

  it('two commits pruning the same old commit at the same moment: the loser notes "already gone" and stays green', async () => {
    const state = release();
    const [a, b] = await together(state, [[sha, packageOf(sha), 'a'], [other, packageOf(other), 'b']], { GH_BARRIER: 'delete-asset:2', KEEP_CHECK: '2' });
    expect(a.status, a.stderr).toBe(0);
    expect(b.status, b.stderr).toBe(0);
    // Both were in the prune together, and every old file was asked for by both.
    expect(calls(state, 'delete-asset').length).toBe(8);
    const out = a.stdout + b.stdout;
    expect(out.match(/^pruned check-builds\//gm)?.length).toBe(4);
    expect(out.match(/was already gone \(another publish pruned it\)/g)?.length).toBe(4);
    expect(held(state)).toEqual([...filesOf(sha), ...filesOf(other)].sort());
  });

  it('the same commit from two runs at the same moment collides (why they share a group); one after the other is whole', async () => {
    const state = release();
    const one = packageOf(sha);
    const two = packageOf(sha);
    const [a, b] = await together(state, [[sha, one, 'a'], [sha, two, 'b']], { GH_BARRIER: 'upload:2' });
    // Each --clobber removed the other's files, then both uploaded the same names: GitHub refuses the second.
    const lost = [a, b].filter((r) => r.status !== 0);
    expect(lost.length).toBeGreaterThan(0);
    for (const r of lost) expect(r.stderr).toMatch(/already_exists/);
    // In turn (the concurrency group), the later run's set replaces the earlier one's, whole.
    expect(publish(state, sha, one, 'a').status).toBe(0);
    expect(publish(state, sha, two, 'b').status).toBe(0);
    expect(consistent(state, sha)).toBe(true);
    expect(readFileSync(join(state, 'check-builds', `tiletrigger-client-${sha}.sigstore.json`), 'utf8')).toBe(readFileSync(join(two, `tiletrigger-client-${sha}.sigstore.json`), 'utf8'));
  });

  it('an upload cut off half-way fails the publish before any prune; running it again completes the set', () => {
    const state = release();
    const out = packageOf(sha);
    const r = publish(state, sha, out, 'a', { GH_FAIL_UPLOAD_AFTER: '2' });
    expect(r.status).not.toBe(0);
    expect(r.stdout).not.toMatch(/published/);
    expect(held(state)).toEqual([...filesOf(old), ...filesOf(sha).slice(0, 2)].sort());
    expect(calls(state, 'delete-asset')).toEqual([]);
    // Another commit's publish beside the half set is not disturbed by it.
    const b = publish(state, other, packageOf(other), 'b', { KEEP_CHECK: '8' });
    expect(b.status, b.stderr).toBe(0);
    const again = publish(state, sha, out, 'a', { KEEP_CHECK: '8' });
    expect(again.status, again.stderr).toBe(0);
    expect(held(state)).toEqual([...filesOf(old), ...filesOf(sha), ...filesOf(other)].sort());
    expect(consistent(state, sha)).toBe(true);
  });

  it('a prune GitHub refuses (403) fails the job and says so; the build itself is published', () => {
    const state = release();
    const r = publish(state, sha, packageOf(sha), 'a', { GH_DENY_DELETE: '1' });
    expect(r.status).not.toBe(0);
    for (const f of filesOf(old)) expect(r.stderr).toContain(`could not prune check-builds/${f}: HTTP 403: Resource not accessible by integration`);
    expect(r.stderr).toMatch(/is published, but old builds could not be pruned from check-builds/);
    expect(r.stdout).not.toMatch(/already gone/);
    expect(r.stdout).toMatch(new RegExp(`published tiletrigger-client-${sha} to check-builds`));
    expect(held(state)).toEqual([...filesOf(old), ...filesOf(sha)].sort());
    expect(consistent(state, sha)).toBe(true);
  });

  it('a file already gone and a refusal in one prune: the note for the first, the failure for the second', () => {
    const state = release();
    // Another publish took one old file between this one's listing and its delete; GitHub refuses the others.
    const gone = filesOf(old)[0];
    const r = publish(state, sha, packageOf(sha), 'a', { GH_DENY_DELETE: '1', GH_GONE_AT_DELETE: gone });
    expect(r.status).not.toBe(0);
    expect(r.stdout).toContain(`note: check-builds/${gone} was already gone`);
    expect(r.stderr).not.toContain(`could not prune check-builds/${gone}`);
    expect(r.stderr.match(/could not prune check-builds\//g)?.length).toBe(3);
  });

  it('a release that cannot be listed for pruning fails the job (not "nothing to prune")', () => {
    const state = release();
    const r = publish(state, sha, packageOf(sha), 'a', { GH_DENY_LIST: '1' });
    expect(r.status).not.toBe(0);
    expect(r.stderr).toMatch(/could not list check-builds to prune it/);
  });
});
