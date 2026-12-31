// GROUND-GRASS (?groundgrass=1): a trial on lawns, off by default; nothing on any other ground.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { groundIndex, newMapDocument, newTerrain, type MapDocument, type TerrainData } from '@tiletrigger/shared';

type Mod = { grass: typeof import('../src/groundGrass.ts'); foliage: typeof import('../src/foliage.ts'); meshes: typeof import('../src/mapMeshes.ts'); paths: typeof import('../src/pathMeshes.ts'); merge: typeof import('../src/levelMerge.ts') };
/** The drawing as the page's address asks for it. */
async function asked(search: string): Promise<Mod> {
  vi.resetModules();
  vi.stubGlobal('location', { search });
  const mod = { grass: await import('../src/groundGrass.ts'), foliage: await import('../src/foliage.ts'), meshes: await import('../src/mapMeshes.ts'), paths: await import('../src/pathMeshes.ts'), merge: await import('../src/levelMerge.ts') };
  mod.grass.groundGrassAsked();
  vi.unstubAllGlobals();
  return mod;
}
let off: Mod;
let on: Mod;
beforeAll(async () => {
  off = await asked('');
  on = await asked('?groundgrass=1');
});

const ground = (theme: string): TerrainData => ({ ...newTerrain(60, 2.5, [0, 0], theme), foliage: [] });
/** Gravel painted in a strip and a patch of it. */
function worn(theme: string): TerrainData {
  const g = groundIndex(ground(theme), 'core.pbr_gravel')!;
  const w = g.terrain.cols - 1;
  return { ...g.terrain, materials: g.terrain.materials.map((m, i) => ((i % w > 8 && i % w < 11) || (i % w < 4 && i > 9 * w && i < 14 * w) ? g.value : m)) };
}
const trail = { id: 't', points: [[-25, 0, -8], [25, 0, 9]] as [number, number, number][], closed: false, uses: ['road' as const], width: 1.4, style: 'dirt' as const, lay: false };
const doc = (t: TerrainData): MapDocument => ({ ...newMapDocument('Lawn'), terrain: t, paths: [trail] });

const plants = (m: Mod, t: TerrainData) => [...m.foliage.place(t, [], 'seed')].flatMap(([key, by]) => [...by].flatMap(([model, list]) => Array.from({ length: list.length / 16 }, (_, i) => ({ kind: key.split(':')[0]!, model, at: list.slice(i * 16, i * 16 + 16) }))));
const drawn = (m: Mod, t: TerrainData) => {
  const scene = new Scene(new NullEngine());
  const styler = new m.meshes.MapStyler(scene);
  const d = doc(t);
  styler.buildTerrain(d, 'g');
  const paths = m.paths.mergePathMeshes(m.paths.buildPathMeshes(scene, d, t, styler, 'path'));
  return { styler, paths, meshes: scene.meshes as Mesh[], scene };
};
const numbers = (x: Mesh) => ({ name: x.name, p: x.getVerticesData('position'), n: x.getVerticesData('normal'), uv: x.getVerticesData('uv'), c: x.getVerticesData('color'), i: x.getIndices(), a: x.alphaIndex, m: x.metadata });

describe('the lawn trial', () => {
  it('is off unless asked for, and then only on the lawn', () => {
    expect(off.grass.groundGrassOn(ground('ground.lawn'))).toBe(false);
    expect(on.grass.groundGrassOn(ground('ground.lawn'))).toBe(true);
    expect(on.grass.groundGrassOn(ground('ground.meadow'))).toBe(false);
    expect(on.grass.groundGrassOn(null)).toBe(false);
  });

  it('Low gets soft borders only on a lawn with little painted on it', () => {
    const t = newTerrain(100, 2.5, [0, 0], 'ground.lawn');
    const painted = (theme: string, share: number): TerrainData => {
      const g = groundIndex({ ...t, groundTheme: theme }, 'core.pbr_gravel')!;
      return { ...g.terrain, materials: g.terrain.materials.map((_, i, all) => (i < all.length * share ? g.value : 0)) };
    };
    expect(on.grass.softOnLow(painted('ground.lawn', 0.05))).toBe(true);
    expect(on.grass.softOnLow(painted('ground.lawn', 0.2))).toBe(false);
    expect(on.grass.softOnLow(painted('ground.meadow', 0.05))).toBe(false);
    expect(off.grass.softOnLow(painted('ground.lawn', 0.05))).toBe(false);
    expect(on.grass.softOnLow(null)).toBe(false);
  });

  it('every other ground is drawn number for number as without it', () => {
    const t = worn('ground.meadow');
    expect(plants(on, t)).toEqual(plants(off, t));
    const [a, b] = [drawn(off, t), drawn(on, t)];
    expect(b.meshes.map(numbers)).toEqual(a.meshes.map(numbers));
    expect(b.styler.mergeSources().every((s) => !s.shades)).toBe(true);
  });

  it('the same plants stand in the same places, the carpet shorter and narrower than the taller tufts', () => {
    const t = ground('ground.lawn');
    const [a, b] = [plants(off, t), plants(on, t)];
    expect(b.length).toBe(a.length);
    const share = { grass: [0, 0], tall: [0, 0] } as Record<string, number[]>;
    a.forEach((p, i) => {
      const q = b[i]!;
      expect([q.kind, q.model, q.at[12], q.at[13], q.at[14]]).toEqual([p.kind, p.model, p.at[12], p.at[13], p.at[14]]);
      const size = (m: number[]) => [Math.hypot(m[0]!, m[2]!), m[5]!];
      const s = size(q.at).map((v, k) => v / size(p.at)[k]!);
      if (share[p.kind]) share[p.kind] = s;
      else expect(q.at).toEqual(p.at);
    });
    expect(share.grass![0]).toBeLessThan(share.tall![0]!);
    expect(share.grass![1]).toBeLessThan(share.tall![1]!);
    expect(share.tall![1]).toBeLessThanOrEqual(1);
  });

  it("the lawn's colour stays near its own, is the plain one at the map's edge, and is one at a place", () => {
    const t = newTerrain(200, 2.5, [0, 0], 'ground.lawn');
    const sum = [0, 0, 0];
    let n = 0;
    for (let x = -80; x <= 80; x += 2.5) for (let z = -80; z <= 80; z += 2.5) {
      const c = [0, 0, 0];
      on.grass.lawnColour(t, x, z, c);
      c.forEach((v, i) => {
        expect(v).toBeGreaterThan(0.55);
        expect(v).toBeLessThan(1.6);
        sum[i]! += v;
      });
      n++;
    }
    for (const s of sum) expect(Math.abs(s / n - 1)).toBeLessThan(0.08);
    const edge = [0, 0, 0];
    on.grass.lawnColour(t, -100, 30, edge);
    expect(edge).toEqual([1, 1, 1]);
  });

  it('no more meshes, and no triangle out of its mesh; two paints still add up to one on their border', () => {
    const t = worn('ground.lawn');
    const [a, b] = [drawn(off, t), drawn(on, t)];
    expect(b.meshes.map((m) => m.name)).toEqual(a.meshes.map((m) => m.name));
    for (const m of b.meshes) {
      const p = m.getVerticesData('position')!;
      const idx = m.getIndices()!;
      expect(p.every(Number.isFinite)).toBe(true);
      expect(Math.max(...idx)).toBeLessThan(p.length / 3);
      // (Every corner is one some triangle uses.)
      expect(new Set(idx).size).toBeGreaterThan((p.length / 3) * 0.95);
    }
    const blends = b.meshes.filter((m) => m.name.includes('_terrainblend_'));
    expect(blends).toHaveLength(2);
    const [one, two] = blends.map((m) => {
      const [p, c] = [m.getVerticesData('position')!, m.getVerticesData('color')!];
      return new Map(Array.from({ length: p.length / 3 }, (_, i) => [`${p[i * 3]!.toFixed(2)}:${p[i * 3 + 2]!.toFixed(2)}`, c[i * 4 + 3]!]));
    });
    let met = 0;
    for (const [k, v] of one!) if (two!.has(k)) {
      expect(v + two!.get(k)!).toBeCloseTo(1, 3);
      met++;
    }
    expect(met).toBeGreaterThan(20);
  });

  it("the merged ground carries the lawn's colour, marked as such, and every other surface what it had", () => {
    const group = (m: Mod) => {
      const sources = drawn(m, worn('ground.lawn')).styler.mergeSources();
      const all = [...m.merge.mergeGeometry(m.merge.planLayers(sources).get(512)!, (x) => ({ positions: x.getVerticesData('position')!, normals: x.getVerticesData('normal')!, uvs: x.getVerticesData('uv')!, indices: x.getIndices()! })).values()];
      return { a: all.flatMap((c) => c.a), b: all.flatMap((c) => c.b), sources };
    };
    const [was, now] = [group(off), group(on)];
    expect(now.a.length).toBe(was.a.length);
    let lawns = 0;
    let varied = 0;
    for (let i = 0; i < now.a.length; i += 4) {
      if (now.b[i + 3] !== -1) {
        expect([...now.a.slice(i, i + 4), ...now.b.slice(i, i + 4)]).toEqual([...was.a.slice(i, i + 4), ...was.b.slice(i, i + 4)]);
        continue;
      }
      lawns++;
      if (Math.abs(now.a[i + 1]! - was.a[i + 1]!) > 0.03) varied++;
    }
    expect(lawns).toBeGreaterThan(500);
    expect(varied).toBeGreaterThan(lawns / 10);
    expect(lawns * 4).toBeLessThan(now.a.length);
  });

  it('a dirt trail is gone at its edge and whole in its middle, casts nothing, and lies under the marks', () => {
    const [m] = drawn(on, ground('ground.lawn')).paths;
    const [c, uv] = [m!.getVerticesData('color')!, m!.getVerticesData('uv')!];
    const wide = Math.max(...Array.from(uv).filter((_, i) => i % 2 === 0));
    let middle = 0;
    for (let i = 0; i < c.length / 4; i++) {
      const across = uv[i * 2]! / wide;
      if (across < 0.001 || across > 0.999) expect(c[i * 4 + 3]).toBe(0);
      if (Math.abs(across - 0.5) < 0.01) middle = Math.max(middle, c[i * 4 + 3]!);
    }
    expect(middle).toBe(1);
    expect(m!.metadata).toMatchObject({ castsNoShadow: true });
    expect(m!.alphaIndex).toBeLessThan(0);
  });

  it('trails merged into one mesh keep all that', () => {
    const scene = new Scene(new NullEngine());
    const styler = new on.meshes.MapStyler(scene);
    const t = ground('ground.lawn');
    const d = { ...doc(t), paths: [trail, { ...trail, id: 'u', points: [[-25, 0, 18], [25, 0, 20]] as [number, number, number][] }] };
    const merged = on.paths.mergePathMeshes(on.paths.buildPathMeshes(scene, d, t, styler, 'path'), 30_000);
    expect(merged).toHaveLength(1);
    expect(merged[0]!.metadata).toMatchObject({ castsNoShadow: true });
    expect(merged[0]!.hasVertexAlpha).toBe(true);
    expect(merged[0]!.alphaIndex).toBe(-1);
  });
});
