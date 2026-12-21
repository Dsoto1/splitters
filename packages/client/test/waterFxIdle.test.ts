import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { WaterFx } from '../src/game/waterVisuals.ts';

/**
 * WM01 (GPT audit WATER-MARKER.md): with no splash alive, the splash batches drew their base disc and cube at world
 * zero (Babylon draws a thin-instanced mesh's own geometry when its count is 0). Each batch submits nothing while it
 * has nothing to draw, draws its live copies where they are, and the loading gate's warm-up keeps its one parked copy.
 */
describe('water splashes draw nothing while idle (WM01)', () => {
  let engine: NullEngine;
  let scene: Scene;
  let fx: WaterFx;
  let now = 0;
  const pool = { min: { x: 5, y: -2, z: 5 }, max: { x: 15, y: 0, z: 15 }, liquid: 'water' as const };

  beforeEach(() => {
    now = 10_000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    engine = new NullEngine();
    scene = new Scene(engine);
    new FreeCamera('cam', new Vector3(2, 1.6, -1.7), scene).setTarget(Vector3.Zero());
    fx = new WaterFx(scene);
  });
  afterEach(() => {
    fx.dispose();
    scene.dispose();
    engine.dispose();
    vi.restoreAllMocks();
  });

  const mesh = (name: 'waterfx_rings' | 'waterfx_drops') => scene.getMeshByName(name) as Mesh | null;
  /** What a batch hands the GPU this frame: null for nothing, else where each copy is (its base geometry alone counts as one at its own place). */
  const drawn = (name: 'waterfx_rings' | 'waterfx_drops'): Vector3[] | null => {
    const m = mesh(name);
    if (!m || !m.isEnabled() || !m.isVisible || !scene.getActiveMeshes().data.includes(m)) return null;
    if (m.thinInstanceCount === 0) return [m.getAbsolutePosition().clone()];
    return m.thinInstanceGetWorldMatrices().slice(0, m.thinInstanceCount).map((w) => w.getTranslation());
  };
  const frame = (ms: number) => {
    now += ms;
    scene.render();
  };

  it('after the warm-up, neither batch draws (no base disc or cube at the origin); during it, one parked copy each', () => {
    fx.liquids = [pool];
    fx.warm(1000);
    frame(16);
    for (const name of ['waterfx_rings', 'waterfx_drops'] as const) {
      const d = drawn(name);
      expect(d, name).toHaveLength(1);
      expect(d![0]!.y, name).toBeLessThan(-1000);
    }
    frame(1200);
    frame(16);
    expect(drawn('waterfx_rings')).toBeNull();
    expect(drawn('waterfx_drops')).toBeNull();
  });

  it('a splash partly over (its ring gone, drops still falling): the ring batch draws nothing, the drops where they are', () => {
    fx.liquids = [pool];
    fx.splash({ x: 9.5, y: 0.02, z: 9.5 }, 0.1);
    frame(16);
    expect(drawn('waterfx_rings')).toHaveLength(1);
    // Rings live 900 + 500 × strength ms; drops 900 ms unless they fall through the surface first: hold them up.
    frame(960);
    const drops = drawn('waterfx_drops');
    expect(drawn('waterfx_rings')).toBeNull();
    if (drops) for (const p of drops) expect(Math.hypot(p.x - 9.5, p.z - 9.5)).toBeLessThan(5);
    frame(1000);
    expect(drawn('waterfx_drops')).toBeNull();
  });

  it('the ring alone (a ripple), then the drops alone: each batch on its own', () => {
    fx.liquids = [pool];
    fx.ripple({ x: 7, y: 0.02, z: 8 });
    frame(16);
    expect(drawn('waterfx_rings')).toHaveLength(1);
    expect(drawn('waterfx_drops')).toBeNull();
  });

  it('a fresh splash after a long idle draws at its own place, nothing at the origin', () => {
    fx.liquids = [pool];
    fx.warm(500);
    frame(16);
    frame(5000);
    expect(drawn('waterfx_rings')).toBeNull();
    fx.splash({ x: 12, y: 0.02, z: 6 }, 0.8);
    frame(16);
    const rings = drawn('waterfx_rings')!;
    const drops = drawn('waterfx_drops')!;
    expect(rings.length).toBeGreaterThanOrEqual(1);
    expect(drops.length).toBeGreaterThan(3);
    for (const p of [...rings, ...drops]) expect(Math.hypot(p.x - 12, p.z - 6)).toBeLessThan(2);
    frame(3000);
    expect(drawn('waterfx_rings')).toBeNull();
    expect(drawn('waterfx_drops')).toBeNull();
  });

  it('a dry map makes nothing: no warm-up, no meshes', () => {
    fx.warm(1000);
    fx.track([{ slot: 1, x: 0, y: 0, z: 0 }], new Map());
    frame(16);
    expect(mesh('waterfx_rings')).toBeNull();
    expect(mesh('waterfx_drops')).toBeNull();
  });
});
