import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { ENV_ROCK_BIG, ENV_ROCK_TALL, ENV_TIERS, EnvMaterials, rockMaterial } from '../src/environment/envMaterials.ts';

const ENV = fileURLToPath(new URL('../public/env/', import.meta.url));

/** The height of each primitive of a GLB drawn with env.rock, by level (from its accessors' bounds). */
function rockHeights(file: string): number[] {
  const b = readFileSync(ENV + file);
  const json = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8'));
  return json.meshes.flatMap((m: any) => m.primitives.filter((p: any) => json.materials[p.material]?.name === 'env.rock').map((p: any) => { const a = json.accessors[p.attributes.POSITION]; return a.max[1] - a.min[1]; }));
}

describe('the rock picture on big rocks', () => {
  it('only the tall kinds have their own material, the same one at every level of detail', () => {
    expect(existsSync(ENV)).toBe(true);
    const files = readdirSync(ENV).filter((f) => /^rock\..*\.glb$/.test(f));
    expect(files.length).toBeGreaterThan(10);
    for (const f of files) {
      const hs = rockHeights(f);
      expect(hs.length, f).toBeGreaterThan(0);
      const kinds = new Set(hs.map((h) => rockMaterial('env.rock', [0, 0, 0, 1, h, 1])));
      expect([...kinds], f).toEqual([/spires/.test(f) ? ENV_ROCK_TALL : 'env.rock']);
    }
  });

  it('leaves every other material as it is, and a boulder at its own size below the change', () => {
    expect(rockMaterial('env.bark', [0, 0, 0, 0, 20, 0])).toBe('env.bark');
    expect(ENV_ROCK_BIG.height * 2).toBeLessThan(ENV_ROCK_BIG.from);
  });

  it('Low has one rock material, as before; Medium and High have the tall one beside it', () => {
    const engine = new NullEngine();
    try {
      for (const [name, tier] of Object.entries(ENV_TIERS)) {
        const mats = new EnvMaterials(new Scene(engine), tier);
        expect(mats.get(ENV_ROCK_TALL) === mats.get('env.rock'), name).toBe(name === 'low');
        expect(mats.get('env.rock').name).toBe('env_env.rock');
      }
    } finally {
      engine.dispose();
    }
  });
});
