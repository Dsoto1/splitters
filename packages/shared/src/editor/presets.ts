/**
 * Tiles as parts presets (MapMaker phase 1 step 3; docs/MAPMAKER_BUILD_TOOL.md section 3, "Tile presets", and section
 * 10). A tile the Build tool covers leaves the Tiles tab: the Parts tab lists it as a preset, and picking it places the
 * same room as a building of parts (format v60): the tile placed and turned to parts in one step, exactly as Convert to
 * parts would (its sides as the tile resolves them against its neighbours there, so a corridor's open end stays open).
 * Placed against buildings (rooms or other presets) it joins them as one building, one wall on each shared edge.
 * Old maps keep their tiles (decision 4: nothing converts by itself); `setTool({ kind: 'tile' })` still places tiles.
 *
 * Covered means the parts do everything the tile does today: one plain storey of walls, openings and floor
 * (`convertibleTile`), no room options (layout, ceiling, corners, facade, dressing: `configurable` rooms keep theirs
 * until phases 2–3) and no other role (the Platform becomes another piece's floor on an upper level). Phase 4: the stair
 * tiles the Stair part draws are covered too (`STAIR_TILES` in buildTool.ts: the tile's stair standing free on its cells).
 */
import { coreCatalog, type TileCatalog, type TileDefinition } from '../map/catalog.ts';
import type { MapDocument, MapEntity, Rotation } from '../map/schema.ts';
import type { SetPieceLibrary } from '../map/setPieces.ts';
import { builtInSetPieces } from '../map/setPieceLibrary.ts';
import { isTileOptionTwin } from './tileVariants.ts';
import { convertibleTile, convertTileCommand, joinTouchingCommand } from './buildTool.ts';
import { applyCommand, type EditCommand } from './commands.ts';
import { placeTileCommand } from './operations.ts';

/** Tiles kept in the Tiles tab though parts could draw them: they do something else too. */
const KEEPS_ITS_ROLE: ReadonlySet<string> = new Set([
  // A Platform over another piece's empty upper storey becomes that piece's floor (placeTileCommand's floorOf).
  'core.platform',
]);

/** Whether the Build tool covers tile `def` (its preset places parts; the tile leaves the palette). */
export function isCoveredTile(def: TileDefinition | undefined, catalog: TileCatalog = coreCatalog): boolean {
  if (!def || def.configurable || KEEPS_ITS_ROLE.has(def.id)) return false;
  return convertibleTile({ id: 'preset', tile: def.id, x: 0, y: 0, z: 0, rotation: 0 }, catalog) === null;
}

/** Every covered tile, in the catalogue's order. */
export function presetTiles(catalog: TileCatalog = coreCatalog): TileDefinition[] {
  // (A tile's option twins are that tile with an option on: the preset is the plain tile's.)
  return catalog.all().filter((d) => !isTileOptionTwin(d) && isCoveredTile(d, catalog));
}

/**
 * A preset placed on cell (x, y, z), turned: the tile's building of parts, one undo step. Refused as the tile would be
 * (something in the way) or as Convert to parts would. `partsOnly` (the Structure Designer): without the tile's loose
 * blocks of cover, which a structure can't hold; `without`: how many stayed out.
 */
export function placePresetCommand(
  doc: MapDocument,
  tile: string,
  x: number,
  y: number,
  z: number,
  rotation: Rotation,
  catalog: TileCatalog = coreCatalog,
  library: SetPieceLibrary = builtInSetPieces(),
  partsOnly = false,
): { command: EditCommand; placement: string; without: number } | { error: string } {
  const def = catalog.get(tile);
  if (!isCoveredTile(def, catalog)) return { error: `${def?.displayName ?? tile} is not a parts preset` };
  const placed = placeTileCommand(doc, tile, x, y, z, rotation, catalog);
  if ('error' in placed) return placed;
  if (!placed.placement) return { error: `${def!.displayName} can't go there` };
  const conv = convertTileCommand(applyCommand(doc, placed.command), placed.placement.id, catalog, library);
  if ('error' in conv) return conv;
  // The tile added then taken out again: only the building is left, so the step is the building's own.
  const all = conv.command.kind === 'batch' ? conv.command.commands.filter((c) => c.kind !== 'removeTiles') : [conv.command];
  const steps = partsOnly ? all.filter((c) => c.kind !== 'addEntities') : all;
  const without = partsOnly ? all.reduce((n, c) => n + (c.kind === 'addEntities' ? c.entities.length : 0), 0) : 0;
  const command: EditCommand = steps.length === 1 ? steps[0]! : { kind: 'batch', commands: steps };
  // Placed against buildings, it joins them: one building, one wall on each edge they share (the same step).
  const alone = applyCommand(doc, command);
  const join = joinTouchingCommand(alone, conv.placement, library);
  if (join && 'error' in join) return join;
  if (!join) return { command, placement: conv.placement, without };
  // (Joined to a building on a plinth, its floor is that much higher: so are its loose blocks.)
  const rise = applyCommand(alone, join.command).setPieces?.find((p) => p.id === join.placement)?.lift ?? 0;
  const raised = rise ? steps.map((c) => (c.kind === 'addEntities' ? { ...c, entities: c.entities.map((e) => ({ ...e, position: [e.position[0], e.position[1] + rise, e.position[2]] }) as MapEntity) } : c)) : steps;
  return { command: { kind: 'batch', commands: [...raised, join.command] }, placement: join.placement, without };
}
