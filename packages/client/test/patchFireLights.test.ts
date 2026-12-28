import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { Material } from '@babylonjs/core/Materials/material';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { ClusteredLightContainer } from '@babylonjs/core/Lights/Clustered/clusteredLightContainer';
import type { Light } from '@babylonjs/core/Lights/light';
import { FIRE, PatchFires } from '../src/game/patchFire.ts';
import type { Splats } from '../src/game/splatDecals.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  vi.restoreAllMocks();
  for (const e of engines.splice(0)) e.dispose();
});

/**
 * A light made has every surface asked again. The burning patches' lights were made at a match's first fire: 18 to 33 ms of
 * one picture in software (docs/perf/2026-12-28-stj-fight).
 */
describe("the fires' lights", () => {
  function world() {
    vi.spyOn(ClusteredLightContainer, 'IsLightSupported').mockReturnValue(true);
    const engine = new NullEngine();
    engines.push(engine);
    const scene = new Scene(engine);
    for (let i = 0; i < 5; i++) CreateBox(`b${i}`, {}, scene).material = new StandardMaterial(`m${i}`, scene);
    // (A container on a real engine takes the light off the scene's own list and draws it itself.)
    const host = () => {
      const h = { held: [] as Light[], gone: false, isDisposed: () => h.gone, addLight: (l: Light) => void (scene.removeLight(l), h.held.push(l)) };
      return h;
    };
    const fires = new PatchFires(scene, { burn: () => {} } as unknown as Splats);
    fires.quality = 'high';
    return { scene, fires, host };
  }
  const EYE = { x: 0, y: 1.7, z: 0 };

  it('are there, dark, before any fire: the first one makes none', () => {
    const { scene, fires, host } = world();
    const h = host();
    fires.update(EYE);
    expect(h.held).toHaveLength(0);
    fires.lightHost = () => h as unknown as ClusteredLightContainer;
    fires.update(EYE);
    expect(h.held).toHaveLength(FIRE.light.pool.high);
    expect(h.held.every((l) => l.intensity === 0)).toBe(true);
    const asked = vi.spyOn(Material.prototype, 'markAsDirty');
    const made = vi.spyOn(scene, 'addLight');
    fires.start('a', { splat: 0, middle: { x: 2, y: 0, z: 0 }, radius: 1, from: { x: 2, z: 0 }, left: 5, timed: true });
    for (let i = 0; i < 3; i++) fires.update(EYE);
    expect(made).not.toHaveBeenCalled();
    expect(asked).not.toHaveBeenCalled();
    expect(h.held).toHaveLength(FIRE.light.pool.high);
  });

  it("follow the map's container: a new one gets its own, an old one's are gone", () => {
    const { fires, host } = world();
    const [a, b] = [host(), host()];
    let now = a;
    fires.lightHost = () => now as unknown as ClusteredLightContainer;
    fires.update(EYE);
    const gone = a.held.map((l) => vi.spyOn(l, 'dispose'));
    now = b;
    fires.update(EYE);
    expect(b.held).toHaveLength(FIRE.light.pool.high);
    expect(gone.every((g) => g.mock.calls.length === 1)).toBe(true);
    fires.update(EYE);
    expect(b.held).toHaveLength(FIRE.light.pool.high);
  });

  it('none on Low', () => {
    const { fires, host } = world();
    const h = host();
    fires.quality = 'low';
    fires.lightHost = () => h as unknown as ClusteredLightContainer;
    fires.update(EYE);
    expect(h.held).toHaveLength(FIRE.light.pool.low);
  });
});
