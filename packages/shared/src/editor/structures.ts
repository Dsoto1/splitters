/**
 * Structures on a map, headless (MapMaker step 1.5 part A, docs/STRUCTURE_DESIGNER.md sections 4 to 6): placing a
 * linked copy (Snap average or lowest, or Free at a height; Ground Fit, Cut or Leave), changing a copy's seat and
 * ground, Bake into the ground, re-seating Snap copies when the terrain under them changes, and what the inspector
 * says of a structure's copies. A structure is a building (a set piece made of parts, editor/building.ts); every
 * building already is one (question 8a). The ground round a copy is worked out at load (map/structureGround.ts).
 */
import { SET_PIECE_GRID, piecesFor, type SetPieceLibrary } from '../map/setPieces.ts';
import { builtInSetPieces } from '../map/setPieceLibrary.ts';
import { coreCatalog } from '../map/catalog.ts';
import type { MapDocument, Rotation, SetPieceDefinition, SetPiecePlacement } from '../map/schema.ts';
import { bakedTerrain, reseated, seatAt, snapHeight, structureDatum } from '../map/structureGround.ts';
import { isBuilding } from './building.ts';
import { applyCommand, type EditCommand } from './commands.ts';
import { newId } from './ids.ts';
import { checkSetPiecePlacement } from './setPieceEdit.ts';

/** How a copy is seated: Snap (average or lowest) or Free. */
export type StructureSeat = NonNullable<SetPiecePlacement['seat']>;
/** How the ground meets a copy. */
export type StructureGround = NonNullable<SetPiecePlacement['ground']>;

/** The defaults (owner, 2026-12-05, question 1a): Snap · Average with Ground: Fit. */
export const DEFAULT_SEAT: StructureSeat = { mode: 'snap', at: 'average' };
export const DEFAULT_GROUND: StructureGround = 'fit';

export const SEAT_LABELS = { average: 'Snap · average', lowest: 'Snap · lowest', free: 'Free' } as const;
export const GROUND_LABELS: Record<StructureGround, string> = { fit: 'Fit', cut: 'Cut', none: 'Leave' };

/** A seat in a few words: "Snap · average", "Free". */
export const seatLabel = (s: SetPiecePlacement['seat']): string => (!s ? 'Placed' : s.mode === 'free' ? SEAT_LABELS.free : SEAT_LABELS[s.at]);

/** A copy as placed: its anchor (cell and bay), turn, seat and ground, its datum from the ground as made (Snap) or given (Free). */
export interface StructurePlace {
  x: number;
  y: number;
  /** The bay offset (v60 `bay`). */
  bay?: [number, number];
  rotation: Rotation;
  seat: StructureSeat;
  ground: StructureGround;
  /** Free: the datum's height (world y); also Snap's where there is no terrain. */
  datum?: number;
  pack?: string;
}

/** The placement a copy would be: its datum worked out (Snap from the ground as made under its footprint). */
export function structurePlacement(doc: MapDocument, def: SetPieceDefinition, at: StructurePlace, id = newId('struct')): SetPiecePlacement {
  const base: SetPiecePlacement = {
    id,
    piece: def.id,
    x: at.x,
    y: at.y,
    z: 0,
    rotation: at.rotation,
    mirror: false,
    ...(at.bay && (at.bay[0] || at.bay[1]) ? { bay: at.bay } : {}),
    ...(at.pack ? { pack: at.pack } : {}),
    seat: at.seat,
    ground: at.ground,
  };
  let datum = at.datum ?? 0;
  if (at.seat.mode === 'snap' && doc.terrain && isBuilding(def)) datum = snapHeight(doc.terrain, base, def, at.seat.at)?.datum ?? datum;
  return seatAt(base, datum);
}

/** Place a linked copy of a structure (its definition already in the map or the library): one undo step. */
export function placeStructureCommand(doc: MapDocument, def: SetPieceDefinition, at: StructurePlace, library: SetPieceLibrary = builtInSetPieces()): { command: EditCommand; placement: SetPiecePlacement } | { error: string } {
  if (!isBuilding(def)) return { error: `${def.displayName} is not a structure (a building made of parts)` };
  const placement = structurePlacement(doc, def, at);
  const check = checkSetPiecePlacement(doc, [placement], [], coreCatalog, library);
  if (!check.ok) return { error: check.reason };
  return { command: { kind: 'addSetPieces', setPieces: [placement] }, placement };
}

/** A copy with another seat: Snap re-seated on the ground as made; Free at `datum` (else where it stands). */
export function withSeat(doc: MapDocument, p: SetPiecePlacement, def: SetPieceDefinition | undefined, seat: StructureSeat, datum?: number): SetPiecePlacement {
  if (seat.mode === 'free') return seatAt({ ...p, seat }, datum ?? structureDatum(p));
  return reseated(doc.terrain, { ...p, seat }, def);
}

function updateOne(doc: MapDocument, before: SetPiecePlacement, after: SetPiecePlacement, library: SetPieceLibrary): EditCommand | { error: string } {
  if (JSON.stringify(before) === JSON.stringify(after)) return { error: 'nothing changes' };
  const check = checkSetPiecePlacement(doc, [after], [before.id], coreCatalog, library);
  if (!check.ok) return { error: check.reason };
  return { kind: 'updateSetPieces', before: [before], after: [after] };
}

const placementOf = (doc: MapDocument, id: string) => (doc.setPieces ?? []).find((p) => p.id === id);

/**
 * Whether a placed piece can stand at a height of its own. Its blocks, props and lights rise with it (`lift`), a tile
 * stays on its level: a piece with a tile in it would come apart. A building has none, nor have a porch or a bandstand.
 */
export const standsAtAnyHeight = (def: SetPieceDefinition | undefined): boolean => !!def && !def.parts.some((p) => p.kind === 'tile');

/** Change a copy's seat (Snap average / lowest, or Free at a height): one undo step. */
export function seatCommand(doc: MapDocument, id: string, seat: StructureSeat, datum?: number, library: SetPieceLibrary = builtInSetPieces()): EditCommand | { error: string } {
  const p = placementOf(doc, id);
  if (!p) return { error: `no copy ${id}` };
  const def = piecesFor(doc, library).get(p.piece);
  if (def && !isBuilding(def)) {
    if (!standsAtAnyHeight(def)) return { error: 'its rooms and stairs stand on whole levels: move it a level up or down' };
    // (Snap reads the ground under a building's bays, and only a building follows the ground from then on.)
    if (seat.mode === 'snap') return { error: 'only a building snaps to the ground: give it a height' };
  }
  return updateOne(doc, p, withSeat(doc, p, def, seat, datum), library);
}

/** Change how the ground meets a copy (Fit, Cut, Leave): one undo step. */
export function groundCommand(doc: MapDocument, id: string, ground: StructureGround, library: SetPieceLibrary = builtInSetPieces()): EditCommand | { error: string } {
  const p = placementOf(doc, id);
  if (!p) return { error: `no copy ${id}` };
  return updateOne(doc, p, { ...p, ground }, library);
}

/**
 * Bake into the ground: what Fit makes round the copy written into the map's terrain (as Fit ground stores it), and
 * the copy set to Leave, one undo step, for a map maker who wants to sculpt it by hand afterwards.
 */
export function bakeGroundCommand(doc: MapDocument, id: string, library: SetPieceLibrary = builtInSetPieces()): EditCommand | { error: string } {
  const p = placementOf(doc, id);
  if (!p) return { error: `no copy ${id}` };
  if (!doc.terrain) return { error: 'the map has no terrain' };
  const def = piecesFor(doc, library).get(p.piece);
  if (!def || !isBuilding(def)) return { error: 'not a structure' };
  const t = bakedTerrain(doc.terrain, p, def);
  const after: SetPiecePlacement = { ...p, ground: 'none' };
  const commands: EditCommand[] = [];
  if (t) commands.push({ kind: 'setTerrain', before: doc.terrain, after: t });
  commands.push({ kind: 'updateSetPieces', before: [p], after: [after] });
  return { kind: 'batch', commands };
}

/**
 * Snap copies follow the terrain (section 4): every Snap copy whose height on the ground as made of `doc` differs from
 * its stored one, re-seated. Null when none moves.
 */
export function reseatCommand(doc: MapDocument, library: SetPieceLibrary = builtInSetPieces()): EditCommand | null {
  if (!doc.terrain || !doc.setPieces?.some((p) => p.seat?.mode === 'snap')) return null;
  const pieces = piecesFor(doc, library);
  const before: SetPiecePlacement[] = [];
  const after: SetPiecePlacement[] = [];
  for (const p of doc.setPieces) {
    if (p.seat?.mode !== 'snap') continue;
    const q = reseated(doc.terrain, p, pieces.get(p.piece));
    if (q === p) continue;
    before.push(p);
    after.push(q);
  }
  return before.length ? { kind: 'updateSetPieces', before, after } : null;
}

/** A command with the Snap copies it moves the ground under (or moves, turns, re-shapes) re-seated, in the same undo step. */
export function withStructuresReseated(doc: MapDocument, cmd: EditCommand, library: SetPieceLibrary = builtInSetPieces()): EditCommand {
  if (!doc.setPieces?.some((p) => p.seat?.mode === 'snap')) return cmd;
  const r = reseatCommand(applyCommand(doc, cmd), library);
  return r ? { kind: 'batch', commands: [cmd, r] } : cmd;
}

/** One copy of a structure as the inspector lists it. */
export interface CopyRow {
  id: string;
  /** 1-based, in the map's order. */
  n: number;
  seat: string;
  /** The datum's height (m). */
  datum: number;
  /** Degrees. */
  turn: number;
  ground: string;
}

/** A structure's copies on the map, as the inspector lists them ("Copy 1 · Snap avg · 1.70 m · 0°"). */
export function structureCopyRows(doc: MapDocument, defId: string): CopyRow[] {
  return (doc.setPieces ?? [])
    .filter((p) => p.piece === defId)
    .map((p, i) => ({ id: p.id, n: i + 1, seat: seatLabel(p.seat), datum: Math.round(structureDatum(p) * 100) / 100, turn: p.rotation * 90, ground: GROUND_LABELS[p.ground ?? 'none'] }));
}

/** "Copy 2 · Snap · average · 1.70 m · 90° · Fit" */
export const copyRowText = (r: CopyRow): string => `Copy ${r.n} · ${r.seat} · ${r.datum.toFixed(2)} m · ${r.turn}° · ${r.ground}`;

/** The levels a datum is on and over (for the height card): "level 1 + 1.15 m". */
export function datumText(datum: number): string {
  const L = SET_PIECE_GRID.levelHeight;
  return `${datum.toFixed(2)} m (level ${Math.floor(datum / L + 1e-9)})`;
}
