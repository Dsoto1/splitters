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
 * crimson at brightness 6 rolled off to cream and pink on High: it keeps its shape and motion and burns golden and orange. The flare's fire (vfx_basic_fire_01) had the same colours, and the same cure.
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

type Part = ReturnType<typeof drawn>[number];
/** What the shaders put on the screen: the light's roll-off (godotVfx.ts, u_bright 0.55) of a flame `age` of the way from its heart (0) to its tips (1). */
const shown = (p: Part, age: number): [number, number, number] =>
  (['r', 'g', 'b'] as const).map((k) => 1 - Math.exp(-(p.primary[k] + (p.secondary[k] - p.primary[k]) * age) * p.emission * (1 - age) * 0.55)) as [number, number, number];

/** A golden yellow heart, the brightest part, orange round it, darker orange tips: no cream, no pink, no plain red. */
function burns(p: Part): void {
  const [heart, body, tips] = [shown(p, 0), shown(p, 0.4), shown(p, 0.75)];
  expect(heart[0]).toBeGreaterThan(0.95);
  expect(heart[1]).toBeGreaterThan(0.7);
  expect(heart[1]).toBeLessThan(0.9);
  expect(heart[2]).toBeLessThan(0.25);
  expect(body[1]).toBeLessThan(heart[1] - 0.15);
  expect(tips[0]).toBeLessThan(body[0] - 0.15);
  for (const c of [body, tips]) {
    // More blue than half the green goes pink; green under a quarter of the red is plain red, which filled 27 % of the screen close to a wreck.
    expect(c[2]).toBeLessThan(c[1] / 2);
    expect(c[1] / c[0]).toBeGreaterThan(0.25);
  }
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
    for (const p of parts) burns(p);
  });

  it('draws the flare’s fire in the same colours', () => {
    const vfx = world();
    const lasting = new LastingFx(vfx);
    lasting.want('proj:1', 'fire.flare', { x: 0, y: 0, z: 0 });
    lasting.update({ x: 0, y: 1.6, z: -3 });
    expect(lasting.drawn('proj:1')).toBe(true);
    const parts = drawn(vfx);
    expect(parts.length).toBe(2);
    for (const p of parts) burns(p);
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
