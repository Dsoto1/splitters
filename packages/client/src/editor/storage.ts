import { MAP_FORMAT_VERSION, MAX_FACTIONS, RESOURCE_BUDGETS, SetPieceLookDef, loadMap, logicFormatProblem, mapFormatIssues, newId, utf8Length, parseSetPiece, playableModes, serializeMap, stampMapRelease, type MapDocument, type SetPieceDefinition, type ValidationIssue } from '@tiletrigger/shared';
import {
  deleteDraft,
  deleteLocalMap,
  hasLocalMap,
  listDraftEntries,
  listLocalMaps,
  listVersions,
  readDraftText,
  readLocalMap,
  readLocalMapResult,
  readVersionText,
  saveLocalMapChecked,
  writeDraftText,
  writeLocalMap,
  writeLocalMapVersion,
  type DraftEntry,
  type DraftOwner,
  type LocalMapEntry,
  type SaveCheck,
  type VersionEntry,
} from '../localMaps.ts';

/**
 * Local map storage. Saved maps, their last saves (versions) and unsaved drafts
 * are in IndexedDB (../localMaps.ts: as many as the disk allows). Browser storage
 * can be missing or cleared (private windows), so every call is guarded and
 * Export/Import to files stays the durable path (docs/COMMUNITY_MAPS.md).
 */
/** A saved map as Open… lists it. */
export type LibraryEntry = LocalMapEntry;

function get(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function set(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

/**
 * Unsaved drafts: the rolling autosave, one per map, written only while a map has unsaved changes (in IndexedDB with
 * the library: ../localMaps.ts). MapMaker always opens on a blank starter; drafts are offered in Open… rather than
 * restored automatically. The list reads no file: a draft's map is read when it is opened.
 */
export type Draft = DraftEntry;

/** Drafts, newest first. */
export function listDrafts(): Draft[] {
  return listDraftEntries();
}

/** A draft's map (read as untrusted data: one that no longer loads is null). */
export async function openDraft(id: string): Promise<MapDocument | null> {
  const r = await readDraft(id);
  return 'map' in r ? r.map : null;
}

/** A draft's map, or why it does not open. `id`: the draft's row key (DraftEntry.key), or a map id (its newest draft). */
export async function readDraft(id: string): Promise<{ map: MapDocument } | { issues: ValidationIssue[] }> {
  const text = await readDraftText(id);
  if (!text) return { issues: [{ severity: 'error', code: 'storage.missing', message: "draft not found in this browser's storage" }] };
  const r = loadMap(text, undefined, { forEditing: true, openWithErrors: true });
  return r.ok ? { map: r.map } : { issues: r.issues };
}

/**
 * Whether the map's saved copy is this very draft (its save time aside): the draft holds nothing unsaved
 * (DRAFT-AFTER-SAVE: a quick Save could leave one). The two files as they stand, read or not: anything that differs, a
 * section this build doesn't know included, makes it a draft like any other.
 */
export async function savedAsItIs(draft: Draft): Promise<boolean> {
  const [mine, saved] = await Promise.all([readDraftText(draft.key), readLocalMap(draft.id)]);
  if (!mine || !saved) return false;
  const bare = (text: string) => {
    const m = JSON.parse(text) as MapDocument;
    return JSON.stringify({ ...m, metadata: { ...m.metadata, updatedAt: '' } });
  };
  try {
    return bare(mine) === bare(saved);
  } catch {
    return false;
  }
}

/** A write refused because the file would not open again (audit E01): nothing was written, the last readable copy stays. */
export interface UnreadableWrite {
  unreadable: ValidationIssue[];
}

export const isUnreadable = (r: unknown): r is UnreadableWrite => !!r && typeof r === 'object' && 'unreadable' in r;

/**
 * A draft's quick check (it is written 400 ms after each edit, so not the whole schema: that takes ~90 ms on Iron Coast;
 * Save runs it): the file's size and the lists MapMaker's panels add to (logic, factions). Empty when it fits.
 */
function draftFormatIssues(map: MapDocument, text: string): ValidationIssue[] {
  const issue = (message: string): ValidationIssue[] => [{ severity: 'error', code: 'schema', message }];
  const bytes = utf8Length(text);
  if (bytes > RESOURCE_BUDGETS.mapBytes) return [{ severity: 'error', code: 'budget.bytes', message: `the map is ${(bytes / 1048576).toFixed(1)} MB: at most ${RESOURCE_BUDGETS.mapBytes / 1048576} MB` }];
  const logic = logicFormatProblem(map.logic);
  if (logic) return issue(`logic.${logic}`);
  if (map.factions.length > MAX_FACTIONS) return issue(`factions: Too big: expected array to have <=${MAX_FACTIONS} items`);
  return [];
}

/**
 * Keep this map's unsaved changes as its draft (replacing this editing session's older draft of it: `owner`).
 * Resolves false when storage refused it, and `{ unreadable }` (nothing written: the older draft stays) when the
 * draft would not open again.
 */
export async function writeDraft(map: MapDocument, owner?: DraftOwner): Promise<boolean | UnreadableWrite> {
  const text = JSON.stringify(map);
  const unreadable = draftFormatIssues(map, text);
  if (unreadable.length) return { unreadable };
  return writeDraftText(map.metadata.id, map.metadata.name, text, owner);
}

/** Drop a draft by its row key (DraftEntry.key): it was saved, or its changes were discarded on purpose. */
export function clearDraft(key: string): Promise<void> {
  return deleteDraft(key);
}

/** A saved map's kept versions (its last saves), newest first. */
export function mapVersions(id: string): VersionEntry[] {
  return listVersions(id);
}

/** A version's map, or null (gone, or no longer loads). */
export async function openVersion(key: string): Promise<MapDocument | null> {
  const r = await readVersion(key);
  return 'map' in r ? r.map : null;
}

/** A version's map, or why it does not open. */
export async function readVersion(key: string): Promise<{ map: MapDocument } | { issues: ValidationIssue[] }> {
  const text = await readVersionText(key);
  if (!text) return { issues: [{ severity: 'error', code: 'storage.missing', message: "version not found in this browser's storage" }] };
  const r = loadMap(text, undefined, { forEditing: true, openWithErrors: true });
  return r.ok ? { map: r.map } : { issues: r.issues };
}

/**
 * A saved map's newest version that opens (its last saves, newest first), for a save that no longer does (audit E01):
 * null when none of them opens.
 */
export async function newestReadableVersion(id: string): Promise<{ map: MapDocument; savedAt: string } | null> {
  for (const v of listVersions(id)) {
    const r = await readVersion(v.key);
    if ('map' in r) return { map: r.map, savedAt: v.savedAt };
  }
  return null;
}

/** Whether this map has been saved to the local library. */
export function inLibrary(id: string): boolean {
  return hasLocalMap(id);
}

/** Your saved maps, newest first (localMaps.ts: IndexedDB, unlimited; opened as the page starts). */
export function listLibrary(): LibraryEntry[] {
  return listLocalMaps();
}

/**
 * A saved map's card, from the stamped document: the one place both library writers (saveToLibrary and MapMaker's
 * checked Save) build it, so neither leaves a field out (GPT LANDING-RISK LR01: the v78 match defaults).
 */
export function libraryEntry(stamped: MapDocument): LocalMapEntry {
  const m = stamped.metadata;
  return { id: m.id, name: m.name, updatedAt: m.updatedAt, description: m.description, author: m.author, recommendedPlayers: m.recommendedPlayers, modes: playableModes(stamped), ...(stamped.matchDefaults ? { matchDefaults: stamped.matchDefaults } : {}) };
}

/**
 * Save to the local library, stamping updatedAt. Resolves to the stored document, null if storage refused it, or
 * `{ unreadable }` when the file would not open again (audit E01: nothing is written; the last save stays as it was).
 * `version`: also kept as one of the map's versions (MapMaker's Save; Open… → Versions…).
 */
export async function saveToLibrary(map: MapDocument, version = false): Promise<MapDocument | UnreadableWrite | null> {
  const stamped: MapDocument = { ...map, metadata: { ...map.metadata, updatedAt: new Date().toISOString() } };
  const text = serializeMap(stamped);
  const unreadable = mapFormatIssues(text);
  if (unreadable.length) return { unreadable };
  return (await (version ? writeLocalMapVersion : writeLocalMap)(libraryEntry(stamped), text)) ? stamped : null;
}

/** A save refused because of what is stored (nothing was written): another copy since this one was opened, or a newer format. */
export interface RefusedSave {
  refused: 'conflict' | 'newer-format';
  /** The stored copy's card. */
  stored?: LocalMapEntry;
}

export const isRefused = (r: unknown): r is RefusedSave => !!r && typeof r === 'object' && 'refused' in r;

/**
 * MapMaker's Save (docs/MAPMAKER_SAVE_RECOVERY.md): as saveToLibrary with a version, checked in the same write against
 * what is stored (`check`: the copy the edit started from, Replace, the draft it covers). Resolves to the stored
 * document, null if storage refused it, `{ unreadable }`, or `{ refused }` (nothing written).
 */
export async function saveToLibraryChecked(map: MapDocument, check: Omit<SaveCheck, 'maxFormat'>): Promise<MapDocument | UnreadableWrite | RefusedSave | null> {
  const stamped: MapDocument = { ...map, metadata: { ...map.metadata, updatedAt: new Date().toISOString() } };
  const text = serializeMap(stamped);
  const unreadable = mapFormatIssues(text);
  if (unreadable.length) return { unreadable };
  const r = await saveLocalMapChecked(libraryEntry(stamped), text, { ...check, maxFormat: MAP_FORMAT_VERSION });
  if (r.ok) return stamped;
  return r.reason === 'storage' ? null : { refused: r.reason, ...(r.stored ? { stored: r.stored } : {}) };
}

/**
 * A saved map: as played, or `forEditing` (MapMaker: paths kept out of the ground, see loadMap). `openWithErrors`
 * (MapMaker only, MR04): a map that fits the format opens even with errors (no spawn yet), as Import and drafts do;
 * play and publishing never pass it, so they still refuse an unfinished map.
 */
export async function openFromLibrary(id: string, forEditing = false, openWithErrors = false): Promise<{ map: MapDocument } | { issues: ValidationIssue[] }> {
  const read = await readLocalMapResult(id);
  const raw = read.text;
  if (read.failed) return { issues: [{ severity: 'error', code: 'storage.unreadable', message: "this browser couldn't read its saved file just now; the map may still be there" }] };
  if (!raw) return { issues: [{ severity: 'error', code: 'storage.missing', message: "map not found in this browser's storage" }] };
  const r = loadMap(raw, undefined, { forEditing, openWithErrors: forEditing && openWithErrors });
  return r.ok ? { map: r.map } : { issues: r.issues };
}

export function deleteFromLibrary(id: string): Promise<void> {
  return deleteLocalMap(id);
}

/** A copy of a saved map under a new ID (and a new identity: it is a map of its own), saved beside it. */
export async function duplicateInLibrary(id: string): Promise<MapDocument | null> {
  const r = await openFromLibrary(id, true, true);
  if (!('map' in r)) return null;
  const { release: _r, ...metadata } = r.map.metadata;
  const name = `${metadata.name} copy`.slice(0, 80);
  const saved = await saveToLibrary({ ...r.map, metadata: { ...metadata, id: newId('map'), name, parentId: r.map.metadata.id } });
  return isUnreadable(saved) ? null : saved;
}

/** Rename a saved map (its file and the list). */
export async function renameInLibrary(id: string, name: string): Promise<MapDocument | null> {
  const r = await openFromLibrary(id, true, true);
  const v = name.trim().slice(0, 80);
  if (!('map' in r) || !v) return null;
  const saved = await saveToLibrary({ ...r.map, metadata: { ...r.map.metadata, name: v } });
  return isUnreadable(saved) ? null : saved;
}

/**
 * Download the map as a file. It is stamped first (map/identity.ts): its map
 * ID stays, and its version ID changes only when the content did. Returns the
 * stamped map, so the editor keeps the same identity for the next export.
 */
export function exportMap(map: MapDocument): MapDocument {
  const stamped = stampMapRelease(map);
  download(serializeMap(stamped), `${map.metadata.name.replace(/[^\w.-]+/g, '_') || 'map'}.cmap.json`);
  return stamped;
}

/** Hand the browser a file to save. */
function download(text: string, name: string): void {
  const blob = new Blob([text], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export async function importMapFile(file: File): Promise<{ map: MapDocument; issues: ValidationIssue[] } | { issues: ValidationIssue[] }> {
  if (file.size > 4 * 1024 * 1024) return { issues: [{ severity: 'error', code: 'import.size', message: 'file is larger than 4 MB' }] };
  const r = loadMap(await file.text(), undefined, { forEditing: true, openWithErrors: true });
  return r.ok ? { map: r.map, issues: r.issues } : { issues: r.issues };
}

// ---------------------------------------------------------------- the player's set pieces

/**
 * The player's own set pieces (MapMaker → Save selection as set piece), kept in this browser next to their maps: a
 * list of definitions named `local.<name>` (a map that places one carries its definition, so the map plays anywhere).
 * Export and Import move them between browsers as JSON files; nothing is uploaded (docs/MULTIPLAYER_DIRECTION.md).
 */
const SET_PIECES_KEY = 'cs.setpieces';
/** The library holds at most this many pieces (CL01: a new one past it is refused; nothing in it is dropped). */
export const SET_PIECE_LIBRARY_MAX = 64;

interface StoredSetPiece {
  def: unknown;
  savedAt: string;
}

function storedSetPieces(): StoredSetPiece[] {
  try {
    const list = JSON.parse(get(SET_PIECES_KEY) ?? '[]') as StoredSetPiece[];
    return Array.isArray(list) ? list.filter((s) => s && typeof s === 'object') : [];
  } catch {
    return [];
  }
}

const storedId = (s: StoredSetPiece): unknown => (s.def as { id?: unknown } | null)?.id;

/** The library's pieces, newest first; each is read as untrusted data (one that no longer parses is left out). */
export function listSetPieces(): { def: SetPieceDefinition; savedAt: string }[] {
  const out: { def: SetPieceDefinition; savedAt: string }[] = [];
  for (const s of storedSetPieces()) {
    const r = parseSetPiece(s.def);
    if (r.ok && r.def.id.startsWith('local.')) out.push({ def: r.def, savedAt: String(s.savedAt ?? '') });
  }
  return out.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

/** Whether the library can take this piece: one already there (an update) always can, a new one while it has room. */
export function setPieceLibraryHasRoom(id: string): boolean {
  const list = storedSetPieces();
  return list.some((s) => storedId(s) === id) || list.length < SET_PIECE_LIBRARY_MAX;
}

/**
 * Keep a piece in the library (replacing one with the same id). False when browser storage refused it, or when the
 * library is full and the piece is new (CL01: a full library never drops one to make room; setPieceLibraryHasRoom
 * tells the two apart).
 */
export function saveSetPiece(def: SetPieceDefinition): boolean {
  const list = storedSetPieces();
  const rest = list.filter((s) => storedId(s) !== def.id);
  if (rest.length === list.length && list.length >= SET_PIECE_LIBRARY_MAX) return false;
  return set(SET_PIECES_KEY, JSON.stringify([{ def, savedAt: new Date().toISOString() }, ...rest]));
}

/** What to say when a new piece won't fit. */
export const SET_PIECES_FULL = `My set pieces is full (${SET_PIECE_LIBRARY_MAX}): delete one to make room, or Export it to keep a copy`;

export function deleteSetPiece(id: string): void {
  set(SET_PIECES_KEY, JSON.stringify(storedSetPieces().filter((s) => storedId(s) !== id)));
}

/**
 * A piece as content/setpieces/<family>.json holds it (the owner ships a piece the way official maps are files):
 * its id `setpiece.<name>`, no `family` (the file's), its fields in the content files' order.
 */
export function officialSetPiece(def: SetPieceDefinition): Record<string, unknown> {
  // (Format v60) a building keeps its `building` (its choices: the Build tool edits it; footprint, ports and parts are derived).
  const { id, displayName, category, blurb, packs, footprint, mirror, roles, ports, parts, markers, options, building } = def;
  return Object.fromEntries(
    Object.entries({ id: `setpiece.${id.slice(id.indexOf('.') + 1)}`, displayName, category, blurb, packs, footprint, mirror, roles, ports, parts, markers, options, building }).filter(([, v]) => v !== undefined),
  );
}

/**
 * Download a piece as a JSON file: the player's definition as it is (Import reads it back, in any browser), or with
 * `official` (the owner) as a family file for content/setpieces/<family>.json (docs/CONTENT_PIPELINE.md, "Set pieces").
 */
export function exportSetPiece(def: SetPieceDefinition, official?: { family: string }): void {
  const name = def.id.slice(def.id.indexOf('.') + 1);
  if (official) download(`${JSON.stringify({ family: official.family, pieces: [officialSetPiece(def)] }, null, 2)}\n`, `${official.family}.json`);
  else download(`${JSON.stringify(def, null, 2)}\n`, `${name}.setpiece.json`);
}

/**
 * Read set pieces from a file: one definition, a list of them, or a family file ({ family, pieces }, as in
 * content/setpieces/). Each is checked as untrusted data (parseSetPiece); a shipped id (setpiece.*) comes in as local.*.
 */
export async function importSetPieceFile(file: File): Promise<{ defs: SetPieceDefinition[]; problems: string[]; total: number }> {
  if (file.size > 2 * 1024 * 1024) return { defs: [], problems: ['the file is larger than 2 MB'], total: 0 };
  let raw: unknown;
  try {
    raw = JSON.parse(await file.text());
  } catch (e) {
    return { defs: [], problems: [`not a JSON file: ${(e as Error).message}`], total: 0 };
  }
  const family = raw && typeof raw === 'object' && !Array.isArray(raw) && typeof (raw as { family?: unknown }).family === 'string' ? (raw as { family: string }).family : undefined;
  const pieces = (raw as { pieces?: unknown } | null)?.pieces;
  const list: unknown[] = Array.isArray(raw) ? raw : Array.isArray(pieces) ? pieces : [raw];
  const defs: SetPieceDefinition[] = [];
  const problems: string[] = [];
  // CL01: a file holds at most a full library's worth; the rest is named, not dropped quietly.
  if (list.length > SET_PIECE_LIBRARY_MAX) problems.push(`pieces ${SET_PIECE_LIBRARY_MAX + 1}–${list.length} left out: one file brings in at most ${SET_PIECE_LIBRARY_MAX}`);
  list.slice(0, SET_PIECE_LIBRARY_MAX).forEach((item, i) => {
    const o = item && typeof item === 'object' ? (item as Record<string, unknown>) : null;
    const local = o && typeof o.id === 'string' ? { ...o, id: o.id.replace(/^setpiece\./, 'local.'), family: o.family ?? family ?? 'custom' } : item;
    const r = parseSetPiece(local);
    if (r.ok) defs.push(r.def);
    else problems.push(`piece ${i + 1}: ${r.problems.slice(0, 3).join('; ')}`);
  });
  return { defs, problems, total: list.length };
}

/**
 * Import's saving (CL01): each piece `check` lets through goes into the library while it has room; a full library
 * takes no more and drops nothing. `saved` is what was really written; the note says it out of the file's `total`.
 */
export function saveImportedSetPieces(
  defs: readonly SetPieceDefinition[],
  total: number,
  problems: readonly string[] = [],
  check: (def: SetPieceDefinition) => string | null = () => null,
): { saved: number; full: number; problems: string[]; note: string; ok: boolean } {
  const out = [...problems];
  let saved = 0;
  let full = 0;
  for (const def of defs) {
    const wrong = check(def);
    if (wrong) {
      out.push(`${def.displayName}: ${wrong}`);
      continue;
    }
    if (!setPieceLibraryHasRoom(def.id)) {
      full++;
      continue;
    }
    if (saveSetPiece(def)) saved++;
    else out.push(`${def.displayName}: browser storage refused it`);
  }
  if (full) out.unshift(`${full} didn't fit: ${SET_PIECES_FULL}`);
  const more = out.length > 1 ? `; ${out.length - 1} more problem${out.length === 2 ? '' : 's'}` : '';
  const note = saved
    ? `Imported ${saved} of ${total} set piece${total === 1 ? '' : 's'} into My set pieces${out.length ? ` (${out[0]}${more})` : ''}`
    : `Import failed: ${out[0] ?? 'no set pieces in the file'}`;
  return { saved, full, problems: out, note, ok: saved > 0 && !full };
}

// ---------------------------------------------------------------- looks of your own (painting Phase 5)

/**
 * Your own looks (docs/MAPMAKER_PAINTING_PLAN.md, "Saved looks"): named role values saved in MapMaker, kept in this
 * browser next to your set pieces; a map that one of its pieces wears carries its own copy (`lookDefs`). Nothing is
 * uploaded.
 */
const LOOKS_KEY = 'cs.looks';
/** The library holds at most this many looks (CL01: a new one past it is refused; nothing in it is dropped). */
export const LOOK_LIBRARY_MAX = 64;

interface StoredLook {
  look: unknown;
  savedAt: string;
}

function storedLooks(): StoredLook[] {
  try {
    const list = JSON.parse(get(LOOKS_KEY) ?? '[]') as StoredLook[];
    return Array.isArray(list) ? list.filter((s) => s && typeof s === 'object') : [];
  } catch {
    return [];
  }
}

const storedLookId = (s: StoredLook): unknown => (s.look as { id?: unknown } | null)?.id;

/** Your looks, newest first; each read as untrusted data (one that no longer parses is left out). */
export function listLooks(): { look: SetPieceLookDef; savedAt: string }[] {
  const out: { look: SetPieceLookDef; savedAt: string }[] = [];
  for (const s of storedLooks()) {
    const r = SetPieceLookDef.safeParse(s.look);
    if (r.success) out.push({ look: r.data, savedAt: String(s.savedAt ?? '') });
  }
  return out.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

/** Whether your styles can take this one: one already there (an update) always can, a new one while there is room. */
export function lookLibraryHasRoom(id: string): boolean {
  const list = storedLooks();
  return list.some((s) => storedLookId(s) === id) || list.length < LOOK_LIBRARY_MAX;
}

/**
 * Keep a look in your library (replacing one with the same id). False when browser storage refused it, or when the
 * library is full and the look is new (CL01: nothing is dropped to make room; lookLibraryHasRoom tells them apart).
 */
export function saveLook(look: SetPieceLookDef): boolean {
  const list = storedLooks();
  const rest = list.filter((s) => storedLookId(s) !== look.id);
  if (rest.length === list.length && list.length >= LOOK_LIBRARY_MAX) return false;
  return set(LOOKS_KEY, JSON.stringify([{ look, savedAt: new Date().toISOString() }, ...rest]));
}

/** What to say when a new style won't fit. */
export const LOOKS_FULL = `My styles is full (${LOOK_LIBRARY_MAX}): delete one to make room`;

/** Rename a look in your library (its id and place in the list stay). */
export function renameLook(id: string, displayName: string): boolean {
  return set(LOOKS_KEY, JSON.stringify(storedLooks().map((s) => (storedLookId(s) === id ? { ...s, look: { ...(s.look as object), displayName } } : s))));
}

export function deleteLook(id: string): void {
  set(LOOKS_KEY, JSON.stringify(storedLooks().filter((s) => storedLookId(s) !== id)));
}
