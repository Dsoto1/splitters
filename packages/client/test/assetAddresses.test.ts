// ASSET-ADDRESSES: every model's, picture's and sound's address carried the build's commit, so each update of the site made
// players fetch all of them again (81 of 85 MB for a first match on St. Jasper's), though most updates change none.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { assetFolders } from '../assetFolders.ts';
import { ASSET_VERSION, versionOf, versioned } from '../src/assetUrl.ts';

const made: string[] = [];
afterEach(() => {
  for (const d of made.splice(0)) rmSync(d, { recursive: true, force: true });
});

/** A site's files in a git repository of their own. */
function site() {
  const root = mkdtempSync(join(tmpdir(), 'tt-assets-'));
  made.push(root);
  const git = (...args: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args], { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString();
  git('init', '-q');
  const put = (file: string, text: string) => {
    const at = join(root, 'site/public', file);
    mkdirSync(dirname(at), { recursive: true });
    writeFileSync(at, text);
  };
  const commit = () => (git('add', '-A'), git('commit', '-q', '-m', 'x'));
  return { put, commit, folders: () => assetFolders(join(root, 'site/public')), root };
}

describe('what a folder holds names it', () => {
  it('an update that changes one folder gives that one a new name, and those it lies in', () => {
    const s = site();
    s.put('characters/dale.glb', 'dale');
    s.put('models/guns/ak.glb', 'ak');
    s.put('models/vehicles/tank.glb', 'tank');
    s.put('favicon.ico', 'i');
    s.commit();
    const before = s.folders();
    expect(Object.keys(before).sort()).toEqual(['characters', 'models', 'models/guns', 'models/vehicles']);
    // (Code, or anything else beside the site's files.)
    writeFileSync(join(s.root, 'code.ts'), 'x');
    s.commit();
    expect(s.folders()).toEqual(before);
    s.put('models/guns/pistol.glb', 'pistol');
    s.commit();
    const after = s.folders();
    expect(Object.keys(after).filter((k) => after[k] !== before[k]).sort()).toEqual(['models', 'models/guns']);
  });

  it('none with a file changed but not committed, nor without git', () => {
    const s = site();
    s.put('characters/dale.glb', 'dale');
    s.commit();
    s.put('characters/dale.glb', 'dale, painted');
    expect(s.folders()).toEqual({});
    s.commit();
    expect(s.folders()).not.toEqual({});
    // (One a build step wrote there and .gitignore hides: it ships, and could change under an address that didn't.)
    writeFileSync(join(s.root, '.gitignore'), '*.gen');
    s.commit();
    s.put('characters/list.gen', 'x');
    expect(s.folders()).toEqual({});
    const bare = mkdtempSync(join(tmpdir(), 'tt-assets-'));
    made.push(bare);
    expect(assetFolders(bare)).toEqual({});
  });

  it("every folder of ours has one, in as few bytes as the menu's code can spare", () => {
    const dir = fileURLToPath(new URL('../public', import.meta.url));
    const files = execFileSync('git', ['ls-files', '.'], { cwd: dir, maxBuffer: 1 << 26 }).toString().trim().split('\n');
    const folders = assetFolders(dir);
    // (With uncommitted files there are none: a build on a developer's machine, as the test above has it.)
    if (!Object.keys(folders).length) return;
    const missing = files.filter((f) => f.includes('/') && versionOf(f, folders) === ASSET_VERSION);
    expect(missing).toEqual([]);
    expect(JSON.stringify(folders).length).toBeLessThan(2000);
  });
});

describe("a file's address", () => {
  const folders = { characters: '1a2b3c4d5e', models: '99', 'models/guns': '0123456789' };

  it("carries the name of the folder it lies in, the build's where there is none", () => {
    expect(versionOf('characters/dale.glb', folders)).toBe('t1a2b3c4d5e');
    expect(versionOf('/models/guns/ak.glb', folders)).toBe('t0123456789');
    expect(versionOf('./models/turrets/gun.glb', folders)).toBe('t99');
    expect(versionOf('favicon.ico', folders)).toBe(ASSET_VERSION);
    expect(versionOf('kit/chair.glb', folders)).toBe(ASSET_VERSION);
    expect(versionOf('characters/dale.glb', {})).toBe(ASSET_VERSION);
    expect(versioned('/characters/dale.glb')).toBe(`/characters/dale.glb?v=${ASSET_VERSION}`);
    expect(versioned('/icon.webp?size=2')).toBe(`/icon.webp?size=2&v=${ASSET_VERSION}`);
  });

  it('is never taken for a commit: a server that keeps older builds looks those up by it, and has nothing by this name', () => {
    // (site.ts on wip/fix-retained-builds: BUILD.)
    const commit = /^(?!\d{13,}$)[0-9a-f]{7,40}$/;
    for (const f of ['characters/dale.glb', 'models/guns/ak.glb']) expect(versionOf(f, folders)).not.toMatch(commit);
  });
});
