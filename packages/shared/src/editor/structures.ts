/**
 * Structures on a map, headless (MapMaker step 1.5 part A, docs/STRUCTURE_DESIGNER.md sections 4 to 6): placing a
 * linked copy (Snap average or lowest, or Free at a height; Ground Fit, Cut or Leave), changing a copy's seat and
 * ground, Bake into the ground, re-seating Snap copies when the terrain under them changes, Make unique, and what the
 * inspector says of a structure's copies. A structure is a building (a set piece made of parts, editor/building.ts); every
 * building already is one (question 8a). The ground round a copy is worked out at load (map/structureGround.ts).
 */
import { SET_PIECE_GRID, piecesFor, type SetPieceLibrary } from '../map/setPieces.ts';
import { builtInSetPieces } from '../map/setPieceLibrary.ts';
import { coreCatalog } from '../map/catalog.ts';
import { canonicalJson } from '../map/identity.ts';
import { MAX_MAP_SET_PIECE_DEFS, type BuildingData, type MapDocument, type Rotation, type SetPieceDefinition, type SetPiecePlacement } from '../map/schema.ts';
import { bakedTerrain, reseated, seatAt, snapHeight, structureDatum } from '../map/structureGround.ts';
import { buildingDefinition, buildingRefusal, derivationOf, isBuilding, rulesAgeOf, thingParts } from './building.ts';
import { pieceAsItStands } from './buildingJoins.ts';
import { mapThingsRaised, structureCopies, withCopyLook } from './buildTool.ts';
import { applyCommand, type EditCommand } from './commands.ts';
import { newId } from './ids.ts';
import { checkLayout } from './operations.ts';
import { checkSetPiecePlacement } from './setPieceEdit.ts';
import { structureIdFor } from './structureDesign.ts';
import { asOne, buildingId, buildingPiece, isOne, parted } from './parting.ts';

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
  if (!isOne(doc)) return parted(doc, library, (one) => placeStructureCommand(one, def, at, library));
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

/** Change a copy's seat (Snap average / lowest, or Free at a height), what is in it going up or down with it: one undo step. */
export function seatCommand(doc: MapDocument, id: string, seat: StructureSeat, datum?: number, library: SetPieceLibrary = builtInSetPieces()): EditCommand | { error: string } {
  if (!isOne(doc)) return parted(doc, library, (one) => seatCommand(one, buildingId(doc, id, library), seat, datum, library));
  const p = placementOf(doc, id);
  if (!p) return { error: `no copy ${id}` };
  const def = piecesFor(doc, library).get(p.piece);
  if (def && !isBuilding(def)) {
    if (!standsAtAnyHeight(def)) return { error: 'its rooms and stairs stand on whole levels: move it a level up or down' };
    // (Snap reads the ground under a building's bays, and only a building follows the ground from then on.)
    if (seat.mode === 'snap') return { error: 'only a building snaps to the ground: give it a height' };
  }
  const seated = withSeat(doc, p, def, seat, datum);
  const r = updateOne(doc, p, seated, library);
  return 'error' in r ? r : withWhatIsIn(doc, r, [p], [seated], library);
}

/** A command that gives buildings (`was`) other heights (`now`), with the map's own things that go up or down with their floors (buildTool.ts mapThingsRaised) in the same step; `doc`: the map they stand on before it. */
function withWhatIsIn(doc: MapDocument, cmd: EditCommand, was: readonly SetPiecePlacement[], now: readonly SetPiecePlacement[], library: SetPieceLibrary): EditCommand {
  const pieces = piecesFor(doc, library);
  const risen = was.flatMap((placement, i) => {
    const def = pieces.get(placement.piece);
    return isBuilding(def) ? [{ b: { placement, def }, rise: structureDatum(now[i]!) - structureDatum(placement) }] : [];
  });
  const things = mapThingsRaised(doc, risen, library);
  return things ? { kind: 'batch', commands: [cmd, things] } : cmd;
}

/** Change how the ground meets a copy (Fit, Cut, Leave): one undo step. */
export function groundCommand(doc: MapDocument, id: string, ground: StructureGround, library: SetPieceLibrary = builtInSetPieces()): EditCommand | { error: string } {
  if (!isOne(doc)) return parted(doc, library, (one) => groundCommand(one, buildingId(doc, id, library), ground, library));
  const p = placementOf(doc, id);
  if (!p) return { error: `no copy ${id}` };
  return updateOne(doc, p, { ...p, ground }, library);
}

/**
 * Bake into the ground: what Fit makes round the copy written into the map's terrain (as Fit ground stores it), and
 * the copy set to Leave, one undo step, for a map maker who wants to sculpt it by hand afterwards.
 */
export function bakeGroundCommand(doc: MapDocument, id: string, library: SetPieceLibrary = builtInSetPieces()): EditCommand | { error: string } {
  if (!isOne(doc)) return parted(doc, library, (one) => bakeGroundCommand(one, buildingId(doc, id, library), library));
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
  if (!isOne(doc)) {
    const r = parted(doc, library, (one) => reseatCommand(one, library));
    return r && 'error' in r ? null : r;
  }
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

/** A command with the Snap copies it moves the ground under (or re-shapes) re-seated, and what is in them gone up or down with them, in the same undo step. */
export function withStructuresReseated(doc: MapDocument, cmd: EditCommand, library: SetPieceLibrary = builtInSetPieces()): EditCommand {
  if (!doc.setPieces?.some((p) => p.seat?.mode === 'snap')) return cmd;
  const more = parted(applyCommand(doc, cmd), library, (after) => {
    const r = reseatCommand(after, library);
    return r?.kind === 'updateSetPieces' ? withWhatIsIn(after, r, r.before, r.after, library) : null;
  });
  return more && !('error' in more) ? { kind: 'batch', commands: [cmd, more] } : cmd;
}

/**
 * What to say of an edit that took Snap copies up or down with their ground into something that stands there (`before` and
 * `after`: the map round it; null: it did not). It is done all the same, as Problems has it: the ground is what was asked for.
 */
export function pushedIntoWords(before: MapDocument, after: MapDocument, library: SetPieceLibrary = builtInSetPieces()): string | null {
  if (before.setPieces === after.setPieces || before.terrain === after.terrain) return null;
  [before, after] = [asOne(before, library), asOne(after, library)];
  const was = new Map(before.setPieces?.map((p) => [p.id, p] as const));
  const went = (after.setPieces ?? []).flatMap((p) => (p.seat?.mode === 'snap' && was.has(p.id) && was.get(p.id) !== p ? [p] : []));
  const now = went.length ? checkLayout(after, { setPieces: went }, [], coreCatalog, library) : null;
  if (!now || now.ok) return null;
  const pieces = piecesFor(after, library);
  const name = (id: string): string => {
    const p = after.setPieces?.find((q) => q.id === id);
    const t = after.classicStructure.tiles.find((q) => q.id === id);
    return p ? (pieces.get(p.piece)?.displayName ?? p.piece) : t ? (coreCatalog.get(t.tile)?.displayName ?? t.tile) : id;
  };
  for (const p of went) {
    const [here, then] = [checkLayout(after, { setPieces: [p] }, [], coreCatalog, library), checkLayout(before, { setPieces: [was.get(p.id)!] }, [], coreCatalog, library)];
    // (What it stood in before the edit is not the edit's.)
    const into = here.ok ? undefined : here.conflicts.find((id) => then.ok || !then.conflicts.includes(id));
    if (into) return `${name(p.id)} went ${structureDatum(p) > structureDatum(was.get(p.id)!) ? 'up' : 'down'} with its ground into ${name(into)}: Undo, or set its seat to Free`;
  }
  return null;
}

// ---------------------------------------------------------------- Make unique (docs/MAPMAKER_BLOCKS.md 1.2, landing 2)

/** The longest name a structure takes (map/schema.ts). */
const NAME_LENGTH = 60;

/**
 * The name and id of a structure cut loose from one called `name`: "Hall bay" gives "Hall bay 2", `local.hall_bay_2`, and
 * "Hall bay 2" counts on to 3; the next number of which neither name nor id is taken, on the map or among `taken` (the
 * ids in your library: a structure saved under this one's would offer itself as its newer version).
 */
export function uniqueName(doc: Pick<MapDocument, 'setPieceDefs'>, name: string, taken: Iterable<string> = []): { id: string; displayName: string } {
  const counted = /^(.*\S)\s+(\d{1,4})$/.exec(name);
  const base = counted ? counted[1]! : name;
  const stem = structureIdFor(base).slice('local.'.length);
  const names = new Set((doc.setPieceDefs ?? []).map((d) => d.displayName.toLowerCase()));
  const ids = new Set([...(doc.setPieceDefs ?? []).map((d) => d.id), ...taken]);
  for (let n = counted ? Number(counted[2]) + 1 : 2; ; n++) {
    const displayName = `${base.slice(0, NAME_LENGTH - 1 - String(n).length).trimEnd()} ${n}`;
    const id = `local.${stem.slice(0, 39 - String(n).length).replace(/_+$/, '')}_${n}`;
    if (!ids.has(id) && !names.has(displayName.toLowerCase())) return { id, displayName };
  }
}

/** A copy cut loose: the command, the structure it has now, and how many copies stay linked to the one it was of. */
export interface MadeUnique {
  command: EditCommand;
  def: SetPieceDefinition;
  linked: number;
}

/**
 * "Make unique": one linked copy gets a structure of its own, which is what it was with all this copy holds of its own
 * made the structure's (withCopyLook: its paint and left-out parts by number, its style, its Materials). It stays the
 * copy it was: the same id, place, turn, mirror, seat, ground, height, options and breakable walls, at its place in the
 * map's order (so a wall it shares with a neighbour is drawn by the same one of the two, editor/buildingJoins.ts). Nothing
 * looks different; the other copies and their structure aren't touched. One undo step.
 *
 * It is rev 1, a first version as the designer's first Save writes it: a structure with a rev is a placed copy, not a
 * building drawn on the map (isStructureCopy), so a room drawn beside it doesn't join it, just as before; and it is never
 * older than your library's, which hasn't got it (`taken`: the ids there).
 */
export function makeUniqueCommand(doc: MapDocument, id: string, library: SetPieceLibrary = builtInSetPieces(), taken: Iterable<string> = []): MadeUnique | { error: string } {
  if (!isOne(doc)) return parted(doc, library, (one) => makeUniqueCommand(one, buildingId(doc, id, library), library, taken));
  const p = placementOf(doc, id);
  if (!p) return { error: `no copy ${id}` };
  const def = piecesFor(doc, library).get(p.piece);
  if (!def || !isBuilding(def)) return { error: `${def?.displayName ?? p.piece} is not a structure (a building made of parts)` };
  const linked = structureCopies(doc, def.id).length - 1;
  if (!linked) return { error: `it is the only copy of ${def.displayName}: a change to it changes nothing else` };
  const own = doc.setPieceDefs ?? [];
  if (own.length >= MAX_MAP_SET_PIECE_DEFS) return { error: `a map holds at most ${MAX_MAP_SET_PIECE_DEFS} set pieces of its own, and this one holds ${own.length} already` };
  const name = uniqueName(doc, def.displayName, taken);
  const as = (building: BuildingData, copy: SetPiecePlacement): { def: SetPieceDefinition; copy: SetPiecePlacement } => {
    const first = { ...building, rev: 1 };
    // (Nothing folded in: its parts as they are stored, whatever the rules make of them today.)
    const made = building === def.building ? { ...def, building: first } : { ...def, ...buildingDefinition(name.id, name.displayName, first), family: def.family, category: def.category, packs: def.packs };
    return { def: { ...made, id: name.id, displayName: name.displayName }, copy: { ...copy, piece: name.id } };
  };
  const { made, copy } = folded(doc, p, def, library, as);
  const refused = buildingRefusal(def) ? null : buildingRefusal(made);
  if (refused) return { error: refused };
  return {
    command: {
      kind: 'batch',
      commands: [
        { kind: 'setSetPieceDefs', before: doc.setPieceDefs ?? null, after: [...own, made] },
        { kind: 'updateSetPieces', before: [p], after: [copy] },
      ],
    },
    def: made,
    linked,
  };
}

/** What logic, sounds and lamps may name in a copy as it stands, each by the end of its name (map/setPieces.ts): its things and named doors have numbers of their own, a ladder and any other door the part's. */
const namedParts = (doc: MapDocument, p: SetPiecePlacement, library: SetPieceLibrary): string => {
  const def = pieceAsItStands(doc, piecesFor(doc, library), p);
  const things = def && thingParts(def);
  const hidden = new Set<number | string>(p.overrides?.hide ?? []);
  return JSON.stringify(
    def?.parts.flatMap((q, i) => {
      const thing = things?.get(i);
      if (q.kind === 'block' || q.kind === 'tile' || hidden.has(i) || (thing !== undefined && hidden.has(`0:thing:${thing}`))) return [];
      return [[thing !== undefined ? `t${thing}` : q.kind === 'door' && q.ref ? `d${q.ref}` : i, q.kind, q.position]];
    }),
  );
};

/**
 * A copy's own look made its structure's, as far as nothing else notices: a part left out is not made at all, and a floor
 * painted in part comes in more slabs, so the numbers of the parts after it move, and the copy's ladders and unnamed
 * doors go by them. Where they would move, its paint and left-out parts stay with the copy, as they are. So does all of
 * it on a structure whose stored parts are older than the rules.
 */
function folded(doc: MapDocument, p: SetPiecePlacement, def: SetPieceDefinition & { building: BuildingData }, library: SetPieceLibrary, as: (building: BuildingData, copy: SetPiecePlacement) => { def: SetPieceDefinition; copy: SetPiecePlacement }): { made: SetPieceDefinition; copy: SetPiecePlacement } {
  // (Compared whatever the order of their fields: a map from a file has them in the schema's.)
  const stored = rulesAgeOf(def) === 0 && canonicalJson(derivationOf(def)?.parts) === canonicalJson(def.parts);
  const { paint, hide, ...rest } = p.overrides ?? {};
  const held = { ...(paint ? { paint } : {}), ...(hide ? { hide } : {}) };
  const { overrides: _o, ...bare } = p;
  void _o;
  const ways = [() => withCopyLook(doc, def, library, [p])];
  if (Object.keys(held).length)
    ways.push(() => {
      const looks = withCopyLook(doc, def, library, [Object.keys(rest).length ? { ...bare, overrides: rest } : bare]);
      return { building: looks.building, copies: looks.copies.map((q) => ({ ...q, overrides: { ...q.overrides, ...held } })) };
    });
  const was = namedParts(doc, p, library);
  for (const way of stored ? ways : []) {
    const { building, copies } = way();
    const r = as(building, copies[0]!);
    const next: MapDocument = { ...doc, setPieceDefs: [...(doc.setPieceDefs ?? []), r.def], setPieces: doc.setPieces!.map((q) => (q.id === p.id ? r.copy : q)) };
    if (namedParts(next, r.copy, library) === was) return { made: r.def, copy: r.copy };
  }
  const r = as(def.building, p);
  return { made: r.def, copy: r.copy };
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
  if (!isOne(doc)) return structureCopyRows(asOne(doc), buildingPiece(doc, defId));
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
