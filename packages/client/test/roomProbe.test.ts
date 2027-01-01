import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { EffectsWorld, buildMapGeometry, environmentShapes, initPhysics, loadMap, mapLiquids, mapTerrainMesh, type Vec3 } from '@tiletrigger/shared';
import { ListenerRoom, RoomCache, probeRoom, roomSizeOf, type RoomLook } from '../src/audio/roomEcho.ts';
import { roomLook, surfaceMap } from '../src/game/fxMap.ts';

/** The room probe (audio/roomEcho.ts probeRoom, game/view.ts roomShape) on St. Jasper's as played. */
let world: EffectsWorld;
let look: RoomLook;
beforeAll(async () => {
  await initPhysics();
  const r = loadMap(readFileSync(new URL('../../../maps/st_johns.json', import.meta.url), 'utf8'));
  if (!r.ok) throw new Error("St. Jasper's failed to load");
  world = new EffectsWorld(buildMapGeometry(r.map), mapTerrainMesh(r.map), environmentShapes(r.map));
  look = roomLook(surfaceMap(r.map), mapLiquids(r.map.entities, r.map.terrain));
});
const cast = (from: Vec3, dir: Vec3, max: number) => world.raycast(from, dir, max);
const room = (x: number, y: number, z: number) => {
  const shape = probeRoom(cast, { x, y, z }, look);
  return shape ? roomSizeOf(shape) : null;
};

describe("St. Jasper's rooms (Interiors sound like interiors)", () => {
  it('the quad is outdoors; an office and a dormitory are small rooms; the refectory is a large one', () => {
    expect(room(4, 1.6, 4)).toBeNull();
    expect(room(4, 1.6, -44)).toBeNull();
    expect(room(44, 1.6, -60)).toBe('small'); // the admin bay's offices
    expect(room(52, 1.6, 28)).toBe('small'); // a dormitory bay
    expect(room(36, 1.6, -84)).toBe('large'); // the refectory, ground floor: long and wide
  });

  it("the chapel rings as one, from its middle to its side aisles and up on the deck; so does the pool hall round its water", () => {
    for (const [x, y, z] of [[-10, 2.4, 56], [-10, 2.4, 68], [-10, 2.4, 44], [-26, 7.5, 56], [-26, 7.5, 66]] as const) expect(room(x, y, z), `chapel ${x}, ${y}, ${z}`).toBe('nave');
    for (const [x, y, z] of [[172, 2.6, 20], [165.5, 2.4, 20]] as const) expect(room(x, y, z), `pool ${x}, ${y}, ${z}`).toBe('pool');
    // The gym next door and the refectory are halls, not chapels; beside the pool hall's outer wall you are outdoors.
    expect(room(136, 2, 12)).toBe('large');
    // Without the map's own word on walls and water (a probe that can't say) both are the halls they were.
    const plain = (x: number, y: number, z: number) => roomSizeOf(probeRoom(cast, { x, y, z })!);
    expect(plain(-10, 2.4, 56)).toBe('large');
    expect(plain(172, 2.6, 20)).toBe('large');
  });

  it('walking in from the quad: the indoor level climbs to 1 over about a second; a burst of shots from one room costs one probe', () => {
    let at: Vec3 = { x: 4, y: 1.6, z: 4 };
    const listener = new ListenerRoom((p) => probeRoom(cast, p));
    let t = 1000;
    for (let i = 0; i < 30; i++) listener.update(at, (t += 1000 / 60));
    expect(listener.level).toBe(0);
    at = { x: 44, y: 1.6, z: -60 };
    const levels: number[] = [];
    for (let i = 0; i < 90; i++) {
      listener.update(at, (t += 1000 / 60));
      levels.push(listener.level);
    }
    expect(listener.size).toBe('small');
    expect(levels[30]!).toBeGreaterThan(0);
    expect(levels[30]!).toBeLessThan(1);
    expect(levels.at(-1)).toBe(1);
    for (let i = 1; i < levels.length; i++) expect(levels[i]! - levels[i - 1]!).toBeLessThanOrEqual(1 / 60 + 1e-6);
    let probes = 0;
    const cache = new RoomCache((p) => (probes++, probeRoom(cast, p)));
    for (let i = 0; i < 30; i++) expect(cache.sizeAt({ x: 36 + (i % 3) * 0.2, y: 1.5, z: -84 }, t + i * 30)).toBe('large');
    expect(probes).toBe(1);
  });
});
