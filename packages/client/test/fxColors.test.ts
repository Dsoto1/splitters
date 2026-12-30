import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Color3 } from '@babylonjs/core/Maths/math.color';
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { GodotVfx } from '../src/game/godotVfx.ts';
import { LastingFx } from '../src/game/lastingFx.ts';
import { lastingFx } from '../src/game/fxMap.ts';

/**
 * An effect's own colours (content/vfx.json `colors`). The camp fire's flame is the pack's bonfire, whose yellow and
 * crimson at brightness 6 rolled off to cream and pink on High: it keeps its shape and motion and burns orange.
 */
const realFetch = globalThis.fetch;
const engine = new NullEngine();

beforeAll(async () => {
  globalThis.fetch = (async (url: string) => {
    const file = new URL(`../public/vfx/${String(url).split('/').pop()!.split('?')[0]!}`, import.meta.url);
    return existsSync(file) ? { ok: true, json: async () => JSON.parse(readFileSync(file, 'utf8')) } : { ok: false, json: async () => null };
  }) as unknown as typeof fetch;
  await GodotVfx.preload('flame_fx');
});
afterAll(() => {
  globalThis.fetch = realFetch;
  engine.dispose();
});

/** The colours and brightness each part of the effects playing is drawn with. */
function drawn(vfx: GodotVfx) {
  const all = (vfx as unknown as { materials: Map<string, ShaderMaterial> }).materials;
  return [...all].map(([key, m]) => {
    const u = m as unknown as { _colors3: Record<string, Color3>; _floats: Record<string, number> };
    return { key, primary: u._colors3.u_primary_color!, secondary: u._colors3.u_secondary_color!, emission: u._floats.u_emission! };
  });
}

function world(): GodotVfx {
  const scene = new Scene(engine);
  scene.activeCamera = new FreeCamera('cam', new Vector3(0, 2, -4), scene);
  return new GodotVfx(scene);
}

describe('an effect in colours of its own', () => {
  it('draws the camp fire orange: every part, through LastingFx', () => {
    const vfx = world();
    const lasting = new LastingFx(vfx);
    lasting.want('prop:fire', 'flame.campfire', { x: 0, y: 0, z: 0 }, { size: 0.35 });
    lasting.update({ x: 0, y: 1.6, z: -3 });
    expect(lasting.drawn('prop:fire')).toBe(true);
    const parts = drawn(vfx);
    expect(parts.length).toBe(2);
    for (const p of parts) {
      // Orange, not yellow: past the screen's white the green would catch the red up, and the flame go cream.
      expect(p.primary.g / p.primary.r).toBeLessThan(0.6);
      // Red-orange, not crimson: no more blue than green, or it goes pink.
      expect(p.secondary.b).toBeLessThan(p.secondary.g);
      // Nor plain red: close to a wreck a red-orange (green a tenth of the red) filled 27 % of the screen with saturated red.
      expect(p.secondary.g / p.secondary.r).toBeGreaterThan(0.25);
      expect(p.emission).toBeLessThan(3);
    }
  });

  it('leaves the same effect without colours as the pack has it', () => {
    const vfx = world();
    const { pack, effect, colors } = lastingFx('flame.campfire')!;
    vfx.start(pack, effect, Vector3.Zero(), {});
    vfx.start(pack, effect, Vector3.Zero(), { colors: colors! });
    const own = drawn(vfx).filter((p) => !p.key.includes('#c'));
    expect(own.length).toBe(2);
    expect(drawn(vfx).length).toBe(4);
    for (const p of own) {
      expect(p.emission).toBe(6);
      expect(p.primary.g).toBeCloseTo(0.71765);
      expect(p.secondary.b).toBeCloseTo(0.18039);
    }
  });
});
