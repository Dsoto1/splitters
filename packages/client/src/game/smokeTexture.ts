import type { Scene } from '@babylonjs/core/scene';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Constants } from '@babylonjs/core/Engines/constants';
import { SMOKE_PUFF_PX, smokePuffPixels } from './smokePuff.ts';

const puffTextures = new WeakMap<Scene, RawTexture>();

/**
 * A soft round puff of smoke (alpha falling off to its edge, a little lumpy): a 64 px picture made once a scene. Made
 * in code, white in every pixel with only its alpha shaped (smokePuff.ts; SAF01: Safari's canvas left rainbow dots in
 * the faint edge).
 */
export function smokeTexture(scene: Scene): RawTexture {
  const cached = puffTextures.get(scene);
  if (cached) return cached;
  const tex = RawTexture.CreateRGBATexture(smokePuffPixels(), SMOKE_PUFF_PX, SMOKE_PUFF_PX, scene, true, true, Texture.TRILINEAR_SAMPLINGMODE, Constants.TEXTURETYPE_UNSIGNED_BYTE);
  tex.name = 'smokePuff';
  tex.hasAlpha = true;
  tex.wrapU = Texture.CLAMP_ADDRESSMODE;
  tex.wrapV = Texture.CLAMP_ADDRESSMODE;
  puffTextures.set(scene, tex);
  return tex;
}

/** How bright the map's light makes unlit smoke (0.35 to 1): it sits in a night map as in a day one. */
export function mapLight(scene: Scene): number {
  return Math.max(0.35, Math.min(1, scene.getLightByName('hemi')?.intensity ?? 0.8));
}
