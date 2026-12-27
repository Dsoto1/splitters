import { SIDE_DIRS, coreCatalog, type EdgeStyle, type Side, type TileCatalog, type TileDefinition } from '../map/catalog.ts';
import { buildOccupancy, canAddFloor, cellKey, cellSlab, edgeKey, localCellKey, localSide, rotateXZ, tallEdgeBlock, type CellOccupant, type WorldBox } from '../map/geometry.ts';
import { EDGE_STYLE_LABELS } from '../map/tileOptions.ts';
import type { SurfaceSlot } from '../map/materials.ts';
import { emptyLogic } from '../map/logic.ts';
import { DESTRUCTIBLE_SPECS, TRAP_SPECS } from '../sim/scenarioDefs.ts';
import { ELECTRIC_FENCE } from '../map/border.ts';
import { BREAKTHROUGH_MAX_SECTORS, MAP_FORMAT, MAP_FORMAT_VERSION, type BreakthroughObjective, type MapDocument, type MapEntity, type PropEntity, type Rotation, type SurfaceStyle, type TilePlacement, type TrapKind, type BlockBehaviour, type Liquid, type LightFixture, type EncounterEntrance, type GlassKind } from '../map/schema.ts';
import { newId, type EditCommand } from './commands.ts';
import { mapLooksCommand } from './mapLooks.ts';
import { LAKE_CARD_DEPTH, newLake } from '../map/lakes.ts';
import { terrainHeightAt } from '../map/terrain.ts';
import { buildLimitReason, buildLimitShort, insideBuildLimit } from './buildArea.ts';
import { getProp } from '../content/props.ts';
import { envVariant, getEnvSpecies } from '../content/environment.ts';
import { getKitFamily } from '../content/kitProps.ts';
import { DEFAULT_TEAMS, mapTeams } from '../sim/npc.ts';
import { BoxesByPlace, FLOAT_TOLERANCE, OVER_BED, bedsOn, carriedOn, floatingProps, restsAcross, supportBoxes, supportUnder, underfoot, type Beds } from '../map/settle.ts';
import { piecesFor, setPieceCells, setPieceFootprint, setPieceMirrorProblem, type SetPieceLibrary } from '../map/setPieces.ts';
import { builtInSetPieces } from '../map/setPieceLibrary.ts';
import type { SetPiecePlacement } from '../map/schema.ts';
import { UNLOCKS, unlockKey } from '../net/unlocks.ts';

/** What a new Prize Bubble holds: the first reward meant for a prize bubble (net/unlocks.ts), else nothing. */
const PRIZE_DEFAULT_UNLOCK = ((u) => (u ? unlockKey(u) : ''))(UNLOCKS.find((x) => 'prize' in x.how));

/** Editor-level selection: stable IDs only, never object references or indices. */
export interface Selection {
  tiles: string[];
  entities: string[];
  /** Set-piece placements (v27), each selected as one. Absent: none. */
  setPieces?: string[];
}

export const emptySelection = (): Selection => ({ tiles: [], entities: [] });

/**
 * Whether a placement fits. A refusal has its `reason` (what is in the way and what to do instead: toasts, the status
 * line) and `short`, the same in a few words for the ghost's note beside the pointer ("Overlaps the Corridor on
 * Level 1").
 */
export type PlacementCheck = { ok: true } | { ok: false; reason: string; short: string; conflicts: string[] };

/** Grid cells a placement would occupy. */
export function placementCells(p: Pick<TilePlacement, 'tile' | 'x' | 'y' | 'z' | 'rotation'>, catalog: TileCatalog = coreCatalog): [number, number, number][] | null {
  const def = catalog.get(p.tile);
  if (!def) return null;
  return def.cells.map(([dx, dy, dz]) => {
    const [rx, ry] = rotateXZ(dx, dy, p.rotation);
    return [p.x + rx, p.y + ry, p.z + dz];
  });
}

/** Display name of a level, as MapMaker's level bar shows it: Ground, Level 1, Basement… */
export function levelName(level: number): string {
  if (level === 0) return 'Ground';
  if (level > 0) return `Level ${level}`;
  return level === -1 ? 'Basement' : `Basement ${-level}`;
}

/**
 * Check that placements fit: known tiles, inside grid bounds, and no overlap with tiles not being replaced or with a
 * set piece's footprint. A refusal says what is in the way and what to do instead (MapMaker shows it as is).
 */
export function checkPlacement(doc: MapDocument, placements: readonly TilePlacement[], ignoreIds: readonly string[] = [], catalog: TileCatalog = coreCatalog, library: SetPieceLibrary = builtInSetPieces()): PlacementCheck {
  return checkLayout(doc, { tiles: placements }, ignoreIds, catalog, library);
}

/**
 * Tiles and set pieces placed or moved together: each one's cells on the grid (a set piece's whole footprint, every
 * level of it), against the tiles and set pieces staying where they are (all but these and `ignoreIds`) and against
 * each other. Tiles and set pieces both hold their cells alone.
 */
export function checkLayout(doc: MapDocument, moving: { tiles?: readonly TilePlacement[]; setPieces?: readonly SetPiecePlacement[] }, ignoreIds: readonly string[] = [], catalog: TileCatalog = coreCatalog, library: SetPieceLibrary = builtInSetPieces()): PlacementCheck {
  const tiles = moving.tiles ?? [];
  const placements = moving.setPieces ?? [];
  const ignore = new Set([...ignoreIds, ...tiles.map((p) => p.id), ...placements.map((p) => p.id)]);
  const others: MapDocument = { ...doc, classicStructure: { ...doc.classicStructure, tiles: doc.classicStructure.tiles.filter((t) => !ignore.has(t.id)) } };
  const { cells } = buildOccupancy(others, catalog);
  const pieces = piecesFor(doc, library);
  const held = doc.setPieces?.length ? setPieceCells(doc, pieces, ignore) : new Map<string, SetPiecePlacement>();
  const claimed = new Map<string, string>();
  const conflicts = new Set<string>();
  let first: { occ: CellOccupant; z: number; byPiece: boolean } | undefined;
  let inside: { p: SetPiecePlacement; z: number; byPiece: boolean } | undefined;
  const claim = (id: string, x: number, y: number, z: number, byPiece: boolean): PlacementCheck | null => {
    if (!insideBuildLimit(x, y, z)) return { ok: false, reason: buildLimitReason(doc, z), short: buildLimitShort(z), conflicts: [] };
    const key = cellKey(x, y, z);
    const hit = cells.get(key);
    if (hit) {
      conflicts.add(hit.placement.id);
      first ??= { occ: hit, z, byPiece };
    }
    const piece = held.get(key);
    if (piece) {
      conflicts.add(piece.id);
      inside ??= { p: piece, z, byPiece };
    }
    const mine = claimed.get(key);
    if (mine && mine !== id) conflicts.add(mine);
    claimed.set(key, id);
    return null;
  };
  for (const p of tiles) {
    const pc = placementCells(p, catalog);
    if (!pc) return { ok: false, reason: `unknown tile ${p.tile}`, short: 'Unknown tile', conflicts: [] };
    for (const [x, y, z] of pc) {
      const refused = claim(p.id, x, y, z, false);
      if (refused) return refused;
    }
  }
  for (const p of placements) {
    const def = pieces.get(p.piece);
    if (!def) return { ok: false, reason: `unknown set piece ${p.piece}`, short: 'Unknown set piece', conflicts: [] };
    if (p.mirror && (def.mirror === 'none' || setPieceMirrorProblem(def, catalog))) return { ok: false, reason: `${def.displayName} can't be mirrored: place it unmirrored`, short: `${def.displayName} can't be mirrored`, conflicts: [] };
    for (const [x, y, z] of setPieceFootprint(p, def)) {
      const refused = claim(p.id, x, y, z, true);
      if (refused) return refused;
    }
  }
  if (!conflicts.size) return { ok: true };
  const name = (p: SetPiecePlacement) => pieces.get(p.piece)?.displayName ?? p.piece;
  let reason = 'overlaps another of the pieces being placed: spread them out';
  let short = 'Overlaps another piece being placed';
  if (first) {
    reason = first.byPiece ? `its footprint overlaps ${first.occ.def.displayName} on ${levelName(first.z)}: pick a free spot, or move or delete the ${first.occ.def.displayName} first` : overlapReason(first.occ, first.z);
    short = `Overlaps the ${first.occ.def.displayName} on ${levelName(first.z)}`;
  } else if (inside) {
    const n = name(inside.p);
    reason = inside.byPiece
      ? `its footprint overlaps the ${n} set piece on ${levelName(inside.z)}: pick a free spot, or move the ${n}`
      : `inside the ${n} set piece on ${levelName(inside.z)} (it holds every cell of its footprint): pick a free cell or another level, move the ${n}, or explode it into its parts to build into it`;
    short = inside.byPiece ? `Overlaps the ${n} set piece on ${levelName(inside.z)}` : `Inside the ${n} set piece on ${levelName(inside.z)}`;
  }
  return { ok: false, reason, short, conflicts: [...conflicts] };
}

/** Why a cell can't take a new tile, and what to do instead. */
function overlapReason(occ: CellOccupant, z: number): string {
  const name = occ.def.displayName;
  const storeys = new Set(occ.def.cells.map((c) => c[2])).size;
  const level = levelName(z);
  if (canAddFloor(occ.def, occ.local)) {
    if (cellSlab(occ)) return `overlaps ${name}: ${level} here is its upper storey, and it has a floor there already (stand things on it, or pick a free cell)`;
    return `overlaps ${name}: ${level} here is its upper storey (it stands ${storeys} levels tall). To put a floor there, place a Platform on it (it becomes the ${name}'s floor), or select the ${name} and tick “Floor on ${level}”`;
  }
  if (storeys > 1 && occ.level > 0) return `overlaps ${name}: ${level} here is part of it (it stands ${storeys} levels tall). Pick a free cell or another level, or move the ${name}`;
  return `overlaps ${name} on ${level}: pick a free cell or another level, or move or delete the ${name} first`;
}

/** The piece whose own upper storey is at a grid cell, if it can take a floor there (see `canAddFloor`). */
export function upperFloorAt(doc: MapDocument, x: number, y: number, z: number, catalog: TileCatalog = coreCatalog): { placement: TilePlacement; key: string; has: boolean } | null {
  const occ = buildOccupancy(doc, catalog).cells.get(cellKey(x, y, z));
  if (!occ || !canAddFloor(occ.def, occ.local)) return null;
  return { placement: occ.placement, key: localCellKey(occ.local), has: cellSlab(occ) };
}

/** A piece's upper storeys that can take a floor, by level (local dz), with how many of that level's cells have one. */
export function upperFloorLevels(t: TilePlacement, catalog: TileCatalog = coreCatalog): { dz: number; keys: string[]; on: number }[] {
  const def = catalog.get(t.tile);
  if (!def) return [];
  const byLevel = new Map<number, string[]>();
  for (const c of def.cells) if (canAddFloor(def, c)) byLevel.set(c[2], [...(byLevel.get(c[2]) ?? []), localCellKey(c)]);
  const have = new Set(t.upperFloors ?? []);
  return [...byLevel].sort((a, b) => a[0] - b[0]).map(([dz, keys]) => ({ dz, keys, on: keys.filter((k) => have.has(k)).length }));
}

/** A piece with floors added (`on`) or taken out of the given cells of its own (tile-local keys). */
export function setUpperFloorsCommand(doc: MapDocument, t: TilePlacement, keys: readonly string[], on: boolean, catalog: TileCatalog = coreCatalog): EditCommand | { error: string } {
  const def = catalog.get(t.tile);
  if (!def) return { error: `unknown tile ${t.tile}` };
  const next = new Set(t.upperFloors ?? []);
  for (const k of keys) {
    if (!canAddFloor(def, k.split(',').map(Number))) return { error: `${def.displayName} can't take a floor there` };
    if (on) next.add(k);
    else next.delete(k);
  }
  const { upperFloors: _old, ...rest } = t;
  const after: TilePlacement = next.size ? { ...rest, upperFloors: [...next].sort() } : rest;
  return { kind: 'updateTiles', before: [t], after: [after] };
}

/** Floor-only pieces (Platform): one cell, a floor, no walls and nothing built on it. Placed into a piece's empty upper storey, they become its floor. */
export function isBareFloor(def: TileDefinition | undefined): boolean {
  return !!def && def.cells.length === 1 && def.floors.length === 1 && def.floors[0] === def.cells[0]![2] && !def.solids?.length && !def.extraFloors?.length && !def.model && def.edgeDefault === 'open' && !def.edgeDefaults;
}

/** The tile occupying a grid cell, if any. */
export function tileAt(doc: MapDocument, x: number, y: number, z: number, catalog: TileCatalog = coreCatalog): TilePlacement | undefined {
  return buildOccupancy(doc, catalog).cells.get(cellKey(x, y, z))?.placement;
}

/**
 * Place a tile. A floor-only piece (Platform) on a cell that is another piece's empty upper storey gives that piece
 * a floor there instead (`floorOf`: the piece, as it was), since one cell holds one piece.
 */
export function placeTileCommand(doc: MapDocument, tile: string, x: number, y: number, z: number, rotation: Rotation, catalog: TileCatalog = coreCatalog): { command: EditCommand; placement: TilePlacement; floorOf?: undefined } | { command: EditCommand; floorOf: TilePlacement; placement?: undefined } | { error: string } {
  const placement: TilePlacement = { id: newId('tile'), tile, x, y, z, rotation };
  const check = checkPlacement(doc, [placement], [], catalog);
  if (!check.ok) {
    const host = isBareFloor(catalog.get(tile)) ? upperFloorAt(doc, x, y, z, catalog) : null;
    if (host && !host.has) {
      const command = setUpperFloorsCommand(doc, host.placement, [host.key], true, catalog);
      if (!('error' in command)) return { command, floorOf: host.placement };
    }
    return { error: check.reason };
  }
  return { command: { kind: 'addTiles', tiles: [placement] }, placement };
}

function selected(doc: MapDocument, sel: Selection): { tiles: TilePlacement[]; entities: MapEntity[]; setPieces: SetPiecePlacement[] } {
  const t = new Set(sel.tiles);
  const e = new Set(sel.entities);
  const p = new Set(sel.setPieces ?? []);
  return { tiles: doc.classicStructure.tiles.filter((x) => t.has(x.id)), entities: doc.entities.filter((x) => e.has(x.id)), setPieces: (doc.setPieces ?? []).filter((x) => p.has(x.id)) };
}

export function deleteCommand(doc: MapDocument, sel: Selection): EditCommand {
  const { tiles, entities, setPieces } = selected(doc, sel);
  // A mover left carrying a deleted block drops it from its list; one left carrying nothing goes too.
  const gone = new Set(entities.map((e) => e.id));
  const before: MapEntity[] = [];
  const after: MapEntity[] = [];
  const emptied: MapEntity[] = [];
  for (const m of doc.entities) {
    if (m.kind !== 'mover' || gone.has(m.id)) continue;
    const blocks = m.blocks.filter((id) => !gone.has(id));
    const props = (m.props ?? []).filter((id) => !gone.has(id));
    if (blocks.length === m.blocks.length && props.length === (m.props ?? []).length) continue;
    if (!blocks.length) emptied.push(m);
    else {
      before.push(m);
      after.push({ ...m, blocks, props: props.length ? props : undefined });
    }
  }
  const pieceIds = new Set(setPieces.map((p) => p.id));
  const defs = setPieces.length ? unusedDefsCommand(doc, pieceIds) : null;
  const looks = setPieces.length ? unusedLooksCommand(doc, pieceIds) : null;
  return { kind: 'batch', commands: [{ kind: 'removeTiles', tiles }, { kind: 'removeEntities', entities: [...entities, ...emptied] }, { kind: 'updateEntities', before, after }, { kind: 'removeSetPieces', setPieces }, ...(defs ? [defs] : []), ...(looks ? [looks] : [])] };
}

/**
 * The map's own set-piece definitions (`setPieceDefs`, saved from a selection) that no placement uses once the
 * placements `gone` are taken out, dropped from the map; null when there are none. A definition only travels with a
 * map so its placements play anywhere: exploded or deleted, the map need not carry it (it stays in your library).
 */
export function unusedDefsCommand(doc: MapDocument, gone: ReadonlySet<string>): EditCommand | null {
  const before = doc.setPieceDefs ?? null;
  if (!before?.length) return null;
  const used = new Set((doc.setPieces ?? []).filter((p) => !gone.has(p.id)).map((p) => p.piece));
  const after = before.filter((d) => used.has(d.id));
  if (after.length === before.length) return null;
  return { kind: 'setSetPieceDefs', before, after: after.length ? after : null };
}

/**
 * The map's own looks (`lookDefs`, v47) that nothing wears once the placements `gone` are taken out, dropped from the
 * map; null when there are none. Worn: named by a copy left, or by the building it is a copy of (v69: its style, a
 * storey's). A look travels with a map only so its placements play anywhere: it stays in your library.
 */
export function unusedLooksCommand(doc: MapDocument, gone: ReadonlySet<string>): EditCommand | null {
  if (!doc.lookDefs?.length) return null;
  const setPieces = (doc.setPieces ?? []).filter((p) => !gone.has(p.id));
  // (The definitions left with them: unusedDefsCommand takes the others out in the same step.)
  const placed = new Set(setPieces.map((p) => p.piece));
  const c = mapLooksCommand(doc, { setPieces, setPieceDefs: (doc.setPieceDefs ?? []).filter((d) => placed.has(d.id)) });
  return c && !('error' in c) ? c : null;
}

/**
 * The moving build an entity belongs to: a mover with every block and prop it
 * carries (the IDs, the mover first), or null for an entity that is part of
 * none. MapMaker selects, moves, duplicates, rotates and deletes such a build
 * as one piece (Alt-click still picks a single part).
 */
export function moverGroupOf(doc: MapDocument, id: string): string[] | null {
  for (const m of doc.entities) {
    if (m.kind !== 'mover') continue;
    if (m.id === id || m.blocks.includes(id) || (m.props ?? []).includes(id)) return [m.id, ...m.blocks, ...(m.props ?? [])];
  }
  return null;
}

/** `ids` with every moving build any of them is part of added whole. */
export function withMoverGroups(doc: MapDocument, ids: readonly string[]): string[] {
  const out = new Set(ids);
  for (const id of ids) for (const g of moverGroupOf(doc, id) ?? []) out.add(g);
  return [...out];
}

/** Move selected tiles by whole cells and entities by the same world offset. */
export function moveCommand(doc: MapDocument, sel: Selection, dx: number, dy: number, dz: number, catalog: TileCatalog = coreCatalog, library: SetPieceLibrary = builtInSetPieces()): EditCommand | { error: string } {
  const { tiles, entities, setPieces } = selected(doc, sel);
  const { cellSize, levelHeight } = doc.classicStructure;
  const moved = tiles.map((t) => ({ ...t, x: t.x + dx, y: t.y + dy, z: t.z + dz }));
  const movedPieces = setPieces.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy, z: p.z + dz }));
  const check = checkLayout(doc, { tiles: moved, setPieces: movedPieces }, [], catalog, library);
  if (!check.ok) return { error: check.reason };
  const movedEntities = entities.map((e) => ({ ...e, position: [e.position[0] + dx * cellSize, e.position[1] + dz * levelHeight, e.position[2] + dy * cellSize] as [number, number, number] }));
  return {
    kind: 'batch',
    commands: [
      { kind: 'updateTiles', before: tiles, after: moved },
      { kind: 'updateEntities', before: entities, after: movedEntities },
      { kind: 'updateSetPieces', before: setPieces, after: movedPieces },
    ],
  };
}

/** Rotate selected tiles a quarter turn clockwise in place, and spawns by 45°. */
/**
 * How far one press of R turns a thing of each kind, everywhere in MapMaker (placing it, turning a
 * selected one, and the inspector's Facing step), and the finer step with Shift. Spawns turn in
 * eighths, props and vehicles in 15°, tiles, zones and liquids in quarter turns, everything else in
 * quarter turns with 15° fine steps.
 */
export function yawStep(kind: MapEntity['kind'] | 'tile', fine = false): number {
  const deg = kind === 'spawn' ? (fine ? 15 : 45) : kind === 'prop' || kind === 'mount' ? (fine ? 5 : 15) : kind === 'tile' || kind === 'zone' || kind === 'water' ? 90 : fine ? 15 : 90;
  return (deg * Math.PI) / 180;
}

/**
 * Turn the selection. `angle` (radians, the rotate ring and the inspector's quick facings) turns it by that much;
 * otherwise by a step: one thing (or one moving build) turns in place by its kind's step (yawStep,
 * Shift: `fine`); a mover's build turns about the mover. A group (tiles, or several things) turns
 * as one about its centre (routes, being offsets, turn with their marker): a quarter turn, or with `fine` the finer step when nothing in it is
 * tied to the grid (tiles, zones, liquids).
 */
export function rotateCommand(doc: MapDocument, sel: Selection, catalog: TileCatalog = coreCatalog, opts: { fine?: boolean; library?: SetPieceLibrary; angle?: number } = {}): EditCommand | { error: string } {
  const { tiles: selTiles, entities, setPieces } = selected(doc, sel);
  if (!selTiles.length && !entities.length && !setPieces.length) return { error: 'nothing selected' };
  // Set pieces turn like tiles: about a cell, by quarter turns (each about its anchor when it turns alone); a structure's
  // anchor may stand half a cell east or north of its cell (`bay`, format v60).
  const anchor = (p: { x: number; y: number; bay?: [number, number] | undefined }): [number, number] => [p.x + (p.bay?.[0] ?? 0) / 2, p.y + (p.bay?.[1] ?? 0) / 2];
  const tiles = [...selTiles.map(anchor), ...setPieces.map(anchor)];
  /** Everything picked that takes whole cells only: tiles, and set pieces that no half cell is stored for. */
  const whole = selTiles.length > 0 || setPieces.some((p) => !p.bay);
  const { cellSize } = doc.classicStructure;
  const ids = new Set(entities.map((e) => e.id));
  const movers = entities.filter((m): m is Extract<MapEntity, { kind: 'mover' }> => m.kind === 'mover' && [...m.blocks, ...(m.props ?? [])].every((id) => ids.has(id)));
  const oneBuild = !tiles.length && movers.length === 1 && entities.length === 1 + movers[0]!.blocks.length + (movers[0]!.props?.length ?? 0);
  const single = !tiles.length && entities.length === 1;
  const gridBound = tiles.length > 0 || entities.some((e) => e.kind === 'zone' || e.kind === 'water');

  let angle: number;
  let pivot: [number, number];
  if (single) {
    angle = opts.angle ?? yawStep(entities[0]!.kind, opts.fine);
    pivot = [entities[0]!.position[0], entities[0]!.position[2]];
  } else {
    if (opts.fine && gridBound && opts.angle === undefined) return { error: 'tiles, zones and liquids turn in quarter turns' };
    angle = opts.angle ?? (opts.fine ? yawStep('block', true) : Math.PI / 2);
    // Turned by a given angle (the rotate ring, quick facings), what is tied to the grid takes whole quarter turns only.
    if (gridBound && Math.abs(angle - Math.round(angle / (Math.PI / 2)) * (Math.PI / 2)) > 1e-6) return { error: 'tiles, set pieces, zones and liquids turn in quarter turns' };
    if (oneBuild) pivot = [movers[0]!.position[0], movers[0]!.position[2]];
    else if (tiles.length) {
      // About a cell (or a cell corner) so every tile lands on a whole cell; structures alone, on a half one too.
      const xs = tiles.map((t) => t[0]);
      const ys = tiles.map((t) => t[1]);
      let cx = (Math.min(...xs) + Math.max(...xs)) / 2;
      let cy = (Math.min(...ys) + Math.max(...ys)) / 2;
      if (whole && (!Number.isInteger(cx * 2) || !Number.isInteger(cy * 2) || Number.isInteger(cx) !== Number.isInteger(cy))) [cx, cy] = [Math.floor(cx), Math.floor(cy)];
      else if (!whole) [cx, cy] = [Math.floor(cx * 2) / 2, Math.floor(cy * 2) / 2];
      pivot = [cx * cellSize, cy * cellSize];
    } else {
      const xs = entities.map((e) => e.position[0]);
      const zs = entities.map((e) => e.position[2]);
      const half = (v: number) => Math.round(v * 2) / 2;
      pivot = [half((Math.min(...xs) + Math.max(...xs)) / 2), half((Math.min(...zs) + Math.max(...zs)) / 2)];
    }
  }
  const quarters = Math.round(angle / (Math.PI / 2));
  const isQuarter = Math.abs(angle - quarters * (Math.PI / 2)) < 1e-9;
  if (single && !isQuarter && (entities[0]!.kind === 'zone' || entities[0]!.kind === 'water')) return { error: 'zones and liquids turn in quarter turns' };
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  // Turning facing by +angle takes an offset (x, z) to (x cos + z sin, z cos - x sin): facing is (sin yaw, cos yaw).
  // (+ 0: no negative zeros in the saved map.)
  const r3 = (v: number) => Math.round(v * 1000) / 1000 + 0;
  const turn = (x: number, z: number): [number, number] => [r3(x * c + z * s), r3(z * c - x * s)];
  const about = (x: number, z: number): [number, number] => {
    const [ox, oz] = turn(x - pivot[0], z - pivot[1]);
    return [r3(pivot[0] + ox), r3(pivot[1] + oz)];
  };

  const turn4 = (x: number, y: number, rotation: number) => {
    const [wx, wz] = about(x * cellSize, y * cellSize);
    return { x: Math.round(wx / cellSize), y: Math.round(wz / cellSize), rotation: ((((rotation + quarters) % 4) + 4) % 4) as Rotation };
  };
  const rotated = selTiles.map((t) => ({ ...t, ...turn4(t.x, t.y, t.rotation) }));
  const turnedPieces = setPieces.map((p): SetPiecePlacement => {
    if (!p.bay) return { ...p, ...turn4(p.x, p.y, p.rotation) };
    const [ax, ay] = anchor(p);
    const [wx, wz] = about(ax * cellSize, ay * cellSize);
    const [hx, hy] = [Math.round((wx / cellSize) * 2), Math.round((wz / cellSize) * 2)];
    const [x, y] = [Math.floor(hx / 2), Math.floor(hy / 2)];
    return { ...p, x, y, bay: [hx - x * 2, hy - y * 2], rotation: turn4(p.x, p.y, p.rotation).rotation };
  });
  const check = checkLayout(doc, { tiles: rotated, setPieces: turnedPieces }, [], catalog, opts.library);
  if (!check.ok) return { error: check.reason };

  const turned = entities.map((e): MapEntity => {
    const [x, z] = single ? [e.position[0], e.position[2]] : about(e.position[0], e.position[2]);
    const out = { ...e, position: [x, e.position[1], z] as [number, number, number] } as MapEntity;
    if ('yaw' in out) (out as { yaw: number }).yaw = normalizeYaw(out.yaw + angle);
    if (out.kind === 'mover') out.points = out.points.map(([px, py, pz]): [number, number, number] => { const [a, b] = turn(px, pz); return [a, py, b]; });
    // Plane routes, like mover points, are offsets from the marker: they turn with it.
    if (out.kind === 'airplane') out.route = out.route.map(([px, pz]): [number, number] => turn(px, pz));
    if ((out.kind === 'zone' || out.kind === 'water') && quarters % 2) out.size = [out.size[2], out.size[1], out.size[0]];
    return out;
  });
  return {
    kind: 'batch',
    commands: [
      { kind: 'updateTiles', before: selTiles, after: rotated },
      { kind: 'updateEntities', before: entities, after: turned },
      { kind: 'updateSetPieces', before: setPieces, after: turnedPieces },
    ],
  };
}

/** Copy the selection to the first free offset east of it. Returns the new selection. */
export function duplicateCommand(doc: MapDocument, sel: Selection, catalog: TileCatalog = coreCatalog, library: SetPieceLibrary = builtInSetPieces()): { command: EditCommand; selection: Selection } | { error: string } {
  const { tiles, entities, setPieces } = selected(doc, sel);
  if (!tiles.length && !entities.length && !setPieces.length) return { error: 'nothing selected' };
  const { cellSize } = doc.classicStructure;
  for (let dx = 1; dx <= 32; dx++) {
    const copies = tiles.map((t) => ({ ...t, id: newId('tile'), x: t.x + dx }));
    const pieceCopies = setPieces.map((p) => ({ ...p, id: newId('setpiece'), x: p.x + dx }));
    // Copies of every piece and placement together, as moved: they keep clear of all that stays (originals included).
    if (!checkLayout({ ...doc, classicStructure: doc.classicStructure }, { tiles: copies, setPieces: pieceCopies }, [], catalog, library).ok) continue;
    // Copies refer to each other: a copied mover carries the copied blocks, a copied portal pair links its copies.
    const idMap = new Map(entities.map((e) => [e.id, newId(e.kind)]));
    const pairs = new Map<string, string>();
    for (const e of entities) if (e.kind === 'portal' && entities.filter((o) => o.kind === 'portal' && o.pair === e.pair).length === 2 && !pairs.has(e.pair)) pairs.set(e.pair, newId('pair'));
    const entityCopies = entities.map((e): MapEntity => {
      const copy = { ...e, id: idMap.get(e.id)!, position: [e.position[0] + dx * cellSize, e.position[1], e.position[2]] as [number, number, number] } as MapEntity;
      if (copy.kind === 'mover') {
        copy.blocks = copy.blocks.map((id) => idMap.get(id) ?? id);
        if (copy.props) copy.props = copy.props.map((id) => idMap.get(id) ?? id);
      }
      if (copy.kind === 'portal' && pairs.has(copy.pair)) copy.pair = pairs.get(copy.pair)!;
      return copy;
    });
    return {
      command: { kind: 'batch', commands: [{ kind: 'addTiles', tiles: copies }, { kind: 'addEntities', entities: entityCopies }, { kind: 'addSetPieces', setPieces: pieceCopies }] },
      selection: { tiles: copies.map((c) => c.id), entities: entityCopies.map((c) => c.id), ...(pieceCopies.length ? { setPieces: pieceCopies.map((c) => c.id) } : {}) },
    };
  }
  return { error: 'no free space to duplicate into' };
}

export function addSpawnCommand(position: [number, number, number], yaw: number): { command: EditCommand; id: string } {
  const id = newId('spawn');
  return { command: { kind: 'addEntities', entities: [{ id, kind: 'spawn', position, yaw, faction: null }] }, id };
}

export function normalizeYaw(yaw: number): number {
  let y = yaw % (Math.PI * 2);
  if (y > Math.PI) y -= Math.PI * 2;
  if (y <= -Math.PI) y += Math.PI * 2;
  return Math.round(y * 1000) / 1000;
}

/** A new map: one room and one spawn, so TEST works immediately. */
export function newMapDocument(name = 'Untitled Map', now: Date = new Date()): MapDocument {
  const ts = now.toISOString();
  return {
    format: MAP_FORMAT,
    formatVersion: MAP_FORMAT_VERSION,
    metadata: {
      id: newId('map'),
      name,
      author: '',
      description: '',
      createdAt: ts,
      updatedAt: ts,
      parentId: null,
      recommendedPlayers: { min: 2, max: 8 },
      supportedModes: ['core.deathmatch'],
      // A new map starts experimental (owner, 2026-11-11): promoted to core in Map properties once its gates pass.
      tier: 'experimental',
    },
    classicStructure: { cellSize: 8, levelHeight: 4, theme: 'core.prototype', tiles: [{ id: newId('tile'), tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }] },
    entities: [{ id: newId('spawn'), kind: 'spawn', position: [0, 0, 0], yaw: 0, faction: null }],
    factions: [],
    logic: emptyLogic(),
    terrain: null,
    bounds: null,
    teamSetup: null,
    backdrop: null,
    blood: null,
    physics: null,
    dependencies: [],
  };
}

/** Change one tile (type, position or rotation) if the result still fits. */
export function updateTileCommand(doc: MapDocument, before: TilePlacement, after: TilePlacement, catalog: TileCatalog = coreCatalog): EditCommand | { error: string } {
  const check = checkPlacement(doc, [after], [before.id], catalog);
  if (!check.ok) return { error: check.reason };
  return { kind: 'updateTiles', before: [before], after: [after] };
}

/** What could carry the props of a selection as it moves (settle.ts supportBoxes), by place: what stays, and what moves along. */
export interface Carriers {
  still: BoxesByPlace;
  along: BoxesByPlace;
  /** Where they bed (settle.ts bedsOn); `landing`: where once the selection has moved, when that is other ground (a building's pad goes with it). */
  beds: Beds;
  landing?: Beds;
}

/** The carriers of a map (its set pieces expanded); `moves`: whether a box (by its source) moves along. */
export function carriersOf(view: MapDocument, moves: (sourceId: string) => boolean, catalog: TileCatalog = coreCatalog): Carriers {
  const still: WorldBox[] = [];
  const along: WorldBox[] = [];
  for (const b of supportBoxes(view)) (moves(b.sourceId) ? along : still).push(b);
  return { still: new BoxesByPlace(still), along: new BoxesByPlace(along), beds: bedsOn(view, catalog) };
}

/**
 * Move entities by a free world offset (entity-only drags snap finer than a grid cell). Moved sideways, a prop near the
 * ground keeps to what it stands on: on the terrain it is bedded again where it lands, uphill or down (or stands on the
 * floor or block it meets there); on a floor, block or other thing it keeps its height over that; and on one that moves
 * along it stays put. `carriers` is asked only when a prop moves sideways (transform.ts brings the set pieces' floors
 * and pads in; alone: the document's own).
 */
export function moveEntitiesCommand(
  doc: MapDocument,
  ids: readonly string[],
  dx: number,
  dy: number,
  dz: number,
  carriers?: () => Carriers,
): EditCommand {
  const set = new Set(ids);
  const before = doc.entities.filter((e) => set.has(e.id));
  const r = (v: number) => Math.round(v * 1000) / 1000;
  const things = new Map(before.map((e) => [e.id, e]));
  const rises = new Map<string, number>();
  let around: Carriers | null = null;
  /** How much higher (lower) a thing stands once moved sideways. */
  const riseOf = (e: MapEntity): number => {
    if (!doc.terrain || dy || e.kind !== 'prop') return 0;
    const known = rises.get(e.id);
    if (known !== undefined) return known;
    rises.set(e.id, 0);
    const [x, y, z] = e.position;
    around ??= carriers ? carriers() : carriersOf(doc, (id) => set.has(id));
    const was = around.beds(e);
    if (was === null || Math.abs(y - was) > FLOAT_TOLERANCE) return 0;
    const at = (height: number) => ({ ...e, position: [x + dx, height, z + dz] as [number, number, number] });
    const now = (around.landing ?? around.beds)(at(y));
    if (now === null) return 0;
    const under = underfoot(around.still.at(x, z), e, was);
    const on = under[0];
    const mate = underfoot(around.along.at(x, z), e, was)[0];
    let rise = now - y;
    if (mate && (!on || Math.abs(mate.max[1] - y) <= Math.abs(on.max[1] - y))) {
      const thing = things.get(mate.sourceId);
      rise = thing ? riseOf(thing) : 0;
    } else {
      // At its height there, or just over the ground (a floor up the slope). It climbs onto no low prop in its way (a
      // plant dragged past a rock) unless it stands on one, and onto nothing it stands in already (a thin painted slab).
      const lifts = (b: WorldBox) => b === on || ((on?.kind === 'prop' || (b.kind !== 'prop' && b.kind !== 'trim')) && !(on && b.max[1] > on.max[1] && under.includes(b)));
      const there = around.still.at(x + dx, z + dz);
      const top = carriedOn(there, at(y), now, lifts) ?? carriedOn(there, at(now + FLOAT_TOLERANCE), now, lifts);
      if (top !== null) rise = top - (on ? on.max[1] : y);
    }
    rises.set(e.id, rise);
    return rise;
  };
  const after = before.map((e): MapEntity => ({ ...e, position: [r(e.position[0] + dx), r(e.position[1] + dy + riseOf(e)), r(e.position[2] + dz)] }));
  return { kind: 'updateEntities', before, after };
}

/** What lies no more than this over a floor stands on it (a rug, a chair on one). */
const STANDS_ON = 0.05;
/** Several things picked come down from at most this height: what is higher up is meant to hang there (as in the problem list). */
const SETTLE_REACH = 3;

/**
 * Bed props into the terrain under them: base at the lowest ground under the
 * footprint. Without `ids` every prop on the terrain: those on a floor, block or
 * another prop, or resting across two of them, stay put, one floating over such
 * a thing comes down onto it, and what hangs on a wall or from a ceiling stays
 * there. With `ids` those come down onto what is under them (settlePicked).
 * `view`: the map with its set pieces expanded, for their floors and the ground
 * levelled round them.
 */
export function settlePropsCommand(doc: MapDocument, ids?: readonly string[], view: MapDocument = doc): EditCommand {
  const before: MapEntity[] = [];
  const after: MapEntity[] = [];
  if (!doc.terrain) return { kind: 'updateEntities', before, after };
  const boxes = supportBoxes(view);
  const beds = bedsOn(view);
  if (ids) return settlePicked(doc, new Set(ids), boxes, beds);
  const floating = new Set(floatingProps(doc, boxes, false, beds).map((f) => f.id));
  const places = new BoxesByPlace(boxes);
  for (const e of doc.entities) {
    if (e.kind !== 'prop') continue;
    const y = beds(e);
    if (y === null || Math.abs(y - e.position[1]) < 0.01) continue;
    // Held up by a floor, block or another prop above the ground: it stays where it stands (a little over it, too).
    const on = carriedOn(boxes, e, y);
    if (on !== null && e.position[1] - on < STANDS_ON) continue;
    // Only props near the ground (or reported floating), never ones up on a roof or a crate.
    const near = e.position[1] - y < FLOAT_TOLERANCE + 0.05 && e.position[1] - y > -1.5;
    if (!near && !floating.has(e.id)) continue;
    // Nor one that rests across two things (what floats doesn't).
    if (near && restsAcross(places, e, y)) continue;
    before.push(e);
    after.push({ ...e, position: [e.position[0], settledOn(boxes, e, y), e.position[2]] });
  }
  return { kind: 'updateEntities', before, after };
}

/** Where a prop comes down to: onto what is under it (a room's floor lies over the ground), else its bed `y` in the ground. */
function settledOn(boxes: readonly WorldBox[], e: PropEntity, y: number): number {
  const under = supportUnder(boxes, e.position[0], e.position[2], e.position[1], e.id);
  return under > y + OVER_BED ? Math.round(under * 1000) / 1000 : y;
}

/**
 * Settle by hand: each picked prop comes down onto the floor, block, prop or ground under it, a little over it or a lot,
 * hung on something or not: several from up to SETTLE_REACH, one alone from any height. What rests on something goes on
 * resting on it: it comes down with it (a lamp with its table, a board with both its trestles), or not at all.
 */
function settlePicked(doc: MapDocument, ids: ReadonlySet<string>, boxes: readonly WorldBox[], beds: Beds): EditCommand {
  const before: MapEntity[] = [];
  const after: MapEntity[] = [];
  const places = new BoxesByPlace(boxes);
  // As they come down, the lowest first.
  let now = boxes;
  const down = new Map<string, number>();
  const picked = doc.entities.filter((e): e is PropEntity => e.kind === 'prop' && ids.has(e.id)).sort((a, b) => a.position[1] - b.position[1]);
  for (const e of picked) {
    const bed = beds(e);
    if (bed === null) continue;
    const y = e.position[1];
    const under = underfoot(boxes, e, bed);
    const stands = under.filter((b) => y - b.max[1] < STANDS_ON);
    // (Close over a floor its own boxes lie "across" the floor itself: only what it touches counts there.)
    const rests = stands.length ? stands : restsAcross(places, e, bed, under.length ? STANDS_ON : FLOAT_TOLERANCE);
    const to = rests ? Math.round((y - Math.min(...rests.map((b) => down.get(b.sourceId) ?? 0))) * 1000) / 1000 : settledOn(now, e, bed);
    if (Math.abs(y - to) < 0.01 || y - to < -1.5 || (y - to > SETTLE_REACH && picked.length > 1)) continue;
    before.push(e);
    after.push({ ...e, position: [e.position[0], to, e.position[2]] });
    down.set(e.id, y - to);
    now = now.map((b) => (b.sourceId === e.id ? { ...b, min: [b.min[0], b.min[1] + to - y, b.min[2]], max: [b.max[0], b.max[1] + to - y, b.max[2]] } : b));
  }
  return { kind: 'updateEntities', before, after };
}

/**
 * How MapMaker's "Replace all" sizes each new piece: `height` keeps how tall the old one stood (scale × old height /
 * new height, so a fern that hid a crouching player still does), `scale` keeps the scale number as it was, `length`
 * keeps its longest side across the ground (a row of hedges or walls stays closed: scale × old longest side / new), `fit`
 * makes it as large as it goes without being larger than the old one in any direction (ways, cover and what it stands on
 * stay as they were).
 */
export type ReplaceSize = 'height' | 'scale' | 'length' | 'fit';

/** A placeable model: a prop id, or an environment species or kit family with an optional variant (`env.<id>#<n>`, `kit.<id>#<n>`). */
export function parseModelChoice(choice: string): { model: string; variant: number | undefined } {
  const [model, v] = choice.split('#') as [string, string | undefined];
  const variant = v === undefined ? undefined : Number(v);
  return { model, variant: (getEnvSpecies(model) || getKitFamily(model)) && variant ? variant : undefined };
}

/** A model's size at scale 1 (an environment species: its variant's bounds; a prop: its size). */
function modelSize(model: string, variant: number | undefined): readonly number[] | undefined {
  const species = getEnvSpecies(model);
  if (species) return envVariant(species, variant).size;
  return getProp(model)?.size;
}

/** What `size` keeps, measured on a model at scale 1: its height, or its longest side across the ground. */
const measure = (size: readonly number[] | undefined, keep: ReplaceSize): number | undefined => (size ? (keep === 'length' ? Math.max(size[0]!, size[2]!) : size[1]) : undefined);

/** The scale of a piece in place of one at `scale`, their sizes at scale 1 given: to 0.01 (`fit`: down to it), held to the inspector's 0.25–4. */
function replacedScale(was: readonly number[] | undefined, now: readonly number[], scale: number, size: ReplaceSize): number {
  const held = (s: number) => Math.max(0.25, Math.min(4, s));
  if (size === 'fit' && was) return Math.floor(held(scale * Math.min(...was.map((v, i) => v / now[i]!))) * 100 + 1e-6) / 100;
  const old = measure(was, size);
  return Math.round(held(scale * (size !== 'scale' && old ? old / measure(now, size)! : 1)) * 100) / 100;
}

/** A yaw turned by `quarters` quarter turns, kept in (-π, π] and rounded like MapMaker's inspector (4 places). */
function turnYaw(yaw: number, quarters: number): number {
  if (!quarters) return yaw;
  let y = yaw + (quarters * Math.PI) / 2;
  while (y > Math.PI) y -= 2 * Math.PI;
  while (y <= -Math.PI) y += 2 * Math.PI;
  return Math.round(y * 10000) / 10000;
}

/** What a placed prop and a prop part of a set piece share: its model and look, how it is turned and sized. */
type PropLook = { model: string; variant?: number | undefined; yaw: number; scale: number };

/**
 * One prop of `from` as `to` (replacePropsCommand's rules but for the ground under it): a function for each placed prop,
 * or prop part of a set piece; null when there is nothing to change to.
 */
export function propSwap(from: string, to: string, size: ReplaceSize, turn: number): (<T extends PropLook>(e: T) => T) | null {
  const target = parseModelChoice(to);
  const newSize = modelSize(target.model, target.variant);
  if (!newSize || target.model === from) return null;
  // (A piece turned by one quarter lies across the old one: its width along the old one's depth.)
  const lies = size === 'fit' && turn % 2 ? [newSize[2]!, newSize[1]!, newSize[0]!] : newSize;
  return (e) => {
    const { variant, ...rest } = e;
    const scale = replacedScale(modelSize(e.model, variant), lies, e.scale, size);
    return { ...rest, model: target.model, scale, yaw: turnYaw(e.yaw, turn), ...(target.variant !== undefined ? { variant: target.variant } : {}) } as typeof e;
  };
}

/**
 * "Replace all <prop> with <prop or species>": every prop placed as `from` becomes `to` (`env.<id>#<n>` picks a
 * variant), keeping its ID, position, facing, name, solid flag and tint; its scale per `size`, rounded to 0.01 and
 * held to the inspector's 0.25–4; one bedded into the terrain is bedded again under its new footprint (settle.ts
 * bedsOn; `view`: the map with its set pieces expanded), so a wider plant does not float on a slope. `turn` quarter
 * turns are added to each one's facing, for a piece modelled along the other axis (a hedge long in x replacing one long
 * in z). One undo step. Nothing to do (no such props, or `to` is unknown): an empty update.
 */
export function replacePropsCommand(doc: MapDocument, from: string, to: string, size: ReplaceSize = 'height', turn = 0, view: MapDocument = doc): EditCommand {
  const before: MapEntity[] = [];
  const after: MapEntity[] = [];
  const beds = bedsOn(view);
  const swap = propSwap(from, to, size, turn);
  if (!swap) return { kind: 'updateEntities', before, after };
  for (const e of doc.entities) {
    if (e.kind !== 'prop' || e.model !== from) continue;
    const next = swap(e);
    // One bedded into the terrain (MapMaker's settling, scatter) stays bedded under its new footprint.
    const was = beds(e);
    const now = was !== null && Math.abs(was - e.position[1]) <= 0.02 ? beds(next) : null;
    before.push(e);
    after.push(now === null ? next : { ...next, position: [e.position[0], now, e.position[2]] });
  }
  return { kind: 'updateEntities', before, after };
}

/**
 * Which surfaces a paint stroke affects (PLAYER_EXPRESSION.md §1). `finish`: every one on the map with the same finish,
 * set pieces' too, which is a command of its own (finishSwap.ts swapFinishCommand); here it is the one surface.
 */
export type PaintScope = 'surface' | 'sameType' | 'level' | 'all' | 'finish';

/**
 * Set one surface slot on the clicked tile, or on every tile in the chosen
 * scope. `style` null clears the override back to the theme default.
 * Tiles already carrying the exact style are left out, so the command only
 * records real changes.
 */
export function paintCommand(doc: MapDocument, tileId: string, slot: SurfaceSlot, style: SurfaceStyle | null, scope: PaintScope = 'surface'): EditCommand {
  const origin = doc.classicStructure.tiles.find((t) => t.id === tileId);
  if (!origin) return { kind: 'updateTiles', before: [], after: [] };
  const inScope = (t: TilePlacement) =>
    scope === 'surface' || scope === 'finish' ? t.id === tileId : scope === 'sameType' ? t.tile === origin.tile : scope === 'level' ? t.z === origin.z : true;
  const before: TilePlacement[] = [];
  const after: TilePlacement[] = [];
  for (const t of doc.classicStructure.tiles) {
    if (!inScope(t)) continue;
    const current = t.surfaces?.[slot];
    const same = style === null ? current === undefined : current?.material === style.material && (current.tint ?? null) === (style.tint ?? null);
    if (same) continue;
    const surfaces = { ...t.surfaces };
    if (style === null) delete surfaces[slot];
    else surfaces[slot] = { material: style.material, tint: style.tint ?? null };
    const next: TilePlacement = { ...t, surfaces };
    if (Object.keys(surfaces).length === 0) delete next.surfaces;
    before.push(t);
    after.push(next);
  }
  return { kind: 'updateTiles', before, after };
}

/** Change the map's theme (its default palette). Tile overrides are kept. */
export function setThemeCommand(doc: MapDocument, theme: string): EditCommand {
  return { kind: 'setTheme', before: doc.classicStructure.theme, after: theme };
}

// ---------------------------------------------------------------- scenario entities

/** Palette entries for scenario objects. Each creates one entity with sensible defaults. */
export const SCENARIO_PALETTE = [
  { key: 'door', label: 'Door', search: 'door auto sliding gate' },
  { key: 'door_locked', label: 'Locked Door', search: 'door locked key gate vault' },
  { key: 'button', label: 'Button', search: 'button switch lever press use' },
  { key: 'pad', label: 'Jump Pad', search: 'jump pad launch bounce boost trampoline' },
  { key: 'ladder', label: 'Ladder', search: 'ladder climb wall up rungs' },
  { key: 'zipline', label: 'Zipline', search: 'zipline zip line cable slide ride rope trolley flying fox cross chasm gap tower jungle' },
  { key: 'flag', label: 'Flag Base', search: 'flag base ctf capture the flag team objective' },
  { key: 'hill', label: 'Hill', search: 'hill king of the hill koth zone objective control point' },
  { key: 'prize', label: 'Prize Bubble', search: 'prize bubble collectible reward unlock secret find hidden bonus littlebigplanet lbp score bubble' },
  { key: 'figure', label: 'Figure', search: 'figure character person animal statue bystander npc scenario retired classic old model pose stand cheer dance crouch' },
  { key: 'target:silhouette', label: 'Practice Target', search: 'practice target silhouette steel popper range training shooting gallery dummy distance aim zero reports hits knock down' },
  { key: 'target:plate', label: 'Steel Plate', search: 'practice target steel plate gong ring range training shooting gallery popper flick reports hits' },
  { key: 'hostage', label: 'Hostage', search: 'hostage rescue civilian objective counter strike cs' },
  { key: 'rescue', label: 'Rescue Zone', search: 'rescue zone hostage extraction objective' },
  { key: 'bombsite', label: 'Bomb Site', search: 'bomb site plant defuse objective counter strike cs a b' },
  // Breakthrough (core.breakthrough): sectors in order, their objectives, and each side's spawn group per sector.
  { key: 'sector', label: 'Sector', search: 'sector breakthrough line front assault attack defend push order rush conquest frontline' },
  { key: 'objective:zone', label: 'Capture Zone', search: 'capture zone breakthrough sector objective flag point control hold take' },
  { key: 'objective:target', label: 'Destroy Target', search: 'destroy target breakthrough sector objective charge plant defuse gun radio mcom demolish blow up' },
  { key: 'objective:final', label: 'Final Hold', search: 'final hold breakthrough sector objective last capture zone end round command bunker' },
  { key: 'spawn:attack', label: "Attackers' Spawn", search: 'spawn group attackers breakthrough sector start landing assault team' },
  { key: 'spawn:defend', label: "Defenders' Spawn", search: 'spawn group defenders breakthrough sector start hold line team' },
  { key: 'crate', label: 'Crate', search: 'crate box destructible break cover' },
  { key: 'barrel', label: 'Explosive Barrel', search: 'barrel explosive destructible red boom' },
  { key: 'wall', label: 'Breakable Wall', search: 'wall breakable destructible breach' },
  { key: 'glass', label: 'Window Pane', search: 'glass window pane breakable shatter destructible' },
  { key: 'block:glass', label: 'Glass Panel', search: 'glass panel pane window partition see through breakable shatter block wall' },
  { key: 'block:glass_reinforced', label: 'Bulletproof Glass', search: 'glass bulletproof reinforced armoured panel window see through cracks block wall bank teller' },
  { key: 'boards', label: 'Board Barricade', search: 'boards planks barricade doorway breakable destructible' },
  { key: 'gas', label: 'Gas Cylinder', search: 'gas cylinder tank explosive destructible boom' },
  { key: 'generator', label: 'Generator', search: 'generator machine objective destroy explosive destructible' },
  { key: 'zone', label: 'Trigger Zone', search: 'zone trigger volume area region enter' },
  { key: 'encounter', label: 'NPC Squad', search: 'npc squad encounter enemy soldiers spawner faction ai' },
  { key: 'encounter:vent', label: 'Ceiling Vent Spawner', search: 'npc spawner vent ceiling duct drop squad enemy soldiers' },
  { key: 'encounter:hatch', label: 'Floor Hatch Spawner', search: 'npc spawner hatch floor manhole sewer climb squad enemy soldiers' },
  { key: 'encounter:burrow', label: 'Burrow Spawner', search: 'npc spawner burrow hole ground dig creatures monsters nest' },
  { key: 'encounter:breach', label: 'Wall Breach Spawner', search: 'npc spawner breach broken wall hole crack squad enemy soldiers creatures' },
  { key: 'trap:spikes', label: 'Spike Floor', search: 'trap spikes floor hazard' },
  { key: 'trap:flames', label: 'Flame Jet', search: 'trap flame fire jet hazard burn' },
  { key: 'trap:crusher', label: 'Crusher', search: 'trap crusher ceiling piston hazard' },
  { key: 'trap:mine', label: 'Proximity Mine', search: 'trap mine explosive proximity hazard' },
  { key: 'trap:laser', label: 'Laser Fence', search: 'trap laser beam fence tripwire hazard' },
  { key: 'trap:shock', label: 'Electric Fence', search: 'trap electric fence park dino zoo shock zap wire posts barrier prop hazard border' },
  { key: 'block:solid', label: 'Sky Block', search: 'block sky platform floating box stepping stone ledge solid' },
  { key: 'block:crumble', label: 'Crumbling Floor', search: 'block crumble crumbling platform give way collapse falling floor' },
  { key: 'block:trapdoor', label: 'Trapdoor', search: 'block trapdoor trap door fall drop pit floor hatch' },
  { key: 'block:breakable', label: 'Breakable Block', search: 'block breakable destructible platform shoot' },
  { key: 'light:ceiling', label: 'Ceiling Light', search: 'light lamp ceiling panel lighting bright interior indoor' },
  { key: 'light:wall', label: 'Wall Lamp', search: 'light lamp wall sconce lighting bright' },
  { key: 'light:bulb', label: 'Light Bulb', search: 'light bulb lamp hanging lighting bright' },
  { key: 'light:strip', label: 'Strip Light', search: 'light strip neon fluorescent tube lighting bright' },
  { key: 'light:none', label: 'Hidden Light', search: 'light glow fill hidden invisible lighting bright' },
  { key: 'light:area', label: 'Area of Light', search: 'area of light glow ring rim pillar beam ripple lift magic circle floor marker zone highlight lighting' },
  { key: 'water:water', label: 'Water', search: 'water pool lake river swim liquid' },
  { key: 'water:lava', label: 'Lava', search: 'lava magma liquid hazard burn' },
  { key: 'water:acid', label: 'Acid', search: 'acid toxic liquid hazard pool' },
  { key: 'water:swamp', label: 'Swamp', search: 'swamp mud bog marsh liquid slow' },
  { key: 'water:lake', label: 'Lake', search: 'lake water pond basin shore flood fill terrain liquid swim' },
  { key: 'airplane', label: 'Drop Carrier', search: 'drop carrier airplane plane transport air drop parachute route fly over battle royale jump' },
  { key: 'airplane:dropship', label: 'Dropship Drop', search: 'dropship drop ship gunship air drop parachute route fly over battle royale jump transport' },
  { key: 'mover:lift', label: 'Lift', search: 'mover lift elevator platform moving up down ride' },
  { key: 'mover:slider', label: 'Sliding Wall', search: 'mover sliding wall door gate moving platform train car shuttle' },
  { key: 'mover:drawbridge', label: 'Drawbridge', search: 'mover drawbridge bridge hinge lower raise castle moat' },
  // Style Pack gameplay pieces (04 Orbital Station, 07 Neon Megacity).
  { key: 'block:field', label: 'Force Field', search: 'force field energy shield barrier laser gate sci-fi orbital station blocks players not shots hum logic' },
  { key: 'zone:lowgrav', label: 'Low-Gravity Zone', search: 'low gravity zone moon float drift space reactor jump orbital station' },
  { key: 'light:sign', label: 'Neon Sign', search: 'neon sign signage glow lit letters shop bar light logic neon megacity cyberpunk' },
  { key: 'light:billboard', label: 'Holo Billboard', search: 'billboard hologram holographic screen advert sign emissive light logic neon megacity cyberpunk' },
  { key: 'mover:elevator', label: 'Tower Elevator', search: 'mover elevator lift tower floors storeys cab ride up down neon megacity' },
  { key: 'mover:tram', label: 'Sky Tram', search: 'mover tram skytrain transit train car shuttle cable car ride moving platform neon megacity' },
  // Style Pack gameplay pieces (01 Military Compound, 02 Frontier Dust), built on the same systems.
  { key: 'door:blast', label: 'Blast Door', search: 'door blast security bunker military compound heavy steel hazard' },
  { key: 'door:saloon', label: 'Saloon Doors', search: 'door saloon swinging batwing western frontier' },
  { key: 'door:vault', label: 'Vault Door', search: 'door vault bank safe locked round steel heist frontier' },
  { key: 'light:alarm', label: 'Alarm Light', search: 'light alarm red blinking beacon siren security military logic' },
  { key: 'block:barrier', label: 'Destructible Barrier', search: 'block barrier destructible concrete breakable military cover' },
  { key: 'block:planks', label: 'Breakable Planks', search: 'block planks wood breakable boards wall western frontier' },
  { key: 'mover:minecart', label: 'Mine Cart', search: 'mover mine cart rails ride ore western frontier' },
  { key: 'mover:train', label: 'Steam Train', search: 'mover train locomotive railroad rails ride western frontier wagon' },
  // Style Pack gameplay pieces (05 Gothic Estate, 06 Jungle Ruins, 08 Suburban Chaos), built on the same systems.
  { key: 'mover:bookcase', label: 'Secret Bookcase', search: 'mover secret door bookcase bookshelf hidden passage slide logic gothic manor library' },
  { key: 'mover:shelf', label: 'Moving Bookshelf', search: 'mover moving bookshelf bookcase cover sliding gothic manor library' },
  { key: 'block:rotten', label: 'Rotten Floorboards', search: 'block rotten floor floorboards crumble give way breakable floor gothic manor attic' },
  { key: 'light:candle', label: 'Candelabra', search: 'light candle candelabra flicker gothic manor horror logic' },
  { key: 'light:chandelier', label: 'Chandelier', search: 'light chandelier candles flicker hanging gothic manor horror logic' },
  { key: 'block:rope_bridge', label: 'Rope Bridge', search: 'block rope bridge planks sag crumble jungle ruins chasm river' },
  { key: 'block:old_planks', label: 'Crumbling Planks', search: 'block planks crumble rope bridge give way jungle ruins' },
  { key: 'ladder:vines', label: 'Climbing Vines', search: 'ladder vines climb creepers jungle ruins wall cliff' },
  { key: 'trap:rockfall', label: 'Falling Rocks', search: 'trap rockfall falling rocks boulders crusher zone jungle ruins cave' },
  { key: 'mover:garage_door', label: 'Garage Door', search: 'mover garage door up and over roll up logic suburban house' },
  { key: 'block:fence', label: 'Breakable Fence', search: 'block fence picket breakable wood suburban garden yard' },
  { key: 'block:roof', label: 'Pitched Roof', search: 'block roof pitched gable slate shingles house suburban' },
  { key: 'water:pool', label: 'Pool Water', search: 'water pool swimming blue suburban' },
  // Style Pack gameplay pieces (03 Imperial Arena, 09 Sands of Egypt).
  { key: 'portal', label: 'Portal Pair', search: 'portal teleport teleporter gate warp pair link shortcut swirl stargate arena egypt tomb' },
  { key: 'door:portcullis', label: 'Portcullis', search: 'door portcullis gate iron grille bars raise arena gladiator castle roman' },
  { key: 'mover:portcullis', label: 'Portcullis Gate', search: 'mover portcullis gate iron grille bars raise lift wide arena gladiator roman logic' },
  { key: 'mover:cage', label: 'Lift Cage', search: 'mover lift cage elevator hypogeum arena floor rise beast gladiator roman hatch' },
  { key: 'light:brazier', label: 'Brazier', search: 'light brazier fire torch flame bowl warm roman egypt temple' },
  // Style Pack gameplay pieces (10 Medieval Village).
  { key: 'door:oak', label: 'Oak Door', search: 'door oak wooden plank ironbound iron bound hinged medieval village house castle' },
  { key: 'door:arched', label: 'Arched Door', search: 'door arched arch round headed oak church chapel castle stone gothic double' },
  { key: 'block:wattle', label: 'Wattle Hurdle', search: 'block wattle hurdle fence woven breakable wood medieval village farm' },
  // Style Pack gameplay pieces (12 Snow Outpost).
  { key: 'mover:rollup_door', label: 'Roll-up Door', search: 'mover roll up rolling shutter door hangar garage warehouse wide steel logic snow outpost' },
  { key: 'block:ice', label: 'Ice Block', search: 'block ice glacier breakable shatter cover frozen snow outpost' },
  { key: 'block:thin_ice', label: 'Thin Ice', search: 'block thin ice frozen lake crack give way fall water trap snow' },
  // Style Pack gameplay pieces (11 Coastal Harbor).
  { key: 'water:harbour', label: 'Harbour Water', search: 'water harbour harbor sea deep swim boat quay pier coast' },
  // Style Pack gameplay pieces (09 Desert City).
  { key: 'block:lattice', label: 'Lattice Screen', search: 'block lattice screen mashrabiya window wood breakable desert city arab middle eastern' },
] as const;

export type ScenarioPaletteKey = (typeof SCENARIO_PALETTE)[number]['key'];

/** Entities that sit in a doorway and snap to cell edges. */
export const snapsToDoorway = (key: ScenarioPaletteKey): boolean => key === 'door' || key === 'door_locked' || key.startsWith('door:') || key === 'wall' || key === 'glass' || key === 'boards' || key === 'trap:laser' || key === 'block:field' || key === 'block:glass' || key === 'block:glass_reinforced' || key === 'mover:bookcase' || key === 'mover:garage_door' || key === 'mover:rollup_door' || key === 'mover:portcullis';

/** Palette entries that place several entities at once (movers with their blocks, rope bridges, roofs). */
const MULTI_KEYS = new Set<string>(['block:rope_bridge', 'block:roof']);

/**
 * What a palette entry places: one entity, or for movers a block and the
 * mover that carries it (lift platform, sliding wall, drawbridge deck).
 */
export function newScenarioEntities(key: ScenarioPaletteKey, position: [number, number, number], yaw: number, doc?: MapDocument): MapEntity[] {
  if (key === 'portal') return newPortalPair(position, yaw, doc);
  if (!key.startsWith('mover:') && !MULTI_KEYS.has(key)) return [newScenarioEntity(key, position, yaw, doc)];
  const block = (size: [number, number, number], at: [number, number, number]): Extract<MapEntity, { kind: 'block' }> => ({ id: newId('block'), kind: 'block', position: at, yaw, size, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 });
  const mover = (blocks: string[], points: [number, number, number][], extra: Partial<Extract<MapEntity, { kind: 'mover' }>>): Extract<MapEntity, { kind: 'mover' }> => ({ id: newId('mover'), kind: 'mover', position, yaw, blocks, points, mode: 'pingpong', speed: 2, turnSpeed: 45, wait: 2, startActive: true, ...extra });
  const [x, y, z] = position;
  // Along the facing: local +Z goes to (sin yaw, cos yaw), like props.
  const along = (d: number): [number, number] => [Math.round(Math.sin(yaw) * d * 100) / 100, Math.round(Math.cos(yaw) * d * 100) / 100];
  const prop = (model: string, d: number, turn = 0): Extract<MapEntity, { kind: 'prop' }> => {
    const [dx, dz] = along(d);
    return { id: newId('prop'), kind: 'prop', model, position: [x + dx, y, z + dz], yaw: yaw + turn, scale: 1, solid: false, tint: null };
  };
  /** A block `size` (x across, y up, z along) centred `d` along the facing, `y0` up. */
  const hull = (size: [number, number, number], d: number, y0: number, material: string, tint: string | null): Extract<MapEntity, { kind: 'block' }> => {
    const [dx, dz] = along(d);
    return { ...block(size, [x + dx, y + y0, z + dz]), material, tint };
  };
  if (key === 'mover:minecart') {
    // A cart on a block you can stand on (the ore in the tub), rolling 12 m along the facing and back.
    const b = hull([0.96, 0.72, 1.24], 0, 0.14, 'core.pbr_rock', '#5a5048');
    const cart = prop('prop.mine_cart', 0);
    const [ex, ez] = along(12);
    return [b, cart, { ...mover([b.id], [[0, 0, 0], [ex, 0, ez]], { speed: 3, wait: 2 }), props: [cart.id] }];
  }
  if (key === 'mover:train') {
    // A locomotive and two flatbed wagons on hidden chassis blocks, running 60 m along the facing and back.
    // The locomotive model's chimney end is its -Z, so it is turned to lead.
    const loco = prop('prop.locomotive_red', 0, Math.PI);
    const cars = [prop('prop.flatbed_wagon', -7.4), prop('prop.flatbed_wagon', -14.9)];
    const dark = '#2e2c2a';
    const blocks = [hull([2.0, 2.0, 3.6], 1.5, 0.6, 'core.pbr_steel', dark), hull([2.9, 3.1, 2.8], -1.8, 0.6, 'core.pbr_steel', dark), ...cars.map((c, i) => hull([2.7, 0.35, 6.6], -7.4 - 7.5 * i, 0.55, 'core.pbr_weathered_planks', null))];
    const [ex, ez] = along(60);
    return [...blocks, loco, ...cars, { ...mover(blocks.map((b) => b.id), [[0, 0, 0], [ex, 0, ez]], { speed: 8, wait: 6 }), props: [loco.id, ...cars.map((c) => c.id)] }];
  }
  if (key === 'mover:portcullis') {
    // An iron grille filling a 3 m gateway, raised by logic (a button, a rule) 3.4 m and lowered again.
    const b: Extract<MapEntity, { kind: 'block' }> = { ...block([3.2, 3.2, 0.2], [x, y, z]), material: 'core.grate', tint: '#5a524a', name: 'Portcullis' };
    return [b, mover([b.id], [[0, 0, 0], [0, 3.4, 0]], { mode: 'trigger', speed: 1.2, wait: 0, name: 'Portcullis' })];
  }
  if (key === 'mover:cage') {
    // A gladiator's lift cage: a 3 m floor and an iron-barred cage on three sides, with a sand hatch for a roof,
    // rising one storey from the hypogeum until its floor is the arena's (the hatch closes the hole while it is down).
    const up = doc?.classicStructure.levelHeight ?? 4;
    const [fx, fz] = [Math.sin(yaw), Math.cos(yaw)];
    const [rx, rz] = [Math.cos(yaw), -Math.sin(yaw)];
    const at = (across: number, along: number, dy: number): [number, number, number] => [Math.round((x + rx * across + fx * along) * 100) / 100, y + dy, Math.round((z + rz * across + fz * along) * 100) / 100];
    const floor = { ...block([3, 0.3, 3], [x, y, z]), material: 'core.pbr_weathered_planks', name: 'Cage floor' };
    const bars = { material: 'core.grate', tint: '#4a4440' };
    const sides = [
      { ...block([0.2, up - 0.6, 3], at(-1.4, 0, 0.3)), ...bars },
      { ...block([0.2, up - 0.6, 3], at(1.4, 0, 0.3)), ...bars },
      { ...block([3, up - 0.6, 0.2], at(0, -1.4, 0.3)), ...bars },
    ];
    const hatch = { ...block([3, 0.3, 3], [x, y + up - 0.3, z]), material: 'core.pbr_sand', name: 'Hatch' };
    const parts = [floor, ...sides, hatch];
    return [...parts, mover(parts.map((b) => b.id), [[0, 0, 0], [0, up, 0]], { speed: 1.5, wait: 4, name: 'Lift cage' })];
  }
  /** A point `d` along the facing and `s` across it (local +X), `up` above the marker. */
  const local = (s: number, up: number, d: number): [number, number, number] => [Math.round((x + Math.cos(yaw) * s + Math.sin(yaw) * d) * 100) / 100, Math.round((y + up) * 100) / 100, Math.round((z - Math.sin(yaw) * s + Math.cos(yaw) * d) * 100) / 100];
  if (key === 'mover:bookcase' || key === 'mover:shelf') {
    // A bookcase on a walnut block. The secret one fills a doorway and slides 3.2 m sideways when logic sends it
    // (Send mover again closes it); the moving one trundles 4 m back and forth by itself (moving cover).
    const secret = key === 'mover:bookcase';
    const b = { ...block(secret ? [3, 3, 0.5] : [2.2, 3, 0.6], [x, y, z]), material: 'core.pbr_walnut', tint: '#6a4a34' };
    const shelf = { ...prop('prop.ge_bookcase_tall', secret ? 0.27 : 0.32), position: local(0, 0, secret ? 0.27 : 0.32) };
    const [ex, , ez] = local(secret ? 3.2 : 4, 0, 0);
    const end: [number, number, number] = [Math.round((ex - x) * 100) / 100, 0, Math.round((ez - z) * 100) / 100];
    return [b, shelf, { ...mover([b.id], [[0, 0, 0], end], secret ? { mode: 'trigger', speed: 1.2, wait: 0, name: 'Secret bookcase' } : { speed: 0.8, wait: 3, name: 'Moving bookshelf' }), props: [shelf.id] }];
  }
  if (key === 'mover:rollup_door') {
    // A hangar's 6 × 4.6 m steel shutter: rolls up 4.4 m into the lintel when logic sends it, and down again.
    const b = { ...block([6, 4.6, 0.2], [x, y, z]), material: 'core.pbr_grey_corrugated', tint: '#d8dce0', name: 'Roll-up door' };
    return [b, mover([b.id], [[0, 0, 0], [0, 4.4, 0]], { mode: 'trigger', speed: 1.6, wait: 0, name: 'Roll-up door' })];
  }
  if (key === 'mover:garage_door') {
    // An up-and-over door: a 3.6 × 2.8 m panel hinged at its top, swinging up level under the ceiling when logic sends it.
    const b = { ...block([3.6, 2.8, 0.2], [x, y, z]), material: 'core.pbr_white_panel', tint: '#f0eee8' };
    return [b, { ...mover([b.id], [[0, 0, 0], [0, 0, 0]], { angles: [0, -Math.PI / 2], mode: 'trigger', turnSpeed: 60, wait: 0, name: 'Garage door' }), position: [x, y + 2.8, z] }];
  }
  if (key === 'block:rope_bridge') {
    // Eight planks over 12 m along the facing, sagging 0.6 m in the middle; the middle two give way under you.
    const L = 12;
    const n = 8;
    const sag = (d: number) => -4 * 0.6 * (d / L) * (1 - d / L);
    const planks = Array.from({ length: n }, (_, i): Extract<MapEntity, { kind: 'block' }> => {
      const d = (i + 0.5) * (L / n);
      const pitch = Math.round(Math.atan((-4 * 0.6 * (1 - (2 * d) / L)) / L) * 1000) / 1000;
      const rotten = i === 3 || i === 4;
      return { ...block([2.4, 0.15, L / n + 0.04], local(0, Math.round((sag(d) - 0.15) * 100) / 100, d)), material: 'core.pbr_weathered_planks', tint: rotten ? '#8a7a68' : null, behaviour: rotten ? 'crumble' : 'solid', delaySeconds: 0.6, respawnSeconds: 10, ...(pitch ? { pitch } : {}) };
    });
    const posts = [prop('prop.jg_bridge_post', 0), prop('prop.jg_bridge_post', L, Math.PI)].map((p) => ({ ...p, solid: false }));
    return [...planks, ...posts];
  }
  if (key === 'block:roof') {
    // A gable over one 8 m cell: two slate slabs pitched 34° from eaves at the marker up to a ridge along the facing's X.
    const pitch = 0.6;
    const span = 4.4;
    const slope = Math.round((span / Math.cos(pitch)) * 100) / 100;
    const rise = Math.tan(pitch) * span;
    const mid = Math.round((rise / 2 - 0.4 * Math.tan(pitch) - 0.11) * 100) / 100;
    return [-1, 1].map((sgn) => ({ ...block([8.8, 0.22, slope], local(0, mid, sgn * (span / 2 - 0.4))), material: 'core.pbr_slate_roof', pitch: -sgn * pitch }));
  }
  if (key === 'mover:lift') {
    // A 3 m platform that rides one storey up and back.
    const b = block([3, 0.4, 3], [x, y, z]);
    return [b, mover([b.id], [[0, 0, 0], [0, doc?.classicStructure.levelHeight ?? 4, 0]], { speed: 2, wait: 2.5 })];
  }
  if (key === 'mover:elevator') {
    // A 3 m cab floor with a roof that rides three storeys up and back, waiting at the top and bottom.
    const up = 3 * (doc?.classicStructure.levelHeight ?? 4);
    const floor = block([3, 0.3, 3], [x, y, z]);
    return [floor, mover([floor.id], [[0, 0, 0], [0, up, 0]], { speed: 3, wait: 3, name: 'Elevator' })];
  }
  if (key === 'mover:tram') {
    // A tram car (a 3 × 7 m floor with a roof on posts) running 24 m along its facing and back.
    const [fx, fz] = [Math.sin(yaw), Math.cos(yaw)];
    const floor = block([3, 0.3, 7], [x, y, z]);
    const roof = block([3.2, 0.25, 7.2], [x, y + 3, z]);
    const posts = ([[-1.4, -3.3], [1.4, -3.3], [-1.4, 3.3], [1.4, 3.3]] as const).map(([px, pz]) => block([0.2, 2.7, 0.2], [Math.round((x + px * Math.cos(yaw) + pz * fx) * 100) / 100, y + 0.3, Math.round((z - px * Math.sin(yaw) + pz * fz) * 100) / 100]));
    const parts = [floor, roof, ...posts];
    return [...parts, mover(parts.map((b) => b.id), [[0, 0, 0], [Math.round(fx * 2400) / 100, 0, Math.round(fz * 2400) / 100]], { speed: 4, wait: 4, name: 'Sky tram' })];
  }
  if (key === 'mover:slider') {
    // A wall that slides 4 m sideways and back (a gate, a train car, a crushing corridor).
    const [sx, sz] = [Math.cos(yaw) * 4, -Math.sin(yaw) * 4];
    const b = block([4, 3, 0.4], [x, y, z]);
    return [b, mover([b.id], [[0, 0, 0], [Math.round(sx * 100) / 100, 0, Math.round(sz * 100) / 100]], { speed: 1.5, wait: 3 })];
  }
  // Drawbridge: an 8 m deck hinged at the marker, reaching out the way it faces; starts raised, logic lowers it.
  const b = block([3, 0.3, 8], [x + Math.sin(yaw) * 4, y, z + Math.cos(yaw) * 4]);
  return [b, mover([b.id], [[0, 0, 0], [0, 0, 0]], { angles: [Math.PI / 2, 0], mode: 'trigger', turnSpeed: 30, wait: 0 })];
}

/** Pair IDs: "a", "b", … then "p27", "p28"… (the first not used in `doc`). */
function freePair(doc?: MapDocument): string {
  const taken = new Set(doc?.entities.flatMap((e) => (e.kind === 'portal' ? [e.pair] : [])) ?? []);
  for (let i = 0; ; i++) {
    const id = i < 26 ? String.fromCharCode(97 + i) : `p${i + 1}`;
    if (!taken.has(id)) return id;
  }
}

/** Portal colours, a pair at a time (blue and orange, then green and violet…). */
export const PORTAL_COLORS = [
  ['#3aa8ff', '#ff8a2a'],
  ['#4dff9a', '#c06bff'],
  ['#ffe14d', '#ff4d8a'],
] as const;

/**
 * The Portal Pair tool: two linked portals, the second 8 m along the first's
 * facing and turned to face back the way (drag it wherever its other end
 * should be). Both share a new pair ID and a pair of colours.
 */
export function newPortalPair(position: [number, number, number], yaw: number, doc?: MapDocument): MapEntity[] {
  const pair = freePair(doc);
  const n = doc?.entities.filter((e) => e.kind === 'portal').length ?? 0;
  const [ca, cb] = PORTAL_COLORS[Math.floor(n / 2) % PORTAL_COLORS.length]!;
  const [x, y, z] = position;
  const far: [number, number, number] = [Math.round((x + Math.sin(yaw) * 8) * 100) / 100, y, Math.round((z + Math.cos(yaw) * 8) * 100) / 100];
  const portal = (at: [number, number, number], facing: number, color: string): Extract<MapEntity, { kind: 'portal' }> => ({ id: newId('portal'), kind: 'portal', position: at, yaw: facing, size: [2.4, 3.2], pair, startEnabled: true, color });
  return [portal(position, yaw, ca), portal(far, yaw + Math.PI, cb)];
}

/**
 * A new scenario entity with sensible defaults. Flag bases go to the first
 * team (of the map's two) that has none yet when `doc` is given.
 */
export function newScenarioEntity(key: ScenarioPaletteKey, position: [number, number, number], yaw: number, doc?: MapDocument): MapEntity {
  const base = { position, yaw };
  switch (key) {
    case 'flag': {
      const teams = doc ? mapTeams(doc, 2) : DEFAULT_TEAMS.slice(0, 2);
      const free = teams.find((t) => !doc?.entities.some((e) => e.kind === 'flag' && e.team === t.id)) ?? teams[0]!;
      return { id: newId('flag'), kind: 'flag', ...base, team: free.id };
    }
    case 'hill':
      return { id: newId('hill'), kind: 'hill', position, radius: 5 };
    case 'hostage':
      return { id: newId('hostage'), kind: 'hostage', position, yaw: 0 };
    case 'figure':
      return { id: newId('figure'), kind: 'figure', position, yaw, look: 'core.dale', pose: 'stand' };
    case 'prize':
      // Floats at chest height, holding the first reward meant for a prize bubble; the inspector picks another.
      return { id: newId('prize'), kind: 'prize', position: [position[0], position[1] + 1.2, position[2]], unlock: PRIZE_DEFAULT_UNLOCK };
    case 'target:silhouette':
    case 'target:plate':
      return { id: newId('target'), kind: 'target', position, yaw, style: key === 'target:plate' ? 'plate' : 'silhouette', resetSeconds: 2 };
    case 'rescue':
      return { id: newId('rescue'), kind: 'rescue', position, radius: 4 };
    case 'bombsite': {
      // A, then B, then C…
      const n = doc?.entities.filter((e) => e.kind === 'bombsite').length ?? 0;
      return { id: newId('site'), kind: 'bombsite', position, label: String.fromCharCode(65 + Math.min(n, 25)), radius: 4 };
    }
    case 'sector':
      // The next sector in order, its line through here square to the facing (the way the attackers push).
      return { id: newId('sector'), kind: 'sector', position, yaw, order: Math.min(BREAKTHROUGH_MAX_SECTORS, nextSectorOrder(doc)) };
    case 'objective:zone':
    case 'objective:target':
    case 'objective:final': {
      // In the latest sector, labelled by it: A1, A2 in sector 1, B1 in sector 2…; a final hold just by the sector's letter.
      const objective = key.slice(10) as BreakthroughObjective;
      const sector = latestSector(doc);
      const letter = String.fromCharCode(65 + ((sector - 1) % 26));
      const n = (doc?.entities.filter((e) => e.kind === 'objective' && e.sector === sector && e.objective !== 'final').length ?? 0) + 1;
      const radius = objective === 'target' ? 2.5 : objective === 'final' ? 8 : 6;
      return { id: newId('objective'), kind: 'objective', position, yaw, objective, sector, label: objective === 'final' ? letter : `${letter}${Math.min(n, 99)}`, radius };
    }
    case 'spawn:attack':
    case 'spawn:defend':
      // A spawn point in its side's group for the latest sector.
      return { id: newId('spawn'), kind: 'spawn', position, yaw, faction: null, sector: latestSector(doc), side: key === 'spawn:attack' ? 'attack' : 'defend' };
    case 'door':
    case 'door_locked':
      return { id: newId('door'), kind: 'door', ...base, startOpen: false, locked: key === 'door_locked', auto: key === 'door' };
    case 'door:blast':
      // Opened by logic or E (wire it to a button and an alarm light).
      return { id: newId('door'), kind: 'door', ...base, startOpen: false, locked: false, auto: false, style: 'blast' };
    case 'door:saloon':
      return { id: newId('door'), kind: 'door', ...base, startOpen: false, locked: false, auto: true, style: 'saloon' };
    case 'door:vault':
      return { id: newId('door'), kind: 'door', ...base, startOpen: false, locked: true, auto: false, style: 'vault' };
    case 'light:brazier':
      // A warm, flickering fire bowl (lighting only: put a brazier prop under it).
      return { id: newId('light'), kind: 'light', position, yaw, color: '#ff9a3c', intensity: 1.4, range: 11, fixture: 'bulb', blink: 0.4 };
    case 'door:oak':
      // An iron-bound plank door on one side's hinges: opens as anyone comes close (or lock it and wire it to logic).
      return { id: newId('door'), kind: 'door', ...base, startOpen: false, locked: false, auto: true, style: 'oak' };
    case 'door:arched':
      // A round-headed oak double door (v52): it cuts an Arched doorway in the wall it goes in (editor/doorFit.ts).
      return { id: newId('door'), kind: 'door', ...base, startOpen: false, locked: false, auto: true, style: 'arched' };
    case 'door:portcullis':
      // Raised by logic or E (a winch beside the gate).
      return { id: newId('door'), kind: 'door', ...base, startOpen: false, locked: false, auto: false, style: 'portcullis' };
    case 'light:alarm':
      return { id: newId('light'), kind: 'light', position, yaw, color: '#ff3020', intensity: 1.6, range: 12, fixture: 'bulb', off: true, blink: 2.5 };
    case 'light:candle':
      return { id: newId('light'), kind: 'light', position, yaw, color: '#ffb45a', intensity: 0.9, range: 7, fixture: 'candle' };
    case 'light:chandelier':
      return { id: newId('light'), kind: 'light', position, yaw, color: '#ffc070', intensity: 1.4, range: 12, fixture: 'chandelier' };
    case 'block:rotten':
      return { id: newId('block'), kind: 'block', position, yaw: 0, size: [3, 0.3, 3], material: 'core.pbr_floorboards', tint: '#9a8a7a', behaviour: 'crumble', trigger: 'step', delaySeconds: 0.5, respawnSeconds: 15, health: 120 };
    case 'block:old_planks':
      return { id: newId('block'), kind: 'block', position, yaw, size: [2.4, 0.15, 1.5], material: 'core.pbr_weathered_planks', tint: '#8a7a68', behaviour: 'crumble', trigger: 'step', delaySeconds: 0.4, respawnSeconds: 12, health: 120 };
    case 'block:lattice':
      // A carved cedar lattice (mashrabiya) across a window or a gap: shoot it to pieces; back after 30 s.
      return { id: newId('block'), kind: 'block', position, yaw, size: [2.2, 2.4, 0.12], material: 'core.mashrabiya', tint: null, behaviour: 'breakable', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 30, health: 45 };
    case 'block:wattle':
      return { id: newId('block'), kind: 'block', position, yaw, size: [2.4, 1.2, 0.15], material: 'core.wattle', tint: null, behaviour: 'breakable', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 25, health: 50 };
    case 'block:ice':
      return { id: newId('block'), kind: 'block', position, yaw, size: [2, 1.4, 1], material: 'core.glacier_ice', tint: null, behaviour: 'breakable', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 30, health: 150 };
    case 'block:thin_ice':
      return { id: newId('block'), kind: 'block', position, yaw, size: [4, 0.15, 4], material: 'core.lake_ice', tint: '#c8e4f0', behaviour: 'crumble', trigger: 'step', delaySeconds: 0.7, respawnSeconds: 12, health: 60 };
    case 'block:fence':
      return { id: newId('block'), kind: 'block', position, yaw, size: [4, 1.1, 0.2], material: 'core.paint_matte', tint: '#f2f0ea', behaviour: 'breakable', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 25, health: 40 };
    case 'ladder:vines':
      return { id: newId('ladder'), kind: 'ladder', ...base, height: 6, width: 1.2, style: 'vines' };
    case 'trap:rockfall':
      return { id: newId('rockfall'), kind: 'trap', trap: 'crusher', ...base, activation: 'proximity', onSeconds: 1.2, offSeconds: 8, offsetSeconds: 0, startEnabled: true, damage: null, style: 'rockfall' };
    case 'water:harbour':
      // Sea water for a harbour: place it on the bed (HARBOR_BED) and its surface sits at HARBOR_SEA, 1.5 m under the quay: deep enough to swim.
      return { id: newId('harbour'), kind: 'water', position, size: [16, 2.5, 16], liquid: 'water', tint: '#2e5a66' };
    case 'water:pool':
      return { id: newId('pool'), kind: 'water', position, size: [5, 1.75, 12], liquid: 'water', tint: '#3fc8e8' };
    case 'block:rope_bridge':
    case 'block:roof':
      return newScenarioEntities(key, position, yaw, doc)[0]!;
    case 'block:barrier':
      return { id: newId('block'), kind: 'block', position, yaw, size: [3, 1.1, 0.8], material: 'core.pbr_bunker_panels', tint: null, behaviour: 'breakable', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 30, health: 400 };
    case 'block:planks':
      return { id: newId('block'), kind: 'block', position, yaw, size: [3, 3, 0.25], material: 'core.pbr_weathered_planks', tint: null, behaviour: 'breakable', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 20, health: 80 };
    case 'button':
      return { id: newId('button'), kind: 'button', ...base, label: 'Press', once: false, cooldownSeconds: 1, startEnabled: true };
    case 'pad':
      return { id: newId('pad'), kind: 'pad', ...base, power: 14, push: 6 };
    case 'ladder':
      return { id: newId('ladder'), kind: 'ladder', ...base, height: 4, width: 0.9 };
    case 'zipline': {
      // The far post 16 m along the facing, level with the start (on flat ground it stands on it): place it with "Place ends on the map".
      const [dx, dz] = [Math.round(Math.sin(yaw) * 1600) / 100, Math.round(Math.cos(yaw) * 1600) / 100];
      return { id: newId('zipline'), kind: 'zipline', position, end: [dx, 0, dz], height: 3.6, speed: 12, twoWay: false, sag: 0.03 };
    }
    case 'crate':
    case 'barrel':
    case 'wall':
    case 'glass':
    case 'boards':
    case 'gas':
    case 'generator':
      return { id: newId(key), kind: 'destructible', model: key, ...base, health: null, explosiveOnly: false };
    case 'zone':
      return { id: newId('zone'), kind: 'zone', position, size: [4, 3, 4], who: 'any', count: 1, startEnabled: true };
    case 'encounter':
    case 'encounter:vent':
    case 'encounter:hatch':
    case 'encounter:burrow':
    case 'encounter:breach': {
      const entrance = (key.slice(10) || 'none') as EncounterEntrance;
      // Burrows and breaches suit creatures; vents and hatches soldiers. Entrances keep a trickle coming.
      const creatures = entrance === 'burrow';
      return {
        id: newId('squad'),
        kind: 'encounter',
        position,
        yaw,
        faction: 'syndicate',
        roster: creatures ? { trooper: 0, gunner: 0, heavy: 0, imp: 2, puglin: 1, cyclops: 0, oculus: 0, scolitex: 0 } : { trooper: 2, gunner: 1, heavy: 0, imp: 0, puglin: 0, cyclops: 0, oculus: 0, scolitex: 0 },
        activeCap: 4,
        reinforcements: entrance === 'none' ? 0 : 3,
        perPlayer: 1,
        respawnSeconds: 4,
        radius: 3,
        order: 'hold',
        orderTarget: null,
        startActive: true,
        difficulty: 'normal',
        entrance,
        ventHeight: 3.5,
      };
    }
    case 'block:solid':
    case 'block:crumble':
    case 'block:trapdoor':
    case 'block:breakable': {
      const behaviour = key.slice(6) as BlockBehaviour;
      return { id: newId('block'), kind: 'block', position, yaw: 0, size: [4, 0.5, 4], material: null, tint: null, behaviour, trigger: 'step', delaySeconds: behaviour === 'trapdoor' ? 0.15 : 0.8, respawnSeconds: 8, health: 120 };
    }
    case 'light:ceiling':
    case 'light:wall':
    case 'light:bulb':
    case 'light:strip':
    case 'light:none': {
      const fixture = key.slice(6) as LightFixture;
      return { id: newId('light'), kind: 'light', position, yaw, color: fixture === 'strip' ? '#e8f4ff' : '#fff1d6', intensity: 1, range: fixture === 'none' ? 12 : 10, fixture };
    }
    case 'light:area':
      // A glow on the floor in the light's colour (its look and radius in the inspector), lighting round it a little.
      return { id: newId('light'), kind: 'light', position, yaw, color: '#6fc8ff', intensity: 0.8, range: 6, fixture: 'none', area: 'glow', areaSize: 1.5 };
    case 'light:sign':
      return { id: newId('light'), kind: 'light', position, yaw, color: '#ff4fd8', intensity: 1.2, range: 8, fixture: 'sign', text: 'OPEN' };
    case 'light:billboard':
      return { id: newId('light'), kind: 'light', position, yaw, color: '#4fe0ff', intensity: 1.5, range: 14, fixture: 'billboard', text: 'TILE TRIGGER' };
    case 'block:glass':
    case 'block:glass_reinforced':
      // A doorway-sized pane: 3 m wide, 3 m high, 6 cm thick, along its facing's X.
      return { id: newId('glass'), kind: 'block', position, yaw, size: [3, 3, 0.06], material: null, tint: null, behaviour: 'solid', trigger: 'logic', delaySeconds: 0.8, respawnSeconds: null, health: 120, glass: key === 'block:glass' ? 'breakable' : 'reinforced' };
    case 'block:field':
      // A doorway-sized sheet: 3 m wide, 3 m high, 0.2 m thick, along its facing's X.
      return { id: newId('field'), kind: 'block', position, yaw, size: [3, 3, 0.2], material: null, tint: '#5ad8ff', behaviour: 'solid', trigger: 'logic', delaySeconds: 0.8, respawnSeconds: null, health: 120, field: true };
    case 'zone:lowgrav':
      return { id: newId('zone'), kind: 'zone', position, size: [8, 8, 8], who: 'any', count: 1, startEnabled: true, gravity: 0.35, name: 'Low gravity' };
    case 'airplane':
      // A square loop 160 m across, 70 m up, once a minute; no air drop until the creator picks one.
      return { id: newId('plane'), kind: 'airplane', position, route: [[-80, -80], [80, -80], [80, 80], [-80, 80]], altitude: 70, loopSeconds: 60, closed: true, airdrop: 'off' };
    case 'airplane:dropship':
      // A dropship's run-in: in from off the map's edge, across it and out the far side (draw it in and out of bounds;
      // riders can only jump over the map), 45 m up, slower than the plane.
      return { id: newId('dropship'), kind: 'airplane', craft: 'dropship', position, route: [[-140, 0], [0, 0], [140, 0]], altitude: 45, loopSeconds: 30, closed: false, airdrop: 'off' };
    case 'water:lake': {
      // A lake (docs/MAPMAKER_TERRAIN.md, T4): water with the Lake tick, filled LAKE_CARD_DEPTH over the ground where it
      // is put, so it floods the basin round that point. With no terrain it is the same entity, and Validation says so.
      const t = doc?.terrain;
      const ground = t ? terrainHeightAt(t, position[0], position[2]) : null;
      const made = t && ground !== null ? newLake(t, position[0], position[2], Math.round((ground + LAKE_CARD_DEPTH) * 100) / 100, 'water', newId('lake')) : null;
      return (made?.entity as MapEntity | undefined) ?? { id: newId('lake'), kind: 'water', position, size: [8, LAKE_CARD_DEPTH, 8], liquid: 'water', lake: true };
    }
    case 'water:water':
    case 'water:lava':
    case 'water:acid':
    case 'water:swamp':
      return { id: newId(key.slice(6)), kind: 'water', position, size: [8, 1.2, 8], liquid: key.slice(6) as Liquid };
    case 'mover:lift':
    case 'mover:slider':
    case 'mover:drawbridge':
    case 'mover:elevator':
    case 'mover:tram':
    case 'mover:minecart':
    case 'mover:train':
    case 'mover:bookcase':
    case 'mover:shelf':
    case 'mover:garage_door':
    case 'mover:rollup_door': {
      const all = newScenarioEntities(key, position, yaw, doc);
      return all[all.length - 1]!;
    }
    default: {
      const trap = key.slice(5) as TrapKind;
      const d = TRAP_SPECS[trap].defaults;
      return { id: newId(trap), kind: 'trap', trap, ...base, activation: d.activation, onSeconds: d.onSeconds, offSeconds: d.offSeconds, offsetSeconds: 0, startEnabled: true, damage: null, ...(trap === 'shock' ? { length: ELECTRIC_FENCE.defaultLength } : {}) };
    }
  }
}

/**
 * Snap a point to the middle of the nearest Classic Grid cell edge (where
 * doorways are), returning the position and the facing that spans the opening.
 */
export function snapToDoorway(x: number, z: number, cellSize: number): { x: number; z: number; yaw: number } {
  const half = cellSize / 2;
  // Candidate on a wall running along Z (between cells east/west) and along X.
  const ex = Math.round((x - half) / cellSize) * cellSize + half;
  const ez = Math.round(z / cellSize) * cellSize;
  const nx = Math.round(x / cellSize) * cellSize;
  const nz = Math.round((z - half) / cellSize) * cellSize + half;
  return Math.hypot(x - ex, z - ez) <= Math.hypot(x - nx, z - nz) ? { x: ex, z: ez, yaw: Math.PI / 2 } : { x: nx, z: nz, yaw: 0 };
}

/** Breakthrough objectives by kind, as MapMaker and the HUD name them. */
export const BREAKTHROUGH_OBJECTIVE_LABELS: Record<BreakthroughObjective, string> = { zone: 'Capture Zone', target: 'Destroy Target', final: 'Final Hold' };

/** Breakthrough: the order the next sector placed takes (one past the highest there is). */
export const nextSectorOrder = (doc?: MapDocument): number => 1 + Math.max(0, ...(doc?.entities ?? []).flatMap((e) => (e.kind === 'sector' ? [e.order] : [])));

/** Breakthrough: the sector new objectives and spawn groups go in: the highest-ordered there is (1 with none yet). */
export const latestSector = (doc?: MapDocument): number => Math.max(1, ...(doc?.entities ?? []).flatMap((e) => (e.kind === 'sector' ? [e.order] : [])));

/** Breakthrough: the sector orders a map has, lowest first, each once. */
export const sectorOrders = (doc: MapDocument): number[] => [...new Set(doc.entities.flatMap((e) => (e.kind === 'sector' ? [e.order] : [])))].sort((a, b) => a - b);

const KIND_LABELS: Record<MapEntity['kind'], string> = { spawn: 'Spawn', pickup: 'Pickup', door: 'Door', button: 'Button', destructible: 'Object', zone: 'Zone', trap: 'Trap', encounter: 'Encounter', prop: 'Prop', mount: 'Vehicle', pad: 'Jump Pad', block: 'Block', water: 'Water', flag: 'Flag Base', hill: 'Hill', ladder: 'Ladder', bombsite: 'Bomb Site', hostage: 'Hostage', rescue: 'Rescue Zone', light: 'Light', airplane: 'Drop Carrier', mover: 'Mover', portal: 'Portal', zipline: 'Zipline', sector: 'Sector', objective: 'Objective', figure: 'Figure', target: 'Practice Target', prize: 'Prize Bubble' };

/** An entity's kind as MapMaker names it: "Door", a trap's or object's own name, a prop's model name. */
export function entityKindLabel(e: MapEntity): string {
  if (e.kind === 'trap') return TRAP_SPECS[e.trap].label;
  if (e.kind === 'destructible') return DESTRUCTIBLE_SPECS[e.model].label;
  if (e.kind === 'prop') return getProp(e.model)?.displayName ?? 'Prop';
  return KIND_LABELS[e.kind];
}

/** What "Door 2" style numbering counts within: the kind, and a trap's, object's or prop's own sort. */
export function entityNumberKey(e: MapEntity): string {
  return e.kind === 'trap' ? `trap:${e.trap}` : e.kind === 'destructible' ? `destructible:${e.model}` : e.kind === 'prop' ? `prop:${e.model}` : e.kind;
}

/**
 * Display name for an entity: its creator name, or "Door 2" style numbering by kind. `number` (its place among its
 * sort, from 1) saves counting when the caller names many at once (the outliner).
 */
export function entityLabel(doc: MapDocument, e: MapEntity, number?: number): string {
  if (e.name) return e.kind === 'sector' ? `Sector ${e.order}: ${e.name}` : e.name;
  // Breakthrough pieces go by their order and label: "Sector 2", "Destroy Target B1".
  if (e.kind === 'sector') return `Sector ${e.order}`;
  if (e.kind === 'objective') return `${BREAKTHROUGH_OBJECTIVE_LABELS[e.objective]} ${e.label}`;
  if (number === undefined) {
    const key = entityNumberKey(e);
    number = doc.entities.filter((o) => entityNumberKey(o) === key).indexOf(e) + 1;
  }
  return `${entityKindLabel(e)} ${number}`;
}

/** One side of one grid cell: what the MapMaker's wall tool points at. */
export interface EdgeTarget {
  cell: [number, number, number];
  side: Side;
}

const OPPOSITE_SIDE: Record<Side, Side> = { N: 'S', E: 'W', S: 'N', W: 'E' };

/**
 * The cell side a pointer hit refers to: step a little off the surface along
 * its normal into the space it faces (or back through the wall if that is
 * empty), then take the nearest side of that cell.
 */
export function edgeTargetAt(doc: MapDocument, point: readonly [number, number, number], normal: readonly [number, number, number], catalog: TileCatalog = coreCatalog): EdgeTarget | null {
  const { cellSize, levelHeight } = doc.classicStructure;
  const { cells } = buildOccupancy(doc, catalog);
  for (const k of [0.3, -0.8]) {
    const q = point.map((v, i) => v + normal[i]! * k) as [number, number, number];
    const cell: [number, number, number] = [Math.round(q[0] / cellSize) + 0, Math.round(q[2] / cellSize) + 0, Math.floor((q[1] + 0.01) / levelHeight) + 0];
    if (!cells.has(cellKey(...cell))) continue;
    const dx = q[0] - cell[0] * cellSize;
    const dz = q[2] - cell[1] * cellSize;
    const side: Side = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'E' : 'W') : dz > 0 ? 'N' : 'S';
    return { cell, side };
  }
  return null;
}

/**
 * Set how one cell side is built. The choice is stored on the tile that owns
 * the cell (in its own frame, so it turns with the tile), and any different
 * choice the neighbour made for the same wall is cleared so both halves match.
 */
export function setEdgeCommand(doc: MapDocument, target: EdgeTarget, style: EdgeStyle, catalog: TileCatalog = coreCatalog): EditCommand | { error: string } {
  const { cells } = buildOccupancy(doc, catalog);
  const here = cells.get(cellKey(...target.cell));
  if (!here) return { error: 'no tile there' };
  const [dx, dy] = SIDE_DIRS[target.side];
  const there = cells.get(cellKey(target.cell[0] + dx, target.cell[1] + dy, target.cell[2]));
  if (there?.placement === here.placement) return { error: 'that side is inside one piece' };
  const tall = tallEdgeRefusal(doc, target, style, cells);
  if (tall) return { error: tall };
  const withEdge = (t: TilePlacement, key: string, value: EdgeStyle | null): TilePlacement => {
    const edges = { ...(t.edges ?? {}) };
    if (value === null || value === 'auto') delete edges[key];
    else edges[key] = value;
    const { edges: _old, ...rest } = t;
    return Object.keys(edges).length ? { ...rest, edges } : rest;
  };
  const before: TilePlacement[] = [here.placement];
  const after: TilePlacement[] = [withEdge(here.placement, edgeKey(here.local, localSide(target.side, here.placement.rotation)), style)];
  if (there) {
    const key = edgeKey(there.local, localSide(OPPOSITE_SIDE[target.side], there.placement.rotation));
    if (there.placement.edges?.[key] !== undefined) {
      before.push(there.placement);
      after.push(withEdge(there.placement, key, null));
    }
  }
  return { kind: 'updateTiles', before, after };
}

/**
 * Why a style taller than one storey (Grand arch, Gate arch, High wall, Towering wall) can't go on this side: it would
 * rise through the floor of the level above or a roof (map/geometry.ts tallEdgeBlock); null when it stands clear or is
 * one storey. MapMaker refuses it with this, and its hover card says it before the click.
 */
export function tallEdgeRefusal(doc: MapDocument, target: EdgeTarget, style: EdgeStyle, cells: Map<string, CellOccupant> = buildOccupancy(doc).cells): string | null {
  if (style === 'auto' || style === 'open') return null;
  const { cellSize, levelHeight } = doc.classicStructure;
  const block = tallEdgeBlock(cells, target.cell[0], target.cell[1], target.cell[2], target.side, style, cellSize, levelHeight);
  if (!block) return null;
  const through = block.what === 'roof' ? `the roof over ${levelName(block.level - 1)}` : `${levelName(block.level)}'s floor`;
  return `${EDGE_STYLE_LABELS[style]} would rise through ${through} here: use it under an open storey (a two-storey hall), or a one-storey style (Round arch, Archway)`;
}

/** The effective edge choice stored for a cell side (its own, else the neighbour's), or `auto`. */
export function edgeChoiceAt(doc: MapDocument, target: EdgeTarget, catalog: TileCatalog = coreCatalog): EdgeStyle {
  const { cells } = buildOccupancy(doc, catalog);
  const here = cells.get(cellKey(...target.cell));
  if (!here) return 'auto';
  const own = here.placement.edges?.[edgeKey(here.local, localSide(target.side, here.placement.rotation))];
  if (own) return own;
  const [dx, dy] = SIDE_DIRS[target.side];
  const there = cells.get(cellKey(target.cell[0] + dx, target.cell[1] + dy, target.cell[2]));
  return (there && there.placement.edges?.[edgeKey(there.local, localSide(OPPOSITE_SIDE[target.side], there.placement.rotation))]) ?? 'auto';
}


/**
 * Put glass in a window side (or take it out with null): breakable panes
 * shatter, reinforced ones stop shots and crack. Stored on the tile that owns
 * the cell, like edge styles; the neighbour's glass for the same wall is
 * cleared so the wall has one pane.
 */
export function setEdgeGlassCommand(doc: MapDocument, target: EdgeTarget, glass: GlassKind | null, catalog: TileCatalog = coreCatalog): EditCommand | { error: string } {
  const { cells } = buildOccupancy(doc, catalog);
  const here = cells.get(cellKey(...target.cell));
  if (!here) return { error: 'no tile there' };
  const [dx, dy] = SIDE_DIRS[target.side];
  const there = cells.get(cellKey(target.cell[0] + dx, target.cell[1] + dy, target.cell[2]));
  if (there?.placement === here.placement) return { error: 'that side is inside one piece' };
  const withGlass = (t: TilePlacement, key: string, value: GlassKind | null): TilePlacement => {
    const glass = { ...(t.glass ?? {}) };
    if (value === null) delete glass[key];
    else glass[key] = value;
    const { glass: _old, ...rest } = t;
    return Object.keys(glass).length ? { ...rest, glass } : rest;
  };
  const before: TilePlacement[] = [here.placement];
  const after: TilePlacement[] = [withGlass(here.placement, edgeKey(here.local, localSide(target.side, here.placement.rotation)), glass)];
  if (there) {
    const key = edgeKey(there.local, localSide(OPPOSITE_SIDE[target.side], there.placement.rotation));
    if (there.placement.glass?.[key] !== undefined) {
      before.push(there.placement);
      after.push(withGlass(there.placement, key, null));
    }
  }
  return { kind: 'updateTiles', before, after };
}

/** The glass in a cell side (its own, else the neighbour's for the same wall), or null. */
export function edgeGlassAt(doc: MapDocument, target: EdgeTarget, catalog: TileCatalog = coreCatalog): GlassKind | null {
  const { cells } = buildOccupancy(doc, catalog);
  const here = cells.get(cellKey(...target.cell));
  if (!here) return null;
  const own = here.placement.glass?.[edgeKey(here.local, localSide(target.side, here.placement.rotation))];
  if (own) return own;
  const [dx, dy] = SIDE_DIRS[target.side];
  const there = cells.get(cellKey(target.cell[0] + dx, target.cell[1] + dy, target.cell[2]));
  return (there && there.placement.glass?.[edgeKey(there.local, localSide(OPPOSITE_SIDE[target.side], there.placement.rotation))]) ?? null;
}
