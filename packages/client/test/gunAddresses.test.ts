// GUN-ADDRESSES: an update with one gun changed gave every gun a new address (they lie in one folder), and players fetched all
// the guns of their match again, 31 MB. Each gun has a name of its own now, all its levels of detail together.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { assetFolders, gunNames } from '../assetFolders.ts';
import { ASSET_VERSION, versionOf } from '../src/assetUrl.ts';
import { gunUrl, modelUrl } from '../src/content/modelUrl.ts';

const made: string[] = [];
afterEach(() => {
  for (const d of made.splice(0)) rmSync(d, { recursive: true, force: true });
  vi.resetModules();
  vi.doUnmock('../src/content/gunNames.ts');
});
const run = (cwd: string, ...args: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', '-c', 'protocol.file.allow=always', ...args], { cwd, stdio: ['ignore', 'pipe', 'ignore'] }).toString();
const temp = () => (made.push(mkdtempSync(join(tmpdir(), 'tt-guns-'))), made[made.length - 1]!);

/** A site with guns in a git repository of its own. */
function site() {
  const root = temp();
  run(root, 'init', '-q');
  const put = (file: string, text: string) => {
    const at = join(root, 'site/public', file);
    mkdirSync(dirname(at), { recursive: true });
    writeFileSync(at, text);
  };
  const commit = () => (run(root, 'add', '-A'), run(root, 'commit', '-q', '-m', 'x'));
  for (const g of ['ak', 'ak_gold', 'pistol']) for (const l of ['', '.high', '.medium']) put(`models/guns/${g}${l}.glb`, g + l);
  put('models/guns/mine.glb', 'mine');
  put('characters/dale.glb', 'dale');
  commit();
  return { root, put, commit, names: () => gunNames(join(root, 'site/public')) };
}
const changed = (a: Record<string, string>, b: Record<string, string>) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => a[k] !== b[k]).sort();

describe("a gun's name", () => {
  it('changes with any of its own files and no other', () => {
    const s = site();
    const first = s.names();
    expect(Object.keys(first).sort()).toEqual(['ak', 'ak_gold', 'mine', 'pistol']);
    for (const n of Object.values(first)) expect(n).toMatch(/^[0-9a-f]{6}$/);
    s.put('characters/dale.glb', 'dale, painted');
    s.commit();
    expect(s.names()).toEqual(first);
    // One level alone.
    s.put('models/guns/ak.medium.glb', 'ak, lighter');
    s.commit();
    const second = s.names();
    expect(changed(first, second)).toEqual(['ak']);
    // A level come, one gone, two that change places, a gun that is new.
    s.put('models/guns/mine.high.glb', 'mine, sharp');
    rmSync(join(s.root, 'site/public/models/guns/pistol.high.glb'));
    s.put('models/guns/ak_gold.high.glb', 'ak_gold.medium');
    s.put('models/guns/ak_gold.medium.glb', 'ak_gold.high');
    s.put('models/guns/bow.glb', 'bow');
    s.commit();
    expect(changed(second, s.names())).toEqual(['ak_gold', 'bow', 'mine', 'pistol']);
  });

  it('is the old one again when the update is taken back', () => {
    const s = site();
    const first = s.names();
    s.put('models/guns/ak.glb', 'ak, new');
    s.commit();
    expect(s.names()).not.toEqual(first);
    run(s.root, 'revert', '--no-edit', 'HEAD');
    expect(s.names()).toEqual(first);
  });

  it('is none while a file of the site is not committed as it stands, or hidden by .gitignore, or without git', () => {
    const s = site();
    s.put('models/guns/ak.glb', 'ak, being painted');
    expect(s.names()).toEqual({});
    s.commit();
    expect(s.names()).not.toEqual({});
    writeFileSync(join(s.root, '.gitignore'), '*.gen');
    s.commit();
    s.put('models/guns/list.gen', 'x');
    expect(s.names()).toEqual({});
    const bare = temp();
    cpSync(join(s.root, 'site'), join(bare, 'site'), { recursive: true });
    expect(gunNames(join(bare, 'site/public'))).toEqual({});
  });

  it("is the same from the site job's checkout, one commit deep", () => {
    const s = site();
    s.put('models/guns/ak.glb', 'ak, new');
    s.commit();
    const to = temp();
    run(to, 'clone', '-q', '--depth', '1', `file://${s.root}`, 'copy');
    expect(gunNames(join(to, 'copy/site/public'))).toEqual(s.names());
  });

  it('every gun of ours has one, in as few bytes as we said', () => {
    const dir = fileURLToPath(new URL('../public', import.meta.url));
    const names = gunNames(dir);
    // (None on a developer's machine with uncommitted files there.)
    expect(Object.keys(names).length > 0).toBe(Object.keys(assetFolders(dir)).length > 0);
    if (!Object.keys(names).length) return;
    const files = execFileSync('git', ['ls-files', 'models/guns'], { cwd: dir }).toString().trim().split('\n');
    for (const f of files) expect(gunUrl(f.replace('models/', ''), names), f).toMatch(/\?v=t[0-9a-f]{6}$/);
    expect(JSON.stringify(names).length).toBeLessThan(5000);
  });
});

describe("a gun's address", () => {
  const names = { ak: '1a2b3c' };
  it("carries its own name, its folder's or the build's when it has none", () => {
    expect(gunUrl('guns/ak.glb', names)).toBe('/models/guns/ak.glb?v=t1a2b3c');
    expect(gunUrl('guns/ak.high.glb', names)).toBe('/models/guns/ak.high.glb?v=t1a2b3c');
    expect(gunUrl('guns/ak_gold.glb', names)).toBe(`/models/guns/ak_gold.glb?v=${versionOf('models/guns/ak_gold.glb')}`);
    expect(gunUrl('vehicles/ak.glb', names)).toBe(`/models/vehicles/ak.glb?v=${ASSET_VERSION}`);
    // (No name from a word every object knows.)
    expect(gunUrl('guns/constructor.glb', names)).toBe(`/models/guns/constructor.glb?v=${ASSET_VERSION}`);
  });

  it('comes with the names, asked for with the first gun and nothing before', async () => {
    let asked = 0;
    vi.doMock('../src/content/gunNames.ts', () => (asked++, { GUN_NAMES: names }));
    const m = await import('../src/content/modelUrl.ts');
    expect(m.modelUrl('vehicles/tank.glb')).toBe(`/models/vehicles/tank.glb?v=${ASSET_VERSION}`);
    expect(asked).toBe(0);
    expect(await m.modelUrl('guns/ak.glb')).toBe('/models/guns/ak.glb?v=t1a2b3c');
    expect(await m.modelUrl('guns/ak.medium.glb')).toBe('/models/guns/ak.medium.glb?v=t1a2b3c');
    expect(asked).toBe(1);
  });

  it('is the one of before on an old page whose names the updated site no longer has', async () => {
    vi.doMock('../src/content/gunNames.ts', () => {
      throw new TypeError('Failed to fetch dynamically imported module');
    });
    const m = await import('../src/content/modelUrl.ts');
    expect(await m.modelUrl('guns/ak.glb')).toBe(`/models/guns/ak.glb?v=${ASSET_VERSION}`);
  });

  it('is asked for in one way by all who fetch guns', () => {
    expect(typeof modelUrl).toBe('function');
    const src = fileURLToPath(new URL('../src', import.meta.url));
    const by = execFileSync('grep', ['-rlE', '[{]MODEL_BASE[}]|BASE_URL[}]models/', src]).toString().trim().split('\n').map((f) => f.slice(src.length + 1));
    expect(by).toEqual(['content/modelUrl.ts']);
  });
});
