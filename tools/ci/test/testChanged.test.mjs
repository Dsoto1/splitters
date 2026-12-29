// `pnpm test:changed` (tools/ci/testChanged.mjs): the unit tests that read a changed file (a map, a model, a style sheet,
// e2e/run.mjs), which vitest's own --changed (imports only) doesn't find.
import { describe, expect, it } from 'vitest';
import { fileReads, fileTestsFor, mapReads, mapTestsFor, readTestSources, textReads, textTestsFor } from '../testChanged.mjs';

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

describe('tests that read any other file as text', () => {
  it("the browser flows' file runs the tests that play its text (the hit markers' scene, 2026-12-27)", () => {
    expect(names(textTestsFor(['e2e/run.mjs'], sources))).toEqual(expect.arrayContaining(['flashingMoments', 'e2eMerge', 'select']));
  });

  it('a style sheet and a source file run the tests that search them; a workflow the tests that read it', () => {
    expect(names(textTestsFor(['packages/client/src/frontend/collection.css'], sources))).toContain('touchPull');
    expect(names(textTestsFor(['packages/client/src/style.css'], sources))).toEqual(expect.arrayContaining(['touchPull', 'awardWho', 'pauseFade']));
    expect(names(textTestsFor(['.github/workflows/ci.yml'], sources))).toContain('stopOnFailure');
  });

  it('not every test runs for one file, and the notes run none', () => {
    for (const p of ['packages/client/src/game/session.ts', 'packages/shared/src/sim/match.ts', 'packages/shared/src/map/geometry.ts', 'e2e/run.mjs']) expect(textTestsFor([p], sources).length, p).toBeLessThan(25);
    expect(textTestsFor(['HANDOFF.md', 'CHANGELOG.md', 'docs/QUEUE.md'], sources)).toEqual([]);
  });

  it('reads: from its own folder, the repository, its package and a folder it names; never an import', () => {
    const at = 'packages/client/test/a.test.ts';
    expect(textReads("read(new URL('../../../e2e/run.mjs', import.meta.url))", at).files).toContain('e2e/run.mjs');
    expect(textReads("read(join(ROOT, 'tools/ci/train.mjs'))", at).files).toContain('tools/ci/train.mjs');
    expect(textReads("const SRC = new URL('../src/', import.meta.url); read(new URL('style.css', SRC))", at).files).toContain('packages/client/src/style.css');
    expect(textReads("read('src/style.css')", at).files).toContain('packages/client/src/style.css');
    expect(textReads('read(new URL(`../src/frontend/${f}`, import.meta.url))', at).dirs).toContain('packages/client/src/frontend');
    // (The repository or a whole package is where a path begins, not something read.)
    expect(textReads("const ROOT = new URL('../../../', import.meta.url); const HERE = new URL('../', import.meta.url);", at).dirs).toEqual(new Set());
    expect(textReads("import { a } from '../src/a.ts'; const b = await import('../src/b.ts'); vi.mock('../src/c.ts', () => ({}));", at)).toEqual({ files: new Set(), dirs: new Set() });
  });

  it("a helper's reads count for the tests that import it", () => {
    const src = { 'packages/client/test/sheets.ts': "export const SHEETS = new URL('../src/frontend/', import.meta.url);", 'packages/client/test/a.test.ts': "import { SHEETS } from './sheets.ts';", 'packages/client/test/b.test.ts': 'x' };
    expect(textTestsFor(['packages/client/src/frontend/home.css'], src)).toEqual(['packages/client/test/a.test.ts']);
  });
});
