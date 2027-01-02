import type { ScenarioLogic } from '../map/logic.ts';
import type { BloodSettings, BotHint, EditorNote, Faction, GlassSettings, MapBotSet, MapPath, MapPhysics, MapBounds, MatchDefaults, MapDocument, MapEntity, MapGroup, SetPieceDefinition, SetPieceLookDef, SetPiecePlacement, TeamSetup, TilePlacement } from '../map/schema.ts';
import type { TerrainData } from '../map/terrain.ts';
import type { Backdrop } from '../map/backdrop.ts';
import type { MapWeather } from '../map/weather.ts';
import type { CombatRules } from '../sim/combatRules.ts';
import type { AmbienceChoice, IndoorAmbienceChoice } from '../map/ambience.ts';

/** A map's boundary and, when one is drawn, its playable area. */
export type PlayLimits = Pick<MapDocument, 'bounds' | 'playArea'>;

/**
 * Editor mutations as invertible commands (v1 spec §8.9). Commands carry the
 * full before/after items, so inverting never needs to look at the document,
 * and a multi-object operation is a single `batch` = one undo step.
 */
export type EditCommand =
  | { kind: 'addTiles'; tiles: TilePlacement[] }
  | { kind: 'removeTiles'; tiles: TilePlacement[] }
  | { kind: 'updateTiles'; before: TilePlacement[]; after: TilePlacement[] }
  | { kind: 'addEntities'; entities: MapEntity[] }
  | { kind: 'removeEntities'; entities: MapEntity[] }
  | { kind: 'updateEntities'; before: MapEntity[]; after: MapEntity[] }
  | { kind: 'setMetadata'; before: Partial<MapDocument['metadata']>; after: Partial<MapDocument['metadata']> }
  | { kind: 'setTheme'; before: string; after: string }
  /** Scenario logic is edited as a whole block: it is small, and whole-block undo keeps rule edits exact. */
  | { kind: 'setLogic'; before: ScenarioLogic; after: ScenarioLogic }
  | { kind: 'setFactions'; before: Faction[]; after: Faction[] }
  /** Terrain is replaced whole: one brush stroke = one undo step. */
  | { kind: 'setTerrain'; before: TerrainData | null; after: TerrainData | null }
  | { kind: 'setBounds'; before: MapBounds | null; after: MapBounds | null }
  /** The drawn playable area and the rectangle round it, together. */
  | { kind: 'setPlayArea'; before: PlayLimits; after: PlayLimits }
  | { kind: 'setTeamSetup'; before: TeamSetup | null; after: TeamSetup | null }
  | { kind: 'setMapBots'; before: MapBotSet | null; after: MapBotSet | null }
  /** Which looks random bots wear (MapDocument.botCast); null or empty: every look (the document then has no `botCast` key). */
  | { kind: 'setBotCast'; before: string[] | null; after: string[] | null }
  /** The map's default weapon set (MapDocument.weaponSet); null: Standard (the document then has no `weaponSet` key). */
  | { kind: 'setWeaponSet'; before: string | null; after: string | null }
  /** The map's match defaults (MapDocument.matchDefaults, v78); null: none (the document then has no `matchDefaults` key). */
  | { kind: 'setMatchDefaults'; before: MatchDefaults | null; after: MatchDefaults | null }
  /** The map's combat rules (MapDocument.combatRules, v56); null: the standard (the document then has no `combatRules` key). */
  | { kind: 'setCombatRules'; before: CombatRules | null; after: CombatRules | null }
  /** The map's ambience bed (MapDocument.ambience, v57); null: by its theme (the document then has no `ambience` key). */
  | { kind: 'setAmbience'; before: AmbienceChoice | null; after: AmbienceChoice | null }
  /** The map's indoor bed (MapDocument.indoorAmbience, v59); null: none (the document then has no `indoorAmbience` key). */
  | { kind: 'setIndoorAmbience'; before: IndoorAmbienceChoice | null; after: IndoorAmbienceChoice | null }
  | { kind: 'setBackdrop'; before: Backdrop | null; after: Backdrop | null }
  | { kind: 'setBlood'; before: BloodSettings | null; after: BloodSettings | null }
  | { kind: 'setPhysics'; before: MapPhysics | null; after: MapPhysics | null }
  /** Map-wide glass settings (null: defaults; the document then has no `glass` key). */
  | { kind: 'setGlass'; before: GlassSettings | null; after: GlassSettings | null }
  /** Paths are replaced as a list: one point placed, moved or deleted = one undo step. Null: none. */
  | { kind: 'setPaths'; before: MapPath[] | null; after: MapPath[] | null }
  /** Set-piece placements (v27; the document has no `setPieces` key once the last one goes). */
  | { kind: 'addSetPieces'; setPieces: SetPiecePlacement[] }
  | { kind: 'removeSetPieces'; setPieces: SetPiecePlacement[] }
  | { kind: 'updateSetPieces'; before: SetPiecePlacement[]; after: SetPiecePlacement[] }
  /** The map's own set-piece definitions, replaced as a list (null: none, and no `setPieceDefs` key). */
  | { kind: 'setSetPieceDefs'; before: SetPieceDefinition[] | null; after: SetPieceDefinition[] | null }
  /** The map's own looks (v47, painting Phase 5), replaced as a list (null: none, and no `lookDefs` key). */
  | { kind: 'setLookDefs'; before: SetPieceLookDef[] | null; after: SetPieceLookDef[] | null }
  /** MapMaker's groups (v31), replaced as a list (null or empty: none, and no `groups` key). */
  | { kind: 'setGroups'; before: MapGroup[] | null; after: MapGroup[] | null }
  /** Note pins (v31), replaced as a list: one added, edited, moved or deleted = one undo step (null or empty: none, and no `editorNotes` key). */
  | { kind: 'setNotes'; before: EditorNote[] | null; after: EditorNote[] | null }
  /** Bot hints (v33), replaced as a list: one added, edited, moved or deleted = one undo step (null or empty: none, and no `botHints` key). */
  | { kind: 'setBotHints'; before: BotHint[] | null; after: BotHint[] | null }
  /** The time of day (v34, hours 0-24; null: the sky's own look, and no `timeOfDay` key). */
  | { kind: 'setTimeOfDay'; before: number | null; after: number | null }
  /** Weather (v34; null: clear, and no `weather` key). */
  | { kind: 'setWeather'; before: MapWeather | null; after: MapWeather | null }
  /** The day cycle (map/dayCycle.ts, minutes a whole day; 0: Off, stored; null: the 24 min default, and no `dayCycle` key). */
  | { kind: 'setDayCycle'; before: number | null; after: number | null }
  /**
   * The whole document at once (MapMaker's Open… → Versions… → Restore: a saved version brought back as one undo step).
   * The documents are the exact ones on either side.
   */
  | { kind: 'setDocument'; before: MapDocument; after: MapDocument }
  | { kind: 'batch'; commands: EditCommand[] };

export class CommandError extends Error {}

function replaceById<T extends { id: string }>(list: readonly T[], items: readonly T[]): T[] {
  const byId = new Map(items.map((i) => [i.id, i]));
  let found = 0;
  const out = list.map((x) => {
    const r = byId.get(x.id);
    if (r) found++;
    return r ?? x;
  });
  if (found !== items.length) throw new CommandError('update refers to a missing item');
  return out;
}

function removeById<T extends { id: string }>(list: readonly T[], items: readonly T[]): T[] {
  const ids = new Set(items.map((i) => i.id));
  const out = list.filter((x) => !ids.has(x.id));
  if (list.length - out.length !== ids.size) throw new CommandError('remove refers to a missing item');
  return out;
}

function addUnique<T extends { id: string }>(list: readonly T[], items: readonly T[]): T[] {
  const ids = new Set(list.map((x) => x.id));
  for (const i of items) if (ids.has(i.id)) throw new CommandError(`ID ${i.id} already exists`);
  return [...list, ...items];
}

/** Apply a command, returning a new document. The input document is never mutated. */
export function applyCommand(doc: MapDocument, cmd: EditCommand): MapDocument {
  const cs = doc.classicStructure;
  switch (cmd.kind) {
    case 'addTiles':
      return { ...doc, classicStructure: { ...cs, tiles: addUnique(cs.tiles, cmd.tiles) } };
    case 'removeTiles':
      return { ...doc, classicStructure: { ...cs, tiles: removeById(cs.tiles, cmd.tiles) } };
    case 'updateTiles':
      return { ...doc, classicStructure: { ...cs, tiles: replaceById(cs.tiles, cmd.after) } };
    case 'addEntities':
      return { ...doc, entities: addUnique(doc.entities, cmd.entities) };
    case 'removeEntities':
      return { ...doc, entities: removeById(doc.entities, cmd.entities) };
    case 'updateEntities':
      return { ...doc, entities: replaceById(doc.entities, cmd.after) };
    case 'setMetadata':
      return { ...doc, metadata: { ...doc.metadata, ...cmd.after } };
    case 'setTheme':
      return { ...doc, classicStructure: { ...cs, theme: cmd.after } };
    case 'setLogic':
      return { ...doc, logic: cmd.after };
    case 'setFactions':
      return { ...doc, factions: cmd.after };
    case 'setTerrain':
      return { ...doc, terrain: cmd.after };
    case 'setBounds':
      return { ...doc, bounds: cmd.after };
    case 'setPlayArea': {
      const { playArea: _was, ...rest } = doc;
      return { ...rest, bounds: cmd.after.bounds, ...(cmd.after.playArea ? { playArea: cmd.after.playArea } : {}) };
    }
    case 'setTeamSetup':
      return { ...doc, teamSetup: cmd.after };
    case 'setBackdrop':
      return { ...doc, backdrop: cmd.after };
    case 'setBlood':
      return { ...doc, blood: cmd.after };
    case 'setPhysics':
      return { ...doc, physics: cmd.after };
    case 'setGlass': {
      const { glass: _old, ...rest } = doc;
      return cmd.after ? { ...rest, glass: cmd.after } : rest;
    }
    case 'setMapBots': {
      const { bots: _old, ...rest } = doc;
      return cmd.after ? { ...rest, bots: cmd.after } : rest;
    }
    case 'setBotCast': {
      const { botCast: _old, ...rest } = doc;
      return cmd.after?.length ? { ...rest, botCast: [...cmd.after] } : rest;
    }
    case 'setWeaponSet': {
      const { weaponSet: _old, ...rest } = doc;
      return cmd.after ? { ...rest, weaponSet: cmd.after } : rest;
    }
    case 'setMatchDefaults': {
      const { matchDefaults: _old, ...rest } = doc;
      return cmd.after ? { ...rest, matchDefaults: structuredClone(cmd.after) } : rest;
    }
    case 'setAmbience': {
      const { ambience: _old, ...rest } = doc;
      return cmd.after ? { ...rest, ambience: cmd.after } : rest;
    }
    case 'setIndoorAmbience': {
      const { indoorAmbience: _old, ...rest } = doc;
      return cmd.after ? { ...rest, indoorAmbience: cmd.after } : rest;
    }
    case 'setCombatRules': {
      const { combatRules: _old, ...rest } = doc;
      return cmd.after && Object.keys(cmd.after).length ? { ...rest, combatRules: { ...cmd.after } as MapDocument['combatRules'] } : rest;
    }
    case 'setPaths': {
      const { paths: _old, ...rest } = doc;
      return cmd.after?.length ? { ...rest, paths: cmd.after } : rest;
    }
    case 'addSetPieces':
      return withSetPieces(doc, addUnique(doc.setPieces ?? [], cmd.setPieces));
    case 'removeSetPieces':
      return withSetPieces(doc, removeById(doc.setPieces ?? [], cmd.setPieces));
    case 'updateSetPieces':
      return withSetPieces(doc, replaceById(doc.setPieces ?? [], cmd.after));
    case 'setSetPieceDefs': {
      const { setPieceDefs: _old, ...rest } = doc;
      return cmd.after?.length ? { ...rest, setPieceDefs: cmd.after } : rest;
    }
    case 'setLookDefs': {
      const { lookDefs: _old, ...rest } = doc;
      return cmd.after?.length ? { ...rest, lookDefs: cmd.after } : rest;
    }
    case 'setGroups': {
      const { groups: _old, ...rest } = doc;
      return cmd.after?.length ? { ...rest, groups: cmd.after } : rest;
    }
    case 'setNotes': {
      const { editorNotes: _old, ...rest } = doc;
      return cmd.after?.length ? { ...rest, editorNotes: cmd.after } : rest;
    }
    case 'setTimeOfDay': {
      const { timeOfDay: _old, ...rest } = doc;
      return cmd.after === null ? rest : { ...rest, timeOfDay: cmd.after };
    }
    case 'setWeather': {
      const { weather: _old, ...rest } = doc;
      return cmd.after ? { ...rest, weather: { ...cmd.after } } : rest;
    }
    case 'setDayCycle': {
      const { dayCycle: _old, ...rest } = doc;
      return cmd.after === null ? rest : { ...rest, dayCycle: cmd.after };
    }
    case 'setBotHints': {
      const { botHints: _old, ...rest } = doc;
      return cmd.after?.length ? { ...rest, botHints: cmd.after } : rest;
    }
    case 'batch':
      return cmd.commands.reduce(applyCommand, doc);
    case 'setDocument':
      return cmd.after;
  }
}

/** The document with these placements (none: no `setPieces` key, so a map without set pieces saves as before). */
function withSetPieces(doc: MapDocument, list: SetPiecePlacement[]): MapDocument {
  const { setPieces: _old, ...rest } = doc;
  return list.length ? { ...rest, setPieces: list } : rest;
}

export function invertCommand(cmd: EditCommand): EditCommand {
  switch (cmd.kind) {
    case 'addTiles':
      return { kind: 'removeTiles', tiles: cmd.tiles };
    case 'removeTiles':
      return { kind: 'addTiles', tiles: cmd.tiles };
    case 'updateTiles':
      return { kind: 'updateTiles', before: cmd.after, after: cmd.before };
    case 'addEntities':
      return { kind: 'removeEntities', entities: cmd.entities };
    case 'removeEntities':
      return { kind: 'addEntities', entities: cmd.entities };
    case 'updateEntities':
      return { kind: 'updateEntities', before: cmd.after, after: cmd.before };
    case 'setMetadata':
      return { kind: 'setMetadata', before: cmd.after, after: cmd.before };
    case 'setTheme':
      return { kind: 'setTheme', before: cmd.after, after: cmd.before };
    case 'setLogic':
      return { kind: 'setLogic', before: cmd.after, after: cmd.before };
    case 'setFactions':
      return { kind: 'setFactions', before: cmd.after, after: cmd.before };
    case 'setTerrain':
      return { kind: 'setTerrain', before: cmd.after, after: cmd.before };
    case 'setBounds':
      return { kind: 'setBounds', before: cmd.after, after: cmd.before };
    case 'setPlayArea':
      return { kind: 'setPlayArea', before: cmd.after, after: cmd.before };
    case 'setTeamSetup':
      return { kind: 'setTeamSetup', before: cmd.after, after: cmd.before };
    case 'setBackdrop':
      return { kind: 'setBackdrop', before: cmd.after, after: cmd.before };
    case 'setBlood':
      return { kind: 'setBlood', before: cmd.after, after: cmd.before };
    case 'setPhysics':
      return { kind: 'setPhysics', before: cmd.after, after: cmd.before };
    case 'setGlass':
      return { kind: 'setGlass', before: cmd.after, after: cmd.before };
    case 'setMapBots':
      return { kind: 'setMapBots', before: cmd.after, after: cmd.before };
    case 'setPaths':
      return { kind: 'setPaths', before: cmd.after, after: cmd.before };
    case 'setBotCast':
      return { kind: 'setBotCast', before: cmd.after, after: cmd.before };
    case 'setWeaponSet':
      return { kind: 'setWeaponSet', before: cmd.after, after: cmd.before };
    case 'setMatchDefaults':
      return { kind: 'setMatchDefaults', before: cmd.after, after: cmd.before };
    case 'setCombatRules':
      return { kind: 'setCombatRules', before: cmd.after, after: cmd.before };
    case 'setAmbience':
      return { kind: 'setAmbience', before: cmd.after, after: cmd.before };
    case 'setIndoorAmbience':
      return { kind: 'setIndoorAmbience', before: cmd.after, after: cmd.before };
    case 'addSetPieces':
      return { kind: 'removeSetPieces', setPieces: cmd.setPieces };
    case 'removeSetPieces':
      return { kind: 'addSetPieces', setPieces: cmd.setPieces };
    case 'updateSetPieces':
      return { kind: 'updateSetPieces', before: cmd.after, after: cmd.before };
    case 'setSetPieceDefs':
      return { kind: 'setSetPieceDefs', before: cmd.after, after: cmd.before };
    case 'setLookDefs':
      return { kind: 'setLookDefs', before: cmd.after, after: cmd.before };
    case 'setGroups':
      return { kind: 'setGroups', before: cmd.after, after: cmd.before };
    case 'setNotes':
      return { kind: 'setNotes', before: cmd.after, after: cmd.before };
    case 'setBotHints':
      return { kind: 'setBotHints', before: cmd.after, after: cmd.before };
    case 'setTimeOfDay':
      return { kind: 'setTimeOfDay', before: cmd.after, after: cmd.before };
    case 'setWeather':
      return { kind: 'setWeather', before: cmd.after, after: cmd.before };
    case 'setDayCycle':
      return { kind: 'setDayCycle', before: cmd.after, after: cmd.before };
    case 'setDocument':
      return { kind: 'setDocument', before: cmd.after, after: cmd.before };
    case 'batch':
      return { kind: 'batch', commands: cmd.commands.map(invertCommand).reverse() };
  }
}

export function isEmptyCommand(cmd: EditCommand): boolean {
  switch (cmd.kind) {
    case 'addTiles':
    case 'removeTiles':
      return cmd.tiles.length === 0;
    case 'addEntities':
    case 'removeEntities':
      return cmd.entities.length === 0;
    case 'addSetPieces':
    case 'removeSetPieces':
      return cmd.setPieces.length === 0;
    case 'updateTiles':
    case 'updateEntities':
    case 'updateSetPieces':
      return cmd.after.length === 0;
    case 'setMetadata':
      return Object.keys(cmd.after).length === 0;
    case 'setTheme':
    case 'setTerrain':
      return cmd.before === cmd.after;
    case 'setLogic':
    case 'setFactions':
    case 'setBounds':
    case 'setPlayArea':
    case 'setTeamSetup':
    case 'setBackdrop':
    case 'setBlood':
    case 'setPhysics':
    case 'setGlass':
    case 'setMapBots':
    case 'setBotCast':
    case 'setWeaponSet':
    case 'setMatchDefaults':
    case 'setCombatRules':
    case 'setAmbience':
    case 'setIndoorAmbience':
    case 'setPaths':
    case 'setSetPieceDefs':
    case 'setLookDefs':
    case 'setGroups':
    case 'setNotes':
    case 'setBotHints':
    case 'setTimeOfDay':
    case 'setWeather':
    case 'setDayCycle':
      return JSON.stringify(cmd.before) === JSON.stringify(cmd.after);
    case 'setDocument':
      return cmd.before === cmd.after;
    case 'batch':
      return cmd.commands.every(isEmptyCommand);
  }
}

/**
 * Undo by patch (docs/MAPMAKER_TERRAIN.md, T1b). A step used to keep the whole terrain on both of its sides, so 500
 * strokes kept 500 copies of the height grid. The history now keeps, for a terrain change that leaves the grid's size
 * alone, only the rectangle of heights, painted cells and plant cover that changed (before and after), and its documents
 * without their terrain: undo and redo put the rectangle back into the terrain as it is. Callers and `onChange` still see
 * whole `setTerrain` commands, built again when a step is undone or redone.
 */
type ArrayPatch =
  | { whole: true; before: number[]; after: number[] }
  | { whole: false; width: number; c0: number; r0: number; w: number; h: number; before: number[]; after: number[] };

interface TerrainPatch {
  kind: 'terrainPatch';
  /** The terrain on either side without its three arrays (the rest is small, and shared). */
  metaBefore: TerrainData;
  metaAfter: TerrainData;
  heights: ArrayPatch | null;
  materials: ArrayPatch | null;
  foliage: ArrayPatch | null;
}

type StoredCommand = Exclude<EditCommand, { kind: 'batch' }> | TerrainPatch | { kind: 'batch'; commands: StoredCommand[] };

const NO_NUMBERS: number[] = [];

/** What changed between two arrays laid out `width` to a row: null when nothing did. */
function diffArray(a: number[], b: number[], width: number): ArrayPatch | null {
  if (a === b) return null;
  if (a.length !== b.length || width < 1 || a.length % width !== 0) return { whole: true, before: a, after: b };
  let first = -1;
  let last = -1;
  let c0 = width;
  let c1 = -1;
  for (let i = 0; i < a.length; i++) {
    // (Object.is: a 0 that became -0 is a change too, so undo gives the very numbers back.)
    if (Object.is(a[i], b[i])) continue;
    if (first < 0) first = i;
    last = i;
    const c = i % width;
    if (c < c0) c0 = c;
    if (c > c1) c1 = c;
  }
  if (first < 0) return null;
  const r0 = Math.floor(first / width);
  const h = Math.floor(last / width) - r0 + 1;
  const w = c1 - c0 + 1;
  const before = new Array<number>(w * h);
  const after = new Array<number>(w * h);
  for (let r = 0; r < h; r++) {
    const from = (r0 + r) * width + c0;
    for (let c = 0; c < w; c++) {
      before[r * w + c] = a[from + c]!;
      after[r * w + c] = b[from + c]!;
    }
  }
  return { whole: false, width, c0, r0, w, h, before, after };
}

function patchArray(arr: number[], p: ArrayPatch | null, forward: boolean): number[] {
  if (!p) return arr;
  const block = forward ? p.after : p.before;
  if (p.whole) return block;
  const out = arr.slice();
  for (let r = 0; r < p.h; r++) {
    const to = (p.r0 + r) * p.width + p.c0;
    for (let c = 0; c < p.w; c++) out[to + c] = block[r * p.w + c]!;
  }
  return out;
}

/**
 * A command as the history keeps it, made from the terrain as it is before the command (not from the command's own
 * `before`, which `applyCommand` never reads): terrain changes on one grid as patches. Also the terrain it leaves.
 */
function storeCommand(cmd: EditCommand, terrain: TerrainData | null): { stored: StoredCommand; terrain: TerrainData | null } {
  if (cmd.kind === 'batch') {
    const commands: StoredCommand[] = [];
    let t = terrain;
    for (const c of cmd.commands) {
      const r = storeCommand(c, t);
      commands.push(r.stored);
      t = r.terrain;
    }
    return { stored: { kind: 'batch', commands }, terrain: t };
  }
  if (cmd.kind === 'setDocument') return { stored: cmd, terrain: cmd.after.terrain ?? null };
  if (cmd.kind !== 'setTerrain') return { stored: cmd, terrain };
  const a = terrain;
  const b = cmd.after;
  if (!a || !b || a === b || a.cols !== b.cols || a.rows !== b.rows) return { stored: { kind: 'setTerrain', before: a, after: b }, terrain: b };
  return {
    stored: {
      kind: 'terrainPatch',
      metaBefore: { ...a, heights: NO_NUMBERS, materials: NO_NUMBERS, foliage: NO_NUMBERS },
      metaAfter: { ...b, heights: NO_NUMBERS, materials: NO_NUMBERS, foliage: NO_NUMBERS },
      heights: diffArray(a.heights, b.heights, a.cols),
      materials: diffArray(a.materials, b.materials, a.cols - 1),
      foliage: diffArray(a.foliage, b.foliage, a.cols - 1),
    },
    terrain: b,
  };
}

/**
 * A stored command run forward (redo) or backward (undo) from the terrain as it is: the terrain it leaves, and the
 * whole command it was (or its inverse), for `onChange`.
 */
function replayStored(cmd: StoredCommand, terrain: TerrainData | null, forward: boolean): { terrain: TerrainData | null; command: EditCommand } {
  switch (cmd.kind) {
    case 'batch': {
      const commands: EditCommand[] = [];
      let t = terrain;
      for (const c of forward ? cmd.commands : [...cmd.commands].reverse()) {
        const r = replayStored(c, t, forward);
        t = r.terrain;
        commands.push(r.command);
      }
      return { terrain: t, command: { kind: 'batch', commands } };
    }
    case 'terrainPatch': {
      if (!terrain) throw new CommandError('the history has a terrain change, but the map has no terrain');
      const next: TerrainData = {
        ...(forward ? cmd.metaAfter : cmd.metaBefore),
        heights: patchArray(terrain.heights, cmd.heights, forward),
        materials: patchArray(terrain.materials, cmd.materials, forward),
        foliage: patchArray(terrain.foliage, cmd.foliage, forward),
      };
      return { terrain: next, command: { kind: 'setTerrain', before: terrain, after: next } };
    }
    case 'setTerrain':
      return forward ? { terrain: cmd.after, command: cmd } : { terrain: cmd.before, command: invertCommand(cmd) };
    case 'setDocument':
      return forward ? { terrain: cmd.after.terrain ?? null, command: cmd } : { terrain: cmd.before.terrain ?? null, command: invertCommand(cmd) };
    default:
      return { terrain, command: forward ? cmd : invertCommand(cmd) };
  }
}

/** A document as a step keeps it: without its terrain (the step's command says what the terrain was). */
function withoutTerrain(doc: MapDocument): MapDocument {
  return doc.terrain ? { ...doc, terrain: null } : doc;
}

function withTerrain(doc: MapDocument, terrain: TerrainData | null): MapDocument {
  return terrain ? { ...doc, terrain } : doc;
}

function storedNumbers(cmd: StoredCommand): number {
  if (cmd.kind === 'batch') return cmd.commands.reduce((n, c) => n + storedNumbers(c), 0);
  if (cmd.kind === 'terrainPatch') return [cmd.heights, cmd.materials, cmd.foliage].reduce((n, p) => n + (p ? p.before.length + p.after.length : 0), 0);
  if (cmd.kind === 'setTerrain') return [cmd.before, cmd.after].reduce((n, t) => n + (t ? t.heights.length + t.materials.length + t.foliage.length : 0), 0);
  return 0;
}

/**
 * What a step changes beside the document (the name of the structure in the Structure Designer): taken back and done
 * again with it. Either may give words for what is said of it (a designer's Save undone: My structures keeps it).
 */
export interface StepBeside {
  undo?(): string | void;
  redo?(): string | void;
}

export interface HistoryEntry {
  label: string;
  command: StoredCommand;
  beside?: StepBeside;
  /**
   * The documents on either side, without their terrain (undo by patch, above). Documents are immutable and share
   * structure, so this is cheap and makes undo restore item order exactly.
   */
  before: MapDocument;
  after: MapDocument;
}

/** What EditHistory tells its `onChange`: a command and the document it gave, or a document put in wholesale. */
export type HistoryChange = { command: EditCommand; doc: MapDocument; reset?: undefined; /** An undo (its command is the step's inverse). */ undo?: boolean } | { reset: MapDocument; command?: undefined; undo?: undefined };

/** A document with its undo and redo steps (EditHistory.snapshot); opaque outside EditHistory. */
export interface HistorySnapshot {
  readonly doc: MapDocument;
  readonly undo: readonly HistoryEntry[];
  readonly redo: readonly HistoryEntry[];
}

/** What a label starts with when it says what is done ("Move", "Add team"). Any other names a thing ("Building plinth"). */
const DEEDS = new Set(
  (
    'Add Also Bake Build Carry Change Clear Close Colour Convert Create Cut Delete Dig Disable Draw Dress Drop Duplicate ' +
    'Edit Enable Erase Explode Face Fill Fit Flip Group Hang Hide Join Lay Make Mark Mirror Move Nudge Open Order Paint ' +
    'Pair Paste Pin Place Promote Recolour Remove Rename Reorder Repaint Repeat Replace Reset Resize Restore Retake Reverse ' +
    'Rotate Save Set Settle Show Smooth Stop Swap Take Tint Turn Ungroup Unmark Update Use'
  ).split(' '),
);

/**
 * A refused edit in a sentence, whatever its label: "Can't move: it would stand in a wall", and where the label names a
 * thing "Building plinth: nothing changed. This building is mirrored…". A first word not listed above is taken for a name,
 * which reads right for a deed too. What a label says after a colon ("Erase: Stair", "Wall: Window") is left out.
 */
export function refusalWords(label: string, reason: string): string {
  const what = label.split(': ', 1)[0]!;
  const deed = DEEDS.has(what.split(' ', 1)[0]!) && !what.startsWith('Set piece ');
  if (deed) return `Can't ${what.charAt(0).toLowerCase()}${what.slice(1)}: ${reason}`;
  return `${what}: nothing changed. ${reason.charAt(0).toUpperCase()}${reason.slice(1)}`;
}

/** Undo/redo history over an immutable MapDocument. */
export class EditHistory {
  private undoStack: HistoryEntry[] = [];
  private redoStack: HistoryEntry[] = [];
  /** Increments on every change, so views can cheaply detect staleness. */
  revision = 0;
  /**
   * Told of every change: the command applied and the document it gave (undo: the inverse of the step's command; a
   * stroke: each edit as it joins), or the document replaced (`reset`). MapMaker's budget bar counts from it.
   */
  onChange: ((change: HistoryChange) => void) | null = null;
  /** The words of the step last taken back or done again on what it changed beside the document (StepBeside). */
  saysBeside: string | undefined;

  constructor(
    private current: MapDocument,
    private readonly limit = 500,
  ) {}

  get doc(): MapDocument {
    return this.current;
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  get undoLabel(): string | undefined {
    return this.undoStack[this.undoStack.length - 1]?.label;
  }

  get redoLabel(): string | undefined {
    return this.redoStack[this.redoStack.length - 1]?.label;
  }

  /** The last `n` undo steps' labels, the newest first (MapMaker's undo history list). */
  undoLabels(n = 20): string[] {
    return this.undoStack.slice(-n).map((e) => e.label).reverse();
  }

  /** While a stroke is open (beginStroke … endStroke), its edits join one undo step. */
  private stroke: { open: boolean; entry: HistoryEntry | null } = { open: false, entry: null };

  /** Start a stroke: drag-painting, drag-erasing and the like undo in one step. */
  beginStroke(): void {
    this.stroke = { open: true, entry: null };
  }

  endStroke(): void {
    this.stroke = { open: false, entry: null };
  }

  /**
   * Apply and record a command. Throws CommandError (leaving history untouched) if it does not apply. `beside`: what the
   * step has changed beside the document; with that it is a step of its own even where its command changes nothing.
   */
  execute(label: string, command: EditCommand, beside?: StepBeside): void {
    if (isEmptyCommand(command) && !beside) return;
    const before = this.current;
    const after = applyCommand(before, command);
    this.current = after;
    const top = this.undoStack[this.undoStack.length - 1];
    if (this.stroke.open && this.stroke.entry && top === this.stroke.entry && !beside) {
      top.command = { kind: 'batch', commands: [top.command, storeCommand(command, before.terrain ?? null).stored] };
      top.after = withoutTerrain(after);
      this.redoStack = [];
      this.revision++;
      this.onChange?.({ command, doc: after });
      return;
    }
    // (A whole document put in is kept with the document it really replaced, whatever the command's `before` says.)
    const stored: StoredCommand = command.kind === 'setDocument' ? { kind: 'setDocument', before, after: command.after } : storeCommand(command, before.terrain ?? null).stored;
    const entry: HistoryEntry = { label, command: stored, before: withoutTerrain(before), after: withoutTerrain(after), ...(beside ? { beside } : {}) };
    if (this.stroke.open && !beside) this.stroke.entry = entry;
    this.undoStack.push(entry);
    if (this.undoStack.length > this.limit) this.undoStack.shift();
    this.redoStack = [];
    this.revision++;
    this.onChange?.({ command, doc: after });
  }

  undo(): string | undefined {
    this.endStroke();
    this.saysBeside = undefined;
    const entry = this.undoStack.pop();
    if (!entry) return undefined;
    const back = replayStored(entry.command, this.current.terrain ?? null, false);
    // (A whole document put in, Restore version, comes back as the very document it was: the command holds it.)
    this.current = entry.command.kind === 'setDocument' ? entry.command.before : withTerrain(entry.before, back.terrain);
    this.redoStack.push(entry);
    this.revision++;
    this.onChange?.({ command: back.command, doc: this.current, undo: true });
    this.saysBeside = entry.beside?.undo?.() || undefined;
    return entry.label;
  }

  redo(): string | undefined {
    this.endStroke();
    this.saysBeside = undefined;
    const entry = this.redoStack.pop();
    if (!entry) return undefined;
    const again = replayStored(entry.command, this.current.terrain ?? null, true);
    this.current = entry.command.kind === 'setDocument' ? entry.command.after : withTerrain(entry.after, again.terrain);
    this.undoStack.push(entry);
    this.revision++;
    this.onChange?.({ command: again.command, doc: this.current });
    this.saysBeside = entry.beside?.redo?.() || undefined;
    return entry.label;
  }

  /**
   * How many terrain numbers (heights, painted cells, plant cover) the undo and redo steps keep: what undo by patch
   * keeps small. For tests and measurements.
   */
  get keptTerrainNumbers(): number {
    return [...this.undoStack, ...this.redoStack].reduce((n, e) => n + storedNumbers(e.command), 0);
  }

  /** The document with its undo and redo steps, to put back later with `restore` (MapMaker's New: mapSaving.ts switchTo). */
  snapshot(): HistorySnapshot {
    return { doc: this.current, undo: [...this.undoStack], redo: [...this.redoStack] };
  }

  /** Put a `snapshot` back: its document and its undo and redo steps. A change like any other (the revision moves on). */
  restore(s: HistorySnapshot): void {
    this.endStroke();
    this.current = s.doc;
    this.undoStack = [...s.undo];
    this.redoStack = [...s.redo];
    this.revision++;
    this.onChange?.({ reset: s.doc });
  }

  /** Replace the document wholesale (open/new). Clears history. */
  reset(doc: MapDocument): void {
    this.current = doc;
    this.undoStack = [];
    this.redoStack = [];
    this.revision++;
    this.onChange?.({ reset: doc });
  }
}

// New ids (newId, setIdRandom) live in ids.ts: the menu seeds them in test mode without the edit commands.
export { newId, setIdRandom } from './ids.ts';
