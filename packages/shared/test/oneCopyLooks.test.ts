// What MapMaker's panel makes for one linked copy alone beside its walls (docs/MAPMAKER_BLOCKS.md 1.2; onlyThisCopy.test.ts has
// the rules): paint across this copy and on one part of it, a style (one of your own too), its paint cleared, a post left
// out, its look saved. The other copies stay the same objects.
import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  applyLookCommand,
  builtInSetPieces,
  buildingDefinition,
  changeStyleCommand,
  changeStyleHover,
  clearPaintCommand,
  copyOnEdge,
  copyPaintCommand,
  derivationOf,
  dressBuildingCommand,
  dressCopyCommand,
  eraseOnCopy,
  expandSetPieces,
  hasPaint,
  loadMap,
  needsAll,
  newMapDocument,
  pieceAsItStands,
  piecesFor,
  saveLookCommand,
  serializeMap,
  shapeWords,
  type BuildingData,
  type EditCommand,
  type MapDocument,
  type SetPieceLookDef,
  type SetPiecePlacement,
  type StructureTarget,
} from '../src/index.ts';

const lib = builtInSetPieces();
type Made = { command: EditCommand } | { error: string };
const run = (doc: MapDocument, r: Made | EditCommand): MapDocument => {
  if ('error' in r) throw new Error(r.error);
  return applyCommand(doc, 'kind' in r ? r : r.command);
};
const HALL: BuildingData = { roof: 'flat', storeys: [{ z: 0, bays: ['0,0', '1,0', '0,1', '1,1'], edges: { '0,0:S': 'door', '0,0:W': 'window_sash' } }] };
const doc = (b: BuildingData = HALL, at: Partial<SetPiecePlacement>[] = [{}, { x: 4 }, { x: 8 }]): MapDocument => {
  const d = newMapDocument('One copy');
  return {
    ...d,
    classicStructure: { ...d.classicStructure, tiles: [], theme: 'core.city' },
    terrain: null,
    setPieceDefs: [{ ...buildingDefinition('local.hall_bay', 'Hall bay', b), category: 'My structures' }],
    setPieces: at.map((q, i) => ({ id: `copy${'ABCD'[i]!}`, piece: 'local.hall_bay', x: 0, y: 0, z: 0, rotation: 0, mirror: false, ...q })),
  };
};
const RED = { material: 'core.pbr_brick_red', tint: null };
const WHITE = { material: 'core.pbr_plaster_white', tint: null };
/** The part of a copy with this address, as Structure paint points at it. */
const target = (d: MapDocument, address: string, id = 'copyB'): Extract<StructureTarget, { kind: 'part' }> => {
  const placement = d.setPieces!.find((p) => p.id === id)!;
  const def = pieceAsItStands(d, piecesFor(d, lib), placement)!;
  const index = derivationOf(def)!.addresses.findIndex((at) => at.includes(address));
  return { kind: 'part', placement, def, index, slot: null, drawn: expandSetPieces(d, lib).map.entities.find((e) => e.id === `sp_${id}_${index}`) as never };
};
/** What a copy's blocks are made of, by address. */
const wears = (d: MapDocument, id: string): Record<string, string> => {
  const placement = d.setPieces!.find((p) => p.id === id)!;
  const { addresses } = derivationOf(pieceAsItStands(d, piecesFor(d, lib), placement)!)!;
  return Object.fromEntries(expandSetPieces(d, lib).map.entities.flatMap((e) => (e.kind === 'block' && e.id.startsWith(`sp_${id}_`) ? [[addresses[Number(e.id.slice(e.id.lastIndexOf('_') + 1))]![0]!, `${e.material} ${e.tint ?? ''}`.trim()]] : [])));
};
const others = (d: MapDocument) => d.setPieces!.filter((p) => p.id !== 'copyB');

describe('Structure paint on one copy', () => {
  it('across the piece: every part of that role on this copy, over paint the structure has on one of them', () => {
    const base = run(doc(), dressBuildingCommand(doc(), 'copyA', { paint: [{ at: ['0:wall:h1,0'], style: WHITE }] }, lib));
    const m = run(base, copyPaintCommand(base, target(base, '0:wall:v2,0'), RED, 'piece', lib));
    const walls = (id: string) => [...new Set(Object.entries(wears(m, id)).filter(([a]) => /:wall:/.test(a)).map(([, v]) => v))];
    expect(walls('copyB')).toEqual([RED.material]);
    expect([others(m), m.setPieceDefs === base.setPieceDefs]).toEqual([others(base), true]);
    expect(wears(m, 'copyA')).toEqual(wears(base, 'copyA'));
    // The same click again does nothing; Reset takes it off, but not what all the copies have on that one part.
    expect(copyPaintCommand(m, target(m, '0:wall:v2,0'), RED, 'piece', lib)).toEqual({ error: 'It is dressed that way already' });
    const back = run(m, copyPaintCommand(m, target(m, '0:wall:v2,0'), null, 'piece', lib));
    expect(back.setPieces).toEqual(base.setPieces);
    expect(copyPaintCommand(back, target(back, '0:wall:h1,0'), null, 'part', lib)).toEqual({ error: 'The paint here is on all the copies: reset it for all of them, or Make unique' });
  });

  it('on one part, held by its address; a part with no paint of its own has nothing to reset', () => {
    const m = run(doc(), copyPaintCommand(doc(), target(doc(), '0:wall:h1,0'), RED, 'part', lib));
    expect(m.setPieces![1]!.overrides).toEqual({ paint: { '0:wall:h1,0': RED } });
    expect(run(m, copyPaintCommand(m, target(m, '0:wall:h1,0'), null, 'part', lib)).setPieces).toEqual(doc().setPieces);
    expect(copyPaintCommand(doc(), target(doc(), '0:wall:h1,0'), null, 'part', lib)).toEqual({ error: 'It is dressed that way already' });
  });

  it('a Material the structure has goes back to the style’s on one copy: it holds what its style gives', () => {
    const base = run(doc({ ...HALL, style: 'collegiate' }), dressBuildingCommand(doc({ ...HALL, style: 'collegiate' }), 'copyA', { roles: { stone: RED } }, lib));
    const m = run(base, dressCopyCommand(base, 'copyB', { roles: { stone: null } }, lib));
    const plain = doc({ ...HALL, style: 'collegiate' });
    expect(wears(m, 'copyB')).toEqual(wears(plain, 'copyB'));
    expect(others(m)).toEqual(others(base));
    // Back to what all have: nothing of its own.
    expect(run(m, dressCopyCommand(m, 'copyB', { roles: { stone: RED } }, lib)).setPieces).toEqual(base.setPieces);
  });
});

describe('a style on one copy', () => {
  const MINE: SetPieceLookDef = { id: 'my_red', displayName: 'My red', roles: { stone: RED } };
  it('one of your own goes into the map with it, and leaves with it', () => {
    const m = run(doc(), changeStyleCommand(doc(), 'copyB', 'my_red', { look: MINE, library: lib, only: true }));
    expect([m.lookDefs, m.setPieces!.map((p) => p.pack), m.setPieceDefs![0]!.building!.style]).toEqual([[MINE], [undefined, 'my_red', undefined], undefined]);
    const opened = loadMap(serializeMap(m), undefined, { forEditing: true });
    expect(opened.ok && opened.map.setPieces).toEqual(m.setPieces);
    const back = run(m, changeStyleCommand(m, 'copyB', 'medieval', { library: lib, only: true }));
    expect([back.lookDefs ?? [], back.setPieces![1]!.pack]).toEqual([[], 'medieval']);
    expect(applyLookCommand(m, ['copyB'], 'my_red', { look: MINE, library: lib, only: true })).toEqual({ error: 'It is dressed that way already' });
  });

  it('the hover says that it is for this copy only; a storey’s style isn’t one copy’s', () => {
    expect(changeStyleHover(doc(), 'copyB', 'medieval', 'copy', lib, undefined, true)!.text).toMatch(/^Change style: Hall bay \(only this copy\) → /);
    expect(changeStyleHover(doc(), 'copyB', 'medieval', 'copy', lib)!.text).toMatch(/^Change style: Hall bay \(3 copies\) → /);
    const r = changeStyleCommand(doc(), 'copyB', 'medieval', { scope: 'storey', storey: 0, library: lib, only: true });
    expect('error' in r && needsAll(r.error)).toBe(true);
  });

  it('Clear its paint too, for this copy: its own paint goes, what all copies wear stays', () => {
    const base = run(doc(), dressBuildingCommand(doc(), 'copyA', { roles: { floor: { material: 'core.pbr_walnut', tint: null } } }, lib));
    expect(hasPaint(base, ['copyB'], lib, true)).toBe(false);
    const m = run(base, dressCopyCommand(base, 'copyB', { style: 'medieval', roles: { stone: RED }, paint: [{ at: ['0:wall:h1,0'], style: WHITE }] }, lib));
    expect(hasPaint(m, ['copyB'], lib, true)).toBe(true);
    const clear = run(m, clearPaintCommand(m, ['copyB'], lib, true));
    expect([clear.setPieces![1], clear.setPieceDefs]).toEqual([{ ...base.setPieces![1], pack: 'medieval' }, base.setPieceDefs]);
  });

  it('Save as my style on a copy in a look of its own: that copy wears it, and nothing looks otherwise anywhere', () => {
    const base = run(doc(), dressBuildingCommand(doc(), 'copyA', { roles: { floor: { material: 'core.pbr_walnut', tint: null } } }, lib));
    const m = run(base, dressCopyCommand(base, 'copyB', { style: 'medieval', roles: { stone: RED, floor: WHITE } }, lib));
    const saved = saveLookCommand(m, 'copyB', 'Red hall', 'my_red_hall', lib);
    if ('error' in saved) throw new Error(saved.error);
    const after = run(m, saved.command);
    expect(after.setPieces!.map((p) => p.pack)).toEqual([undefined, 'my_red_hall', undefined]);
    expect(after.setPieceDefs).toBe(m.setPieceDefs);
    for (const id of ['copyA', 'copyC']) expect(wears(after, id)).toEqual(wears(m, id));
    // (A look of your own holds roles, not what else Medieval gives a building: the dialog says that. Stone and floor show the same.)
    const [was, now] = [wears(m, 'copyB'), wears(after, 'copyB')];
    for (const [a, v] of Object.entries(was)) if (/:(wall|floor):/.test(a)) expect([a, now[a]]).toEqual([a, v]);
  });
});

describe('a part left out of one copy', () => {
  it('a post, by its address; a floor or a stair is the shape', () => {
    const at = { kind: 'post', corner: [8, 0] } as const;
    const base = doc({ ...HALL, posts: 'square' });
    const m = run(base, eraseOnCopy(base, 'copyB', at, 0, lib));
    expect(others(m)).toEqual(others(base));
    const [was, now] = [wears(base, 'copyB'), wears(m, 'copyB')];
    const gone = Object.keys(was).filter((a) => !(a in now));
    expect(gone.length).toBeGreaterThan(0);
    expect(gone.every((a) => a.startsWith('0:post:'))).toBe(true);
    expect(eraseOnCopy(m, 'copyB', at, 0, lib)).toEqual({ error: 'This copy has no post here' });
    expect(eraseOnCopy(doc(), 'copyB', { kind: 'floor', bay: [8, 0] }, 0, lib)).toEqual({ error: shapeWords(3) });
    // The only copy: the plain Erase.
    const alone = { ...doc(), setPieces: doc().setPieces!.slice(1, 2) };
    expect(run(alone, eraseOnCopy(alone, 'copyB', { kind: 'floor', bay: [8, 0] }, 0, lib)).setPieceDefs![0]!.building!.storeys[0]!.noFloor).toEqual(['0,0']);
  });
});

it('the copy a change to a wall is for: the one whose bay it is, or the building of another kind that draws it', () => {
  const pair = doc(HALL, [{ x: 3 }, { x: 4 }, { x: 8 }]);
  // (The wall between them: B's window is in it, whichever side one stands.)
  expect([copyOnEdge(pair, { bay: [8, 0], side: 'W' }, 0, lib), copyOnEdge(pair, { bay: [7, 0], side: 'E' }, 0, lib)]).toEqual(['copyB', 'copyA']);
  const other: MapDocument = { ...pair, setPieceDefs: [...pair.setPieceDefs!, { ...buildingDefinition('local.shed', 'Shed', { roof: 'flat', storeys: [{ z: 0, bays: ['0,0', '1,0', '0,1', '1,1'] }] }), category: 'My structures' }], setPieces: pair.setPieces!.map((p) => (p.id === 'copyA' ? { ...p, piece: 'local.shed' } : p)) };
  expect(copyOnEdge(other, { bay: [7, 0], side: 'E' }, 0, lib)).toBe('copyB');
  expect(copyOnEdge(other, { bay: [40, 40], side: 'E' }, 0, lib)).toBeNull();
});
