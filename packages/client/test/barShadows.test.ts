/**
 * Windows' sash bars in the sun's shadow maps (glassVisuals.ts `barShade`): one thin-instanced mesh for the map was drawn into all
 * three of High's maps in every picture (St. Jasper's: 2,726 bars, 92k triangles a view). By squares, and saying when they
 * change, the shadow cache keeps them (stillCasters.ts), and a window that breaks touches only the maps its own square is in.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { windowPanes, type MapDocument } from '@tiletrigger/shared';
import { GlassVisuals } from '../src/game/glassVisuals.ts';
import { stillable } from '../src/game/shadowCache.ts';
import { STILL_FRAMES, StillCasters } from '../src/game/stillCasters.ts';
import { makeMap } from '../../shared/test/helpers.ts';

const off = new Set<string>();
vi.mock('../src/game/perfSwitches.ts', async (orig) => ({ ...(await orig<object>()), perfOn: (n: string) => !off.has(n) }));

const engines: NullEngine[] = [];
afterEach(() => {
  off.clear();
  for (const e of engines.splice(0)) e.dispose();
});

/** Two rooms with a sash window each in one square, and a third far off in another. */
const map = (): MapDocument =>
  makeMap([0, 1, 20].map((x) => ({ id: `r${x}`, tile: 'core.room', x, y: 0, z: 0, rotation: 0 as const, edges: { '0,0,0:N': 'window_sash' }, glass: { '0,0,0:N': 'breakable' } })) as Parameters<typeof makeMap>[0]);

function built() {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  const glass = new GlassVisuals(scene);
  const doc = map();
  glass.build(doc);
  const first = doc.entities.length;
  const named = (r: RegExp) => scene.meshes.filter((m) => r.test(m.name)) as Mesh[];
  const casts = (m: Mesh) => !(m.metadata as { castsNoShadow?: boolean } | null)?.castsNoShadow;
  /** The bars standing in a mesh: how many, and where (x, to the metre). */
  const bars = (m: Mesh) => {
    const d = (m as unknown as { _thinInstanceDataStorage: { matrixData: Float32Array } })._thinInstanceDataStorage.matrixData;
    return Array.from({ length: m.thinInstanceCount }, (_, i) => d.subarray(i * 16, i * 16 + 16)).filter((w) => Math.hypot(w[0]!, w[1]!, w[2]!) > 0);
  };
  return { scene, glass, doc, first, casts, bars, drawn: () => named(/^glass_bars_\d/), shade: () => named(/^glass_bars_shadow_/) };
}

describe('sash bars’ shadows', () => {
  it('cast by squares, every bar once, through meshes no camera draws; the drawn ones don’t', () => {
    const { doc, casts, bars, drawn, shade } = built();
    const all = windowPanes(doc).reduce((n, p) => n + (p.bars?.length ?? 0), 0);
    expect(all).toBe(21);
    expect(drawn().map((m) => [casts(m), bars(m).length])).toEqual([[false, all]]);
    expect(shade().map((m) => [casts(m), m.layerMask, bars(m).length])).toEqual([[true, 0, 14], [true, 0, 7]]);
    // The same places as the drawn ones.
    const key = (w: Float32Array) => [...w].map((v) => v.toFixed(4)).join();
    expect(shade().flatMap(bars).map(key).sort()).toEqual(drawn().flatMap(bars).map(key).sort());
    for (const m of shade()) expect(stillable(m)).toBe(true);
  });

  it('are kept while no window breaks; one that breaks has only the maps of its own square drawn again', () => {
    const { glass, first, bars, shade } = built();
    const [here, far] = shade() as [Mesh, Mesh];
    // Two shadow maps: a near one round the first square, a far one round both.
    const reach = [40, 400];
    const still = new StillCasters(2, (layer, b) => Math.hypot(b.x - 4, b.z) - b.r < reach[layer]!);
    for (const m of [here, far]) still.add(m);
    const rest = () => {
      for (let i = 0; i <= STILL_FRAMES; i++) still.watch();
      for (const layer of [0, 1]) if (still.coming[layer]) still.take(layer);
      still.watch();
    };
    rest();
    expect([still.kept(here), still.kept(far)]).toEqual([true, true]);
    glass.apply(new Map());
    still.watch();
    expect(still.leaving).toEqual([0, 0]);
    // The far window goes, its bars and their shadow with it: only the map that reaches it has to be drawn again.
    glass.apply(new Map([[first + 2, [0, 1]]]));
    expect([bars(here).length, bars(far).length]).toEqual([14, 0]);
    still.watch();
    expect(still.leaving.map((f) => f > 0)).toEqual([false, true]);
    expect([still.kept(here), still.kept(far, 0), still.kept(far, 1)]).toEqual([true, true, false]);
    still.take(1);
    rest();
    // Back again (a new round): in the shadow too.
    glass.apply(new Map([[first + 2, [100, 1]]]));
    expect(bars(far).length).toBe(7);
    still.watch();
    expect([still.kept(here), still.kept(far, 1)]).toEqual([true, false]);
  });

  it('go with the glass, and are as before with the switch off', () => {
    const { scene, glass } = built();
    glass.dispose();
    expect(scene.meshes).toHaveLength(0);
    off.add('barshadows');
    const { casts, drawn, shade } = built();
    expect(shade()).toHaveLength(0);
    expect(drawn().map(casts)).toEqual([true]);
  });
});
