import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import { Scene } from '@babylonjs/core/scene';
import { describe, expect, it } from 'vitest';
import { ENV_ROCK_TALL, ENV_TIERS, EnvMaterials } from '../src/environment/envMaterials.ts';

/**
 * Our rocks' picture is a dark detail layer, brightened so the rock's own colour sets its tone: in the rock shader on
 * Medium and High, by the material's colour on Low, which has no rock shader. Low left it out: every rock nearly black.
 */
const materials = (tier: string) => new EnvMaterials(new Scene(new NullEngine()), ENV_TIERS[tier]!);

/** How much the rock shader brightens the picture, read from its code. */
function shaderGain(tier: string, language: ShaderLanguage, rock: string): number {
  const code = materials(tier).get(rock).pluginManager!.getPlugin('EnvRock')!.getCustomCode('fragment', language)!;
  return Number(/envC\.rgb\) \* ([\d.]+) \*/.exec(Object.values(code).join('\n'))![1]);
}

describe('how bright our rocks are', () => {
  it('is the same on Low as on Medium and High', () => {
    const { r, g, b } = materials('low').get('env.rock').albedoColor;
    expect(materials('low').get('env.rock').pluginManager?.getPlugin('EnvRock') ?? null).toBeNull();
    // (The tall rocks, ENV_ROCK_BIG, have a material of their own there, and share this one on Low.)
    for (const rock of ['env.rock', ENV_ROCK_TALL])
      for (const tier of ['medium', 'high'])
        for (const language of [ShaderLanguage.GLSL, ShaderLanguage.WGSL]) {
          const gain = shaderGain(tier, language, rock);
          expect(gain).toBeGreaterThan(1);
          for (const c of [r, g, b]) expect(c).toBeCloseTo(gain, 6);
          expect(materials(tier).get(rock).albedoColor.r, 'not twice').toBe(1);
        }
    expect(materials('low').get(ENV_ROCK_TALL).albedoColor.r).toBe(r);
  });

  it('changes no bark, leaf, grass or far stand-in, on any setting', () => {
    for (const tier of ['low', 'medium', 'high'])
      for (const name of ['env.bark', 'env.leaf', 'env.grass', 'env.impostor.oak']) expect(materials(tier).get(name).albedoColor.asArray(), `${name} on ${tier}`).toEqual([1, 1, 1]);
  });
});
