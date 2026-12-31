// What the publish tests share: a stand-in GitHub (fakeGh.mjs) in a folder of the test file's own, packages of three
// commits (a before b before c on main), and publishing them.
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, expect, vi } from 'vitest';

export const root = new URL('../../../', import.meta.url).pathname;
export const script = process.env.CLIENT_RELEASE_SH ?? join(root, 'tools/ci/client-release.sh');
export const version = JSON.parse(readFileSync(join(root, 'packages/client/package.json'), 'utf8')).version;
vi.setConfig({ testTimeout: 60_000 }); // a publishing here is some 35 small processes, 1 to 2 s
export const tmp = mkdtempSync(join(tmpdir(), 'tt-publish-'));
export const gh = join(tmp, 'gh');
const bin = join(tmp, 'bin');
export const sha = (c) => c.repeat(40);
export const own = (c) => ['json', 'sha256', 'sigstore.json', 'tar.gz'].map((x) => `tiletrigger-client-${sha(c)}.${x}`);
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

beforeAll(() => {
  mkdirSync(bin);
  writeFileSync(join(bin, 'gh'), `#!/bin/sh\nexec "${process.execPath}" "${join(root, 'tools/ci/test/fakeGh.mjs')}" "$@"\n`);
  chmodSync(join(bin, 'gh'), 0o755);
  // Packages of three commits, a before b before c on main.
  for (const c of ['a', 'b', 'c']) {
    const dist = join(tmp, `dist-${c}`);
    mkdirSync(dist);
    writeFileSync(join(dist, 'index.html'), `<p>${c}</p>`);
    execFileSync('bash', [script, 'package', dist, join(tmp, c)], { cwd: root, stdio: 'pipe', env: { ...process.env, SHA: sha(c), SOURCE_DATE_EPOCH: '1700000000' } });
    writeFileSync(join(tmp, c, `tiletrigger-client-${sha(c)}.sigstore.json`), `{"signed":"${c}"}`);
  }
});
export const state = () => JSON.parse(readFileSync(join(gh, 'state.json'), 'utf8'));
export const change = (f) => { const s = state(); f(s); writeFileSync(join(gh, 'state.json'), JSON.stringify(s)); };
beforeEach(() => {
  rmSync(gh, { recursive: true, force: true });
  mkdirSync(gh);
  // The version is released already, except where a test says otherwise.
  writeFileSync(join(gh, 'state.json'), JSON.stringify({ id: 100, clock: 0, line: ['a', 'b', 'c'].map(sha), faults: [], releases: [{ id: 1, tag: `v${version}`, target: sha('9'), assets: [{ id: 2, name: 'build.json', size: 1, state: 'uploaded', digest: 'sha256:0', created_at: '2020' }] }] }));
});
export const fault = (...faults) => change((s) => { s.faults = faults.map((f) => ({ times: 1, ...f })); });
export const envFor = (c, env = {}) => {
  const e = { ...process.env, PATH: `${bin}:${process.env.PATH}`, FAKE_GH: gh, GITHUB_REPOSITORY: 'o/r', GITHUB_REF: 'refs/heads/main', GITHUB_SHA: sha(c), GH_PAUSE: '0', ...env };
  delete e.GITHUB_STEP_SUMMARY;
  return e;
};
export const publish = (c, env) => {
  // (In a process group of its own, for the tests that stop it dead.)
  const r = spawnSync('setsid', ['-w', 'bash', script, 'publish', join(tmp, c)], { cwd: root, env: envFor(c, env), encoding: 'utf8' });
  return { ok: r.status === 0, text: r.stdout + r.stderr };
};
/** These commits published one after the other, all well (kept, so each test doesn't publish them again). */
export const published = (...commits) => {
  const kept = join(tmp, `gh-${commits.join('')}`);
  if (!existsSync(kept)) {
    for (const c of commits) if (!publish(c).ok) throw new Error(`publishing ${c} failed`);
    cpSync(gh, kept, { recursive: true });
  } else {
    rmSync(gh, { recursive: true });
    cpSync(kept, gh, { recursive: true });
  }
};
export const assets = (tag = 'main-latest') => state().releases.find((r) => r.tag === tag)?.assets ?? [];
export const names = (tag) => assets(tag).map((a) => a.name).sort();
export const text = (name, tag) => { const a = assets(tag).find((x) => x.name === name && x.state === 'uploaded'); return a && readFileSync(join(gh, `bytes-${a.id}`), 'utf8'); };
export const log = () => (existsSync(join(gh, 'log')) ? readFileSync(join(gh, 'log'), 'utf8').trim().split('\n') : []);
/** The release is right for this commit: its four files, both pointers its own, nothing left over from a swap. */
export const right = (c, also = []) => {
  expect(names()).toEqual([...own(c), ...also.flatMap(own), 'SHA256SUMS', 'build.json'].sort());
  expect(assets().every((a) => a.state === 'uploaded')).toBe(true);
  expect(text('build.json')).toBe(readFileSync(join(tmp, c, `tiletrigger-client-${sha(c)}.json`), 'utf8'));
  expect(text('SHA256SUMS')).toBe(readFileSync(join(tmp, c, `tiletrigger-client-${sha(c)}.sha256`), 'utf8'));
};

