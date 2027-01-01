// MapMaker's Stair part, the last two ways (owner, 2026-12-12: "Need more stair options"; docs/MAPMAKER_BUILD_TOOL.md): Roof access,
// a stair from the top floor to a flat roof with its opening housed, and Porch steps, a few steps from the ground up to one door.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  BOT_DIFFICULTIES,
  CORE_BOT_PROFILES,
  DEFAULT_ELIM_RULES,
  MAP_FORMAT_VERSION,
  PhysicsWorld,
  TICK_RATE,
  applyCommand,
  buildMapGeometry,
  builtInSetPieces,
  buildingAt,
  buildingChecks,
  buildingsOn,
  ceilingBays,
  checkSetPieceDefinition,
  coplanarOverlaps,
  coplanarSpots,
  deriveBuilding,
  expandSetPieces,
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
import { Match, NavWorld, initNavigation } from '../src/match.ts';
import { structureDatum, structureIssues } from '../src/map/structureGround.ts';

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
      // Walled all round but for one door, and a roof over all of it: it steps straight onto the building's own roof.
      const styles = Object.values(top.edges ?? {}).map((e) => (typeof e === 'string' ? e : e.style));
      expect(styles.filter((s) => s === 'door').length).toBe(1);
      expect(styles.filter((s) => s !== 'door' && s !== 'wall')).toEqual([]);
      expect(ceilingBays(top, new Set(top.bays)).size).toBe(top.bays.length);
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

  it('from the second floor too, and at the building\'s edge its parapet stays', () => {
    const doc = house(2);
    expect(roofAccessCommand(doc, 4, 3, 0, 'N')).toMatchObject({ error: expect.stringContaining('floor over this') });
    let up = run(doc, stairCommand(doc, 2, 3, 0, 'straight', 'N'));
    up = run(up, roofAccessCommand(up, 4, 3, 1, 'N', undefined, { kind: 'straight' }));
    // It arrives in the north row: the parapet over that wall runs on past it, as long as before.
    const parapet = (d: MapDocument) => { const q = deriveBuilding(buildingsOn(d)[0]!.def.building); return q.parts.filter((p, i) => q.rules[i] === 'parapet' && p.kind === 'block' && p.size[0] === 20 && p.size[1] > 0.5 && p.position[1] === 8).length; };
    expect(parapet(doc)).toBe(2);
    expect(parapet(up)).toBe(2);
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

  it('gives no warning of its own: not of ground through a floor it has not got, nor of faces nobody sees', () => {
    // (A slope that lies over the flight's foot under its upper steps, and a theme whose walls wear a base course.)
    const bare = blank(0.12);
    const doc = house(1, { ...bare, classicStructure: { ...bare.classicStructure, theme: 'core.castle' } });
    const up = run(doc, porchStepsCommand(doc, door, 0));
    const pieces = new Map(buildingsOn(up).map((b) => [b.placement.piece, b.def]));
    expect(structureIssues(up, pieces)).toEqual([]);
    const spots = (d: MapDocument) => {
      const e = expandSetPieces(d, builtInSetPieces());
      return coplanarSpots(e.map, undefined, e.partOf).length;
    };
    expect(spots(doc)).toBe(0);
    expect(spots(up)).toBe(0);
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

describe('bots in a match', () => {
  for (const kind of ['straight', 'u', 'l'] as const)
    it(`four go up the porch steps, in at the door, up a ${kind} stair and out onto the roof, and down and out again`, () => {
      let doc = house(1, blank(0.1));
      doc = run(doc, porchStepsCommand(doc, { bay: [3, 2], side: 'S' }, 0));
      doc = run(doc, roofAccessCommand(doc, 4, 3, 0, 'N', undefined, { kind }));
      const [x, z] = mapBayCentre(3, 0);
      const spawns = ['tide', 'embers'].flatMap((faction, k) => [0, 1, 2, 3].map((i) => ({ id: `spawn_${k}${i}`, kind: 'spawn' as const, position: [x - 8 + i * 2 + k * 9, -1.1, z - 12] as [number, number, number], yaw: 0, faction })));
      const map = played({ ...doc, entities: [...doc.entities, ...spawns] } as MapDocument);
      const m = new Match(map, { ...DEFAULT_ELIM_RULES, startingWeapons: ['core.knife'], startingGrenades: 0, timeLimitSeconds: 0 }, 3) as unknown as {
        mode: { host: { teams: { id: string }[] }; botGoal: unknown };
        addBot(...a: unknown[]): void;
        combatants(): { slot: number; alive: boolean; move: { pos: Vec3 } }[];
        step(): void;
      };
      const team = m.mode.host.teams[0]!.id;
      for (let i = 0; i < 4; i++) m.addBot(`b${i}`, CORE_BOT_PROFILES[i], BOT_DIFFICULTIES.normal, true, { team });
      const roof = { x: mapBayCentre(6, 2)[0], y: 4, z: mapBayCentre(6, 2)[1] };
      const ground = { x, y: -1.1, z };
      let goal: Vec3 = roof;
      m.mode.botGoal = () => ({ pos: goal, radius: 2, push: true });
      for (let t = 0; t < 30 && m.combatants().some((c) => !c.alive); t++) m.step();
      for (const to of [roof, ground]) {
        goal = to;
        const there = new Set<number>();
        for (let t = 0; t < 45 * TICK_RATE && there.size < 4; t++) {
          m.step();
          for (const c of m.combatants()) if (Math.hypot(c.move.pos.x - to.x, c.move.pos.z - to.z) < 3.5 && Math.abs(c.move.pos.y - to.y) < 1) there.add(c.slot);
        }
        expect(there.size, to === roof ? 'on the roof' : 'out on the ground').toBe(4);
      }
    }, 60000);
});
