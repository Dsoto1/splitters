// WATER-SHORTCUT: a route goes round deep water where the way round isn't much longer, and through it where water is the only way. Before, the ground
// under water cost a route nothing: bots swam across Saltmarsh Harbor's basin and drowned there.
import { beforeAll, describe, expect, it } from 'vitest';
import { MapPath, initPhysics, loadMap, newMapDocument, newTerrain, rulesForMode, withPathsLaid, type MapDocument, type Vec3 } from '../src/index.ts';
import { initNavigation, mapNavigation } from '../src/match.ts';
import { mapNavKey } from '../src/sim/mapNav.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const A: Vec3 = { x: 0, y: 0, z: 3 };
const B: Vec3 = { x: 16, y: 0, z: 3 };

/** Open yard tiles, 3 × 3 (x and z from -4 to 20), and water `deep` m deep standing over x 2 to 14 from z = -4 to `to` (20: right across, no way round). */
function yard(deep: number, to: number): MapDocument {
  const tiles: MapDocument['classicStructure']['tiles'] = [];
  for (let x = 0; x < 3; x++) for (let z = 0; z < 3; z++) tiles.push({ id: `yard${x}${z}`, tile: 'core.yard', x, y: z, z: 0, rotation: 0 });
  const doc = makeMap(tiles, [
    [0, 0, 3],
    [16, 0, 3],
  ]);
  doc.entities.push({ id: 'pool', kind: 'water', position: [8, 0, (to - 4) / 2], size: [12, deep, to + 4], liquid: 'water' } as MapDocument['entities'][number]);
  const r = loadMap(doc);
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
}

/** Metres of the route from `a` to `b` inside the pool, and whether it arrives. */
function route(map: MapDocument, to: number, a = A, b = B): { wet: number; there: boolean } {
  const { nav, physics } = mapNavigation(map);
  try {
    const path = nav.findPath(a, b);
    if (!path) return { wet: 0, there: false };
    let wet = 0;
    let q = a;
    for (const p of path) {
      const d = Math.hypot(p.x - q.x, p.z - q.z);
      const n = Math.ceil(d / 0.1);
      for (let i = 1; i <= n; i++) {
        const x = q.x + ((p.x - q.x) * i) / n;
        const z = q.z + ((p.z - q.z) * i) / n;
        if (x > 2 && x < 14 && z < to) wet += d / n;
      }
      q = p;
    }
    return { wet, there: Math.hypot(q.x - b.x, q.z - b.z) < 1 };
  } finally {
    physics.free();
    nav.destroy();
  }
}

describe('routes and deep water', () => {
  it('go round it where that is not much longer', () => {
    const r = route(yard(2, 6), 6);
    expect(r.there).toBe(true);
    expect(r.wet).toBeLessThan(1);
  });
  it('go through it where it is the only way', () => {
    const r = route(yard(2, 20), 20);
    expect(r.there).toBe(true);
    expect(r.wet).toBeGreaterThan(5);
  });
  it('lead out of it from the middle', () => {
    expect(route(yard(2, 6), 6, { x: 8, y: 0, z: 3 }).there).toBe(true);
  });
  it('wade through shallow water as over dry ground', () => {
    expect(route(yard(0.6, 6), 6).wet).toBeGreaterThan(5);
  });
});

describe('a kept navmesh and deep water', () => {
  const key = (map: MapDocument) => mapNavKey(map, rulesForMode(map, 'core.tdm'));
  /** Level ground with a river's bed dug into it, `depth` m deep. */
  const river = (depth: number): MapDocument => {
    const path = MapPath.parse({ id: 'river1', points: [[-36, 0, 0], [36, 0, 0]], uses: ['river'], width: 8, style: 'gravel', river: { depth } });
    return withPathsLaid({ ...newMapDocument('River', new Date(0)), terrain: newTerrain(96, 2), paths: [path] });
  };
  it('is another where the water is: the same bed, with the river and dry', () => {
    const wet = river(2);
    expect(key({ ...wet, paths: [] })).not.toBe(key(wet));
  });
});
