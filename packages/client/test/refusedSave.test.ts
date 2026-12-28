import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EditHistory, type MapDocument } from '@tiletrigger/shared';
import { freshBrowser, memoryIndexedDb, memoryStorage } from './memoryIndexedDb.ts';

/**
 * MR02-E (docs/core-feel/2026-12-20-mr02-switches.md; GPT MASTER, "Lane B save priority"): what MapMaker says when the
 * browser's storage refuses a Save. A draft is named only once its write has completed (the drafts list shows a draft
 * before that), Export is advised whenever anything failed, and after a refused Save as a copy it says the copy is what
 * is being edited. Words only: the stores hold what they held before (checked in each case). The harness is
 * mapSwap.test.ts's, over the in-memory IndexedDB.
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
/** While set, every write transaction on the library's own stores (a Save) aborts. */
let refuseLibrary = false;
/** Write transactions on these stores wait for this while set (a slow write, another tab's transaction); `only`: those on no other store. */
let hold: { stores: string[]; only: boolean; until: Promise<void> } | null = null;
/** A write transaction is waiting on the hold (holdWrites): the code under test got as far as that write. */
let holdReached = false;
/** Read-only transactions wait this long first (ms; 0: none): a loaded runner, where getting anywhere takes longer. */
let slowReads = 0;

beforeEach(() => {
  abortStores = [];
  refuseLibrary = false;
  hold = null;
  slowReads = 0;
  page.clear();
  idb = memoryIndexedDb({
    abortIf: (names, mode) => mode === 'readwrite' && ((refuseLibrary && names.includes('files')) || (abortStores.length > 0 && names.every((n) => abortStores.includes(n)))),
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

const REFUSED = "Not saved: this browser's storage refused it. Export the map to keep a copy";
const DRAFTED = "Not saved: this browser's storage refused it. Your changes are in Open… as a draft. To keep them as a file, export the map";
const NOTHING_KEPT = "Not saved, and no draft either: this browser's storage refused both. Your changes are only on this screen. Export the map before you close it";
const COPY = 'You\'re now editing the copy, "Newest copy". ';

/** Every stored row but the times it was written at. */
const stored = () => JSON.stringify([...idb.stores].map(([n, rows]) => [n, [...rows]])).replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, 'T');

/** Alpha, saved, then renamed Newest (unsaved, its draft not written yet). */
async function editing() {
  const t = await tab(await starter('map_x', 'Alpha'));
  expect(await t.s.save()).toBe(true);
  await t.s.draftWrites;
  t.toasts.length = 0;
  t.rename('Newest');
  return t;
}

/** Save with the library's writes refused (a draft's own write goes through, unless `drafts`). */
function refuse(drafts = false): void {
  abortStores = drafts ? DRAFTS : [];
  refuseLibrary = true;
}

describe('a Save the browser refuses', () => {
  it('the draft written before it: said at once, and the draft is there after a reload', async () => {
    const t = await editing();
    t.s.flushDraft();
    await t.s.draftWrites;
    const before = stored();
    refuse();
    expect(await t.s.save()).toBe(false);
    expect(t.toasts).toEqual([DRAFTED]);
    expect(stored()).toBe(before);
    expect(await draftsAfterReload()).toEqual(['Newest']);
  });

  it('the draft not written yet: named only once its write has completed, not when it is listed', async () => {
    const t = await editing();
    refuse();
    expect(await t.s.save()).toBe(false);
    expect(t.toasts).toEqual([REFUSED]);
    const release = holdWrites(DRAFTS, true);
    t.s.flushDraft();
    await until(() => holdReached);
    expect(t.lib.listDraftEntries().map((d) => d.name)).toEqual(['Newest']);
    await settle();
    expect(t.toasts).toEqual([REFUSED]);
    release();
    await t.s.draftWrites;
    expect(t.toasts).toEqual([REFUSED, DRAFTED]);
    expect(await draftsAfterReload()).toEqual(['Newest']);
  });

  it('only an older edit has a draft: that draft is not named', async () => {
    const t = await editing();
    t.s.flushDraft();
    await t.s.draftWrites;
    t.rename('Later still');
    refuse();
    expect(await t.s.save()).toBe(false);
    expect(t.toasts).toEqual([REFUSED]);
  });

  it('the draft was deleted since: not named', async () => {
    const t = await editing();
    t.s.flushDraft();
    await t.s.draftWrites;
    await t.lib.deleteDraft(t.s.ownDraftKey());
    refuse();
    expect(await t.s.save()).toBe(false);
    expect(t.toasts).toEqual([REFUSED]);
  });

  it('nothing unsaved: no draft is promised', async () => {
    const t = await tab(await starter('map_x', 'Alpha'));
    t.rename('Newest');
    t.s.flushDraft();
    await t.s.draftWrites;
    expect(await t.s.save()).toBe(true);
    await t.s.draftWrites;
    t.toasts.length = 0;
    refuse();
    expect(await t.s.save()).toBe(false);
    expect(t.toasts).toEqual([REFUSED]);
    expect(await draftsAfterReload()).toEqual([]);
  });

  it('a new map never saved nor edited: no draft was ever written, and none is promised', async () => {
    const t = await tab(await starter('map_n', 'New'));
    refuse();
    expect(await t.s.save()).toBe(false);
    await t.s.draftWrites;
    await settle();
    expect(t.toasts).toEqual([REFUSED]);
    expect(await draftsAfterReload()).toEqual([]);
  });

  for (const first of ['draft', 'save'] as const)
    it(`the draft refused too (the ${first} first): says nothing is kept, and to export`, async () => {
      const t = await editing();
      const before = stored();
      refuse(true);
      if (first === 'draft') {
        t.s.flushDraft();
        await t.s.draftWrites;
      }
      expect(await t.s.save()).toBe(false);
      if (first === 'save') {
        expect(t.toasts).toEqual([REFUSED]);
        t.s.flushDraft();
        await t.s.draftWrites;
      }
      expect(t.toasts.at(-1)).toBe(NOTHING_KEPT);
      expect(stored()).toBe(before);
      expect(await draftsAfterReload()).toEqual([]);
    });

  it('the save works on a second try: no late message about the refused one', async () => {
    const t = await editing();
    refuse();
    expect(await t.s.save()).toBe(false);
    const release = holdWrites(DRAFTS, true);
    t.s.flushDraft();
    await until(() => holdReached);
    refuseLibrary = false;
    const again = t.s.save();
    release();
    expect(await again).toBe(true);
    await t.s.draftWrites;
    await settle();
    expect(t.toasts).toEqual([REFUSED, 'Saved "Newest"']);
    expect(await draftsAfterReload()).toEqual([]);
  });

  it('as a copy: says the copy is what is being edited; both drafts and the save are there', async () => {
    const t = await editing();
    t.s.flushDraft();
    await t.s.draftWrites;
    refuse();
    expect(await t.s.saveCopy()).toBe(false);
    expect(t.toasts).toEqual([COPY + REFUSED]);
    expect(t.history.doc.metadata.name).toBe('Newest copy');
    t.s.flushDraft();
    await t.s.draftWrites;
    expect(t.toasts).toEqual([COPY + REFUSED, COPY + DRAFTED]);
    expect((await draftsAfterReload()).sort()).toEqual(['Newest', 'Newest copy']);
  });

  it('as a copy, the draft refused too', async () => {
    const t = await editing();
    refuse(true);
    expect(await t.s.saveCopy()).toBe(false);
    t.s.flushDraft();
    await t.s.draftWrites;
    expect(t.toasts.at(-1)).toBe(COPY + NOTHING_KEPT);
  });

  it('the second message stays its own full time on screen, from when it comes', async () => {
    const { EditorApp } = await import('../src/editor/editorApp.ts');
    const { toastMs } = await import('../src/editor/toastTime.ts');
    const on = new Set<string>();
    page.set('ed-toast', Object.assign(el(), { classList: { add: (c: string) => on.add(c), remove: (c: string) => on.delete(c), toggle() {}, contains: () => false } }));
    vi.useFakeTimers();
    try {
      vi.stubGlobal('window', { setTimeout, clearTimeout });
      const app = {};
      EditorApp.prototype.toast.call(app as never, REFUSED, true);
      vi.advanceTimersByTime(toastMs(REFUSED, true) - 10);
      EditorApp.prototype.toast.call(app as never, DRAFTED, true);
      vi.advanceTimersByTime(toastMs(DRAFTED, true) - 1);
      expect([page.get('ed-toast')!.textContent, on.has('on')]).toEqual([DRAFTED, true]);
      vi.advanceTimersByTime(1);
      expect(on.has('on')).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('another map came in meanwhile: names the map that was not saved, and its draft once that is written', async () => {
    const t = await editing();
    refuse();
    const save = t.s.save();
    const release = holdWrites(DRAFTS, true);
    const next = await starter('map_o', 'Other');
    const switched = t.s.switchTo(() => t.s.replaceDocument(next));
    expect(await save).toBe(false);
    expect(t.toasts).toEqual(['"Newest" was not saved: this browser\'s storage refused it. Check Open… for a draft of it']);
    release();
    expect(await switched).toBe(true);
    expect(t.toasts).toContain('"Newest" was not saved: this browser\'s storage refused it. Its changes are kept as a draft in Open…');
    expect(await draftsAfterReload()).toEqual(['Newest']);
  });
});

/** The drafts a fresh page finds, by the name in their file. */
async function draftsAfterReload(): Promise<string[]> {
  vi.resetModules();
  const lib = await import('../src/localMaps.ts');
  await lib.initLocalMaps();
  return Promise.all(lib.listDraftEntries().map(async (d) => (JSON.parse((await lib.readDraftText(d.key))!) as MapDocument).metadata.name));
}
