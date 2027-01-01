import { coreCatalog, type TileCatalog } from '../map/catalog.ts';
import type { WorldBox } from '../map/geometry.ts';
import type { MapDocument, Rotation } from '../map/schema.ts';
import { terrainHeightAt, type TerrainData } from '../map/terrain.ts';
import { HANGING_PROPS, supportUnder } from '../map/settle.ts';
import { STAIR_HEADROOM, lowHeadroom } from '../map/headroom.ts';
import { buildZone } from './buildArea.ts';
import { checkPlacement, isBareFloor, upperFloorAt, type PlacementCheck } from './operations.ts';

/**
 * The ghost says why (docs/MAPMAKER_OVERHAUL_PLAN.md, Phase 1 item 1): beside the pointer, before the click, a few
 * words on why a placement is refused (`bad`: the ghost is red and the click is refused), on what the validator will
 * warn about once it's placed (`warn`), or on where it is (`note`: the scenery zone, which is fine).
 */
export type GhostTone = 'bad' | 'warn' | 'note';
export interface GhostNote {
  tone: GhostTone;
  text: string;
}

/**
 * Whether the tile tool's ghost fits at a cell: `checkPlacement`, or a floor-only piece (Platform) on another piece's
 * empty upper storey, which becomes that piece's floor there (placeTileCommand does the same).
 */
export function tileGhostCheck(doc: MapDocument, tile: string, x: number, y: number, z: number, rotation: Rotation, catalog: TileCatalog = coreCatalog): PlacementCheck {
  const check = checkPlacement(doc, [{ id: '__ghost', tile, x, y, z, rotation }], [], catalog);
  if (check.ok) return check;
  if (isBareFloor(catalog.get(tile)) && upperFloorAt(doc, x, y, z, catalog)?.has === false) return { ok: true };
  return check;
}

/**
 * Live stair headroom on the tile tool's ghost (MapMaker phase 0): a piece with a flight of steps, placed here, measured
 * as the validator will (map/headroom.ts, STAIR_HEADROOM over every step) against what is built round it (tiles and
 * blocks within three cells; `view`: the map with its set pieces expanded). Null where it clears, or the piece has no
 * steps; else a warning note and the points over its steps that fail (the ghost marks them red).
 */
export function ghostHeadroom(view: MapDocument, tile: string, x: number, y: number, z: number, rotation: Rotation, catalog: TileCatalog = coreCatalog): { note: GhostNote; low: [number, number, number][] } | null {
  const def = catalog.get(tile);
  if (!def?.solids?.some((b) => b.step)) return null;
  const { cellSize, levelHeight } = view.classicStructure;
  const top = z + Math.max(...def.cells.map((c) => c[2])) + 1;
  const near = view.classicStructure.tiles.filter((t) => Math.abs(t.x - x) <= 3 && Math.abs(t.y - y) <= 3 && t.z >= z - 2 && t.z <= top + 1);
  const reach = cellSize * 3.5;
  const blocks = view.entities.filter((e) => e.kind === 'block' && Math.abs(e.position[0] - x * cellSize) <= reach && Math.abs(e.position[2] - y * cellSize) <= reach && e.position[1] < (top + 1) * levelHeight);
  const ghost = { id: '__ghost', tile, x, y, z, rotation };
  const doc: MapDocument = { ...view, terrain: null, setPieces: [], entities: blocks, classicStructure: { ...view.classicStructure, tiles: [...near.filter((t) => t.id !== ghost.id), ghost] } };
  const low = lowHeadroom(doc).filter((l) => l.sourceId === '__ghost');
  if (!low.length) return null;
  const worst = low.reduce((a, b) => (b.headroom < a.headroom ? b : a));
  return {
    note: { tone: 'warn', text: `Low headroom over its steps: ${worst.headroom.toFixed(2)} m under ${worst.over} (a player needs ${STAIR_HEADROOM.toFixed(2)} m)` },
    low: low.map((l) => l.at),
  };
}

/** A refused check as the ghost's note (null when it fits). */
export function checkNote(check: PlacementCheck): GhostNote | null {
  return check.ok ? null : { tone: 'bad', text: check.short };
}

/** The scenery zone note, for anything placed at ground point (x, z) outside the playable boundary. */
export const SCENERY_NOTE = 'Outside the playable area: scenery zone';

/**
 * Where a tile or set piece goes (x, z: its anchor's world point): the scenery zone is a note, never a refusal (past
 * the build limit, the placement check refuses it).
 */
export function zoneNote(doc: Pick<MapDocument, 'bounds' | 'terrain' | 'classicStructure' | 'playArea'>, x: number, z: number): GhostNote | null {
  return buildZone(doc, x, z) === 'scenery' ? { tone: 'note', text: SCENERY_NOTE } : null;
}

/** The kinds of thing the entity tools place, as the ghost knows them. */
export type GhostEntityKind = 'spawn' | 'pickup' | 'prop' | 'mount' | 'npc' | 'object';

/** What the ghost needs to see under an entity: the map's floors and blocks (world boxes) and the ground as shown. */
export interface GhostGround {
  boxes: readonly WorldBox[];
  terrain: TerrainData | null;
  /** Bodies of water, lava, acid and swamp (`water` entities): a boat floats, a prop bobs, a pickup sits in a pool. */
  liquids?: readonly { position: readonly [number, number, number]; size: readonly [number, number, number] }[];
}

/** How far a spawn's feet may be from the ground or a floor and still stand on it (as validateMap's spawn check). */
const TERRAIN_REACH = 1.5;
const FLOOR_REACH = 1;

/** Whether something stands under point (x, y, z): the ground within reach, the top of a floor, block or wall, or a liquid it is in or on. */
export function standsOnSomething(ground: GhostGround, x: number, y: number, z: number): boolean {
  const h = ground.terrain ? terrainHeightAt(ground.terrain, x, z) : null;
  if (h !== null && Math.abs(h - y) < TERRAIN_REACH) return true;
  if (supportUnder(ground.boxes, x, z, y, '') >= y - FLOOR_REACH) return true;
  return (ground.liquids ?? []).some((w) => Math.abs(x - w.position[0]) <= w.size[0] / 2 && Math.abs(z - w.position[2]) <= w.size[2] / 2 && y >= w.position[1] - FLOOR_REACH && y <= w.position[1] + w.size[1] + FLOOR_REACH);
}

/**
 * Props outside the playable boundary are refused too: off (the owner's call). Props there are scenery: the scenery
 * zone is meant to be built in (BUILDING_KIT.md, "Where you can build"), so they keep the scenery note.
 */
export const PROPS_REFUSED_OUTSIDE = false;

/** What each kind is told outside the boundary. Spawns, pickups, vehicles and NPCs are refused there (owner, 2026-11-08). */
const OUTSIDE_TEXT: Partial<Record<GhostEntityKind, string>> = {
  spawn: 'a spawn must be inside it',
  pickup: 'pickups go inside it',
  mount: 'vehicles go inside it',
  npc: 'NPCs go inside it',
  ...(PROPS_REFUSED_OUTSIDE ? { prop: 'props go inside it' } : {}),
};

/**
 * The note for an entity's ghost at `at`, worst first. Refusals (`bad`: the ghost is red and the click places nothing;
 * owner, 2026-11-08):
 * - spawns, pickups, vehicles and NPCs outside the playable boundary (the map's Boundary, or the terrain's edge when it
 *   has none) or past the build limit;
 * - spawns, pickups, vehicles, NPCs and props with nothing under them, "No floor under it": nothing within reach (the
 *   ground within 1.5 m; a floor, block, wall or prop top within 1 m; a liquid). Hung props (chandeliers, and what hangs on a wall: `hung`) are left out;
 * - props past the build limit.
 * Notes: a prop outside the boundary is in the scenery zone (amber with a Boundary set, blue at the terrain's edge).
 * Objects (doors, zones, lights, logic pieces) only get the zone notes, never a refusal: many are meant to hang or float.
 * Only placing a new thing is refused; moving, pasting or editing what is on the map isn't (the validator warns as before,
 * but not for props and lights there: scenery).
 */
export function entityGhostNote(doc: Pick<MapDocument, 'bounds' | 'terrain' | 'classicStructure' | 'playArea'>, kind: GhostEntityKind, at: readonly [number, number, number], ground: GhostGround, model = '', hung = false): GhostNote | null {
  const [x, y, z] = at;
  const zone = buildZone(doc, x, z);
  const outside = OUTSIDE_TEXT[kind];
  if (outside && zone !== 'play') return { tone: 'bad', text: `Outside the ${doc.bounds ? 'map boundary' : 'playable area'}: ${outside}` };
  const needsFloor = kind !== 'object' && !hung && !(kind === 'prop' && HANGING_PROPS.has(model));
  if (needsFloor && !standsOnSomething(ground, x, y, z)) return { tone: 'bad', text: 'No floor under it' };
  if (zone === 'beyond') return { tone: kind === 'object' ? 'warn' : 'bad', text: 'Past the build limit: outside the build area' };
  if (zone === 'scenery') return doc.bounds ? { tone: 'warn', text: 'Outside the map boundary (scenery zone)' } : { tone: 'note', text: SCENERY_NOTE };
  return null;
}

/** Whether a placing tool's click is refused here (its ghost is red): a `bad` note. */
export function ghostRefuses(note: GhostNote | null | undefined): boolean {
  return note?.tone === 'bad';
}
