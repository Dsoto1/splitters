/**
 * Your own maps, kept in this browser (docs/COMMUNITY_MAPS.md, decision 1: local saving is unlimited). They live in
 * IndexedDB, whose quota is a share of the disk (hundreds of MB or more), not localStorage's 5-10 MB (about 15 maps of
 * the median size). Nothing is uploaded: Export and Import move maps between browsers as files.
 *
 * The list of maps (id, name, when saved, size, what a map card needs) is held in memory, so it reads synchronously; a
 * map's file is read when it's opened. Writes update the list at once and reach the database a moment later. Where
 * IndexedDB is missing or refused (some private windows, tests), the maps stay in localStorage as before.
 *
 * The library before this (localStorage `cs.maps.index` and `cs.map.<id>`) is moved into IndexedDB once, the first time
 * the page opens it, and removed from localStorage once the move has been written.
 *
 * The same database keeps MapMaker's unsaved drafts (one per map, the rolling autosave) and each map's last
 * VERSIONS_KEPT saves (Open… → Versions…), each as a list in memory and files read when opened (MapMaker phase 0,
 * docs/MAPMAKER_PARTS.md). Drafts were in localStorage before (`cs.editor.drafts`): moved in once, read from there
 * until the move is written.
 */

import type { MatchDefaults } from '@tiletrigger/shared';

/** A saved map as the lists show it (no map file read). */
export interface LocalMapEntry {
  id: string;
  name: string;
  updatedAt: string;
  /** The file's size in characters. */
  bytes?: number;
  description?: string;
  author?: string;
  recommendedPlayers?: { min: number; max: number };
  /** The modes the map can be played in, as saved (a map card's tags). */
  modes?: string[];
  /** Its match defaults (v76, map/matchDefaults.ts), as saved: what Custom match starts from on it. */
  matchDefaults?: MatchDefaults;
}

const DB_NAME = 'tiletrigger-maps';
/** 1: the library; 2: drafts and versions beside it. */
const DB_VERSION = 2;
/** The list (card fields only) and the files, apart: opening the library reads the list, never every file. */
const META = 'meta';
const FILES = 'files';
/** Unsaved drafts (by map id) and saved versions (by VersionEntry.key): lists and files apart, as the library's. */
const DRAFT_META = 'draftMeta';
const DRAFT_FILES = 'draftFiles';
const VERSION_META = 'versionMeta';
const VERSION_FILES = 'versionFiles';
const STORES = [META, FILES, DRAFT_META, DRAFT_FILES, VERSION_META, VERSION_FILES];
/** Drafts kept (the oldest goes past this): one per map with unsaved changes. */
export const MAX_DRAFTS = 10;
/** Saves kept per map (Open… → Versions…). */
export const VERSIONS_KEPT = 10;
/** MapMaker's drafts in localStorage, before IndexedDB (and the fallback without it): `[{ map, savedAt }]`. */
const LEGACY_DRAFTS = 'cs.editor.drafts';
/** The single rolling autosave before drafts: moved in as a draft once. */
const LEGACY_AUTOSAVE = 'cs.editor.autosave';
const LEGACY_INDEX = 'cs.maps.index';
const legacyKey = (id: string) => `cs.map.${id}`;

interface Row extends LocalMapEntry {
  text: string;
}

/** An unsaved draft as Open… lists it (no file read). */
export interface DraftEntry {
  id: string;
  name: string;
  savedAt: string;
  bytes: number;
}

/** A saved version of a map (one Save), as Versions… lists it. */
export interface VersionEntry {
  /** `<map id> <savedAt>`. */
  key: string;
  id: string;
  name: string;
  savedAt: string;
  bytes: number;
}

let index = new Map<string, LocalMapEntry>();
let drafts = new Map<string, DraftEntry>();
let versions = new Map<string, VersionEntry>();
let db: IDBDatabase | null = null;
let ready: Promise<void> | null = null;
/** Writes not yet in the database (a read in between gets the newest text). */
const pending = new Map<string, string | null>();

function lsGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function lsSet(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function lsRemove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    /* storage unavailable */
  }
}

/** The localStorage library (before IndexedDB, and the fallback without it). */
function legacyIndex(): LocalMapEntry[] {
  try {
    const list = JSON.parse(lsGet(LEGACY_INDEX) ?? '[]') as LocalMapEntry[];
    return Array.isArray(list) ? list.filter((e) => e && typeof e.id === 'string') : [];
  } catch {
    return [];
  }
}

/** What a card needs, read from a map file's JSON without loading it (the move from localStorage). */
function entryFromText(id: string, text: string, fallback?: LocalMapEntry): LocalMapEntry {
  try {
    const m = (JSON.parse(text) as { metadata?: Record<string, unknown> }).metadata ?? {};
    const str = (v: unknown) => (typeof v === 'string' ? v : undefined);
    const rp = m.recommendedPlayers as { min?: unknown; max?: unknown } | undefined;
    return {
      id,
      name: str(m.name) ?? fallback?.name ?? id,
      updatedAt: str(m.updatedAt) ?? fallback?.updatedAt ?? new Date(0).toISOString(),
      bytes: text.length,
      ...(str(m.description) ? { description: str(m.description) } : {}),
      ...(str(m.author) ? { author: str(m.author) } : {}),
      ...(rp && typeof rp.min === 'number' && typeof rp.max === 'number' ? { recommendedPlayers: { min: rp.min, max: rp.max } } : {}),
      ...(Array.isArray(m.supportedModes) ? { modes: m.supportedModes.filter((x): x is string => typeof x === 'string') } : {}),
    };
  } catch {
    return { id, name: fallback?.name ?? id, updatedAt: fallback?.updatedAt ?? new Date(0).toISOString(), bytes: text.length };
  }
}

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const have = req.result.objectStoreNames;
        for (const name of STORES) if (!have.contains(name)) req.result.createObjectStore(name, { keyPath: name === VERSION_META || name === VERSION_FILES ? 'key' : 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

type Stores = Record<string, IDBObjectStore>;

function tx<T>(mode: IDBTransactionMode, run: (meta: IDBObjectStore, files: IDBObjectStore, all: Stores) => IDBRequest<T> | void, names: readonly string[] = [META, FILES]): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    if (!db) return reject(new Error('no database'));
    try {
      const t = db.transaction([...names], mode);
      const all: Stores = Object.fromEntries(names.map((n) => [n, t.objectStore(n)]));
      const req = run(all[names[0]!]!, all[names[1] ?? names[0]!]!, all);
      t.oncomplete = () => resolve(req ? req.result : undefined);
      t.onerror = () => reject(t.error ?? new Error('storage failed'));
      t.onabort = () => reject(t.error ?? new Error('storage refused'));
    } catch (e) {
      reject(e as Error);
    }
  });
}

/**
 * Open the library (once; later calls wait for the same). Call before the lists are read: the main menu does as the
 * page starts. Never fails: without IndexedDB, the localStorage library is used.
 */
export function initLocalMaps(): Promise<void> {
  ready ??= (async () => {
    db = await openDb();
    if (!db) {
      index = new Map(legacyIndex().map((e) => [e.id, e]));
      return;
    }
    let rows: LocalMapEntry[] = [];
    try {
      rows = ((await tx('readonly', (meta) => meta.getAll())) as LocalMapEntry[] | undefined) ?? [];
    } catch {
      rows = [];
    }
    index = new Map(rows.map((e) => [e.id, e]));
    try {
      const d = ((await tx('readonly', (m) => m.getAll(), [DRAFT_META])) as DraftEntry[] | undefined) ?? [];
      drafts = new Map(d.map((e) => [e.id, e]));
      const v = ((await tx('readonly', (m) => m.getAll(), [VERSION_META])) as VersionEntry[] | undefined) ?? [];
      versions = new Map(v.map((e) => [e.key, e]));
    } catch {
      /* none readable: listed empty */
    }
    await moveLegacyDrafts();
    // The move from localStorage: maps the database doesn't have yet go in, then leave localStorage.
    const legacy = legacyIndex();
    if (!legacy.length) return;
    const moved: Row[] = [];
    for (const e of legacy) {
      const text = lsGet(legacyKey(e.id));
      if (!text || index.has(e.id)) continue;
      moved.push({ ...entryFromText(e.id, text, e), text });
    }
    try {
      if (moved.length) await tx('readwrite', (meta, files) => void moved.forEach(({ text, ...e }) => (meta.put(e), files.put({ id: e.id, text }))));
      for (const r of moved) {
        const { text: _t, ...e } = r;
        index.set(e.id, e);
      }
      for (const e of legacy) lsRemove(legacyKey(e.id));
      lsRemove(LEGACY_INDEX);
    } catch {
      // Not moved (quota, a refused write): they stay in localStorage, listed from there, and the move is tried next time.
      for (const r of moved) {
        const { text: _t, ...e } = r;
        index.set(e.id, e);
        pending.set(e.id, r.text);
      }
    }
  })();
  return ready;
}

/** Whether the maps are in IndexedDB (false: localStorage, with its few MB). */
export function localMapsInDatabase(): boolean {
  return !!db;
}

/** Your saved maps, newest first. */
export function listLocalMaps(): LocalMapEntry[] {
  return [...index.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function hasLocalMap(id: string): boolean {
  return index.has(id);
}

/** A saved map's file, or null. */
export async function readLocalMap(id: string): Promise<string | null> {
  await initLocalMaps();
  if (pending.has(id)) return pending.get(id) ?? null;
  if (!db) return lsGet(legacyKey(id));
  try {
    const row = (await tx('readonly', (_m, files) => files.get(id))) as { text: string } | undefined;
    return row?.text ?? lsGet(legacyKey(id));
  } catch {
    return lsGet(legacyKey(id));
  }
}

let askedPersist = false;

/** Save a map's file under `entry.id`. The list shows it at once; resolves false if storage refused it. */
export async function writeLocalMap(entry: LocalMapEntry, text: string, also?: (all: Stores) => void): Promise<boolean> {
  await initLocalMaps();
  const row: Row = { ...entry, bytes: text.length, text };
  const { text: _t, ...listed } = row;
  const before = index.get(entry.id);
  index.set(entry.id, listed);
  if (!db) {
    const ok = lsSet(legacyKey(entry.id), text) && lsSet(LEGACY_INDEX, JSON.stringify(listLocalMaps()));
    if (!ok) before ? index.set(entry.id, before) : index.delete(entry.id);
    return ok;
  }
  // Ask the browser to keep the library when the disk runs low (it may say no; nothing changes then).
  if (!askedPersist) {
    askedPersist = true;
    void navigator.storage?.persist?.().catch(() => false);
  }
  pending.set(entry.id, text);
  try {
    await tx('readwrite', (meta, files, all) => void (meta.put(listed), files.put({ id: entry.id, text }), also?.(all)), also ? [META, FILES, VERSION_META, VERSION_FILES] : [META, FILES]);
    if (pending.get(entry.id) === text) pending.delete(entry.id);
    return true;
  } catch {
    if (pending.get(entry.id) === text) pending.delete(entry.id);
    before ? index.set(entry.id, before) : index.delete(entry.id);
    return false;
  }
}

/** Remove a saved map. */
export async function deleteLocalMap(id: string): Promise<void> {
  await initLocalMaps();
  index.delete(id);
  lsRemove(legacyKey(id));
  if (!db) return void lsSet(LEGACY_INDEX, JSON.stringify(listLocalMaps()));
  pending.set(id, null);
  // (Its versions go with it.)
  const gone = listVersions(id).map((v) => v.key);
  for (const k of gone) versions.delete(k);
  try {
    await tx('readwrite', (meta, files, all) => void (meta.delete(id), files.delete(id), gone.forEach((k) => (all[VERSION_META]!.delete(k), all[VERSION_FILES]!.delete(k)))), [META, FILES, VERSION_META, VERSION_FILES]);
  } catch {
    /* gone from the list; the row is tried again at the next delete */
  } finally {
    if (pending.get(id) === null) pending.delete(id);
  }
}

// ---------------------------------------------------------------- drafts (MapMaker's rolling autosave)

/** Drafts in localStorage (before IndexedDB, a move not yet written, or no IndexedDB): `[{ map, savedAt }]`, untrusted. */
function legacyDrafts(): { id: string; name: string; savedAt: string; text: string }[] {
  const out: { id: string; name: string; savedAt: string; text: string }[] = [];
  const add = (d: unknown) => {
    const r = d as { map?: { metadata?: { id?: unknown; name?: unknown } }; savedAt?: unknown } | null;
    const id = r?.map?.metadata?.id;
    if (typeof id !== 'string' || out.some((o) => o.id === id)) return;
    const name = typeof r!.map!.metadata!.name === 'string' ? (r!.map!.metadata!.name as string) : id;
    out.push({ id, name, savedAt: typeof r!.savedAt === 'string' ? r!.savedAt : new Date(0).toISOString(), text: JSON.stringify(r!.map) });
  };
  try {
    const list = JSON.parse(lsGet(LEGACY_DRAFTS) ?? '[]') as unknown;
    if (Array.isArray(list)) list.forEach(add);
  } catch {
    /* unreadable */
  }
  try {
    const one = lsGet(LEGACY_AUTOSAVE);
    if (one) add(JSON.parse(one));
  } catch {
    /* unreadable */
  }
  return out;
}

/** Drafts still in localStorage (their move not written yet): listed and read from there, so none is lost. */
let legacyLeft: Map<string, { id: string; name: string; savedAt: string; text: string }> = new Map();

/** The move of localStorage's drafts into the database, once (at init): newer than the database's copy, or absent there. */
async function moveLegacyDrafts(): Promise<void> {
  const legacy = legacyDrafts();
  if (!legacy.length) return;
  const moving = legacy.filter((d) => !drafts.has(d.id) || drafts.get(d.id)!.savedAt < d.savedAt);
  try {
    if (moving.length)
      await tx('readwrite', (_a, _b, all) => void moving.forEach(({ text, ...e }) => (all[DRAFT_META]!.put({ ...e, bytes: text.length }), all[DRAFT_FILES]!.put({ id: e.id, text }))), [DRAFT_META, DRAFT_FILES]);
    for (const { text, ...e } of moving) drafts.set(e.id, { ...e, bytes: text.length });
    lsRemove(LEGACY_DRAFTS);
    lsRemove(LEGACY_AUTOSAVE);
  } catch {
    // Not moved (quota, a refused write): read from localStorage meanwhile; the move is tried at the next page load.
    legacyLeft = new Map(moving.map((d) => [d.id, d]));
  }
}

/** Unsaved drafts, newest first (no file read). */
export function listDraftEntries(): DraftEntry[] {
  const all = new Map(drafts);
  for (const [id, d] of db ? legacyLeft : new Map(legacyDrafts().map((d) => [d.id, d]))) if (!all.has(id) || all.get(id)!.savedAt < d.savedAt) all.set(id, { id, name: d.name, savedAt: d.savedAt, bytes: d.text.length });
  return [...all.values()].sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

/** A draft's file (the map document's JSON), or null. */
export async function readDraftText(id: string): Promise<string | null> {
  await initLocalMaps();
  const left = (db ? legacyLeft : new Map(legacyDrafts().map((d) => [d.id, d]))).get(id);
  if (!db || (left && (!drafts.has(id) || drafts.get(id)!.savedAt < left.savedAt))) return left?.text ?? null;
  try {
    const row = (await tx('readonly', (f) => f.get(id), [DRAFT_FILES])) as { text: string } | undefined;
    return row?.text ?? null;
  } catch {
    return null;
  }
}

/**
 * Keep a map's unsaved changes as its draft (one per map; the oldest past MAX_DRAFTS go). One row written: no other
 * draft is read. Resolves false when storage refused it (MapMaker says so).
 */
export async function writeDraftText(id: string, name: string, text: string): Promise<boolean> {
  await initLocalMaps();
  const entry: DraftEntry = { id, name, savedAt: new Date().toISOString(), bytes: text.length };
  if (!db) {
    // Without IndexedDB: localStorage, as before (a few drafts).
    const rest = legacyDrafts().filter((d) => d.id !== id);
    const list = [{ ...entry, text }, ...rest].slice(0, 5).map((d) => `{"map":${d.text},"savedAt":${JSON.stringify(d.savedAt)}}`);
    return lsSet(LEGACY_DRAFTS, `[${list.join(',')}]`);
  }
  const before = drafts.get(id);
  drafts.set(id, entry);
  legacyLeft.delete(id);
  const drop = [...drafts.values()].sort((a, b) => b.savedAt.localeCompare(a.savedAt)).slice(MAX_DRAFTS).map((d) => d.id);
  try {
    await tx(
      'readwrite',
      (_a, _b, all) => {
        all[DRAFT_META]!.put(entry);
        all[DRAFT_FILES]!.put({ id, text });
        for (const k of drop) (all[DRAFT_META]!.delete(k), all[DRAFT_FILES]!.delete(k));
      },
      [DRAFT_META, DRAFT_FILES],
    );
    for (const k of drop) drafts.delete(k);
    return true;
  } catch {
    if (drafts.get(id) === entry) before ? drafts.set(id, before) : drafts.delete(id);
    return false;
  }
}

/** Drop a map's draft (saved, or its changes thrown away on purpose). */
export async function deleteDraft(id: string): Promise<void> {
  await initLocalMaps();
  if (legacyLeft.delete(id) || !db) {
    const rest = legacyDrafts().filter((d) => d.id !== id);
    if (rest.length) lsSet(LEGACY_DRAFTS, `[${rest.map((d) => `{"map":${d.text},"savedAt":${JSON.stringify(d.savedAt)}}`).join(',')}]`);
    else lsRemove(LEGACY_DRAFTS);
    lsRemove(LEGACY_AUTOSAVE);
  }
  if (!db || !drafts.has(id)) return;
  drafts.delete(id);
  try {
    await tx('readwrite', (_a, _b, all) => void (all[DRAFT_META]!.delete(id), all[DRAFT_FILES]!.delete(id)), [DRAFT_META, DRAFT_FILES]);
  } catch {
    /* gone from the list; the row is tried again at the next delete */
  }
}

// ---------------------------------------------------------------- versions (the last saves of each map)

/** A map's kept saves, newest first (none without IndexedDB). */
export function listVersions(id: string): VersionEntry[] {
  return [...versions.values()].filter((v) => v.id === id).sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

/** A version's file, or null. */
export async function readVersionText(key: string): Promise<string | null> {
  await initLocalMaps();
  if (!db) return null;
  try {
    const row = (await tx('readonly', (f) => f.get(key), [VERSION_FILES])) as { text: string } | undefined;
    return row?.text ?? null;
  } catch {
    return null;
  }
}

/**
 * Save a map's file and keep it as a version too (MapMaker's Save): the map, the version and dropping the oldest past
 * VERSIONS_KEPT are one write, all or none. Without IndexedDB: saved as writeLocalMap, no version.
 */
export async function writeLocalMapVersion(entry: LocalMapEntry, text: string): Promise<boolean> {
  await initLocalMaps();
  if (!db) return writeLocalMap(entry, text);
  const v: VersionEntry = { key: `${entry.id} ${entry.updatedAt}`, id: entry.id, name: entry.name, savedAt: entry.updatedAt, bytes: text.length };
  const drop = [v, ...listVersions(entry.id).filter((x) => x.key !== v.key)].slice(VERSIONS_KEPT).map((x) => x.key);
  const ok = await writeLocalMap(entry, text, (all) => {
    all[VERSION_META]!.put(v);
    all[VERSION_FILES]!.put({ key: v.key, text });
    for (const k of drop) (all[VERSION_META]!.delete(k), all[VERSION_FILES]!.delete(k));
  });
  if (ok) {
    versions.set(v.key, v);
    for (const k of drop) versions.delete(k);
  }
  return ok;
}
