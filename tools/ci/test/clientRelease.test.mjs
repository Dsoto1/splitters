// The site package CI publishes and the Lightsail box installs (tools/ci/client-release.sh package), and its publish
// step's prune when two check branches publish at once (ci.yml's release job: one concurrency group per check branch).
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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

// Each check branch's release job has its own concurrency group (ci.yml), so two can publish to `check-builds` at the
// same moment and both prune the same old commit: the second one's deletes find the files gone. That must not turn a
// green run red.
describe('client release publish, two check branches at once', () => {
  const out = join(tmp, 'pub');
  fakeDist(join(tmp, 'dist3'));
  pack(join(tmp, 'dist3'), out);
  const name = `tiletrigger-client-${sha}`;
  writeFileSync(join(out, `${name}.sigstore.json`), '{}');
  const old = 'a'.repeat(40);
  const exts = ['tar.gz', 'json', 'sha256', 'sigstore.json'];
  const names = [...exts.map((e) => `${name}.${e}`), ...exts.map((e) => `tiletrigger-client-${old}.${e}`)];
  // A stand-in for `gh`: the release holds this commit's files and an older commit's; every call is logged; deleting a
  // file named in GH_GONE fails as GitHub does once another publisher's prune has taken it.
  const bin = join(tmp, 'bin');
  mkdirSync(bin, { recursive: true });
  writeFileSync(join(bin, 'gh'), `#!/usr/bin/env bash
echo "$*" >> "$GH_LOG"
if [ "$1 $2" = "release view" ] && [[ "$*" == *--json* ]]; then printf '%s\\n' ${names.join(' ')}; fi
if [ "$1 $2" = "release delete-asset" ] && [[ " $GH_GONE " == *" $4 "* ]]; then echo "HTTP 404: Not Found" >&2; exit 1; fi
exit 0
`);
  chmodSync(join(bin, 'gh'), 0o755);
  const publish = (gone) => {
    const log = join(tmp, `gh-${gone.length}.log`);
    const env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, GH_LOG: log, GH_GONE: gone.join(' '), GITHUB_REPOSITORY: 'o/r', GITHUB_REF: 'refs/heads/check/a', GITHUB_SHA: sha, KEEP_CHECK: '1' };
    delete env.GITHUB_STEP_SUMMARY;
    const r = spawnSync('bash', [script, 'publish', out], { cwd: root, encoding: 'utf8', env });
    return { ...r, deletes: readFileSync(log, 'utf8').split('\n').filter((l) => l.startsWith('release delete-asset')).map((l) => l.split(' ')[3]) };
  };

  it('ci.yml: the release job waits in one group for main, one for tags, and one per check branch', () => {
    const yml = readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8');
    const job = yml.slice(yml.indexOf('\n  release:\n'), yml.indexOf('\n  host-release:\n'));
    const group = /\n    concurrency:\n      group: (.*)\n      cancel-in-progress: false\n/.exec(job)?.[1];
    expect(group).toBe("client-release-${{ startsWith(github.ref, 'refs/tags/') && 'tags' || github.ref == 'refs/heads/main' && 'main' || format('check-{0}', github.ref) }}");
  });

  it('prunes the older commit and keeps its own', () => {
    const r = publish([]);
    expect(r.status, r.stderr).toBe(0);
    expect(r.deletes).toEqual(names.slice(4));
    expect(r.stdout).toMatch(new RegExp(`published ${name} to check-builds`));
  });

  it('still publishes when the other publisher pruned those files first', () => {
    const r = publish(names.slice(4));
    expect(r.status, r.stderr).toBe(0);
    expect(r.deletes).toEqual(names.slice(4));
    expect(r.stdout).toMatch(/not pruned check-builds\/tiletrigger-client-a{40}\.sigstore\.json/);
    expect(r.stdout).toMatch(new RegExp(`published ${name} to check-builds`));
  });
});
