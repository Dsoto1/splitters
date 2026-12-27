// What a linked copy has otherwise than the others, as its card lists it, and the way back (docs/MAPMAKER_BLOCKS.md 1.2).
import { describe, expect, it } from 'vitest';
import {
  EditHistory,
  applyCommand,
  buildingDefinition,
  builtInSetPieces,
  copiesThatDiffer,
  copyDifferences,
  differenceSummary,
  dressBuildingCommand,
  dressCopyCommand,
  expandSetPieces,
  loadMap,
  newMapDocument,
  onlyThisCopy,
  openingCommand,
  ownLooks,
  resetCopyCommand,
  serializeMap,
  wallCommand,
  type BuildingData,
  type EditCommand,
  type MapDocument,
  type MapEdge,
  type SetPiecePlacement,
} from '../src/index.ts';

const lib = builtInSetPieces();
type Made = { command: EditCommand } | { error: string };
const run = (doc: MapDocument, r: Made): MapDocument => {
  if ('error' in r) throw new Error(r.error);
  return applyCommand(doc, r.command);
};
const HALL: BuildingData = {
  roof: 'flat',
  storeys: [
    { z: 0, bays: ['0,0', '1,0', '0,1', '1,1'], edges: { '0,0:S': 'door', '0,0:W': 'window_sash', '0,1:W': 'window_sash' } },
    { z: 1, bays: ['0,0', '1,0', '0,1', '1,1'], edges: { '0,0:E': 'wall' } },
  ],
};
const doc = (at: Partial<SetPiecePlacement>[] = [{}, { x: 4 }, { x: 8 }], b: BuildingData = HALL): MapDocument => {
  const d = newMapDocument('Differences');
  return {
    ...d,
    classicStructure: { ...d.classicStructure, tiles: [], theme: 'core.city' },
    terrain: null,
    setPieceDefs: [{ ...buildingDefinition('local.hall_bay', 'Hall bay', b), category: 'My structures' }],
    setPieces: at.map((q, i) => ({ id: `copy${'ABCD'[i]!}`, piece: 'local.hall_bay', x: 0, y: 0, z: 0, rotation: 0, mirror: false, ...q })),
  };
};
const B = (x: number, y: number, side: MapEdge['side']): MapEdge => ({ bay: [8 + x, y], side });
const only = (d: MapDocument, edit: (m: MapDocument) => Made, id = 'copyB') => run(d, onlyThisCopy(d, id, edit, lib));
const said = (d: MapDocument, id = 'copyB') => copyDifferences(d, id, lib).map((x) => `${x.what}${x.now ? `: ${x.now}` : ''}${x.others ? ` (the others: ${x.others})` : ''}`);
const shows = (d: MapDocument, id: string) => {
  const ex = expandSetPieces(d, lib);
  return ex.map.entities.filter((e) => ex.partOf.get(e.id) === id);
};

/** The card's example: two west windows walled up, the floor in walnut, one part painted and one left out. */
const changed = (d = doc()): MapDocument => {
  let m = only(d, (q) => wallCommand(q, [B(0, 0, 'W'), B(0, 1, 'W')], 0, 'wall', lib));
  m = run(m, dressCopyCommand(m, 'copyB', { roles: { floor: { material: 'core.pbr_walnut', tint: null } } }, lib));
  m = run(m, dressCopyCommand(m, 'copyB', { paint: [{ at: ['0:wall:h1,0'], style: { material: 'core.pbr_brick_red', tint: null } }] }, lib));
  return run(m, dressCopyCommand(m, 'copyB', { hide: [{ at: ['0:wall:h0,2'], hidden: true }] }, lib));
};

describe('what differs on a linked copy', () => {
  it('is listed in words: walls with their bays together, Materials, parts; and counted in one line', () => {
    const m = changed();
    expect(said(m)).toEqual(['West wall on Ground, 2 bays: Wall (the others: Sash window)', expect.stringMatching(/^Floor: Walnut.* \(the others: .+\)$/), 'Parts: 1 painted, 1 left out']);
    expect(differenceSummary(copyDifferences(m, 'copyB', lib))).toBe('2 walls, 1 material, 2 parts');
    expect([...copiesThatDiffer(m, lib)]).toEqual(['copyB']);
    // Nothing on the others, on a map as it was, or where there is only one copy.
    expect([said(m, 'copyA'), said(doc()), said({ ...m, setPieces: m.setPieces!.filter((p) => p.id === 'copyB') })]).toEqual([[], [], []]);
    // The same after saving and opening again.
    const again = loadMap(serializeMap(m), undefined, { forEditing: true });
    expect(again.ok && said(again.map)).toEqual(said(m));
  });

  it('by the side it is on the map, on the storey it is, a wide window once, an inside wall as one', () => {
    let m = doc([{}, { x: 4, rotation: 1 }]);
    const west = { '0,0:W': 'wall' } as const;
    m = { ...m, setPieces: m.setPieces!.map((p) => (p.id === 'copyB' ? { ...p, overrides: { edges: { 0: west } } } : p)) };
    // (Turned a quarter: its own west side looks another way.)
    expect(said(m)).toEqual([expect.stringMatching(/^(North|South) wall on Ground: Wall \(the others: Sash window\)$/)]);
    const mirrored = { ...m, setPieces: m.setPieces!.map((p) => (p.id === 'copyB' ? { ...p, rotation: 0 as const, mirror: true } : p)) };
    expect(said(mirrored)).toEqual(['East wall on Ground: Wall (the others: Sash window)']);
    const wide = only(doc(undefined, { ...HALL, storeys: [{ ...HALL.storeys[0]!, edges: { '1,0:S': 'arch' } }] }), (d) => openingCommand(d, B(0, 0, 'S'), 0, 'windows', true, lib));
    expect(said(wide)).toEqual(['South wall: Twin windows (two bays) (the others: Wall)']);
    expect(said(only(doc(), (d) => wallCommand(d, [B(0, 0, 'E')], 1, 'none', lib)))).toEqual(['Inside wall on Level 1: No wall (the others: Wall)']);
    expect(said(only(doc(), (d) => wallCommand(d, [B(1, 0, 'E')], 0, 'none', lib)))).toEqual(['East wall on Ground: Left open (the others: Wall)']);
  });

  it('a style of its own, and what has no wall any more', () => {
    const styled = run(doc(), dressCopyCommand(doc(), 'copyB', { style: 'collegiate' }, lib));
    expect(said(styled)).toEqual([expect.stringMatching(/^Style: Collegiate.* \(the others: Map theme's.*\)$/)]);
    const m = doc();
    const lost: MapDocument = { ...m, setPieces: m.setPieces!.map((p) => (p.id === 'copyB' ? { ...p, overrides: { edges: { 0: { '7,7:S': 'wall' }, 5: { '0,0:S': 'arch' } }, paint: { '3:wall:h0,0': { material: 'core.pbr_brick_red', tint: null } } } } : p)) };
    expect(said(lost)).toEqual(['1 painted or left-out part isn’t there any more', '2 changes have no wall any more']);
    // Removed in one step, it is as the others.
    expect(run(lost, resetCopyCommand(lost, 'copyB', copyDifferences(lost, 'copyB', lib), lib)).setPieces).toEqual(m.setPieces);
  });
});

describe('the way back', () => {
  it('Reset takes off that one thing, Reset copy all of it; undo brings it back', () => {
    const m = changed();
    const list = copyDifferences(m, 'copyB', lib);
    list.forEach((d, i) => expect(said(run(m, resetCopyCommand(m, 'copyB', [d], lib)))).toEqual(said(m).filter((_, k) => k !== i)));
    const back = resetCopyCommand(m, 'copyB', 'all', lib);
    expect(run(m, back).setPieces).toEqual(doc().setPieces);
    expect(shows(run(m, back), 'copyB')).toEqual(shows(doc(), 'copyB'));
    const h = new EditHistory(m);
    h.execute('Reset copy', (back as { command: EditCommand }).command);
    h.undo();
    expect(h.doc).toEqual(m);
    expect(resetCopyCommand(doc(), 'copyB', 'all', lib)).toEqual({ error: 'This copy is as the others already' });
  });

  it('a wall two copies share goes back on both sides', () => {
    const pair = doc([{ x: 3 }, { x: 4 }, { x: 8 }]);
    const edge: MapEdge = { bay: [8, 0], side: 'W' };
    const open = run(pair, onlyThisCopy(pair, 'copyB', (d) => wallCommand(d, [edge], 0, 'none', lib), lib, { edges: [edge], level: 0 }));
    expect([said(open, 'copyA'), said(open, 'copyB')]).toEqual([['East wall on Ground: Left open (the others: Wall)'], ['West wall on Ground: Left open (the others: Sash window)']]);
    for (const id of ['copyA', 'copyB']) expect(run(open, resetCopyCommand(open, id, copyDifferences(open, id, lib), lib)).setPieces).toEqual(pair.setPieces);
  });

  it('"Clear overrides too": the copies whose own style or Materials cover a change to the structure’s', () => {
    const own = run(doc(), dressCopyCommand(doc(), 'copyC', { style: 'collegiate', roles: { floor: { material: 'core.pbr_walnut', tint: null } } }, lib));
    const all = run(own, dressBuildingCommand(own, 'copyA', { style: 'medieval' }, lib));
    const kept = ownLooks(all, 'local.hall_bay');
    expect(kept.ids).toEqual(['copyC']);
    expect(applyCommand(all, kept.clear!).setPieces).toEqual(doc().setPieces);
    expect(ownLooks(doc(), 'local.hall_bay')).toEqual({ ids: [], clear: null });
  });
});
