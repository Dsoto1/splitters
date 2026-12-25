// A structure's Save in MapMaker draws again only the paths its ground change reached (docs/FLAKES.md, "Save with 10
// copies"): buildPathMeshes with `only` builds just those paths' meshes, the same as building them all, each tagged
// with its path so the view can tell which of its meshes to replace.
import { describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { layPathsIntoTerrain, mapGroundBores, newMapDocument, newTerrain, terrainHeightAt, terrainUnderFloors, type MapDocument, type MapPath, type TilePlacement } from '@tiletrigger/shared';
import { MapStyler } from '../src/mapMeshes.ts';
import { buildPathMeshes, disposePathMeshes, movePathMeshes, pathOfMesh, redrawPathMeshes } from '../src/pathMeshes.ts';
import { buildRoadMeshes, disposeRoadMeshes } from '../src/roadMeshes.ts';

const path = (id: string, z: number, style: MapPath['style'], width: number): MapPath => ({ id, points: [[-30, 0, z], [0, 0, z + 4], [30, 0, z]], closed: false, uses: ['road'], width, style, lay: true });

function doc(): MapDocument {
  const t = newTerrain(80, 2);
  t.heights = t.heights.map((_, i) => Math.round(40 * Math.sin((i % t.cols) * 0.3)));
  return { ...newMapDocument('Paths'), terrain: t, paths: [path('a', -20, 'dirt', 3), path('b', 0, 'asphalt', 6), path('c', 20, 'cobble', 4)] };
}

/** Every ribbon with something to draw: its corners, normals, texture places and triangles. */
const full = (ms: readonly Mesh[]) => ms.filter((m) => m.getTotalVertices()).map((m) => [m.name, m.material?.name, ...['position', 'normal', 'uv'].map((k) => Array.from(m.getVerticesData(k) ?? [])), Array.from(m.getIndices() ?? []), m.getBoundingInfo().boundingBox.maximum.y]);
const shape = (ms: readonly Mesh[]) => ms.map((m) => `${m.name}:${Array.from(m.getVerticesData('position') ?? []).map((v) => v.toFixed(3)).join(',')}`).sort();

describe('paths drawn again after a ground change', () => {
  it('builds only the paths asked for, the same meshes as building them all, each tagged with its path', () => {
    const d = doc();
    const scene = new Scene(new NullEngine());
    const styler = new MapStyler(scene);
    const all = buildPathMeshes(scene, d, d.terrain!, styler, 'p');
    expect(new Set(all.map((m) => pathOfMesh(m)))).toEqual(new Set(['a', 'b', 'c']));
    const some = buildPathMeshes(scene, d, d.terrain!, styler, 'p', new Set(['b']));
    // The asphalt road: its ribbon and three paint lines.
    expect(some.length).toBe(4);
    expect(some.every((m) => pathOfMesh(m) === 'b')).toBe(true);
    expect(shape(some)).toEqual(shape(all.filter((m) => pathOfMesh(m) === 'b')));
    expect(buildPathMeshes(scene, d, d.terrain!, styler, 'p', new Set())).toEqual([]);
  });

  // (docs/perf/2026-12-22-mapmaker-save.md.)
  it('are moved with the ground where they are: the same meshes as building them on it, none made again', () => {
    const d = doc();
    const scene = new Scene(new NullEngine());
    const styler = new MapStyler(scene);
    const ribbons = buildPathMeshes(scene, d, d.terrain!, styler, 'p');
    const before = ribbons.map((m) => m.uniqueId);
    // A pad levelled across the middle road.
    const t = d.terrain!;
    const heights = t.heights.slice();
    for (let r = 18; r < 24; r++) for (let c = 10; c < 20; c++) heights[r * t.cols + c] = 90;
    const ground = { ...t, heights };
    const at = (v: number, o: number) => o + v * t.spacing;
    const inside = (x: number, z: number) => x >= at(9, t.origin[0]) && x <= at(20, t.origin[0]) && z >= at(17, t.origin[1]) && z <= at(24, t.origin[1]);
    movePathMeshes(ribbons, ground, inside);
    expect(ribbons.map((m) => m.uniqueId)).toEqual(before);
    const fresh = buildPathMeshes(new Scene(new NullEngine()), d, ground, styler, 'p');
    expect(full(ribbons)).toEqual(full(fresh));
    expect(shape(ribbons)).not.toEqual(shape(buildPathMeshes(new Scene(new NullEngine()), d, t, styler, 'p')));
  });

  // (On St. Jasper's 28 picture objects as laid, 102 after twelve moves of a structure beside its roads.)
  it('leave no picture, material or mesh behind in the scene, however often they are drawn again', () => {
    const d = doc();
    const race = { curbs: true, laps: 3, gridSlots: 4, checkpoints: 6, startIndex: 0, ambient: 0, ambientSpeed: 20, ambientVehicle: 'speeder' };
    const track = { ...path('t', 0, 'concrete', 8), points: [[-60, 0, -60], [60, 0, -60], [60, 0, 60], [-60, 0, 60]], closed: true, uses: ['road', 'race'], race } as unknown as MapPath;
    d.paths!.push(track);
    const scene = new Scene(new NullEngine());
    const styler = new MapStyler(scene);
    const counts = [1, 2, 3, 4].map(() => {
      const ribbons = buildPathMeshes(scene, d, d.terrain!, styler, 'p');
      const drawn = buildRoadMeshes(scene, d, styler);
      expect([ribbons.length, drawn.length > 4]).toEqual([6, true]);
      const now = [scene.textures.length, scene.materials.length, scene.meshes.length];
      disposePathMeshes(ribbons);
      disposeRoadMeshes(drawn);
      return now;
    });
    expect(counts.map(String)).toEqual(counts.map(() => String(counts[0])));
    // The pictures are the map's own: what is drawn next has them still.
    expect(styler.surfaceMaterial(d, 'core.pbr_asphalt', null).diffuseTexture).toBe(scene.textures.find((x) => x.name.includes('Asphalt') && x.name.includes('color')));
    expect(scene.meshes).toEqual([]);
  });
});

describe('paths drawn again after one of them was edited', () => {
  const line = (id: string, points: [number, number][], style: MapPath['style'], width: number): MapPath => ({ ...path(id, 0, style, width), points: points.map(([x, z]) => [x, 0, z]) });
  /** A street with a side street and a walk that end on it, two trails that go on into one another, and a boardwalk by itself. */
  const town = (): MapDocument => ({
    ...doc(),
    paths: [
      line('walk', [[-20, 30], [-22, 14], [-20, 3]], 'cobble', 3),
      line('street', [[-36, 0], [0, 2], [36, 0]], 'asphalt', 8),
      line('side', [[10, 4], [12, 30]], 'asphalt', 6),
      line('one', [[-36, -20], [0, -18]], 'dirt', 3),
      line('two', [[0, -18], [24, -36]], 'dirt', 3),
      line('alone', [[-36, -34], [-12, -34]], 'planks', 3),
    ],
  });
  const at = (id: string, k: number, x: number, z: number) => (l: readonly MapPath[]) => l.map((p) => (p.id === id ? { ...p, points: p.points.map((q, i) => (i === (k < 0 ? p.points.length - 1 : k) ? ([x, 0, z] as [number, number, number]) : q)) } : p));
  const sorted = (ms: readonly Mesh[]) => full(ms).sort((a, b) => (String(a[0]) < String(b[0]) ? -1 : 1));
  const edits: [string, (l: readonly MapPath[]) => MapPath[], string[]][] = [
    ["a walk's far end moved", at('walk', 0, -26, 28), ['walk']],
    ['its end on the street moved along that', at('walk', -1, -16, 3), ['walk']],
    ['… and taken off it', at('walk', -1, -20, 9), ['walk']],
    ["a side street's end moved along the street: that one's edge line opens there", at('side', 0, 16, 4), ['side', 'street']],
    ['… and taken off it: its edge line shuts', at('side', 0, 10, 12), ['side', 'street']],
    ["the street's own end moved: what ends on it follows", at('street', -1, 34, 6), ['side', 'street', 'walk']],
    ['one of two that go on into one another', at('two', -1, 28, -30), ['one', 'two']],
    ['… and parted from the other', at('two', 0, 6, -24), ['one', 'two']],
    ["an end put by another path's: they go on into one another, one after the other", at('alone', -1, -36, -21), ['alone', 'one', 'two']],
    ['an end put by two that do already: it comes to their side', at('alone', -1, 0, -19), ['alone']],
    ['a walk gone', (l) => l.filter((p) => p.id !== 'walk'), []],
    ['a new one', (l) => [...l, line('new', [[-36, 36], [-28, 36]], 'dirt', 2)], ['new']],
    ['a new one over another', (l) => [...l, line('new', [[-36, -31.5], [-12, -31.5]], 'gravel', 3)], ['new']],
    ['… and under it: that one lies higher now', (l) => [line('new', [[-36, -31.5], [-12, -31.5]], 'gravel', 3), ...l], ['alone', 'new']],
    ['a street under the street: what ends on that comes up to it', (l) => [line('new', [[-30, -3], [-8, -3]], 'asphalt', 8), ...l], ['new', 'side', 'street', 'walk']],
    ['a walk over the walk by its end: that one goes in deeper', (l) => [...l, line('new', [[-17, 30], [-19, 3]], 'cobble', 3)], ['new', 'walk']],
    ['one wider', (l) => l.map((p) => (p.id === 'alone' ? { ...p, width: 5 } : p)), ['alone']],
    ['one in another paving', (l) => l.map((p) => (p.id === 'alone' ? { ...p, style: 'brick' as const } : p)), ['alone']],
    ['the walk last in the list', (l) => [...l.slice(1), l[0]!], []],
  ];

  it('are the ones that changed and those joined with them, before or now: the others keep their very meshes, and all are as building them anew makes them', () => {
    for (const [name, edit, want] of edits) {
      const d = town();
      const scene = new Scene(new NullEngine());
      const styler = new MapStyler(scene);
      const fresh = (paths: MapPath[]) => {
        const other = new Scene(new NullEngine());
        return buildPathMeshes(other, structuredClone({ ...d, paths }), d.terrain!, new MapStyler(other), 'p');
      };
      const first = buildPathMeshes(scene, d, d.terrain!, styler, 'p');
      // (Paint is the scene's own, one for each rank there ever was.)
      const holds = () => [scene.meshes.length, scene.materials.filter((m) => m.name !== 'p_paint').length];
      const held = holds();
      const next = { ...d, paths: edit(d.paths!) };
      const now = redrawPathMeshes(scene, next, d.terrain!, styler, 'p', first);
      expect([...now.again].sort(), name).toEqual(want);
      for (const m of first) expect(now.meshes.includes(m), `${name}: ${m.name}`).toBe(next.paths.some((p) => p.id === pathOfMesh(m)) && !want.includes(pathOfMesh(m)!));
      expect(sorted(now.meshes), name).toEqual(sorted(fresh(next.paths)));
      const paving = [...new Set(now.meshes.map((m) => m.material!))].map((m) => m.name).filter((n) => n.includes('_ribbon_'));
      expect(paving, `${name}: one material a style and rank`).toEqual([...new Set(paving)]);
      // Undone: as it was, with nothing left behind.
      const back = redrawPathMeshes(scene, d, d.terrain!, styler, 'p', now.meshes);
      expect(sorted(back.meshes), `${name}, undone`).toEqual(sorted(fresh(d.paths!)));
      expect(holds(), `${name}, undone`).toEqual(held);
    }
  });

  it("a race road isn't one of them: a path that becomes it goes, one that no longer is comes", () => {
    const race = { curbs: true, laps: 3, gridSlots: 4, checkpoints: 6, startIndex: 0, ambient: 0, ambientSpeed: 20, ambientVehicle: 'speeder' };
    const d = town();
    const [a, b] = ([line('a', [[-36, -34], [-12, -34]], 'dirt', 3), line('b', [[-36, 36], [-12, 36]], 'dirt', 3)] as const).map((p) => ({ ...p, uses: ['road', 'race'], race }) as unknown as MapPath) as [MapPath, MapPath];
    const scene = new Scene(new NullEngine());
    const styler = new MapStyler(scene);
    // (The first of the two in the list is the race: the other is drawn as a walk.)
    const first = buildPathMeshes(scene, { ...d, paths: [a, b] }, d.terrain!, styler, 'p');
    const now = redrawPathMeshes(scene, { ...d, paths: [b, a] }, d.terrain!, styler, 'p', first);
    expect([first, now.meshes].map((l) => l.map((m) => pathOfMesh(m)))).toEqual([['b'], ['a']]);
  });
});

/**
 * A road through a buried tunnel (map/pathTunnels.ts): the hill stays over it, so nothing of the road is drawn there.
 * Drawn on the ground all the way it stood in the tunnel's mouth like a wall of earth.
 */
describe('a road through a tunnel', () => {
  const road: MapPath = { ...path('r', 0, 'asphalt', 6), points: [[0, 0, -60], [0, 0, 60]] };
  /** An 8 m hill, the road running north through it, and a road tunnel from cell `south` to cell `north` (8 m each; none: no tunnel). */
  const hill = (south = 0, north = -1): MapDocument => {
    const map = newMapDocument('Tunnel');
    const terrain = newTerrain(160, 2);
    terrain.heights.fill(800);
    const tiles = Array.from({ length: Math.max(0, north - south + 1) }, (_, i) => ({ id: `tile_${i}`, tile: `core.tunnel_road_wide_${i && south + i !== north ? 'straight' : 'portal'}`, x: 0, y: south + i, z: 0, rotation: south + i === north ? 2 : 0 }) as TilePlacement);
    return { ...map, terrain, paths: [road], classicStructure: { ...map.classicStructure, tiles } };
  };
  /** Its ground as played: lowered to the road up to the tunnel's mouths, untouched over it. */
  const ground = (map: MapDocument) => terrainUnderFloors({ ...map, terrain: layPathsIntoTerrain(map.terrain!, map.paths!, mapGroundBores(map).cuts) })!;
  const drawn = (map: MapDocument) => buildPathMeshes(new Scene(new NullEngine()), map, ground(map), new MapStyler(new Scene(new NullEngine())), 'p');
  const points = (m: Mesh) => Array.from({ length: m.getTotalVertices() }, (_, i) => Array.from(m.getVerticesData('position')!.slice(i * 3, i * 3 + 3)) as [number, number, number]);

  it('is drawn up to its mouths, its paint too: on the ground, none of it on the hill, none missing before', () => {
    const map = hill(-3, 2);
    expect(terrainHeightAt(ground(map), 0, -4)).toBeCloseTo(8, 1);
    const ribbons = drawn(map);
    expect(ribbons.map((m) => m.name)).toEqual(['p_r', 'p_r_edge_l', 'p_r_edge_r', 'p_r_centre']);
    for (const m of ribbons) {
      const all = points(m);
      const dashed = m.name.endsWith('centre') ? 3 : 0;
      const [south, north] = [Math.max(...all.filter(([, , z]) => z < -4).map(([, , z]) => z)), Math.min(...all.filter(([, , z]) => z > -4).map(([, , z]) => z))];
      expect(south, m.name).toBeLessThan(-28 + 1e-4);
      expect(south, m.name).toBeGreaterThan(-28 - 1e-4 - dashed);
      expect(north, m.name).toBeGreaterThan(20 - 1e-4);
      expect(north, m.name).toBeLessThan(20 + 1e-4 + dashed);
      // Level with the tunnel's floor there (4 cm over the road's own height, its paint 2 cm more), no step up in front of it.
      expect(Math.max(...all.filter(([, , z]) => z > -30.5 && z < 22.5).map(([, y]) => y)), m.name).toBeLessThan(0.07);
    }
  });

  it('ends anew where the tunnel is moved, taken away or put back, or swallows it whole: the same meshes as building them again', () => {
    const scene = new Scene(new NullEngine());
    const styler = new MapStyler(scene);
    const first = hill(-3, 2);
    const ribbons = buildPathMeshes(scene, first, ground(first), styler, 'p');
    const before = ribbons.map((m) => m.uniqueId);
    for (const [south, north] of [[-2, 3], [0, -1], [-3, 2], [-9, 9], [-8, 0], [-3, 2]] as const) {
      const map = hill(south, north);
      movePathMeshes(ribbons, ground(map), () => true);
      expect(full(ribbons), `${south} to ${north}`).toEqual(full(drawn(map)));
      expect(full(ribbons).length, `${south} to ${north}`).toBe(north === 9 ? 0 : 4);
    }
    expect(ribbons.map((m) => m.uniqueId)).toEqual(before);
    // All in the tunnel when it goes: its material goes too.
    movePathMeshes(ribbons, ground(hill(-9, 9)), () => true);
    const kept = scene.materials.length;
    disposePathMeshes(ribbons);
    expect(scene.materials.map((m) => m.name).filter((n) => n.includes('_ribbon_'))).toEqual([]);
    expect(scene.materials.length).toBe(kept - 1);
  });
});
