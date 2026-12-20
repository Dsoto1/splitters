import { beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryIndexedDb, memoryStorage } from './memoryIndexedDb.ts';

/**
 * The local map library (localMaps.ts): IndexedDB, the move from the old localStorage library, and localStorage when
 * there is no IndexedDB. A small in-memory IndexedDB stands in for the browser's (the calls localMaps.ts makes).
 */
const mapText = (id: string, name: string) => JSON.stringify({ metadata: { id, name, updatedAt: '2026-11-01T10:00:00.000Z', supportedModes: ['core.tdm'], recommendedPlayers: { min: 2, max: 12 } } });

beforeEach(() => {
  vi.resetModules();
  vi.stubGlobal('localStorage', memoryStorage());
  vi.stubGlobal('navigator', {});
});

describe('local map library', () => {
  it('keeps many maps in IndexedDB, well past what localStorage holds, and reads them back', async () => {
    const idb = memoryIndexedDb();
    vi.stubGlobal('indexedDB', idb);
    const lib = await import('../src/localMaps.ts');
    await lib.initLocalMaps();
    expect(lib.localMapsInDatabase()).toBe(true);
    // 40 maps of 300 KB (the median size): 12 MB, more than localStorage's 5-10 MB.
    const big = 'x'.repeat(300_000);
    for (let i = 0; i < 40; i++) expect(await lib.writeLocalMap({ id: `map_${i}`, name: `Map ${i}`, updatedAt: new Date(Date.UTC(2026, 10, 1, 0, i)).toISOString() }, big + i)).toBe(true);
    expect(lib.listLocalMaps()).toHaveLength(40);
    expect(lib.listLocalMaps()[0]!.id).toBe('map_39');
    expect(await lib.readLocalMap('map_7')).toBe(`${big}7`);
    // The list and the files are apart: the list never holds a file.
    expect([...idb.stores.get('meta')!.values()].every((e) => !('text' in (e as object)))).toBe(true);
    await lib.deleteLocalMap('map_7');
    expect(lib.hasLocalMap('map_7')).toBe(false);
    expect(await lib.readLocalMap('map_7')).toBe(null);
    // Opened again (a reload): the list comes back from the database.
    vi.resetModules();
    const again = await import('../src/localMaps.ts');
    await again.initLocalMaps();
    expect(again.listLocalMaps()).toHaveLength(39);
  });

  it('moves the old localStorage library in once, with what a map card needs', async () => {
    localStorage.setItem('cs.maps.index', JSON.stringify([{ id: 'old_one', name: 'Old One', updatedAt: '2026-10-01T00:00:00.000Z' }]));
    localStorage.setItem('cs.map.old_one', mapText('old_one', 'Old One'));
    vi.stubGlobal('indexedDB', memoryIndexedDb());
    const lib = await import('../src/localMaps.ts');
    await lib.initLocalMaps();
    const [e] = lib.listLocalMaps();
    expect(e).toMatchObject({ id: 'old_one', name: 'Old One', modes: ['core.tdm'], recommendedPlayers: { min: 2, max: 12 } });
    expect(await lib.readLocalMap('old_one')).toBe(mapText('old_one', 'Old One'));
    expect(localStorage.getItem('cs.maps.index')).toBe(null);
    expect(localStorage.getItem('cs.map.old_one')).toBe(null);
  });

  it('keeps the old library where it is when the move is refused, and a refused save says so', async () => {
    localStorage.setItem('cs.maps.index', JSON.stringify([{ id: 'old_one', name: 'Old One', updatedAt: '2026-10-01T00:00:00.000Z' }]));
    localStorage.setItem('cs.map.old_one', mapText('old_one', 'Old One'));
    vi.stubGlobal('indexedDB', memoryIndexedDb({ failWrites: true }));
    const lib = await import('../src/localMaps.ts');
    await lib.initLocalMaps();
    expect(lib.hasLocalMap('old_one')).toBe(true);
    expect(await lib.readLocalMap('old_one')).toContain('Old One');
    expect(localStorage.getItem('cs.map.old_one')).not.toBe(null);
    expect(await lib.writeLocalMap({ id: 'new_one', name: 'New', updatedAt: '2026-11-01T00:00:00.000Z' }, '{}')).toBe(false);
    expect(lib.hasLocalMap('new_one')).toBe(false);
  });

  it('uses localStorage without IndexedDB', async () => {
    vi.stubGlobal('indexedDB', undefined);
    const lib = await import('../src/localMaps.ts');
    await lib.initLocalMaps();
    expect(lib.localMapsInDatabase()).toBe(false);
    expect(await lib.writeLocalMap({ id: 'a_map', name: 'A', updatedAt: '2026-11-01T00:00:00.000Z' }, '{"m":1}')).toBe(true);
    // (Each save under a key of its own, named by the list, since docs/MAPMAKER_SAVE_RECOVERY.md: MR06.)
    const [listed] = JSON.parse(localStorage.getItem('cs.maps.index')!) as { id: string; key: string }[];
    expect(listed!.id).toBe('a_map');
    expect(localStorage.getItem(listed!.key)).toBe('{"m":1}');
    expect(await lib.readLocalMap('a_map')).toBe('{"m":1}');
  });
});

// MR05 (GPT QA48 18 Dec 13:18 UTC): a write token on each library entry (LocalMapEntry.rev), new with every write; a
// checked Save also refuses when its base and the stored copy have different tokens. The lead's conditions (19 Dec):
// no database version, store or index change; every mixed case; the token only adds refusals; no token in map files.
describe('MR05: the write token', () => {
  const at = '2026-12-19T12:00:00.000Z';
  const text = (name: string) => JSON.stringify({ formatVersion: 79, metadata: { id: 'map_r', name, updatedAt: at } });
  const entry = (name: string) => ({ id: 'map_r', name, updatedAt: at });
  type Lib = typeof import('../src/localMaps.ts');
  /** The stored copy written by an older build (no token): its row or index entry without one. */
  function olderBuildWrote(idb: ReturnType<typeof memoryIndexedDb> | null) {
    if (idb) {
      const row = idb.stores.get('meta')!.get('map_r') as Record<string, unknown>;
      delete row.rev;
      return;
    }
    const list = JSON.parse(localStorage.getItem('cs.maps.index')!) as Record<string, unknown>[];
    for (const e of list) delete e.rev;
    localStorage.setItem('cs.maps.index', JSON.stringify(list));
  }
  async function open(withDb: boolean): Promise<{ lib: Lib; idb: ReturnType<typeof memoryIndexedDb> | null }> {
    const idb = withDb ? memoryIndexedDb() : null;
    vi.stubGlobal('indexedDB', idb ?? undefined);
    const lib = await import('../src/localMaps.ts');
    await lib.initLocalMaps();
    return { lib, idb };
  }
  const save = (lib: Lib, name: string, base: import('../src/localMaps.ts').SaveBase | null) => lib.saveLocalMapChecked(entry(name), text(name), { base, maxFormat: 79 });
  const name = async (lib: Lib) => (JSON.parse((await lib.readLocalMap('map_r'))!) as { metadata: { name: string } }).metadata.name;

  for (const withDb of [true, false]) {
    const store = withDb ? 'IndexedDB' : 'the localStorage fallback';
    it(`${store}: each write a new token; the same token saves, another (same time and size) is refused`, async () => {
      const { lib } = await open(withDb);
      expect(await save(lib, 'Rev AA', null)).toEqual({ ok: true });
      const first = lib.localMapEntry('map_r')!;
      expect(first.rev).toEqual(expect.any(String));
      expect(await save(lib, 'Rev BB', { updatedAt: first.updatedAt, bytes: first.bytes, rev: first.rev })).toEqual({ ok: true });
      const second = lib.localMapEntry('map_r')!;
      expect(second.rev).not.toBe(first.rev);
      expect(second.bytes).toBe(first.bytes);
      // A stale base: same time, same size, the first token.
      const r = await save(lib, 'Rev CC', { updatedAt: first.updatedAt, bytes: first.bytes, rev: first.rev });
      expect(r.ok).toBe(false);
      expect(r.ok ? null : r.reason).toBe('conflict');
      expect(await name(lib)).toBe('Rev BB');
      // Replace still writes over it, as before.
      expect((await lib.saveLocalMapChecked(entry('Rev DD'), text('Rev DD'), { base: { updatedAt: first.updatedAt, bytes: first.bytes, rev: first.rev }, replace: true, maxFormat: 79 })).ok).toBe(true);
    });

    it(`${store}: an older build's write (no token) is asked about by a base with one; a base without one goes by time and size`, async () => {
      const { lib, idb } = await open(withDb);
      expect(await save(lib, 'Rev AA', null)).toEqual({ ok: true });
      const first = lib.localMapEntry('map_r')!;
      // An older build saved over it in the same second, the same size, with no token. MR06-L: a base with a token asks
      // (every write here gives one, so a copy without one was not the one it started from); Replace still writes.
      olderBuildWrote(idb);
      vi.resetModules();
      const again = await import('../src/localMaps.ts');
      await again.initLocalMaps();
      expect(again.localMapEntry('map_r')!.rev).toBeUndefined();
      const asked = await save(again, 'Rev BB', { updatedAt: first.updatedAt, bytes: first.bytes, rev: first.rev });
      expect(asked.ok ? null : asked.reason).toBe('conflict');
      expect(await name(again)).toBe('Rev AA');
      expect((await again.saveLocalMapChecked(entry('Rev BB'), text('Rev BB'), { base: { updatedAt: first.updatedAt, bytes: first.bytes, rev: first.rev }, replace: true, maxFormat: 79 })).ok).toBe(true);
      // A base with no token (an edit opened by an older build, or from before) against a copy with one: time and size.
      const now = again.localMapEntry('map_r')!;
      expect(now.rev).toEqual(expect.any(String));
      expect(await save(again, 'Rev CC', { updatedAt: now.updatedAt, bytes: now.bytes })).toEqual({ ok: true });
      // And the token never lets through what time and size refuse.
      const r = await save(again, 'Rev DD', { updatedAt: '2026-12-19T11:00:00.000Z', bytes: now.bytes, rev: again.localMapEntry('map_r')!.rev });
      expect(r.ok).toBe(false);
    });

    it(`${store}: the map file carries no token (Export and publishing take the file)`, async () => {
      const { lib } = await open(withDb);
      expect(await save(lib, 'Rev AA', null)).toEqual({ ok: true });
      expect(await lib.readLocalMap('map_r')).toBe(text('Rev AA'));
    });
  }

  it('no database version, store or index change: an older build opens the database a newer one wrote, without an upgrade', async () => {
    const { lib, idb } = await open(true);
    expect(await save(lib, 'Rev AA', null)).toEqual({ ok: true });
    expect(idb!.version()).toBe(2);
    expect([...idb!.stores.keys()].sort()).toEqual(['draftFiles', 'draftMeta', 'files', 'meta', 'versionFiles', 'versionMeta']);
    // An older build asks for version 2 too: no upgrade, and its rows read as before (one more field it doesn't read).
    let upgraded = false;
    const req = idb!.open('tiletrigger-maps', 2) as { onupgradeneeded?: () => void; onsuccess?: () => void };
    req.onupgradeneeded = () => void (upgraded = true);
    await new Promise<void>((r) => (req.onsuccess = () => r()));
    expect(upgraded).toBe(false);
    const row = idb!.stores.get('meta')!.get('map_r') as Record<string, unknown>;
    expect(Object.keys(row).sort()).toEqual(['bytes', 'formatVersion', 'id', 'name', 'rev', 'updatedAt']);
  });
});
