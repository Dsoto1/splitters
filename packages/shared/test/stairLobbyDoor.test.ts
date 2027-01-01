// A hall's second front door (St. Jasper's step 87; the owner, 2026-12-27, of the low annex at the end of Harlan Pryce:
// "can we just remove it in place of a more elegant exit/entrance to this building on this side of it"). Two choices of
// two pieces make it: the Stair End Bay (3 floors)'s Lobby's end door, Double under an arch (a round arch 3 m wide in
// the lobby's end wall, two oak leaves open in the lobby, a fanlight over them), and the Stone Portal's Top, Gable
// (an arch open to its crown between two piers) in the cell before that wall.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  BODY_SIZES,
  PhysicsWorld,
  blockBoxes,
  buildMapGeometry,
  emptyInput,
  initPhysics,
  loadMap,
  mapTerrainMesh,
  navLinks,
  newTerrain,
  propBoxes,
  serializeMap,
  stepMovement,
  worldBoxBounds,
  type MapDocument,
  type MoveState,
  type SetPiecePlacement,
  type Vec3,
} from '../src/index.ts';
import { NavWorld, initNavigation, mapNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const BAY = 'setpiece.stair_end_bay_3';
const PORTAL = 'setpiece.stone_portal';
const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
const SIZES = ['small', 'standard', 'large'] as const;

/** A three-floor hall's end at cells (1, 0) and (1, 1), its lobby's end wall at x 4 with the door in the middle (z 8); `portal`: the Stone Portal before it, its back to the wall. */
function hallEnd(options: Record<string, string>, portal?: Record<string, string>): MapDocument {
  const map = makeMap([{ id: 'home', tile: 'core.room', x: -20, y: -20, z: 0, rotation: 0 }], [[-160, 0, -160]]);
  const placements: SetPiecePlacement[] = [{ id: 'end_w', piece: BAY, x: 1, y: 0, z: 0, rotation: 0, mirror: false, pack: 'collegiate', overrides: { options } }];
  if (portal) placements.push({ id: 'portal', piece: PORTAL, x: 0, y: 1, z: 0, rotation: 1, mirror: false, pack: 'collegiate', overrides: { options: portal } });
  const r = loadMap(serializeMap({ ...map, setPieces: placements, terrain: newTerrain(200, 2, [0, 0], 'grass') }));
  if (!r.ok) throw new Error(r.issues.filter((i) => i.severity === 'error').map((i) => i.message).join('; '));
  return r.map;
}
const GABLE = { step: 'none', top: 'gable' };
const physicsOf = (map: MapDocument) => new PhysicsWorld([...buildMapGeometry(map), ...propBoxes(map, true), ...blockBoxes(map, true)], mapTerrainMesh(map));
/** A body of a size walks `ticks` along `yaw`. */
function walk(physics: PhysicsWorld, size: (typeof SIZES)[number], from: Vec3, yaw: number, ticks: number): MoveState {
  const collider = physics.createPlayerCollider();
  let s: MoveState = { pos: { ...from }, velY: 0, grounded: true };
  for (let i = 0; i < ticks; i++) s = stepMovement(physics, collider, s, { ...emptyInput(i), forward: 1, yaw }, 1, undefined, 1, { scale: BODY_SIZES[size].scale });
  physics.removeCollider(collider);
  return s;
}
const EAST = Math.PI / 2;
function miss(nav: NavWorld, a: Vec3, b: Vec3): number {
  const path = nav.findPath(a, b);
  return path ? Math.hypot(path.at(-1)!.x - b.x, path.at(-1)!.y - b.y, path.at(-1)!.z - b.z) : Infinity;
}
const parts = (map: MapDocument, of: string) => map.entities.filter((e) => e.id.startsWith(`sp_${of}_`));
const models = (map: MapDocument, of: string) => parts(map, of).flatMap((e) => (e.kind === 'prop' ? [e.model] : []));

describe("a hall's second front door: the lobby's end door under an arch, the Stone Portal's gable before it", () => {
  it('the bay as it comes keeps its single door; the arch takes its place with two leaves, a transom, a fanlight and its bars, and nothing else changes', () => {
    const single = hallEnd({});
    expect(parts(hallEnd({ endDoor: 'single' }), 'end_w')).toEqual(parts(single, 'end_w'));
    expect(models(single, 'end_w').filter((m) => m.startsWith('kit.door'))).toEqual(['kit.door.oak_open']);
    for (const lobbySide of ['window', 'door']) {
      const [was, now] = [hallEnd({ lobbySide }), hallEnd({ lobbySide, endDoor: 'arched' })];
      const side = lobbySide === 'door' ? ['kit.door.oak_open'] : [];
      expect(models(now, 'end_w').filter((m) => m.startsWith('kit.door'))).toEqual([...side, 'kit.door.oak_slim_open_pair', 'kit.door.oak_slim_open_pair_left']);
      const added = parts(now, 'end_w').filter((e) => !parts(was, 'end_w').some((o) => o.id === e.id));
      expect(added.filter((e) => e.kind === 'block').map((e) => (e.kind === 'block' ? (e.glass ? 'glass' : 'wood') : ''))).toEqual(['glass', 'wood', 'wood', 'wood', 'wood']);
      const edges = (m: MapDocument) => m.classicStructure.tiles.filter((t) => t.id.startsWith('sp_end_w_')).flatMap((t) => Object.values(t.edges ?? {})).filter((e) => /^door/.test(e)).sort();
      expect(edges(now)).toEqual(lobbySide === 'door' ? ['door_arched', 'door_room'] : ['door_arched']);
    }
  });

  it('through the wall it is 3 m wide and clear to the transom at 2.54 m; the fanlight fills the arch over it', () => {
    const physics = physicsOf(hallEnd({ endDoor: 'arched' }));
    // From 1.5 m outside to 1.5 m inside the wall (x 4 to 4.5), across the door's width between the open leaves.
    const open = (y: number, z: number) => physics.lineOfSight(v(2.5, y, z), v(5.9, y, z));
    for (const y of [0.3, 1.2, 1.6]) for (const z of [6.7, 7.3, 8, 8.7, 9.3]) expect(open(y, z), `y ${y}, z ${z}`).toBe(true);
    for (const z of [6.4, 9.6]) expect(open(1.2, z), `beside it, z ${z}`).toBe(false);
    for (const z of [7.3, 8, 8.7]) expect(open(2.6, z), `the transom, z ${z}`).toBe(false);
    physics.free();
  });

  it('the portal with its gable stands before it, wholly in the cell before the wall, its arch a hand wider all round; its first form keeps its brick', () => {
    const map = hallEnd({ endDoor: 'arched' }, GABLE);
    const boxes = buildMapGeometry(map).filter((b) => b.sourceId?.startsWith('sp_portal')).map(worldBoxBounds);
    expect(Math.min(...boxes.map((b) => b.min[0]))).toBeGreaterThan(2.7);
    expect(Math.max(...boxes.map((b) => b.max[0]))).toBeLessThan(4.01);
    // Under the sill of a window over the door (the first floor's at 4.9 m, its stone course from 4.8 m).
    expect(Math.max(...boxes.map((b) => b.max[1]))).toBeLessThan(4.8);
    const physics = physicsOf(map);
    for (const [y, half] of [[1.2, 1.5], [2.3, 1.45]] as const) for (const s of [-1, 1]) expect(physics.lineOfSight(v(1, y, 8 + s * half), v(3.95, y, 8 + s * half)), `y ${y}, ${s * half} from the middle`).toBe(true);
    expect(physics.lineOfSight(v(1, 1.2, 8 + 1.7), v(3.95, 1.2, 8 + 1.7))).toBe(false);
    physics.free();
    // Pale feet as it comes, red ones by choice; two iron lanterns with a light each; no brick in the arch.
    const names = (over: Record<string, string>) => parts(hallEnd({ endDoor: 'arched' }, { ...GABLE, ...over }), 'portal');
    const feet = (over: Record<string, string>) => names(over).flatMap((e) => (e.kind === 'block' && e.position[1] < -0.3 ? [e.tint] : []));
    expect(new Set(feet({}))).not.toContain('#9a5446');
    expect(feet({ foot: 'red' })).toEqual(['#9a5446', '#9a5446']);
    expect(names({}).filter((e) => e.kind === 'prop').map((e) => (e.kind === 'prop' ? e.model : ''))).toEqual(['kit.lamp.lantern_hanging', 'kit.lamp.lantern_hanging']);
    expect(names({}).filter((e) => e.kind === 'light')).toHaveLength(2);
    expect(names({}).some((e) => e.kind === 'block' && e.material === 'core.pbr_brick_red')).toBe(false);
    expect(parts(hallEnd({}, { step: 'none' }), 'portal').some((e) => e.kind === 'block' && e.material === 'core.pbr_brick_red')).toBe(true);
  });

  it('bots go in and out by it and up the stair; every size of body walks straight through both ways', { timeout: 180_000 }, () => {
    const map = hallEnd({ endDoor: 'arched' }, GABLE);
    const physics = physicsOf(map);
    const nav = NavWorld.build(buildMapGeometry(map), mapTerrainMesh(map), navLinks(map.entities, physics));
    const [lawn, lobby] = [v(-3, 0, 8), v(8, 0, 8)];
    expect(miss(nav, lawn, lobby), 'in').toBeLessThan(1.2);
    expect(miss(nav, lobby, lawn), 'out').toBeLessThan(1.2);
    expect(miss(nav, lawn, v(8, 8, 4)), 'up to the top floor').toBeLessThan(1.2);
    const path = nav.findPath(lawn, lobby)!;
    expect(path.reduce((sum, p, i) => (i ? sum + Math.hypot(p.x - path[i - 1]!.x, p.z - path[i - 1]!.z) : 0), 0), 'straight in, not round').toBeLessThan(12);
    nav.destroy();
    for (const size of SIZES) for (const z of [7.1, 8, 8.9]) {
      expect(walk(physics, size, v(0, 0.05, z), EAST, 120).pos.x, `${size}, in at z ${z}`).toBeGreaterThan(6.5);
      expect(walk(physics, size, v(7.4, 0.05, z), -EAST, 120).pos.x, `${size}, out at z ${z}`).toBeLessThan(1);
    }
    physics.free();
  });

  it("on St. Jasper's, from the volleyball court up the steps and through Harlan Pryce's west door to its stair hall, and back", { timeout: 240_000 }, () => {
    const raw = readFileSync(new URL('../../../maps/st_johns.json', import.meta.url), 'utf8');
    const r = loadMap(raw);
    if (!r.ok) throw new Error('st_johns failed to load');
    const { physics, nav } = mapNavigation(r.map);
    const [court, foot, door, hall] = [v(-168, -1.8, -74), v(-157.5, -1.4, -72), v(-143, -0.15, -72), v(-137, 0, -72)];
    for (const [a, b, what] of [[court, foot, 'the court to the steps'], [foot, door, 'up the steps'], [door, hall, 'in'], [hall, court, 'the stair hall to the court']] as const) expect(miss(nav, a, b), what).toBeLessThan(1.2);
    const path = nav.findPath(court, hall)!;
    // (31 m as the crow flies: the steps are the way, not the bank beside them or the hall's front.)
    expect(path.reduce((sum, p, i) => (i ? sum + Math.hypot(p.x - path[i - 1]!.x, p.z - path[i - 1]!.z) : 0), 0)).toBeLessThan(36);
    nav.destroy();
    for (const size of SIZES) {
      expect(walk(physics, size, v(-158, -1.35, -72), EAST, 260).pos.x, `${size}: up the steps and in`).toBeGreaterThan(-138);
      expect(walk(physics, size, v(-137, 0.05, -72), -EAST, 260).pos.x, `${size}: out and down`).toBeLessThan(-157);
    }
  });
});

describe("the top floor's open passage (St. Jasper's, DeVarne to Wexcombe)", () => {
  it('takes the door away: 6 m wide and 2.6 m high between two wall ends, as the Dorm Entry Bay\'s vestibule beyond it, and every size walks through its middle and both sides', () => {
    const [door, open] = [hallEnd({ topDoor: 'end' }), hallEnd({ topDoor: 'open' })];
    expect(models(door, 'end_w')).toContain('kit.door.oak_open');
    expect(models(open, 'end_w').filter((m) => m.startsWith('kit.door'))).toHaveLength(models(door, 'end_w').filter((m) => m.startsWith('kit.door')).length - 1);
    const physics = physicsOf(open);
    // The bay's cell (1, 0): its west wall at x 4, the landing room's middle at z 0, the floor at y 8.
    const solid = (y: number, z: number) => physics.raycastWorld(v(6, y, z), v(-1, 0, 0), 2.3) !== null;
    for (const y of [8.3, 9.2, 10.5]) for (let z = -3.9; z <= 3.9; z += 0.2) expect(solid(y, z), `${y} ${z.toFixed(1)}`).toBe(Math.abs(z) > 3);
    for (let z = -3.9; z <= 3.9; z += 0.2) expect(solid(10.8, z), `over it ${z.toFixed(1)}`).toBe(true);
    for (const size of SIZES) for (const z of [-2.2, 0, 2.2]) expect(walk(physics, size, v(7, 8.03, z), -EAST, 60).pos.x, `${size} ${z}`).toBeLessThan(4.4);
    for (const size of SIZES) expect(walk(physicsOf(door), size, v(7, 8.03, 2.2), -EAST, 60).pos.x, `${size} at today's wall`).toBeGreaterThan(4.4);
  });
});
