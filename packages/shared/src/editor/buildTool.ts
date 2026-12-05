/**
 * MapMaker's Build tool, headless (phase 1, docs/MAPMAKER_BUILD_TOOL.md sections 1 and 5): Room, Floor, Wall, Opening,
 * Stair and Erase on the 4 m bay grid, each one undoable command, pure like the rest of editor/. A building is a set
 * piece made of parts (editor/building.ts): an edit changes its stored choices (`building`) and re-derives that one
 * building's parts, footprint and ports; the placement moves only when the building grows west or south of its anchor.
 *
 * Everything here works in map bays (bay B spans 4B − 4 … 4B m; editor/building.ts mapBayAt) and levels. A building is
 * found under a bay by its storeys; a new room or floor that touches one (a shared edge on its storey, or straight over
 * or under it) joins it (the shared wall stays one wall), else starts a new building. The same commands serve the
 * browser's tool and an agent's step (the queued "MapMaker's actions without the browser").
 */
import { SIDE_DIRS, type Side } from '../map/catalog.ts';
import { rotateSide, rotateXZ } from '../map/geometry.ts';
import { SET_PIECE_GRID, piecesFor, type SetPieceLibrary } from '../map/setPieces.ts';
import { builtInSetPieces } from '../map/setPieceLibrary.ts';
import type { BuildingData, BuildingEdge, BuildingEdgeStyle, BuildingStair, BuildingStorey, MapDocument, Rotation, SetPieceDefinition, SetPiecePlacement, TilePlacement } from '../map/schema.ts';
import { coreCatalog, type TileCatalog } from '../map/catalog.ts';
import { buildOccupancy, cellKey, resolveEdge } from '../map/geometry.ts';
import { BAY, OPPOSITE, bayKey, buildingDefinition, canonicalEdgeKey, edgeAt, gridEdgeBays, gridEdgeKey, gridEdgeOf, isBuilding, isOutline, nextAlong, openingRefusal, parseBay, parseEdgeKey, parseGridEdgeKey, rekeyEdges, sortRecord, stairBays, stairwells, type GridEdge } from './building.ts';
import { newId, type EditCommand } from './commands.ts';
import { checkLayout } from './operations.ts';

const SIDES: readonly Side[] = ['N', 'E', 'S', 'W'];

/** The parts the Build tool places (the Parts tab). */
export const BUILD_PARTS = ['room', 'floor', 'wall', 'opening', 'stair', 'erase'] as const;
export type BuildPart = (typeof BUILD_PARTS)[number];
export const BUILD_PART_LABELS: Record<BuildPart, string> = { room: 'Room', floor: 'Floor', wall: 'Wall', opening: 'Opening', stair: 'Stair', erase: 'Erase' };
/** Openings the Parts tab offers (the edge styles; phase 1 lists those that read as a building's): one bay, or two at a corner. */
export const BUILD_OPENINGS: readonly BuildingEdgeStyle[] = ['door', 'door_arched', 'window', 'window_arched', 'window_sash', 'slit', 'arch', 'arch_round', 'wide', 'windows', 'half', 'railing', 'open'];
/** Stair kinds the phase 1 tool offers (L, U, spiral are phase 2's). */
export const BUILD_STAIRS: readonly BuildingStair['kind'][] = ['straight', 'ladder'];

/** A Build tool command, and the building placement it writes (gone, for an edit that takes its last bay out). */
export type Result<T = { command: EditCommand; placement: string }> = T | { error: string };

/** A building on the map: its placement and definition. */
export interface PlacedBuilding {
  placement: SetPiecePlacement;
  def: SetPieceDefinition & { building: BuildingData };
}

/** Every building on the map (placements of pieces made of parts). */
export function buildingsOn(doc: MapDocument, library: SetPieceLibrary = builtInSetPieces()): PlacedBuilding[] {
  const pieces = piecesFor(doc, library);
  const out: PlacedBuilding[] = [];
  for (const p of doc.setPieces ?? []) {
    const def = pieces.get(p.piece);
    if (isBuilding(def)) out.push({ placement: p, def });
  }
  return out;
}

// ---------------------------------------------------------------- frames

/** A map bay in a placement's frame. */
export function toFrame(p: SetPiecePlacement, bx: number, by: number): [number, number] {
  const cs = SET_PIECE_GRID.cellSize;
  const [ox, oy] = p.bay ?? [0, 0];
  const wx = bx * BAY - BAY / 2 - p.x * cs - ox * BAY;
  const wz = by * BAY - BAY / 2 - p.y * cs - oy * BAY;
  const [mx, mz] = rotateXZ(wx, wz, (4 - p.rotation) % 4);
  return [Math.round((mx + BAY / 2) / BAY), Math.round((mz + BAY / 2) / BAY)];
}
/** A frame bay on the map. */
export function toMap(p: SetPiecePlacement, fx: number, fy: number): [number, number] {
  const cs = SET_PIECE_GRID.cellSize;
  const [ox, oy] = p.bay ?? [0, 0];
  const [rx, rz] = rotateXZ(fx * BAY - BAY / 2, fy * BAY - BAY / 2, p.rotation);
  return [Math.round((p.x * cs + ox * BAY + rx + BAY / 2) / BAY), Math.round((p.y * cs + oy * BAY + rz + BAY / 2) / BAY)];
}
export const sideToFrame = (p: SetPiecePlacement, side: Side): Side => rotateSide(side, (4 - p.rotation) % 4);
export const sideToMap = (p: SetPiecePlacement, side: Side): Side => rotateSide(side, p.rotation);

/** A building's storey at a map level (its z from the placement's). */
const storeyAt = (b: PlacedBuilding, level: number): BuildingStorey | undefined => b.def.building.storeys.find((s) => s.z === level - b.placement.z);

/** The building with a bay at map bay (bx, by) on a level, and that bay in its frame. */
export function buildingAt(doc: MapDocument, bx: number, by: number, level: number, library?: SetPieceLibrary): { b: PlacedBuilding; bay: [number, number]; storey: BuildingStorey } | null {
  for (const b of buildingsOn(doc, library)) {
    if (b.placement.mirror) continue;
    const st = storeyAt(b, level);
    if (!st) continue;
    const f = toFrame(b.placement, bx, by);
    if (st.bays.includes(bayKey(f[0], f[1]))) return { b, bay: f, storey: st };
  }
  return null;
}

// ---------------------------------------------------------------- writing a building back

/**
 * Whether a building on the map is a placed copy of a structure (docs/STRUCTURE_DESIGNER.md sections 4 to 6): placed
 * from the palette (it has a `seat`), saved (`rev`), a shipped piece, standing at a lift, or sharing its definition
 * with another copy. A Room or Floor drawn against one does not join it (question 5a): it stays its own building
 * (one wall between them at derive time, editor/buildingJoins.ts). Editing it in place (or a room drawn wholly
 * inside it) changes the structure, so every copy.
 */
export function isStructureCopy(doc: MapDocument, b: PlacedBuilding): boolean {
  if (b.placement.seat || b.placement.lift || b.def.building.rev !== undefined || !b.def.id.startsWith('local.')) return true;
  return (doc.setPieces ?? []).some((p) => p.piece === b.def.id && p.id !== b.placement.id);
}

/** Every copy of a structure on the map (the placements naming its definition), in the map's order. */
export function structureCopies(doc: MapDocument, defId: string): SetPiecePlacement[] {
  return (doc.setPieces ?? []).filter((p) => p.piece === defId);
}

/**
 * The command that writes a building's new choices: its definition re-derived, one undo step. Linked copies
 * (docs/STRUCTURE_DESIGNER.md section 6): every copy naming the definition takes the change (1.5 replaces phase 1's
 * `local.building_N` split-off); a shipped piece is copied to the map's own `local.*` first, and all its copies here
 * move to it. `placement`: this copy moved (its other fields as they are).
 */
function writeBuilding(doc: MapDocument, b: PlacedBuilding, building: BuildingData, library: SetPieceLibrary, placement?: SetPiecePlacement): Result {
  const storeys = building.storeys.filter((s) => s.bays.length).sort((p, q) => p.z - q.z);
  if (!storeys.length) return removeBuilding(doc, b);
  const next: BuildingData = { ...building, storeys: storeys.map(tidyStorey) };
  const id = b.def.id.startsWith('local.') ? b.def.id : uniqueDefId(doc, b.def.id);
  const def = { ...b.def, ...buildingDefinition(id, b.def.displayName, next), packs: b.def.packs, ...(b.def.roles ? { roles: b.def.roles } : {}), family: b.def.family, category: b.def.category };
  const copies = structureCopies(doc, b.def.id);
  const before = copies.length ? copies : [b.placement];
  const after = before.map((p) => (p.id === b.placement.id ? { ...(placement ?? p), piece: id } : p.piece === id ? p : { ...p, piece: id }));
  return commandFor(doc, def, before, after, library, b.placement.id);
}

function commandFor(doc: MapDocument, def: SetPieceDefinition, before: readonly SetPiecePlacement[], after: readonly SetPiecePlacement[], library: SetPieceLibrary, main = after[0]?.id ?? ''): Result {
  const defsBefore = doc.setPieceDefs ?? null;
  const moving = new Set(after.map((p) => p.id));
  const keep = (defsBefore ?? []).filter((d) => d.id !== def.id);
  // An old definition goes once nothing names it.
  const stillUsed = (id: string) => (doc.setPieces ?? []).some((p) => p.piece === id && !moving.has(p.id)) || after.some((p) => p.piece === id);
  const left = new Set(before.map((p) => p.piece).filter((id) => id !== def.id && !stillUsed(id)));
  const defsAfter = [...keep.filter((d) => !left.has(d.id)), def];
  const tryDoc: MapDocument = { ...doc, setPieceDefs: defsAfter };
  const check = checkLayout(tryDoc, { setPieces: after }, before.map((p) => p.id), coreCatalog, library);
  if (!check.ok) return { error: check.reason };
  const commands: EditCommand[] = [{ kind: 'setSetPieceDefs', before: defsBefore, after: defsAfter }];
  commands.push(before.length ? { kind: 'updateSetPieces', before: [...before], after: [...after] } : { kind: 'addSetPieces', setPieces: [...after] });
  return { command: { kind: 'batch', commands }, placement: main };
}

/** A building's last bay gone: every copy of it goes (the structure is empty), and its definition. */
function removeBuilding(doc: MapDocument, b: PlacedBuilding): Result {
  const defsBefore = doc.setPieceDefs ?? null;
  const copies = structureCopies(doc, b.def.id);
  const gone = copies.length ? copies : [b.placement];
  const defsAfter = (defsBefore ?? []).filter((d) => d.id !== b.def.id);
  const commands: EditCommand[] = [{ kind: 'removeSetPieces', setPieces: gone }];
  if (defsAfter.length !== (defsBefore ?? []).length) commands.push({ kind: 'setSetPieceDefs', before: defsBefore, after: defsAfter.length ? defsAfter : null });
  return { command: { kind: 'batch', commands }, placement: b.placement.id };
}

function uniqueDefId(doc: MapDocument, from: string): string {
  const base = from.replace(/^(local|setpiece)\./, '').replace(/_\d+$/, '').slice(0, 34) || 'building';
  const taken = new Set((doc.setPieceDefs ?? []).map((d) => d.id));
  for (let i = 1; ; i++) {
    const id = `local.${base}_${i}`;
    if (!taken.has(id)) return id;
  }
}

/** A storey with its bays sorted, its edges re-keyed to its bays, empty lists dropped. */
function tidyStorey(s: BuildingStorey): BuildingStorey {
  const bays = [...new Set(s.bays)].sort((a, b) => {
    const [ax, ay] = parseBay(a);
    const [bx, by] = parseBay(b);
    return ay - by || ax - bx;
  });
  const set = new Set(bays);
  const edges = rekeyEdges(set, s.edges);
  const stairs = (s.stairs ?? []).filter((st) => stairBays(st).every(([x, y]) => set.has(bayKey(x, y))));
  return { z: s.z, bays, ...(Object.keys(edges).length ? { edges } : {}), ...(stairs.length ? { stairs } : {}) };
}

const cloneBuilding = (b: BuildingData): BuildingData => structuredClone(b);

/** The building's storey at frame level z, made if it has none. */
function storeyFor(b: BuildingData, z: number): BuildingStorey {
  let st = b.storeys.find((s) => s.z === z);
  if (!st) {
    st = { z, bays: [] };
    b.storeys.push(st);
  }
  return st;
}

// ---------------------------------------------------------------- Room and Floor

/** A rectangle of map bays, corners inclusive (either order). */
export interface BayRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
const rectBays = (r: BayRect): [number, number][] => {
  const out: [number, number][] = [];
  for (let y = Math.min(r.y0, r.y1); y <= Math.max(r.y0, r.y1); y++) for (let x = Math.min(r.x0, r.x1); x <= Math.max(r.x0, r.x1); x++) out.push([x, y]);
  return out;
};
/** How big a rectangle is, in bays and metres ("2 × 3 bays · 8 × 12 m"). */
export function rectSize(r: BayRect): string {
  const w = Math.abs(r.x1 - r.x0) + 1;
  const d = Math.abs(r.y1 - r.y0) + 1;
  return `${w} × ${d} bay${w * d === 1 ? '' : 's'} · ${w * BAY} × ${d * BAY} m`;
}

/**
 * The buildings a new set of bays on a level joins: each with a bay on that level next to one of them or under one of
 * them (overlapped), or straight above or below, in the map's order (the first is the one the others merge into).
 */
export function buildingsToJoin(doc: MapDocument, bays: readonly (readonly [number, number])[], level: number, library?: SetPieceLibrary, skip: ReadonlySet<string> = new Set(), inPlace?: string, structures = false): { b: PlacedBuilding; overlaps: boolean; onTop: boolean }[] {
  const out: { b: PlacedBuilding; overlaps: boolean; onTop: boolean }[] = [];
  for (const b of buildingsOn(doc, library)) {
    if (b.placement.mirror || skip.has(b.placement.id)) continue;
    // A structure's copy is joined only while it is edited in place (question 5a). `structures`: only the copies it
    // touches and doesn't join (MapMaker's hover card names them).
    if ((b.placement.id !== inPlace && isStructureCopy(doc, b)) !== structures) continue;
    let touches = false;
    let overlaps = false;
    // (Only over the storey below: the new bays are a storey built on it.)
    let beside = false;
    for (const dz of [0, -1, 1]) {
      const st = storeyAt(b, level + dz);
      if (!st?.bays.length) continue;
      const set = new Set(st.bays);
      for (const [x, y] of bays) {
        const near: [number, number][] = dz === 0 ? [[x, y], ...(['N', 'E', 'S', 'W'] as Side[]).map((s): [number, number] => [x + SIDE_DIRS[s][0], y + SIDE_DIRS[s][1]])] : [[x, y]];
        for (const [nx, ny] of near) {
          const f = toFrame(b.placement, nx, ny);
          if (!set.has(bayKey(f[0], f[1]))) continue;
          touches = true;
          if (dz !== -1) beside = true;
          if (dz === 0 && nx === x && ny === y) overlaps = true;
        }
      }
    }
    if (touches) out.push({ b, overlaps, onTop: !beside });
  }
  return out;
}

/** The building a new set of bays on a level would join first (buildingsToJoin), or null. */
export function buildingToJoin(doc: MapDocument, bays: readonly (readonly [number, number])[], level: number, library?: SetPieceLibrary): PlacedBuilding | null {
  return buildingsToJoin(doc, bays, level, library)[0]?.b ?? null;
}

/**
 * Room (drag a rectangle): floor on every bay, walls round the outline (derived), closed (question 3a: no door), the
 * roof or the storey above over it. Floor: the same bays without walls between them and what they join. Joins every
 * building it touches on its storey, or straight below or above (a storey added), as one building with one wall
 * on each edge they share (editor/buildTool.ts mergeCommand; the owner, 2026-12-04: "i cant seem to join simple
 * structures"); drawn over a building's bays it takes them in as one room, no wall across where it overlaps. Else a
 * new building. Refused where it would cut into a tile or another set piece.
 */
export function roomCommand(doc: MapDocument, rect: BayRect, level: number, kind: 'room' | 'floor' = 'room', library: SetPieceLibrary = builtInSetPieces(), opts: { inPlace?: string } = {}): Result<{ command: EditCommand; placement: string }> {
  const bays = rectBays(rect);
  if (bays.length > 256) return { error: 'Too big: a room is at most 256 bays (16 × 16)' };
  const minX = Math.min(rect.x0, rect.x1);
  const minY = Math.min(rect.y0, rect.y1);
  const frameBays = bays.map(([x, y]) => bayKey(x - minX, y - minY));
  // A Floor alone: every outline edge left open (a terrace: no walls, no roof).
  const open: Record<string, BuildingEdge> = {};
  if (kind === 'floor') {
    const set = new Set(frameBays);
    for (const k of frameBays) {
      const [x, y] = k.split(',').map(Number) as [number, number];
      for (const s of ['N', 'E', 'S', 'W'] as Side[]) {
        const g = gridEdgeOf(x, y, s);
        const key = isOutline(set, g) ? canonicalEdgeKey(set, g) : null;
        if (key) open[key] = 'open';
      }
    }
  }
  const building: BuildingData = { roof: 'flat', storeys: [tidyStorey({ z: 0, bays: frameBays, ...(kind === 'floor' ? { edges: sortRecord(open) } : {}) })] };
  const joins = buildingsToJoin(doc, bays, level, library, new Set(), opts.inPlace);
  // Drawn wholly inside a building's storey (designing a floor, 1d): a Room is a room inside it, walled round.
  if (bays.every(([x, y]) => buildingAt(doc, x, y, level, library))) return roomInsideCommand(doc, rect, level, kind, library);
  if (joins.length) {
    // The room as a building of its own, in map bays (an unturned placement at the rectangle's south-west bay), merged.
    const ax = Math.floor(minX / 2);
    const ay = Math.floor(minY / 2);
    const room: PlacedBuilding = {
      placement: { id: '', piece: '', x: ax, y: ay, z: level, rotation: 0 as Rotation, mirror: false, bay: [minX - 2 * ax, minY - 2 * ay] },
      def: { ...buildingDefinition('local.room', 'Room', building), building },
    };
    const overlapped = new Set(joins.filter((j) => j.overlaps).map((j) => j.b.placement.id));
    return mergeCommand(doc, joins[0]!.b, [...joins.slice(1).map((j) => j.b), room], library, overlapped);
  }
  // A new building: anchored at the rectangle's south-west bay.
  const ax = Math.floor((minX - 0) / 2);
  const ay = Math.floor(minY / 2);
  const ox = minX - 2 * ax;
  const oy = minY - 2 * ay;
  const id = uniqueDefId(doc, 'local.building');
  const def = buildingDefinition(id, 'Building', building);
  const placement: SetPiecePlacement = { id: newId('bld'), piece: id, x: ax, y: ay, z: level, rotation: 0 as Rotation, mirror: false, ...(ox || oy ? { bay: [ox, oy] as [number, number] } : {}) };
  const r = commandFor(doc, def, [], [placement], library);
  return 'error' in r ? r : { command: r.command, placement: placement.id };
}

/**
 * The building a rectangle of bays lies wholly inside on a level (every bay one of its bays there), or null: a Room drawn
 * there is a room inside it (roomInsideCommand), not a new building.
 */
export function roomInside(doc: MapDocument, rect: BayRect, level: number, library: SetPieceLibrary = builtInSetPieces()): PlacedBuilding | null {
  let b: PlacedBuilding | null = null;
  for (const [x, y] of rectBays(rect)) {
    const hit = buildingAt(doc, x, y, level, library);
    if (!hit || (b && hit.b.placement.id !== b.placement.id)) return null;
    b ??= hit.b;
  }
  return b;
}

/**
 * A Room drawn inside a building's storey (the owner, 2026-12-04: "add their own wall designs … as if they were just
 * designing that floor"): walls round the rectangle where none stand (an inner wall; a side left open on the outline
 * walled again), the openings and walls already there kept, one undo step. A Floor there has nothing to add. Refused
 * where a wall would cross a stair's flight or there is nothing to wall.
 */
function roomInsideCommand(doc: MapDocument, rect: BayRect, level: number, kind: 'room' | 'floor', library: SetPieceLibrary): Result {
  const b = roomInside(doc, rect, level, library);
  if (!b) return { error: 'This spans two buildings: draw it inside one, or past their walls to join them' };
  const name = b.def.displayName;
  if (kind === 'floor') return { error: `There is floor here already (${name}): a Room draws walls round part of it` };
  const building = cloneBuilding(b.def.building);
  const st = storeyFor(building, level - b.placement.z);
  const set = new Set(st.bays);
  const inRect = new Set(rectBays(rect).map(([x, y]) => bayKey(x, y)));
  const edges = { ...(st.edges ?? {}) };
  // The stairs' flights on this storey: a wall may not cut across one (between its bays).
  const flights = (st.stairs ?? []).filter((s) => s.kind !== 'ladder').map((s) => new Set(stairBays(s).map(([x, y]) => bayKey(x, y))));
  let added = 0;
  for (const k of inRect) {
    const [x, y] = parseBay(k);
    for (const side of SIDES) {
      const [dx, dy] = SIDE_DIRS[side];
      if (inRect.has(bayKey(x + dx, y + dy))) continue;
      const [fx, fy] = toFrame(b.placement, x, y);
      const fs = sideToFrame(b.placement, side);
      const g = gridEdgeOf(fx, fy, fs);
      const key = canonicalEdgeKey(set, g);
      if (!key) continue;
      if (isOutline(set, g)) {
        // A side left open on the outline is walled again (an opening there stays).
        if (edges[key] === 'open') {
          delete edges[key];
          added++;
        }
        continue;
      }
      if (edgeAt(st, set, g).style !== 'none') continue;
      const [[ax, ay], [bx, by]] = gridEdgeBays(g);
      if (flights.some((f) => f.has(bayKey(ax, ay)) && f.has(bayKey(bx, by)))) return { error: 'A wall here would cut across the stair: draw the room round the whole flight' };
      edges[key] = 'wall';
      added++;
    }
  }
  if (!added) return { error: `Already a room of ${name}: walls stand all round it (Wall and Erase change them)` };
  st.edges = sortRecord(edges);
  return writeBuilding(doc, b, building, library);
}

// ---------------------------------------------------------------- joining buildings

/** An edge's choice as the merge weighs it: an opening (any style but wall and open), a wall, or open. */
const isOpeningChoice = (v: BuildingEdge | undefined): boolean => v !== undefined && v !== 'wall' && v !== 'open';

/** A bay edge of one placement's frame in another's (through the map). */
function edgeBetween(from: SetPiecePlacement, to: SetPiecePlacement, e: GridEdge): GridEdge {
  const [x, y, side] = gridEdgeBays(e)[0];
  const [mx, my] = toMap(from, x, y);
  const [fx, fy] = toFrame(to, mx, my);
  return gridEdgeOf(fx, fy, sideToFrame(to, sideToMap(from, side)));
}

/**
 * Buildings merged into one (`target` keeps its placement, name and id; the others' placements go), one undo step:
 * their storeys taken into the target's frame by their levels on the map, their choices (walls, openings, stairs)
 * kept. On an edge two of them shared, one wall: an opening either had stays (the target's first), two edges left
 * open stay open, else a wall. A source in `overlapped` (a Room drawn over a building's bays) joins that building as
 * one room: no wall across where they meet, but an opening that stood there keeps its wall.
 */
export function mergeCommand(doc: MapDocument, target: PlacedBuilding, sources: readonly PlacedBuilding[], library: SetPieceLibrary = builtInSetPieces(), overlapped: ReadonlySet<string> = new Set()): Result {
  const T = target.placement;
  interface Work {
    bays: Set<string>;
    edges: Map<string, BuildingEdge>;
    stairs: BuildingStair[];
    /** Which placement each bay came from. */
    from: Map<string, string>;
  }
  const storeys = new Map<number, Work>();
  const work = (z: number): Work => storeys.get(z) ?? storeys.set(z, { bays: new Set(), edges: new Map(), stairs: [], from: new Map() }).get(z)!;
  for (const s of target.def.building.storeys) {
    const w = work(s.z);
    for (const k of s.bays) {
      w.bays.add(k);
      w.from.set(k, T.id);
    }
    for (const [k, v] of Object.entries(s.edges ?? {})) w.edges.set(gridEdgeKey(parseEdgeKey(k)), v);
    w.stairs.push(...(s.stairs ?? []));
  }
  for (const src of sources) {
    const P = src.placement;
    for (const s of src.def.building.storeys) {
      const w = work(P.z + s.z - T.z);
      const mine = new Set(
        s.bays.map((k) => {
          const [x, y] = parseBay(k);
          const [mx, my] = toMap(P, x, y);
          return bayKey(...toFrame(T, mx, my));
        }),
      );
      // Its stored choices in the target's frame (a corner opening anchored on the end of the two edges that comes first).
      const theirs = new Map<string, BuildingEdge>();
      for (const [k, v] of Object.entries(s.edges ?? {})) {
        const g = parseEdgeKey(k);
        let e = edgeBetween(P, T, g);
        if (typeof v === 'object') {
          const e2 = edgeBetween(P, T, nextAlong(g));
          if (gridEdgeKey(nextAlong(e)) !== gridEdgeKey(e2)) e = e2;
        }
        theirs.set(gridEdgeKey(e), v);
      }
      const before = new Set(w.bays);
      const kept: GridEdge[] = [];
      const cleared: GridEdge[] = [];
      // Every edge between its bays and the building's: one choice.
      for (const k of mine) {
        if (before.has(k)) continue;
        const [x, y] = parseBay(k);
        for (const side of ['N', 'E', 'S', 'W'] as Side[]) {
          const n = bayKey(x + SIDE_DIRS[side][0], y + SIDE_DIRS[side][1]);
          if (!before.has(n)) continue;
          // (Only a Room drawn over a building overlaps it: separate buildings never share a bay.)
          const across = !P.id && overlapped.has(w.from.get(n) ?? '');
          const g = gridEdgeOf(x, y, side);
          const gk = gridEdgeKey(g);
          const vT = w.edges.get(gk) ?? 'wall';
          const vS = theirs.get(gk) ?? 'wall';
          theirs.delete(gk);
          if (isOpeningChoice(vT)) w.edges.set(gk, vT);
          else if (isOpeningChoice(vS)) w.edges.set(gk, vS);
          else if (across || (vT === 'open' && vS === 'open')) {
            w.edges.delete(gk);
            cleared.push(g);
          } else w.edges.set(gk, 'wall');
          if (isOpeningChoice(w.edges.get(gk))) kept.push(g);
        }
      }
      // A corner opening kept across the join keeps its other half's wall.
      for (const g of kept) {
        const v = w.edges.get(gridEdgeKey(g));
        if (typeof v === 'object') {
          const n = gridEdgeKey(nextAlong(g));
          if (cleared.some((c) => gridEdgeKey(c) === n)) w.edges.set(n, 'wall');
        }
      }
      for (const k of mine) {
        if (w.bays.has(k)) continue;
        w.bays.add(k);
        w.from.set(k, P.id);
      }
      // Its other choices (inner walls, its outline's openings and open sides) as they were.
      // (Where it was drawn over the building, the building's own choices stand.)
      for (const [gk, v] of theirs) {
        if (gridEdgeBays(parseGridEdgeKey(gk)).some(([x, y]) => before.has(bayKey(x, y)))) continue;
        if (!w.edges.has(gk) || isOpeningChoice(v)) w.edges.set(gk, v);
      }
      for (const st of s.stairs ?? []) {
        const [x, y] = parseBay(st.bay);
        const [mx, my] = toMap(P, x, y);
        const [fx, fy] = toFrame(T, mx, my);
        w.stairs.push({ ...st, bay: bayKey(fx, fy), dir: sideToFrame(T, sideToMap(P, st.dir)) });
      }
    }
  }
  const building: BuildingData = {
    ...cloneBuilding(target.def.building),
    storeys: [...storeys].map(([z, w]) => {
      const edges: Record<string, BuildingEdge> = {};
      for (const [gk, v] of w.edges) {
        const g = parseGridEdgeKey(gk);
        const key = canonicalEdgeKey(w.bays, g);
        if (!key) continue;
        // (What an edge is without a choice needs none: a wall on the outline, nothing inside.)
        const outline = isOutline(w.bays, g);
        if ((outline && v === 'wall') || (!outline && v === 'open')) continue;
        edges[key] = v;
      }
      return { z, bays: [...w.bays], edges, stairs: w.stairs };
    }),
  };
  return writeMerged(doc, target, building, sources.filter((s) => s.placement.id), library);
}

/** writeBuilding for a merge: the target re-derived, the merged placements (and definitions nothing else names) gone. */
function writeMerged(doc: MapDocument, b: PlacedBuilding, building: BuildingData, gone: readonly PlacedBuilding[], library: SetPieceLibrary): Result {
  if (!gone.length) return writeBuilding(doc, b, building, library);
  const storeys = building.storeys.filter((s) => s.bays.length).sort((p, q) => p.z - q.z);
  const next: BuildingData = { ...building, storeys: storeys.map(tidyStorey) };
  const goneIds = new Set(gone.map((g) => g.placement.id));
  const staying = (doc.setPieces ?? []).filter((p) => !goneIds.has(p.id) && p.id !== b.placement.id);
  // (Linked copies, docs/STRUCTURE_DESIGNER.md section 6: the target's other copies take the merge too.)
  const id = b.def.id.startsWith('local.') ? b.def.id : uniqueDefId(doc, b.def.id);
  const def = { ...b.def, ...buildingDefinition(id, b.def.displayName, next), packs: b.def.packs, ...(b.def.roles ? { roles: b.def.roles } : {}), family: b.def.family, category: b.def.category };
  const linked = staying.filter((p) => p.piece === b.def.id);
  const before = [b.placement, ...linked];
  const after = before.map((p) => ({ ...p, piece: id }));
  const dropped = new Set([b.def.id, ...gone.map((g) => g.def.id)].filter((d) => d !== id && !staying.some((p) => p.piece === d)));
  const defsBefore = doc.setPieceDefs ?? null;
  const defsAfter = [...(defsBefore ?? []).filter((d) => d.id !== id && !dropped.has(d.id)), def];
  const tryDoc: MapDocument = { ...doc, setPieceDefs: defsAfter, setPieces: [...staying, b.placement] };
  const check = checkLayout(tryDoc, { setPieces: after }, before.map((p) => p.id), coreCatalog, library);
  if (!check.ok) return { error: check.reason };
  const commands: EditCommand[] = [
    { kind: 'setSetPieceDefs', before: defsBefore, after: defsAfter },
    { kind: 'removeSetPieces', setPieces: gone.map((g) => g.placement) },
    { kind: 'updateSetPieces', before, after },
  ];
  return { command: { kind: 'batch', commands }, placement: b.placement.id };
}

/**
 * Join a building just placed (a preset) with every building it touches on its storeys, one step with what placed it:
 * the first of them keeps its placement and the others (this one too) merge into it. Null when it touches none.
 */
export function joinTouchingCommand(doc: MapDocument, placementId: string, library: SetPieceLibrary = builtInSetPieces()): Result | null {
  const b = buildingsOn(doc, library).find((x) => x.placement.id === placementId);
  if (!b || b.placement.mirror || isStructureCopy(doc, b)) return null;
  const found = new Map<string, PlacedBuilding>();
  for (const s of b.def.building.storeys) {
    const bays = s.bays.map((k) => toMap(b.placement, ...parseBay(k)));
    for (const j of buildingsToJoin(doc, bays, b.placement.z + s.z, library, new Set([placementId]))) if (!found.has(j.b.placement.id)) found.set(j.b.placement.id, j.b);
  }
  const all = buildingsOn(doc, library).filter((x) => found.has(x.placement.id));
  if (!all.length) return null;
  return mergeCommand(doc, all[0]!, [...all.slice(1), b], library);
}

// ---------------------------------------------------------------- Wall and Opening

/** A bay edge on the map: a map bay and its side, on a level. */
export interface MapEdge {
  bay: readonly [number, number];
  side: Side;
}

/** The building an edge is on (one of its two bays is the building's on that level), and the edge in its frame. */
function edgeOn(doc: MapDocument, e: MapEdge, level: number, library: SetPieceLibrary): { b: PlacedBuilding; st: BuildingStorey; bay: [number, number]; side: Side } | null {
  const [dx, dy] = SIDE_DIRS[e.side];
  for (const [x, y, s] of [
    [e.bay[0], e.bay[1], e.side],
    [e.bay[0] + dx, e.bay[1] + dy, OPPOSITE[e.side]],
  ] as const) {
    const hit = buildingAt(doc, x, y, level, library);
    if (hit) return { b: hit.b, st: hit.storey, bay: hit.bay, side: sideToFrame(hit.b.placement, s) };
  }
  return null;
}

/**
 * Wall (drag along bay edges): inner walls between a building's bays (outline walls are derived; a wall on an outline
 * edge left open closes it). `style` 'none' (Shift+drag, Erase) takes them out: an outer wall becomes open.
 */
export function wallCommand(doc: MapDocument, edges: readonly MapEdge[], level: number, style: 'wall' | 'none' = 'wall', library: SetPieceLibrary = builtInSetPieces()): Result {
  let b: PlacedBuilding | null = null;
  let building: BuildingData | null = null;
  let changed = 0;
  for (const e of edges) {
    const hit = edgeOn(doc, e, level, library);
    if (!hit) continue;
    if (b && hit.b.placement.id !== b.placement.id) continue;
    b ??= hit.b;
    building ??= cloneBuilding(hit.b.def.building);
    const st = storeyFor(building, hit.st.z);
    const set = new Set(st.bays);
    const g = gridEdgeOf(hit.bay[0], hit.bay[1], hit.side);
    const key = canonicalEdgeKey(set, g)!;
    const outline = isOutline(set, g);
    const edgesNow = { ...(st.edges ?? {}) };
    if (style === 'wall') {
      if (outline) delete edgesNow[key];
      else edgesNow[key] = 'wall';
    } else if (outline) edgesNow[key] = 'open';
    else delete edgesNow[key];
    st.edges = sortRecord(edgesNow);
    changed++;
  }
  if (!b || !building || !changed) return { error: style === 'wall' ? 'Walls go in a building: draw a Room or Floor first, then its inner walls' : 'No building wall here' };
  return writeBuilding(doc, b, building, library);
}

/**
 * Opening (click a wall): the style at the middle of the bay edge, or (corner) centred on the bay corner at the edge's
 * east or north end, spanning it and the next edge along (question 2a). Refused where there is no wall, where a corner
 * opening's wall doesn't go on, or where the style doesn't fit.
 */
export function openingCommand(doc: MapDocument, e: MapEdge, level: number, style: BuildingEdgeStyle, corner = false, library: SetPieceLibrary = builtInSetPieces()): Result {
  const hit = edgeOn(doc, e, level, library);
  if (!hit) return { error: 'Openings go in a building’s walls: draw a Room or Floor first' };
  // The anchor is the map edge's east/north end; in the frame (turned) that end can be the other one.
  let bay = hit.bay;
  let side = hit.side;
  if (corner) {
    const endMap: [number, number] = e.side === 'N' || e.side === 'S' ? [1, 0] : [0, 1];
    const endFrame = rotateXZ(endMap[0], endMap[1], (4 - hit.b.placement.rotation) % 4);
    const along = side === 'N' || side === 'S' ? endFrame[0] : endFrame[1];
    if (along < 0) {
      // The frame's east/north end is the map edge's other end: anchor on the previous edge along.
      const [dx, dy] = side === 'N' || side === 'S' ? [-1, 0] : [0, -1];
      bay = [bay[0] + dx, bay[1] + dy];
    }
  }
  const building = cloneBuilding(hit.b.def.building);
  const st = storeyFor(building, hit.st.z);
  const set = new Set(st.bays);
  const g = gridEdgeOf(bay[0], bay[1], side);
  if (style === 'open') {
    if (!isOutline(set, g)) return { error: 'Only an outer wall can be left open (Erase takes an inner wall out)' };
  } else {
    // Inside the building where no wall stands, the opening brings its wall (one step): the hover card says so.
    const why = openingRefusal(st, g, style, corner, true);
    if (why) return { error: why };
  }
  const key = canonicalEdgeKey(set, g);
  if (!key) return { error: 'Openings go in a building’s walls' };
  const edges = { ...(st.edges ?? {}) };
  edges[key] = corner ? { style, anchor: 'corner' } : style;
  // The other half of a corner opening is its wall; a choice stored there before goes (inside the building, the wall
  // is stored: there is none there by itself).
  if (corner) {
    const ng = nextAlong(g);
    const n = canonicalEdgeKey(set, ng);
    if (n && n !== key && !isOutline(set, ng)) edges[n] = 'wall';
    else if (n && n !== key && edges[n] !== 'wall') delete edges[n];
  }
  st.edges = sortRecord(edges);
  return writeBuilding(doc, hit.b, building, library);
}

/** Whether an Opening on this edge builds its wall too: an edge inside a building with no wall (the hover card says so). */
export function openingBuildsWall(doc: MapDocument, e: MapEdge, level: number, library: SetPieceLibrary = builtInSetPieces()): boolean {
  const hit = edgeOn(doc, e, level, library);
  if (!hit) return false;
  const set = new Set(hit.st.bays);
  const g = gridEdgeOf(hit.bay[0], hit.bay[1], hit.side);
  return !isOutline(set, g) && edgeAt(hit.st, set, g).style === 'none';
}

// ---------------------------------------------------------------- Stair

/**
 * Stair (click a bay; question 8a): it climbs away from the nearest wall (or `dir`, R turns it), a straight flight over
 * this bay and the next (a ladder: this bay), one storey. With no storey above there, it brings a small landing floor
 * (owner, 2026-12-05 "Small landing", then "shouldn't have walls or ceiling unless user adds it"; `stairLanding`): the
 * stairwell and the bay it arrives in, no walls, no roof; the rest of that level is drawn with Room or Floor, which
 * joins it. Where the storey above is there already, the stairwell and the arrival bay join it.
 */
export function stairCommand(doc: MapDocument, bx: number, by: number, level: number, kind: BuildingStair['kind'] = 'straight', dir?: Side, library: SetPieceLibrary = builtInSetPieces()): Result<{ command: EditCommand; placement: string; dir: Side; landing: 'new' | 'joins' }> {
  const hit = buildingAt(doc, bx, by, level, library);
  if (!hit) return { error: 'A stair goes in a building: draw a Room first' };
  const { b, storey } = hit;
  const set = new Set(storey.bays);
  const [fx, fy] = hit.bay;
  // (A ladder stands in its one bay against a wall: the first walled side, N, E, S, W.)
  const frameDir = dir ? sideToFrame(b.placement, dir) : kind === 'ladder' ? ladderWall(storey, set, fx, fy) : awayFromWall(storey, set, fx, fy);
  if (!frameDir) return { error: 'No room for a stair here: a flight needs this bay and the next one in the building' };
  const stair: BuildingStair = { kind, bay: bayKey(fx, fy), dir: frameDir, storeys: 1 };
  const taken = new Set((storey.stairs ?? []).flatMap((s) => stairBays(s).map(([x, y]) => bayKey(x, y))));
  // (The stairwell of a stair from below is open: no floor to stand a stair on.)
  const well = stairwells(b.def.building).get(storey.z) ?? new Set<string>();
  for (const [x, y] of stairBays(stair)) {
    if (!set.has(bayKey(x, y))) return { error: 'A flight needs this bay and the next one in the building (R turns it)' };
    if (taken.has(bayKey(x, y))) return { error: 'There is a stair here already' };
    if (well.has(bayKey(x, y))) return { error: 'This is the stairwell of the stair from below: no floor here to stand a stair on' };
  }
  const building = cloneBuilding(b.def.building);
  const st = storeyFor(building, storey.z);
  st.stairs = [...(st.stairs ?? []), stair];
  const up = storeyFor(building, storey.z + 1);
  const landing = stairLanding(storey, stair, stairwells(building).get(storey.z + 1) ?? new Set<string>());
  const fresh = !up.bays.length;
  if (fresh) {
    // A landing floor appears above: the stairwell (open over the flight) and the bay the stair arrives in; no walls.
    up.bays = landing.bays;
    up.edges = landing.edges;
  } else {
    // The top of the flight must land on a floor: the stairwell and the arrival bay join the storey above.
    up.bays = [...new Set([...up.bays, ...landing.bays])];
  }
  const r = writeBuilding(doc, b, building, library);
  return 'error' in r ? r : { command: r.command, placement: r.placement, dir: sideToMap(b.placement, frameDir), landing: fresh ? 'new' : 'joins' };
}

/**
 * The landing a stair brings on the storey above (frame bays; owner, 2026-12-05: "The landing at the top shouldn't have
 * walls or ceiling unless user adds it as design"): its stairwell bays (open, no floor) and the bay it arrives in (a
 * flight: the bay past its top; a ladder: the bay over the wall it stands against), when that bay is over the storey
 * below and not another stairwell, else a bay beside the top of the stairwell (either hand), else beside its bottom.
 * Its floor only: every outline edge left open, as a Floor's (no walls, so no roof either); walls, a roof or a Room
 * joining it are the user's to add.
 */
export function stairLanding(below: Pick<BuildingStorey, 'bays'>, stair: BuildingStair, wellsAbove: ReadonlySet<string> = new Set()): { bays: string[]; edges: Record<string, BuildingEdge> } {
  const under = new Set(below.bays);
  const wellBays = stairBays(stair);
  const wellKeys = new Set(wellBays.map(([x, y]) => bayKey(x, y)));
  const free = (x: number, y: number) => under.has(bayKey(x, y)) && !wellKeys.has(bayKey(x, y)) && !wellsAbove.has(bayKey(x, y));
  const [dx, dy] = SIDE_DIRS[stair.dir];
  const [tx, ty] = wellBays[wellBays.length - 1]!;
  const [bx0, by0] = wellBays[0]!;
  // Where it arrives: straight on past the top, else beside the top (either hand), else beside the bottom.
  const tries: [number, number][] = [
    [tx + dx, ty + dy],
    [tx - dy, ty + dx],
    [tx + dy, ty - dx],
    [bx0 - dy, by0 + dx],
    [bx0 + dy, by0 - dx],
  ];
  const arrival = tries.find(([x, y]) => free(x, y));
  const bays = [...wellKeys, ...(arrival ? [bayKey(arrival[0], arrival[1])] : [])];
  const set = new Set(bays);
  const edges: Record<string, BuildingEdge> = {};
  for (const k of bays) {
    const [x, y] = parseBay(k);
    for (const s of SIDES) {
      const g = gridEdgeOf(x, y, s);
      const key = isOutline(set, g) ? canonicalEdgeKey(set, g) : null;
      if (key) edges[key] = 'open';
    }
  }
  return { bays, edges: sortRecord(edges) };
}

/** The side of bay (x, y) a ladder goes against: the first with a wall (N, E, S, W), else north. */
function ladderWall(storey: BuildingStorey, set: ReadonlySet<string>, x: number, y: number): Side {
  return (['N', 'E', 'S', 'W'] as Side[]).find((s) => edgeAt(storey, set, gridEdgeOf(x, y, s)).style !== 'none') ?? 'N';
}

/** The way a stair from bay (x, y) climbs: away from the nearest wall, with the next bay (and the one after, to step off) in the building. */
function awayFromWall(storey: BuildingStorey, set: ReadonlySet<string>, x: number, y: number): Side | null {
  let best: { s: Side; score: number } | null = null;
  for (const s of ['N', 'E', 'S', 'W'] as Side[]) {
    const [dx, dy] = SIDE_DIRS[s];
    if (!set.has(bayKey(x + dx, y + dy))) continue;
    // A wall behind the bottom step, and floor to step off onto at the top.
    const back = edgeAt(storey, set, gridEdgeOf(x, y, OPPOSITE[s])).style !== 'none' ? 2 : 0;
    const off = set.has(bayKey(x + 2 * dx, y + 2 * dy)) ? 1 : 0;
    const score = back + off;
    if (!best || score > best.score) best = { s, score };
  }
  return best?.s ?? null;
}

// ---------------------------------------------------------------- Erase

/** What the Erase part (and Shift with a part) takes out at a spot: a stair, an opening or inner wall, or a bay. */
export type EraseTarget = { kind: 'bay'; bay: readonly [number, number] } | { kind: 'edge'; edge: MapEdge } | { kind: 'stair'; bay: readonly [number, number] };

export function eraseCommand(doc: MapDocument, target: EraseTarget, level: number, library: SetPieceLibrary = builtInSetPieces()): Result {
  if (target.kind === 'edge') {
    const hit = edgeOn(doc, target.edge, level, library);
    if (!hit) return { error: 'No building wall here' };
    const building = cloneBuilding(hit.b.def.building);
    const st = storeyFor(building, hit.st.z);
    const set = new Set(st.bays);
    const g = gridEdgeOf(hit.bay[0], hit.bay[1], hit.side);
    const key = canonicalEdgeKey(set, g)!;
    const now = st.edges?.[key];
    const edges = { ...(st.edges ?? {}) };
    // An opening goes back to wall; a wall: inner taken out, outer left open.
    if (now !== undefined && now !== 'wall' && now !== 'open') delete edges[key];
    else if (isOutline(set, g)) {
      if (now === 'open') return { error: 'This side is open already' };
      edges[key] = 'open';
    } else if (now === 'wall') delete edges[key];
    else return { error: 'No wall here' };
    st.edges = sortRecord(edges);
    return writeBuilding(doc, hit.b, building, library);
  }
  const hit = buildingAt(doc, target.bay[0], target.bay[1], level, library);
  if (!hit) return { error: 'Nothing of a building here' };
  const building = cloneBuilding(hit.b.def.building);
  const st = storeyFor(building, hit.storey.z);
  const k = bayKey(hit.bay[0], hit.bay[1]);
  const stair = (st.stairs ?? []).find((s) => stairBays(s).some(([x, y]) => bayKey(x, y) === k));
  if (target.kind === 'stair' || stair) {
    if (!stair) return { error: 'No stair here' };
    // Removing the stair refills the floor above (the stairwell is derived).
    st.stairs = (st.stairs ?? []).filter((s) => s !== stair);
    return writeBuilding(doc, hit.b, building, library);
  }
  st.bays = st.bays.filter((x) => x !== k);
  return writeBuilding(doc, hit.b, building, library);
}

// ---------------------------------------------------------------- the building's own settings

/** Change a building's roof (phase 1: Flat with a parapet, or None). */
export function setRoofCommand(doc: MapDocument, placementId: string, roof: BuildingData['roof'], library: SetPieceLibrary = builtInSetPieces()): Result {
  const b = buildingsOn(doc, library).find((x) => x.placement.id === placementId);
  if (!b) return { error: 'Not a building' };
  return writeBuilding(doc, b, { ...cloneBuilding(b.def.building), roof }, library);
}

/** Rename a building (its definition's name: what My set pieces and the outliner call it). */
export function renameBuildingCommand(doc: MapDocument, placementId: string, name: string, library: SetPieceLibrary = builtInSetPieces()): Result {
  const b = buildingsOn(doc, library).find((x) => x.placement.id === placementId);
  if (!b) return { error: 'Not a building' };
  const n = name.trim().slice(0, 60);
  if (!n) return { error: 'A building needs a name' };
  return writeBuilding(doc, { ...b, def: { ...b.def, displayName: n } }, b.def.building, library);
}

// ---------------------------------------------------------------- Convert to parts (question 9a: on request only)

/** Tiles Convert to parts takes: a plain room's walls, openings and floor (no layout, insert, ceiling or corners), on one storey. */
export function convertibleTile(t: TilePlacement, catalog: TileCatalog = coreCatalog): string | null {
  const def = catalog.get(t.tile);
  if (!def) return 'Unknown tile';
  if (def.model || def.category === 'Vertical' || def.solids?.length || def.extraFloors?.length || def.bore) return `${def.displayName} has shapes of its own: phase 1 converts plain rooms (walls, openings and floors)`;
  if (def.cells.some((c) => c[2] !== 0) || !def.floors.includes(0)) return `${def.displayName} isn't one storey with a floor`;
  const o = t.options ?? {};
  if ((o.layout && o.layout !== 'empty') || o.floor || (o.ceiling && o.ceiling !== 'open') || (o.corners && o.corners !== 'square') || (o.facade && o.facade !== 'none')) return 'Room options (layout, floor insert, ceiling, corners, facade) come with phase 2 and 3';
  if (t.glass && Object.keys(t.glass).length) return 'Glazed windows come with phase 3 (a building’s windows are open for now)';
  return null;
}

/**
 * Convert to parts: a plain room tile replaced by a building of its bays (each cell four bays), its sides' styles on
 * the bay edges (a side's style laid out over its two bays, at the bay corner in the side's middle), no roof (a tile has
 * none). The tile's own collision is what the building's parts expand to (packages/shared/test/buildTool.test.ts).
 */
export function convertTileCommand(doc: MapDocument, tileId: string, catalog: TileCatalog = coreCatalog, library: SetPieceLibrary = builtInSetPieces()): Result<{ command: EditCommand; placement: string }> {
  const t = doc.classicStructure.tiles.find((x) => x.id === tileId);
  if (!t) return { error: `no tile ${tileId}` };
  const why = convertibleTile(t, catalog);
  if (why) return { error: why };
  const def = catalog.get(t.tile)!;
  const { cells } = buildOccupancy(doc, catalog);
  // Frame: the tile's own cells, unturned; the placement takes the tile's anchor and turn.
  const bays: string[] = [];
  const edges: Record<string, BuildingStorey['edges'] extends Record<string, infer V> | undefined ? V : never> = {};
  for (const [cx, cy] of def.cells) for (const [ix, iy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) bays.push(bayKey(2 * cx + ix, 2 * cy + iy));
  const set = new Set(bays);
  for (const [cx, cy, cz] of def.cells) {
    for (const s of ['N', 'E', 'S', 'W'] as Side[]) {
      const [rx, ry] = rotateXZ(cx, cy, t.rotation);
      const world = rotateSide(s, t.rotation);
      const style = resolveEdge(cells, t.x + rx, t.y + ry, t.z + cz, world);
      const [dx, dy] = SIDE_DIRS[s];
      const inner = def.cells.some((c) => c[0] === cx + dx && c[1] === cy + dy && c[2] === cz);
      // The side's two bay edges: its first bay (west or south), whose N/S/E/W side it is.
      const first: [number, number] = s === 'N' ? [2 * cx, 2 * cy + 1] : s === 'S' ? [2 * cx, 2 * cy] : s === 'E' ? [2 * cx + 1, 2 * cy] : [2 * cx, 2 * cy];
      const along: [number, number] = s === 'N' || s === 'S' ? [1, 0] : [0, 1];
      const second: [number, number] = [first[0] + along[0], first[1] + along[1]];
      const k1 = canonicalEdgeKey(set, gridEdgeOf(first[0], first[1], s))!;
      const k2 = canonicalEdgeKey(set, gridEdgeOf(second[0], second[1], s))!;
      if (style === 'none') {
        if (!inner) {
          edges[k1] = 'open';
          edges[k2] = 'open';
        }
      } else if (style === 'wall') {
        if (inner) {
          edges[k1] = 'wall';
          edges[k2] = 'wall';
        }
      } else edges[k1] = { style, anchor: 'corner' };
    }
  }
  const building: BuildingData = { roof: 'none', storeys: [tidyStorey({ z: 0, bays, edges })] };
  const id = uniqueDefId(doc, `local.${def.id.replace(/^[a-z]+\./, '').replace(/[^a-z0-9_]/g, '_')}`);
  const sp = buildingDefinition(id, def.displayName, building);
  const placement: SetPiecePlacement = { id: newId('bld'), piece: id, x: t.x, y: t.y, z: t.z, rotation: t.rotation, mirror: false };
  const tryDoc: MapDocument = { ...doc, classicStructure: { ...doc.classicStructure, tiles: doc.classicStructure.tiles.filter((x) => x.id !== t.id) } };
  const r = commandFor(tryDoc, sp, [], [placement], library);
  if ('error' in r) return r;
  return { command: { kind: 'batch', commands: [{ kind: 'removeTiles', tiles: [t] }, r.command] }, placement: placement.id };
}

/** The cell key of a map bay on a level (for tile checks). */
export const bayCellKey = (bx: number, by: number, level: number): string => cellKey(Math.floor(bx / 2), Math.floor(by / 2), level);
