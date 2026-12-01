import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { EffectsWorld, buildMapGeometry, environmentShapes, initPhysics, loadMap, mapTerrainMesh, type Vec3 } from '@tiletrigger/shared';
import { ListenerRoom, RoomCache, probeRoom, roomSizeOf } from '../src/audio/roomEcho.ts';

/** The room probe (audio/roomEcho.ts probeRoom, game/view.ts roomShape) on St. Jasper's as played. */
let world: EffectsWorld;
beforeAll(async () => {
  await initPhysics();
  const r = loadMap(readFileSync(new URL('../../../maps/st_johns.json', import.meta.url), 'utf8'));
  if (!r.ok) throw new Error("St. Jasper's failed to load");
  world = new EffectsWorld(buildMapGeometry(r.map), mapTerrainMesh(r.map), environmentShapes(r.map));
});
const cast = (from: Vec3, dir: Vec3, max: number) => world.raycast(from, dir, max);
const room = (x: number, y: number, z: number) => {
  const shape = probeRoom(cast, { x, y, z });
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
