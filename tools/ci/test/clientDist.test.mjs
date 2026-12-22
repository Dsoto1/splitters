// The built client after a download that stopped partway (tools/ci/clientDist.mjs).
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, truncateSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LIST, whatIsMissing, writeList } from '../clientDist.mjs';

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
