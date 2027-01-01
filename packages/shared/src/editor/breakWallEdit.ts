import { coreCatalog, SIDE_DIRS, SIDES, type Side, type TileCatalog } from '../map/catalog.ts';
import { breakableSide, breakWallEdges, buildOccupancy, cellKey, edgeKey, localSide, MAX_BREAK_WALLS, wallSlab, type CellOccupant, type WorldBox } from '../map/geometry.ts';
import type { BreakWalls, MapDocument, SetPiecePlacement, TilePlacement } from '../map/schema.ts';
import { pieceSideOf, piecesFor, type SetPieceExpansion, type SetPieceLibrary } from '../map/setPieces.ts';
import { builtInSetPieces } from '../map/setPieceLibrary.ts';
import { FACADE_LABELS } from '../map/tileOptions.ts';
import type { Vec3 } from '../math.ts';
import { raycastBoxes } from './raycast.ts';
import type { EditCommand } from './commands.ts';
import type { EdgeTarget } from './operations.ts';

/**
 * MapMaker's breakable walls (format v54; shared sim/breakWalls.ts): the inspector marks every wall of the selected
 * tiles and set pieces breakable (or one side of a tile), sets how much a wall takes, and whether shots break it too; a
 * click with Choose walls marks the one wall it is on, of a tile or of a set piece's copy (toggleBreakWallCommand).
 * One undo step each.
 */

/** What the selected tiles and set pieces say: how many are marked, of how many, how many chosen walls (none: every wall of what is marked), and the first marked one's settings. */
export function breakWallState(doc: MapDocument, tileIds: readonly string[], pieceIds: readonly string[] = []): { on: number; of: number; chosen: number; health?: number; shots: boolean } {
  const t = new Set(tileIds);
  const p = new Set(pieceIds);
  const marks: (BreakWalls | undefined)[] = [...doc.classicStructure.tiles.filter((x) => t.has(x.id)).map((x) => x.breakWalls), ...(doc.setPieces ?? []).filter((x) => p.has(x.id)).map((x) => x.breakWalls)];
  const first = marks.find((m) => m);
  return { on: marks.filter((m) => m).length, of: marks.length, chosen: marks.reduce((n, m) => n + (m?.sides?.length ?? 0), 0), ...(first?.health !== undefined ? { health: first.health } : {}), shots: !!first?.shots };
}

/**
 * Every wall of these tiles and set pieces breakable (`value`: their health and shots, or their own `sides` alone), or
 * none (`null`). Or, with `only`, change just the health or shots of those already marked.
 */
export function setBreakWallsCommand(doc: MapDocument, tileIds: readonly string[], pieceIds: readonly string[], value: BreakWalls | null, only = false): EditCommand | { error: string } {
  const t = new Set(tileIds);
  const p = new Set(pieceIds);
  const next = <T extends { breakWalls?: BreakWalls | undefined }>(x: T): T | null => {
    const had = x.breakWalls;
    if (only && !had) return null;
    if (!value) {
      if (!had) return null;
      const { breakWalls: _, ...rest } = x;
      return rest as T;
    }
    const bw: BreakWalls = { ...(only ? had?.sides && { sides: had.sides } : value.sides && { sides: value.sides }), ...(value.health !== undefined ? { health: value.health } : {}), ...(value.shots ? { shots: true } : {}) };
    if (JSON.stringify(bw) === JSON.stringify(had)) return null;
    return { ...x, breakWalls: bw };
  };
  const before: TilePlacement[] = [];
  const after: TilePlacement[] = [];
  for (const x of doc.classicStructure.tiles) {
    if (!t.has(x.id)) continue;
    const n = next(x);
    if (n) before.push(x), after.push(n);
  }
  const pb: SetPiecePlacement[] = [];
  const pa: SetPiecePlacement[] = [];
  for (const x of doc.setPieces ?? []) {
    if (!p.has(x.id)) continue;
    const n = next(x);
    if (n) pb.push(x), pa.push(n);
  }
  if (!before.length && !pb.length) return { error: value ? 'Nothing to change' : 'No breakable walls selected' };
  const commands: EditCommand[] = [];
  if (before.length) commands.push({ kind: 'updateTiles', before, after });
  if (pb.length) commands.push({ kind: 'updateSetPieces', before: pb, after: pa });
  return commands.length === 1 ? commands[0]! : { kind: 'batch', commands };
}

/** A tile's own sides (tile-local edge keys) of each of its cells. */
export function tileSideKeys(t: Pick<TilePlacement, 'tile'>, catalog: TileCatalog = coreCatalog): string[] {
  const def = catalog.get(t.tile);
  return def ? def.cells.flatMap((c) => SIDES.map((s) => edgeKey(c, s))) : [];
}

/** Whether one side of a tile (its tile-local edge key) is marked breakable. */
export const sideBreaks = (t: Pick<TilePlacement, 'breakWalls'>, key: string): boolean => !!t.breakWalls && (!t.breakWalls.sides || t.breakWalls.sides.includes(key));

/** One side of a tile breakable or not (the rest as they were; every side on again needs no list). */
export function setBreakSideCommand(doc: MapDocument, tileId: string, key: string, on: boolean, catalog: TileCatalog = coreCatalog): EditCommand | { error: string } {
  const t = doc.classicStructure.tiles.find((x) => x.id === tileId);
  if (!t) return { error: 'No such tile' };
  if (sideBreaks(t, key) === on) return { error: 'Nothing to change' };
  const all = tileSideKeys(t, catalog);
  const now = new Set(t.breakWalls ? (t.breakWalls.sides ?? all) : []);
  if (on) now.add(key);
  else now.delete(key);
  const { breakWalls: had, ...rest } = t;
  const settings = { ...(had?.health !== undefined ? { health: had.health } : {}), ...(had?.shots ? { shots: true } : {}) };
  const sides = all.filter((k) => now.has(k));
  const next: TilePlacement = !sides.length ? rest : { ...rest, breakWalls: { ...(sides.length === all.length ? {} : { sides }), ...settings } };
  return { kind: 'updateTiles', before: [t], after: [next] };
}

// ---------------------------------------------------------------- one wall, by a click

/** The wall a click means: whether it is marked, or why it can't be. */
export type BreakWallPick = { on: boolean } | { why: string };

const OTHER: Record<Side, Side> = { N: 'S', E: 'W', S: 'N', W: 'E' };

/** The two sides a wall's line has: the one named, and the facing one of the cell beyond. */
const bothSides = ({ cell: [x, y, z], side }: EdgeTarget): EdgeTarget[] => [
  { cell: [x, y, z], side },
  { cell: [x + SIDE_DIRS[side][0], y + SIDE_DIRS[side][1], z], side: OTHER[side] },
];

/** The map as played with its cells, for asking about its walls. */
export interface BreakWallView {
  ex: SetPieceExpansion;
  cells: Map<string, CellOccupant>;
  library: SetPieceLibrary;
}
export const breakWallView = (ex: SetPieceExpansion, library: SetPieceLibrary = builtInSetPieces(), catalog: TileCatalog = coreCatalog): BreakWallView => ({ ex, cells: buildOccupancy(ex.map, catalog).cells, library });

const marksSide = (occ: CellOccupant | undefined, side: Side): boolean => !!occ && sideBreaks(occ.placement, edgeKey(occ.local, localSide(side, occ.placement.rotation)));

/** What stands where a click points, on the map as played (`target`: edgeTargetAt there). */
export function breakWallAt(view: BreakWallView, target: EdgeTarget): BreakWallPick {
  const wall = breakableSide(view.ex.map, view.cells, ...target.cell, target.side);
  if (wall.is === 'none') return { why: 'there is no wall on this side' };
  if (wall.is === 'lattice') return { why: "bars and fences can't break" };
  if (wall.is === 'front') return { why: `walls with the facade "${FACADE_LABELS[wall.facade]}" can't break yet` };
  return { on: bothSides(target).some((t) => marksSide(view.cells.get(cellKey(...t.cell)), t.side)) };
}

/** Every wall of the map as played up to a level, as a box to point at (geometry.ts wallSlab). */
export function breakWallSlabs(view: BreakWallView, upTo = Infinity): { box: WorldBox; target: EdgeTarget }[] {
  const out: { box: WorldBox; target: EdgeTarget }[] = [];
  const seen = new Set<string>();
  for (const key of view.cells.keys()) {
    const cell = key.split(',').map(Number) as EdgeTarget['cell'];
    if (cell[2] > upTo) continue;
    for (const side of SIDES) {
      const target: EdgeTarget = { cell, side };
      const line = lineOf(target);
      if (seen.has(line)) continue;
      seen.add(line);
      const box = wallSlab(view.ex.map, view.cells, ...cell, side);
      if (box) out.push({ box, target });
    }
  }
  return out;
}

/** The wall a ray meets first and the side of it that faces the ray, where something is built there; null: none, or something solid stands before it (`before`: metres to that). */
export function breakWallOnRay(view: BreakWallView, slabs: readonly { box: WorldBox; target: EdgeTarget }[], origin: Vec3, dir: Vec3, before = Infinity): { target: EdgeTarget; box: WorldBox; normal: [number, number, number] } | null {
  const hit = raycastBoxes(origin, dir, slabs.map((s) => s.box));
  // (What dresses the wall stands up to 0.6 m before it, a buttress; the glass in a window behind its face.)
  if (!hit || before < hit.distance - 0.75) return null;
  const slab = slabs.find((s) => s.box === hit.box)!;
  const [a, b] = bothSides(slab.target) as [EdgeTarget, EdgeTarget];
  const { cellSize } = view.ex.map.classicStructure;
  const toward = (t: EdgeTarget) => Math.abs(origin.x - t.cell[0] * cellSize) * Math.abs(SIDE_DIRS[t.side][0]) + Math.abs(origin.z - t.cell[1] * cellSize) * Math.abs(SIDE_DIRS[t.side][1]);
  const [near, far] = toward(a) <= toward(b) ? [a, b] : [b, a];
  const [dx, dy] = SIDE_DIRS[near.side];
  return { target: view.cells.has(cellKey(...near.cell)) ? near : far, box: slab.box, normal: [-dx + 0, 0, -dy + 0] };
}

/** How many walls of the map as played are marked and can break, and the most that do (those past it stay solid). */
export function breakWallCount(view: BreakWallView): { marked: number; most: number } {
  const { sections, over } = breakWallEdges(view.ex.map, view.cells);
  // (Each wall past the most is counted from every marked piece that has it.)
  return { marked: sections.length + over, most: MAX_BREAK_WALLS };
}

/** A tile of the map's own, or a copy of a set piece, that a side belongs to, and what it calls its sides. */
interface Owner {
  thing: TilePlacement | SetPiecePlacement;
  kind: 'tile' | 'piece';
  has: (occ: CellOccupant) => boolean;
  name: (occ: CellOccupant, t: EdgeTarget) => string;
}

function ownerOf(doc: MapDocument, view: BreakWallView, t: EdgeTarget): Owner | null {
  const occ = view.cells.get(cellKey(...t.cell));
  if (!occ) return null;
  const copy = view.ex.partOf.get(occ.placement.id);
  if (copy === undefined) {
    const thing = doc.classicStructure.tiles.find((x) => x.id === occ.placement.id);
    return thing ? { thing, kind: 'tile', has: (o) => o.placement.id === thing.id, name: (o, at) => edgeKey(o.local, localSide(at.side, o.placement.rotation)) } : null;
  }
  const thing = doc.setPieces?.find((x) => x.id === copy);
  const def = thing && piecesFor(doc, view.library).get(thing.piece);
  return thing && def ? { thing, kind: 'piece', has: (o) => view.ex.partOf.get(o.placement.id) === copy, name: (_, at) => pieceSideOf(thing, def, at.cell, at.side) } : null;
}

/** A wall by its line, the same from both of its sides. */
const lineOf = (t: EdgeTarget): string => bothSides(t).map((x) => `${x.cell.join()}:${x.side}`).sort()[0]!;

/**
 * An owner's breakable walls with the wall on `line` marked or not. A mark on the whole of it becomes a list of its other
 * walls when one is taken off, the list no list again when every wall is on it, and no mark with none left. Its health
 * and shots stay.
 */
function withLine(view: BreakWallView, { thing, has, name }: Owner, line: string, on: boolean): BreakWalls | undefined {
  // Its walls by line, each under the first of its names, and every name's line.
  const walls = new Map<string, string>();
  const lines = new Map<string, string>();
  for (const [key, occ] of view.cells) {
    if (!has(occ)) continue;
    const cell = key.split(',').map(Number) as EdgeTarget['cell'];
    for (const side of SIDES) {
      const t: EdgeTarget = { cell, side };
      const { is } = breakableSide(view.ex.map, view.cells, ...cell, side);
      if (is !== 'wall' && is !== 'front') continue;
      if (!walls.has(lineOf(t))) walls.set(lineOf(t), name(occ, t));
      lines.set(name(occ, t), lineOf(t));
    }
  }
  const { sides, ...settings } = thing.breakWalls ?? {};
  const marked = new Set(thing.breakWalls ? (sides ? sides.map((k) => lines.get(k) ?? k) : walls.keys()) : []);
  if (on) marked.add(line);
  else marked.delete(line);
  if (!marked.size) return undefined;
  if ([...walls.keys()].every((k) => marked.has(k))) return settings;
  // (A name with no wall now, one an option has taken out, stays as it is.)
  return { sides: [...marked].map((k) => walls.get(k) ?? k), ...settings };
}

/**
 * Mark the one wall a click is on, or take its mark off: on the tile or the copy of a set piece that has it (the side
 * pointed at first; a mark comes off both things that share the wall). Other copies of a set piece are left alone.
 */
export function toggleBreakWallCommand(doc: MapDocument, view: BreakWallView, target: EdgeTarget): { command: EditCommand; on: boolean } | { error: string } {
  const at = breakWallAt(view, target);
  if ('why' in at) return { error: at.why };
  const owners = bothSides(target)
    .map((t) => ownerOf(doc, view, t))
    .filter((o, i, all): o is Owner => !!o && all.findIndex((x) => x?.thing === o.thing) === i);
  const commands: EditCommand[] = [];
  for (const o of at.on ? owners.filter((x) => x.thing.breakWalls) : owners.slice(0, 1)) {
    const { breakWalls: had, ...rest } = o.thing;
    const next = withLine(view, o, lineOf(target), !at.on);
    if (JSON.stringify(next) === JSON.stringify(had)) continue;
    const after = next ? { ...rest, breakWalls: next } : rest;
    if (o.kind === 'tile') commands.push({ kind: 'updateTiles', before: [o.thing as TilePlacement], after: [after as TilePlacement] });
    else commands.push({ kind: 'updateSetPieces', before: [o.thing as SetPiecePlacement], after: [after as SetPiecePlacement] });
  }
  if (!commands.length) return { error: 'that wall belongs to nothing that can be marked' };
  return { command: commands.length === 1 ? commands[0]! : { kind: 'batch', commands }, on: !at.on };
}
