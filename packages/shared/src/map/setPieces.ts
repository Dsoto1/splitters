/**
 * Set pieces (format v27, docs/SET_PIECES_PLAN.md): a carriageway, a skybridge, a bunker cluster, placed as one and
 * made of the ordinary map pieces. A definition (content/setpieces/<family>.json, or a map's own `setPieceDefs`) is a
 * footprint and a list of parts in the piece's own frame: tile placements (cells from the anchor cell, quarter turns,
 * edges, glass, upper floors, room options) and blocks, props, doors, ladders and lights (metres from the anchor
 * cell's centre on its level's floor), with material roles where re-theming should change them. A placement names a
 * piece, its anchor cell and level, its turn, whether it is mirrored and the role pack that themes it.
 *
 * `expandSetPieces` turns every placement into its parts: ordinary tiles and entities appended to the map, with
 * stable ids (`sp_<placement id>_<part index>`), so geometry, collision, navigation, the flicker clipping, level
 * merging, validation, the budgets and the server need no special case. It is pure and deterministic. loadMap expands
 * for play; MapMaker keeps the placements (`forEditing`) and expands them for its view.
 *
 * The transform of a part: mirror (east and west swapped, in place over the footprint: x → W − x, where W is the
 * footprint's least plus greatest dx), then the turn (clockwise quarter turns about the anchor cell), then the move to
 * the anchor. A tile mirrored stays the same tile when it is mirror-symmetric (`tileMirrorAxis`), turned the other
 * way, its anchor moved so it covers the mirrored cells, and its edge, glass and upper-floor keys mirrored (E ↔ W);
 * a piece with an asymmetric tile says `mirror: "none"`. Entities: positions mirrored and turned, yaws negated and
 * turned, a block's roll negated, and an untilted block turned a quarter keeps its yaw with its width and depth
 * swapped (it stays axis-aligned). Props are placed mirrored in position and facing, not in shape.
 */
import { edgesLeftToNeighbours } from '../editor/buildingJoins.ts';
import { isAddress } from '../editor/ownChanges.ts';
import { pieceStanding, sectionTag, sectionsById, wholesOf } from '../editor/buildingSections.ts';
import { SIDES, coreCatalog, type FacadeStone, type LocalBox, type Side, type TileCatalog, type TileDefinition } from './catalog.ts';
import { FACADE_STONE_SKINS, blockBox, boxCorners, cellKey, edgeKey, rotateSide, rotateXZ, type PlayedStones, type PlayedTrim, type WorldBox } from './geometry.ts';
import { doorwaysReversed } from './blockDoorways.ts';
import { BAY, STOREY, bayKey, deriveStored, parseBay, sectionOf, thingParts } from '../editor/building.ts';
import { boardEnds } from '../editor/buildingShapes.ts';
import { MAX_TRIM_PIECES, buildingTrim, shadeTint, type BuildingTrimStyle, type TrimPiece } from '../editor/buildingTrim.ts';
import { facesTurned, wallTrim } from '../editor/wallTrim.ts';
import {
  MAX_TILE_CELL,
  MAX_TILE_LEVEL,
  MapEntity,
  SetPieceDefinition,
  TilePlacement,
  type DoorStyle,
  type MapDocument,
  type Rotation,
  type BreakWalls,
  type SetPieceMaterialRole,
  type SetPiecePart,
  type SetPiecePlacement,
  type SetPieceLookDef,
  type SetPieceRoleValues,
  type SetPieceRoleValuesInput,
  type SurfaceStyle,
  type PostLook,
  type WallFace,
} from './schema.ts';
import { doorMake, doorwayOf, partsMirrored } from './doorMakes.ts';
import { RESOURCE_BUDGETS } from './budgets.ts';
import { BAND_PATTERNS, DEFAULT_METAL, coreMaterials, coreThemes } from './materials.ts';
import type { ValidationIssue } from './validate.ts';
import { shapesGround, structureIssues, withStructureGround } from './structureGround.ts';
import type { StructureGroundCuts } from './terrainCuts.ts';

export type { SetPieceDefinition, SetPiecePlacement };

/** A role pack, or style (content/styles/<id>.json): what each role is in one look, and the themes it is the default for. */
export interface SetPieceRolePack {
  id: string;
  displayName: string;
  /** The Style Pack it goes with, if any (MapMaker's pack picker). */
  stylePack?: string;
  /** Maps in these themes use it for a placement that names no pack. */
  themes: readonly string[];
  roles: SetPieceRoleValues;
  /**
   * (v69; docs/MAPMAKER_DRESS.md section 5) What a Build-tool building in this style takes besides materials, look only:
   * its posts' look, and (step 3.3) `upper`: materials for the storeys above the ground storey (Medieval Village: stone
   * below, timber and plaster above). A storey with a style of its own wears that instead. (Step 3b) `trim`: the look-only
   * trim it gives (editor/buildingTrim.ts: string courses, plinth, skirting, sills, lintels, cornice, pilasters).
   */
  building?: { posts?: PostLook; upper?: SetPieceRoleValues; trim?: BuildingTrimStyle };
}
/** A role pack as the data gives it (tints may be left out). */
export type SetPieceRolePackInput = Omit<SetPieceRolePack, 'roles' | 'building'> & { roles: SetPieceRoleValuesInput; building?: { posts?: PostLook; upper?: SetPieceRoleValuesInput; trim?: BuildingTrimStyle } };

/** The set pieces and role packs an expansion reads (the shipped ones: setPieceLibrary.ts). */
export interface SetPieceLibrary {
  pieces: ReadonlyMap<string, SetPieceDefinition>;
  packs: ReadonlyMap<string, SetPieceRolePack>;
}

/** A look of the player's own (a map's `lookDefs`, or their browser library) as a role pack: the default for no theme. */
export const lookAsPack = (look: SetPieceLookDef): SetPieceRolePack => ({ id: look.id, displayName: look.displayName, themes: [], roles: look.roles, ...(look.building ? { building: look.building } : {}) });

const lookCache = new WeakMap<readonly SetPieceLookDef[], { library: SetPieceLibrary; out: SetPieceLibrary }>();

/**
 * The library with the map's own looks (`lookDefs`, format v47) among its role packs, so a placement that names one is
 * drawn and played in it. A map's look never replaces a shipped pack. No looks: the library as it is.
 */
export function withMapLooks<L extends SetPieceLibrary>(doc: Pick<MapDocument, 'lookDefs'>, library: L): L {
  const looks = doc.lookDefs;
  if (!looks?.length) return library;
  const hit = lookCache.get(looks);
  if (hit?.library === library) return hit.out as L;
  const packs = new Map(library.packs);
  for (const l of looks) if (!packs.has(l.id)) packs.set(l.id, lookAsPack(l));
  const out = { ...library, packs };
  lookCache.set(looks, { library, out });
  return out;
}

/** The grid set pieces are built for: their tiles' parts and their entities' metres assume it. */
export const SET_PIECE_GRID = { cellSize: 8, levelHeight: 4 } as const;
/**
 * The most a map as played holds, its set pieces' parts included (a hard load budget: the map is refused past it): the
 * map schema's own caps. The file's caps count what it stores (a set piece is one entry of `setPieces`, at most 1024,
 * however many parts it has), so the file stays small. The map as played is what the simulation runs (its entity budget,
 * RESOURCE_BUDGETS.entities) and what a joining player's welcome carries: every client loads it again (loadMap), so it
 * must itself be a map the schema takes.
 */
export const SET_PIECE_PLAYED_MAX = { tiles: 4096, entities: RESOURCE_BUDGETS.entities } as const; // entities 8,192 since map format v48

/** The id of a placement's part. */
export const setPiecePartId = (placementId: string, index: number): string => `sp_${placementId}_${index}`;
/** (v66) The id in play of a building's door set on the wall's card (its `ref`): logic names it, whatever the part's index. */
export const setPieceDoorId = (placementId: string, ref: number): string => `sp_${placementId}_d${ref}`;
/** (v80) The id in play of one of a building's own props and lights, by its number (editor/building.ts thingNumbers): the same whatever walls the copy has. */
export const setPieceThingId = (placementId: string, n: number): string => `sp_${placementId}_t${n}`;
/** A set-piece part's id taken apart: its placement and its part index, or (v66) a door's ref, or (v80) a building's own prop's or light's number. Null: not a part's id. */
export function setPiecePartOf(id: string): { placement: string; index: number | null; ref: number | null; thing: number | null } | null {
  const m = /^sp_(.+)_([dt]?)(\d+)$/.exec(id);
  if (!m) return null;
  const n = Number(m[3]);
  return { placement: m[1]!, index: m[2] ? null : n, ref: m[2] === 'd' ? n : null, thing: m[2] === 't' ? n : null };
}

/**
 * The pieces a map can name: the library's, and the map's own (`setPieceDefs`, which never replace a shipped one). A
 * piece of the player's own (`local.`) can be in both, in MapMaker, whose library holds My structures too: the map's
 * version is the one its copies are drawn, played and changed from.
 */
export function piecesFor(doc: Pick<MapDocument, 'setPieceDefs'>, library: SetPieceLibrary): ReadonlyMap<string, SetPieceDefinition> {
  const own = doc.setPieceDefs;
  if (!own?.length) return library.pieces;
  const kept = piecesOf.get(own);
  if (kept?.library === library.pieces) return kept.pieces;
  const out = new Map(library.pieces);
  for (const d of own) if (d.id.startsWith('local.') || !out.has(d.id)) out.set(d.id, d);
  piecesOf.set(own, { library: library.pieces, pieces: out });
  return out;
}

/** A map's list of its own pieces → what piecesFor made of it with a library (an edit in MapMaker asks some dozen times; both lists are replaced, never changed). */
const piecesOf = new WeakMap<readonly SetPieceDefinition[], { library: ReadonlyMap<string, SetPieceDefinition>; pieces: ReadonlyMap<string, SetPieceDefinition> }>();

// ---------------------------------------------------------------- frames

/** W: the footprint's least plus greatest dx. Mirroring takes dx to W − dx, so the piece stays over its own cells. */
export function mirrorWidth(def: Pick<SetPieceDefinition, 'footprint'>): number {
  const xs = def.footprint.cells.map((c) => c[0]);
  return Math.min(...xs) + Math.max(...xs);
}

const MIRROR_SIDE: Record<Side, Side> = { N: 'N', E: 'W', S: 'S', W: 'E' };
type Pose = Pick<SetPiecePlacement, 'x' | 'y' | 'z' | 'rotation' | 'mirror'>;

/** A cell of the piece's frame (dx, dy) on the map's grid. */
export function placeCell(p: Pose, def: Pick<SetPieceDefinition, 'footprint'>, dx: number, dy: number): [number, number] {
  const mx = p.mirror ? mirrorWidth(def) - dx : dx;
  const [rx, ry] = rotateXZ(mx, dy, p.rotation);
  return [p.x + rx, p.y + ry];
}

/** A side of a cell on the map in the piece's own frame (placeCell and placeSide taken back), as an edge key: "dx,dy,dz:S". */
export function pieceSideOf(p: Pose, def: Pick<SetPieceDefinition, 'footprint'>, cell: readonly [number, number, number], side: Side): string {
  const back = ((4 - p.rotation) % 4) as Rotation;
  const [mx, dy] = rotateXZ(cell[0] - p.x, cell[1] - p.y, back);
  const own = rotateSide(side, back);
  return `${(p.mirror ? mirrorWidth(def) - mx : mx) + 0},${dy + 0},${cell[2] - p.z}:${p.mirror ? MIRROR_SIDE[own] : own}`;
}

/** What a placed tile part has of its copy's breakable walls: all of them, or its own among the sides chosen. */
function partBreakWalls(p: SetPiecePlacement, def: SetPieceDefinition, t: TilePlacement, catalog: TileCatalog): BreakWalls | undefined {
  if (!p.breakWalls?.sides) return p.breakWalls && { ...p.breakWalls };
  const { sides, ...rest } = p.breakWalls;
  const chosen = new Set(sides);
  const own: string[] = [];
  for (const c of catalog.get(t.tile)?.cells ?? []) {
    const [cx, cy] = rotateXZ(c[0], c[1], t.rotation);
    for (const s of SIDES) if (chosen.has(pieceSideOf(p, def, [t.x + cx, t.y + cy, t.z + c[2]], rotateSide(s, t.rotation)))) own.push(edgeKey(c, s));
  }
  return own.length ? { sides: own, ...rest } : undefined;
}

/** A side of a cell of the piece's frame, on the map. */
export const placeSide = (p: Pick<SetPiecePlacement, 'rotation' | 'mirror'>, side: Side): Side => rotateSide(p.mirror ? MIRROR_SIDE[side] : side, p.rotation);

const round6 = (v: number) => Math.round(v * 1e6) / 1e6 + 0;
const QUARTER = Math.PI / 2;

/** A yaw in (−π, π], exact on quarter turns, else to a millionth of a radian. */
export function snapYaw(yaw: number): number {
  let y = yaw % (2 * Math.PI);
  if (y > Math.PI) y -= 2 * Math.PI;
  if (y <= -Math.PI) y += 2 * Math.PI;
  const k = Math.round(y / QUARTER);
  if (Math.abs(y - k * QUARTER) < 1e-6) return k === -2 ? Math.PI : k === 0 ? 0 : k * QUARTER;
  return round6(y);
}

/** A point of the piece's frame (metres from the anchor cell's centre on its level's floor) in the map. */
export function placePoint(p: Pose & Pick<SetPiecePlacement, 'bay'> & Partial<Pick<SetPiecePlacement, 'lift'>>, def: Pick<SetPieceDefinition, 'footprint'>, at: readonly [number, number, number]): [number, number, number] {
  const { cellSize, levelHeight } = SET_PIECE_GRID;
  const mx = p.mirror ? mirrorWidth(def) * cellSize - at[0] : at[0];
  const [rx, rz] = rotateXZ(mx, at[2], p.rotation);
  // (v60) A building's half-cell offset: 4 m per bay, east and north, after the turn.
  const [ox, oz] = p.bay ?? [0, 0];
  const bay = cellSize / 2;
  // (v61) A structure's datum stands `lift` metres over its level (docs/STRUCTURE_DESIGNER.md section 7).
  return [round6(p.x * cellSize + rx + ox * bay), round6(p.z * levelHeight + (p.lift ?? 0) + at[1]), round6(p.y * cellSize + rz + oz * bay)];
}

/** A facing of the piece's frame (radians, like an entity's yaw: local +Z toward (sin, cos)) in the map. */
export const placeYaw = (p: Pick<SetPiecePlacement, 'rotation' | 'mirror'>, yaw: number): number => snapYaw((p.mirror ? -yaw : yaw) + p.rotation * QUARTER);

/**
 * Every grid cell a placement claims: its footprint's cells on each of its levels. A building (v60) claims the cells
 * its bays stand in, storey by storey: moved half a cell (`bay`), a bay is in one cell or the next, never both.
 */
export function setPieceFootprint(p: Pose & Pick<SetPiecePlacement, 'bay'>, def: Pick<SetPieceDefinition, 'footprint'> & Partial<Pick<SetPieceDefinition, 'building'>>): [number, number, number][] {
  const out: [number, number, number][] = [];
  const seen = new Set<string>();
  const claim = (x: number, y: number, z: number) => {
    const k = `${x},${y},${z}`;
    if (seen.has(k)) return;
    seen.add(k);
    out.push([x, y, z]);
  };
  if (def.building) {
    const { cellSize } = SET_PIECE_GRID;
    for (const s of def.building.storeys)
      for (const key of s.bays) {
        const [bx, by] = key.split(',').map(Number) as [number, number];
        const [x, , z] = placePoint(p, def, [(bx - 0.5) * (cellSize / 2), 0, (by - 0.5) * (cellSize / 2)]);
        claim(Math.round(x / cellSize), Math.round(z / cellSize), p.z + s.z);
      }
    if (out.length) return out;
  }
  const [l0, l1] = def.footprint.levels;
  // (v60) Moved half a cell east or north, a cell's bays reach into the next cell that way too: it claims both.
  const [ox, oy] = p.bay ?? [0, 0];
  for (const [dx, dy] of def.footprint.cells) {
    const [x0, y0] = placeCell(p, def, dx, dy);
    for (let ix = 0; ix <= ox; ix++) for (let iy = 0; iy <= oy; iy++) for (let dz = Math.min(l0, l1); dz <= Math.max(l0, l1); dz++) claim(x0 + ix, y0 + iy, p.z + dz);
  }
  return out;
}

/**
 * The 4 m bays a building stands in on the map, storey by storey, as "x,y,z" (bay x spans 4x to 4x + 4 m); null: no
 * building, it holds its cells whole. Two buildings may share an 8 m cell as long as no bay is both of theirs: a room
 * drawn half a cell off the grid lies across its cells, and couldn't be set flush against its twin (HALF-CELL-FLUSH).
 */
export function setPieceBays(p: Pose & Pick<SetPiecePlacement, 'bay'>, def: Partial<Pick<SetPieceDefinition, 'building'>> & Pick<SetPieceDefinition, 'footprint'>): Set<string> | null {
  if (!def.building) return null;
  const size = SET_PIECE_GRID.cellSize / 2;
  const out = new Set<string>();
  for (const s of def.building.storeys)
    for (const key of s.bays) {
      const [bx, by] = key.split(',').map(Number) as [number, number];
      const [x, , z] = placePoint(p, def, [(bx - 0.5) * size, 0, (by - 0.5) * size]);
      out.add(`${Math.floor(x / size)},${Math.floor(z / size)},${p.z + s.z}`);
    }
  return out.size ? out : null;
}

/** Whether two placements that claim a cell in common stand clear of each other in it: two buildings with no bay of both. */
export const clearByBays = (a: ReadonlySet<string> | null | undefined, b: ReadonlySet<string> | null | undefined): boolean => !!a && !!b && ![...(a.size < b.size ? a : b)].some((k) => (a.size < b.size ? b : a).has(k));

/** A placement's ports on the map: the cell, level and side where it meets what is built round it. */
export function setPiecePorts(p: Pose, def: Pick<SetPieceDefinition, 'footprint' | 'ports'>): { x: number; y: number; z: number; side: Side; kind: 'door' | 'opening' }[] {
  return def.ports.map((port) => {
    const [x, y] = placeCell(p, def, port.cell[0], port.cell[1]);
    return { x, y, z: p.z + port.level, side: placeSide(p, port.side), kind: port.kind };
  });
}

// ---------------------------------------------------------------- mirror-symmetric tiles

const r4 = (v: number) => Math.round(v * 1e4) / 1e4 + 0;
const boxKey = (b: LocalBox) =>
  [b.min.map(r4).join(','), b.max.map(r4).join(','), r4(b.yaw ?? 0), r4(b.pitch ?? 0), r4(b.roll ?? 0), b.kind ?? 'solid', b.surface ? `${b.surface.material}|${b.surface.tint ?? '-'}` : '-'].join(' ');
/** The box mirrored across x = axis (metres). */
const mirrorBox = (b: LocalBox, axis: number): LocalBox => ({
  ...b,
  min: [2 * axis - b.max[0], b.min[1], b.min[2]],
  max: [2 * axis - b.min[0], b.max[1], b.max[2]],
  ...(b.yaw ? { yaw: -b.yaw } : {}),
  ...(b.roll ? { roll: -b.roll } : {}),
});
const sameBag = (a: readonly string[], b: readonly string[]) => a.length === b.length && [...a].sort().join('\n') === [...b].sort().join('\n');

const mirrorAxes = new WeakMap<TileDefinition, number | null>();
/**
 * A tile that is its own mirror image (east and west swapped) about the line x = a2 / 2 cells of its own frame:
 * returns a2, an integer (its cells' least plus greatest dx); null when it isn't (stairs climbing one way, a tile
 * drawn from a model). Its cells, ports, default edges and parts must all mirror onto themselves.
 */
export function tileMirrorAxis(def: TileDefinition): number | null {
  const known = mirrorAxes.get(def);
  if (known !== undefined) return known;
  const result = ((): number | null => {
    if (def.model) return null;
    const xs = def.cells.map((c) => c[0]);
    const a2 = Math.min(...xs) + Math.max(...xs);
    const cell = (c: readonly number[]) => `${c[0]},${c[1]},${c[2]}`;
    if (!sameBag(def.cells.map(cell), def.cells.map((c) => cell([a2 - c[0]!, c[1]!, c[2]!])))) return null;
    const port = (p: TileDefinition['ports'][number], m: boolean) => {
      const [cx, cy] = p.cell ?? [0, 0];
      return `${m ? MIRROR_SIDE[p.side] : p.side} ${p.level} ${m ? a2 - cx : cx},${cy}`;
    };
    if (!sameBag(def.ports.map((p) => port(p, false)), def.ports.map((p) => port(p, true)))) return null;
    const edges = Object.entries(def.edgeDefaults ?? {});
    const edge = ([k, v]: [string, string], m: boolean) => {
      if (!m) return `${k}=${v}`;
      const [c, s] = k.split(':') as [string, Side];
      const [x, y, z] = c.split(',').map(Number) as [number, number, number];
      return `${a2 - x},${y},${z}:${MIRROR_SIDE[s]}=${v}`;
    };
    if (!sameBag(edges.map((e) => edge(e, false)), edges.map((e) => edge(e, true)))) return null;
    const axis = (a2 * SET_PIECE_GRID.cellSize) / 2;
    for (const list of [def.solids ?? [], def.extraFloors ?? []]) {
      if (!sameBag(list.map(boxKey), list.map((b) => boxKey(mirrorBox(b, axis))))) return null;
    }
    return a2;
  })();
  mirrorAxes.set(def, result);
  return result;
}

const DIAGONAL_SIDE: Record<Side, Side> = { N: 'E', E: 'N', S: 'W', W: 'S' };
const diagonalAxes = new WeakMap<TileDefinition, boolean>();
/** A box's corners, each rounded to the millimetre, sorted: two boxes built different ways compare as shapes. */
const cornerKey = (corners: readonly (readonly number[])[]) =>
  corners
    .map((c) => c.map((v) => (Math.round(v * 1000) / 1000 + 0).toFixed(3)).join(','))
    .sort()
    .join(' ');
const boxShape = (b: LocalBox, swap: boolean) => {
  const corners = boxCorners({ ...b, min: [...b.min], max: [...b.max] }).map(([x, y, z]) => (swap ? [z, y, x] : [x, y, z]));
  return `${cornerKey(corners)} ${b.kind ?? 'solid'} ${b.paint ?? '-'} ${b.surface ? `${b.surface.material}|${b.surface.tint ?? '-'}` : '-'}`;
};
/**
 * A tile that is its own mirror image across the diagonal x = z through its anchor cell's centre (north and east
 * swapped: the Arena Corner tiles, octagon phase 2): its cells, ports, default edges and boxes all map onto themselves.
 * Mirrored (east and west swapped) such a tile is the same tile turned: x → −x is the diagonal mirror and then three
 * quarter turns, so a mirrored set piece places it turned (3 − r) at its mirrored anchor. Boxes compare by their
 * corners (to the millimetre), so turned and tilted boxes count too.
 */
export function tileDiagonalMirror(def: TileDefinition): boolean {
  const known = diagonalAxes.get(def);
  if (known !== undefined) return known;
  const result = ((): boolean => {
    if (def.model) return false;
    const cell = (c: readonly number[]) => `${c[0]},${c[1]},${c[2]}`;
    if (!sameBag(def.cells.map(cell), def.cells.map((c) => cell([c[1]!, c[0]!, c[2]!])))) return false;
    const port = (p: TileDefinition['ports'][number], m: boolean) => {
      const [cx, cy] = p.cell ?? [0, 0];
      return m ? `${DIAGONAL_SIDE[p.side]} ${p.level} ${cy},${cx}` : `${p.side} ${p.level} ${cx},${cy}`;
    };
    if (!sameBag(def.ports.map((p) => port(p, false)), def.ports.map((p) => port(p, true)))) return false;
    const edges = Object.entries(def.edgeDefaults ?? {});
    if (!sameBag(edges.map(([k, v]) => `${k}=${v}`), edges.map(([k, v]) => `${diagonalKey(k)}=${v}`))) return false;
    for (const list of [def.solids ?? [], def.extraFloors ?? []]) {
      if (!sameBag(list.map((b) => boxShape(b, false)), list.map((b) => boxShape(b, true)))) return false;
    }
    return true;
  })();
  diagonalAxes.set(def, result);
  return result;
}

/** A tile-frame key ("dx,dy,dz" or "dx,dy,dz:S") mirrored across the tile's diagonal (dx and dy swapped, N ↔ E, S ↔ W). */
function diagonalKey(key: string): string {
  const [c, s] = key.split(':') as [string, Side | undefined];
  const [x, y, z] = c.split(',').map(Number) as [number, number, number];
  const cell = `${y},${x},${z}`;
  return s ? `${cell}:${DIAGONAL_SIDE[s]}` : cell;
}

const mirrorProblems = new WeakMap<SetPieceDefinition, string | null>();
/**
 * Why a piece can't be placed mirrored, or null when it can: every tile in it must be its own mirror image
 * (tileMirrorAxis), or it would need a mirrored twin no tile has. Room layouts and the broken wall's hole are drawn
 * as they are (not mirrored): they are still whole, just not a mirror image.
 */
export function setPieceMirrorProblem(def: SetPieceDefinition, catalog: TileCatalog = coreCatalog): string | null {
  const known = catalog === coreCatalog ? mirrorProblems.get(def) : undefined;
  if (known !== undefined) return known;
  let out: string | null = null;
  for (const part of def.parts) {
    if (part.kind !== 'tile') continue;
    const t = catalog.get(part.tile);
    if (!t) out = `${part.tile} is not a tile`;
    else if (tileMirrorAxis(t) === null && !tileDiagonalMirror(t)) out = `${t.displayName} (${t.id}) isn't its own mirror image`;
    if (out) break;
  }
  if (catalog === coreCatalog) mirrorProblems.set(def, out);
  return out;
}

/** A tile-frame key ("dx,dy,dz" or "dx,dy,dz:S") of a tile mirrored about its axis a2. */
function mirrorKey(key: string, a2: number): string {
  const [c, s] = key.split(':') as [string, Side | undefined];
  const [x, y, z] = c.split(',').map(Number) as [number, number, number];
  const cell = `${a2 - x + 0},${y},${z}`;
  return s ? `${cell}:${MIRROR_SIDE[s]}` : cell;
}

// ---------------------------------------------------------------- roles

/**
 * Which slot of the map's theme paints a material role no pack gives (the part's surface is then left as the theme's).
 * Metal is the `metal` slot (the theme's metal, else iron: bars and railings), never `solids`, which can be brick.
 */
export const ROLE_THEME_SLOT: Record<SetPieceMaterialRole, 'walls' | 'trim' | 'floor' | 'roof' | 'solids' | 'metal'> = { stone: 'walls', trim: 'trim', floor: 'floor', paving: 'floor', roof: 'roof', wood: 'solids', metal: 'metal' };

/** The role pack a placement is themed by: its own, else (v69) its building's style, else the one for the map's theme (null: the theme's own look). */
export function placementPack(p: Pick<SetPiecePlacement, 'pack'>, theme: string, library: Pick<SetPieceLibrary, 'packs'>, def?: { building?: { style?: string } }): SetPieceRolePack | null {
  if (p.pack) return library.packs.get(p.pack) ?? null;
  // (v69) A building's own style, where the copy names none.
  if (def?.building?.style) return library.packs.get(def.building.style) ?? null;
  for (const pack of library.packs.values()) if (pack.themes.includes(theme)) return pack;
  return null;
}

/** What a role is for one placement: its override, else its building's, its storey's style's, its pack's, else the piece's own (undefined: the theme's). */
function roleValue<K extends keyof SetPieceRoleValues>(role: K, p: SetPiecePlacement, def: SetPieceDefinition, pack: SetPieceRolePack | null, storey?: SetPieceRolePack | null): SetPieceRoleValues[K] | undefined {
  // (v69; docs/MAPMAKER_DRESS.md "three words, one ladder") the copy's own, the structure's Materials, its storey's
  // style, the style, the piece's own.
  return p.overrides?.roles?.[role] ?? def.building?.roles?.[role] ?? storey?.roles[role] ?? pack?.roles[role] ?? def.roles?.[role];
}

// ---------------------------------------------------------------- options

/** Every option of a piece as a placement has it: its own value where that is one of the choices, else the first. */
export function placementOptions(p: Pick<SetPiecePlacement, 'overrides'>, def: Pick<SetPieceDefinition, 'options'>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const o of def.options ?? []) {
    const v = p.overrides?.options?.[o.name];
    out[o.name] = v !== undefined && o.choices.some((c) => c.value === v) ? v : o.choices[0]!.value;
  }
  return out;
}

/** The wall stone its rooms' Collegiate facade has, where a choice of its options gives one (`facadeStone`; "Stone outside" on St. Jasper's halls). */
export function facadeStoneOf(p: Pick<SetPiecePlacement, 'overrides'>, def: Pick<SetPieceDefinition, 'options'>): FacadeStone | undefined {
  if (!def.options?.some((o) => o.choices.some((c) => c.facadeStone))) return undefined;
  const now = placementOptions(p, def);
  for (const o of def.options) {
    const stone = o.choices.find((c) => c.value === now[o.name])?.facadeStone;
    if (stone) return stone;
  }
  return undefined;
}

/** The options a placement sets that its piece hasn't got, or to a choice it doesn't offer (a newer game's): it is drawn with the first choice, and keeps them. */
export function oddOptions(p: Pick<SetPiecePlacement, 'overrides'>, def: Pick<SetPieceDefinition, 'options'>): [name: string, value: string][] {
  return Object.entries(p.overrides?.options ?? {}).filter(([k, v]) => !def.options?.some((o) => o.name === k && o.choices.some((c) => c.value === v)));
}

/**
 * A placement about to become ordinary parts (Explode, Save as set piece). A map file can't say a facade has another stone, so a copy that has one goes
 * back to the first choice whole, front and tower alike, and `note` says so. It says so too of a choice this game doesn't know, which only the set piece holds.
 */
export function withStorableFront(p: SetPiecePlacement, def: SetPieceDefinition): { placement: SetPiecePlacement; note?: string } {
  const odd = oddOptions(p, def);
  const notes = odd.length ? [`Its choice ${odd.map(([k, v]) => `${k} "${v}"`).join(', ')} is lost: this game doesn't know it, and only the set piece keeps it`] : [];
  if (!facadeStoneOf(p, def)) return { placement: p, ...(notes.length ? { note: notes[0] } : {}) };
  const options = { ...p.overrides?.options };
  const now = placementOptions(p, def);
  for (const o of def.options ?? []) {
    const chosen = o.choices.find((c) => c.value === now[o.name]);
    if (!chosen?.facadeStone) continue;
    delete options[o.name];
    notes.unshift(`Its front goes back from ${chosen.label.toLowerCase()} to ${o.choices[0]!.label.toLowerCase()}: only the set piece can have ${chosen.label.toLowerCase()}`);
  }
  return { placement: { ...p, overrides: { ...p.overrides, options } }, ...(notes.length ? { note: notes.join('. ') } : {}) };
}

/** What a copy exploded, or a building saved among other things, loses of what is drawn on it: its style's trim is a set piece's alone (setPieceTrim). */
export function trimLost(p: SetPiecePlacement, def: SetPieceDefinition, theme: string, library: Pick<SetPieceLibrary, 'packs'>): string | undefined {
  return setPieceTrim(p, def, theme, library).length ? 'The trim of its style (its band, cornice and such) goes: only a set piece’s walls wear it' : undefined;
}

/** Whether a part is in the piece with these options (its `when` all met: the value, or one of a list; a part without one always is). */
export function partInPlay(part: { when?: Record<string, string | readonly string[]> }, options: Readonly<Record<string, string>>): boolean {
  if (!part.when) return true;
  // A list: the part is in for any of those choices.
  for (const [k, v] of Object.entries(part.when)) if (typeof v === 'string' ? options[k] !== v : !v.includes(options[k]!)) return false;
  return true;
}

// ---------------------------------------------------------------- expansion

/**
 * How one placement resolves its parts' material roles: the pack it is themed by, a storey's pack (its style, else its
 * style's upper rule), and a part's material (a role, with the storey it names, through the ladder; else as given).
 */
function placementLooks(p: SetPiecePlacement, def: SetPieceDefinition, theme: string, library: Pick<SetPieceLibrary, 'packs'>) {
  const pack = placementPack(p, theme, library, def);
  // (LONG-BUILDING: a section's storeys count from its own datum, the style's from the building's ground.)
  const up = sectionTag(def)?.up ?? 0;
  // (v69) A storey's style gives its parts' roles over the structure's style; a copy in a look of its own wears that.
  // (Step 3.3) A storey above the ground with no style of its own wears its style's `upper` rule, then the style.
  const storeyPack = (z: number | undefined): SetPieceRolePack | null => {
    if (z === undefined) return null;
    const id = p.pack ? undefined : def.building?.storeys.find((s) => s.z === z)?.style;
    if (id) return library.packs.get(id) ?? null;
    const upper = z + up > 0 ? pack?.building?.upper : undefined;
    return upper ? { ...pack!, roles: upper } : null;
  };
  // Metal no look gives is the theme's metal, else iron (ROLE_THEME_SLOT), never the theme's solids (which can be brick).
  const metal = (): SurfaceStyle => {
    const m = coreThemes.get(theme)?.slots.metal;
    return { material: m?.material ?? DEFAULT_METAL, tint: m?.tint ?? null };
  };
  // A building's parts (v60; a piece with `building`, or of the `building` family, as its parts alone say) are blocks: a role no look gives is the theme's own slot for it (stone: walls, floor: floor,
  // roof: roof), as a tile's surfaces are, never the theme's solids every other block wears.
  const themed = (role: SetPieceMaterialRole): SurfaceStyle | undefined => {
    if (role === 'metal') return metal();
    if (!def.building && def.family !== 'building') return undefined;
    // An unpainted roof looks like the floor, as a tile's roof does (map/surfaces.ts).
    const slot = ROLE_THEME_SLOT[role];
    const m = coreThemes.get(theme)?.slots[slot === 'roof' ? 'floor' : slot];
    return m ? { material: m.material, tint: m.tint ?? null } : undefined;
  };
  const material = (v: SurfaceStyle | { role: SetPieceMaterialRole; storey?: number }): SurfaceStyle | undefined => ('role' in v ? (roleValue(v.role, p, def, pack, storeyPack(v.storey)) ?? themed(v.role)) : v);
  return { pack, storeyPack, material };
}

/**
 * The look a copy holds of its own for a material role, on the storey its part names: its Materials, else its own style's
 * (`pack`: "Keep current look", maps from before v69) where the building's Materials don't cover that. Undefined: what
 * shows there is the building's or the theme's.
 */
export function copyLook(p: SetPiecePlacement, def: SetPieceDefinition, v: { role: SetPieceMaterialRole; storey?: number }, library: Pick<SetPieceLibrary, 'packs'>): SurfaceStyle | undefined {
  const own = p.overrides?.roles?.[v.role];
  if (own || !p.pack || def.building?.roles?.[v.role]) return own;
  const { pack, storeyPack } = placementLooks(p, def, '', library);
  return storeyPack(v.storey)?.roles[v.role] ?? pack?.roles[v.role];
}

/**
 * The option of a built-in piece with doors that says how they open: `near` (its first choice, as every copy placed before
 * 2026-12-30: they open as one walks up) or `hand` (Use opens and shuts them). MapMaker gives a new copy `hand`
 * (editor/setPieceEdit.ts): the maps there were keep what they have. Its effect is on the doors here, not on which parts are in play.
 */
export const DOORS_OPEN = 'doorsOpen';
/** A piece's door made to open by itself, whatever its copy says: a sliding part (a sensor door), and a blast or vault door, also where the look gives it. */
const opensItself = (part: string | { role: 'door' } | undefined, drawn: DoorStyle | undefined): boolean => part === 'sliding' || drawn === 'blast' || drawn === 'vault';

/** A placement's parts as ordinary map pieces (hidden ones left out), in the map's frame, ids `sp_<id>_<index>` (a building's own props and lights, v80, and its named doors by numbers of their own). */
export function setPieceParts(p: SetPiecePlacement, def: SetPieceDefinition, theme: string, library: Pick<SetPieceLibrary, 'packs'>, catalog: TileCatalog = coreCatalog): { tiles: TilePlacement[]; entities: MapEntity[] } {
  const { pack, material } = placementLooks(p, def, theme, library);
  // (By number. What a copy leaves out by address, v80, `def` is made without already: editor/ownChanges.ts.)
  const hidden = new Set(p.overrides?.hide ?? []);
  // The look's door, for a door part that leaves its kind to it. In a building such a door stands in the square doorway
  // (an arched doorway's door says so itself: editor/building.ts DOOR_LEAF), so a look whose door is the Arched door
  // gives its square sibling there, the Oak door: a leaf never stands taller than its doorway.
  const lookDoor = (): DoorStyle | undefined => {
    const d = roleValue('door', p, def, pack);
    return d && (def.building || def.family === 'building') && doorwayOf(d) !== 'door' ? 'oak' : d;
  };
  const glass = (v: string | { role: 'glass' }): 'breakable' | 'reinforced' | undefined => {
    const k = typeof v === 'string' ? v : roleValue('glass', p, def, pack);
    return k === 'breakable' || k === 'reinforced' ? k : undefined;
  };
  const tiles: TilePlacement[] = [];
  const entities: MapEntity[] = [];
  const options = placementOptions(p, def);
  const things = thingParts(def);
  // The front's own stone (an option's choice) on the piece's blocks that take the style's stone: a tower's walls and merlons. Rooms' inside walls keep the style's.
  const front = facadeStoneOf(p, def);
  const blockMaterial: typeof material = front ? (v) => ('role' in v && v.role === 'stone' ? { material: FACADE_STONE_SKINS[front].skin, tint: FACADE_STONE_SKINS[front].tint } : material(v)) : material;
  def.parts.forEach((part, i) => {
    if (hidden.has(i) || !partInPlay(part, options)) return;
    const thing = things.get(i);
    const id = thing === undefined ? setPiecePartId(p.id, i) : setPieceThingId(p.id, thing);
    // Paint on this one part (format v41) wins over its role and the look: a tile part's surfaces, a block's material.
    const paint = p.overrides?.paint?.[String(i)];
    // Through the map schema: each part as a map file would hold it (its fields in the schema's order).
    if (part.kind === 'tile') {
      const t = placeTilePart(p, def, part, id, material, glass, (v) => (typeof v === 'string' ? v : roleValue('facade', p, def, pack)), catalog);
      // The placement's material family (format v44): a tunnel part that comes in it is drawn in it (as a placed tile's
      // `family`); a part already in it, or one that doesn't come in it, is left as it is.
      if (p.family) {
        const own = catalog.get(t.tile)?.familyOf;
        if (own && own.family !== p.family && catalog.familiesOf(t.tile).some((d) => d.familyOf!.family === p.family)) t.family = p.family;
        else if (own && own.family === p.family) delete t.family;
      }
      // Breakable walls (format v54): every wall of every tile part, or those the placement names.
      const breaks = partBreakWalls(p, def, t, catalog);
      if (breaks) t.breakWalls = breaks;
      if (paint && !('material' in paint)) {
        const s = { ...t.surfaces };
        for (const [slot, v] of Object.entries(paint) as [keyof typeof s, SurfaceStyle | undefined][]) if (v) s[slot] = { material: v.material, tint: v.tint ?? null };
        if (Object.keys(s).length) t.surfaces = s;
      }
      tiles.push(TilePlacement.parse(t));
    } else {
      const e = placeEntityPart(p, def, part, id, blockMaterial, glass, (v) => (typeof v === 'string' ? v : lookDoor()));
      if (paint && 'material' in paint && e.kind === 'block' && !e.glass) {
        e.material = paint.material;
        e.tint = paint.tint ?? null;
      }
      // The frames of its openings, where the copy (or its look) keeps them in one of their own.
      const frames = e.kind === 'block' && e.doorways && !e.frames ? roleValue('frames', p, def, pack) : undefined;
      if (frames && e.kind === 'block') e.frames = { material: frames.material, tint: frames.tint ?? null };
      // How the copy's doors open: by hand where it says so, but for the doors made to open by themselves.
      if (e.kind === 'door' && part.kind === 'door' && options[DOORS_OPEN] === 'hand' && !opensItself(part.style, e.style)) e.auto = false;
      entities.push(MapEntity.parse(e));
    }
  });
  return { tiles, entities };
}

type Resolve<V, R> = (v: V) => R | undefined;

function placeTilePart(
  p: SetPiecePlacement,
  def: SetPieceDefinition,
  part: Extract<SetPiecePart, { kind: 'tile' }>,
  id: string,
  material: Resolve<SurfaceStyle | { role: SetPieceMaterialRole }, SurfaceStyle>,
  glass: Resolve<string | { role: 'glass' }, 'breakable' | 'reinforced'>,
  facade: Resolve<string | { role: 'facade' }, string>,
  catalog: TileCatalog,
): TilePlacement {
  const { kind: _k, when: _w, surfaces, glass: glassIn, options, edges, upperFloors, x, y, z, rotation, tile } = part;
  void _k;
  void _w;
  let ax = x;
  let ay = y;
  let rot: number = rotation;
  let key = (k: string) => k;
  if (p.mirror) {
    // The tile mirrored onto itself (tileMirrorAxis; definitions that need it are checked to have it), turned the
    // other way, its anchor moved so it covers the mirrored cells.
    const tileDef = catalog.get(tile);
    const a2 = tileDef ? tileMirrorAxis(tileDef) : null;
    if (a2 === null && tileDef && tileDiagonalMirror(tileDef)) {
      // Its own mirror across its diagonal: east and west swapped is that mirror and three quarter turns, about its
      // anchor cell, so it stays on the mirrored cells turned 3 − r.
      rot = (7 - rotation) % 4;
      ax = mirrorWidth(def) - x;
      key = diagonalKey;
    } else {
      rot = (4 - rotation) % 4;
      const [sx, sy] = rotateXZ(a2 ?? 0, 0, rot);
      ax = mirrorWidth(def) - x - sx;
      ay = y - sy;
      key = (k: string) => mirrorKey(k, a2 ?? 0);
    }
  }
  const [rx, ry] = rotateXZ(ax, ay, p.rotation);
  const out: TilePlacement = { id, tile, x: p.x + rx, y: p.y + ry, z: p.z + z, rotation: ((rot + p.rotation) % 4) as Rotation };
  if (surfaces) {
    const s: NonNullable<TilePlacement['surfaces']> = {};
    for (const [slot, v] of Object.entries(surfaces) as [keyof typeof surfaces, SurfaceStyle | { role: SetPieceMaterialRole }][]) {
      const m = v && material(v);
      if (m) s[slot] = { material: m.material, tint: m.tint ?? null };
    }
    if (Object.keys(s).length) out.surfaces = s;
  }
  if (edges && Object.keys(edges).length) out.edges = Object.fromEntries(Object.entries(edges).map(([k, v]) => [key(k), v] as const).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  if (glassIn) {
    const g = Object.entries(glassIn).flatMap(([k, v]) => {
      const kind = glass(v);
      return kind ? [[key(k), kind] as const] : [];
    });
    if (g.length) out.glass = Object.fromEntries(g.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  }
  if (upperFloors?.length) out.upperFloors = upperFloors.map(key).sort();
  if (options) {
    const { facade: f, ...rest } = options;
    const o: NonNullable<TilePlacement['options']> = { ...rest };
    const look = f !== undefined ? facade(f) : undefined;
    if (look) o.facade = look as NonNullable<TilePlacement['options']>['facade'];
    if (Object.keys(o).length) out.options = o;
  }
  return out;
}

/**
 * Whether a wall's long side (map/blockDoorways.ts blockRun: +x, or +z on a block deeper than wide) runs the other way
 * once its piece is turned and mirrored: half a turn gives the same box, a quarter turn swaps its width and depth.
 */
function runReversed(size: readonly [number, number, number], p: Pick<SetPiecePlacement, 'rotation' | 'mirror'>): boolean {
  const alongX = size[0] >= size[2];
  const turned = alongX ? p.rotation === 1 || p.rotation === 2 : p.rotation === 2 || p.rotation === 3;
  return alongX && p.mirror ? !turned : turned;
}

function placeEntityPart(
  p: SetPiecePlacement,
  def: SetPieceDefinition,
  partIn: Exclude<SetPiecePart, { kind: 'tile' }>,
  id: string,
  material: Resolve<SurfaceStyle | { role: SetPieceMaterialRole }, SurfaceStyle>,
  glass: Resolve<string | { role: 'glass' }, 'breakable' | 'reinforced'>,
  doorStyle: Resolve<string | { role: 'door' }, string>,
): MapEntity {
  const { when: _w, ...part } = partIn;
  void _w;
  const position = placePoint(p, def, part.position);
  const yaw = placeYaw(p, 'yaw' in part ? part.yaw : 0);
  if (part.kind === 'block') {
    // (A wall's mark says what its style draws on it: markedWallTrim; the block in play is the same block.)
    const { material: m, glass: g, tint, size, pitch, roll, wall: _wall, ...rest } = part;
    void _wall;
    const surface = m === null ? undefined : typeof m === 'string' ? { material: m, tint: null } : material(m);
    const tilted = !!(pitch || roll);
    const r = p.rotation % 2 === 1;
    // An untilted block turned a quarter keeps its yaw with width and depth swapped: it stays as it was drawn.
    const block: Extract<MapEntity, { kind: 'block' }> = {
      ...rest,
      id,
      position,
      size: !tilted && r ? [size[2], size[1], size[0]] : [size[0], size[1], size[2]],
      yaw: tilted ? yaw : snapYaw(p.mirror ? -part.yaw : part.yaw),
      material: surface?.material ?? null,
      tint: tint ?? surface?.tint ?? null,
      ...(pitch ? { pitch } : {}),
      ...(roll ? { roll: p.mirror ? -roll : roll } : {}),
    };
    if (block.doorways && runReversed(size, p)) block.doorways = doorwaysReversed(block.doorways);
    const kind = g === undefined ? undefined : glass(g);
    if (kind) block.glass = kind;
    else delete block.glass;
    return block;
  }
  if (part.kind === 'water') {
    // A box of water: no yaw of its own, its size turned with the piece as a block's is.
    const r = p.rotation % 2 === 1;
    const { size, ...rest } = part;
    return { ...rest, id, position, size: r ? [size[2], size[1], size[0]] : [size[0], size[1], size[2]] };
  }
  if (part.kind === 'door') {
    // (v66) A door set on the wall's card keeps its id whatever else in the building changes: `sp_<placement>_d<ref>`.
    const { style, ref, ...rest } = part;
    const s = style === undefined ? undefined : doorStyle(style);
    const door: Extract<MapEntity, { kind: 'door' }> = { ...rest, id: ref ? setPieceDoorId(p.id, ref) : id, position, yaw };
    if (s) door.style = s as NonNullable<typeof door.style>;
    if (p.mirror && doorMake(door.style)) door.parts = partsMirrored(door);
    return door;
  }
  if (part.kind === 'prop') {
    // A one-sided prop mirrored is its twin (schema SetPiecePart, `mirrorModel`).
    const { mirrorModel, ...rest } = part;
    return { ...rest, ...(p.mirror && mirrorModel ? { model: mirrorModel } : {}), id, position, yaw } as MapEntity;
  }
  return { ...part, id, position, yaw } as MapEntity;
}

/** The most trim boxes a map as played carries (map/validate.ts reads no more back from a welcome). */
export const MAX_PLAYED_TRIM = 16384;

/**
 * (MapMaker 3b, docs/MAPMAKER_DRESS.md) A building copy's trim in the map's frame: what its style (a storey's, where
 * it has one of its own) gives under `building.trim` (editor/buildingTrim.ts), each box in its look's material (a role
 * through the same ladder as the building's parts), as `trim` boxes: drawn only, never in collision or the navmesh.
 * Ids: the part each dresses (`sp_<placement>_<index>`), so MapMaker levels and focuses them with it. None for a kit
 * piece, or a building whose styles give no trim. `left`: the walls it leaves to neighbours (as its parts were derived);
 * `shared`: its outline edges with another building beyond.
 */
export function setPieceTrim(p: SetPiecePlacement, def: SetPieceDefinition, theme: string, library: Pick<SetPieceLibrary, 'packs'>, left?: ReadonlyMap<number, ReadonlySet<string>>, shared?: ReadonlyMap<number, ReadonlySet<string>>): WorldBox[] {
  const b = def.building;
  if (!b) return markedWallTrim(p, def, theme, library);
  const { pack, material } = placementLooks(p, def, theme, library);
  const trimOf = (z: number): BuildingTrimStyle | undefined => {
    const own = p.pack ? undefined : b.storeys.find((s) => s.z === z)?.style;
    return own ? library.packs.get(own)?.building?.trim : pack?.building?.trim;
  };
  if (!b.storeys.some((s) => s.bays.length && trimOf(s.z))) return [];
  const section = sectionOf(def);
  if (section) {
    // (LONG-BUILDING) A section's: of the trim of the building round it, what dresses its own parts.
    const { whole, d, index, up, dx, dy, low } = section;
    const at = new Map(index.map((w, i) => [w, i] as const));
    const beside = shared && new Map([...shared].map(([z, keys]) => [z + up, new Set([...keys].map((k) => { const [x, y] = parseBay(k.slice(1)); return `${k[0]}${bayKey(x + dx, y + dy)}`; }))] as const));
    const hidden = new Set(p.overrides?.hide ?? []);
    return buildingTrim(whole, d, (z) => trimOf(z - up), beside, low).slice(0, MAX_TRIM_PIECES).flatMap((t) => {
      const i = at.get(t.part);
      if (i === undefined || hidden.has(i)) return [];
      const [x, y, z] = t.block.position;
      const m = t.block.material;
      const block = { ...t.block, position: [round6(x - dx * BAY), round6(y - up * STOREY), round6(z - dy * BAY)] as [number, number, number], ...(m && typeof m === 'object' && m.storey !== undefined ? { material: { ...m, storey: m.storey - up } } : {}) };
      return trimBox(p, def, { ...t, block, ...(t.texFoot !== undefined ? { texFoot: t.texFoot - up * STOREY } : {}) }, setPiecePartId(p.id, i), material) ?? [];
    });
  }
  const { d } = deriveStored(def.parts, b, left);
  // (A copy's parts as stored match what derivation makes now, but for a map older than the rules: then the trim takes
  // the piece's first part's id.)
  const same = d.parts.length === def.parts.length;
  const hidden = new Set(p.overrides?.hide ?? []);
  const out: WorldBox[] = [];
  for (const t of buildingTrim(b, d, trimOf, shared).slice(0, MAX_TRIM_PIECES)) {
    if (same && hidden.has(t.part)) continue;
    const box = trimBox(p, def, t, setPiecePartId(p.id, same ? t.part : 0), material);
    if (box) out.push(box);
  }
  return out;
}

/** The most a band's pattern is stretched or squeezed for whole repeats. */
export const BAND_STRETCH = 0.12;
/**
 * (DYERS-TOOLS C) How a patterned band (materials.ts BAND_PATTERNS) `length` m long shows its pattern: whole repeats between
 * its ends, stretched or squeezed by BAND_STRETCH at most; where that isn't enough (the short piece beside a door) as it is,
 * its motif in the band's middle and both ends cut alike (`shift`: where a repeat starts, from the band's start). Null: a
 * material that is no band, laid as ever.
 */
export function bandFit(material: string | null, length: number): { stretch?: number; shift?: number } | null {
  const def = material ? coreMaterials.get(material) : undefined;
  if (!def || !BAND_PATTERNS.has(def.pattern)) return null;
  const whole = Math.max(1, Math.round(length / def.scale));
  const stretch = length / (whole * def.scale);
  if (Math.abs(stretch - 1) < 1e-4) return {};
  if (Math.abs(stretch - 1) <= BAND_STRETCH) return { stretch: round6(stretch) };
  return { shift: round6((length / 2 - def.scale / 2) % def.scale) };
}

type TrimBlock = Pick<TrimPiece, 'block' | 'shade' | 'texFoot' | 'stain'>;
/** One trim piece as the played map has it: a drawn-only box in its look's material (null: a material this build hasn't got, which a style of a player's own may name; validate.ts says so). */
function trimBox(p: SetPiecePlacement, def: SetPieceDefinition, t: TrimBlock, id: string, material: ReturnType<typeof placementLooks>['material']): WorldBox | null {
  if (typeof t.block.material === 'string' && !coreMaterials.get(t.block.material)) return null;
  const e = placeEntityPart(p, def, t.block, id, material, () => undefined, () => undefined);
  if (e.kind !== 'block') return null;
  // (ART03-G1) A look's shade darkens the tint its material came with (damp: the wall itself, wet).
  if (t.shade) e.tint = shadeTint(e.tint, t.shade);
  const box: WorldBox = { ...blockBox(e), kind: 'trim' };
  // (ART02-G2) A band's texture from its own foot and start (its box before any turn; the copy's lift moves both).
  if (t.texFoot !== undefined) {
    box.texOrigin = [box.min[0], round6(box.min[1] + t.texFoot - t.block.position[1]), box.min[2]];
    const [w, d] = [box.max[0] - box.min[0], box.max[2] - box.min[2]];
    const fit = bandFit(e.material, Math.max(w, d));
    if (fit?.stretch) box.texStretch = fit.stretch;
    if (fit?.shift) box.texOrigin[w >= d ? 0 : 2] = round6(box.texOrigin[w >= d ? 0 : 2] + fit.shift);
  }
  // (DAMP-FOOT-DOTS) A stain's edges take the wall's light: which way that is, as the copy stands.
  if (t.stain) {
    const [x, y, z] = t.block.position;
    const [a, b] = [placePoint(p, def, [x, y, z]), placePoint(p, def, [x + t.stain[0], y, z + t.stain[1]])];
    box.lit = [round6(b[0] - a[0]), 0, round6(b[2] - a[2])];
  }
  return box;
}

/** The faces of a copy's block marked as a wall, in the frame of the block it is on the map (placeEntityPart: turned a quarter it has its width and depth swapped, not its yaw). */
export function placedWallFaces(p: SetPiecePlacement, def: SetPieceDefinition, part: Extract<SetPiecePart, { kind: 'block' }>, yaw: number): WallFace[] {
  const [ox, , oz] = placePoint(p, def, [0, 0, 0]);
  const [c, s] = [Math.cos(part.yaw), Math.sin(part.yaw)];
  const [bc, bs] = [Math.cos(yaw), Math.sin(yaw)];
  return facesTurned(part.wall?.faces ?? [], ([nx, nz]) => {
    const [px, , pz] = placePoint(p, def, [nx * c + nz * s, 0, nz * c - nx * s]);
    const [x, z] = [px - ox, pz - oz];
    return [x * bc - z * bs, x * bs + z * bc];
  });
}

const hasMarkedWall = (def: SetPieceDefinition): boolean => def.parts.some((q) => q.kind === 'block' && q.wall);
/** (STYLE-TRIM F1) The trim on the blocks of a piece of one's own that are marked as walls, as this copy's style gives it (editor/wallTrim.ts). */
function markedWallTrim(p: SetPiecePlacement, def: SetPieceDefinition, theme: string, library: Pick<SetPieceLibrary, 'packs'>): WorldBox[] {
  if (!hasMarkedWall(def)) return [];
  const { pack, material } = placementLooks(p, def, theme, library);
  const trim = pack?.building?.trim;
  if (!trim) return [];
  const hidden = new Set(p.overrides?.hide ?? []);
  const options = placementOptions(p, def);
  return wallTrim(def.parts, trim, MAX_TRIM_PIECES, (i) => !hidden.has(i) && partInPlay(def.parts[i]!, options)).flatMap((t) => trimBox(p, def, t, setPiecePartId(p.id, t.part), material) ?? []);
}

/**
 * (GABLE-FOOT, HIP-TEETH) The ends of the boards on a building copy's gable, lean-to or hip in the map's frame
 * (editor/buildingShapes.ts boardEnds): `trim` boxes as its style's are, but its roof's own, whatever its style gives and
 * however old its parts are. Each under its board's id and in its board's look as it stands there (`parts`: the copy's,
 * setPieceParts), so paint on a board goes on over its ends, and a board left out has none.
 */
function boardEndTrim(p: SetPiecePlacement, def: SetPieceDefinition, parts: readonly MapEntity[]): WorldBox[] {
  const roof = def.building?.roof;
  if (roof !== 'gable' && roof !== 'lean_to' && roof !== 'hip') return [];
  const placed = new Map(parts.map((e) => [e.id, e] as const));
  return def.parts.flatMap((q, i) => {
    const ends = q.kind === 'block' ? boardEnds(q, roof) : [];
    const id = setPiecePartId(p.id, i);
    const board = ends.length ? placed.get(id) : undefined;
    if (board?.kind !== 'block') return [];
    return ends.flatMap((end): WorldBox[] => {
      const e = placeEntityPart(p, def, end, id, () => undefined, () => undefined, () => undefined);
      return e.kind === 'block' ? [{ ...blockBox({ ...e, material: board.material, tint: board.tint }), kind: 'trim' }] : [];
    });
  });
}

const trimCache = new WeakMap<SetPiecePlacement, { def: SetPieceDefinition; theme: string; packs: SetPieceLibrary['packs']; key: string; trim: WorldBox[] }>();

function cachedTrim(p: SetPiecePlacement, def: SetPieceDefinition, theme: string, library: SetPieceLibrary, parts: readonly MapEntity[], left?: ReadonlyMap<number, ReadonlySet<string>>, shared?: ReadonlyMap<number, ReadonlySet<string>>): WorldBox[] {
  const key = shared ? [...shared].map(([z, s]) => `${z}:${[...s].sort().join(';')}`).join('|') : '';
  const hit = trimCache.get(p);
  if (hit && hit.def === def && hit.theme === theme && hit.packs === library.packs && hit.key === key) return hit.trim;
  const trim = [...setPieceTrim(p, def, theme, library, left, shared), ...boardEndTrim(p, def, parts)];
  trimCache.set(p, { def, theme, packs: library.packs, key, trim });
  return trim;
}

/** What expanding a map's set pieces gives. */
export interface SetPieceExpansion {
  /** The map as played: every placement's parts added to its tiles and entities, and no `setPieces` (nor `setPieceDefs`, nor `lookDefs`). */
  map: MapDocument;
  /** What stopped a placement expanding, or was ignored: unknown pieces, mirrored pieces that can't be, overrides that don't apply. */
  issues: ValidationIssue[];
  /** Each part's id and the placement it came from. */
  partOf: ReadonlyMap<string, string>;
  /** Each placement's footprint (grid cells) as expanded. */
  footprints: ReadonlyMap<string, readonly [number, number, number][]>;
  /** The bays each building among them stands in (setPieceBays). */
  bays: ReadonlyMap<string, ReadonlySet<string>>;
}

const cache = new WeakMap<MapDocument, { library: SetPieceLibrary; catalog: TileCatalog; result: SetPieceExpansion }>();

/**
 * Each placement's parts, kept while the placement, its piece, the theme and the role packs are the same objects (the
 * document is never changed in place): an edit to one set piece expands that one again, and every other piece's parts
 * stay the very objects they were, so what MapMaker keeps per tile or entity between edits stays (MapMaker phase 1
 * step 2, an edit redraws only the changed piece).
 */
const partsCache = new WeakMap<SetPiecePlacement, { def: SetPieceDefinition; theme: string; packs: SetPieceLibrary['packs']; catalog: TileCatalog; parts: { tiles: TilePlacement[]; entities: MapEntity[] } }>();

function cachedParts(p: SetPiecePlacement, def: SetPieceDefinition, theme: string, library: SetPieceLibrary, catalog: TileCatalog): { tiles: TilePlacement[]; entities: MapEntity[] } {
  const hit = partsCache.get(p);
  if (hit && hit.def === def && hit.theme === theme && hit.packs === library.packs && hit.catalog === catalog) return hit.parts;
  const parts = setPieceParts(p, def, theme, library, catalog);
  partsCache.set(p, { def, theme, packs: library.packs, catalog, parts });
  return parts;
}

/**
 * Every set piece of a map expanded into its parts (pure, deterministic: the same ids and parts every time). Placements
 * that can't expand (an unknown piece, a mirror the piece doesn't allow, a map not on the 8 m / 4 m grid) are left
 * out with an error; a map without set pieces comes back as it is.
 */
export function expandSetPieces(doc: MapDocument, library: SetPieceLibrary, catalog: TileCatalog = coreCatalog): SetPieceExpansion {
  const hit = cache.get(doc);
  if (hit && hit.library === library && hit.catalog === catalog) return hit.result;
  const result = expand(doc, library, catalog);
  cache.set(doc, { library, catalog, result });
  return result;
}

function expand(doc: MapDocument, library: SetPieceLibrary, catalog: TileCatalog): SetPieceExpansion {
  const placements = doc.setPieces ?? [];
  const issues: ValidationIssue[] = [];
  const partOf = new Map<string, string>();
  const footprints = new Map<string, [number, number, number][]>();
  const bays = new Map<string, ReadonlySet<string>>();
  if (doc.setPieces === undefined && doc.setPieceDefs === undefined && doc.lookDefs === undefined) return { map: doc, issues, partOf, footprints, bays };
  const pieces = piecesFor(doc, library);
  library = withMapLooks(doc, library);
  // (A map as played's basement cuts, should the document carry some: worked out again below from its set pieces.)
  const { setPieces: _p, setPieceDefs: _d, lookDefs: _l, basementCuts: _c, ...rest } = doc as MapDocument & StructureGroundCuts;
  void _p;
  void _d;
  void _l;
  void _c;
  const lookIds = new Set<string>();
  for (const l of doc.lookDefs ?? []) {
    if (lookIds.has(l.id)) issues.push({ severity: 'error', code: 'setpiece.look_id', message: `the map defines look ${l.id} twice` });
    lookIds.add(l.id);
  }
  for (const d of doc.setPieceDefs ?? []) {
    if (!d.id.startsWith('local.')) issues.push({ severity: 'error', code: 'setpiece.def_id', message: `the map's own set piece ${d.id} must be named local.<name> (setpiece.* are the shipped ones)` });
    else if ((doc.setPieceDefs ?? []).filter((o) => o.id === d.id).length > 1) issues.push({ severity: 'error', code: 'setpiece.def_id', message: `the map defines set piece ${d.id} twice` });
  }
  const grid = doc.classicStructure.cellSize === SET_PIECE_GRID.cellSize && doc.classicStructure.levelHeight === SET_PIECE_GRID.levelHeight;
  const tiles: TilePlacement[] = [];
  const entities: MapEntity[] = [];
  // Buildings side by side: one wall on each edge they share (editor/buildingJoins.ts), derived as they expand.
  const shared = new Map<string, Map<number, Set<string>>>();
  const left = edgesLeftToNeighbours(placements, pieces, shared);
  const sections = sectionsById(wholesOf(placements, pieces));
  const trim: WorldBox[] = [];
  const stones: Record<string, FacadeStone> = {};
  for (const p of placements) {
    const piece = pieces.get(p.piece);
    const def = piece && pieceStanding(piece, p, sections, left);
    if (!def) {
      issues.push({ severity: 'error', code: 'setpiece.unknown', message: `set piece ${p.id} names an unknown piece "${p.piece}"`, targetId: p.id });
      continue;
    }
    if (!grid) {
      issues.push({ severity: 'error', code: 'setpiece.grid', message: `set piece ${p.id}: set pieces need the standard grid (8 m cells, 4 m levels)`, targetId: p.id });
      continue;
    }
    const asymmetric = p.mirror ? (def.mirror === 'none' ? def.displayName : setPieceMirrorProblem(def, catalog)) : null;
    if (asymmetric) {
      issues.push({ severity: 'error', code: 'setpiece.mirror', message: `set piece ${p.id}: ${def.displayName} can't be mirrored (${def.mirror === 'none' ? 'it says so' : asymmetric}); place it unmirrored`, targetId: p.id });
      continue;
    }
    if (p.pack && !library.packs.has(p.pack)) issues.push({ severity: 'warning', code: 'setpiece.pack', message: `set piece ${p.id} names an unknown role pack "${p.pack}": it takes the map's theme`, targetId: p.id });
    // (v80) Addresses and walls of its own are for a copy of a building; one that names nothing there now stays, and does nothing.
    const bad = (p.overrides?.hide ?? []).filter((i) => (typeof i === 'number' ? i >= def.parts.length : !def.building));
    if (p.overrides?.edges && !def.building) issues.push({ severity: 'warning', code: 'setpiece.edges', message: `set piece ${p.id} has walls of its own, but ${def.displayName} is not a building of parts: they do nothing`, targetId: p.id });
    if (bad.length) issues.push({ severity: 'warning', code: 'setpiece.hide', message: `set piece ${p.id} hides part ${bad.join(', ')}, which ${def.displayName} doesn't have (it has ${def.parts.length})`, targetId: p.id });
    // Paint on a part (v41) must name a part that takes it: surfaces on a tile part, a material on a block part.
    const misfit = Object.entries(p.overrides?.paint ?? {}).filter(([k, v]) => {
      if (isAddress(k)) return !def.building || !('material' in v);
      const part = def.parts[Number(k)];
      return !part || (part.kind === 'tile' ? 'material' in v : part.kind !== 'block' || !('material' in v));
    });
    if (misfit.length) issues.push({ severity: 'warning', code: 'setpiece.paint', message: `set piece ${p.id} paints part ${misfit.map(([k]) => k).join(', ')}, which ${def.displayName} has no such surface on (it is left as it is)`, targetId: p.id });
    // Options (v42) the piece has, to a value it offers.
    const odd = oddOptions(p, def);
    if (odd.length) issues.push({ severity: 'warning', code: 'setpiece.option', message: `set piece ${p.id} sets ${odd.map(([k, v]) => `${k} "${v}"`).join(', ')}, which ${def.displayName} doesn't offer (it takes the first choice)`, targetId: p.id });
    const cells = setPieceFootprint(p, def);
    footprints.set(p.id, cells);
    const stands = setPieceBays(p, def);
    if (stands) bays.set(p.id, stands);
    if (cells.some(([x, y, z]) => Math.abs(x) > MAX_TILE_CELL || Math.abs(y) > MAX_TILE_CELL || Math.abs(z) > MAX_TILE_LEVEL)) {
      issues.push({ severity: 'error', code: 'setpiece.limit', message: `set piece ${p.id} reaches past the build limit`, targetId: p.id });
      continue;
    }
    const parts = cachedParts(p, def, doc.classicStructure.theme, library, catalog);
    // (MapMaker 3b) A building's trim, drawn only: carried on the map as played (`setPieceTrim`), never stored.
    if ((def.building || hasMarkedWall(def)) && trim.length < MAX_PLAYED_TRIM) trim.push(...cachedTrim(p, def, doc.classicStructure.theme, library, parts.entities, left.get(p.id), shared.get(p.id)).slice(0, MAX_PLAYED_TRIM - trim.length));
    // (Its facade's own stone, drawn only: carried on the map as played, never stored.)
    const stone = facadeStoneOf(p, def);
    if (stone) for (const t of parts.tiles) if (t.options?.facade) stones[t.id] = stone;
    for (const t of parts.tiles) partOf.set(t.id, p.id);
    for (const e of parts.entities) partOf.set(e.id, p.id);
    tiles.push(...parts.tiles);
    entities.push(...parts.entities);
  }
  const allTiles = doc.classicStructure.tiles.length + tiles.length;
  const allEntities = doc.entities.length + entities.length;
  if (allTiles > SET_PIECE_PLAYED_MAX.tiles || allEntities > SET_PIECE_PLAYED_MAX.entities) {
    issues.push({
      severity: 'error',
      code: 'budget.setpieces',
      message: `as played the map has ${allTiles} tiles and ${allEntities} entities (its set pieces add ${tiles.length} and ${entities.length}): at most ${SET_PIECE_PLAYED_MAX.tiles} and ${SET_PIECE_PLAYED_MAX.entities}. Remove some set pieces or other pieces`,
    });
  }
  const map: MapDocument & { basementCuts?: StructureGroundCuts['basementCuts'] } & PlayedTrim & PlayedStones = { ...rest, classicStructure: { ...doc.classicStructure, tiles: [...doc.classicStructure.tiles, ...tiles] }, entities: [...doc.entities, ...entities] };
  if (trim.length) map.setPieceTrim = trim;
  if (Object.keys(stones).length) map.facadeStones = stones;
  // (v61) The ground step (map/structureGround.ts): structure copies' pads and cuts worked into the ground as made, and
  // every basement's cut (whatever its copy's ground), so everything that reads the map as played (the ground kept
  // under floors, the bores' cuts, navigation, the server) sees the same ground. Never stored: the document keeps the
  // terrain as made.
  if (doc.terrain && placements.some((p) => shapesGround(p, pieces.get(p.piece)))) {
    const shaped = withStructureGround(doc.terrain, placements, pieces);
    map.terrain = shaped.terrain;
    // The basements' cuts go on the map itself (terrainCuts.ts StructureGroundCuts): every copy of it keeps them.
    if (shaped.cuts.length) map.basementCuts = shaped.cuts;
  }
  issues.push(...structureIssues(doc, pieces));
  return { map, issues, partOf, footprints, bays };
}

/**
 * Footprints that overlap: a placement's cells against tiles placed by hand and against other placements (errors, as
 * tiles overlapping tiles are). `cells`: the grid occupancy of the map's own tiles (not the parts). Two buildings overlap
 * where a bay is in both, not where they only share a cell.
 */
export function setPieceOverlapIssues(doc: MapDocument, expansion: Pick<SetPieceExpansion, 'footprints' | 'bays'>, cells: ReadonlyMap<string, { placement: TilePlacement }>): ValidationIssue[] {
  const out: ValidationIssue[] = [];
  const claimed = new Map<string, string[]>();
  for (const [id, fp] of expansion.footprints) {
    let reported = false;
    for (const [x, y, z] of fp) {
      const key = cellKey(x, y, z);
      const tile = cells.get(key);
      if (tile && !reported) {
        out.push({ severity: 'error', code: 'setpiece.overlap', message: `set piece ${id} and tile ${tile.placement.id} overlap at cell ${key}`, targetId: id });
        reported = true;
      }
      const there = claimed.get(key) ?? [];
      const other = there.find((o) => o !== id && !clearByBays(expansion.bays.get(o), expansion.bays.get(id)));
      if (other && !reported) {
        out.push({ severity: 'error', code: 'setpiece.overlap', message: `set pieces ${other} and ${id} overlap at cell ${key}`, targetId: id });
        reported = true;
      }
      claimed.set(key, [...there, id]);
    }
  }
  return out;
}

/** The grid cells set pieces claim, each with the placements that do (more than one: buildings side by side in it). */
export function setPieceCells(doc: MapDocument, pieces: ReadonlyMap<string, SetPieceDefinition>, ignore: ReadonlySet<string> = new Set()): Map<string, SetPiecePlacement[]> {
  const out = new Map<string, SetPiecePlacement[]>();
  for (const p of doc.setPieces ?? []) {
    if (ignore.has(p.id)) continue;
    const def = pieces.get(p.piece);
    if (!def) continue;
    for (const [x, y, z] of setPieceFootprint(p, def)) {
      const key = cellKey(x, y, z);
      const there = out.get(key);
      if (there) there.push(p);
      else out.set(key, [p]);
    }
  }
  return out;
}

/** Parse a set piece definition from untrusted data (a player's library, an imported file): the definition, or why not. */
export function parseSetPiece(raw: unknown): { ok: true; def: SetPieceDefinition } | { ok: false; problems: string[] } {
  const r = SetPieceDefinition.safeParse(raw);
  if (!r.success) return { ok: false, problems: r.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`) };
  return { ok: true, def: r.data };
}

