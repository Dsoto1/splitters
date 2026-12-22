// A structure's Save in MapMaker draws again only the paths its ground change reached (docs/FLAKES.md, "Save with 10
// copies"): buildPathMeshes with `only` builds just those paths' meshes, the same as building them all, each tagged
// with its path so the view can tell which of its meshes to replace.
import { describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { newMapDocument, newTerrain, type MapDocument, type MapPath } from '@tiletrigger/shared';
import { MapStyler } from '../src/mapMeshes.ts';
import { buildPathMeshes, movePathMeshes, pathOfMesh } from '../src/pathMeshes.ts';

const path = (id: string, z: number, style: MapPath['style'], width: number): MapPath => ({ id, points: [[-30, 0, z], [0, 0, z + 4], [30, 0, z]], closed: false, uses: ['road'], width, style, lay: true });

function doc(): MapDocument {
  const t = newTerrain(80, 2);
  t.heights = t.heights.map((_, i) => Math.round(40 * Math.sin((i % t.cols) * 0.3)));
  return { ...newMapDocument('Paths'), terrain: t, paths: [path('a', -20, 'dirt', 3), path('b', 0, 'asphalt', 6), path('c', 20, 'cobble', 4)] };
}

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
    const full = (ms: readonly Mesh[]) => ms.map((m) => [m.name, ...['position', 'normal', 'uv'].map((k) => Array.from(m.getVerticesData(k) ?? [])), Array.from(m.getIndices() ?? []), m.getBoundingInfo().boundingBox.maximum.y]);
    expect(full(ribbons)).toEqual(full(fresh));
    expect(shape(ribbons)).not.toEqual(shape(buildPathMeshes(new Scene(new NullEngine()), d, t, styler, 'p')));
  });
});
