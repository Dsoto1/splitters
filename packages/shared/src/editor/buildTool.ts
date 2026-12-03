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
import { BAY, OPPOSITE, bayKey, buildingDefinition, canonicalEdgeKey, edgeAt, gridEdgeOf, isBuilding, isOutline, openingRefusal, parseBay, rekeyEdges, sortRecord, stairBays } from './building.ts';
import { newId, type EditCommand } from './commands.ts';
import { checkLayout } from './operations.ts';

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

/** The command that writes a building's new choices: its definition re-derived (a copy of its own if others share it). */
function writeBuilding(doc: MapDocument, b: PlacedBuilding, building: BuildingData, library: SetPieceLibrary, placement?: SetPiecePlacement): Result {
  const storeys = building.storeys.filter((s) => s.bays.length).sort((p, q) => p.z - q.z);
  if (!storeys.length) return removeBuilding(doc, b);
  const next: BuildingData = { ...building, storeys: storeys.map(tidyStorey) };
  const shared = (doc.setPieces ?? []).some((p) => p.piece === b.def.id && p.id !== b.placement.id);
  // Phase 1: no linked copies yet (phase 4); a building others share is made unique by the edit.
  const id = shared || !b.def.id.startsWith('local.') ? uniqueDefId(doc, b.def.id) : b.def.id;
  const def = { ...b.def, ...buildingDefinition(id, b.def.displayName, next), packs: b.def.packs, ...(b.def.roles ? { roles: b.def.roles } : {}) };
  const after = { ...(placement ?? b.placement), piece: id };
  return commandFor(doc, def, b.placement, after, library);
}

function commandFor(doc: MapDocument, def: SetPieceDefinition, before: SetPiecePlacement | null, after: SetPiecePlacement, library: SetPieceLibrary): Result {
  const defsBefore = doc.setPieceDefs ?? null;
  const keep = (defsBefore ?? []).filter((d) => d.id !== def.id);
  // The old definition goes once nothing names it.
  const stillUsed = (id: string) => (doc.setPieces ?? []).some((p) => p.piece === id && p.id !== after.id);
  const defsAfter = [...keep.filter((d) => d.id !== before?.piece || before.piece === def.id || stillUsed(d.id)), def];
  const tryDoc: MapDocument = { ...doc, setPieceDefs: defsAfter };
  const check = checkLayout(tryDoc, { setPieces: [after] }, before ? [before.id] : [], coreCatalog, library);
  if (!check.ok) return { error: check.reason };
  const commands: EditCommand[] = [{ kind: 'setSetPieceDefs', before: defsBefore, after: defsAfter }];
  commands.push(before ? { kind: 'updateSetPieces', before: [before], after: [after] } : { kind: 'addSetPieces', setPieces: [after] });
  return { command: { kind: 'batch', commands }, placement: after.id };
}

function removeBuilding(doc: MapDocument, b: PlacedBuilding): Result {
  const defsBefore = doc.setPieceDefs ?? null;
  const used = (doc.setPieces ?? []).some((p) => p.piece === b.def.id && p.id !== b.placement.id);
  const defsAfter = used ? defsBefore : (defsBefore ?? []).filter((d) => d.id !== b.def.id);
  const commands: EditCommand[] = [{ kind: 'removeSetPieces', setPieces: [b.placement] }];
  if (defsAfter !== defsBefore) commands.push({ kind: 'setSetPieceDefs', before: defsBefore, after: defsAfter?.length ? defsAfter : null });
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

/** The building a new set of bays on a level would join: one with a bay on that level next to them, or straight above or below. */
export function buildingToJoin(doc: MapDocument, bays: readonly (readonly [number, number])[], level: number, library?: SetPieceLibrary): PlacedBuilding | null {
  for (const b of buildingsOn(doc, library)) {
    if (b.placement.mirror) continue;
    for (const dz of [0, -1, 1]) {
      const st = storeyAt(b, level + dz);
      if (!st?.bays.length) continue;
      const set = new Set(st.bays);
      for (const [x, y] of bays) {
        const near: [number, number][] = dz === 0 ? (['N', 'E', 'S', 'W'] as Side[]).map((s) => [x + SIDE_DIRS[s][0], y + SIDE_DIRS[s][1]]) : [[x, y]];
        for (const [nx, ny] of near) {
          const f = toFrame(b.placement, nx, ny);
          if (set.has(bayKey(f[0], f[1]))) return b;
        }
      }
    }
  }
  return null;
}

/**
 * Room (drag a rectangle): floor on every bay, walls round the outline (derived), closed (question 3a: no door), the
 * roof or the storey above over it. Floor: the same bays without walls between them and what they join. Joins a building
 * it touches on its storey, or one straight below or above (a storey added to it); else a new building. Refused where
 * it would cut into a building's existing bays, a tile or another set piece.
 */
export function roomCommand(doc: MapDocument, rect: BayRect, level: number, kind: 'room' | 'floor' = 'room', library: SetPieceLibrary = builtInSetPieces()): Result<{ command: EditCommand; placement: string }> {
  const bays = rectBays(rect);
  if (bays.length > 256) return { error: 'Too big: a room is at most 256 bays (16 × 16)' };
  for (const [x, y] of bays) {
    const hit = buildingAt(doc, x, y, level, library);
    if (hit) return { error: `${kind === 'room' ? 'A room' : 'A floor'} can’t cut into ${hit.b.def.displayName}: draw it beside, above or below` };
  }
  const join = buildingToJoin(doc, bays, level, library);
  if (join) {
    const b = cloneBuilding(join.def.building);
    const z = level - join.placement.z;
    const st = storeyFor(b, z);
    const frame = bays.map(([x, y]) => toFrame(join.placement, x, y));
    const before = new Set(st.bays);
    st.bays.push(...frame.map(([x, y]) => bayKey(x, y)));
    {
      // Where its outline meets the building's bays the wall there stays (a stored inner wall; an opening the old
      // outline had there stays an opening, an edge it had left open stays open). A Floor's other sides are open.
      const set = new Set(st.bays);
      const mine = new Set(frame.map(([x, y]) => bayKey(x, y)));
      const edges = { ...(st.edges ?? {}) };
      for (const [x, y] of frame)
        for (const s of ['N', 'E', 'S', 'W'] as Side[]) {
          const n = bayKey(x + SIDE_DIRS[s][0], y + SIDE_DIRS[s][1]);
          if (mine.has(n)) continue;
          const key = canonicalEdgeKey(set, gridEdgeOf(x, y, s));
          if (!key) continue;
          if (!before.has(n)) {
            if (kind === 'floor') edges[key] = 'open';
            continue;
          }
          const old = edgeAt({ edges: st.edges ?? {} }, before, gridEdgeOf(x, y, s));
          if (old.stored && old.style === 'none' && kind === 'floor') continue;
          if (!old.stored || old.style === 'none') edges[key] = 'wall';
        }
      st.edges = edges;
    }
    // Re-key the outline choices the old bays had (an edge between old and new bays changes its name).
    st.edges = rekeyEdges(new Set(st.bays), st.edges);
    const r = writeBuilding(doc, join, b, library);
    return 'error' in r ? r : { command: r.command, placement: join.placement.id };
  }
  // A new building: anchored at the rectangle's south-west bay.
  const minX = Math.min(rect.x0, rect.x1);
  const minY = Math.min(rect.y0, rect.y1);
  const ax = Math.floor((minX - 0) / 2);
  const ay = Math.floor(minY / 2);
  const ox = minX - 2 * ax;
  const oy = minY - 2 * ay;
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
  const building: BuildingData = { roof: 'flat', storeys: [{ z: 0, bays: frameBays, ...(kind === 'floor' ? { edges: sortRecord(open) } : {}) }] };
  const id = uniqueDefId(doc, 'local.building');
  const def = buildingDefinition(id, 'Building', { ...building, storeys: building.storeys.map(tidyStorey) });
  const placement: SetPiecePlacement = { id: newId('bld'), piece: id, x: ax, y: ay, z: level, rotation: 0 as Rotation, mirror: false, ...(ox || oy ? { bay: [ox, oy] as [number, number] } : {}) };
  const r = commandFor(doc, def, null, placement, library);
  return 'error' in r ? r : { command: r.command, placement: placement.id };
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
    const why = openingRefusal(st, g, style, corner);
    if (why) return { error: why };
  }
  const key = canonicalEdgeKey(set, g);
  if (!key) return { error: 'Openings go in a building’s walls' };
  const edges = { ...(st.edges ?? {}) };
  edges[key] = corner ? { style, anchor: 'corner' } : style;
  // The other half of a corner opening is its wall; a choice stored there before goes.
  if (corner) {
    const n = canonicalEdgeKey(set, g.o === 'h' ? { o: 'h', x: g.x + 1, y: g.y } : { o: 'v', x: g.x, y: g.y + 1 });
    if (n && n !== key && edges[n] !== 'wall') delete edges[n];
  }
  st.edges = sortRecord(edges);
  return writeBuilding(doc, hit.b, building, library);
}

// ---------------------------------------------------------------- Stair

/**
 * Stair (click a bay; question 8a): it climbs away from the nearest wall (or `dir`, R turns it), a straight flight over
 * this bay and the next (a ladder: this bay), one storey. The storey above appears over the building's bays if it has
 * none there, and its floor opens over the stair by itself.
 */
export function stairCommand(doc: MapDocument, bx: number, by: number, level: number, kind: BuildingStair['kind'] = 'straight', dir?: Side, library: SetPieceLibrary = builtInSetPieces()): Result<{ command: EditCommand; placement: string; dir: Side }> {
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
  for (const [x, y] of stairBays(stair)) {
    if (!set.has(bayKey(x, y))) return { error: 'A flight needs this bay and the next one in the building (R turns it)' };
    if (taken.has(bayKey(x, y))) return { error: 'There is a stair here already' };
  }
  const building = cloneBuilding(b.def.building);
  const st = storeyFor(building, storey.z);
  st.stairs = [...(st.stairs ?? []), stair];
  const up = storeyFor(building, storey.z + 1);
  if (!up.bays.length) {
    // A storey appears above (the building's bays on this storey): its floor opens over the stair.
    up.bays = [...storey.bays];
  } else {
    // The top of the flight must land on a floor: the bays over it join the storey above.
    const ups = new Set(up.bays);
    for (const [x, y] of stairBays(stair)) ups.add(bayKey(x, y));
    up.bays = [...ups];
  }
  const r = writeBuilding(doc, b, building, library);
  return 'error' in r ? r : { command: r.command, placement: r.placement, dir: sideToMap(b.placement, frameDir) };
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
  const r = commandFor(tryDoc, sp, null, placement, library);
  if ('error' in r) return r;
  return { command: { kind: 'batch', commands: [{ kind: 'removeTiles', tiles: [t] }, r.command] }, placement: placement.id };
}

/** The cell key of a map bay on a level (for tile checks). */
export const bayCellKey = (bx: number, by: number, level: number): string => cellKey(Math.floor(bx / 2), Math.floor(by / 2), level);
