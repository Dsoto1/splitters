import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { describe, expect, it } from 'vitest';
import { ENV_ROCK_TALL, ENV_TIERS, EnvMaterials, PLANT_LIGHT } from '../src/environment/envMaterials.ts';

// The engine gives a physical material a third of the light a plain one takes: our plants stood dark on a lit lawn.
describe('the light on our plants', () => {
  const materials = (tier: string) => new EnvMaterials(new Scene(new NullEngine()), ENV_TIERS[tier]!);

  it('is the same near and far and on every setting, with no more sheen, and leaves rocks alone', () => {
    for (const tier of ['low', 'medium', 'high']) {
      const all = materials(tier);
      // (A tree changes from leaves to its far picture as one walks: a different light there would show as a jump.)
      for (const m of [all.get('env.bark'), all.get('env.leaf'), all.get('env.leaf', null, 3), all.get('env.grass', null, 0, true), all.get('env.impostor.oak')]) {
        expect(m.directIntensity, `${m.name} on ${tier}`).toBe(PLANT_LIGHT);
        expect(m.directIntensity * m.specularIntensity, `${m.name} on ${tier}`).toBeCloseTo(1, 9);
      }
      for (const rock of ['env.rock', ENV_ROCK_TALL]) expect(all.get(rock).directIntensity).toBe(1);
    }
  });
});
