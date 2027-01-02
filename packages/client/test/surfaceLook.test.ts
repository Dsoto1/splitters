// STJ-LOOKS, materials (surfaceLook.ts, looks.ts).
import { Mesh, NullEngine, Scene, StandardMaterial, type BaseTexture } from '@babylonjs/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { coreMaterials } from '@tiletrigger/shared';
import { HOLLOW_TOP, SURFACE_LOOKS, hollowLayer } from '../src/surfaceLook.ts';
import { campusLooks, lookAsked } from '../src/looks.ts';

/** Every picture read, in order. */
const reads = vi.hoisted(() => ({ urls: [] as string[] }));
vi.mock('../src/levelMerge.ts', async (load) => ({
  ...(await load<typeof import('../src/levelMerge.ts')>()),
  jpegPixels: async (url: string) => {
    reads.urls.push(url);
    return new Uint8Array(512 * 512 * 4).fill(128);
  },
}));
const { MapStyler } = await import('../src/mapMeshes.ts');
const { LevelArrayPlugin, planLayers } = await import('../src/levelMerge.ts');


const N = 64;
/** A picture N texels square: `f` gives its light, 0 to 1. */
const picture = (f: (x: number, y: number) => number): Uint8Array => {
  const p = new Uint8Array(N * N * 4).fill(255);
  for (let i = 0; i < N * N; i++) p.fill(Math.round(f(i % N, Math.floor(i / N)) * 255), i * 4, i * 4 + 3);
  return p;
};
/** A normal map leaning by `f` (0 to 1) to the right. */
const leaning = (f: (x: number) => number): Uint8Array =>
  Uint8Array.from({ length: N * N * 4 }, (_, i) => {
    const r = f((i >> 2) % N);
    return [127.5 + r * 127.5, 127.5, 127.5 + Math.sqrt(1 - r * r) * 127.5, 255][i % 4]!;
  });
/** How bright the layer makes each texel of its first row. */
const row = (layer: Uint8Array) => Array.from({ length: N }, (_, x) => (layer[x * 4 + 2]! / 255) * HOLLOW_TOP);
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;

describe("St. Jasper's looks in a match", () => {
  const at = (id: string, quality: 'low' | 'medium' | 'high', on?: boolean, shade?: boolean, parentId?: string) => campusLooks({ metadata: { id, parentId } as never }, quality, on, shade);
  it('have the joints on Medium and High by themselves, Low as it was', () => {
    expect(at('st_johns', 'high').joints).toBe(true);
    expect(at('st_johns', 'medium').joints).toBe(true);
    expect(at('a_copy', 'medium', true, false, 'st_johns').joints).toBe(true);
    expect(at('st_johns', 'low')).toEqual({ joints: false, shade: 0 });
  });
  it('have the baked shade only where it is asked for, and then on Medium alone', () => {
    expect(at('st_johns', 'medium').shade).toBe(0);
    expect(at('st_johns', 'medium', true, true)).toEqual({ joints: true, shade: 0.6 });
    for (const q of ['low', 'high'] as const) expect(at('st_johns', q, true, true).shade).toBe(0);
    expect([lookAsked('shade', '?looks=shade'), lookAsked('shade', '?a=1&looks=sky,shade'), lookAsked('shade', ''), lookAsked('shade', '?looks=materials')]).toEqual([true, true, false, false]);
  });
  it('leave every other map alone, and one switch takes all of it off', () => {
    for (const q of ['low', 'medium', 'high'] as const) {
      expect(at('backwoods', q, true, true)).toEqual({ joints: false, shade: 0 });
      expect(at('st_johns', q, false, true)).toEqual({ joints: false, shade: 0 });
    }
  });
});

describe('the joints', () => {
  it('name materials there are, and a drawn pattern has a way to its seams', () => {
    for (const [id, l] of Object.entries(SURFACE_LOOKS)) {
      expect(coreMaterials.get(id), id).toBeTruthy();
      expect(!!coreMaterials.get(id)!.texture, id).toBe(!l.carve);
    }
  });
  it('darken a joint softly, leave the surface as bright on the whole, and its relief as it is', () => {
    const normal = leaning((x) => (x > 28 && x < 34 ? 0.8 : 0));
    const layer = hollowLayer({ hollow: 0.5 }, N, null, normal);
    const r = row(layer);
    expect(Math.min(...r)).toBe(r.slice(26, 36).sort()[0]);
    expect(Math.min(...r)).toBeLessThan(0.7);
    expect(r[5]!).toBeGreaterThan(1);
    expect(mean(r)).toBeCloseTo(1, 1);
    // No hard edge: no two neighbours further apart than half the depth.
    expect(Math.max(...r.map((v, x) => Math.abs(v - r[(x + 1) % N]!)))).toBeLessThan((Math.max(...r) - Math.min(...r)) * 0.6);
    for (let i = 0; i < normal.length; i++) if (i % 4 < 2) expect(layer[i]).toBe(normal[i]);
  });
  it('are wider and no sharper on the two stones, which fill a view', () => {
    const normal = leaning((x) => (x > 28 && x < 34 ? 0.8 : 0));
    const of = (wide: boolean) => row(hollowLayer({ hollow: 0.5, wide }, N, null, normal));
    const dark = (r: number[]) => r.filter((v) => v < 0.97).length;
    const step = (r: number[]) => Math.max(...r.map((v, x) => Math.abs(v - r[(x + 1) % N]!)));
    expect(dark(of(true))).toBeGreaterThan(dark(of(false)));
    expect(step(of(true))).toBeLessThan(step(of(false)) * 0.7);
    expect(Object.entries(SURFACE_LOOKS).filter(([, l]) => l.wide).map(([id]) => id).sort()).toEqual(['core.pbr_collegiate_rubble', 'core.pbr_limestone', 'core.pbr_limestone_buff']);
  });
  it('find the joints of a nearly flat map, and carry one over the edge of the picture', () => {
    const faint = leaning((x) => (x < 3 ? 0.05 : 0));
    const depth = (l: Uint8Array) => Math.max(...row(l)) - Math.min(...row(l));
    expect(depth(hollowLayer({ hollow: 0.5, steep: 8 }, N, null, faint))).toBeGreaterThan(3 * depth(hollowLayer({ hollow: 0.5 }, N, null, faint)));
    const r = row(hollowLayer({ hollow: 0.5, steep: 8 }, N, null, faint));
    expect(r[N - 1]!).toBeLessThan(r[N / 2]!);
  });
  it('find the seams of a drawn pattern and leave it flat', () => {
    const layer = hollowLayer({ hollow: 0.5, carve: 4 }, N, picture((x) => (x > 30 && x < 33 ? 0 : 1)), null);
    const r = row(layer);
    expect(r[31]!).toBeLessThan(0.9);
    expect(r[5]!).toBeGreaterThan(1);
    expect([layer[0], layer[1]]).toEqual([128, 128]);
  });
  it('leave a surface without a look as it is', () => {
    const normal = leaning((x) => (x % 7) / 10);
    for (const v of row(hollowLayer(null, N, null, normal))) expect(v).toBeCloseTo(1, 2);
  });
});

describe('the materials on trial, as the level is merged', () => {
  const scene = new Scene(new NullEngine());
  /** What a level of one mesh of each material hands over, in this order. */
  const sources = (ids: string[], rich = true) => {
    const styler = new MapStyler(scene);
    styler.richSurfaces = rich;
    const inside = styler as unknown as { meshes: Mesh[]; styleOf: { set(m: Mesh, s: unknown): void } };
    for (const id of ids) {
      const mesh = new Mesh(id, scene);
      inside.meshes.push(mesh);
      inside.styleOf.set(mesh, { material: coreMaterials.get(id)! });
    }
    return styler.mergeSources();
  };
  beforeEach(() => (reads.urls = []));

  it('give finishes with one picture their own relief, whichever comes first, and one colour layer', () => {
    const pair = ['core.pbr_collegiate_rubble', 'core.pbr_opus_incertum'];
    for (const ids of [pair, [...pair].reverse()]) {
      const made = sources(ids);
      const group = planLayers(made).get(512)!;
      expect(group.colorLayer.size).toBe(1);
      expect(group.normalLayer.size).toBe(2);
      const of = (id: string) => made.find((m) => m.mesh.name === id)!.normalKey!;
      expect(of(pair[0]!)).toContain(pair[0]);
      expect(of(pair[1]!)).toContain('plain');
    }
    // One look between two finishes is one layer.
    expect(planLayers(sources(['core.pbr_limestone', 'core.pbr_limestone_buff'])).get(512)!.normalLayer.size).toBe(1);
  });
  it('read no picture a second time for its joints', async () => {
    const made = sources(['core.pbr_collegiate_rubble', 'core.pbr_walnut', 'core.oak_planks']);
    await Promise.all(made.flatMap((m) => [m.color(), m.normal!()]));
    expect(reads.urls).toHaveLength(4);
    expect(new Set(reads.urls).size).toBe(4);
  });
  it('change nothing with the trial off', () => {
    for (const m of sources(['core.pbr_limestone', 'core.oak_planks'], false)) expect([m.normalKey, m.hollow]).toEqual([undefined, undefined]);
  });
  it('name the same shader lines on or off: Babylon asks before the plugin knows', () => {
    const lines = (hollow: boolean) => new LevelArrayPlugin(new StandardMaterial('m', scene), {} as BaseTexture, {} as BaseTexture, 0, false, hollow).getCustomCode('fragment')!;
    expect(Object.keys(lines(true))).toEqual(Object.keys(lines(false)));
    expect(lines(false)['!finalDiffuse\\*baseAmbientColor']).toBe('finalDiffuse*baseAmbientColor');
  });
});
