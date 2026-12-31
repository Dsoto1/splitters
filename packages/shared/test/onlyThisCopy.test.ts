// "Only this copy" (map format v80; docs/MAPMAKER_BLOCKS.md 1.2 and 1.3): one linked copy of a structure has a wall, an
// opening, paint or a left-out part of its own, and the others stay as they are. The measure all through is Make unique: a
// copy changed alone shows exactly what the same edit makes of a structure of its own.
import { describe, expect, it } from 'vitest';
import { definitionWith } from '../src/editor/building.ts';
import {
  EditHistory,
  MapActions,
  applyCommand,
  buildingDefinition,
  builtInSetPieces,
  clearPaintCommand,
  deleteSetPieceCommand,
  designedStructure,
  designerMap,
  doorSills,
  dressBuildingCommand,
  dressCopyCommand,
  eraseCommand,
  expandSetPieces,
  explodeSetPieceCommand,
  loadMap,
  makeUniqueCommand,
  mapBuildingChecks,
  movedInFrame,
  newMapDocument,
  newTerrain,
  onlyThisCopy,
  openingCommand,
  ownEdgesLost,
  pieceAsItStands,
  piecesFor,
  plinthCommand,
  repeatOpeningCommand,
  roomCommand,
  saveStructureCommand,
  serializeMap,
  setRoofCommand,
  stairCommand,
  validateMap,
  wallAt,
  wallCommand,
  type BuildingData,
  type EditCommand,
  type MapDocument,
  type MapEdge,
  type SetPieceDefinition,
  type SetPiecePlacement,
  type SurfaceStyle,
} from '../src/index.ts';

const lib = builtInSetPieces();
const BRICK: SurfaceStyle = { material: 'core.pbr_brick_red', tint: '#123456' };
const OAK: SurfaceStyle = { material: 'core.pbr_floorboards', tint: null };
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
type Made = { command: EditCommand } | { error: string };
const run = (doc: MapDocument, r: Made): MapDocument => applyCommand(doc, ok(r).command);

/** A hall of 2 by 2 bays and two storeys: a named door, windows, an inner wall upstairs, no side like another; a lamp in it. */
const HALL: BuildingData = {
  roof: 'flat',
  storeys: [
    { z: 0, bays: ['0,0', '1,0', '0,1', '1,1'], edges: { '0,0:S': { style: 'door', door: { ref: 1 } }, '1,0:S': 'window', '1,1:N': 'window', '0,1:W': 'arch' } },
    { z: 1, bays: ['0,0', '1,0', '0,1', '1,1'], edges: { '0,0:E': 'wall', '1,1:E': 'window' } },
  ],
  things: [{ kind: 'light', position: [-2, 3.2, -2], yaw: 0, color: '#ffd98a', range: 8, intensity: 1 } as never],
};
const hall = (b: BuildingData = HALL): SetPieceDefinition => ({ ...buildingDefinition('local.hall', 'Hall', b), category: 'My structures' });
/** Linked copies of it, named copyA, copyB… (8 m a cell: the hall is one cell wide). */
const linked = (at: Partial<SetPiecePlacement>[], b: BuildingData = HALL): MapDocument => {
  const d = newMapDocument('Only this copy');
  return {
    ...d,
    classicStructure: { ...d.classicStructure, tiles: [], theme: 'core.city' },
    terrain: null,
    setPieceDefs: [hall(b)],
    setPieces: at.map((q, i) => ({ id: `copy${'ABCDEFGH'[i]!}`, piece: 'local.hall', x: 0, y: 0, z: 0, rotation: 0, mirror: false, ...q })),
  };
};
const apart = (b?: BuildingData): MapDocument => linked([{}, { x: 4 }, { x: 8, rotation: 1 }], b);
const placed = (doc: MapDocument, id: string): SetPiecePlacement => doc.setPieces!.find((p) => p.id === id)!;
/** All a copy shows: every part's place, size and look, in the order of their places; no names in it. */
const shows = (doc: MapDocument, id: string): string[] => {
  const ex = expandSetPieces(doc, lib);
  return ex.map.entities
    .filter((e) => ex.partOf.get(e.id) === id)
    .map(({ id: _id, ...e }) => {
      void _id;
      return JSON.stringify(e);
    })
    .sort();
};
const others = (doc: MapDocument, but: string): Record<string, string[]> => Object.fromEntries(doc.setPieces!.filter((p) => p.id !== but).map((p) => [p.id, shows(doc, p.id)]));
const reopened = (doc: MapDocument): MapDocument => {
  const r = loadMap(serializeMap(doc), undefined, { forEditing: true });
  if (!r.ok) throw new Error(r.issues.map((i) => i.message).join('; '));
  return r.map;
};
/** A side of copyB's (its bays on the map: 8 to 9 east, where copyA's are 0 to 1). */
const B = (x: number, y: number, side: MapEdge['side']): MapEdge => ({ bay: [8 + x, y], side });

/** Every edit of walls and openings, on copyB's bays. */
const EDITS: Record<string, (d: MapDocument) => Made> = {
  'a window made a wall': (d) => wallCommand(d, [B(1, 0, 'S')], 0, 'wall', lib),
  'a window made an arch': (d) => openingCommand(d, B(1, 0, 'S'), 0, 'arch', false, lib),
  'a wall made a window': (d) => openingCommand(d, B(0, 0, 'W'), 0, 'window', false, lib),
  'a wall left open': (d) => eraseCommand(d, { kind: 'edge', edge: B(1, 1, 'E') }, 0, lib),
  'a window erased': (d) => eraseCommand(d, { kind: 'edge', edge: B(1, 1, 'E') }, 1, lib),
  'the door walled up': (d) => wallCommand(d, [B(0, 0, 'S')], 0, 'wall', lib),
  'an inner wall more': (d) => wallCommand(d, [B(0, 0, 'E'), B(0, 1, 'E')], 0, 'wall', lib),
  'an inner wall less': (d) => wallCommand(d, [B(0, 0, 'E')], 1, 'none', lib),
  'an opening inside, with its wall': (d) => openingCommand(d, B(0, 0, 'N'), 0, 'arch', false, lib),
  'windows on a bay corner': (d) => openingCommand(d, B(0, 1, 'N'), 0, 'windows', true, lib),
  'a window again along its wall': (d) => repeatOpeningCommand(d, B(1, 1, 'E'), 1, 'every', lib),
};

describe('one copy’s walls and openings', () => {
  it.each(Object.entries(EDITS))('%s: on that copy as on a structure of its own, on no other', (_name, edit) => {
    const doc = apart();
    const after = run(doc, onlyThisCopy(doc, 'copyB', edit, lib));
    // The structure is the same object, and so are the other copies.
    expect(after.setPieceDefs).toBe(doc.setPieceDefs);
    expect([placed(after, 'copyA') === placed(doc, 'copyA'), placed(after, 'copyC') === placed(doc, 'copyC')]).toEqual([true, true]);
    expect(others(after, 'copyB')).toEqual(others(doc, 'copyB'));
    // What it shows is what the same edit makes of it once it is a structure of its own.
    const unique = run(doc, makeUniqueCommand(doc, 'copyB', lib));
    expect(shows(after, 'copyB')).toEqual(shows(run(unique, edit(unique)), 'copyB'));
    expect(shows(after, 'copyB')).not.toEqual(shows(doc, 'copyB'));
    // Saved and opened again; played.
    expect(reopened(after).setPieces).toEqual(after.setPieces);
    expect(shows(reopened(after), 'copyB')).toEqual(shows(after, 'copyB'));
    expect(validateMap(after).filter((i) => i.code.startsWith('setpiece'))).toEqual([]);
    // Made unique then, it still shows it, and holds nothing of its own.
    const cut = run(after, makeUniqueCommand(after, 'copyB', lib));
    expect(placed(cut, 'copyB').overrides).toBeUndefined();
    expect(shows(cut, 'copyB')).toEqual(shows(after, 'copyB'));
    expect(others(cut, 'copyB')).toEqual(others(doc, 'copyB'));
  });

  it('Erase inside the building, on that copy alone: an opening goes back to its wall, by either half of a wide one, again takes the wall', () => {
    // (Upstairs a window in the inner wall; downstairs windows on the bay corner of an inner wall two bays long.)
    const own = linked([{}, { x: 4 }, { x: 8, rotation: 1 }], { ...HALL, storeys: [
      { ...HALL.storeys[0]!, edges: { ...HALL.storeys[0]!.edges, '0,0:E': { style: 'windows', anchor: 'corner' }, '0,1:E': 'wall' } },
      { ...HALL.storeys[1]!, edges: { ...HALL.storeys[1]!.edges, '0,0:E': 'window' } },
    ] });
    const styles = (d: MapDocument, level: number) => [0, 1].map((y) => wallAt(d, B(0, y, 'E'), level, lib)?.style);
    const erase = (d: MapDocument, edge: MapEdge, level: number) => run(d, onlyThisCopy(d, 'copyB', (m) => eraseCommand(m, { kind: 'edge', edge }, level, lib), lib, { edges: [edge], level }));
    for (const [level, y, before, once, twice] of [
      [1, 0, ['window', 'none'], ['wall', 'none'], ['none', 'none']],
      [0, 0, ['windows', 'windows'], ['wall', 'wall'], ['none', 'wall']],
      [0, 1, ['windows', 'windows'], ['wall', 'wall'], ['wall', 'none']],
    ] as const) {
      const at = B(0, y, 'E');
      const one = erase(own, at, level);
      const two = erase(one, at, level);
      expect([own, one, two].map((d) => styles(d, level)), `storey ${level}, bay ${y}`).toEqual([before, once, twice]);
      for (const d of [one, two]) expect([d.setPieceDefs, others(d, 'copyB')]).toEqual([own.setPieceDefs, others(own, 'copyB')]);
    }
    // For all copies, clicked on one that has a wide opening of its own there: it goes from that one, by its far half too.
    const bare = linked([{}, { x: 4 }, { x: 8 }]);
    const has = run(bare, onlyThisCopy(bare, 'copyB', (d) => openingCommand(d, B(0, 0, 'E'), 0, 'windows', true, lib), lib));
    expect(styles(has, 0)).toEqual(['windows', 'windows']);
    const gone = run(has, eraseCommand(has, { kind: 'edge', edge: B(0, 1, 'E') }, 0, lib));
    expect(styles(gone, 0)).toEqual(['wall', 'wall']);
    expect(placed(gone, 'copyB').overrides).toBeUndefined();
  });

  it('undone and done again, the map is as it was, and as it became', () => {
    const doc = apart();
    const h = new EditHistory(doc);
    h.execute('One', ok(onlyThisCopy(doc, 'copyB', EDITS['a window made a wall']!, lib)).command);
    const after = h.doc;
    h.undo();
    expect(h.doc).toEqual(doc);
    h.redo();
    expect(h.doc).toEqual(after);
  });

  it('back to what the others have is no change of its own any more; and what it has already is refused', () => {
    const doc = apart();
    const shut = run(doc, onlyThisCopy(doc, 'copyB', EDITS['a window made a wall']!, lib));
    expect(placed(shut, 'copyB').overrides).toEqual({ edges: { 0: { '1,0:S': 'wall' } } });
    expect(onlyThisCopy(shut, 'copyB', EDITS['a window made a wall']!, lib)).toEqual({ error: 'This copy has it that way already', note: true });
    const back = run(shut, onlyThisCopy(shut, 'copyB', (d) => openingCommand(d, B(1, 0, 'S'), 0, 'window', false, lib), lib));
    expect(back.setPieces).toEqual(doc.setPieces);
    // The door too: walled up on one copy, then a door there again. It is the structure's door, name and all.
    const walled = run(doc, onlyThisCopy(doc, 'copyB', EDITS['the door walled up']!, lib));
    expect(walled && expandSetPieces(walled, lib).map.entities.filter((e) => e.kind === 'door').map((e) => e.id)).toEqual(['sp_copyA_d1', 'sp_copyC_d1']);
    const door = run(walled, onlyThisCopy(walled, 'copyB', (d) => openingCommand(d, B(0, 0, 'S'), 0, 'door', false, lib), lib));
    expect(door.setPieces).toEqual(doc.setPieces);
    // Also where the structure's doorway says nothing of its door (maps before 30 December 2026).
    const old: MapDocument = { ...doc, setPieceDefs: doc.setPieceDefs!.map((d) => (d.building ? definitionWith(d, { ...d.building, storeys: d.building.storeys.map((st) => ({ ...st, edges: { ...st.edges, '0,0:S': 'door' as const } })) }) : d)) };
    const gone = run(old, onlyThisCopy(old, 'copyB', EDITS['the door walled up']!, lib));
    expect(run(gone, onlyThisCopy(gone, 'copyB', (d) => openingCommand(d, B(0, 0, 'S'), 0, 'door', false, lib), lib)).setPieces).toEqual(old.setPieces);
  });

  it('on a copy that is turned, the wall that was meant', () => {
    const doc = apart();
    // copyC stands a quarter turned: its south door looks another way on the map.
    const at = expandSetPieces(doc, lib).map.entities.find((e) => e.id === 'sp_copyC_d1')!;
    const wall = (['N', 'E', 'S', 'W'] as const).flatMap((side) => [16, 17].flatMap((x) => [0, 1].map((y): MapEdge => ({ bay: [x, y], side })))).find((e) => wallAt(doc, e, 0, lib)?.style === 'door')!;
    const after = run(doc, onlyThisCopy(doc, 'copyC', (d) => wallCommand(d, [wall], 0, 'wall', lib), lib));
    expect(placed(after, 'copyC').overrides).toEqual({ edges: { 0: { '0,0:S': 'wall' } } });
    expect(expandSetPieces(after, lib).map.entities.some((e) => e.kind === 'door' && e.position.join() === at.position.join())).toBe(false);
    expect(others(after, 'copyC')).toEqual(others(doc, 'copyC'));
  });

  it('refused: a door of its own, and whatever changes the shape; the map stays as it is', () => {
    const doc = apart();
    const shape = { error: 'This changes its shape: change all 3 copies, or Make unique' };
    const door = { error: expect.stringMatching(/^One copy can’t have a door of its own: Make unique first/) };
    const only = (edit: (d: MapDocument) => Made) => onlyThisCopy(doc, 'copyB', edit, lib);
    expect(only((d) => openingCommand(d, B(0, 0, 'W'), 0, 'door', false, lib))).toEqual(door);
    expect(only((d) => openingCommand(d, B(1, 0, 'S'), 0, 'door_arched', false, lib))).toEqual(door);
    expect(only((d) => repeatOpeningCommand(d, B(0, 0, 'S'), 0, 'opposite', lib))).toEqual({ error: expect.any(String) });
    expect(only((d) => roomCommand(d, { x0: 8, y0: 2, x1: 9, y1: 3 }, 0, 'room', lib))).toEqual(shape);
    expect(only((d) => stairCommand(d, 9, 0, 0, 'straight', 'N', lib))).toEqual(shape);
    expect(only((d) => setRoofCommand(d, 'copyB', 'gable', lib))).toEqual(shape);
    expect(only((d) => eraseCommand(d, { kind: 'floor', bay: [8, 0] }, 0, lib))).toEqual(shape);
    // What the Build tool itself refuses keeps its words.
    expect(only((d) => openingCommand(d, B(0, 0, 'W'), 0, 'windows', false, lib))).toEqual({ error: 'Too wide for one bay: put it at a bay corner (it then spans two bays)' });
    // A mirrored copy: no Build tool works on one.
    const mirrored = linked([{}, { x: 4, mirror: true }]);
    expect(onlyThisCopy(mirrored, 'copyB', EDITS['a window made a wall']!, lib)).toEqual({ error: expect.stringMatching(/is mirrored/) });
  });

  it('the only copy of a structure: the plain edit, on the structure', () => {
    const doc = linked([{ x: 4 }]);
    const edit = (d: MapDocument) => wallCommand(d, [B(1, 0, 'S')], 0, 'wall', lib);
    expect(run(doc, onlyThisCopy(doc, 'copyA', edit, lib))).toEqual(run(doc, edit(doc)));
  });

  it('a map by hand: a door among a copy’s own walls doesn’t load; walls on a kit piece are named, and do nothing', () => {
    const raw = JSON.parse(serializeMap(apart())) as { setPieces: { overrides?: unknown }[] };
    raw.setPieces[1]!.overrides = { edges: { 0: { '0,0:W': 'door' } } };
    expect(loadMap(JSON.stringify(raw)).ok).toBe(false);
    const kit: SetPiecePlacement = { id: 'kit', piece: 'setpiece.cage_block', x: 20, y: 0, z: 0, rotation: 0, mirror: false };
    const [doc, odd] = [undefined, { edges: { 0: { '0,0:S': 'wall' as const } } }].map((overrides): MapDocument => ({ ...apart(), setPieces: [{ ...kit, ...(overrides ? { overrides } : {}) }] }));
    expect(shows(odd!, 'kit')).toEqual(shows(doc!, 'kit'));
    expect(validateMap(odd!).filter((i) => i.code === 'setpiece.edges').map((i) => i.severity)).toEqual(['warning']);
  });
});

describe('a wall two copies share is one wall', () => {
  /** copyA and copyB side by side: A's east side (an outer wall) is B's west one; A draws it. copyC stands alone. */
  const pair = (b: BuildingData = HALL) => linked([{ x: 3 }, { x: 4 }, { x: 8 }], b);
  /** The walls on the line between them: whose each is, and the opening in it. */
  const between = (doc: MapDocument): string[] =>
    expandSetPieces(doc, lib)
      .map.entities.flatMap((e) => (e.kind === 'block' && Math.abs(e.position[0] - 28) < 0.6 && e.size[2] > 1 && e.position[1] < 3 && e.size[1] > 1 ? [[e.id.split('_')[1], ...(e.doorways ?? []).map((w) => w.style)].join(' ')] : []))
      .sort();
  const none: BuildingData = { ...HALL, storeys: [{ ...HALL.storeys[0]!, edges: { '0,0:S': 'door' } }] };

  it.each(['copyA', 'copyB'] as const)('a window, a plain wall, no wall there, set on %s: one wall stands or none, whoever draws it, and copyC has none of it', (id) => {
    const doc = pair(none);
    const edge: MapEdge = id === 'copyA' ? { bay: [7, 0], side: 'E' } : { bay: [8, 0], side: 'W' };
    expect(between(doc)).toHaveLength(2);
    const only = (d: MapDocument, edit: (m: MapDocument) => Made) => run(d, onlyThisCopy(d, id, edit, lib));
    const window = only(doc, (d) => openingCommand(d, edge, 0, 'window', false, lib));
    expect(between(window).filter((w) => w.endsWith('window'))).toHaveLength(1);
    expect(between(window)).toHaveLength(2);
    expect(wallAt(window, edge, 0, lib)).toMatchObject({ placement: id, style: 'window' });
    // From the other side of the wall the card reads the same wall.
    expect(wallAt(window, id === 'copyA' ? { bay: [8, 0], side: 'W' } : { bay: [7, 0], side: 'E' }, 0, lib)).toMatchObject({ placement: id, style: 'window' });
    const open = only(window, (d) => wallCommand(d, [edge], 0, 'none', lib));
    expect(between(open)).toHaveLength(1);
    const wall = only(open, (d) => wallCommand(d, [edge], 0, 'wall', lib));
    expect(between(wall)).toHaveLength(2);
    expect(between(wall).some((w) => w.endsWith('window'))).toBe(false);
    for (const d of [window, open, wall]) expect(shows(d, 'copyC')).toEqual(shows(doc, 'copyC'));
  });

  it('where both have an opening there, the change shows: the neighbour’s doesn’t come up from under it', () => {
    // The structure has a window in its east side and an arch in its west: between them A's window is drawn.
    const doc = pair({ ...HALL, storeys: [{ ...HALL.storeys[0]!, edges: { '0,0:S': 'door', '1,0:E': 'window', '0,0:W': 'arch' } }] });
    expect(between(doc)).toEqual(['copyA', 'copyA window']);
    const walled = run(doc, onlyThisCopy(doc, 'copyA', (d) => wallCommand(d, [{ bay: [7, 0], side: 'E' }], 0, 'wall', lib), lib));
    expect(between(walled)).toEqual(['copyA', 'copyA']);
    expect(walled.setPieces!.map((p) => p.overrides)).toEqual([{ edges: { 0: { '1,0:E': 'wall' } } }, { edges: { 0: { '0,0:W': 'wall' } } }, undefined]);
    // From B the same wall: its own arch, seen now.
    const arch = run(doc, onlyThisCopy(doc, 'copyB', (d) => openingCommand(d, { bay: [8, 0], side: 'W' }, 0, 'arch_round', false, lib), lib));
    expect(between(arch)).toEqual(['copyA', 'copyB arch_round']);
  });

  it('the window one sees is the neighbour’s: from this side too it is erased, walled up, made an arch, or left as it is', () => {
    // B has the window in its west side, A only wall: what is drawn between them is B's. The same with one on a bay corner.
    for (const wide of [false, true]) {
      const doc = pair({ ...HALL, storeys: [{ ...HALL.storeys[0]!, edges: { '0,0:S': 'door', '0,0:W': wide ? { style: 'windows', anchor: 'corner' } : 'window' } }] });
      const seen = wide ? 'windows' : 'window';
      expect(between(doc).join()).toContain(`copyB ${seen}`);
      for (const y of wide ? [0, 1] : [0]) {
        const at = { edges: [{ bay: [7, y], side: 'E' }] as MapEdge[], level: 0 };
        const only = (edit: (d: MapDocument) => Made) => onlyThisCopy(doc, 'copyA', edit, lib, at);
        const left = (d: MapDocument) => [between(d).filter((w) => w.includes(' ')).map((w) => w.split(' ')[1]), wallAt(d, at.edges[0]!, 0, lib)?.style];
        const erased = run(doc, only((d) => eraseCommand(d, { kind: 'edge', edge: wallAt(d, at.edges[0]!, 0, lib)!.edge }, 0, lib)));
        expect(left(erased), `${seen} ${y}`).toEqual([[], 'wall']);
        expect(between(erased)).toHaveLength(2);
        if (!wide) expect(left(run(doc, only((d) => wallCommand(d, at.edges, 0, 'wall', lib))))).toEqual([[], 'wall']);
        const arch = run(doc, only((d) => openingCommand(d, wallAt(d, at.edges[0]!, 0, lib)!.edge, 0, 'arch', false, lib)));
        expect(left(arch)[0]).toEqual(['arch']);
        for (const d of [erased, arch]) expect(shows(d, 'copyC')).toEqual(shows(doc, 'copyC'));
        expect(only((d) => openingCommand(d, wallAt(d, at.edges[0]!, 0, lib)!.edge, 0, wide ? 'windows' : 'window', wide, lib))).toEqual({ error: 'This copy has it that way already', note: true });
      }
    }
  });

  it('a building by itself beside the copy goes along on its own walls', () => {
    const doc = linked([{ x: 4 }, { x: 8 }], none);
    const beside = run(doc, roomCommand(doc, { x0: 6, y0: 0, x1: 7, y1: 1 }, 0, 'room', lib));
    const room = beside.setPieces!.find((p) => p.piece !== 'local.hall')!;
    const open = run(beside, onlyThisCopy(beside, 'copyA', (d) => wallCommand(d, [{ bay: [8, 0], side: 'W' }], 0, 'none', lib), lib));
    expect(between(open)).toHaveLength(1);
    expect(placed(open, room.id).overrides).toBeUndefined();
    expect(open.setPieceDefs!.find((d) => d.id === room.piece)!.building!.storeys[0]!.edges).toEqual({ '1,0:E': 'open' });
  });
});

describe('a change to all copies, where one has its own', () => {
  const own = (doc: MapDocument, id = 'copyB', edit = EDITS['a window made a wall']!) => run(doc, onlyThisCopy(doc, id, edit, lib));

  it('elsewhere: the copy keeps what is its own and takes the change', () => {
    const doc = own(apart());
    const all = run(doc, openingCommand(doc, B(0, 0, 'W'), 0, 'window', false, lib));
    expect(all.setPieces).toEqual(doc.setPieces);
    // As the two edits, in either order, on a structure of its own.
    const unique = run(apart(), makeUniqueCommand(apart(), 'copyB', lib));
    const both = [EDITS['a wall made a window']!, EDITS['a window made a wall']!].reduce((d, edit) => run(d, edit(d)), unique);
    expect(shows(all, 'copyB')).toEqual(shows(both, 'copyB'));
  });

  it('right there, made on that copy: its own goes, and it shows what the others show', () => {
    const doc = own(apart());
    for (const style of ['arch', 'window'] as const) {
      const all = run(doc, openingCommand(doc, B(1, 0, 'S'), 0, style, false, lib));
      expect(all.setPieces!.map((p) => p.overrides)).toEqual([undefined, undefined, undefined]);
      expect(shows(all, 'copyB').length).toBe(shows(all, 'copyA').length);
      expect(wallAt(all, B(1, 0, 'S'), 0, lib)!.style).toBe(style);
    }
    // Erased: the wall one sees is taken out, on all of them.
    const open = run(doc, eraseCommand(doc, { kind: 'edge', edge: B(1, 0, 'S') }, 0, lib));
    expect([open.setPieceDefs![0]!.building!.storeys[0]!.edges!['1,0:S'], open.setPieces!.some((p) => p.overrides)]).toEqual(['open', false]);
  });

  it('right there, made on another copy: it keeps its own, until the structure has the same', () => {
    const doc = own(apart());
    const A: MapEdge = { bay: [1, 0], side: 'S' };
    const arch = run(doc, openingCommand(doc, A, 0, 'arch', false, lib));
    expect(placed(arch, 'copyB')).toBe(placed(doc, 'copyB'));
    expect(shows(arch, 'copyB')).toEqual(shows(doc, 'copyB'));
    const wall = run(doc, wallCommand(doc, [A], 0, 'wall', lib));
    expect(placed(wall, 'copyB').overrides).toBeUndefined();
    expect(shows(wall, 'copyB')).toEqual(shows(doc, 'copyB'));
  });

  it('two copies with the same change of their own: made on one of them, both take it; a third with another keeps it', () => {
    let doc = own(own(linked([{}, { x: 4 }, { x: 8 }, { x: 12 }])), 'copyC', (d) => wallCommand(d, [{ bay: [17, 0], side: 'S' }], 0, 'wall', lib));
    doc = own(doc, 'copyD', (d) => openingCommand(d, { bay: [25, 0], side: 'S' }, 0, 'slit', false, lib));
    const all = run(doc, openingCommand(doc, B(1, 0, 'S'), 0, 'arch', false, lib));
    expect(all.setPieces!.map((p) => p.overrides)).toEqual([undefined, undefined, undefined, { edges: { 0: { '1,0:S': 'slit' } } }]);
  });

  it('paint and left-out parts by the same rule, and "Repeat" leaves alone what is one copy’s', () => {
    const doc = apart();
    const at = ['0:wall:h1,0'];
    const mine = run(doc, dressCopyCommand(doc, 'copyB', { paint: [{ at, style: BRICK }] }, lib));
    expect(placed(mine, 'copyB').overrides).toEqual({ paint: { [at[0]!]: BRICK } });
    expect(others(mine, 'copyB')).toEqual(others(doc, 'copyB'));
    const fromA = run(mine, dressBuildingCommand(mine, 'copyA', { paint: [{ at, style: OAK }] }, lib));
    expect(shows(fromA, 'copyB')).toEqual(shows(mine, 'copyB'));
    const fromB = run(mine, dressBuildingCommand(mine, 'copyB', { paint: [{ at, style: OAK }] }, lib));
    expect(placed(fromB, 'copyB').overrides).toBeUndefined();
    expect(fromB.setPieceDefs![0]!.building!.paint).toEqual({ [at[0]!]: OAK });
    const window = own(doc, 'copyB', EDITS['a wall made a window']!);
    expect(repeatOpeningCommand(window, B(0, 0, 'W'), 0, 'opposite', lib)).toEqual({ error: 'only this copy has this opening: put it in all copies first, or repeat it on this copy alone' });
  });

  it('"Clear its paint too" takes the structure’s paint and that copy’s own; what another copy is painted alone stays', () => {
    const doc = apart();
    const paint = (at: string, style: SurfaceStyle) => ({ paint: [{ at: [at], style }] });
    let d = run(doc, dressBuildingCommand(doc, 'copyA', paint('0:wall:h1,0', OAK), lib));
    d = run(d, dressCopyCommand(d, 'copyB', paint('1:wall:h1,0', BRICK), lib));
    d = run(d, dressCopyCommand(d, 'copyC', paint('1:wall:v0,0', OAK), lib));
    const clear = (id: string) => applyCommand(d, ok(clearPaintCommand(d, [id], lib)));
    expect(clear('copyA').setPieces!.map((p) => p.overrides)).toEqual([undefined, { paint: { '1:wall:h1,0': BRICK } }, { paint: { '1:wall:v0,0': OAK } }]);
    expect(clear('copyB').setPieces!.map((p) => p.overrides)).toEqual([undefined, undefined, { paint: { '1:wall:v0,0': OAK } }]);
    for (const id of ['copyA', 'copyB']) expect(clear(id).setPieceDefs![0]!.building!.paint).toBeUndefined();
  });

  it('the shape changed: what has no wall any more stays, does nothing, and comes back with the wall', () => {
    const doc = own(apart(), 'copyB', (d) => openingCommand(d, B(1, 1, 'E'), 0, 'arch', false, lib));
    const plain = apart();
    const grown = (d: MapDocument): MapDocument => {
      const def = d.setPieceDefs![0]!;
      const start = designerMap(def as never, { map: d });
      const [ax, ay] = [start.doc.setPieces![0]!.x * 2 + (start.doc.setPieces![0]!.bay?.[0] ?? 0), start.doc.setPieces![0]!.y * 2 + (start.doc.setPieces![0]!.bay?.[1] ?? 0)];
      // A room to the east on the ground floor: the east wall of the bay the arch was in is inside now.
      const there = run(start.doc, roomCommand(start.doc, { x0: ax + 2, y0: ay, x1: ax + 3, y1: ay + 1 }, 0, 'room', lib));
      const made = designedStructure(there)!;
      return applyCommand(d, saveStructureCommand(d, made, { id: def.id, displayName: def.displayName, prev: def as never, moved: movedInFrame(start, made) }).command);
    };
    const after = grown(doc);
    expect(ownEdgesLost(after.setPieceDefs![0]!.building!, placed(after, 'copyB'))).toEqual([{ z: 0, key: '1,1:E' }]);
    expect(shows(after, 'copyB')).toEqual(shows(grown(plain), 'copyB'));
    // The room taken out again: the arch is there again.
    const bays = [[10, 0], [11, 0], [10, 1], [11, 1]] as const;
    const back = bays.reduce((d, bay) => run(d, eraseCommand(d, { kind: 'bay', bay }, 0, lib)), after);
    expect(ownEdgesLost(back.setPieceDefs![0]!.building!, placed(back, 'copyB'))).toEqual([]);
    expect(wallAt(back, B(1, 1, 'E'), 0, lib)!.style).toBe('arch');
  });

  it('a Save that moves the origin (a room to the west and south) moves the copy’s own with it: the same walls on the map', () => {
    const doc = [EDITS['a window made a wall']!, EDITS['windows on a bay corner']!, EDITS['an inner wall less']!].reduce((d, edit) => own(d, 'copyB', edit), apart());
    const painted = run(doc, dressCopyCommand(doc, 'copyB', { paint: [{ at: ['1:wall:v0,0'], style: BRICK }], hide: [{ at: ['0:wall:v0,0'], hidden: true }] }, lib));
    const def = painted.setPieceDefs![0]!;
    const start = designerMap(def as never, { map: painted });
    const p0 = start.doc.setPieces![0]!;
    const [ax, ay] = [p0.x * 2 + (p0.bay?.[0] ?? 0), p0.y * 2 + (p0.bay?.[1] ?? 0)];
    const made = designedStructure(run(start.doc, roomCommand(start.doc, { x0: ax - 1, y0: ay - 1, x1: ax - 1, y1: ay + 1 }, 0, 'floor', lib)))!;
    const moved = movedInFrame(start, made);
    expect(moved).toEqual([-1, -1]);
    const after = applyCommand(painted, saveStructureCommand(painted, made, { id: def.id, displayName: def.displayName, prev: def as never, moved }).command);
    for (const [edge, level] of [[B(1, 0, 'S'), 0], [B(0, 1, 'N'), 0], [B(0, 0, 'E'), 1]] as const) expect(wallAt(after, edge, level, lib), JSON.stringify(edge)).toMatchObject({ style: wallAt(painted, edge, level, lib)!.style, corner: wallAt(painted, edge, level, lib)!.corner });
    const brick = (d: MapDocument) => shows(d, 'copyB').filter((s) => s.includes('#123456')).map((s) => JSON.parse(s).position);
    expect(brick(after)).toEqual(brick(painted));
    expect(brick(after)).toHaveLength(1);
  });
});

describe('the rest of MapMaker with a copy that has its own', () => {
  it('Save as set piece, the designer: what one copy has stays with it; what all of them have alike is the structure’s', () => {
    const one = run(apart(), onlyThisCopy(apart(), 'copyB', EDITS['a window made a wall']!, lib));
    const again = (d: MapDocument) => {
      const def = d.setPieceDefs![0]!;
      const start = designerMap(def as never, { map: d });
      const made = designedStructure(start.doc)!;
      return { opened: made.building, after: applyCommand(d, saveStructureCommand(d, made, { id: def.id, displayName: def.displayName, prev: def as never, moved: movedInFrame(start, made) }).command) };
    };
    const r = again(one);
    expect(r.opened.storeys[0]!.edges!['1,0:S']).toBe('window');
    expect(r.after.setPieces!.map((p) => p.overrides)).toEqual(one.setPieces!.map((p) => p.overrides));
    const all = linked([{}, { x: 4 }]);
    const alike = [{ id: 'copyA', bay: [1, 0] }, { id: 'copyB', bay: [9, 0] }].reduce((d, { id, bay }) => run(d, onlyThisCopy(d, id, (m) => wallCommand(m, [{ bay: bay as [number, number], side: 'S' }], 0, 'wall', lib), lib)), all);
    const s = again(alike);
    expect(s.opened.storeys[0]!.edges!['1,0:S']).toBeUndefined();
    expect(s.after.setPieces!.every((p) => !p.overrides)).toBe(true);
    expect(shows(s.after, 'copyB')).toEqual(shows(alike, 'copyB'));
  });

  it('the last copy left: its own changes are its building’s, and a room drawn against it joins it with them', () => {
    const two = linked([{}, { x: 4 }], { roof: 'flat', storeys: [{ z: 0, bays: ['0,0', '1,0', '0,1', '1,1'], edges: { '0,0:S': 'door' } }] });
    const own = run(two, onlyThisCopy(two, 'copyB', EDITS['a wall made a window']!, lib));
    const last = applyCommand(own, deleteSetPieceCommand(own, ['copyA']));
    expect(shows(last, 'copyB')).toEqual(shows(own, 'copyB'));
    const edited = run(last, openingCommand(last, B(1, 0, 'S'), 0, 'slit', false, lib));
    expect([placed(edited, 'copyB').overrides, edited.setPieceDefs![0]!.building!.storeys[0]!.edges]).toEqual([undefined, { '0,0:S': 'door', '0,0:W': 'window', '1,0:S': 'slit' }]);
    const joined = run(last, roomCommand(last, { x0: 10, y0: 0, x1: 11, y1: 1 }, 0, 'room', lib));
    expect(joined.setPieces).toHaveLength(1);
    expect(joined.setPieces![0]!.overrides).toBeUndefined();
    expect(wallAt(joined, B(0, 0, 'W'), 0, lib)!.style).toBe('window');
  });

  it('the last copy left, on a hill: a plinth counts it from there, its own walls and paint with it', () => {
    const flat = newMapDocument('Hill');
    const terrain = newTerrain(96, 2, [0, 0], flat.terrain?.groundTheme);
    const high = { ...terrain, heights: terrain.heights.map(() => 400) };
    // (Drawn on Level 1, so its storeys count from Ground.)
    const upstairs: BuildingData = { roof: 'flat', storeys: [{ ...HALL.storeys[0]!, z: 1 }] };
    const two: MapDocument = { ...linked([{}, { x: 4 }], upstairs), terrain: high };
    const arch = run(two, onlyThisCopy(two, 'copyB', (d) => openingCommand(d, B(1, 0, 'S'), 1, 'arch', false, lib), lib));
    const own = run(arch, dressCopyCommand(arch, 'copyB', { paint: [{ at: ['1:wall:h0,2'], style: BRICK }] }, lib));
    const alone = applyCommand(own, deleteSetPieceCommand(own, ['copyA']));
    const up = run(alone, plinthCommand(alone, 'copyB', 0.5, lib));
    const b = up.setPieceDefs!.find((d) => d.id === placed(up, 'copyB').piece)!.building!;
    expect([b.plinth, b.storeys.map((s) => s.z), b.storeys[0]!.edges!['1,0:S'], b.paint]).toEqual([0.5, [0], 'arch', { '0:wall:h0,2': BRICK }]);
    expect(placed(up, 'copyB').overrides).toBeUndefined();
    expect(wallAt(up, B(1, 0, 'S'), 1, lib)?.style).toBe('arch');
  });

  it('exploded, a copy leaves no second wall: the neighbours stay as they were, a parapet and a plinth’s steps too', () => {
    const plinth: BuildingData = { ...HALL, plinth: 0.5 };
    for (const b of [HALL, plinth, { ...HALL, roof: 'gable' as const }]) {
      const doc = linked([{ x: 3 }, { x: 4 }, { x: 8 }], b);
      const after = applyCommand(doc, ok(explodeSetPieceCommand(doc, 'copyA', undefined, lib)).command);
      for (const id of ['copyB', 'copyC']) expect(shows(after, id)).toEqual(shows(doc, id));
      expect(after.entities.filter((e) => e.kind === 'block').length + shows(after, 'copyB').length + shows(after, 'copyC').length).toBe(expandSetPieces(doc, lib).map.entities.filter((e) => e.kind === 'block').length + 2 * 2);
      const h = new EditHistory(doc);
      h.execute('Explode', ok(explodeSetPieceCommand(doc, 'copyA', undefined, lib)).command);
      h.undo();
      expect(h.doc).toEqual(doc);
    }
  });

  it('the checks read each copy as it is: a way in walled up on one is that one’s alone', () => {
    const shut = [EDITS['the door walled up']!, (d: MapDocument) => wallCommand(d, [B(0, 1, 'W')], 0, 'wall', lib)].reduce((d, edit) => run(d, onlyThisCopy(d, 'copyB', edit, lib)), apart());
    const noWay = (d: MapDocument) => mapBuildingChecks(d, lib).filter((c) => /no doorway, arch or open side/.test(c.message)).map((c) => c.placement);
    expect([noWay(apart()), noWay(shut)]).toEqual([[], ['copyB']]);
  });

  it('a step list says it with `only`: the copy whose bay it names', () => {
    const steps = [
      { op: 'wall', edges: [[9, 0, 'S']], only: true },
      { op: 'opening', edge: [8, 0, 'W'], style: 'window', only: true },
      { op: 'erase', target: { kind: 'edge', edge: { bay: [9, 1], side: 'E' } }, level: 1, only: true },
    ];
    const a = new MapActions(apart());
    a.runSteps(steps as never);
    const by = [EDITS['a window made a wall']!, EDITS['a wall made a window']!, EDITS['a window erased']!].reduce((d, edit) => run(d, onlyThisCopy(d, 'copyB', edit, lib)), apart());
    expect(a.doc.setPieces).toEqual(by.setPieces);
    expect(() => a.runSteps([{ op: 'erase', target: { kind: 'bay', bay: [8, 0] }, only: true }] as never)).toThrow(/one copy alone/);
    expect(() => a.runSteps([{ op: 'opening', edge: [8, 1, 'W'], style: 'door', only: true }] as never)).toThrow(/Make unique first/);
    // One part of one copy left out, held by its address.
    a.runSteps([{ op: 'hide', id: 'copyC', parts: [1] }] as never);
    expect(placed(a.doc, 'copyC').overrides).toEqual({ hide: ['0:wall:h0,0'] });
  });

  it('its own way out is one for the ports and for the door check (over a cellar, whose walls draw the lawn down), and no other copy’s', () => {
    const cellar: BuildingData = { roof: 'flat', storeys: [{ z: -1, bays: ['0,0', '1,0', '0,1', '1,1'] }, { z: 0, bays: ['0,0', '1,0', '0,1', '1,1'] }] };
    const t = newTerrain(160, 2);
    const doc: MapDocument = { ...apart(cellar), terrain: { ...t, heights: t.heights.map(() => -15) } };
    const after = run(doc, onlyThisCopy(doc, 'copyB', (d) => openingCommand(d, B(1, 0, 'E'), 0, 'arch', false, lib), lib));
    const sills = (d: MapDocument) => doorSills(d, expandSetPieces(d, lib), piecesFor(d, lib)).map((s) => s.placement);
    expect([sills(doc), sills(after)]).toEqual([[], ['copyB']]);
    const ports = (id: string) => pieceAsItStands(after, piecesFor(after, lib), placed(after, id))!.ports.length;
    expect([ports('copyA'), ports('copyB')]).toEqual([0, 1]);
  });
});
