// The site in packs (tools/ci/sitePacks.mjs) and what publish uploads and drops (tools/ci/client-release.sh).
import { execFileSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TABLE, pack, packOf, readManifest, stale, toUpload } from '../sitePacks.mjs';

const root = new URL('../../../', import.meta.url).pathname;
const tmp = mkdtempSync(join(tmpdir(), 'tt-packs-'));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));
const table = { characters: 4, 'models/guns': 3, kit: 2 };
const put = (dir, files) => {
  for (const [p, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, p)), { recursive: true });
    writeFileSync(join(dir, p), text);
  }
};
const site = { 'index.html': '<p>1</p>', 'assets/index-a.js': 'code', 'skies/day.ktx2': 'sky' };
for (let i = 0; i < 40; i++) Object.assign(site, { [`characters/hero${i}.glb`]: `hero ${i}`, [`models/guns/gun${i}.glb`]: `gun ${i}`, [`kit/wall${i}.glb`]: `wall ${i}` });
let n = 0;
const make = async (files, t = table) => {
  const dir = join(tmp, `s${++n}`);
  put(join(dir, 'dist'), files);
  return { dir, ...(await pack(join(dir, 'dist'), join(dir, 'out'), { sha: `${n}`.padStart(40, '0'), version: '1' }, t)) };
};
const hashes = (m) => new Set(m.packs.map((p) => p.sha256));
const fresh = (a, b) => b.packs.filter((p) => !hashes(a).has(p.sha256)).map((p) => p.name);

describe('the site in packs', () => {
  let one;
  beforeAll(async () => { one = await make(site); });

  it('packs every file once, in packs named after their content', () => {
    expect(Object.keys(one.manifest.files).sort()).toEqual(Object.keys(site).sort());
    expect(new Set(Object.values(one.manifest.files).map((f) => f[2])).size).toBe(one.manifest.packs.length);
    const all = one.manifest.packs.flatMap((p) => {
      const f = join(one.dir, 'out/packs', `tiletrigger-pack-${p.sha256}.tar.gz`);
      expect(execFileSync('sha256sum', [f]).toString().slice(0, 64)).toBe(p.sha256);
      return execFileSync('tar', ['-tzf', f]).toString().trim().split('\n');
    });
    expect(all.sort()).toEqual(Object.keys(site).sort());
  });

  it('gives the same packs for the same files, whenever they were written', async () => {
    const two = await make(site);
    for (const p of Object.keys(site)) utimesSync(join(two.dir, 'dist', p), 1, 1);
    const again = await pack(join(two.dir, 'dist'), join(two.dir, 'out'), { sha: '2'.repeat(40) }, table);
    expect(again.manifest.packs).toEqual(one.manifest.packs);
    expect(readdirSync(join(two.dir, 'out/packs'))).toHaveLength(one.manifest.packs.length);
  });

  it('changes only the code pack for a change of code, and one pack for a new or changed file', async () => {
    expect(fresh(one.manifest, (await make({ ...site, 'index.html': '<p>2</p>', 'assets/index-b.js': 'new' })).manifest)).toEqual(['code']);
    expect(fresh(one.manifest, (await make({ ...site, 'characters/aaa.glb': 'first by name' })).manifest)).toEqual([packOf('characters/aaa.glb', table)]);
    expect(fresh(one.manifest, (await make({ ...site, 'models/guns/gun7.glb': 'x' })).manifest)).toEqual([packOf('models/guns/gun7.glb', table)]);
  });

  it('keeps files of the same base name in different subfolders apart, whole and at their own paths', async () => {
    const files = { ...site, 'characters/textures/a/skin.ktx2': 'A', 'characters/textures/b/skin.ktx2': 'B', 'characters/skin.ktx2': 'C', 'models/guns/skin.ktx2': 'D' };
    const { manifest, dir } = await make(files);
    const mine = Object.keys(files).filter((p) => p.endsWith('/skin.ktx2'));
    expect(new Set(mine.map((p) => manifest.files[p][0])).size).toBe(4);
    const pk = manifest.packs[manifest.files['characters/textures/a/skin.ktx2'][2]];
    const names = execFileSync('tar', ['-tzf', join(dir, 'out/packs', `tiletrigger-pack-${pk.sha256}.tar.gz`)]).toString();
    for (const p of mine.filter((q) => q.startsWith('characters/'))) expect(names).toContain(p);
  });

  it("keeps a model's levels and maps together", () => {
    for (const f of ['gun1_lod1.glb', 'gun1_n.ktx2', 'gun1_far.glb']) expect(packOf(`models/guns/${f}`)).toBe(packOf('models/guns/gun1.glb'));
    expect(packOf('models/unheard-of/x.glb')).toBe('small');
    expect(packOf('new-folder/x.glb')).toBe('small');
  });

  it("a folder's number raised: only that folder's packs change, and every file is the same", async () => {
    const more = await make(site, { ...table, characters: 9 });
    expect(fresh(one.manifest, more.manifest).every((p) => p.startsWith('characters.'))).toBe(true);
    const plain = (m) => Object.fromEntries(Object.entries(m.files).map(([p, f]) => [p, f.slice(0, 2)]));
    expect(plain(more.manifest)).toEqual(plain(one.manifest));
  });

  it('refuses links in the site', async () => {
    const dir = join(tmp, 'links');
    put(dir, site);
    symlinkSync('/etc/passwd', join(dir, 'kit/passwd'));
    await expect(pack(dir, join(tmp, 'links-out'), { sha: '3'.repeat(40) }, table)).rejects.toThrow(/not a plain file/);
  });

  it("has a table that fits the client's folders", () => {
    for (const g of Object.keys(TABLE)) expect(g === 'thumbs' || g === 'maps' || existsSync(join(root, 'packages/client/public', g)), g).toBe(true);
  });

  it('uploads what a release lacks, and again what is there cut short', () => {
    const file = (p) => `tiletrigger-pack-${p.sha256}.tar.gz`;
    const all = one.manifest.packs.map((p) => ({ name: file(p), size: p.size, state: 'uploaded' }));
    expect(toUpload(one.manifest, all)).toEqual([]);
    expect(toUpload(one.manifest, all.slice(1))).toEqual([all[0].name]);
    expect(toUpload(one.manifest, [{ ...all[0], size: 1 }, { ...all[1], state: 'starter' }, ...all.slice(2)])).toEqual([all[0].name, all[1].name]);
    expect(stale([...all, { name: `tiletrigger-pack-${'a'.repeat(64)}.tar.gz` }, { name: 'build.json' }], [one.manifest])).toEqual([`tiletrigger-pack-${'a'.repeat(64)}.tar.gz`]);
  });
});

describe('publishing packs', () => {
  const gh = join(tmp, 'gh');
  const bin = join(tmp, 'bin');
  const script = join(root, 'tools/ci/client-release.sh');
  const sha = (c) => c.repeat(40);
  const log = () => (existsSync(join(gh, 'log')) ? readFileSync(join(gh, 'log'), 'utf8').trim().split('\n') : []);
  const release = (tag = 'main-latest') => readdirSync(join(gh, tag));
  const isPack = (f) => f.startsWith('tiletrigger-pack-');
  const envFor = (c, env = {}) => {
    const e = { ...process.env, PATH: `${bin}:${process.env.PATH}`, FAKE_GH: gh, SHA: sha(c), SOURCE_DATE_EPOCH: '1700000000', GITHUB_REPOSITORY: 'o/r', GITHUB_REF: 'refs/heads/main', GITHUB_SHA: sha(c), KEEP_MAIN: '2', ...env };
    delete e.GITHUB_STEP_SUMMARY;
    return e;
  };
  const run = (c, env, ...args) => execFileSync('bash', [script, ...args], { cwd: root, env: envFor(c, env), stdio: 'pipe' }).toString();
  // A commit's package as the site job makes it, then the release job's steps (the time is given: no real commit).
  const packaged = (c, files) => {
    const dir = join(tmp, `pub-${c}`);
    put(join(dir, 'dist'), files);
    run(c, {}, 'package', join(dir, 'dist'), join(dir, 'out'));
    writeFileSync(join(dir, 'out', `tiletrigger-client-${sha(c)}.sigstore.json`), '{}');
    return join(dir, 'out');
  };
  const publish = (c, files, env = {}, packs = true) => {
    const out = packaged(c, files);
    if (packs) run(c, env, 'packs', out);
    const before = log().length;
    const text = run(c, env, 'publish', out);
    return { text, sent: log().slice(before).map((l) => l.split(' ')[1]) };
  };
  const archiveWay = (c) => ['tar.gz', 'json', 'sha256', 'sigstore.json'].map((x) => `tiletrigger-client-${sha(c)}.${x}`);
  const old = (match) => { for (const f of release()) if (match.test(f)) utimesSync(join(gh, 'main-latest', f), new Date(Date.now() - 72 * 36e5), new Date(Date.now() - 72 * 36e5)); };
  beforeAll(() => {
    mkdirSync(bin);
    // Every release this version might make exists already, so only main-latest is looked at here.
    mkdirSync(join(gh, `v${JSON.parse(readFileSync(join(root, 'packages/client/package.json'), 'utf8')).version}`), { recursive: true });
    cpSync(join(root, 'tools/ci/test/fakeGh.mjs'), join(bin, 'gh.mjs'));
    writeFileSync(join(bin, 'gh'), `#!/bin/sh\nexec "${process.execPath}" "${join(bin, 'gh.mjs')}" "$@"\n`);
    chmodSync(join(bin, 'gh'), 0o755);
  });

  it('cuts the packs from the checked archive, and from no other', () => {
    const out = packaged('9', site);
    expect(existsSync(join(out, 'packs'))).toBe(false); // the site job's package is the archive alone
    run('9', {}, 'packs', out);
    const m = readManifest(join(out, `tiletrigger-client-${sha('9')}.manifest.json.gz`));
    expect(m.sha).toBe(sha('9'));
    const inside = execFileSync('tar', ['-tzf', join(out, `tiletrigger-client-${sha('9')}.tar.gz`)]).toString().split('\n').filter((l) => l && !l.endsWith('/')).map((l) => l.slice(2));
    expect(Object.keys(m.files).sort()).toEqual(inside.sort());
    const tampered = packaged('8', site);
    writeFileSync(join(tampered, `tiletrigger-client-${sha('8')}.tar.gz`), 'x', { flag: 'a' });
    expect(() => run('8', {}, 'packs', tampered)).toThrow(/checksums don't match: no packs/);
    expect(existsSync(join(tampered, 'packs'))).toBe(false);
  });

  it("publishes the archive's way first, then every pack, the manifest last; the next time only new packs", () => {
    const a = publish('a', site);
    const packs = a.sent.filter(isPack);
    expect(a.sent.slice(0, 6)).toEqual([...archiveWay('a'), 'SHA256SUMS', 'build.json']);
    expect(a.sent.at(-1)).toBe(`tiletrigger-client-${sha('a')}.manifest.json.gz`);
    expect(packs).toHaveLength(readManifest(join(gh, 'main-latest', a.sent.at(-1))).packs.length);
    expect(publish('b', { ...site, 'index.html': '<p>b</p>' }).sent.filter(isPack)).toHaveLength(1);
  });

  it('keeps the manifests and packs of commits past the kept ones for the grace time, then drops them', () => {
    const before = release().filter(isPack).length;
    publish('c', { ...site, 'index.html': '<p>c</p>' });
    // Commit a is past the two kept: its archive goes at once, its manifest and packs stay.
    expect(release()).not.toContain(`tiletrigger-client-${sha('a')}.tar.gz`);
    expect(release()).toContain(`tiletrigger-client-${sha('a')}.manifest.json.gz`);
    expect(release().filter(isPack)).toHaveLength(before + 1);
    old(/client-a/);
    publish('d', { ...site, 'index.html': '<p>d</p>' });
    expect(release()).not.toContain(`tiletrigger-client-${sha('a')}.manifest.json.gz`);
    expect(release()).toContain(`tiletrigger-client-${sha('b')}.manifest.json.gz`);
    const named = new Set(release().filter((f) => f.includes('manifest')).flatMap((f) => readManifest(join(gh, 'main-latest', f)).packs.map((p) => `tiletrigger-pack-${p.sha256}.tar.gz`)));
    expect(new Set(release().filter(isPack))).toEqual(named);
  });

  describe("whatever goes wrong with the packs, the archive's way is whole and the run says so", () => {
    const wholeArchive = (c, text) => {
      expect(release()).toEqual(expect.arrayContaining(archiveWay(c)));
      expect(JSON.parse(readFileSync(join(gh, 'main-latest/build.json'), 'utf8')).sha).toBe(sha(c));
      expect(release()).not.toContain(`tiletrigger-client-${sha(c)}.manifest.json.gz`);
      expect(text).toMatch(/::warning title=Site packs not published::main-latest/);
    };
    it('too many files for the release', () => wholeArchive('e', publish('e', { ...site, 'index.html': '<p>e</p>' }, { ASSET_LIMIT: '20' }).text));
    it('a pack upload that fails', () => wholeArchive('f', publish('f', { ...site, 'index.html': '<p>f</p>' }, { FAKE_GH_FAIL: 'pack' }).text));
    it('a pack upload that hangs', () => wholeArchive('1', publish('1', { ...site, 'index.html': '<p>1</p>' }, { FAKE_GH_HANG: 'pack', PACK_SECONDS: '2' }).text));
    it('no packs were made', () => wholeArchive('2', publish('2', { ...site, 'index.html': '<p>2</p>' }, {}, false).text));
    it('run again, the packs go out', () => {
      run('2', {}, 'packs', join(tmp, 'pub-2/out'));
      expect(run('2', {}, 'publish', join(tmp, 'pub-2/out'))).not.toMatch(/::warning/);
      expect(release()).toContain(`tiletrigger-client-${sha('2')}.manifest.json.gz`);
    });
  });

  it('check branches publish the archive alone, without a warning', () => {
    const text = publish('3', site, { GITHUB_REF: 'refs/heads/check/x' }, false).text;
    expect(text).not.toMatch(/::warning/);
    expect(release('check-builds').sort()).toEqual(archiveWay('3').sort());
  });
}, 60_000);
