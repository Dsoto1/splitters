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
 *
 * Keeping every copy (docs/MAPMAKER_SAVE_RECOVERY.md; GPT audit MR01-MR06): drafts belong to an editing session (a
 * MapMaker tab; one row per document it edits, keyed `<map id>~<document>`); a Save is one checked write (the stored copy must still be the one the
 * edit started from, and in a format this build reads) that also clears the draft it covered; no draft is dropped
 * without a word; the localStorage fallback writes each save under a new key and its move back keeps a differing copy.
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
  /** The file's map format version (written by each save since the recovery fix; missing: read the file). */
  formatVersion?: number;
  /** The localStorage fallback: the key holding this map's file (each save a new one); missing: `cs.map.<id>`. */
  key?: string;
  /** Its match defaults (v78, map/matchDefaults.ts), as saved: what Custom match starts from on it. */
  matchDefaults?: MatchDefaults;
  /**
   * A token new with every write of the file (MR05; none: written before it, or by an older build): a checked Save goes
   * by it as well as time and size, which two saves in one clock second of the same length share.
   */
  rev?: string;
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
/** Drafts past this many are not dropped (no work goes without a word): MapMaker says so and offers to clear old ones. */
export const MAX_DRAFTS = 10;
/** Saves kept per map (Open… → Versions…). */
export const VERSIONS_KEPT = 10;
/** MapMaker's drafts in localStorage, before IndexedDB (and the fallback without it): `[{ map, savedAt }]`. */
const LEGACY_DRAFTS = 'cs.editor.drafts';
/** The single rolling autosave before drafts: moved in as a draft once. */
const LEGACY_AUTOSAVE = 'cs.editor.autosave';
const LEGACY_INDEX = 'cs.maps.index';
const legacyKey = (id: string) => `cs.map.${id}`;
/**
 * Maps a tab without IndexedDB deleted, for another tab's move (or an IndexedDB page soon after) to delete too:
 * `[{ id, updatedAt, bytes?, rev?, at }]`, untrusted. A delete during a move can't otherwise be told from a move that already
 * retired the file (both: no file, no entry). Kept 10 minutes (`DELETED_KEEP_MS`); `cs.maps.` is not a map file's prefix.
 */
const LEGACY_DELETED = 'cs.maps.deleted';
const DELETED_KEEP_MS = 10 * 60_000;

interface Row extends LocalMapEntry {
  text: string;
}

/** The saved copy an edit started from (its row's updatedAt, size and write token). */
export interface SaveBase {
  updatedAt: string;
  bytes?: number;
  rev?: string;
}

/** A new write token (LocalMapEntry.rev). */
const newRev = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

/**
 * Whether the stored copy is no longer the one an edit started from (`base`; null: none, a new map): another time or
 * size, or (MR05) another write token. A base with a token finding a copy without one: an older build wrote over it
 * (every write here gives one, and a copy keeps its token when it moves), so it moved (MR06-L; asked, not overwritten).
 * A base without one (a copy from before tokens, a draft an older build made) goes by time and size, as before.
 */
function movedFrom(stored: LocalMapEntry, base: SaveBase | null, storedBytes = stored.bytes): boolean {
  if (!base || stored.updatedAt !== base.updatedAt) return true;
  if (base.bytes !== undefined && storedBytes !== undefined && storedBytes !== base.bytes) return true;
  return base.rev !== undefined && stored.rev !== base.rev;
}

/** An unsaved draft as Open… lists it (no file read). */
export interface DraftEntry {
  /** The row's key: `<map id>~<document>` (a draft from before the recovery fix: the map id). */
  key: string;
  /** The map's id. */
  id: string;
  name: string;
  savedAt: string;
  bytes: number;
  /** The editing session (MapMaker tab) it belongs to; none: from before sessions, or recovered. */
  session?: string;
  /** The saved copy the edit started from (none: a new map, an import, a template). */
  base?: SaveBase | null;
  /** The document it is a draft of (`<page>:<n>`: MapSaving.docTag), and the edit's history revision there. */
  doc?: string;
  editRev?: number;
  /** Why it is here when it isn't a tab's draft (a copy recovered from the localStorage fallback). */
  note?: string;
}

/** Who writes a draft: the session, the document and the edit (MapSaving). */
export interface DraftOwner {
  session: string;
  base: SaveBase | null;
  doc: string;
  editRev: number;
}

/** A draft's row key: one per map and document being edited (a tab opening the same map twice keeps both). */
export const draftKey = (id: string, doc: string) => `${id}~${doc}`;

/** A saved version of a map (one Save), as Versions… lists it. */
export interface VersionEntry {
  /** `<map id> <savedAt>`. */
  key: string;
  id: string;
  name: string;
  savedAt: string;
  bytes: number;
  /** Why it is kept besides being a save ("couldn't be opened": the bytes of a save replaced after it failed to open). */
  note?: string;
}

/** What a checked save (MapMaker's Save) is told: the copy it started from, and what it may write over. */
export interface SaveCheck {
  /** The saved copy the edit started from; null: none (a new map, an import, a template). */
  base: SaveBase | null;
  /** Write over whatever is stored (the maker chose Replace): its versions stay. Never over a newer format. */
  replace?: boolean;
  /** This build's map format version: a stored file in a newer one is never written over. */
  maxFormat: number;
  /**
   * The draft this save covers (`key`: this document's), cleared in the same write when it is no newer than the save
   * (`editRev`); and the draft this document was opened from (`adopted`), cleared when it is still as it was opened.
   */
  draft?: { key: string; editRev: number; adopted?: { key: string; savedAt: string } };
  /** Keep the stored file's bytes as a version first (it couldn't be opened: MapMaker opened a version instead). */
  keepStored?: boolean;
}

/** A checked save's outcome: written, or refused (nothing written) and why. `stored`: the copy that is there. */
export type SaveResult = { ok: true } | { ok: false; reason: 'storage' | 'conflict' | 'newer-format'; stored?: LocalMapEntry };

let index = new Map<string, LocalMapEntry>();
/** Drafts by row key (`<map id>~<session>`, or a map id for a draft from before sessions). */
let drafts = new Map<string, DraftEntry>();
let versions = new Map<string, VersionEntry>();
let db: IDBDatabase | null = null;
let ready: Promise<void> | null = null;
/** Writes not yet in the database (a read in between gets the newest text). */
const pending = new Map<string, string | null>();

/** Other tabs say when they wrote (cards and drafts listed fresh sooner; correctness never depends on it). */
let channel: BroadcastChannel | null = null;
const changeListeners = new Set<() => void>();

/** Called when another tab changed the library (after the lists were read again). */
export function onLocalMapsChanged(f: () => void): () => void {
  changeListeners.add(f);
  return () => changeListeners.delete(f);
}

function announce(): void {
  try {
    channel?.postMessage('changed');
  } catch {
    /* no other tabs told: they read the lists again when Open… opens */
  }
}

function listenToOtherTabs(): void {
  if (channel || typeof BroadcastChannel === 'undefined') return;
  try {
    channel = new BroadcastChannel('tiletrigger-maps');
    (channel as unknown as { unref?: () => void }).unref?.();
    channel.onmessage = () => void refreshLocalMaps().then((changed) => changed && changeListeners.forEach((f) => f()));
  } catch {
    channel = null;
  }
}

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

/** The localStorage key holding a fallback map's file. */
const fileKey = (e: { id: string; key?: string }) => (typeof e.key === 'string' && e.key.startsWith(legacyKey(e.id)) ? e.key : legacyKey(e.id));

type FallbackDelete = { id: string; updatedAt: string; bytes?: number; rev?: string; at: number };

/** The fallback deletes still kept (younger than DELETED_KEEP_MS). */
function fallbackDeletes(): FallbackDelete[] {
  try {
    const v = JSON.parse(lsGet(LEGACY_DELETED) ?? '[]') as unknown;
    if (!Array.isArray(v)) return [];
    const now = Date.now();
    return v.filter((d): d is FallbackDelete => !!d && typeof d.id === 'string' && typeof d.updatedAt === 'string' && typeof d.at === 'number' && d.at <= now && now - d.at < DELETED_KEEP_MS && (d.bytes === undefined || typeof d.bytes === 'number') && (d.rev === undefined || typeof d.rev === 'string'));
  } catch {
    return [];
  }
}

/**
 * A map file's format version: its JSON's top-level `formatVersion`, found by a scan that skips strings and nested
 * values without parsing the file (null: none found). Wherever it sits: MR05's guard once read only the first 4096
 * characters, so a newer file with a long description first read as no format and was written over.
 */
export function formatVersionOf(text: string): number | null {
  let depth = 0;
  let key: string | null = null;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c === 34 /* " */) {
      const start = i + 1;
      for (i = start; i < text.length && text.charCodeAt(i) !== 34; i++) if (text.charCodeAt(i) === 92 /* \ */) i++;
      // A top-level string is a key when a colon follows it.
      if (depth === 1) key = text.slice(start, i);
    } else if (c === 123 /* { */ || c === 91 /* [ */) depth++;
    else if (c === 125 /* } */ || c === 93 /* ] */) {
      if (--depth <= 0) return null;
    } else if (c === 58 /* : */ && depth === 1 && key === 'formatVersion') {
      const m = /^\s*(\d+)/.exec(text.slice(i + 1, i + 40));
      return m ? Number(m[1]) : null;
    } else if (c === 44 /* , */) key = null;
  }
  return null;
}

/** What a card needs, read from a map file's JSON without loading it (the move from localStorage). */
function entryFromText(id: string, text: string, fallback?: LocalMapEntry): LocalMapEntry {
  const format = formatVersionOf(text);
  try {
    const doc = JSON.parse(text) as { metadata?: Record<string, unknown>; matchDefaults?: unknown };
    const m = doc.metadata ?? {};
    const defaults = doc.matchDefaults && typeof doc.matchDefaults === 'object' ? (doc.matchDefaults as MatchDefaults) : fallback?.matchDefaults;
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
      ...(format !== null ? { formatVersion: format } : {}),
      ...(defaults ? { matchDefaults: defaults } : {}),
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

/** A draft as the database holds it: keyed by `id` (the row key), the map's id in `mapId` (none: a draft from before sessions). */
type DraftRow = Omit<DraftEntry, 'key' | 'id'> & { id: string; mapId?: string };

const draftFromRow = ({ id, mapId, ...rest }: DraftRow): DraftEntry => ({ ...rest, key: id, id: mapId ?? id });
const draftRow = ({ key, id, ...rest }: DraftEntry): DraftRow => ({ ...rest, id: key, mapId: id });

/** The lists from the database (cards, drafts, versions; no file read). */
async function readLists(): Promise<void> {
  let rows: LocalMapEntry[] = [];
  try {
    rows = ((await tx('readonly', (meta) => meta.getAll())) as LocalMapEntry[] | undefined) ?? [];
  } catch {
    rows = [];
  }
  const next = new Map(rows.map((e) => [e.id, e]));
  // Writes in flight (listed at once) stay listed as written.
  for (const [id, text] of pending) {
    const mine = index.get(id);
    if (text === null) next.delete(id);
    else if (mine) next.set(id, mine);
  }
  // Maps whose move from localStorage isn't written yet stay listed from there.
  for (const e of legacyIndex()) if (!next.has(e.id) && index.has(e.id)) next.set(e.id, index.get(e.id)!);
  index = next;
  try {
    const d = ((await tx('readonly', (m) => m.getAll(), [DRAFT_META])) as DraftRow[] | undefined) ?? [];
    drafts = new Map(d.map((r) => draftFromRow(r)).map((e) => [e.key, e]));
    const v = ((await tx('readonly', (m) => m.getAll(), [VERSION_META])) as VersionEntry[] | undefined) ?? [];
    versions = new Map(v.map((e) => [e.key, e]));
  } catch {
    /* none readable: listed as they were */
  }
}

/**
 * Open the library (once; later calls wait for the same). Call before the lists are read: the main menu does as the
 * page starts. Never fails: without IndexedDB, the localStorage library is used.
 */
export function initLocalMaps(): Promise<void> {
  ready ??= (async () => {
    db = await openDb();
    listenToOtherTabs();
    if (!db) {
      index = new Map(legacyIndex().map((e) => [e.id, e]));
      // (MR06-LD: a same-time tie found in place is written at once under its own key, so an older build reading the
      // drafts list finds both; and the autosave key goes only once that took: keepLegacyDrafts.)
      const all = legacyDrafts();
      if (legacyTieRead) keepLegacyDrafts(all);
      return;
    }
    await readLists();
    await moveLegacyDrafts();
    await moveLegacyLibrary();
    await honourFallbackDeletes();
  })();
  return ready;
}

/**
 * Read the lists again (another tab may have saved): Open… does as it opens. Resolves whether the cards changed.
 */
export async function refreshLocalMaps(): Promise<boolean> {
  await initLocalMaps();
  const before = JSON.stringify([listLocalMaps(), listDraftEntries()]);
  if (!db) index = new Map(legacyIndex().map((e) => [e.id, e]));
  else await readLists();
  return JSON.stringify([listLocalMaps(), listDraftEntries()]) !== before;
}

/**
 * A recovered file's own tag in its draft's key: its localStorage key and a hash of its bytes (FNV-1a), so each file is
 * its own draft, and the same file found again is the same draft.
 */
function sourceTag(key: string, text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return `${key.slice(legacyKey('').length)} ${(h >>> 0).toString(36)}`;
}

/** An unlisted map file younger than this (by its key's time) may be another tab's write not listed yet: left alone. */
const UNLISTED_GRACE_MS = 60_000;

/**
 * Map files in localStorage that no list names (MR06: left by a move that cleared the list while another tab saved):
 * each with the map id from its file (else its key) and whether it is old enough to take (UNLISTED_GRACE_MS).
 */
function unlistedFiles(listed: readonly LocalMapEntry[]): { key: string; id: string; text: string; old: boolean }[] {
  const named = new Set(listed.flatMap((e) => [fileKey(e), legacyKey(e.id)]));
  const out: { key: string; id: string; text: string; old: boolean }[] = [];
  let n = 0;
  try {
    n = localStorage.length;
  } catch {
    return out;
  }
  for (let i = 0; i < n; i++) {
    let key: string | null = null;
    try {
      key = localStorage.key(i);
    } catch {
      key = null;
    }
    if (!key || !key.startsWith(legacyKey('')) || named.has(key)) continue;
    const text = lsGet(key);
    if (!text) continue;
    let id: string | null = null;
    try {
      const m = (JSON.parse(text) as { metadata?: { id?: unknown } }).metadata?.id;
      id = typeof m === 'string' ? m : null;
    } catch {
      continue;
    }
    // A fallback write's key: `cs.map.<id>.<time base 36><4 random>`; the plain `cs.map.<id>` has no time (an old build's).
    const rest = key.slice(legacyKey('').length);
    const dot = rest.lastIndexOf('.');
    id ??= dot > 0 ? rest.slice(0, dot) : rest;
    const time = dot > 0 ? parseInt(rest.slice(dot + 1, -4), 36) : NaN;
    out.push({ key, id, text, old: !Number.isFinite(time) || Date.now() - time > UNLISTED_GRACE_MS });
  }
  return out;
}

/**
 * The move from localStorage (the old library, or saves made while IndexedDB was unavailable): maps the database
 * doesn't have go in; one it has with other contents goes in as the map when it is the newer save (the database's
 * copy kept as a version), else as a draft of that map (MR06: never dropped), for the maker to keep or discard. Map
 * files no list names come in as drafts. localStorage keeps whatever another tab saved meanwhile (MR06): only entries
 * still listed as they were read, with the bytes the database now has, are cleared, and the move runs again for the rest.
 */
async function moveLegacyLibrary(pass = 0): Promise<void> {
  const legacy = legacyIndex();
  const unlisted = unlistedFiles(legacy);
  if (!legacy.length && !unlisted.length) return;
  const moved: Row[] = [];
  const newer: { row: Row; old: VersionEntry; oldText: string; v: VersionEntry }[] = [];
  const recovered: { entry: DraftEntry; text: string }[] = [];
  /** What was read of each listed file: retired at the end only if still the same. */
  const read = new Map<string, string | null>();
  for (const e of legacy) {
    const text = lsGet(fileKey(e));
    read.set(fileKey(e), text);
    if (!text) continue;
    // (The same file, moved: its write token comes with it, so an edit started from it in the fallback still matches.)
    const rev = typeof e.rev === 'string' ? { rev: e.rev } : {};
    if (!index.has(e.id)) {
      moved.push({ ...entryFromText(e.id, text, e), ...rev, text });
      continue;
    }
    let stored: string | null = null;
    try {
      stored = ((await tx('readonly', (_m, files) => files.get(e.id))) as { text: string } | undefined)?.text ?? null;
    } catch {
      stored = null;
    }
    if (stored === text) continue;
    const m = entryFromText(e.id, text, e);
    const mine = index.get(e.id)!;
    if (stored !== null && m.updatedAt > mine.updatedAt) {
      const old: VersionEntry = { key: `${e.id} ${mine.updatedAt}`, id: e.id, name: mine.name, savedAt: mine.updatedAt, bytes: stored.length };
      newer.push({ row: { ...m, ...rev, text }, old, oldText: stored, v: { key: `${e.id} ${m.updatedAt}`, id: e.id, name: m.name, savedAt: m.updatedAt, bytes: text.length } });
      continue;
    }
    recovered.push({ entry: { key: draftKey(e.id, `fallback ${m.updatedAt} ${sourceTag(fileKey(e), text)}`), id: e.id, name: m.name, savedAt: m.updatedAt, bytes: text.length, note: 'saved while browser storage was unavailable' }, text });
  }
  // Each file its own draft (its key and bytes, not the map and time: two files of one map saved in one second are two
  // drafts). One already recovered (an earlier scan) is checked against the draft's bytes in the write below.
  const again = new Map<string, (typeof unlisted)[number]>();
  const writing: string[] = [];
  for (const u of unlisted) {
    const m = entryFromText(u.id, u.text);
    const key = draftKey(u.id, `unlisted ${m.updatedAt} ${sourceTag(u.key, u.text)}`);
    if (drafts.has(key)) {
      again.set(key, u);
      continue;
    }
    recovered.push({ entry: { key, id: u.id, name: m.name, savedAt: m.updatedAt, bytes: u.text.length, note: 'found in browser storage, on no list' }, text: u.text });
    writing.push(u.key);
  }
  /** Unlisted files whose bytes are in the database (written below, or found there): only these are cleared. */
  const durable = new Set<string>();
  try {
    if (moved.length || newer.length || recovered.length || again.size)
      await tx(
        'readwrite',
        (meta, files, all) => {
          for (const { text, key: _k, ...e } of moved) (meta.put(e), files.put({ id: e.id, text }));
          for (const { row, old, oldText, v } of newer) {
            const { text, key: _k, ...e } = row;
            meta.put(e);
            files.put({ id: e.id, text });
            for (const [ver, t] of [[old, oldText], [v, text]] as const) (all[VERSION_META]!.put(ver), all[VERSION_FILES]!.put({ key: ver.key, text: t }));
          }
          for (const r of recovered) (all[DRAFT_META]!.put(draftRow(r.entry)), all[DRAFT_FILES]!.put({ id: r.entry.key, text: r.text }));
          for (const [key, u] of again) {
            const req = all[DRAFT_FILES]!.get(key);
            req.onsuccess = () => void ((req.result as { text?: string } | undefined)?.text === u.text && durable.add(u.key));
          }
        },
        [META, FILES, VERSION_META, VERSION_FILES, DRAFT_META, DRAFT_FILES],
      );
    for (const { text: _t, key: _k, ...e } of moved) index.set(e.id, e);
    for (const { row, old, v } of newer) {
      const { text: _t, key: _k, ...e } = row;
      index.set(e.id, e);
      versions.set(old.key, old);
      versions.set(v.key, v);
    }
    for (const r of recovered) drafts.set(r.entry.key, r.entry);
    for (const k of writing) durable.add(k);
  } catch {
    // Not moved (quota, a refused write): they stay in localStorage, listed from there, and the move is tried next time.
    for (const r of moved) {
      const { text: _t, ...e } = r;
      index.set(e.id, e);
      pending.set(e.id, r.text);
    }
    return;
  }
  // Cleared from localStorage: only what is still listed as it was read, with the same bytes (now in the database).
  // Anything another tab saved meanwhile (a new key, a new map) stays listed there for the next move.
  const now = legacyIndex();
  const same = (e: LocalMapEntry) => {
    const was = legacy.find((x) => x.id === e.id);
    return !!was && fileKey(was) === fileKey(e) && read.has(fileKey(e)) && lsGet(fileKey(e)) === read.get(fileKey(e));
  };
  const left = now.filter((e) => !same(e));
  for (const e of now.filter(same)) {
    lsRemove(fileKey(e));
    if (!left.some((x) => fileKey(x) === legacyKey(e.id))) lsRemove(legacyKey(e.id));
  }
  // A listed file is never removed here: one another tab listed after the scan is no longer unlisted.
  const listedNow = new Set(left.flatMap((e) => [fileKey(e), legacyKey(e.id)]));
  for (const u of unlisted) if (u.old && durable.has(u.key) && !listedNow.has(u.key) && lsGet(u.key) === u.text) lsRemove(u.key);
  if (left.length) lsSet(LEGACY_INDEX, JSON.stringify(left));
  else lsRemove(LEGACY_INDEX);
  // Saved meanwhile in another tab: moved in now too (a few passes at most; the rest wait for the next page).
  if (left.length && pass < 2) await moveLegacyLibrary(pass + 1);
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

/** A saved map's card (what it was when last listed), or undefined. */
export function localMapEntry(id: string): LocalMapEntry | undefined {
  return index.get(id);
}

/**
 * A saved map's card as stored now (read from the database, not the list held in memory: another tab may have saved),
 * or undefined. MapMaker reads it as it opens a map: the base that map's Save is checked against.
 */
export async function readLocalMapEntry(id: string): Promise<LocalMapEntry | undefined> {
  await initLocalMaps();
  if (!db || pending.has(id)) return db ? index.get(id) : legacyIndex().find((e) => e.id === id);
  try {
    const row = (await tx('readonly', (meta) => meta.get(id))) as LocalMapEntry | undefined;
    if (row) index.set(id, row);
    return row ?? index.get(id);
  } catch {
    return index.get(id);
  }
}

/** A fallback map's file in localStorage (by its list entry's key). */
function legacyText(id: string): string | null {
  const e = legacyIndex().find((x) => x.id === id);
  return lsGet(fileKey(e ?? { id }));
}

/** A saved map's file, or null. */
export async function readLocalMap(id: string): Promise<string | null> {
  return (await readLocalMapResult(id)).text;
}

/**
 * A saved map's file; null with `failed` when the browser's read failed (the file may still be there: verify B, 20 Dec,
 * cases u and v were said as "not found"), null without it when there is none.
 */
export async function readLocalMapResult(id: string): Promise<{ text: string | null; failed?: true }> {
  await initLocalMaps();
  if (pending.has(id)) return { text: pending.get(id) ?? null };
  if (!db) return { text: legacyText(id) };
  try {
    const row = (await tx('readonly', (_m, files) => files.get(id))) as { text: string } | undefined;
    return { text: row?.text ?? legacyText(id) };
  } catch {
    const text = legacyText(id);
    return text !== null ? { text } : { text: null, failed: true };
  }
}

let askedPersist = false;

type CoveredDraft = { key: string; editRev: number; adopted?: { key: string; savedAt: string } };

/**
 * Whether a Save of `d` covers this draft, as IndexedDB's Save clears them: its own draft when no newer than the saved
 * edit, and the draft it was opened from while still as it was opened. Any other draft (a later edit) stays.
 */
const covered = (row: { key: string; editRev?: number; savedAt: string }, d: CoveredDraft) =>
  row.key === d.key ? (row.editRev ?? Number.POSITIVE_INFINITY) <= d.editRev : !!d.adopted && row.key === d.adopted.key && row.savedAt === d.adopted.savedAt;

/** The fallback's drafts a Save covered, cleared (verify B, 20 Dec, case q: the fallback's Save cleared none). */
function dropCoveredLegacyDrafts(d: CoveredDraft): void {
  const all = legacyDrafts();
  const rest = all.filter((r) => !covered(r, d));
  if (rest.length === all.length) return;
  keepLegacyDrafts(rest);
}

/**
 * The fallback's drafts list rewritten as `rest`, and only once that took, the old autosave key (read into it) removed.
 * MR06-W (GPT, 20 Dec): a refused rewrite (quota) went on to remove the autosave key, and a draft kept only there was
 * lost; now both keys stay as they were (the cleared draft too: kept rather than risk another).
 */
function keepLegacyDrafts(rest: LegacyDraft[]): void {
  if (rest.length) {
    if (!lsSet(LEGACY_DRAFTS, legacyDraftsJson(rest))) return;
  } else lsRemove(LEGACY_DRAFTS);
  lsRemove(LEGACY_AUTOSAVE);
}

/**
 * The localStorage fallback's write: the file under a new key, then the list naming it, and only then the old file
 * goes (MR06: a write that fails part way leaves the last save whole). With `check`, as a checked save.
 */
function fallbackWrite(entry: LocalMapEntry, text: string, check?: SaveCheck): SaveResult {
  const list = legacyIndex();
  const old = list.find((e) => e.id === entry.id);
  if (check && old) {
    const oldText = lsGet(fileKey(old));
    const format = old.formatVersion ?? (oldText ? formatVersionOf(oldText) : null);
    if (format !== null && format > check.maxFormat) return { ok: false, reason: 'newer-format', stored: old };
    // (The bytes too, as IndexedDB's check does: two saves in one clock tick, or a clock set back, share a time.)
    if (movedFrom(old, check.base, old.bytes ?? oldText?.length) && !check.replace) return { ok: false, reason: 'conflict', stored: old };
  }
  const key = `${legacyKey(entry.id)}.${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  if (!lsSet(key, text)) return { ok: false, reason: 'storage' };
  const format = formatVersionOf(text);
  const listed: LocalMapEntry = { ...entry, bytes: text.length, key, ...(format !== null ? { formatVersion: format } : {}), rev: newRev() };
  const next = [listed, ...list.filter((e) => e.id !== entry.id)].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  if (!lsSet(LEGACY_INDEX, JSON.stringify(next))) {
    lsRemove(key);
    return { ok: false, reason: 'storage' };
  }
  if (old && fileKey(old) !== key) lsRemove(fileKey(old));
  if (legacyKey(entry.id) !== key) lsRemove(legacyKey(entry.id));
  if (check?.draft) dropCoveredLegacyDrafts(check.draft);
  index.set(entry.id, listed);
  announce();
  return { ok: true };
}

/** Save a map's file under `entry.id`. The list shows it at once; resolves false if storage refused it. */
export async function writeLocalMap(entry: LocalMapEntry, text: string, also?: (all: Stores) => void): Promise<boolean> {
  await initLocalMaps();
  if (!db) return fallbackWrite(entry, text).ok;
  const format = formatVersionOf(text);
  const row: Row = { ...entry, bytes: text.length, text, ...(format !== null ? { formatVersion: format } : {}), rev: newRev() };
  const { text: _t, ...listed } = row;
  const before = index.get(entry.id);
  index.set(entry.id, listed);
  // Ask the browser to keep the library when the disk runs low (it may say no; nothing changes then).
  if (!askedPersist) {
    askedPersist = true;
    void navigator.storage?.persist?.().catch(() => false);
  }
  pending.set(entry.id, text);
  try {
    await tx('readwrite', (meta, files, all) => void (meta.put(listed), files.put({ id: entry.id, text }), also?.(all)), also ? [META, FILES, VERSION_META, VERSION_FILES] : [META, FILES]);
    if (pending.get(entry.id) === text) pending.delete(entry.id);
    announce();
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
  await removeMap(id);
}

/** deleteLocalMap's work, once the library is open (also from its opening: honourFallbackDeletes). */
async function removeMap(id: string): Promise<void> {
  if (!db) {
    // Noted for a move another tab may be making (or has just made) of this copy into IndexedDB (fix batch 2026-12-18).
    const copies = [...legacyIndex().filter((e) => e.id === id), ...(index.has(id) ? [index.get(id)!] : [])];
    const notes = copies.map((e) => ({ id, updatedAt: e.updatedAt, ...(e.bytes !== undefined ? { bytes: e.bytes } : {}), ...(e.rev !== undefined ? { rev: e.rev } : {}), at: Date.now() }));
    if (notes.length) lsSet(LEGACY_DELETED, JSON.stringify([...fallbackDeletes(), ...notes].slice(-50)));
  }
  index.delete(id);
  for (const e of legacyIndex()) if (e.id === id) lsRemove(fileKey(e));
  lsRemove(legacyKey(id));
  if (!db) return void lsSet(LEGACY_INDEX, JSON.stringify(legacyIndex().filter((e) => e.id !== id)));
  pending.set(id, null);
  // (Its versions go with it.)
  const gone = listVersions(id).map((v) => v.key);
  for (const k of gone) versions.delete(k);
  try {
    await tx('readwrite', (meta, files, all) => void (meta.delete(id), files.delete(id), gone.forEach((k) => (all[VERSION_META]!.delete(k), all[VERSION_FILES]!.delete(k)))), [META, FILES, VERSION_META, VERSION_FILES]);
    announce();
  } catch {
    /* gone from the list; the row is tried again at the next delete */
  } finally {
    if (pending.get(id) === null) pending.delete(id);
  }
}

/**
 * Deletes a tab without IndexedDB made of copies now here (another tab's move wrote them in during or just before the
 * delete): done here too when the copy here is still that one (id, updatedAt and bytes, and its write token when the note
 * has one). A copy the move put over an older one here goes back to that older one, as if the delete had come before the
 * move; a later save stays.
 *
 * MR06 (GPT QA48, 18 Dec): the copy is checked in the write itself, as a Save's is (saveLocalMapChecked): the stored
 * row, the versions and the older version's file are read in the transaction that deletes or restores, which goes ahead
 * only when the row is still the deleted copy. Before, it went by the card read as the page opened; another tab's Save
 * in between (a checked Save over that very copy) was then deleted with its version, or had the older one put over it.
 */
async function honourFallbackDeletes(): Promise<void> {
  for (const d of fallbackDeletes()) {
    // (Only a note with bytes deletes anything, and only that very copy.)
    if (d.bytes === undefined || !index.has(d.id)) continue;
    const out: { row?: LocalMapEntry; gone?: boolean; dropped: string[] } = { dropped: [] };
    try {
      await tx(
        'readwrite',
        (meta, files, all) => {
          const rowReq = meta.get(d.id);
          rowReq.onsuccess = () => {
            const stored = rowReq.result as LocalMapEntry | undefined;
            if (!stored || stored.updatedAt !== d.updatedAt || stored.bytes !== d.bytes) return;
            // (MR06, GPT MASTER 19 Dec 18:26 UTC: a Save of the very same time and length is told apart by its write token.
            // A note and a row whose tokens differ, or only one of which has one, can't be matched: the row stays. MR06-L: a
            // note without one (an older build's) can't tell a tokened row from a Save of the same time and length, so a
            // deleted map can come back rather than a Save be lost. Neither with one: time and length, as before.)
            if (stored.rev !== d.rev) return;
            const listReq = all[VERSION_META]!.getAll();
            listReq.onsuccess = () => {
              const vs = ((listReq.result as VersionEntry[] | undefined) ?? []).filter((v) => v.id === d.id);
              const older = vs.filter((v) => v.savedAt < d.updatedAt).sort((a, b) => b.savedAt.localeCompare(a.savedAt))[0];
              const drop = (keep: (v: VersionEntry) => boolean) => {
                for (const v of vs) {
                  if (keep(v)) continue;
                  all[VERSION_META]!.delete(v.key);
                  all[VERSION_FILES]!.delete(v.key);
                  out.dropped.push(v.key);
                }
              };
              const remove = () => {
                meta.delete(d.id);
                files.delete(d.id);
                // Its versions go with it; one saved after the deleted copy (none: the row would have changed) stays.
                drop((v) => v.savedAt > d.updatedAt);
                out.gone = true;
              };
              if (!older) return remove();
              const fileReq = all[VERSION_FILES]!.get(older.key);
              fileReq.onsuccess = () => {
                const text = (fileReq.result as { text?: string } | undefined)?.text;
                if (!text) return remove();
                const { key: _k, ...rest } = entryFromText(d.id, text, stored);
                const row: LocalMapEntry = { ...rest, rev: newRev() };
                meta.put(row);
                files.put({ id: d.id, text });
                drop((v) => v.savedAt !== d.updatedAt);
                out.row = row;
              };
            };
          };
        },
        [META, FILES, VERSION_META, VERSION_FILES],
      );
    } catch {
      /* left as it is; tried again at the next page */
      continue;
    }
    if (out.gone) index.delete(d.id);
    else if (out.row) index.set(d.id, out.row);
    else continue;
    for (const k of out.dropped) versions.delete(k);
    announce();
  }
}

// ---------------------------------------------------------------- drafts (MapMaker's rolling autosave)

type LegacyDraft = DraftEntry & { text: string };

/**
 * Drafts in localStorage (before IndexedDB, a move not yet written, or no IndexedDB): `[{ map, savedAt, session?,
 * base?, doc?, editRev? }]`, untrusted.
 */
/** Whether the last read of localStorage's drafts found a same-time tie (MR06-LD), kept under a key of its own. */
let legacyTieRead = false;

function legacyDrafts(): LegacyDraft[] {
  const out: LegacyDraft[] = [];
  legacyTieRead = false;
  const add = (d: unknown) => {
    const r = d as ({ map?: { metadata?: { id?: unknown; name?: unknown } }; savedAt?: unknown } & Partial<DraftOwner>) | null;
    const id = r?.map?.metadata?.id;
    if (typeof id !== 'string') return;
    const session = typeof r!.session === 'string' ? r!.session : undefined;
    let doc = typeof r!.doc === 'string' ? r!.doc : undefined;
    let key = doc !== undefined ? draftKey(id, doc) : id;
    const savedAt = typeof r!.savedAt === 'string' ? r!.savedAt : new Date(0).toISOString();
    const text = JSON.stringify(r!.map);
    // (One draft a key, as before: the newer of two. MR06 verify B, 20 Dec: the first read kept its place whatever its
    // time, so an old autosave newer than the drafts list's entry was dropped, and the move then removed both keys.)
    const same = out.findIndex((o) => o.key === key);
    if (same >= 0 && out[same]!.savedAt === savedAt && out[same]!.text !== text) {
      // (MR06-LD, 20 Dec: the very same time and different bytes give no order: both are kept, this one under a key of
      // its own, `<id>~<doc or legacy>-<n>`, the drafts' usual key form. It was dropped, the first read winning.)
      // (MR06-DUP, 20 Dec: the same bytes already kept under a key of their own, by a load that wrote the list and
      // closed before removing the old autosave, stay one draft (and the list is written again, so that key goes).
      // Other bytes are never skipped.)
      legacyTieRead = true;
      if (out.some((o) => o.id === id && o.text === text)) return;
      for (let n = 2; ; n++) {
        doc = `${doc ?? 'legacy'}-${n}`;
        key = draftKey(id, doc);
        if (!out.some((o) => o.key === key)) break;
        doc = typeof r!.doc === 'string' ? r!.doc : undefined;
      }
    } else if (same >= 0 && out[same]!.savedAt >= savedAt) return;
    else if (same >= 0) out.splice(same, 1);
    const name = typeof r!.map!.metadata!.name === 'string' ? (r!.map!.metadata!.name as string) : id;
    out.push({
      key,
      id,
      name,
      savedAt,
      bytes: text.length,
      text,
      ...(session ? { session } : {}),
      ...(r!.base && typeof r!.base === 'object' && typeof r!.base.updatedAt === 'string' ? { base: r!.base } : {}),
      ...(doc !== undefined ? { doc } : {}),
      ...(typeof r!.editRev === 'number' ? { editRev: r!.editRev } : {}),
    });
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

/** localStorage's drafts as written: `{"map":<the file>,"savedAt":…,…}` each (the file as it is, not parsed again). */
function legacyDraftsJson(list: LegacyDraft[]): string {
  return `[${list
    .map(({ text, savedAt, session, base, doc, editRev }) => {
      const rest = JSON.stringify({ savedAt, ...(session ? { session } : {}), ...(base ? { base } : {}), ...(doc ? { doc } : {}), ...(editRev !== undefined ? { editRev } : {}) });
      return `{"map":${text},${rest.slice(1)}`;
    })
    .join(',')}]`;
}

/** Drafts still in localStorage (their move not written yet): listed and read from there, so none is lost. */
let legacyLeft: Map<string, LegacyDraft> = new Map();

/** The move of localStorage's drafts into the database, once (at init): newer than the database's copy, or absent there. */
async function moveLegacyDrafts(): Promise<void> {
  const legacy = legacyDrafts();
  if (!legacy.length) return;
  // (MR06-LD across stores, 20 Dec, GPT MASTER: a localStorage draft at the very time of IndexedDB's copy of its key, with
  // other bytes, gives no order either; it was skipped as not newer, then its keys removed, and it was gone. It moves
  // under a key of its own, as two such drafts in localStorage do (legacyDrafts). The same bytes stay one draft; a copy
  // that can't be read to compare is kept too.)
  const taken = new Set([...drafts.keys(), ...legacy.map((d) => d.key)]);
  const superseded = new Set<LegacyDraft>();
  const keptElsewhere = async (d: LegacyDraft): Promise<boolean> => {
    for (const [key, e] of drafts) {
      if (key === d.key || e.id !== d.id || e.bytes !== d.text.length) continue;
      try {
        if (((await tx('readonly', (f) => f.get(key), [DRAFT_FILES])) as { text: string } | undefined)?.text === d.text) return true;
      } catch {
        /* unreadable: not the same as far as we know */
      }
    }
    return false;
  };
  let rekeyed = false;
  for (const d of legacy) {
    if (drafts.get(d.key)?.savedAt !== d.savedAt) continue;
    let theirs: string | undefined;
    try {
      theirs = ((await tx('readonly', (f) => f.get(d.key), [DRAFT_FILES])) as { text: string } | undefined)?.text;
    } catch {
      theirs = undefined;
    }
    if (theirs === d.text) continue;
    // (MR06-DUP, 20 Dec: a copy an interrupted load already moved under a key of its own, its old keys left behind, is
    // that draft again: not kept a second time. Only the very same bytes; other bytes are kept as above.)
    if (await keptElsewhere(d)) {
      superseded.add(d);
      continue;
    }
    const base = d.doc ?? 'legacy';
    let n = 2;
    while (taken.has(draftKey(d.id, `${base}-${n}`))) n++;
    d.doc = `${base}-${n}`;
    d.key = draftKey(d.id, d.doc);
    taken.add(d.key);
    rekeyed = true;
  }
  const moving = legacy.filter((d) => !superseded.has(d) && (!drafts.has(d.key) || drafts.get(d.key)!.savedAt < d.savedAt));
  try {
    if (moving.length)
      await tx('readwrite', (_a, _b, all) => void moving.forEach(({ text, ...e }) => (all[DRAFT_META]!.put(draftRow(e)), all[DRAFT_FILES]!.put({ id: e.key, text }))), [DRAFT_META, DRAFT_FILES]);
    for (const { text: _t, ...e } of moving) drafts.set(e.key, e);
    lsRemove(LEGACY_DRAFTS);
    lsRemove(LEGACY_AUTOSAVE);
  } catch {
    // Not moved (quota, a refused write): read from localStorage meanwhile; the move is tried at the next page load.
    legacyLeft = new Map(moving.map((d) => [d.key, d]));
    // (MR06-X2, 20 Dec: a copy given a key of its own above is written back under that key, as MR06-LD does without
    // IndexedDB. Kept under the map's own id, it was taken at the next load for an older version of that map once the map
    // was edited, and dropped.)
    if (rekeyed) keepLegacyDrafts(legacy);
  }
}

/** Unsaved drafts, newest first (no file read): every tab's, and every one kept (none is dropped for room). */
export function listDraftEntries(): DraftEntry[] {
  const all = new Map(drafts);
  for (const [key, { text: _t, ...d }] of db ? legacyLeft : new Map(legacyDrafts().map((d) => [d.key, d]))) if (!all.has(key) || all.get(key)!.savedAt < d.savedAt) all.set(key, d);
  return [...all.values()].sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

/** A draft's row key: `key` itself when it is one, else the newest draft of the map with that id. */
function resolveDraftKey(keyOrId: string): string | null {
  const list = listDraftEntries();
  if (list.some((d) => d.key === keyOrId)) return keyOrId;
  return list.find((d) => d.id === keyOrId)?.key ?? null;
}

/** A draft's file (the map document's JSON), or null. `key`: the draft's row key, or a map id (its newest draft). */
export async function readDraftText(keyOrId: string): Promise<string | null> {
  await initLocalMaps();
  const key = resolveDraftKey(keyOrId);
  if (!key) return null;
  const left = (db ? legacyLeft : new Map(legacyDrafts().map((d) => [d.key, d]))).get(key);
  if (!db || (left && (!drafts.has(key) || drafts.get(key)!.savedAt < left.savedAt))) return left?.text ?? null;
  try {
    const row = (await tx('readonly', (f) => f.get(key), [DRAFT_FILES])) as { text: string } | undefined;
    return row?.text ?? null;
  } catch {
    return null;
  }
}

/**
 * Keep a map's unsaved changes as its draft: one row per map and document being edited (`owner`; none: per map, as
 * before sessions). One row written: no other draft is read, and none is dropped for room (MapMaker says when there are many).
 * Resolves false when storage refused it (MapMaker says so).
 */
export async function writeDraftText(id: string, name: string, text: string, owner?: DraftOwner): Promise<boolean> {
  await initLocalMaps();
  const key = owner ? draftKey(id, owner.doc) : id;
  const entry: DraftEntry = { key, id, name, savedAt: new Date().toISOString(), bytes: text.length, ...(owner ? { session: owner.session, base: owner.base, doc: owner.doc, editRev: owner.editRev } : {}) };
  if (!db) {
    // Without IndexedDB: localStorage, as before.
    const rest = legacyDrafts().filter((d) => d.key !== key);
    return lsSet(LEGACY_DRAFTS, legacyDraftsJson([{ ...entry, text }, ...rest]));
  }
  const before = drafts.get(key);
  drafts.set(key, entry);
  legacyLeft.delete(key);
  try {
    await tx('readwrite', (_a, _b, all) => void (all[DRAFT_META]!.put(draftRow(entry)), all[DRAFT_FILES]!.put({ id: key, text })), [DRAFT_META, DRAFT_FILES]);
    return true;
  } catch {
    if (drafts.get(key) === entry) before ? drafts.set(key, before) : drafts.delete(key);
    return false;
  }
}

/** Drop a draft by its row key (saved, or its changes thrown away on purpose). */
export async function deleteDraft(key: string): Promise<void> {
  await initLocalMaps();
  if (legacyLeft.delete(key) || !db) {
    keepLegacyDrafts(legacyDrafts().filter((d) => d.key !== key));
  }
  if (!db || !drafts.has(key)) return;
  drafts.delete(key);
  try {
    await tx('readwrite', (_a, _b, all) => void (all[DRAFT_META]!.delete(key), all[DRAFT_FILES]!.delete(key)), [DRAFT_META, DRAFT_FILES]);
  } catch {
    /* gone from the list; the row is tried again at the next delete */
  }
}

/**
 * Drops a draft while the row in storage is one `is` says yes to, checked in the write that deletes: a newer write of it
 * stays. Storage is asked whatever the page's list says: a draft can be stored and not listed (the list read again just
 * as it was written).
 */
async function dropDraftIf(key: string, is: (row: { editRev?: number; savedAt: string }) => boolean): Promise<void> {
  await initLocalMaps();
  const left = legacyLeft.get(key);
  if (!db || (left && is(left))) {
    const all = legacyDrafts();
    const rest = all.filter((d) => d.key !== key || !is(d));
    if (rest.length < all.length) keepLegacyDrafts(rest);
    legacyLeft.delete(key);
  }
  if (!db) return;
  const out = { dropped: false };
  try {
    await tx(
      'readwrite',
      (_a, _b, all) => {
        const req = all[DRAFT_META]!.get(key);
        req.onsuccess = () => {
          const row = req.result as DraftRow | undefined;
          if (!row || !is(row)) return;
          all[DRAFT_META]!.delete(key);
          all[DRAFT_FILES]!.delete(key);
          out.dropped = true;
        };
      },
      [DRAFT_META, DRAFT_FILES],
    );
  } catch {
    return;
  }
  const listed = drafts.get(key);
  if (out.dropped && listed && is(listed)) drafts.delete(key);
}

/**
 * After a Save of edit `editRev`: its draft cleared when no newer than that edit (a later edit's draft stays). For a
 * draft write the autosave started while the Save waited, which lands after the Save's own cleanup (verify B, 20 Dec,
 * case o): left, a reload called the player's own save "a newer save".
 */
export function clearCoveredDraft(key: string, editRev: number): Promise<void> {
  return dropDraftIf(key, (d) => (d.editRev ?? Number.POSITIVE_INFINITY) <= editRev);
}

/** Drop a draft if it is still exactly as it was read (DRAFT-AFTER-SAVE): a tab still writing it keeps its newer edit. */
export function clearDraftAsRead(draft: Pick<DraftEntry, 'key' | 'savedAt' | 'editRev'>): Promise<void> {
  return dropDraftIf(draft.key, (d) => d.savedAt === draft.savedAt && d.editRev === draft.editRev);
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

/** The version a save keeps, and the oldest past VERSIONS_KEPT it drops (versions kept for a reason, `note`, stay). */
function versionFor(entry: LocalMapEntry, text: string): { v: VersionEntry; drop: string[] } {
  const v: VersionEntry = { key: `${entry.id} ${entry.updatedAt}`, id: entry.id, name: entry.name, savedAt: entry.updatedAt, bytes: text.length };
  const drop = [v, ...listVersions(entry.id).filter((x) => x.key !== v.key && !x.note)].slice(VERSIONS_KEPT).map((x) => x.key);
  return { v, drop };
}

/**
 * Save a map's file and keep it as a version too: the map, the version and dropping the oldest past VERSIONS_KEPT are
 * one write, all or none. Without IndexedDB: saved as writeLocalMap, no version. Unchecked: MapMaker's Save uses
 * saveLocalMapChecked.
 */
export async function writeLocalMapVersion(entry: LocalMapEntry, text: string): Promise<boolean> {
  await initLocalMaps();
  if (!db) return writeLocalMap(entry, text);
  const { v, drop } = versionFor(entry, text);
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

/**
 * MapMaker's Save (docs/MAPMAKER_SAVE_RECOVERY.md): one write that first reads what is stored, and goes ahead only
 * when it is still the copy the edit started from (`check.base`; or `check.replace`) and in a format this build reads.
 * The map, its version and clearing the draft the save covered are that one write, all or none; a refusal writes
 * nothing. Transactions on the same stores run one after another, so nothing slips in between the check and the write.
 */
export async function saveLocalMapChecked(entry: LocalMapEntry, text: string, check: SaveCheck): Promise<SaveResult> {
  await initLocalMaps();
  if (!db) return fallbackWrite(entry, text, check);
  const format = formatVersionOf(text);
  const listed: LocalMapEntry = { ...entry, bytes: text.length, ...(format !== null ? { formatVersion: format } : {}), rev: newRev() };
  const { v, drop } = versionFor(entry, text);
  const out: { refused?: SaveResult & { ok: false }; kept?: VersionEntry; cleared: DraftRow[] } = { cleared: [] };
  try {
    await new Promise<void>((resolve, reject) => {
      const t = db!.transaction([META, FILES, VERSION_META, VERSION_FILES, DRAFT_META, DRAFT_FILES], 'readwrite');
      const st = (n: string) => t.objectStore(n);
      t.oncomplete = () => resolve();
      t.onerror = () => (out.refused ? resolve() : reject(t.error ?? new Error('storage failed')));
      t.onabort = () => (out.refused ? resolve() : reject(t.error ?? new Error('storage refused')));
      const refuse = (r: SaveResult & { ok: false }) => {
        out.refused = r;
        t.abort();
      };
      const metaReq = st(META).get(entry.id);
      metaReq.onsuccess = () => {
        const stored = metaReq.result as LocalMapEntry | undefined;
        const go = (storedText: string | undefined) => {
          const storedFormat = stored ? (stored.formatVersion ?? (storedText !== undefined ? formatVersionOf(storedText) : null)) : null;
          if (storedFormat !== null && storedFormat > check.maxFormat) return refuse({ ok: false, reason: 'newer-format', stored });
          if (stored && movedFrom(stored, check.base) && !check.replace) return refuse({ ok: false, reason: 'conflict', stored });
          if (stored && check.keepStored && storedText !== undefined) {
            const kept: VersionEntry = { key: `${entry.id} ${stored.updatedAt} kept`, id: entry.id, name: stored.name, savedAt: stored.updatedAt, bytes: storedText.length, note: "couldn't be opened" };
            st(VERSION_META).put(kept);
            st(VERSION_FILES).put({ key: kept.key, text: storedText });
            out.kept = kept;
          }
          st(META).put(listed);
          st(FILES).put({ id: entry.id, text });
          st(VERSION_META).put(v);
          st(VERSION_FILES).put({ key: v.key, text });
          for (const k of drop) (st(VERSION_META).delete(k), st(VERSION_FILES).delete(k));
          const d = check.draft;
          if (!d) return;
          const draftReq = st(DRAFT_META).get(d.key);
          draftReq.onsuccess = () => {
            const row = draftReq.result as DraftRow | undefined;
            if (!row || (row.editRev ?? Number.POSITIVE_INFINITY) > d.editRev) return;
            st(DRAFT_META).delete(d.key);
            st(DRAFT_FILES).delete(d.key);
            out.cleared.push(row);
          };
          const a = d.adopted;
          if (!a || a.key === d.key) return;
          const adoptedReq = st(DRAFT_META).get(a.key);
          adoptedReq.onsuccess = () => {
            const row = adoptedReq.result as DraftRow | undefined;
            if (!row || row.savedAt !== a.savedAt) return;
            st(DRAFT_META).delete(a.key);
            st(DRAFT_FILES).delete(a.key);
            out.cleared.push(row);
          };
        };
        if (stored && (stored.formatVersion === undefined || check.keepStored)) {
          const fileReq = st(FILES).get(entry.id);
          fileReq.onsuccess = () => go((fileReq.result as { text?: string } | undefined)?.text);
        } else go(undefined);
      };
    });
  } catch {
    return { ok: false, reason: 'storage' };
  }
  if (out.refused) {
    // The card shows what is there now.
    if (out.refused.stored) index.set(entry.id, out.refused.stored);
    return out.refused;
  }
  index.set(entry.id, listed);
  versions.set(v.key, v);
  for (const k of drop) versions.delete(k);
  if (out.kept) versions.set(out.kept.key, out.kept);
  for (const row of out.cleared) {
    // (DRAFT-AFTER-SAVE) Off the list goes the draft that was cleared, not whatever stands under its key by now: the
    // autosave may have listed a newer write of it meanwhile, which lands after this one (a later edit's, or the very
    // edit saved: clearCoveredDraft clears that).
    const listedNow = drafts.get(row.id);
    if (listedNow?.savedAt === row.savedAt && listedNow.editRev === row.editRev) drafts.delete(row.id);
    legacyLeft.delete(row.id);
  }
  announce();
  return { ok: true };
}
