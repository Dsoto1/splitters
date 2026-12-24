// A terrain finer than 2 m (map format v32) is drawn at half its resolution on Low graphics; collision keeps every vertex.
import { describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { applyBrush, groundIndex, mapGroundBores, mapTerrainMesh, newMapDocument, newTerrain, resampleTerrain, terrainHeightAt, terrainLowest, type MapDocument } from '@tiletrigger/shared';
import { MapStyler } from '../src/mapMeshes.ts';
import { GroundGlass } from '../src/editor/groundGlass.ts';

function doc(spacing: number): MapDocument {
  const t = newTerrain(40, 2, [0, 0], 'grass', 30);
  t.heights = t.heights.map((_, i) => Math.round(200 * Math.sin((i % t.cols) * 0.5) + 100 * Math.cos(Math.floor(i / t.cols) * 0.4)));
  // Half the cells sand, so there are two materials (two meshes).
  t.materials = t.materials.map((_, i) => (i % 2 ? 3 : 0));
  return { ...newMapDocument('Draw test'), terrain: spacing === 2 ? t : resampleTerrain(t, spacing, 'exact') };
}

function drawn(d: MapDocument, step: number): { vertices: number; ys: Float32Array[] } {
  const scene = new Scene(new NullEngine());
  const styler = new MapStyler(scene);
  styler.terrainDrawStep = step;
  styler.buildTerrain(d, 't');
  const meshes = scene.meshes.filter((m) => m.name.startsWith('t_terrain_'));
  return { vertices: meshes.reduce((n, m) => n + m.getTotalVertices(), 0), ys: meshes.map((m) => m.getVerticesData('position') as Float32Array) };
}

describe('drawing a fine terrain', () => {
  it('Low graphics draws a 1 m terrain at every other vertex, on the surface it collides with', () => {
    const fine = doc(1);
    const t = fine.terrain!;
    const full = drawn(fine, 1);
    const low = drawn(fine, 2);
    expect(full.vertices).toBe((t.cols - 1) * (t.rows - 1) * 4);
    expect(low.vertices).toBe(full.vertices / 4);
    // Every drawn vertex is a terrain vertex (collision keeps them all: mapTerrainMesh is unchanged).
    for (const p of low.ys) for (let i = 0; i < p.length; i += 3) expect(p[i + 1]).toBeCloseTo(terrainHeightAt(t, p[i]!, p[i + 2]!)!, 3);
    expect(mapTerrainMesh(fine)!.positions.length / 3).toBe(t.cols * t.rows);
    // A grid of 2 m or more is drawn whole whatever the setting.
    const coarse = doc(2);
    expect(drawn(coarse, 2).vertices).toBe(drawn(coarse, 1).vertices);
  });

  it('an odd number of fine cells still reaches the far edge', () => {
    const odd = doc(1.25); // 40 m / 1.25 = 32 cells, 30 / 1.25 = 24; then 1.5 m: 27 × 20 cells
    const d = { ...odd, terrain: resampleTerrain(doc(2).terrain!, 1.5, 'exact') };
    const t = d.terrain!;
    const low = drawn(d, 2);
    let maxX = -Infinity;
    let maxZ = -Infinity;
    for (const p of low.ys) for (let i = 0; i < p.length; i += 3) {
      maxX = Math.max(maxX, p[i]!);
      maxZ = Math.max(maxZ, p[i + 2]!);
    }
    expect(maxX).toBeCloseTo(t.origin[0] + (t.cols - 1) * t.spacing, 5);
    expect(maxZ).toBeCloseTo(t.origin[1] + (t.rows - 1) * t.spacing, 5);
  });
});

// MapMaker's sculpt strokes (terrain T1b): the ground's vertices are moved where they are, not every mesh made again.
describe('a sculpt stroke moves the ground in place', () => {
  const data = (scene: Scene, prefix: string) =>
    scene.meshes
      .filter((m) => m.name.startsWith(prefix))
      .map((m) => ({ name: m.name, id: m.uniqueId, p: Array.from(m.getVerticesData('position')!), n: Array.from(m.getVerticesData('normal')!) }));
  const raised = (d: MapDocument, at: number[], by: number): MapDocument => {
    const heights = d.terrain!.heights.slice();
    for (const i of at) heights[i] = heights[i]! + by;
    return { ...d, terrain: { ...d.terrain!, heights } };
  };
  const kept = (d: MapDocument) => {
    const scene = new Scene(new NullEngine());
    const styler = new MapStyler(scene);
    styler.terrainKeep = true;
    styler.buildTerrain(d, 't');
    return { scene, styler };
  };
  /** Every triangle drawn (a cell a cut goes through has its own shut), as text, by ground. */
  const triangles = (sc: Scene) =>
    sc.meshes
      .filter((m) => m.name.startsWith('t_terrain'))
      .flatMap((m) => {
        const [idx, p, n] = [m.getIndices()!, m.getVerticesData('position')!, m.getVerticesData('normal')!];
        const at = (v: number) => [0, 1, 2].map((k) => `${p[v * 3 + k]!.toFixed(4)}/${n[v * 3 + k]!.toFixed(4)}`).join(',');
        const out: string[] = [];
        for (let i = 0; i < idx.length; i += 3) if (idx[i] !== idx[i + 1]) out.push(`${m.name.replace(/_cut$/, '')} ${at(idx[i]!)} ${at(idx[i + 1]!)} ${at(idx[i + 2]!)}`);
        return out;
      })
      .sort();
  /** The ground as the game draws it. */
  const game = (d: MapDocument): Scene => {
    const scene = new Scene(new NullEngine());
    new MapStyler(scene).buildTerrain(d, 't');
    return scene;
  };

  it('gives the meshes a full build would, to the bit, on the meshes it had (the soft borders too)', () => {
    // A disc of rock painted in the middle, so there are soft borders.
    const plain = doc(2);
    const d: MapDocument = { ...plain, terrain: applyBrush(plain.terrain!, { brush: 'paint', x: 18, z: 16, radius: 7, strength: 1, ground: 'core.pbr_rock' }) };
    const t = d.terrain!;
    const { scene, styler } = kept(d);
    const before = data(scene, 't_terrain');
    expect(before.some((m) => m.name.startsWith('t_terrainblend_'))).toBe(true);
    // A corner, an edge and the middle, over three frames.
    let now = d;
    for (const [at, by] of [[[0, 1, t.cols], 37], [[t.cols * 7 + 9, t.cols * 8 + 9, t.cols * 8 + 10], -120], [[t.cols * t.rows - 1], 55]] as [number[], number][]) {
      now = raised(now, at, by);
      expect(styler.patchTerrainHeights(now)).toBe(true);
    }
    const after = data(scene, 't_terrain');
    const fresh = new Scene(new NullEngine());
    new MapStyler(fresh).buildTerrain(now, 't');
    const want = data(fresh, 't_terrain');
    expect(after.map((m) => m.id)).toEqual(before.map((m) => m.id));
    expect(after.map((m) => [m.name, m.p, m.n])).toEqual(want.map((m) => [m.name, m.p, m.n]));
    expect(after.some((m, i) => m.p.some((v, j) => v !== before[i]!.p[j]))).toBe(true);
  });

  // (A structure's Save: its copies' Fit pads move the ground and their basements cut it; docs/perf/2026-12-22-mapmaker-save.md.)
  it('digs, moves and fills in basements where the ground is, the soft borders too: no ground mesh made again, the same as a full build', () => {
    const plain = doc(2);
    const d: MapDocument = { ...plain, terrain: applyBrush(plain.terrain!, { brush: 'paint', x: 18, z: 16, radius: 7, strength: 1, ground: 'core.pbr_rock' }) };
    const t = d.terrain!;
    const hole = (x0: number, z0: number, x1: number, z1: number) => ({ min: [t.origin[0] + x0, -9, t.origin[1] + z0], max: [t.origin[0] + x1, 9, t.origin[1] + z1] });
    const dug = (from: MapDocument, ...cuts: ReturnType<typeof hole>[]): MapDocument => ({ ...from, basementCuts: cuts }) as MapDocument;
    const { scene, styler } = kept(d);
    const before = data(scene, 't_terrain');
    let now = d;
    const steps: [string, () => MapDocument][] = [
      ['a basement dug on the painted border', () => dug(raised(now, [t.cols * 8 + 9, t.cols * 8 + 10], -40), hole(16, 13, 24, 21))],
      ['another beside it, off the cells', () => dug(now, hole(16, 13, 24, 21), hole(3, 5, 7, 9))],
      ['the first moved', () => dug(now, hole(20, 15, 28, 23), hole(3, 5, 7, 9))],
      ['the ground moved at a cut, the cuts as they were', () => dug(raised(now, [t.cols * 9 + 12], 25), hole(20, 15, 28, 23), hole(3, 5, 7, 9))],
      ['both filled in', () => dug(now)],
    ];
    for (const [name, step] of steps) {
      now = step();
      expect(styler.patchTerrainHeights(now), name).toBe(true);
      const ids = new Set(before.map((m) => m.id));
      const own = data(scene, 't_terrain').filter((m) => !m.name.endsWith('_cut'));
      expect(own.every((m) => ids.has(m.id)) && own.length === before.length, `${name}: the ground's own meshes stay`).toBe(true);
      // The same meshes as MapMaker building this ground, and the same triangles drawn as the game's.
      const fresh = kept(now);
      const by = (sc: Scene) => data(sc, 't_terrain').map((m) => [m.name, m.p, m.n]).sort((a, b) => String(a[0]).localeCompare(String(b[0])));
      expect(by(scene), name).toEqual(by(fresh.scene));
      expect(triangles(scene), name).toEqual(triangles(game(now)));
    }
    expect(scene.meshes.some((m) => m.name.endsWith('_cut'))).toBe(false);
  });

  // (Its cut lies wholly under the flat ground, so no cell is cut at first: the ground comes to it, the cut stays.)
  it('ground dug down into a buried tunnel is cut open where it reaches it, and whole again when it is filled back', () => {
    const flat = newTerrain(40, 2, [0, 0], 'grass', 30);
    const plain = { ...newMapDocument('Tunnel test'), terrain: applyBrush(flat, { brush: 'paint', x: -4, z: 0, radius: 7, strength: 1, ground: 'core.pbr_rock' }) };
    const d: MapDocument = { ...plain, classicStructure: { ...plain.classicStructure, tiles: [{ id: 'tunnel', tile: 'core.tunnel_concrete_straight', x: 0, y: 0, z: -1, rotation: 0 }] } };
    const t = d.terrain!;
    const cut = mapGroundBores(d).cuts[0]!;
    expect(cut.max[1]).toBeLessThan(terrainLowest(t));
    // The vertices over the middle of the tunnel.
    const over = t.heights.flatMap((_, i) => {
      const [x, z] = [t.origin[0] + (i % t.cols) * t.spacing, t.origin[1] + Math.floor(i / t.cols) * t.spacing];
      return x > cut.min[0] && x < cut.max[0] && z > cut.min[2] && z < cut.max[2] ? [i] : [];
    });
    expect(over.length).toBeGreaterThan(1);
    const { scene, styler } = kept(d);
    const before = data(scene, 't_terrain').map((m) => m.id);
    expect(scene.meshes.some((m) => m.name.endsWith('_cut'))).toBe(false);
    const dug = raised(d, over, -150);
    for (const [name, now, open] of [['dug into the tunnel', dug, true], ['deeper', raised(dug, over.slice(1), -60), true], ['filled back', d, false]] as const) {
      expect(styler.patchTerrainHeights(now), name).toBe(true);
      expect(scene.meshes.some((m) => m.name.endsWith('_cut')), name).toBe(open);
      expect(data(scene, 't_terrain').filter((m) => !m.name.endsWith('_cut')).map((m) => m.id), name).toEqual(before);
      expect(triangles(scene), name).toEqual(triangles(game(now)));
    }
  });

  it("an edit leaves the meshes' bounds exact, after a stroke grew them with room to spare", () => {
    const d = doc(2);
    const { scene, styler } = kept(d);
    const high = raised(d, [d.terrain!.cols * 7 + 9], 900);
    expect(styler.patchTerrainHeights(high)).toBe(true);
    const top = (sc: Scene) => sc.meshes.filter((m) => m.name.startsWith('t_terrain')).map((m) => m.getBoundingInfo().boundingBox.maximum.y);
    const { scene: fresh } = kept(high);
    expect(Math.max(...top(scene))).toBeGreaterThan(Math.max(...top(fresh)) + 1);
    expect(styler.patchTerrainHeights(high, true)).toBe(true);
    top(fresh).forEach((y, i) => expect(top(scene)[i]).toBeCloseTo(y, 5));
  });

  it("an edit builds no picking points: a Vector3 for every vertex of the ground, which is never picked by its triangles", () => {
    const d = doc(2);
    const { scene, styler } = kept(d);
    expect(styler.patchTerrainHeights(raised(d, [d.terrain!.cols * 7 + 9], 90), true)).toBe(true);
    const points = scene.meshes
      .filter((m) => m.name.startsWith('t_terrain'))
      .map((m) => ({ pickable: m.isPickable, points: (m as unknown as { _internalAbstractMeshDataInfo: { _positions: unknown[] | null } })._internalAbstractMeshDataInfo._positions?.length ?? 0 }));
    expect(points.length).toBeGreaterThan(0);
    expect(points).toEqual(points.map(() => ({ pickable: false, points: 0 })));
  });

  it('leaves anything else to a full build: nothing kept, a ground painted, the grid changed', () => {
    const d = doc(2);
    const plain = new MapStyler(new Scene(new NullEngine()));
    plain.buildTerrain(d, 't');
    expect(plain.patchTerrainHeights(raised(d, [5], 10))).toBe(false);
    const { styler } = kept(d);
    expect(styler.patchTerrainHeights({ ...d, terrain: { ...d.terrain!, materials: d.terrain!.materials.map(() => 0) } })).toBe(false);
    expect(styler.patchTerrainHeights({ ...d, terrain: { ...d.terrain!, baseY: d.terrain!.baseY + 1 } })).toBe(false);
    expect(styler.patchTerrainHeights({ ...d, terrain: null })).toBe(false);
    // The same ground again, or a copy of it, is nothing to do.
    expect(styler.patchTerrainHeights({ ...d, terrain: { ...d.terrain!, materials: d.terrain!.materials.slice() } })).toBe(true);
  });
});

// MapMaker: the first deep dig since the page was opened (its slopes turn to rock), or the first stroke of a paint the map
// didn't have. The new ground's pictures still load then, and a mesh that isn't ready isn't drawn: the sky showed through.
describe('a ground the map had none of is there from its first picture', () => {
  const ROCK = 'core.pbr_rock';
  /** A page whose pictures of rock take their time (`loaded` ends it): 40 × 30 m of grass round 0, 0, seen from high above it. */
  async function page(keep = true) {
    const engine = new NullEngine();
    const waiting: InternalTexture[] = [];
    let slow = true;
    const make = engine.createTexture.bind(engine);
    engine.createTexture = (...args) => {
      const it = make(...args);
      if (slow && /rock/i.test(String(args[0]))) {
        it.isReady = false;
        waiting.push(it);
      }
      return it;
    };
    const scene = new Scene(engine);
    const camera = new FreeCamera('c', new Vector3(0, 60, 0), scene);
    camera.setTarget(new Vector3(0, 0, 0.01));
    const styler = new MapStyler(scene);
    styler.terrainKeep = keep;
    const plain = { ...doc(2), terrain: newTerrain(40, 2, [0, 0], 'grass', 30) };
    styler.buildTerrain(plain, 'edmap');
    await scene.whenReadyAsync();
    const loaded = () => {
      slow = false;
      for (const it of waiting) it.isReady = true;
    };
    return { scene, camera, styler, plain, loaded, waiting };
  }
  const dig = (d: MapDocument, x: number, z: number, ground = ROCK): MapDocument => {
    const low = applyBrush(d.terrain!, { brush: 'lower', x, z, radius: 6, strength: 8 });
    return { ...d, terrain: applyBrush(low, { brush: 'paint', x, z, radius: 5, strength: 1, ground }) };
  };
  /** One picture: the ground meshes drawn in it (soft borders apart, see-through at their edge), with the look each wore. */
  const picture = (scene: Scene) => {
    const drawn: { mesh: Mesh; look: string }[] = [];
    const seen = (scene.meshes as Mesh[])
      .filter((m) => m.name.startsWith('edmap_terrain') && !m.name.startsWith('edmap_terrainblend'))
      .map((m) => m.onAfterRenderObservable.add(() => drawn.push({ mesh: m, look: m.material!.name })));
    scene.render();
    for (const o of seen) o.remove();
    return { drawn, cells: drawn.reduce((n, d) => n + d.mesh.getTotalIndices() / 6, 0), looks: drawn.map((d) => d.look).sort() };
  };
  const grounds = (scene: Scene) => scene.meshes.filter((m) => m.name.startsWith('edmap_terrain')).map((m) => m.name).sort();
  const standIns = (scene: Scene) => grounds(scene).filter((n) => n.startsWith('edmap_terrainwait_'));
  const fresh = (d: MapDocument): string[] => {
    const scene = new Scene(new NullEngine());
    new MapStyler(scene).buildTerrain(d, 'edmap');
    return grounds(scene);
  };

  it.each(['a deep dig', 'a paint'])('%s: no hole, the new ground in the look that lay there, then in its own', async (what) => {
    const { scene, styler, plain, loaded, waiting } = await page();
    const all = (plain.terrain!.cols - 1) * (plain.terrain!.rows - 1);
    const before = picture(scene);
    expect(before.cells).toBe(all);
    const grass = before.looks[0]!;
    const dug = what === 'a paint' ? { ...plain, terrain: applyBrush(plain.terrain!, { brush: 'paint', x: 0, z: 0, radius: 5, strength: 1, ground: ROCK }) } : dig(plain, 0, 0);
    styler.buildTerrain(dug, 'edmap');
    expect(waiting.length).toBeGreaterThan(0);
    for (let frame = 0; frame < 3; frame++) {
      const now = picture(scene);
      expect(now.cells, `picture ${frame}`).toBe(all);
      expect(now.looks, `picture ${frame}`).toEqual([grass, grass]);
    }
    loaded();
    const then = picture(scene);
    expect(then.cells).toBe(all);
    expect(new Set(then.looks).size).toBe(2);
    expect(grounds(scene)).toEqual(fresh(dug));
    // Nothing goes on looking for it either.
    expect(scene.onBeforeRenderObservable.observers).toHaveLength(0);
  });

  it('a stroke that goes on while the pictures load moves what stands in too, and leaves one of it', async () => {
    const { scene, camera, styler, plain, loaded } = await page();
    const all = (plain.terrain!.cols - 1) * (plain.terrain!.rows - 1);
    let now = dig(plain, -6, 0);
    styler.buildTerrain(now, 'edmap');
    for (const x of [-4, -2, 0, 2]) {
      now = dig(now, x, 0);
      styler.buildTerrain(now, 'edmap');
      expect(standIns(scene)).toEqual(['edmap_terrainwait_stone']);
      expect(picture(scene).cells).toBe(all);
    }
    // Heights alone: the vertices move where they are, those of what stands in with them.
    const deeper = { ...now, terrain: applyBrush(now.terrain!, { brush: 'lower', x: 0, z: 0, radius: 3, strength: 2 }) };
    expect(styler.patchTerrainHeights(deeper)).toBe(true);
    const low = (meshes: Mesh[]) => Math.min(...meshes.map((m) => Math.min(...(m.getVerticesData('position') as Float32Array).filter((_, i) => i % 3 === 1))));
    const lowest = Math.min(...deeper.terrain!.heights) / 100 + deeper.terrain!.baseY;
    expect(low(picture(scene).drawn.map((d) => d.mesh))).toBeCloseTo(lowest, 3);
    // A hundred metres below where it was made, seen from down there: still drawn.
    const pit = { ...deeper, terrain: { ...deeper.terrain!, heights: deeper.terrain!.heights.map((h) => h - 10000) } };
    expect(styler.patchTerrainHeights(pit)).toBe(true);
    camera.position.y = -60;
    expect(picture(scene).cells).toBe(all);
    loaded();
    expect(picture(scene).cells).toBe(all);
    expect(grounds(scene)).toEqual(fresh(pit));
  });

  it('where a basement cuts through it: what is left of its cells is there too', async () => {
    const { scene, styler, plain, loaded } = await page();
    // The ground its triangles cover, seen from above (m²).
    const covered = () =>
      picture(scene).drawn.reduce((sum, { mesh }) => {
        const p = mesh.getVerticesData('position')!;
        const idx = mesh.getIndices()!;
        const [x, z] = [(i: number) => p[idx[i]! * 3]!, (i: number) => p[idx[i]! * 3 + 2]!];
        for (let i = 0; i < idx.length; i += 3) sum += Math.abs((x(i + 1) - x(i)) * (z(i + 2) - z(i)) - (x(i + 2) - x(i)) * (z(i + 1) - z(i))) / 2;
        return sum;
      }, 0);
    expect(covered()).toBeCloseTo(40 * 30, 3);
    const dug = { ...dig(plain, 0, 0), basementCuts: [{ min: [-7, -20, -4], max: [-1, 20, 2] }] } as MapDocument;
    styler.buildTerrain(dug, 'edmap');
    expect(standIns(scene).filter((n) => n.endsWith('_cut'))).toHaveLength(1);
    expect(covered()).toBeCloseTo(40 * 30 - 6 * 6, 3);
    loaded();
    expect(covered()).toBeCloseTo(40 * 30 - 6 * 6, 3);
    // (A full build draws what is left of a cut cell in the ground's own mesh.)
    expect(grounds(scene).filter((n) => !n.endsWith('_cut'))).toEqual(fresh(dug));
  });

  it('a ground of another size (another map) has no look to lend', async () => {
    const { scene, styler, plain } = await page();
    const other = dig({ ...plain, terrain: newTerrain(60, 2, [0, 0], 'grass', 30) }, 0, 0);
    styler.buildTerrain(other, 'edmap');
    expect(grounds(scene)).toEqual(fresh(other));
  });

  it('with the ground turned to glass meanwhile: glass all the way, and the ground in its own look when it is back', async () => {
    const { scene, styler, plain, loaded } = await page();
    const all = (plain.terrain!.cols - 1) * (plain.terrain!.rows - 1);
    const glass = new GroundGlass(scene);
    const below = { floorY: -4, levelHeight: 4, min: [-20, -15] as [number, number], max: [20, 15] as [number, number] };
    const dug = dig(plain, 0, 0);
    styler.buildTerrain(dug, 'edmap');
    glass.set(below);
    // (The glass's own shader is built meanwhile; the rock's pictures still load.)
    await new Promise((r) => setTimeout(r, 30));
    const through = picture(scene);
    expect(through.cells).toBe(all);
    expect(through.looks.every((l) => l.endsWith('_glass'))).toBe(true);
    loaded();
    expect(picture(scene).looks.every((l) => l.endsWith('_glass'))).toBe(true);
    glass.set(null);
    const back = picture(scene);
    expect(back.cells).toBe(all);
    expect(back.looks.filter((l) => l.endsWith('_glass'))).toEqual([]);
    expect(new Set(back.looks).size).toBe(2);
    expect(grounds(scene)).toEqual(fresh(dug));
  });

  it('in a match nothing stands in: the level is behind its loading screen until it is ready', async () => {
    const { scene, styler, plain } = await page(false);
    const dug = dig(plain, 0, 0);
    styler.buildTerrain(dug, 'edmap');
    picture(scene);
    expect(grounds(scene)).toEqual(fresh(dug));
  });
});

// A paint's soft border lies over its neighbour's cells in the paint's own look: the pattern goes on across the edge.
describe('a painted ground fades out in its own look', () => {
  // (Parking bays and river silt are patterns we paint ourselves; sand is a picture file.)
  it.each(['core.parking_bays', 'core.river_silt', 'core.pbr_sand'])('%s: the border has the very textures of the ground, laid out as there', (ground) => {
    const d = doc(2);
    const painted = groundIndex({ ...d.terrain!, grounds: [], materials: [] }, ground)!;
    const cells = (d.terrain!.cols - 1) * (d.terrain!.rows - 1);
    const terrain = { ...d.terrain!, grounds: painted.terrain.grounds, materials: Array.from({ length: cells }, (_, i) => (i % 7 < 3 ? painted.value : 0)) };
    const scene = new Scene(new NullEngine());
    const styler = new MapStyler(scene);
    styler.terrainBlend = false;
    styler.buildTerrain({ ...d, terrain }, 't');
    const without = scene.textures.length;
    styler.terrainBlend = true;
    styler.buildTerrain({ ...d, terrain }, 't');
    const look = (prefix: string) => scene.meshes.filter((m) => m.name.startsWith(prefix)).map((m) => m.material as StandardMaterial);
    const own = new Set(look('t_terrain_').flatMap((m) => [m.diffuseTexture, m.bumpTexture]));
    const borders = look('t_terrainblend_');
    expect(borders).toHaveLength(2);
    // Laid by the metre across the map: a texture that doesn't repeat shows its edge pixel alone, a plain band.
    const repeats = [Texture.WRAP_ADDRESSMODE, Texture.WRAP_ADDRESSMODE];
    expect(borders.map((m) => [m.diffuseTexture!.wrapU, m.diffuseTexture!.wrapV])).toEqual([repeats, repeats]);
    for (const m of borders) {
      expect(own.has(m.diffuseTexture)).toBe(true);
      expect(own.has(m.bumpTexture)).toBe(true);
    }
    expect(scene.textures.length).toBe(without);
  });
});
