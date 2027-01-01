import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EditHistory, MAP_FORMAT_VERSION, type MapDocument } from '@tiletrigger/shared';
import { freshBrowser, memoryIndexedDb, memoryStorage } from './memoryIndexedDb.ts';

/**
 * MR02 (GPT's QA48, 18 Dec 15:28 and 19:27 UTC): an edit accepted while Open, Import or Restore switches maps was
 * lost. The switch wrote the outgoing map's draft, then (still waiting for the draft write, or for the next map's
 * reads) took the next map in, and an edit made in that wait was in neither. Driven through MapSaving as Open… and
 * Versions… drive it, over the in-memory IndexedDB (memoryIndexedDb.ts) with a held draft write or slow reads. The
 * harness is mapRecovery.test.ts's (MR01-MR06; core-feel's file). Each test was first an `it.fails` on main d6d5677b5.
 * Outcome checks: a fresh page finds the late edit, or the map it was made on is still being edited with its Undo.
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
    // A dialog's close listeners: the browser fires them with the next frame, not at close() (lateClose, below).
    closeListeners: new Set<() => void>(),
    addEventListener: (type: string, f: () => void) => void (type === 'close' && (e.closeListeners as Set<() => void>).add(f)),
    removeEventListener: (type: string, f: () => void) => void (type === 'close' && (e.closeListeners as Set<() => void>).delete(f)),
    setAttribute() {},
    select() {},
    focus() {},
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  return e;
}

let idb: ReturnType<typeof memoryIndexedDb>;
/**
 * Write transactions on these stores only abort while set (MR01's failed separate cleanup, MR02's failed draft write):
 * a transaction that also writes other stores (a Save) goes through.
 */
let abortStores: string[] = [];
/** Write transactions on these stores wait for this while set (a slow write, another tab's transaction); `only`: those on no other store. */
let hold: { stores: string[]; only: boolean; until: Promise<void> } | null = null;
/** A write transaction is waiting on the hold (holdWrites): the code under test got as far as that write. */
let holdReached = false;
/** Read-only transactions wait this long first (ms; 0: none): a loaded runner, where getting anywhere takes longer. */
let slowReads = 0;

beforeEach(() => {
  abortStores = [];
  hold = null;
  slowReads = 0;
  page.clear();
  idb = memoryIndexedDb({
    abortIf: (names, mode) => mode === 'readwrite' && abortStores.length > 0 && names.every((n) => abortStores.includes(n)),
    gate: (names, mode) => slowReads && mode === 'readonly' ? new Promise<void>((r) => setTimeout(r, slowReads)) : (hold && mode === 'readwrite' && (hold.only ? names.every((n) => hold!.stores.includes(n)) : names.some((n) => hold!.stores.includes(n))) ? ((holdReached = true), hold.until) : undefined),
  });
  freshBrowser(idb);
  vi.stubGlobal('window', { setTimeout, clearTimeout, addEventListener: () => {} });
  vi.stubGlobal('sessionStorage', memoryStorage());
  vi.stubGlobal('document', { createElement: () => el() });
});

/** Hold write transactions on these stores (`only`: on no other) until the returned function is called. */
function holdWrites(stores: string[], only = false): () => void {
  let release!: () => void;
  hold = { stores, only, until: new Promise<void>((r) => (release = r)) };
  holdReached = false;
  return () => {
    hold = null;
    release();
  };
}

const settle = (ms = 30) => new Promise((r) => setTimeout(r, ms));
/**
 * Wait until `cond` holds, a timer tick at a time (no time limit of its own: the test's timeout is the bound). For what
 * the code under test does in its own time (a Save checked in an IndexedDB transaction, a draft write before a switch),
 * which a loaded CI runner can take longer than any fixed settle() to reach.
 */
async function until(cond: () => boolean): Promise<void> {
  while (!cond()) await new Promise((r) => setTimeout(r, 1));
}
/**
 * Wait until the editor asks its question (MapSaving.ask: the ask dialog is open). `pending`: what asks (a Save); it
 * finishing without asking fails the test there, rather than at its timeout.
 */
async function asked(pending?: Promise<unknown>): Promise<void> {
  let done = false;
  void pending?.then(
    () => (done = true),
    () => (done = true),
  );
  await until(() => done || page.get('ed-ask-dialog')?.open === true);
  expect(page.get('ed-ask-dialog')?.open, 'the editor asked before it finished').toBe(true);
}
const LIBRARY = ['meta', 'files'];
const DRAFTS = ['draftMeta', 'draftFiles'];

async function starter(id: string, name: string): Promise<MapDocument> {
  const { starterMap } = await import('../src/editor/newMapSetup.ts');
  const m = starterMap(null);
  return { ...m, metadata: { ...m.metadata, id, name } };
}

/**
 * A MapMaker tab: its own copy of the modules (call vi.resetModules() before a second one) and its own sessionStorage
 * (`session`: a reload's, the tab's as it was), editing `doc`.
 */
async function tab(doc: MapDocument, session: Storage = memoryStorage()) {
  vi.stubGlobal('sessionStorage', session);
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
    dress: { letGo() {} },
    adoptSelection() {},
    setLevel() {},
    view: { focus() {}, dropRetired() {} },
    refresh() {},
  };
  const s = new MapSaving(app as never);
  /** An edit: the map's name (what the checks below look for). */
  const rename = (name: string) => history.execute('Rename', { kind: 'setMetadata', before: { name: history.doc.metadata.name }, after: { name } });
  return { s, lib, storage, history, toasts, rename, session };
}

/** Answer the editor's question (MapSaving.ask) with the choice `value`; false when none is asked. */
function answer(value: string): boolean {
  for (const i of [1, 2, 3]) {
    const b = page.get(`ed-ask-${i}`) as (El & { onclick?: (() => void) | null; dataset: Record<string, string> }) | undefined;
    if (b && !b.hidden && b.dataset.choice === value && b.onclick) {
      b.onclick();
      return true;
    }
  }
  return false;
}

/** The `close` event of dialog `id`, as the browser fires it: with the next frame, after close() (and maybe after the next showModal). */
function lateClose(id: string): void {
  for (const f of [...(page.get(id)!.closeListeners as Set<() => void>)]) f();
}

/** A fresh page (a reload, or the next visit): every copy of map `id` it can find, by name: saved, draft, versions. */
async function whatAFreshPageFinds(id: string) {
  vi.resetModules();
  const lib = await import('../src/localMaps.ts');
  await lib.initLocalMaps();
  const name = (t: string | null) => (t ? (JSON.parse(t) as MapDocument).metadata.name : null);
  const saved = name(await lib.readLocalMap(id));
  // Every draft of the map (one per document being edited since the fix), newest first; `draft`: the newest.
  const drafts = await Promise.all(lib.listDraftEntries().filter((d) => d.id === id).map(async (d) => name(await lib.readDraftText(d.key ?? d.id))));
  const draft = drafts[0] ?? null;
  const versions = await Promise.all(lib.listVersions(id).map(async (v) => name(await lib.readVersionText(v.key))));
  return { saved, draft, drafts, versions, all: [saved, ...drafts, ...versions] };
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

/** Click a map's row in Open… (the row's button whose label starts with `label`). */
function clickOpen(label: string) {
  const row = page.get('ed-library')!.children.find((li) => li.children.some((b) => b.innerHTML.startsWith(label)));
  row!.children.find((b) => b.innerHTML.startsWith(label))!.click!();
}


/** The map being edited (Alpha, saved, then renamed Newest: unsaved), and another saved map (Other) with one version. */
async function editingWithAnother(dirty = true) {
  const t = await tab(await starter('map_x', 'Alpha'));
  expect(await t.s.save()).toBe(true);
  expect(await t.storage.saveToLibrary(await starter('map_o', 'Other'), true)).toBeTruthy();
  await settle(5);
  if (dirty) t.rename('Newest');
  t.s.openDialog();
  return t;
}

/** The late edit is kept: a fresh page finds it, or MapMaker is still on the map it was made on, with its Undo. */
async function lateEditKept(t: Awaited<ReturnType<typeof tab>>, name: string): Promise<void> {
  if (t.history.doc.metadata.id === 'map_x') {
    expect(t.history.doc.metadata.name).toBe(name);
    expect(t.history.undoLabel).toBe('Rename');
    return;
  }
  expect((await whatAFreshPageFinds('map_x')).all).toContain(name);
}

/** Wait for the switch to Other to happen (or for the test's timeout). */
const switched = (t: Awaited<ReturnType<typeof tab>>) => until(() => t.history.doc.metadata.id === 'map_o');

describe('MR02: an edit made while Open, Import or Restore switches maps is kept', () => {
  it('Open: an edit made while the draft is being written', async () => {
    const t = await editingWithAnother();
    const release = holdWrites(DRAFTS, true);
    clickOpen('Other');
    await until(() => holdReached);
    t.rename('Later');
    release();
    await switched(t);
    await settle();
    await lateEditKept(t, 'Later');
    expect((await whatAFreshPageFinds('map_o')).saved).toBe('Other');
  });

  it("Open: an edit made after the draft is stored, while the next map's card and file are read", async () => {
    const t = await editingWithAnother();
    slowReads = 60;
    clickOpen('Other');
    await settle(20);
    t.rename('Later');
    await switched(t);
    slowReads = 0;
    await settle();
    await lateEditKept(t, 'Later');
  });

  it('Open from a clean map: an edit made while the next map is read', async () => {
    const t = await editingWithAnother(false);
    slowReads = 60;
    clickOpen('Other');
    await settle(20);
    t.rename('Later');
    await switched(t);
    slowReads = 0;
    await settle();
    await lateEditKept(t, 'Later');
  });

  // topBar.ts's Import handler: the file is read, then leaveCurrent(), then replaceDocument() (no wait between them).
  it('Import: an edit made while the draft is being written', async () => {
    const t = await editingWithAnother();
    const r = await t.storage.importMapFile(new File([JSON.stringify(await starter('map_i', 'Imported'))], 'i.cmap.json'));
    if (!('map' in r)) throw new Error('import failed');
    const release = holdWrites(DRAFTS, true);
    const importing = t.s.leaveCurrent().then((ok) => ok && (t.s.replaceDocument(r.map), true));
    await until(() => holdReached);
    t.rename('Later');
    release();
    expect(await importing).toBe(true);
    expect(t.history.doc.metadata.name).toBe('Imported');
    await settle();
    await lateEditKept(t, 'Later');
  });

  it('Restore of another map: an edit made while the draft is being written', async () => {
    const t = await editingWithAnother();
    const [v] = t.lib.listVersions('map_o');
    const release = holdWrites(DRAFTS, true);
    const restoring = t.s.restoreVersion(v!.key, 'map_o');
    await until(() => holdReached);
    t.rename('Later');
    release();
    expect(await restoring).toBe(true);
    expect(t.history.doc.metadata.id).toBe('map_o');
    await settle();
    await lateEditKept(t, 'Later');
  });

  it("Restore of another map: an edit made while the next map's card is read", async () => {
    const t = await editingWithAnother();
    const [v] = t.lib.listVersions('map_o');
    slowReads = 60;
    const restoring = t.s.restoreVersion(v!.key, 'map_o');
    // (The version is read, the draft written, then the next map's card is read: the edit lands in that read.)
    await settle(90);
    t.rename('Later');
    expect(await restoring).toBe(true);
    slowReads = 0;
    await settle();
    await lateEditKept(t, 'Later');
  });

  // QA48 19:27: Escape twice closed both dialogs while the restore waited, and it still replaced the document.
  it('Restore dismissed with Escape before it finishes leaves the map being edited as it is', async () => {
    const t = await editingWithAnother();
    t.s.versionsDialog('map_o', 'Other');
    const release = holdWrites(DRAFTS, true);
    const row = page.get('ed-versions')!.children[0]!;
    row.children.find((b) => b.textContent === 'Restore')!.click!();
    await until(() => holdReached);
    (page.get('ed-versions-dialog')!.close as () => void)();
    (page.get('ed-open-dialog')!.close as () => void)();
    release();
    await settle(60);
    expect(t.history.doc.metadata.id).toBe('map_x');
    expect(t.history.doc.metadata.name).toBe('Newest');
    expect(t.history.undoLabel).toBe('Rename');
  });

  it('Open: the late edit could not be stored, and Stay keeps it with its Undo', async () => {
    const t = await editingWithAnother();
    const release = holdWrites(DRAFTS, true);
    clickOpen('Other');
    await until(() => holdReached);
    t.rename('Later');
    abortStores = DRAFTS;
    release();
    await until(() => page.get('ed-ask-dialog')?.open === true || t.history.doc.metadata.id === 'map_o');
    expect(page.get('ed-ask-dialog')?.open, 'MapMaker asked before it switched').toBe(true);
    abortStores = [];
    expect(answer('stay')).toBe(true);
    await settle();
    expect(t.history.doc.metadata.id).toBe('map_x');
    expect(t.history.doc.metadata.name).toBe('Later');
    expect(t.history.undoLabel).toBe('Rename');
    expect(t.s.isDirty()).toBe(true);
  });

  it('Open with no edit in the wait: the switch is as before (one draft, the next map clean)', async () => {
    const t = await editingWithAnother();
    clickOpen('Other');
    await switched(t);
    await settle();
    expect(t.s.isDirty()).toBe(false);
    expect((await whatAFreshPageFinds('map_x')).drafts).toEqual(['Newest']);
  });
});

// MR04 (QA48, MASTER.md "MR04 · B"): only the current file was missing (its card and versions kept), both older
// copies opened, and Open said neither would.
describe('MR04: Open when only the saved file is missing', () => {
  async function twoSavesFileGone() {
    const t = await tab(await starter('map_x', 'Alpha'));
    expect(await t.s.save()).toBe(true);
    await settle(5);
    t.rename('Beta');
    expect(await t.s.save()).toBe(true);
    idb.stores.get('files')!.delete('map_x');
    t.s.replaceDocument(await starter('map_o', 'Other'));
    return t;
  }

  it('opens its newest kept version, as unsaved changes, and does not say none opens', async () => {
    const t = await twoSavesFileGone();
    expect(await t.s.openSaved('map_x', 'Beta')).toBe(true);
    expect(t.history.doc.metadata.id).toBe('map_x');
    expect(t.history.doc.metadata.name).toBe('Beta');
    expect(t.s.isDirty()).toBe(true);
    expect(t.toasts.some((m) => /none of its kept versions/.test(m))).toBe(false);
    // Opening writes nothing: the file is still missing, the card and both versions still there.
    expect(idb.stores.get('files')!.has('map_x')).toBe(false);
    expect(t.lib.listVersions('map_x')).toHaveLength(2);
  });

  it('either version restores as unsaved changes without writing the missing file', async () => {
    const t = await twoSavesFileGone();
    for (const [i, name] of [[0, 'Beta'], [1, 'Alpha']] as const) {
      t.s.replaceDocument(await starter('map_o', 'Other'));
      const v = t.lib.listVersions('map_x')[i]!;
      expect(await t.s.restoreVersion(v.key, 'map_x')).toBe(true);
      expect(t.history.doc.metadata.name).toBe(name);
      expect(t.s.isDirty()).toBe(true);
    }
    expect(idb.stores.get('files')!.has('map_x')).toBe(false);
  });

  it('when no kept version opens either, it says so, with how many it tried', async () => {
    const t = await twoSavesFileGone();
    for (const v of t.lib.listVersions('map_x')) idb.stores.get('versionFiles')?.delete(v.key);
    expect(await t.s.openSaved('map_x', 'Beta')).toBe(false);
    expect(t.history.doc.metadata.id).toBe('map_o');
    expect(t.toasts.at(-1)).toMatch(/none of its 2 kept versions opens/);
  });
});

// The lead's adversarial pass (2026-12-19) and GPT's retest list for MR02: the switch under pressure.
describe('MR02: switching under pressure', () => {
  it('edits that never stop arriving: the switch is called off, the map stays with its Undo and newest draft', async () => {
    const { LEAVE_ROUNDS } = await import('../src/editor/mapSaving.ts');
    const t = await editingWithAnother();
    let n = 0;
    // An edit lands during every draft write: right after each one starts.
    const flush = t.s.flushDraft.bind(t.s);
    t.s.flushDraft = () => {
      flush();
      t.rename(`Edit ${++n}`);
    };
    const ok = await t.s.leaveCurrent();
    t.s.flushDraft = flush;
    expect(ok).toBe(false);
    expect(n).toBeGreaterThan(LEAVE_ROUNDS);
    expect(t.history.doc.metadata.id).toBe('map_x');
    expect(t.history.undoLabel).toBe('Rename');
    expect(t.toasts.at(-1)).toMatch(/still changing/);
    // The newest draft holds one of the late edits (the last write's).
    expect((await whatAFreshPageFinds('map_x')).draft).toMatch(/^Edit \d+$/);
  });

  it('two Opens in a row: the second map is open, the first map kept clean, the map left has its last edit', async () => {
    const t = await editingWithAnother();
    expect(await t.storage.saveToLibrary(await starter('map_t', 'Third'), true)).toBeTruthy();
    t.s.openDialog();
    const release = holdWrites(DRAFTS, true);
    clickOpen('Other');
    clickOpen('Third');
    await until(() => holdReached);
    t.rename('Later');
    release();
    await until(() => t.history.doc.metadata.id === 'map_t');
    await settle(60);
    expect(t.history.doc.metadata.id).toBe('map_t');
    expect(t.s.isDirty()).toBe(false);
    await lateEditKept(t, 'Later');
    const other = await whatAFreshPageFinds('map_o');
    expect(other.saved).toBe('Other');
    expect(other.drafts).toEqual([]);
  });

  it('Undo during the wait: the draft is the map as undone', async () => {
    const t = await editingWithAnother();
    const release = holdWrites(DRAFTS, true);
    clickOpen('Other');
    await until(() => holdReached);
    t.rename('Later');
    t.history.undo();
    release();
    await switched(t);
    await settle();
    expect((await whatAFreshPageFinds('map_x')).draft).toBe('Newest');
  });

  it('Open with storage full: asked; Stay keeps the map, Discard switches', async () => {
    const t = await editingWithAnother();
    abortStores = DRAFTS;
    clickOpen('Other');
    await until(() => page.get('ed-ask-dialog')?.open === true);
    expect(answer('stay')).toBe(true);
    await settle();
    expect(t.history.doc.metadata.name).toBe('Newest');
    expect(t.history.undoLabel).toBe('Rename');
    t.s.openDialog();
    clickOpen('Other');
    await until(() => page.get('ed-ask-dialog')?.open === true);
    expect(answer('discard')).toBe(true);
    await switched(t);
    abortStores = [];
  });

  it('fresh page after a switch with a late edit: the map left (saved copy, versions, draft) and the one opened both read', async () => {
    const t = await editingWithAnother();
    const release = holdWrites(DRAFTS, true);
    clickOpen('Other');
    await until(() => holdReached);
    t.rename('Later');
    release();
    await switched(t);
    await settle();
    const left = await whatAFreshPageFinds('map_x');
    expect(left.saved).toBe('Alpha');
    expect(left.versions).toEqual(['Alpha']);
    expect(left.draft).toBe('Later');
    const opened = await whatAFreshPageFinds('map_o');
    expect(opened.saved).toBe('Other');
    // The draft of the map left opens again from Open… on the fresh page, with the edit.
    vi.resetModules();
    const again = await tab(await starter('map_blank', 'Blank'), t.session);
    expect(await again.s.resume({ id: 'map_x', name: 'Later' })).toBe(true);
    expect(again.history.doc.metadata.name).toBe('Later');
    expect(again.s.isDirty()).toBe(true);
  });
});
