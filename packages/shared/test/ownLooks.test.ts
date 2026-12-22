// A style of your own ("My styles", the map's `lookDefs`) stays with the buildings that wear it, whatever is deleted,
// exploded, copied, placed, updated or saved in the Structure Designer. A building names its style, and its storeys',
// in its definition (v69); until 2026-12-22 most of these asked the copy only, so deleting any set piece took the
// style off every building that wore it, and a structure left it behind when it went anywhere.
import { describe, expect, it } from 'vitest';
import {
  addSetPieceDefCommand,
  applyCommand,
  applyLookCommand,
  applyStoreyStyleCommand,
  bringLooksCommand,
  buildingDefinition,
  builtInSetPieces,
  changeStyleCommand,
  changeStyleHover,
  copySelection,
  deleteCommand,
  deleteSetPieceCommand,
  designedStructure,
  designerMap,
  expandSetPieces,
  explodeSetPieceCommand,
  invertCommand,
  newMapDocument,
  newTerrain,
  parseClipboard,
  pasteCommand,
  placeSetPieceCommand,
  placeStructureCommand,
  saveStructureCommand,
  updateStructureCommand,
  validateMap,
  withDesignJoined,
  type BuildingData,
  type EditCommand,
  type MapDocument,
  type SetPieceDefinition,
  type SetPieceLookDef,
} from '../src/index.ts';

const lib = builtInSetPieces();
type Built = SetPieceDefinition & { building: BuildingData };
const TINT = '#aa2233';
const BRICK: SetPieceLookDef = { id: 'my_red_brick', displayName: 'Red Brick', roles: { stone: { material: 'core.pbr_brick_red', tint: TINT } } };
const PLAIN: SetPieceLookDef = { id: 'my_plain', displayName: 'Plain', roles: { stone: { material: 'core.pbr_plaster', tint: '#ddeecc' } } };

const structure = (id: string, name: string, storeys: number): Built =>
  ({
    ...buildingDefinition(id, name, { grid: 4, roof: 'flat', storeys: Array.from({ length: storeys }, (_, z) => ({ z, bays: ['0,0', '1,0'], ...(z ? {} : { edges: { '0,0:S': 'door' } }), stairs: [] })), rev: 1 } as BuildingData),
    category: 'My structures',
  }) as Built;
const GATEHOUSE = structure('local.gatehouse', 'Gatehouse', 2);
const HUT = structure('local.hut', 'Hut', 1);
/** A set piece from the palette (its look, had it one, would be the copy's). */
const KIT = [...lib.pieces.values()].find((d) => !d.building && d.footprint.cells.length === 1)!;

const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error((r as { error: string }).error);
  return r as T;
};
const run = (doc: MapDocument, r: EditCommand | { command: EditCommand } | { error: string } | null): MapDocument => {
  const c = ok(r);
  return c ? applyCommand(doc, 'command' in c ? c.command : c) : doc;
};
const empty = (name: string): MapDocument => {
  const d = newMapDocument(name);
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, entities: [], terrain: { ...newTerrain(160, 2), baseY: -0.15 } };
};
const place = (doc: MapDocument, def: Built, x: number, y = 0): MapDocument => run(doc, placeStructureCommand(doc, def, { x, y, rotation: 0, seat: { mode: 'free' }, ground: 'none', datum: 0 }, lib));
/** Two linked copies of the Gatehouse, a Hut and a palette set piece. */
const town = (): MapDocument => {
  const doc = place(place(place({ ...empty('Town'), setPieceDefs: [GATEHOUSE, HUT] }, GATEHOUSE, -6), GATEHOUSE, 4), HUT, -6, 8);
  return run(doc, placeSetPieceCommand(doc, KIT.id, 8, 10, 0, 0, { library: lib }));
};
const ids = (doc: MapDocument, piece: string): string[] => doc.setPieces!.filter((p) => p.piece === piece).map((p) => p.id);
const only = (setPieces: string[]) => ({ tiles: [], entities: [], setPieces });
/** The parts drawn in the red brick, over the map (as it is played). */
const red = (doc: MapDocument): number => expandSetPieces(doc, lib).map.entities.filter((e) => e.kind === 'block' && e.tint === TINT).length;
const looks = (doc: MapDocument): string[] => (doc.lookDefs ?? []).map((l) => l.id);
const gatehouse = (doc: MapDocument): Built => doc.setPieceDefs!.find((d) => d.id === GATEHOUSE.id) as Built;
/** A map with its pieces in the order of their ids (undo puts a deleted one back at the end of the list). */
const byId = (doc: MapDocument): MapDocument => {
  const sort = <T extends { id: string }>(l: T[] | undefined) => l && [...l].sort((p, q) => (p.id < q.id ? -1 : 1));
  return { ...doc, setPieces: sort(doc.setPieces), setPieceDefs: sort(doc.setPieceDefs), lookDefs: sort(doc.lookDefs) } as MapDocument;
};
/** The map after a command is undone. */
const undone = (after: MapDocument, command: EditCommand): MapDocument => byId(applyCommand(after, invertCommand(command)));

/** The Gatehouse in the red brick: the whole building, or its upper storey only; and how the style is put on. */
const WAYS = [
  ['the whole building', (doc: MapDocument, id: string, look = BRICK) => applyLookCommand(doc, [id], look.id, { look, library: lib }), 32],
  ['one storey of it', (doc: MapDocument, id: string, look = BRICK) => applyStoreyStyleCommand(doc, id, 1, look.id, { look, library: lib }), 20],
] as const;

describe.each(WAYS)('a building in a style of your own (%s) keeps it', (_, wear, parts) => {
  const dressed = (): MapDocument => {
    const doc = town();
    return run(doc, wear(doc, ids(doc, GATEHOUSE.id)[0]!));
  };

  it('as it is put on: both copies wear it', () => {
    expect(red(dressed())).toBe(parts);
    expect(looks(dressed())).toEqual([BRICK.id]);
  });

  it('when something else is deleted or exploded, or one of its copies', () => {
    const doc = dressed();
    for (const [what, command, left] of [
      ['a structure in the theme', deleteCommand(doc, only(ids(doc, HUT.id))), parts],
      ['a set piece from the palette', deleteCommand(doc, only(ids(doc, KIT.id))), parts],
      ['the same, from its card', deleteSetPieceCommand(doc, ids(doc, KIT.id)), parts],
      ['a set piece exploded to tiles', ok(explodeSetPieceCommand(doc, ids(doc, KIT.id)[0]!)).command, parts],
      ['one of its two copies', deleteCommand(doc, only([ids(doc, GATEHOUSE.id)[0]!])), parts / 2],
    ] as const) {
      const after = applyCommand(doc, command);
      expect([what, looks(after), red(after)]).toEqual([what, [BRICK.id], left]);
      expect(undone(after, command), what).toEqual(byId(doc));
    }
  });

  it('until nothing wears it: the style leaves the map with the last copy, and undo brings both back', () => {
    const doc = dressed();
    const command = deleteCommand(doc, only(ids(doc, GATEHOUSE.id)));
    const after = applyCommand(doc, command);
    expect(after.lookDefs).toBeUndefined();
    expect(undone(after, command)).toEqual(byId(doc));
  });

  it('copied into another map; one with another style of that name says so', () => {
    const doc = dressed();
    const clip = parseClipboard(JSON.parse(JSON.stringify(copySelection(doc, only([ids(doc, GATEHOUSE.id)[0]!]), undefined, lib))))!;
    const other = empty('Other');
    const after = run(other, pasteCommand(other, clip, [0, 0], 0, undefined, lib));
    expect([looks(after), red(after)]).toEqual([[BRICK.id], parts / 2]);
    const taken = pasteCommand({ ...other, lookDefs: [{ ...PLAIN, id: BRICK.id }] }, clip, [0, 0], 0, undefined, lib);
    expect('error' in taken && taken.error).toMatch(/wears your look Red Brick.*different look of that name/);
    // The Hut goes without it.
    expect(copySelection(doc, only(ids(doc, HUT.id)), undefined, lib)).toMatchObject({ lookDefs: [] });
  });

  it('placed from My structures on another map, and updated from there', () => {
    const def = gatehouse(dressed());
    const other = empty('Other');
    const held = run(other, addSetPieceDefCommand(other, def));
    const after = place(run(held, bringLooksCommand(held, def, [PLAIN, BRICK])), def, 0);
    expect([looks(after), red(after)]).toEqual([[BRICK.id], parts / 2]);
    // The map's own style of that name stays, and nothing more is needed.
    expect(bringLooksCommand(after, def, [{ ...PLAIN, id: BRICK.id }])).toBeNull();
    // "Update to rev N": the map's Gatehouse is still the plain one.
    const plain = town();
    const command = ok(updateStructureCommand(plain, { ...def, building: { ...def.building, rev: 9 } }, [PLAIN, BRICK]));
    const updated = applyCommand(plain, command);
    expect([looks(updated), red(updated)]).toEqual([[BRICK.id], parts]);
    expect(undone(updated, command)).toEqual(byId(plain));
  });

  it('open in the Structure Designer, and saved from there', () => {
    // Worn on the map: the designer draws it.
    const doc = dressed();
    const open = designerMap(gatehouse(doc), { looks: doc.lookDefs });
    expect([looks(open.doc), red(open.doc)]).toEqual([[BRICK.id], parts / 2]);
    // Put on in the designer: Save brings it onto the map, and every copy wears it.
    const plain = town();
    const start = designerMap(gatehouse(plain));
    const drawn = applyCommand(start.doc, withDesignJoined(start.doc, ok(wear(start.doc, 'design')), lib));
    const save = (map: MapDocument, scratch: MapDocument) => saveStructureCommand(map, designedStructure(scratch, lib)!, { id: GATEHOUSE.id, displayName: 'Gatehouse', prev: gatehouse(map), moved: [0, 0], looks: scratch.lookDefs }).command;
    const command = save(plain, drawn);
    const after = applyCommand(plain, command);
    expect([looks(after), red(after)]).toEqual([[BRICK.id], parts]);
    expect(undone(after, command)).toEqual(byId(plain));
    // Another style in its place: the first leaves the map with it.
    const again = designerMap(gatehouse(after), { looks: after.lookDefs });
    const other = applyCommand(again.doc, withDesignJoined(again.doc, ok(wear(again.doc, 'design', PLAIN)), lib));
    const last = applyCommand(after, save(after, other));
    expect([looks(last), red(last)]).toEqual([[PLAIN.id], 0]);
    // A structure with no copy on the map yet: the style waits there with its definition.
    const none = { ...empty('Empty'), setPieceDefs: [GATEHOUSE] };
    expect(looks(applyCommand(none, save(none, drawn)))).toEqual([BRICK.id]);
  });

  it('a map that has lost it gets it back when the style is put on again', () => {
    const { lookDefs: _lost, ...doc } = dressed();
    void _lost;
    const id = ids(doc, GATEHOUSE.id)[0]!;
    const scope = parts === 32 ? 'copy' : 'storey';
    expect(red(doc)).toBe(0);
    // MapMaker's list of problems names it (it can still be saved), and the building it is on.
    const problems = (d: MapDocument) => validateMap(d).filter((i) => i.code === 'setpiece.style');
    expect(problems(doc)).toEqual([{ severity: 'warning', code: 'setpiece.style', targetId: id, message: expect.stringMatching(/^Gatehouse wears a style this map hasn't got \(my_red_brick\): it shows the theme's/) }]);
    expect(problems(dressed())).toEqual([]);
    const packs = { ...lib, packs: new Map([...lib.packs, [BRICK.id, { ...BRICK, themes: [] }]]) };
    expect(changeStyleHover(doc, id, BRICK.id, scope, packs, 1)).toMatchObject({ same: false, text: expect.stringMatching(/→ Red Brick \(the map had lost it\)$/) });
    const after = run(doc, changeStyleCommand(doc, id, BRICK.id, { scope, storey: 1, look: BRICK, library: lib }));
    expect([looks(after), red(after)]).toEqual([[BRICK.id], parts]);
    expect(changeStyleCommand(after, id, BRICK.id, { scope, storey: 1, look: BRICK, library: lib })).toMatchObject({ error: expect.stringMatching(/already/) });
  });
});

it('a map holds 32 styles of your own: one more is refused, in plain words, before anything is placed, pasted or saved', () => {
  // Each worn by a structure of its own, so none of them can go.
  const lookDefs = Array.from({ length: 32 }, (_, i) => ({ ...PLAIN, id: `my_look_${i}` }));
  const full: MapDocument = { ...empty('Full'), lookDefs, setPieceDefs: lookDefs.map((l, i) => ({ ...HUT, id: `local.hut_${i}`, building: { ...HUT.building, style: l.id } })) };
  const held: MapDocument = { ...full, setPieceDefs: [...full.setPieceDefs!, GATEHOUSE] };
  const dressed = { ...GATEHOUSE, building: { ...GATEHOUSE.building, style: BRICK.id } };
  const refusal = { error: 'a map holds at most 32 looks of its own' };
  expect(bringLooksCommand(full, dressed, [BRICK])).toEqual(refusal);
  expect(updateStructureCommand(held, dressed, [BRICK])).toEqual(refusal);
  expect(() => saveStructureCommand(held, { building: dressed.building }, { id: GATEHOUSE.id, displayName: 'Gatehouse', prev: GATEHOUSE, moved: [0, 0], looks: [BRICK] })).toThrow(refusal.error);
  const from = { ...place({ ...empty('From'), setPieceDefs: [dressed] }, dressed, 0), lookDefs: [BRICK] };
  const clip = ok(copySelection(from, only(ids(from, GATEHOUSE.id)), undefined, lib));
  expect(pasteCommand(full, clip, [0, 0], 0, undefined, lib)).toEqual(refusal);
  expect('error' in pasteCommand(empty('Other'), clip, [0, 0], 0, undefined, lib)).toBe(false);
});
