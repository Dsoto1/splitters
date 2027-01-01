import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EditHistory, MAP_FORMAT_VERSION, type MapDocument } from '@tiletrigger/shared';
import { freshBrowser, memoryIndexedDb, memoryStorage } from './memoryIndexedDb.ts';

/**
 * Both library writers (GPT LANDING-RISK LR01): saveToLibrary (its plain and its versioned write: duplicate, rename,
 * tools) and MapMaker's checked Save (saveToLibraryChecked, docs/MAPMAKER_SAVE_RECOVERY.md) build the map's card the
 * same way (storage.ts libraryEntry), so the v78 match defaults reach it either way; and a refused write leaves the
 * previous bytes, time and card as they were: a Save that would not open again (E01), a file in a newer format, a
 * stale tab. Kept apart from the draft-recovery tests (mapRecovery.test.ts).
 */
vi.mock('../src/mapIndex.ts', () => ({ MAP_INDEX: [], loadBuiltInMap: async () => null, isBuiltInMap: () => false }));
vi.mock('../src/publishedMaps.ts', () => ({ publishedMaps: async () => new Map(), builtInNewerThanPublished: async () => false }));
vi.mock('../src/editor/editorDom.ts', async (orig) => ({
  ...(await orig<typeof import('../src/editor/editorDom.ts')>()),
  $: (id: string) => page.get(id) ?? (page.set(id, el()), page.get(id)!),
}));

type El = Record<string, unknown> & { open: boolean; hidden: boolean; dataset: Record<string, string>; onclick?: (() => void) | null };
const page = new Map<string, El>();
function el(): El {
  const e: El = { open: false, hidden: false, textContent: '', dataset: {}, showModal: () => void (e.open = true), close: () => void (e.open = false), addEventListener() {}, removeEventListener() {} };
  return e;
}
/** Answer the editor's question (MapSaving.ask). */
function answer(value: string): void {
  for (const i of [1, 2, 3]) {
    const b = page.get(`ed-ask-${i}`);
    if (b && !b.hidden && b.dataset.choice === value && b.onclick) return b.onclick();
  }
  throw new Error(`no "${value}" asked`);
}

let idb: ReturnType<typeof memoryIndexedDb>;
beforeEach(() => {
  page.clear();
  idb = memoryIndexedDb();
  freshBrowser(idb);
  vi.stubGlobal('window', { setTimeout, clearTimeout, addEventListener: () => {} });
});

const settle = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const DEFAULTS = { mode: 'core.tdm', skill: 'hard' as const, bots: 5, teamNames: ['Reds', 'Blues'], teamColors: ['#aa0000', ''] };

async function starter(id = 'map_lr', name = 'Defaults'): Promise<MapDocument> {
  const { starterMap } = await import('../src/editor/newMapSetup.ts');
  const m = starterMap(null);
  return { ...m, metadata: { ...m.metadata, id, name } };
}

/** A MapMaker tab (its own modules and sessionStorage), editing `doc`. */
async function tab(doc: MapDocument) {
  vi.stubGlobal('sessionStorage', memoryStorage());
  const { MapSaving } = await import('../src/editor/mapSaving.ts');
  const lib = await import('../src/localMaps.ts');
  const storage = await import('../src/editor/storage.ts');
  await lib.initLocalMaps();
  const history = new EditHistory(doc);
  const toasts: string[] = [];
  const app = {
    history,
    get doc() {
      return history.doc;
    },
    toast: (t: string) => void toasts.push(t),
    run: (label: string, cmd: Parameters<EditHistory['execute']>[1]) => (history.execute(label, cmd), true),
    topBar: { updateTopBar() {} },
    plan: { exit() {} },
    dress: { letGo() {} },
    adoptSelection() {},
    setLevel() {},
    view: { focus() {}, dropRetired() {} },
    refresh() {},
  };
  return { s: new MapSaving(app as never), lib, storage, history, toasts };
}

/** What is stored for `id`, straight from the database: the file's bytes, its card and its versions. */
const stored = (id: string) => ({ file: structuredClone(idb.stores.get('files')!.get(id)), card: structuredClone(idb.stores.get('meta')!.get(id)), versions: [...idb.stores.get('versionMeta')!.keys()].filter((k) => k.startsWith(`${id} `)).sort() });

/** A fresh page's card and map for `id`. */
async function fresh(id: string) {
  vi.resetModules();
  const lib = await import('../src/localMaps.ts');
  const storage = await import('../src/editor/storage.ts');
  await lib.initLocalMaps();
  const opened = await storage.openFromLibrary(id, true);
  return { card: lib.listLocalMaps().find((e) => e.id === id), map: 'map' in opened ? opened.map : null, text: await lib.readLocalMap(id) };
}

/** An edit past the format (E01: a rule name longer than 80 characters). */
function pastTheFormat(doc: MapDocument): MapDocument {
  const rule = { id: 'rule_0001', name: 'x'.repeat(85), when: { kind: 'matchStart' }, do: [] };
  return { ...doc, logic: { ...doc.logic, rules: [rule] } } as unknown as MapDocument;
}

describe('the match defaults reach the card through every library write', () => {
  it(`is the format this build writes (v${MAP_FORMAT_VERSION}, match defaults since v78)`, () => {
    expect(MAP_FORMAT_VERSION).toBeGreaterThanOrEqual(78);
  });

  for (const [label, write] of [
    ['the plain write (saveToLibrary)', async (doc: MapDocument) => !!(await (await import('../src/editor/storage.ts')).saveToLibrary(doc))],
    ['the versioned write (saveToLibrary with a version)', async (doc: MapDocument) => !!(await (await import('../src/editor/storage.ts')).saveToLibrary(doc, true))],
    ["MapMaker's checked Save", async (doc: MapDocument) => (await tab(doc)).s.save()],
  ] as const) {
    it(`saves and reopens a map with custom match defaults: ${label}`, async () => {
      const doc = { ...(await starter()), matchDefaults: DEFAULTS } as MapDocument;
      expect(await write(doc)).toBe(true);
      const f = await fresh('map_lr');
      expect(f.card?.matchDefaults).toEqual(DEFAULTS);
      expect(f.map?.matchDefaults).toEqual(DEFAULTS);
      expect(JSON.parse(f.text!).formatVersion).toBe(MAP_FORMAT_VERSION);
    });
  }
});

describe('a refused write changes nothing that is stored', () => {
  it('a Save that would not open again (invalid Logic): previous bytes, time and card unchanged, by either writer', async () => {
    const t = await tab({ ...(await starter()), matchDefaults: DEFAULTS } as MapDocument);
    expect(await t.s.save()).toBe(true);
    await settle(5);
    const before = stored('map_lr');
    const cards = JSON.stringify(t.lib.listLocalMaps());
    // MapMaker's Save.
    t.history.execute('Edit', { kind: 'setLogic', before: t.history.doc.logic, after: pastTheFormat(t.history.doc).logic });
    expect(await t.s.save()).toBe(false);
    expect(t.toasts.at(-1)).toMatch(/Not saved.*would not open/);
    // The plain and the versioned write.
    expect(t.storage.isUnreadable(await t.storage.saveToLibrary(t.history.doc))).toBe(true);
    expect(t.storage.isUnreadable(await t.storage.saveToLibrary(t.history.doc, true))).toBe(true);
    expect(stored('map_lr')).toEqual(before);
    expect(JSON.stringify(t.lib.listLocalMaps())).toBe(cards);
    const f = await fresh('map_lr');
    expect(f.card).toEqual(before.card);
    expect(f.text).toBe((before.file as { text: string }).text);
  });

  it('a file in a newer format: Save refuses (Cancel), Rename and Duplicate leave it; bytes, time and card unchanged', async () => {
    const t = await tab({ ...(await starter()), matchDefaults: DEFAULTS } as MapDocument);
    expect(await t.s.save()).toBe(true);
    // A newer build saves it (another tab, after an update).
    vi.resetModules();
    const lib = await import('../src/localMaps.ts');
    await lib.initLocalMaps();
    const doc = JSON.parse((await lib.readLocalMap('map_lr'))!) as Record<string, unknown>;
    const at = new Date(Date.now() + 1000).toISOString();
    const future = JSON.stringify({ ...doc, formatVersion: MAP_FORMAT_VERSION + 1, metadata: { ...(doc.metadata as object), name: 'Future', updatedAt: at } });
    expect(await lib.writeLocalMap({ id: 'map_lr', name: 'Future', updatedAt: at }, future)).toBe(true);
    const before = stored('map_lr');
    t.history.execute('Rename', { kind: 'setMetadata', before: { name: 'Defaults' }, after: { name: 'Old tab' } });
    const saving = t.s.save();
    await settle();
    expect(page.get('ed-ask-title')?.textContent).toBe('Saved by a newer version');
    answer('cancel');
    expect(await saving).toBe(false);
    expect(await t.storage.renameInLibrary('map_lr', 'Renamed')).toBe(null);
    expect(await t.storage.duplicateInLibrary('map_lr')).toBe(null);
    expect(stored('map_lr')).toEqual(before);
    const f = await fresh('map_lr');
    expect(f.text).toBe(future);
    expect(f.card?.name).toBe('Future');
  });

  it('a stale open tab: its Save asks; Cancel changes nothing, Replace writes its match defaults to the card', async () => {
    const a = await tab({ ...(await starter()), matchDefaults: DEFAULTS } as MapDocument);
    expect(await a.s.save()).toBe(true);
    vi.resetModules();
    const b = await tab(await starter('map_blank', 'Blank'));
    expect(await b.s.openSaved('map_lr', 'Defaults')).toBe(true);
    await settle(5);
    const newer = { ...DEFAULTS, skill: 'easy' as const, bots: 2 };
    b.history.execute('Defaults', { kind: 'setMetadata', before: { name: 'Defaults' }, after: { name: 'From B' } });
    const fromB = { ...b.history.doc, matchDefaults: newer } as MapDocument;
    b.s.replaceDocument(fromB, { base: b.s.base });
    b.s.savedRevision = -1;
    expect(await b.s.save()).toBe(true);
    await settle(5);
    const before = stored('map_lr');
    a.history.execute('Rename', { kind: 'setMetadata', before: { name: 'Defaults' }, after: { name: 'From A' } });
    let saving = a.s.save();
    await settle();
    answer('cancel');
    expect(await saving).toBe(false);
    expect(stored('map_lr')).toEqual(before);
    expect((await fresh('map_lr')).card?.matchDefaults).toEqual(newer);
    saving = a.s.save();
    await settle();
    answer('replace');
    expect(await saving).toBe(true);
    const f = await fresh('map_lr');
    expect(f.card?.name).toBe('From A');
    expect(f.card?.matchDefaults).toEqual(DEFAULTS);
    expect(f.map?.matchDefaults).toEqual(DEFAULTS);
  });
});
