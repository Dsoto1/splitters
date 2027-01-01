import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { MapWeather } from '@tiletrigger/shared';
import { CloudLayer } from '../src/game/cloudLayer.ts';

// Every lit material reads the clouds' shade at fract(position / tile): where the picture repeats (x = 0 and z = 0 on the
// ground, and every tile from there) the coordinate jumps by a whole picture from one pixel to the next. Sharpened
// (anisotropic) reading takes that for a very long pixel and averages samples from all over the sky: a dark dotted line
// one or two pixels wide across every floor. Read plainly, the picture repeats without a seam.

const engine = new NullEngine();
afterEach(() => engine.scenes.slice().forEach((s) => s.dispose()));
const cloudy = { clouds: 0.6, wind: 0.3 } as unknown as MapWeather;

describe("the clouds' shade has no line where it repeats", () => {
  for (const quality of ['medium', 'high'] as const) {
    it(`${quality}: the picture repeats, and is read without sharpening`, () => {
      const scene = new Scene(engine);
      new FreeCamera('cam', new Vector3(0, 2, 0), scene);
      new DirectionalLight('sun', new Vector3(-0.4, -1, 0.3), scene);
      const clouds = new CloudLayer(scene, quality);
      clouds.set(cloudy);
      const shade = scene.getTextureByName('cloud_shade');
      expect(shade).toBeTruthy();
      expect([shade!.wrapU, shade!.wrapV]).toEqual([Texture.WRAP_ADDRESSMODE, Texture.WRAP_ADDRESSMODE]);
      expect(shade!.anisotropicFilteringLevel).toBe(1);
      clouds.dispose();
    });
  }
});
