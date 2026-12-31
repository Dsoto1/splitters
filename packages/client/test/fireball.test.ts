import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { GodotVfx } from '../src/game/godotVfx.ts';
import { explosionFor, fireballColors } from '../src/game/fxMap.ts';
import { isHidingShading } from '../src/game/shadingVeil.ts';

/**
 * A vehicle's blast (docs/LOOK.md, "A vehicle's blast"): its core is a ball of fire, not the pack's one flat white, which
 * covered 44 % of the screen nearly white from 5 m away with Reduce flashing off.
 */
const realFetch = globalThis.fetch;
const engine = new NullEngine();
beforeAll(async () => {
  globalThis.fetch = (async (url: string) => {
    const file = new URL(`../public/vfx/${String(url).split('/').pop()!.split('?')[0]!}`, import.meta.url);
    return existsSync(file) ? { ok: true, json: async () => JSON.parse(readFileSync(file, 'utf8')) } : { ok: false, json: async () => null };
  }) as unknown as typeof fetch;
  await GodotVfx.preload('explosion_fx');
});
afterAll(() => {
  globalThis.fetch = realFetch;
  engine.dispose();
});

function world() {
  const scene = new Scene(engine);
  scene.activeCamera = new FreeCamera('cam', new Vector3(0, 2, -4), scene);
  const vfx = new GodotVfx(scene);
  const materials = (vfx as unknown as { materials: Map<string, ShaderMaterial> }).materials;
  return { vfx, materials, core: () => [...materials].filter(([k]) => k.includes('/Core')).map(([, m]) => (m.shaderPath as { fragment: string }).fragment) };
}
const blast = (vfx: GodotVfx, fx: ReturnType<typeof explosionFor>) => vfx.play(fx.pack, fx.effect, Vector3.Zero(), { blast: true, ...(fx.colors ? { colors: fx.colors } : {}) });
const vehicle = explosionFor(undefined, 'vehicle', () => undefined);

describe("a vehicle's blast", () => {
  it('has a ball of fire for its core, and none of it lets corner shading through', () => {
    const { vfx, materials, core } = world();
    expect(blast(vfx, vehicle)).toBe(true);
    expect(core()).toEqual(['gv_explosion_fireball']);
    const covering = [...materials.values()].filter((m) => m.alphaMode === 2);
    expect(covering.length).toBeGreaterThan(2);
    for (const m of covering) expect(isHidingShading(m), m.name).toBe(true);
  });

  it('draws as many pieces as the pack’s', () => {
    const count = (fx: typeof vehicle) => {
      const { vfx, materials } = world();
      blast(vfx, fx);
      return materials.size;
    };
    expect(count(vehicle)).toBe(count({ ...vehicle, colors: undefined }));
  });

  it('is the only one: the tank’s shell, a grenade and a rocket keep theirs', () => {
    const { vfx, core } = world();
    for (const w of ['core.tank_cannon', undefined]) blast(vfx, explosionFor(w, null, () => undefined));
    blast(vfx, explosionFor(undefined, 'rocket', () => undefined));
    expect(new Set(core())).toEqual(new Set(['gv_explosion_core']));
  });

  it('is built while the match loads, not by the first wreck', () => {
    const { vfx, core } = world();
    expect(fireballColors(vehicle.pack, vehicle.effect)).toEqual(vehicle.colors);
    const end = vfx.warm(vehicle.pack, vehicle.effect, true);
    expect(core().sort()).toEqual(['gv_explosion_core', 'gv_explosion_fireball']);
    end!();
    expect(vfx.count).toBe(0);
  });
});
