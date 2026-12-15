import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EditHistory, MAP_FORMAT_VERSION, type MapDocument } from '@tiletrigger/shared';
import { freshBrowser, memoryIndexedDb, memoryStorage } from './memoryIndexedDb.ts';

/**
 * MapMaker keeping and recovering work: GPT's audit "MapMaker · Keeping and recovering work" (MR01-MR06,
 * docs/audits/gpt/MAP-RECOVERY.md on wip/gpt-engine-audit), reproduced on the real MapSaving, storage.ts and
 * localMaps.ts over the in-memory IndexedDB (memoryIndexedDb.ts), which can hold a transaction open (`gate`) or abort
 * one (`abortIf`), ordered as a browser orders them.
 *
 * Each `it.fails` is a loss that happens today: the suite stays green while it documents the bug, and the fix flips it
 * to `it` (docs/MAPMAKER_SAVE_RECOVERY.md). The assertions are about outcomes (what a fresh page finds, what the editor
 * shows), not about how a fix does it. A two-tab case is two copies of the modules (vi.resetModules) on one database
 * and one localStorage, as two tabs of one site are.
 */
vi.mock('../src/mapIndex.ts', () => ({ MAP_INDEX: [], loadBuiltInMap: async () => null, isBuiltInMap: () => false }));
vi.mock('../src/publishedMaps.ts', () => ({ publishedMaps: async () => new Map(), builtInNewerThanPublished: async () => false }));
vi.mock('../src/editor/libraryThumbs.ts', () => ({ libraryThumb: () => el() }));
// Open… is driven through its own buttons: `$` and `button` give small stand-ins (no DOM in these tests).
vi.mock('../src/editor/editorDom.ts', async (orig) => ({
  ...(await orig<typeof import('../src/editor/editorDom.ts')>()),
  $: (id: string) => page.get(id) ?? (page.set(id, el()), page.get(id)!),
  button: (label: string, click: () => void) => Object.assign(el(), { textContent: label, click }),
}));

interface El {
  children: El[];
  innerHTML: string;
  textContent: string;
  open: boolean;
  click?: () => void;
  [k: string]: unknown;
}
const page = new Map<string, El>();
function el(): El {
  const e: El = {
    children: [],
    innerHTML: '',
    textContent: '',
    open: false,
    className: '',
    hidden: false,
    title: '',
    value: '',
    dataset: {},
    classList: { add() {}, toggle() {}, contains: () => false },
    append: (...c: El[]) => void e.children.push(...c),
    replaceChildren: (...c: El[]) => void (e.children = c),
    showModal: () => void (e.open = true),
    close: () => void (e.open = false),
    addEventListener() {},
    setAttribute() {},
    select() {},
    focus() {},
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  return e;
}

let idb: ReturnType<typeof memoryIndexedDb>;
/** Write transactions on these stores abort while set (MR01's failed cleanup, MR02's failed draft). */
let abortStores: string[] = [];
/** Write transactions on these stores wait for this while set (a slow write, another tab's transaction). */
let hold: { stores: string[]; until: Promise<void> } | null = null;

beforeEach(() => {
  abortStores = [];
  hold = null;
  page.clear();
  idb = memoryIndexedDb({
    abortIf: (names, mode) => mode === 'readwrite' && names.some((n) => abortStores.includes(n)),
    gate: (names, mode) => (hold && mode === 'readwrite' && names.some((n) => hold!.stores.includes(n)) ? hold.until : undefined),
  });
  freshBrowser(idb);
  vi.stubGlobal('window', { setTimeout, clearTimeout, addEventListener: () => {} });
  vi.stubGlobal('sessionStorage', memoryStorage());
  vi.stubGlobal('document', { createElement: () => el() });
});

/** Hold write transactions on these stores until the returned function is called. */
function holdWrites(stores: string[]): () => void {
  let release!: () => void;
  hold = { stores, until: new Promise<void>((r) => (release = r)) };
  return () => {
    hold = null;
    release();
  };
}

const settle = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const LIBRARY = ['meta', 'files'];
const DRAFTS = ['draftMeta', 'draftFiles'];

async function starter(id: string, name: string): Promise<MapDocument> {
  const { starterMap } = await import('../src/editor/newMapSetup.ts');
  const m = starterMap(null);
  return { ...m, metadata: { ...m.metadata, id, name } };
}

/** A MapMaker tab: its own copy of the modules (call vi.resetModules() before a second one), editing `doc`. */
async function tab(doc: MapDocument) {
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
    owner: false,
    toast: (t: string) => void toasts.push(t),
    run: (label: string, cmd: Parameters<EditHistory['execute']>[1]) => (history.execute(label, cmd), true),
    topBar: { updateTopBar() {} },
    plan: { exit() {} },
    adoptSelection() {},
    setLevel() {},
    view: { focus() {} },
    refresh() {},
  };
  const s = new MapSaving(app as never);
  /** An edit: the map's name (what the checks below look for). */
  const rename = (name: string) => history.execute('Rename', { kind: 'setMetadata', before: { name: history.doc.metadata.name }, after: { name } });
  return { s, lib, storage, history, toasts, rename };
}

/** A fresh page (a reload, or the next visit): every copy of map `id` it can find, by name: saved, draft, versions. */
async function whatAFreshPageFinds(id: string) {
  vi.resetModules();
  const lib = await import('../src/localMaps.ts');
  await lib.initLocalMaps();
  const name = (t: string | null) => (t ? (JSON.parse(t) as MapDocument).metadata.name : null);
  const saved = name(await lib.readLocalMap(id));
  const draft = lib.listDraftEntries().some((d) => d.id === id) ? name(await lib.readDraftText(id)) : null;
  const versions = await Promise.all(lib.listVersions(id).map(async (v) => name(await lib.readVersionText(v.key))));
  return { saved, draft, versions, all: [saved, draft, ...versions] };
}

/**
 * Open a saved map as Open… does (MapSaving.openSaved since E01; before it, openFromLibrary then replaceDocument, so
 * this file also runs on main's code for the comparison in docs/MAPMAKER_SAVE_RECOVERY.md).
 */
async function openSaved(t: Awaited<ReturnType<typeof tab>>, id: string, name: string): Promise<boolean> {
  const s = t.s as unknown as { openSaved?: (id: string, name: string) => Promise<boolean> };
  if (s.openSaved) return s.openSaved(id, name);
  const r = await t.storage.openFromLibrary(id, true);
  if (!('map' in r)) return false;
  t.s.replaceDocument(r.map);
  return true;
}

/** Click a map's row in Open… (the row's button whose label starts with `label`). */
function clickOpen(label: string) {
  const row = page.get('ed-library')!.children.find((li) => li.children.some((b) => b.innerHTML.startsWith(label)));
  row!.children.find((b) => b.innerHTML.startsWith(label))!.click!();
}

// ---------------------------------------------------------------- MR01

describe('MR01: a slow Save and a later draft', () => {
  // MR01 (P0): Save's completion clears the draft by map id, after a later draft was written (mapSaving.ts save()).
  it.fails('a Save that finishes after a later draft was written leaves that later work recoverable (draft written first)', async () => {
    const t = await tab(await starter('map_x', 'Alpha'));
    expect(await t.s.save()).toBe(true);
    await settle(5);
    t.rename('Earlier');
    const release = holdWrites(LIBRARY);
    const saving = t.s.save();
    t.rename('Later');
    t.s.flushDraft();
    expect(await t.s.draftWrites).toBe(true);
    release();
    expect(await saving).toBe(true);
    await settle();
    expect(t.s.isDirty()).toBe(true);
    expect((await whatAFreshPageFinds('map_x')).all).toContain('Later');
  });

  // MR01 (P0), the other order: the draft write is still in flight when Save finishes; Save's delete runs after it.
  it.fails('a Save that finishes before a later draft lands leaves that later work recoverable (Save first)', async () => {
    const t = await tab(await starter('map_x', 'Alpha'));
    expect(await t.s.save()).toBe(true);
    await settle(5);
    t.rename('Earlier');
    let release = holdWrites(LIBRARY);
    const saving = t.s.save();
    t.rename('Later');
    release();
    release = holdWrites(DRAFTS);
    t.s.flushDraft();
    // (Save can only finish once the held library write runs: it is already released.)
    expect(await saving).toBe(true);
    release();
    expect(await t.s.draftWrites).toBe(true);
    await settle();
    expect((await whatAFreshPageFinds('map_x')).all).toContain('Later');
  });

  // MR01 (P0), second experiment: the draft's separate delete fails after a Save; a reload offers the older draft as
  // "your unsaved changes" with no word of the newer save.
  it.fails('after a Save whose draft cleanup failed, a reload does not present the older draft as the latest work without saying a newer save exists', async () => {
    const t = await tab(await starter('map_x', 'Alpha'));
    expect(await t.s.save()).toBe(true);
    await settle(5);
    t.rename('Old');
    t.s.flushDraft();
    expect(await t.s.draftWrites).toBe(true);
    t.rename('Newest');
    abortStores = DRAFTS;
    expect(await t.s.save()).toBe(true);
    await settle();
    abortStores = [];
    expect((await whatAFreshPageFinds('map_x')).saved).toBe('Newest');
    // The reload (a fresh tab's modules: whatAFreshPageFinds reset them).
    const again = await tab(await starter('map_blank', 'Blank'));
    expect(await again.s.resume({ id: 'map_x', name: 'Newest' })).toBe(true);
    const opened = again.history.doc.metadata.name;
    const toldOfNewer = again.toasts.some((m) => /newer|both|conflict/i.test(m));
    expect(opened === 'Newest' || toldOfNewer).toBe(true);
  });
});

// ---------------------------------------------------------------- MR02

describe('MR02: switching maps when the draft write fails', () => {
  async function editingWithAnother() {
    const t = await tab(await starter('map_x', 'Alpha'));
    expect(await t.s.save()).toBe(true);
    expect(await t.storage.saveToLibrary(await starter('map_o', 'Other'), true)).toBeTruthy();
    await settle(5);
    t.rename('Kept');
    t.s.flushDraft();
    expect(await t.s.draftWrites).toBe(true);
    t.rename('Newest');
    return t;
  }

  // MR02 (P1): Open… goes ahead (and Undo is reset) after keepDraft's write was refused; only "Kept" is left.
  it.fails('Open… keeps the current map when its draft could not be stored', async () => {
    const t = await editingWithAnother();
    abortStores = DRAFTS;
    t.s.openDialog();
    clickOpen('Other');
    await settle();
    abortStores = [];
    const current = t.history.doc.metadata.name;
    const draft = (await whatAFreshPageFinds('map_x')).draft;
    expect(current === 'Newest' || draft === 'Newest').toBe(true);
    // Nor did it say the changes were kept.
    expect(t.toasts.some((m) => /kept as a draft/.test(m) && !/Couldn't/.test(m))).toBe(false);
  });

  // MR02 (P1): with the draft write held open, the next map must wait for it.
  it.fails('Open… waits for the draft to be stored before replacing the map', async () => {
    const t = await editingWithAnother();
    const release = holdWrites(DRAFTS);
    t.s.openDialog();
    clickOpen('Other');
    await settle();
    expect(t.history.doc.metadata.name).toBe('Newest');
    release();
    await settle();
    expect(t.history.doc.metadata.name).toBe('Other');
    expect((await whatAFreshPageFinds('map_x')).draft).toBe('Newest');
  });

  // Control: with no failure the same click keeps "Newest" as the draft (GPT's control too).
  it('Open… with a working draft write leaves the changes as a draft', async () => {
    const t = await editingWithAnother();
    t.s.openDialog();
    clickOpen('Other');
    await settle();
    expect(t.history.doc.metadata.name).toBe('Other');
    expect((await whatAFreshPageFinds('map_x')).draft).toBe('Newest');
  });

  // MR02 (P1), Restore from another map: the same keepDraft-then-replace (mapSaving.ts restoreVersion).
  it.fails('Restore of another map keeps the current map when its draft could not be stored', async () => {
    const t = await editingWithAnother();
    const [v] = t.lib.listVersions('map_o');
    abortStores = DRAFTS;
    await t.s.restoreVersion(v!.key, 'map_o');
    await settle();
    abortStores = [];
    const current = t.history.doc.metadata.name;
    const draft = (await whatAFreshPageFinds('map_x')).draft;
    expect(current === 'Newest' || draft === 'Newest').toBe(true);
  });

  // New and Import call the same keepDraft() then replaceDocument() (mapSaving.ts newMapDialog, topBar.ts's import
  // handler); they need the page's dialogs and file input, so the e2e step in docs/MAPMAKER_SAVE_RECOVERY.md covers
  // them. Here, the sequence they run:
  it.fails('New / Import (their keepDraft-then-replace sequence) keep the current map when its draft could not be stored', async () => {
    const t = await editingWithAnother();
    abortStores = DRAFTS;
    t.s.keepDraft();
    t.s.replaceDocument(await starter('map_new', 'Fresh'));
    await settle();
    abortStores = [];
    const current = t.history.doc.metadata.name;
    const draft = (await whatAFreshPageFinds('map_x')).draft;
    expect(current === 'Newest' || draft === 'Newest').toBe(true);
  });
});

// ---------------------------------------------------------------- MR03

describe('MR03: same-ID imports and two tabs', () => {
  // MR03 (P0): Save after importing another file with the same id: the unsaved work between is in neither the drafts
  // nor the versions.
  it.fails('a same-ID import then Save keeps the work made before the import', async () => {
    const t = await tab(await starter('map_x', 'Alpha'));
    expect(await t.s.save()).toBe(true);
    await settle(5);
    t.rename('Work');
    t.s.flushDraft();
    expect(await t.s.draftWrites).toBe(true);
    const file = new File([JSON.stringify(await starter('map_x', 'Imported'))], 'imported.cmap.json');
    const r = await t.storage.importMapFile(file);
    if (!('map' in r)) throw new Error('import failed');
    // topBar.ts's Import handler: keepDraft(), then replaceDocument().
    t.s.keepDraft();
    t.s.replaceDocument(r.map);
    expect(JSON.parse((await t.lib.readDraftText('map_x'))!).metadata.name).toBe('Work');
    expect(await t.s.save()).toBe(true);
    await settle();
    expect((await whatAFreshPageFinds('map_x')).all).toContain('Work');
  });

  // MR03 (P0): one draft slot per map id, shared by tabs: B's draft replaces A's, and A's Save deletes B's.
  it.fails("a Save in one tab does not delete another tab's draft of the same map", async () => {
    const a = await tab(await starter('map_x', 'Alpha'));
    expect(await a.s.save()).toBe(true);
    a.rename('Draft A');
    a.s.flushDraft();
    expect(await a.s.draftWrites).toBe(true);
    vi.resetModules();
    const b = await tab(await starter('map_blank', 'Blank'));
    expect(await openSaved(b, 'map_x', 'Alpha')).toBe(true);
    b.rename('Draft B');
    b.s.flushDraft();
    expect(await b.s.draftWrites).toBe(true);
    await settle(5);
    expect(await a.s.save()).toBe(true);
    await settle();
    expect((await whatAFreshPageFinds('map_x')).all).toContain('Draft B');
  });

  it.fails("two tabs' drafts of the same map both survive", async () => {
    const a = await tab(await starter('map_x', 'Alpha'));
    expect(await a.s.save()).toBe(true);
    vi.resetModules();
    const b = await tab(await starter('map_blank', 'Blank'));
    expect(await openSaved(b, 'map_x', 'Alpha')).toBe(true);
    a.rename('Draft A');
    a.s.flushDraft();
    expect(await a.s.draftWrites).toBe(true);
    b.rename('Draft B');
    b.s.flushDraft();
    expect(await b.s.draftWrites).toBe(true);
    // (The draft list has one row per map id, so a fresh page's Open… can show at most one of them.)
    vi.resetModules();
    const lib = await import('../src/localMaps.ts');
    await lib.initLocalMaps();
    const texts = await Promise.all(lib.listDraftEntries().map((d) => lib.readDraftText(d.id)));
    const names = texts.map((x) => (x ? (JSON.parse(x) as MapDocument).metadata.name : null));
    expect(names).toEqual(expect.arrayContaining(['Draft A', 'Draft B']));
  });

  // MR03: two stale manual Saves both succeed (every version is kept, so nothing is lost here), but the second
  // silently replaces the first as the map: no conflict is noticed.
  it.fails("a Save over another tab's newer save is noticed (not silently replacing it)", async () => {
    const a = await tab(await starter('map_x', 'Alpha'));
    expect(await a.s.save()).toBe(true);
    vi.resetModules();
    const b = await tab(await starter('map_blank', 'Blank'));
    expect(await openSaved(b, 'map_x', 'Alpha')).toBe(true);
    await settle(5);
    a.rename('From A');
    expect(await a.s.save()).toBe(true);
    await settle(5);
    b.rename('From B');
    const saved = await b.s.save();
    await settle();
    const found = await whatAFreshPageFinds('map_x');
    expect(found.versions).toEqual(expect.arrayContaining(['From A', 'From B', 'Alpha']));
    expect(saved === false || found.saved === 'From A' || b.toasts.some((m) => /another tab|newer|copy/i.test(m))).toBe(true);
  });

  // MR03: the card list is read once per page: a save in another tab leaves this tab's Open… showing the old name.
  it.fails("Open… shows another tab's newer name for a map", async () => {
    const a = await tab(await starter('map_x', 'Alpha'));
    expect(await a.s.save()).toBe(true);
    vi.resetModules();
    const b = await tab(await starter('map_blank', 'Blank'));
    a.rename('Renamed');
    expect(await a.s.save()).toBe(true);
    b.s.openDialog();
    await settle();
    // (Open… may re-read the list as it opens; it is shown again then.)
    b.s.openDialog();
    const labels = page.get('ed-library')!.children.flatMap((li) => li.children.map((x) => x.innerHTML));
    expect(labels.some((l) => l.startsWith('Renamed'))).toBe(true);
  });
});

// ---------------------------------------------------------------- MR04

describe('MR04: recovering when the current file does not open', () => {
  async function twoSaves() {
    const t = await tab(await starter('map_x', 'Alpha'));
    expect(await t.s.save()).toBe(true);
    await settle(5);
    t.rename('Beta');
    expect(await t.s.save()).toBe(true);
    return t;
  }

  // MR04 (P1) on main: restoreVersion opened the current file first and stopped at its JSON. E01 (683f1f8786)
  // opens the version as unsaved changes instead: passes here, fails on main's code.
  it('Restore brings a version back when the current file is truncated (E01 covers it)', async () => {
    const t = await twoSaves();
    const files = idb.stores.get('files')!;
    const row = files.get('map_x') as { id: string; text: string };
    files.set('map_x', { ...row, text: row.text.slice(0, 200) });
    const older = t.lib.listVersions('map_x')[1]!;
    t.s.replaceDocument(await starter('map_o', 'Other'));
    expect(await t.s.restoreVersion(older.key, 'map_x')).toBe(true);
    expect(t.history.doc.metadata.name).toBe('Alpha');
    expect(t.s.isDirty()).toBe(true);
  });

  // MR04 on main: a truncated draft fell back to the saved copy without saying so. E01 says it.
  it('a reload whose draft is truncated says the draft could not be opened (E01 covers it)', async () => {
    const t = await twoSaves();
    t.rename('Gamma');
    t.s.flushDraft();
    expect(await t.s.draftWrites).toBe(true);
    const drafts = idb.stores.get('draftFiles')!;
    const row = drafts.get('map_x') as { id: string; text: string };
    drafts.set('map_x', { ...row, text: row.text.slice(0, 200) });
    vi.resetModules();
    const again = await tab(await starter('map_blank', 'Blank'));
    expect(await again.s.resume({ id: 'map_x', name: 'Gamma' })).toBe(true);
    expect(again.history.doc.metadata.name).toBe('Beta');
    expect(again.toasts.some((m) => /draft .* can't be opened/.test(m))).toBe(true);
  });

  // MR04 (P1): Import and drafts open an unfinished map (no spawn yet); Save accepts it; library Open refuses it
  // (loadMap without openWithErrors). E01 opens it again through its version fallback, but as "the last save can't be
  // opened", with the map marked unsaved: it should simply open, as saved.
  it.fails('an unfinished map (no spawn point) that imports and saves opens again as saved', async () => {
    const m = await starter('map_u', 'Unfinished');
    const file = new File([JSON.stringify({ ...m, entities: m.entities.filter((e) => e.kind !== 'spawn') })], 'u.cmap.json');
    const t = await tab(await starter('map_blank', 'Blank'));
    const r = await t.storage.importMapFile(file);
    if (!('map' in r)) throw new Error('import refused');
    expect(r.issues.some((i) => i.code === 'spawn.none')).toBe(true);
    t.s.replaceDocument(r.map);
    expect(await t.s.save()).toBe(true);
    t.s.replaceDocument(await starter('map_o', 'Other'));
    expect(await openSaved(t, 'map_u', 'Unfinished')).toBe(true);
    expect(t.history.doc.metadata.name).toBe('Unfinished');
    expect(t.s.isDirty()).toBe(false);
    expect(t.toasts.some((x) => /can't be opened/.test(x))).toBe(false);
  });
});

// ---------------------------------------------------------------- MR05

describe('MR05: a file in a newer format', () => {
  async function futureFile() {
    const t = await tab(await starter('map_x', 'Alpha'));
    expect(await t.s.save()).toBe(true);
    // A newer build (another tab, after an update) saves the same map in a format this build can't read.
    vi.resetModules();
    const lib = await import('../src/localMaps.ts');
    await lib.initLocalMaps();
    const doc = JSON.parse((await lib.readLocalMap('map_x'))!) as Record<string, unknown>;
    const future = JSON.stringify({ ...doc, formatVersion: MAP_FORMAT_VERSION + 1, metadata: { ...(doc.metadata as object), name: 'Future', updatedAt: new Date(Date.now() + 1000).toISOString() } });
    expect(await lib.writeLocalMap({ id: 'map_x', name: 'Future', updatedAt: new Date(Date.now() + 1000).toISOString() }, future)).toBe(true);
    return { t, future };
  }

  // Control: the newer file is refused on read, by Open and by Import, and its bytes stay.
  it('a newer-format file is refused on read and left as it is', async () => {
    const { t, future } = await futureFile();
    vi.resetModules();
    const fresh = await tab(await starter('map_blank', 'Blank'));
    const r = await fresh.storage.openFromLibrary('map_x', true);
    expect('issues' in r && r.issues[0]!.code).toBe('format.version');
    const imported = await fresh.storage.importMapFile(new File([future], 'f.cmap.json'));
    expect('map' in imported).toBe(false);
    expect(await fresh.lib.readLocalMap('map_x')).toBe(future);
    void t;
  });

  // MR05 (P1): a tab already open on the older format saves over it: the newer file is gone (as the map; the newer
  // build's own versions, if it kept one, are not this test's question).
  it.fails('an open older tab does not save over a newer-format file', async () => {
    const { t, future } = await futureFile();
    t.rename('Old tab');
    await t.s.save();
    await settle();
    vi.resetModules();
    const lib = await import('../src/localMaps.ts');
    await lib.initLocalMaps();
    expect(await lib.readLocalMap('map_x')).toBe(future);
  });
});

// ---------------------------------------------------------------- MR06

describe('MR06: the localStorage fallback', () => {
  // MR06 (P1): a save made while IndexedDB was unavailable (localStorage) is dropped by the next page's move into
  // IndexedDB when that id is already there: the move skips it, then removes it from localStorage.
  it.fails('a fallback save of a map IndexedDB also has survives the move back', async () => {
    const t = await tab(await starter('map_x', 'Alpha'));
    expect(await t.s.save()).toBe(true);
    // A page without IndexedDB (a private window's refusal, a blocked open): same localStorage.
    vi.resetModules();
    vi.stubGlobal('indexedDB', undefined);
    const fb = await tab(await starter('map_x', 'Alpha'));
    expect(fb.lib.localMapsInDatabase()).toBe(false);
    fb.rename('Later fallback');
    expect(await fb.s.save()).toBe(true);
    expect(localStorage.getItem('cs.map.map_x')).toContain('Later fallback');
    // IndexedDB again.
    vi.stubGlobal('indexedDB', idb);
    const found = await whatAFreshPageFinds('map_x');
    expect([...found.all, localStorage.getItem('cs.map.map_x') && 'still in localStorage']).toEqual(expect.arrayContaining(['Later fallback']));
  });

  // Control: a different id moves in.
  it('a fallback save of a new map moves into IndexedDB', async () => {
    vi.stubGlobal('indexedDB', undefined);
    const fb = await tab(await starter('map_f', 'Fallback only'));
    expect(await fb.s.save()).toBe(true);
    vi.stubGlobal('indexedDB', idb);
    expect((await whatAFreshPageFinds('map_f')).saved).toBe('Fallback only');
  });

  // MR06 (P1): the file fits but the list update fails: Save says it failed, yet the file was replaced.
  it.fails('a fallback Save that reports failure leaves the stored file as it was', async () => {
    const real = memoryStorage();
    let listFull = false;
    vi.stubGlobal('localStorage', {
      ...real,
      get length() {
        return real.length;
      },
      getItem: (k: string) => real.getItem(k),
      key: (i: number) => real.key(i),
      removeItem: (k: string) => real.removeItem(k),
      clear: () => real.clear(),
      setItem: (k: string, v: string) => {
        if (listFull && k === 'cs.maps.index') throw new Error('QuotaExceededError');
        real.setItem(k, v);
      },
    });
    vi.stubGlobal('indexedDB', undefined);
    const fb = await tab(await starter('map_x', 'Alpha'));
    expect(await fb.s.save()).toBe(true);
    listFull = true;
    fb.rename('Beta Beta Beta');
    expect(await fb.s.save()).toBe(false);
    listFull = false;
    vi.resetModules();
    const lib = await import('../src/localMaps.ts');
    await lib.initLocalMaps();
    expect(lib.listLocalMaps()[0]!.name).toBe('Alpha');
    expect(JSON.parse((await lib.readLocalMap('map_x'))!).metadata.name).toBe('Alpha');
  });
});
