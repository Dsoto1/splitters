/**
 * (v68) A building's plinth and porch steps (docs/MAPMAKER_BUILD_TOOL.md "Plinth and porch steps"): the ground floor
 * raised on a base, steps from every way out down to the ground.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  EditHistory,
  MAP_FORMAT_VERSION,
  MapEntity,
  PhysicsWorld,
  applyCommand,
  buildMapGeometry,
  buildingAt,
  buildingChecks,
  buildingDefinition,
  buildingsOn,
  builtInSetPieces,
  checkSetPieceDefinition,
  coplanarOverlaps,
  designedStructure,
  designerMap,
  digBasementCommand,
  dressBuildingCommand,
  expandSetPieces,
  initPhysics,
  loadMap,
  mapBayCentre,
  mapTerrainMesh,
  navLinks,
  newMapDocument,
  newTerrain,
  openingCommand,
  placePresetCommand,
  plinthCommand,
  roomCommand,
  saveStructureCommand,
  serializeMap,
  toMap,
  type EditCommand,
  type MapDocument,
  type SetPieceDefinition,
  type SetPiecePlacement,
  type Vec3,
} from '../src/index.ts';
import { NavWorld, initNavigation } from '../src/match.ts';
import { snapHeight, structureDatum } from '../src/map/structureGround.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
/** A map with flat ground (128 m square) and no tiles. */
const blank = (): MapDocument => {
  const d = newMapDocument('Plinth');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, terrain: newTerrain(128, 2) };
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);
const played = (doc: MapDocument): MapDocument => {
  const r = loadMap(serializeMap(doc));
  if (!r.ok) throw new Error(r.issues.map((e) => e.message).join('; '));
  return r.map;
};
/** A 4 × 4-bay hall (map bays 2..5 × 2..5) with a door in its south wall at bay (3, 2). */
const hall = (): MapDocument => {
  let doc = run(blank(), roomCommand(blank(), { x0: 2, y0: 2, x1: 5, y1: 5 }, 0));
  doc = run(doc, openingCommand(doc, { bay: [3, 2], side: 'S' }, 0, 'door'));
  return doc;
};
const only = (doc: MapDocument) => buildingsOn(doc)[0]!;
/** A piece's block parts (position: the bottom face's middle). */
const blocks = (doc: MapDocument) => only(doc).def.parts.filter((p) => p.kind === 'block') as { position: number[]; size: number[] }[];

describe('plinth and porch steps (v68)', () => {
  it('raises the building on a base with steps at its door: stored, every copy lifted, a valid piece, and back', () => {
    const doc = hall();
    const before = only(doc);
    const up = run(doc, plinthCommand(doc, before.placement.id, 1));
    const b = only(up);
    expect(b.def.building.plinth).toBe(1);
    expect(structureDatum(b.placement) - structureDatum(before.placement)).toBeCloseTo(1, 5);
    // Its footprint reaches the level under the datum (the base and steps) and the cell the steps come down in.
    expect(b.def.footprint.levels[0]).toBe(-1);
    expect(b.def.footprint.cells.length).toBeGreaterThanOrEqual(before.def.footprint.cells.length);
    expect(checkSetPieceDefinition(b.def)).toEqual([]);
    expect(buildingChecks(b.def.building)).toEqual([]);
    // Four treads at the door (a metre in 0.25 m risers, the last at the ground's height), 3 m wide, 0.5 m deep.
    const steps = blocks(up).filter((p) => p.position[1] === -1.25 && p.size[0] === 3 && p.size[2] === 0.5);
    expect(steps.map((p) => Math.round((p.position[1]! + p.size[1]!) * 100) / 100).sort()).toEqual([-0.25, -0.5, -0.75, -1].sort());
    const map = played(up);
    expect(map.formatVersion).toBe(MAP_FORMAT_VERSION);
    expect(coplanarOverlaps(buildMapGeometry(map)).length).toBe(0);
    expect(plinthCommand(up, b.placement.id, 1)).toMatchObject({ error: expect.stringContaining('already') });
    expect(plinthCommand(up, b.placement.id, 0.6)).toMatchObject({ error: expect.stringContaining('A plinth is') });
    // Taken away: the building as it was, on the ground.
    const down = run(up, plinthCommand(up, b.placement.id, null));
    expect(only(down).def.building.plinth).toBeUndefined();
    expect(structureDatum(only(down).placement)).toBeCloseTo(structureDatum(before.placement), 5);
    expect(only(down).def.parts).toEqual(before.def.parts);
  });

  it('a drawn building on a plinth is still the map\'s own: a room drawn against it joins it, on the plinth', () => {
    const doc = hall();
    const up = run(doc, plinthCommand(doc, only(doc).placement.id, 0.5));
    const more = run(up, roomCommand(up, { x0: 6, y0: 2, x1: 7, y1: 5 }, 0));
    expect(buildingsOn(more).length).toBe(1);
    const b = only(more);
    expect(b.def.building.plinth).toBe(0.5);
    expect(b.def.building.storeys[0]!.bays.length).toBe(24);
    expect(structureDatum(b.placement)).toBeCloseTo(structureDatum(only(up).placement), 5);
    expect(coplanarOverlaps(buildMapGeometry(played(more))).length).toBe(0);
  });

  it('bots walk up the steps and in at the door, and back out', () => {
    let doc = hall();
    doc = run(doc, plinthCommand(doc, only(doc).placement.id, 1));
    const map = played(doc);
    const geo = buildMapGeometry(map);
    const physics = new PhysicsWorld(geo, mapTerrainMesh(map));
    const nav = NavWorld.build(geo, mapTerrainMesh(map), navLinks(map.entities, physics));
    const floor = structureDatum(only(doc).placement);
    // Outside: 5 m south of the door (bay (3, 2)'s south edge), on the ground. Inside: the middle of the hall.
    const [dx, dz] = mapBayCentre(3, 2);
    const [ix, iz] = mapBayCentre(4, 4);
    const outside: Vec3 = { x: dx, y: floor - 1 - 0.15, z: dz - 7 };
    const inside: Vec3 = { x: ix, y: floor, z: iz };
    for (const [from, to] of [
      [outside, inside],
      [inside, outside],
    ] as const) {
      const path = nav.findPath(from, to);
      expect(path?.length).toBeGreaterThan(0);
      const last = path!.at(-1)!;
      expect(Math.hypot(last.x - to.x, last.y - to.y, last.z - to.z)).toBeLessThan(0.6);
    }
  });

  it('an open side gets steps along its whole edge; a plinth and a basement refuse each other; Snap seats the datum a plinth over the ground', () => {
    let doc = hall();
    doc = run(doc, openingCommand(doc, { bay: [5, 3], side: 'E' }, 0, 'open'));
    const id = only(doc).placement.id;
    const up = run(doc, plinthCommand(doc, id, 0.5));
    const wide = blocks(up).filter((p) => p.position[1] === -0.75 && p.size[2] === 4 && p.size[0] === 0.5);
    expect(wide).toHaveLength(2);
    expect(digBasementCommand(up, id)).toMatchObject({ error: expect.stringContaining('plinth') });
    const dug = run(doc, digBasementCommand(doc, id));
    expect(plinthCommand(dug, id, 0.5)).toMatchObject({ error: expect.stringContaining('basement') });
    const b = only(up);
    const snap = snapHeight(up.terrain!, b.placement, b.def as never, 'average')!;
    // (A new map's flat ground is caught on the level: Ground, and the plinth over it.)
    expect(snap.datum).toBeCloseTo(0.5, 5);
  });
});

describe('a building on a plinth joined to one without', () => {
  const room = (x: number, y: number, w = 2, h = 2) => ({ x0: x, y0: y, x1: x + w - 1, y1: y + h - 1 });
  const draw = (doc: MapDocument, x: number, y: number): MapDocument => run(doc, roomCommand(doc, room(x, y), 0));
  const at = (doc: MapDocument, x: number, y: number) => buildingAt(doc, x, y, 0)!.b;
  /** Rooms of 2 × 2 bays at these map bays in the order they are drawn, each with a door to the south and a plinth this high (0: none). */
  const town = (...rooms: [x: number, y: number, plinth: number][]): MapDocument =>
    rooms.reduce((was, [x, y, plinth]) => {
      const doc = draw(was, x, y);
      const door = run(doc, openingCommand(doc, { bay: [x, y], side: 'S' }, 0, 'door'));
      return plinth ? run(door, plinthCommand(door, at(door, x, y).placement.id, plinth)) : door;
    }, blank());
  /** Every box a map's buildings draw. */
  const boxes = (doc: MapDocument): string[] =>
    buildMapGeometry(played(doc))
      .filter((b) => b.kind !== 'barrier')
      .map((b) => [...b.min, ...b.max].map((v) => v.toFixed(2)).join(' '))
      .sort();
  const JOINS: [string, (doc: MapDocument) => { command: EditCommand } | { error: string }][] = [
    ['a Room between them', (doc) => roomCommand(doc, room(4, 2), 0)],
    ['a Floor between them', (doc) => roomCommand(doc, room(4, 2), 0, 'floor')],
    ['a corridor preset between them', (doc) => placePresetCommand(doc, 'core.corridor', 2, 1, 0, 1)],
  ];

  it.each(JOINS)('%s: all of it stands on the plinth, whichever was drawn first; one undo step; saved and opened', (_, join) => {
    for (const height of [0.5, 1]) {
      const [first, second] = [town([2, 2, height], [6, 2, 0]), town([6, 2, 0], [2, 2, height])].map((doc) => {
        const h = new EditHistory(doc);
        h.execute('Room', ok(join(doc)).command);
        const { placement, def } = only(h.doc);
        expect(h.doc.setPieces).toHaveLength(1);
        expect([def.building.plinth, structureDatum(placement)]).toEqual([height, height]);
        // (The corridor's block of cover stands on its floor.)
        expect(h.doc.entities.flatMap((e) => (e.kind === 'block' && e.position[1] !== height ? [e] : []))).toEqual([]);
        // It is the map's own building still: the next room joins it, and takes no plinth of its own.
        expect(only(draw(h.doc, 8, 2)).def.building).toMatchObject({ plinth: height, storeys: [{ bays: { length: 16 } }] });
        const after = h.doc;
        const opened = loadMap(serializeMap(after), undefined, { forEditing: true });
        expect(opened.ok && opened.map).toEqual(after);
        expect(coplanarOverlaps(buildMapGeometry(played(after)))).toEqual([]);
        h.undo();
        expect(h.doc).toEqual(doc);
        return after;
      }) as [MapDocument, MapDocument];
      expect(boxes(second), String(height)).toEqual(boxes(first));
      // Both doors have their steps down to the ground, which stayed where it was.
      expect(boxes(first).filter((b) => b.split(' ')[1] === '-0.25' && Number(b.split(' ')[4]) < height).length).toBeGreaterThanOrEqual(height * 8);
    }
  });

  it('more than two: its own plinth where the first has one, else the highest of the others', () => {
    // A room drawn between three of them.
    for (const [heights, plinth] of [[[0, 0.5, 1], 1], [[0, 1, 0.5], 1], [[0.25, 0.5, 1], 0.25], [[0.25, 0, 0], 0.25], [[0, 0, 0], undefined]] as const) {
      const doc = town([2, 2, heights[0]], [6, 2, heights[1]], [4, 4, heights[2]]);
      const { placement, def } = only(draw(doc, 4, 2));
      expect([heights, def.building.plinth, placement.id, structureDatum(placement)]).toEqual([heights, plinth, doc.setPieces![0]!.id, plinth ?? 0]);
    }
  });

  it('linked copies, one edited in place: every copy comes up onto the plinth, a mirrored one where it stood', () => {
    const house: SetPieceDefinition = { ...buildingDefinition('local.house', 'House', { roof: 'flat', storeys: [{ z: 0, bays: ['1,1', '2,1', '1,2', '2,2'], edges: { '1,1:W': 'door', '1,2:N': 'window' } }] }), category: 'My structures' };
    const copy = (id: string, x: number, more: Partial<SetPiecePlacement> = {}): SetPiecePlacement => ({ id, piece: 'local.house', x, y: 1, z: 0, rotation: 0, mirror: false, seat: { mode: 'free' }, ...more });
    const start: MapDocument = { ...blank(), setPieceDefs: [house], setPieces: [copy('here', 3), copy('raised', 9, { lift: 1.5 }), copy('mirrored', -3, { mirror: true, rotation: 1 })] };
    /** The doors of a copy, as they stand over its floor: where it is, whichever way it has grown. */
    const doors = (doc: MapDocument, id: string) => {
      const e = expandSetPieces(doc, builtInSetPieces());
      const { placement } = buildingsOn(doc).find((b) => b.placement.id === id)!;
      return e.map.entities.flatMap((q) => (q.kind === 'door' && e.partOf.get(q.id) === id ? [[q.position[0], q.position[1] - structureDatum(placement), q.position[2], q.yaw].map((v) => v.toFixed(2)).join()] : []));
    };
    // The house beside the copy on a plinth, drawn after the copies: it goes into the structure.
    const beside = run(start, roomCommand(start, room(11, 3), 0));
    const doc = run(beside, plinthCommand(beside, at(beside, 11, 3).placement.id, 1));
    const after = run(doc, roomCommand(doc, room(9, 3), 0, 'room', undefined, { inPlace: 'here' }));
    expect(after.setPieces!.map((p) => [p.id, structureDatum(p)])).toEqual([['here', 1], ['raised', 2.5], ['mirrored', 1]]);
    expect(after.setPieceDefs).toHaveLength(1);
    expect(after.setPieceDefs![0]!.building).toMatchObject({ plinth: 1, storeys: [{ bays: { length: 12 } }] });
    for (const { id } of start.setPieces!) {
      expect(doors(start, id), id).toHaveLength(1);
      expect(doors(after, id), id).toEqual(doors(start, id));
    }
  });
});

describe('a building on a plinth and one with a basement, joined', () => {
  // Until 2026-12-22 they joined: every step on the building was refused after that, or (the one with the basement drawn first) the plinth went without a word.
  const REFUSED = { error: 'A building on a plinth has no basement: set its Plinth to None first (the building card)' };
  const room = (x: number, y: number) => ({ x0: x, y0: y, x1: x + 1, y1: y + 1 });
  /** Rooms of 2 × 2 bays round a gap of the same size (bays 4 and 5 × 2 and 3), touching it and not each other. */
  const ROOMS = { raised: room(2, 2), dug: room(6, 2), plain: room(4, 4) };
  const town = (order: readonly (keyof typeof ROOMS)[]) => {
    const ids: Partial<Record<keyof typeof ROOMS, string>> = {};
    let doc = blank();
    for (const w of order) {
      doc = run(doc, roomCommand(doc, ROOMS[w], 0));
      const id = (ids[w] = doc.setPieces!.at(-1)!.id);
      if (w === 'raised') doc = run(doc, plinthCommand(doc, id, 1));
      if (w === 'dug') doc = run(doc, digBasementCommand(doc, id));
    }
    return { doc, raised: ids.raised! };
  };
  const JOINS: [string, (doc: MapDocument) => { command: EditCommand } | { error: string }][] = [
    ['a Room between them', (doc) => roomCommand(doc, room(4, 2), 0)],
    ['a Floor between them', (doc) => roomCommand(doc, room(4, 2), 0, 'floor')],
    ['a corridor preset between them', (doc) => placePresetCommand(doc, 'core.corridor', 2, 1, 0, 1)],
    ['a Room in the basement, out under the other', (doc) => roomCommand(doc, { x0: 3, y0: 2, x1: 5, y1: 2 }, -1)],
  ];

  it.each([
    ['the one on the plinth first', ['raised', 'dug']],
    ['the one with the basement first', ['dug', 'raised']],
    ['another before both', ['plain', 'raised', 'dug']],
  ] as const)('%s: refused in words, and joined once the Plinth is None', (_, order) => {
    const { doc, raised } = town(order);
    for (const [how, join] of JOINS) expect(join(doc), how).toEqual(REFUSED);
    const flat = run(doc, plinthCommand(doc, raised, null));
    for (const [how, join] of JOINS) {
      const one = run(flat, join(flat));
      expect(one.setPieces!.length, how).toBeLessThan(doc.setPieces!.length);
      // (Their next steps are theirs, on the one with the basement: a window in the wall of what stood on the plinth.)
      const lit = run(one, openingCommand(one, { bay: [2, 2], side: 'S' }, 0, 'window'));
      expect(buildingsOn(lit).filter((b) => b.def.building.storeys.some((s) => s.z === -1) && Object.values(b.def.building.storeys.find((s) => s.z === 0)?.edges ?? {}).includes('window')), how).toHaveLength(1);
    }
  });
});

/** (PLINTH-THINGS: until 2026-12-26 the floor went up by a metre and left the map's own things in the solid base, a player start too.) */
describe("the map's own things in a building go up onto its plinth with the floor", () => {
  type Point = [number, number, number];
  const thing = (id: string, kind: string, position: Point, more: object = {}) => MapEntity.parse({ id, kind, position, ...more });
  const crate = (id: string, position: Point) => thing(id, 'prop', position, { model: 'prop.cargo_wooden_crate', yaw: 0 });
  /** On the hall's floor and roof, round it on the ground, and hung on its south wall (z 4) outside. The hall is 4 to 20 m each way. */
  const things = (): MapDocument['entities'] => [
    crate('table', [10, 0, 10]), thing('lamp', 'light', [10, 2.6, 10]), thing('start', 'spawn', [14, 0, 14], { yaw: 0 }), crate('on_roof', [8, 4, 8]),
    crate('lawn', [10, 0, 28]), crate('by_the_wall', [22, 0, 10]), thing('street_lamp', 'light', [21, 3, 12]),
    thing('sign', 'prop', [14, 1.5, 3.95], { model: 'kit.board.chalk', yaw: Math.PI }),
  ];
  const heights = (doc: MapDocument) => Object.fromEntries(doc.entities.filter((e) => !e.id.startsWith('spawn')).map((e) => [e.id, e.position[1]]));
  const furnished = (): MapDocument => {
    const doc = hall();
    return { ...doc, entities: things() };
  };
  const UP = { table: 1, lamp: 3.6, start: 1, on_roof: 5, lawn: 0, by_the_wall: 0, street_lamp: 3, sign: 2.5 };

  it('set on the card: what stands on its floors, lies on its roof or hangs on its walls, not what stands on the ground beside it; and back', () => {
    const doc = furnished();
    const up = run(doc, plinthCommand(doc, only(doc).placement.id, 1));
    expect(heights(up)).toEqual(UP);
    // Another height moves them on by the difference, and without a plinth all stands as it stood.
    const lower = run(up, plinthCommand(up, only(up).placement.id, 0.5));
    expect(heights(lower)).toMatchObject({ table: 0.5, lamp: 3.1, on_roof: 4.5, lawn: 0 });
    expect(run(lower, plinthCommand(lower, only(lower).placement.id, null)).entities).toEqual(doc.entities);
    // One step to undo.
    const history = new EditHistory(doc);
    history.execute('Building plinth', ok(plinthCommand(doc, only(doc).placement.id, 1)).command);
    history.undo();
    expect([history.doc, history.canUndo]).toEqual([doc, false]);
  });

  it('what stands in a courtyard (a bay without a floor), and a block that reaches out past the walls, stay on the ground', () => {
    const doc = furnished();
    const def = only(doc).def;
    const open = { ...def, building: { ...def.building, storeys: def.building.storeys.map((s) => ({ ...s, noFloor: ['2,2'] })) } };
    const [bx, bz] = mapBayCentre(...toMap(only(doc).placement, 2, 2));
    const yard: MapDocument = {
      ...doc, setPieceDefs: [open],
      entities: [crate('in_the_yard', [bx, 0, bz]), crate('table', [18, 0, 18]), thing('slab', 'block', [12, 0, 12], { size: [40, 0.2, 40] }), thing('counter', 'block', [17, 0, 12], { size: [2, 1, 1] })],
    };
    expect(heights(run(yard, plinthCommand(yard, only(yard).placement.id, 1)))).toEqual({ in_the_yard: 0, table: 1, slab: 0, counter: 1 });
  });

  it('in every linked copy, turned and mirrored ones too', () => {
    const def = { ...only(hall()).def, id: 'local.house', displayName: 'House' };
    const copy = (id: string, x: number, more: Partial<SetPiecePlacement> = {}): SetPiecePlacement => ({ id, piece: def.id, x, y: 0, z: 0, rotation: 0, mirror: false, ...more });
    const placed: MapDocument = { ...blank(), setPieceDefs: [def], setPieces: [copy('a', -5), copy('b', 0, { rotation: 1 }), copy('c', 5, { rotation: 2, mirror: true })] };
    // A crate in the middle of the south-west room of each, found by where the copy draws its door.
    const entities = buildingsOn(placed).map((b, i) => {
      const { min, max } = buildMapGeometry(expandSetPieces({ ...placed, setPieces: [b.placement] }, builtInSetPieces()).map).filter((q) => q.kind !== 'barrier').reduce((r, q) => ({ min: r.min.map((v, k) => Math.min(v, q.min[k]!)), max: r.max.map((v, k) => Math.max(v, q.max[k]!)) }), { min: [Infinity, 0, Infinity], max: [-Infinity, 0, -Infinity] });
      return crate(`in_${i}`, [(min[0]! * 3 + max[0]!) / 4, 0, (min[2]! + max[2]! * 3) / 4]);
    });
    const doc = { ...placed, entities };
    expect(heights(run(doc, plinthCommand(doc, 'b', 1)))).toEqual({ in_0: 1, in_1: 1, in_2: 1 });
  });

  it('a zipline from its roof to the ground: the end on the roof goes up, the other stays', () => {
    const doc = hall();
    const line: MapDocument = { ...doc, entities: [thing('line_down', 'zipline', [10, 4, 10], { end: [30, -4, 0] }), thing('line_up', 'zipline', [40, 0, 16], { end: [-30, 4, 0] })] };
    const up = run(line, plinthCommand(line, only(line).placement.id, 1));
    expect(up.entities.map((e) => (e.kind === 'zipline' ? [e.position, e.end] : []))).toEqual([[[10, 5, 10], [30, -5, 0]], [[40, 0, 16], [-30, 5, 0]]]);
  });

  it('joined to a building on a plinth: they come up with the floor of each that does, and where the new room stands', () => {
    // The hall with its things, a house on a plinth to the east of it (bays 8 and 9), and the room between them.
    const doc = furnished();
    const two = run(doc, roomCommand(doc, { x0: 8, y0: 2, x1: 9, y1: 5 }, 0));
    const east = buildingAt(two, 8, 2, 0)!.b.placement.id;
    const raised = run(two, plinthCommand(two, east, 1));
    expect(heights(raised)).toEqual({ ...UP, table: 0, lamp: 2.6, start: 0, on_roof: 4, sign: 1.5 });
    const chair = { ...raised, entities: [...raised.entities, crate('chair', [30, 1, 14])] };
    const joined = run(chair, roomCommand(chair, { x0: 6, y0: 2, x1: 7, y1: 5 }, 0));
    expect(buildingsOn(joined)).toHaveLength(1);
    // (The new room takes in the ground by the hall's east wall: what stood there stands on its floor now.)
    expect(heights(joined)).toEqual({ ...UP, by_the_wall: 1, street_lamp: 4, chair: 1 });
  });

  it('given in the Structure Designer: in each copy on the map, on Save', () => {
    const def = { ...only(hall()).def, id: 'local.house', displayName: 'House' };
    const map: MapDocument = { ...hall(), setPieceDefs: [def], setPieces: [{ ...only(hall()).placement, piece: def.id }], entities: things() };
    const { doc } = designerMap(def);
    const d = designedStructure(run(doc, plinthCommand(doc, buildingsOn(doc)[0]!.placement.id, 1)))!;
    const saved = applyCommand(map, saveStructureCommand(map, d, { id: def.id, displayName: def.displayName, prev: def, moved: [0, 0] }).command);
    expect(only(saved).def.building.plinth).toBe(1);
    expect(heights(saved)).toEqual(UP);
  });
});

/** (PLINTH-CELLAR: a house whose lower room was drawn first stands on Level −1, and its base was laid under that room.) */
describe('a house drawn from Level −1 up has a basement like a dug one', () => {
  const up = (doc: MapDocument): MapDocument => {
    const rect = { x0: 2, y0: 2, x1: 5, y1: 5 };
    const low = run(doc, roomCommand(doc, rect, -1));
    return run(low, roomCommand(low, rect, 0));
  };

  it('no plinth under it, in the words a dug one gets', () => {
    const plain = hall();
    const dug = run(plain, digBasementCommand(plain, only(plain).placement.id));
    const said = plinthCommand(dug, only(dug).placement.id, 1);
    expect(said).toMatchObject({ error: expect.stringContaining('basement') });
    const doc = up(blank());
    expect(only(doc).def.building.storeys.map((s) => only(doc).placement.z + s.z)).toEqual([-1, 0]);
    expect(plinthCommand(doc, only(doc).placement.id, 1)).toEqual(said);
  });

  it('one that stands in the open on lower ground, or half in a slope, takes it as before', () => {
    const flat = blank();
    const low = { ...flat, terrain: { ...flat.terrain!, heights: flat.terrain!.heights.map(() => -400) } };
    const slope = { ...flat, terrain: { ...flat.terrain!, heights: flat.terrain!.heights.map((_, i) => ((i % flat.terrain!.cols) * flat.terrain!.spacing + flat.terrain!.origin[0] < 12 ? -400 : 0)) } };
    for (const doc of [up(low), up(slope)]) expect(only(run(doc, plinthCommand(doc, only(doc).placement.id, 1))).def.building.plinth).toBe(1);
  });
});

/** (A house drawn on a hill, on an upper level, counts its storeys from Ground: it went up with nothing under it and no steps.) */
describe('a house on a hill takes a plinth like one on Ground', () => {
  /** The hall of the tests above on `level`, on ground that lies 15 cm under it. */
  const onHill = (level: number): MapDocument => {
    const flat = blank();
    const doc = { ...flat, terrain: { ...flat.terrain!, heights: flat.terrain!.heights.map(() => level * 400) } };
    const room = run(doc, roomCommand(doc, { x0: 2, y0: 2, x1: 5, y1: 5 }, level));
    return run(room, openingCommand(room, { bay: [3, 2], side: 'S' }, level, 'door'));
  };
  /** What the map's set pieces are made of, `down` metres lower. */
  const boxes = (doc: MapDocument, down = 0) =>
    buildMapGeometry(played(doc))
      .filter((b) => b.sourceId.startsWith('sp_'))
      .map((b) => `${b.kind}:${[b.min[0], b.min[1] - down, b.min[2], b.max[0], b.max[1] - down, b.max[2]].map((v) => (Math.round(v * 1000) / 1000 + 0).toFixed(3)).join()}`)
      .sort();

  it('the base under it and steps at its door, in the same place, still the map’s own building; undone and taken away', () => {
    const [low, high] = [onHill(0), onHill(1)];
    const up = run(high, plinthCommand(high, only(high).placement.id, 1));
    expect(boxes(up, 4)).toEqual(boxes(run(low, plinthCommand(low, only(low).placement.id, 1))));
    // A room drawn against it joins it, as on Ground.
    const more = run(up, roomCommand(up, { x0: 6, y0: 2, x1: 7, y1: 5 }, 1));
    expect(buildingsOn(more).length).toBe(1);
    expect(only(more).def.building.plinth).toBe(1);
    // One step back: as it was drawn. And without the plinth the same house on the hill.
    const h = new EditHistory(high);
    h.execute('Building plinth', ok(plinthCommand(high, only(high).placement.id, 1)).command);
    h.undo();
    expect(serializeMap(h.doc)).toBe(serializeMap(high));
    expect(boxes(run(up, plinthCommand(up, only(up).placement.id, null)), 4)).toEqual(boxes(low));
  });

  it('its paint, and what stands in it, go along; what stands on the hill beside it stays', () => {
    const plain = onHill(1);
    // (The bay of its north wall, by its storey and its place in the building's frame.)
    const red = { material: 'core.brick_red', tint: null };
    const painted = run(plain, dressBuildingCommand(plain, only(plain).placement.id, { paint: [{ at: ['1:wall:h2,4'], style: red }] }));
    const lamp = (id: string, x: number, y: number, z: number) => MapEntity.parse({ id, kind: 'light', position: [x, y, z], color: '#ffffff' });
    const doc: MapDocument = { ...painted, entities: [...painted.entities, lamp('inside', 10, 5, 10), lamp('outside', 3, 4, 10)] };
    const up = run(doc, plinthCommand(doc, only(doc).placement.id, 0.5));
    expect(only(up).def.building.paint).toEqual({ '0:wall:h2,4': red });
    expect(up.entities.filter((e) => e.kind === 'light').map((e) => e.position[1])).toEqual([5.5, 4]);
  });

  it('joined to one on a plinth, both stand on it', () => {
    let doc = onHill(1);
    const first = only(doc).placement.id;
    doc = run(doc, roomCommand(doc, { x0: 10, y0: 2, x1: 13, y1: 5 }, 1));
    const second = buildingsOn(doc).find((b) => b.placement.id !== first)!.placement.id;
    for (const [plinthed, other] of [[first, second], [second, first]] as const) {
      const up = run(doc, plinthCommand(doc, plinthed, 0.5));
      const joined = run(up, roomCommand(up, { x0: 6, y0: 2, x1: 9, y1: 5 }, 1));
      expect(buildingsOn(joined).length, `${plinthed} ${other}`).toBe(1);
      const b = only(joined);
      expect([b.def.building.plinth, structureDatum(b.placement), b.def.building.storeys.map((s) => s.z)]).toEqual([0.5, 4.5, [0]]);
    }
  });

  it('one on posts over open ground goes up on longer posts as before', () => {
    const doc = run(blank(), roomCommand(blank(), { x0: 2, y0: 2, x1: 5, y1: 5 }, 1));
    const up = only(run(doc, plinthCommand(doc, only(doc).placement.id, 1)));
    expect([up.placement.z, up.placement.lift, up.def.building.storeys.map((s) => s.z)]).toEqual([0, 1, [1]]);
  });
});
