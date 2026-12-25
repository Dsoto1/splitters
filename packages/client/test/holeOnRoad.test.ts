/**
 * A bullet hole in a walk or a road lies on what is drawn (HOLE-UNDER-ROAD, 2026-12-23): a round ends on the bare ground,
 * the walk is drawn 4 cm and more over it, and the hole lay under the walk, so nobody saw it from close by.
 */
import { describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Meshes/instancedMesh';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { buildMapGeometry, layPathsIntoTerrain, mapGroundBores, newMapDocument, newTerrain, terrainHeightAt, terrainUnderFloors, trackGeometry, type MapDocument, type MapPath, type Rotation, type TilePlacement } from '@tiletrigger/shared';
import { MapStyler } from '../src/mapMeshes.ts';
import { ImpactVisuals } from '../src/game/impactVisuals.ts';
import { impactStyle } from '../src/game/fxMap.ts';
import { pathLifts } from '../src/pathLift.ts';
import { buildPathMeshes } from '../src/pathMeshes.ts';
import { buildRoadMeshes } from '../src/roadMeshes.ts';
import { FloorsOverWalks } from '../src/underFloors.ts';

const noop2d = (): unknown => new Proxy(() => noop2d(), { get: (_t, k) => (k === 'then' ? undefined : noop2d()), set: () => true });
(globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas ??= class {
  constructor(
    public width: number,
    public height: number,
  ) {}
  getContext(): unknown {
    return noop2d();
  }
};

const path = (id: string, points: [number, number, number][], style: MapPath['style'], width: number): MapPath => ({ id, points, closed: false, uses: ['road'], width, style, lay: true }) as MapPath;
const paths = [
  path('road', [[-30, 0, 0], [30, 0, 0]], 'asphalt', 8),
  path('walk', [[0, 0, -30], [0, 0, 30]], 'concrete', 2),
  path('boards', [[-20, 0, 12], [-20, 0, 28]], 'planks', 3),
  // Two streets whose ends meet at (34, -30): one that bends there.
  path('west', [[8, 0, -30], [34, 0, -30]], 'asphalt', 8),
  path('north', [[34, 0, -30], [27, 0, -12]], 'asphalt', 8),
  // Two that open into others, each ending a little before that one's edge: a street into the road, a walk into the track.
  path('lane', [[22, 0, 20], [22, 0, 4.6]], 'asphalt', 6),
  path('side', [[-12, 0, 40], [-12, 0, 53.5]], 'cobble', 3),
];
/** A race track: its road, its paint and its kerbs are roadMeshes.ts's. */
const track = { ...path('track', [[-30, 0, 60], [30, 0, 60]], 'asphalt', 12), uses: ['road', 'race'], race: { curbs: true, ambient: 0, ambientVehicle: 'hover_bike', pit: null } } as MapPath;
const hills = () => {
  const t = newTerrain(80, 2);
  t.heights = t.heights.map((_, i) => Math.round(30 * Math.sin((i % t.cols) * 0.3)));
  return t;
};

/** How high the highest of these meshes stands at a place (its triangle over it), or null beside them all. */
function drawnTop(meshes: readonly Mesh[], x: number, z: number): number | null {
  let top: number | null = null;
  for (const m of meshes) {
    const p = m.getVerticesData('position')!;
    const idx = m.getIndices()!;
    for (let i = 0; i < idx.length; i += 3) {
      const [a, b, c] = [idx[i]! * 3, idx[i + 1]! * 3, idx[i + 2]! * 3];
      const d = (p[b + 2]! - p[c + 2]!) * (p[a]! - p[c]!) + (p[c]! - p[b]!) * (p[a + 2]! - p[c + 2]!);
      if (Math.abs(d) < 1e-9) continue;
      const u = ((p[b + 2]! - p[c + 2]!) * (x - p[c]!) + (p[c]! - p[b]!) * (z - p[c + 2]!)) / d;
      const v = ((p[c + 2]! - p[a + 2]!) * (x - p[c]!) + (p[a]! - p[c]!) * (z - p[c + 2]!)) / d;
      if (u < 0 || v < 0 || u + v > 1) continue;
      const y = u * p[a + 1]! + v * p[b + 1]! + (1 - u - v) * p[c + 1]!;
      if (top === null || y > top) top = y;
    }
  }
  return top;
}

describe.each([['on hills', hills()], ['on a flat floor', null]] as const)('a bullet hole %s', (_name, terrain) => {
  const doc: MapDocument = { ...newMapDocument('Roads'), terrain, paths: [...paths, track] };
  const scene = new Scene(new NullEngine());
  const styler = new MapStyler(scene);
  const drawn = [...buildPathMeshes(scene, doc, doc.terrain, styler), ...buildRoadMeshes(scene, doc, styler, 'road', { arches: false })];
  const impacts = new ImpactVisuals(scene, () => null);
  impacts.drawnOver = pathLifts(doc.paths, doc.terrain);
  const ground = (x: number, z: number) => (terrain ? terrainHeightAt(terrain, x, z)! : 0);
  /** Where the hole of a round that met the ground there lies. */
  const hole = (x: number, z: number, y = ground(x, z)) => impacts.holeAt(impacts.wallImpact({ x, y, z }, { x: 0, y: 1, z: 0 }, 1, impactStyle('stone'))!)!.y;

  it.each([
    ['a road', 11.3, 1.7],
    ["a road's middle line", 10.2, 0.02],
    ["a road's edge line", 9.1, 3.6],
    ['a walk', 0.3, 17.4],
    ['a road over a walk', 0.4, -1.8],
    ['the inside of the bend two roads make', 27.85, -25.75],
    ["that bend's edge line", 33.67, -29.77],
    ['a boardwalk', -20.6, 20.3],
    ['a race track', 11.3, 62.1],
    ["a race track's kerb", 11.3, 66.6],
    ['the rounded corner where a road opens into another', 25.3, 4.3],
    ["that corner's edge line", 25.596, 4.596],
    ['the last bit of that road, past its own end', 21.2, 4.3],
    ["a walk where a race track's kerb stops for it", -12.3, 53.2],
  ])('in %s lies on it, close by', (_what, x, z) => {
    const top = drawnTop(drawn, x, z)!;
    // (4 cm over it, a little less at a mouth, on its way in under the other's edge.)
    expect(top).toBeGreaterThan(ground(x, z) + 0.02);
    expect(hole(x, z) - top).toBeGreaterThan(0.004);
    expect(hole(x, z) - top).toBeLessThan(0.035);
  });

  it.each([
    ['start line', 0, 0.4],
    ["start line's other row", 0, -0.4],
    ['finish line', -1, 0.4],
  ])("in a race track's chequered %s lies on it", (_what, gate, along) => {
    const g = trackGeometry(doc)!.gates.at(gate)!;
    const [x, z] = [g.x + g.dx * along + g.dz * 1.7, g.z + g.dz * along - g.dx * 1.7];
    const top = drawnTop(drawn, x, z)!;
    expect(top).toBeGreaterThan(ground(x, z) + 0.06);
    expect(hole(x, z) - top).toBeGreaterThan(0.004);
    expect(hole(x, z) - top).toBeLessThan(0.035);
  });

  it.each([
    ['the grass beside a road', 11, 4.6],
    ['the grass past the end of a walk', 0, 30.6],
    ['open ground', 14, -22],
    ['the ground at the outside of that bend', 33.3, -32.6],
    ["the ground between a kerb's end and a walk's rounded corner", -9.15, 53.6],
  ])('in %s lies on the ground, as ever', (_what, x, z) => {
    expect(drawnTop(drawn, x, z)).toBeNull();
    expect(hole(x, z)).toBeCloseTo(ground(x, z) + 0.01, 5);
  });

  it('in a roof over a road stays on the roof, and one in a wall on the wall', () => {
    expect(hole(11.3, 1.7, ground(11.3, 1.7) + 4)).toBeCloseTo(ground(11.3, 1.7) + 4.01, 5);
    const wall = impacts.holeAt(impacts.wallImpact({ x: 11.3, y: ground(11.3, 1.7) + 0.1, z: 1.7 }, { x: 1, y: 0, z: 0 }, 1, impactStyle('stone'))!)!;
    expect(wall.y).toBeCloseTo(ground(11.3, 1.7) + 0.1, 5);
  });
});

describe('a bullet hole where the walk itself is not drawn', () => {
  const scene = new Scene(new NullEngine());
  const styler = new MapStyler(scene);
  const hole = (doc: MapDocument, floors: FloorsOverWalks, x: number, y: number, z: number) => {
    const impacts = new ImpactVisuals(scene, () => null);
    impacts.drawnOver = pathLifts(doc.paths, doc.terrain, floors);
    return impacts.holeAt(impacts.wallImpact({ x, y, z }, { x: 0, y: 1, z: 0 }, 1, impactStyle('stone'))!)!.y;
  };

  it('on the hill over a tunnel its road runs through lies on the hill', () => {
    const doc = newMapDocument('Road tunnel');
    const t = newTerrain(160, 2);
    t.heights.fill(800);
    // A road tunnel running north under an 8 m hill from z -28 to 20.
    const pieces: [string, number, Rotation][] = [['portal', -3, 0], ['straight', -2, 0], ['straight', -1, 0], ['straight', 0, 0], ['straight', 1, 0], ['portal', 2, 2]];
    const tiles = pieces.map(([shape, y, rotation], i) => ({ id: `tile_${i}`, tile: `core.tunnel_road_wide_${shape}`, x: 0, y, z: 0, rotation }) as TilePlacement);
    const map: MapDocument = { ...doc, terrain: t, paths: [path('road', [[0, 0, -70], [0, 0, 70]], 'dirt', 6)], classicStructure: { ...doc.classicStructure, tiles } };
    map.terrain = terrainUnderFloors({ ...map, terrain: layPathsIntoTerrain(t, map.paths!, mapGroundBores(map).cuts) })!;
    const floors = new FloorsOverWalks(buildMapGeometry(map));
    const drawn = buildPathMeshes(scene, map, map.terrain, styler, 'path', undefined, floors);
    const ground = (z: number) => terrainHeightAt(map.terrain!, 0.6, z)!;
    // Before the mouth the road is drawn, and the hole lies on it.
    expect(hole(map, floors, 0.6, ground(-45), -45) - drawnTop(drawn, 0.6, -45)!).toBeGreaterThan(0.004);
    // On the hill nothing is, from just past one mouth to just before the other.
    for (const z of [-26, -4, 18]) {
      expect(ground(z)).toBeGreaterThan(2);
      expect(drawnTop(drawn, 0.6, z)).toBeNull();
      expect(hole(map, floors, 0.6, ground(z), z)).toBeCloseTo(ground(z) + 0.01, 5);
    }
  });

  it.each([0, 30])('on a floor that the walk runs in under lies on the floor (turned %i degrees)', (turned) => {
    const yaw = (turned * Math.PI) / 180;
    const doc = newMapDocument('A floor over a walk');
    const slab = { id: 'slab', kind: 'block', position: [0, -0.2, 20], size: [12, 0.35, 8], yaw, material: 'core.concrete', behaviour: 'solid' };
    const map: MapDocument = { ...doc, terrain: newTerrain(80, 2), paths: [path('walk', [[0, 0, -30], [0, 0, 24]], 'concrete', 3)], entities: [...doc.entities, slab] as MapDocument['entities'] };
    const floors = new FloorsOverWalks(buildMapGeometry(map));
    const drawn = buildPathMeshes(scene, map, map.terrain, styler, 'path', undefined, floors);
    expect(drawnTop(drawn, 0.6, 20)).toBeNull();
    expect(hole(map, floors, 0.6, 0.15, 20)).toBeCloseTo(0.16, 5);
    // Beside the floor the walk is there, and the hole on it.
    const top = drawnTop(drawn, 0.6, 10)!;
    expect(hole(map, floors, 0.6, 0, 10) - top).toBeGreaterThan(0.004);
    expect(hole(map, floors, 0.6, 0, 10) - top).toBeLessThan(0.035);
  });
});
