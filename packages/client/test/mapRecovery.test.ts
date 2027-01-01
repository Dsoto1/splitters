import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EditHistory, MAP_FORMAT_VERSION, type MapDocument } from '@tiletrigger/shared';
import { freshBrowser, memoryIndexedDb, memoryStorage } from './memoryIndexedDb.ts';

/**
 * MapMaker keeping and recovering work: GPT's audit "MapMaker · Keeping and recovering work" (MR01-MR06,
 * docs/audits/gpt/MAP-RECOVERY.md on wip/gpt-engine-audit), reproduced on the real MapSaving, storage.ts and
 * localMaps.ts over the in-memory IndexedDB (memoryIndexedDb.ts), which can hold a transaction open (`gate`) or abort
 * one (`abortIf`), ordered as a browser orders them.
 *
 * Each test was first an `it.fails` (the loss as it happened on main 3a2b25e944) and became `it` with its fix
 * (docs/MAPMAKER_SAVE_RECOVERY.md). The assertions are about outcomes (what a fresh page finds, what the editor
 * shows). Where the fix made the maker choose (a Save refused and asked, a switch that waits for the draft), the test
 * answers the question the way that keeps least, or leaves it unanswered. A two-tab case is two copies of the
 * modules (vi.resetModules) on one database and one localStorage, each with its own sessionStorage, as two tabs of one
 * site are; a reload keeps its tab's sessionStorage.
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
/** Read-only transactions on these stores fail (a read error: verify B, 20 Dec, cases u and v). */
let failReads: string[] = [];
/** Write transactions on these stores wait for this while set (a slow write, another tab's transaction); `only`: those on no other store. */
let hold: { stores: string[]; only: boolean; until: Promise<void> } | null = null;
/** A write transaction is waiting on the hold (holdWrites): the code under test got as far as that write. */
let holdReached = false;
/** Read-only transactions wait this long first (ms; 0: none): a loaded runner, where getting anywhere takes longer. */
let slowReads = 0;
/**
 * The first read-only transaction on this store, as it is made, runs `run` first (once): another tab's work started at
 * that moment, between that page's earlier reads and its later ones (nothing held: holding a transaction holds every
 * later one sharing a store with it, as a browser does).
 */
let onRead: { store: string; run: () => void } | null = null;

beforeEach(() => {
  abortStores = [];
  failReads = [];
  hold = null;
  slowReads = 0;
  onRead = null;
  page.clear();
  idb = memoryIndexedDb({
    abortIf: (names, mode) => (mode === 'readwrite' && abortStores.length > 0 && names.every((n) => abortStores.includes(n))) || (mode === 'readonly' && failReads.some((n) => names.includes(n))),
    gate: (names, mode) => (readStarts(names, mode), slowReads) && mode === 'readonly' ? new Promise<void>((r) => setTimeout(r, slowReads)) : (hold && mode === 'readwrite' && (hold.only ? names.every((n) => hold!.stores.includes(n)) : names.some((n) => hold!.stores.includes(n))) ? ((holdReached = true), hold.until) : undefined),
  });
  freshBrowser(idb);
  vi.stubGlobal('window', { setTimeout, clearTimeout, addEventListener: () => {} });
  vi.stubGlobal('sessionStorage', memoryStorage());
  vi.stubGlobal('document', { createElement: () => el() });
});

/** A read-only transaction on onRead's store is being made: run its work (once). */
function readStarts(names: string[], mode: string): void {
  const r = onRead;
  if (!r || mode !== 'readonly' || !names.includes(r.store)) return;
  onRead = null;
  r.run();
}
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
const LET_GO = '(what was kept for an undo let go)';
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
  /** What the view did, in order: the maps it drew, by name, and LET_GO when it let go of what it keeps for an undo. */
  const drawn: string[] = [];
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
    view: { focus() {}, dropRetired: () => void drawn.push(LET_GO) },
    refresh: () => void drawn.push(history.doc.metadata.name),
  };
  const s = new MapSaving(app as never);
  /** An edit: the map's name (what the checks below look for). */
  const rename = (name: string) => history.execute('Rename', { kind: 'setMetadata', before: { name: history.doc.metadata.name }, after: { name } });
  return { s, lib, storage, history, toasts, drawn, rename, session };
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
function clickOpen(label: string) {
  const row = page.get('ed-library')!.children.find((li) => li.children.some((b) => b.innerHTML.startsWith(label)));
  row!.children.find((b) => b.innerHTML.startsWith(label))!.click!();
}

// ---------------------------------------------------------------- MR01

describe('MR01: a slow Save and a later draft', () => {
  // MR01 (P0): Save's completion clears the draft by map id, after a later draft was written (mapSaving.ts save()).
  it('a Save that finishes after a later draft was written leaves that later work recoverable (draft written first)', async () => {
    const t = await tab(await starter('map_x', 'Alpha'));
    expect(await t.s.save()).toBe(true);
    await settle(5);
    t.rename('Earlier');
    const release = holdWrites(LIBRARY);
    const saving = t.s.save();
    t.rename('Later');
    t.s.flushDraft();
    // (On main the draft write finished here, before the held Save. Since the fix the Save's one write also covers
    // the drafts, so the browser runs the draft write after it: it is awaited once the Save is let go.)
    await settle();
    release();
    expect(await saving).toBe(true);
    expect(await t.s.draftWrites).toBe(true);
    await settle();
    expect(t.s.isDirty()).toBe(true);
    expect((await whatAFreshPageFinds('map_x')).all).toContain('Later');
  });

  // Verify B (2026-12-20, case o): the autosave timer fired while a slow Save waited; its draft (the very edit saved) was
  // written after the Save's cleanup, so a reload said "a newer save is in your maps" about the player's own save.
  it('a slow Save the autosave fires into leaves no draft equal to the save', async () => {
    const t = await tab(await starter('map_x', 'Alpha'));
    expect(await t.s.save()).toBe(true);
    await settle(5);
    t.rename('Mine');
    t.s.scheduleAutosave();
    const release = holdWrites(LIBRARY);
    const saving = t.s.save();
    await settle(600);
    release();
    expect(await saving).toBe(true);
    expect(await t.s.draftWrites).toBe(true);
    await settle();
    expect(t.s.isDirty()).toBe(false);
    const found = await whatAFreshPageFinds('map_x');
    expect([found.saved, found.drafts]).toEqual(['Mine', []]);
  });

  // DRAFT-AFTER-SAVE (22 Dec 2026): case o with the draft of an earlier edit stored. The Save cleared that draft and took
  // its key off the page's list, where the autosave's newer entry stood by then; the clean-up after it went by the list,
  // so the draft of the very edit saved stayed: a reload spoke of unsaved changes and "a newer save" again.
  it('a slow Save the autosave fires into leaves no draft equal to the save, with an earlier draft stored too', async () => {
    const t = await tab(await starter('map_x', 'Alpha'));
    expect(await t.s.save()).toBe(true);
    await settle(5);
    t.rename('Earlier');
    t.s.flushDraft();
    expect(await t.s.draftWrites).toBe(true);
    t.rename('Mine');
    t.s.scheduleAutosave();
    const release = holdWrites(LIBRARY);
    const saving = t.s.save();
    await until(() => t.lib.listDraftEntries().some((d) => d.name === 'Mine'));
    release();
    expect(await saving).toBe(true);
    expect(await t.s.draftWrites).toBe(true);
    await settle();
    expect(t.s.isDirty()).toBe(false);
    expect(t.lib.listDraftEntries()).toEqual([]);
    const found = await whatAFreshPageFinds('map_x');
    expect([found.saved, found.drafts]).toEqual(['Mine', []]);
    // The reload: nothing is unsaved, and the next Save asks nothing.
    const again = await tab(await starter('map_blank', 'Blank'), t.session);
    expect(await again.s.resume({ id: 'map_x', name: 'Mine' })).toBe(true);
    expect([again.s.isDirty(), again.toasts]).toEqual([false, ['Back to "Mine" after the reload']]);
    again.rename('Next');
    expect(await again.s.save()).toBe(true);
  });

  // The same fault, the other half: the later edit's draft was in storage, and not on the tab's list. Open… didn't show
  // it, and throwing it away on purpose left it there.
  it("a later edit's draft, written while a Save is under way, stays on the tab's list, and can be thrown away", async () => {
    const t = await tab(await starter('map_x', 'Alpha'));
    expect(await t.s.save()).toBe(true);
    await settle(5);
    t.rename('Earlier');
    t.s.flushDraft();
    expect(await t.s.draftWrites).toBe(true);
    t.rename('Saved');
    const release = holdWrites(LIBRARY);
    const saving = t.s.save();
    t.rename('Later');
    t.s.flushDraft();
    await until(() => t.lib.listDraftEntries().some((d) => d.name === 'Later'));
    release();
    expect(await saving).toBe(true);
    expect(await t.s.draftWrites).toBe(true);
    await settle();
    expect(t.s.isDirty()).toBe(true);
    expect(t.lib.listDraftEntries().map((d) => d.name)).toEqual(['Later']);
    await t.storage.clearDraft(t.s.ownDraftKey());
    const found = await whatAFreshPageFinds('map_x');
    expect([found.saved, found.drafts]).toEqual(['Saved', []]);
  });

  // DRAFT-BASE (22 Dec 2026, a replay in real pages): that later draft named the save before the one under way as its
  // start, so a reload spoke of "a newer save", this very tab's, and Save asked about one "somewhere else".
  for (const [how, during] of [
    ['its draft written while the Save is under way', true],
    ['its draft written after it', false],
  ] as const) {
    it(`an edit made right after Ctrl+S, ${how}: after a reload no other save is spoken of, and Save asks nothing`, async () => {
      const t = await tab(await starter('map_x', 'Alpha'));
      expect(await t.s.save()).toBe(true);
      await settle(5);
      t.rename('Saved');
      const release = holdWrites(LIBRARY);
      const saving = t.s.save();
      t.rename('Later');
      if (during) {
        t.s.flushDraft();
        await until(() => t.lib.listDraftEntries().some((d) => d.name === 'Later'));
      } else t.s.scheduleAutosave();
      release();
      expect(await saving).toBe(true);
      // (The autosave's 0.4 s, where it is still to come.)
      await until(() => t.s.autosaveTimer === undefined);
      expect(await t.s.draftWrites).toBe(true);
      expect(t.s.isDirty()).toBe(true);
      vi.resetModules();
      page.clear();
      const again = await tab(await starter('map_blank', 'Blank'), t.session);
      expect(await again.s.resume({ id: 'map_x', name: 'Saved' })).toBe(true);
      expect([again.history.doc.metadata.name, again.s.isDirty(), again.toasts]).toEqual(['Later', true, ['Back to "Later" after the reload: your unsaved changes are here']]);
      expect(await again.s.save()).toBe(true);
      await settle();
      const found = await whatAFreshPageFinds('map_x');
      expect([found.saved, found.drafts]).toEqual(['Later', []]);
    });
  }

  // The list is read again when another tab saves (and as Open… opens): a draft listed at that very moment, its write
  // not done, dropped off it, and the clean-up after a Save found nothing to clear.
  it('a draft that dropped off the list as it was read again is cleared by the Save that covers it', async () => {
    const t = await tab(await starter('map_x', 'Alpha'));
    expect(await t.s.save()).toBe(true);
    await settle(5);
    t.rename('Mine');
    let saving!: Promise<boolean>;
    onRead = { store: 'draftMeta', run: () => ((saving = t.s.save()), t.s.flushDraft()) };
    await t.lib.refreshLocalMaps();
    expect(await saving).toBe(true);
    expect(await t.s.draftWrites).toBe(true);
    await settle();
    const found = await whatAFreshPageFinds('map_x');
    expect([found.saved, found.drafts]).toEqual(['Mine', []]);
  });

  /** A saved map as a Save before 22 Dec left it: a draft of the very edit saved (or of `name`; `as`: written that way), based on the save before. */
  async function withDraftLeft(name = 'Mine', also: object = {}, as: (doc: MapDocument) => unknown = (doc) => doc) {
    const t = await tab(await starter('map_x', 'Alpha'));
    expect(await t.s.save()).toBe(true);
    const before = t.s.base;
    await settle(5);
    t.rename('Mine');
    expect(await t.s.save()).toBe(true);
    await t.s.draftWrites;
    const doc = { ...t.history.doc, metadata: { ...t.history.doc.metadata, name }, ...also };
    expect(await t.lib.writeDraftText('map_x', name, JSON.stringify(as(doc)), { session: t.s.session, base: before, doc: t.s.docTag, editRev: t.history.revision })).toBe(true);
    vi.resetModules();
    page.clear();
    return tab(await starter('map_blank', 'Blank'), t.session);
  }

  it('a draft left from before that is the very save: a reload opens the save, nothing is unsaved, and the draft goes', async () => {
    const again = await withDraftLeft();
    expect(await again.s.resume({ id: 'map_x', name: 'Mine' })).toBe(true);
    expect([again.history.doc.metadata.name, again.s.isDirty(), again.toasts]).toEqual(['Mine', false, ['Back to "Mine" after the reload']]);
    again.rename('Next');
    expect(await again.s.save()).toBe(true);
    await settle();
    const found = await whatAFreshPageFinds('map_x');
    expect([found.saved, found.drafts]).toEqual(['Next', []]);
  });

  it('the order its fields stand in says nothing: the very save written back to front is still nothing unsaved', async () => {
    const backwards = (v: unknown): unknown =>
      Array.isArray(v) ? v.map(backwards) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).reverse().map(([k, x]) => [k, backwards(x)])) : v;
    const again = await withDraftLeft('Mine', {}, backwards);
    expect(await again.s.resume({ id: 'map_x', name: 'Mine' })).toBe(true);
    expect([again.s.isDirty(), again.toasts]).toEqual([false, ['Back to "Mine" after the reload']]);
    await settle();
    expect(again.lib.listDraftEntries()).toEqual([]);
  });

  it('control: a list in another order is another map, so that draft stays unsaved', async () => {
    const again = await withDraftLeft('Mine', {}, (doc) => {
      const [room] = doc.setPieceDefs!;
      expect(room!.parts.length).toBeGreaterThan(1);
      return { ...doc, setPieceDefs: [{ ...room!, parts: [...room!.parts].reverse() }] };
    });
    expect(await again.s.resume({ id: 'map_x', name: 'Mine' })).toBe(true);
    expect(again.s.isDirty()).toBe(true);
    await settle();
    expect(again.lib.listDraftEntries()).toHaveLength(1);
  });

  it('control: a draft that differs from the newer save is still said and kept after a reload', async () => {
    const again = await withDraftLeft('Not saved');
    expect(await again.s.resume({ id: 'map_x', name: 'Mine' })).toBe(true);
    expect([again.history.doc.metadata.name, again.s.isDirty()]).toEqual(['Not saved', true]);
    expect(again.toasts).toHaveLength(1);
    expect(again.toasts[0]).toContain('your unsaved changes are here, and a newer save');
    expect((await whatAFreshPageFinds('map_x')).all).toContain('Not saved');
  });

  it('control: a draft with a section the save lacks, one this build does not know, is kept as it is', async () => {
    const again = await withDraftLeft('Mine', { fromANewerBuild: { kept: true } });
    expect(await again.s.resume({ id: 'map_x', name: 'Mine' })).toBe(true);
    expect(again.s.isDirty()).toBe(true);
    await settle();
    const [left] = again.lib.listDraftEntries();
    expect(await again.lib.readDraftText(left!.key)).toContain('fromANewerBuild');
  });

  it('Open…: a draft that is the very save opens the save, says so, and goes', async () => {
    const same = await withDraftLeft();
    same.s.openDialog();
    clickOpen('Unsaved draft (Mine');
    await until(() => same.history.doc.metadata.name === 'Mine');
    expect(same.s.isDirty()).toBe(false);
    expect(same.toasts.at(-1)).toBe('Opened "Mine": your save already holds what this draft held');
    await settle();
    expect(same.lib.listDraftEntries()).toEqual([]);
  });

  it("Open…: the draft another tab writes on while it is compared with the save stays, with that tab's newer edit", async () => {
    const same = await withDraftLeft();
    const [left] = same.lib.listDraftEntries();
    const newer = { ...(JSON.parse((await same.lib.readDraftText(left!.key))!) as MapDocument) };
    newer.metadata = { ...newer.metadata, name: 'Newer' };
    same.s.openDialog();
    await settle(); // (the dialog's own reads, for its small pictures, are through)
    // (The other tab has the row's key; what it writes lands between the comparison's read and the clean-up.)
    const file = JSON.stringify(newer);
    onRead = { store: 'files', run: () => void same.lib.writeDraftText('map_x', 'Newer', file, { session: left!.session!, base: left!.base!, doc: left!.doc!, editRev: left!.editRev! + 1 }) };
    clickOpen('Unsaved draft (Mine');
    await until(() => same.history.doc.metadata.name === 'Mine');
    expect([same.s.isDirty(), onRead]).toEqual([false, null]);
    await settle();
    const found = await whatAFreshPageFinds('map_x');
    expect([found.saved, found.drafts]).toEqual(['Mine', ['Newer']]);
  });

  /**
   * Another tab saves map_x as "Theirs" while this page opens the map: started as this page's `nth` read of the library
   * from now is made, stored right after it, before the page's next one. Resolves to whether it was saved.
   */
  async function savedByAnotherTab(nth: number): Promise<() => Promise<unknown> | undefined> {
    vi.resetModules();
    const other = await import('../src/localMaps.ts');
    const card = (await other.readLocalMapEntry('map_x'))!;
    const doc = JSON.parse((await other.readLocalMap('map_x'))!) as MapDocument;
    const updatedAt = new Date(Date.parse(card.updatedAt) + 1000).toISOString();
    const text = JSON.stringify({ ...doc, metadata: { ...doc.metadata, name: 'Theirs', updatedAt } });
    let saving: Promise<unknown> | undefined;
    const hook = (n: number) => void (onRead = { store: 'files', run: () => (n > 1 ? hook(n - 1) : void (saving = other.saveLocalMapChecked({ id: 'map_x', name: 'Theirs', updatedAt }, text, { base: { updatedAt: card.updatedAt, bytes: card.bytes }, maxFormat: MAP_FORMAT_VERSION }))) });
    hook(nth);
    return () => saving;
  }

  // GPT's case (23 Dec 2026): the draft is held against the save, then the save is read again to open it. Another tab's
  // Save in between: what opened was that tab's map, and the draft was cleared as if the save held it.
  it.each([
    ['its card is read', 2],
    ['its file is read', 3],
  ])('a reload while another tab saves, just before %s to open: the draft opens, still unsaved, and stays', async (_when, nth) => {
    const again = await withDraftLeft();
    const theirs = await savedByAnotherTab(nth);
    expect(await again.s.resume({ id: 'map_x', name: 'Mine' })).toBe(true);
    expect(await theirs(), 'the other tab saved meanwhile').toEqual({ ok: true });
    expect([again.history.doc.metadata.name, again.s.isDirty()]).toEqual(['Mine', true]);
    expect(again.toasts).toHaveLength(1);
    expect(again.toasts[0]).toContain('your unsaved changes are here, and a newer save');
    await settle();
    const found = await whatAFreshPageFinds('map_x');
    expect([found.saved, found.drafts]).toEqual(['Theirs', ['Mine']]);
  });

  it.each([
    ['its card is read', 1],
    ['its file is read', 2],
  ])('Open… on a draft while another tab saves, just before %s to open: the draft opens, still unsaved, and stays', async (_when, nth) => {
    const same = await withDraftLeft();
    same.s.openDialog();
    await settle(); // (the dialog's own reads, for its small pictures, are through)
    const theirs = await savedByAnotherTab(nth);
    clickOpen('Unsaved draft (Mine');
    await until(() => same.history.doc.metadata.id === 'map_x');
    expect(await theirs(), 'the other tab saved meanwhile').toEqual({ ok: true });
    expect([same.history.doc.metadata.name, same.s.isDirty(), same.toasts.at(-1)]).toEqual(['Mine', true, 'Opened the unsaved draft of "Mine"']);
    await settle();
    const found = await whatAFreshPageFinds('map_x');
    expect([found.saved, found.drafts]).toEqual(['Theirs', ['Mine']]);
  });

  it('control: Open… on a draft that differs from the save opens it as unsaved changes, and keeps it', async () => {
    const differs = await withDraftLeft('Not saved');
    differs.s.openDialog();
    clickOpen('Unsaved draft (Not saved');
    await until(() => differs.history.doc.metadata.name === 'Not saved');
    expect([differs.s.isDirty(), differs.toasts.at(-1)]).toEqual([true, 'Opened the unsaved draft of "Not saved"']);
    await settle();
    expect(differs.lib.listDraftEntries().map((d) => d.name)).toEqual(['Not saved']);
  });

  // Verify B (case q): the localStorage fallback's Save left the draft it covered.
  it('the localStorage fallback: a Save clears the draft it covers, and keeps a later one', async () => {
    vi.stubGlobal('indexedDB', undefined);
    const t = await tab(await starter('map_x', 'Alpha'));
    expect(await t.s.save()).toBe(true);
    t.rename('Mine');
    t.s.flushDraft();
    expect(await t.s.draftWrites).toBe(true);
    expect(await t.s.save()).toBe(true);
    await settle();
    const found = await whatAFreshPageFinds('map_x');
    expect([found.saved, found.drafts]).toEqual(['Mine', []]);
    // Control: a draft newer than the Save (a later edit) stays.
    const lib = await import('../src/localMaps.ts');
    await lib.initLocalMaps();
    const key = 'map_x~later';
    expect(await lib.writeDraftText('map_x', 'Later', JSON.stringify({ ...(await starter('map_x', 'Later')) }), { session: 's', base: null, doc: 'later', editRev: 9 })).toBe(true);
    const doc = await starter('map_x', 'Mine again');
    const entry = lib.localMapEntry('map_x')!;
    expect(await lib.saveLocalMapChecked({ id: 'map_x', name: 'Mine again', updatedAt: new Date(Date.parse(entry.updatedAt) + 1000).toISOString() }, JSON.stringify(doc), { base: { updatedAt: entry.updatedAt, bytes: entry.bytes, rev: entry.rev }, maxFormat: 99999, draft: { key, editRev: 8 } })).toEqual({ ok: true });
    expect(lib.listDraftEntries().map((d) => d.name)).toContain('Later');
  });

  // MR01 (P0), the other order: the draft write is still in flight when Save finishes; Save's delete runs after it.
  it('a Save that finishes before a later draft lands leaves that later work recoverable (Save first)', async () => {
    const t = await tab(await starter('map_x', 'Alpha'));
    expect(await t.s.save()).toBe(true);
    await settle(5);
    t.rename('Earlier');
    let release = holdWrites(LIBRARY);
    const saving = t.s.save();
    t.rename('Later');
    release();
    release = holdWrites(DRAFTS, true);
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
  it('after a Save whose draft cleanup failed, a reload does not present the older draft as the latest work without saying a newer save exists', async () => {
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
    // The reload (a fresh tab's modules: whatAFreshPageFinds reset them; the tab's sessionStorage is kept).
    const again = await tab(await starter('map_blank', 'Blank'), t.session);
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

  // MR02 (P1): Open… went ahead (and Undo was reset) after keepDraft's write was refused; only "Kept" was left. Since the
  // fix it asks (Stay, Export, Discard) and the test leaves it unanswered.
  it('Open… keeps the current map when its draft could not be stored', async () => {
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
  it('Open… waits for the draft to be stored before replacing the map', async () => {
    const t = await editingWithAnother();
    const release = holdWrites(DRAFTS, true);
    t.s.openDialog();
    clickOpen('Other');
    await settle();
    expect(t.history.doc.metadata.name).toBe('Newest');
    release();
    await until(() => t.history.doc.metadata.name === 'Other');
    expect((await whatAFreshPageFinds('map_x')).draft).toBe('Newest');
  });

  // Control: with no failure the same click keeps "Newest" as the draft (GPT's control too).
  it('Open… with a working draft write leaves the changes as a draft', async () => {
    const t = await editingWithAnother();
    t.s.openDialog();
    clickOpen('Other');
    await until(() => t.history.doc.metadata.name === 'Other');
    expect((await whatAFreshPageFinds('map_x')).draft).toBe('Newest');
  });

  // MR02 (P1), Restore from another map: the same keepDraft-then-replace (mapSaving.ts restoreVersion).
  it('Restore of another map keeps the current map when its draft could not be stored', async () => {
    const t = await editingWithAnother();
    const [v] = t.lib.listVersions('map_o');
    abortStores = DRAFTS;
    // (Since the fix Restore waits for the maker's answer: left unanswered.)
    void t.s.restoreVersion(v!.key, 'map_o');
    await settle();
    abortStores = [];
    const current = t.history.doc.metadata.name;
    const draft = (await whatAFreshPageFinds('map_x')).draft;
    expect(current === 'Newest' || draft === 'Newest').toBe(true);
  });

  // New and Import ran keepDraft() then replaceDocument() (mapSaving.ts newMapDialog, topBar.ts's import handler);
  // since the fix, leaveCurrent() and then replaceDocument() only when it says so. They need the page's dialogs and
  // file input, so the e2e flow mapmakerRecovery drives them for real. Here, the sequence they run:
  it('New / Import (their keepDraft-then-replace sequence) keep the current map when its draft could not be stored', async () => {
    const t = await editingWithAnother();
    abortStores = DRAFTS;
    const next = await starter('map_new', 'Fresh');
    void t.s.leaveCurrent().then((ok) => ok && t.s.replaceDocument(next));
    await settle();
    abortStores = [];
    const current = t.history.doc.metadata.name;
    const draft = (await whatAFreshPageFinds('map_x')).draft;
    expect(current === 'Newest' || draft === 'Newest').toBe(true);
  });

  // New switches at once (switchTo), so an edit made right after lands on the new map, not on the one being left
  // (whose draft is still being written: e2e editorpieces and editortools edit straight after New).
  it('New (switchTo): the new map is in at once, and the one left is its draft', async () => {
    const t = await editingWithAnother();
    const next = await starter('map_new', 'Fresh');
    const switching = t.s.switchTo(() => t.s.replaceDocument(next));
    expect(t.history.doc.metadata.name).toBe('Fresh');
    t.rename('Fresh, edited');
    expect(await switching).toBe(true);
    expect(t.history.doc.metadata.name).toBe('Fresh, edited');
    expect((await whatAFreshPageFinds('map_x')).draft).toBe('Newest');
  });

  // CI (e2e mapmakerRecovery): New → Stay, then Import asked before the next frame; the first question's close event,
  // fired with that frame, answered the second one (Stay) and closed it under the maker.
  it("a question asked before the last one's close event has fired stays open for its own answer", async () => {
    const t = await editingWithAnother();
    const first = t.s.ask('First', '', [['stay', 'Stay'], ['go', 'Go']], 'stay');
    expect(answer('stay')).toBe(true);
    expect(await first).toBe('stay');
    let second: string | null = null;
    void t.s.ask('Second', '', [['stay', 'Stay'], ['go', 'Go']], 'stay').then((v) => (second = v));
    lateClose('ed-ask-dialog');
    await settle();
    expect(second).toBe(null);
    expect(page.get('ed-ask-dialog')!.open).toBe(true);
    expect(answer('go')).toBe(true);
    await settle();
    expect(second).toBe('go');
    // Closed with Esc: the cancel answer.
    let third: string | null = null;
    void t.s.ask('Third', '', [['stay', 'Stay'], ['go', 'Go']], 'stay').then((v) => (third = v));
    (page.get('ed-ask-dialog')!.close as () => void)();
    lateClose('ed-ask-dialog');
    await settle();
    expect(third).toBe('stay');
  });

  it('New (switchTo): a draft that could not be stored asks, and Stay puts the map back with its Undo', async () => {
    const t = await editingWithAnother();
    const next = await starter('map_new', 'Fresh');
    abortStores = DRAFTS;
    const switching = t.s.switchTo(() => t.s.replaceDocument(next));
    expect(t.history.doc.metadata.name).toBe('Fresh');
    await asked(switching);
    abortStores = [];
    expect(answer('stay')).toBe(true);
    expect(await switching).toBe(false);
    expect(t.history.doc.metadata.name).toBe('Newest');
    expect(t.history.doc.metadata.id).toBe('map_x');
    expect(t.s.isDirty()).toBe(true);
    expect(t.history.undoLabel).toBe('Rename');
    t.history.undo();
    expect(t.history.doc.metadata.name).toBe('Kept');
  });

  // BLANK-MAP-KEEP: the view puts aside what the next map no longer has, for an undo (EditorView.retire). With another map
  // Undo starts anew, so up to 1,024 pieces of the last one stayed for as long as the page was open.
  it('another map opened: what the view kept of the last one is let go, once the new one is drawn', async () => {
    const t = await tab(await starter('map_x', 'Alpha'));
    t.s.replaceDocument(await starter('map_y', 'Beta'));
    expect(t.drawn).toEqual(['Beta', LET_GO]);
  });

  it('New: what the view kept stays until the map left is stored as its draft, and for that map when it is put back', async () => {
    const t = await editingWithAnother();
    const next = await starter('map_new', 'Fresh');
    abortStores = DRAFTS;
    const refused = t.s.switchTo(() => t.s.replaceDocument(next));
    await asked(refused);
    abortStores = [];
    expect(answer('stay')).toBe(true);
    expect(await refused).toBe(false);
    expect(t.drawn, 'not stored, and put back').toEqual(['Fresh', 'Newest']);
    const switching = t.s.switchTo(() => t.s.replaceDocument(next));
    expect(t.drawn.slice(2), 'while its draft is written').toEqual(['Fresh']);
    expect(await switching).toBe(true);
    expect(t.drawn.slice(2), 'stored').toEqual(['Fresh', LET_GO]);
  });
});

// ---------------------------------------------------------------- MR03

describe('MR03: same-ID imports and two tabs', () => {
  // MR03 (P0): Save after importing another file with the same id: the unsaved work between is in neither the drafts
  // nor the versions.
  it('a same-ID import then Save keeps the work made before the import', async () => {
    const t = await tab(await starter('map_x', 'Alpha'));
    expect(await t.s.save()).toBe(true);
    await settle(5);
    t.rename('Work');
    t.s.flushDraft();
    expect(await t.s.draftWrites).toBe(true);
    const file = new File([JSON.stringify(await starter('map_x', 'Imported'))], 'imported.cmap.json');
    const r = await t.storage.importMapFile(file);
    if (!('map' in r)) throw new Error('import failed');
    // topBar.ts's Import handler: keepDraft() (since the fix, leaveCurrent()), then replaceDocument().
    expect(await t.s.leaveCurrent()).toBe(true);
    t.s.replaceDocument(r.map);
    expect(JSON.parse((await t.lib.readDraftText('map_x'))!).metadata.name).toBe('Work');
    // (Since the fix Save asks, the import having no saved base: Replace, the answer that keeps least.)
    const saving = t.s.save();
    await asked(saving);
    expect(answer('replace')).toBe(true);
    expect(await saving).toBe(true);
    await settle();
    expect((await whatAFreshPageFinds('map_x')).all).toContain('Work');
  });

  // MR03 (P0): one draft slot per map id, shared by tabs: B's draft replaces A's, and A's Save deletes B's.
  it("a Save in one tab does not delete another tab's draft of the same map", async () => {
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

  it("two tabs' drafts of the same map both survive", async () => {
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
    // (Each draft by its own row: `key` since the fix, the map id before.)
    const texts = await Promise.all(lib.listDraftEntries().map((d) => lib.readDraftText(d.key ?? d.id)));
    const names = texts.map((x) => (x ? (JSON.parse(x) as MapDocument).metadata.name : null));
    expect(names).toEqual(expect.arrayContaining(['Draft A', 'Draft B']));
  });

  // MR03: two stale manual Saves both succeed (every version is kept, so nothing is lost here), but the second
  // silently replaces the first as the map: no conflict is noticed.
  it("a Save over another tab's newer save is noticed (not silently replacing it)", async () => {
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
    // (Since the fix Save asks: Replace, so From B is saved as the test expects of every save.)
    const saving = b.s.save();
    await asked(saving);
    expect(answer('replace')).toBe(true);
    const saved = await saving;
    await settle();
    const found = await whatAFreshPageFinds('map_x');
    expect(found.versions).toEqual(expect.arrayContaining(['From A', 'From B', 'Alpha']));
    expect(saved === false || found.saved === 'From A' || b.toasts.some((m) => /another tab|newer|copy/i.test(m))).toBe(true);
  });

  // MR03: the card list is read once per page: a save in another tab leaves this tab's Open… showing the old name.
  it("Open… shows another tab's newer name for a map", async () => {
    const a = await tab(await starter('map_x', 'Alpha'));
    expect(await a.s.save()).toBe(true);
    vi.resetModules();
    const b = await tab(await starter('map_blank', 'Blank'));
    a.rename('Renamed');
    expect(await a.s.save()).toBe(true);
    b.s.openDialog();
    // (Open… may re-read the list as it opens; it is shown again then.)
    await until(() => b.lib.listLocalMaps().some((e) => e.name === 'Renamed'));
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

  // Wording (the editor real-page run on ee2c2e276, docs/core-feel/2026-12-19-mr06-browser-verify.md): a missing file
  // was said to be "not found in local storage", though maps are kept in IndexedDB; and a Restore whose version and
  // whose map's last save both fail named only the version.
  it("a missing file is said to be missing from this browser's storage, not \"local storage\"", async () => {
    const t = await twoSaves();
    idb.stores.get('files')!.delete('map_x');
    t.s.replaceDocument(await starter('map_o', 'Other'));
    expect(await openSaved(t, 'map_x', 'Beta')).toBe(true);
    const said = t.toasts.at(-1)!;
    expect(said).toMatch(/The last save of "Beta" can't be opened \(map not found in this browser's storage\)/);
    expect(said).not.toMatch(/local storage/);
  });

  it("Restore says when the map's last save can't be opened either, not only the version", async () => {
    const t = await twoSaves();
    const files = idb.stores.get('files')!;
    const row = files.get('map_x') as { id: string; text: string };
    files.set('map_x', { ...row, text: row.text.slice(0, 200) });
    const versions = idb.stores.get('versionFiles')!;
    for (const [k, v] of versions) versions.set(k, { ...(v as { text: string }), text: (v as { text: string }).text.slice(0, 120) });
    const before = { files: JSON.stringify([...files]), versions: JSON.stringify([...versions]) };
    t.s.replaceDocument(await starter('map_o', 'Other'));
    const older = t.lib.listVersions('map_x')[1]!;
    expect(await t.s.restoreVersion(older.key, 'map_x')).toBe(false);
    const said = t.toasts.at(-1)!;
    expect(said).toMatch(/^Could not read that version \(.+\), and the last save of this map can't be opened either \(.+\)\. It stays in this browser$/);
    // Nothing opened, nothing written.
    expect(t.history.doc.metadata.name).toBe('Other');
    expect(JSON.stringify([...files])).toBe(before.files);
    expect(JSON.stringify([...versions])).toBe(before.versions);
  });

  it("Restore of an unreadable version of a map that opens names only the version (control)", async () => {
    const t = await twoSaves();
    const versions = idb.stores.get('versionFiles')!;
    for (const [k, v] of versions) versions.set(k, { ...(v as { text: string }), text: (v as { text: string }).text.slice(0, 120) });
    t.s.replaceDocument(await starter('map_o', 'Other'));
    const older = t.lib.listVersions('map_x')[1]!;
    expect(await t.s.restoreVersion(older.key, 'map_x')).toBe(false);
    expect(t.toasts.at(-1)).toMatch(/^Could not read that version \(.+\)$/);
    expect(t.toasts.at(-1)).not.toMatch(/last save/);
    expect(t.history.doc.metadata.name).toBe('Other');
  });

  // MR04 on main: a truncated draft fell back to the saved copy without saying so. E01 says it.
  it('a reload whose draft is truncated says the draft could not be opened (E01 covers it)', async () => {
    const t = await twoSaves();
    t.rename('Gamma');
    t.s.flushDraft();
    expect(await t.s.draftWrites).toBe(true);
    const drafts = idb.stores.get('draftFiles')!;
    // (The draft's row: `map_x`, keyed by document since the fix.)
    const key = [...drafts.keys()].find((k) => k === 'map_x' || k.startsWith('map_x~'))!;
    const row = drafts.get(key) as { id: string; text: string };
    drafts.set(key, { ...row, text: row.text.slice(0, 200) });
    vi.resetModules();
    const again = await tab(await starter('map_blank', 'Blank'), t.session);
    expect(await again.s.resume({ id: 'map_x', name: 'Gamma' })).toBe(true);
    expect(again.history.doc.metadata.name).toBe('Beta');
    expect(again.toasts.some((m) => /draft .* can't be opened/.test(m))).toBe(true);
  });

  // MR04 (P1): Import and drafts open an unfinished map (no spawn yet); Save accepts it; library Open refuses it
  // (loadMap without openWithErrors). E01 opens it again through its version fallback, but as "the last save can't be
  // opened", with the map marked unsaved: it should simply open, as saved.
  it('an unfinished map (no spawn point) that imports and saves opens again as saved', async () => {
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
  it('an open older tab does not save over a newer-format file', async () => {
    const { t, future } = await futureFile();
    t.rename('Old tab');
    // (Since the fix Save asks: Cancel; Save as a copy would save under a new id.)
    const saving = t.s.save();
    await asked(saving);
    expect(answer('cancel')).toBe(true);
    await saving;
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
  it('a fallback save of a map IndexedDB also has survives the move back', async () => {
    const t = await tab(await starter('map_x', 'Alpha'));
    expect(await t.s.save()).toBe(true);
    // A page without IndexedDB (a private window's refusal, a blocked open): same localStorage.
    vi.resetModules();
    vi.stubGlobal('indexedDB', undefined);
    const fb = await tab(await starter('map_x', 'Alpha'));
    expect(fb.lib.localMapsInDatabase()).toBe(false);
    fb.rename('Later fallback');
    expect(await fb.s.save()).toBe(true);
    // (Its file's key: `cs.map.map_x`, or since the fix the one its list entry names.)
    const listed = (JSON.parse(localStorage.getItem('cs.maps.index')!) as { id: string; key?: string }[]).find((e) => e.id === 'map_x')!;
    expect(localStorage.getItem(listed.key ?? 'cs.map.map_x')).toContain('Later fallback');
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
  it('a fallback Save that reports failure leaves the stored file as it was', async () => {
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

// MR06 (P1, QA48 on cdbfd0d0e; docs/audits/gpt/FINDINGS.md on wip/gpt-engine-audit): a tab without IndexedDB saves
// (localStorage) while another tab's move from localStorage into IndexedDB is under way. The Save says it worked, but
// the move then clears localStorage's whole list: a fresh page opens the older revision (overwrite) or doesn't list the
// map (a new id); the new bytes stay in localStorage under a key no list names. Saved before the move, both come through.
describe('MR06: a fallback save during another tab\'s move into IndexedDB', () => {
  /**
   * Tab A without IndexedDB saves `map_x` (Rev 1); then `during` (A, with B's move held open) or before B opens, A does
   * `save`; B opens with IndexedDB and moves localStorage in. Returns what a fresh page then finds.
   */
  async function overlap(when: 'during' | 'before', save: (a: Tabs) => Promise<boolean>) {
    vi.stubGlobal('indexedDB', undefined);
    // (Both of tab A's documents open before B: tab() imports the modules, and after the reset they would be B's.)
    const a = { x: await tab(await starter('map_x', 'Rev 1')), n: await tab(await starter('map_n', 'New map')) };
    expect(await a.x.s.save()).toBe(true);
    if (when === 'before') expect(await save(a)).toBe(true);
    // Tab B, with IndexedDB: its move's write held open after it read localStorage's list.
    const release = holdWrites(LIBRARY);
    vi.resetModules();
    vi.stubGlobal('indexedDB', idb);
    const b = await import('../src/localMaps.ts');
    let opened = false;
    const opening = b.initLocalMaps().then(() => void (opened = true));
    // Until the move has read localStorage and waits on its write: not a fixed time (a loaded runner took longer than
    // 30 ms to get there, and A's save came before the move read the list: CI run 50285262234).
    await until(() => holdReached || opened);
    expect(opened, 'the move waits for its write').toBe(false);
    if (when === 'during') expect(await save(a)).toBe(true);
    release();
    await opening;
    return a;
  }
  type Tabs = { x: Awaited<ReturnType<typeof tab>>; n: Awaited<ReturnType<typeof tab>> };
  /** The bytes tab A's last Save of each map wrote (read back from its store as it returned): a fresh page must read them. */
  const wrote = new Map<string, string | null>();
  const overwrite = async (a: Tabs) => {
    a.x.rename('Rev 2');
    const ok = await a.x.s.save();
    wrote.set('map_x', await a.x.lib.readLocalMap('map_x'));
    return ok;
  };
  /** A second map, new to both stores. */
  const newMap = async (a: Tabs) => {
    const ok = await a.n.s.save();
    wrote.set('map_n', await a.n.lib.readLocalMap('map_n'));
    return ok;
  };
  /** The file a fresh page reads, byte for byte. */
  const freshBytes = async (id: string) => {
    vi.resetModules();
    const lib = await import('../src/localMaps.ts');
    await lib.initLocalMaps();
    return lib.readLocalMap(id);
  };

  it('an overwrite saved during the move is what a fresh page opens', async () => {
    await overlap('during', overwrite);
    const found = await whatAFreshPageFinds('map_x');
    expect(found.saved).toBe('Rev 2');
    expect(found.all).toContain('Rev 1');
    expect(await freshBytes('map_x')).toBe(wrote.get('map_x'));
  });

  it('a new map saved during the move is listed on a fresh page', async () => {
    await overlap('during', newMap);
    expect((await whatAFreshPageFinds('map_n')).saved).toBe('New map');
    expect((await whatAFreshPageFinds('map_x')).saved).toBe('Rev 1');
    expect(await freshBytes('map_n')).toBe(wrote.get('map_n'));
  });

  // The same on a loaded runner (CI run 50285262234: the move got to reading localStorage only after A's save).
  it('an overwrite saved during the move is what a fresh page opens, on a slow runner', async () => {
    slowReads = 40;
    await overlap('during', overwrite);
    const found = await whatAFreshPageFinds('map_x');
    expect(found.saved).toBe('Rev 2');
    expect(found.all).toContain('Rev 1');
  });

  // Controls: the same saves before the move.
  it('an overwrite saved before the move comes through it', async () => {
    await overlap('before', overwrite);
    expect((await whatAFreshPageFinds('map_x')).saved).toBe('Rev 2');
    expect(await freshBytes('map_x')).toBe(wrote.get('map_x'));
  });

  it('a new map saved before the move comes through it', async () => {
    await overlap('before', newMap);
    expect((await whatAFreshPageFinds('map_n')).saved).toBe('New map');
    expect(await freshBytes('map_n')).toBe(wrote.get('map_n'));
  });

  // (c) Lane B fix batch 2026-12-18: tab A deletes the map (fallback) while B's move is writing it into IndexedDB:
  // the move had read it, writes it in, and the deleted map is back on a fresh page.
  const remove = async (a: Tabs) => (await a.x.lib.deleteLocalMap('map_x'), true);

  it('a map deleted during the move stays deleted', async () => {
    await overlap('during', remove);
    const found = await whatAFreshPageFinds('map_x');
    expect(found.saved).toBe(null);
  });

  // Control: deleted before the move.
  it('a map deleted before the move stays deleted', async () => {
    vi.stubGlobal('indexedDB', undefined);
    const a = await tab(await starter('map_x', 'Rev 1'));
    expect(await a.s.save()).toBe(true);
    await a.lib.deleteLocalMap('map_x');
    vi.stubGlobal('indexedDB', idb);
    expect((await whatAFreshPageFinds('map_x')).saved).toBe(null);
  });

  // A fallback copy the move puts over an older one in IndexedDB, deleted during the move: the older one is the map
  // again, as when the delete comes first (the move then has nothing to bring in).
  it('a fallback copy deleted during the move leaves the older IndexedDB copy', async () => {
    const t = await tab(await starter('map_x', 'Rev 1'));
    expect(await t.s.save()).toBe(true);
    vi.resetModules();
    vi.stubGlobal('indexedDB', undefined);
    const a = await tab(await starter('map_x', 'Rev 2'));
    expect(await a.s.save()).toBe(true);
    const release = holdWrites(LIBRARY);
    vi.resetModules();
    vi.stubGlobal('indexedDB', idb);
    const b = await import('../src/localMaps.ts');
    let opened = false;
    const opening = b.initLocalMaps().then(() => void (opened = true));
    // (As overlap(): until the move waits on its write, having read localStorage.)
    await until(() => holdReached || opened);
    expect(opened, 'the move waits for its write').toBe(false);
    await a.lib.deleteLocalMap('map_x');
    release();
    await opening;
    const found = await whatAFreshPageFinds('map_x');
    expect(found.saved).toBe('Rev 1');
    expect(found.versions).not.toContain('Rev 2');
  });

  // Tab A's list was read before B's move finished: A deletes the map it still shows, now in IndexedDB.
  it('a map deleted just after the move, from the list read before it, stays deleted', async () => {
    vi.stubGlobal('indexedDB', undefined);
    const a = await tab(await starter('map_x', 'Rev 1'));
    expect(await a.s.save()).toBe(true);
    vi.resetModules();
    vi.stubGlobal('indexedDB', idb);
    const b = await import('../src/localMaps.ts');
    await b.initLocalMaps();
    expect(b.hasLocalMap('map_x')).toBe(true);
    await a.lib.deleteLocalMap('map_x');
    expect((await whatAFreshPageFinds('map_x')).saved).toBe(null);
  });

  // ...but a later save of the same id, in IndexedDB, isn't what was deleted: it stays.
  it('a fallback delete does not remove a later save of the same id', async () => {
    vi.stubGlobal('indexedDB', undefined);
    const a = await tab(await starter('map_x', 'Rev 1'));
    expect(await a.s.save()).toBe(true);
    vi.resetModules();
    vi.stubGlobal('indexedDB', idb);
    const b = await tab(await starter('map_x', 'Rev 1'));
    expect(b.lib.hasLocalMap('map_x')).toBe(true);
    await a.lib.deleteLocalMap('map_x');
    b.rename('Rev 2');
    const at = new Date(Date.now() + 1000).toISOString();
    const text = JSON.stringify({ ...b.history.doc, metadata: { ...b.history.doc.metadata, updatedAt: at } });
    expect(await b.lib.writeLocalMap({ id: 'map_x', name: 'Rev 2', updatedAt: at }, text)).toBe(true);
    expect((await whatAFreshPageFinds('map_x')).saved).toBe('Rev 2');
  });

  // The note: a corrupt one is ignored, and a bulk delete keeps at most 50.
  it('the fallback delete note ignores a corrupt value and stays capped', async () => {
    localStorage.setItem('cs.maps.deleted', '{not json');
    vi.stubGlobal('indexedDB', undefined);
    const lib = await import('../src/localMaps.ts');
    await lib.initLocalMaps();
    for (let i = 0; i < 60; i++) {
      const at = new Date(Date.now() + i).toISOString();
      expect(await lib.writeLocalMap({ id: `map_${i}`, name: `M${i}`, updatedAt: at }, JSON.stringify(await starter(`map_${i}`, `M${i}`)))).toBe(true);
      await lib.deleteLocalMap(`map_${i}`);
    }
    const notes = JSON.parse(localStorage.getItem('cs.maps.deleted')!) as { id: string }[];
    expect(notes.length).toBe(50);
    expect(notes.at(-1)!.id).toBe('map_59');
    localStorage.setItem('cs.maps.deleted', '[null, 3, {"id": 1}]');
    vi.resetModules();
    vi.stubGlobal('indexedDB', idb);
    const b = await import('../src/localMaps.ts');
    await expect(b.initLocalMaps()).resolves.toBeUndefined();
  });

  // Bytes an earlier overlap left under a key no list names (QA48 found them there): a fresh page offers them back.
  it('a map file left in localStorage under no list is recovered as a draft', async () => {
    const doc = await starter('map_o', 'Orphaned');
    localStorage.setItem(`cs.map.map_o.${(Date.now() - 3_600_000).toString(36)}ab12`, JSON.stringify(doc));
    const found = await whatAFreshPageFinds('map_o');
    expect(found.all).toContain('Orphaned');
  });
});

// GPT QA48 18 Dec 17:24 UTC (MASTER.md "MR06 · B, urgent"): a page opening while a fallback delete note is kept acts on
// the card it read as it opened (honourFallbackDeletes). A Save in another tab between that read and the delete (or the
// restore of an older version) was erased with its version: a fresh page found nothing of it.
describe('MR06: a fallback delete acted on by a page opening while another tab saves', () => {
  /**
   * Tab A without IndexedDB saves `map_x` (`First`); tab B (IndexedDB) opens, moving it in (with `older` first: B saved
   * `Older` before A's save, so the move puts First over it and Older is a version). A deletes map_x (the fallback's
   * note). Page C opens; `when` B saves `Later edit` over First as MapMaker's Save does (checked against First): before C
   * opens, as C reads its drafts list (it has read its cards), or not at all. Returns what a fresh page finds.
   */
  async function staleDelete(when: 'before' | 'during' | 'none', older = false, at: 'draftMeta' | 'versionMeta' = 'draftMeta', same = false, note?: (n: { rev?: string }) => void) {
    let b: typeof import('../src/localMaps.ts') | null = null;
    if (older) {
      b = await import('../src/localMaps.ts');
      await b.initLocalMaps();
      const doc = await starter('map_x', 'Older');
      const at = new Date(Date.now() - 5000).toISOString();
      expect(await b.writeLocalMapVersion({ id: 'map_x', name: 'Older', updatedAt: at }, JSON.stringify({ ...doc, metadata: { ...doc.metadata, updatedAt: at } }))).toBe(true);
      vi.resetModules();
    }
    vi.stubGlobal('indexedDB', undefined);
    const a = await tab(await starter('map_x', 'First'));
    expect(await a.s.save()).toBe(true);
    vi.resetModules();
    vi.stubGlobal('indexedDB', idb);
    b = await import('../src/localMaps.ts');
    await b.initLocalMaps();
    const first = b.localMapEntry('map_x')!;
    expect(first.name).toBe('First');
    await a.lib.deleteLocalMap('map_x');
    if (note) {
      const notes = JSON.parse(localStorage.getItem('cs.maps.deleted')!) as { rev?: string }[];
      expect(notes.at(-1)!.rev, 'the note names the copy by its write token').toBe(first.rev);
      note(notes.at(-1)!);
      localStorage.setItem('cs.maps.deleted', JSON.stringify(notes));
    }
    // `same`: B's Save has First's very time and length, only its content (`Later` for `First`) and write token differ.
    const firstText = (await b.readLocalMap('map_x'))!;
    let laterText = '';
    const later = async () => {
      const doc = await starter('map_x', 'Later edit');
      const at = same ? first.updatedAt : new Date(Date.parse(first.updatedAt) + 1000).toISOString();
      const text = same ? firstText.replace('"First"', '"Later"') : JSON.stringify({ ...doc, metadata: { ...doc.metadata, updatedAt: at } });
      if (same) expect([text.length, text === firstText]).toEqual([firstText.length, false]);
      const r = await b!.saveLocalMapChecked({ id: 'map_x', name: same ? 'Later' : 'Later edit', updatedAt: at }, text, { base: { updatedAt: first.updatedAt, bytes: first.bytes }, maxFormat: MAP_FORMAT_VERSION });
      expect(r).toEqual({ ok: true });
      laterText = text;
    };
    if (when === 'before') await later();
    // Page C: B's Save starts as C, having read its cards, reads its drafts list (QA48's timing) or its versions list.
    let saving: Promise<void> | null = null;
    if (when === 'during') onRead = { store: at, run: () => void (saving = later()) };
    vi.resetModules();
    const c = await import('../src/localMaps.ts');
    await c.initLocalMaps();
    if (when === 'during') {
      expect(saving, 'B saved while C opened').not.toBe(null);
      await saving;
    }
    const found = await whatAFreshPageFinds('map_x');
    // (The file as a fresh page reads it, byte for byte, and the copy B saved.)
    return { ...found, text: await (await import('../src/localMaps.ts')).readLocalMap('map_x'), laterText };
  }

  it('a Save made while a page acts on an older fallback delete is what a fresh page opens', async () => {
    const found = await staleDelete('during');
    expect(found.saved).toBe('Later edit');
    expect(found.versions).toContain('Later edit');
  });

  it('a Save made while a page restores the version before a deleted fallback copy is what a fresh page opens', async () => {
    const found = await staleDelete('during', true);
    expect(found.saved).toBe('Later edit');
    expect(found.versions).toContain('Later edit');
    expect(found.versions).toContain('Older');
  });

  // QA48's other timing: the Save as the page reads its versions list.
  it('the same, the Save made as the page reads its versions list', async () => {
    const found = await staleDelete('during', false, 'versionMeta');
    expect(found.saved).toBe('Later edit');
    expect(found.versions).toContain('Later edit');
    const restored = await staleDelete('during', true, 'versionMeta');
    expect(restored.saved).toBe('Later edit');
    expect(restored.versions).toEqual(expect.arrayContaining(['Later edit', 'Older']));
  });

  // Controls: the Save before the page opens (its cards show it: not the deleted copy), and no Save (the delete holds).
  it('a Save made before the page opens stays', async () => {
    const found = await staleDelete('before');
    expect(found.saved).toBe('Later edit');
    expect(found.versions).toContain('Later edit');
  });

  it('with no Save, the fallback delete is done', async () => {
    expect((await staleDelete('none')).saved).toBe(null);
    expect((await staleDelete('none', true)).saved).toBe('Older');
  });

  // GPT MASTER 19 Dec 18:26 UTC ("MR06 recovery risk"): the delete note named the copy by id, time and length only, so
  // B's Save of the same time and length (only content and write token changed) passed for the deleted copy.
  describe('B\'s Save of the very same time and length', () => {
    for (const older of [false, true]) {
      const history = older ? ', with an older version' : '';
      for (const at of ['draftMeta', 'versionMeta'] as const) {
        it(`made as the page acting on the delete reads its ${at === 'draftMeta' ? 'drafts' : 'versions'} list, is what a fresh page opens${history}`, async () => {
          const found = await staleDelete('during', older, at, true);
          expect(found.saved).toBe('Later');
          expect(found.text).toBe(found.laterText);
          expect(found.versions).toContain('Later');
          if (older) expect(found.versions).toContain('Older');
        });
      }

      it(`made before the page opens, stays${history}`, async () => {
        const found = await staleDelete('before', older, 'draftMeta', true);
        expect(found.saved).toBe('Later');
        expect(found.text).toBe(found.laterText);
        if (older) expect(found.versions).toContain('Older');
      });
    }

    // Controls. The deleted copy left as it was: done, as before. A note from a build before write tokens (none on it):
    // time and length decide, as before. A note whose token is not the row's: the row stays.
    it('with no Save, the delete is done (the note\'s token is the moved copy\'s)', async () => {
      expect((await staleDelete('none', false, 'draftMeta', false, () => {})).saved).toBe(null);
      expect((await staleDelete('none', true, 'draftMeta', false, () => {})).saved).toBe('Older');
    });

    // (MR06-L: a copy that has a token is not matched by a note without one; see below. A copy without one is.)
    it('a note without a token (an older build\'s) deletes a copy without one by time and length, as before', async () => {
      const untokened = (n: { rev?: string }) => {
        delete n.rev;
        delete (idb.stores.get('meta')!.get('map_x') as { rev?: string }).rev;
      };
      expect((await staleDelete('none', false, 'draftMeta', false, untokened)).saved).toBe(null);
    });

    // MR06-L (the lead's go 20 Dec 09:32 UTC): a note without a token can't tell the deleted copy from a Save of the same
    // time and length that has one (an older build's tab deleting a copy a current tab saved, or saved over). The copy
    // stays: a deleted map can come back, and no Save is lost.
    it('MR06-L: a note without a token leaves a copy that has one', async () => {
      const found = await staleDelete('none', false, 'draftMeta', false, (n) => void delete n.rev);
      expect(found.saved).toBe('First');
    });

    it('MR06-L: a note without a token leaves a later Save of the same time and length', async () => {
      const same = await staleDelete('before', false, 'draftMeta', true, (n) => void delete n.rev);
      expect([same.saved, same.text === same.laterText]).toEqual(['Later', true]);
    });

    it('a note whose token is not the copy\'s leaves the copy', async () => {
      const found = await staleDelete('none', false, 'draftMeta', false, (n) => void (n.rev = 'another'));
      expect(found.saved).toBe('First');
    });
  });
});

// GPT QA48 18 Dec 13:18 UTC (MASTER.md "MR05 · P1 remains open"): a Save is checked against the copy its edit started
// from by time and size. Two saves in one clock second (or a clock set back) of the same length pass that check, so a
// stale edit went over the save in between without a word (the fallback kept no copy of it at all).
describe('MR05: a stale edit of the same time and length', () => {
  afterEach(() => void vi.useRealTimers());
  /** Tab A saves `Rev AA`; tab B opens it; A saves `Rev BB`; B, still on `Rev AA`, saves `Rev CC`: all in one second. */
  async function sameSecond() {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-19T12:00:00.000Z'));
    const a = await tab(await starter('map_x', 'Rev AA'));
    expect(await a.s.save()).toBe(true);
    vi.resetModules();
    const b = await tab(await starter('map_blank', 'Blank'));
    expect(await openSaved(b, 'map_x', 'Rev AA')).toBe(true);
    a.rename('Rev BB');
    expect(await a.s.save()).toBe(true);
    b.rename('Rev CC');
    const saving = b.s.save();
    await asked(saving);
    expect(page.get('ed-ask-msg')!.textContent).toMatch(/saved somewhere else/);
    vi.useRealTimers();
    const found = await whatAFreshPageFinds('map_x');
    expect(found.saved).toBe('Rev BB');
    return found;
  }

  it('IndexedDB: the stale Save asks and the save in between stays', async () => {
    const found = await sameSecond();
    expect(found.versions).toContain('Rev BB');
  });

  // Since MR02, Open… reads the next map's card (its Save's base) early, with the file, and only then leaves the map
  // being edited (swapTo, readSaved). The weapons session's case: another tab saves (same second, same size) between
  // that card read and the first Save after the switch; that Save asks.
  it('Open…: a save by another tab after the card was read makes the first Save after the switch ask', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-19T12:00:00.000Z'));
    const a = await tab(await starter('map_x', 'Rev AA'));
    expect(await a.s.save()).toBe(true);
    vi.resetModules();
    const b = await tab(await starter('map_y', 'Other'));
    b.rename('Other, edited');
    a.rename('Rev BB');
    // A's Save starts as B's first read of map_x (its card) is made: it is stored after that read.
    let between: Promise<boolean> | undefined;
    onRead = { store: 'meta', run: () => void (between = a.s.save()) };
    const s = b.s as unknown as { swapTo(next: () => Promise<(() => void) | null>): Promise<boolean>; readSaved(id: string, name: string): Promise<(() => void) | null> };
    expect(await s.swapTo(() => s.readSaved('map_x', 'Rev AA'))).toBe(true);
    expect(between, 'the other tab saved after the card was read').toBeDefined();
    expect(await between).toBe(true);
    b.rename('Rev CC');
    const saving = b.s.save();
    await asked(saving);
    expect(page.get('ed-ask-msg')!.textContent).toMatch(/saved somewhere else/);
    vi.useRealTimers();
    expect((await whatAFreshPageFinds('map_x')).saved).toBe('Rev BB');
  });

  it('the localStorage fallback: the stale Save asks and the save in between stays', async () => {
    vi.stubGlobal('indexedDB', undefined);
    await sameSecond();
  });
});

// Verify B (2026-12-20, cases u-w): a read of the saved file that fails was told as "not found", though the map may
// still be there; a file that really is missing still says so.
describe('a saved file that cannot be read', () => {
  it('a read that fails says it failed and that the map may still be there', async () => {
    const t = await tab(await starter('map_x', 'Beta'));
    expect(await t.s.save()).toBe(true);
    vi.resetModules();
    const lib = await import('../src/localMaps.ts');
    await lib.initLocalMaps();
    const storage = await import('../src/editor/storage.ts');
    failReads = ['files'];
    const r = await storage.openFromLibrary('map_x', true);
    failReads = [];
    expect('issues' in r).toBe(true);
    const msg = 'issues' in r ? r.issues[0]!.message : '';
    expect(msg).toMatch(/couldn't (be )?read/);
    expect(msg).toMatch(/may still be there/);
    expect(msg).not.toMatch(/not found/);
    // The file is untouched.
    expect((await whatAFreshPageFinds('map_x')).saved).toBe('Beta');
  });

  it('a file that is not there still says it was not found', async () => {
    const t = await tab(await starter('map_x', 'Beta'));
    expect(await t.s.save()).toBe(true);
    idb.stores.get('files')!.delete('map_x');
    vi.resetModules();
    const storage = await import('../src/editor/storage.ts');
    const r = await storage.openFromLibrary('map_x', true);
    expect('issues' in r ? r.issues[0]!.message : '').toMatch(/not found/);
  });
});

// Verify B (2026-12-20, cases r-t): without IndexedDB, or when it would not open, MapMaker worked from the small
// localStorage fallback without a word: the library looked empty and Save said "Saved".
describe('working without the maps library', () => {
  const said = (t: Awaited<ReturnType<typeof tab>>) => t.toasts.filter((m) => /maps library/.test(m));
  it('MapMaker says once that it is working without the maps library, and Open… says so too', async () => {
    vi.stubGlobal('indexedDB', undefined);
    const t = await tab(await starter('map_x', 'Alpha'));
    const s = t.s as unknown as { sayIfNoLibrary?: () => void };
    s.sayIfNoLibrary?.();
    s.sayIfNoLibrary?.();
    expect(said(t)).toHaveLength(1);
    expect(said(t)[0]).toMatch(/not lost|aren't (lost|deleted)/);
    t.s.openDialog();
    expect(page.get('ed-open-fallback')?.hidden).toBe(false);
    // Save still works, into the fallback, and the notice isn't said again.
    t.rename('Saved without the library');
    expect(await t.s.save()).toBe(true);
    s.sayIfNoLibrary?.();
    expect(said(t)).toHaveLength(1);
    expect(t.toasts.at(-1)).toBe('Saved "Saved without the library"');
    expect((await whatAFreshPageFinds('map_x')).saved).toBe('Saved without the library');
  });

  it('with the library, nothing is said', async () => {
    const t = await tab(await starter('map_x', 'Alpha'));
    (t.s as unknown as { sayIfNoLibrary?: () => void }).sayIfNoLibrary?.();
    expect(said(t)).toHaveLength(0);
    t.s.openDialog();
    expect(page.get('ed-open-fallback')?.hidden ?? true).toBe(true);
  });
});

// MR06-L (GPT MASTER "MR06 recovery risk": older clients can still lack a revision token; the lead's go 20 Dec 09:32 UTC).
// A tab of a build before write tokens (MR05) writes none: its Save of the same time and length as the copy a current tab
// started from passed that tab's check (both tokens needed), and the current tab's Save went over it without a word.
describe('MR06-L: a save by an older build, which writes no token', () => {
  afterEach(() => void vi.useRealTimers());
  /** Map `id`'s saved copy as an older build leaves it: no write token, in both stores (IndexedDB and the fallback's list). */
  function writtenByAnOlderBuild(id: string): void {
    const row = idb.stores.get('meta')?.get(id) as { rev?: string } | undefined;
    if (row) delete row.rev;
    const listed = localStorage.getItem('cs.maps.index');
    if (listed === null) return;
    const list = JSON.parse(listed) as { id: string; rev?: string }[];
    for (const e of list) if (e.id === id) delete e.rev;
    localStorage.setItem('cs.maps.index', JSON.stringify(list));
  }

  /** Tab A saves `Rev AA`; tab B opens it; an older build's tab saves `Rev BB` over it; B saves `Rev CC`: one second, one size. */
  async function olderBetween() {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-19T12:00:00.000Z'));
    const a = await tab(await starter('map_x', 'Rev AA'));
    expect(await a.s.save()).toBe(true);
    vi.resetModules();
    const b = await tab(await starter('map_blank', 'Blank'));
    expect(await openSaved(b, 'map_x', 'Rev AA')).toBe(true);
    a.rename('Rev BB');
    expect(await a.s.save()).toBe(true);
    writtenByAnOlderBuild('map_x');
    b.rename('Rev CC');
    const saving = b.s.save();
    await asked(saving);
    expect(page.get('ed-ask-msg')!.textContent).toMatch(/saved somewhere else/);
    vi.useRealTimers();
    expect((await whatAFreshPageFinds('map_x')).saved).toBe('Rev BB');
  }

  it('IndexedDB: a Save from a token over an older build\'s copy of the same time and length asks', async () => {
    await olderBetween();
  });

  it('the localStorage fallback: the same asks', async () => {
    vi.stubGlobal('indexedDB', undefined);
    await olderBetween();
  });

  // No question where nothing else saved. A copy from before tokens, opened and saved twice (the first Save writes the
  // first token; the second goes by it).
  async function savedTwice(open: Awaited<ReturnType<typeof tab>>) {
    expect(await openSaved(open, 'map_x', 'Old')).toBe(true);
    for (const name of ['Edit 1', 'Edit 2']) {
      open.rename(name);
      expect(await open.s.save()).toBe(true);
      expect(page.get('ed-ask-dialog')?.open ?? false, `${name}: no question`).toBe(false);
    }
    expect((await whatAFreshPageFinds('map_x')).saved).toBe('Edit 2');
  }

  for (const store of ['IndexedDB', 'the localStorage fallback'] as const) {
    it(`${store}: a copy saved before tokens that nobody else wrote saves without a question`, async () => {
      if (store !== 'IndexedDB') vi.stubGlobal('indexedDB', undefined);
      const a = await tab(await starter('map_x', 'Old'));
      expect(await a.s.save()).toBe(true);
      writtenByAnOlderBuild('map_x');
      vi.resetModules();
      await savedTwice(await tab(await starter('map_blank', 'Blank')));
    });

    it(`${store}: a current tab's Saves after its own, and after a reload, ask nothing`, async () => {
      if (store !== 'IndexedDB') vi.stubGlobal('indexedDB', undefined);
      const a = await tab(await starter('map_x', 'Old'));
      expect(await a.s.save()).toBe(true);
      a.rename('Again');
      expect(await a.s.save()).toBe(true);
      vi.resetModules();
      await savedTwice(await tab(await starter('map_blank', 'Blank')));
    });
  }

  it('a fallback copy from before tokens, moved into IndexedDB, saves without a question', async () => {
    vi.stubGlobal('indexedDB', undefined);
    const a = await tab(await starter('map_x', 'Old'));
    expect(await a.s.save()).toBe(true);
    writtenByAnOlderBuild('map_x');
    vi.resetModules();
    vi.stubGlobal('indexedDB', idb);
    const b = await tab(await starter('map_blank', 'Blank'));
    expect(b.lib.localMapEntry('map_x')?.rev, 'moved in as it was: no token').toBeUndefined();
    await savedTwice(b);
  });

  // The first Save after the build changes under a tab: its draft's base was taken by the older build (no token), the
  // copy it started from is stored with one (or none): time and size decide, as before. No question.
  for (const tokened of [true, false]) {
    it(`the first Save after an upgrade, from a draft whose base has no token (the copy ${tokened ? 'has one' : 'has none'}), asks nothing`, async () => {
      const t = await tab(await starter('map_x', 'Old'));
      expect(await t.s.save()).toBe(true);
      if (!tokened) writtenByAnOlderBuild('map_x');
      t.rename('Drafted');
      t.s.flushDraft();
      expect(await t.s.draftWrites).toBe(true);
      for (const row of idb.stores.get('draftMeta')!.values()) delete (row as { base?: { rev?: string } }).base?.rev;
      vi.resetModules();
      const again = await tab(await starter('map_blank', 'Blank'), t.session);
      expect(await again.s.resume({ id: 'map_x', name: 'Drafted' })).toBe(true);
      expect(again.history.doc.metadata.name).toBe('Drafted');
      again.rename('Saved after the upgrade');
      expect(await again.s.save()).toBe(true);
      expect(page.get('ed-ask-dialog')?.open ?? false).toBe(false);
      expect((await whatAFreshPageFinds('map_x')).saved).toBe('Saved after the upgrade');
    });
  }
});

// GPT QA48 18 Dec 13:18 UTC (MASTER.md "Repair and acceptance"): map files under no list, recovered as drafts, were
// keyed by map id and time: two of one map saved in the same second came back as one draft (within a scan), or the
// second was skipped as already recovered (across scans); either way cleanup then deleted both files.
describe('MR06: map files under no list with the same map and time', () => {
  const file = (name: string) => JSON.stringify({ formatVersion: 79, metadata: { id: 'map_x', name, updatedAt: '2026-12-17T12:00:01.000Z' } });
  // (Two minutes old, past the grace a just-written file gets; read once, so each name is one key.)
  const stamp = (Date.now() - 120_000).toString(36);
  const key = (suffix: string) => `cs.map.map_x.${stamp}${suffix}`;
  /** The drafts' exact bytes as a fresh page reads them (GPT MASTER 19 Dec: "require exact bytes"), sorted. */
  const draftBytes = async () => {
    vi.resetModules();
    const lib = await import('../src/localMaps.ts');
    await lib.initLocalMaps();
    return (await Promise.all(lib.listDraftEntries().filter((d) => d.id === 'map_x').map((d) => lib.readDraftText(d.key ?? d.id)))).sort();
  };

  it('two found in one scan both come back', async () => {
    localStorage.setItem(key('aaaa'), file('AAA'));
    localStorage.setItem(key('bbbb'), file('BBB'));
    const found = await whatAFreshPageFinds('map_x');
    expect(found.drafts.sort()).toEqual(['AAA', 'BBB']);
    // And again on the next page (nothing lost to a second scan).
    expect((await whatAFreshPageFinds('map_x')).drafts.sort()).toEqual(['AAA', 'BBB']);
    expect(await draftBytes()).toEqual([file('AAA'), file('BBB')]);
  });

  it('one found after the other was recovered comes back too', async () => {
    localStorage.setItem(key('aaaa'), file('AAA'));
    expect((await whatAFreshPageFinds('map_x')).drafts).toEqual(['AAA']);
    localStorage.setItem(key('bbbb'), file('BBB'));
    expect((await whatAFreshPageFinds('map_x')).drafts.sort()).toEqual(['AAA', 'BBB']);
    expect(await draftBytes()).toEqual([file('AAA'), file('BBB')]);
  });

  // The move's write fails (a full disk): nothing is cleared, and the next page brings both back.
  it('when the write fails, both files stay, and the next page brings both back', async () => {
    localStorage.setItem(key('aaaa'), file('AAA'));
    localStorage.setItem(key('bbbb'), file('BBB'));
    abortStores = ['meta', 'files', 'versionMeta', 'versionFiles', 'draftMeta', 'draftFiles'];
    vi.resetModules();
    const lib = await import('../src/localMaps.ts');
    await lib.initLocalMaps();
    expect(localStorage.getItem(key('aaaa'))).toBe(file('AAA'));
    expect(localStorage.getItem(key('bbbb'))).toBe(file('BBB'));
    abortStores = [];
    expect((await whatAFreshPageFinds('map_x')).drafts.sort()).toEqual(['AAA', 'BBB']);
    // Cleared now that both are in the database.
    expect(localStorage.getItem(key('aaaa'))).toBe(null);
    expect(localStorage.getItem(key('bbbb'))).toBe(null);
    expect(await draftBytes()).toEqual([file('AAA'), file('BBB')]);
  });

  // Control (QA48: both kept): a second apart.
  it('a second apart, both come back', async () => {
    localStorage.setItem(key('aaaa'), file('AAA'));
    const later = JSON.stringify({ formatVersion: 79, metadata: { id: 'map_x', name: 'BBB', updatedAt: '2026-12-17T12:00:02.000Z' } });
    localStorage.setItem(key('bbbb'), later);
    expect((await whatAFreshPageFinds('map_x')).drafts.sort()).toEqual(['AAA', 'BBB']);
    expect(await draftBytes()).toEqual([file('AAA'), later]);
  });
});

// Lane B fix batch 2026-12-18, the fallback's leftovers (docs/MAPMAKER_SAVE_RECOVERY.md, "Fallback leftovers").
describe('the localStorage fallback, leftovers', () => {
  // (a) Two saves with the same updatedAt (one clock tick, or a clock set back) but different bytes: IndexedDB's check
  // compares the bytes too, the fallback's only the time, so a stale Save there writes over the other tab's.
  it('a fallback Save whose base has the stored time but other bytes is refused', async () => {
    vi.stubGlobal('indexedDB', undefined);
    const lib = await import('../src/localMaps.ts');
    await lib.initLocalMaps();
    const at = new Date().toISOString();
    const mine = JSON.stringify(await starter('map_x', 'Mine'));
    const theirs = JSON.stringify(await starter('map_x', 'Theirs, longer'));
    expect(await lib.writeLocalMap({ id: 'map_x', name: 'Theirs, longer', updatedAt: at }, theirs)).toBe(true);
    const r = await lib.saveLocalMapChecked({ id: 'map_x', name: 'Mine', updatedAt: new Date(Date.now() + 1000).toISOString() }, mine, { base: { updatedAt: at, bytes: theirs.length + 7 }, maxFormat: MAP_FORMAT_VERSION });
    expect(r).toMatchObject({ ok: false, reason: 'conflict' });
    expect(JSON.parse((await lib.readLocalMap('map_x'))!).metadata.name).toBe('Theirs, longer');
  });

  // Control: the same base with the stored bytes saves.
  it('a fallback Save whose base matches time and bytes saves', async () => {
    vi.stubGlobal('indexedDB', undefined);
    const lib = await import('../src/localMaps.ts');
    await lib.initLocalMaps();
    const at = new Date().toISOString();
    const theirs = JSON.stringify(await starter('map_x', 'Theirs'));
    expect(await lib.writeLocalMap({ id: 'map_x', name: 'Theirs', updatedAt: at }, theirs)).toBe(true);
    const mine = JSON.stringify(await starter('map_x', 'Mine'));
    const r = await lib.saveLocalMapChecked({ id: 'map_x', name: 'Mine', updatedAt: new Date(Date.now() + 1000).toISOString() }, mine, { base: { updatedAt: at, bytes: theirs.length }, maxFormat: MAP_FORMAT_VERSION });
    expect(r).toEqual({ ok: true });
  });

  // (b) MR05's guard read the format from the file's first 4096 characters: a newer file whose top-level
  // formatVersion comes later (a long description first, another writer's key order) read as no format, and an older
  // tab's Save wrote over it.
  it('a newer-format file whose formatVersion comes after 4096 characters is not saved over', async () => {
    const lib = await import('../src/localMaps.ts');
    await lib.initLocalMaps();
    const doc = await starter('map_x', 'Future');
    const at = new Date().toISOString();
    const { formatVersion: _f, ...rest } = doc as MapDocument & { formatVersion: number };
    const future = JSON.stringify({ ...rest, metadata: { ...doc.metadata, description: 'x'.repeat(5000), updatedAt: at }, formatVersion: MAP_FORMAT_VERSION + 1 });
    expect(future.indexOf('"formatVersion"')).toBeGreaterThan(4096);
    expect(await lib.writeLocalMap({ id: 'map_x', name: 'Future', updatedAt: at }, future)).toBe(true);
    const mine = JSON.stringify(await starter('map_x', 'Old tab'));
    const r = await lib.saveLocalMapChecked({ id: 'map_x', name: 'Old tab', updatedAt: new Date(Date.now() + 1000).toISOString() }, mine, { base: { updatedAt: at, bytes: future.length }, maxFormat: MAP_FORMAT_VERSION });
    expect(r).toMatchObject({ ok: false, reason: 'newer-format' });
    expect(await lib.readLocalMap('map_x')).toBe(future);
  });

  // (b) The format is the top-level key's, not a nested one's that comes first.
  it('the format read is the top-level one', async () => {
    const { formatVersionOf } = await import('../src/localMaps.ts');
    expect(formatVersionOf('{"metadata":{"name":"a \\"formatVersion\\": 1","formatVersion":1},"props":[{"formatVersion":2}],"formatVersion":9}')).toBe(9);
    expect(formatVersionOf(`{"metadata":{"description":"${'y'.repeat(9000)}"},"formatVersion":12}`)).toBe(12);
    expect(formatVersionOf('{"formatVersion": 3, "metadata": {}}')).toBe(3);
    expect(formatVersionOf('{"metadata":{"formatVersion":4}}')).toBe(null);
    expect(formatVersionOf('not json')).toBe(null);
  });
});

// ---------------------------------------------------------------- the fix's own cases (docs/MAPMAKER_SAVE_RECOVERY.md)

describe('since the fix', () => {
  it('two tabs saving in the other order: the stale Save asks, and Save as a copy leaves the other save as it is', async () => {
    const a = await tab(await starter('map_x', 'Alpha'));
    expect(await a.s.save()).toBe(true);
    vi.resetModules();
    const b = await tab(await starter('map_blank', 'Blank'));
    expect(await openSaved(b, 'map_x', 'Alpha')).toBe(true);
    await settle(5);
    b.rename('From B');
    expect(await b.s.save()).toBe(true);
    await settle(5);
    a.rename('From A');
    const saving = a.s.save();
    await asked(saving);
    expect(page.get('ed-ask-msg')!.textContent).toMatch(/saved somewhere else/);
    expect(answer('copy')).toBe(true);
    expect(await saving).toBe(true);
    expect(a.history.doc.metadata.id).not.toBe('map_x');
    expect(a.history.doc.metadata.name).toBe('From A copy');
    expect(a.s.isDirty()).toBe(false);
    // One undo step takes the copy's name and id back.
    a.history.undo();
    expect(a.history.doc.metadata.id).toBe('map_x');
    const found = await whatAFreshPageFinds('map_x');
    expect(found.saved).toBe('From B');
    expect(found.drafts).toEqual([]);
  });

  it('Cancel on a refused Save writes nothing and keeps the changes unsaved', async () => {
    const a = await tab(await starter('map_x', 'Alpha'));
    expect(await a.s.save()).toBe(true);
    vi.resetModules();
    const b = await tab(await starter('map_blank', 'Blank'));
    expect(await openSaved(b, 'map_x', 'Alpha')).toBe(true);
    await settle(5);
    a.rename('From A');
    expect(await a.s.save()).toBe(true);
    b.rename('From B');
    const saving = b.s.save();
    await asked(saving);
    expect(answer('cancel')).toBe(true);
    expect(await saving).toBe(false);
    expect(b.s.isDirty()).toBe(true);
    expect((await whatAFreshPageFinds('map_x')).saved).toBe('From A');
  });

  it('an import with an id of its own saves without asking', async () => {
    const t = await tab(await starter('map_x', 'Alpha'));
    expect(await t.s.save()).toBe(true);
    const r = await t.storage.importMapFile(new File([JSON.stringify(await starter('map_other', 'Imported'))], 'i.cmap.json'));
    if (!('map' in r)) throw new Error('import failed');
    expect(await t.s.leaveCurrent()).toBe(true);
    t.s.replaceDocument(r.map);
    expect(await t.s.save()).toBe(true);
    expect(page.get('ed-ask-dialog')?.open ?? false).toBe(false);
    expect((await whatAFreshPageFinds('map_other')).saved).toBe('Imported');
  });

  it('switching maps while a Save is held: the Save lands, the new map is left as it is', async () => {
    const t = await tab(await starter('map_x', 'Alpha'));
    expect(await t.s.save()).toBe(true);
    expect(await t.storage.saveToLibrary(await starter('map_o', 'Other'), true)).toBeTruthy();
    await settle(5);
    t.rename('Earlier');
    const release = holdWrites(LIBRARY);
    const saving = t.s.save();
    // Open… → Other while it saves (the map is still unsaved: its draft is kept first).
    const switching = t.s.leaveCurrent().then((ok) => ok && openSaved(t, 'map_o', 'Other'));
    await settle();
    release();
    expect(await saving).toBe(true);
    expect(await switching).toBe(true);
    await settle();
    expect(t.history.doc.metadata.name).toBe('Other');
    expect(t.s.isDirty()).toBe(false);
    expect(t.s.base?.updatedAt).toBe(t.lib.localMapEntry('map_o')!.updatedAt);
    expect((await whatAFreshPageFinds('map_x')).saved).toBe('Earlier');
  });

  it('a draft from before drafts had sessions comes back on a reload, and the Save that holds it clears it', async () => {
    const m = await starter('map_x', 'Alpha');
    const t = await tab(m);
    expect(await t.s.save()).toBe(true);
    await settle(5);
    // As an older build wrote it: keyed by the map id, no session.
    expect(await t.lib.writeDraftText('map_x', 'Old build draft', JSON.stringify({ ...t.history.doc, metadata: { ...t.history.doc.metadata, name: 'Old build draft' } }))).toBe(true);
    vi.resetModules();
    const again = await tab(await starter('map_blank', 'Blank'), t.session);
    expect(await again.s.resume({ id: 'map_x', name: 'Alpha' })).toBe(true);
    expect(again.history.doc.metadata.name).toBe('Old build draft');
    expect(again.s.isDirty()).toBe(true);
    expect(await again.s.save()).toBe(true);
    await settle();
    const found = await whatAFreshPageFinds('map_x');
    expect(found.saved).toBe('Old build draft');
    expect(found.drafts).toEqual([]);
  });

  it('a tab opening the same map twice keeps both sets of changes', async () => {
    const t = await tab(await starter('map_x', 'Alpha'));
    expect(await t.s.save()).toBe(true);
    expect(await t.storage.saveToLibrary(await starter('map_o', 'Other'), true)).toBeTruthy();
    t.rename('First edit');
    expect(await t.s.leaveCurrent()).toBe(true);
    expect(await openSaved(t, 'map_o', 'Other')).toBe(true);
    expect(await openSaved(t, 'map_x', 'Alpha')).toBe(true);
    t.rename('Second edit');
    t.s.flushDraft();
    expect(await t.s.draftWrites).toBe(true);
    expect((await whatAFreshPageFinds('map_x')).drafts.sort()).toEqual(['First edit', 'Second edit']);
  });

  it('says once when more than MAX_DRAFTS drafts are kept (none is dropped)', async () => {
    const t = await tab(await starter('map_x', 'Alpha'));
    for (let i = 0; i <= t.lib.MAX_DRAFTS; i++) expect(await t.lib.writeDraftText(`m${i}`, `M${i}`, JSON.stringify(await starter(`m${i}`, `M${i}`)))).toBe(true);
    t.rename('Edited');
    t.s.flushDraft();
    await t.s.draftWrites;
    t.rename('Edited again');
    t.s.flushDraft();
    await t.s.draftWrites;
    expect(t.toasts.filter((m) => /unsaved drafts are kept in Open/.test(m))).toHaveLength(1);
    expect(t.lib.listDraftEntries()).toHaveLength(t.lib.MAX_DRAFTS + 2);
  });

  it('a Save over a file that could not be opened keeps its bytes as a version (Export can still take them)', async () => {
    const t = await tab(await starter('map_x', 'Alpha'));
    expect(await t.s.save()).toBe(true);
    const files = idb.stores.get('files')!;
    const row = files.get('map_x') as { id: string; text: string };
    const broken = row.text.slice(0, 200);
    files.set('map_x', { ...row, text: broken });
    vi.resetModules();
    const again = await tab(await starter('map_blank', 'Blank'));
    expect(await openSaved(again, 'map_x', 'Alpha')).toBe(true);
    expect(again.toasts.at(-1)).toMatch(/can't be opened/);
    expect(await again.s.save()).toBe(true);
    const kept = again.lib.listVersions('map_x').find((v) => v.note);
    expect(kept?.note).toBe("couldn't be opened");
    expect(await again.lib.readVersionText(kept!.key)).toBe(broken);
  });
});

// MR06-W (GPT MASTER f47a1cde5, "MR06 · possible loss on write failure"): without the database, a draft is in the drafts
// list (A) and a different one only in the old autosave key (B). A Save of A, or A's deletion, rewrites the list and
// removes the autosave key; when the list's rewrite is refused (quota), B must still be there, byte for byte.
describe('the fallback drafts cleanup when the drafts list cannot be written', () => {
  let listRefused = false;
  const seed = async () => {
    const real = memoryStorage();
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
        if (listRefused && k === 'cs.editor.drafts') throw new Error('QuotaExceededError');
        real.setItem(k, v);
      },
    });
    vi.stubGlobal('indexedDB', undefined);
    listRefused = false;
    const a = JSON.stringify(await starter('map_x', 'Draft A'));
    const b = JSON.stringify(await starter('map_y', 'Draft B, only in the autosave'));
    const t0 = Date.now() - 60_000;
    localStorage.setItem('cs.editor.drafts', `[{"map":${a},"savedAt":"${new Date(t0).toISOString()}","doc":"a","editRev":1}]`);
    localStorage.setItem('cs.editor.autosave', `{"map":${b},"savedAt":"${new Date(t0 + 1000).toISOString()}"}`);
    vi.resetModules();
    const lib = await import('../src/localMaps.ts');
    await lib.initLocalMaps();
    expect(lib.listDraftEntries().map((d) => d.name).sort()).toEqual(['Draft A', 'Draft B, only in the autosave']);
    return { lib, a, b };
  };
  const bAfterReload = async () => {
    listRefused = false;
    vi.resetModules();
    const lib = await import('../src/localMaps.ts');
    await lib.initLocalMaps();
    return lib.readDraftText('map_y');
  };

  it('a Save of A whose drafts-list rewrite is refused keeps B', async () => {
    const { lib, a, b } = await seed();
    listRefused = true;
    const saved = await lib.saveLocalMapChecked({ id: 'map_x', name: 'Draft A', updatedAt: new Date().toISOString() }, a, { base: null, maxFormat: 99999, draft: { key: 'map_x~a', editRev: 1 } });
    expect(saved).toEqual({ ok: true });
    expect(await bAfterReload()).toBe(b);
  });

  it('deleting A when the drafts-list rewrite is refused keeps B', async () => {
    const { lib, b } = await seed();
    listRefused = true;
    await lib.deleteDraft('map_x~a');
    expect(await bAfterReload()).toBe(b);
  });

  it('control: with the list writable, a Save of A clears A and keeps B', async () => {
    const { lib, a, b } = await seed();
    expect(await lib.saveLocalMapChecked({ id: 'map_x', name: 'Draft A', updatedAt: new Date().toISOString() }, a, { base: null, maxFormat: 99999, draft: { key: 'map_x~a', editRev: 1 } })).toEqual({ ok: true });
    expect(await bAfterReload()).toBe(b);
    const again = await import('../src/localMaps.ts');
    expect(again.listDraftEntries().map((d) => d.name)).toEqual(['Draft B, only in the autosave']);
  });
});

// MR06-LD (the lead's conditions, 20 Dec): of two old drafts of one map left at the very same time, the second is kept
// under `<id>~legacy-<n>`; Open… shows it as its own draft and says what it is, and the fallback's cleanup keeps it.
describe('two old drafts of one map at the same time', () => {
  const seedTie = async () => {
    const at = '2026-12-20T09:00:00.000Z';
    const one = { map: await starter('map_x', 'Tie one'), savedAt: at };
    const two = { map: await starter('map_x', 'Tie two'), savedAt: at };
    localStorage.setItem('cs.editor.drafts', JSON.stringify([one]));
    localStorage.setItem('cs.editor.autosave', JSON.stringify(two));
  };

  it('Open… lists both, the second saying it is another unsaved copy an older MapMaker left', async () => {
    await seedTie();
    const t = await tab(await starter('map_other', 'Other'));
    t.s.openDialog();
    const rows = page.get('ed-library')!.children.map((li) => li.children.map((b) => b.innerHTML).join(' '));
    const one = rows.find((r) => r.includes('Tie one'));
    const two = rows.find((r) => r.includes('Tie two'));
    expect(one).toBeDefined();
    expect(two).toMatch(/another unsaved copy an older MapMaker left at the same moment/);
    expect(one).not.toMatch(/older MapMaker/);
  });

  it('without the library, a Save of the first keeps the second, after a reload too', async () => {
    vi.stubGlobal('indexedDB', undefined);
    await seedTie();
    vi.resetModules();
    const lib = await import('../src/localMaps.ts');
    await lib.initLocalMaps();
    const keys = lib.listDraftEntries().map((d) => d.key).sort();
    expect(keys).toEqual(['map_x', 'map_x~legacy-2']);
    const text = (await lib.readDraftText('map_x'))!;
    expect(await lib.saveLocalMapChecked({ id: 'map_x', name: 'Tie one', updatedAt: new Date().toISOString() }, text, { base: null, maxFormat: 99999, draft: { key: 'map_x~doc', editRev: 1, adopted: { key: 'map_x', savedAt: '2026-12-20T09:00:00.000Z' } } })).toEqual({ ok: true });
    vi.resetModules();
    const again = await import('../src/localMaps.ts');
    await again.initLocalMaps();
    expect(again.listDraftEntries().map((d) => d.key)).toEqual(['map_x~legacy-2']);
    expect(JSON.parse((await again.readDraftText('map_x~legacy-2'))!).metadata.name).toBe('Tie two');
  });
});
