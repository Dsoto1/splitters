import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { CreateBoxVertexData } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import type { PropEntity } from '@tiletrigger/shared';
import type { EnvModel } from '../src/environment/envModels.ts';

// Four levels, a new one every 100 m.
vi.mock('../src/environment/envModels.ts', async (real) => ({
  ...(await real<typeof import('../src/environment/envModels.ts')>()),
  loadEnvModel: async (): Promise<EnvModel> => {
    const part = () => ({ material: 'env.bark', data: CreateBoxVertexData({ size: 1 }), wind: null, sideOrientation: 0, texture: null });
    return { levels: Array.from({ length: 4 }, (_, i) => ({ distance: 100 * i, crossed: i === 3, parts: [part()] })), triangles: [12, 12, 12, 12], dispose: () => {} } as unknown as EnvModel;
  },
}));

const { EnvironmentVisuals } = await import('../src/environment/environmentVisuals.ts');
const { ENV_TIERS } = await import('../src/environment/envMaterials.ts');

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

/** Draws and copies of four shrubs, one in each quarter of the world's grid, all at one level of detail. */
async function drawn(quality: 'low' | 'medium' | 'high', level: number) {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  const env = new EnvironmentVisuals(scene, quality);
  const at = [[-20, -20], [20, -20], [-20, 20], [20, 20]];
  await env.setPlacements(at.map(([x, z], i) => ({ id: `p${i}`, kind: 'prop', model: 'env.shrub.broadleaf', position: [x, 0, z], yaw: 0, scale: 1, solid: true }) as unknown as PropEntity), null);
  env.update(new Vector3(0, (100 * level + 50) * ENV_TIERS[quality]!.lodScale, 0));
  const meshes = scene.meshes.filter((m) => m.name.startsWith('env_') && m.name.includes(`_l${level}_`) && m.isEnabled());
  return [meshes.length, meshes.reduce((n, m) => n + (m as unknown as { thinInstanceCount: number }).thinInstanceCount, 0)];
}

describe('squares about the map’s middle', () => {
  it('Low: one draw at every level, though the world’s grid cuts between the four', async () => {
    for (const level of [0, 1, 2, 3]) expect(await drawn('low', level)).toEqual([1, 4]);
  });
  it('Medium and High: only the farthest level; the others keep pieces that fall out of view', async () => {
    for (const q of ['medium', 'high'] as const) {
      expect(await drawn(q, 3)).toEqual([1, 4]);
      for (const level of [0, 1, 2]) expect(await drawn(q, level)).toEqual([4, 4]);
    }
  });
});
