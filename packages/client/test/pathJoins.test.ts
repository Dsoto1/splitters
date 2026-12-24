// Drawn paths that run into one another (shared pathJoins.ts), on uneven ground: the one that ends comes level with the
// other's edge and hides under it there, the ground comes through neither, and moved with the ground they are the very
// meshes building them on it makes. (The trial of docs/design/2026-12-24-path-junctions; the shapes: shared's pathJoins.test.ts.)
import { describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { newMapDocument, newTerrain, terrainHeightAt, type MapDocument, type MapPath, type TerrainData } from '@tiletrigger/shared';
import { MapStyler } from '../src/mapMeshes.ts';
import { buildPathMeshes, mergePathMeshes, movePathMeshes } from '../src/pathMeshes.ts';

const path = (id: string, points: [number, number][], style: MapPath['style'], width: number): MapPath => ({ id, points: points.map(([x, z]) => [x, 0, z]), closed: false, uses: ['road'], width, style, lay: false }) as unknown as MapPath;

/** A street with a second one, a drive and a walk that end on it, a drive across it, a walk ending on the drive, and one walk far from all of them. */
const PATHS = [
  path('street', [[-50, 0], [0, 3], [50, 0]], 'asphalt', 7),
  path('second', [[-20, 45], [-18, 2]], 'asphalt', 7),
  path('drive', [[8, -40], [5, 1]], 'concrete', 5),
  path('walk', [[45, 30], [22, 4]], 'cobble', 3),
  path('across', [[30, -40], [36, 0], [34, 40]], 'concrete', 5),
  path('side', [[-10, -30], [7, -28]], 'brick', 3),
  path('alone', [[-50, -45], [-30, -40], [-50, -30]], 'cobble', 3),
];
const doc = (paths = PATHS): MapDocument => {
  const t = newTerrain(120, 2.5);
  const up = (c: number, r: number) => 60 * Math.sin(c * 0.9 + 1) + 50 * Math.cos(r * 1.1) + 25 * Math.sin((c + r) * 0.7);
  return { ...newMapDocument('Joins'), terrain: { ...t, heights: t.heights.map((_, i) => Math.round(up(i % t.cols, Math.floor(i / t.cols)))) }, paths };
};
const build = (d: MapDocument, ground: TerrainData = d.terrain!) => buildPathMeshes(new Scene(new NullEngine()), d, ground, new MapStyler(new Scene(new NullEngine())), 'p');
/** Every ribbon with something to draw: its corners, normals, texture places and triangles. */
const full = (ms: readonly Mesh[]) => ms.filter((m) => m.getTotalVertices()).map((m) => [m.name, ...['position', 'normal', 'uv'].map((k) => Array.from(m.getVerticesData(k) ?? [])), Array.from(m.getIndices() ?? [])]);

/** The height of a ribbon at a place (undefined: none of it is there). */
function heights(m: Mesh): (x: number, z: number) => number | undefined {
  const [p, index] = [m.getVerticesData('position')!, m.getIndices()!];
  const cells = new Map<string, number[]>();
  const cell = (v: number) => Math.floor(v / 2);
  const at = (t: number, k: number, a: number) => p[index[t + k]! * 3 + a]!;
  for (let t = 0; t < index.length; t += 3) {
    const [xs, zs] = [0, 2].map((a) => [0, 1, 2].map((k) => at(t, k, a))) as [number[], number[]];
    for (let i = cell(Math.min(...xs)); i <= cell(Math.max(...xs)); i++) for (let k = cell(Math.min(...zs)); k <= cell(Math.max(...zs)); k++) cells.set(`${i},${k}`, [...(cells.get(`${i},${k}`) ?? []), t]);
  }
  return (x, z) => {
    for (const t of cells.get(`${cell(x)},${cell(z)}`) ?? []) {
      const [ax, az, bx, bz, cx, cz] = [at(t, 0, 0), at(t, 0, 2), at(t, 1, 0), at(t, 1, 2), at(t, 2, 0), at(t, 2, 2)];
      const all = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
      if (Math.abs(all) < 1e-9) continue;
      const u = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / all;
      const v = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / all;
      if (u >= -1e-7 && v >= -1e-7 && u + v <= 1 + 1e-7) return at(t, 0, 1) * (1 - u - v) + at(t, 1, 1) * v + at(t, 2, 1) * u;
    }
    return undefined;
  };
}

describe('paths that run into one another, on uneven ground', () => {
  const d = doc();
  const ribbons = build(d);
  const top = new Map(ribbons.map((m) => [m.name.slice(2), heights(m)]));

  it.each([['second', 'street'], ['drive', 'street'], ['walk', 'street'], ['across', 'street'], ['side', 'drive']])('the %s comes level with the %s along its edge and hides under it', (end, on) => {
    const [low, high] = [top.get(end)!, top.get(on)!];
    let [under, least, most] = [0, Infinity, 0];
    for (let x = -30; x < 50; x += 0.07)
      for (let z = -32; z < 14; z += 0.07) {
        const [a, b] = [low(x, z), high(x, z)];
        if (a === undefined || b === undefined) continue;
        under++;
        [least, most] = [Math.min(least, b - a), Math.max(most, b - a)];
      }
    // Along its whole mouth, 20 cm wide: from a centimetre and a half under it at the edge to three (less where the ground is rough: each ribbon is up to one off it).
    expect(under).toBeGreaterThan(((d.paths!.find((p) => p.id === end)!.width * 0.2) / 0.07 ** 2) * 0.9);
    expect(least).toBeGreaterThan(0.005);
    expect(most).toBeLessThan(0.04);
  });

  it('the ground comes through none of them', () => {
    for (const [id, y] of top) {
      if (/_(edge|centre)/.test(id)) continue;
      let least = Infinity;
      for (let x = -55; x < 55; x += 0.31) for (let z = -48; z < 48; z += 0.31) {
        const at = y(x, z);
        // (Its last 20 cm lie under the other path, as near as a centimetre over the ground.)
        if (at !== undefined && ![...top].some(([o, h]) => o !== id && !/_(edge|centre)/.test(o) && (h(x, z) ?? -Infinity) > at)) least = Math.min(least, at - terrainHeightAt(d.terrain!, x, z)!);
      }
      expect(least, id).toBeGreaterThan(0.018);
      expect(least, id).toBeLessThan(0.041);
    }
  });

  it('are moved with the ground where they are: the same meshes as building them on it', () => {
    const t = d.terrain!;
    const moved = { ...t, heights: t.heights.slice() };
    // The ground raised about the drive's end and the second street's.
    for (const [x, z] of [[5, -2], [-18, 6]]) for (let r = 0; r < t.rows; r++) for (let c = 0; c < t.cols; c++) if (Math.hypot(t.origin[0] + c * t.spacing - x!, t.origin[1] + r * t.spacing - z!) < 7) moved.heights[r * t.cols + c] = moved.heights[r * t.cols + c]! + 40;
    const again = build(d);
    movePathMeshes(again, moved, (x, z) => Math.hypot(x - 5, z + 2) < 11 || Math.hypot(x + 18, z - 6) < 11);
    expect(full(again)).toEqual(full(build(d, moved)));
    expect(full(again)).not.toEqual(full(ribbons));
  });

  it('one that meets nothing is the very ribbon it is on a map of its own', () => {
    const alone = full(ribbons).filter(([name]) => name === 'p_alone');
    expect(alone).toEqual(full(build(doc(PATHS.filter((p) => p.id === 'alone')))));
  });

  it('one draw a paving in the game: all at one height', () => {
    const near = mergePathMeshes(buildPathMeshes(new Scene(new NullEngine()), d, d.terrain!, new MapStyler(new Scene(new NullEngine())), 'p')).map((m) => m.material!.name);
    expect(new Set(near)).toEqual(new Set(['p_ribbon_asphalt', 'p_ribbon_concrete', 'p_ribbon_cobble', 'p_ribbon_brick', 'p_paint']));
  });
});
