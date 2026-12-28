// Make unique (docs/MAPMAKER_BLOCKS.md 1.2 and 5, landing 2): one linked copy of a structure gets a structure of its own,
// with what it holds of its own made that structure's. From then on a change to it changes nothing else. By itself it
// changes nothing one sees or runs into, on no copy and no neighbour; the other copies' entries and definition stay the
// same objects; whatever names its doors and lights still does. No map format change.
import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  buildMapDecor,
  buildMapGeometry,
  buildingDefinition,
  buildingsOn,
  builtInSetPieces,
  deriveBuilding,
  expandSetPieces,
  invertCommand,
  isStructureCopy,
  loadMap,
  looksWorn,
  makeUniqueCommand,
  newMapDocument,
  newTerrain,
  openingCommand,
  roomCommand,
  rulesAgeOf,
  serializeMap,
  uniqueName,
  type BuildingData,
  type EditCommand,
  type MapDocument,
  type SetPieceDefinition,
  type SetPiecePlacement,
} from '../src/index.ts';

const lib = builtInSetPieces();
const BRICK = { material: 'core.pbr_brick_red', tint: '#123456' };
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error((r as { error: string }).error);
  return r as T;
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);

/** A hall bay in one map cell: two storeys, a door, windows, an inner wall, no side like another; a lamp and a crate in it. */
const HALL: BuildingData = {
  roof: 'flat',
  storeys: [
    { z: 0, bays: ['0,0', '1,0', '0,1', '1,1'], edges: { '0,0:S': { style: 'door', door: { ref: 1 } }, '1,1:N': 'window', '0,0:E': 'wall' } },
    { z: 1, bays: ['0,0', '1,0', '0,1', '1,1'], edges: { '0,1:W': 'window' } },
  ],
  things: [
    { kind: 'light', position: [-2, 3.2, -2], yaw: 0, color: '#ffd98a', range: 8, intensity: 1 } as never,
    { kind: 'prop', model: 'prop.cargo_wooden_crate', position: [2, 0, -2], yaw: 0, scale: 1 } as never,
  ],
};
const hall = (b: BuildingData = HALL): SetPieceDefinition => buildingDefinition('local.hall_bay', 'Hall bay', b);
/** A map with these copies of it, named copyA, copyB… */
const linked = (def: SetPieceDefinition, ...at: Partial<SetPiecePlacement>[]): MapDocument => {
  const d = newMapDocument('Make unique');
  return {
    ...d,
    classicStructure: { ...d.classicStructure, tiles: [], theme: 'core.city' },
    terrain: null,
    setPieceDefs: [def],
    setPieces: at.map((q, i) => ({ id: `copy${'ABCDEFGH'[i]!}`, piece: def.id, x: 0, y: 0, z: 0, rotation: 0, mirror: false, ...q })),
  };
};
const unique = (doc: MapDocument, id: string) => ok(makeUniqueCommand(doc, id, lib));
const placed = (doc: MapDocument, id: string): SetPiecePlacement => doc.setPieces!.find((p) => p.id === id)!;
const defOf = (doc: MapDocument, id: string): SetPieceDefinition => doc.setPieceDefs!.find((d) => d.id === placed(doc, id).piece)!;
/** The parts a copy draws, as entities of the map as played. */
const partsOf = (doc: MapDocument, id: string) => {
  const ex = expandSetPieces(doc, lib);
  return [...ex.map.classicStructure.tiles, ...ex.map.entities].filter((e) => ex.partOf.get(e.id) === id);
};
/** All one sees and runs into: every part's place and look, every box of the solid shape and of the trim; no names in it. */
const shows = (doc: MapDocument): string[] => {
  const map = expandSetPieces(doc, lib).map;
  const bare = (e: object) => JSON.stringify({ ...e, id: undefined, sourceId: undefined });
  return [...map.classicStructure.tiles, ...map.entities, ...buildMapGeometry(map), ...buildMapDecor(map)].map(bare).sort();
};
/** The solid shape and the trim alone (a map saved and opened again has every part's fields written out). */
const boxes = (doc: MapDocument): string[] => {
  const map = expandSetPieces(doc, lib).map;
  return [...buildMapGeometry(map), ...buildMapDecor(map)].map((b) => JSON.stringify(b)).sort();
};
/** What a rule could name in a copy: its lights, props and doors, by id, and where each stands. */
const names = (doc: MapDocument, id: string): string[] => partsOf(doc, id).flatMap((e) => ('kind' in e && e.kind !== 'block' ? [`${e.id} ${e.kind} ${e.position.join()}`] : []));
const reopened = (doc: MapDocument): MapDocument => {
  const r = loadMap(serializeMap(doc), undefined, { forEditing: true });
  if (!r.ok) throw new Error(r.issues.map((i) => i.message).join('; '));
  return r.map;
};

describe('Make unique', () => {
  it('a window in the unique one leaves the other copies’ parts the same objects; saved and loaded, the same', () => {
    const doc = linked(hall(), {}, { x: 3 }, { x: 6, rotation: 1 });
    const alone = applyCommand(doc, unique(doc, 'copyB').command);
    const after = run(alone, openingCommand(alone, { bay: [7, 0], side: 'S' }, 0, 'window', false, lib));
    expect(defOf(after, 'copyB').building!.storeys[0]!.edges).toMatchObject({ '1,0:S': 'window' });
    for (const id of ['copyA', 'copyC']) {
      expect(placed(after, id), id).toBe(placed(doc, id));
      expect(defOf(after, id), id).toBe(doc.setPieceDefs![0]);
      const [was, now] = [partsOf(doc, id), partsOf(after, id)];
      expect(now.length, id).toBe(was.length);
      now.forEach((e, i) => expect(e, `${id} ${e.id}`).toBe(was[i]));
    }
    expect(partsOf(after, 'copyB')).not.toEqual(partsOf(doc, 'copyB'));
    const back = reopened(after);
    expect(boxes(back)).toEqual(boxes(after));
    expect(back.setPieces!.map((p) => [p.id, p.piece])).toEqual([['copyA', 'local.hall_bay'], ['copyB', 'local.hall_bay_2'], ['copyC', 'local.hall_bay']]);
  });

  const pack = 'gothic';
  const VARIANTS: Record<string, { doc: () => MapDocument; id?: string }> = {
    'as it is': { doc: () => linked(hall(), {}, { x: 3 }) },
    'turned a quarter': { doc: () => linked(hall(), {}, { x: 3, rotation: 1 }) },
    'turned round': { doc: () => linked(hall(), {}, { x: 3, rotation: 2 }) },
    'turned three quarters': { doc: () => linked(hall(), {}, { x: 3, rotation: 3 }) },
    'mirrored': { doc: () => linked(hall(), {}, { x: 3, mirror: true }) },
    'mirrored and turned': { doc: () => linked(hall(), {}, { x: 3, mirror: true, rotation: 1 }) },
    'between two others, walls shared': { doc: () => linked(hall(), {}, { x: 1 }, { x: 2 }) },
    'the first of two side by side': { doc: () => linked(hall(), {}, { x: 1 }), id: 'copyA' },
    'off the cell by a bay, raised, on Leave': { doc: () => linked(hall(), {}, { x: 3, bay: [1, 0], lift: 1.2, seat: { mode: 'free' }, ground: 'none' }) },
    'in a style of its own': { doc: () => linked(hall(), {}, { x: 1, pack }) },
    'in Materials of its own': { doc: () => linked(hall(), {}, { x: 1, overrides: { roles: { stone: BRICK } } }) },
    'with paint by number': { doc: () => linked(hall(), {}, { x: 1, overrides: { paint: { '3': BRICK, '0': BRICK } } }) },
    'with parts left out': { doc: () => linked(hall(), {}, { x: 1, overrides: { hide: [2, 5] } }) },
    'with all of it': { doc: () => linked(hall(), {}, { x: 1, pack, overrides: { roles: { stone: BRICK }, paint: { '3': BRICK }, hide: [5] } }) },
    'with walls that break': { doc: () => linked(hall(), {}, { x: 3, breakWalls: { health: 80 } as never }) },
  };
  it.each(Object.entries(VARIANTS))('changes nothing one sees or runs into: a copy %s', (_name, v) => {
    const doc = v.doc();
    const id = v.id ?? 'copyB';
    const r = unique(doc, id);
    const after = applyCommand(doc, r.command);
    expect(r.linked).toBe(doc.setPieces!.length - 1);
    expect(after.setPieceDefs!.map((d) => [d.id, d.displayName])).toEqual([['local.hall_bay', 'Hall bay'], ['local.hall_bay_2', 'Hall bay 2']]);
    // The same copy at the same place in the map's order: only what structure it is of, and what went into that one.
    const { piece: _a, pack: _p, overrides: _o, ...stands } = placed(doc, id);
    const { piece, pack: _q, overrides: _r, ...stood } = placed(after, id);
    expect(piece).toBe('local.hall_bay_2');
    expect(stood).toEqual(stands);
    expect(after.setPieces!.map((p) => p.id)).toEqual(doc.setPieces!.map((p) => p.id));
    expect(shows(after)).toEqual(shows(doc));
    // Whatever names a light, a crate or a door of any copy still does.
    for (const p of doc.setPieces!) expect(names(after, p.id), p.id).toEqual(names(doc, p.id));
    // Undo gives the map back to the letter.
    expect(serializeMap(applyCommand(after, invertCommand(r.command)))).toBe(serializeMap(doc));
    expect(shows(reopened(after))).toEqual(shows(reopened(doc)));
    // The same on the map saved and opened again (a file's parts hold their fields in another order): the same goes in.
    const file = reopened(doc);
    const late = applyCommand(file, unique(file, id).command);
    expect(shows(late)).toEqual(shows(file));
    expect(defOf(late, id).building).toEqual(defOf(reopened(after), id).building);
    expect([placed(late, id).pack, placed(late, id).overrides]).toEqual([placed(after, id).pack, placed(after, id).overrides]);
  });

  it('what the copy held is the structure’s then: another copy of it looks the same', () => {
    const doc = linked(hall(), {}, { x: 1, pack, overrides: { roles: { stone: BRICK }, paint: { '3': BRICK } } });
    const after = applyCommand(doc, unique(doc, 'copyB').command);
    const b = placed(after, 'copyB');
    expect([b.pack, b.overrides]).toEqual([undefined, undefined]);
    expect(defOf(after, 'copyB').building).toMatchObject({ style: pack, roles: { stone: BRICK } });
    expect(Object.values(defOf(after, 'copyB').building!.paint ?? {})).toContainEqual(BRICK);
  });

  it('a part left out goes into the structure too, but not where an unnamed door behind it would get another number', () => {
    const left = (b: BuildingData) => {
      const doc = linked(hall(b), {}, { x: 3, overrides: { hide: [1] } });
      const after = applyCommand(doc, unique(doc, 'copyB').command);
      return { hide: placed(after, 'copyB').overrides?.hide, own: defOf(after, 'copyB').building!.hide };
    };
    // The wall beside the door. (Its lamp and crate have numbers of their own since v80, as its named door has.)
    expect(left(HALL)).toEqual({ hide: undefined, own: ['0:wall:h0,0'] });
    const unnamed: BuildingData = { ...HALL, storeys: HALL.storeys.map((s, i) => (i ? s : { ...s, edges: { ...s.edges, '0,0:S': 'door' } })) };
    expect(left(unnamed)).toEqual({ hide: [1], own: undefined });
  });

  it('a building saved by older rules isn’t made anew by it: it stands as it stood, and what the copy holds stays with the copy', () => {
    // A gable whose ends stood open until 24 December 2026 (building.ts RulesAge 2): drawn so until its next edit.
    const { things: _t, ...bare } = HALL;
    const gabled: BuildingData = { ...bare, roof: 'gable' };
    const old: SetPieceDefinition = { ...hall(gabled), parts: deriveBuilding(gabled, undefined, 2).parts };
    expect([rulesAgeOf(old), rulesAgeOf(hall(gabled))]).toEqual([2, 0]);
    const doc = linked(old, {}, { x: 3, pack, overrides: { paint: { '0': BRICK } } });
    const after = applyCommand(doc, unique(doc, 'copyB').command);
    expect([placed(after, 'copyB').pack, placed(after, 'copyB').overrides]).toEqual([pack, { paint: { '0': BRICK } }]);
    expect(defOf(after, 'copyB').parts).toBe(old.parts);
    expect(shows(after)).toEqual(shows(doc));
  });

  it('stays a placed copy: a room drawn beside it doesn’t join it, as before', () => {
    // Drawn on the map and copied (no seat, no rev): two linked copies, then one of them alone with a structure of its own.
    const base = linked(hall({ roof: 'flat', storeys: [{ z: 0, bays: ['0,0', '1,0', '0,1', '1,1'] }] }), {}, { x: 3 });
    const after = applyCommand(base, unique(base, 'copyB').command);
    const b = buildingsOn(after, lib).find((x) => x.placement.id === 'copyB')!;
    expect(isStructureCopy(after, b)).toBe(true);
    expect(b.def.building.rev).toBe(1);
    const drawn = run(after, roomCommand(after, { x0: 8, y0: 0, x1: 9, y1: 1 }, 0, 'room', lib));
    expect(defOf(drawn, 'copyB')).toBe(defOf(after, 'copyB'));
    expect(drawn.setPieces).toHaveLength(3);
    // The one left alone is what the last copy of such a structure has always been: the map's own building again.
    expect(isStructureCopy(base, buildingsOn(base, lib)[0]!)).toBe(true);
    expect(isStructureCopy(after, buildingsOn(after, lib).find((x) => x.placement.id === 'copyA')!)).toBe(false);
    expect(isStructureCopy({ ...base, setPieces: [base.setPieces![0]!] }, buildingsOn({ ...base, setPieces: [base.setPieces![0]!] }, lib)[0]!)).toBe(false);
  });

  it('in a style of your own it keeps it: the structure names it now, and it stays with the map; the group it is in stays too', () => {
    const mine = { id: 'my_red_brick', displayName: 'Red Brick', roles: { stone: BRICK } };
    const doc: MapDocument = { ...linked(hall(), {}, { x: 1, pack: mine.id }), lookDefs: [mine], groups: [{ id: 'group_one', name: 'Wing', members: ['copyA', 'copyB'] }] };
    const after = applyCommand(doc, unique(doc, 'copyB').command);
    expect([placed(after, 'copyB').pack, defOf(after, 'copyB').building!.style]).toEqual([undefined, mine.id]);
    expect(looksWorn(after.setPieces!, after.setPieceDefs!).has(mine.id)).toBe(true);
    expect([after.lookDefs, after.groups]).toEqual([doc.lookDefs, doc.groups]);
    expect(shows(after)).toEqual(shows(doc));
    expect(shows(reopened(after))).toEqual(shows(reopened(doc)));
  });

  it('a Snap copy keeps its seat and height, and follows the ground on', () => {
    const doc = { ...linked(hall(), {}, { x: 3, seat: { mode: 'snap', at: 'average' }, ground: 'fit' }), terrain: newTerrain(96, 2) };
    const after = applyCommand(doc, unique(doc, 'copyB').command);
    expect(placed(after, 'copyB')).toMatchObject({ seat: { mode: 'snap', at: 'average' }, ground: 'fit' });
    expect(shows(after)).toEqual(shows(doc));
  });

  it('is named after the structure, the next number free on the map and in your library', () => {
    const named = (...of: [string, string][]) => ({ setPieceDefs: of.map(([id, displayName]) => ({ ...hall(), id, displayName })) });
    const map = named(['local.hall_bay', 'Hall bay'], ['local.hall_bay_2', 'Hall bay 2'], ['local.other', 'Hall Bay 3']);
    expect(uniqueName(named(['local.hall_bay', 'Hall bay']), 'Hall bay')).toEqual({ id: 'local.hall_bay_2', displayName: 'Hall bay 2' });
    expect(uniqueName(map, 'Hall bay')).toEqual({ id: 'local.hall_bay_4', displayName: 'Hall bay 4' });
    expect(uniqueName(map, 'Hall bay 2')).toEqual({ id: 'local.hall_bay_4', displayName: 'Hall bay 4' });
    expect(uniqueName(map, 'Hall bay', ['local.hall_bay_4'])).toEqual({ id: 'local.hall_bay_5', displayName: 'Hall bay 5' });
    const long = uniqueName(map, `${'Very long '.repeat(6)}`.trim());
    expect([long.displayName.length <= 60, /^local\.[a-z0-9_]{1,40}$/.test(long.id), long.displayName.endsWith(' 2'), long.id.endsWith('_2')]).toEqual([true, true, true, true]);
  });

  it('refuses in words: the only copy, a full map, a piece that is no structure', () => {
    const one = linked(hall(), {});
    expect(makeUniqueCommand(one, 'copyA', lib)).toEqual({ error: 'it is the only copy of Hall bay: a change to it changes nothing else' });
    const two = linked(hall(), {}, { x: 3 });
    const full = { ...two, setPieceDefs: [...two.setPieceDefs!, ...Array.from({ length: 63 }, (_, i) => ({ ...hall(), id: `local.other_${i}`, displayName: `Other ${i}` }))] };
    expect(makeUniqueCommand(full, 'copyA', lib)).toEqual({ error: 'a map holds at most 64 set pieces of its own, and this one holds 64 already' });
    expect(makeUniqueCommand({ ...full, setPieceDefs: full.setPieceDefs.slice(0, 63) }, 'copyA', lib)).toHaveProperty('command');
    const stall = { ...two, setPieces: [{ ...two.setPieces![0]!, piece: 'setpiece.market_stall' }, two.setPieces![1]!] };
    expect(makeUniqueCommand(stall, 'copyA', lib)).toMatchObject({ error: expect.stringMatching(/not a structure/) });
    expect(makeUniqueCommand(two, 'nobody', lib)).toEqual({ error: 'no copy nobody' });
  });
});
