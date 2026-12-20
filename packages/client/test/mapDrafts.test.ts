import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EditHistory, type MapDocument } from '@tiletrigger/shared';
import { freshBrowser, memoryIndexedDb } from './memoryIndexedDb.ts';

/**
 * MapMaker's drafts and versions (MapMaker phase 0, docs/MAPMAKER_PARTS.md): drafts in IndexedDB with the library
 * (localMaps.ts), moved in once from localStorage and read from there until the move is written; a write that fails is
 * said in a toast; each Save kept as a version (the last 10), restored as an undoable edit.
 */
// (MapSaving's Open… lists the built-in maps: none here.)
vi.mock('../src/mapIndex.ts', () => ({ MAP_INDEX: [], loadBuiltInMap: async () => null, isBuiltInMap: () => false }));
vi.mock('../src/publishedMaps.ts', () => ({ publishedMaps: async () => new Map(), builtInNewerThanPublished: async () => false }));

const draftMap = (id: string, name: string) => ({ metadata: { id, name }, entities: [] });

let idb: ReturnType<typeof memoryIndexedDb>;
beforeEach(() => {
  idb = memoryIndexedDb();
  freshBrowser(idb);
});

describe('drafts in IndexedDB', () => {
  // (Rule 8 of docs/MAPMAKER_SAVE_RECOVERY.md: past MAX_DRAFTS none is dropped any more; MapMaker says so instead.)
  it('writes one draft without reading the others, lists them newest first, and drops none past MAX_DRAFTS', async () => {
    const lib = await import('../src/localMaps.ts');
    await lib.initLocalMaps();
    for (let i = 0; i < lib.MAX_DRAFTS + 3; i++) {
      vi.setSystemTime(new Date(Date.UTC(2026, 11, 1, 10, i)));
      expect(await lib.writeDraftText(`map_${i}`, `Map ${i}`, JSON.stringify(draftMap(`map_${i}`, `Map ${i}`)))).toBe(true);
    }
    vi.useRealTimers();
    const list = lib.listDraftEntries();
    expect(list).toHaveLength(lib.MAX_DRAFTS + 3);
    expect(list[0]!.id).toBe(`map_${lib.MAX_DRAFTS + 2}`);
    expect(list.some((d) => d.id === 'map_0')).toBe(true);
    // The list never holds a file; the file is read on its own.
    expect(list.every((d) => !('text' in d))).toBe(true);
    expect(JSON.parse((await lib.readDraftText('map_4'))!).metadata.name).toBe('Map 4');
    // A write is its own two rows (list and file), whatever the number of drafts: nothing else is read or rewritten.
    const before = idb.writes.count;
    await lib.writeDraftText('map_4', 'Map 4', JSON.stringify(draftMap('map_4', 'Map 4 again')));
    expect(idb.writes.count - before).toBe(2);
    await lib.deleteDraft('map_4');
    expect(lib.listDraftEntries().some((d) => d.id === 'map_4')).toBe(false);
    expect(await lib.readDraftText('map_4')).toBe(null);
    // A reload: the list comes back from the database.
    vi.resetModules();
    const again = await import('../src/localMaps.ts');
    await again.initLocalMaps();
    expect(again.listDraftEntries()).toHaveLength(lib.MAX_DRAFTS + 2);
  });

  it("moves localStorage's drafts in once (the old autosave too), into a database an older build made", async () => {
    idb.asVersion1();
    localStorage.setItem('cs.editor.drafts', JSON.stringify([{ map: draftMap('a', 'Alpha'), savedAt: '2026-11-20T10:00:00.000Z' }]));
    localStorage.setItem('cs.editor.autosave', JSON.stringify({ map: draftMap('b', 'Beta'), savedAt: '2026-11-21T10:00:00.000Z' }));
    const lib = await import('../src/localMaps.ts');
    await lib.initLocalMaps();
    expect(idb.version()).toBe(2);
    expect(lib.listDraftEntries().map((d) => d.name)).toEqual(['Beta', 'Alpha']);
    expect(JSON.parse((await lib.readDraftText('a'))!).metadata.name).toBe('Alpha');
    expect(localStorage.getItem('cs.editor.drafts')).toBe(null);
    expect(localStorage.getItem('cs.editor.autosave')).toBe(null);
    expect(idb.stores.get('draftFiles')!.size).toBe(2);
  });

  // MR06 verify B (2026-12-20, case m): both old keys holding a draft of one map, the autosave the newer. The drafts list
  // was read first and won whatever its time; the move then removed both keys, so the newer edit was gone.
  for (const withDb of [true, false]) {
    it(`of two old drafts of one map, the newer is the one kept (${withDb ? 'moved into IndexedDB' : 'without IndexedDB'})`, async () => {
      if (!withDb) vi.stubGlobal('indexedDB', undefined);
      localStorage.setItem('cs.editor.drafts', JSON.stringify([{ map: draftMap('x', 'List draft (older)'), savedAt: '2026-12-20T09:00:00.000Z' }]));
      localStorage.setItem('cs.editor.autosave', JSON.stringify({ map: draftMap('x', 'Autosave (newer)'), savedAt: '2026-12-20T09:05:00.000Z' }));
      const lib = await import('../src/localMaps.ts');
      await lib.initLocalMaps();
      expect(lib.listDraftEntries().filter((d) => d.id === 'x').map((d) => d.name)).toEqual(['Autosave (newer)']);
      expect(JSON.parse((await lib.readDraftText('x'))!).metadata.name).toBe('Autosave (newer)');
      if (!withDb) return;
      vi.resetModules();
      const again = await import('../src/localMaps.ts');
      await again.initLocalMaps();
      expect(JSON.parse((await again.readDraftText('x'))!).metadata.name).toBe('Autosave (newer)');
    });
  }

  it('of two entries of one map in the old drafts list, the newer is kept wherever it is listed', async () => {
    localStorage.setItem('cs.editor.drafts', JSON.stringify([{ map: draftMap('x', 'Older'), savedAt: '2026-12-20T09:00:00.000Z' }, { map: draftMap('x', 'Newer'), savedAt: '2026-12-20T09:05:00.000Z' }]));
    const lib = await import('../src/localMaps.ts');
    await lib.initLocalMaps();
    expect(JSON.parse((await lib.readDraftText('x'))!).metadata.name).toBe('Newer');
  });

  // MR06-LD (2026-12-20, GPT "preserve uncertain bytes"): two old drafts of one map with the very same time and different
  // bytes give no order: both are kept (one was dropped, the first read winning). The same bytes twice stay one draft.
  for (const withDb of [true, false])
    for (const where of ['list and autosave', 'two in the list'])
      it(`of two old drafts of one map at the same time, both are kept (${where}, ${withDb ? 'moved into IndexedDB' : 'without IndexedDB'})`, async () => {
        if (!withDb) vi.stubGlobal('indexedDB', undefined);
        const at = '2026-12-20T09:00:00.000Z';
        const one = { map: draftMap('x', 'One'), savedAt: at };
        const two = { map: draftMap('x', 'Two'), savedAt: at };
        if (where === 'two in the list') localStorage.setItem('cs.editor.drafts', JSON.stringify([one, two]));
        else (localStorage.setItem('cs.editor.drafts', JSON.stringify([one])), localStorage.setItem('cs.editor.autosave', JSON.stringify(two)));
        const lib = await import('../src/localMaps.ts');
        await lib.initLocalMaps();
        const names = async (L: typeof lib) => (await Promise.all(L.listDraftEntries().filter((d) => d.id === 'x').map(async (d) => JSON.parse((await L.readDraftText(d.key ?? d.id))!).metadata.name as string))).sort();
        expect(await names(lib)).toEqual(['One', 'Two']);
        vi.resetModules();
        const again = await import('../src/localMaps.ts');
        await again.initLocalMaps();
        expect(await names(again)).toEqual(['One', 'Two']);
      });

  // (The lead's condition: an older build reading the stores must find the kept copy. Without IndexedDB nothing is moved,
  // so the page that finds the tie writes it at once, under its own key, as an older build's drafts list reads it.)
  it('without IndexedDB, a page that finds two old drafts at the same time writes both into the drafts list at once', async () => {
    vi.stubGlobal('indexedDB', undefined);
    const at = '2026-12-20T09:00:00.000Z';
    localStorage.setItem('cs.editor.drafts', JSON.stringify([{ map: draftMap('x', 'One'), savedAt: at }]));
    localStorage.setItem('cs.editor.autosave', JSON.stringify({ map: draftMap('x', 'Two'), savedAt: at }));
    const lib = await import('../src/localMaps.ts');
    await lib.initLocalMaps();
    const list = JSON.parse(localStorage.getItem('cs.editor.drafts')!) as { map: { metadata: { name: string } }; doc?: string }[];
    expect(list.map((d) => [d.map.metadata.name, d.doc ?? null])).toEqual([['One', null], ['Two', 'legacy-2']]);
    expect(localStorage.getItem('cs.editor.autosave')).toBe(null);
  });

  // MR06-LD across stores (GPT MASTER, 20 Dec: "a tie across two stores remains untested"): IndexedDB already holds a
  // draft of the map at the very same time as a localStorage draft with other bytes (an older tab's fallback write).
  // Neither is newer, so neither may go: both are listed and read, after a reload too, and discarding one keeps the
  // other. The controls: the same bytes stay one draft; a newer localStorage copy is the one kept, as before.
  for (const kind of ['other bytes', 'the same bytes', 'a newer fallback copy'] as const)
    it(`a localStorage draft at the same time as IndexedDB's copy of that map: ${kind}`, async () => {
      const at = new Date('2026-12-20T09:00:00.000Z');
      const first = await import('../src/localMaps.ts');
      await first.initLocalMaps();
      vi.setSystemTime(at);
      expect(await first.writeDraftText('x', 'In IndexedDB', JSON.stringify(draftMap('x', 'In IndexedDB')))).toBe(true);
      vi.useRealTimers();
      const fallback = kind === 'the same bytes' ? draftMap('x', 'In IndexedDB') : draftMap('x', 'In localStorage');
      const savedAt = kind === 'a newer fallback copy' ? '2026-12-20T09:00:00.001Z' : at.toISOString();
      localStorage.setItem('cs.editor.drafts', JSON.stringify([{ map: fallback, savedAt }]));
      vi.resetModules();
      const lib = await import('../src/localMaps.ts');
      await lib.initLocalMaps();
      const names = async (L: typeof lib) => (await Promise.all(L.listDraftEntries().filter((d) => d.id === 'x').map(async (d) => JSON.parse((await L.readDraftText(d.key ?? d.id))!).metadata.name as string))).sort();
      const want = kind === 'other bytes' ? ['In IndexedDB', 'In localStorage'] : kind === 'the same bytes' ? ['In IndexedDB'] : ['In localStorage'];
      expect(await names(lib)).toEqual(want);
      vi.resetModules();
      const again = await import('../src/localMaps.ts');
      await again.initLocalMaps();
      expect(await names(again)).toEqual(want);
      if (kind !== 'other bytes') return;
      // Discarding one keeps the other, after a reload too.
      await again.deleteDraft(again.listDraftEntries().find((d) => d.name === 'In IndexedDB')!.key ?? 'x');
      expect(await names(again)).toEqual(['In localStorage']);
      vi.resetModules();
      const third = await import('../src/localMaps.ts');
      await third.initLocalMaps();
      expect(await names(third)).toEqual(['In localStorage']);
    });

  // MR06-X's further cases (GPT MASTER 20 Dec: "add an unreadable record, refused write and intervening edit").
  for (const kind of ['IndexedDB file unreadable at the move', 'the move refused, then allowed', 'an edit of the map between'] as const)
    it(`a same-time draft in both stores, other bytes: ${kind}`, async () => {
      let refuseWrites = false;
      let refuseReads = false;
      const gated = memoryIndexedDb({ abortIf: (names, mode) => (mode === 'readwrite' ? refuseWrites : refuseReads && names.includes('draftFiles')) });
      freshBrowser(gated);
      const at = new Date('2026-12-20T09:00:00.000Z');
      const first = await import('../src/localMaps.ts');
      await first.initLocalMaps();
      vi.setSystemTime(at);
      expect(await first.writeDraftText('x', 'In IndexedDB', JSON.stringify(draftMap('x', 'In IndexedDB')))).toBe(true);
      vi.useRealTimers();
      localStorage.setItem('cs.editor.drafts', JSON.stringify([{ map: draftMap('x', 'In localStorage'), savedAt: at.toISOString() }]));
      const names = async (L: typeof first) => (await Promise.all(L.listDraftEntries().filter((d) => d.id === 'x').map(async (d) => JSON.parse((await L.readDraftText(d.key ?? d.id)) ?? 'null')?.metadata?.name ?? `(unreadable ${d.key})`))).sort();
      const load = async () => {
        vi.resetModules();
        const L = await import('../src/localMaps.ts');
        await L.initLocalMaps();
        return L;
      };
      if (kind === 'IndexedDB file unreadable at the move') {
        refuseReads = true;
        await load();
        refuseReads = false;
        expect(await names(await load())).toEqual(['In IndexedDB', 'In localStorage']);
      } else if (kind === 'the move refused, then allowed') {
        refuseWrites = true;
        const L = await load();
        expect(await names(L)).toEqual(['In IndexedDB', 'In localStorage']);
        expect(localStorage.getItem('cs.editor.drafts')).not.toBe(null);
        refuseWrites = false;
        const M = await load();
        expect(await names(M)).toEqual(['In IndexedDB', 'In localStorage']);
        expect(localStorage.getItem('cs.editor.drafts')).toBe(null);
      } else {
        // The move refused; the map edited in this tab (its draft written once writes go through); the fallback copy stays.
        refuseWrites = true;
        const L = await load();
        refuseWrites = false;
        expect(await L.writeDraftText('x', 'In IndexedDB', JSON.stringify(draftMap('x', 'Edited')))).toBe(true);
        expect(await names(L)).toEqual(['Edited', 'In localStorage']);
        expect(await names(await load())).toEqual(['Edited', 'In localStorage']);
      }
    });

  // MR06-DUP (the lead, 20 Dec 20:48; docs/core-feel/2026-12-20-mr06-interrupted.md): a load that wrote the drafts and
  // closed before removing the old keys. The next load read the same-time copy again as a tie and kept it a second time
  // under the next key (`~legacy-3`, the same bytes). It is one draft; a copy with other bytes is still kept.
  for (const path of ['no IndexedDB', 'IndexedDB'] as const)
    for (const third of [false, true])
      it(`after an interrupted cleanup (${path}), a re-read same-time copy stays one draft${third ? '; other bytes are still kept' : ''}`, async () => {
        if (path === 'no IndexedDB') vi.stubGlobal('indexedDB', undefined);
        const at = new Date('2026-12-20T09:00:00.000Z');
        const names = async (L: typeof import('../src/localMaps.ts')) =>
          (await Promise.all(L.listDraftEntries().filter((d) => d.id === 'x').map(async (d) => JSON.parse((await L.readDraftText(d.key ?? d.id))!).metadata.name as string))).sort();
        const load = async () => {
          vi.resetModules();
          const L = await import('../src/localMaps.ts');
          await L.initLocalMaps();
          return L;
        };
        if (path === 'IndexedDB') {
          const first = await load();
          vi.setSystemTime(at);
          expect(await first.writeDraftText('x', 'In IndexedDB', JSON.stringify(draftMap('x', 'In IndexedDB')))).toBe(true);
          vi.useRealTimers();
          localStorage.setItem('cs.editor.drafts', JSON.stringify([{ map: draftMap('x', 'Other'), savedAt: at.toISOString() }]));
        } else {
          localStorage.setItem('cs.editor.drafts', JSON.stringify([{ map: draftMap('x', 'One'), savedAt: at.toISOString() }]));
          localStorage.setItem('cs.editor.autosave', JSON.stringify({ map: draftMap('x', 'Other'), savedAt: at.toISOString() }));
        }
        // The interrupted load: removing the old keys does nothing.
        const remove = localStorage.removeItem.bind(localStorage);
        const spy = vi.spyOn(localStorage, 'removeItem').mockImplementation((k: string) => {
          if (!/^cs\.editor\.(drafts|autosave)$/.test(k)) remove(k);
        });
        const want = path === 'IndexedDB' ? ['In IndexedDB', 'Other'] : ['One', 'Other'];
        expect(await names(await load())).toEqual(want);
        spy.mockRestore();
        if (third) {
          // Another tab's copy at that time, other bytes, arrives before the next load: kept as well.
          localStorage.setItem('cs.editor.autosave', JSON.stringify({ map: draftMap('x', 'Third'), savedAt: at.toISOString() }));
          want.push('Third');
          want.sort();
        }
        expect(await names(await load())).toEqual(want);
        expect(await names(await load())).toEqual(want);
        // The old autosave key a re-read copy came from goes once the list holds it.
        expect(localStorage.getItem('cs.editor.autosave')).toBe(null);
      });

  it('the same old draft in both keys stays one draft', async () => {
    const same = { map: draftMap('x', 'Same'), savedAt: '2026-12-20T09:00:00.000Z' };
    localStorage.setItem('cs.editor.drafts', JSON.stringify([same]));
    localStorage.setItem('cs.editor.autosave', JSON.stringify(same));
    const lib = await import('../src/localMaps.ts');
    await lib.initLocalMaps();
    expect(lib.listDraftEntries().filter((d) => d.id === 'x').map((d) => d.name)).toEqual(['Same']);
  });

  it('keeps reading localStorage drafts when the move is refused, and a refused write says false', async () => {
    const failing = memoryIndexedDb({ failWrites: true });
    freshBrowser(failing);
    localStorage.setItem('cs.editor.drafts', JSON.stringify([{ map: draftMap('a', 'Alpha'), savedAt: '2026-11-20T10:00:00.000Z' }]));
    const lib = await import('../src/localMaps.ts');
    await lib.initLocalMaps();
    expect(lib.listDraftEntries().map((d) => d.name)).toEqual(['Alpha']);
    expect(JSON.parse((await lib.readDraftText('a'))!).metadata.name).toBe('Alpha');
    expect(localStorage.getItem('cs.editor.drafts')).not.toBe(null);
    expect(await lib.writeDraftText('c', 'Gamma', '{}')).toBe(false);
    expect(lib.listDraftEntries().some((d) => d.id === 'c')).toBe(false);
  });

  it('keeps drafts in localStorage without IndexedDB', async () => {
    freshBrowser(undefined);
    const lib = await import('../src/localMaps.ts');
    await lib.initLocalMaps();
    expect(await lib.writeDraftText('a', 'Alpha', JSON.stringify(draftMap('a', 'Alpha')))).toBe(true);
    expect(JSON.parse(localStorage.getItem('cs.editor.drafts')!)[0].map.metadata.name).toBe('Alpha');
    expect(lib.listDraftEntries().map((d) => d.id)).toEqual(['a']);
    await lib.deleteDraft('a');
    expect(lib.listDraftEntries()).toEqual([]);
  });
});

describe('versions', () => {
  it('keeps the last 10 saves of each map, newest first, and drops them with the map', async () => {
    const lib = await import('../src/localMaps.ts');
    await lib.initLocalMaps();
    for (let i = 0; i < 12; i++) {
      const at = new Date(Date.UTC(2026, 11, 1, 10, i)).toISOString();
      expect(await lib.writeLocalMapVersion({ id: 'm', name: `Save ${i}`, updatedAt: at }, JSON.stringify({ n: i }))).toBe(true);
    }
    await lib.writeLocalMapVersion({ id: 'other', name: 'Other', updatedAt: '2026-12-01T00:00:00.000Z' }, '{}');
    const v = lib.listVersions('m');
    expect(v).toHaveLength(lib.VERSIONS_KEPT);
    expect(v[0]!.name).toBe('Save 11');
    expect(v[9]!.name).toBe('Save 2');
    expect(JSON.parse((await lib.readVersionText(v[3]!.key))!).n).toBe(8);
    expect(idb.stores.get('versionFiles')!.size).toBe(11);
    // The map itself is the last save.
    expect(JSON.parse((await lib.readLocalMap('m'))!).n).toBe(11);
    await lib.deleteLocalMap('m');
    expect(lib.listVersions('m')).toEqual([]);
    expect(lib.listVersions('other')).toHaveLength(1);
    expect(idb.stores.get('versionFiles')!.size).toBe(1);
  });

  it('keeps nothing when the save is refused (the map and its version are one write)', async () => {
    const failing = memoryIndexedDb({ failWrites: true });
    freshBrowser(failing);
    const lib = await import('../src/localMaps.ts');
    await lib.initLocalMaps();
    expect(await lib.writeLocalMapVersion({ id: 'm', name: 'M', updatedAt: '2026-12-01T00:00:00.000Z' }, '{}')).toBe(false);
    expect(lib.listVersions('m')).toEqual([]);
    expect(lib.hasLocalMap('m')).toBe(false);
  });
});

describe("MapMaker's saving", () => {
  /** MapSaving on a stand-in for the editor: a real history, a toast that is recorded. */
  async function saving(doc: MapDocument) {
    vi.stubGlobal('window', { setTimeout, clearTimeout, addEventListener: () => {} });
    vi.stubGlobal('sessionStorage', localStorage);
    const { MapSaving } = await import('../src/editor/mapSaving.ts');
    const history = new EditHistory(doc);
    const toasts: [string, boolean][] = [];
    const app = {
      history,
      get doc() {
        return history.doc;
      },
      toast: (t: string, bad = false) => void toasts.push([t, bad]),
      run: (label: string, cmd: Parameters<EditHistory['execute']>[1]) => (history.execute(label, cmd), true),
      topBar: { updateTopBar: () => {} },
    };
    const s = new MapSaving(app as never);
    return { s, app, history, toasts };
  }

  const map = async (name: string): Promise<MapDocument> => {
    const { starterMap } = await import('../src/editor/newMapSetup.ts');
    const m = starterMap(null);
    return { ...m, metadata: { ...m.metadata, id: 'map_x', name } };
  };

  it('says once when a draft write fails, and again only after one has gone through', async () => {
    const failing = memoryIndexedDb({ failWrites: true });
    freshBrowser(failing);
    const { s, history, toasts } = await saving(await map('Fails'));
    history.execute('Rename', { kind: 'setMetadata', before: { name: 'Fails' }, after: { name: 'Fails 2' } });
    s.flushDraft();
    await s.draftWrites;
    s.flushDraft();
    await s.draftWrites;
    expect(toasts.filter(([, bad]) => bad)).toHaveLength(1);
    expect(toasts[0]![0]).toMatch(/Couldn't keep a draft.*Save or Export/);
  });

  it('writes the draft of a changed map, and Save keeps a version a Restore brings back as one undo step', async () => {
    const { s, history, toasts } = await saving(await map('First'));
    const lib = await import('../src/localMaps.ts');
    await lib.initLocalMaps();
    expect(await s.save()).toBe(true);
    history.execute('Rename', { kind: 'setMetadata', before: { name: 'First' }, after: { name: 'Second' } });
    s.flushDraft();
    expect(await s.draftWrites).toBe(true);
    expect(lib.listDraftEntries().map((d) => d.name)).toEqual(['Second']);
    await new Promise((r) => setTimeout(r, 5));
    expect(await s.save()).toBe(true);
    expect(lib.listDraftEntries()).toEqual([]);
    const versions = lib.listVersions('map_x');
    expect(versions.map((v) => v.name)).toEqual(['Second', 'First']);
    // Restore the first save: an edit (the map is changed, not saved), undone in one step.
    const revision = history.revision;
    expect(await s.restoreVersion(versions[1]!.key, 'map_x')).toBe(true);
    expect(history.doc.metadata.name).toBe('First');
    expect(history.revision).toBe(revision + 1);
    expect(s.isDirty()).toBe(true);
    expect(toasts.at(-1)![0]).toMatch(/Undo takes it back/);
    history.undo();
    expect(history.doc.metadata.name).toBe('Second');
    // Nothing was written over: the saved map is still the last save.
    expect(JSON.parse((await lib.readLocalMap('map_x'))!).metadata.name).toBe('Second');
  });
});
