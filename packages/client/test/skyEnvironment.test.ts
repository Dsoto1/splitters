import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { buildMapGeometry, type MapDocument } from '@tiletrigger/shared';
import { BackdropVisuals } from '../src/backdrop.ts';
import type { MapStyler } from '../src/mapMeshes.ts';
import { SKY_ENVIRONMENT, SkyEnvironment, environmentLevel, environmentSize, skySignature } from '../src/game/skyEnvironment.ts';
import { skyReflection } from '../src/game/reflections.ts';
import { makeMap } from '../../shared/test/helpers.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

function styler(scene: Scene): MapStyler {
  return { groundMaterial: () => new StandardMaterial('g', scene), groundScale: () => 8, surfaceMaterial: () => new StandardMaterial('s', scene) } as unknown as MapStyler;
}

describe('sky reflections: which cube per graphics setting', () => {
  it('Low has none; Medium 32, High 64; a device texture cap (iPad) holds it to 32', () => {
    expect(environmentSize('low', null)).toBe(0);
    expect(environmentSize('low', 1024)).toBe(0);
    expect(environmentSize('medium', null)).toBe(32);
    expect(environmentSize('high', null)).toBe(64);
    expect(environmentSize('high', 1024)).toBe(SKY_ENVIRONMENT.cappedSize);
    expect(environmentSize('high', 512)).toBe(32);
  });
});

describe('sky reflections: calmed indoors, softer with Reduce flashing', () => {
  it('full in the open, the indoor share under a roof, between while easing', () => {
    expect(environmentLevel(0, false)).toBe(SKY_ENVIRONMENT.strength);
    expect(environmentLevel(1, false)).toBeCloseTo(SKY_ENVIRONMENT.strength * SKY_ENVIRONMENT.indoor);
    const half = environmentLevel(0.5, false);
    expect(half).toBeLessThan(environmentLevel(0, false));
    expect(half).toBeGreaterThan(environmentLevel(1, false));
    // Indoors never black (metal would draw black) and never brighter than outside.
    expect(SKY_ENVIRONMENT.indoor).toBeGreaterThan(0.2);
    expect(SKY_ENVIRONMENT.indoor).toBeLessThan(0.6);
  });

  it('Reduce flashing: never above its cap', () => {
    for (const k of [0, 0.3, 1]) expect(environmentLevel(k, true)).toBeLessThanOrEqual(SKY_ENVIRONMENT.safeStrength + 1e-9);
    expect(environmentLevel(0, true)).toBeLessThan(environmentLevel(0, false));
  });
});

describe('sky reflections: the blend follows the day cycle in small steps', () => {
  it('a blend change under a step keeps the cube; a step draws it again', () => {
    const t1 = { uniqueId: 1 } as unknown as Texture;
    const t2 = { uniqueId: 2 } as unknown as Texture;
    const clear = { r: 0.5, g: 0.6, b: 0.7 };
    const at = (mix: number) => skySignature([{ texture: t1, alpha: 1, level: 1 }, { texture: t2, alpha: mix, level: 1 }], clear, 0.4);
    expect(at(0.5)).toBe(at(0.5 + SKY_ENVIRONMENT.blendStep * 0.3));
    expect(at(0.5)).not.toBe(at(0.5 + SKY_ENVIRONMENT.blendStep * 1.2));
    // A new picture, the sky dimmed (smoke), or the light changing: drawn again.
    expect(at(0.5)).not.toBe(skySignature([{ texture: t2, alpha: 1, level: 1 }, { texture: t1, alpha: 0.5, level: 1 }], clear, 0.4));
    expect(at(0.5)).not.toBe(skySignature([{ texture: t1, alpha: 1, level: 0.5 }, { texture: t2, alpha: 0.5, level: 1 }], clear, 0.4));
    expect(at(0.5)).not.toBe(skySignature([{ texture: t1, alpha: 1, level: 1 }, { texture: t2, alpha: 0.5, level: 1 }], clear, 0.1));
  });
});

describe('sky reflections in a scene', () => {
  function setup(cycling: boolean) {
    const engine = new NullEngine();
    engines.push(engine);
    const scene = new Scene(engine);
    new HemisphericLight('hemi', new Vector3(0, 1, 0), scene);
    scene.clearColor = new Color4(0.5, 0.6, 0.7, 1);
    const map: MapDocument = makeMap([{ id: 'tile_1', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }]);
    map.backdrop = { sky: 'clear', scenery: 'none', ground: 'none', haze: 0 };
    const backdrop = new BackdropVisuals(scene, styler(scene));
    backdrop.cycling = cycling;
    backdrop.build(cycling ? { ...map, timeOfDay: 18.5 } : map, buildMapGeometry(map));
    let roof = false;
    const env = new SkyEnvironment(scene, 32, () => backdrop.skyBoxes(), () => roof, () => false);
    return { scene, map, backdrop, env, setRoof: (r: boolean) => (roof = r) };
  }

  it('is the scene environment, reflects nothing before it is drawn, and glass keeps the full sky picture', () => {
    const { scene, env } = setup(false);
    expect(scene.environmentTexture).toBe(env.texture);
    expect(env.level).toBe(0);
    env.update(1000);
    expect(env.level).toBe(0);
    // Reflections only: a zero spherical polynomial is set, so nothing is read back and no diffuse sky light is added.
    const internal = env.texture.getInternalTexture() as unknown as { _sphericalPolynomial: { x: Vector3 }; _sphericalPolynomialComputed: boolean };
    // (The null engine makes no GPU texture for it; a real one does, at once.)
    if (internal) {
      expect(internal._sphericalPolynomialComputed).toBe(true);
      expect(internal._sphericalPolynomial.x.length()).toBe(0);
    }
    const glass = skyReflection(scene);
    expect(glass).not.toBe(env.texture);
    expect(glass?.isCube).toBe(false);
  });

  it('copies the sky boxes, and the day cycle blend draws it again only in steps', () => {
    const { map, backdrop, env } = setup(true);
    env.update(1000);
    const first = env.redraws;
    expect(first).toBe(1);
    backdrop.setTime(map, 18.5, 18.5);
    env.update(1300);
    expect(env.redraws).toBe(first);
    // Later in the dusk: the blend has moved on.
    backdrop.setTime(map, 19.4, 19.4);
    env.update(1600);
    expect(env.redraws).toBe(first + 1);
  });

  it('eases down under a roof and back up outside, never a jump', () => {
    const { env, setRoof, scene } = setup(false);
    // Pretend the cube was drawn.
    env.texture.onAfterRenderObservable.notifyObservers(0);
    let t = 1000;
    let last = env.level;
    const run = (seconds: number) => {
      for (let i = 0; i < seconds * 60; i++) {
        t += 1000 / 60;
        env.update(t);
        expect(Math.abs(env.level - last)).toBeLessThan(0.05);
        last = env.level;
      }
    };
    run(3);
    expect(env.level).toBeCloseTo(SKY_ENVIRONMENT.strength, 2);
    setRoof(true);
    run(3);
    expect(env.level).toBeCloseTo(SKY_ENVIRONMENT.strength * SKY_ENVIRONMENT.indoor, 2);
    setRoof(false);
    run(3);
    expect(env.level).toBeCloseTo(SKY_ENVIRONMENT.strength, 2);
    env.dispose();
    expect(scene.environmentTexture).toBeNull();
  });
});
