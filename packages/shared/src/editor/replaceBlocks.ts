/**
 * (DYERS-TOOLS B) "Put it here, in place of the blocks" in Save as set piece…: the selected blocks become one copy of a new
 * piece of your own on the same spot, in one undo step, so that they can be marked as walls and wear a style's trim
 * without being deleted and laid again by hand.
 *
 * It takes only plain blocks. One that has a name, that logic, a mover or anything else on the map speaks of, or that is
 * locked stays where it is, itself, and is left out of the piece; so does everything selected that is no block. And it
 * looks before it leaps: the copy's blocks must stand, look and behave as the ones they replace, or nothing is done.
 */
import type { MapDocument, MapEntity, MapGroup, SetPieceDefinition } from '../map/schema.ts';
import { expandSetPieces, piecesFor, type SetPieceLibrary } from '../map/setPieces.ts';
import { builtInSetPieces } from '../map/setPieceLibrary.ts';
import { applyCommand, type EditCommand } from './commands.ts';
import { addSetPieceDefCommand, checkSetPiecePlacement, placeSetPieceCommand, setPieceFromSelection } from './setPieceEdit.ts';

type Block = Extract<MapEntity, { kind: 'block' }>;

export interface Replaceable {
  /** The blocks that would be replaced. */
  blocks: Block[];
  /** The blocks that stay, by why. */
  stay: { named: Block[]; used: Block[]; locked: Block[] };
}

/** Every word written anywhere in the map but the things' own ids and the groups' lists: what an id is spoken of in. */
function spokenOf(doc: MapDocument): Set<string> {
  const words = new Set<string>();
  const read = (v: unknown): void => {
    if (typeof v === 'string') words.add(v);
    else if (Array.isArray(v)) v.forEach(read);
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) words.add(k), read(x);
  };
  const { entities, groups: _groups, terrain: _terrain, classicStructure: _tiles, ...rest } = doc;
  void _groups, void _terrain, void _tiles;
  read(rest);
  for (const { id: _id, ...e } of entities) void _id, read(e);
  return words;
}

/** Which of the selected blocks can be replaced, and which stay (each by the first reason that holds). */
export function replaceableBlocks(doc: MapDocument, ids: readonly string[], locked: ReadonlySet<string> = new Set()): Replaceable {
  const want = new Set(ids);
  const words = spokenOf(doc);
  const out: Replaceable = { blocks: [], stay: { named: [], used: [], locked: [] } };
  for (const e of doc.entities) {
    if (e.kind !== 'block' || !want.has(e.id)) continue;
    if (locked.has(e.id)) out.stay.locked.push(e);
    else if (e.name) out.stay.named.push(e);
    else if (words.has(e.id)) out.stay.used.push(e);
    else out.blocks.push(e);
  }
  return out;
}

/** The groups with the piece in the place of the blocks: in the first group that held one, the others without them. */
function regrouped(groups: readonly MapGroup[], gone: ReadonlySet<string>, piece: string): MapGroup[] {
  let put = false;
  return groups.map((g) => {
    if (!g.members.some((m) => gone.has(m))) return g;
    const members = g.members.flatMap((m) => (!gone.has(m) ? [m] : put ? [] : ((put = true), [piece])));
    return { ...g, members };
  });
}

/** What a block is, apart from its id: as it stands, looks and behaves. (A thousandth of a millimetre is no difference.) */
const being = (b: Block): string => {
  const { id: _id, ...rest } = b;
  void _id;
  const plain = (v: unknown): unknown => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 + 0 : Array.isArray(v) ? v.map(plain) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).sort(([a], [c]) => (a < c ? -1 : 1)).map(([k, x]) => [k, plain(x)])) : v);
  return JSON.stringify(plain(rest));
};

/**
 * Why the copy can't stand where its blocks did, when that is another thing's cells: loose blocks may stand in a
 * building's cells, a set piece may not (only two buildings share one). "Pick a free spot" would be no help here.
 */
function inTheWay(doc: MapDocument, piece: string, [x, y, z]: readonly [number, number, number], library: SetPieceLibrary): string | null {
  const check = checkSetPiecePlacement(doc, [{ id: 'here', piece, x, y, z, rotation: 0, mirror: false }], [], undefined, library);
  if (check.ok || !check.conflicts.length) return null;
  const pieces = piecesFor(doc, library);
  const holds = (doc.setPieces ?? []).find((p) => check.conflicts.includes(p.id));
  const what = holds ? `"${pieces.get(holds.piece)?.displayName ?? holds.piece}"` : 'a tile';
  return `the blocks stand in grid cells that ${what} holds, and a set piece needs its cells to itself: they stay as they are. Untick this to save the piece without replacing them`;
}

export interface BlocksReplaced {
  command: EditCommand;
  /** The copy put there. */
  placement: string;
  definition: SetPieceDefinition;
  replaced: number;
}

/**
 * The blocks among `ids` that can be replaced, as one copy of a new piece `defId` on the same spot. `anchor`: the cell and
 * level it is placed at (the selection's). The piece keeps the blocks' own materials, so that it looks the same in any style.
 */
export function replaceBlocksCommand(doc: MapDocument, ids: readonly string[], anchor: readonly [number, number, number], opts: { defId: string; displayName: string; locked?: ReadonlySet<string>; library?: SetPieceLibrary }): BlocksReplaced | { error: string } {
  const library = opts.library ?? builtInSetPieces();
  const { blocks } = replaceableBlocks(doc, ids, opts.locked);
  if (!blocks.length) return { error: 'none of the selected blocks can be replaced: each has a name, is used elsewhere on the map, or is locked' };
  // (Without the styles' packs its materials stay the blocks' own, none taken for a role.)
  const made = setPieceFromSelection(doc, { tiles: [], entities: blocks.map((b) => b.id) }, anchor, { displayName: opts.displayName, library: { ...library, packs: new Map() } });
  if ('error' in made) return made;
  const definition: SetPieceDefinition = { ...made.definition, id: opts.defId };
  const gone: EditCommand = { kind: 'removeEntities', entities: blocks };
  const def = addSetPieceDefCommand(doc, definition);
  if ('error' in def) return def;
  const cleared = applyCommand(applyCommand(doc, gone), def);
  const put = placeSetPieceCommand(cleared, definition.id, anchor[0], anchor[1], anchor[2], 0, { library });
  if ('error' in put) return { error: inTheWay(cleared, definition.id, anchor, library) ?? put.error };
  const groups = doc.groups ?? [];
  const after = regrouped(groups, new Set(blocks.map((b) => b.id)), put.placement.id);
  const command: EditCommand = { kind: 'batch', commands: [gone, def, put.command, ...(after.some((g, i) => g !== groups[i]) ? [{ kind: 'setGroups' as const, before: groups, after }] : [])] };
  // The copy's blocks, as play and the drawing get them, against those they replace.
  const expansion = expandSetPieces(applyCommand(doc, command), { ...library, pieces: piecesFor(cleared, library) });
  const there = expansion.map.entities.filter((e): e is Block => e.kind === 'block' && expansion.partOf.get(e.id) === put.placement.id).map(being).sort();
  const were = blocks.map(being).sort();
  if (there.length !== were.length || there.some((b, i) => b !== were[i])) return { error: 'as a set piece these blocks would not stand or look the same, so they were left as they are' };
  return { command, placement: put.placement.id, definition, replaced: blocks.length };
}
