// STJ-LOOKS, materials (surfaceLook.ts, looks.ts).
import { Mesh, NullEngine, Scene } from '@babylonjs/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { coreMaterials } from '@tiletrigger/shared';
import { GLOSS_TOP, HOLLOW_TOP, PLAIN_LOOK, SURFACE_LOOKS, carved, lookLayer } from '../src/surfaceLook.ts';
import { lookOn } from '../src/looks.ts';

/** Every picture read, in order; `fail` makes the next one fail. */
const reads = vi.hoisted(() => ({ urls: [] as string[], fail: false }));
vi.mock('../src/levelMerge.ts', async (load) => ({
  ...(await load<typeof import('../src/levelMerge.ts')>()),
  jpegPixels: async (url: string) => {
    reads.urls.push(url);
    if (reads.fail) throw new Error('no picture');
    return new Uint8Array(512 * 512 * 4).fill(128);
  },
}));
const { MapStyler } = await import('../src/mapMeshes.ts');
const { planLayers } = await import('../src/levelMerge.ts');


const N = 8;
/** A picture N texels square: `f` gives its light, 0 to 1. */
const picture = (f: (x: number, y: number) => number): Uint8Array => {
  const p = new Uint8Array(N * N * 4).fill(255);
  for (let i = 0; i < N * N; i++) p.fill(Math.round(f(i % N, Math.floor(i / N)) * 255), i * 4, i * 4 + 3);
  return p;
};
const flat = (): Uint8Array => Uint8Array.from({ length: N * N * 4 }, (_, i) => [128, 128, 255, 255][i % 4]!);

describe('the materials on trial', () => {
  it('are on only where the page asks and only on the campus', () => {
    const on = (id: string, search: string) => lookOn('materials', { metadata: { id } as never }, search);
    expect(on('st_johns', '?looks=materials')).toBe(true);
    expect(on('st_johns', '')).toBe(false);
    expect(on('st_johns', '?looks=shade')).toBe(false);
    expect(on('backwoods', '?looks=materials')).toBe(false);
  });
  it('name materials there are, with gloss that fits, and a drawn pattern has a way to its relief', () => {
    for (const [id, l] of Object.entries(SURFACE_LOOKS)) {
      const def = coreMaterials.get(id);
      expect(def, id).toBeTruthy();
      for (const g of l.gloss) expect(g).toBeLessThanOrEqual(GLOSS_TOP);
      expect(!!def!.texture, id).toBe(!l.carve);
    }
  });
  it('carve a seam in: its sides face each other, and a plain picture stays flat', () => {
    const c = carved(picture((x) => (x === 4 ? 0 : 1)), N, 2);
    const red = (x: number) => c[(3 * N + x) * 4]!;
    // Light lies over dark, so the ground falls to the right before the seam (it leans right: red over the middle) and rises after it.
    expect(red(3)).toBeGreaterThan(135);
    expect(red(5)).toBeLessThan(120);
    expect(red(1)).toBe(128);
    // The picture repeats: a seam at its edge has its other side at the far edge.
    const e = carved(picture((x) => (x === 0 ? 0 : 1)), N, 2);
    expect(e[(N - 1) * 4]!).toBeGreaterThan(135);
    // Up the picture the same, in green.
    const up = carved(picture((_, y) => (y === 4 ? 0 : 1)), N, 2);
    expect(up[(3 * N + 2) * 4 + 1]!).toBeGreaterThan(135);
  });
  it('leave a surface without a look its relief and its gloss', () => {
    const n = carved(picture((x, y) => ((x + y) % 3) / 2), N, 1);
    const out = lookLayer(PLAIN_LOOK, flat(), n);
    for (let i = 0; i < n.length; i++) if (i % 4 === 3) expect((out[i]! / 255) * GLOSS_TOP).toBeCloseTo(1, 1);
      else if (i % 4 === 2) expect((out[i]! / 255) * HOLLOW_TOP).toBeCloseTo(1, 1);
      else expect(Math.abs(out[i]! - n[i]!)).toBeLessThanOrEqual(1);
  });
  it('give light parts and dark parts their gloss, less on a slope, and steepen the relief', () => {
    const color = picture((x) => (x < 4 ? 0.2 : 0.8));
    const g = lookLayer({ gloss: [0.5, 2], dull: 0 }, color, flat());
    expect((g[3]! / 255) * GLOSS_TOP).toBeCloseTo(0.5, 1);
    expect((g[7 * 4 + 3]! / 255) * GLOSS_TOP).toBeCloseTo(2, 1);
    const lean = Uint8Array.from(flat(), (v, i) => (i % 4 === 0 ? 150 : v));
    const s = lookLayer({ gloss: [1, 1], dull: 1, relief: 3 }, color, lean);
    expect(s[0]!).toBeGreaterThan(180);
    expect((s[3]! / 255) * GLOSS_TOP).toBeLessThan(0.7);
  });
  it('darken a hollow and leave the surface as bright on the whole', () => {
    const lean = Uint8Array.from(flat(), (v, i) => (i % 4 === 0 && (i / 4) % N === 2 ? 210 : v));
    const h = lookLayer({ gloss: [1, 1], dull: 0, hollow: 0.5 }, picture(() => 0.5), lean);
    const at = (x: number) => (h[x * 4 + 2]! / 255) * HOLLOW_TOP;
    expect(at(2)).toBeLessThan(0.7);
    expect(at(5)).toBeGreaterThan(1);
    let sum = 0;
    for (let x = 0; x < N; x++) sum += at(x) / N;
    expect(sum).toBeCloseTo(1, 1);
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
  beforeEach(() => Object.assign(reads, { urls: [], fail: false }));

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
  it('read each picture once for a merge, and again after one that failed', async () => {
    const made = sources(['core.pbr_collegiate_rubble', 'core.pbr_opus_incertum', 'core.oak_planks']);
    await Promise.all(made.flatMap((m) => [m.color(), m.normal!()]));
    expect(reads.urls).toHaveLength(2);
    expect(await made[2]!.color()).toBe(await made[2]!.color());
    const again = sources(['core.pbr_limestone']);
    reads.fail = true;
    await expect(again[0]!.normal!()).rejects.toThrow('no picture');
    reads.fail = false;
    await expect(again[0]!.normal!()).resolves.toHaveLength(512 * 512 * 4);
  });
  it('change nothing with the trial off', () => {
    for (const m of sources(['core.pbr_limestone', 'core.oak_planks'], false)) expect([m.normalKey, m.gloss]).toEqual([undefined, undefined]);
  });
});
