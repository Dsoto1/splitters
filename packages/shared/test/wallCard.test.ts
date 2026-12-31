// MapMaker 2c, "Openings on the wall" (docs/MAPMAKER_SHELL.md "MapMaker 2c"; map format v66): the wall's card's halves
// in shared: what a building's wall is (a corner opening's far half included), a doorway's door set there (kind, lock,
// how it opens; its ref, the id logic names), kept through re-derives and doorway changes, the button that opens it,
// a tile side's door, building doors as logic targets, old maps unchanged, and bots still walking through the doors.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  MAP_FORMAT_VERSION,
  PhysicsWorld,
  applyCommand,
  buildMapGeometry,
  bayName,
  buildingDoorTargets,
  buildingsOn,
  doorButton,
  doorCommand,
  doorOpener,
  initPhysics,
  invertCommand,
  loadMap,
  mapTerrainMesh,
  migrateMapDocument,
  navLinks,
  newTerrain,
  newMapDocument,
  newScenarioEntity,
  openerFields,
  openerLogicCommand,
  openingCommand,
  partRuleOf,
  roomCommand,
  serializeMap,
  setPiecePartOf,
  tileSideDoor,
  tileSideMiddle,
  tileSideStyle,
  wallAt,
  type EditCommand,
  type MapDocument,
  type MapEntity,
  type Vec3,
} from '../src/index.ts';
import { NavWorld, initNavigation } from '../src/match.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const blank = (): MapDocument => {
  const d = newMapDocument('Walls');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, terrain: null };
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);
const played = (doc: MapDocument): MapDocument => {
  const r = loadMap(serializeMap(doc));
  if (!r.ok) throw new Error(r.issues.map((e) => e.message).join('; '));
  return r.map;
};
const DOOR = { bay: [3, 2] as const, side: 'S' as const };
/** A 4 × 4-bay room with a door in its south wall (bay (3, 2)). */
const withDoor = (door: Parameters<typeof doorCommand>[3]): MapDocument => {
  const h = hall();
  return run(h, doorCommand(h, DOOR, 0, door));
};
const hall = (): MapDocument => {
  const doc = run(blank(), roomCommand(blank(), { x0: 2, y0: 2, x1: 5, y1: 5 }, 0));
  return run(doc, openingCommand(doc, DOOR, 0, 'door'));
};
const doors = (map: MapDocument) => map.entities.filter((e): e is Extract<MapEntity, { kind: 'door' }> => e.kind === 'door');

describe('a building’s wall on the card', () => {
  it('says what stands on a bay edge: a doorway, a wall, an edge inside the room', () => {
    const doc = hall();
    const p = buildingsOn(doc)[0]!.placement.id;
    expect(wallAt(doc, DOOR, 0)).toMatchObject({ placement: p, style: 'door', outline: true, corner: false, doorId: null, copies: 1 });
    expect(wallAt(doc, { bay: [4, 2], side: 'S' }, 0)).toMatchObject({ style: 'wall', outline: true });
    // Seen from outside (the bay south of the wall, its north side): the same wall.
    expect(wallAt(doc, { bay: [3, 1], side: 'N' }, 0)).toMatchObject({ style: 'door' });
    expect(wallAt(doc, { bay: [3, 3], side: 'S' }, 0)).toMatchObject({ style: 'none', outline: false });
    expect(wallAt(doc, { bay: [9, 9], side: 'S' }, 0)).toBeNull();
  });
  it('a corner opening’s far half is that opening, at its anchor', () => {
    let doc = hall();
    doc = run(doc, openingCommand(doc, { bay: [4, 5], side: 'N' }, 0, 'wide', true));
    const near = wallAt(doc, { bay: [4, 5], side: 'N' }, 0)!;
    const far = wallAt(doc, { bay: [5, 5], side: 'N' }, 0)!;
    expect(near).toMatchObject({ style: 'wide', corner: true });
    expect(far).toMatchObject({ style: 'wide', corner: true, edge: near.edge });
    expect(far.span).not.toBeNull();
  });
});

describe('the door is the opening’s option (v66)', () => {
  it('kind, lock, how it opens and starts open go on the derived door; its id comes from its ref; one undo step', () => {
    const doc0 = hall();
    const p = buildingsOn(doc0)[0]!.placement.id;
    const before = doors(played(doc0));
    expect(before).toHaveLength(1);
    expect(before[0]).toMatchObject({ auto: false, locked: false, startOpen: false });
    const r = ok(doorCommand(doc0, DOOR, 0, { kind: 'oak', press: true, locked: true, startOpen: true }));
    expect(r.doorId).toBe(`sp_${p}_d1`);
    const doc = applyCommand(doc0, r.command);
    const [d] = doors(played(doc));
    expect(d).toMatchObject({ id: `sp_${p}_d1`, style: 'oak', auto: false, locked: true, startOpen: true });
    expect(wallAt(doc, DOOR, 0)).toMatchObject({ door: { kind: 'oak', press: true, locked: true, startOpen: true, ref: 1 }, doorId: `sp_${p}_d1` });
    // The hover's "Made by": the door rule.
    expect(partRuleOf(doc, `sp_${p}_d1`)?.rule).toBe('door');
    expect(setPiecePartOf(`sp_${p}_d1`)).toEqual({ placement: p, index: null, ref: 1, thing: null });
    expect(setPiecePartOf(`sp_${p}_7`)).toEqual({ placement: p, index: 7, ref: null, thing: null });
    // Undone, the door is as derived again.
    const back = applyCommand(doc, invertCommand(r.command));
    expect(doors(played(back))[0]).toMatchObject({ auto: false, locked: false, id: before[0]!.id });
  });
  it('keeps its ref (its id) through other edits, and its options when the doorway is made a doorway again; a window drops them', () => {
    let doc = withDoor({ kind: 'blast' });
    const p = buildingsOn(doc)[0]!.placement.id;
    doc = run(doc, openingCommand(doc, { bay: [5, 5], side: 'N' }, 0, 'window'));
    doc = run(doc, openingCommand(doc, { bay: [5, 3], side: 'E' }, 0, 'door'));
    // A second door set gets the next ref; the first keeps its own.
    doc = run(doc, doorCommand(doc, { bay: [5, 3], side: 'E' }, 0, { kind: 'saloon' }));
    const ids = doors(played(doc)).map((d) => d.id).sort();
    expect(ids).toEqual([`sp_${p}_d1`, `sp_${p}_d2`]);
    doc = run(doc, openingCommand(doc, DOOR, 0, 'door'));
    expect(wallAt(doc, DOOR, 0)?.door).toMatchObject({ kind: 'blast', ref: 1 });
    doc = run(doc, openingCommand(doc, DOOR, 0, 'window'));
    expect(wallAt(doc, DOOR, 0)?.door).toBeUndefined();
  });
  it('the Arched door takes the arched doorway where it fits; only a doorway takes a door', () => {
    const doc = hall();
    const arched = doorCommand(doc, DOOR, 0, { kind: 'arched' });
    if ('error' in arched) expect(arched.error).toMatch(/Arched door/);
    else expect(wallAt(applyCommand(doc, arched.command), DOOR, 0)?.style).toBe('door_arched');
    expect(doorCommand(doc, { bay: [4, 2], side: 'S' }, 0, { kind: 'oak' })).toEqual({ error: expect.stringContaining('Only a doorway') });
  });
  it('bots still walk in through a door set on the card (opened by pressing E)', () => {
    // On open ground (the new map's terrain), so there is somewhere outside to walk from.
    const ground: MapDocument = { ...blank(), terrain: newTerrain(64, 2, [12, 12]) };
    let doc = run(ground, roomCommand(ground, { x0: 2, y0: 2, x1: 5, y1: 5 }, 0));
    doc = run(doc, openingCommand(doc, DOOR, 0, 'door'));
    doc = run(doc, doorCommand(doc, DOOR, 0, { kind: 'oak', press: true }));
    expect(doc.terrain).toBeTruthy();
    const map = played(doc);
    const geo = buildMapGeometry(map);
    const physics = new PhysicsWorld(geo, mapTerrainMesh(map));
    const nav = NavWorld.build(geo, mapTerrainMesh(map), navLinks(map.entities, physics));
    const outside: Vec3 = { x: 10, y: 0, z: -2 };
    const inside: Vec3 = { x: 12, y: 0, z: 14 };
    const path = nav.findPath(outside, inside);
    expect(path?.length).toBeGreaterThan(0);
    const last = path!.at(-1)!;
    expect(Math.hypot(last.x - inside.x, last.z - inside.z)).toBeLessThan(0.5);
  });
});

describe('opened by a button', () => {
  it('a rule toggles the door when the button is pressed; the door is locked so only the rule opens it; one rule per door', () => {
    let doc = withDoor({ ...openerFieldsAsDoor('button') });
    const id = wallAt(doc, DOOR, 0)!.doorId!;
    const button = newScenarioEntity('button', [12, 0, 12], 0, doc);
    doc = applyCommand(doc, { kind: 'addEntities', entities: [button] });
    doc = applyCommand(doc, openerLogicCommand(doc, id, button.id)!);
    expect(doorButton(doc.logic, id)).toBe(button.id);
    expect(doorOpener(doc.logic, id, { auto: false, locked: true })).toEqual({ kind: 'button', button: button.id });
    // Picked again: still one rule. The played map's logic names a door it has (no missing-target problem).
    doc = applyCommand(doc, openerLogicCommand(doc, id, button.id) ?? { kind: 'batch', commands: [] });
    expect(doc.logic.rules).toHaveLength(1);
    const r = loadMap(serializeMap(doc));
    expect(r.ok && r.issues.filter((i) => i.code.startsWith('logic'))).toEqual([]);
    doc = applyCommand(doc, openerLogicCommand(doc, id, null)!);
    expect(doc.logic.rules).toHaveLength(0);
    expect(doorOpener(doc.logic, id, { auto: false, locked: true })).toEqual({ kind: 'locked' });
    expect(doorOpener(doc.logic, id, { auto: true, locked: false })).toEqual({ kind: 'near' });
  });
  it('building doors with a ref are logic targets, named by their building and bay', () => {
    const doc = withDoor({ kind: 'oak' });
    const t = buildingDoorTargets(doc);
    expect(t).toHaveLength(1);
    expect(t[0]!.id).toBe(wallAt(doc, DOOR, 0)!.doorId);
    // By the building's own bay, as the wall's card names it (not the bay outside: "north side of" the next one).
    expect(t[0]!.label).toBe(`Door in ${buildingsOn(doc)[0]!.def.displayName} (south side of ${bayName(doc, 3, 2)})`);
  });
});

/** The card's fields for an opener, as door options. */
function openerFieldsAsDoor(kind: 'near' | 'press' | 'locked' | 'button') {
  const f = openerFields(kind === 'button' ? { kind, button: 'x' } : { kind });
  return { press: !f.auto, locked: f.locked };
}

describe('a tile’s side', () => {
  it('the door standing in it, and what it is built as', () => {
    const d = newMapDocument('Tiles');
    const target = { cell: [0, 0, 0] as [number, number, number], side: 'N' as const };
    const m = tileSideMiddle(d, target);
    expect(m).toMatchObject({ x: 0, z: 4, y: 0, yaw: 0 });
    expect(tileSideDoor(d, target)).toBeNull();
    const door = { ...newScenarioEntity('door', [m.x, m.y, m.z], m.yaw, d) };
    const doc = applyCommand(d, { kind: 'addEntities', entities: [door] });
    expect(tileSideDoor(doc, target)?.id).toBe(door.id);
    expect(tileSideDoor(doc, { cell: [0, 0, 0], side: 'E' })).toBeNull();
    expect(typeof tileSideStyle(doc, target)).toBe('string');
  });
});

describe('v66', () => {
  it('a v65 map loads as it is: its doorways’ doors as derived, door entities where they stand', () => {
    expect(MAP_FORMAT_VERSION).toBeGreaterThanOrEqual(66);
    const doc = hall();
    const old = { ...doc, formatVersion: 65 };
    const m = migrateMapDocument(JSON.parse(JSON.stringify(old)));
    expect(m.fromVersion).toBe(65);
    expect(played(m.doc as unknown as MapDocument).entities).toEqual(played(doc).entities);
  });
});
