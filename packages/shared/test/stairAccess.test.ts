// MapMaker's Stair part, the last two ways (owner, 2026-12-12: "Need more stair options"; docs/MAPMAKER_BUILD_TOOL.md): Roof access,
// a stair from the top floor to a flat roof with its opening housed, and Porch steps, a few steps from the ground up to one door.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  MAP_FORMAT_VERSION,
  PhysicsWorld,
  applyCommand,
  buildMapGeometry,
  buildingAt,
  buildingChecks,
  buildingsOn,
  ceilingBays,
  checkSetPieceDefinition,
  coplanarOverlaps,
  deriveBuilding,
  initPhysics,
  invertCommand,
  loadMap,
  mapBayCentre,
  mapTerrainMesh,
  navLinks,
  newMapDocument,
  newTerrain,
  openingCommand,
  plinthCommand,
  porchStepsAt,
  porchStepsCommand,
  porchStepsOutCommand,
  roofAccessCommand,
  roomCommand,
  serializeMap,
  setRoofCommand,
  stairCommand,
  type EditCommand,
  type MapDocument,
  type Side,
  type Vec3,
} from '../src/index.ts';
import { NavWorld, initNavigation } from '../src/match.ts';
import { structureDatum } from '../src/map/structureGround.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);
/** Flat ground 128 m square, level with Ground (its heights are in centimetres); `slope`: falling to the south by that much a metre from z = 12 on, under the houses here (their south wall stands at z = 4). */
const blank = (slope = 0): MapDocument => {
  const d = newMapDocument('Ways up');
  const t = newTerrain(128, 2);
  t.heights = t.heights.map((h, i) => Math.round(h - 100 * slope * Math.max(0, 12 - (t.origin[1] + Math.floor(i / t.cols) * t.spacing))));
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, terrain: t };
};
const played = (doc: MapDocument): MapDocument => {
  const r = loadMap(serializeMap(doc));
  if (!r.ok) throw new Error(r.issues.map((e) => e.message).join('; '));
  return r.map;
};
const navOf = (map: MapDocument) => {
  const geo = buildMapGeometry(map);
  return NavWorld.build(geo, mapTerrainMesh(map), navLinks(map.entities, new PhysicsWorld(geo, mapTerrainMesh(map))));
};
const arrives = (nav: NavWorld, from: Vec3, to: Vec3): number => {
  const e = nav.findPath(from, to)?.at(-1);
  return e ? Math.hypot(e.x - to.x, e.y - to.y, e.z - to.z) : Infinity;
};
/** A 5 × 4-bay house of `storeys` floors (map bays 2..6 × 2..5) with a door in its south wall at bay (3, 2). */
const house = (storeys = 1, doc = blank()): MapDocument => {
  for (let z = 0; z < storeys; z++) doc = run(doc, roomCommand(doc, { x0: 2, y0: 2, x1: 6, y1: 5 }, z));
  return run(doc, openingCommand(doc, { bay: [3, 2], side: 'S' }, 0, 'door'));
};
const outside: Vec3 = { x: mapBayCentre(3, 0)[0], y: 0, z: mapBayCentre(3, 0)[1] };

describe('Roof access', () => {
  for (const kind of ['straight', 'u', 'l'] as const)
    it(`a ${kind} stair to the roof: its opening housed, a door onto the roof, bots reach every corner and come down again`, () => {
      const doc = house();
      const r = ok(roofAccessCommand(doc, 4, 3, 0, 'N', undefined, { kind }));
      const up = applyCommand(doc, r.command);
      const b = buildingsOn(up)[0]!;
      expect(buildingsOn(up).length).toBe(1);
      const top = b.def.building.storeys.find((s) => s.z === 1)!;
      // Walled all round but for one door; a roof over the opening, none over the landing.
      const styles = Object.values(top.edges ?? {}).map((e) => (typeof e === 'string' ? e : e.style));
      expect(styles.filter((s) => s === 'door').length).toBe(1);
      const well = new Set(top.bays);
      const dry = ceilingBays(top, well);
      expect(dry.size).toBe(top.bays.length - (kind === 'l' && !dry.size ? 0 : 1));
      expect(buildingChecks(b.def.building)).toEqual([]);
      expect(checkSetPieceDefinition(b.def)).toEqual([]);
      const map = played(up);
      expect(map.formatVersion).toBe(MAP_FORMAT_VERSION);
      const nav = navOf(map);
      for (const bay of [[2, 2], [6, 5], [2, 5], [6, 2]] as const) {
        const [x, z] = mapBayCentre(bay[0], bay[1]);
        expect(arrives(nav, outside, { x, y: 4, z }), `up to ${bay}`).toBeLessThan(0.6);
        expect(arrives(nav, { x, y: 4, z }, outside), `down from ${bay}`).toBeLessThan(0.6);
      }
      // One undo step.
      expect(applyCommand(up, invertCommand(r.command))).toEqual(doc);
    });

  it('stands no two faces in one plane that the stair alone did not', () => {
    const doc = house();
    const plain = coplanarOverlaps(buildMapGeometry(played(run(doc, stairCommand(doc, 4, 3, 0, 'straight', 'N'))))).length;
    const housed = coplanarOverlaps(buildMapGeometry(played(run(doc, roofAccessCommand(doc, 4, 3, 0, 'N', undefined, { kind: 'straight' }))))).length;
    expect(housed).toBeLessThanOrEqual(plain);
  });

  it('from the second floor too, and with the landing at the edge a half wall keeps you on the roof', () => {
    const doc = house(2);
    expect(roofAccessCommand(doc, 4, 3, 0, 'N')).toMatchObject({ error: expect.stringContaining('floor over this') });
    let up = run(doc, stairCommand(doc, 2, 3, 0, 'straight', 'N'));
    up = run(up, roofAccessCommand(up, 4, 3, 1, 'N', undefined, { kind: 'straight' }));
    const top = buildingsOn(up)[0]!.def.building.storeys.find((s) => s.z === 2)!;
    // Its landing is the north row's bay: a half wall over the north wall, open to the roof either side.
    expect(Object.values(top.edges ?? {}).filter((e) => e === 'half').length).toBe(1);
    const nav = navOf(played(up));
    const [x, z] = mapBayCentre(6, 2);
    expect(arrives(nav, outside, { x, y: 8, z })).toBeLessThan(0.6);
  });

  it('finds a stair that fits where no kind is asked for, whichever way it climbs', () => {
    // Two bays wide and three deep: whatever fits has its door and no ceiling in the way.
    const small = run(blank(), roomCommand(blank(), { x0: 2, y0: 2, x1: 3, y1: 4 }, 0));
    const r = ok(roofAccessCommand(small, 2, 2, 0));
    expect(buildingChecks(buildingsOn(applyCommand(small, r.command))[0]!.def.building).filter((c) => c.check === 'headroom')).toEqual([]);
    for (const dir of ['N', 'E', 'S', 'W'] as Side[]) {
      const big = run(blank(), roomCommand(blank(), { x0: 2, y0: 2, x1: 8, y1: 8 }, 0));
      const one = ok(roofAccessCommand(big, 5, 5, 0, dir));
      expect(one.dir).toBe(dir);
      expect(one.stair).toBe('straight');
      expect(buildingChecks(buildingsOn(applyCommand(big, one.command))[0]!.def.building).filter((c) => c.check === 'headroom')).toEqual([]);
    }
  });

  it('says why where it cannot: no building, no roof, a sloped roof', () => {
    expect(roofAccessCommand(blank(), 4, 3, 0)).toMatchObject({ error: expect.stringContaining('inside a building') });
    const doc = house();
    const id = buildingsOn(doc)[0]!.placement.id;
    expect(roofAccessCommand(run(doc, setRoofCommand(doc, id, 'none')), 4, 3, 0)).toMatchObject({ error: expect.stringContaining('no roof') });
    expect(roofAccessCommand(run(doc, setRoofCommand(doc, id, 'gable')), 4, 3, 0)).toMatchObject({ error: expect.stringContaining('slopes') });
  });

  it('a stair as it was is drawn as it was', () => {
    const doc = house();
    const up = run(doc, stairCommand(doc, 4, 3, 0, 'straight', 'N'));
    const top = buildingsOn(up)[0]!.def.building.storeys.find((s) => s.z === 1)!;
    expect(new Set(Object.values(top.edges ?? {}))).toEqual(new Set(['open']));
  });
});

describe('Porch steps', () => {
  const door = { bay: [3, 2] as [number, number], side: 'S' as Side };
  for (const slope of [0.05, 0.1, 0.15])
    it(`a door over ground that falls away (${slope} a metre): as many steps as it takes, bots in and out`, () => {
      const doc = house(1, blank(slope));
      const [x, z] = mapBayCentre(3, 2);
      const inside: Vec3 = { x: mapBayCentre(4, 4)[0], y: 0, z: mapBayCentre(4, 4)[1] };
      const r = ok(porchStepsCommand(doc, door, 0));
      const up = applyCommand(doc, r.command);
      const b = porchStepsAt(up, door)!;
      expect(b.placement.id).toBe(r.placement);
      // Its top is the building's floor.
      const house0 = buildingAt(up, 3, 2, 0)!.b;
      expect(structureDatum(b.placement) + r.height).toBeCloseTo(structureDatum(house0.placement), 5);
      expect(checkSetPieceDefinition(b.def)).toEqual([]);
      expect(deriveBuilding(b.def.building).parts.length).toBe(r.height * 4);
      const map = played(up);
      expect(map.formatVersion).toBe(MAP_FORMAT_VERSION);
      expect(coplanarOverlaps(buildMapGeometry(map)).length).toBe(coplanarOverlaps(buildMapGeometry(played(doc))).length);
      const nav = navOf(map);
      const far: Vec3 = { x, y: -slope * 14, z: z - 8 };
      expect(arrives(nav, far, inside)).toBeLessThan(0.8);
      expect(arrives(nav, inside, far)).toBeLessThan(0.8);
      expect(applyCommand(up, invertCommand(r.command))).toEqual(doc);
      // Out again.
      expect(porchStepsAt(run(up, porchStepsOutCommand(up, door)), door)).toBeNull();
      expect(porchStepsCommand(up, door, 0)).toMatchObject({ error: expect.stringContaining('already') });
    });

  it('says why where it cannot: level ground, too deep, no door, a plinth, something before it', () => {
    const flat = house();
    expect(porchStepsCommand(flat, door, 0)).toMatchObject({ error: expect.stringContaining('level with this door') });
    const deep = house(1, blank(0.3));
    expect(porchStepsCommand(deep, door, 0)).toMatchObject({ error: expect.stringContaining('more than 2 m') });
    const slope = house(1, blank(0.1));
    expect(porchStepsCommand(slope, { bay: [4, 2], side: 'S' }, 0)).toMatchObject({ error: expect.stringContaining('No way through') });
    expect(porchStepsCommand(slope, { bay: [3, 3], side: 'S' }, 0)).toMatchObject({ error: expect.stringContaining('inside the building') });
    expect(porchStepsCommand(blank(), door, 0)).toMatchObject({ error: expect.stringContaining('Click a door') });
    const raised = run(slope, plinthCommand(slope, buildingsOn(slope)[0]!.placement.id, 0.5));
    expect(porchStepsCommand(raised, door, 0)).toMatchObject({ error: expect.stringContaining('plinth') });
  });
});
