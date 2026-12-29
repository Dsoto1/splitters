// Single walls of a set piece marked breakable (NEXT-FORMAT 1; the owner, 2026-11-29: "select only one wall on set
// pieces such as classroom walls (the external ones)"): `sides` on a copy's `breakWalls`, in the piece's own frame, and
// MapMaker's click on a wall (editor/breakWallEdit.ts toggleBreakWallCommand).
import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  breakWallAt,
  breakWallCount,
  breakWallOnRay,
  breakWallSlabs,
  breakWallState,
  breakWallView,
  builtInSetPieces,
  duplicateCommand,
  expandSetPieces,
  explodeSetPieceCommand,
  invertCommand,
  loadMap,
  mirrorCommand,
  pieceSideOf,
  placeCell,
  placeSide,
  rotateCommand,
  setBreakWallsCommand,
  toggleBreakWallCommand,
  validateMap,
  wallSections,
  type EdgeTarget,
  type EditCommand,
  type MapDocument,
  type Rotation,
  type SetPiecePlacement,
  type TilePlacement,
} from '../src/index.ts';
import { makeMap } from './helpers.ts';

const lib = builtInSetPieces();
const BAY = lib.pieces.get('setpiece.classroom_bay')!;
const bay = (id: string, more: Partial<SetPiecePlacement> = {}): SetPiecePlacement => ({ id, piece: BAY.id, x: 0, y: 0, z: 0, rotation: 0, mirror: false, overrides: { roles: { facade: 'collegiate_fieldstone' } }, ...more });
const withPieces = (setPieces: SetPiecePlacement[], tiles: TilePlacement[] = []): MapDocument => ({ ...makeMap(tiles, [[60, 0, 60]]), setPieces });
const room = (id: string, x: number, more: Partial<TilePlacement> = {}): TilePlacement => ({ id, tile: 'core.room', x, y: 0, z: 0, rotation: 0, ...more });
const view = (doc: MapDocument) => breakWallView(expandSetPieces(doc, lib), lib);
/** The walls that break in play, by their line on the map. */
const breaking = (doc: MapDocument) => wallSections(expandSetPieces(doc, lib).map).map((s) => s.edge.edge);
const click = (doc: MapDocument, target: EdgeTarget) => {
  const r = toggleBreakWallCommand(doc, view(doc), target);
  if ('error' in r) throw new Error(r.error);
  return { ...r, doc: applyCommand(doc, r.command) };
};
/** The classroom's south wall, on the map. */
const south = (p: SetPiecePlacement): EdgeTarget => ({ cell: [...placeCell(p, BAY, 0, 0), p.z], side: placeSide(p, 'S') });
/** A side's line, as breakWallEdges names it. */
const line = ({ cell: [x, y, z], side }: EdgeTarget) => (side === 'N' ? `${x},${y + 1},${z}:S` : side === 'E' ? `${x + 1},${y},${z}:W` : `${x},${y},${z}:${side}`);

describe('single walls of a set piece, breakable', () => {
  it('only the wall named breaks, the same one of the piece however the copy is turned or mirrored', () => {
    expect(breaking(withPieces([bay('bay_1', { breakWalls: {} })]))).toHaveLength(2);
    for (const rotation of [0, 1, 2, 3] as Rotation[]) for (const mirror of [false, true]) {
      const p = bay('bay_1', { x: 3, y: -2, rotation, mirror, breakWalls: { sides: ['0,0,0:S'], health: 200 } });
      const doc = withPieces([p]);
      expect(breaking(doc), `${rotation} ${mirror}`).toEqual([line(south(p))]);
      expect(pieceSideOf(p, BAY, south(p).cell, south(p).side), `${rotation} ${mirror}`).toBe('0,0,0:S');
      expect(wallSections(expandSetPieces(doc, lib).map)[0]!.edge.health).toBe(200);
    }
  });

  it('stays the same wall when an option puts another part in its cell', () => {
    // "East end" closed swaps both rooms for parts of their own.
    const p = bay('bay_1', { breakWalls: { sides: ['0,0,0:S'] } });
    const closed = { ...p, overrides: { ...p.overrides, options: { end: 'east' } } };
    const ids = (doc: MapDocument) => wallSections(expandSetPieces(doc, lib).map).map((s) => s.edge.sourceId);
    expect(breaking(withPieces([closed]))).toEqual(breaking(withPieces([p])));
    expect(ids(withPieces([closed]))).not.toEqual(ids(withPieces([p])));
  });

  it('a click marks one wall, another click takes the mark off, each one undo step', () => {
    const p = bay('bay_1', { x: 2, rotation: 1 });
    const doc = withPieces([p]);
    const on = click(doc, south(p));
    expect(on.on).toBe(true);
    expect(on.doc.setPieces![0]!.breakWalls).toEqual({ sides: ['0,0,0:S'] });
    expect(breakWallAt(view(on.doc), south(p))).toEqual({ on: true });
    expect(applyCommand(on.doc, invertCommand(on.command))).toEqual(doc);
    const off = click(on.doc, south(p));
    expect(off.on).toBe(false);
    expect(off.doc).toEqual(doc);
  });

  it('off one of a piece marked whole leaves its others, by name; the last one marked again needs no list', () => {
    const p = bay('bay_1', { breakWalls: { health: 400, shots: true } });
    const one = click(withPieces([p]), south(p));
    expect(one.on).toBe(false);
    expect(one.doc.setPieces![0]!.breakWalls).toEqual({ sides: ['0,1,0:N'], health: 400, shots: true });
    expect(breaking(one.doc)).toHaveLength(1);
    expect(click(one.doc, south(p)).doc.setPieces![0]!.breakWalls).toEqual({ health: 400, shots: true });
  });

  it('each copy keeps its own marks', () => {
    const doc = withPieces([bay('bay_1'), bay('bay_2', { x: 4 })]);
    const after = click(doc, south(doc.setPieces![1]!)).doc;
    expect(after.setPieces![0]).toBe(doc.setPieces![0]);
    expect(after.setPieces![1]!.breakWalls).toEqual({ sides: ['0,0,0:S'] });
    expect(breaking(after)).toEqual(['4,0,0:S']);
  });

  it('from inside or from outside it is the same wall, also of a tile, also between two things', () => {
    const two = makeMap([room('room_a', 0), room('room_b', 1)], [[60, 0, 60]]);
    const [a, b]: EdgeTarget[] = [{ cell: [0, 0, 0], side: 'E' }, { cell: [1, 0, 0], side: 'W' }];
    const on = click(two, a!).doc;
    expect(on.classicStructure.tiles.map((t) => t.breakWalls)).toEqual([{ sides: ['0,0,0:E'] }, undefined]);
    // Its mark comes off from the other side too, and off both when both have it.
    expect(click(on, b!).doc).toEqual(two);
    const both = makeMap([room('room_a', 0, { breakWalls: {} }), room('room_b', 1, { breakWalls: {} })], [[60, 0, 60]]);
    const off = click(both, b!).doc;
    expect(breaking(off)).toHaveLength(6);
    expect(breaking(off)).not.toContain('1,0,0:W');
    // A turned tile keeps it in its own frame.
    const turned = click(makeMap([room('room_a', 0, { rotation: 1 })], [[60, 0, 60]]), a!).doc;
    expect(breaking(turned)).toEqual(['1,0,0:W']);
    // A room against a set piece: the wall is marked on what was pointed at.
    const beside = withPieces([bay('bay_1')], [room('room_a', 0, { y: -1 })]);
    const shared = click(beside, { cell: [0, -1, 0], side: 'N' }).doc;
    expect([shared.classicStructure.tiles[0]!.breakWalls, shared.setPieces![0]!.breakWalls]).toEqual([{ sides: ['0,0,0:N'] }, undefined]);
    expect(click(shared, south(shared.setPieces![0]!)).doc).toEqual(beside);
  });

  it('a ray meets the first wall, through none of its windows, and names the side it comes from', () => {
    const doc = withPieces([bay('bay_1')]);
    const v = view(doc);
    const slabs = breakWallSlabs(v);
    const from = (z: number, dz: number, x = 0.8, before?: number) => breakWallOnRay(v, slabs, { x, y: 1.6, z }, { x: 0, y: 0, z: dz }, before);
    // Through a pane of the south windows, from the yard and from the classroom.
    expect(from(-12, 1)!.target).toEqual({ cell: [0, 0, 0], side: 'S' });
    expect(from(0, -1)!.target).toEqual({ cell: [0, 0, 0], side: 'S' });
    expect([from(-12, 1)!.normal, from(0, -1)!.normal]).toEqual([[0, 0, -1], [0, 0, 1]]);
    // The box lit is the whole wall, its windows too.
    expect(from(-12, 1)!.box).toMatchObject({ min: [-4, 0, -4], max: [4, 4, -3.5] });
    // Something solid well before it hides it; a buttress on it doesn't.
    expect(from(-12, 1, 0.8, 3)).toBeNull();
    expect(from(-12, 1, 0.8, 7.45)).not.toBeNull();
    // Levels cut away in the view are not pointed at.
    expect(breakWallSlabs(v, -1)).toEqual([]);
    // Between two rooms: the side one looks from.
    const two = breakWallView(expandSetPieces(makeMap([room('room_a', 0), room('room_b', 1)], [[60, 0, 60]]), lib), lib);
    const across = (x: number, dx: number) => breakWallOnRay(two, breakWallSlabs(two), { x, y: 1.6, z: 3 }, { x: dx, y: 0, z: 0 })!.target;
    expect([across(0, 1), across(8, -1)]).toEqual([{ cell: [0, 0, 0], side: 'E' }, { cell: [1, 0, 0], side: 'W' }]);
  });

  it('says why where a wall can’t break', () => {
    const doc = makeMap([room('room_a', 0, { edges: { '0,0,0:S': 'fence', '0,0,0:N': 'open' }, options: { facade: 'brick' } })], [[60, 0, 60]]);
    const why = (side: EdgeTarget['side']) => toggleBreakWallCommand(doc, view(doc), { cell: [0, 0, 0], side });
    expect(why('S')).toEqual({ error: "bars and fences can't break" });
    expect(why('N')).toEqual({ error: 'there is no wall on this side' });
    expect(why('E')).toEqual({ error: 'walls with the facade "City brick" can\'t break yet' });
  });

  it('counts the marked walls against the most a map plays', () => {
    expect(breakWallCount(view(withPieces([bay('bay_1', { breakWalls: { sides: ['0,0,0:S'] } })])))).toEqual({ marked: 1, most: 64 });
  });

  it('health and shots keep the chosen walls; the tick for the whole piece takes every wall', () => {
    const doc = withPieces([bay('bay_1', { breakWalls: { sides: ['0,0,0:S'] } })]);
    const run = (value: Parameters<typeof setBreakWallsCommand>[3], only?: boolean) => {
      const c = setBreakWallsCommand(doc, [], ['bay_1'], value, only);
      if ('error' in c) throw new Error(c.error);
      return applyCommand(doc, c).setPieces![0]!.breakWalls;
    };
    expect(breakWallState(doc, [], ['bay_1'])).toMatchObject({ on: 1, of: 1, chosen: 1 });
    expect(run({ health: 500 }, true)).toEqual({ sides: ['0,0,0:S'], health: 500 });
    expect(run({})).toEqual({});
    expect(run(null)).toBeUndefined();
  });

  it('goes with the copy through a turn, a mirroring, a duplicate, Explode, and a save', () => {
    const doc = withPieces([bay('bay_1', { x: 1, breakWalls: { sides: ['0,0,0:S'] } })]);
    const sel = { tiles: [], entities: [], setPieces: ['bay_1'] };
    const of = (r: EditCommand | { command: EditCommand } | { error: string } | null) => {
      if (!r || 'error' in r) throw new Error(r?.error ?? 'nothing to do');
      return applyCommand(doc, 'command' in r ? r.command : r);
    };
    for (const after of [of(rotateCommand(doc, sel)), of(mirrorCommand(doc, sel, { across: 'eastWest', at: [0, 0] }, { copy: false })), of(duplicateCommand(doc, sel))]) {
      const p = after.setPieces!.at(-1)!;
      expect(p.breakWalls).toEqual({ sides: ['0,0,0:S'] });
      expect(breaking(after)).toContain(line(south(p)));
    }
    const open = of(explodeSetPieceCommand(doc, 'bay_1'));
    expect(open.setPieces ?? []).toHaveLength(0);
    expect(breaking(open)).toEqual(breaking(doc));
    const again = loadMap(JSON.parse(JSON.stringify(doc)), undefined, { forEditing: true });
    if (!again.ok) throw new Error(JSON.stringify(again.issues));
    expect(again.map.setPieces![0]!.breakWalls).toEqual({ sides: ['0,0,0:S'] });
  });

  it('a chosen wall that is gone is said, and comes back with it', () => {
    // The bay's east wall stands only with its end closed.
    const p = bay('bay_1', { overrides: { options: { end: 'east' } }, breakWalls: { sides: ['0,0,0:E'] } });
    expect(breaking(withPieces([p]))).toEqual(['1,0,0:W']);
    const gone = withPieces([{ ...p, overrides: {} }]);
    expect(breaking(gone)).toEqual([]);
    expect(validateMap(gone).filter((i) => i.code === 'breakwall.none').map((i) => i.message)[0]).toContain("aren't there any more");
    // Another wall marked meanwhile keeps it on the list.
    expect(click(gone, south(p)).doc.setPieces![0]!.breakWalls!.sides).toEqual(['0,0,0:E', '0,0,0:S']);
  });
});
