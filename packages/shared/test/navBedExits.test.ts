// BED-EXITS: a way out of a lake whose bed no route leaves (nav/bedExits.ts). Its banks are steeper than the navmesh takes
// (about 37°), though a body walks up them (50°): a bot that fell into Norman Shores' lake stayed in it until it drowned or was shot.
import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics, newTerrain, type MapDocument, type MapEntity } from '../src/index.ts';
import { initNavigation, mapNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/** Level ground with a square basin 3 m deep and 24 m wide in its middle, its banks `degrees` steep; `water`: filled to 0.3 m under its rim. */
function lake(degrees: number, liquid: 'water' | 'lava' | null): MapDocument {
  const terrain = newTerrain(72, 1);
  const [x0, z0] = terrain.origin;
  const rise = Math.tan((degrees * Math.PI) / 180);
  for (let i = 0; i < terrain.heights.length; i++) {
    const x = x0 + (i % terrain.cols) * terrain.spacing;
    const z = z0 + Math.floor(i / terrain.cols) * terrain.spacing;
    terrain.heights[i] = Math.round(100 * Math.max(-3, Math.min(0, (Math.max(Math.abs(x), Math.abs(z)) - 12) * rise - 3)));
  }
  const map = makeMap([], [[-28, 0, 0], [28, 0, 0]]);
  const pool: MapEntity[] = liquid ? [{ id: 'lake_1', kind: 'water', position: [0, -3, 0], size: [36, 2.7, 36], liquid } as MapEntity] : [];
  return { ...map, terrain, entities: [...map.entities, ...pool] };
}

/** Whether routes lead out of the basin and into it. */
function ways(map: MapDocument): { out: boolean; into: boolean } {
  const { nav, physics } = mapNavigation(map);
  const [bed, shore] = [{ x: 3, y: -3, z: 2 }, { x: 28, y: 0, z: 0 }];
  const r = { out: nav.reachable(bed, shore), into: nav.reachable(shore, bed) };
  physics.free();
  nav.destroy();
  return r;
}

describe('a lake with steep banks', () => {
  it('has ways out up them, and none in', () => {
    expect(ways(lake(45, 'water'))).toEqual({ out: true, into: false });
  });
  it('has none where the banks are too steep to walk up, or it is dry, or lava', () => {
    expect(ways(lake(62, 'water'))).toEqual({ out: false, into: false });
    expect(ways(lake(45, null))).toEqual({ out: false, into: false });
    expect(ways(lake(45, 'lava'))).toEqual({ out: false, into: false });
  });
  it('is no place to hop into from the shore, though it leads back out now', () => {
    const { nav, physics } = mapNavigation(lake(45, 'water'));
    expect(nav.escapes({ x: 15.8, y: 0, z: 0 }, { x: 3, y: -3, z: 2 }, () => true)).toEqual([]);
    physics.free();
    nav.destroy();
  });
});
