import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { NavWorld, initNavigation, validateNavigation } from '../src/nav/index.ts';
import { buildMapGeometry, initPhysics, loadMap, mapTerrainMesh } from '../src/index.ts';
import { validateMapNavigation } from '../src/sim/mapNav.ts';
import { PhysicsWorld } from '../src/sim/physics.ts';
import { loadArena, makeMap } from './helpers.ts';

beforeAll(() => initNavigation());

describe('navigation', () => {
  it('generates a navmesh for the arena and finds a path up the stairs', () => {
    const arena = loadArena();
    const nav = NavWorld.build(buildMapGeometry(arena));
    const path = nav.findPath({ x: 0, y: 0, z: 0 }, { x: 16, y: 4, z: 5.5 });
    expect(path).not.toBeNull();
    const end = path![path!.length - 1]!;
    expect(end.y).toBeCloseTo(4, 0);
    // The route climbs through the stairs cell (z 12..20): one straight leg from ground to upper level.
    const climbs = path!.slice(1).some((b, i) => {
      const a = path![i]!;
      return a.y < 0.5 && b.y > 3.5 && a.z > 12 && a.z < 20 && b.z > 12 && b.z < 20;
    });
    expect(climbs).toBe(true);
    expect(validateNavigation(arena, nav)).toEqual([]);
    nav.destroy();
  });

  it('reports spawns on disconnected islands', () => {
    const map = makeMap(
      [
        { id: 'room_a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 },
        { id: 'room_b', tile: 'core.room', x: 3, y: 0, z: 0, rotation: 0 },
      ],
      [
        [0, 0, 0],
        [24, 0, 0],
      ],
    );
    const nav = NavWorld.build(buildMapGeometry(map));
    expect(nav.findPath({ x: 0, y: 0, z: 0 }, { x: 24, y: 0, z: 0 })).toBeNull();
    expect(validateNavigation(map, nav).map((i) => [i.code, i.targetId])).toEqual([['nav.disconnected', 'spawn_1']]);
    nav.destroy();
  });

  it('warns about a spawn point inside something solid (whoever spawns there is stuck in it)', async () => {
    // (Sandfall Colosseum's spawn_269 stood inside the stand's steps: a bot spawned there stood all match.)
    await initPhysics();
    const map = makeMap([{ id: 'room_a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }], [[0, 0, 0], [3, 0, 0]]);
    map.entities.push({ id: 'crate', kind: 'block', position: [3, 0, 0], size: [2, 2, 2], yaw: 0, material: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: null, health: 100 } as (typeof map.entities)[number]);
    const geometry = buildMapGeometry(map);
    const physics = new PhysicsWorld(geometry, null);
    const nav = NavWorld.build(geometry);
    expect(validateNavigation(map, nav, physics).filter((i) => i.code === 'spawn.blocked').map((i) => i.targetId)).toEqual(['spawn_1']);
    physics.free();
    nav.destroy();
  });

  it('warns about a spawn point a large character gets stuck at, between breakable things too; not about one that is only close to something', async () => {
    // (Reactor's spawn_065 stands between the pedestals of a control desk, 0.8 m apart: a large bot stood there for 109 s.)
    await initPhysics();
    const map = makeMap([{ id: 'room_a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }], [[0, 0, 0], [2.5, 0, 0], [-2.5, 0, 0], [0, 0, 2.5]]);
    const box = (id: string, x: number, z: number, size: [number, number, number], behaviour: 'solid' | 'breakable') => ({ id, kind: 'block', position: [x, 0, z], size, yaw: 0, material: null, behaviour, trigger: 'step', delaySeconds: 0.8, respawnSeconds: null, health: 100 }) as (typeof map.entities)[number];
    map.entities.push(
      // Two pedestals 0.8 m apart, breakable: only the match adds them to the level.
      box('desk_left', 1.9, 0.3, [0.4, 1.5, 0.8], 'breakable'),
      box('desk_right', 3.1, 0.3, [0.4, 1.5, 0.8], 'breakable'),
      // The same gap in the level itself.
      box('pier_left', -3.1, 0.3, [0.4, 1.5, 0.8], 'solid'),
      box('pier_right', -1.9, 0.3, [0.4, 1.5, 0.8], 'solid'),
      // A large character's shoulder stands in this one; it walks off all the same.
      box('crate', 0.8, 2.5, [1, 1.5, 1], 'solid'),
    );
    const found = (official: boolean) => validateMapNavigation(map, official).issues.filter((i) => i.code.startsWith('spawn.')).map((i) => `${i.severity} ${i.code} ${i.targetId}`);
    expect(found(false)).toEqual(['warning spawn.tight spawn_1', 'warning spawn.tight spawn_2']);
    expect(found(true)).toEqual(['error spawn.tight spawn_1', 'error spawn.tight spawn_2']);
  });
});

describe('long routes', () => {
  it('finds the way round the lake on Norman Shores (house to house across the basin, over the bridge) from anywhere along it', () => {
    const loaded = loadMap(readFileSync(fileURLToPath(new URL('../../../maps/norman_shores.json', import.meta.url)), 'utf8'));
    if (!loaded.ok) throw new Error('Norman Shores failed to load');
    const map = loaded.map;
    const nav = NavWorld.build(buildMapGeometry(map), mapTerrainMesh(map));
    // The flags sit in the two southern houses, facing each other across the water: the way is north over the bridge.
    const [a, b] = map.entities.filter((e) => e.kind === 'flag').map((e) => ({ x: e.position[0], y: e.position[1], z: e.position[2] }));
    const path = nav.findPath(a!, b!);
    expect(path).not.toBeNull();
    let len = 0;
    for (let i = 1; i < path!.length; i++) len += Math.hypot(path![i]!.x - path![i - 1]!.x, path![i]!.z - path![i - 1]!.z);
    expect(len).toBeGreaterThan(250);
    expect(Math.max(...path!.map((p) => p.z))).toBeGreaterThan(40);
    // Setting off from along the way (a teammate who went ahead) gets there too.
    const mid = path![Math.floor(path!.length / 2)]!;
    const rest = nav.findPath(mid, b!);
    expect(rest).not.toBeNull();
    const end = rest![rest!.length - 1]!;
    expect(Math.hypot(end.x - b!.x, end.z - b!.z)).toBeLessThan(1.5);
    // Every spawn reaches every other.
    expect(validateNavigation(map, nav).filter((i) => i.code === 'nav.disconnected')).toEqual([]);
    nav.destroy();
  }, 120_000);
});
