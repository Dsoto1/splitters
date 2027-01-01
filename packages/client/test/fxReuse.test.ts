import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { GodotVfx, PiecePool, seedVfxDraws } from '../src/game/godotVfx.ts';

/**
 * The parts of an explosion that has ended are kept for the next (docs/perf/2026-12-29-effects-reuse): the next one draws
 * what one made anew draws, nothing of the one before is seen in it, and what is kept is bounded, out of the scene, and
 * gone with the scene and with a lost graphics context.
 */

const PACKS = ['explosion_fx', 'hit_fx', 'fire_vfx'];
const realFetch = globalThis.fetch;
beforeAll(async () => {
  globalThis.fetch = (async (url: string) => {
    const file = new URL(`../public/vfx/${String(url).split('/').pop()!.split('?')[0]!}`, import.meta.url);
    if (!existsSync(file)) return { ok: false, json: async () => null } as unknown as Response;
    return { ok: true, json: async () => JSON.parse(readFileSync(file, 'utf8')) } as unknown as Response;
  }) as typeof fetch;
  await GodotVfx.preload(...PACKS);
});
afterAll(() => {
  globalThis.fetch = realFetch;
  seedVfxDraws(null);
});
const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

function stage(): { scene: Scene; fx: GodotVfx; engine: NullEngine } {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  const cam = new FreeCamera('cam', new Vector3(2, 3, -8), scene);
  scene.activeCamera = cam;
  const fx = new GodotVfx(scene);
  fx.quality = 'high';
  return { scene, fx, engine };
}

const effects = (pack: string): string[] => Object.keys((JSON.parse(readFileSync(new URL(`../public/vfx/${pack}.json`, import.meta.url), 'utf8')) as { effects: Record<string, unknown> }).effects).sort();

/** What the scene would draw now, in its order: each part's name (without its number), material, count and numbers. */
function drawn(scene: Scene): unknown[] {
  return scene.meshes
    .filter((m) => m.name.startsWith('gv_') && m.isEnabled())
    .map((m) => {
      const mesh = m as Mesh & { _thinInstanceDataStorage: { matrixData: Float32Array } };
      const n = mesh.thinInstanceCount;
      return [mesh.name.replace(/\d+$/, ''), mesh.material?.name, n, [...mesh._thinInstanceDataStorage.matrixData.slice(0, n * 16)]];
    });
}

function burst(s: ReturnType<typeof stage>, effect: string, at: Vector3, opts: Parameters<GodotVfx['play']>[3] = {}): unknown[][] {
  seedVfxDraws(77);
  expect(s.fx.play('explosion_fx', effect, at, opts)).toBe(true);
  const frames = [drawn(s.scene)];
  for (let i = 0; i < 25; i++) {
    s.fx.update(33);
    frames.push(drawn(s.scene));
  }
  for (let i = 0; i < 400; i++) s.fx.update(33);
  expect(s.fx.count).toBe(0);
  return frames;
}

describe('the parts of ended effects', () => {
  it('make the next explosion exactly as new ones would', () => {
    for (const effect of effects('explosion_fx')) {
      const a = stage();
      const b = stage();
      const at = new Vector3(4, 1, 2);
      // The same burst in a fresh scene, and after others, one dimmed, one far bigger and elsewhere.
      const fresh = burst(a, effect, at);
      burst(b, effect, new Vector3(-30, 5, 9), { scale: 6, up: new Vector3(1, 0.4, 0) });
      burst(b, effect, new Vector3(3, 0, 0), { gain: 0.4, fadeIn: 0.1 });
      const made = b.fx.pieces.made;
      const again = burst(b, effect, at);
      expect(b.fx.pieces.made, `${effect}: nothing made anew`).toBe(made);
      expect(b.fx.pieces.reused).toBeGreaterThan(0);
      expect(again, effect).toEqual(fresh);
    }
  });

  it('are out of the scene while they wait, and bounded', () => {
    const s = stage();
    const before = s.scene.meshes.filter((m) => m.name.startsWith('gv_')).length;
    const effect = effects('explosion_fx')[0]!;
    for (let k = 0; k < 14; k++) s.fx.play('explosion_fx', effect, new Vector3(k, 0, 0));
    for (let i = 0; i < 400; i++) s.fx.update(33);
    expect(s.scene.meshes.filter((m) => m.name.startsWith('gv_'))).toHaveLength(before);
    expect(s.fx.pieces.size).toBeGreaterThan(0);
    const parts = s.fx.pieces.made / 14;
    expect(s.fx.pieces.size).toBeLessThanOrEqual(parts * PiecePool.PER_KIND);
    for (const pack of PACKS)
      for (const e of effects(pack))
        for (const far of [1, 0.5]) {
          s.fx.play(pack, e, Vector3.Zero(), { tune: Object.fromEntries(['Sparks', 'Smoke', 'Debris'].map((n) => [n, { amount: far }])) });
          for (let i = 0; i < 400; i++) s.fx.update(33);
          expect(s.fx.pieces.size).toBeLessThanOrEqual(PiecePool.MAX);
        }
  });

  it('go with the scene, and with a lost graphics context', () => {
    const s = stage();
    const effect = effects('explosion_fx')[0]!;
    burst(s, effect, Vector3.Zero());
    expect(s.fx.pieces.size).toBeGreaterThan(0);
    s.engine.onContextLostObservable.notifyObservers(s.engine);
    expect(s.fx.pieces.size).toBe(0);
    burst(s, effect, Vector3.Zero());
    expect(s.fx.pieces.size).toBeGreaterThan(0);
    s.scene.dispose();
    expect(s.fx.pieces.size).toBe(0);
    expect(s.scene.geometries).toHaveLength(0);
  });
});
