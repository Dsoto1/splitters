// The two old asset packs (../legacy-packs.mjs; docs/CONTENT_PIPELINE.md, "Who made it"): what ships by Kenney or
// Quaternius is on one list, the list only shrinks, and the content check refuses anything new by the two.
import { execFileSync } from 'node:child_process';
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { LEGACY_PACK_PROPS, LEGACY_PACK_TILES } from '../../../packages/shared/src/content/legacyPacks.generated.ts';
import { makerOf, makerProblems, readLegacyPacks, tilesDrawnWith } from '../legacy-packs.mjs';
import { readLock, writeLock } from '../lockfile.mjs';

const ROOT = fileURLToPath(new URL('../../..', import.meta.url));

/**
 * How many files by the two still ship. Lower it with every file that goes; only the owner may raise it (2026-12-22:
 * "we dont want kenny or quaternius assets used. we want modular additions if needed or build them in house").
 */
const STILL_SHIP = 690;

describe("the old packs' list", () => {
  const list = readLegacyPacks();

  it('only shrinks', () => {
    expect(list.makers).toEqual(['Kenney', 'Quaternius']);
    expect(list.files.length).toBe(STILL_SHIP);
    expect(new Set(list.files).size).toBe(STILL_SHIP);
  });

  it("is where the game reads the props nobody places anew", () => {
    expect([...LEGACY_PACK_PROPS].sort()).toEqual(list.files.filter((f) => f.startsWith('props/')).map((f) => `prop.${f.slice(6, -4)}`).sort());
  });

  it('and the tiles: every one drawn with a model on it, and no other', () => {
    expect([...LEGACY_PACK_TILES]).toEqual(tilesDrawnWith(list.files));
    expect(tilesDrawnWith(['packs/neon_shop_a.glb', 'props/crate.glb'])).toEqual(['neon.shop_a']);
    // One whose model leaves the list is a tile like any other again.
    expect(tilesDrawnWith(list.files.filter((f) => f !== 'packs/neon_shop_a.glb'))).toEqual(LEGACY_PACK_TILES.filter((id) => id !== 'neon.shop_a'));
  });
});

describe('who made a file', () => {
  const makers = ['Kenney', 'Quaternius'];
  const ours = { file: 'props/crate.glb', source: 'our-kit/crate', title: 'Our Kit', creator: 'Tile Trigger team', url: 'tools/content/our-kit.mjs', license: 'Owned', modifications: ['built in code'] };
  const kit = { title: 'Our Kit', creator: 'Tile Trigger team', url: 'tools/content/our-kit.mjs', license: 'Owned', licenseFile: 'assets-src/our-kit/License.txt' };

  it('is read from the creator, in any case', () => {
    expect(makerOf(makers, { ...ours, creator: 'Kenney' })).toEqual({ maker: 'Kenney', where: 'its `creator`' });
    expect(makerOf(makers, { ...ours, creator: 'QUATERNIUS' })?.maker).toBe('Quaternius');
    expect(makerOf(makers, { ...ours, creator: 'Someone, kenney' })?.maker).toBe('Kenney');
    expect(makerOf(makers, ours, [kit])).toBe(null);
  });

  it('is read from a second creator field, and from what a renamed pack still says', () => {
    expect(makerOf(makers, ours, [{ ...kit, author: 'Quaternius' }])).toEqual({ maker: 'Quaternius', where: 'its `author`' });
    expect(makerOf(makers, ours, [{ ...kit, credits: [{ by: 'kenney' }] }])).toEqual({ maker: 'Kenney', where: 'its `credits`' });
    expect(makerOf(makers, ours, [kit, { ...kit, url: 'https://www.kenney.nl/assets/toy-kit' }])).toEqual({ maker: 'Kenney', where: 'its `url`' });
    expect(makerOf(makers, { ...ours, source: 'quaternius-toy-kit/crate.glb' })?.maker).toBe('Quaternius');
    const licence = (file) => (file === kit.licenseFile ? 'Toy Kit (1.0)\nCreated/distributed by Kenney (www.kenney.nl)' : '');
    expect(makerOf(makers, ours, [kit], licence)).toEqual({ maker: 'Kenney', where: 'assets-src/our-kit/License.txt' });
    expect(makerOf(makers, ours, [kit], () => 'Made by the Tile Trigger team.')).toBe(null);
  });

  it('refuses a file that is not listed in one plain sentence: the maker, the rule, what to do instead', () => {
    const shipped = [{ asset: { ...ours, file: 'props/new.glb', creator: 'Kenney' }, packs: [] }, { asset: { ...ours, file: 'props/old.glb', creator: 'Kenney' }, packs: [] }, { asset: ours, packs: [kit] }];
    expect(makerProblems(shipped, { makers, files: ['props/old.glb'] })).toEqual(['props/new.glb is by Kenney (its `creator`), and nothing new by Kenney or Quaternius may ship: build a modular piece of our own instead (content/legacy-packs.json lists the old files that stay, and only the owner may add to it)']);
  });

  it('refuses an entry whose file is gone, or is ours by now, and one written twice', () => {
    const old = { asset: { ...ours, file: 'props/old.glb', creator: 'Kenney' }, packs: [] };
    const say = (files, shipped = [old, { asset: ours, packs: [kit] }]) => makerProblems(shipped, { makers, files }).map((p) => p.replace(/ \(content.*| any more: /, ' … '));
    expect(say(['props/old.glb'])).toEqual([]);
    expect(makerProblems([], { makers, files: ['props/old.glb'] })).toEqual(['props/old.glb: no file by Kenney or Quaternius ships under this name any more: take it off the list (content/legacy-packs.json) and lower the count in tools/content/test/legacy-packs.test.mjs']);
    expect(say(['props/old.glb', 'props/crate.glb'])).toHaveLength(1);
    expect(say(['props/old.glb', 'props/old.glb'])).toEqual(['props/old.glb: twice in content/legacy-packs.json']);
  });
});

/**
 * A copy of the repository to add files to: the tools and content/ copied (the tools find everything from where they
 * stand), the folders of shipped files that get one as folders of links, everything else one link.
 */
function scratch() {
  const dir = mkdtempSync(join(tmpdir(), 'legacy-packs-'));
  const linksIn = (path, except = []) => {
    mkdirSync(join(dir, path), { recursive: true });
    for (const name of readdirSync(join(ROOT, path))) if (!except.includes(name)) symlinkSync(join(ROOT, path, name), join(dir, path, name));
  };
  const pub = 'packages/client/public';
  linksIn('.', ['content', 'tools', 'packages', 'assets-src', '.git']);
  linksIn('tools', ['content']);
  linksIn('packages', ['client']);
  linksIn('packages/client', ['public']);
  linksIn(pub, ['props', 'creatures', 'sounds', 'models']);
  for (const kind of ['props', 'creatures', 'sounds']) linksIn(`${pub}/${kind}`);
  linksIn(`${pub}/models`, ['turrets']);
  linksIn(`${pub}/models/turrets`);
  linksIn('assets-src');
  for (const path of ['content', 'tools/content']) cpSync(join(ROOT, path), join(dir, path), { recursive: true });
  return dir;
}

describe('the content check on a scratch copy', () => {
  it('refuses a new prop, creature, sound and model by the two, plain or in disguise, and takes the same files by us', () => {
    const dir = scratch();
    try {
      const at = (...path) => join(dir, ...path);
      const read = (path) => JSON.parse(readFileSync(at(path), 'utf8'));
      const write = (path, data) => (mkdirSync(dirname(at(path)), { recursive: true }), writeFileSync(at(path), typeof data === 'string' ? data : JSON.stringify(data, null, 2)));
      const pub = (file) => at('packages/client/public', file);

      const models = read('content/models.json');
      const sounds = read('content/sounds.json');
      const locks = Object.fromEntries(['props', 'creatures'].map((k) => [k, readLock(at(`content/${k}.lock.json`))]));
      const model = models.models.find((m) => m.file.endsWith('.glb') && m.out.startsWith('turrets/'));
      const beep = Object.values(sounds.sounds).flatMap((s) => (Array.isArray(s.variants) ? s.variants : [])).find((v) => !sounds.packs[v.pack].processed);

      /** One new file of each kind out of a content pack `id`: copies of files that ship, so nothing else is wrong with them. */
      const add = (id, pack, licence) => {
        const record = { title: `${id} pieces`, url: `https://example.com/${id}`, licenseFile: `assets-src/${id}/License.txt`, ...pack };
        write(record.licenseFile, licence);
        // A prop.
        const prop = locks.props.files[0];
        copyFileSync(pub(prop.file), pub(`props/${id}_prop.glb`));
        write(`content/props/${id}.json`, { pack: record, order: 100000, props: [{ id: `${id}_prop`, src: 'crate.glb', name: id, category: 'Crates & Barrels', collide: 'box' }] });
        locks.props.files.push({ ...prop, file: `props/${id}_prop.glb`, source: id, src: 'crate.glb' });
        // A creature, a sound and a model: their packs stand in content/models.json and content/sounds.json.
        models.packs[id] = record;
        const creature = locks.creatures.files[0];
        copyFileSync(pub(creature.file), pub(`creatures/${id}_creature.glb`));
        locks.creatures.files.push({ ...creature, file: `creatures/${id}_creature.glb`, source: id });
        sounds.packs[id] = record;
        sounds.sounds[`${id}_sound`] = { variants: [{ pack: id, file: 'beep.ogg' }] };
        copyFileSync(join(ROOT, 'assets-src', beep.pack, beep.file), at('assets-src', id, 'beep.ogg'));
        copyFileSync(join(ROOT, 'assets-src', beep.pack, beep.file), pub(`sounds/${id}_sound_0.ogg`));
        copyFileSync(join(ROOT, 'assets-src', model.pack, model.file), at('assets-src', id, 'model.glb'));
        copyFileSync(pub(`models/${model.out}`), pub(`models/turrets/${id}_model.glb`));
        models.models.push({ ...model, pack: id, file: 'model.glb', out: `turrets/${id}_model.glb` });
      };
      const theirs = 'License: CC0 1.0. Created/distributed by Kenney (www.kenney.nl)';
      add('plain', { creator: 'Kenney', license: 'CC0-1.0' }, theirs);
      add('lowercase', { creator: 'quaternius', license: 'CC0-1.0' }, 'CC0 1.0');
      add('second', { creator: 'Toy makers', author: 'Quaternius', license: 'CC0-1.0' }, 'CC0 1.0');
      add('renamed', { creator: 'Toy makers', license: 'CC0-1.0' }, theirs);
      // (Quaternius's own licence holds only for its old creatures on the list.)
      const theirOwn = 'LicenseRef-Quaternius-QAL-1.0';
      add('bestiary', { creator: 'Quaternius', license: theirOwn }, 'Quaternius Asset Licence');
      add('ours', { creator: 'Tile Trigger team', license: 'Owned' }, 'Made by the Tile Trigger team.');
      const list = read('content/legacy-packs.json');
      write('content/legacy-packs.json', { ...list, packs: { ...list.packs, 'kenney-toy-kit': ['props/toy_gone.glb'] } });
      write('content/models.json', models);
      write('content/sounds.json', sounds);
      for (const [k, lock] of Object.entries(locks)) writeLock(at(`content/${k}.lock.json`), lock);

      const run = () => {
        try {
          return execFileSync(process.execPath, ['--no-warnings', at('tools/content/build.mjs'), '--check', '--files'], { cwd: dir, encoding: 'utf8', stdio: 'pipe', maxBuffer: 64 << 20 });
        } catch (e) {
          return e.stderr;
        }
      };
      const errors = run().split('\n').filter((l) => l.startsWith('ERROR '));
      const kinds = (id) => [`creatures/${id}_creature.glb`, `models/turrets/${id}_model.glb`, `props/${id}_prop.glb`, `sounds/${id}_sound_0.ogg`];
      const refused = errors.filter((l) => l.includes('nothing new by Kenney or Quaternius may ship')).map((l) => l.split(' ')[1]);
      expect(refused.sort()).toEqual(['bestiary', 'lowercase', 'plain', 'renamed', 'second'].flatMap(kinds).sort());
      // What else it says: that licence, the entry with no file, and the ledger (a check doesn't rewrite it). Of ours, not a word.
      const said = errors.filter((l) => !l.includes('nothing new by')).map((l) => l.replace(/^ERROR |: take it off.*$/g, ''));
      expect(said.sort()).toEqual([
        'content/provenance.json is out of date (run pnpm content:build)',
        `creatures/bestiary_creature.glb: licence ${theirOwn} is not an approved tier`,
        `props/bestiary_prop.glb: licence ${theirOwn} is not an approved tier`,
        'props/toy_gone.glb: no file by Kenney or Quaternius ships under this name any more',
        `sounds/bestiary_sound_0.ogg: licence ${theirOwn} is not an approved tier`,
        `turrets/bestiary_model.glb: licence ${theirOwn} is not an approved tier`,
      ]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 180_000);
});
