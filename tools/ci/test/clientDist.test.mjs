// The built client after a download that stopped partway (tools/ci/clientDist.mjs).
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, truncateSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LIMIT_S, LIST, whatIsMissing, writeList } from '../clientDist.mjs';

const ROOT = join(import.meta.dirname, '../../..');
let dir;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'client-dist-'));
  mkdirSync(join(dir, 'assets/models'), { recursive: true });
  writeFileSync(join(dir, 'index.html'), '<!doctype html>');
  writeFileSync(join(dir, 'assets/app.js'), 'x'.repeat(500));
  writeFileSync(join(dir, 'assets/models/gun.glb'), Buffer.alloc(2000));
  writeList(dir);
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('a downloaded build', () => {
  it('is whole when every listed file is there at its size (the list is not in itself)', () => {
    expect(whatIsMissing(dir)).toBe('');
    expect(Object.keys(JSON.parse(readFileSync(join(dir, LIST), 'utf8'))).sort()).toEqual(['assets/app.js', 'assets/models/gun.glb', 'index.html']);
  });

  it('doesn’t list hidden files, which the upload leaves out', () => {
    mkdirSync(join(dir, '.well-known'));
    writeFileSync(join(dir, '.well-known/x'), 'x');
    writeFileSync(join(dir, 'assets/.keep'), '');
    expect(Object.keys(writeList(dir))).toHaveLength(3);
  });

  it('names a missing file and one cut short', () => {
    rmSync(join(dir, 'index.html'));
    truncateSync(join(dir, 'assets/models/gun.glb'), 700);
    expect(whatIsMissing(dir)).toBe('2 of 3 files missing or short: assets/models/gun.glb (700 of 2000 bytes), index.html (missing)');
  });

  it('is not whole without its list, or with half of it', () => {
    truncateSync(join(dir, LIST), 20);
    expect(whatIsMissing(dir)).toBe('ci-files.json is cut off');
    rmSync(join(dir, LIST));
    expect(whatIsMissing(dir)).toMatch(/^no ci-files\.json/);
    expect(whatIsMissing(join(dir, 'nowhere'))).toMatch(/^no ci-files\.json/);
  });

  it('fails the command, with a warning on the run, only when something is missing', () => {
    const run = (...a) => spawnSync('node', [join(ROOT, 'tools/ci/clientDist.mjs'), ...a], { encoding: 'utf8' });
    expect(execFileSync('node', [join(ROOT, 'tools/ci/clientDist.mjs'), 'check', dir], { encoding: 'utf8' })).toMatch(/the whole build is here \(3 files\)/);
    rmSync(join(dir, 'assets/app.js'));
    const bad = run('check', dir);
    expect([bad.status, bad.stdout]).toEqual([1, expect.stringMatching(/^::warning title=client-dist download::1 of 3 files missing/)]);
    expect(run('list', join(dir, 'assets/models')).status).toBe(0);
    expect(run('check').status).toBe(2);
  });
});

describe('the first download', () => {
  // A `gh` that does what the test says; `$BUILD` is the whole build, `$dir` where it goes (`gh run download`'s last argument).
  const fetched = (does, limit = 20) => {
    const work = mkdtempSync(join(tmpdir(), 'client-dist-gh-'));
    try {
      writeFileSync(join(work, 'gh'), `#!/bin/sh\necho "$@" >> "$WORK/asked"\nfor dir; do :; done\n${does}\n`, { mode: 0o755 });
      const to = join(work, 'dist');
      mkdirSync(to);
      writeFileSync(join(to, 'old.js'), 'from an earlier try');
      const env = { ...process.env, PATH: `${work}:${process.env.PATH}`, WORK: work, BUILD: dir, GITHUB_OUTPUT: join(work, 'out'), GITHUB_RUN_ID: '42', GITHUB_REPOSITORY: 'example/app' };
      const from = Date.now();
      const r = spawnSync('node', [join(ROOT, 'tools/ci/clientDist.mjs'), 'fetch', to, String(limit)], { encoding: 'utf8', env });
      return { ...r, ms: Date.now() - from, asked: readFileSync(join(work, 'asked'), 'utf8').trim().replace(to, '<dist>'), out: readFileSync(join(work, 'out'), 'utf8'), wrong: existsSync(to) ? whatIsMissing(to) : 'nothing there' };
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
  };

  it('is this run’s build, whole: the step after is not needed', () => {
    const r = fetched('mkdir -p "$dir" && cp -r "$BUILD"/. "$dir"');
    expect([r.status, r.out, r.wrong]).toEqual([0, 'whole=true\n', '']);
    expect(r.asked).toBe('run download 42 --repo example/app --name client-dist --dir <dist>');
    expect(r.stdout).toMatch(/^the whole build is here \(3 files, \d+ s\)/);
  });

  it('that crawls is stopped at the limit, and nothing of it is left for the second one', () => {
    const r = fetched('mkdir -p "$dir" && cp "$BUILD/index.html" "$dir" && exec sleep 30', 1);
    expect([r.status, r.out, r.wrong]).toEqual([0, 'whole=false\n', 'nothing there']);
    expect(r.stdout).toMatch(/^::warning title=client-dist download::still downloading after 1 s \(\d+ s\): downloading it once more/);
    expect(r.ms).toBeLessThan(15_000);
  });

  it('that stops partway, or fails at once, is done again too', () => {
    const part = fetched('mkdir -p "$dir" && cp "$BUILD/index.html" "$BUILD/ci-files.json" "$dir"');
    expect([part.status, part.out, part.wrong]).toEqual([0, 'whole=false\n', 'nothing there']);
    expect(part.stdout).toMatch(/2 of 3 files missing or short/);
    const none = fetched('echo "HTTP 403: rate limit" >&2; exit 1');
    expect([none.status, none.out, none.wrong]).toEqual([0, 'whole=false\n', 'nothing there']);
    expect(none.stdout).toMatch(/gh run download failed: HTTP 403: rate limit/);
  });

  it('is stopped after three minutes; then it is downloaded once more, stopped after seven, and that one is checked', () => {
    expect(LIMIT_S).toBe(180);
    const action = readFileSync(join(ROOT, '.github/actions/client-dist/action.yml'), 'utf8');
    const steps = action.split(/\n    - /).slice(1);
    expect(steps).toHaveLength(3);
    expect(steps[0]).toMatch(/^id: first\n[^]*GH_TOKEN: \$\{\{ github\.token \}\}\n\s+run: node tools\/ci\/clientDist\.mjs fetch packages\/client\/dist$/);
    for (const again of steps.slice(1)) expect(again).toMatch(/^if: steps\.first\.outputs\.whole != 'true'\n/);
    // (No step without a limit: the download action hung for 40 minutes, run 53163064788.)
    expect(steps[1]).toMatch(/GH_TOKEN: \$\{\{ github\.token \}\}\n\s+run: node tools\/ci\/clientDist\.mjs fetch packages\/client\/dist 420$/);
    expect(action).not.toMatch(/uses: actions\/download-artifact/);
    expect(steps[2]).toMatch(/clientDist\.mjs check packages\/client\/dist && exit 0\n[^]*exit 1/);
  });
});

describe('CI', () => {
  const ci = readFileSync(join(ROOT, '.github/workflows/ci.yml'), 'utf8');
  it('lists the build before it is uploaded, and every job that downloads it checks it', () => {
    const list = ci.indexOf('node tools/ci/clientDist.mjs list packages/client/dist');
    expect(list).toBeGreaterThan(ci.indexOf('- run: pnpm build'));
    expect(ci.slice(list)).toMatch(/^.*\n\s+- uses: actions\/upload-artifact@v4\n\s+with:\n\s+name: client-dist\n/);
    expect(ci.match(/uses: \.\/\.github\/actions\/client-dist\n/g)).toHaveLength(2);
    expect(ci).not.toMatch(/download-artifact@v4\n\s+with:\n\s+name: client-dist\n/);
  });
});
