import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import type { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { MapEntity } from '@tiletrigger/shared';
import { ScenarioVisuals } from '../src/game/scenarioVisuals.ts';

// Babylon 9.32's RawTexture.clone() makes and caches an engine texture, then drops it for the source's without
// releasing it: one leaked per clone until the page closes (docs/perf/2026-12-15-gpt-phase2-review.md, item 3). Each
// scrolling surface (low-graphics liquids, force fields, gravity motes) now gets its own RawTexture instead.

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

type Cache = { _internalTexturesCache: unknown[]; createRawTexture(...a: unknown[]): unknown; _releaseTexture(t: unknown): void };
const cached = (engine: NullEngine): number => (engine as unknown as Cache)._internalTexturesCache.length;

/**
 * A NullEngine that keeps its raw textures in the engine's texture cache as the WebGL engine does (Babylon 9.32,
 * engine.rawTexture.pure.js createRawTexture pushes; thinEngine.pure.js _releaseTexture removes). The NullEngine
 * itself does neither, so the leak would not show under Node.
 */
function cachingEngine(): NullEngine {
  const engine = new NullEngine();
  engines.push(engine);
  const e = engine as unknown as Cache;
  const create = e.createRawTexture.bind(engine);
  e.createRawTexture = (...a: unknown[]) => {
    const t = create(...a);
    e._internalTexturesCache.push(t);
    return t;
  };
  e._releaseTexture = (t: unknown) => {
    const i = e._internalTexturesCache.indexOf(t);
    if (i !== -1) e._internalTexturesCache.splice(i, 1);
  };
  return engine;
}

const field = (i: number) => MapEntity.parse({ id: `field_${i}`, kind: 'block', position: [i * 4, 0, 0], size: [3, 3, 0.2], behaviour: 'solid', field: true });
const gravity = (i: number) => MapEntity.parse({ id: `grav_${i}`, kind: 'zone', position: [i * 4, 0, 10], size: [3, 6, 3], gravity: 0.35 });

describe('surface textures (liquids, fields, gravity motes)', () => {
  it('N surfaces made and disposed leave the engine texture cache where it started', () => {
    const engine = cachingEngine();
    // The engine's own empty textures etc., made on first use: warm them with a throwaway scene first.
    const warm = new Scene(engine);
    new ScenarioVisuals(warm).dispose();
    warm.dispose();
    const start = cached(engine);
    for (let round = 0; round < 3; round++) {
      const scene = new Scene(engine);
      const sv = new ScenarioVisuals(scene);
      const N = 6;
      sv.build([...Array.from({ length: N }, (_, i) => field(i)), ...Array.from({ length: N }, (_, i) => gravity(i))]);
      const liquid = sv as unknown as { liquidMat(l: 'water', w: number, d: number): StandardMaterial };
      const mats = Array.from({ length: N }, (_, i) => liquid.liquidMat('water', 6 + i, 12));
      // One texture per surface, each its own (own scale and scroll), sharing nothing with another surface.
      const texes = mats.map((m) => m.diffuseTexture as Texture);
      expect(new Set(texes).size).toBe(N);
      expect(texes[1]!.uScale).toBeCloseTo(7 / 6);
      expect(texes[1]!.vScale).toBeCloseTo(2);
      expect(cached(engine)).toBe(start + 3 * N);
      sv.dispose();
      // The class frees its own surfaces, before the scene goes.
      expect(cached(engine)).toBe(start);
      scene.dispose();
      expect(cached(engine)).toBe(start);
    }
  });

  it('a surface texture keeps the pattern, wrap and filtering the clone had', () => {
    const engine = new NullEngine();
    engines.push(engine);
    const scene = new Scene(engine);
    const sv = new ScenarioVisuals(scene) as unknown as { liquidMat(l: 'water', w: number, d: number): StandardMaterial; dispose(): void };
    const a = sv.liquidMat('water', 6, 6).diffuseTexture as Texture;
    const b = sv.liquidMat('water', 12, 6).diffuseTexture as Texture;
    expect(a.wrapU).toBe(1);
    expect(a.wrapV).toBe(1);
    expect(a.getSize()).toEqual({ width: 128, height: 128 });
    expect(a.getInternalTexture()).not.toBe(b.getInternalTexture());
    expect(a.getInternalTexture()!.generateMipMaps).toBe(true);
    expect(b.uScale).toBe(2);
    sv.dispose();
  });
});
