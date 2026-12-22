import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { skyReflection } from '../src/game/reflections.ts';

// The star sky (sky "space") is made from pixels, a RawTexture. Glass and wet paint reflect it through a second view of
// the same picture, and Babylon's RawTexture.clone() leaves an engine texture behind for each (surfaceTextureLeak.test.ts
// has the same fault): 2048 x 1024, 8 MB a match on Halcyon Station, Obsidian Orb and Void Yard, until the page closes.

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

type Cache = { _internalTexturesCache: unknown[]; createRawTexture(...a: unknown[]): unknown; _releaseTexture(t: unknown): void };
const cached = (engine: NullEngine): number => (engine as unknown as Cache)._internalTexturesCache.length;

/** A NullEngine that keeps and releases its raw textures as the WebGL engine does (surfaceTextureLeak.test.ts). */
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

/** A scene with a star sky as backdrop.ts builds it, small. */
function starScene(engine: NullEngine): { scene: Scene; sky: RawTexture } {
  const scene = new Scene(engine);
  const sky = RawTexture.CreateRGBATexture(new Uint8Array(16 * 8 * 4), 16, 8, scene, false, false, Texture.BILINEAR_SAMPLINGMODE);
  sky.coordinatesMode = Texture.FIXED_EQUIRECTANGULAR_MODE;
  sky.level = 0.6;
  const mat = new StandardMaterial('backdrop_skyMat', scene);
  mat.reflectionTexture = sky;
  return { scene, sky };
}

describe('the star sky reflected by glass and wet paint', () => {
  it('leaves no texture behind when the match is left', () => {
    const engine = cachingEngine();
    new Scene(engine).dispose(); // the engine's own textures, made on first use
    const start = cached(engine);
    for (let match = 0; match < 3; match++) {
      const { scene } = starScene(engine);
      expect(skyReflection(scene)).not.toBeNull();
      // One picture on the GPU, seen twice.
      expect(cached(engine)).toBe(start + 1);
      scene.dispose();
      expect(cached(engine)).toBe(start);
    }
  });

  it("shares the sky's picture, brightness and filtering, wrapped along the reflected look", () => {
    const engine = cachingEngine();
    const { scene, sky } = starScene(engine);
    const tex = skyReflection(scene) as Texture;
    expect(tex).not.toBe(sky);
    expect(tex.getInternalTexture()).toBe(sky.getInternalTexture());
    expect(tex.coordinatesMode).toBe(Texture.EQUIRECTANGULAR_MODE);
    expect(sky.coordinatesMode).toBe(Texture.FIXED_EQUIRECTANGULAR_MODE);
    expect(tex.level).toBe(0.6);
    expect(tex.samplingMode).toBe(sky.samplingMode);
    expect([tex.wrapU, tex.wrapV]).toEqual([sky.wrapU, sky.wrapV]);
    expect(tex.isReady()).toBe(sky.isReady());
    // Asked again, the same one.
    expect(skyReflection(scene)).toBe(tex);
    // Glass gone before the sky: the sky keeps its picture.
    tex.dispose();
    expect(sky.getInternalTexture()).not.toBeNull();
    expect(cached(engine)).toBeGreaterThan(0);
  });
});
