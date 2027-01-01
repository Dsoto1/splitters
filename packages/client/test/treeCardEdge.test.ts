import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Scene } from '@babylonjs/core/scene';
import { describe, expect, it } from 'vitest';
import { ENV_TIERS, EnvMaterials } from '../src/environment/envMaterials.ts';

// A far tree is a card with the tree's picture on it, edge to edge. The picture repeats as its file has it.
describe("a far tree's card", () => {
  it('takes nothing in from the far side of its picture', () => {
    for (const tier of ['low', 'medium', 'high']) {
      const scene = new Scene(new NullEngine());
      const all = new EnvMaterials(scene, ENV_TIERS[tier]!);
      const picture = new Texture(null, scene);
      expect(picture.wrapV).toBe(Texture.WRAP_ADDRESSMODE);
      const card = all.get('env.impostor.oak', picture).albedoTexture as Texture;
      expect(card).toBe(picture);
      expect([card.wrapU, card.wrapV], tier).toEqual([Texture.CLAMP_ADDRESSMODE, Texture.CLAMP_ADDRESSMODE]);
      // (Bark and leaves near by still repeat over the tree.)
      expect((all.get('env.leaf').albedoTexture as Texture).wrapV).toBe(Texture.WRAP_ADDRESSMODE);
    }
  });
});
