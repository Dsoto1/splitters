import { coreCatalog, type TileCatalog, type TileDefinition } from '../map/catalog.ts';
import { buildOccupancy, cellKey, edgeKey, edgeStoreys, localSide, resolveEdge, type CellOccupant } from '../map/geometry.ts';
import { expandSetPieces, type SetPieceLibrary } from '../map/setPieces.ts';
import { builtInSetPieces } from '../map/setPieceLibrary.ts';
import type { GlassKind, MapDocument, TilePlacement } from '../map/schema.ts';
import { SIDES, SIDE_DIRS, type EdgeStyle, type Side } from '../map/tileOptions.ts';
import { GLASS_EDGES } from '../sim/glass.ts';
import type { EditCommand } from './commands.ts';
import { newId } from './ids.ts';
import { checkPlacement, levelName, placementCells } from './operations.ts';

/**
 * Build up (MapMaker; owner's quick-fix pick 2026-12-02; docs/BUILDING_KIT.md "Build up"). A room on the ground with
 * its walls, windows and a door, and nothing on Level 1: the Walls tool had nothing to build on up there, since walls
 * belong to a tile's cell sides. Build up adds one storey over a piece with what there is already: the same tile
 * (a plain Room over the Room variants), turned the same way, in the same family, paint and corners, one level up,
 * its sides copied from the storey below: walls and windows (with their glass) as they are, doors and other ways
 * through as solid walls (a door 4 m up leads nowhere), and a side whose wall rises two storeys left open (the wall
 * below already stands there). Its own floor is the lower room's ceiling. One `addTiles`, one undo step; the Walls
 * tool edits its sides as on any tile. No stair is built: `wayUpReaches` says whether one reaches it.
 */

/** Sides people walk through: on the storey above they become solid walls. */
const WAY_THROUGH: ReadonlySet<string> = new Set([
  'door',
  'door_arched',
  'door_gothic',
  'door_round',
  'door_room',
  'wide',
  'arch',
  'arch_segmental',
  'arch_round',
  'arch_twin',
  'bars_gate',
  'shutter',
  'shopfront',
  'broken',
  'open',
  'none',
]);

const OPPOSITE: Record<Side, Side> = { N: 'S', E: 'W', S: 'N', W: 'E' };
/** The world side a piece's own side faces once turned (the inverse of geometry.ts localSide). */
const worldSide = (local: Side, rotation: number): Side => SIDES[(SIDES.indexOf(local) + (rotation % 4)) % 4]!;

/** The tile a storey over `def` is built from: the Room variants (pillars, cover, a dais…) take a plain Room. */
export function storeyTileOf(def: TileDefinition): string {
  return def.id.startsWith('core.room') && def.cells.length === 1 && def.configurable ? 'core.room' : def.id;
}

/** Why a piece can't take a storey over it (null: it can), in the words today's refusals use. */
export function buildUpRefusal(doc: MapDocument, t: TilePlacement, catalog: TileCatalog = coreCatalog, library: SetPieceLibrary = builtInSetPieces()): string | null {
  const def = catalog.get(t.tile);
  if (!def) return `unknown tile ${t.tile}`;
  const name = def.displayName;
  if (def.model) return `${name} is a building drawn from a model: it can't take a storey`;
  if (def.category === 'Vertical') return `${name} is a way up (stairs, ramps, towers and lifts): its top storey is the way up, so it can't take a storey`;
  const levels = new Set(def.cells.map((c) => c[2]));
  if (levels.size > 1) return `${name} stands ${levels.size} storeys: its upper storeys are its own (Upper floors in the inspector)`;
  if (def.open || def.edgeDefault === 'open') return `${name} is open ground, not a room: place a Room on ${levelName(t.z + 1)} instead`;
  if (def.bore || !def.floors.includes(0)) return `${name} isn't a room with a floor of its own: place a Room on ${levelName(t.z + 1)} instead`;
  const up = storeyOver(t, def, catalog);
  const check = checkPlacement(doc, [up], [], catalog, library);
  if (!check.ok) return `${levelName(t.z + 1)} over ${name} is taken: ${check.reason}`;
  return null;
}

/** The new storey's placement over `t` (its sides not yet copied). */
function storeyOver(t: TilePlacement, def: TileDefinition, catalog: TileCatalog): TilePlacement {
  const tile = storeyTileOf(def);
  const corners = t.options?.corners;
  const facade = t.options?.facade;
  const options = { ...(corners && catalog.get(tile)?.configurable ? { corners } : {}), ...(facade ? { facade } : {}) };
  return {
    id: newId('tile'),
    tile,
    x: t.x,
    y: t.y,
    z: t.z + 1,
    rotation: t.rotation,
    ...(t.surfaces ? { surfaces: structuredClone(t.surfaces) } : {}),
    ...(t.family ? { family: t.family } : {}),
    ...(Object.keys(options).length ? { options } : {}),
  };
}

/** The style chosen for one side (on the piece itself or on its neighbour, as geometry.ts resolveEdge reads it), and that choice's glass. */
function chosen(cells: Map<string, CellOccupant>, occ: CellOccupant, x: number, y: number, z: number, side: Side): { style: EdgeStyle; glass?: GlassKind } | null {
  const own = edgeKey(occ.local, localSide(side, occ.placement.rotation));
  const mine = occ.placement.edges?.[own];
  if (mine) return { style: mine, ...(occ.placement.glass?.[own] ? { glass: occ.placement.glass[own] } : {}) };
  const [dx, dy] = SIDE_DIRS[side];
  const there = cells.get(cellKey(x + dx, y + dy, z));
  if (!there) return null;
  const theirs = edgeKey(there.local, localSide(OPPOSITE[side], there.placement.rotation));
  const style = there.placement.edges?.[theirs];
  return style ? { style, ...(there.placement.glass?.[theirs] ? { glass: there.placement.glass[theirs] } : {}) } : null;
}

/**
 * The storey's sides from the piece below: every side chosen there (on the piece or its neighbour) is chosen the same
 * on the new storey, ways through as solid walls and two-storey styles left open; sides left on Auto stay Auto (they
 * work out the same from the storey's own neighbours: a wall on the outside, a doorway into a room beside it).
 */
function copySides(doc: MapDocument, below: TilePlacement, up: TilePlacement, catalog: TileCatalog): Pick<TilePlacement, 'edges' | 'glass'> {
  const def = catalog.get(below.tile)!;
  const { cells } = buildOccupancy(doc, catalog);
  const { cellSize, levelHeight } = doc.classicStructure;
  const world = placementCells(below, catalog)!;
  const own = new Set(def.cells.map((c) => `${c[0]},${c[1]}`));
  const edges: Record<string, EdgeStyle> = {};
  const glass: Record<string, GlassKind> = {};
  def.cells.forEach((local, i) => {
    const [x, y, z] = world[i]!;
    const occ = cells.get(cellKey(x, y, z));
    if (!occ || occ.placement.id !== below.id) return;
    for (const ls of SIDES) {
      const [ldx, ldy] = SIDE_DIRS[ls];
      if (own.has(`${local[0] + ldx},${local[1] + ldy}`)) continue;
      const side = worldSide(ls, below.rotation);
      const pick = chosen(cells, occ, x, y, z, side);
      if (!pick) continue;
      const built = resolveEdge(cells, x, y, z, side);
      const key = edgeKey(local, ls);
      if (WAY_THROUGH.has(built) || WAY_THROUGH.has(pick.style)) edges[key] = 'wall';
      else if (edgeStoreys(built, cellSize / 2, levelHeight) > 1) edges[key] = 'open';
      else {
        edges[key] = pick.style;
        if (pick.glass && GLASS_EDGES.has(built)) glass[key] = pick.glass;
      }
    }
  });
  void up;
  return { ...(Object.keys(edges).length ? { edges } : {}), ...(Object.keys(glass).length ? { glass } : {}) };
}

/** One storey over `t`, ready to add (or why not). */
export function buildUpPlacement(doc: MapDocument, t: TilePlacement, catalog: TileCatalog = coreCatalog, library: SetPieceLibrary = builtInSetPieces()): TilePlacement | { error: string } {
  const why = buildUpRefusal(doc, t, catalog, library);
  if (why) return { error: why };
  const up = storeyOver(t, catalog.get(t.tile)!, catalog);
  return { ...up, ...copySides(doc, t, up, catalog) };
}

/**
 * The piece Build up would build over from a cell on `level` (MapMaker's Walls tool and the Place tool with a Room,
 * on a level with nothing at the pointer): a tile whose top storey is right below, which can take one. Null when the
 * cell is built, nothing is under it, or the piece under it can't take a storey.
 */
export function buildUpTargetAt(doc: MapDocument, x: number, y: number, level: number, catalog: TileCatalog = coreCatalog, library: SetPieceLibrary = builtInSetPieces()): TilePlacement | null {
  const { cells } = buildOccupancy(doc, catalog);
  if (cells.has(cellKey(x, y, level))) return null;
  const below = cells.get(cellKey(x, y, level - 1));
  if (!below || below.placement.z !== level - 1) return null;
  return buildUpRefusal(doc, below.placement, catalog, library) ? null : below.placement;
}

export interface BuildUpResult {
  command: EditCommand;
  /** The storeys added. */
  placements: TilePlacement[];
  /** Pieces of the selection that couldn't take one, and why. */
  refused: { id: string; name: string; reason: string }[];
  /** Whether a way up reaches every new storey (false: the toast asks for a stair or ladder). */
  wayUp: boolean;
}

/** Build up over each of `tileIds` (the selection's tiles): one batch, one undo step. Refuses only when none can. */
export function buildUpCommand(doc: MapDocument, tileIds: readonly string[], catalog: TileCatalog = coreCatalog, library: SetPieceLibrary = builtInSetPieces()): BuildUpResult | { error: string } {
  if (!tileIds.length) return { error: 'select a room or other tile to build over' };
  const placements: TilePlacement[] = [];
  const refused: BuildUpResult['refused'] = [];
  let work = doc;
  for (const id of tileIds) {
    const t = doc.classicStructure.tiles.find((x) => x.id === id);
    if (!t) continue;
    const name = catalog.get(t.tile)?.displayName ?? t.tile;
    // Against what this batch has already added (two pieces of the selection can't both build the same cell).
    const up = buildUpPlacement(work, t, catalog, library);
    if ('error' in up) {
      refused.push({ id, name, reason: up.error });
      continue;
    }
    placements.push(up);
    work = { ...work, classicStructure: { ...work.classicStructure, tiles: [...work.classicStructure.tiles, up] } };
  }
  if (!placements.length) return { error: refused.length ? refused[0]!.reason : 'nothing to build over' };
  return { command: { kind: 'addTiles', tiles: placements }, placements, refused, wayUp: placements.every((p) => wayUpReaches(work, p, catalog, library)) };
}

/** Entities that carry players up a storey (the Build palette's Ways up objects). */
const WAY_UP_KINDS = new Set(['ladder', 'pad', 'mover', 'zipline']);

/**
 * Whether a way up reaches a storey: walking on its level from it through the ways through (doorways, arches, open
 * sides) to a stair, ramp, tower or lift (the Vertical pieces, whose top storey is on that level), or a ladder, jump
 * pad, lift or zipline in or beside the rooms reached. A hint for the Build up toast, not the navmesh's verdict
 * (View ▾ → Walkable has that).
 */
export function wayUpReaches(doc: MapDocument, storey: TilePlacement, catalog: TileCatalog = coreCatalog, library: SetPieceLibrary = builtInSetPieces()): boolean {
  const map = doc.setPieces?.length ? expandSetPieces(doc, library, catalog).map : doc;
  const { cells } = buildOccupancy(map, catalog);
  const level = storey.z;
  const start = placementCells(storey, catalog) ?? [];
  const seen = new Set<string>();
  const todo = start.filter((c) => c[2] === level).map((c) => cellKey(...c));
  for (const k of todo) seen.add(k);
  while (todo.length) {
    const k = todo.pop()!;
    const occ = cells.get(k);
    if (!occ) continue;
    if (occ.def.category === 'Vertical') return true;
    const [x, y, z] = k.split(',').map(Number) as [number, number, number];
    for (const side of SIDES) {
      const [dx, dy] = SIDE_DIRS[side];
      const n = cellKey(x + dx, y + dy, z);
      if (seen.has(n) || !cells.has(n)) continue;
      if (!WAY_THROUGH.has(resolveEdge(cells, x, y, z, side))) continue;
      seen.add(n);
      todo.push(n);
    }
  }
  const { cellSize, levelHeight } = doc.classicStructure;
  const floor = level * levelHeight;
  const near = (px: number, pz: number) =>
    [...seen].some((k) => {
      const [x, y] = k.split(',').map(Number) as [number, number];
      return Math.abs(px - x * cellSize) <= cellSize / 2 + 1.5 && Math.abs(pz - y * cellSize) <= cellSize / 2 + 1.5;
    });
  for (const e of doc.entities) {
    if (!WAY_UP_KINDS.has(e.kind)) continue;
    if (e.kind === 'ladder' && e.position[1] + e.height < floor - 0.5) continue;
    if (near(e.position[0], e.position[2])) return true;
    if (e.kind === 'zipline' && near(e.end[0], e.end[2])) return true;
  }
  return false;
}
