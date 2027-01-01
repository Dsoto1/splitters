// MapMaker step 1.5 part B1, the Structure Designer (docs/STRUCTURE_DESIGNER.md sections 1 to 3 and 15): the scratch
// map (the structure unturned at the datum, its things as the scratch map's props and lights), the designer's joins (a
// part drawn apart or a basement under it joins the structure in the same step), Save (rev + 1, things in its frame,
// the origin at the ground storey's south-west bay, every copy updated and moved so none jumps when it grows west or
// south), Update to rev N, and the designer's issues.
import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  blockBoxes,
  buildingDefinition,
  builtInSetPieces,
  copySelection,
  DESIGN_PLACEMENT,
  DESIGN_SPAWN,
  designIssues,
  designTestStart,
  designedBuilding,
  designedStructure,
  designerMap,
  designerOutline,
  dressBuildingCommand,
  EditHistory,
  outlineEntries,
  pasteCommand,
  expandSetPieces,
  invertCommand,
  isAddress,
  keepCurrentLookCommand,
  mirrorSetPieceCommand,
  movedInFrame,
  newMapDocument,
  newScenarioEntities,
  newTerrain,
  newerInLibrary,
  onGroundOutside,
  openingCommand,
  placePoint,
  placePresetCommand,
  placeStructureCommand,
  placeYaw,
  plinthCommand,
  presetTiles,
  roomCommand,
  ROOF_KINDS,
  rotateSetPieceCommand,
  saveStructureCommand,
  SCENARIO_PALETTE,
  setRoofCommand,
  stairCommand,
  structureDatum,
  structureGroups,
  structureIdFor,
  structurePaintCommand,
  updateStructureCommand,
  withDesignJoined,
  type BuildingData,
  type DesignPlace,
  type EditCommand,
  type MapDocument,
  type MapEntity,
  type PlayedTrim,
  type SetPieceDefinition,
  type SetPiecePlacement,
  type TerrainData,
} from '../src/index.ts';

const lib = builtInSetPieces();
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
type Built = SetPieceDefinition & { building: BuildingData };

const GATEHOUSE: BuildingData = {
  roof: 'flat',
  storeys: [
    { z: -1, bays: ['0,0', '1,0'], stairs: [{ kind: 'straight', bay: '0,0', dir: 'E', storeys: 1 }] },
    { z: 0, bays: ['0,0', '1,0', '2,0', '0,1', '1,1', '2,1'], edges: { '1,0:S': 'door' } },
  ],
  things: [{ kind: 'prop', model: 'prop.cargo_wooden_crate', position: [2, 0, -2], yaw: 0, scale: 1 } as never],
  rev: 2,
};
const gatehouse = (): Built => ({ ...buildingDefinition('local.gatehouse', 'Gatehouse', GATEHOUSE), category: 'My structures' }) as Built;

/** The designer's way of running a command: the shared command, then everything built joined into one structure. */
const run = (doc: MapDocument, r: EditCommand | { command: EditCommand } | { error: string }): MapDocument => {
  const v = ok(r);
  return applyCommand(doc, withDesignJoined(doc, 'command' in v ? v.command : v, lib));
};
const cmdOf = (r: { command: EditCommand } | { error: string }) => ok(r).command;

/** A flat map with three copies of the Gatehouse, turned 0, 1 and 2 quarters. */
function mapWithCopies(): MapDocument {
  const d = newMapDocument('Town');
  let doc: MapDocument = { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, entities: [], terrain: { ...newTerrain(160, 2), baseY: -0.15 }, setPieceDefs: [gatehouse()] };
  for (const [x, rotation] of [[-6, 0], [0, 1], [6, 2]] as const) {
    const r = ok(placeStructureCommand(doc, doc.setPieceDefs![0]!, { x, y: 0, rotation, seat: { mode: 'free' }, ground: 'none', datum: 0 }, lib));
    doc = applyCommand(doc, r.command);
  }
  return doc;
}

/** Where a copy's parts stand in the world (sorted box corners of its blocks), to check a copy didn't move. */
const blocksOf = (doc: MapDocument, id: string): string[] =>
  expandSetPieces(doc, lib)
    .map.entities.filter((e) => e.id.startsWith(`sp_${id}_`) && e.kind === 'block')
    .map((e) => e.position.map((v) => v.toFixed(2)).join(','))
    .sort();

describe('the scratch map', () => {
  it('a new structure: flat ground at the datum (64 m), nothing built, a spawn for Test structure', () => {
    const { doc } = designerMap(null, { theme: 'core.prototype' });
    expect((doc.terrain!.cols - 1) * doc.terrain!.spacing).toBe(64);
    expect(doc.terrain!.baseY).toBe(-0.15);
    expect(doc.setPieces ?? []).toEqual([]);
    expect(doc.classicStructure.tiles).toEqual([]);
    expect(doc.entities.map((e) => e.kind)).toEqual(['spawn']);
    expect(designIssues(doc, lib)[0]!.message).toMatch(/Empty: draw a Room/);
  });

  it("the designer's Outliner leaves out the scratch map's spawn, and keeps what you place there", () => {
    const { doc } = designerMap(null, { theme: 'core.prototype' });
    expect(designerOutline(outlineEntries(doc))).toEqual([]);
    const lamp = { id: 'lamp1', kind: 'light', position: [0, 2, 0], yaw: 0 } as unknown as (typeof doc.entities)[number];
    const withLamp = { ...doc, entities: [...doc.entities, lamp] };
    expect(designerOutline(outlineEntries(withLamp)).map((e) => e.id)).toEqual(['lamp1']);
  });

  it('an existing structure unturned at level 0 with its things as props, round the middle; nothing moves on the way through', () => {
    const def = gatehouse();
    const { doc, origin } = designerMap(def);
    const p = doc.setPieces![0]!;
    expect([p.rotation, p.z, p.lift ?? 0]).toEqual([0, 0, 0]);
    expect(doc.setPieceDefs![0]!.building!.things).toBeUndefined();
    const crate = doc.entities.find((e) => e.kind === 'prop')!;
    expect(crate.position).toEqual([2 + origin[0], 0, -2 + origin[1]]);
    expect(Math.abs(origin[0]) + Math.abs(origin[1])).toBeLessThanOrEqual(16);
    // Saved straight back: the same building, things in the frame, origin where it was.
    const d = designedStructure(doc, lib)!;
    expect(d.origin).toEqual(origin);
    expect(d.building.storeys).toEqual(GATEHOUSE.storeys);
    expect(d.building.things).toEqual(GATEHOUSE.things);
  });
});

describe('designing', () => {
  it('touching rooms join, a door, a stair brings a landing on Level 1, a basement joins the structure, props come along', () => {
    let { doc } = designerMap(null);
    doc = run(doc, roomCommand(doc, { x0: 1, y0: 1, x1: 3, y1: 2 }, 0, 'room', lib));
    doc = run(doc, roomCommand(doc, { x0: 4, y0: 1, x1: 5, y1: 2 }, 0, 'room', lib));
    expect(designedBuilding(doc, lib)!.def.building.storeys.find((s) => s.z === 0)!.bays).toHaveLength(10);
    doc = run(doc, cmdOf(openingCommand(doc, { bay: [2, 1], side: 'S' }, 0, 'door', false, lib)));
    doc = run(doc, cmdOf(stairCommand(doc, 1, 2, 0, 'straight', 'E', lib)));
    // A basement drawn under it: its own building at first, joined by the designer.
    doc = run(doc, roomCommand(doc, { x0: 1, y0: 1, x1: 2, y1: 2 }, -1, 'room', lib));
    expect((doc.setPieces ?? []).length).toBe(1);
    const b = designedBuilding(doc, lib)!;
    expect(b.def.building.storeys.map((s) => s.z + b.placement.z).sort()).toEqual([-1, 0, 1]);
    doc = applyCommand(doc, { kind: 'addEntities', entities: [{ id: 'crate1', kind: 'prop', model: 'prop.cargo_wooden_crate', position: [1, 0, 1], yaw: 0, scale: 1, solid: true, tint: null } as never] });
    const d = designedStructure(doc, lib)!;
    expect(d.building.things).toHaveLength(1);
    const issues = designIssues(doc, lib).map((i) => i.message);
    expect(issues.some((m) => /no way in/.test(m))).toBe(false);
    expect(issues).toContain('Basement: no way down (a Stair on Basement up to the level above)');
  });

  it('the scratch ground grows when the structure nears its edge', () => {
    let { doc } = designerMap(null);
    const before = doc.terrain!.cols;
    doc = run(doc, roomCommand(doc, { x0: 1, y0: 1, x1: 7, y1: 2 }, 0, 'room', lib));
    expect(doc.terrain!.cols).toBeGreaterThan(before);
  });
});

describe('Save', () => {
  it('the first save: rev 1, the id from the name, category My structures', () => {
    let { doc } = designerMap(null);
    doc = run(doc, roomCommand(doc, { x0: 0, y0: 0, x1: 1, y1: 1 }, 0, 'room', lib));
    const map = mapWithCopies();
    const s = saveStructureCommand(map, designedStructure(doc, lib)!, { id: structureIdFor('Watch Tower!'), displayName: 'Watch Tower!', prev: null, moved: [0, 0] });
    expect(s.def.id).toBe('local.watch_tower');
    expect([s.def.building.rev, s.def.category, s.copies, s.label]).toEqual([1, 'My structures', 0, 'Watch Tower! saved']);
    const after = applyCommand(map, s.command);
    expect(after.setPieceDefs!.map((d) => d.id)).toContain('local.watch_tower');
  });

  it('every linked copy updates, one step; growing west and south moves each copy so none jumps (turned copies too)', () => {
    const map = mapWithCopies();
    const def = gatehouse();
    const { doc: start, origin } = designerMap(def);
    // A room west of the ground storey and south of it: the origin moves 2 bays west and 1 south.
    const p = start.setPieces![0]!;
    const ax = p.x * 2 + (p.bay?.[0] ?? 0);
    const ay = p.y * 2 + (p.bay?.[1] ?? 0);
    let doc = run(start, roomCommand(start, { x0: ax - 2, y0: ay, x1: ax - 1, y1: ay }, 0, 'room', lib));
    doc = run(doc, roomCommand(doc, { x0: ax + 1, y0: ay - 1, x1: ax + 1, y1: ay - 1 }, 0, 'room', lib));
    const d = designedStructure(doc, lib)!;
    const moved: [number, number] = [(d.origin[0] - origin[0]) / 4, (d.origin[1] - origin[1]) / 4];
    expect(moved).toEqual([-2, -1]);
    const before = map.setPieces!.map((c) => blocksOf(map, c.id));
    const s = saveStructureCommand(map, d, { id: def.id, displayName: def.displayName, prev: def, moved });
    expect([s.copies, s.label, s.def.building.rev]).toEqual([3, 'Gatehouse changed: 3 copies', 3]);
    const after = applyCommand(map, s.command);
    // Its origin is the ground storey's south-west bay again.
    const ground = s.def.building.storeys.find((x) => x.z === 0)!;
    expect(Math.min(...ground.bays.map((k) => Number(k.split(',')[0])))).toBe(0);
    expect(Math.min(...ground.bays.map((k) => Number(k.split(',')[1])))).toBe(0);
    // The old parts of every copy are where they were (the new ones added round them).
    after.setPieces!.forEach((c, i) => {
      const now = new Set(blocksOf(after, c.id));
      const kept = before[i]!.filter((b) => now.has(b)).length;
      expect(kept / before[i]!.length).toBeGreaterThan(0.6);
      expect(structureDatum(c)).toBe(0);
    });
    // The crate stayed at its place in the structure (its frame moved with the origin).
    expect(s.def.building.things![0]!.position).toEqual([2 + 8, 0, -2 + 4]);
  });

  it('Update to rev N: a map with an older copy is told, and updates only when asked', () => {
    const map = mapWithCopies();
    const newer = { ...gatehouse(), building: { ...GATEHOUSE, rev: 5 } } as Built;
    expect(newerInLibrary(map, new Map([[newer.id, newer]]))).toEqual(new Map([['local.gatehouse', 5]]));
    const after = applyCommand(map, ok(updateStructureCommand(map, newer)));
    expect(after.setPieceDefs![0]!.building!.rev).toBe(5);
    expect(newerInLibrary(after, new Map([[newer.id, newer]])).size).toBe(0);
  });

  it('the outliner groups copies under their structure', () => {
    const g = structureGroups(mapWithCopies(), lib);
    expect([...g.values()]).toEqual(['Gatehouse', 'Gatehouse', 'Gatehouse']);
  });
});

describe('a structure that is also in My structures', () => {
  // MapMaker hands its tools the shipped pieces and the player's own together (EditorApp.placeLib): the structure as it
  // was last saved there has the id of the map's own version.
  const mine = { pieces: new Map([...lib.pieces, ['local.gatehouse', gatehouse() as SetPieceDefinition]]), packs: lib.packs };
  const edges = (d: SetPieceDefinition | undefined) => d?.building?.storeys.find((s) => s.z === 0)?.edges ?? {};

  it('on the map: a change starts from the version there, so the changes before it stay', () => {
    let doc = mapWithCopies();
    const bay = (dx: number): [number, number] => {
      const p = doc.setPieces![0]!;
      return [p.x * 2 + (p.bay?.[0] ?? 0) + dx, p.y * 2 + (p.bay?.[1] ?? 0)];
    };
    const change = (r: { command: EditCommand } | { error: string }) => (doc = applyCommand(doc, cmdOf(r)));
    change(openingCommand(doc, { bay: bay(0), side: 'S' }, 0, 'window', false, mine));
    change(openingCommand(doc, { bay: bay(2), side: 'S' }, 0, 'window', false, mine));
    change(setRoofCommand(doc, doc.setPieces![0]!.id, 'gable', mine));
    const now = doc.setPieceDefs!.find((d) => d.id === 'local.gatehouse')!;
    expect(edges(now)).toEqual({ '0,0:S': 'window', '1,0:S': 'door', '2,0:S': 'window' });
    expect(now.building!.roof).toBe('gable');
  });

  it('in the designer: every change stays, and Save saves the structure as it stands there', () => {
    const def = gatehouse();
    let { doc } = designerMap(def);
    const p = doc.setPieces![0]!;
    const [ax, ay] = [p.x * 2 + (p.bay?.[0] ?? 0), p.y * 2 + (p.bay?.[1] ?? 0)];
    const change = (r: { command: EditCommand } | { error: string }) => (doc = applyCommand(doc, withDesignJoined(doc, cmdOf(r), mine)));
    change(roomCommand(doc, { x0: ax + 3, y0: ay, x1: ax + 4, y1: ay + 1 }, 0, 'room', mine));
    change(openingCommand(doc, { bay: [ax + 4, ay], side: 'S' }, 0, 'window', false, mine));
    const d = designedStructure(doc, mine)!;
    expect(d.building.storeys.find((s) => s.z === 0)!.bays).toHaveLength(10);
    const map = mapWithCopies();
    const s = saveStructureCommand(map, d, { id: def.id, displayName: def.displayName, prev: def, moved: [0, 0] });
    expect([s.def.building.rev, edges(s.def)['1,0:S'], edges(s.def)['4,0:S']]).toEqual([3, 'door', 'window']);
  });
});

describe('Save writes the structure as it stands in the designer', () => {
  /** The Gatehouse opened with `before` in its data, changed on the scratch map, then saved on a map with three copies. */
  const saved = (before: Partial<BuildingData>, change: (doc: MapDocument) => MapDocument) => {
    const def = { ...buildingDefinition('local.gatehouse', 'Gatehouse', { ...GATEHOUSE, ...before }), category: 'My structures' } as Built;
    const map: MapDocument = { ...mapWithCopies(), setPieceDefs: [def] };
    const { doc, origin } = designerMap(def);
    const there = change(doc);
    const d = designedStructure(there, lib)!;
    const moved: [number, number] = [(d.origin[0] - origin[0]) / 4, (d.origin[1] - origin[1]) / 4];
    const s = saveStructureCommand(map, d, { id: def.id, displayName: def.displayName, prev: def, moved });
    return { def, there, s, after: applyCommand(map, s.command) };
  };

  it('its roof: every kind changed into every other, on the structure and on each of its copies', () => {
    for (const from of ROOF_KINDS) {
      for (const to of ROOF_KINDS) {
        const r = saved({ roof: from }, (doc) => run(doc, setRoofCommand(doc, doc.setPieces![0]!.id, to, lib)));
        expect(r.s.def.building.roof, `${from} changed to ${to}`).toBe(to);
        // The parts every copy is drawn and played with are that roof's.
        expect(r.after.setPieceDefs![0]!.parts, `${from} changed to ${to}: its parts`).toEqual(buildingDefinition('local.gatehouse', 'Gatehouse', { ...GATEHOUSE, roof: to }).parts);
      }
    }
  });

  it('a roof nobody touches stays, also when a room is added', () => {
    for (const roof of ROOF_KINDS) {
      const r = saved({ roof }, (doc) => {
        const p = doc.setPieces![0]!;
        const [ax, ay] = [p.x * 2 + (p.bay?.[0] ?? 0), p.y * 2 + (p.bay?.[1] ?? 0)];
        return run(doc, roomCommand(doc, { x0: ax + 3, y0: ay, x1: ax + 4, y1: ay + 1 }, 0, 'room', lib));
      });
      expect([r.s.def.building.roof, r.s.def.building.storeys.find((x) => x.z === 0)!.bays.length]).toEqual([roof, 10]);
    }
  });

  it('everything else a structure holds: each setting changed, taken off, or left as it was', () => {
    const settings: Partial<BuildingData> = {
      style: 'timber',
      roles: { stone: { material: 'core.pbr_brick_old', tint: null } },
      paint: { '0:wall:h1,0': { material: 'core.pbr_steel', tint: '#aa2233' } },
      hide: ['0:wall:h1,2'],
      roof: 'gable',
      posts: 'round',
      off: ['rails'],
      plinth: 0.5,
    };
    const base: BuildingData = { ...GATEHOUSE, storeys: GATEHOUSE.storeys.filter((x) => x.z === 0) };
    const with_ = (doc: MapDocument, data: Partial<BuildingData>): MapDocument => {
      const old = doc.setPieceDefs![0]! as Built;
      const { rev: _rev, things: _things, ...rest } = { ...base, ...data };
      return { ...doc, setPieceDefs: [{ ...old, ...buildingDefinition(old.id, old.displayName, rest) }] };
    };
    const plain = (b: BuildingData) => {
      const { rev: _rev, ...rest } = b;
      return rest;
    };
    for (const [name, value] of Object.entries(settings)) {
      const one = { [name]: value } as Partial<BuildingData>;
      const put = saved({ ...base }, (doc) => with_(doc, one));
      expect(plain(put.s.def.building), `${name} put on`).toEqual({ ...plain(base), ...one });
      const left = saved({ ...base, ...one }, (doc) => doc);
      expect(plain(left.s.def.building), `${name} left as it was`).toEqual({ ...plain(base), ...one });
      const off = saved({ ...base, ...one }, (doc) => with_(doc, {}));
      expect(plain(off.s.def.building), `${name} taken off`).toEqual(plain(base));
    }
  });
});

describe('Save after the structure was turned or mirrored in the designer (R, M)', () => {
  it('its props and lights stay where they stood against its walls, on every copy', () => {
    const def = { ...buildingDefinition('local.gatehouse', 'Gatehouse', GATEHOUSE), category: 'My structures' } as Built;
    // Points of the structure's own frame, with a facing: inside its south-west bay, by its east wall, up on its first floor.
    const spots: { at: [number, number, number]; yaw: number }[] = [
      { at: [-1, 0, 1], yaw: Math.PI / 4 },
      { at: [6.5, 0, -2.25], yaw: Math.PI / 2 },
      { at: [2, 4, -1], yaw: 0 },
    ];
    for (const mirror of [false, true]) {
      for (const rotation of [0, 1, 2, 3] as const) {
        const { doc: start, origin } = designerMap(def);
        let doc: MapDocument = start;
        if (rotation) doc = run(doc, rotateSetPieceCommand(doc, DESIGN_PLACEMENT, rotation, undefined, lib));
        if (mirror) doc = run(doc, mirrorSetPieceCommand(doc, DESIGN_PLACEMENT, undefined, lib));
        const p = doc.setPieces![0]!;
        expect([p.rotation, p.mirror]).toEqual([rotation, mirror]);
        const here = doc.setPieceDefs![0]!;
        const things = spots.flatMap((s, i): MapEntity[] => [
          { id: `crate_${i}`, kind: 'prop', model: 'prop.cargo_wooden_crate', position: placePoint(p, here, s.at), yaw: placeYaw(p, s.yaw), scale: 1, solid: true, tint: null },
          { id: `lamp_${i}`, kind: 'light', position: placePoint(p, here, [s.at[0], s.at[1] + 2, s.at[2]]), yaw: placeYaw(p, s.yaw), color: '#fff1d6', intensity: 1, range: 10, fixture: 'ceiling' },
        ]);
        doc = { ...doc, entities: [...doc.entities.filter((e) => e.id === DESIGN_SPAWN), ...things] };
        const d = designedStructure(doc, lib)!;
        const name = `${rotation * 90}°${mirror ? ', mirrored' : ''}`;
        expect(d.building.things!.map((t) => t.position.map((v) => +v.toFixed(2))), name).toEqual(spots.flatMap((s) => [s.at, [s.at[0], s.at[1] + 2, s.at[2]]]));
        expect(d.building.things!.map((t) => +t.yaw.toFixed(4)), name).toEqual(spots.flatMap((s) => [+s.yaw.toFixed(4), +s.yaw.toFixed(4)]));
        // The saved structure with that same turn shows what the designer showed.
        const s = saveStructureCommand({ ...doc, setPieceDefs: [def], setPieces: [] }, d, { id: def.id, displayName: def.displayName, prev: def, moved: [0, 0] });
        expect(d.origin, name).toEqual(origin);
        const seen = (m: MapDocument) => expandSetPieces(m, lib).map.entities.filter((e) => e.id !== DESIGN_SPAWN).map((e) => `${e.kind} ${e.position.map((v) => (Math.round(v * 100) / 100 + 0).toFixed(2))} ${e.kind === 'block' ? e.size.map((v) => v.toFixed(2)) : ''}`).sort();
        expect(seen({ ...doc, setPieceDefs: [s.def], entities: doc.entities.filter((e) => e.id === DESIGN_SPAWN) }), name).toEqual(seen(doc));
      }
    }
  });
});

describe('every copy stays where it stands as its structure grows or is cut back', () => {
  const HOUSE: BuildingData = { roof: 'flat', storeys: [{ z: 0, bays: ['0,0', '1,0', '2,0', '0,1', '1,1', '2,1'], edges: { '1,0:S': 'door' } }], rev: 2 };
  const house = (data: BuildingData = HOUSE): Built => ({ ...buildingDefinition('local.house', 'House', data), category: 'My structures' }) as Built;
  const anchor = (doc: MapDocument): [number, number] => {
    const p = doc.setPieces![0]!;
    return [p.x * 2 + (p.bay?.[0] ?? 0), p.y * 2 + (p.bay?.[1] ?? 0)];
  };
  /** The bays drawn against a side of the house whose south-west bay is (a, b). */
  const SIDES: Record<string, (a: number, b: number, n: number) => { x0: number; y0: number; x1: number; y1: number }> = {
    west: (a, b, n) => ({ x0: a - n, y0: b, x1: a - 1, y1: b + 1 }),
    south: (a, b, n) => ({ x0: a, y0: b - n, x1: a + 2, y1: b - 1 }),
    east: (a, b, n) => ({ x0: a + 3, y0: b, x1: a + 2 + n, y1: b + 1 }),
    north: (a, b, n) => ({ x0: a, y0: b + 2, x1: a + 2, y1: b + 1 + n }),
  };
  /** An unturned copy of the house on a flat map, and one in each turn, mirrored and not. */
  const TURNS = [false, true].flatMap((mirror) => ([0, 1, 2, 3] as const).map((rotation) => ({ mirror, rotation, name: `${mirror ? 'mirrored, ' : ''}turned ${rotation * 90}°` })));
  const town = (mirror: boolean, rotation: 0 | 1 | 2 | 3): MapDocument => {
    const d = newMapDocument('Town');
    let doc: MapDocument = { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, entities: [], terrain: { ...newTerrain(192, 2), baseY: -0.15 }, setPieceDefs: [house()] };
    for (const [x, r] of [[-8, 0], [6, rotation]] as const) doc = applyCommand(doc, ok(placeStructureCommand(doc, doc.setPieceDefs![0]!, { x, y: 0, rotation: r, seat: { mode: 'free' }, ground: 'none', datum: 0 }, lib)).command);
    return mirror ? applyCommand(doc, ok(mirrorSetPieceCommand(doc, doc.setPieces![1]!.id, undefined, lib))) : doc;
  };
  /** Where two points of the house (in its south-west bay, by its door) are on the map, on each copy; `moved`: how far its own origin moved since (bays). */
  const stands = (doc: MapDocument, [dx, dy]: [number, number] = [0, 0]) =>
    doc.setPieces!.map((p) => ([[0, 0, 0], [2, 0, -2]] as const).map(([x, y, z]) => placePoint(p, doc.setPieceDefs![0]!, [x - dx * 4, y, z - dy * 4])));
  /** How many of each copy's parts are still drawn where they were: the same number on both. */
  const still = (was: MapDocument, now: MapDocument) =>
    was.setPieces!.map((p) => {
      const there = new Set(blocksOf(now, p.id));
      return blocksOf(was, p.id).filter((b) => there.has(b)).length;
    });

  it('saved from the designer', () => {
    for (const t of TURNS) {
      const map = town(t.mirror, t.rotation);
      for (const [side, rect] of Object.entries(SIDES)) {
        for (const n of [1, 2]) {
          const { doc, origin } = designerMap(house());
          const d = designedStructure(run(doc, roomCommand(doc, rect(...anchor(doc), n), 0, 'room', lib)), lib)!;
          const moved: [number, number] = [(d.origin[0] - origin[0]) / 4, (d.origin[1] - origin[1]) / 4];
          const after = applyCommand(map, saveStructureCommand(map, d, { id: 'local.house', displayName: 'House', prev: house(), moved }).command);
          expect(stands(after, moved), `${t.name}: ${n} more to the ${side}`).toEqual(stands(map));
          const [plain, turned] = still(map, after);
          expect(plain, `${side}, ${n}`).toBeGreaterThan(6);
          expect(turned, `${t.name}: ${n} more to the ${side}`).toBe(plain);
        }
      }
      // Cut back by its west side (which moves its origin a bay east), then by its east side.
      for (const moved of [[1, 0], [0, 0]] as [number, number][]) {
        const building: BuildingData = { ...HOUSE, storeys: [{ z: 0, bays: ['0,0', '1,0', '0,1', '1,1'], edges: { [moved[0] ? '0,0:S' : '1,0:S']: 'door' } }] };
        const after = applyCommand(map, saveStructureCommand(map, { building }, { id: 'local.house', displayName: 'House', prev: house(), moved }).command);
        expect(stands(after, moved), `${t.name}: cut back ${moved[0] ? 'west' : 'east'}`).toEqual(stands(map));
      }
    }
  });

  it('changed with Edit in place on another copy', () => {
    for (const t of TURNS) {
      const map = town(t.mirror, t.rotation);
      for (const [side, rect] of Object.entries(SIDES)) {
        for (const n of [1, 2]) {
          const after = applyCommand(map, ok(roomCommand(map, rect(...anchor(map), n), 0, 'room', lib, { inPlace: map.setPieces![0]!.id })).command);
          expect(after.setPieces).toHaveLength(2);
          expect(stands(after), `${t.name}: ${n} more to the ${side}`).toEqual(stands(map));
          const [plain, turned] = still(map, after);
          expect(plain, `${side}, ${n}`).toBeGreaterThan(6);
          expect(turned, `${t.name}: ${n} more to the ${side}`).toBe(plain);
        }
      }
    }
  });

  it('joined with the building next to it, or set on a plinth whose steps widen it', () => {
    for (const t of TURNS) {
      // A shed two bays west of the first copy, and a room between them: one building after.
      const base = town(t.mirror, t.rotation);
      const [a, b] = anchor(base);
      const map = applyCommand(base, ok(roomCommand(base, { x0: a - 4, y0: b, x1: a - 3, y1: b + 1 }, 0, 'room', lib)).command);
      expect(map.setPieces).toHaveLength(3);
      const joined = applyCommand(map, ok(roomCommand(map, { x0: a - 2, y0: b, x1: a - 1, y1: b + 1 }, 0, 'room', lib, { inPlace: map.setPieces![0]!.id })).command);
      expect(joined.setPieces).toHaveLength(2);
      expect(stands(joined), `${t.name}: joined`).toEqual(stands(base));
      // The steps up to a door in its west wall stand on the cell next to it.
      const low: MapDocument = { ...base, setPieceDefs: [house({ ...HOUSE, storeys: [{ ...HOUSE.storeys[0]!, edges: { '0,0:W': 'door' } }] })] };
      const up = applyCommand(low, ok(plinthCommand(low, low.setPieces![0]!.id, 1, lib)).command);
      const cells = (doc: MapDocument) => doc.setPieceDefs![0]!.footprint.cells.length;
      expect(cells(up)).toBeGreaterThan(cells(low));
      const flat = (doc: MapDocument) => stands(doc).map((c) => c.map(([x, , z]) => [x, z]));
      expect(flat(up), `${t.name}: on a plinth`).toEqual(flat(low));
    }
  });

  it('updated to a newer one from My structures', () => {
    const newer = house({ ...HOUSE, storeys: [{ ...HOUSE.storeys[0]!, bays: [...HOUSE.storeys[0]!.bays, '3,0', '3,1', '4,0', '4,1'] }], rev: 5 });
    for (const t of TURNS) {
      const map = town(t.mirror, t.rotation);
      expect(stands(applyCommand(map, ok(updateStructureCommand(map, newer)))), t.name).toEqual(stands(map));
    }
  });
});

// Question 7: a structure holds its parts, props and lights. Until 2026-12-22 the designer took whatever its palettes
// and the clipboard gave it, and Save dropped the rest: tiles without a word, the others "left out (they stay on the map)".
describe('a structure moved about in the designer (arrow keys, a drag)', () => {
  const shift = (doc: MapDocument, x: number, y: number, bay?: [number, number]): MapDocument => {
    const p = doc.setPieces![0]!;
    return run(doc, { kind: 'updateSetPieces', before: [p], after: [{ ...p, x: p.x + x, y: p.y + y, ...(bay ? { bay } : {}) }] });
  };
  /** The copies' parts on the map before that are still there after, and all of those before. */
  const still = (before: MapDocument, after: MapDocument): [number, number] => {
    const ids = before.setPieces!.map((p) => p.id);
    const now = new Set(ids.flatMap((id) => blocksOf(after, id).map((b) => `${id} ${b}`)));
    const was = ids.flatMap((id) => blocksOf(before, id).map((b) => `${id} ${b}`));
    return [was.filter((b) => now.has(b)).length, was.length];
  };
  const save = (map: MapDocument, place: DesignPlace, doc: MapDocument) => {
    const d = designedStructure(doc, lib)!;
    const def = map.setPieceDefs![0]! as Built;
    return { place: { origin: d.origin, at: d.at }, map: applyCommand(map, saveStructureCommand(map, d, { id: def.id, displayName: def.displayName, prev: def, moved: movedInFrame(place, d) }).command) };
  };

  it('its copies on the map stay where they are, also when it grows to the west after it, and at the next Save', () => {
    const map = mapWithCopies();
    const start = designerMap(map.setPieceDefs![0]! as Built, { map });
    const [, all] = still(map, map);
    for (const by of [[1, 0], [0, -1], [-2, 1]] as const) expect(still(map, save(map, start, shift(start.doc, by[0], by[1])).map), `${by}`).toEqual([all, all]);
    expect(still(map, save(map, start, shift(start.doc, 0, 0, [1, 1])).map), 'half a cell').toEqual([all, all]);
    // Moved, then a room drawn on its west side: what stands stays, as when it isn't moved.
    const west = (doc: MapDocument) => {
      const p = designedBuilding(doc, lib)!.placement;
      const [x, y] = [p.x * 2 + (p.bay?.[0] ?? 0), p.y * 2 + (p.bay?.[1] ?? 0)];
      return run(doc, roomCommand(doc, { x0: x - 2, y0: y, x1: x - 1, y1: y }, 0, 'room', lib));
    };
    const unmoved = still(map, save(map, start, west(start.doc)).map);
    expect(unmoved[0]).toBeGreaterThan(all / 2);
    const moved = shift(start.doc, 1, -1);
    const first = save(map, start, west(moved));
    expect(still(map, first.map)).toEqual(unmoved);
    // Moved once more and saved again: nothing on the map moves at all.
    const second = save(first.map, first.place, shift(west(moved), -2, 0));
    expect(still(first.map, second.map)).toEqual(still(first.map, first.map));
  });

  it('built anew beside where it stood, its copies go by where it stands now', () => {
    const map = mapWithCopies();
    const start = designerMap(map.setPieceDefs![0]! as Built, { map });
    const p = start.doc.setPieces![0]!;
    const [x, y] = [p.x * 2 + (p.bay?.[0] ?? 0), p.y * 2 + (p.bay?.[1] ?? 0)];
    const empty = applyCommand(start.doc, { kind: 'removeSetPieces', setPieces: [p] });
    const anew = save(map, start, run(empty, roomCommand(empty, { x0: x + 1, y0: y, x1: x + 2, y1: y + 1 }, 0, 'room', lib))).map;
    const before = map.setPieces![0]!;
    const after = anew.setPieces!.find((q) => q.id === before.id)!;
    expect(after.x * 2 + (after.bay?.[0] ?? 0) - (before.x * 2 + (before.bay?.[0] ?? 0))).toBe(1);
  });
});

describe('its props and lights go along when the structure is turned, mirrored or moved as a whole in the designer', () => {
  // In its frame: a crate in front of its south wall, one inside by the east wall, a lamp in the north-west bay.
  const THINGS = [
    { kind: 'prop', model: 'prop.cargo_wooden_crate', position: [5, 0, -5.25], yaw: Math.PI / 2, scale: 1, solid: true, tint: null },
    { kind: 'prop', model: 'prop.cargo_wooden_crate', position: [6.5, 0, 1.25], yaw: 0.5, scale: 1, solid: true, tint: null },
    { kind: 'light', position: [-2, 2.75, 2.5], yaw: 0, color: '#fff1d6', intensity: 1, range: 10, fixture: 'ceiling' },
  ] as never[];
  const def = { ...buildingDefinition('local.gatehouse', 'Gatehouse', { ...GATEHOUSE, things: THINGS }), category: 'My structures' } as Built;
  /** The map with copies turned 0, 1 and 2 quarters, the second mirrored. */
  const town = (): MapDocument => {
    const doc = { ...mapWithCopies(), setPieceDefs: [def] };
    return { ...doc, setPieces: doc.setPieces!.map((p, i) => (i === 1 ? { ...p, mirror: true } : p)) };
  };
  const placed = (doc: MapDocument) => doc.setPieces!.find((p) => p.id === DESIGN_PLACEMENT)!;
  const posed = (doc: MapDocument, by: Partial<SetPiecePlacement>): EditCommand => ({ kind: 'updateSetPieces', before: [placed(doc)], after: [{ ...placed(doc), ...by }] });
  /** Everything the map's copies show: each part and thing, where it stands and how it faces. */
  const shown = (doc: MapDocument) =>
    expandSetPieces(doc, lib)
      .map.entities.map((e) => `${e.id.replace(/_\d+$/, '')} ${e.kind} ${e.position.map((v) => (Math.round(v * 100) / 100 + 0).toFixed(2))} ${'yaw' in e ? Math.round(Math.cos(e.yaw) * 500) + Math.round(Math.sin(e.yaw) * 500) / 1000 : ''}`)
      .sort();
  const saved = (map: MapDocument, start: DesignPlace, doc: MapDocument) => {
    const d = designedStructure(doc, lib)!;
    return applyCommand(map, saveStructureCommand(map, d, { id: def.id, displayName: def.displayName, prev: def, moved: movedInFrame(start, d) }).command);
  };
  const steps: Record<string, (doc: MapDocument) => EditCommand | { command: EditCommand } | { error: string }> = {
    R: (doc) => rotateSetPieceCommand(doc, DESIGN_PLACEMENT, 1, undefined, lib),
    M: (doc) => mirrorSetPieceCommand(doc, DESIGN_PLACEMENT, undefined, lib),
    'an arrow key': (doc) => posed(doc, { x: placed(doc).x + 1 }),
    'a drag': (doc) => posed(doc, { x: placed(doc).x - 1, y: placed(doc).y + 1, bay: [1, 1] }),
  };
  const ways = [['R'], ['R', 'R'], ['R', 'R', 'R'], ['M'], ['R', 'M'], ['M', 'R', 'R', 'R'], ['an arrow key'], ['a drag'], ['a drag', 'R', 'M', 'an arrow key']];

  it.each(ways.map((w) => [w.join(', '), w] as const))('%s: nothing changes on the map', (_name, way) => {
    const map = town();
    const start = designerMap(def, { map });
    const doc = way.reduce((d, w) => run(d, steps[w]!(d)), start.doc);
    expect(designedStructure(doc, lib)!.building.things!.map((t) => [t.position, +t.yaw.toFixed(4)])).toEqual((THINGS as { position: number[]; yaw: number }[]).map((t) => [t.position, +t.yaw.toFixed(4)]));
    expect(shown(saved(map, start, doc))).toEqual(shown(map));
  });

  it('a level up: they go up with its floors', () => {
    const start = designerMap(def);
    const things = designedStructure(run(start.doc, posed(start.doc, { z: 1 })), lib)!.building.things!;
    expect(things.map((t) => t.position[1])).toEqual([4, 4, 6.75]);
  });

  it('a prop selected with the structure goes by it too, whatever the same step does with the prop', () => {
    const start = designerMap(def);
    const crate = start.doc.entities.find((e) => e.kind === 'prop')!;
    const both: EditCommand = { kind: 'batch', commands: [ok(rotateSetPieceCommand(start.doc, DESIGN_PLACEMENT, 1, undefined, lib)) as EditCommand, { kind: 'updateEntities', before: [crate], after: [{ ...crate, position: [0, 0, 9] }] }] };
    expect(run(start.doc, both).entities).toEqual(run(start.doc, rotateSetPieceCommand(start.doc, DESIGN_PLACEMENT, 1, undefined, lib)).entities);
  });

  it('one step, and Undo takes all of it back', () => {
    const { doc } = designerMap(def);
    const history = new EditHistory(doc);
    history.execute('Rotate', withDesignJoined(doc, ok(rotateSetPieceCommand(doc, DESIGN_PLACEMENT, 1, undefined, lib)) as EditCommand, lib));
    expect(history.doc.entities).not.toEqual(doc.entities);
    history.undo();
    expect(history.doc).toEqual(doc);
  });

  it('control: they stay where they lie as the structure grows west and south, gets a roof, or one of them is moved', () => {
    const { doc } = designerMap(def);
    const [x, y] = [placed(doc).x * 2 + (placed(doc).bay?.[0] ?? 0), placed(doc).y * 2 + (placed(doc).bay?.[1] ?? 0)];
    const things = (d: MapDocument) => d.entities.filter((e) => e.kind !== 'spawn');
    const grown = run(doc, roomCommand(doc, { x0: x - 2, y0: y - 2, x1: x, y1: y - 1 }, 0, 'room', lib));
    expect(designedStructure(grown, lib)!.building.storeys).not.toEqual(designedStructure(doc, lib)!.building.storeys);
    expect(things(grown)).toEqual(things(doc));
    expect(things(run(doc, setRoofCommand(doc, DESIGN_PLACEMENT, 'gable', lib)))).toEqual(things(doc));
    const crate = things(doc)[0]!;
    const aside = { ...crate, position: [crate.position[0] + 1, 0, crate.position[2]] as [number, number, number] };
    expect(things(run(doc, { kind: 'updateEntities', before: [crate], after: [aside] }))[0]).toEqual(aside);
  });
});

describe('what a structure can\'t hold is refused as it is placed', () => {
  const crate = (i: number): MapEntity => ({ id: `crate${i}`, kind: 'prop', model: 'prop.cargo_wooden_crate', position: [i % 20, 0, Math.floor(i / 20)], yaw: 0, scale: 1, solid: true, tint: null }) as never;
  const entity = (e: object): EditCommand => ({ kind: 'addEntities', entities: [{ id: 'e1', position: [10, 0, 10], ...e } as never] });
  const fixed = [...lib.pieces.values()].find((d) => !d.building)!;
  const path = { id: 'path1', kind: 'road', points: [[0, 0, 0], [8, 0, 0]], width: 4 };
  const ground = (f: (t: TerrainData) => TerrainData): EditCommand => { const before = designerMap(null).doc.terrain!; return { kind: 'setTerrain', before, after: f(before) }; };
  const strays: Record<string, EditCommand> = {
    'a floor tile': { kind: 'addTiles', tiles: [{ id: 't1', tile: 'core.room', x: 4, y: 4, z: 0, rotation: 0 }] },
    'a pickup': entity({ kind: 'pickup', item: 'core.health_small', respawnSeconds: null }),
    'a ladder': entity({ kind: 'ladder', yaw: 0, height: 4 }),
    'a second spawn': entity({ kind: 'spawn', yaw: 0, faction: null }),
    'a fixed set piece': { kind: 'addSetPieces', setPieces: [{ id: 'f1', piece: fixed.id, x: 4, y: 4, z: 0, rotation: 0, mirror: false }] },
    'a path': { kind: 'setPaths', before: null, after: [path as never] },
    'a prop with a pickup (one paste)': { kind: 'batch', commands: [{ kind: 'addEntities', entities: [crate(1)] }, entity({ kind: 'pickup', item: 'core.health_small', respawnSeconds: null })] },
    'a bot hint': { kind: 'setBotHints', before: null, after: [{ id: 'h1', kind: 'spot', position: [1, 0, 1] } as never] },
    'a note': { kind: 'setNotes', before: null, after: [{ id: 'n1', position: [1, 0, 1], text: 'here' } as never] },
    // (Changes to what is the map's, not placed: the scratch ground and the Map card, still reached with T, Shift+B and Ctrl+K.)
    'the ground sculpted': ground((t) => ({ ...t, heights: t.heights.map((h, i) => (i ? h : h + 1)) })),
    'the ground painted': ground((t) => ({ ...t, grounds: ['core.pbr_grass'], materials: t.materials.map(() => 1) })),
    'the time of day': { kind: 'setTimeOfDay', before: null, after: 22 },
    'the weather': { kind: 'setWeather', before: null, after: { fall: 'rain' } as never },
    'the theme': { kind: 'setTheme', before: 'core.modern', after: 'core.medieval' },
    'the name of the map': { kind: 'setMetadata', before: { name: 'Structure' }, after: { name: 'Harbour' } },
  };

  it.each(Object.keys(strays))('%s', (what) => {
    for (const { doc } of [designerMap(gatehouse()), designerMap(null)]) expect(() => withDesignJoined(doc, strays[what]!, lib)).toThrow('a structure holds only its parts, props and lights; anything else goes on the map');
  });

  it('an edit that changes nothing of the map goes through, and so do a group of props and a style of your own', () => {
    const { doc } = designerMap(gatehouse());
    const two = run(doc, { kind: 'addEntities', entities: [crate(1), crate(2)] });
    expect(run(two, { kind: 'batch', commands: [{ kind: 'removeTiles', tiles: [] }, { kind: 'setTerrain', before: two.terrain, after: structuredClone(two.terrain) }] })).toEqual(two);
    expect(run(two, { kind: 'setGroups', before: null, after: [{ id: 'g1', members: ['crate1', 'crate2'] } as never] }).groups).toHaveLength(1);
    expect(run(two, { kind: 'setLookDefs', before: null, after: [{ id: 'my_brick', displayName: 'Brick', roles: {} }] }).lookDefs).toHaveLength(1);
  });

  it('props and lights go in, 256 of them at most; more can always be taken away', () => {
    const { doc } = designerMap(gatehouse());
    const lamp = entity({ kind: 'light', color: '#ffffff', intensity: 1, range: 6 });
    const with2 = run(doc, lamp);
    const full = run(with2, { kind: 'addEntities', entities: Array.from({ length: 254 }, (_, i) => crate(i)) });
    expect(designedStructure(full, lib)!.building.things).toHaveLength(256);
    expect(() => withDesignJoined(full, { kind: 'addEntities', entities: [crate(300)] }, lib)).toThrow('a structure holds at most 256 props and lights');
    expect(designedStructure(run(full, { kind: 'removeEntities', entities: [crate(3)] }), lib)!.building.things).toHaveLength(255);
  });

  /** Where the map is solid, on a half-metre grid at five heights (its floors, walls, over its doors, its roof): the same shape, however its parts are cut. */
  const solid = (doc: MapDocument): string[] => {
    const at = new Set<string>();
    const steps = (lo: number, hi: number) => Array.from({ length: Math.max(0, Math.floor((hi - 0.1) * 2) - Math.ceil((lo - 0.1) * 2) + 1) }, (_, i) => (Math.ceil((lo - 0.1) * 2) + i) / 2 + 0.1);
    for (const { min, max } of blockBoxes(expandSetPieces(doc, lib).map))
      for (const y of [-0.3, 1, 2.9, 3.7, 4.2]) if (min[1] < y && y < max[1]) for (const x of steps(min[0], max[0])) for (const z of steps(min[2], max[2])) at.add(`${x.toFixed(1)} ${y} ${z.toFixed(1)}`);
    return [...at].sort();
  };

  const HUT = {
    roof: 'flat',
    storeys: [{ z: 0, bays: ['0,0', '1,0', '2,0', '2,1'], edges: { '1,0:S': 'door' } }],
    things: [...GATEHOUSE.things!, { kind: 'light', position: [-1, 3, -3], yaw: 0.5, color: '#ffffff', intensity: 1, range: 6 }],
    rev: 4,
    thumb: { yaw: 1, pitch: 0.4 },
  } as BuildingData;
  /** A Hut copied off a map (Ctrl+C) where it stands turned, and mirrored. */
  const copied = (rotation: 0 | 1 | 2 | 3, mirror: boolean) => {
    const hut = { ...buildingDefinition('local.hut', 'Hut', HUT), category: 'My structures' } as Built;
    const town = { ...newMapDocument('Town'), setPieceDefs: [hut] };
    const map = applyCommand(town, ok(placeStructureCommand(town, hut, { x: 2, y: 2, rotation, seat: { mode: 'free' }, ground: 'none', datum: 0 }, lib)).command);
    const id = map.setPieces!.at(-1)!.id;
    return ok(copySelection(mirror ? applyCommand(map, ok(mirrorSetPieceCommand(map, id, undefined, lib))) : map, { tiles: [], entities: [], setPieces: [id] }, undefined, lib));
  };
  const pasted = (doc: MapDocument, clip: ReturnType<typeof copied>) => ok(pasteCommand(doc, clip, [5, 5], 0, undefined, lib)).command;

  it('a structure pasted there joins with its props and lights, each where it stood against its walls', () => {
    for (const [rotation, mirror] of [[0, false], [1, false], [2, false], [3, false], [0, true], [3, true]] as const) {
      const clip = copied(rotation, mirror);
      // (Mirrored, only as the structure itself: see below.)
      for (const start of [designerMap(null).doc, ...(mirror ? [] : [designerMap(gatehouse()).doc])]) {
        const paste = pasted(start, clip);
        const drawn = expandSetPieces(applyCommand(start, paste), lib).map.entities;
        const things = (list: readonly MapEntity[]) => list.flatMap((e) => (e.kind === 'prop' || e.kind === 'light' ? [[e.kind, ...e.position, 'yaw' in e ? (e.yaw ?? 0) : 0].map((v) => (typeof v === 'number' ? v.toFixed(3) : v)).join(' ')] : [])).sort();
        const after = run(start, paste);
        expect(after.setPieces, `turn ${rotation} ${mirror}`).toHaveLength(1);
        expect(new Set(after.entities.map((e) => e.id)).size).toBe(after.entities.length);
        expect(things(after.entities)).toEqual(things(drawn));
        expect(solid(after), `turn ${rotation} ${mirror}`).toEqual(solid(applyCommand(start, paste)));
        const saved = designedStructure(after, lib)!.building;
        expect(saved.things).toHaveLength(things(drawn).length);
        expect([saved.rev, saved.thumb]).toEqual([undefined, undefined]);
      }
    }
  });
});

describe('a mirrored structure in the designer', () => {
  // Joined, it came out unmirrored, half of it somewhere else (main until 2026-12-22): a room drawn after M turned the house over.
  const MIRRORED = 'a mirrored structure takes no more parts; mirror it back first (M)';
  // (A room, as every Build tool, says it on its card already: mirroredTools.test.ts.)
  it('takes no more rooms until it is mirrored back', () => {
    const { doc } = designerMap(gatehouse());
    const turned = applyCommand(doc, ok(mirrorSetPieceCommand(doc, DESIGN_PLACEMENT, undefined, lib)));
    const room = { x0: 20, y0: 0, x1: 21, y1: 1 };
    expect(roomCommand(turned, room, 0, 'room', lib)).toEqual({ error: 'the Gatehouse is mirrored, and no Build tool works on a mirrored building: select it and press M to turn it back' });
    const back = applyCommand(turned, ok(mirrorSetPieceCommand(turned, DESIGN_PLACEMENT, undefined, lib)));
    expect(designedBuilding(run(back, roomCommand(back, room, 0, 'room', lib)), lib)!.def.building.storeys.find((s) => s.z === 0)!.bays).toHaveLength(10);
  });

  it('is not joined when pasted beside another', () => {
    const { doc } = designerMap(gatehouse());
    const map = mapWithCopies();
    const id = map.setPieces![1]!.id;
    const clip = ok(copySelection(applyCommand(map, ok(mirrorSetPieceCommand(map, id, undefined, lib))), { tiles: [], entities: [], setPieces: [id] }, undefined, lib));
    const free = { ...clip, setPieceDefs: clip.setPieceDefs.map((d) => ({ ...d, id: 'local.other' })), setPieces: clip.setPieces.map((p) => ({ ...p, piece: 'local.other' })) };
    expect(() => run(doc, pasteCommand(doc, free, [5, 5], 0, undefined, lib))).toThrow(MIRRORED);
  });
});

describe('a plinth and a basement in the designer', () => {
  // Joined, the structure refused every step after that, or lost its plinth without a word (main until 2026-12-22).
  const REFUSED = 'A building on a plinth has no basement: set its Plinth to None first (the building card)';
  const hall = { x0: 1, y0: 1, x1: 3, y1: 3 };
  /** A room of 3 × 3 bays, alone in the designer. */
  const drawn = (level: number): MapDocument => {
    const { doc } = designerMap(null);
    return run(doc, roomCommand(doc, hall, level, 'room', lib));
  };
  const raise = (doc: MapDocument) => plinthCommand(doc, doc.setPieces![0]!.id, 1, lib);

  it('a room drawn apart under Ground, and a building with a basement pasted beside: refused in words', () => {
    const low = drawn(0);
    const doc = run(low, raise(low));
    expect(() => run(doc, roomCommand(doc, { x0: 7, y0: 1, x1: 8, y1: 2 }, -1, 'room', lib))).toThrow(REFUSED);
    const map = mapWithCopies();
    const clip = ok(copySelection(map, { tiles: [], entities: [], setPieces: [map.setPieces![0]!.id] }, undefined, lib));
    // (Pasted on the Basement: a copy's lowest storey goes on the level you are on.)
    expect(() => run(doc, pasteCommand(doc, clip, [3, 3], -1, undefined, lib))).toThrow(REFUSED);
    // With its Plinth at None, both go in.
    const flat = run(doc, plinthCommand(doc, doc.setPieces![0]!.id, null, lib));
    for (const next of [roomCommand(flat, { x0: 7, y0: 1, x1: 8, y1: 2 }, -1, 'room', lib), pasteCommand(flat, clip, [3, 3], -1, undefined, lib)]) {
      expect(designedBuilding(run(flat, next), lib)!.def.building.storeys.map((s) => s.z)).toEqual([-1, 0]);
    }
  });

  it('a building on a plinth pasted beside a structure with a basement: refused in words', () => {
    const town = applyCommand(newMapDocument('Town'), ok(roomCommand(newMapDocument('Town'), { x0: 9, y0: 9, x1: 10, y1: 10 }, 0, 'room', lib)).command);
    const map = applyCommand(town, ok(raise(town)).command);
    const clip = ok(copySelection(map, { tiles: [], entities: [], setPieces: [map.setPieces![0]!.id] }, undefined, lib));
    const { doc } = designerMap(gatehouse());
    expect(() => run(doc, pasteCommand(doc, clip, [5, 5], 0, undefined, lib))).toThrow(REFUSED);
  });

  it('a building on a plinth pasted beside a structure without one: all of it stands on it, and Save keeps it', () => {
    // (The town's second building: a clip and the designer can't both hold a `local.building_1`.)
    const town = [{ x0: 20, y0: 9, x1: 21, y1: 10 }, { x0: 9, y0: 9, x1: 10, y1: 10 }].reduce((d, r) => applyCommand(d, ok(roomCommand(d, r, 0, 'room', lib)).command), newMapDocument('Town'));
    const id = town.setPieces![1]!.id;
    const clips = [town, applyCommand(town, ok(plinthCommand(town, id, 1, lib)).command)].map((map) => ok(copySelection(map, { tiles: [], entities: [], setPieces: [id] }, undefined, lib)));
    const low = drawn(0);
    // (Pasted on a plinth, or the structure on one already: all in the designer is one structure, a room between them or not.)
    for (const [doc, clip] of [[low, clips[1]!], [run(low, raise(low)), clips[0]!]] as const) {
      const both = run(doc, pasteCommand(doc, clip, [3, 0], 0, undefined, lib));
      for (const [after, bays] of [[both, 13], [run(both, roomCommand(both, { x0: 4, y0: 1, x1: 5, y1: 1 }, 0, 'room', lib)), 15]] as const) {
        const b = designedBuilding(after, lib)!;
        expect([b.def.building.plinth, structureDatum(b.placement), b.def.building.storeys.map((s) => s.bays.length)]).toEqual([1, 1, [bays]]);
        expect(designedStructure(after, lib)!.building.plinth).toBe(1);
      }
    }
  });

  it('a room on the Basement alone is one too, by Save: no plinth under it', () => {
    const doc = drawn(-1);
    expect(() => run(doc, raise(doc))).toThrow('a building with a basement can’t stand on a plinth');
    // (On the map its own floor is its ground storey.)
    const map = newMapDocument('Town');
    const low = applyCommand(map, ok(roomCommand(map, hall, -1, 'room', lib)).command);
    expect(applyCommand(low, ok(raise(low)).command).setPieceDefs![0]!.building!.plinth).toBe(1);
  });
});

describe('a structure on a plinth in the designer', () => {
  // A plinth given there: the copies on the map kept their floor and its base went into the ground, the props in it
  // stayed under the raised floor, and one put on that floor by hand floated as high on every copy. Given from the
  // map's card, a crate in front of the house went up into the air with the floor (both on main until 2026-12-23).
  const THINGS = [
    { kind: 'prop', model: 'prop.cargo_wooden_crate', position: [5, 0, 1.25], yaw: 0, scale: 1, solid: true, tint: null },
    { kind: 'light', position: [-2, 2.75, 2.5], yaw: 0, color: '#fff1d6', intensity: 1, range: 10, fixture: 'ceiling' },
    // In front of its south wall, and on that wall's outer face.
    { kind: 'prop', model: 'prop.cargo_wooden_crate', position: [6, 0, -7], yaw: 0, scale: 1, solid: true, tint: null },
    { kind: 'light', position: [6, 2.5, -4.4], yaw: 0, color: '#fff1d6', intensity: 1, range: 10, fixture: 'wall' },
  ] as never[];
  const HOUSE: BuildingData = { roof: 'flat', storeys: [{ z: 0, bays: ['0,1', '1,1', '2,1', '0,0', '1,0', '2,0'], edges: { '1,0:S': 'door' } }], rev: 1 };
  /** The house as made on that plinth: what stands outside stands on the ground, the plinth lower than its floor. */
  const house = (plinth = 0, rev = 1): Built => {
    const things = (THINGS as { position: number[] }[]).map((t, i) => (i === 2 ? { ...t, position: [6, -plinth || 0, -7] } : t)) as never[];
    return { ...buildingDefinition('local.house', 'House', { ...HOUSE, things, ...(plinth ? { plinth } : {}), rev }), category: 'My structures' } as Built;
  };
  /** A hillside with four copies: one Snapped, one Free on Ground, one Free 2.35 m up and mirrored, one as drawn (no seat). */
  const hill = (def: Built): MapDocument => {
    const flat = newTerrain(160, 2, [0, 0]);
    const empty = newMapDocument('Hill');
    const base: MapDocument = { ...empty, classicStructure: { ...empty.classicStructure, tiles: [] }, entities: [], terrain: { ...flat, heights: flat.heights.map((_, i) => (i % flat.cols) * 4) }, setPieceDefs: [def], setPieces: [] };
    const free = { mode: 'free' } as const;
    const floor = def.building.plinth ?? 0;
    const put = (doc: MapDocument, x: number, seat: { mode: 'snap'; at: 'average' } | { mode: 'free' }, datum: number) => applyCommand(doc, ok(placeStructureCommand(doc, def, { x, y: 0, rotation: 0, seat, ground: 'cut', datum }, lib)).command);
    const three = put(put(put(base, -8, { mode: 'snap', at: 'average' }, 0), -4, free, floor), 0, free, 2.35 + floor);
    return { ...three, setPieces: [...three.setPieces!.map((q, i) => (i === 2 ? { ...q, mirror: true } : q)), { id: 'as_drawn', piece: def.id, x: 4, y: 0, z: 0, rotation: 0, mirror: false, ...(floor ? { lift: floor } : {}) }] };
  };
  const heights = (doc: MapDocument) => doc.setPieces!.map((q) => +structureDatum(q).toFixed(2));
  /** How high the props and lights of each copy (in the designer: of the structure) stand: the crate outside over the ground there, the rest over its floor. */
  const stood = (doc: MapDocument) => {
    const { map, partOf } = expandSetPieces(doc, lib);
    return doc.setPieces!.map((q) => {
      const plinth = doc.setPieceDefs!.find((d) => d.id === q.piece)!.building!.plinth ?? 0;
      return map.entities.filter((e) => (e.kind === 'prop' || e.kind === 'light') && (partOf.get(e.id) ?? doc.setPieces![0]!.id) === q.id).map((e, i) => Math.round((e.position[1] - structureDatum(q) + (i % 4 === 2 ? plinth : 0)) * 1000) / 1000 + 0);
    });
  };
  const AS_MADE = [0, 2.75, 0, 2.5];
  const plinth = (doc: MapDocument, h: number | null) => run(doc, plinthCommand(doc, DESIGN_PLACEMENT, h, lib));
  const save = (map: MapDocument, start: DesignPlace, doc: MapDocument, prev: Built) => {
    const d = designedStructure(doc, lib)!;
    return applyCommand(map, saveStructureCommand(map, d, { id: prev.id, displayName: prev.displayName, prev, moved: movedInFrame(start, d) }).command);
  };

  it.each([[0, 0.5], [0.5, 1.5], [1, 0]])('from %s to %s m there and saved: every copy comes up or down by it, as from the card on the map', (from, to) => {
    const def = house(from);
    const map = hill(def);
    const start = designerMap(def, { map });
    const after = save(map, start, plinth(start.doc, to || null), def);
    const card = applyCommand(map, ok(plinthCommand(map, map.setPieces![0]!.id, to || null, lib)).command);
    for (const doc of [after, card]) {
      expect(doc.setPieceDefs![0]!.building!.plinth ?? 0).toBe(to);
      expect(heights(doc).map((h, i) => +(h - heights(map)[i]!).toFixed(2))).toEqual(Array(4).fill(to - from));
      expect(stood(doc)).toEqual(Array(4).fill(AS_MADE));
    }
    expect(after.setPieces).toEqual(card.setPieces);
    expect(after.setPieceDefs![0]!.building!.things).toEqual(card.setPieceDefs![0]!.building!.things);
  });

  it('its props and lights stand as they stood all along: in the designer, on every copy, opened again, and after Undo', () => {
    const def = house();
    const map = hill(def);
    expect(stood(map)).toEqual(Array(4).fill(AS_MADE));
    const start = designerMap(def, { map });
    const history = new EditHistory(start.doc);
    history.execute('Building plinth', withDesignJoined(start.doc, ok(plinthCommand(start.doc, DESIGN_PLACEMENT, 0.75, lib)).command, lib));
    expect(stood(history.doc)).toEqual([AS_MADE]);
    const after = save(map, start, history.doc, def);
    expect(stood(after)).toEqual(Array(4).fill(AS_MADE));
    // Opened again it stands on its plinth, its things with it; saved untouched, nothing on the map moves.
    const next = after.setPieceDefs![0]! as Built;
    const again = designerMap(next, { map: after });
    expect([structureDatum(again.doc.setPieces![0]!), stood(again.doc)]).toEqual([0.75, [AS_MADE]]);
    const same = save(after, again, again.doc, next);
    expect([same.setPieces, same.setPieceDefs![0]!.building!.things]).toEqual([after.setPieces, next.building.things]);
    history.undo();
    expect(history.doc).toEqual(start.doc);
  });

  it('a crate put on the raised floor stands on the floor of every copy, also when the structure was turned or mirrored there', () => {
    const def = house();
    const map = hill(def);
    const start = designerMap(def, { map });
    const raised = plinth(start.doc, 1);
    const p = raised.setPieces![0]!;
    const crate: MapEntity = { id: 'crate', kind: 'prop', model: 'prop.cargo_wooden_crate', position: placePoint(p, raised.setPieceDefs![0]!, [2, 0, 2]), yaw: 0, scale: 1, solid: true, tint: null };
    expect(crate.position[1]).toBe(1);
    const furnished = run(raised, { kind: 'addEntities', entities: [crate] });
    const turned = run(furnished, rotateSetPieceCommand(furnished, DESIGN_PLACEMENT, 1, undefined, lib));
    for (const doc of [furnished, turned, run(turned, mirrorSetPieceCommand(turned, DESIGN_PLACEMENT, undefined, lib))]) {
      expect(stood(doc)).toEqual([[...AS_MADE, 0]]);
      expect(stood(save(map, start, doc, def))).toEqual(Array(4).fill([...AS_MADE, 0]));
    }
  });

  it('two structures joined there, one of them on a plinth: the props of both stand on the floor they share, or on the ground', () => {
    for (const [mine, theirs] of [[0, 1], [1, 0], [0.5, 1]] as const) {
      const map = hill({ ...house(theirs), id: 'local.other' });
      for (const q of map.setPieces!.filter((x) => !x.mirror)) {
        const name = `${mine} and ${theirs}, ${q.id}`;
        const { doc } = designerMap(house(mine));
        const clip = ok(copySelection(map, { tiles: [], entities: [], setPieces: [q.id] }, undefined, lib));
        const both = run(doc, pasteCommand(doc, clip, [4, 0], 0, undefined, lib));
        expect(both.setPieces, name).toHaveLength(1);
        expect(stood(both), name).toEqual([[...AS_MADE, ...AS_MADE]]);
        // Alone in an empty designer it stands as it did on its copy.
        const { doc: empty } = designerMap(null);
        const alone = run(empty, pasteCommand(empty, clip, [0, 0], 0, undefined, lib));
        expect(stood(alone), name).toEqual([AS_MADE]);
        expect(designedStructure(alone, lib)!.building.things!.map((t) => +t.position[1].toFixed(3) + 0), name).toEqual([0, 2.75, 0 - theirs, 2.5]);
      }
    }
  });

  it('what goes up with the floor, and what stays on the ground', () => {
    const def = { ...buildingDefinition('local.house', 'House', { roof: 'flat', storeys: [{ z: 0, bays: ['1,1', '2,1'], noFloor: ['2,1'] }, { z: 1, bays: ['1,1', '1,2'] }] }), category: 'My structures' } as Built;
    const at = (position: [number, number, number]) => onGroundOutside(def.building, position);
    // On its floor, by its wall, on its first floor, on the balcony, under the balcony's slab, on its outer wall, on its roof.
    for (const p of [[2, 0, 2], [0.4, 1, 3.6], [2, 4, 2], [2, 4, 6], [2, 3.4, 6], [-0.4, 2.2, 2], [2, 8.2, 2]] as [number, number, number][]) expect(at(p), `${p}`).toBe(false);
    // In the bay without a floor, under the balcony, beside the wall, a crate on that crate, a street lamp's light.
    for (const p of [[6, 0, 2], [2, 0, 6], [-0.6, 0, 2], [-0.6, 1, 2], [-6, 4.5, 2], [2, -0.5, -7]] as [number, number, number][]) expect(at(p), `${p}`).toBe(true);
  });

  it('Update to rev N, the newer one on another plinth: the copies come up by the difference', () => {
    const map = hill(house(0.5));
    const after = applyCommand(map, ok(updateStructureCommand(map, house(1.25, 2))));
    expect(heights(after).map((h, i) => +(h - heights(map)[i]!).toFixed(2))).toEqual([0.75, 0.75, 0.75, 0.75]);
    expect(stood(after)).toEqual(Array(4).fill(AS_MADE));
  });
});

describe('what the designer offers goes in', () => {
  it('every preset as a building (its loose blocks stay out), every light as a light', () => {
    const { doc } = designerMap(gatehouse());
    let loose = 0;
    for (const t of presetTiles()) {
      const r = ok(placePresetCommand(doc, t.id, 6, 6, 0, 0, undefined, lib, true));
      const after = run(doc, r);
      expect(after.setPieces, t.id).toHaveLength(1);
      expect(after.entities.length, t.id).toBe(doc.entities.length);
      const onMap = applyCommand(doc, ok(placePresetCommand(doc, t.id, 6, 6, 0, 0, undefined, lib)).command);
      expect(onMap.entities.length - doc.entities.length, t.id).toBe(r.without);
      loose += r.without;
    }
    expect(loose).toBeGreaterThan(5);
    const lights = SCENARIO_PALETTE.filter((e) => e.key.startsWith('light:'));
    expect(lights.length).toBeGreaterThan(5);
    for (const { key } of lights) expect(designedStructure(run(doc, { kind: 'addEntities', entities: newScenarioEntities(key, [1, 2, 1], 0, doc) }), lib)!.building.things!.length, key).toBeGreaterThan(1);
  });
});

describe('Test structure', () => {
  it('starts you just outside the first outer door, facing in', () => {
    const { doc, origin } = designerMap(gatehouse());
    const s = designTestStart(doc, lib);
    // The door is on bay 1,0's south side: the bay's middle at frame x 2, z -2; 5 m south of it.
    expect(s.pos[0]).toBeCloseTo(origin[0] + 2, 5);
    expect(s.pos[2]).toBeCloseTo(origin[1] - 2 - 5, 5);
    expect(s.yaw).toBeCloseTo(0, 5);
  });

  it('and does when the structure was turned or mirrored there (R, M)', () => {
    for (const mirror of [false, true]) {
      for (const rotation of [0, 1, 2, 3] as const) {
        let { doc } = designerMap(gatehouse());
        if (rotation) doc = run(doc, rotateSetPieceCommand(doc, DESIGN_PLACEMENT, rotation, undefined, lib));
        if (mirror) doc = run(doc, mirrorSetPieceCommand(doc, DESIGN_PLACEMENT, undefined, lib));
        const s = designTestStart(doc, lib);
        const name = `${rotation * 90}°${mirror ? ', mirrored' : ''}`;
        // Straight ahead through the door, at the height of a chest, nothing solid for 6 m; a step to either side there is wall.
        const walls = blockBoxes(expandSetPieces(doc, lib).map);
        const solid = (ahead: number, aside: number) => {
          const [x, y, z] = [s.pos[0] + Math.sin(s.yaw) * ahead + Math.cos(s.yaw) * aside, 1.2, s.pos[2] + Math.cos(s.yaw) * ahead - Math.sin(s.yaw) * aside];
          return walls.some((w) => {
            const [dx, dz, c, n] = [x - (w.min[0] + w.max[0]) / 2, z - (w.min[2] + w.max[2]) / 2, Math.cos(w.yaw ?? 0), Math.sin(w.yaw ?? 0)];
            return y > w.min[1] && y < w.max[1] && Math.abs(dx * c - dz * n) < (w.max[0] - w.min[0]) / 2 && Math.abs(dx * n + dz * c) < (w.max[2] - w.min[2]) / 2;
          });
        };
        const steps = Array.from({ length: 61 }, (_, i) => i / 10);
        expect(steps.some((d) => solid(d, 0)), `${name}: the way in is free`).toBe(false);
        for (const aside of [-1.6, 1.6]) expect(steps.some((d) => solid(d, aside)), `${name}: wall beside the door`).toBe(true);
      }
    }
  });
});

describe('the look its copies kept ("Keep current look") is the structure\'s in the designer, and stays with its parts', () => {
  const HOUSE: BuildingData = { roof: 'flat', storeys: [{ z: 0, bays: ['0,0', '1,0', '2,0', '0,1', '1,1', '2,1'], edges: { '1,0:S': 'door' } }], rev: 2 };
  const house = (): Built => ({ ...buildingDefinition('local.house', 'House', HOUSE), category: 'My structures' }) as Built;
  /** Three copies (one turned, one mirrored) in a theme they follow; the theme changed and their look kept: by part number, or the theme's style where it has one. */
  const kept = (from = 'core.prototype', to = 'core.tomb'): MapDocument => {
    const d = newMapDocument('Kept');
    let doc: MapDocument = { ...d, classicStructure: { ...d.classicStructure, tiles: [], theme: from }, entities: [], terrain: { ...newTerrain(160, 2), baseY: -0.15 }, setPieceDefs: [house()] };
    for (const [x, rotation] of [[-8, 0], [0, 1], [8, 0]] as const) {
      doc = applyCommand(doc, ok(placeStructureCommand(doc, doc.setPieceDefs![0]!, { x, y: 0, rotation, seat: { mode: 'free' }, ground: 'none', datum: 0 }, lib)).command);
    }
    doc = applyCommand(doc, ok(mirrorSetPieceCommand(doc, doc.setPieces![2]!.id, undefined, lib)));
    expect(doc.setPieces!.map((p) => [p.rotation, p.mirror])).toEqual([[0, false], [1, false], [0, true]]);
    doc = applyCommand(doc, keepCurrentLookCommand(doc, lib, to).command);
    // (What this is about: every copy holds paint of its own, or the style.)
    expect(doc.setPieces!.every((p) => p.pack || Object.keys(p.overrides?.paint ?? {}).length > 10)).toBe(true);
    return doc;
  };
  /** Every block a copy draws: where it stands and its size, and the look it wears. */
  const looks = (doc: MapDocument): Map<string, string> =>
    new Map(expandSetPieces(doc, lib).map.entities.flatMap((e) => (e.kind === 'block' && e.id.startsWith('sp_') ? [[JSON.stringify([e.position.map((v) => Math.round(v * 100) / 100 + 0), e.size.map((v) => Math.round(v * 100) / 100)]), JSON.stringify([e.material ?? null, e.tint ?? null])] as const] : [])));
  /** The copies that hold paint or a left-out part by a part's number. (By address, v80, it stays with the copy it is on.) */
  const byNumber = (doc: MapDocument) => doc.setPieces!.filter((p) => [...Object.keys(p.overrides?.paint ?? {}), ...(p.overrides?.hide ?? [])].some((at) => !isAddress(at))).length;
  /** The parts still standing where they did, and those of them that wear another look. */
  const compare = (was: MapDocument, now: MapDocument) => {
    const after = looks(now);
    const still = [...looks(was)].filter(([at]) => after.has(at));
    return { still: still.length, other: still.filter(([at, look]) => after.get(at) !== look).length };
  };
  const anchor = (doc: MapDocument): [number, number] => {
    const p = doc.setPieces![0]!;
    return [p.x * 2 + (p.bay?.[0] ?? 0), p.y * 2 + (p.bay?.[1] ?? 0)];
  };
  /** The structure opened in the designer from the map, changed there and saved. */
  const designed = (map: MapDocument, change: (doc: MapDocument) => MapDocument) => {
    const def = map.setPieceDefs![0]! as Built;
    const start = designerMap(def, { theme: map.classicStructure.theme, map });
    const there = change(start.doc);
    const d = designedStructure(there, lib)!;
    const s = saveStructureCommand(map, d, { id: def.id, displayName: def.displayName, prev: def, moved: movedInFrame(start, d) });
    return { opened: start.doc, designed: there, s, after: applyCommand(map, s.command) };
  };

  it('the designer shows it, and Save leaves it on every part that stays, on every copy', () => {
    const map = kept();
    const changes: [string, number, (doc: MapDocument) => MapDocument][] = [
      ['nothing', 72, (doc) => doc],
      ['a door', 60, (doc) => run(doc, openingCommand(doc, { bay: anchor(doc), side: 'S' }, 0, 'door', false, lib))],
      ['a room to the west', 40, (doc) => run(doc, roomCommand(doc, { x0: anchor(doc)[0] - 2, y0: anchor(doc)[1], x1: anchor(doc)[0] - 1, y1: anchor(doc)[1] }, 0, 'room', lib))],
      ['a room to the south', 40, (doc) => run(doc, roomCommand(doc, { x0: anchor(doc)[0], y0: anchor(doc)[1] - 2, x1: anchor(doc)[0], y1: anchor(doc)[1] - 1 }, 0, 'room', lib))],
      ['a gable roof', 40, (doc) => run(doc, setRoofCommand(doc, doc.setPieces![0]!.id, 'gable', lib))],
    ];
    for (const [name, least, change] of changes) {
      const r = designed(map, change);
      expect(new Set([...looks(r.opened).values()]), `${name}: the looks in the designer`).toEqual(new Set([...looks(map).values()]));
      const c = compare(map, r.after);
      expect(c.other, `${name}: parts in another look`).toBe(0);
      expect(c.still, `${name}: parts that stay`).toBeGreaterThanOrEqual(least);
      expect(byNumber(r.after), `${name}: copies still holding paint by number`).toBe(0);
      // One undo step brings the map back as it was, the numbers too.
      expect(applyCommand(r.after, invertCommand(r.s.command)).setPieces, `${name}: undone`).toEqual(map.setPieces);
    }
  });

  it('what is painted in the designer shows on every copy, over the look that was kept', () => {
    const map = kept();
    const RED = { material: 'core.pbr_brick_red', tint: '#123456' };
    const r = designed(map, (doc) => {
      const b = designedBuilding(doc, lib)!;
      const index = b.def.parts.findIndex((x) => x.kind === 'block' && x.size[1] > 3);
      const drawn = expandSetPieces(doc, lib).map.entities.find((e) => e.id === `sp_${b.placement.id}_${index}`) as Extract<MapEntity, { kind: 'block' }>;
      return run(doc, structurePaintCommand(doc, { kind: 'part', placement: b.placement, def: b.def, index, slot: null, drawn }, RED, 'surface', 'part'));
    });
    const red = [...looks(r.after).values()].filter((l) => l === JSON.stringify([RED.material, RED.tint])).length;
    expect(red).toBeGreaterThanOrEqual(3);
    expect(red % 3).toBe(0);
  });

  const colours = (doc: MapDocument) => new Set([...looks(doc).values()]);
  /** The trim of the pieces on the map: how many boxes, and what they wear. */
  const trim = (doc: MapDocument) => ((expandSetPieces(doc, lib).map as MapDocument & PlayedTrim).setPieceTrim ?? []).map((t) => t.surface?.material ?? '').sort();
  const style = (doc: MapDocument, pack: string, storey?: number) =>
    run(doc, dressBuildingCommand(doc, doc.setPieces![0]!.id, storey === undefined ? { style: pack } : { storeys: { [storey]: pack } }, lib));

  it('a style kept is the structure\'s own there: its look and trim are the map\'s, and Save leaves every copy as it was', () => {
    const map = kept('core.castle', 'core.neon');
    expect(map.setPieces!.map((p) => [p.pack, p.overrides])).toEqual([['collegiate', undefined], ['collegiate', undefined], ['collegiate', undefined]]);
    const r = designed(map, (doc) => doc);
    expect(designedBuilding(r.opened, lib)!.def.building.style).toBe('collegiate');
    expect(colours(r.opened)).toEqual(colours(map));
    expect(trim(r.opened).length).toBeGreaterThan(8);
    expect(trim(r.opened).length * 3).toBe(trim(map).length);
    expect(looks(r.after)).toEqual(looks(map));
    expect(trim(r.after)).toEqual(trim(map));
    expect(r.after.setPieces!.some((p) => p.pack)).toBe(false);
    expect(applyCommand(r.after, invertCommand(r.s.command)).setPieces).toEqual(map.setPieces);
  });

  it('what is chosen in the designer goes to every copy: a style, a storey\'s, Materials; whatever each held of its own', () => {
    const BRICK = { material: 'core.pbr_brick_red', tint: '#123456' };
    const materials = (doc: MapDocument) => run(doc, dressBuildingCommand(doc, doc.setPieces![0]!.id, { roles: { stone: BRICK } }, lib));
    for (const [from, to] of [['core.castle', 'core.neon'], ['core.prototype', 'core.tomb']] as const) {
      const map = kept(from, to);
      for (const [name, change] of [['a style', (doc: MapDocument) => style(doc, 'imperial')], ['a storey\'s style', (doc: MapDocument) => style(doc, 'imperial', 0)], ['Materials', materials]] as const) {
        const r = designed(map, change);
        expect(colours(r.after), `${from}, ${name}`).toEqual(colours(r.designed));
        expect(trim(r.after).length, `${from}, ${name}: trim`).toBe(3 * trim(r.designed).length);
      }
    }
    // (An older map: the structure has a style, its copies another one over it. The structure's own chosen there shows on them.)
    const old = kept('core.castle', 'core.neon');
    const under: MapDocument = { ...old, setPieceDefs: old.setPieceDefs!.map((d) => ({ ...d, building: { ...d.building!, style: 'imperial' } })) };
    const back = designed(under, (doc) => style(doc, 'imperial'));
    expect(colours(back.opened)).toEqual(colours(under));
    expect(colours(back.after)).toEqual(colours(back.designed));
    expect(colours(back.after)).not.toEqual(colours(under));
    // One more copy, placed after the theme changed: it is in the new theme's look, the others in the one they kept.
    const three = kept('core.castle', 'core.neon');
    const four = applyCommand(three, ok(placeStructureCommand(three, three.setPieceDefs![0]!, { x: 16, y: 0, rotation: 0, seat: { mode: 'free' }, ground: 'none', datum: 0 }, lib)).command);
    const same = designed(four, (doc) => doc);
    expect(looks(same.after)).toEqual(looks(four));
    expect(trim(same.after)).toEqual(trim(four));
    const chosen = designed(four, (doc) => style(doc, 'imperial'));
    expect(colours(chosen.after)).toEqual(colours(chosen.designed));
    expect(trim(chosen.after).length).toBe(4 * trim(chosen.designed).length);
    const bricks = designed(four, materials);
    expect([...looks(bricks.after).values()].filter((l) => l === JSON.stringify([BRICK.material, BRICK.tint])).length).toBe(4 * [...looks(bricks.designed).values()].filter((l) => l === JSON.stringify([BRICK.material, BRICK.tint])).length);
  });

  it('one pasted into an empty designer is saved as it shows', () => {
    const map = kept('core.saloon', 'core.neon');
    const copy = { ...map.setPieces![0]!, id: 'pasted', x: 0, y: 0 };
    const doc = { ...designerMap(null, { theme: 'core.neon' }).doc, setPieceDefs: map.setPieceDefs, setPieces: [copy] } as MapDocument;
    const s = saveStructureCommand(newMapDocument('Other'), designedStructure(doc, lib)!, { id: 'local.saloon', displayName: 'Saloon', prev: null, moved: [0, 0] });
    // (Its posts too: Frontier Dust's are timber, but a copy's own style never changed them.)
    expect([s.def.building.style, s.def.building.posts]).toEqual(['frontier', 'square']);
    const placed = { ...doc, setPieceDefs: [s.def], setPieces: [{ ...copy, piece: s.def.id, pack: undefined }] } as MapDocument;
    expect([...looks(placed).values()].sort()).toEqual([...looks(doc).values()].sort());
  });

  it('Update to rev N: the newer structure, and the look still on its parts', () => {
    const map = kept();
    const newer = { ...house(), ...buildingDefinition('local.house', 'House', { ...HOUSE, storeys: [{ ...HOUSE.storeys[0]!, edges: { '1,0:S': 'door', '0,0:S': 'door', '0,1:N': 'window' } }], rev: 5 }), category: 'My structures' } as Built;
    const cmd = ok(updateStructureCommand(map, newer));
    const after = applyCommand(map, cmd);
    expect([after.setPieceDefs![0]!.building!.rev, after.setPieceDefs![0]!.building!.storeys]).toEqual([5, newer.building.storeys]);
    expect(compare(map, after).other).toBe(0);
    expect(byNumber(after)).toBe(0);
    expect(applyCommand(after, invertCommand(cmd)).setPieces).toEqual(map.setPieces);
  });
});
