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
import { SIDE_DIRS, type LocalBox, type Side, type TileDefinition } from '../map/catalog.ts';
import { rotateSide, rotateXZ, type WorldBox } from '../map/geometry.ts';
import { SET_PIECE_GRID, copyLook, expandSetPieces, mirrorWidth, piecesFor, placePoint, setPieceBays, setPieceDoorId, setPieceFootprint, setPiecePartId, withMapLooks, type SetPieceLibrary } from '../map/setPieces.ts';
import { builtInSetPieces } from '../map/setPieceLibrary.ts';
import { ADAPT_RULES, BlockEntity, DOOR_STYLE_LABELS, SET_PIECE_ROLES, type MapEntity, type AdaptRule, type BuildingData, type BuildingDeck, type BuildingFloorHole, type FloorQuarter, FLOOR_QUARTERS, type SetPieceRoleValues, type SurfaceStyle, type BuildingDoor, type BuildingEdge, type BuildingEdgeStyle, type BuildingStair, type BuildingStorey, type MapDocument, type PostLook, type Rotation, type SetPieceDefinition, type SetPiecePlacement, type SetPieceRole, type TilePlacement } from '../map/schema.ts';
import { doorwayOf, oneSize } from '../map/doorMakes.ts';
import { buildingChecks } from './adapting.ts';
import { LADDER_MAX_STOREYS, LONG_STAIRS, SIDE_EXIT_STAIRS, STACKING_STAIRS, TURNING_STAIRS, WIDE_STAIRS, sameExitKinds, stairApproach, stairExits, stairTopBay, wellBays as wellBaysOf, wideExit } from './buildingShapes.ts';
import { coreCatalog, type TileCatalog } from '../map/catalog.ts';
import { DECK_HEIGHTS, MAX_TILE_LEVEL, type SeatKind } from '../map/schema.ts';
import { DECK, STEPS_MAX_RISE, buildingRefusal, ofSectionsAs, pairsCut, windowsRefusal } from './building.ts';
import { ROOF_STRIP, STOREY, type BlockPart } from './buildingShapes.ts';
import { buildOccupancy, cellKey, resolveEdge } from '../map/geometry.ts';
import { hangsThere, supportBoxes } from '../map/settle.ts';
import { seatAt, structureDatum } from '../map/structureGround.ts';
import { terrainHeightAt } from '../map/terrain.ts';
import { PLAYER } from '../sim/constants.ts';
import { BAY, HAND_DOOR, OPPOSITE, PLINTH_HEIGHTS, shiftBuilding, bayCell, bayKey, blocksAlone, passable, buildingDefinition, buildingPartDress, canonicalEdgeKey, ceilingBays, cornerBays, derivationOf, deriveBuilding, hangingBays, ruleOn, buildingPostLook, edgeAt, edgeChoice, edgeDoorOf, edgeStyleOf, storeyStyled, styleFits, gridEdgeBays, gridEdgeKey, gridEdgeOf, isBuilding, isOutline, nextAlong, openingEdge, openingRefusal, parseBay, parseEdgeKey, parseGridEdgeKey, rekeyEdges, rulesAgeOf, sortRecord, stairArrival, stairBays, stairwells, type GridEdge, type RulesAge } from './building.ts';
import { edgeKind, pieceAsItStands } from './buildingJoins.ts';
import { heldAlike, holding, holdsOwn, isAddress, ownBuilding, pieceWith, placesChanged, putEdge, withoutHeld, withoutOwnAt, withoutSame, type Places } from './ownChanges.ts';
import { inTheEarth } from './groundFloor.ts';
import { DESIGN_MAP, asOne, buildingId, isOne, parted, sectionAtEdge } from './parting.ts';
import { applyCommand, newId, type EditCommand } from './commands.ts';
import { checkLayout, levelName, placementCells } from './operations.ts';
import { EDGE_STYLE_LABELS } from '../map/tileOptions.ts';

const SIDES: readonly Side[] = ['N', 'E', 'S', 'W'];

/** The id of the Structure Designer's scratch map (editor/structureDesign.ts designerMap): all that is drawn there is one structure. */
export { DESIGN_MAP };

/** The parts the Build tool places (the Parts tab). */
export const BUILD_PARTS = ['room', 'floor', 'wall', 'opening', 'stair', 'deck', 'steps', 'seats', 'hole', 'ceiling', 'roof', 'post', 'erase'] as const;
export type BuildPart = (typeof BUILD_PARTS)[number];
export const BUILD_PART_LABELS: Record<BuildPart, string> = { room: 'Room', floor: 'Floor', wall: 'Wall', opening: 'Opening', stair: 'Stair', deck: 'Deck', steps: 'Steps', seats: 'Seats', hole: 'Floor hole', ceiling: 'Ceiling', roof: 'Roof', post: 'Post', erase: 'Erase' };
/** Openings the Parts tab offers (the edge styles; phase 1 lists those that read as a building's): one bay, or two at a corner. */
export const BUILD_OPENINGS: readonly BuildingEdgeStyle[] = ['door', 'door_round', 'door_gothic', 'door_arched', 'door_room', 'window', 'window_arched', 'window_sash', 'slit', 'arch', 'arch_round', 'wide', 'windows', 'half', 'railing', 'open'];
/** Stair kinds the phase 1 tool offers (L, U, spiral are phase 2's). */
export const BUILD_STAIRS: readonly BuildingStair['kind'][] = ['straight', 'l', 'u', 'spiral', 'ramp', 'ladder'];

/** A Build tool command, and the building placement it writes (gone, for an edit that takes its last bay out). */
export type Result<T = { command: EditCommand; placement: string }> = T | { error: string };

/**
 * Not a refusal but nothing to do (said as a note, not in red; a click does nothing): a Room drawn inside a building
 * where the floor is all there (roomInsideCommand). Its `error` is the note's text.
 */
export const isBuildNote = (r: object): boolean => 'note' in r && (r as { note?: unknown }).note === true;

/** A building on the map: its placement and definition. */
export interface PlacedBuilding {
  placement: SetPiecePlacement;
  def: SetPieceDefinition & { building: BuildingData };
}

/**
 * Every building on the map (placements of pieces made of parts), each with its structure's definition, which its linked
 * copies share. (v80) The only copy of a structure is its building: what it holds of its own, from when there were
 * more, reads as the building's here, and the next edit writes it there (heldAfter).
 */
export function buildingsOn(map: MapDocument, library: SetPieceLibrary = builtInSetPieces()): PlacedBuilding[] {
  // (LONG-BUILDING) One that stands in several sections is one building here, by its first section's id (parting.ts).
  const doc = asOne(map, library);
  const pieces = piecesFor(doc, library);
  const copies = new Map<string, number>();
  for (const p of doc.setPieces ?? []) copies.set(p.piece, (copies.get(p.piece) ?? 0) + 1);
  const out: PlacedBuilding[] = [];
  for (const p of doc.setPieces ?? []) {
    const def = pieces.get(p.piece);
    if (isBuilding(def)) out.push({ placement: p, def: copies.get(p.piece) === 1 ? pieceWith(def, p) : def });
  }
  return out;
}

/** The building a placement is of, whichever of its sections that is. */
export const buildingOf = (doc: MapDocument, placementId: string, library: SetPieceLibrary = builtInSetPieces()): PlacedBuilding | undefined => {
  const id = buildingId(doc, placementId, library);
  return buildingsOn(doc, library).find((b) => b.placement.id === id);
};
/** A command's options on the map as `asOne` gives it: the building being edited in place, by its id there. */
const inPlaceOn = <O extends { inPlace?: string }>(doc: MapDocument, opts: O, library: SetPieceLibrary): O => (opts.inPlace ? { ...opts, inPlace: buildingId(doc, opts.inPlace, library) } : opts);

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

/** A map bay in a building's own frame, a mirrored one's too (turned over about the middle of its footprint, which toFrame leaves out). */
function ownBay({ placement: p, def }: PlacedBuilding, bx: number, by: number): [number, number] {
  const [x, y] = toFrame(p, bx, by);
  return [p.mirror ? 2 * mirrorWidth(def) + 1 - x : x, y];
}
/** A bay of a building's own frame on the map, a mirrored one's too (toMap leaves the mirror out). */
export const bayOnMap = ({ placement: p, def }: PlacedBuilding, fx: number, fy: number): [number, number] => toMap(p, p.mirror ? 2 * mirrorWidth(def) + 1 - fx : fx, fy);

/**
 * The mirrored building with one of these map bays on a level, and that bay in its frame. The Build tools work in a
 * building's frame as toFrame gives it, so they pass a mirrored one by (buildingAt); where one stands they say so
 * (mirroredWords).
 */
export function mirroredAt(doc: MapDocument, bays: readonly (readonly [number, number])[], level: number, library?: SetPieceLibrary): { b: PlacedBuilding; bay: [number, number]; storey: BuildingStorey } | null {
  if (!doc.setPieces?.some((p) => p.mirror)) return null;
  for (const b of buildingsOn(doc, library)) {
    const st = b.placement.mirror ? storeyAt(b, level) : undefined;
    const bay = st && bays.map(([x, y]) => ownBay(b, x, y)).find((f) => st.bays.includes(bayKey(...f)));
    if (st && bay) return { b, bay, storey: st };
  }
  return null;
}

/** Why no Build tool works on a mirrored building, and the two ways out (in the Structure Designer one: it is open there already). */
export const mirroredWords = (doc: MapDocument, name: string): string =>
  `the ${name} is mirrored, and no Build tool works on a mirrored building: select it and press M to turn it back${doc.metadata.id === DESIGN_MAP ? '' : ', or Open in designer'}`;

/** The refusal of a part at map bays where a mirrored building stands; null where none does. */
function mirroredRefusal(doc: MapDocument, bays: readonly (readonly [number, number])[], level: number, library: SetPieceLibrary): { error: string } | null {
  const hit = mirroredAt(doc, bays, level, library);
  return hit && { error: mirroredWords(doc, hit.b.def.displayName) };
}

// ---------------------------------------------------------------- writing a building back

/**
 * Whether a building on the map is a placed copy of a structure (docs/STRUCTURE_DESIGNER.md sections 4 to 6): placed
 * from the palette (it has a `seat`), saved (`rev`), a shipped piece, standing at a lift, or sharing its definition
 * with another copy. A Room or Floor drawn against one does not join it (question 5a): it stays its own building
 * (one wall between them at derive time, editor/buildingJoins.ts). Editing it in place (or a room drawn wholly
 * inside it) changes the structure, so every copy.
 */
export function isStructureCopy(map: MapDocument, b: PlacedBuilding): boolean {
  const doc = asOne(map);
  // (v68) A drawn building's plinth lifts it by just that much, on whatever level: still the map's own building, not a placed copy.
  const lifted = (b.placement.lift ?? 0) !== (b.def.building.plinth ?? 0);
  if (b.placement.seat || lifted || b.def.building.rev !== undefined || !b.def.id.startsWith('local.')) return true;
  return (doc.setPieces ?? []).some((p) => p.piece === b.def.id && p.id !== b.placement.id);
}

/** Every copy of a structure on the map (the placements naming its definition), in the map's order. */
export function structureCopies(doc: MapDocument, defId: string): SetPiecePlacement[] {
  return (doc.setPieces ?? []).filter((p) => p.piece === defId);
}

/** A placement's anchor in whole bays from the map's origin (its cell, two bays a cell, and its `bay` offset). */
export const anchorBays = (p: Pick<SetPiecePlacement, 'x' | 'y' | 'bay'>): [number, number] => [p.x * 2 + (p.bay?.[0] ?? 0), p.y * 2 + (p.bay?.[1] ?? 0)];

/** A placement at an anchor in whole bays (its cell and `bay` offset). */
export function atAnchor<P extends SetPiecePlacement>(p: P, bx: number, by: number): P {
  const x = Math.floor(bx / 2);
  const y = Math.floor(by / 2);
  const { bay: _b, ...rest } = p;
  void _b;
  const ox = bx - 2 * x;
  const oy = by - 2 * y;
  return { ...rest, x, y, ...(ox || oy ? { bay: [ox, oy] as [number, number] } : {}) } as P;
}

/**
 * A copy of a structure that changed from `was` to `now`, standing where it stood. `moved`: how far the structure's
 * origin moved in its own frame (whole bays: the designer's Save puts it on the south-west bay again). A mirrored copy
 * is turned over about the middle of its footprint (`mirrorWidth`), and that middle moves as the structure gets wider
 * or narrower: its anchor makes up for it, turned with the copy (until 2026-12-22 the copy jumped, by 8 m or more).
 */
export function copyInPlace(p: SetPiecePlacement, was: Pick<SetPieceDefinition, 'footprint'>, now: Pick<SetPieceDefinition, 'footprint'>, moved: readonly [number, number] = [0, 0]): SetPiecePlacement {
  const east = p.mirror ? 2 * (mirrorWidth(was) - mirrorWidth(now)) - moved[0] : moved[0];
  if (!east && !moved[1]) return p;
  const [rx, ry] = rotateXZ(east, moved[1], p.rotation);
  const [ax, ay] = anchorBays(p);
  return atAnchor(p, ax + rx, ay + ry);
}

/** (v68) A plinth's base is solid ground under the floor: no basement under it, dug there or joined to it. */
export const PLINTH_ON_BASEMENT = 'A building on a plinth has no basement: set its Plinth to None first (the building card)';

/**
 * The command that writes a building's new choices: its definition re-derived, one undo step. Linked copies
 * (docs/STRUCTURE_DESIGNER.md section 6): every copy naming the definition takes the change (1.5 replaces phase 1's
 * `local.building_N` split-off); a shipped piece is copied to the map's own `local.*` first, and all its copies here
 * move to it. `held`: its copies as the edit leaves them, in the map's order (default: as they are). `roofs`: those of
 * buildings merged into it (roofsKept). `touched`: the places the edit is about, for a change that comes to what the
 * structure has already, but not the copy it was made on (heldAfter).
 */
export function writeBuilding(doc: MapDocument, b: PlacedBuilding, building: BuildingData, library: SetPieceLibrary, held?: readonly SetPiecePlacement[], roofs: readonly DressedRoofs[] = [], touched?: Places): Result {
  if (!isOne(doc)) return parted(doc, library, (one) => writeBuilding(one, b, building, library, held, roofs, touched));
  // (Tidied first: a bay with nothing left on it goes, v62.)
  const storeys = building.storeys.map(tidyStorey).filter((s) => s.bays.length).sort((p, q) => p.z - q.z);
  if (!storeys.length) return removeBuilding(doc, b);
  if (building.plinth && storeys.some((s) => s.z < 0)) return { error: PLINTH_ON_BASEMENT };
  const copies = structureCopies(doc, b.def.id);
  const before = copies.length ? copies : [b.placement];
  const next = heldAfter(doc, piecesFor(doc, library), b, held ?? before, { ...building, storeys }, roofs, touched);
  const id = b.def.id.startsWith('local.') ? b.def.id : uniqueDefId(doc, b.def.id);
  const def = { ...b.def, ...buildingDefinition(id, b.def.displayName, ofSectionsAs(next.building, b.def.building)), packs: b.def.packs, ...(b.def.roles ? { roles: b.def.roles } : {}), family: b.def.family, category: b.def.category };
  const cut = windowsRefusal(def, [b.def]);
  if (cut) return { error: cut };
  // The edited copy is always a new object, also when nothing on it changed: an edit is found by it (editRegion).
  const after = next.copies.map((p) => {
    const at = copyInPlace(p, b.def, def);
    return at === p && p.id !== b.placement.id && p.piece === id ? p : { ...at, piece: id };
  });
  return commandFor(doc, def, before, after, library, b.placement.id);
}

/**
 * (v80; docs/MAPMAKER_BLOCKS.md 1.3) A copy with the paint and the parts left out that it holds by part number, in maps
 * from before, held by address: done at the structure's next edit, while the numbers still point at the parts they were
 * put on (`stood`: the map before it; they count a copy's parts as it stands there, without the walls it leaves to its
 * neighbours). A number is trusted only where the stored part is the one derivation makes there (a map whose stored parts
 * are older than the rules keeps it as it is). The same object where it holds none.
 */
export function heldByAddress<P extends SetPiecePlacement>(stood: Pick<MapDocument, 'setPieces'>, pieces: ReadonlyMap<string, SetPieceDefinition>, p: P): P {
  const { paint: paints = {}, hide: hides = [] } = p.overrides ?? {};
  if (Object.keys(paints).every(isAddress) && hides.every(isAddress)) return p;
  const def = pieceAsItStands(stood, pieces, p);
  const d = def && derivationOf(def);
  if (!def || !d) return p;
  const at = (n: string | number): string[] | null => {
    if (isAddress(n)) return null;
    const [q, w] = [d.parts[Number(n)], def.parts[Number(n)]];
    const spot = (x: SetPieceDefinition['parts'][number]) => JSON.stringify([x.kind, 'position' in x ? x.position : null, 'size' in x ? x.size : null]);
    return q && w && spot(q) === spot(w) ? d.addresses[Number(n)]! : null;
  };
  // (Where a part's address is painted as well, the number showed.)
  const paint: NonNullable<NonNullable<SetPiecePlacement['overrides']>['paint']> = Object.fromEntries(Object.entries(paints).filter(([k]) => isAddress(k)));
  for (const [k, v] of Object.entries(paints)) {
    if (isAddress(k)) continue;
    const to = 'material' in v ? at(k) : null;
    if (to) for (const a of to) paint[a] = { material: (v as SurfaceStyle).material, tint: (v as SurfaceStyle).tint ?? null };
    else paint[k] = v;
  }
  return holding(p, { paint, hide: hides.flatMap((n): (string | number)[] => at(n) ?? [n]) });
}

/** A building's choices with the paint and left-out parts one copy holds of its own, and the copy without them and without walls of its own: for a building no other copy shares (buildingsOn has its walls in it), and for one that joins another. */
function ownTaken(stood: Pick<MapDocument, 'setPieces'>, pieces: ReadonlyMap<string, SetPieceDefinition>, p: SetPiecePlacement, building: BuildingData): { building: BuildingData; copy: SetPiecePlacement } {
  const held = holding(heldByAddress(stood, pieces, p), { edges: {} });
  const left = Object.entries(held.overrides?.paint ?? {}).filter(([k]) => !isAddress(k));
  return { building: ownBuilding(building, held), copy: holding(held, { paint: Object.fromEntries(left), hide: (held.overrides?.hide ?? []).filter((n) => !isAddress(n)) }) };
}

/**
 * (v80; docs/MAPMAKER_BLOCKS.md 1.2) A structure edited to `building`, and its copies as that leaves them. What a copy
 * holds of its own stays, but for the places that changed (and `touched`): there the copy the edit was made on gives
 * its own up, so that one sees what one did, and so does every other that held the same; and nobody holds what the
 * structure now has itself. The only copy of a structure holds nothing: all it has is its building's.
 */
function heldAfter(stood: Pick<MapDocument, 'setPieces'>, pieces: ReadonlyMap<string, SetPieceDefinition>, b: PlacedBuilding, copies: readonly SetPiecePlacement[], building: BuildingData, roofs: readonly DressedRoofs[], touched?: Places): { building: BuildingData; copies: SetPiecePlacement[] } {
  const kept = (own: BuildingData, others: readonly DressedRoofs[]) => roofsKept(pairsKept(own, b.def), b, others);
  if (copies.length === 1) {
    const r = ownTaken(stood, pieces, copies[0]!, building);
    return { building: kept(r.building, roofs), copies: [r.copy] };
  }
  const next = kept(building, roofs);
  const held = copies.map((p) => heldByAddress(stood, pieces, p));
  if (!held.some(holdsOwn)) return { building: next, copies: held };
  const on = held.find((p) => p.id === b.placement.id);
  const changed = placesChanged(b.def.building, building);
  const edges = new Map(changed.edges);
  for (const [z, keys] of touched?.edges ?? []) edges.set(z, new Set([...(edges.get(z) ?? []), ...keys]));
  const places: Places = { edges, at: new Set([...changed.at, ...(touched?.at ?? [])]) };
  return {
    building: next,
    copies: held.map((p) => {
      let q = on ? withoutOwnAt(p, on, places) : p;
      // (Paint on a roof is held by its parts' numbers along all of it, which another outline changes: as the structure's own.)
      const { paint = {}, hide = [] } = q.overrides ?? {};
      const [mine, out] = [Object.entries(paint).filter(([a]) => isAddress(a)), hide.filter(isAddress)];
      if (mine.length || out.length) {
        const { paint: _p, hide: _h, ...bare } = next;
        void _p;
        void _h;
        const there = kept({ ...bare, paint: Object.fromEntries(mine) as Record<string, SurfaceStyle>, hide: out }, []);
        q = holding(q, { paint: { ...Object.fromEntries(Object.entries(paint).filter(([a]) => !isAddress(a))), ...there.paint }, hide: [...hide.filter((a) => !isAddress(a)), ...(there.hide ?? [])] });
      }
      return withoutSame(q, next);
    }),
  };
}

/**
 * A structure's copies on the map with what they hold by part number held by address (heldByAddress): for what replaces a
 * structure from outside the map ("Update to rev N"), after which the numbers would point at other parts.
 */
export function withCopyPaint(doc: MapDocument, def: PlacedBuilding['def'], library: SetPieceLibrary = builtInSetPieces()): SetPiecePlacement[] {
  const pieces = piecesFor(doc, library);
  return structureCopies(doc, def.id).map((p) => heldByAddress(doc, pieces, p));
}

/** A copy without a style of its own (`pack`), without Materials of its own for these roles; the same object where it holds none. */
export function ownLookOff(p: SetPiecePlacement, pack: boolean, roles: readonly string[]): SetPiecePlacement {
  const { pack: own, overrides, ...bare } = p;
  const held = Object.entries(overrides?.roles ?? {});
  const left = held.filter(([r]) => !roles.includes(r));
  if (!(pack && own) && left.length === held.length) return p;
  const { roles: _r, ...rest } = overrides ?? {};
  void _r;
  const o = { ...rest, ...(left.length ? { roles: Object.fromEntries(left) as SetPieceRoleValues } : {}) };
  return { ...bare, ...(own && !pack ? { pack: own } : {}), ...(Object.keys(o).length ? { overrides: o } : {}) };
}

/**
 * A style of its own that all of a structure's copies hold ("Keep current look", maps from before v69) made the
 * structure's, and the copies without it: nothing looks different. The posts stay as they are (they follow a structure's
 * style, never a copy's); a storey's own style, which a copy's covers, showed on none of them and goes.
 */
function adoptCopyStyle(copies: readonly SetPiecePlacement[], building: BuildingData): { building: BuildingData; copies: SetPiecePlacement[] } {
  const pack = copies[0]?.pack;
  if (!pack || copies.some((p) => p.pack !== pack)) return { building, copies: [...copies] };
  const bare = (st: BuildingStorey): BuildingStorey => {
    const { style: _s, ...rest } = st;
    void _s;
    return rest;
  };
  const next: BuildingData = { ...building, style: pack, storeys: building.storeys.map((st) => (st.style ? bare(st) : st)) };
  const posts = buildingPostLook(building);
  if (buildingPostLook(next) !== posts) next.posts = posts;
  return { building: next, copies: copies.map((p) => ownLookOff(p, true, [])) };
}

/**
 * A structure as its copies show it, for what takes it off the map (the Structure Designer, "Save as set piece", Make
 * unique): with what all of them hold alike of their own, walls and openings, paint, left-out parts, style and
 * Materials. And the copies without all that, which is how the designer's Save leaves them: what one of them alone
 * holds stays with it. `copies`: only these of them.
 */
export function withCopyLook(doc: MapDocument, def: PlacedBuilding['def'], library: SetPieceLibrary = builtInSetPieces(), copies: readonly SetPiecePlacement[] = structureCopies(doc, def.id)): { building: BuildingData; copies: SetPiecePlacement[] } {
  if (!copies.length) return { building: def.building, copies: [] };
  const pieces = piecesFor(doc, library);
  const own = copies.map((p) => heldByAddress(doc, pieces, p));
  const all = heldAlike(own, def.building);
  const styled = adoptCopyStyle(own.map((p) => withoutHeld(p, all)), ownBuilding(def.building, all));
  const first = styled.copies[0]!.overrides?.roles ?? {};
  const alike = SET_PIECE_ROLES.filter((r) => first[r] && styled.copies.every((p) => sameLook(p, styled.copies[0]!, r)));
  if (!alike.length) return styled;
  const roles = { ...styled.building.roles, ...Object.fromEntries(alike.map((r) => [r, first[r]])) } as SetPieceRoleValues;
  return { building: { ...styled.building, roles }, copies: styled.copies.map((p) => ownLookOff(p, false, alike)) };
}

/** Whether two copies hold the same Materials of their own for a role (or both none). */
const sameLook = (p: SetPiecePlacement, q: SetPiecePlacement, role: SetPieceRole): boolean => JSON.stringify(p.overrides?.roles?.[role] ?? null) === JSON.stringify(q.overrides?.roles?.[role] ?? null);

const sortedPaint = (paint: Record<string, SurfaceStyle>): Record<string, SurfaceStyle> => Object.fromEntries(Object.entries(paint).sort(([p], [q]) => (p < q ? -1 : p > q ? 1 : 0)));

/** (v69) What `dressBuildingCommand` changes on a building: each field left out stays as it is. */
export interface BuildingDress {
  /** Its style (a role pack's id, or a look of the map's own); null: the map theme's. */
  style?: string | null;
  /** (v69) A storey's style, by the storey's level in the building; null: the building's. */
  storeys?: Readonly<Record<number, string | null>>;
  /** Materials across the structure, by role; null clears a role (back to its style's). */
  roles?: { [K in keyof SetPieceRoleValues]?: SetPieceRoleValues[K] | null };
  /** Paint on parts, by address (a slab's every address); a null style clears it. */
  paint?: readonly { at: readonly string[]; style: SurfaceStyle | null }[];
  /** Parts left out, or put back, by address. */
  hide?: readonly { at: readonly string[]; hidden: boolean }[];
}

/**
 * (v69; docs/MAPMAKER_DRESS.md sections 4 and 6) Dress a building: its style, its Materials and the paint on its
 * parts, stored with the building, so every linked copy wears them and a saved structure keeps them; paint is held by
 * the part's address, so it stays on its part through any later edit. The copy clicked gives up what it held of its
 * own for the same thing (its `pack` for a style, its role for a Materials change, its own paint on those parts), so the
 * change shows on it, and so do its linked copies that hold the same as it ("Keep current look" leaves it on each). One
 * undo step. For one copy alone: ownCopy.ts dressCopyCommand.
 */
export function dressBuildingCommand(doc: MapDocument, placementId: string, change: BuildingDress, library: SetPieceLibrary = builtInSetPieces()): Result {
  if (!isOne(doc)) return parted(doc, library, (one) => dressBuildingCommand(one, buildingId(doc, placementId, library), change, library));
  const b = buildingsOn(doc, library).find((x) => x.placement.id === placementId);
  if (!b) return { error: 'Not a building' };
  // Paint and parts left out held by number go by address first (a copy alone: into the building), as with any edit: the
  // change is made on top of them. (Until 2026-12-22 they covered it: the first click after "Keep current look" showed nothing.)
  const pieces = piecesFor(doc, library);
  const linked = structureCopies(doc, b.def.id);
  const alone = linked.length === 1 ? ownTaken(doc, pieces, linked[0]!, b.def.building) : null;
  const painted = alone ? { building: alone.building, copies: [alone.copy] } : { building: b.def.building, copies: linked.map((p) => heldByAddress(doc, pieces, p)) };
  // A storey's style, where the copies all hold one of their own, which would cover it: that one is the building's first.
  const held = change.storeys && change.style === undefined ? adoptCopyStyle(painted.copies, painted.building) : painted;
  const building = cloneBuilding(held.building);
  const copy = held.copies.find((p) => p.id === placementId)!;
  if (change.style) building.style = change.style;
  else if (change.style !== undefined) delete building.style;
  for (const [z, style] of Object.entries(change.storeys ?? {})) {
    const st = building.storeys.find((s) => s.z === Number(z));
    if (!st) return { error: `It has no storey ${z}` };
    if (style) st.style = style;
    else delete st.style;
  }
  if (change.roles) {
    const roles: Record<string, unknown> = { ...(building.roles ?? {}) };
    for (const [role, v] of Object.entries(change.roles)) {
      if (v === null || v === undefined) delete roles[role];
      else roles[role] = v;
    }
    if (Object.keys(roles).length) building.roles = roles as SetPieceRoleValues;
    else delete building.roles;
  }
  if (change.paint?.length) {
    const paint = { ...(building.paint ?? {}) };
    for (const { at, style } of change.paint) {
      for (const a of at) {
        if (style) paint[a] = { material: style.material, tint: style.tint ?? null };
        else delete paint[a];
      }
    }
    if (Object.keys(paint).length) building.paint = sortedPaint(paint);
    else delete building.paint;
  }
  if (change.hide?.length) {
    const hide = new Set(building.hide ?? []);
    for (const { at, hidden } of change.hide) for (const a of at) (hidden ? hide.add(a) : hide.delete(a));
    if (hide.size) building.hide = [...hide].sort();
    else delete building.hide;
  }
  const roles = Object.keys(change.roles ?? {}) as SetPieceRole[];
  const parts: Places = { edges: new Map(), at: new Set([...(change.paint ?? []), ...(change.hide ?? [])].flatMap((c) => c.at)) };
  const copies = held.copies.map((p) => withoutOwnAt(ownLookOff(p, change.style !== undefined && p.pack === copy.pack, p === copy ? roles : roles.filter((r) => sameLook(p, copy, r))), copy, parts));
  if (JSON.stringify(building) === JSON.stringify(held.building) && copies.includes(copy)) return { error: 'It is dressed that way already' };
  // (Paint on parts that every copy that has them shows already, as its own: nothing one sees.)
  if (Object.keys(change).every((k) => k === 'paint')) {
    const worn = (of: BuildingData, p: SetPiecePlacement, a: string) => JSON.stringify(p.overrides?.paint?.[a] ?? of.paint?.[a] ?? null);
    const has = (p: SetPiecePlacement, a: string): boolean => !!derivationOf(pieceAsItStands(doc, pieces, p) ?? b.def)?.addresses.some((at) => at.includes(a));
    if (!held.copies.some((p, i) => [...parts.at].some((a) => worn(held.building, p, a) !== worn(building, copies[i]!, a) && has(p, a)))) return { error: 'It is dressed that way already' };
  }
  return writeBuilding(doc, b, building, library, copies);
}

/**
 * (v68) Whether a prop or light of a building stands on the ground, at `at` in its frame (the height over its ground
 * floor): beside it, or in a ground-storey bay without a floor. What stands on its floors or hangs on its walls (within
 * 1.5 m of a bay, 1.2 m up or more) goes up onto a plinth with them; this stays on the ground.
 */
export function onGroundOutside(b: Pick<BuildingData, 'storeys'>, [x, y, z]: readonly [number, number, number]): boolean {
  return !b.storeys.some((s) =>
    s.bays.some((k) => {
      const [bx, by] = parseBay(k);
      const off = Math.hypot(Math.max((bx - 1) * BAY - x, 0, x - bx * BAY), Math.max((by - 1) * BAY - z, 0, z - by * BAY));
      if (s.z === 0 && off === 0 && !s.noFloor?.includes(k)) return true;
      return off <= 1.5 && y > s.z * STOREY + (s.z === 0 ? 1.2 : -1);
    }),
  );
}

/** A point of the map in a building's own frame (metres; its height over the ground floor), a turned or mirrored one's too (as ownBay). */
function ownPoint({ placement: p, def }: PlacedBuilding, x: number, y: number, z: number): [number, number, number] {
  const cs = SET_PIECE_GRID.cellSize;
  const [ox, oy] = p.bay ?? [0, 0];
  const [mx, mz] = rotateXZ(x - p.x * cs - ox * BAY, z - p.y * cs - oy * BAY, (4 - p.rotation) % 4);
  return [p.mirror ? 2 * mirrorWidth(def) * BAY - mx : mx, y - structureDatum(p), mz];
}

/**
 * The map's own things that go up (or down) with the ground floor of these buildings, each by its `rise`: what stands on
 * their floors, lies on their roofs or hangs on their walls, as `onGroundOutside` has it for a structure's own; all else
 * stays, what stands on the ground beside them or in a bay without a floor too. A block, zone or water that reaches out
 * past the walls stays (a terrace the house stands on); of a zipline only the end that is on the building goes along.
 * Null when nothing does.
 */
export function mapThingsRaised(doc: MapDocument, risen: readonly { b: PlacedBuilding; rise: number }[], library: SetPieceLibrary = builtInSetPieces()): EditCommand | null {
  // (In the Structure Designer all that is drawn is one structure, whose things go along by themselves: structureDesign.ts carriedThings.)
  if (doc.metadata.id === DESIGN_MAP || !risen.some((r) => Math.abs(r.rise) > 1e-6)) return null;
  const up = risen.map((r) => ({ ...r, bays: new Set(r.b.def.building.storeys.flatMap((s) => s.bays)), top: (Math.max(...r.b.def.footprint.levels) + 1) * STOREY + 0.5, walls: null as WorldBox[] | null }));
  const cm = (v: number) => Math.round(v * 1e6) / 1e6;
  /** How far the floor under a point goes up (by the first of the buildings it is in): 0 for one that is in none. */
  const riseAt = (x: number, y: number, z: number): number => {
    for (const { b, rise, bays, top } of up) {
      const at = ownPoint(b, x, y, z);
      if (bays.has(bayKey(Math.floor(at[0] / BAY) + 1, Math.floor(at[2] / BAY) + 1)) && at[1] > -0.3 && at[1] < top && !onGroundOutside(b.def.building, at)) return rise;
    }
    return 0;
  };
  /** The same for what hangs on a wall outside, by the building's own parts. */
  const riseOfHung = (e: Extract<MapEntity, { kind: 'prop' }>): number => {
    const near = up.find(({ b, top }) => {
      const at = ownPoint(b, ...e.position);
      return at[1] < top && !onGroundOutside(b.def.building, at);
    });
    if (!near) return 0;
    near.walls ??= supportBoxes(expandSetPieces({ ...doc, classicStructure: { ...doc.classicStructure, tiles: [] }, entities: [], terrain: null, setPieces: [near.b.placement] }, library).map);
    return hangsThere(near.walls, e) ? near.rise : 0;
  };
  const before: MapEntity[] = [];
  const after: MapEntity[] = [];
  for (const e of doc.entities) {
    const [x, y, z] = e.position;
    let rise = riseAt(x, y, z);
    if (rise && 'size' in e && Array.isArray(e.size)) {
      const [w, , d] = e.size as [number, number, number];
      const [c, s] = 'yaw' in e && e.yaw ? [Math.cos(e.yaw), Math.sin(e.yaw)] : [1, 0];
      if ([[-1, -1], [-1, 1], [1, -1], [1, 1]].some(([i, k]) => !riseAt(x + ((i! * w) / 2 - 0.01 * i!) * c + ((k! * d) / 2 - 0.01 * k!) * s, y, z - ((i! * w) / 2 - 0.01 * i!) * s + ((k! * d) / 2 - 0.01 * k!) * c))) rise = 0;
    }
    if (!rise && e.kind === 'prop') rise = riseOfHung(e);
    let to: MapEntity = rise ? { ...e, position: [x, cm(y + rise), z] } : e;
    if (to.kind === 'zipline') {
      const [ex, ey, ez] = to.end;
      const far = riseAt(x + ex, y + ey, z + ez) - rise;
      if (far) to = { ...to, end: [ex, cm(ey + far), ez] };
    }
    if (to === e) continue;
    before.push(e);
    after.push(to);
  }
  return before.length ? { kind: 'updateEntities', before, after } : null;
}

/** A command with the things that go up beside it, as one step. */
const withThings = <R extends { command: EditCommand }>(r: R | { error: string }, things: EditCommand | null): R | { error: string } => ('error' in r || !things ? r : { ...r, command: { kind: 'batch', commands: [r.command, things] } });

/**
 * Whether a building's ground storey is a cellar: a house drawn from Level −1 up, whose basement is its first storey.
 * (The Structure Designer counts from its Ground, and refuses it itself: structureDesign.ts designRefusal.)
 */
function drawnFromBelow(doc: MapDocument, b: PlacedBuilding): boolean {
  const st = b.def.building.storeys.find((s) => s.z === 0);
  return !!st && doc.metadata.id !== DESIGN_MAP && inTheEarth(doc.terrain, b.placement, b.def, st);
}

/**
 * A building of the map's own that stands on a hill, counted from there: the command that writes it so, null where there
 * is nothing to do. Drawn on an upper level it counts its storeys from Ground (placeOrJoin), and has no ground storey
 * for a plinth's base and steps to go under. Where the level under its lowest floor lies in the earth, that floor is
 * its ground floor: the same building in the same place, without the posts that ran down inside the hill.
 */
function countFromHill(doc: MapDocument, b: PlacedBuilding, library: SetPieceLibrary): Result | null {
  const low = b.def.building.storeys.filter((s) => s.bays.length).sort((s, t) => s.z - t.z)[0];
  if (!low || low.z <= 0 || isStructureCopy(doc, b) || !inTheEarth(doc.terrain, b.placement, b.def, { ...low, z: low.z - 1 })) return null;
  // (The map's own building has one copy: what that holds of its own is the building's.)
  const own = ownTaken(doc, piecesFor(doc, library), b.placement, b.def.building);
  const building = shiftBuilding(madeAnew(b.def, own.building), 0, 0, -low.z);
  const placement = { ...own.copy, z: b.placement.z + low.z };
  return writeBuilding(doc, { placement, def: { ...b.def, ...buildingDefinition(b.def.id, b.def.displayName, building) } }, building, library, [placement]);
}

/**
 * (v68) A building's plinth (the building card): its ground floor raised that far over the ground on a solid base,
 * steps from every ground-storey way out down to it. Every copy rises (or comes down) by the change, so the ground
 * outside stays where it was, and so do the props and lights of its own that stand on it (`onGroundOutside`); `null` or
 * 0 takes the plinth away. Refused with a basement. (The bay the steps come down
 * in isn't claimed, setPieceFootprint: what stands there isn't asked.)
 */
export function plinthCommand(doc: MapDocument, placementId: string, plinth: number | null, library: SetPieceLibrary = builtInSetPieces()): Result {
  if (!isOne(doc)) return parted(doc, library, (one) => plinthCommand(one, buildingId(doc, placementId, library), plinth, library));
  const b = buildingsOn(doc, library).find((x) => x.placement.id === placementId);
  if (!b) return { error: 'Not a building' };
  const was = b.def.building.plinth ?? 0;
  const to = plinth ?? 0;
  if (to !== 0 && !(PLINTH_HEIGHTS as readonly number[]).includes(to)) return { error: `A plinth is ${PLINTH_HEIGHTS.join(', ')} m` };
  if (to === was) return { error: to ? 'Its plinth is that high already' : 'It has no plinth' };
  if (to && (b.def.building.storeys.some((s) => s.z < 0 && s.bays.length) || drawnFromBelow(doc, b))) return { error: 'A building with a basement can’t stand on a plinth' };
  const onHill = to ? countFromHill(doc, b, library) : null;
  if (onHill) return chain(doc, onHill, (after) => plinthCommand(after, placementId, plinth, library));
  const { plinth: _old, ...rest } = b.def.building;
  void _old;
  if (rest.things) rest.things = rest.things.map((t) => (onGroundOutside(rest, t.position) ? { ...t, position: [t.position[0], Math.round((t.position[1] + was - to) * 1e6) / 1e6, t.position[2]] } : t));
  const copies = structureCopies(doc, b.def.id);
  const standing = copies.length ? copies : [b.placement];
  const raised = standing.map((p) => seatAt(p, structureDatum(p) + to - was));
  const things = mapThingsRaised(doc, standing.map((placement) => ({ b: { placement, def: b.def }, rise: to - was })), library);
  return withThings(writeBuilding(doc, b, to ? { ...rest, plinth: to } : rest, library, raised), things);
}

function commandFor(doc: MapDocument, def: SetPieceDefinition, before: readonly SetPiecePlacement[], after: readonly SetPiecePlacement[], library: SetPieceLibrary, main = after[0]?.id ?? ''): Result {
  const defsBefore = doc.setPieceDefs ?? null;
  const moving = new Set(after.map((p) => p.id));
  const keep = (defsBefore ?? []).filter((d) => d.id !== def.id);
  // An old definition goes once nothing names it.
  const stillUsed = (id: string) => (doc.setPieces ?? []).some((p) => p.piece === id && !moving.has(p.id)) || after.some((p) => p.piece === id);
  const left = new Set(before.map((p) => p.piece).filter((id) => id !== def.id && !stillUsed(id)));
  const defsAfter = [...keep.filter((d) => !left.has(d.id)), def];
  // (One too big for a piece of the map's is parted into sections: parting.ts. In the designer it is one piece, and refused.)
  const refused = isOne(doc) && doc.metadata.id !== DESIGN_MAP ? null : buildingRefusal(def);
  if (refused) return { error: refused };
  const tryDoc: MapDocument = { ...doc, setPieceDefs: defsAfter };
  const check = checkLayout(tryDoc, { setPieces: after }, before.map((p) => p.id), coreCatalog, library);
  if (!check.ok) return { error: check.reason };
  const commands: EditCommand[] = [{ kind: 'setSetPieceDefs', before: defsBefore, after: defsAfter }];
  commands.push(before.length ? { kind: 'updateSetPieces', before: [...before], after: [...after] } : { kind: 'addSetPieces', setPieces: [...after] });
  return { command: { kind: 'batch', commands }, placement: main };
}

/**
 * Why no change to a building can be written as it stands, or null when one can: what writeBuilding and commandFor answer
 * whatever the change, for a tool whose own answer is only that nothing changed (Paint). It holds both a plinth and a
 * basement (joined so before 2026-12-22), or a copy of it stands in something else: a Snap copy goes up with ground
 * raised under it, also into what stands on the level above (structures.ts withStructuresReseated doesn't ask).
 */
export function buildingStuck(doc: MapDocument, placementId: string, library: SetPieceLibrary = builtInSetPieces()): string | null {
  const b = buildingsOn(doc, library).find((x) => x.placement.id === placementId);
  if (!b) return null;
  if (b.def.building.plinth && b.def.building.storeys.some((s) => s.z < 0)) return PLINTH_ON_BASEMENT;
  const copies = structureCopies(doc, b.def.id);
  const check = checkLayout(doc, { setPieces: copies }, copies.map((p) => p.id), coreCatalog, library);
  return check.ok ? null : `This building can't be changed where ${copies.length > 1 ? 'its copies stand' : 'it stands'}: ${check.reason}`;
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

const byBay = (a: string, b: string): number => {
  const [ax, ay] = parseBay(a);
  const [bx, by] = parseBay(b);
  return ay - by || ax - bx;
};

/**
 * A storey with its bays sorted, its edges re-keyed to its bays, empty lists dropped. (v62, free building) A bay with
 * nothing left on it (no floor, no ceiling put there, no wall or opening round it, no stair) goes, and its neighbours'
 * sides toward it are left open: taking out a free-standing wall never stands a wall up beside it.
 */
function tidyStorey(s: BuildingStorey): BuildingStorey {
  let set = new Set(s.bays);
  let edgesIn = s.edges;
  const stairKeys = new Set((s.stairs ?? []).flatMap((st) => stairBays(st).map(([x, y]) => bayKey(x, y))));
  const ceil = new Set(s.ceiling ?? []);
  // (v75) A deck or a flight of steps keeps its bay.
  const deckKeys = new Set((s.decks ?? []).map((d) => d.bay));
  // (v63) A post put on a corner keeps the bays round it.
  const postBays = new Set(Object.entries(s.posts ?? {}).flatMap(([k, v]) => (v === 'none' ? [] : cornerBays(...parseBay(k)))));
  const empty = (s.noFloor ?? []).filter((k) => {
    if (!set.has(k) || ceil.has(k) || stairKeys.has(k) || postBays.has(k) || deckKeys.has(k)) return false;
    const [x, y] = parseBay(k);
    return SIDES.every((side) => edgeAt(s, set, gridEdgeOf(x, y, side)).style === 'none');
  });
  if (empty.length) {
    const gone = new Set(empty);
    const kept = new Set([...set].filter((k) => !gone.has(k)));
    const edges = { ...(s.edges ?? {}) };
    for (const k of gone) {
      const [x, y] = parseBay(k);
      for (const side of SIDES) {
        const n = bayKey(x + SIDE_DIRS[side][0], y + SIDE_DIRS[side][1]);
        if (!kept.has(n)) continue;
        const g = gridEdgeOf(x, y, side);
        if (edgeAt(s, set, g).style !== 'none') continue;
        const old = canonicalEdgeKey(set, g);
        if (old) delete edges[old];
        edges[canonicalEdgeKey(kept, g)!] = 'open';
      }
    }
    set = kept;
    edgesIn = edges;
  }
  const bays = [...set].sort(byBay);
  const edges = rekeyEdges(set, edgesIn);
  const stairs = (s.stairs ?? []).filter((st) => stairBays(st).every(([x, y]) => set.has(bayKey(x, y))));
  const list = (l: readonly string[] | undefined) => [...new Set(l ?? [])].filter((k) => set.has(k)).sort(byBay);
  // (v76) Holes in its floored bays, one entry a bay (its quarters together); all four quarters is no floor at all.
  const cut = new Map<string, Set<FloorQuarter>>();
  for (const h of s.holes ?? []) if (set.has(h.bay) && !stairKeys.has(h.bay) && !(s.noFloor ?? []).includes(h.bay)) for (const q of h.at) (cut.get(h.bay) ?? cut.set(h.bay, new Set()).get(h.bay)!).add(q);
  const holes = [...cut].filter(([, at]) => at.size < 4).map(([bay, at]) => ({ bay, at: FLOOR_QUARTERS.filter((q) => at.has(q)) })).sort((p, q) => byBay(p.bay, q.bay));
  const noFloor = list([...(s.noFloor ?? []), ...[...cut].filter(([, at]) => at.size === 4).map(([bay]) => bay)]);
  const ceiling = list(s.ceiling);
  const noCeiling = list(s.noCeiling);
  const noSupports = list(s.noSupports);
  // (v75) Decks on its bays, one a bay (the last one put there), in bay order; never under a stair.
  const decks = [...new Map((s.decks ?? []).filter((d) => set.has(d.bay) && !stairKeys.has(d.bay)).map((d) => [d.bay, d] as const)).values()].sort((p, q) => byBay(p.bay, q.bay));
  // (v63) Posts on corners of its bays, in corner order.
  const posts = Object.fromEntries(
    Object.entries(s.posts ?? {})
      .filter(([k]) => cornerBays(...parseBay(k)).some((q) => set.has(q)))
      .sort(([a], [b]) => byBay(a, b)),
  );
  return {
    z: s.z,
    bays,
    ...(Object.keys(edges).length ? { edges } : {}),
    ...(stairs.length ? { stairs } : {}),
    ...(noFloor.length ? { noFloor } : {}),
    ...(ceiling.length ? { ceiling } : {}),
    ...(noCeiling.length ? { noCeiling } : {}),
    ...(noSupports.length ? { noSupports } : {}),
    ...(decks.length ? { decks } : {}),
    ...(holes.length ? { holes } : {}),
    ...(Object.keys(posts).length ? { posts } : {}),
    ...(s.style ? { style: s.style } : {}),
  };
}

/** A building's choices with every storey tidied (tidyStorey), the empty ones gone, from the lowest up: as an edit writes them. */
export const tidiedBuilding = (b: BuildingData): BuildingData => ({ ...b, storeys: b.storeys.map(tidyStorey).filter((s) => s.bays.length).sort((p, q) => p.z - q.z) });

/** Two Build tool steps as one undo step: `next` worked out on the map as `first` leaves it. */
function chain(doc: MapDocument, first: Result, next: (after: MapDocument) => Result): Result {
  if ('error' in first) return first;
  const r = next(applyCommand(doc, first.command));
  if ('error' in r) return r;
  return { command: { kind: 'batch', commands: [first.command, r.command] }, placement: r.placement };
}

export const cloneBuilding = (b: BuildingData): BuildingData => structuredClone(b);

/** The building's storey at frame level z, made if it has none. */
export function storeyFor(b: BuildingData, z: number): BuildingStorey {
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
 * them (overlapped), or straight above or below, in the map's order (the first is the one the others merge into). A
 * structure's copy edited in place (`inPlace`) comes first of all: the others go into the structure being edited.
 */
export function buildingsToJoin(doc: MapDocument, bays: readonly (readonly [number, number])[], level: number, library?: SetPieceLibrary, skip: ReadonlySet<string> = new Set(), inPlace?: string, structures = false): { b: PlacedBuilding; overlaps: boolean; onTop: boolean }[] {
  const out: { b: PlacedBuilding; overlaps: boolean; onTop: boolean }[] = [];
  for (const b of buildingsOn(doc, library)) {
    if (skip.has(b.placement.id)) continue;
    // A structure's copy is joined only while it is edited in place (question 5a), a mirrored building never.
    // `structures`: only what it touches and doesn't join (MapMaker's hover card names it).
    if ((b.placement.mirror || (b.placement.id !== inPlace && isStructureCopy(doc, b))) !== structures) continue;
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
          if (!set.has(bayKey(...ownBay(b, nx, ny)))) continue;
          touches = true;
          if (dz !== -1) beside = true;
          if (dz === 0 && nx === x && ny === y) overlaps = true;
        }
      }
    }
    if (touches) out.push({ b, overlaps, onTop: !beside });
  }
  const edited = out.findIndex((j) => j.b.placement.id === inPlace);
  if (edited > 0) out.unshift(...out.splice(edited, 1));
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
export function roomCommand(doc: MapDocument, rect: BayRect, level: number, kind: 'room' | 'floor' = 'room', library: SetPieceLibrary = builtInSetPieces(), opts: { inPlace?: string } = {}): Result<{ command: EditCommand; placement: string; ownLevel?: true }> {
  if (!isOne(doc)) return parted(doc, library, (one) => roomCommand(one, rect, level, kind, library, inPlaceOn(doc, opts, library)));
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
  // Drawn wholly inside a building's storey (designing a floor, 1d): no walls added (owner, 2026-12-11); a floor taken out comes back.
  if (bays.every(([x, y]) => buildingAt(doc, x, y, level, library))) return roomInsideCommand(doc, rect, level, kind, library);
  // (A Room brings its ceiling: one taken out by hand under it comes back. v62.)
  return placePiece(doc, building, minX, minY, bays, level, library, { inPlace: opts.inPlace, clearCeiling: kind === 'room' });
}

/** Ground to walk on and nothing else: a street, yard or other open tile with nothing in it over a step high. */
const isPavingTile = (def: TileDefinition): boolean => !!def.open && ![...(def.solids ?? []), ...(def.extraFloors ?? [])].some((b) => b.kind !== 'trim' && b.max[1] > PLAYER.maxStepHeight);
/** The same of a building's bays (a Floor drawn on open ground): under the sky, no wall round them, no stair or deck on them. */
function isPavingFloor(st: BuildingStorey, bays: readonly string[], roofed: boolean): boolean {
  const set = new Set(st.bays);
  const taken = new Set([...ceilingBays(st, set, roofed), ...(st.decks ?? []).map((d) => d.bay), ...(st.stairs ?? []).flatMap((s) => stairBays(s).map(([x, y]) => bayKey(x, y)))]);
  return bays.every((k) => !taken.has(k) && SIDES.every((side) => edgeAt(st, set, gridEdgeOf(...parseBay(k), side)).style === 'none'));
}

/**
 * Whether something is built under these map bays, between Ground (or `from`) and an upper level: a building's bay (every
 * copy's, turned and mirrored ones too; not of the copies in `but`), or the cell of another set piece or of a tile.
 * Paving on Ground is ground like any other: posts stand on it.
 */
export function builtUnder(doc: MapDocument, bays: readonly (readonly [number, number])[], level: number, library: SetPieceLibrary, but: ReadonlySet<string> = new Set(), from = 0): boolean {
  const cells = new Set(bays.map(([x, y]) => `${bayCell(x, y)}`));
  for (const t of doc.classicStructure.tiles) {
    const def = coreCatalog.get(t.tile);
    if (def && placementCells(t)!.some(([x, y, z]) => z >= from && z < level && cells.has(`${x},${y}`) && !(z === 0 && isPavingTile(def)))) return true;
  }
  const pieces = piecesFor(doc, library);
  for (const p of doc.setPieces ?? []) {
    const def = pieces.get(p.piece);
    if (!def || but.has(p.id)) continue;
    // (Raised over the level under it, it stands over that one all the same.)
    const between = (z: number) => z < level && z >= ((p.lift ?? 0) > 0 ? from - 1 : from);
    if (!isBuilding(def)) {
      if (setPieceFootprint(p, def).some(([x, y, z]) => between(z) && cells.has(`${x},${y}`))) return true;
      continue;
    }
    const over = new Set(bays.map(([x, y]) => bayKey(...ownBay({ placement: p, def }, x, y))));
    for (const s of def.building.storeys) {
      const under = between(p.z + s.z) ? s.bays.filter((k) => over.has(k)) : [];
      if (under.length && (p.z + s.z > 0 || !isPavingFloor(s, under, def.building.roof !== 'none'))) return true;
    }
  }
  return false;
}

/**
 * A new small building (its storey 0 in frame bays from map bay (minX, minY): an unturned placement anchored there) on a
 * level: it joins every building it touches or is drawn over (mergeCommand: one wall on each shared edge), else it is a
 * building of its own. Room and Floor, and (free building, v62) a Wall, Opening, Ceiling, Roof or Stair on open ground.
 * `ownLevel`: no supports carry it down from that upper level.
 */
function placePiece(doc: MapDocument, building: BuildingData, minX: number, minY: number, bays: readonly (readonly [number, number])[], level: number, library: SetPieceLibrary, opts: { inPlace?: string; clearCeiling?: boolean } = {}): Result<{ command: EditCommand; placement: string; ownLevel?: true }> {
  const r = placeOrJoin(doc, building, minX, minY, bays, level, library, opts);
  // A mirrored building takes nothing in: said where that is why it can't be. In the Structure Designer all that is
  // drawn is one structure, so nothing goes up beside a mirrored one; on the map, what lies over a mirrored building.
  const holds = (b: PlacedBuilding) => {
    const its = b.placement.mirror ? setPieceBays(b.placement, b.def) : null;
    return !!its && bays.some(([x, y]) => its.has(`${x - 1},${y - 1},${level}`));
  };
  const b =
    doc.metadata.id === DESIGN_MAP ? buildingsOn(doc, library).find((x) => x.placement.mirror)
    : 'error' in r ? buildingsToJoin(doc, bays, level, library, new Set(), undefined, true).find((x) => holds(x.b))?.b
    : undefined;
  return b ? { error: mirroredWords(doc, b.def.displayName) } : r;
}

/** What placePiece makes, or why it can't, whatever stands in the way. */
function placeOrJoin(doc: MapDocument, building: BuildingData, minX: number, minY: number, bays: readonly (readonly [number, number])[], level: number, library: SetPieceLibrary, opts: { inPlace?: string; clearCeiling?: boolean } = {}): Result<{ command: EditCommand; placement: string; ownLevel?: true }> {
  const ax = Math.floor(minX / 2);
  const ay = Math.floor(minY / 2);
  const ox = minX - 2 * ax;
  const oy = minY - 2 * ay;
  const joins = buildingsToJoin(doc, bays, level, library, new Set(), opts.inPlace);
  // Nothing goes down through what stands under an upper level (until 2026-12-22 posts did): the supports of its new bays
  // are off, as their card's switch has it. (In the Structure Designer all is one structure, which carries its own floors.)
  const over = level > 0 && !opts.inPlace && doc.metadata.id !== DESIGN_MAP && builtUnder(doc, bays, level, library, new Set(joins.map((j) => j.b.placement.id)));
  const isNew = (z: number) => (k: string) => !buildingAt(doc, minX + parseBay(k)[0], minY + parseBay(k)[1], level + z, library);
  const piece: BuildingData = over ? { ...building, storeys: building.storeys.map((s) => ({ ...s, noSupports: s.bays.filter(isNew(s.z)) })) } : building;
  if (joins.length) {
    // The piece as a building of its own, in map bays (an unturned placement at its south-west bay), merged.
    const room: PlacedBuilding = {
      placement: { id: '', piece: '', x: ax, y: ay, z: level, rotation: 0 as Rotation, mirror: false, bay: [ox, oy] },
      def: { ...buildingDefinition('local.room', 'Room', piece), building: piece },
    };
    const overlapped = new Set(joins.filter((j) => j.overlaps).map((j) => j.b.placement.id));
    return mergeCommand(doc, joins[0]!.b, [...joins.slice(1).map((j) => j.b), room], library, overlapped, opts.clearCeiling);
  }
  // A new building: anchored at its south-west bay.
  const id = uniqueDefId(doc, 'local.building');
  // (MapMaker 2b, 1d's open point (b)) Drawn on an upper level, it stands on the ground level: its storey is that many
  // over its datum, so the Supports rule carries it down over open ground, and what is drawn under it or beside it later
  // is its ground floor (no basement). Too tall that way: it stands on the level itself.
  if (level > 0 && !opts.inPlace) {
    const up: BuildingData = { ...piece, storeys: piece.storeys.map((s) => ({ ...s, z: s.z + level })) };
    const def = buildingDefinition(id, 'Building', up);
    const placement: SetPiecePlacement = { id: newId('bld'), piece: id, x: ax, y: ay, z: 0, rotation: 0 as Rotation, mirror: false, ...(ox || oy ? { bay: [ox, oy] as [number, number] } : {}) };
    const r = buildingRefusal(def) ? { error: '' } : commandFor(doc, def, [], [placement], library);
    if (!('error' in r)) return { command: r.command, placement: placement.id, ...(over ? { ownLevel: true as const } : {}) };
  }
  const def = buildingDefinition(id, 'Building', building);
  const placement: SetPiecePlacement = { id: newId('bld'), piece: id, x: ax, y: ay, z: level, rotation: 0 as Rotation, mirror: false, ...(ox || oy ? { bay: [ox, oy] as [number, number] } : {}) };
  const r = commandFor(doc, def, [], [placement], library);
  return 'error' in r ? r : { command: r.command, placement: placement.id, ...(level > 0 ? { ownLevel: true as const } : {}) };
}

/** A map bay edge's key ("x,y:S"), whichever of its two bays names it. */
const mapEdgeKey = (e: MapEdge): string => gridEdgeKey(gridEdgeOf(e.bay[0], e.bay[1], e.side));

/**
 * Free building (v62; QUEUE plan item 1.5, part B (2): "every part anywhere … a part on open ground starts its own
 * small structure, touching a building joins it with the one-wall rule"): a small building of these map bays on a
 * level, every side of it left open but `walls` (map bay edges on its outline: a wall, or an opening), with no floor
 * (`floor` false: a wall or ceiling standing on open ground, on the ground's own surface) and a ceiling (`ceiling`).
 * `inner`: edges between its own bays with a wall (a ladder's wall). Placed by placePiece (joins what it touches).
 */
function freePiece(doc: MapDocument, bays: readonly (readonly [number, number])[], level: number, library: SetPieceLibrary, opts: { walls?: ReadonlyMap<string, BuildingEdge>; inner?: ReadonlySet<string>; floor?: boolean; ceiling?: boolean; inPlace?: string; posts?: ReadonlyMap<string, PostLook> }): Result {
  const minX = Math.min(...bays.map((b) => b[0]));
  const minY = Math.min(...bays.map((b) => b[1]));
  const frame = bays.map(([x, y]) => bayKey(x - minX, y - minY));
  const set = new Set(frame);
  const edges: Record<string, BuildingEdge> = {};
  for (const [x, y] of bays) {
    for (const side of SIDES) {
      const g = gridEdgeOf(x - minX, y - minY, side);
      const mk = mapEdgeKey({ bay: [x, y], side });
      const key = canonicalEdgeKey(set, g)!;
      if (!isOutline(set, g)) {
        if (opts.inner?.has(mk)) edges[key] = 'wall';
        continue;
      }
      const v = opts.walls?.get(mk) ?? 'open';
      // (A wall is what an outline edge is by itself: stored only when it is something else.)
      if (v !== 'wall') edges[key] = v;
      else delete edges[key];
    }
  }
  const storey: BuildingStorey = {
    z: 0,
    bays: frame,
    ...(Object.keys(edges).length ? { edges: sortRecord(edges) } : {}),
    ...(opts.floor === false ? { noFloor: [...frame] } : {}),
    ...(opts.ceiling ? { ceiling: [...frame] } : {}),
    // (v63) posts by map corner (the map bay it is the south-west corner of), in the frame.
    ...(opts.posts?.size ? { posts: Object.fromEntries([...opts.posts].map(([k, v]) => { const [x, y] = parseBay(k); return [bayKey(x - minX, y - minY), v]; })) } : {}),
  };
  const building: BuildingData = { roof: 'flat', storeys: [tidyStorey(storey)] };
  if (!building.storeys[0]!.bays.length) return { error: 'Nothing to build here' };
  return placePiece(doc, building, minX, minY, bays, level, library, { inPlace: opts.inPlace });
}

/**
 * The building a rectangle of bays lies wholly inside on a level (every bay one of its bays there), or null: a Room drawn
 * there is part of it (roomInsideCommand: no walls added), not a new building.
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
 * A Room or Floor drawn wholly inside a building's storey. The owner, 2026-12-11: a Room inside a building adds no walls
 * ("if i added a 'room' tile to a larger 'room' it would be redundant … should be left to the user in how they want
 * walls placed"): where a floor was taken out it comes back (as Floor does), one undo step, and no wall goes up; where
 * every bay has its floor it changes nothing and says so (a note: `note` set, not a refusal; nothing to undo).
 */
function roomInsideCommand(doc: MapDocument, rect: BayRect, level: number, kind: 'room' | 'floor', library: SetPieceLibrary): Result {
  const b = roomInside(doc, rect, level, library);
  if (!b) return { error: 'This spans two buildings: draw it inside one, or past their walls to join them' };
  const name = b.def.displayName;
  const building = cloneBuilding(b.def.building);
  const st = storeyFor(building, level - b.placement.z);
  const frameRect = new Set(rectBays(rect).map(([x, y]) => bayKey(...toFrame(b.placement, x, y))));
  const bareBefore = st.noFloor?.length ?? 0;
  st.noFloor = (st.noFloor ?? []).filter((k) => !frameRect.has(k));
  if (bareBefore !== st.noFloor.length) return writeBuilding(doc, b, building, library);
  if (kind === 'floor') return { error: 'There is floor here already: draw walls with Wall' };
  const note = { error: `Already part of ${name}’s room: draw walls with Wall`, note: true };
  return note;
}

// ---------------------------------------------------------------- joining buildings

/** An edge's choice as the merge weighs it: an opening (any style but wall and open), a wall, or open. */
const isOpeningChoice = (v: BuildingEdge | undefined): boolean => v !== undefined && v !== 'wall' && v !== 'open';

/** A bay edge of one placement's frame in another's (through the map). */
export function edgeBetween(from: SetPiecePlacement, to: SetPiecePlacement, e: GridEdge): GridEdge {
  const [x, y, side] = gridEdgeBays(e)[0];
  const [mx, my] = toMap(from, x, y);
  const [fx, fy] = toFrame(to, mx, my);
  return gridEdgeOf(fx, fy, sideToFrame(to, sideToMap(from, side)));
}
/** A bay of one placement's frame in another's (through the map). */
const bayBetween = (from: SetPiecePlacement, to: SetPiecePlacement, k: string): string => bayKey(...toFrame(to, ...toMap(from, ...parseBay(k))));
/** A corner's key where `map` takes its bays (it is named by the bay it is the south-west corner of: turned, the corner of the four bays round it). */
const cornerThrough = (k: string, map: (k: string) => string): string => {
  const quads = cornerBays(...parseBay(k)).map((q) => parseBay(map(q)));
  return bayKey(Math.max(...quads.map((q) => q[0])), Math.max(...quads.map((q) => q[1])));
};

/**
 * (v69) What goes along with the parts of buildings merged into `target`: their paint and the parts left out, at their
 * addresses in its frame. So does what their copies hold of their own ("Keep current look", older maps): paint and
 * parts left out by number, and Materials and a style where the target's copy has others, as paint on the parts that
 * wear them (`copyLook`; a style's trim has no such place: the joined building's is the target's).
 * A part the target has there on the map keeps its look: the wall between two that touch, the post they share. The
 * roofs and the base of a plinth go along as they were dressed (`roofs`), and are matched by place: roofsKept. Not the
 * rails round a stairwell, which are counted along all of a storey's: those are others now.
 */
function dressAlong(stood: Pick<MapDocument, 'setPieces'>, pieces: ReadonlyMap<string, SetPieceDefinition>, library: SetPieceLibrary, target: PlacedBuilding, sources: readonly PlacedBuilding[]): { paint: Record<string, SurfaceStyle>; hide: Set<string>; roofs: DressedRoofs[] } {
  const T = target.placement;
  const paint: Record<string, SurfaceStyle> = {};
  const hide = new Set<string>();
  const roofs: DressedRoofs[] = [];
  for (const src of sources) {
    const P = src.placement;
    const own = pairsKept(ownTaken(stood, pieces, P, src.def.building).building, src.def);
    const worn: Record<string, SurfaceStyle> = { ...own.paint };
    const def = P.overrides?.roles || P.pack ? pieceAsItStands(stood, pieces, P) : undefined;
    const rules = def && derivationOf(def)?.rules;
    if (def && rules) {
      def.parts.forEach((q, i) => {
        const d = buildingPartDress(def, i);
        const role = d?.role;
        const style = role && copyLook(P, def, { role, storey: q.kind === 'block' && q.material && typeof q.material === 'object' ? q.material.storey : undefined }, library);
        if (!style) return;
        // (What the target's copy holds for the same part: on its storey there, where such a part names one.)
        const there = copyLook(T, target.def, { role, storey: storeyStyled(rules[i]!, role) ? P.z + Number(d.addresses[0]!.split(':')[0]) - T.z : undefined }, library);
        if (!there || style.material !== there.material || (style.tint ?? null) !== (there.tint ?? null)) for (const at of d.addresses) worn[at] ??= { material: style.material, tint: style.tint ?? null };
      });
    }
    // (The room being drawn, no placement yet, had no roof before.)
    // (A base left out was under it alone: the joined building's isn't.)
    if (P.id) roofs.push({ b: src, paint: worn, hide: own.hide?.filter((at) => !at.includes(':plinth:')) });
    const carry = (at: string): string | null => {
      const [, z, what, side, where, n] = /^(-?\d+):([a-z]+):([hv]?)(-?\d+,-?\d+)(#\d+)?$/.exec(at) ?? [];
      if (!where || what === 'roof' || what === 'plinth') return null;
      const there = (k: string) => bayBetween(P, T, k);
      const to = side ? gridEdgeKey(edgeBetween(P, T, parseGridEdgeKey(side + where))) : what === 'post' ? cornerThrough(where, there) : there(where);
      return `${P.z + Number(z) - T.z}:${what}:${to}${n ?? ''}`;
    };
    for (const [at, style] of Object.entries(worn)) {
      const to = carry(at);
      if (to) paint[to] ??= style;
    }
    for (const at of own.hide ?? []) {
      // (A deck may go on over both now: it isn't left out.)
      const to = at.includes(':deck:') ? null : carry(at);
      if (to) hide.add(to);
    }
  }
  if (!Object.keys(paint).length && !hide.size) return { paint, hide, roofs };
  for (const at of derivationOf(pieceAsItStands(stood, pieces, T) ?? target.def)!.addresses.flat()) {
    delete paint[at];
    hide.delete(at);
  }
  return { paint, hide, roofs };
}

/** A building's roofs (and its plinth's base) as they stood before an edit: the paint on them and the parts left out, by address. */
type DressedRoofs = { b: PlacedBuilding } & Pick<BuildingData, 'paint' | 'hide'>;
/** The parts of a roof are held by their number along all of it: `0:parapet:0#3`, `0:roof:0,0#8`; a slab of the base by its south-west bay: `0:plinth:0,0`. */
const ON_ROOF = /^(-?\d+):(parapet|roof|plinth):/;

/**
 * The kind of part one of a roof's is: on a gable or a lean-to a course of its wall, the lining under its skin, the last
 * strip of the high wall; on a hip a board along one of its hip lines, the foot under it all (its `last`); else its
 * material's role, which way it is turned, and whether it slopes.
 */
function roofPart(roof: BuildingData['roof'], q: BlockPart, last: boolean): string {
  const role = (q.material as { role: string }).role;
  // (A dome's differ by their place alone: so one saved as a heap of squares hands its paint on by height.)
  if (roof === 'cone') return role;
  const sloped = !!(q.pitch || q.roll);
  if (role === 'stone' && (roof === 'gable' || roof === 'lean_to')) return sloped ? 'lining' : roof === 'lean_to' && Math.min(q.size[0], q.size[2]) === ROOF_STRIP ? 'strip' : 'course';
  if (roof === 'hip' && role === 'trim' && sloped) return 'board';
  if (roof === 'hip' && role === 'roof' && !sloped && last) return 'foot';
  return [role, q.yaw ?? 0, sloped].join();
}
/**
 * Whose look a part takes on a roof made before there was one of its kind. The lining and the last strip (2026-12-24) go
 * with the courses of the wall there, the lining with the lowest, the strip with the topmost, left out with them too; a
 * hip's boards (2026-12-25) wear what its ridge cap wore, its foot what the lowest strips did, and both are there.
 */
const ROOF_BEFORE: Record<string, { kind: string; out: boolean }> = {
  lining: { kind: 'course', out: true },
  strip: { kind: 'course', out: true },
  board: { kind: 'trim,0,false', out: false },
  foot: { kind: 'roof,0,true', out: false },
};

/**
 * The roofs of a building placed as `p`, as they lie on the map: each side of a flat one's parapet (its coping is
 * another), a sloped one whole; and each slab of its plinth's base. `on`: its level and what it is; `lo`, `hi`: from and
 * to, along x and z (m; a sloped one's whole rectangle of bays). Its parts: the address, the kind of part, and `place`:
 * which way from the roof's middle (0, 0: over it), and how high among its kind (0 to 1). A longer or higher roof has
 * the same part there. `age`: by the rules of then (rulesAgeOf: a hip made before 2026-12-25 counts other strips).
 */
function roofsOf(p: SetPiecePlacement, def: SetPieceDefinition, building: BuildingData, base: boolean, age: RulesAge = 0) {
  const onMap = (x: number, z: number): number[] => {
    const at = placePoint(p, def, [x, 0, z]);
    return [at[0], at[2]];
  };
  // (The base's slabs lie as the floor's do, which paint on the floor divides: read with it, and with none left out.)
  const { hide: _h, ...all } = building;
  void _h;
  const d = base && building.plinth ? deriveBuilding(all) : null;
  const slabs = d?.addresses.flatMap(([at], i): [string, BlockPart[]][] => (at!.includes(':plinth:') ? [[at!, [d.parts[i] as BlockPart]]] : [])) ?? [];
  return [...blocksAlone(building, age), ...slabs].flatMap(([site, blocks]) => {
    const [head, storey, what] = ON_ROOF.exec(site) ?? [];
    if (!head) return [];
    const parts = blocks.map((q, n) => ({ ...q, at: n ? `${site}#${n}` : site, kind: what === 'plinth' ? what : roofPart(building.roof, q, n === blocks.length - 1) }));
    return (what === 'parapet' ? parts.map((q) => [q]) : [parts]).map((own) => {
      const [x, z] = ([0, 2] as const).map((k) => {
        const ends = own.filter((q) => !q.pitch && !q.roll).flatMap((q) => [q.position[k] - q.size[k] / 2, q.position[k] + q.size[k] / 2]);
        const [from, to] = [Math.min(...ends), Math.max(...ends)];
        if (what !== 'roof') return [from, to];
        // (roofShape: from the south-west bay in its address; a dome stands on its rectangle's middle, a lean-to's wall on its high side.)
        const start = (parseBay(site.slice(head.length))[k / 2]! - 1) * BAY;
        return [start, building.roof === 'lean_to' ? to : from + to - start];
      });
      const [a, b] = [onMap(x![0]!, z![0]!), onMap(x![1]!, z![1]!)];
      const lo = a.map((v, k) => Math.min(v, b[k]!));
      const hi = a.map((v, k) => Math.max(v, b[k]!));
      // (A dome is as round on a long room: its parts lie by their true way out, not the room's, and by their tops, as its core stands on the roof.)
      const dome = building.roof === 'cone' && what === 'roof';
      const height = (q: Pick<BlockPart, 'position' | 'size'>): number => q.position[1] + (dome ? q.size[1] : 0);
      const placed = own.map((part) => {
        const { at, kind, position, yaw } = part;
        const out = onMap(position[0], position[2]).map((v, k) => (2 * v - lo[k]! - hi[k]!) / (dome ? 1 : hi[k]! - lo[k]!));
        const far = Math.hypot(...out);
        const ys = own.filter((q) => q.kind === kind).map(height);
        const low = Math.min(...ys);
        // (A hip's topmost strips lie 3 % of the way out from its middle, a cap on it is off by a rounding.)
        return { at, kind, yaw: yaw ?? 0, place: [...out.map((v) => (far > 0.01 ? v / far : 0)), kind === 'strip' ? 1 : (height(part) - low) / (Math.max(...ys) - low || 1)] };
      });
      return { on: `${p.z + Number(storey)}:${what}`, lo, hi, parts: placed };
    });
  });
}

/**
 * The paint on a building's roofs and on its plinth's base, and what is left out there, after an edit. With other bays
 * the numbers there are other parts: a parapet is counted side by side round the outline, a sloped roof's parts from its
 * rectangle's south-west bay, and the base's slabs are others. So each takes, part for part, what the one in its place
 * had: the one it covers the most of, where it goes on over several (`others`: those of buildings merged into `b`). A
 * part stays left out where all of them had it left out.
 */
function roofsKept(building: BuildingData, b: PlacedBuilding, others: readonly DressedRoofs[]): BuildingData {
  const stood: DressedRoofs[] = [{ b, paint: building.paint, hide: building.hide }, ...others];
  if (!stood.some((s) => [...Object.keys(s.paint ?? {}), ...(s.hide ?? [])].some((at) => ON_ROOF.test(at)))) return building;
  // (Another kind of roof tried on: what is held stays as it is, for the way back, which is made by today's rules: a hip's
  // or a dome's counted by older ones is given their numbers first.)
  const { roof } = b.def.building;
  if (building.roof !== roof) return (roof === 'hip' && rulesAgeOf(b.def) > 2) || (roof === 'cone' && rulesAgeOf(b.def) > 0) ? { ...roofsKept({ ...building, roof }, b, others), roof: building.roof } : building;
  const base = stood.some((s) => [...Object.keys(s.paint ?? {}), ...(s.hide ?? [])].some((at) => at.includes(':plinth:')));
  // (By the rules its parts were made by: only what stood there, under the numbers it had.)
  const was = stood.flatMap((s) => roofsOf(s.b.placement, s.b.def, s.b.def.building, base, rulesAgeOf(s.b.def)).map((r) => ({ ...r, s })));
  const now = roofsOf(b.placement, b.def, building, base).filter((r) => was.some((o) => o.on === r.on));
  // What the parts that stood here had goes to the ones here now. The rest stays held, for the roof it is for: a storey's
  // that has none now, or numbers past the last part (a gable's, while a lean-to is tried).
  const moved = new Set([...was.filter((o) => o.s === stood[0] && now.some((r) => r.on === o.on)), ...now].flatMap((r) => r.parts.map((q) => q.at)));
  const paint = Object.fromEntries(Object.entries(building.paint ?? {}).filter(([at]) => !moved.has(at)));
  const hide = (building.hide ?? []).filter((at) => !moved.has(at));
  for (const r of now) {
    const over = (o: typeof r) => [0, 1].reduce((m2, k) => m2 * Math.max(0, Math.min(r.hi[k]!, o.hi[k]!) - Math.max(r.lo[k]!, o.lo[k]!)), 1);
    // (Half a square metre: more than a side shares with one it only crosses, at a corner.)
    const there = was.filter((o) => o.on === r.on && over(o) > 0.5).sort((o, q) => over(q) - over(o));
    for (const q of r.parts) {
      // (How high it is counts first. Where the ridge turned, the south slope goes on as the west one, the north slope as the east one.)
      // (Of parts in one place, the bars of a dome's cap, the one turned the same way.)
      const far = ({ yaw, place }: typeof q) => {
        const [x, z, high] = place.map((v, k) => v - q.place[k]!) as [number, number, number];
        return 99 * Math.abs(high) + Math.hypot(x, z) + Math.abs(x + z) / 100 + Math.abs(yaw - q.yaw) * 1e-9;
      };
      const had = there.flatMap(({ s, parts }) => {
        const own = parts.some((w) => w.kind === q.kind);
        const kind = own ? q.kind : ROOF_BEFORE[q.kind]?.kind;
        const o = parts.filter((w) => w.kind === kind).sort((v, w) => far(v) - far(w))[0];
        return o ? [{ style: s.paint?.[o.at], out: !!s.hide?.includes(o.at) && (own || ROOF_BEFORE[q.kind]!.out) }] : [];
      });
      if (had[0]?.style) paint[q.at] = had[0].style;
      if (had.length && had.every((o) => o.out)) hide.push(q.at);
    }
  }
  const next: BuildingData = { ...building, paint: sortedPaint(paint), hide: hide.sort() };
  if (!Object.keys(paint).length) delete next.paint;
  if (!hide.length) delete next.hide;
  return next;
}

/**
 * A building's choices with the walls whose pair of windows stood cut in two (building.ts pairsCut) as one part again,
 * as an edit makes them: such a wall wears what its half with the windows had, else what another part of it had, and is
 * left out only where all of it was.
 */
function pairsKept(building: BuildingData, def: SetPieceDefinition): BuildingData {
  const cut = building.paint || building.hide ? pairsCut(def) : [];
  if (!cut.length) return building;
  const paint = { ...(building.paint ?? {}) };
  const hide = new Set(building.hide ?? []);
  for (const at of cut) {
    const [site] = at[0]!.split('#') as [string];
    const worn = at.map((a) => paint[a]).find((s) => s);
    const out = at.every((a) => hide.has(a));
    for (const a of at) {
      delete paint[a];
      hide.delete(a);
    }
    if (worn) paint[site] = worn;
    if (out) hide.add(site);
  }
  const { paint: _p, hide: _h, ...bare } = building;
  void _p;
  void _h;
  return { ...bare, ...(Object.keys(paint).length ? { paint: sortedPaint(paint) } : {}), ...(hide.size ? { hide: [...hide].sort() } : {}) };
}

/**
 * A building's choices for parts made anew from them away from the map (the Structure Designer, "Save as set piece"): its
 * stored parts may be older than today's rules, and a part its sloped roof had not then goes with the wall beside it, as in
 * an edit on the map. `building`: the choices, where they are not `def`'s own.
 */
export const madeAnew = (def: PlacedBuilding['def'], building: BuildingData = def.building): BuildingData =>
  roofsKept(pairsKept(building, def), { placement: { id: 'anew', piece: def.id, x: 0, y: 0, z: 0, rotation: 0, mirror: false }, def }, []);

/**
 * Buildings merged into one (`target` keeps its placement, name and id; the others' placements go), one undo step:
 * their storeys taken into the target's frame by their levels on the map, their choices (walls, openings, stairs)
 * kept. On an edge two of them shared, one wall: an opening either had stays (the target's first), two edges left
 * open stay open, else a wall. A source in `overlapped` (a Room drawn over a building's bays) joins that building as
 * one room: no wall across where they meet, but an opening that stood there keeps its wall. `stood`: the copies on the
 * map before this step, which the numbers of paint its copies hold count in (default: as on `doc`).
 */
export function mergeCommand(doc: MapDocument, target: PlacedBuilding, joining: readonly PlacedBuilding[], library: SetPieceLibrary = builtInSetPieces(), overlapped: ReadonlySet<string> = new Set(), clearCeiling = false, stood: Pick<MapDocument, 'setPieces'> = doc): Result {
  if (!isOne(doc)) return parted(doc, library, (one) => mergeCommand(one, target, joining, library, overlapped, clearCeiling, stood === doc ? one : stood));
  // (Onto another's plinth it goes with its ground floor: one on a hill is counted from there first.)
  if (!target.def.building.plinth && joining.some((s) => s.def.building.plinth)) {
    const onHill = countFromHill(doc, target, library);
    if (onHill)
      return chain(doc, onHill, (after) => {
        const now = buildingsOn(after, library).find((b) => b.placement.id === target.placement.id)!;
        const then = stood === doc ? after : { setPieces: stood.setPieces?.map((p) => (p.id === now.placement.id ? now.placement : p)) };
        return mergeCommand(after, now, joining, library, overlapped, clearCeiling, then);
      });
  }
  // (v80) A copy that joins another building brings the walls and openings it has of its own.
  const sources = joining.map((src) => ({ placement: src.placement, def: pieceWith(src.def, src.placement) }));
  const T = target.placement;
  interface Work {
    bays: Set<string>;
    edges: Map<string, BuildingEdge>;
    stairs: BuildingStair[];
    /** Which placement each bay came from. */
    from: Map<string, string>;
    /** (v62) Bays some part gives a floor; ceilings put there by hand; ceilings taken out. */
    floored: Set<string>;
    ceiling: Set<string>;
    noCeiling: Set<string>;
    /** (v70) Bays whose supports are off. */
    noSupports: Set<string>;
    /** (v75) Decks and steps. */
    decks: BuildingDeck[];
    /** (v76) Floor holes. */
    holes: BuildingFloorHole[];
    /** (v63) Posts by corner. */
    posts: Map<string, PostLook | 'none'>;
  }
  const storeys = new Map<number, Work>();
  const work = (z: number): Work => storeys.get(z) ?? storeys.set(z, { bays: new Set(), edges: new Map(), stairs: [], from: new Map(), floored: new Set(), ceiling: new Set(), noCeiling: new Set(), noSupports: new Set(), decks: [], holes: [], posts: new Map() }).get(z)!;
  // (A bay keeps its floor where any of the merged buildings has one there: a Room or Floor drawn over a bay whose
  // floor was taken out brings it back.)
  const lists = (w: Work, s: BuildingStorey, map: (k: string) => string) => {
    const bare = new Set(s.noFloor ?? []);
    for (const k of s.bays) if (!bare.has(k)) w.floored.add(map(k));
    for (const k of s.ceiling ?? []) w.ceiling.add(map(k));
    for (const k of s.noCeiling ?? []) w.noCeiling.add(map(k));
    for (const k of s.noSupports ?? []) w.noSupports.add(map(k));
    for (const [k, v] of Object.entries(s.posts ?? {})) {
      const key = cornerThrough(k, map);
      if (!w.posts.has(key)) w.posts.set(key, v);
    }
  };
  for (const s of target.def.building.storeys) {
    const w = work(s.z);
    for (const k of s.bays) {
      w.bays.add(k);
      w.from.set(k, T.id);
    }
    for (const [k, v] of Object.entries(s.edges ?? {})) w.edges.set(gridEdgeKey(parseEdgeKey(k)), v);
    w.stairs.push(...(s.stairs ?? []));
    w.decks.push(...(s.decks ?? []));
    w.holes.push(...(s.holes ?? []));
    lists(w, s, (k) => k);
  }
  for (const src of sources) {
    const P = src.placement;
    for (const s of src.def.building.storeys) {
      const w = work(P.z + s.z - T.z);
      const toT = (k: string) => bayBetween(P, T, k);
      const mine = new Set(s.bays.map(toT));
      lists(w, s, toT);
      // (A Room drawn over bays brings their ceiling back.)
      if (!P.id && clearCeiling) for (const k of mine) w.noCeiling.delete(k);
      // Its stored choices in the target's frame (a corner opening anchored on the end of the two edges that comes first).
      const theirs = new Map<string, BuildingEdge>();
      for (const [k, v] of Object.entries(s.edges ?? {})) {
        const g = parseEdgeKey(k);
        let e = edgeBetween(P, T, g);
        if (v !== undefined && edgeStyleOf(v).corner) {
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
        if (v !== undefined && edgeStyleOf(v).corner) {
          const n = gridEdgeKey(nextAlong(g));
          if (cleared.some((c) => gridEdgeKey(c) === n)) w.edges.set(n, 'wall');
        }
      }
      for (const k of mine) {
        if (w.bays.has(k)) continue;
        w.bays.add(k);
        w.from.set(k, P.id);
      }
      // A Room drawn over bays the building has brings its walls: a side left open there (a stair landing's, a
      // terrace's) that is on the merged outline inside the room is a wall again (the house walkthrough, 2026-12-12:
      // a Room dragged over an upper level left the stair landing's sides open to the sky).
      if (!P.id && clearCeiling)
        for (const k of mine) {
          if (!before.has(k)) continue;
          const [x, y] = parseBay(k);
          for (const side of ['N', 'E', 'S', 'W'] as Side[]) {
            if (w.bays.has(bayKey(x + SIDE_DIRS[side][0], y + SIDE_DIRS[side][1]))) continue;
            const gk = gridEdgeKey(gridEdgeOf(x, y, side));
            if (w.edges.get(gk) === 'open') w.edges.delete(gk);
          }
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
      for (const d of s.decks ?? []) w.decks.push({ ...d, bay: toT(d.bay), ...(d.steps ? { steps: { ...d.steps, dir: sideToFrame(T, sideToMap(P, d.steps.dir)) } } : {}) });
      for (const h of s.holes ?? []) w.holes.push({ bay: toT(h.bay), at: h.at.map((q) => turnQuarter(q, (side) => sideToFrame(T, sideToMap(P, side)))) });
    }
  }
  const mine = cloneBuilding(target.def.building);
  const along = dressAlong(stood, piecesFor(doc, library), withMapLooks(doc, library), target, sources);
  const paint = { ...mine.paint, ...along.paint };
  const hide = [...new Set([...along.hide, ...(mine.hide ?? [])])].sort();
  // (v68) On a plinth where any of them stands on one: its own, else the highest of theirs.
  const plinth = mine.plinth ?? Math.max(0, ...sources.map((s) => s.def.building.plinth ?? 0));
  const building: BuildingData = {
    ...mine,
    ...(plinth ? { plinth } : {}),
    ...(Object.keys(paint).length ? { paint: sortedPaint(paint) } : {}),
    ...(hide.length ? { hide } : {}),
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
      const style = target.def.building.storeys.find((q) => q.z === z)?.style;
      return { z, bays: [...w.bays], edges, stairs: w.stairs, noFloor: [...w.bays].filter((k) => !w.floored.has(k)), ceiling: [...w.ceiling], noCeiling: [...w.noCeiling], noSupports: [...w.noSupports], ...(w.decks.length ? { decks: w.decks } : {}), ...(w.holes.length ? { holes: w.holes } : {}), posts: Object.fromEntries(w.posts), ...(style ? { style } : {}) };
    }),
  };
  return writeMerged(doc, target, building, sources.filter((s) => s.placement.id), library, stood, along.roofs, sources.filter((s) => !s.placement.id && s.placement.z === target.placement.z));
}

/** writeBuilding for a merge: the target re-derived, the merged placements (and definitions nothing else names) gone. */
function writeMerged(doc: MapDocument, b: PlacedBuilding, building: BuildingData, gone: readonly PlacedBuilding[], library: SetPieceLibrary, stood: Pick<MapDocument, 'setPieces'>, roofs: readonly DressedRoofs[], fresh: readonly PlacedBuilding[] = []): Result {
  // What stands in them comes onto the joined floor, and what stood on the ground where a new room is drawn (`fresh`) onto that one's.
  const ontoFloor = (copies: readonly SetPiecePlacement[]): EditCommand | null => {
    const rise = (g: PlacedBuilding) => (building.plinth ?? 0) - (g.def.building.plinth ?? 0);
    return mapThingsRaised(doc, [...copies.map((placement) => ({ b: { placement, def: b.def }, rise: rise(b) })), ...[...gone, ...fresh].map((g) => ({ b: g, rise: rise(g) }))], library);
  };
  if (!gone.length) return withThings(writeBuilding(doc, b, building, library, undefined, roofs), ontoFloor(structureCopies(doc, b.def.id).length ? structureCopies(doc, b.def.id) : [b.placement]));
  const storeys = building.storeys.map(tidyStorey).filter((s) => s.bays.length).sort((p, q) => p.z - q.z);
  // (Whichever of them stands on a plinth. Its ground storey is the joined one's: on another level there is a storey under it.)
  if ([b, ...gone].some((g) => g.def.building.plinth && (g.placement.z !== b.placement.z || storeys.some((s) => s.z < 0)))) return { error: PLINTH_ON_BASEMENT };
  const goneIds = new Set(gone.map((g) => g.placement.id));
  const staying = (doc.setPieces ?? []).filter((p) => !goneIds.has(p.id) && p.id !== b.placement.id);
  // (Linked copies, docs/STRUCTURE_DESIGNER.md section 6: the target's other copies take the merge too.)
  // (v80) What its copies hold of their own stays with them, as in writeBuilding.
  const linked = staying.filter((p) => p.piece === b.def.id);
  const next = heldAfter(stood, piecesFor(doc, library), b, [b.placement, ...linked], { ...building, storeys }, roofs);
  const id = b.def.id.startsWith('local.') ? b.def.id : uniqueDefId(doc, b.def.id);
  const def = { ...b.def, ...buildingDefinition(id, b.def.displayName, next.building), packs: b.def.packs, ...(b.def.roles ? { roles: b.def.roles } : {}), family: b.def.family, category: b.def.category };
  const before = [b.placement, ...linked];
  // (Onto a plinth it takes over: every copy rises by it, as plinthCommand has it.)
  const rise = (building.plinth ?? 0) - (b.def.building.plinth ?? 0);
  const after = next.copies.map((p) => ({ ...copyInPlace(rise ? seatAt(p, structureDatum(p) + rise) : p, b.def, def), piece: id }));
  const dropped = new Set([b.def.id, ...gone.map((g) => g.def.id)].filter((d) => d !== id && !staying.some((p) => p.piece === d)));
  const defsBefore = doc.setPieceDefs ?? null;
  const defsAfter = [...(defsBefore ?? []).filter((d) => d.id !== id && !dropped.has(d.id)), def];
  const refused = (isOne(doc) && doc.metadata.id !== DESIGN_MAP ? null : buildingRefusal(def)) ?? windowsRefusal(def, [b.def, ...gone.map((g) => g.def)]);
  if (refused) return { error: refused };
  const tryDoc: MapDocument = { ...doc, setPieceDefs: defsAfter, setPieces: [...staying, b.placement] };
  const check = checkLayout(tryDoc, { setPieces: after }, before.map((p) => p.id), coreCatalog, library);
  if (!check.ok) return { error: check.reason };
  const commands: EditCommand[] = [
    { kind: 'setSetPieceDefs', before: defsBefore, after: defsAfter },
    { kind: 'removeSetPieces', setPieces: gone.map((g) => g.placement) },
    { kind: 'updateSetPieces', before, after },
  ];
  return withThings({ command: { kind: 'batch', commands }, placement: b.placement.id }, ontoFloor(before));
}

/**
 * Join a building just placed (a preset) with every building it touches on its storeys, one step with what placed it:
 * the first of them keeps its placement and the others (this one too) merge into it. Null when it touches none.
 */
export function joinTouchingCommand(doc: MapDocument, placementId: string, library: SetPieceLibrary = builtInSetPieces()): Result | null {
  if (!isOne(doc)) {
    const r = parted(doc, library, (one) => joinTouchingCommand(one, buildingId(doc, placementId, library), library) ?? { error: '' });
    return 'error' in r && !r.error ? null : r;
  }
  const b = buildingsOn(doc, library).find((x) => x.placement.id === placementId);
  if (!b || b.placement.mirror || isStructureCopy(doc, b)) return null;
  const found = new Map<string, PlacedBuilding>();
  for (const s of b.def.building.storeys) {
    const bays = s.bays.map((k) => toMap(b.placement, ...parseBay(k)));
    for (const j of buildingsToJoin(doc, bays, b.placement.z + s.z, library, new Set([placementId]))) if (!found.has(j.b.placement.id)) found.set(j.b.placement.id, j.b);
  }
  const all = buildingsOn(doc, library).filter((x) => found.has(x.placement.id));
  if (!all.length) return null;
  // (Paint its copies hold by part number counts their parts as they stood before the placed one came.)
  return mergeCommand(doc, all[0]!, [...all.slice(1), b], library, undefined, undefined, { setPieces: doc.setPieces?.filter((p) => p.id !== placementId) });
}

// ---------------------------------------------------------------- Wall and Opening

/** A bay edge on the map: a map bay and its side, on a level. */
export interface MapEdge {
  bay: readonly [number, number];
  side: Side;
}

/**
 * A map bay edge named from the building's own bay: where only the bay across it is in a building on the level, that
 * bay and its side (a house's south wall is the south side of its own bay, not the north side of the bay outside).
 */
export function ownEdge(doc: MapDocument, e: MapEdge, level: number, library: SetPieceLibrary = builtInSetPieces()): MapEdge {
  if (buildingAt(doc, e.bay[0], e.bay[1], level, library)) return e;
  const [dx, dy] = e.side === 'N' ? [0, 1] : e.side === 'S' ? [0, -1] : e.side === 'E' ? [1, 0] : [-1, 0];
  const across: [number, number] = [e.bay[0] + dx, e.bay[1] + dy];
  return buildingAt(doc, across[0], across[1], level, library) ? { bay: across, side: OPPOSITE[e.side] } : e;
}

/** The two map bays an edge is between, its own first. */
const edgeBays = ({ bay: [x, y], side }: MapEdge): [number, number][] => [[x, y], [x + SIDE_DIRS[side][0], y + SIDE_DIRS[side][1]]];

/** A building's side of a map edge: its storey there, and the edge in its frame. */
interface EdgeOn {
  b: PlacedBuilding;
  st: BuildingStorey;
  bay: [number, number];
  side: Side;
}
/** The buildings on the two sides of an edge (one of its two bays is the building's on that level), the edge's own bay first. */
function edgeSides(doc: MapDocument, e: MapEdge, level: number, library: SetPieceLibrary): EdgeOn[] {
  const [dx, dy] = SIDE_DIRS[e.side];
  return ([[e.bay[0], e.bay[1], e.side], [e.bay[0] + dx, e.bay[1] + dy, OPPOSITE[e.side]]] as const).flatMap(([x, y, s]) => {
    const hit = buildingAt(doc, x, y, level, library);
    return hit ? [{ b: hit.b, st: hit.storey, bay: hit.bay, side: sideToFrame(hit.b.placement, s) }] : [];
  });
}

/** The building an edge is on, and the edge in its frame. */
export const edgeOn = (doc: MapDocument, e: MapEdge, level: number, library: SetPieceLibrary): EdgeOn | null => edgeSides(doc, e, level, library)[0] ?? null;

/** A building's choices as this copy of it has them: with the walls and openings, paint and left-out parts it holds of its own (v80). */
export const buildingHere = (b: PlacedBuilding): BuildingData => ownBuilding(b.def.building, b.placement);
/** A storey as this copy of its building has it. */
export const storeyHere = ({ b, st }: { b: PlacedBuilding; st: BuildingStorey }): BuildingStorey => buildingHere(b).storeys.find((s) => s.z === st.z) ?? st;

/**
 * The building whose wall one sees on an edge. Two that stand side by side have one wall there (buildingJoins.ts): the
 * one with an opening in it, else the first placed; a side left open leaves it to the other. Until v80 the Build tool and
 * the wall's card took the building of the edge's own bay, whoever's window it was.
 */
export function edgeDrawn(doc: MapDocument, e: MapEdge, level: number, library: SetPieceLibrary): EdgeOn | null {
  const [one, two] = edgeSides(doc, e, level, library);
  if (!one || !two || one.b.placement.id === two.b.placement.id) return one ?? null;
  const [a, b] = [one, two].map((x) => edgeKind(storeyHere(x), gridEdgeOf(x.bay[0], x.bay[1], x.side)));
  if (a === b) {
    if (a !== 'opening') return one;
    const order = (doc.setPieces ?? []).map((p) => p.id);
    return order.indexOf(one.b.placement.id) < order.indexOf(two.b.placement.id) ? one : two;
  }
  return b === 'opening' || a === 'none' ? two : one;
}

/**
 * The copy a change to the wall on this edge is meant for: the one whose bay the edge is named from, where the wall one sees
 * is its own or that of another copy of the same structure beside it; else the building whose wall one sees.
 */
export function copyOnEdge(doc: MapDocument, e: MapEdge, level: number, library: SetPieceLibrary = builtInSetPieces()): string | null {
  const [one] = edgeSides(doc, e, level, library);
  const seen = one && edgeDrawn(doc, e, level, library)!;
  return !one || !seen ? null : one.b.def.id === seen.b.def.id ? one.b.placement.id : seen.b.placement.id;
}

/** The places an edit of these sides of a storey is about (heldAfter). */
const sidesOf = (z: number, keys: Iterable<string>): Places => ({ edges: new Map([[z, new Set(keys)]]), at: new Set() });

/** A storey's edges without the opening on a bay corner that stands on `g` as its other half: both halves are its wall then. Until 2026-12-27 what was put on that half didn't show, and stayed stored under the opening. */
function wideOpeningOut(st: BuildingStorey, bays: ReadonlySet<string>, g: GridEdge): Record<string, BuildingEdge> {
  const edges = { ...(st.edges ?? {}) };
  const wide = openingEdge(st, bays, g);
  if (wide === g) return edges;
  const key = canonicalEdgeKey(bays, wide)!;
  if (isOutline(bays, wide)) delete edges[key];
  else edges[key] = 'wall';
  return edges;
}

/**
 * Wall (drag along bay edges): inner walls between a building's bays (outline walls are derived; a wall on an outline
 * edge left open closes it). `style` 'none' (Shift+drag, Erase) takes them out: an outer wall becomes open. (Free
 * building, v62) a wall on open ground stands there on its own: a small structure of the bays on the pointer's side of
 * it (each edge's `bay`), no floor, no ceiling, its other sides open, joining any building it touches; a run partly
 * along a building and partly on open ground is both, one undo step.
 */
export function wallCommand(doc: MapDocument, edges: readonly MapEdge[], level: number, style: 'wall' | 'none' = 'wall', library: SetPieceLibrary = builtInSetPieces(), opts: { inPlace?: string } = {}): Result {
  if (!isOne(doc)) return parted(doc, library, (one) => wallCommand(one, edges, level, style, library, inPlaceOn(doc, opts, library)));
  let b: PlacedBuilding | null = null;
  let building: BuildingData | null = null;
  let changed = 0;
  const touched = new Map<number, Set<string>>();
  const free: MapEdge[] = [];
  for (const e of edges) {
    const hit = edgeOn(doc, e, level, library);
    if (!hit) {
      free.push(e);
      continue;
    }
    if (b && hit.b.placement.id !== b.placement.id) continue;
    b ??= hit.b;
    building ??= cloneBuilding(hit.b.def.building);
    const st = storeyFor(building, hit.st.z);
    const set = new Set(st.bays);
    const g = gridEdgeOf(hit.bay[0], hit.bay[1], hit.side);
    const key = canonicalEdgeKey(set, g)!;
    const outline = isOutline(set, g);
    const edgesNow = wideOpeningOut(st, set, g);
    if (style === 'wall') {
      if (outline) delete edgesNow[key];
      else edgesNow[key] = 'wall';
    } else if (outline) edgesNow[key] = 'open';
    else delete edgesNow[key];
    st.edges = sortRecord(edgesNow);
    (touched.get(st.z) ?? touched.set(st.z, new Set()).get(st.z)!).add(key);
    changed++;
  }
  const turned = mirroredRefusal(doc, free.flatMap(edgeBays), level, library);
  if (turned) return turned;
  const standing = (d: MapDocument) => freeWalls(d, free, level, library, opts.inPlace);
  if (!b || !building || !changed) return style === 'wall' && free.length ? standing(doc) : { error: style === 'wall' ? 'Nothing to build here' : 'No building wall here' };
  const r = writeBuilding(doc, b, building, library, undefined, undefined, { edges: touched, at: new Set() });
  return style === 'wall' && free.length ? chain(doc, r, standing) : r;
}

/** Walls standing on open ground (free building): see wallCommand. */
function freeWalls(doc: MapDocument, edges: readonly MapEdge[], level: number, library: SetPieceLibrary, inPlace?: string): Result {
  const bays = new Map<string, [number, number]>();
  const walls = new Map<string, BuildingEdge>();
  for (const e of edges) {
    bays.set(bayKey(e.bay[0], e.bay[1]), [e.bay[0], e.bay[1]]);
    walls.set(mapEdgeKey(e), 'wall');
  }
  return freePiece(doc, [...bays.values()], level, library, { walls, floor: false, inPlace });
}

/**
 * What a Wall's ghost shows (owner, 2026-12-11: "why when i want to place that wall, it shows some other tile with a
 * ceiling being added too? why not just the wall?"): of the boxes a wall command adds, only those standing on its bay
 * edges (the wall and its posts, within 0.7 m of each edge, from the level's floor up). A wall that joins a building
 * can redraw parts of it elsewhere (a roof's parapet split at a new corner, cut at another level): those are the same
 * building as before and stay out of the ghost.
 */
export function wallGhostBoxes<B extends { min: readonly number[]; max: readonly number[] }>(added: readonly B[], edges: readonly MapEdge[], level: number, levelHeight = 4): B[] {
  const reach = 0.7;
  const bands = edges.map(({ bay, side }) => {
    const [x0, x1, z0, z1] = [(bay[0] - 1) * BAY, bay[0] * BAY, (bay[1] - 1) * BAY, bay[1] * BAY];
    if (side === 'N') return [x0 - reach, x1 + reach, z1 - reach, z1 + reach];
    if (side === 'S') return [x0 - reach, x1 + reach, z0 - reach, z0 + reach];
    if (side === 'E') return [x1 - reach, x1 + reach, z0 - reach, z1 + reach];
    return [x0 - reach, x0 + reach, z0 - reach, z1 + reach];
  });
  const floor = level * levelHeight - 0.01;
  return added.filter((b) => b.min[1]! >= floor && bands.some(([x0, x1, z0, z1]) => b.min[0]! >= x0! && b.max[0]! <= x1! && b.min[2]! >= z0! && b.max[2]! <= z1!));
}

/**
 * Opening (click a wall): the style at the middle of the bay edge, or (corner) centred on the bay corner at the edge's
 * east or north end, spanning it and the next edge along (question 2a). Refused where there is no wall, where a corner
 * opening's wall doesn't go on, where the style doesn't fit, or where a wall across would cut its windows in two.
 */
export function openingCommand(doc: MapDocument, e: MapEdge, level: number, style: BuildingEdgeStyle, corner = false, library: SetPieceLibrary = builtInSetPieces(), opts: { inPlace?: string } = {}): Result {
  if (!isOne(doc)) return parted(doc, library, (one) => openingCommand(one, e, level, style, corner, library, inPlaceOn(doc, opts, library)));
  const hit = edgeDrawn(doc, e, level, library);
  if (!hit) return freeOpening(doc, e, level, style, corner, library, opts.inPlace);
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
  const edges = wideOpeningOut(st, set, g);
  // (v66) A doorway made a doorway again keeps the door set on its card (its kind, lock, how it opens). (A Room doorway is an
  // opening without one: only one that has a door keeps it.)
  const was = edges[key];
  // A new doorway's door is opened by hand (owner, 2026-12-30); one that stood there already opens as it did, also a doorway made another shape.
  const doorway = DOORWAY_EDGES.has(style);
  const kept = doorway || (style === 'door_room' && was && edgeStyleOf(was).style === style) ? (edgeDoorOf(was) ?? (doorway && !(was && DOORWAY_EDGES.has(edgeStyleOf(was).style)) ? HAND_DOOR : undefined)) : undefined;
  edges[key] = edgeChoice(style, corner, kept);
  // The other half of a corner opening is its wall; a choice stored there before goes (inside the building, the wall
  // is stored: there is none there by itself).
  if (corner) {
    const ng = nextAlong(g);
    const n = canonicalEdgeKey(set, ng);
    if (n && n !== key && !isOutline(set, ng)) edges[n] = 'wall';
    else if (n && n !== key && edges[n] !== 'wall') delete edges[n];
  }
  st.edges = sortRecord(edges);
  return writeBuilding(doc, hit.b, building, library, undefined, undefined, sidesOf(st.z, [key]));
}

/**
 * An opening on open ground (free building, v62): its wall stands there with it, on the pointer's side of the edge (a
 * corner opening: its two bays along), no floor or ceiling, joining any building it touches.
 */
function freeOpening(doc: MapDocument, e: MapEdge, level: number, style: BuildingEdgeStyle, corner: boolean, library: SetPieceLibrary, inPlace?: string): Result {
  const along: [number, number] = e.side === 'N' || e.side === 'S' ? [1, 0] : [0, 1];
  const next: MapEdge = { bay: [e.bay[0] + along[0], e.bay[1] + along[1]], side: e.side };
  const turned = mirroredRefusal(doc, [...edgeBays(e), ...(corner ? edgeBays(next) : [])], level, library);
  if (turned) return turned;
  if (style === 'open') return { error: 'Leave open takes out a building’s outer wall: there is none here' };
  if (!styleFits(style, corner ? BAY : BAY / 2)) return { error: corner ? 'Too wide for two bays of wall' : 'Too wide for one bay: put it at a bay corner (it then spans two bays)' };
  if (corner && edgeOn(doc, next, level, library)) return { error: 'At a bay corner an opening spans two bays, and a building’s wall already stands in the second: point at the middle of the bay for a one-bay opening' };
  const bays: [number, number][] = corner ? [[e.bay[0], e.bay[1]], [next.bay[0], next.bay[1]]] : [[e.bay[0], e.bay[1]]];
  const walls = new Map<string, BuildingEdge>([[mapEdgeKey(e), edgeChoice(style, corner, DOORWAY_EDGES.has(style) ? HAND_DOOR : undefined)]]);
  if (corner) walls.set(mapEdgeKey(next), 'wall');
  return freePiece(doc, bays, level, library, { walls, floor: false, inPlace });
}

/** Whether an Opening on this edge builds its wall too: an edge inside a building with no wall, or open ground (the hover card says so). */
export function openingBuildsWall(doc: MapDocument, e: MapEdge, level: number, library: SetPieceLibrary = builtInSetPieces()): boolean {
  const hit = edgeDrawn(doc, e, level, library);
  if (!hit) return true;
  const set = new Set(hit.st.bays);
  const g = gridEdgeOf(hit.bay[0], hit.bay[1], hit.side);
  return !isOutline(set, g) && edgeAt(storeyHere(hit), set, g).style === 'none';
}

// ---------------------------------------------------------------- Stair

/**
 * Stair (click a bay; question 8a): it climbs away from the nearest wall (or `dir`, R turns it), a straight flight over
 * this bay and the next (a ladder: this bay), one storey. With no storey above there, it brings a small landing floor
 * (owner, 2026-12-05 "Small landing", then "shouldn't have walls or ceiling unless user adds it"; `stairLanding`): the
 * stairwell and the bay it arrives in, no walls, no roof; the rest of that level is drawn with Room or Floor, which
 * joins it. Where the storey above is there already, the stairwell and the arrival bay join it.
 */
export function stairCommand(doc: MapDocument, bx: number, by: number, level: number, kind: BuildingStair['kind'] = 'straight', dir?: Side, library: SetPieceLibrary = builtInSetPieces(), opts: { inPlace?: string; options?: StairOptions; storeys?: number } = {}): Result<{ command: EditCommand; placement: string; dir: Side; landing: 'new' | 'joins'; free?: boolean; blocked?: boolean; storeys?: number }> {
  if (!isOne(doc)) return parted(doc, library, (one) => stairCommand(one, bx, by, level, kind, dir, library, inPlaceOn(doc, opts, library)));
  const hit = buildingAt(doc, bx, by, level, library);
  const options = stairOptionsFor(kind, opts.options);
  // (A ladder dragged up: one run through this many storeys, its top the floor it arrives on.)
  const rise = kind === 'ladder' ? Math.max(1, Math.min(LADDER_MAX_STOREYS, Math.floor(opts.storeys ?? 1))) : 1;
  if (!hit) return freeStair(doc, bx, by, level, kind, dir ?? 'N', library, opts.inPlace, options, rise);
  const { b, storey } = hit;
  if (storey.noFloor?.includes(bayKey(hit.bay[0], hit.bay[1]))) return { error: 'No floor here (taken out): a Floor first, then the stair' };
  const set = new Set(storey.bays);
  const [fx, fy] = hit.bay;
  // (A ladder stands in its one bay against a wall: the first walled side, N, E, S, W.)
  const frameDir = dir ? sideToFrame(b.placement, dir) : kind === 'ladder' ? ladderWall(storey, set, fx, fy) : awayFromWall(storey, set, fx, fy, kind, options);
  if (!frameDir) return { error: kind === 'spiral' ? 'No room for a spiral here: it arrives over the bay beside it, which must be in the building' : 'No room for a stair here: a flight needs this bay and the next one in the building' };
  const stair: BuildingStair = { kind, bay: bayKey(fx, fy), dir: frameDir, storeys: rise, ...options };
  // Nothing behind its first tread to step on from (a wall, or the building's edge): built as asked, and said (the
  // hover's warning; the building card's Walkable check says it too).
  const way = stairApproach(stair);
  const blocked = !!way.side && !(set.has(bayKey(way.bay[0], way.bay[1])) && passable(edgeAt(storey, set, gridEdgeOf(fx, fy, way.side)).style));
  const taken = new Set((storey.stairs ?? []).flatMap((s) => stairBays(s).map(([x, y]) => bayKey(x, y))));
  // (The stairwell of a stair from below is open: no floor to stand a stair on.)
  const well = stairwells(b.def.building).get(storey.z) ?? new Set<string>();
  // (v67) A U or spiral over the same stair on the storey below carries it on up (a stair tower, a fire escape).
  const under = b.def.building.storeys.find((q) => q.z === storey.z - 1)?.stairs?.find((q) => q.kind === kind && q.bay === stair.bay && q.dir === stair.dir && q.turn === stair.turn);
  const carriesOn = STACKING_STAIRS.has(kind) && !!under;
  for (const [x, y] of stairBays(stair)) {
    if (!set.has(bayKey(x, y))) return { error: `${STAIR_KIND_LABELS[kind]} needs this bay and the next ${options.long ? 'two' : 'one'}${options.wide ? ', and the bays to their right,' : ''} in the building (R turns it)` };
    if (taken.has(bayKey(x, y))) return { error: 'There is a stair here already' };
    if (well.has(bayKey(x, y)) && !carriesOn) return { error: `This is the stairwell of the stair from below: no floor here to stand a stair on${STACKING_STAIRS.has(kind) ? ' (the same stair, from its bottom bay and turned the same way, carries it on up)' : ' (a U or spiral stair from the same bay carries the one below on up)'}` };
  }
  // (A ladder through several storeys: nothing may stand in its bay on the floors it passes.)
  for (let k = 1; k < rise; k++) {
    const mid = b.def.building.storeys.find((q) => q.z === storey.z + k);
    if ((mid?.stairs ?? []).some((s) => stairBays(s).some(([x, y]) => x === fx && y === fy))) return { error: `A stair stands in this bay ${k === 1 ? "one level" : `${k} levels`} up: the ladder can’t pass it` };
  }
  const building = cloneBuilding(b.def.building);
  const st = storeyFor(building, storey.z);
  st.stairs = [...(st.stairs ?? []), stair];
  // (Carrying on up: the bay it is stepped onto from joins this storey, an open deck beside where the stair below arrives.)
  if (carriesOn && way.side) joinLanding(st, [bayKey(way.bay[0], way.bay[1])]);
  // (A ladder through several storeys: its bay is its shaft on every storey it passes, there or not before, so
  // nothing caps it: up an outside wall, or past a storey smaller than the one below.)
  for (let k = 1; k < rise; k++) {
    const mid = storeyFor(building, storey.z + k);
    if (mid.bays.includes(stair.bay)) continue;
    if (mid.bays.length) joinLanding(mid, [stair.bay]);
    else {
      mid.bays = [stair.bay];
      mid.edges = Object.fromEntries(SIDES.map((sd) => [canonicalEdgeKey(new Set([stair.bay]), gridEdgeOf(fx, fy, sd))!, 'open' as BuildingEdge]));
    }
  }
  const up = storeyFor(building, storey.z + rise);
  const landing = stairLanding(storey, stair, stairwells(building).get(storey.z + rise) ?? new Set<string>());
  // (MapMaker 2b) An L, U, spiral or ramp arrives only where its shape leads: that bay must be over this storey.
  if (STRICT_EXIT.has(kind) && landing.bays.length === wellBaysOf(stair).length) return { error: `${STAIR_KIND_LABELS[kind]} arrives ${stairExitWords(stair)}: that bay must be in the building (R turns it${TURNING_STAIRS.has(kind) ? ', M turns it the other hand' : ''})` };
  const fresh = !up.bays.length;
  if (fresh) {
    // A landing floor appears above: the stairwell (open over the flight) and the bay the stair arrives in; no walls.
    up.bays = landing.bays;
    up.edges = landing.edges;
  } else {
    // The top of the flight must land on a floor: the stairwell and the arrival bay join the storey above.
    joinLanding(up, landing.bays);
  }
  const r = writeBuilding(doc, b, building, library);
  return 'error' in r ? r : { command: r.command, placement: r.placement, dir: sideToMap(b.placement, frameDir), landing: fresh ? 'new' : 'joins', ...(blocked ? { blocked: true } : {}), ...(rise > 1 ? { storeys: rise } : {}) };
}

/**
 * A stair on open ground (free building, v62): it stands on a small floor of its own (its bays and the bay it steps off
 * at the top (a two-bay-wide stair: both bays); a ladder: its bay and the one past the wall it stands against, that wall between them), every side
 * open, joining any building it touches; then the stair, with its landing on the level above. One undo step.
 */
function freeStair(doc: MapDocument, bx: number, by: number, level: number, kind: BuildingStair['kind'], dir: Side, library: SetPieceLibrary, inPlace?: string, options: StairOptions = {}, storeys = 1): Result<{ command: EditCommand; placement: string; dir: Side; landing: 'new' | 'joins'; free: boolean; storeys?: number }> {
  // Its socket and the bay it steps off at the top (MapMaker 2b: where its kind arrives).
  const probe = { kind, bay: bayKey(bx, by), dir, ...options };
  const wide = wideExit(probe);
  const bays: [number, number][] = [...new Map([...stairBays(probe), stairExits(probe)[0]!, ...(wide ? [wide] : [])].map((p) => [bayKey(p[0], p[1]), p] as const)).values()];
  // (The ladder tool, step 2) A ladder on open ground against a building's outer wall goes up that wall: it stands on
  // a pad of its own that joins the building, and arrives over the wall on the floor or roof it reaches.
  const outside = kind === 'ladder' && !buildingAt(doc, bx, by, level, library) ? outsideLadder(doc, bx, by, level, dir, storeys, library) : null;
  if (outside && 'error' in outside) return outside;
  if (!outside && bays.some(([x, y]) => buildingAt(doc, x, y, level, library))) return { error: 'A building is in the way: turn it (R), or put the stair in the building' };
  const inner = kind === 'ladder' && !outside ? new Set([mapEdgeKey({ bay: [bx, by], side: dir })]) : undefined;
  const base = freePiece(doc, outside ? [[bx, by]] : bays, level, library, { inner, inPlace });
  let out: { dir: Side; landing: 'new' | 'joins'; storeys?: number } = { dir, landing: 'new' };
  const r = chain(doc, base, (after) => {
    const s = stairCommand(after, bx, by, level, kind, dir, library, { options, storeys });
    if (!('error' in s)) out = { dir: s.dir, landing: s.landing, ...(s.storeys ? { storeys: s.storeys } : {}) };
    return s;
  });
  return 'error' in r ? r : { ...r, ...out, free: true };
}

/**
 * (The ladder tool, step 2) A ladder at map bay (bx, by), on open ground, climbing toward `dir`: the building whose
 * outer wall it would go up, if the bay on that side is a building's. Refused, with the reason, where a door, window
 * or open side is in its way on a storey it climbs past, or where it would arrive at a wall (it steps off over the
 * wall's line: onto a roof, a balcony or an open deck). Null: no building on that side (a ladder standing by itself).
 */
function outsideLadder(doc: MapDocument, bx: number, by: number, level: number, dir: Side, storeys: number, library: SetPieceLibrary): { ok: true } | { error: string } | null {
  const [nx, ny] = [bx + SIDE_DIRS[dir][0], by + SIDE_DIRS[dir][1]];
  const foot = buildingAt(doc, nx, ny, level, library);
  if (!foot) return null;
  const back = OPPOSITE[dir];
  for (let k = 0; k <= storeys; k++) {
    const hit = buildingAt(doc, nx, ny, level + k, library);
    if (!hit || hit.b.placement.id !== foot.b.placement.id) continue;
    const frameSide = sideToFrame(hit.b.placement, back);
    const style = edgeAt(hit.storey, new Set(hit.storey.bays), gridEdgeOf(hit.bay[0], hit.bay[1], frameSide)).style;
    if (k < storeys && style !== 'wall') return { error: `${k === 0 ? 'This side' : `${levelName(level + k)}’s side`} of ${foot.b.def.displayName} has ${style === 'none' || style === 'open' ? 'no wall' : `a ${EDGE_STYLE_LABELS[style as BuildingEdgeStyle].toLowerCase()}`} where the ladder would go up: a ladder needs wall behind it` };
    if (k === storeys && style === 'wall') return { error: `It would arrive at a wall on ${levelName(level + k)}: drag it up to the roof, or open that side there first (a ladder steps off onto a roof, a balcony or an open deck)` };
  }
  return { ok: true };
}

/** The stairs that go up to a roof, in the order they are tried where a click leaves the kind open (Roof access). */
export const ROOF_STAIRS: readonly BuildingStair['kind'][] = ['straight', 'u', 'l'];

/**
 * Roof access (owner, 2026-12-12: "more stair options"): a way up from the top floor to a flat roof. A stair at map bay
 * (bx, by), its opening in the roof housed: walls and a roof of its own round it, and a door straight onto the roof where
 * the stair arrives. (A stair alone reaches a roof too, with its opening left bare and a landing floor of its own.) All of it ordinary parts of the building: each is then changed or
 * erased on its own. `kind`: that stair; absent, the first of ROOF_STAIRS that fits there.
 */
export function roofAccessCommand(doc: MapDocument, bx: number, by: number, level: number, dir?: Side, library: SetPieceLibrary = builtInSetPieces(), opts: { inPlace?: string; kind?: BuildingStair['kind']; options?: StairOptions } = {}): Result<{ command: EditCommand; placement: string; dir: Side; stair: BuildingStair['kind']; blocked?: boolean }> {
  if (!isOne(doc)) return parted(doc, library, (one) => roofAccessCommand(one, bx, by, level, dir, library, inPlaceOn(doc, opts, library)));
  const hit = buildingAt(doc, bx, by, level, library);
  if (!hit) return mirroredRefusal(doc, [[bx, by]], level, library) ?? { error: 'Click inside a building, on its top floor' };
  const roof = hit.b.def.building.roof;
  if (roof !== 'flat') return { error: roof === 'none' ? 'This building has no roof to come out on: set its Roof to Flat on its card' : 'Its roof slopes: a stair comes out only on a flat one (Roof on its card)' };
  let why: { error: string } | null = null;
  for (const kind of opts.kind ? [opts.kind] : ROOF_STAIRS) {
    const r = roofStair(doc, bx, by, level, kind, dir, library, opts);
    if (!('error' in r)) return r;
    why ??= r;
  }
  return why!;
}

function roofStair(doc: MapDocument, bx: number, by: number, level: number, kind: BuildingStair['kind'], dir: Side | undefined, library: SetPieceLibrary, opts: { inPlace?: string; options?: StairOptions }): Result<{ command: EditCommand; placement: string; dir: Side; stair: BuildingStair['kind']; blocked?: boolean }> {
  const before = buildingAt(doc, bx, by, level, library)!;
  const upper = new Set(before.b.def.building.storeys.find((q) => q.z === before.storey.z + 1)?.bays ?? []);
  const first = stairCommand(doc, bx, by, level, kind, dir, library, { inPlace: opts.inPlace, options: opts.options });
  if ('error' in first) return first;
  const after = applyCommand(doc, first.command);
  const b = buildingsOn(after, library).find((x) => x.placement.id === first.placement);
  if (!b) return { error: 'The building moved' };
  const building = cloneBuilding(b.def.building);
  const from = building.storeys.find((q) => q.z === before.storey.z)!;
  const key = bayKey(before.bay[0], before.bay[1]);
  const stair = from.stairs!.find((q) => q.bay === key)!;
  const up = storeyFor(building, from.z + 1);
  const well = new Set(wellBaysOf(stair).map(([x, y]) => bayKey(x, y)));
  const arrival = stairArrival(building, from.z, stair);
  if (!arrival) return { error: 'It has no roof to step off onto there: turn it (R)' };
  const wide = wideExit(stair);
  const landing = new Set([arrival, ...(wide ? [bayKey(wide[0], wide[1])] : [])]);
  if ([...well, ...landing].some((k) => upper.has(k))) return { error: `There is a floor over this already (${levelName(level + 1)}): click on the top floor, or use Stair` };
  // It steps off onto the roof itself: the landing Stair brings is taken out again, and the roof is whole there.
  const bays = up.bays.filter((k) => !landing.has(k));
  const set = new Set(bays);
  const edges = rekeyEdges(set, up.edges);
  let door = false;
  for (const k of well) {
    const [x, y] = parseBay(k);
    for (const side of SIDES) {
      const n = bayKey(x + SIDE_DIRS[side][0], y + SIDE_DIRS[side][1]);
      if (well.has(n)) continue;
      const g = gridEdgeOf(x, y, side);
      const e = canonicalEdgeKey(set, g)!;
      // The door: where the stair leads off its top. Round the rest walls (an outer side's is there by itself).
      if (landing.has(n) && leadsOff(stair, k, n)) {
        edges[e] = edgeChoice('door', false, HAND_DOOR);
        door = true;
      } else if (isOutline(set, g)) delete edges[e];
      else edges[e] = 'wall';
    }
  }
  if (!door) return { error: 'It has no roof to step off onto there: turn it (R)' };
  up.bays = bays;
  up.edges = sortRecord(edges);
  const r = writeBuilding(after, b, building, library);
  if ('error' in r) return r;
  return { command: { kind: 'batch', commands: [first.command, r.command] }, placement: r.placement, dir: first.dir, stair: kind, ...(first.blocked ? { blocked: true } : {}) };
}

/** Whether a stair steps off its top from bay `k` of its opening onto bay `n` (as wellRails has it: from its top bay, else its first beside it). */
function leadsOff(stair: BuildingStair, k: string, n: string): boolean {
  const next = (q: string): boolean => SIDES.some((s) => { const [x, y] = parseBay(q); return bayKey(x + SIDE_DIRS[s][0], y + SIDE_DIRS[s][1]) === n; });
  const from = [bayKey(...stairTopBay(stair)), ...stairBays(stair).map(([x, y]) => bayKey(x, y))];
  const main = from.find(next);
  if (k === main) return true;
  // (Two bays wide: its right column's top too.)
  const w = wideExit(stair);
  return !!w && bayKey(w[0], w[1]) === n && next(k);
}

/** What a flight of porch steps is called, and how its map placement is known again. */
export const PORCH_STEPS = 'Porch steps';
/** Under this much (m) a floor needs no steps from the ground: a body walks up it. */
const PORCH_LEAST = 0.3;

/** The porch steps outside a map bay edge of a building (`e`: the building's bay and side), or null. */
export function porchStepsAt(doc: MapDocument, e: MapEdge, library: SetPieceLibrary = builtInSetPieces()): PlacedBuilding | null {
  const [x, y] = [e.bay[0] + SIDE_DIRS[e.side][0], e.bay[1] + SIDE_DIRS[e.side][1]];
  return buildingsOn(doc, library).find((b) => {
    const st = b.def.building.storeys[0]!;
    const d = st.decks?.[0];
    if (b.def.building.storeys.length > 1 || st.bays.length > 1 || !d?.steps || b.def.displayName !== PORCH_STEPS) return false;
    const [mx, my] = toMap(b.placement, ...parseBay(d.bay));
    return mx === x && my === y && sideToMap(b.placement, d.steps.dir) === OPPOSITE[e.side];
  }) ?? null;
}

/**
 * Porch steps (owner, 2026-12-12: "more stair options"): a few steps from the ground up to a door, an arch or an open side
 * of a building whose floor stands above the ground there: on a slope, or a copy placed higher (a whole house raised has
 * its plinth's steps). A flight as Steps draws it (risers of 0.25 m, the bay wide), 2 m at most, as high as the ground at
 * its foot asks; what lies deeper than the ground is in the ground. A small structure of its own beside the building: its
 * floor's height is not the ground's, so it can't be a part of it.
 */
export function porchStepsCommand(doc: MapDocument, e: MapEdge, level: number, library: SetPieceLibrary = builtInSetPieces()): Result<{ command: EditCommand; placement: string; height: number }> {
  if (!isOne(doc)) return parted(doc, library, (one) => porchStepsCommand(one, e, level, library));
  const inside = buildingAt(doc, e.bay[0], e.bay[1], level, library);
  if (!inside) return mirroredRefusal(doc, [e.bay], level, library) ?? { error: 'Click a door in a building’s outer wall' };
  const [fx, fy] = inside.bay;
  const g = gridEdgeOf(fx, fy, sideToFrame(inside.b.placement, e.side));
  const set = new Set(inside.storey.bays);
  if (!isOutline(set, g)) return { error: 'Click a door in an outer wall: this one stands inside the building' };
  if (!passable(edgeAt(inside.storey, set, g).style)) return { error: 'No way through this wall: a door, an arch or an open side first (Opening)' };
  if (inside.storey.noFloor?.includes(bayKey(fx, fy))) return { error: 'No floor behind this side: a Floor first' };
  if (inside.b.def.building.plinth && inside.storey.z === 0) return { error: 'This building stands on a plinth: it has its steps already' };
  if (porchStepsAt(doc, e, library)) return { error: 'These steps stand here already' };
  const [ox, oy] = [e.bay[0] + SIDE_DIRS[e.side][0], e.bay[1] + SIDE_DIRS[e.side][1]];
  if (buildingAt(doc, ox, oy, level, library)) return { error: 'A building stands before this door' };
  const floor = structureDatum(inside.b.placement) + inside.storey.z * STOREY;
  const t = doc.terrain;
  if (!t) return { error: 'No ground on this map: steps come up from the ground (Steps climbs between floors)' };
  // The ground across the flight, `u` metres out from the wall.
  const [cx, cz] = [ox * BAY - BAY / 2, oy * BAY - BAY / 2];
  const [dx, dz] = SIDE_DIRS[e.side];
  const groundAt = (u: number): number[] =>
    [-BAY / 2 + 0.05, -BAY / 4, 0, BAY / 4, BAY / 2 - 0.05].map((v) => terrainHeightAt(t, cx + dx * (u - BAY / 2) + dz * v, cz + dz * (u - BAY / 2) + dx * v)).filter((h): h is number => h !== null);
  const near = groundAt(0.25);
  if (!near.length) return { error: 'No ground before this door' };
  if (floor - Math.min(...near) < PORCH_LEAST) return { error: 'The ground lies level with this door: it needs no steps' };
  let height: number | null = null;
  for (let h = 0.5; h <= STEPS_MAX_RISE; h += 0.5) {
    const foot = groundAt(Math.min(BAY, (h / DECK.rise) * DECK.tread));
    if (foot.length && floor - h <= Math.min(...foot) + 0.02) {
      height = h;
      break;
    }
  }
  if (height === null) return { error: `The ground lies more than ${STEPS_MAX_RISE} m under this door: too high for porch steps (a Stair outside, or raise the ground)` };
  const [ax, ay] = [Math.floor(ox / 2), Math.floor(oy / 2)];
  const [bx, by] = [ox - 2 * ax, oy - 2 * ay];
  const own = inside.b.def.building;
  const open = Object.fromEntries(SIDES.map((s) => [canonicalEdgeKey(new Set(['0,0']), gridEdgeOf(0, 0, s))!, 'open' as BuildingEdge]));
  const building: BuildingData = {
    roof: 'none',
    ...(own.style ? { style: own.style } : {}),
    ...(own.roles ? { roles: own.roles } : {}),
    storeys: [tidyStorey({ z: 0, bays: ['0,0'], edges: sortRecord(open), noFloor: ['0,0'], decks: [{ bay: '0,0', height, steps: { from: 0, dir: OPPOSITE[e.side] } }] })],
  };
  const id = uniqueDefId(doc, 'local.building');
  const def = buildingDefinition(id, PORCH_STEPS, building);
  const { pack } = inside.b.placement;
  const placement: SetPiecePlacement = seatAt({ id: newId('bld'), piece: id, x: ax, y: ay, z: 0, rotation: 0 as Rotation, mirror: false, ...(bx || by ? { bay: [bx, by] as [number, number] } : {}), ...(pack ? { pack } : {}), seat: { mode: 'free' as const } }, floor - height);
  const r = commandFor(doc, def, [], [placement], library);
  return 'error' in r ? r : { command: r.command, placement: placement.id, height };
}

/** The porch steps at a door taken out (Shift+click with Porch steps). */
export function porchStepsOutCommand(doc: MapDocument, e: MapEdge, library: SetPieceLibrary = builtInSetPieces()): Result {
  if (!isOne(doc)) return parted(doc, library, (one) => porchStepsOutCommand(one, e, library));
  const b = porchStepsAt(doc, e, library);
  return b ? removeBuilding(doc, b) : { error: 'No porch steps at this door' };
}

/**
 * A stair's landing joining a storey that is there already (an outside stair up a wall to an upper floor; a stair up
 * to a floor smaller than the one below): the storey's bays stay as they were built. A wall that was its outline and
 * now stands between it and the landing stays a wall (a Doorway through it is the user's to add); the landing's own
 * outer sides are open, as a fresh landing's (owner, 2026-12-05: no walls round a landing unless the user adds them).
 */
function joinLanding(up: BuildingStorey, bays: readonly string[]): void {
  const before = new Set(up.bays);
  const added = bays.filter((k) => !before.has(k));
  if (!added.length) return;
  const after = new Set([...up.bays, ...added]);
  const edges = rekeyEdges(after, up.edges);
  for (const k of added) {
    const [x, y] = parseBay(k);
    for (const s of SIDES) {
      const g = gridEdgeOf(x, y, s);
      const n = bayKey(x + SIDE_DIRS[s][0], y + SIDE_DIRS[s][1]);
      const key = canonicalEdgeKey(after, g)!;
      if (before.has(n)) {
        const was = edgeAt(up, before, g);
        if (!was.stored && was.style === 'wall') edges[key] = 'wall';
      } else if (!after.has(n) && edges[key] === undefined) edges[key] = 'open';
    }
  }
  up.bays = [...after];
  up.edges = sortRecord(edges);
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
  const wellKeys = new Set(wellBaysOf(stair).map(([x, y]) => bayKey(x, y)));
  const free = (x: number, y: number) => under.has(bayKey(x, y)) && !wellKeys.has(bayKey(x, y)) && !wellsAbove.has(bayKey(x, y));
  // Where it arrives (buildingShapes.ts stairExits): a straight flight straight on past the top, else beside the top
  // (either hand), else beside the bottom; an L, U, spiral or ramp only where its shape leads.
  const arrival = stairExits(stair).find(([x, y]) => free(x, y));
  // (v67) Two bays wide: the bay past the top of its right column too, where there is one to step off onto.
  const second = wideExit(stair);
  const bays = [...new Set([...wellKeys, ...(arrival ? [bayKey(arrival[0], arrival[1])] : []), ...(second && free(second[0], second[1]) ? [bayKey(second[0], second[1])] : [])])];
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

/** The way a stair from bay (x, y) climbs: with room to step onto it, its socket (and the bay it steps off onto) in the building. */
function awayFromWall(storey: BuildingStorey, set: ReadonlySet<string>, x: number, y: number, kind: BuildingStair['kind'] = 'straight', options: StairOptions = {}): Side | null {
  let best: { s: Side; score: number } | null = null;
  for (const s of ['N', 'E', 'S', 'W'] as Side[]) {
    const probe = { kind, bay: bayKey(x, y), dir: s, ...options };
    if (!stairBays(probe).every(([a, c]) => set.has(bayKey(a, c)))) continue;
    const exit = stairExits(probe)[0]!;
    if (STRICT_EXIT.has(kind) && !set.has(bayKey(exit[0], exit[1]))) continue;
    // (MapMaker 2b) Room to step onto the first tread (the bay behind it, no wall between: buildingShapes.ts
    // stairApproach), and floor to step off onto at the top.
    const way = stairApproach(probe);
    const on = !way.side || (set.has(bayKey(way.bay[0], way.bay[1])) && passable(edgeAt(storey, set, gridEdgeOf(x, y, way.side)).style)) ? 2 : 0;
    const off = set.has(bayKey(exit[0], exit[1])) ? 1 : 0;
    const score = on + off;
    if (!best || score > best.score) best = { s, score };
  }
  return best?.s ?? null;
}

/** Stair kinds in words (the palette, the hover card, refusals). */
export const STAIR_KIND_LABELS: Record<BuildingStair['kind'], string> = { straight: 'A straight stair', l: 'An L stair', u: 'A U stair', spiral: 'A spiral stair', ramp: 'A ramp', ladder: 'A ladder' };
/** (MapMaker 2b) Kinds that arrive only where their shape leads (no side landing to fall back on). */
const STRICT_EXIT: ReadonlySet<BuildingStair['kind']> = new Set(['l', 'u', 'spiral', 'ramp']);
/** Where each kind arrives, in words. */
export const STAIR_EXIT_WORDS: Record<BuildingStair['kind'], string> = { straight: 'straight on past its top', ramp: 'straight on past its top', l: 'to the right of its top bay', u: 'back behind the bay right of its bottom one', spiral: 'over the bay right of its bottom one, where you step on', ladder: 'over the wall it stands against' };

/** Where a stair arrives, in words (v67: the other hand when it turns left). */
export const stairExitWords = (s: Pick<BuildingStair, 'kind' | 'turn'>): string => (s.turn === 'left' && TURNING_STAIRS.has(s.kind) ? STAIR_EXIT_WORDS[s.kind].replace(/right/g, 'left') : STAIR_EXIT_WORDS[s.kind]);

/** (v67) Stair looks in words (the card). */
export const STAIR_LOOK_LABELS: Record<NonNullable<BuildingStair['look']>, string> = { wood: 'Wood', metal: 'Metal' };
/** (v67) A stair's options: which hand it turns, three bays long, its look, open treads, handrails. */
export type StairOptions = Partial<Pick<BuildingStair, 'turn' | 'long' | 'exit' | 'wide' | 'look' | 'open' | 'rails'>>;
/** Which options a kind takes (the card offers only these). */
export const stairOptionKinds = (kind: BuildingStair['kind']): { turn: boolean; long: boolean; exit: boolean; wide: boolean; look: boolean; open: boolean; rails: boolean } => ({
  turn: TURNING_STAIRS.has(kind),
  long: LONG_STAIRS.has(kind),
  exit: SIDE_EXIT_STAIRS.has(kind),
  wide: WIDE_STAIRS.has(kind),
  look: kind !== 'ladder',
  open: kind !== 'ladder',
  rails: kind !== 'ladder' && kind !== 'spiral',
});
/** The options a kind keeps, unset ones left out (so a stair with none is stored as before v67). */
export function stairOptionsFor(kind: BuildingStair['kind'], o: StairOptions | undefined): StairOptions {
  const can = stairOptionKinds(kind);
  return {
    ...(can.turn && o?.turn ? { turn: 'left' as const } : {}),
    ...(can.long && o?.long ? { long: true as const } : {}),
    // (Stepping off to a side takes the long stair's third bay as its landing.)
    // (A wide stair goes straight on: its landing would block half its own top.)
    ...(can.exit && o?.exit && o.long && !o.wide ? { exit: o.exit } : {}),
    ...(can.wide && o?.wide ? { wide: true as const } : {}),
    ...(can.look && o?.look ? { look: o.look } : {}),
    ...(can.open && o?.open ? { open: true as const } : {}),
    ...(can.rails && o?.rails ? { rails: true as const } : {}),
  };
}

/**
 * (v67) Change a stair's options (the building card's stair rows). Its look, treads and rails change in place. Turning
 * it the other hand or changing its length moves its socket: the new one must be in the building, clear of other
 * stairs and stairwells, and arrive on a floor (as placing it); the old stairwell is floored again.
 */
export function stairOptionsCommand(doc: MapDocument, bx: number, by: number, level: number, patch: { [K in keyof StairOptions]?: StairOptions[K] | null }, library: SetPieceLibrary = builtInSetPieces()): Result {
  if (!isOne(doc)) return parted(doc, library, (one) => stairOptionsCommand(one, bx, by, level, patch, library));
  const hit = buildingAt(doc, bx, by, level, library);
  if (!hit) return { error: 'No stair here' };
  const k = bayKey(hit.bay[0], hit.bay[1]);
  const i = (hit.storey.stairs ?? []).findIndex((s) => stairBays(s).some(([x, y]) => bayKey(x, y) === k));
  if (i < 0) return { error: 'No stair here' };
  const old = hit.storey.stairs![i]!;
  const { turn, long, exit, wide, look, open, rails, ...base } = old;
  const merged: StairOptions = { turn, long, exit, wide, look, open, rails };
  for (const [key, v] of Object.entries(patch) as [keyof StairOptions, unknown][]) (merged as Record<string, unknown>)[key] = v ?? undefined;
  const next: BuildingStair = { ...base, ...stairOptionsFor(old.kind, merged) };
  if (JSON.stringify(next) === JSON.stringify(old)) return { error: 'The stair is like that already' };
  const building = cloneBuilding(hit.b.def.building);
  const st = storeyFor(building, hit.storey.z);
  st.stairs = st.stairs!.map((q, j) => (j === i ? next : q));
  if (next.turn !== old.turn || next.long !== old.long || next.exit !== old.exit || next.wide !== old.wide) {
    const set = new Set(hit.storey.bays);
    const taken = new Set(hit.storey.stairs!.filter((_, j) => j !== i).flatMap((s) => stairBays(s).map(([x, y]) => bayKey(x, y))));
    const well = stairwells(hit.b.def.building).get(hit.storey.z) ?? new Set<string>();
    for (const [x, y] of stairBays(next)) {
      if (!set.has(bayKey(x, y))) return { error: `${STAIR_KIND_LABELS[next.kind]} ${next.wide && !old.wide ? 'two bays wide' : next.long ? 'over three bays' : next.turn ? 'turning left' : 'turning right'} needs all its bays in the building` };
      if (taken.has(bayKey(x, y))) return { error: 'Another stair is in the way' };
      if (well.has(bayKey(x, y))) return { error: 'The stairwell of the stair from below is in the way' };
    }
    const up = storeyFor(building, hit.storey.z + 1);
    const landing = stairLanding(hit.storey, next, stairwells(building).get(hit.storey.z + 1) ?? new Set<string>());
    // (A side to step off to must have its bay: a flight otherwise falls back to another way out, silently.)
    if (next.exit && next.exit !== old.exit && !landing.bays.includes(bayKey(...stairExits(next)[0]!))) return { error: `A stair stepping off to the ${next.exit} needs the bay ${next.exit} of its top one in the building` };
    if (STRICT_EXIT.has(next.kind) && landing.bays.length === wellBaysOf(next).length) return { error: `${STAIR_KIND_LABELS[next.kind]} arrives ${stairExitWords(next)}: that bay must be in the building` };
    // The level above still just the old stair's landing (nothing drawn there since): the new landing takes its place.
    // Else the new stairwell and arrival bay join what is there (the old stairwell is floored again).
    const was = stairLanding(hit.storey, old, new Set<string>());
    const untouched = !up.stairs?.length && up.bays.length === was.bays.length && was.bays.every((q) => up.bays.includes(q)) && JSON.stringify(sortRecord(up.edges ?? {})) === JSON.stringify(was.edges);
    if (untouched) {
      up.bays = landing.bays;
      up.edges = landing.edges;
    } else up.bays = [...new Set([...up.bays, ...landing.bays])];
  }
  return writeBuilding(doc, hit.b, building, library);
}

/** Change a stair's kind (MapMaker 2b: only to kinds with the same socket and exit, buildingShapes.ts sameExitKinds). */
export function stairKindCommand(doc: MapDocument, bx: number, by: number, level: number, kind: BuildingStair['kind'], library: SetPieceLibrary = builtInSetPieces()): Result {
  if (!isOne(doc)) return parted(doc, library, (one) => stairKindCommand(one, bx, by, level, kind, library));
  const hit = buildingAt(doc, bx, by, level, library);
  if (!hit) return { error: 'No stair here' };
  const k = bayKey(hit.bay[0], hit.bay[1]);
  const i = (hit.storey.stairs ?? []).findIndex((s) => stairBays(s).some(([x, y]) => bayKey(x, y) === k));
  if (i < 0) return { error: 'No stair here' };
  const s = hit.storey.stairs![i]!;
  if (s.kind === kind) return { error: 'The stair is that kind already' };
  if (!sameExitKinds(s.kind).includes(kind)) return { error: `${STAIR_KIND_LABELS[kind]} doesn't fit this stair's socket and way out (${sameExitKinds(s.kind).map((q) => STAIR_KIND_LABELS[q].replace(/^An? /, '')).join(' or ')} does)` };
  const building = cloneBuilding(hit.b.def.building);
  const st = storeyFor(building, hit.storey.z);
  st.stairs = st.stairs!.map((q, j) => (j === i ? { ...q, kind } : q));
  return writeBuilding(doc, hit.b, building, library);
}

/** (MapMaker 2b, v65) Turn one of a building's adapting rules on or off (its card's switches, "Why this shape?"). */
export function setRuleCommand(doc: MapDocument, placementId: string, rule: AdaptRule, on: boolean, library: SetPieceLibrary = builtInSetPieces()): Result {
  if (!isOne(doc)) return parted(doc, library, (one) => setRuleCommand(one, buildingId(doc, placementId, library), rule, on, library));
  const b = buildingsOn(doc, library).find((x) => x.placement.id === placementId);
  if (!b) return { error: 'Not a building' };
  const { off: old, ...rest } = cloneBuilding(b.def.building);
  const off = new Set(old ?? []);
  if (on === !off.has(rule)) return { error: on ? 'That rule is on already' : 'That rule is off already' };
  if (on) off.delete(rule);
  else off.add(rule);
  const list = ADAPT_RULES.filter((r) => off.has(r));
  return writeBuilding(doc, b, list.length ? { ...rest, off: list } : rest, library);
}

/**
 * Dig basement (MapMaker 2b; docs/MAPMAKER_BUILD_TOOL.md section 1 item 10): a storey under the building's ground
 * storey, the same bays, walled round (retaining walls: no windows), its ceiling the ground floor, and a straight stair
 * up to the ground floor where one fits (a flight with its back to a wall, in two bays of the basement whose ground
 * floor has no stair, arriving on the ground floor). The ground over it is cut as every basement's is (map/structureGround.ts:
 * basements always sink). One undo step.
 */
export function digBasementCommand(doc: MapDocument, placementId: string, library: SetPieceLibrary = builtInSetPieces()): Result<{ command: EditCommand; placement: string; level: number; stair: boolean }> {
  if (!isOne(doc)) return parted(doc, library, (one) => digBasementCommand(one, buildingId(doc, placementId, library), library));
  const b = buildingsOn(doc, library).find((x) => x.placement.id === placementId);
  if (!b) return { error: 'Not a building' };
  const zs = b.def.building.storeys.filter((s) => s.bays.length).map((s) => s.z);
  const low = Math.min(...zs);
  // (LONG-BUILDING) Under a basement another, down to the map's lowest level.
  if (b.placement.z + low - 1 < -MAX_TILE_LEVEL) return { error: `No room for a basement this deep: the map goes down to ${levelName(-MAX_TILE_LEVEL)}` };
  const ground = b.def.building.storeys.find((s) => s.z === low)!;
  const building = cloneBuilding(b.def.building);
  const floored = ground.bays.filter((k) => !(ground.noFloor ?? []).includes(k));
  if (!floored.length) return { error: 'Its lowest storey has no floor to dig under' };
  const base: BuildingStorey = { z: low - 1, bays: [...floored].sort(byBay) };
  // A stair up: the first socket (bays in order, N E S W) inside the basement, under ground floor with no stair or well, arriving on it.
  const set = new Set(base.bays);
  const taken = new Set([...(ground.stairs ?? []).flatMap((s) => stairBays(s).map(([x, y]) => bayKey(x, y))), ...(stairwells(b.def.building).get(low) ?? [])]);
  const groundFloor = new Set(floored);
  const options: { stair: BuildingStair; score: number }[] = [];
  for (const k of base.bays) {
    const [x, y] = parseBay(k);
    for (const dir of ['N', 'E', 'S', 'W'] as Side[]) {
      const probe: BuildingStair = { kind: 'straight', bay: k, dir, storeys: 1 };
      const sock = stairBays(probe).map(([a, c]) => bayKey(a, c));
      if (!sock.every((q) => set.has(q) && !taken.has(q))) continue;
      const exit = stairExits(probe).map(([a, c]) => bayKey(a, c)).find((q) => groundFloor.has(q) && !sock.includes(q) && !taken.has(q));
      if (!exit) continue;
      // (Room behind its first step to step on from, and straight on to step off: the best. The basement has no inner walls.)
      const back = set.has(bayKey(x - SIDE_DIRS[dir][0], y - SIDE_DIRS[dir][1])) && !taken.has(bayKey(x - SIDE_DIRS[dir][0], y - SIDE_DIRS[dir][1])) ? 2 : 0;
      const ahead = exit === stairExits(probe).map(([a, c]) => bayKey(a, c))[0] ? 1 : 0;
      options.push({ stair: probe, score: back + ahead });
    }
  }
  // The best that leaves every floor walkable (its stairwell on the ground floor not cutting a doorway's bay off, …).
  options.sort((p, q) => q.score - p.score);
  const clean = options.find((o) => !buildingChecks({ ...building, storeys: [...building.storeys, { ...base, stairs: [o.stair] }] }).some((c) => c.check !== 'air'));
  const stair = (clean ?? options[0])?.stair ?? null;
  if (stair) base.stairs = [stair];
  building.storeys = [...building.storeys, base];
  const r = writeBuilding(doc, b, building, library);
  return 'error' in r ? r : { command: r.command, placement: r.placement, level: b.placement.z + low - 1, stair: !!stair };
}

// ---------------------------------------------------------------- Supports per bay (v70)

/**
 * The support post at a map grid corner on a level (docs/MAPMAKER_SUPPORTS_LADDERS.md part A): the building it
 * belongs to, the storey it holds up and that storey's hanging bays round the corner whose supports are on (the bays
 * the post carries). A post passes every level from the one its foot stands on to the floor it carries.
 */
export function supportAt(doc: MapDocument, X: number, Y: number, level: number, library: SetPieceLibrary = builtInSetPieces()): { b: PlacedBuilding; z: number; bays: string[] } | null {
  for (const b of buildingsOn(doc, library)) {
    const data = b.def.building;
    const rel = level - b.placement.z;
    const corner = cornerToFrame(b.placement, X, Y);
    const [post] = derivationOf(b.def)!.supports.filter((q) => q.key === bayKey(...corner) && q.z > rel && Math.round(q.foot / STOREY) <= rel).sort((p, q) => p.z - q.z);
    if (!post) continue;
    const bare = new Set(data.storeys.find((s) => s.z === post.z)!.noSupports ?? []);
    const hang = new Set(hangingBays(data, post.z));
    return { b, z: post.z, bays: cornerBays(...corner).filter((q) => hang.has(q) && !bare.has(q)) };
  }
  return null;
}

/** Whether a map bay of a level hangs (Supports can carry it), and whether its supports are on. */
export function supportsHere(doc: MapDocument, bx: number, by: number, level: number, library: SetPieceLibrary = builtInSetPieces()): { hangs: boolean; on: boolean; rule: boolean } | null {
  const hit = buildingAt(doc, bx, by, level, library);
  if (!hit) return null;
  const k = bayKey(hit.bay[0], hit.bay[1]);
  return { hangs: hangingBays(hit.b.def.building, hit.storey.z).includes(k), on: !hit.storey.noSupports?.includes(k), rule: ruleOn(hit.b.def.building, 'supports') };
}

/**
 * Supports here (v70): on or off for map bays of a level, those of them that hang in one building (the first bay's).
 * One undo step. The choice is kept under the building's Supports switch (off: none stand; on again: these come back
 * as they were).
 */
export function supportsHereCommand(doc: MapDocument, bays: readonly (readonly [number, number])[], level: number, on: boolean, library: SetPieceLibrary = builtInSetPieces()): Result<{ command: EditCommand; placement: string; changed: number }> {
  if (!isOne(doc)) return parted(doc, library, (one) => supportsHereCommand(one, bays, level, on, library));
  let b: PlacedBuilding | null = null;
  let z = 0;
  const keys: string[] = [];
  for (const [bx, by] of bays) {
    const hit = buildingAt(doc, bx, by, level, library);
    if (!hit || (b && hit.b.placement.id !== b.placement.id)) continue;
    b = hit.b;
    z = hit.storey.z;
    keys.push(bayKey(hit.bay[0], hit.bay[1]));
  }
  if (!b) return { error: 'No building here' };
  const building = cloneBuilding(b.def.building);
  const st = storeyFor(building, z);
  const hang = new Set(hangingBays(building, z));
  const bare = new Set(st.noSupports ?? []);
  const change = keys.filter((k) => hang.has(k) && bare.has(k) === on);
  if (!change.length) return { error: keys.some((k) => hang.has(k)) ? (on ? 'Supports are on here already' : 'Supports are off here already') : 'Nothing hangs here: the storey below, or the ground, carries this floor' };
  for (const k of change) (on ? bare.delete(k) : bare.add(k));
  st.noSupports = [...bare];
  const r = writeBuilding(doc, b, building, library);
  return 'error' in r ? r : { ...r, changed: change.length };
}

// ---------------------------------------------------------------- Erase

/**
 * What the Erase part (and Shift with a part) takes out at a spot: a stair, an opening or inner wall, or a bay; (free
 * building, v62) a bay's floor or its ceiling alone (Shift with Floor, Ceiling or Roof), the rest of it kept.
 */
export type EraseTarget = { kind: 'bay'; bay: readonly [number, number] } | { kind: 'edge'; edge: MapEdge } | { kind: 'stair'; bay: readonly [number, number] } | { kind: 'deck'; bay: readonly [number, number] } | { kind: 'hole'; bay: readonly [number, number] } | { kind: 'floor'; bay: readonly [number, number] } | { kind: 'ceiling'; bay: readonly [number, number] } | { kind: 'post'; corner: readonly [number, number] } | { kind: 'support'; corner: readonly [number, number] };

export function eraseCommand(doc: MapDocument, target: EraseTarget, level: number, library: SetPieceLibrary = builtInSetPieces()): Result {
  if (!isOne(doc)) return parted(doc, library, (one) => eraseCommand(one, target, level, library));
  // (v63) A post: a joint's turned off, one put by hand taken out.
  if (target.kind === 'post') return postCommand(doc, target.corner[0], target.corner[1], level, 'none', library);
  // (v70) A support post: supports off for the hanging bays it carries.
  if (target.kind === 'support') {
    const hit = supportAt(doc, target.corner[0], target.corner[1], level, library);
    if (!hit) return { error: 'No support post here' };
    const building = cloneBuilding(hit.b.def.building);
    const st = storeyFor(building, hit.z);
    st.noSupports = [...(st.noSupports ?? []), ...hit.bays];
    return writeBuilding(doc, hit.b, building, library);
  }
  if (target.kind === 'edge') {
    const hit = edgeDrawn(doc, target.edge, level, library);
    if (!hit) return mirroredRefusal(doc, edgeBays(target.edge), level, library) ?? { error: 'No building wall here' };
    const building = cloneBuilding(hit.b.def.building);
    const st = storeyFor(building, hit.st.z);
    const set = new Set(st.bays);
    const at = gridEdgeOf(hit.bay[0], hit.bay[1], hit.side);
    // (An opening on a bay corner goes by either half.)
    const g = openingEdge(storeyHere(hit), set, at);
    const key = canonicalEdgeKey(set, g)!;
    // (What this copy shows there, its own opening too: v80.)
    const now = storeyHere(hit).edges?.[key];
    const edges = { ...(st.edges ?? {}) };
    const half = canonicalEdgeKey(set, at)!;
    if (half !== key && edges[half] !== 'wall') delete edges[half];
    // An opening goes back to wall (inside a building that is a stored choice: there is no wall by itself); a wall: inner
    // taken out, outer left open.
    if (now !== undefined && now !== 'wall' && now !== 'open') {
      if (isOutline(set, g)) delete edges[key];
      else edges[key] = 'wall';
      // (Both bays of a wide one, also where only this copy has it.)
      const far = nextAlong(g);
      if (edgeStyleOf(now).corner && canonicalEdgeKey(set, far) && !isOutline(set, far)) edges[canonicalEdgeKey(set, far)!] = 'wall';
    } else if (isOutline(set, g)) {
      if (now === 'open') return { error: 'This side is open already' };
      edges[key] = 'open';
    } else if (now === 'wall') delete edges[key];
    else return { error: 'No wall here' };
    st.edges = sortRecord(edges);
    return writeBuilding(doc, hit.b, building, library, undefined, undefined, sidesOf(st.z, [key]));
  }
  const hit = buildingAt(doc, target.bay[0], target.bay[1], level, library);
  if (!hit) return mirroredRefusal(doc, [target.bay], level, library) ?? { error: 'Nothing of a building here' };
  const building = cloneBuilding(hit.b.def.building);
  const st = storeyFor(building, hit.storey.z);
  const k = bayKey(hit.bay[0], hit.bay[1]);
  if (target.kind === 'floor' || target.kind === 'ceiling') {
    const set = new Set(st.bays);
    const ceilings = ceilingBays(st, set, building.roof !== 'none');
    const above = building.storeys.find((x) => x.z === st.z + 1);
    if (target.kind === 'floor') {
      if (st.noFloor?.includes(k)) return { error: 'No floor here (taken out already)' };
      if (stairwells(building).get(st.z)?.has(k)) return { error: 'This is a stairwell: it has no floor (Erase the stair below to fill it)' };
      if ((st.stairs ?? []).some((s) => stairBays(s).some(([x, y]) => bayKey(x, y) === k))) return { error: 'A stair stands here: Erase the stair first' };
      // Its walls and its ceiling stay (a ceiling the room rule gave it is kept by hand now).
      if (ceilings.has(k)) st.ceiling = [...(st.ceiling ?? []), k];
      st.noFloor = [...(st.noFloor ?? []), k];
      return writeBuilding(doc, hit.b, building, library);
    }
    if (above?.bays.includes(k) && !above.noFloor?.includes(k)) return { error: `The ceiling here is ${hit.b.def.displayName}’s floor on the level above: erase that floor there` };
    if (!ceilings.has(k)) return { error: 'No ceiling here' };
    st.ceiling = (st.ceiling ?? []).filter((x) => x !== k);
    if (ceilingBays(st, set, building.roof !== 'none').has(k)) st.noCeiling = [...(st.noCeiling ?? []), k];
    return writeBuilding(doc, hit.b, building, library);
  }
  // (v76) A hole in the bay's floor: the floor is made whole again.
  if (target.kind === 'hole' || (target.kind === 'bay' && !st.decks?.some((d) => d.bay === k) && st.holes?.some((h) => h.bay === k))) {
    if (!st.holes?.some((h) => h.bay === k)) return { error: 'No hole in this floor' };
    st.holes = st.holes.filter((h) => h.bay !== k);
    return writeBuilding(doc, hit.b, building, library);
  }
  // (v75) A deck or a flight of steps: it goes, the bay under it stays.
  if (target.kind === 'deck' || (target.kind === 'bay' && st.decks?.some((d) => d.bay === k))) {
    if (!st.decks?.some((d) => d.bay === k)) return { error: 'No deck or steps here' };
    st.decks = st.decks.filter((d) => d.bay !== k);
    return writeBuilding(doc, hit.b, building, library);
  }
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

// ---------------------------------------------------------------- Ceiling and Roof (free building, v62)

/**
 * Ceiling (drag a rectangle; free building, v62): a ceiling over these bays of the level, the slab at the storey's top
 * (on a storey with nothing over it that is its roof, Flat with its parapet). In a building it goes over its bays
 * (a ceiling taken out comes back; where the level above has a floor, that floor is the ceiling already); on open ground
 * it stands as a small structure of its own (no floor, every side open), joining any building it touches. **Roof** is
 * the same, and turns a building whose roof is None Flat over these bays (its other rooms stay as they were). One undo
 * step, whatever it spans.
 */
export function ceilingCommand(doc: MapDocument, rect: BayRect, level: number, part: 'ceiling' | 'roof' = 'ceiling', library: SetPieceLibrary = builtInSetPieces(), opts: { inPlace?: string } = {}): Result {
  if (!isOne(doc)) return parted(doc, library, (one) => ceilingCommand(one, rect, level, part, library, inPlaceOn(doc, opts, library)));
  const bays = rectBays(rect);
  if (bays.length > 256) return { error: 'Too big: at most 256 bays (16 × 16) at a time' };
  // The bays in each building on this level, and those on open ground.
  const inside = new Map<string, { b: PlacedBuilding; bays: [number, number][] }>();
  const free: [number, number][] = [];
  for (const [x, y] of bays) {
    const hit = buildingAt(doc, x, y, level, library);
    if (!hit) free.push([x, y]);
    else (inside.get(hit.b.placement.id) ?? inside.set(hit.b.placement.id, { b: hit.b, bays: [] }).get(hit.b.placement.id)!).bays.push([x, y]);
  }
  let r: Result | null = null;
  let had = 0;
  for (const id of inside.keys()) {
    const step = (d: MapDocument): Result => {
      const b = buildingsOn(d, library).find((x) => x.placement.id === id);
      const group = inside.get(id)!;
      if (!b) return { error: 'The building moved' };
      const out = ceilingsIn(b, group.bays, level, part);
      if (!out) {
        had++;
        return { command: { kind: 'batch', commands: [] }, placement: b.placement.id };
      }
      return writeBuilding(d, b, out, library);
    };
    r = r ? chain(doc, r, step) : step(doc);
    if ('error' in r) return r;
  }
  if (free.length) {
    const step = (d: MapDocument) => freePiece(d, free, level, library, { floor: false, ceiling: true, inPlace: opts.inPlace });
    r = r ? chain(doc, r, step) : step(doc);
  }
  if (!r) return { error: 'Nothing to build here' };
  if (!free.length && had === inside.size) return { error: part === 'roof' ? 'There is a roof here already' : 'There is a ceiling here already' };
  return r;
}

/** A building with ceilings over these map bays of a level (ceilingCommand), or null when every one has one already. */
function ceilingsIn(b: PlacedBuilding, mapBays: readonly (readonly [number, number])[], level: number, part: 'ceiling' | 'roof'): BuildingData | null {
  const building = cloneBuilding(b.def.building);
  const st = storeyFor(building, level - b.placement.z);
  const set = new Set(st.bays);
  const above = building.storeys.find((x) => x.z === st.z + 1);
  const wells = stairwells(building).get(st.z + 1) ?? new Set<string>();
  const keys = mapBays.map(([x, y]) => bayKey(...toFrame(b.placement, x, y)));
  let changed = false;
  if (part === 'roof' && building.roof === 'none') {
    // None → Flat: the other rooms keep no roof (their ceilings marked taken out), these bays get theirs.
    const want = new Set(keys);
    for (const s of building.storeys) {
      const bs = new Set(s.bays);
      const before = ceilingBays(s, bs, false);
      const after = ceilingBays(s, bs, true);
      const extra = [...after].filter((k) => !before.has(k) && !(s === st && want.has(k)));
      if (extra.length) s.noCeiling = [...(s.noCeiling ?? []), ...extra];
    }
    building.roof = 'flat';
    changed = true;
  }
  const rooms = building.roof !== 'none';
  for (const k of keys) {
    if (!set.has(k) || wells.has(k)) continue;
    // (Under the level above's floor, that floor is the ceiling.)
    if (above?.bays.includes(k) && !above.noFloor?.includes(k)) continue;
    if (ceilingBays(st, set, rooms).has(k)) continue;
    st.noCeiling = (st.noCeiling ?? []).filter((x) => x !== k);
    if (!ceilingBays(st, set, rooms).has(k)) st.ceiling = [...(st.ceiling ?? []), k];
    changed = true;
  }
  return changed ? building : null;
}

// ---------------------------------------------------------------- Deck and Steps (v75)

/** The Deck part's heights (m over the storey's floor), and the one it starts on. */
export const BUILD_DECK_HEIGHTS: readonly number[] = DECK_HEIGHTS;
export const BUILD_DECK_DEFAULT = 1.5;

/** What a bay's deck or steps are (in the map's directions), or null. */
export function deckAt(doc: MapDocument, bx: number, by: number, level: number, library: SetPieceLibrary = builtInSetPieces()): { b: PlacedBuilding; height: number; steps?: { from: number; dir: Side } } | null {
  const hit = buildingAt(doc, bx, by, level, library);
  const d = hit?.storey.decks?.find((q) => q.bay === bayKey(hit.bay[0], hit.bay[1]));
  if (!hit || !d) return null;
  return { b: hit.b, height: d.height, ...(d.steps ? { steps: { from: d.steps.from, dir: sideToMap(hit.b.placement, d.steps.dir) } } : {}) };
}

/** A building with a deck entry on each of these map bays of a level (the bays in it), or a reason. */
function decksIn(b: PlacedBuilding, mapBays: readonly (readonly [number, number])[], level: number, make: (bay: string) => BuildingDeck): BuildingData | { error: string } | null {
  const building = cloneBuilding(b.def.building);
  const st = storeyFor(building, level - b.placement.z);
  const set = new Set(st.bays);
  const stairs = new Set((st.stairs ?? []).flatMap((s) => stairBays(s).map(([x, y]) => bayKey(x, y))));
  const well = stairwells(building).get(st.z) ?? new Set<string>();
  const now = new Map((st.decks ?? []).map((d) => [d.bay, d] as const));
  let changed = false;
  for (const [x, y] of mapBays) {
    const k = bayKey(...toFrame(b.placement, x, y));
    if (!set.has(k)) continue;
    if (stairs.has(k) || well.has(k)) return { error: stairs.has(k) ? 'A stair stands here: Erase the stair first' : 'This is a stairwell: nothing stands in it' };
    const d = make(k);
    if (JSON.stringify(now.get(k)) === JSON.stringify(d)) continue;
    now.set(k, d);
    changed = true;
  }
  if (!changed) return null;
  st.decks = [...now.values()];
  return building;
}

/**
 * Deck (drag a rectangle): these bays' own floor raised to `height` metres over the level's floor: a slab on thin legs,
 * railed on the sides nobody passes. In a building it stands on its bays (the floor under it stays); on open ground
 * it stands by itself (bays with no floor), joining any building it touches. A deck already there takes the new height.
 * One undo step, whatever it spans.
 */
export function deckCommand(doc: MapDocument, rect: BayRect, level: number, height: number = BUILD_DECK_DEFAULT, library: SetPieceLibrary = builtInSetPieces(), opts: { inPlace?: string } = {}): Result {
  if (!isOne(doc)) return parted(doc, library, (one) => deckCommand(one, rect, level, height, library, inPlaceOn(doc, opts, library)));
  if (!BUILD_DECK_HEIGHTS.includes(height)) return { error: `A deck stands ${BUILD_DECK_HEIGHTS[0]} to ${BUILD_DECK_HEIGHTS[BUILD_DECK_HEIGHTS.length - 1]} m up, in steps of 0.5 m` };
  const bays = rectBays(rect);
  if (bays.length > 64) return { error: 'Too big: at most 64 bays of deck at a time' };
  return decksCommand(doc, bays, level, (bay) => ({ bay, height }), 'A deck this high stands here already', library, opts);
}

/**
 * Steps (a click on a bay): a flight across the bay from `from` up to `to` metres over the level's floor, climbing
 * toward `dir` (a map direction): it arrives on the bay beyond, a deck that high or, at 4 m, the level above's floor.
 * At most 2 m a flight (eight risers fill the bay); a higher climb is two flights with a deck between them.
 */
export function stepsCommand(doc: MapDocument, bx: number, by: number, level: number, dir: Side, to: number = BUILD_DECK_DEFAULT, from = 0, library: SetPieceLibrary = builtInSetPieces(), opts: { inPlace?: string; seats?: SeatKind } = {}): Result {
  if (!isOne(doc)) return parted(doc, library, (one) => stepsCommand(one, bx, by, level, dir, to, from, library, inPlaceOn(doc, opts, library)));
  if (!(to > from) || to > STOREY || from < 0 || (to * 2) % 1 || (from * 2) % 1) return { error: 'Steps climb from a lower height to a higher one, in steps of 0.5 m, to 4 m at most' };
  if (to - from > STEPS_MAX_RISE) return { error: `A flight climbs ${STEPS_MAX_RISE} m at most: put a deck halfway and a second flight from it` };
  return decksCommand(doc, [[bx, by]], level, (bay, b) => ({ bay, height: to, steps: { from, dir: b ? sideToFrame(b.placement, dir) : dir, ...(opts.seats ? { seats: opts.seats } : {}) } }), opts.seats ? 'These seats stand here already' : 'These steps stand here already', library, opts);
}

function decksCommand(doc: MapDocument, bays: readonly (readonly [number, number])[], level: number, make: (bay: string, b: PlacedBuilding | null) => BuildingDeck, same: string, library: SetPieceLibrary, opts: { inPlace?: string }): Result {
  const inside = new Map<string, { b: PlacedBuilding; bays: [number, number][] }>();
  const free: [number, number][] = [];
  for (const [x, y] of bays) {
    const hit = buildingAt(doc, x, y, level, library);
    if (!hit) free.push([x, y]);
    else (inside.get(hit.b.placement.id) ?? inside.set(hit.b.placement.id, { b: hit.b, bays: [] }).get(hit.b.placement.id)!).bays.push([x, y]);
  }
  let r: Result | null = null;
  let had = 0;
  for (const id of inside.keys()) {
    const step = (d: MapDocument): Result => {
      const b = buildingsOn(d, library).find((x) => x.placement.id === id);
      if (!b) return { error: 'The building moved' };
      const out = decksIn(b, inside.get(id)!.bays, level, (k) => make(k, b));
      if (out && 'error' in out) return out;
      if (!out) {
        had++;
        return { command: { kind: 'batch', commands: [] }, placement: b.placement.id };
      }
      return writeBuilding(d, b, out, library);
    };
    r = r ? chain(doc, r, step) : step(doc);
    if ('error' in r) return r;
  }
  if (free.length) {
    // On open ground: bays with no floor of their own (a ceiling by hand keeps them through the write), then the decks.
    const step = (d: MapDocument): Result => {
      const made = freePiece(d, free, level, library, { floor: false, ceiling: true, inPlace: opts.inPlace });
      if ('error' in made) return made;
      const after = applyCommand(d, made.command);
      const b = buildingsOn(after, library).find((x) => x.placement.id === made.placement);
      if (!b) return { error: 'Nothing to build here' };
      const building = cloneBuilding(b.def.building);
      const mine = new Set(free.map(([x, y]) => bayKey(...toFrame(b.placement, x, y))));
      for (const st of building.storeys) {
        if (st.z !== level - b.placement.z) continue;
        st.ceiling = (st.ceiling ?? []).filter((k) => !mine.has(k));
        st.decks = [...(st.decks ?? []).filter((q) => !mine.has(q.bay)), ...[...mine].map((k) => make(k, b))];
      }
      const w = writeBuilding(after, b, building, library);
      return 'error' in w ? w : { command: { kind: 'batch', commands: [made.command, w.command] }, placement: w.placement };
    };
    r = r ? chain(doc, r, step) : step(doc);
  }
  if (!r) return { error: 'Nothing to build here' };
  if ('error' in r) return r;
  if (!free.length && had === inside.size) return { error: same };
  return r;
}

// ---------------------------------------------------------------- Floor hole (v76)

/** A floor quarter with each of its two sides turned by `turn` (a building's frame to the map's, or back). */
export function turnQuarter(q: FloorQuarter, turn: (side: Side) => Side): FloorQuarter {
  const sides = [turn(q[0] as Side), turn(q[1] as Side)];
  return `${sides.find((s) => s === 'N' || s === 'S')!}${sides.find((s) => s === 'E' || s === 'W')!}` as FloorQuarter;
}

/** The map bay and the quarter of it at half-bay cell (hx, hy): cells of 2 m, cell 0 from 0 to 2 m. */
export function floorQuarterAt(hx: number, hy: number): { bay: [number, number]; quarter: FloorQuarter } {
  const odd = (n: number) => ((n % 2) + 2) % 2 === 1;
  return { bay: [Math.floor(hx / 2) + 1, Math.floor(hy / 2) + 1], quarter: `${odd(hy) ? 'N' : 'S'}${odd(hx) ? 'E' : 'W'}` as FloorQuarter };
}

/** The quarters cut out of a map bay's floor (in the map's directions), or null where no building's floor has a hole. */
export function holeAt(doc: MapDocument, bx: number, by: number, level: number, library: SetPieceLibrary = builtInSetPieces()): FloorQuarter[] | null {
  const hit = buildingAt(doc, bx, by, level, library);
  const h = hit?.storey.holes?.find((q) => q.bay === bayKey(hit.bay[0], hit.bay[1]));
  return hit && h ? h.at.map((q) => turnQuarter(q, (side) => sideToMap(hit.b.placement, side))) : null;
}

/**
 * Floor hole (a click): the 2 x 2 m quarter of a bay at half-bay cell (hx, hy) cut out of a building's floor on this
 * level (a pit, a drop to the level below). The bay's last quarter takes its whole floor out. Never under a stair or in
 * a stairwell; Shift+click on the bay makes its floor whole again.
 */
export function holeCommand(doc: MapDocument, hx: number, hy: number, level: number, library: SetPieceLibrary = builtInSetPieces()): Result {
  if (!isOne(doc)) return parted(doc, library, (one) => holeCommand(one, hx, hy, level, library));
  const at = floorQuarterAt(hx, hy);
  const hit = buildingAt(doc, at.bay[0], at.bay[1], level, library);
  if (!hit) return mirroredRefusal(doc, [at.bay], level, library) ?? { error: 'No floor here: a hole is cut in a building’s floor (a Floor or a Room first)' };
  const building = cloneBuilding(hit.b.def.building);
  const st = storeyFor(building, hit.storey.z);
  const k = bayKey(hit.bay[0], hit.bay[1]);
  if (st.noFloor?.includes(k)) return { error: 'No floor here (taken out already)' };
  if (stairwells(building).get(st.z)?.has(k)) return { error: 'This is a stairwell: it has no floor' };
  if ((st.stairs ?? []).some((s) => stairBays(s).some(([x, y]) => bayKey(x, y) === k))) return { error: 'A stair stands here: Erase the stair first' };
  const q = turnQuarter(at.quarter, (side) => sideToFrame(hit.b.placement, side));
  const now = st.holes?.find((h) => h.bay === k)?.at ?? [];
  if (now.includes(q)) return { error: 'A hole is here already' };
  // (tidyStorey: one entry a bay; all four quarters is the bay's floor taken out.)
  st.holes = [...(st.holes ?? []), { bay: k, at: [q] }];
  return writeBuilding(doc, hit.b, building, library);
}

// ---------------------------------------------------------------- Post (v63)

/** The Post part's looks as the palette offers them: Post (square), Pillar, Column (round). */
export const BUILD_POSTS: readonly PostLook[] = ['square', 'pillar', 'round', 'quoin', 'timber'];
/** A post look's name in MapMaker. */
export const POST_LOOK_LABELS: Record<PostLook, string> = { square: 'Post', pillar: 'Pillar', round: 'Column', quoin: 'Quoins', timber: 'Timber post' };

/** A map grid corner (the map bay it is the south-west corner of) in a placement's frame. */
export function cornerToFrame(p: SetPiecePlacement, X: number, Y: number): [number, number] {
  const quads = cornerBays(X, Y).map((k) => toFrame(p, ...parseBay(k)));
  return [Math.max(...quads.map((q) => q[0])), Math.max(...quads.map((q) => q[1]))];
}

/** What stands at a map corner on a level: the building whose bays are round it, its storey, and the joint or post there. */
export function postAt(doc: MapDocument, X: number, Y: number, level: number, library: SetPieceLibrary = builtInSetPieces()): { b: PlacedBuilding; storey: BuildingStorey; key: string; look: PostLook | null; auto: boolean; joint: boolean } | null {
  for (const b of buildingsOn(doc, library)) {
    if (b.placement.mirror) continue;
    const st = storeyAt(b, level);
    if (!st) continue;
    const key = bayKey(...cornerToFrame(b.placement, X, Y));
    if (!cornerBays(...parseBay(key)).some((q) => st.bays.includes(q))) continue;
    const here = deriveBuilding(b.def.building).posts.find((q) => q.z === st.z && q.key === key);
    return { b, storey: st, key, look: here?.look ?? null, auto: here?.auto ?? false, joint: here?.joint ?? false };
  }
  return null;
}

/**
 * Post (v63; docs/STRUCTURE_DESIGNER.md section 18): a post on a map grid corner of a level, in a look. In a building
 * (a bay of its round the corner) it is that corner's post: a joint's post changed, or a post standing alone; on open
 * ground it starts a small structure of the bay `bay` (one of the corner's four; default its north-east one), no floor,
 * open all round. `none` takes a post out: a joint's automatic post is turned off there, a post put by hand goes.
 */
export function postCommand(doc: MapDocument, X: number, Y: number, level: number, look: PostLook | 'none', library: SetPieceLibrary = builtInSetPieces(), opts: { bay?: readonly [number, number]; inPlace?: string } = {}): Result {
  if (!isOne(doc)) return parted(doc, library, (one) => postCommand(one, X, Y, level, look, library, inPlaceOn(doc, opts, library)));
  const hit = postAt(doc, X, Y, level, library);
  if (!hit) {
    const quads = cornerBays(X, Y).map(parseBay);
    const turned = mirroredRefusal(doc, quads, level, library);
    if (turned) return turned;
    if (look === 'none') return { error: 'No post here' };
    const bay = opts.bay && quads.some((q) => q[0] === opts.bay![0] && q[1] === opts.bay![1]) ? opts.bay : quads[3]!;
    return freePiece(doc, [bay], level, library, { floor: false, inPlace: opts.inPlace, posts: new Map([[bayKey(X, Y), look]]) });
  }
  const building = cloneBuilding(hit.b.def.building);
  const st = storeyFor(building, hit.storey.z);
  const posts = { ...(st.posts ?? {}) };
  if (look === 'none') {
    if (!hit.look) return { error: 'No post here' };
    // A joint's automatic post is turned off; any other goes.
    if (hit.auto) posts[hit.key] = 'none';
    else delete posts[hit.key];
  } else {
    if (hit.look === look && posts[hit.key] === look) return { error: 'This post is that already' };
    posts[hit.key] = look;
  }
  st.posts = posts;
  return writeBuilding(doc, hit.b, building, library);
}

/** A building's posts (v63): their look where walls meet (`undefined`: from the building's style; `none`: no posts). */
export function setPostsCommand(doc: MapDocument, placementId: string, posts: PostLook | 'none' | undefined, library: SetPieceLibrary = builtInSetPieces()): Result {
  if (!isOne(doc)) return parted(doc, library, (one) => setPostsCommand(one, buildingId(doc, placementId, library), posts, library));
  const b = buildingsOn(doc, library).find((x) => x.placement.id === placementId);
  if (!b) return { error: 'Not a building' };
  const { posts: _old, ...rest } = cloneBuilding(b.def.building);
  void _old;
  return writeBuilding(doc, b, posts === undefined ? rest : { ...rest, posts }, library);
}

/** The look a building's posts take where walls meet (its own choice, else from its style). */
export const postLookOf = (b: Pick<BuildingData, 'posts' | 'style'>): PostLook | 'none' => buildingPostLook(b);

// ---------------------------------------------------------------- the building's own settings

/** Change a building's roof (phase 1: Flat with a parapet, or None). */
export function setRoofCommand(doc: MapDocument, placementId: string, roof: BuildingData['roof'], library: SetPieceLibrary = builtInSetPieces()): Result {
  if (!isOne(doc)) return parted(doc, library, (one) => setRoofCommand(one, buildingId(doc, placementId, library), roof, library));
  const b = buildingsOn(doc, library).find((x) => x.placement.id === placementId);
  if (!b) return { error: 'Not a building' };
  return writeBuilding(doc, b, { ...cloneBuilding(b.def.building), roof }, library);
}

/** Rename a building (its definition's name: what My set pieces and the outliner call it). */
export function renameBuildingCommand(doc: MapDocument, placementId: string, name: string, library: SetPieceLibrary = builtInSetPieces()): Result {
  if (!isOne(doc)) return parted(doc, library, (one) => renameBuildingCommand(one, buildingId(doc, placementId, library), name, library));
  const b = buildingsOn(doc, library).find((x) => x.placement.id === placementId);
  if (!b) return { error: 'Not a building' };
  const n = name.trim().slice(0, 60);
  if (!n) return { error: 'A building needs a name' };
  return writeBuilding(doc, { ...b, def: { ...b.def, displayName: n } }, b.def.building, library);
}

// ---------------------------------------------------------------- Convert to parts (question 9a: on request only)

/**
 * (Phase 4, vertical pieces) Stair tiles the Stair part already draws: the kind, the way it climbs in the tile's own
 * frame and its options. Converted (and placed as a preset) the tile becomes that stair standing free on the tile's
 * cells, as the Stair part puts one on open ground: a floor of its own under it and where it steps off, every side
 * open, its landing on the level above, joining the buildings it touches.
 */
export const STAIR_TILES: Readonly<Record<string, { kind: BuildingStair['kind']; dir: Side; options: StairOptions; walled?: boolean; flights?: number }>> = {
  // 16 steps across the whole cell, west (low) to east.
  'core.stairs': { kind: 'straight', dir: 'E', options: { wide: true } },
  // Two flights side by side: up east along the south half, back west along the north; both doors west.
  'core.stairwell': { kind: 'u', dir: 'E', options: { turn: 'left' } },
  // Its options (tiles of their own): Open under is the Stair part's Open treads; Below ground is the same stair a
  // level down (a stair standing below ground cuts the ground over it as every basement does).
  'core.stairwell_open_under': { kind: 'u', dir: 'E', options: { turn: 'left', open: true } },
  'core.stairwell_basement': { kind: 'u', dir: 'E', options: { turn: 'left' }, walled: true },
  // In from the north, out north on the floor above.
  'core.stair_spiral': { kind: 'spiral', dir: 'W', options: {} },
  // One level over two cells.
  'core.ramp': { kind: 'ramp', dir: 'E', options: { long: true, wide: true } },
  // Outdoor steps, no walls.
  'core.stairs_open': { kind: 'straight', dir: 'E', options: {} },
  // (Step 2) A steel switchback on a building's face: the open metal U with handrails (stack one a storey: a U carries on up).
  'core.fire_escape': { kind: 'u', dir: 'E', options: { turn: 'left', open: true, look: 'metal', rails: true } },
  // Two cells wide: two two-bay-wide flights side by side, handrails where its stepped parapets were.
  'core.stairs_grand': { kind: 'straight', dir: 'N', options: { wide: true, rails: true }, flights: 2 },
};

/**
 * (Phase 4, step 5) Tiles whose own shapes are decks and steps (the Deck and Steps parts, v75), in the tile's frame
 * (bay 0,0 its south-west): the room converts as a plain one does, its decks and flights in place of its boxes.
 */
export const DECK_TILES: Readonly<Record<string, { decks?: readonly BuildingDeck[]; holes?: readonly BuildingFloorHole[]; noFloor?: readonly string[] }>> = {
  // A 1.5 m lookout along the east side, steps up along the south: on the bay grid the deck is the east two bays
  // (4 m deep, where the tile's was 2.2 m), the steps the south-west bay.
  'core.tower': {
    decks: [
      { bay: '1,0', height: 1.5 },
      { bay: '1,1', height: 1.5 },
      { bay: '0,0', height: 1.5, steps: { from: 0, dir: 'E' } },
    ],
  },
  // (Step 6, v76) Eight rows of seats rising one level from south to north, the aisle stair up the middle: two bays of
  // seats to 2 m, two more from 2 m to 4 m, each bay's aisle on its inner side.
  'core.cavea': {
    decks: [
      { bay: '0,0', height: 2, steps: { from: 0, dir: 'N', seats: 'right' } },
      { bay: '1,0', height: 2, steps: { from: 0, dir: 'N', seats: 'left' } },
      { bay: '0,1', height: 4, steps: { from: 2, dir: 'N', seats: 'right' } },
      { bay: '1,1', height: 4, steps: { from: 2, dir: 'N', seats: 'left' } },
    ],
  },
  // (Step 7, v77) The tier cut by a passage 3.2 m wide up its middle, under the top two rows; an aisle stair 2.4 m wide
  // either side. Each bay's passage is on its inner side.
  'core.cavea_vomitorium': {
    decks: [
      { bay: '0,0', height: 2, steps: { from: 0, dir: 'N', seats: 'passage_right' } },
      { bay: '1,0', height: 2, steps: { from: 0, dir: 'N', seats: 'passage_left' } },
      { bay: '0,1', height: 4, steps: { from: 2, dir: 'N', seats: 'passage_right' } },
      { bay: '1,1', height: 4, steps: { from: 2, dir: 'N', seats: 'passage_left' } },
    ],
  },
  // A 4 x 4 m hole in the middle of the floor: each bay's inner quarter cut out.
  'core.pit': {
    holes: [
      { bay: '0,0', at: ['NE'] },
      { bay: '1,0', at: ['NW'] },
      { bay: '0,1', at: ['SE'] },
      { bay: '1,1', at: ['SW'] },
    ],
  },
  // Most of the floor gone, a ledge along the north: the south bays have no floor, the north bays keep their north
  // half (2 m deep, where the tile's ledge was 2.5 m; the tile's two rails are left out).
  'core.drop': {
    noFloor: ['0,0', '1,0'],
    holes: [
      { bay: '0,1', at: ['SW', 'SE'] },
      { bay: '1,1', at: ['SW', 'SE'] },
    ],
  },
};

/** A stair tile's stair on the map: its bottom bay (the one that keeps the whole socket on the tile's cells, starting at their edge) and the way it climbs. */
function stairTileSpot(t: TilePlacement, def: { cells: readonly (readonly number[])[] }): { bay: [number, number]; dir: Side; more: [number, number][] } | null {
  const spec = STAIR_TILES[t.tile];
  if (!spec) return null;
  const dir = rotateSide(spec.dir, t.rotation);
  const own = new Set<string>();
  for (const [cx, cy, cz] of def.cells) {
    if (cz !== 0) continue;
    const [rx, ry] = rotateXZ(cx!, cy!, t.rotation);
    for (const [ix, iy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) own.add(bayKey(2 * (t.x + rx) + ix, 2 * (t.y + ry) + iy));
  }
  const fits: { bay: [number, number]; edge: boolean; socket: string[] }[] = [];
  for (const k of [...own].sort()) {
    const [x, y] = k.split(',').map(Number) as [number, number];
    const shape = { kind: spec.kind, bay: k, dir, ...stairOptionsFor(spec.kind, spec.options) };
    if (!stairBays(shape).every(([bx, by]) => own.has(bayKey(bx, by)))) continue;
    const way = stairApproach(shape);
    fits.push({ bay: [x, y], edge: !way.side || !own.has(bayKey(way.bay[0], way.bay[1])), socket: stairBays(shape).map(([bx, by]) => bayKey(bx, by)) });
  }
  const pick = fits.find((f) => f.edge) ?? fits[0];
  if (!pick) return null;
  // (A tile of several flights side by side: the next ones whose sockets are clear of those taken.)
  const taken = new Set(pick.socket);
  const more: [number, number][] = [];
  for (const f of fits) {
    if (more.length + 1 >= (spec.flights ?? 1)) break;
    if (f.edge !== pick.edge || f.socket.some((k) => taken.has(k))) continue;
    for (const k of f.socket) taken.add(k);
    more.push(f.bay);
  }
  return { bay: pick.bay, dir, more };
}

/** The most boxes of its own a tile converts with (phase 4, step 3): a layout's cover and pillars, not a building made of boxes. */
const PLAIN_BOX_LIMIT = 8;

/**
 * Whether a tile's own shapes are ones Convert to parts carries over (phase 4, step 3): a few plain boxes, square to the
 * tile, on or over its floor (cover blocks, low walls, ledges, pillars; none turned, tilted, see-through or a step).
 */
function plainBoxes(solids: readonly LocalBox[] | undefined): boolean {
  if (!solids?.length) return true;
  if (solids.length > PLAIN_BOX_LIMIT) return false;
  return solids.every((b) => (b.kind ?? 'solid') === 'solid' && b.min[1] >= 0 && !b.yaw && !b.pitch && !b.roll && !b.paint && !b.lattice && !b.step);
}

/** The bay corner a tile's box stands on as a post (a storey high, at most 1.5 m square, within 1.5 m of the corner), else null. */
function boxPostCorner(b: LocalBox): [number, number] | null {
  if (b.surface || b.min[1] > 0.01 || b.max[1] < 3.99 || b.max[0] - b.min[0] > 1.5 || b.max[2] - b.min[2] > 1.5) return null;
  const mx = (b.min[0] + b.max[0]) / 2;
  const mz = (b.min[2] + b.max[2]) / 2;
  const X = Math.round((mx + BAY) / BAY);
  const Y = Math.round((mz + BAY) / BAY);
  return Math.hypot(mx - (X * BAY - BAY), mz - (Y * BAY - BAY)) <= 1.5 ? [X, Y] : null;
}

/** Tiles Convert to parts takes: a plain room's walls, openings and floor (no layout, insert, ceiling or corners), on one storey, with a few plain boxes of its own (cover, pillars); and the stair tiles the Stair part draws (STAIR_TILES). */
export function convertibleTile(t: TilePlacement, catalog: TileCatalog = coreCatalog): string | null {
  const def = catalog.get(t.tile);
  if (!def) return 'Unknown tile';
  if (STAIR_TILES[t.tile]) return null;
  if (DECK_TILES[t.tile]) return t.options && Object.keys(t.options).length ? `${def.displayName} with options keeps its tile` : null;
  if (def.model || def.category === 'Vertical' || !plainBoxes(def.solids) || def.extraFloors?.length || def.bore) return `${def.displayName} has shapes of its own: phase 1 converts plain rooms (walls, openings and floors)`;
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
  if (!isOne(doc)) return parted(doc, library, (one) => convertTileCommand(one, tileId, catalog, library));
  const t = doc.classicStructure.tiles.find((x) => x.id === tileId);
  if (!t) return { error: `no tile ${tileId}` };
  const why = convertibleTile(t, catalog);
  if (why) return { error: why };
  const def = catalog.get(t.tile)!;
  const stairTile = STAIR_TILES[t.tile];
  if (stairTile) {
    const spot = stairTileSpot(t, def);
    if (!spot) return { error: `${def.displayName} doesn't fit a stair of the Stair part here` };
    const without: MapDocument = { ...doc, classicStructure: { ...doc.classicStructure, tiles: doc.classicStructure.tiles.filter((x) => x.id !== t.id) } };
    const st = stairCommand(without, spot.bay[0], spot.bay[1], t.z, stairTile.kind, spot.dir, library, { options: stairTile.options });
    if ('error' in st) return { error: `${def.displayName} as parts: ${st.error}` };
    const commands: EditCommand[] = [{ kind: 'removeTiles', tiles: [t] }, st.command];
    let built = applyCommand(without, st.command);
    for (const [bx, by] of spot.more) {
      const next = stairCommand(built, bx, by, t.z, stairTile.kind, spot.dir, library, { options: stairTile.options });
      if ('error' in next) return { error: `${def.displayName} as parts: ${next.error}` };
      commands.push(next.command);
      built = applyCommand(built, next.command);
    }
    if (stairTile.walled) {
      // (Below ground: the pit's sides walled as the tile's are, but where the stair is stepped onto.)
      const shape = { kind: stairTile.kind, bay: bayKey(spot.bay[0], spot.bay[1]), dir: spot.dir, ...stairOptionsFor(stairTile.kind, stairTile.options) };
      const pit = [...stairBays(shape), stairExits(shape)[0]!];
      const inPit = new Set(pit.map(([x, y]) => bayKey(x, y)));
      const way = stairApproach(shape);
      const sides: MapEdge[] = [];
      for (const [x, y] of pit)
        for (const side of ['N', 'E', 'S', 'W'] as Side[]) {
          const [dx, dy] = SIDE_DIRS[side];
          if (inPit.has(bayKey(x + dx, y + dy))) continue;
          if (side === way.side && x === spot.bay[0] && y === spot.bay[1]) continue;
          sides.push({ bay: [x, y], side });
        }
      const walls = wallCommand(built, sides, t.z, 'wall', library);
      if (!('error' in walls)) commands.push(walls.command);
    }
    return { command: { kind: 'batch', commands }, placement: st.placement };
  }
  const { cells } = buildOccupancy(doc, catalog);
  // Frame: the tile's own cells, unturned; the placement takes the tile's anchor and turn.
  const bays: string[] = [];
  const edges: Record<string, BuildingStorey['edges'] extends Record<string, infer V> | undefined ? V : never> = {};
  // (A tile two levels tall, the Seating Tier, is one storey of parts: its ground cells.)
  const ground = def.cells.filter((c) => c[2] === 0);
  for (const [cx, cy] of ground) for (const [ix, iy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) bays.push(bayKey(2 * cx + ix, 2 * cy + iy));
  const set = new Set(bays);
  for (const [cx, cy, cz] of ground) {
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
  // (Phase 4, step 3) The tile's own boxes: one a storey high by a bay corner is that corner's post (a pillar, moved onto
  // the bay grid); any other (cover, a low wall, a ledge) a Block of its size where it stood, in the same step.
  const posts: Record<string, PostLook> = {};
  const blocks: MapEntity[] = [];
  const cs = SET_PIECE_GRID.cellSize;
  const shape = DECK_TILES[t.tile];
  for (const box of shape ? [] : (def.solids ?? [])) {
    const corner = boxPostCorner(box);
    if (corner && !posts[bayKey(corner[0], corner[1])]) {
      posts[bayKey(corner[0], corner[1])] = 'pillar';
      continue;
    }
    const [mx, mz] = rotateXZ((box.min[0] + box.max[0]) / 2, (box.min[2] + box.max[2]) / 2, t.rotation);
    const w = box.max[0] - box.min[0];
    const d = box.max[2] - box.min[2];
    const size: [number, number, number] = t.rotation % 2 ? [d, box.max[1] - box.min[1], w] : [w, box.max[1] - box.min[1], d];
    blocks.push(BlockEntity.parse({ id: newId('blk'), kind: 'block', position: [t.x * cs + mx, t.z * SET_PIECE_GRID.levelHeight + box.min[1], t.y * cs + mz], size, yaw: 0, material: box.surface?.material ?? null, tint: box.surface?.tint ?? null, ...(box.surface ? {} : { paint: 'solids' }) }));
  }
  const building: BuildingData = { roof: 'none', storeys: [tidyStorey({ z: 0, bays, edges, ...(Object.keys(posts).length ? { posts } : {}), ...(shape?.decks ? { decks: shape.decks.map((d) => ({ ...d })) } : {}), ...(shape?.holes ? { holes: shape.holes.map((h) => ({ bay: h.bay, at: [...h.at] })) } : {}), ...(shape?.noFloor ? { noFloor: [...shape.noFloor] } : {}) })] };
  const id = uniqueDefId(doc, `local.${def.id.replace(/^[a-z]+\./, '').replace(/[^a-z0-9_]/g, '_')}`);
  const sp = buildingDefinition(id, def.displayName, building);
  const placement: SetPiecePlacement = { id: newId('bld'), piece: id, x: t.x, y: t.y, z: t.z, rotation: t.rotation, mirror: false };
  const tryDoc: MapDocument = { ...doc, classicStructure: { ...doc.classicStructure, tiles: doc.classicStructure.tiles.filter((x) => x.id !== t.id) } };
  const r = commandFor(tryDoc, sp, [], [placement], library);
  if ('error' in r) return r;
  return { command: { kind: 'batch', commands: [{ kind: 'removeTiles', tiles: [t] }, r.command, ...(blocks.length ? [{ kind: 'addEntities' as const, entities: blocks }] : [])] }, placement: placement.id };
}

/** The cell key of a map bay on a level (for tile checks). */
export const bayCellKey = (bx: number, by: number, level: number): string => cellKey(Math.floor(bx / 2), Math.floor(by / 2), level);

// ---------------------------------------------------------------- The wall's card (MapMaker 2c)

/** Edge styles that are doorways a door hangs in (the derived door part, building.ts); a Room doorway only where its edge has a `door`. */
export const DOORWAY_EDGES: ReadonlySet<BuildingEdgeStyle> = new Set(['door', 'door_arched', 'door_gothic', 'door_round']);

/** A building's wall as the wall's card shows it (MapMaker 2c, docs/MAPMAKER_SHELL.md "MapMaker 2c"). */
export interface BuildingWall {
  placement: string;
  /** The building's name. */
  building: string;
  /** Its storey (frame level) and the map level. */
  z: number;
  level: number;
  /** The edge whose choice it is (a corner opening's anchor, where openingCommand puts it), on the map. */
  edge: MapEdge;
  /** The other map edge a corner opening spans, if it is one. */
  span: MapEdge | null;
  /** What stands there: a wall, an opening's style, or `none` (no wall: an edge left open, or between two bays). */
  style: BuildingEdgeStyle | 'none';
  corner: boolean;
  outline: boolean;
  door?: BuildingDoor;
  /** The door's id in play when it has a ref (logic and a button name it); null for a doorway without one. */
  doorId: string | null;
  /** Whether it is a structure's copy (a change goes to every copy). */
  copies: number;
}

/** The map edge of a frame edge (a bay of the placement's frame and its side). */
function mapEdgeOf(p: SetPiecePlacement, bay: readonly [number, number], side: Side): MapEdge {
  const [mx, my] = toMap(p, bay[0], bay[1]);
  return { bay: [mx, my], side: sideToMap(p, side) };
}

/**
 * The building wall on a map edge (null: no building's bay on either side on that level). An edge that is the far half
 * of a corner opening is that opening (its anchor edge and the span).
 */
export function wallAt(doc: MapDocument, e: MapEdge, level: number, library: SetPieceLibrary = builtInSetPieces()): BuildingWall | null {
  const hit = edgeDrawn(doc, e, level, library);
  if (!hit) return null;
  const st = storeyHere(hit);
  const set = new Set(st.bays);
  const p = hit.b.placement;
  let g = gridEdgeOf(hit.bay[0], hit.bay[1], hit.side);
  let span: GridEdge | null = null;
  // The far half of a corner opening: its choice is stored on the edge before it along.
  const from = openingEdge(st, set, g);
  if (from !== g) [span, g] = [g, from];
  const here = edgeAt(st, set, g);
  if (!span && here.corner) span = nextAlong(g);
  const frameEdge = (x: GridEdge): MapEdge => {
    // A grid edge's first bay (its S or W bay) and side: N for an edge along x, E for one along z.
    const [a] = gridEdgeBays(x);
    return mapEdgeOf(p, [a[0], a[1]], a[2]);
  };
  const ref = here.door?.ref;
  return {
    placement: p.id,
    building: hit.b.def.displayName,
    z: hit.st.z,
    level,
    edge: frameEdge(g),
    span: span ? frameEdge(span) : null,
    style: here.style,
    corner: here.corner,
    outline: isOutline(set, g),
    ...(here.door ? { door: here.door } : {}),
    doorId: (DOORWAY_EDGES.has(here.style as BuildingEdgeStyle) || here.style === 'door_room') && ref ? setPieceDoorId(isOne(doc) ? p.id : sectionAtEdge(doc, p.id, hit.st.z, g, library), ref) : null,
    copies: structureCopies(asOne(doc, library), hit.b.def.id).length,
  };
}

/**
 * Set the door in a building's doorway (MapMaker 2c: the wall's card): its kind (a door look), lock, how it opens and
 * whether it starts open; one undo step, every linked copy. The door gets a ref (its id in play, `sp_<placement>_d<ref>`)
 * the first time, kept after. An Arched door takes the arched doorway and a square look the square one (schema.ts
 * doorwayOf); refused where that doorway doesn't fit. `door` null takes the options off (the door as derived). A Room
 * doorway stays one: `door` hangs a door of its size in it, null takes it out again.
 */
export function doorCommand(doc: MapDocument, e: MapEdge, level: number, door: Omit<BuildingDoor, 'ref'> | null, library: SetPieceLibrary = builtInSetPieces(), opts: { inPlace?: string } = {}): Result<{ command: EditCommand; placement: string; doorId: string | null }> {
  if (!isOne(doc)) return parted(doc, library, (one) => doorCommand(one, e, level, door, library, inPlaceOn(doc, opts, library)));
  void opts;
  const wall = wallAt(doc, e, level, library);
  if (!wall) return { error: 'No building’s wall here' };
  const inRoom = wall.style === 'door_room';
  if (!inRoom && !DOORWAY_EDGES.has(wall.style as BuildingEdgeStyle)) return { error: 'Only a doorway takes a door: make it a Door first' };
  const hit = edgeDrawn(doc, wall.edge, level, library)!;
  const building = cloneBuilding(hit.b.def.building);
  const st = storeyFor(building, hit.st.z);
  const set = new Set(st.bays);
  const g = gridEdgeOf(hit.bay[0], hit.bay[1], hit.side);
  const key = canonicalEdgeKey(set, g);
  if (!key) return { error: 'No building’s wall here' };
  let style = wall.style as BuildingEdgeStyle;
  // (A pointed doorway keeps its shape when a door that comes in it is hung there, unless it is told another. The doorway holds the shape, not the door.)
  const { top, ...parts } = door?.parts ?? {};
  // (Its own door, no kind chosen, told another shape: then it is one of that kind.)
  if (door && !door.kind && top && (style === 'door_gothic' || style === 'door_round')) door = { ...door, kind: 'chapel' };
  if (door?.kind) style = doorwayOf(door.kind, inRoom ? 'room' : undefined, { top: top ?? (style === 'door_gothic' ? 'pointed' : undefined) });
  if (door) door = { ...door, parts: Object.keys(parts).length ? parts : undefined };
  if (style !== wall.style) {
    const why = openingRefusal(st, g, style, wall.corner);
    if (why) return { error: oneSize(door?.kind) ? `The ${DOOR_STYLE_LABELS[door!.kind!]} needs the ${EDGE_STYLE_LABELS[style].toLowerCase()}: ${why.toLowerCase()}` : why };
  }
  const refs = building.storeys.flatMap((s) => Object.values(s.edges ?? {}).map((v) => edgeDoorOf(v)?.ref ?? 0));
  const ref = wall.door?.ref ?? Math.max(0, ...refs) + 1;
  const clean = door ? (Object.fromEntries(Object.entries(door).filter(([, v]) => v !== undefined && v !== false)) as BuildingDoor) : null;
  const edges = { ...(st.edges ?? {}) };
  edges[key] = edgeChoice(style, wall.corner, clean ? { ...clean, ref } : undefined);
  st.edges = sortRecord(edges);
  const r = writeBuilding(doc, hit.b, building, library, undefined, undefined, sidesOf(st.z, [key]));
  if ('error' in r) return r;
  return { ...r, doorId: clean ? setPieceDoorId(r.placement, ref) : null };
}

const deckLevelsOf = new WeakMap<MapDocument, ReadonlyMap<string, number>>();
/**
 * (Decks) The expanded parts that are a building's deck, its legs, rails and steps, by part id, and the level each
 * stands on (its storey): MapMaker's level view draws them with that storey, however high the deck (a slab 2 m up
 * would go by its top to the level above and be cut away while it is being drawn).
 */
export function deckPartLevels(doc: MapDocument): ReadonlyMap<string, number> {
  let out = deckLevelsOf.get(doc);
  if (out) return out;
  const m = new Map<string, number>();
  const pieces = piecesFor(doc, builtInSetPieces());
  for (const p of doc.setPieces ?? []) {
    const def = pieceAsItStands(doc, pieces, p);
    if (!def?.building?.storeys.some((st) => st.decks?.length)) continue;
    derivationOf(def)!.addresses.forEach((at, i) => {
      const hit = /^(-?\d+):(?:deck|deckleg|deckrail|steps):/.exec(at[0] ?? '');
      if (hit) m.set(setPiecePartId(p.id, i), p.z + Number(hit[1]));
    });
  }
  deckLevelsOf.set(doc, (out = m));
  return out;
}
