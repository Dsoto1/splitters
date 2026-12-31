// MapMaker step 3.0, "what the cards already promise" (docs/MAPMAKER_DRESS.md; owner, 2026-12-12). The wall card's door
// Kind says "From the building's look", but a building's door never asked the look: it was the same sliding steel door
// in every look. A door with no kind chosen now leaves its kind to the look, as a kit set piece's door does.
import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  applyLookCommand,
  buildingsOn,
  builtInSetPieces,
  checkSetPieceDefinition,
  deriveBuilding,
  doorCommand,
  expandSetPieces,
  newMapDocument,
  openingCommand,
  roomCommand,
  setPieceParts,
  type EditCommand,
  type MapDocument,
  type MapEntity,
  type SetPiecePlacement,
} from '../src/index.ts';

const lib = builtInSetPieces();
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const blank = (): MapDocument => {
  const d = newMapDocument('Dress doors');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, terrain: null };
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);
/** A 4 × 4-bay hall (map bays 2..5 × 2..5) with a door in its south wall at bay (3, 2). */
const hall = (): MapDocument => {
  const doc = run(blank(), roomCommand(blank(), { x0: 2, y0: 2, x1: 5, y1: 5 }, 0));
  return run(doc, openingCommand(doc, { bay: [3, 2], side: 'S' }, 0, 'door'));
};
const only = (doc: MapDocument) => buildingsOn(doc)[0]!;
/** The map with its one building in a look, as the card's Look row puts it there ('' is the map theme's). */
const inLook = (doc: MapDocument, pack: string): MapDocument => applyCommand(doc, ok(applyLookCommand(doc, [only(doc).placement.id], pack, { library: lib })));
type Door = Extract<MapEntity, { kind: 'door' }>;
/** The doors of the map as played, south to north then west to east. */
const doors = (doc: MapDocument): Door[] =>
  expandSetPieces(doc, lib)
    .map.entities.filter((e): e is Door => e.kind === 'door')
    .sort((a, b) => a.position[2] - b.position[2] || a.position[0] - b.position[0]);
const kinds = (doc: MapDocument): (string | undefined)[] => doors(doc).map((d) => d.style);

describe('a building’s door with no kind chosen', () => {
  it('takes the door of the building’s look', () => {
    const doc = hall();
    // Every shipped look names a door; the four kinds they use, one look each.
    for (const [look, door] of [
      ['collegiate', 'oak'],
      ['medieval', 'oak'],
      ['military', 'blast'],
      ['frontier', 'saloon'],
      ['orbital', 'sliding'],
    ] as const) {
      expect(lib.packs.get(look)?.roles.door, look).toBe(door);
      expect(kinds(inLook(doc, look)), look).toEqual([door]);
    }
    for (const pack of lib.packs.values()) expect(kinds(inLook(doc, pack.id)), pack.id).toEqual([pack.roles.door]);
  });

  it('is the plain sliding door, as before, where no look gives one', () => {
    // The Prototype theme has no look: nothing changes there.
    const doc = hall();
    expect(doc.classicStructure.theme).toBe('core.prototype');
    expect(only(doc).placement.pack).toBeUndefined();
    expect(kinds(doc)).toEqual([undefined]);
    // A map in a theme with a look: the building follows the map, as its walls do.
    const medieval: MapDocument = { ...doc, classicStructure: { ...doc.classicStructure, theme: 'core.medieval' } };
    expect(kinds(medieval)).toEqual(['oak']);
  });

  it('is stored as the look’s door on the building, and the piece still checks out', () => {
    const b = only(hall());
    const d = deriveBuilding(b.def.building!);
    const part = d.parts.filter((p) => p.kind === 'door');
    expect(part).toHaveLength(1);
    expect(part[0]).toMatchObject({ kind: 'door', style: { role: 'door' }, auto: false, locked: false, startOpen: false });
    expect(b.def.parts.filter((p) => p.kind === 'door')).toEqual(part);
    expect(checkSetPieceDefinition(b.def)).toEqual([]);
  });

  it('a kind chosen on the wall’s card stays that kind in every look', () => {
    let doc = hall();
    doc = run(doc, doorCommand(doc, { bay: [3, 2], side: 'S' }, 0, { kind: 'vault' }));
    for (const look of ['', 'medieval', 'military', 'frontier']) expect(kinds(inLook(doc, look)), look || 'theme').toEqual(['vault']);
    // Back to "From the building's look": it follows the look again.
    doc = run(doc, doorCommand(doc, { bay: [3, 2], side: 'S' }, 0, {}));
    expect(kinds(inLook(doc, 'frontier'))).toEqual(['saloon']);
  });

  it('an arched doorway keeps its Arched door, and the square doorway never gets one', () => {
    let doc = hall();
    // A second doorway, arched, in the north wall.
    doc = run(doc, openingCommand(doc, { bay: [3, 5], side: 'N' }, 0, 'door_arched'));
    for (const look of ['', 'medieval', 'military', 'orbital']) {
      const k = kinds(inLook(doc, look));
      expect(k[1], look || 'theme').toBe('arched');
      expect(k[0], look || 'theme').toBe(look ? lib.packs.get(look)!.roles.door : undefined);
    }
    // The card's Materials row can make this copy's doors the Arched door: the square doorway takes its square
    // sibling, the Oak door (an arched leaf is 3.6 m high, the doorway 3 m).
    const p = only(doc).placement;
    const arched: MapDocument = { ...doc, setPieces: doc.setPieces!.map((q): SetPiecePlacement => (q.id === p.id ? { ...q, overrides: { ...(q.overrides ?? {}), roles: { door: 'arched' } } } : q)) };
    expect(kinds(arched)).toEqual(['oak', 'arched']);
    // Any other kind picked there is used as it is.
    const vault: MapDocument = { ...doc, setPieces: doc.setPieces!.map((q): SetPiecePlacement => (q.id === p.id ? { ...q, overrides: { ...(q.overrides ?? {}), roles: { door: 'vault' } } } : q)) };
    expect(kinds(vault)).toEqual(['vault', 'arched']);
  });

  it('two copies of one building in two looks each have their look’s door', () => {
    const doc = hall();
    const p = only(doc).placement;
    const two: MapDocument = { ...doc, setPieces: [{ ...p, pack: 'medieval' }, { ...p, id: 'bld_copy_two', x: p.x + 4, pack: 'military' }] };
    expect(kinds(two).sort()).toEqual(['blast', 'oak']);
  });

  it('leaves kit set pieces as they were: their door is what the look says, the Arched door too', () => {
    const def = lib.pieces.get('setpiece.shop_unit')!;
    expect(def.building).toBeUndefined();
    expect(def.parts.filter((q) => q.kind === 'door').map((q) => (q as { style?: unknown }).style)).toEqual([{ role: 'door' }]);
    const p: SetPiecePlacement = { id: 'shop_one', piece: def.id, x: 0, y: 0, z: 0, rotation: 0, mirror: false };
    const door = (q: SetPiecePlacement) => setPieceParts(q, def, 'core.prototype', lib).entities.find((e): e is Door => e.kind === 'door')!.style;
    expect(door({ ...p, pack: 'frontier' })).toBe('saloon');
    expect(door({ ...p, overrides: { roles: { door: 'arched' } } })).toBe('arched');
  });
});
