/**
 * Duplicate, and Repeat (docs/MAPMAKER_BLOCKS.md 1.2 and 1.4, landing 5; the owner's answer 2a): what stands once is made
 * again, once, as ordinary openings and copies, each free to change after. Commands, one undo step each; nothing is kept in
 * the map that says so, and the map format is as it was.
 *
 * A wall's opening goes into every bay of its wall or every second one, onto the opposite side, or onto the storeys above.
 * It takes plain wall only: a door, another window or a bay left open stays what it is. What is selected (a linked copy, a
 * kit piece, a group, tiles, props) is copied so many times one way, each touching the one before it.
 */
import { getProp } from '../content/props.ts';
import { ELECTRIC_FENCE } from '../map/border.ts';
import { SIDE_DIRS, coreCatalog, type Side, type TileCatalog } from '../map/catalog.ts';
import { blockBox, envHalfSize, worldBoxBounds } from '../map/geometry.ts';
import type { BuildingData, BuildingEdge, BuildingEdgeStyle, BuildingStorey, MapDocument, MapEntity, MapGroup, SetPieceDefinition, SetPiecePlacement } from '../map/schema.ts';
import { builtInSetPieces } from '../map/setPieceLibrary.ts';
import { piecesFor, SET_PIECE_PLAYED_MAX, setPieceDoorId, setPieceFootprint, type SetPieceLibrary } from '../map/setPieces.ts';
import { BAY, bayKey, canonicalEdgeKey, edgeAt, edgeChoice, edgeDoorOf, gridEdgeBays, gridEdgeKey, gridEdgeOf, insideOf, isOutline, nextAlong, openingRefusal, passable, prevAlong, sortRecord, type GridEdge } from './building.ts';
import { anchorBays, atAnchor, bayOnMap, cloneBuilding, edgeDrawn, mirroredAt, mirroredWords, storeyFor, wallAt, writeBuilding, type BuildingWall, type MapEdge, type PlacedBuilding, type Result } from './buildTool.ts';
import { applyCommand, type EditCommand } from './commands.ts';
import { freshCopies, type MapItems } from './copyItems.ts';
import { addGroupsCommand, copiedGroups, MAX_MAP_GROUPS } from './groups.ts';
import { drawnBox, putCopiesDown, seatedThere } from './moveThings.ts';
import { checkLayout, placementCells, type Selection } from './operations.ts';
import { doorButton, openerLogicCommand } from './wallCard.ts';

/** Where an opening goes again. */
export const OPENING_REPEATS = ['every', 'second', 'opposite', 'above'] as const;
export type OpeningRepeat = (typeof OPENING_REPEATS)[number];
export const OPENING_REPEAT_LABELS: Record<OpeningRepeat, string> = { every: 'Every bay', second: 'Every second bay', opposite: 'Opposite side', above: 'Storeys above' };

/** What a repeat does: the openings it puts in, and the places that keep what stands there. */
export interface RepeatCount {
  made: number;
  kept: number;
}

/** A place an opening goes to: its edge (a corner one's first) on a storey, and the opening it is like. */
interface Slot {
  z: number;
  edge: GridEdge;
  like: GridEdge;
}

/** The opening picked, and its wall in the building's own frame. */
interface Picked {
  b: PlacedBuilding;
  wall: BuildingWall;
  storey: BuildingStorey;
  edge: GridEdge;
  style: BuildingEdgeStyle;
  /** The bays it takes along the wall: one, or two on a bay corner. */
  wide: 1 | 2;
}

function pickedOpening(doc: MapDocument, e: MapEdge, level: number, library: SetPieceLibrary): Picked | { error: string } {
  const wall = wallAt(doc, e, level, library);
  if (!wall) {
    const m = mirroredAt(doc, [e.bay], level, library);
    return { error: m ? mirroredWords(doc, m.b.def.displayName) : 'No building’s wall here' };
  }
  if (wall.style === 'wall' || wall.style === 'none' || wall.style === 'open') return { error: 'there is no opening here to repeat' };
  const hit = edgeDrawn(doc, wall.edge, level, library)!;
  const edge = gridEdgeOf(hit.bay[0], hit.bay[1], hit.side);
  // (v80) One the picked copy has of its own isn't the structure's, which every copy would take the others from.
  const theirs = edgeAt(hit.st, new Set(hit.st.bays), edge);
  if (theirs.style !== wall.style || theirs.corner !== wall.corner) return { error: 'only this copy has this opening: put it in all copies first, or repeat it on this copy alone' };
  return { b: hit.b, wall, storey: hit.st, edge, style: wall.style, wide: wall.corner ? 2 : 1 };
}

/** The straight wall an edge is in: the outline as far as it goes on with the building on the same side, an inner wall as far as one stands. */
function wallRun(st: BuildingStorey, bays: ReadonlySet<string>, at: GridEdge): GridEdge[] {
  const side = insideOf(bays, at);
  const on = (e: GridEdge): boolean => !!canonicalEdgeKey(bays, e) && insideOf(bays, e) === side && (side !== 0 || edgeAt(st, bays, e).style !== 'none');
  const run = [at];
  for (let e = prevAlong(at); on(e); e = prevAlong(e)) run.unshift(e);
  for (let e = nextAlong(at); on(e); e = nextAlong(e)) run.push(e);
  return run;
}

/** The edges an opening on `edge` takes. */
const taken = (edge: GridEdge, wide: 1 | 2): GridEdge[] => (wide === 2 ? [edge, nextAlong(edge)] : [edge]);

/** Straight through the building from an outline edge: the edge where one comes out, on the other side. */
function acrossFrom(bays: ReadonlySet<string>, e: GridEdge): GridEdge | null {
  const side = insideOf(bays, e);
  if (!side) return null;
  const [a, b] = gridEdgeBays(e);
  const [x0, y0] = side === 1 ? a : b;
  const [dx, dy] = e.o === 'h' ? [0, -side] : [-side, 0];
  let [x, y] = [x0, y0];
  while (bays.has(bayKey(x + dx, y + dy))) [x, y] = [x + dx, y + dy];
  return gridEdgeOf(x, y, dy ? (dy > 0 ? 'N' : 'S') : dx > 0 ? 'E' : 'W');
}

/** Every place a repeat would look at, the openings that stand there already left out. */
function slotsOf(p: Picked, how: OpeningRepeat): Slot[] {
  const bays = new Set(p.storey.bays);
  const run = wallRun(p.storey, bays, p.edge);
  const at = new Map(run.map((e, i) => [gridEdgeKey(e), i]));
  const i0 = at.get(gridEdgeKey(p.edge))!;
  if (how === 'every' || how === 'second') {
    const step = p.wide * (how === 'every' ? 1 : 2);
    const out: Slot[] = [];
    for (let i = i0 % step; i + p.wide <= run.length; i += step) if (i !== i0) out.push({ z: p.storey.z, edge: run[i]!, like: p.edge });
    return out;
  }
  // The openings like it along its wall go together (the chapel's five windows a side: one, along, opposite).
  const row = run.filter((e) => {
    const here = edgeAt(p.storey, bays, e);
    return here.style === p.style && here.corner === (p.wide === 2);
  });
  if (how === 'opposite')
    return row.flatMap((like) => {
      const far = taken(like, p.wide).map((e) => acrossFrom(bays, e));
      const [f, g] = far;
      // (Two bays wide: both come out on one line, or there is no place for it.)
      if (!f || (p.wide === 2 && (!g || gridEdgeKey(nextAlong(f)) !== gridEdgeKey(g)))) return [];
      return [{ z: p.storey.z, edge: f, like }];
    });
  const inside = insideOf(bays, p.edge);
  return p.b.def.building.storeys
    .filter((s) => s.z > p.storey.z)
    .sort((a, b) => a.z - b.z)
    .flatMap((s) => {
      const set = new Set(s.bays);
      const walled = (e: GridEdge): boolean => !!canonicalEdgeKey(set, e) && insideOf(set, e) === inside && (inside !== 0 || edgeAt(s, set, e).style !== 'none');
      return row.filter((e) => taken(e, p.wide).every(walled)).map((like) => ({ z: s.z, edge: like, like }));
    });
}

/** What stands at a slot: plain wall it can go into, one like it already, or something that stays. */
function slotNow(b: BuildingData, p: Picked, s: Slot): 'free' | 'there' | 'kept' {
  const st = b.storeys.find((q) => q.z === s.z)!;
  const set = new Set(st.bays);
  const here = edgeAt(st, set, s.edge);
  if (here.style === p.style && here.corner === (p.wide === 2)) return 'there';
  for (const e of taken(s.edge, p.wide)) {
    const q = edgeAt(st, set, e);
    if (q.style !== 'wall') return 'kept';
    // (The far half of an opening on a bay corner reads as wall.)
    const before = edgeAt(st, set, prevAlong(e));
    if (before.corner && before.style !== 'wall' && before.style !== 'none') return 'kept';
  }
  return openingRefusal(st, s.edge, p.style, p.wide === 2) ? 'kept' : 'free';
}

/** Whether what is picked leads out of the building, so that on a storey above one would step into the air. */
const leadsOut = (p: Picked): boolean => isOutline(new Set(p.storey.bays), p.edge) && passable(p.style);

/** Which repeats have something to do for this wall's opening (none: left out), and how much: for its card. */
export function openingRepeats(doc: MapDocument, e: MapEdge, level: number, library: SetPieceLibrary = builtInSetPieces()): Partial<Record<OpeningRepeat, RepeatCount>> {
  const p = pickedOpening(doc, e, level, library);
  if ('error' in p) return {};
  const out: Partial<Record<OpeningRepeat, RepeatCount>> = {};
  for (const how of OPENING_REPEATS) {
    if (how === 'above' && leadsOut(p)) continue;
    const now = slotsOf(p, how).map((s) => slotNow(p.b.def.building, p, s));
    const made = now.filter((q) => q === 'free').length;
    if (made) out[how] = { made, kept: now.filter((q) => q === 'kept').length };
  }
  return out;
}

const NONE_FREE: Record<OpeningRepeat, string> = {
  every: 'no bay of this wall is free for it',
  second: 'no second bay of this wall is free for it',
  opposite: 'the opposite side has no plain wall for it',
  above: 'no storey above has plain wall for it',
};

/**
 * The opening on a wall, made again where `how` says: ordinary openings, one undo step, for every linked copy as any change
 * to a structure. A door takes the first one's kind, lock and way of opening along, with a name of its own, and the button
 * that opens the first one opens it too.
 */
export function repeatOpeningCommand(doc: MapDocument, e: MapEdge, level: number, how: OpeningRepeat, library: SetPieceLibrary = builtInSetPieces()): Result<{ command: EditCommand; placement: string } & RepeatCount> {
  const p = pickedOpening(doc, e, level, library);
  if ('error' in p) return p;
  if (how === 'above' && leadsOut(p)) return { error: 'a way out on a storey above would lead into the air: repeat a window, or a door inside' };
  const slots = slotsOf(p, how);
  const free = slots.filter((s) => slotNow(p.b.def.building, p, s) === 'free');
  let kept = slots.filter((s) => slotNow(p.b.def.building, p, s) === 'kept').length;
  if (!free.length) return { error: NONE_FREE[how] };
  // All at once; if the building refuses that (a wall across would cut one's glass), one after the other, without those.
  let building = cloneBuilding(p.b.def.building);
  let doors = free.map((s) => putAgain(building, p, s));
  let written = writeBuilding(doc, p.b, building, library);
  let made = free.length;
  if ('error' in written) {
    const why = written.error;
    building = cloneBuilding(p.b.def.building);
    doors = [];
    made = 0;
    for (const s of free) {
      const next = cloneBuilding(building);
      const door = putAgain(next, p, s);
      const r = writeBuilding(doc, p.b, next, library);
      if ('error' in r) {
        kept++;
        continue;
      }
      [building, written] = [next, r];
      doors.push(door);
      made++;
    }
    if (!made || 'error' in written) return { error: why };
  }
  const command = withOpeners(doc, p, written, doors);
  return { command, placement: written.placement, made, kept };
}

/** One opening put in as the Build tool's Opening puts it (buildTool.ts openingCommand); the door it hangs there, if it is one with settings: from which, and its number. */
function putAgain(b: BuildingData, p: Picked, s: Slot): { from: number; ref: number } | null {
  const st = storeyFor(b, s.z);
  const set = new Set(st.bays);
  const edges: Record<string, BuildingEdge> = { ...(st.edges ?? {}) };
  const like = edgeAt(p.storey, new Set(p.storey.bays), s.like).door;
  const door = like?.ref ? { from: like.ref, ref: Math.max(0, ...b.storeys.flatMap((q) => Object.values(q.edges ?? {}).map((v) => edgeDoorOf(v)?.ref ?? 0))) + 1 } : null;
  edges[canonicalEdgeKey(set, s.edge)!] = edgeChoice(p.style, p.wide === 2, door ? { ...like, ref: door.ref } : like);
  if (p.wide === 2) {
    const next = nextAlong(s.edge);
    const key = canonicalEdgeKey(set, next)!;
    if (!isOutline(set, next)) edges[key] = 'wall';
    else if (edges[key] !== 'wall') delete edges[key];
  }
  st.edges = sortRecord(edges);
  return door;
}

/** The buttons that open the doors repeated open the new ones too, on the copy picked (the card's "Opened by: a button"). */
function withOpeners(doc: MapDocument, p: Picked, written: { command: EditCommand; placement: string }, doors: readonly ({ from: number; ref: number } | null)[]): EditCommand {
  let after = applyCommand(doc, written.command);
  const logic: EditCommand[] = [];
  for (const d of doors) {
    const button = d && doorButton(doc.logic, setPieceDoorId(p.b.placement.id, d.from));
    const rule = d && button ? openerLogicCommand(after, setPieceDoorId(written.placement, d.ref), button) : null;
    if (!rule) continue;
    logic.push(rule);
    after = applyCommand(after, rule);
  }
  return logic.length ? { kind: 'batch', commands: [written.command, ...logic] } : written.command;
}

// ---------------------------------------------------------------- things, so many times one way

/** The most copies one repeat makes. */
export const MOST_REPEATS = 24;

/** The things made: all of them picked with the first ones, so the row can be repeated the other way (a grid in two steps). */
export interface RepeatedThings {
  command: EditCommand;
  selection: Selection;
  made: number;
  /** Why it stopped before the number asked for, if it did. */
  stopped?: string;
}

type Defs = ReadonlyMap<string, SetPieceDefinition>;

/** Items moved by whole bays (buildings, on their own) or metres; the pieces on the ground they come to stand on. */
function movedItems(doc: MapDocument, items: MapItems, library: SetPieceLibrary, [dx, dz]: readonly [number, number]): MapItems {
  const { cellSize } = doc.classicStructure;
  const cells = (v: number): number => Math.round(v / cellSize);
  return {
    tiles: items.tiles.map((t) => ({ ...t, x: t.x + cells(dx), y: t.y + cells(dz) })),
    entities: items.entities.map((e): MapEntity => ({ ...e, position: [e.position[0] + dx, e.position[1], e.position[2] + dz] })),
    setPieces: seatedThere(
      doc,
      items.setPieces.map((p) => {
        const [bx, by] = anchorBays(p);
        return atAnchor(p, bx + Math.round(dx / BAY), by + Math.round(dz / BAY));
      }),
      library,
    ),
  };
}

/** The grid cells pieces claim, as "x,y,z". */
const claimed = (items: Pick<MapItems, 'setPieces'>, defs: Defs): Set<string> => new Set(items.setPieces.flatMap((p) => (defs.has(p.piece) ? setPieceFootprint(p, defs.get(p.piece)!) : []).map((c) => c.join())));

/**
 * From where to where a thing on the map reaches along x (k 0) or z (k 1), metres: a prop as wide as it is drawn, solid or
 * not; a block, a zone, water and an electric fence by their own size. Anything else is the point it stands at.
 */
function reachOf(e: MapEntity, k: 0 | 1): [number, number] {
  if (e.kind === 'block') {
    const b = worldBoxBounds(blockBox(e));
    return [b.min[k * 2]!, b.max[k * 2]!];
  }
  const at = e.position[k * 2]!;
  const drawn = (p: Extract<MapEntity, { kind: 'prop' }>): readonly number[] => envHalfSize(p)?.map((v) => v * 2) ?? getProp(p.model)?.size.map((v) => v * p.scale) ?? [0, 0, 0];
  const [w, , d] = e.kind === 'prop' ? drawn(e) : e.kind === 'zone' || e.kind === 'water' ? e.size : e.kind === 'trap' && e.trap === 'shock' ? [e.length ?? ELECTRIC_FENCE.defaultLength, 0, 0] : [0, 0, 0];
  const yaw = 'yaw' in e ? e.yaw : 0;
  const [c, s] = [Math.abs(Math.cos(yaw)), Math.abs(Math.sin(yaw))];
  const half = (k ? w! * s + d! * c : w! * c + d! * s) / 2;
  return [at - half, at + half];
}

/** How far a sign, a lamp or a plant may stand out from a building's wall without its copies going a bay further apart (both ends together), metres. */
const OVERHANG = BAY / 2;

/**
 * How far one copy is from the next, metres: as wide as the things are that way. With tiles or kit pieces by the cell, with
 * buildings by the bay (no two of them stand in one 8 m cell, so one an odd number of bays wide goes on a bay further),
 * things on their own by their own size; with no size at all (spawns, lights), a bay.
 */
function stepOf(doc: MapDocument, items: MapItems, library: SetPieceLibrary, side: Side, catalog: TileCatalog): number {
  const defs = piecesFor(doc, library);
  const k = SIDE_DIRS[side][0] ? 0 : 1;
  const span = (v: readonly (readonly number[])[]): number => Math.max(...v.map((r) => r[1]!)) - Math.min(...v.map((r) => r[0]!));
  const things = items.entities.map((e) => reachOf(e, k));
  const built = items.setPieces.map((p) => ({ placement: p, def: defs.get(p.piece) }));
  if (!items.tiles.length && !built.length) {
    if (things.every(([a, b]) => a === b)) return span(things) + BAY;
    return Math.round(span(things) * 1000) / 1000;
  }
  const { cellSize } = doc.classicStructure;
  const cell = (c: readonly number[]): [number, number] => [(c[k]! - 0.5) * cellSize, (c[k]! + 0.5) * cellSize];
  const byBay = !items.tiles.length && built.every(({ def }) => def?.building);
  const ground = byBay
    ? built.flatMap(({ placement, def }) => def!.building!.storeys.flatMap((s) => s.bays.map((q) => bayOnMap({ placement, def: def as PlacedBuilding['def'] }, ...(q.split(',').map(Number) as [number, number]))[k]!)).map((b): [number, number] => [(b - 1) * BAY, b * BAY]))
    : [...items.tiles.flatMap((t) => (placementCells(t, catalog) ?? []).map(cell)), ...built.flatMap(({ placement, def }) => (def ? setPieceFootprint(placement, def) : []).map(cell))];
  const unit = byBay ? BAY : cellSize;
  let n = Math.max(Math.round(span(ground) / unit), Math.ceil((span([...ground, ...things]) - OVERHANG) / unit));
  if (!byBay) return n * unit;
  const [sx, sz] = SIDE_DIRS[side];
  const at = (m: number): Set<string> => claimed(movedItems(doc, items, library, [sx * m * BAY, sz * m * BAY]), defs);
  const clear = (m: number, q: number): boolean => {
    const [a, b] = [at(m), at(q)];
    return ![...a].some((c) => b.has(c));
  };
  // (By an odd number of bays every other copy stands half a cell over: both ways have to be clear.)
  while (!clear(0, n) || !clear(n, 2 * n)) n++;
  return n * BAY;
}

/** What a selection picks of the map. */
function picked(doc: MapDocument, sel: Selection): MapItems {
  const [tiles, entities, pieces] = [new Set(sel.tiles), new Set(sel.entities), new Set(sel.setPieces ?? [])];
  return { tiles: doc.classicStructure.tiles.filter((t) => tiles.has(t.id)), entities: doc.entities.filter((e) => entities.has(e.id)), setPieces: (doc.setPieces ?? []).filter((p) => pieces.has(p.id)) };
}
const none = (items: MapItems): boolean => !items.tiles.length && !items.entities.length && !items.setPieces.length;

/** The most cells east a duplicate looks for a free place. */
const DUPLICATE_REACH = 32;

/** Copy the selection to the first free place east of it, by whole cells; there each stands as a move would put it (moveThings.ts). Returns the new selection. */
export function duplicateCommand(doc: MapDocument, sel: Selection, catalog: TileCatalog = coreCatalog, library: SetPieceLibrary = builtInSetPieces()): { command: EditCommand; selection: Selection } | { error: string } {
  const items = picked(doc, sel);
  if (none(items)) return { error: 'nothing selected' };
  for (let cells = 1; cells <= DUPLICATE_REACH; cells++) {
    const there = movedItems(doc, items, library, [cells * doc.classicStructure.cellSize, 0]);
    const { idMap: _ids, ...copies } = freshCopies(there);
    void _ids;
    // Copies of every piece and placement together, as moved: they keep clear of all that stays (originals included).
    if (!checkLayout(doc, copies, [], catalog, library).ok) continue;
    putCopiesDown(doc, sel, items, [{ there, copies }], catalog, library);
    return {
      command: { kind: 'batch', commands: [{ kind: 'addTiles', tiles: copies.tiles }, { kind: 'addEntities', entities: copies.entities }, { kind: 'addSetPieces', setPieces: copies.setPieces }] },
      selection: { tiles: copies.tiles.map((c) => c.id), entities: copies.entities.map((c) => c.id), ...(copies.setPieces.length ? { setPieces: copies.setPieces.map((c) => c.id) } : {}) },
    };
  }
  return { error: 'no free space to duplicate into' };
}

/** What a map file holds at most (map/schema.ts): one copy more and it wouldn't open again. */
const MOST_HELD = { tiles: [SET_PIECE_PLAYED_MAX.tiles, 'tiles'], entities: [SET_PIECE_PLAYED_MAX.entities, 'things'], setPieces: [1024, 'set pieces'], groups: [MAX_MAP_GROUPS, 'groups'] } as const;

/**
 * What is selected, copied `times` times to one side, each copy touching the one before it: linked copies stay linked, a
 * group's copies are groups, a mover carries its own copies. As many as there is room for; what is in the way is said. One
 * undo step.
 */
export function repeatThingsCommand(doc: MapDocument, sel: Selection, side: Side, times: number, library: SetPieceLibrary = builtInSetPieces(), catalog: TileCatalog = coreCatalog): RepeatedThings | { error: string } {
  const items = picked(doc, sel);
  if (none(items)) return { error: 'nothing selected' };
  if (!Number.isInteger(times) || times < 1 || times > MOST_REPEATS) return { error: `how many times? 1 to ${MOST_REPEATS}` };
  const step = stepOf(doc, items, library, side, catalog);
  const [sx, sz] = SIDE_DIRS[side];
  const sets: { there: MapItems; copies: MapItems }[] = [];
  const groups: MapGroup[] = [];
  let around = doc;
  let stopped: string | undefined;
  while (sets.length < times) {
    const far = (sets.length + 1) * step;
    const there = movedItems(doc, items, library, [sx * far, sz * far]);
    const { idMap, ...copy } = freshCopies(there);
    const grouped = copiedGroups(doc.groups, idMap, doc, copy);
    const add = { ...copy, groups: grouped };
    const had = { tiles: around.classicStructure.tiles, entities: around.entities, setPieces: around.setPieces ?? [], groups: [...(doc.groups ?? []), ...groups] };
    const full = (Object.keys(MOST_HELD) as (keyof typeof MOST_HELD)[]).find((k) => add[k].length && had[k].length + add[k].length > MOST_HELD[k][0]);
    const fits = checkLayout(around, copy, [], catalog, library);
    if (full || !fits.ok) {
      stopped = full ? `a map holds at most ${MOST_HELD[full][0].toLocaleString('en-GB')} ${MOST_HELD[full][1]}` : fits.ok ? undefined : fits.reason;
      break;
    }
    sets.push({ there, copies: copy });
    groups.push(...grouped);
    around = { ...around, classicStructure: { ...around.classicStructure, tiles: [...had.tiles, ...copy.tiles] }, entities: [...had.entities, ...copy.entities], ...(copy.setPieces.length ? { setPieces: [...had.setPieces, ...copy.setPieces] } : {}) };
  }
  if (!sets.length) return { error: `there is no room for one more: ${stopped}` };
  putCopiesDown(doc, sel, items, sets, catalog, library);
  const made = <K extends keyof MapItems>(key: K): MapItems[K] => sets.flatMap((s) => s.copies[key] as { id: string }[]) as MapItems[K];
  const add: MapItems = { tiles: made('tiles'), entities: made('entities'), setPieces: made('setPieces') };
  const commands: EditCommand[] = [];
  if (add.tiles.length) commands.push({ kind: 'addTiles', tiles: add.tiles });
  if (add.entities.length) commands.push({ kind: 'addEntities', entities: add.entities });
  if (add.setPieces.length) commands.push({ kind: 'addSetPieces', setPieces: add.setPieces });
  const grouped = addGroupsCommand(doc, groups);
  if (grouped) commands.push(grouped);
  const ids = (key: keyof MapItems): string[] => [...items[key], ...add[key]].map((x) => x.id);
  return {
    command: { kind: 'batch', commands },
    selection: { tiles: ids('tiles'), entities: ids('entities'), ...(items.setPieces.length ? { setPieces: ids('setPieces') } : {}) },
    made: sets.length,
    ...(stopped ? { stopped } : {}),
  };
}
