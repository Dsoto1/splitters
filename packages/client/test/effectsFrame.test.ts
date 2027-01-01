import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { GodotVfx } from '../src/game/godotVfx.ts';
import { frameWay } from '../src/game/frameFit.ts';
import { applyWorldGrade } from '../src/game/graphicsSettings.ts';

/** An effect's material carries the way back through High's tone map (frameFit.ts), and follows a change of the graphics level. */

const realFetch = globalThis.fetch;
beforeAll(async () => {
  globalThis.fetch = (async (url: string) => {
    const file = new URL(`../public/vfx/${String(url).split('/').pop()!.split('?')[0]!}`, import.meta.url);
    return (existsSync(file) ? { ok: true, json: async () => JSON.parse(readFileSync(file, 'utf8')) } : { ok: false, json: async () => null }) as unknown as Response;
  }) as typeof fetch;
  await GodotVfx.preload('flame_fx');
});
afterAll(() => {
  globalThis.fetch = realFetch;
});

/** A camp fire on High (the frame is tone mapped after it) or not, and how often its material was given a way back. */
function campFire(high: boolean) {
  const engine = new NullEngine();
  const s = new Scene(engine);
  s.activeCamera = new FreeCamera('cam', new Vector3(0, 2, -8), s);
  applyWorldGrade(s);
  s.imageProcessingConfiguration.applyByPostProcess = high;
  const fx = new GodotVfx(s);
  fx.start('flame_fx', 'vfx_basic_bonfire', Vector3.Zero(), { scale: 1 });
  const [m] = (fx as unknown as { materials: Map<string, ShaderMaterial> }).materials.values() as unknown as [ShaderMaterial];
  let given = 0;
  const set = m.setArray3.bind(m);
  m.setArray3 = (n, v) => (n === 'u_way' && given++, set(n, v));
  const values = m as unknown as { _floats: Record<string, number>; _vectors3Arrays: Record<string, number[]> };
  return { s, fx, level: (h: boolean) => (s.imageProcessingConfiguration.applyByPostProcess = h), on: () => values._floats.u_framed, way: () => values._vectors3Arrays.u_way, given: () => given, end: () => engine.dispose() };
}

describe("the effects' colours on High", () => {
  it('a material has the way back from the start, and is given it again only when the level changes', () => {
    const f = campFire(true);
    expect(f.on()).toBe(1);
    expect(f.way()).toEqual(frameWay(f.s).way);
    for (let i = 0; i < 5; i++) f.fx.update(16);
    expect(f.given()).toBe(0);
    f.level(false);
    for (let i = 0; i < 5; i++) f.fx.update(16);
    expect([f.on(), f.given()]).toEqual([0, 1]);
    f.level(true);
    for (let i = 0; i < 5; i++) f.fx.update(16);
    expect([f.on(), f.given()]).toEqual([1, 2]);
    f.end();
  });

  it('writes its own colours on the levels without the tone map', () => {
    const f = campFire(false);
    expect(f.on()).toBe(0);
    for (let i = 0; i < 5; i++) f.fx.update(16);
    expect([f.on(), f.given()]).toEqual([0, 0]);
    f.end();
  });
});
