// MapMaker 2b, Adapting (docs/MAPMAKER_SHELL.md "Adapting"; map format v65): roofs from the solid wedge, fitted stairs in
// their sockets, rails round a stairwell, supports under a storey in the air, each part's rule and "Why this shape?",
// the per-building switches, the Walkable and headroom checks, Dig basement; and every part kind's bot and cover checks
// (a body's route over it in the navmesh, a shot through or over it).
import { beforeAll, describe, expect, it } from 'vitest';
import {
  BAY,
  BUILDING_EDGE_STYLES,
  MAP_FORMAT_VERSION,
  PhysicsWorld,
  STOREY,
  applyCommand,
  boxCorners,
  buildMapDecor,
  buildMapGeometry,
  buildingChecks,
  buildingsOn,
  checkSetPieceDefinition,
  coplanarOverlaps,
  deriveBuilding,
  digBasementCommand,
  eraseCommand,
  initPhysics,
  invertCommand,
  isWindow,
  loadMap,
  mapBayCentre,
  mapTerrainMesh,
  migrateMapDocument,
  navLinks,
  newMapDocument,
  newTerrain,
  openingCommand,
  partRuleOf,
  placedChecks,
  roofRise,
  roomCommand,
  sameExitKinds,
  serializeMap,
  setRoofCommand,
  setRuleCommand,
  slopeSlab,
  stairCommand,
  stairOptionsCommand,
  ownEdge,
  stairKindCommand,
  stairLinks,
  styleFits,
  whyThisShape,
  type BuildingData,
  type BuildingEdgeStyle,
  type EditCommand,
  type MapDocument,
  type SetPiecePart,
  type Vec3,
  visibleFaces,
  type WorldBox,
} from '../src/index.ts';
import { NavWorld, initNavigation } from '../src/match.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const blank = (): MapDocument => {
  const d = newMapDocument('Adapting');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, terrain: null };
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);
const played = (doc: MapDocument): MapDocument => {
  const r = loadMap(serializeMap(doc));
  if (!r.ok) throw new Error(r.issues.map((e) => e.message).join('; '));
  return r.map;
};
/** A block part as the box it becomes (map/geometry.ts: position is its bottom face's middle). */
const asBox = (p: SetPiecePart): Pick<WorldBox, 'min' | 'max' | 'yaw' | 'pitch' | 'roll'> => {
  const b = p as Extract<SetPiecePart, { kind: 'block' }>;
  const [x, y, z] = b.position;
  const [w, h, d] = b.size;
  return { min: [x - w / 2, y, z - d / 2], max: [x + w / 2, y + h, z + d / 2], yaw: b.yaw || undefined, pitch: b.pitch, roll: b.roll };
};
const partsOf = (b: BuildingData, rule: string) => {
  const d = deriveBuilding(b);
  return d.parts.filter((_, i) => d.rules[i] === rule);
};
/** A 4 × 4-bay hall (map bays 2..5 × 2..5) with a door in its south wall at bay (3, 2). */
const hall = (): MapDocument => {
  let doc = run(blank(), roomCommand(blank(), { x0: 2, y0: 2, x1: 5, y1: 5 }, 0));
  doc = run(doc, openingCommand(doc, { bay: [3, 2], side: 'S' }, 0, 'door'));
  return doc;
};
const only = (doc: MapDocument) => buildingsOn(doc)[0]!;
/** Faces that show and lie in one plane over each other (z-fighting), on the map as played. */
const fighting = (map: MapDocument) => {
  const boxes = [...buildMapGeometry(map), ...buildMapDecor(map)];
  return coplanarOverlaps(boxes, { faces: visibleFaces(boxes) }).map((o) => ({ at: o.center.map((v) => +v.toFixed(2)), a: boxes[o.a]!.sourceId, b: boxes[o.b]!.sourceId }));
};

describe('the solid wedge', () => {
  it('a tilted slab’s top face runs between the two points it is given (along x and z, either way)', () => {
    for (const [a, b, along] of [
      [[0, 1, 0], [6, 4, 0], 'x'],
      [[6, 1, 0], [0, 4, 0], 'x'],
      [[0, 1, 0], [0, 4, 6], 'z'],
      [[0, 1, 6], [0, 4, 0], 'z'],
    ] as const) {
      const c = boxCorners(asBox(slopeSlab(a, b, 2, 0.25, along, 'roof')));
      const top = [...c].sort((p, q) => q[1] - p[1]).slice(0, 4);
      // The highest corners sit over b, the lowest top ones over a.
      const hiY = Math.max(...top.map((p) => p[1]));
      expect(hiY).toBeCloseTo(b[1], 2);
      const atB = top.filter((p) => Math.abs(p[1] - b[1]) < 0.01);
      for (const p of atB) expect(along === 'x' ? p[0] : p[2]).toBeCloseTo(along === 'x' ? b[0] : b[2], 1);
    }
  });
});

describe('roofs from the footprint', () => {
  const box = (roof: BuildingData['roof']): BuildingData => ({ roof, storeys: [{ z: 0, bays: ['0,0', '1,0', '2,0', '0,1', '1,1', '2,1'] }] });
  for (const roof of ['gable', 'hip', 'lean_to', 'cone'] as const) {
    it(`${roof}: a solid wedge over the rooms, inside the outline, within a storey, tilts at most 45°`, () => {
      const b = box(roof);
      const d = deriveBuilding(b);
      const parts = partsOf(b, 'roof');
      expect(parts.length).toBeGreaterThan(3);
      const rect = { x0: -4, x1: 8, z0: -4, z1: 4 };
      for (const p of parts) {
        const blk = p as Extract<SetPiecePart, { kind: 'block' }>;
        expect(Math.abs(blk.pitch ?? 0)).toBeLessThanOrEqual(Math.PI / 4);
        expect(Math.abs(blk.roll ?? 0)).toBeLessThanOrEqual(Math.PI / 4);
        for (const c of boxCorners(asBox(p))) {
          expect(c[0]).toBeGreaterThanOrEqual(rect.x0 - 0.02);
          expect(c[0]).toBeLessThanOrEqual(rect.x1 + 0.02);
          expect(c[2]).toBeGreaterThanOrEqual(rect.z0 - 0.02);
          expect(c[2]).toBeLessThanOrEqual(rect.z1 + 0.02);
          expect(c[1]).toBeGreaterThanOrEqual(STOREY - 0.6);
          expect(c[1]).toBeLessThanOrEqual(2 * STOREY + 0.51);
        }
      }
      // Solid: the wedge's middle, a metre over the slab, is inside a course (no hollow attic).
      const mid = parts.filter((p) => !(p as { pitch?: number; roll?: number }).pitch && !(p as { roll?: number }).roll).map(asBox);
      expect(mid.some((q) => q.min[0] <= 2 && q.max[0] >= 2 && q.min[2] <= 0 && q.max[2] >= 0 && q.min[1] <= STOREY + 1 && q.max[1] >= STOREY + 1)).toBe(true);
      // A pitched roof has no parapet (its slopes run to the outline); the dome keeps its drum's.
      expect(partsOf(b, 'parapet').length > 0).toBe(roof === 'cone');
      expect(checkSetPieceDefinition({ ...buildingDefinitionOf(b) })).toEqual([]);
      expect(d.rules).toHaveLength(d.parts.length);
    });
  }
  it('rises with the span, its top under a storey however wide (inside the footprint’s levels)', () => {
    expect(roofRise('gable', { x0: 0, x1: 12, z0: 0, z1: 8 })).toBeCloseTo(4 * Math.tan((35 * Math.PI) / 180), 3);
    expect(roofRise('gable', { x0: 0, x1: 40, z0: 0, z1: 40 })).toBeCloseTo(STOREY - 0.5, 3);
    const bays = Array.from({ length: 16 }, (_, i) => `${i % 4},${Math.floor(i / 4)}`);
    for (const roof of ['gable', 'hip', 'lean_to', 'cone'] as const) expect(checkSetPieceDefinition(buildingDefinitionOf({ roof, storeys: [{ z: 0, bays }] })), roof).toEqual([]);
  });
  it('the Roof row changes it in one undo step; the map loads with no coplanar faces', () => {
    const doc = hall();
    const p = only(doc).placement.id;
    const after = run(doc, setRoofCommand(doc, p, 'gable'));
    expect(only(after).def.building.roof).toBe('gable');
    expect(fighting(played(after))).toEqual([]);
    expect(applyCommand(after, invertCommand(ok(setRoofCommand(doc, p, 'gable')).command))).toBeTruthy();
  });
});

import { buildingDefinition, stairExits } from '../src/index.ts';
import { stairArrival } from '../src/editor/building.ts';
const buildingDefinitionOf = (b: BuildingData) => buildingDefinition('local.t', 'T', b);

describe('fitted stairs', () => {
  // Each stepped onto from the bay behind it (a spiral: from the fourth bay of its socket), arriving where its shape leads.
  const cases = [
    { kind: 'straight', bay: [4, 3], dir: 'N', socket: 2, exit: [4, 5] },
    { kind: 'ramp', bay: [4, 3], dir: 'N', socket: 2, exit: [4, 5] },
    { kind: 'l', bay: [3, 3], dir: 'N', socket: 3, exit: [5, 4] },
    { kind: 'u', bay: [3, 3], dir: 'N', socket: 4, exit: [4, 2] },
    { kind: 'spiral', bay: [3, 3], dir: 'N', socket: 4, exit: [4, 3] },
  ] as const;
  for (const c of cases) {
    it(`${c.kind}: fills its socket, arrives where its shape leads, its top step level with the floor above; bots climb it and come down`, () => {
      let doc = hall();
      doc = run(doc, stairCommand(doc, c.bay[0], c.bay[1], 0, c.kind, c.dir));
      const link = stairLinks(doc)[0]!;
      expect(link.kind).toBe(c.kind);
      expect(link.bays).toHaveLength(c.socket);
      expect(link.top.max[1]).toBeCloseTo(STOREY, 2);
      const b = only(doc);
      expect(buildingChecks(b.def.building)).toEqual([]);
      expect(checkSetPieceDefinition(b.def)).toEqual([]);
      const map = played(doc);
      expect(fighting(map)).toEqual([]);
      const geo = buildMapGeometry(map);
      const physics = new PhysicsWorld(geo, mapTerrainMesh(map));
      const nav = NavWorld.build(geo, mapTerrainMesh(map), navLinks(map.entities, physics));
      const [tx, tz] = mapBayCentre(c.exit[0], c.exit[1]);
      const up: Vec3 = { x: tx, y: STOREY, z: tz };
      // In at the door (bay (3, 2)), up onto the floor where it arrives, and back down.
      const door: Vec3 = { x: 10, y: 0, z: 6 };
      for (const [from, to] of [
        [door, up],
        [up, door],
      ] as const) {
        const path = nav.findPath(from, to);
        expect(path?.length, `${c.kind} route`).toBeGreaterThan(0);
        const last = path!.at(-1)!;
        expect(Math.hypot(last.x - to.x, last.y - to.y, last.z - to.z), `${c.kind} reaches`).toBeLessThan(0.5);
      }
    });
  }
  // (v67) Stair options: the other hand, three bays long, open treads with handrails in wood or metal.
  const optionCases = [
    { name: 'an L turning left', kind: 'l', bay: [4, 3], options: { turn: 'left' }, socket: 3, exit: [2, 4] },
    { name: 'a U turning left', kind: 'u', bay: [4, 3], options: { turn: 'left' }, socket: 4, exit: [3, 2] },
    { name: 'a spiral turning left', kind: 'spiral', bay: [4, 3], options: { turn: 'left' }, socket: 4, exit: [3, 3] },
    // (In a hall six bays deep, so it arrives straight on past its top: bay (4, 6).)
    { name: 'a long straight stair', kind: 'straight', bay: [4, 3], options: { long: true }, socket: 3, exit: [4, 6], deep: true },
    { name: 'a long ramp with handrails', kind: 'ramp', bay: [4, 3], options: { long: true, rails: true }, socket: 3, exit: [4, 6], deep: true },
    { name: 'an open wooden stair with handrails', kind: 'straight', bay: [4, 3], options: { open: true, rails: true, look: 'wood' }, socket: 2, exit: [4, 5] },
    // (A side to step off to: a long stair, two bays of flight and a landing in its third, (4, 5); off into (3, 5) or (5, 5).)
    { name: 'a long stair stepping off to the left', kind: 'straight', bay: [4, 3], options: { long: true, exit: 'left' }, socket: 3, exit: [3, 5], deep: true },
    { name: 'a long open wooden stair with handrails stepping off to the right', kind: 'straight', bay: [4, 3], options: { long: true, exit: 'right', open: true, rails: true, look: 'wood' }, socket: 3, exit: [5, 5], deep: true },
    // (Two bays wide: columns 3 and 4, so it steps off into (3, 5) and (4, 5); the long one over three bays into (3, 6).)
    { name: 'a wide straight stair', kind: 'straight', bay: [3, 3], options: { wide: true }, socket: 4, exit: [4, 5] },
    { name: 'a wide long open wooden stair with handrails', kind: 'straight', bay: [3, 3], options: { wide: true, long: true, open: true, rails: true, look: 'wood' }, socket: 6, exit: [4, 6], deep: true },
    { name: 'a wide ramp', kind: 'ramp', bay: [3, 3], options: { wide: true }, socket: 4, exit: [4, 5] },
    { name: 'an open metal U with handrails', kind: 'u', bay: [3, 3], options: { open: true, rails: true, look: 'metal' }, socket: 4, exit: [4, 2] },
  ] as const;
  for (const c of optionCases) {
    it(`(v67) ${c.name}: its socket and exit, no checks, no coplanar faces; bots climb it and come down`, () => {
      let doc = hall();
      if ('deep' in c) {
        doc = run(blank(), roomCommand(blank(), { x0: 2, y0: 2, x1: 5, y1: 7 }, 0));
        doc = run(doc, openingCommand(doc, { bay: [3, 2], side: 'S' }, 0, 'door'));
      }
      doc = run(doc, stairCommand(doc, c.bay[0], c.bay[1], 0, c.kind, 'N', undefined, { options: c.options }));
      const b = only(doc);
      expect(b.def.building.storeys[0]!.stairs![0]).toMatchObject({ kind: c.kind, ...c.options });
      const link = stairLinks(doc)[0]!;
      expect(link.bays).toHaveLength(c.socket);
      expect(link.top.max[1]).toBeCloseTo(STOREY, 2);
      expect(buildingChecks(b.def.building)).toEqual([]);
      expect(checkSetPieceDefinition(b.def)).toEqual([]);
      const map = played(doc);
      expect(fighting(map)).toEqual([]);
      const geo = buildMapGeometry(map);
      const physics = new PhysicsWorld(geo, mapTerrainMesh(map));
      const nav = NavWorld.build(geo, mapTerrainMesh(map), navLinks(map.entities, physics));
      const [tx, tz] = mapBayCentre(c.exit[0], c.exit[1]);
      const up: Vec3 = { x: tx, y: STOREY, z: tz };
      const door: Vec3 = { x: 10, y: 0, z: 6 };
      for (const [from, to] of [
        [door, up],
        [up, door],
      ] as const) {
        const path = nav.findPath(from, to);
        expect(path?.length, `${c.name} route`).toBeGreaterThan(0);
        const last = path!.at(-1)!;
        expect(Math.hypot(last.x - to.x, last.y - to.y, last.z - to.z), `${c.name} reaches`).toBeLessThan(0.5);
      }
    });
  }
  it('(v67) stepping off to a side comes with the long stair: set together, refused without its bay, gone when the stair is short again', () => {
    // A hall four bays wide, six deep (2..5 × 2..7); the stair up column 5, against the east wall.
    let doc = run(blank(), roomCommand(blank(), { x0: 2, y0: 2, x1: 5, y1: 7 }, 0));
    doc = run(doc, openingCommand(doc, { bay: [3, 2], side: 'S' }, 0, 'door'));
    doc = run(doc, stairCommand(doc, 5, 3, 0, 'straight', 'N'));
    const stair = () => only(doc).def.building.storeys[0]!.stairs![0]!;
    // Alone it does nothing (a short stair has no landing bay): refused as no change.
    expect(stairOptionsCommand(doc, 5, 3, 0, { exit: 'left' })).toMatchObject({ error: 'The stair is like that already' });
    // To the right is outside the hall.
    expect(stairOptionsCommand(doc, 5, 3, 0, { long: true, exit: 'right' })).toMatchObject({ error: expect.stringMatching(/stepping off to the right needs the bay right/) });
    doc = run(doc, stairOptionsCommand(doc, 5, 3, 0, { long: true, exit: 'left' }));
    expect(stair()).toMatchObject({ long: true, exit: 'left' });
    const b = only(doc);
    expect(stairArrival(b.def.building, 0, stair())).toBe(stairExits(stair()).map(([x, y]) => `${x},${y}`)[0]);
    expect(buildingChecks(b.def.building)).toEqual([]);
    doc = run(doc, stairOptionsCommand(doc, 5, 3, 0, { long: null }));
    expect(stair().exit).toBeUndefined();
    expect(stair().long).toBeUndefined();
  });
  it('(v67) a stair made two bays wide takes the column to its right and both bays past its top; refused without them; a wide stair goes straight on', () => {
    let doc = run(blank(), roomCommand(blank(), { x0: 2, y0: 2, x1: 5, y1: 7 }, 0));
    doc = run(doc, openingCommand(doc, { bay: [3, 2], side: 'S' }, 0, 'door'));
    doc = run(doc, stairCommand(doc, 5, 3, 0, 'straight', 'N'));
    // Column 5 is against the east wall: nothing to its right.
    expect(stairOptionsCommand(doc, 5, 3, 0, { wide: true })).toMatchObject({ error: expect.stringContaining('two bays wide needs all its bays') });
    let mid = run(blank(), roomCommand(blank(), { x0: 2, y0: 2, x1: 5, y1: 7 }, 0));
    mid = run(mid, openingCommand(mid, { bay: [3, 2], side: 'S' }, 0, 'door'));
    mid = run(mid, stairCommand(mid, 3, 3, 0, 'straight', 'N'));
    mid = run(mid, stairOptionsCommand(mid, 3, 3, 0, { long: true, exit: 'left' }));
    mid = run(mid, stairOptionsCommand(mid, 3, 3, 0, { wide: true }));
    const s = only(mid).def.building.storeys[0]!.stairs![0]!;
    expect(s).toMatchObject({ wide: true, long: true });
    expect(s.exit).toBeUndefined();
    expect(stairLinks(mid)[0]!.bays.map(([x, y]) => `${x},${y}`)).toEqual(['3,3', '3,4', '3,5', '4,3', '4,4', '4,5']);
    // The floor above (the building's own bays, from its corner): its six stairwell bays and the two it steps off into.
    expect([...only(mid).def.building.storeys[1]!.bays].sort()).toEqual(['1,1', '1,2', '1,3', '1,4', '2,1', '2,2', '2,3', '2,4']);
    expect(buildingChecks(only(mid).def.building)).toEqual([]);
  });
  it('a Room dragged over an upper level walls the stair landing\'s open sides: no side of the storey left open', () => {
    let doc = run(blank(), roomCommand(blank(), { x0: 2, y0: 2, x1: 5, y1: 5 }, 0));
    doc = run(doc, openingCommand(doc, { bay: [3, 2], side: 'S' }, 0, 'door'));
    doc = run(doc, stairCommand(doc, 5, 3, 0, 'straight', 'N'));
    const up = () => only(doc).def.building.storeys.find((q) => q.z === 1)!;
    // The landing alone: its sides are open.
    expect(Object.values(up().edges ?? {})).toContain('open');
    doc = run(doc, roomCommand(doc, { x0: 2, y0: 2, x1: 5, y1: 5 }, 1));
    expect(buildingsOn(doc)).toHaveLength(1);
    expect(up().bays.length).toBe(16);
    expect(Object.values(up().edges ?? {})).not.toContain('open');
    expect(buildingChecks(only(doc).def.building)).toEqual([]);
    // A Floor drawn the same way leaves the landing's sides as they were (a terrace).
    let terrace = run(blank(), roomCommand(blank(), { x0: 2, y0: 2, x1: 5, y1: 5 }, 0));
    terrace = run(terrace, stairCommand(terrace, 5, 3, 0, 'straight', 'N'));
    terrace = run(terrace, roomCommand(terrace, { x0: 2, y0: 2, x1: 5, y1: 5 }, 1, 'floor'));
    expect(Object.values(buildingsOn(terrace)[0]!.def.building.storeys.find((q) => q.z === 1)!.edges ?? {})).toContain('open');
  });
  it('an outside stair up a wall to a door on the floor above: the upper wall stays, the landing is open, the checks pass, bots climb it into the room', () => {
    // A house four bays square, two storeys; a metal stair outside its east wall, a door from its landing on Level 1.
    let doc = run(blank(), roomCommand(blank(), { x0: 2, y0: 2, x1: 5, y1: 5 }, 0));
    doc = run(doc, openingCommand(doc, { bay: [3, 2], side: 'S' }, 0, 'door'));
    doc = run(doc, roomCommand(doc, { x0: 2, y0: 2, x1: 5, y1: 5 }, 1));
    doc = run(doc, stairCommand(doc, 6, 2, 0, 'straight', 'N', undefined, { options: { look: 'metal', open: true, rails: true } }));
    expect(buildingsOn(doc)).toHaveLength(1);
    // Before a door: the room upstairs is still walled off from the landing (its wall did not go with the join).
    const up = () => only(doc).def.building.storeys.find((q) => q.z === 1)!;
    expect(up().edges).toMatchObject({ '3,0:E': 'wall', '3,1:E': 'wall', '3,2:E': 'wall', '4,2:E': 'open', '4,2:N': 'open' });
    expect(buildingChecks(only(doc).def.building).map((c) => c.message)).toEqual([expect.stringContaining('Level 1: 16 bays can’t be walked to')]);
    doc = run(doc, openingCommand(doc, { bay: [5, 4], side: 'E' }, 1, 'door'));
    const b = only(doc);
    expect(up().edges).toMatchObject({ '3,0:E': 'wall', '3,1:E': 'wall', '3,2:E': { style: 'door', door: { press: true } } });
    expect(buildingChecks(b.def.building)).toEqual([]);
    expect(checkSetPieceDefinition(b.def)).toEqual([]);
    const map = played(doc);
    const geo = buildMapGeometry(map);
    const physics = new PhysicsWorld(geo, mapTerrainMesh(map));
    const nav = NavWorld.build(geo, mapTerrainMesh(map), navLinks(map.entities, physics));
    // From the stair's foot (its first treads, at the building's edge) to the middle of the room upstairs, and back.
    const [fx, fz] = mapBayCentre(6, 2);
    const [tx, tz] = mapBayCentre(4, 4);
    const from: Vec3 = { x: fx, y: 2 * (STOREY / 16), z: fz - 1.2 };
    const to: Vec3 = { x: tx, y: STOREY, z: tz };
    const path = nav.findPath(from, to);
    expect(path?.length).toBeGreaterThan(0);
    const last = path!.at(-1)!;
    expect(Math.hypot(last.x - to.x, last.y - to.y, last.z - to.z)).toBeLessThan(0.5);
  });
  for (const kind of ['u', 'spiral'] as const) {
    it(`(v67) a ${kind === 'u' ? 'U' : 'spiral'} stair over the same stair below carries it on up (a stair tower): no checks, bots climb two storeys and come down`, () => {
      let doc = hall();
      doc = run(doc, stairCommand(doc, 3, 3, 0, kind, 'N'));
      // A straight stair can't stand in the stairwell; the same stair, from the same bay, can.
      expect(stairCommand(doc, 3, 3, 1, 'straight', 'N')).toMatchObject({ error: expect.stringContaining('carries the one below on up') });
      doc = run(doc, stairCommand(doc, 3, 3, 1, kind, 'N'));
      const b = only(doc);
      expect(b.def.building.storeys.map((q) => q.stairs?.length ?? 0)).toEqual([1, 1, 0]);
      expect(buildingChecks(b.def.building)).toEqual([]);
      expect(checkSetPieceDefinition(b.def)).toEqual([]);
      const map = played(doc);
      expect(fighting(map)).toEqual([]);
      const geo = buildMapGeometry(map);
      const physics = new PhysicsWorld(geo, mapTerrainMesh(map));
      const nav = NavWorld.build(geo, mapTerrainMesh(map), navLinks(map.entities, physics));
      const top = stairArrival(b.def.building, 1, b.def.building.storeys[1]!.stairs![0]!)!.split(',').map(Number) as [number, number];
      // (The building's own bays start at the hall's corner, map bay (2, 2).)
      const [tx, tz] = mapBayCentre(top[0] + 2, top[1] + 2);
      const up: Vec3 = { x: tx, y: 2 * STOREY, z: tz };
      const door: Vec3 = { x: 10, y: 0, z: 6 };
      for (const [from, to] of [
        [door, up],
        [up, door],
      ] as const) {
        const path = nav.findPath(from, to);
        expect(path?.length, `${kind} tower route`).toBeGreaterThan(0);
        const last = path!.at(-1)!;
        expect(Math.hypot(last.x - to.x, last.y - to.y, last.z - to.z), `${kind} tower reaches`).toBeLessThan(0.5);
      }
    });
  }
  it('(v67) a stair’s options change on its card: the look in place, the hand and the length move its socket (refused where it won’t fit), one undo step', () => {
    // A hall five bays wide (2..6 × 2..5), so an L from its middle column fits either hand.
    let doc = run(blank(), roomCommand(blank(), { x0: 2, y0: 2, x1: 6, y1: 5 }, 0));
    doc = run(doc, openingCommand(doc, { bay: [3, 2], side: 'S' }, 0, 'door'));
    doc = run(doc, stairCommand(doc, 4, 3, 0, 'l', 'N'));
    const stair = () => only(doc).def.building.storeys[0]!.stairs![0]!;
    const well = () => [...only(doc).def.building.storeys[1]!.bays].sort();
    expect(stair().turn).toBeUndefined();
    const before = doc;
    // Wood, open treads, rails: the same bays.
    const wellBefore = well();
    doc = run(doc, stairOptionsCommand(doc, 4, 3, 0, { look: 'wood', open: true, rails: true }));
    expect(stair()).toMatchObject({ look: 'wood', open: true, rails: true });
    expect(well()).toEqual(wellBefore);
    // Back to stone: the option is dropped, not stored as a default.
    doc = run(doc, stairOptionsCommand(doc, 4, 3, 0, { look: null, open: null, rails: null }));
    expect(doc.setPieceDefs).toEqual(before.setPieceDefs);
    expect(stairOptionsCommand(doc, 4, 3, 0, { look: null })).toMatchObject({ error: expect.stringContaining('already') });
    // The other hand: its second flight goes left, it arrives left of its top bay.
    doc = run(doc, stairOptionsCommand(doc, 4, 3, 0, { turn: 'left' }));
    expect(stair().turn).toBe('left');
    expect(stairLinks(doc)[0]!.bays.map(([x, y]) => `${x},${y}`)).toEqual(['4,3', '4,4', '3,4']);
    expect(buildingChecks(only(doc).def.building)).toEqual([]);
    // Options a kind doesn't take are left out; a hand that leads out of the building is refused with the reason.
    expect(stairOptionsCommand(doc, 4, 3, 0, { long: true })).toMatchObject({ error: expect.stringContaining('already') });
    let edge = hall();
    edge = run(edge, stairCommand(edge, 2, 3, 0, 'l', 'N'));
    expect(stairOptionsCommand(edge, 2, 3, 0, { turn: 'left' })).toMatchObject({ error: expect.stringContaining('in the building') });
    // A straight stair made long takes the third bay; made short again it gives it back.
    let long = hall();
    long = run(long, stairCommand(long, 4, 3, 0, 'straight', 'N'));
    long = run(long, stairOptionsCommand(long, 4, 3, 0, { long: true }));
    expect(stairLinks(long)[0]!.bays).toHaveLength(3);
    expect(buildingChecks(only(long).def.building)).toEqual([]);
    expect(played(long).formatVersion).toBe(MAP_FORMAT_VERSION);
  });
  it('a flight started against a wall: the Walkable check says so (nothing behind its first step); placed by itself it turns to have room', () => {
    const doc = hall();
    // Bay (4, 2) on the south wall: climbing north its first step is against the wall.
    const against = run(doc, stairCommand(doc, 4, 2, 0, 'straight', 'N'));
    const checks = buildingChecks(only(against).def.building);
    expect(checks[0]).toMatchObject({ check: 'walkable', message: expect.stringContaining('starts against a wall') });
    // (And so the floor it climbs to can't be walked to.)
    expect(checks[1]).toMatchObject({ check: 'walkable', message: expect.stringContaining('Level 1') });
    // Left to choose, it climbs with the bay behind it open (here east, from (3, 2)... or north from (4, 2)'s inside).
    const chosen = run(doc, stairCommand(doc, 4, 3, 0));
    expect(buildingChecks(only(chosen).def.building)).toEqual([]);
  });
  it('the command says a flight has nothing behind its first step (for the hover’s warning), and not when it has', () => {
    const doc = hall();
    // Against the south wall, and from the hall's corner bay with no direction given (no way on any way round).
    expect(stairCommand(doc, 4, 2, 0, 'straight', 'N')).toMatchObject({ blocked: true });
    expect(stairCommand(doc, 5, 2, 0)).toMatchObject({ blocked: true });
    const inside = stairCommand(doc, 4, 3, 0);
    expect('error' in inside).toBe(false);
    expect((inside as { blocked?: boolean }).blocked).toBeUndefined();
  });
  it('an edge is named from the building’s own bay (ownEdge): its south wall from the bay inside, an inner edge as given', () => {
    const doc = hall();
    // The hall is bays (2..5, 2..5): the north side of bay (3, 1), outside, is the south side of (3, 2).
    expect(ownEdge(doc, { bay: [3, 1], side: 'N' }, 0)).toEqual({ bay: [3, 2], side: 'S' });
    expect(ownEdge(doc, { bay: [6, 3], side: 'W' }, 0)).toEqual({ bay: [5, 3], side: 'E' });
    expect(ownEdge(doc, { bay: [3, 2], side: 'S' }, 0)).toEqual({ bay: [3, 2], side: 'S' });
    expect(ownEdge(doc, { bay: [3, 3], side: 'E' }, 0)).toEqual({ bay: [3, 3], side: 'E' });
    // Open ground both sides: as given.
    expect(ownEdge(doc, { bay: [9, 9], side: 'N' }, 0)).toEqual({ bay: [9, 9], side: 'N' });
  });
  it('more stairs beside the first: every landing is a floor only, no walls, ceiling or parapet of its own', () => {
    // (Owner, 2026-12-12: two pairs of stairs in one room; the second stair of each pair walled its landing in.)
    let doc = run(blank(), roomCommand(blank(), { x0: 2, y0: 2, x1: 7, y1: 5 }, 0));
    doc = run(doc, openingCommand(doc, { bay: [5, 2], side: 'S' }, 0, 'door'));
    const before = deriveBuilding(only(doc).def.building);
    const parapets = before.rules.filter((r) => r === 'parapet').length;
    for (const [x, y] of [[3, 3], [4, 3], [6, 3], [7, 3]] as const) doc = run(doc, stairCommand(doc, x, y, 0, 'straight', 'N'));
    const b = only(doc).def.building;
    const d = deriveBuilding(b);
    const above = (rule: string) => d.parts.filter((p, i) => d.rules[i] === rule && (p as { position: number[] }).position[1]! >= STOREY - 0.6).length;
    expect(b.storeys.find((s) => s.z === 1)!.bays).toHaveLength(12);
    expect(above('wall')).toBe(0);
    expect(above('corner')).toBe(0);
    // Nothing two storeys up, and the roof's parapet only where it was (less where the landings sit).
    expect(d.parts.filter((p) => (p as { position: number[] }).position[1]! >= 2 * STOREY - 0.6)).toHaveLength(0);
    expect(d.rules.filter((r) => r === 'parapet').length).toBeLessThanOrEqual(parapets + 4);
    expect(buildingChecks(b)).toEqual([]);
  });
  it('straight flights side by side, the same way up, join into one wide flight; a lone one, or one turned, keeps its width', () => {
    // (Owner, 2026-12-12: "those pairs would just join into a wider staircase going up".)
    const room = () => {
      const d = run(blank(), roomCommand(blank(), { x0: 2, y0: 2, x1: 7, y1: 5 }, 0));
      return run(d, openingCommand(d, { bay: [5, 2], side: 'S' }, 0, 'door'));
    };
    /** The x extent of the stair parts (the flights climb north: x is across them). */
    const across = (doc: MapDocument) => {
      const xs = partsOf(only(doc).def.building, 'stair').map((p) => asBox(p)).flatMap((b) => [b.min[0], b.max[0]]);
      return [Math.min(...xs), Math.max(...xs)].map((v) => +v.toFixed(2));
    };
    let one = room();
    one = run(one, stairCommand(one, 3, 3, 0, 'straight', 'N'));
    const [a0, a1] = across(one);
    expect(a1! - a0!).toBeCloseTo(3);
    let two = run(one, stairCommand(one, 4, 3, 0, 'straight', 'N'));
    const [b0, b1] = across(two);
    // Two bays less the half metre left at each outer side: no gap between them.
    expect(b1! - b0!).toBeCloseTo(7);
    const treads = partsOf(only(two).def.building, 'stair').map((p) => asBox(p));
    const line = (a0! + a1!) / 2 + BAY / 2;
    expect(treads.filter((t) => Math.abs(t.max[0] - line) < 0.01).length).toBe(16);
    expect(treads.filter((t) => Math.abs(t.min[0] - line) < 0.01).length).toBe(16);
    expect(fighting(played(two))).toEqual([]);
    expect(buildingChecks(only(two).def.building)).toEqual([]);
    // A third makes it three bays wide; the middle one fills its bay.
    two = run(two, stairCommand(two, 5, 3, 0, 'straight', 'N'));
    const [c0, c1] = across(two);
    expect(c1! - c0!).toBeCloseTo(11);
    // A ramp beside a flight does not join it (another kind), nor does a flight climbing the other way.
    let mixed = run(one, stairCommand(one, 4, 3, 0, 'ramp', 'N'));
    expect(across(mixed)[1]! - across(mixed)[0]!).toBeCloseTo(7);
    expect(partsOf(only(mixed).def.building, 'stair').map((p) => asBox(p)).some((t) => Math.abs(t.max[0] - line) < 0.01 || Math.abs(t.min[0] - line) < 0.01)).toBe(false);
    mixed = run(one, stairCommand(one, 4, 4, 0, 'straight', 'S'));
    expect(partsOf(only(mixed).def.building, 'stair').map((p) => asBox(p)).some((t) => Math.abs(t.max[0] - line) < 0.01 || Math.abs(t.min[0] - line) < 0.01)).toBe(false);
    // Two ramps join, and bots still climb the pair.
    let ramps = room();
    ramps = run(ramps, stairCommand(ramps, 3, 3, 0, 'ramp', 'N'));
    ramps = run(ramps, stairCommand(ramps, 4, 3, 0, 'ramp', 'N'));
    expect(buildingChecks(only(ramps).def.building)).toEqual([]);
    expect(fighting(played(ramps))).toEqual([]);
    // With handrails: one down each outer side, none down the middle of the pair (two rails and four posts each alone,
    // so the pair has as many parts fewer as one stair's rail and its two posts, twice).
    const railed = (n: number) => {
      let d = room();
      for (let i = 0; i < n; i++) d = run(d, stairCommand(d, 3 + i, 3, 0, 'straight', 'N', undefined, { options: { rails: true } }));
      return d;
    };
    const count = (d: MapDocument) => partsOf(only(d).def.building, 'stair').length;
    const bare = count(one);
    const perRail = (count(railed(1)) - bare) / 2;
    expect(count(railed(2))).toBe(2 * bare + 2 * perRail);
    expect(fighting(played(railed(2)))).toEqual([]);
    // A long flight beside a short one stays apart (they end in different bays); two long ones join; a wide one joins
    // the flight past its second bay.
    const span = (d: MapDocument) => across(d)[1]! - across(d)[0]!;
    let long = room();
    long = run(long, stairCommand(long, 3, 3, 0, 'straight', 'N', undefined, { options: { wide: true } }));
    expect(span(long)).toBeCloseTo(7);
    long = run(long, stairCommand(long, 5, 3, 0, 'straight', 'N'));
    expect(span(long)).toBeCloseTo(11);
    expect(buildingChecks(only(long).def.building)).toEqual([]);
  });
  it('a kind that can’t arrive where its shape leads is refused, with the reason', () => {
    const doc = hall();
    // An L by the hall's east wall would arrive outside it; a U on its north row has no room for its socket.
    expect(stairCommand(doc, 4, 3, 0, 'l', 'N')).toMatchObject({ error: expect.stringContaining('right of its top bay') });
    expect(stairCommand(doc, 2, 5, 0, 'u', 'N')).toMatchObject({ error: expect.any(String) });
  });
  it('Change stair type offers only kinds with the same socket and way out', () => {
    expect(sameExitKinds('straight')).toEqual(['straight', 'ramp']);
    expect(sameExitKinds('l')).toEqual(['l']);
    let doc = hall();
    doc = run(doc, stairCommand(doc, 4, 2, 0, 'straight', 'N'));
    doc = run(doc, stairKindCommand(doc, 4, 2, 0, 'ramp'));
    expect(only(doc).def.building.storeys[0]!.stairs![0]!.kind).toBe('ramp');
    expect(stairKindCommand(doc, 4, 2, 0, 'spiral')).toMatchObject({ error: expect.stringContaining("doesn't fit") });
  });
  it('rails round the stairwell on the floor above, but where the stair arrives', () => {
    // A two-storey hall: a straight stair from the ground climbs into Level 1's floor.
    const b: BuildingData = {
      roof: 'flat',
      storeys: [
        { z: 0, bays: ['0,0', '1,0', '2,0', '0,1', '1,1', '2,1', '0,2', '1,2', '2,2'], stairs: [{ kind: 'straight', bay: '1,0', dir: 'N', storeys: 1 }] },
        { z: 1, bays: ['0,0', '1,0', '2,0', '0,1', '1,1', '2,1', '0,2', '1,2', '2,2'] },
      ],
    };
    const rails = partsOf(b, 'rail');
    // The well is bays (1,0) and (1,1); open sides with floor beyond: W and E of both (4), not N of (1,1) (the arrival).
    expect(rails).toHaveLength(4);
    for (const r of rails) expect((r as { doorways?: { style: string }[] }).doorways?.[0]?.style).toBe('railing');
    expect(partsOf({ ...b, off: ['rails'] }, 'rail')).toHaveLength(0);
  });
});

describe('supports', () => {
  it('a room drawn on Level 1 over open ground stands on the ground level, carried by posts, beams and footings (1d’s open point (b))', () => {
    // (On open ground: a flat field, which bots walk.)
    const field: MapDocument = { ...blank(), terrain: newTerrain(64, 2) };
    const doc = run(field, roomCommand(field, { x0: 2, y0: 2, x1: 4, y1: 3 }, 1));
    const b = only(doc);
    expect(b.placement.z).toBe(0);
    expect(b.def.building.storeys.map((s) => s.z)).toEqual([1]);
    const sup = partsOf(b.def.building, 'support');
    // 3 × 2 bays: 10 corners on its outline, each a post and a footing; four beams.
    const posts = sup.filter((p) => (p as { size: [number, number, number] }).size[1] > 3);
    expect(posts).toHaveLength(10);
    for (const p of posts) {
      const q = p as { position: [number, number, number]; size: [number, number, number] };
      expect(q.position[1]).toBe(0);
      expect(q.position[1] + q.size[1]).toBeCloseTo(STOREY - 0.5, 3);
    }
    expect(checkSetPieceDefinition(b.def)).toEqual([]);
    expect(b.def.footprint.levels[0]).toBe(0);
    const map = played(doc);
    expect(fighting(map)).toEqual([]);
    // Bots walk under it, between its posts.
    const geo = buildMapGeometry(map);
    const physics = new PhysicsWorld(geo, mapTerrainMesh(map));
    const nav = NavWorld.build(geo, mapTerrainMesh(map), navLinks(map.entities, physics));
    const path = nav.findPath({ x: 4, y: 0, z: -4 }, { x: 14, y: 0, z: 18 });
    expect(path?.length).toBeGreaterThan(0);
    expect(path!.at(-1)).toMatchObject({ x: expect.closeTo(14, 0), z: expect.closeTo(18, 0) });
    expect(path!.some((p) => p.x > 5 && p.x < 15 && p.z > 5 && p.z < 11)).toBe(true);
    // Supports off: none, and the check says it stands in the air.
    const off = run(doc, setRuleCommand(doc, b.placement.id, 'supports', false));
    expect(partsOf(only(off).def.building, 'support')).toHaveLength(0);
    expect(buildingChecks(only(off).def.building).some((c) => c.check === 'air')).toBe(true);
  });
  it('knee braces on tall posts stay 2.25 m over the foot; a storey over the one below needs none', () => {
    const high: BuildingData = { roof: 'flat', storeys: [{ z: 2, bays: ['0,0'] }] };
    const sup = partsOf(high, 'support');
    const braces = sup.filter((p) => (p as { pitch?: number; roll?: number }).pitch || (p as { roll?: number }).roll);
    expect(braces.length).toBeGreaterThan(0);
    for (const br of braces) for (const c of boxCorners(asBox(br))) expect(c[1]).toBeGreaterThanOrEqual(2.25 - 0.2);
    const carried: BuildingData = { roof: 'flat', storeys: [{ z: 0, bays: ['0,0', '1,0'] }, { z: 1, bays: ['0,0', '1,0'] }] };
    expect(partsOf(carried, 'support')).toHaveLength(0);
    // An overhang: Level 1 one bay past the ground storey gets posts at its two outer corners only.
    const over: BuildingData = { roof: 'flat', storeys: [{ z: 0, bays: ['0,0'] }, { z: 1, bays: ['0,0', '1,0'] }] };
    const posts = partsOf(over, 'support').filter((p) => (p as { size: [number, number, number] }).size[1] > 3);
    expect(posts).toHaveLength(2);
  });
});

describe('each part’s rule, "Why this shape?", the switches', () => {
  it('every part names the rule that made it; the hover finds it from the part’s id', () => {
    let doc = hall();
    doc = run(doc, setRoofCommand(doc, only(doc).placement.id, 'gable'));
    doc = run(doc, stairCommand(doc, 4, 2, 0, 'straight', 'N'));
    const b = only(doc);
    const d = deriveBuilding(b.def.building);
    expect(new Set(d.rules)).toEqual(new Set(['floor', 'wall', 'opening', 'door', 'corner', 'ceiling', 'roof', 'stair']));
    const i = d.rules.indexOf('roof');
    const hit = partRuleOf(doc, `sp_${b.placement.id}_${i}`)!;
    expect(hit).toMatchObject({ rule: 'roof', stale: false });
    expect(hit.info.why).toContain('Roof: Gable over each rectangle');
    const why = whyThisShape(b.def.building);
    expect(why.map((w) => w.rule)).toEqual(['floor', 'wall', 'opening', 'door', 'corner', 'ceiling', 'roof', 'stair', 'rail', 'support']);
    expect(why.find((w) => w.rule === 'support')).toMatchObject({ parts: 0, on: true, switch: 'supports' });
  });
  it('a switch turns a rule off and on (v65 `off`), one undo step each', () => {
    const doc = hall();
    const p = only(doc).placement.id;
    const off = run(doc, setRuleCommand(doc, p, 'ceilings', false));
    expect(only(off).def.building.off).toEqual(['ceilings']);
    expect(partsOf(only(off).def.building, 'ceiling')).toHaveLength(0);
    expect(setRuleCommand(off, p, 'ceilings', false)).toMatchObject({ error: expect.any(String) });
    const on = run(off, setRuleCommand(off, p, 'ceilings', true));
    expect(only(on).def.building.off).toBeUndefined();
  });
});

describe('Walkable and headroom checks', () => {
  it('a closed room can’t be walked into; a door fixes it', () => {
    const shut = run(blank(), roomCommand(blank(), { x0: 2, y0: 2, x1: 3, y1: 3 }, 0));
    expect(buildingChecks(only(shut).def.building)).toMatchObject([{ check: 'walkable', message: expect.stringContaining('no doorway') }]);
    expect(buildingChecks(only(hall()).def.building)).toEqual([]);
  });
  it('a stair whose stairwell is closed over it: headroom; an upper floor no stair reaches: walkable; on the map in bay names', () => {
    let doc = hall();
    doc = run(doc, stairCommand(doc, 4, 3, 0, 'straight', 'N'));
    expect(buildingChecks(only(doc).def.building)).toEqual([]);
    // Take the landing's bays away: the stair climbs into the roof slab.
    const b = only(doc);
    const landing = b.def.building.storeys.find((s) => s.z === 1)!;
    const shut: BuildingData = { ...b.def.building, storeys: b.def.building.storeys.filter((s) => s.z === 0) };
    expect(landing.bays.length).toBeGreaterThan(0);
    expect(buildingChecks(shut).map((c) => c.check)).toContain('headroom');
    const island: BuildingData = { ...b.def.building, storeys: [b.def.building.storeys[0]!, { z: 1, bays: [...landing.bays, '0,2'] }, { z: 2, bays: ['0,0'] }] };
    const checks = buildingChecks(island);
    expect(checks.some((c) => c.check === 'walkable' && c.message.startsWith('Level 2'))).toBe(true);
    const placed = placedChecks(doc, { ...b, def: { ...b.def, building: island } });
    expect(placed.find((c) => c.check === 'walkable')!.at).toMatch(/^[A-Z]+\d+/);
  });
});

describe('Dig basement', () => {
  it('a storey under the ground one, walled round, a stair up to the ground floor; one undo step; no windows in its outer walls', () => {
    const doc = hall();
    const p = only(doc).placement.id;
    const r = ok(digBasementCommand(doc, p));
    expect(r.level).toBe(-1);
    expect(r.stair).toBe(true);
    const dug = applyCommand(doc, r.command);
    const b = only(dug).def.building;
    const base = b.storeys.find((s) => s.z === -1)!;
    expect(base.bays).toHaveLength(16);
    expect(buildingChecks(b)).toEqual([]);
    // (LONG-BUILDING) Dug again, it goes one level deeper, under the basement.
    expect(digBasementCommand(dug, p)).toMatchObject({ level: -2 });
    // Its outline walls take a door, never a window.
    expect(openingCommand(dug, { bay: [2, 3], side: 'W' }, -1, 'window')).toMatchObject({ error: expect.stringContaining('no windows') });
    expect('error' in openingCommand(dug, { bay: [2, 3], side: 'W' }, -1, 'door')).toBe(false);
    // (BASEMENT-WINDOWS, 25 Dec: Twin sash and Classroom windows, a Shopfront and an Embrasure went in.) Every style with
    // a sill, one bay or two; on the ground floor above each has its place; those with their opening down to the floor go in.
    const windows = BUILDING_EDGE_STYLES.filter(isWindow);
    expect(windows).toEqual(expect.arrayContaining(['windows_sash', 'windows_school', 'shopfront', 'embrasure', 'slit', 'window']));
    const wide = (s: BuildingEdgeStyle): boolean => !styleFits(s, BAY / 2);
    for (const s of windows) {
      const at = (level: number) => openingCommand(dug, { bay: [2, 3], side: 'W' }, level, s, wide(s));
      expect(at(-1), s).toMatchObject({ error: expect.stringContaining('no windows') });
      expect('error' in at(0), s).toBe(false);
    }
    for (const s of ['door', 'door_arched', 'arch', 'bars_gate', 'shutter', 'half'] as const) expect('error' in openingCommand(dug, { bay: [2, 3], side: 'W' }, -1, s, wide(s)), s).toBe(false);
    // A basement saved with one keeps it, drawn as it was: only the tool says no.
    const upstairs = only(applyCommand(dug, ok(openingCommand(dug, { bay: [2, 3], side: 'W' }, 0, 'windows_sash', true)).command)).def.building;
    const saved = { ...upstairs, storeys: upstairs.storeys.map((s) => (s.z === -1 ? { ...s, edges: upstairs.storeys.find((g) => g.z === 0)!.edges } : { ...s, edges: undefined })) } as BuildingData;
    expect(JSON.stringify(deriveBuilding(saved).parts)).toContain('windows_sash');
    const map = played(dug);
    expect(fighting(map)).toEqual([]);
    expect(applyCommand(dug, invertCommand(r.command)).setPieceDefs).toEqual(doc.setPieceDefs);
  });
});

describe('cover', () => {
  it('a wall stops a shot at chest height; a half wall only below the waist; a pitched roof is solid through', () => {
    let doc = run(blank(), roomCommand(blank(), { x0: 2, y0: 2, x1: 4, y1: 3 }, 0));
    doc = run(doc, openingCommand(doc, { bay: [3, 2], side: 'S' }, 0, 'half'));
    doc = run(doc, setRoofCommand(doc, only(doc).placement.id, 'gable'));
    const map = played(doc);
    const physics = new PhysicsWorld(buildMapGeometry(map), mapTerrainMesh(map));
    const north: Vec3 = { x: 0, y: 0, z: 1 };
    // Through the plain south wall at bay (2, 2), chest height: stopped at the wall (z 4).
    const wall = physics.raycastBoxes({ x: 6, y: 1.4, z: 0 }, north, 10);
    expect(wall?.dist).toBeCloseTo(4, 0);
    // The half wall at bay (3, 2): stopped at 0.8 m, over it at 1.6 m the shot goes on into the room.
    expect(physics.raycastBoxes({ x: 10, y: 0.8, z: 0 }, north, 10)?.dist).toBeCloseTo(4, 0);
    const over = physics.raycastBoxes({ x: 10, y: 1.6, z: 0 }, north, 10);
    expect(over === null || over.dist > 6).toBe(true);
    // The roof: a shot along the ridge's line a metre over the slab, from outside the gable end, stops at that end (x 4).
    const ridge = physics.raycastBoxes({ x: -2, y: STOREY + 1, z: 8 }, { x: 1, y: 0, z: 0 }, 30);
    expect(ridge).not.toBeNull();
    expect(ridge!.dist).toBeLessThan(6.5);
  });
});

describe('v65', () => {
  it('migrates v63 maps as they are; a building keeps its stored parts until it is edited', () => {
    expect(MAP_FORMAT_VERSION).toBeGreaterThanOrEqual(65);
    let doc = hall();
    const p = only(doc).placement.id;
    // A gable stored the way v63 drew it (flat): the parts on the map are the stored ones, untouched by loading.
    doc = run(doc, setRoofCommand(doc, p, 'flat'));
    const flatParts = doc.setPieceDefs![0]!.parts;
    const old = { ...doc, formatVersion: 63, setPieceDefs: [{ ...doc.setPieceDefs![0]!, building: { ...doc.setPieceDefs![0]!.building!, roof: 'gable' as const } }] };
    const m = migrateMapDocument(JSON.parse(JSON.stringify(old)));
    expect(m.fromVersion).toBe(63);
    const loaded = played(m.doc as unknown as MapDocument);
    expect(loaded.entities.filter((e) => e.id.startsWith(`sp_${p}_`))).toHaveLength(flatParts.length);
    // The hover says it was made before 2b.
    expect(partRuleOf(m.doc as unknown as MapDocument, `sp_${p}_0`)?.stale).toBe(true);
    void BAY;
  });
});
