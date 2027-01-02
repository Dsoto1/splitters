import { withSections } from './parting.ts';
import { z } from 'zod';
import { coreCatalog, type TileCatalog } from '../map/catalog.ts';
import { coreThemes } from '../map/materials.ts';
import { MAP_MAX_ENTITIES } from '../map/mapKeys.ts';
import { MapEntity, MapGroup, SetPieceDefinition, SetPieceLookDef, SetPiecePlacement, TilePlacement, type MapDocument } from '../map/schema.ts';
import { expandSetPieces, piecesFor, setPieceFootprint, type SetPieceLibrary } from '../map/setPieces.ts';
import { builtInSetPieces } from '../map/setPieceLibrary.ts';
import { applyCommand, type EditCommand } from './commands.ts';
import { freshCopies, type MapItems } from './copyItems.ts';
import { addGroupsCommand, copiedGroups, wholeGroups } from './groups.ts';
import { lookNeeds, pieceNeeds } from '../map/needs.ts';
import { addLooksCommand, looksWorn } from './mapLooks.ts';
import { putPastedDown, risenPieces, seatedThere, stoodOf } from './moveThings.ts';
import { checkLayout, levelName, placementCells, type Selection } from './operations.ts';
import { addSetPieceDefCommand } from './setPieceEdit.ts';

/**
 * MapMaker's clipboard (docs/MAPMAKER_OVERHAUL_PLAN.md, Phase 3 item 4): Copy (Ctrl+C) puts the selection in this
 * browser's local storage (no uploads), so Paste (Ctrl+V) brings it into this map or another one. Pasted things get
 * new ids and land relative to the pointer: the copy's anchor cell (the middle of its cells, its lowest level) goes on
 * the cell under the pointer, on the level being edited. The map's own set pieces the copy uses travel with it; whole
 * groups stay groups.
 *
 * Another map's grid or theme: a paste into a map with a different cell size or level height is refused (the pieces
 * wouldn't line up). One into a map of another theme goes in (owner, 2026-11-09; PASTE_ACROSS_THEMES): the pieces
 * take this map's theme wherever they wore their old map's (its walls, floors and roofs, a set piece's roles), and
 * keep their own paint (a surface painted by hand, a set piece's own role pack); `pasteNote` says so.
 */
export const CLIPBOARD_FORMAT = 'tiletrigger.mapmaker.clipboard';
/** The owner's call (2026-11-09: allowed): may a copy go into a map of another theme (its pieces then wear this map's theme, their own paint kept)? Off: refused. */
export const PASTE_ACROSS_THEMES = true;

export const MapClipboard = z.object({
  format: z.literal(CLIPBOARD_FORMAT),
  /** 2: it holds something a build from before the wall mark and own styles' trim would drop (map/needs.ts); that build reads no copy. */
  version: z.union([z.literal(1), z.literal(2)]),
  /** Where it was copied from. */
  from: z.object({ mapId: z.string().max(64), mapName: z.string().max(80), theme: z.string().max(64), cellSize: z.number().positive(), levelHeight: z.number().positive() }),
  /** The cell and level the copy is placed by. */
  anchor: z.tuple([z.number().int(), z.number().int(), z.number().int()]),
  tiles: z.array(TilePlacement).max(4096),
  entities: z.array(MapEntity).max(MAP_MAX_ENTITIES),
  setPieces: z.array(SetPiecePlacement).max(1024),
  /** The source map's own set pieces the copy's placements use. */
  setPieceDefs: z.array(SetPieceDefinition).max(64),
  /** The source map's own looks (v47) the copy's placements wear, their buildings' styles too (absent in a copy made before them: none). */
  lookDefs: z.array(SetPieceLookDef).max(64).default([]),
  /** Groups copied whole. */
  groups: z.array(MapGroup).max(1024),
  /** How the things stood (moveThings.ts `Stood`), so that they stand so where they are pasted (absent: copied from a map without ground, or before 27 December 2026: each keeps its height). */
  stood: z.record(z.string().max(64), z.union([z.number().finite(), z.string().max(64)])).optional(),
});
export type MapClipboard = z.infer<typeof MapClipboard>;

/** How many things a clipboard holds. */
export const clipboardCount = (c: Pick<MapClipboard, 'tiles' | 'entities' | 'setPieces'>): number => c.tiles.length + c.entities.length + c.setPieces.length;

/** Copy the selection (null-free: a refusal when nothing is selected). */
export function copySelection(doc: MapDocument, sel: Selection, catalog: TileCatalog = coreCatalog, library: SetPieceLibrary = builtInSetPieces()): MapClipboard | { error: string } {
  const t = new Set(sel.tiles);
  const e = new Set(sel.entities);
  const p = new Set(withSections(doc, sel, library).setPieces ?? []);
  const tiles = doc.classicStructure.tiles.filter((x) => t.has(x.id));
  const entities = doc.entities.filter((x) => e.has(x.id));
  const setPieces = (doc.setPieces ?? []).filter((x) => p.has(x.id));
  if (!tiles.length && !entities.length && !setPieces.length) return { error: 'nothing selected to copy' };
  const { cellSize, levelHeight, theme } = doc.classicStructure;
  const pieces = piecesFor(doc, library);
  const cells: [number, number, number][] = [];
  for (const x of tiles) cells.push(...(placementCells(x, catalog) ?? []));
  for (const x of setPieces) {
    const def = pieces.get(x.piece);
    if (def) cells.push(...setPieceFootprint(x, def));
  }
  const mid = (vs: number[]) => Math.round((Math.min(...vs) + Math.max(...vs)) / 2);
  const anchor: [number, number, number] = cells.length
    ? [mid(cells.map((c) => c[0])), mid(cells.map((c) => c[1])), Math.min(...cells.map((c) => c[2]))]
    : [mid(entities.map((x) => x.position[0] / cellSize)), mid(entities.map((x) => x.position[2] / cellSize)), Math.min(...entities.map((x) => Math.floor(x.position[1] / levelHeight + 0.25)))];
  const ids = new Set([...t, ...e, ...p]);
  const used = new Set(setPieces.map((x) => x.piece));
  const stood = stoodOf(doc, sel, entities, catalog, library);
  const setPieceDefs = (doc.setPieceDefs ?? []).filter((d) => used.has(d.id));
  const worn = looksWorn(setPieces, setPieceDefs);
  const lookDefs = (doc.lookDefs ?? []).filter((l) => worn.has(l.id));
  return {
    format: CLIPBOARD_FORMAT,
    version: setPieceDefs.some(pieceNeeds) || lookDefs.some(lookNeeds) ? 2 : 1,
    from: { mapId: doc.metadata.id, mapName: doc.metadata.name, theme, cellSize, levelHeight },
    anchor,
    tiles,
    entities,
    setPieces,
    setPieceDefs,
    lookDefs,
    groups: wholeGroups(doc.groups, ids),
    ...(stood ? { stood } : {}),
  };
}

/** A clipboard read back from storage, checked (null: none, or not one this build reads). */
export function parseClipboard(json: unknown): MapClipboard | null {
  const r = MapClipboard.safeParse(json);
  return r.success ? r.data : null;
}

/** Why this clipboard can't go into this map, or null. */
export function pasteRefusal(doc: MapDocument, clip: MapClipboard): string | null {
  const { cellSize, levelHeight, theme } = doc.classicStructure;
  const from = `copied from ${clip.from.mapName}`;
  if (clip.from.cellSize !== cellSize || clip.from.levelHeight !== levelHeight)
    return `${from}, a map on ${clip.from.cellSize} m cells and ${clip.from.levelHeight} m levels; this map's are ${cellSize} m and ${levelHeight} m, so the pieces wouldn't line up`;
  if (!PASTE_ACROSS_THEMES && clip.from.theme !== theme) return `${from}, a map in another theme (${clip.from.theme}); this map is ${theme}. Paste it into a map of the same theme`;
  for (const d of clip.setPieceDefs) {
    const mine = doc.setPieceDefs?.find((x) => x.id === d.id);
    if (mine && JSON.stringify(mine) !== JSON.stringify(d)) return `${from}: it uses the set piece ${d.displayName} (${d.id}), and this map has a different piece of that name`;
  }
  for (const l of clip.lookDefs) {
    const mine = doc.lookDefs?.find((x) => x.id === l.id);
    if (mine && JSON.stringify([mine.roles, mine.building]) !== JSON.stringify([l.roles, l.building])) return `${from}: it wears your look ${l.displayName} (${l.id}), and this map has a different look of that name`;
  }
  return null;
}

/** What a paste into this map should be told beyond its count (another theme: what the pieces wear now), or null. */
export function pasteNote(doc: MapDocument, clip: MapClipboard): string | null {
  const theme = doc.classicStructure.theme;
  if (clip.from.theme === theme) return null;
  return `from a ${themeName(clip.from.theme)} map: the pieces wear this map's ${themeName(theme)} theme, their own paint kept`;
}
const themeName = (id: string) => coreThemes.get(id)?.displayName ?? id;

/**
 * Paste: the clipboard's things with new ids, their anchor on `cell` and `level` (things move with their tiles, by
 * whole cells and levels). Refused when the grid or theme don't match (pasteRefusal) or a tile or set piece wouldn't
 * fit there. One undo step.
 */
export function pasteCommand(
  doc: MapDocument,
  clip: MapClipboard,
  cell: readonly [number, number],
  level: number,
  catalog: TileCatalog = coreCatalog,
  library: SetPieceLibrary = builtInSetPieces(),
): { command: EditCommand; selection: Selection } | { error: string } {
  const why = pasteRefusal(doc, clip);
  if (why) return { error: why };
  const { cellSize, levelHeight } = doc.classicStructure;
  const [dx, dy, dz] = [cell[0] - clip.anchor[0], cell[1] - clip.anchor[1], level - clip.anchor[2]];
  const r3 = (v: number) => Math.round(v * 1000) / 1000 + 0;
  const there: MapItems = {
    tiles: clip.tiles.map((t) => ({ ...t, x: t.x + dx, y: t.y + dy, z: t.z + dz })),
    entities: clip.entities.map((e) => ({ ...e, position: [r3(e.position[0] + dx * cellSize), r3(e.position[1] + dz * levelHeight), r3(e.position[2] + dy * cellSize)] }) as MapEntity),
    setPieces: clip.setPieces.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy, z: p.z + dz })),
  };
  const defs: EditCommand[] = [];
  let at = doc;
  for (const d of clip.setPieceDefs) {
    if (doc.setPieceDefs?.some((x) => x.id === d.id)) continue;
    const c = addSetPieceDefCommand(at, d);
    if ('error' in c) return c;
    defs.push(c);
    at = applyCommand(at, c);
  }
  const looks = addLooksCommand(at, clip.lookDefs);
  if (looks) {
    if ('error' in looks) return looks;
    defs.push(looks);
    at = applyCommand(at, looks);
  }
  const seated = seatedThere(at, there.setPieces, library);
  const copies = freshCopies({ ...there, setPieces: seated });
  const check = checkLayout(at, { tiles: copies.tiles, setPieces: copies.setPieces }, [], catalog, library);
  if (!check.ok) return { error: `on ${levelName(level)} here it ${check.reason}` };
  if (clip.stood && doc.terrain) {
    const layout: EditCommand = { kind: 'batch', commands: [{ kind: 'addTiles', tiles: copies.tiles }, { kind: 'addSetPieces', setPieces: copies.setPieces }] };
    const down = putPastedDown(expandSetPieces(applyCommand(at, layout), library, catalog).map, clip.entities, there.entities, clip.stood, level * levelHeight, risenPieces(there.setPieces, seated), catalog);
    down.forEach((e, i) => (copies.entities[i]!.position = e.position));
  }
  const add: EditCommand = { kind: 'batch', commands: [...defs, { kind: 'addTiles', tiles: copies.tiles }, { kind: 'addEntities', entities: copies.entities }, { kind: 'addSetPieces', setPieces: copies.setPieces }] };
  const groups = addGroupsCommand(applyCommand(doc, add), copiedGroups(clip.groups, copies.idMap, clip, copies));
  return {
    command: groups ? { kind: 'batch', commands: [add, groups] } : add,
    selection: { tiles: copies.tiles.map((t) => t.id), entities: copies.entities.map((e) => e.id), ...(copies.setPieces.length ? { setPieces: copies.setPieces.map((p) => p.id) } : {}) },
  };
}
