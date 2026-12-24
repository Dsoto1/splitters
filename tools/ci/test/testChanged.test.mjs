// `pnpm test:changed` (tools/ci/testChanged.mjs): the unit tests that read a changed map file, which vitest's
// own --changed (imports only) doesn't find.
import { describe, expect, it } from 'vitest';
import { fileReads, fileTestsFor, mapReads, mapTestsFor, readTestSources } from '../testChanged.mjs';

const sources = readTestSources();
const names = (files) => files.map((f) => f.slice(f.lastIndexOf('/') + 1).replace(/\.test\.(ts|mjs)$/, ''));

describe('tests that read maps', () => {
  it('a map change runs every test that reads the maps folder', () => {
    const got = names(mapTestsFor(['maps/frost_basin.json'], sources));
    for (const t of ['unifiedPaths', 'pads', 'playlist', 'terrainFloors', 'stylePacksDesert', 'stylePacks2', 'stylePacksJungle', 'rotation', 'botSet', 'select']) expect(got).toContain(t);
  });

  it('a named map runs the tests that open it; the arena runs the arena helpers\' users', () => {
    expect(names(mapTestsFor(['maps/bunker_cross.json'], sources))).toEqual(expect.arrayContaining(['modes', 'server']));
    expect(names(mapTestsFor(['maps/frost_basin.json'], sources))).not.toContain('modes');
    const arena = names(mapTestsFor(['maps/phase0_arena.json'], sources));
    expect(arena).toEqual(expect.arrayContaining(['prediction']));
    // helpers.ts (ARENA_PATH, loadArena): a test importing it reads the arena.
    expect(mapTestsFor(['maps/phase0_arena.json'], { 'packages/shared/test/helpers.ts': 'export const ARENA_PATH = "x";', 'packages/shared/test/a.test.ts': "import { loadArena } from './helpers.ts';", 'packages/shared/test/b.test.ts': "import { makeMap } from './helpers';" })).toEqual(['packages/shared/test/a.test.ts', 'packages/shared/test/b.test.ts']);
  });

  it('rotation and bot-set presets run the tests that read those folders', () => {
    expect(names(mapTestsFor(['maps/rotations/core.json'], sources))).toContain('rotation');
    expect(names(mapTestsFor(['maps/botsets/zombie_horde.json'], sources))).toContain('botSet');
  });

  it('no map change: nothing extra', () => {
    expect(mapTestsFor(['packages/client/src/game/view.ts', 'docs/HOSTING.md'], sources)).toEqual([]);
  });

  it('reads: named maps, the folder, computed paths', () => {
    expect(mapReads("readFileSync(new URL('../../../maps/sandgate.json', import.meta.url))")).toMatchObject({ any: false, ids: new Set(['sandgate']) });
    expect(mapReads("const dir = new URL('../../../maps/', import.meta.url)").any).toBe(true);
    expect(mapReads('read(`maps/${f}`)').any).toBe(true);
    expect(mapReads('fetch(`${base}/maps/frost_basin`)').any).toBe(false);
  });
});

describe('tests that read content and model files', () => {
  it('a weapon\'s file runs the tests that go through that folder (the Barrier Foam\'s left hand, 2026-12-24)', () => {
    const got = names(fileTestsFor(['content/weapons/barrier_foam.json'], sources));
    for (const t of ['guardUnderside', 'weaponsData', 'impactSpeed']) expect(got).toContain(t);
  });

  it('a gun\'s model runs the tests that load models; a named file the tests that name it', () => {
    expect(names(fileTestsFor(['packages/client/public/models/guns/rifle.glb'], sources))).toContain('guardUnderside');
    const src = { 'packages/client/test/a.test.ts': "read('../../../content/guns.json')", 'packages/client/test/b.test.ts': "read('../../../content/weapons/smg.json')" };
    expect(fileTestsFor(['content/guns.json'], src)).toEqual(['packages/client/test/a.test.ts']);
    expect(fileTestsFor(['content/weapons/rifle.json'], src)).toEqual([]);
  });

  it('a helper\'s reads count for the tests that import it', () => {
    const src = { 'packages/shared/test/tables.ts': "export const DIR = new URL('../../../content/weapons/', import.meta.url);", 'packages/shared/test/a.test.ts': "import { DIR } from './tables.ts';", 'packages/shared/test/b.test.ts': "import { x } from '../src/content/models.ts';" };
    expect(fileTestsFor(['content/weapons/smg.json'], src)).toEqual(['packages/shared/test/a.test.ts']);
  });

  it('no content change: nothing extra; not every test runs for one weapon', () => {
    expect(fileTestsFor(['packages/client/src/content/models.ts', 'docs/ARSENAL.md', 'maps/arena.json'], sources)).toEqual([]);
    expect(fileTestsFor(['content/weapons/smg.json'], sources).length).toBeLessThan(80);
  });

  it('reads: a named file, a folder with and without its slash, a computed path', () => {
    expect(fileReads("new URL('../../../content/weapons/', import.meta.url)").dirs).toEqual(new Set(['content/weapons']));
    expect(fileReads("join(ROOT, 'content/weapons')").dirs).toEqual(new Set(['content/weapons']));
    expect(fileReads('read(`content/characters/${id}.json`)').dirs).toEqual(new Set(['content/characters']));
    expect(fileReads("new URL(`../public/models/${path}`, import.meta.url)").dirs).toEqual(new Set(['public/models']));
    expect(fileReads("read('../../../content/guns.json')")).toEqual({ files: new Set(['content/guns.json']), dirs: new Set() });
  });
});
