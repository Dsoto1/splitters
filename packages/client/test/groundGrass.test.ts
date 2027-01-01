// GROUND-GRASS: St. Jasper's lawns in a match (`?perfoff=groundgrass`: as before); nothing on any other map.
import { describe, expect, it, vi } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { groundIndex, layPathsIntoTerrain, loadMap, newMapDocument, newTerrain, type MapDocument, type TerrainData } from '@tiletrigger/shared';

import * as grass from '../src/groundGrass.ts';
import { FoliageVisuals, overEdge, place } from '../src/foliage.ts';
import { MapStyler } from '../src/mapMeshes.ts';
import { mergeGeometry, planLayers } from '../src/levelMerge.ts';
import { buildPathMeshes, mergePathMeshes } from '../src/pathMeshes.ts';

const ground = (theme: string): TerrainData => ({ ...newTerrain(60, 2.5, [0, 0], theme), foliage: [] });
/** Gravel painted in a strip and a patch of it. */
function worn(theme: string): TerrainData {
  const g = groundIndex(ground(theme), 'core.pbr_gravel')!;
  const w = g.terrain.cols - 1;
  return { ...g.terrain, materials: g.terrain.materials.map((m, i) => ((i % w > 8 && i % w < 11) || (i % w < 4 && i > 9 * w && i < 14 * w) ? g.value : m)) };
}
const trail = { id: 't', points: [[-25, 0, -8], [25, 0, 9]] as [number, number, number][], closed: false, uses: ['road' as const], width: 1.4, style: 'dirt' as const, lay: false };
const doc = (t: TerrainData, by = trail): MapDocument => ({ ...newMapDocument('Lawn'), terrain: t, paths: [by] });

const plants = (soft: boolean, t: TerrainData) => [...place(t, [], 'seed', [], undefined, undefined, [], soft && grass.TUFTS)].flatMap(([key, by]) => [...by].flatMap(([model, list]) => Array.from({ length: list.length / 16 }, (_, i) => ({ kind: key.split(':')[0]!, model, at: list.slice(i * 16, i * 16 + 16) }))));
const drawn = (soft: boolean, t: TerrainData, by = trail) => {
  const scene = new Scene(new NullEngine());
  const styler = new MapStyler(scene);
  styler.softLawn = soft;
  const d = doc(t, by);
  styler.buildTerrain(d, 'g');
  const paths = mergePathMeshes(buildPathMeshes(scene, d, t, styler, 'path', undefined, undefined, undefined, soft));
  return { styler, paths, meshes: scene.meshes as Mesh[], scene };
};
const numbers = (x: Mesh) => ({ name: x.name, p: x.getVerticesData('position'), n: x.getVerticesData('normal'), uv: x.getVerticesData('uv'), c: x.getVerticesData('color'), i: x.getIndices(), a: x.alphaIndex, m: x.metadata });

const MAPS = new URL('../../../maps/', import.meta.url);

describe("the campus's lawn", () => {
  it("is the campus's alone, built in or published, and a copy's of it; the switch takes it off", () => {
    const map = (id: string, parentId: string | null, theme = 'ground.lawn') => ({ metadata: { ...newMapDocument('x').metadata, id, parentId }, terrain: ground(theme) });
    expect(grass.groundGrassFor(map('st_johns', null))).toBe(true);
    expect(grass.groundGrassFor(map('map_abc', 'st_johns'))).toBe(true);
    expect(grass.groundGrassFor(map('map_def', 'map_abc'))).toBe(false);
    expect(grass.groundGrassFor(map('sandgate', null))).toBe(false);
    expect(grass.groundGrassFor(map('st_johns', null, 'ground.meadow'))).toBe(false);
    expect(grass.groundGrassFor({ ...map('st_johns', null), terrain: null })).toBe(false);
    expect(grass.groundGrassFor(map('st_johns', null), false)).toBe(false);
  });

  it('the shipped campus is it, and Low draws its few borders soft; no other shipped map is', () => {
    for (const f of readdirSync(MAPS).filter((n) => n.endsWith('.json'))) {
      const doc = JSON.parse(readFileSync(new URL(f, MAPS), 'utf8')) as MapDocument;
      expect(grass.groundGrassFor(doc), f).toBe(f === 'st_johns.json');
      if (f !== 'st_johns.json') continue;
      const r = loadMap(doc);
      if (!r.ok) throw new Error('the campus does not load');
      expect(grass.softOnLow(r.map.terrain!)).toBe(true);
    }
  });

  it('Low draws soft borders only where little is painted', () => {
    const t = newTerrain(100, 2.5, [0, 0], 'ground.lawn');
    const painted = (share: number): TerrainData => {
      const g = groundIndex(t, 'core.pbr_gravel')!;
      return { ...g.terrain, materials: g.terrain.materials.map((_, i, all) => (i < all.length * share ? g.value : 0)) };
    };
    expect(grass.softOnLow(painted(0.05))).toBe(true);
    expect(grass.softOnLow(painted(0.2))).toBe(false);
  });

  it('its tufts go on past the edge of the ground, thinning out evenly, and not one more', () => {
    const t = ground('ground.lawn');
    const grown = place(t, [], 'seed', [], undefined, undefined, [], grass.TUFTS);
    const list = (m: ReadonlyMap<string, ReadonlyMap<string, readonly number[]>>) => [...m].flatMap(([key, by]) => [...by].flatMap(([model, l]) => Array.from({ length: l.length / 16 }, (_, i) => ({ key, model, x: l[i * 16 + 12]!, y: l[i * 16 + 13]!, z: l[i * 16 + 14]! }))));
    const [x0, x1] = [t.origin[0], t.origin[0] + (t.cols - 1) * t.spacing];
    const [z0, z1] = [t.origin[1], t.origin[1] + (t.rows - 1) * t.spacing];
    const out = (p: { x: number; z: number }) => Math.max(x0 - p.x, p.x - x1, z0 - p.z, p.z - z1);
    const before = list(grown);
    const after = list(overEdge(grown, t, () => 2));
    expect(after.length).toBe(before.length);
    const past = after.filter((p) => out(p) > 0);
    expect(past.length).toBeGreaterThan(50);
    expect(Math.max(...past.map(out))).toBeLessThanOrEqual(12);
    for (const p of past) expect(p.y).toBeCloseTo(1.97, 5);
    // Each stands in the 32 m square it is drawn with.
    for (const p of after) expect(p.key.split(':').slice(1).map(Number)).toEqual([Math.floor(p.x / 32), Math.floor(p.z / 32)]);
    // The lawn is as full up to its edge as anywhere: what stands outside was taken evenly from the whole of it.
    const band = (l: typeof after, a: number, b: number) => l.filter((p) => out(p) >= a && out(p) < b).length;
    const kept = (after.length - past.length) / before.length;
    for (const [a, b] of [[-3, 0], [-6, -3], [-12, -6], [-200, -12]] as const) expect(Math.abs(band(after, a, b) / band(before, a, b) / kept - 1)).toBeLessThan(0.1);
    // It goes on as dense just past it; fewer and fewer outwards.
    expect(band(after, 0, 1) / band(after, -1, 0)).toBeGreaterThan(0.6);
    expect(band(after, 0, 1) / band(after, -1, 0)).toBeLessThan(1.3);
    expect(band(after, 0, 3)).toBeGreaterThan(band(after, 3, 6));
    expect(band(after, 3, 6)).toBeGreaterThan(band(after, 6, 12) / 2);
    expect(band(after, 9, 12)).toBeLessThan(band(after, 0, 3) / 4);
    // The same plants every time, and as many of each model.
    expect([...overEdge(grown, t, () => 2)]).toEqual([...overEdge(grown, t, () => 2)]);
    const models = (l: typeof after) => [...l.reduce((m, p) => m.set(p.model, (m.get(p.model) ?? 0) + 1), new Map<string, number>())].sort();
    expect(models(after)).toEqual(models(before));
  });

  it('none stands where there is no land past the edge, or a steep one', () => {
    const t = ground('ground.lawn');
    const grown = place(t, [], 'seed', [], undefined, undefined, [], grass.TUFTS);
    for (const land of [() => null, (x: number) => x * 2]) expect([...overEdge(grown, t, land)]).toEqual([...grown]);
  });

  it('the same plants stand in the same places, the carpet shorter and narrower than the taller tufts', () => {
    const t = ground('ground.lawn');
    const [a, b] = [plants(false, t), plants(true, t)];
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
      grass.lawnColour(t, x, z, c);
      c.forEach((v, i) => {
        expect(v).toBeGreaterThan(0.55);
        expect(v).toBeLessThan(1.6);
        sum[i]! += v;
      });
      n++;
    }
    for (const s of sum) expect(Math.abs(s / n - 1)).toBeLessThan(0.08);
    const edge = [0, 0, 0];
    grass.lawnColour(t, -100, 30, edge);
    expect(edge).toEqual([1, 1, 1]);
  });

  it('no more meshes, and no triangle out of its mesh; two paints still add up to one on their border', () => {
    const t = worn('ground.lawn');
    const [a, b] = [drawn(false, t), drawn(true, t)];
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
    const group = (soft: boolean) => {
      const sources = drawn(soft, worn('ground.lawn')).styler.mergeSources();
      const all = [...mergeGeometry(planLayers(sources).get(512)!, (x) => ({ positions: x.getVerticesData('position')!, normals: x.getVerticesData('normal')!, uvs: x.getVerticesData('uv')!, indices: x.getIndices()! })).values()];
      return { a: all.flatMap((c) => c.a), b: all.flatMap((c) => c.b), sources };
    };
    const [was, now] = [group(false), group(true)];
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
    const [m] = drawn(true, ground('ground.lawn')).paths;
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

  // 1 January 2027: where a whole square of ground lies under a trail the match paints it with the trail's own ground, and the
  // soft borders of those squares were drawn after the trail, over it: green squares in the dirt (55 on the campus).
  it('the soft borders of the ground under a trail are drawn before it, and before the marks on the ground', () => {
    const wide = { ...trail, width: 5, lay: true };
    const { meshes, paths } = drawn(true, layPathsIntoTerrain(ground('core.mown_lawn'), [wide]), wide);
    const borders = meshes.filter((m) => m.name.includes('_terrainblend_'));
    expect(borders.length).toBeGreaterThanOrEqual(2);
    for (const b of borders) for (const p of paths) expect(b.alphaIndex, b.name).toBeLessThan(p.alphaIndex);
    // (Blood, scorch and the like lie at 0 and 1, splatDecals.ts: over the trail, and over every border.)
    for (const p of paths) expect(p.alphaIndex).toBeLessThan(0);
  });

  it('trails merged into one mesh keep all that', () => {
    const scene = new Scene(new NullEngine());
    const styler = new MapStyler(scene);
    const t = ground('ground.lawn');
    const d = { ...doc(t), paths: [trail, { ...trail, id: 'u', points: [[-25, 0, 18], [25, 0, 20]] as [number, number, number][] }] };
    const merged = mergePathMeshes(buildPathMeshes(scene, d, t, styler, 'path', undefined, undefined, undefined, true), 30_000);
    expect(merged).toHaveLength(1);
    expect(merged[0]!.metadata).toMatchObject({ castsNoShadow: true });
    expect(merged[0]!.hasVertexAlpha).toBe(true);
    expect(merged[0]!.alphaIndex).toBe(-1);
  });

  it('has the same plants a little finer, not so small that the lawn looks bare', () => {
    const t = ground('core.mown_lawn');
    const [own, soft] = [plants(false, t), plants(true, t)];
    expect(soft.length).toBe(own.length);
    // What a plant covers from the side: its width times its height.
    const face = (p: { at: readonly number[] }) => Math.hypot(p.at[0]!, p.at[1]!, p.at[2]!) * Math.hypot(p.at[4]!, p.at[5]!, p.at[6]!);
    const share = (kind: string) => { const sum = (l: typeof own) => l.filter((p) => p.kind === kind).reduce((a, p) => a + face(p), 0); return sum(soft) / sum(own); };
    for (const kind of ['grass', 'tall']) {
      expect(share(kind)).toBeGreaterThan(0.75);
      expect(share(kind)).toBeLessThan(0.97);
    }
  });

  it('Low keeps its smaller tufts and its edge, by the preset the match started with', async () => {
    const t = ground('core.mown_lawn');
    const stored: Record<string, string> = { 'tiletrigger.graphics': 'low' };
    vi.stubGlobal('localStorage', { getItem: (k: string) => stored[k] ?? null, setItem: (k: string, v: string) => void (stored[k] = v), removeItem: (k: string) => void delete stored[k] });
    const engine = new NullEngine();
    try {
      const shown = (f: FoliageVisuals) => [...(f as unknown as { chunkByKey: Map<string, { src: ReadonlyMap<string, number[]> }> }).chunkByKey].map(([key, c]) => [key, [...c.src]]);
      const grow = async (f: FoliageVisuals) => { f.softLawn = true; f.land = () => 0; await f.grow(t, [], 'seed'); return shown(f); };
      const make = () => new FoliageVisuals(new Scene(engine), {} as never);
      const plain = (sizes: grass.TuftSizes) => [...place(t, [], 'seed', [], undefined, undefined, [], sizes)];
      const low = make();
      const first = await grow(low);
      expect(first).toEqual(plain(grass.TUFTS_LOW).map(([key, by]) => [key, [...by]]));
      // Changed in the middle of a match: this one goes on as it began, the next one takes it, and back again.
      stored['tiletrigger.graphics'] = 'medium';
      expect(await grow(low)).toEqual(first);
      const medium = make();
      const second = await grow(medium);
      expect(second).toEqual([...overEdge(new Map(plain(grass.TUFTS)), t, () => 0)].map(([key, by]) => [key, [...by]]));
      stored['tiletrigger.graphics'] = 'low';
      expect(await grow(medium)).toEqual(second);
      expect(await grow(make())).toEqual(first);
    } finally {
      vi.unstubAllGlobals();
      engine.dispose();
    }
  });
});
