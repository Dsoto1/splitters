import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { CreateBoxVertexData } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import type { PropEntity } from '@tiletrigger/shared';
import type { EnvModel } from '../src/environment/envModels.ts';

// Flowers and tufts have one light level, shrubs and trees several (heavy enough to be cut by squares: lightSquares.test.ts).
const levelsOf = (file: string) => (/flower|grass/.test(file) ? 1 : 3);
vi.mock('../src/environment/envModels.ts', async (real) => ({
  ...(await real<typeof import('../src/environment/envModels.ts')>()),
  loadEnvModel: async (_scene: Scene, file: string): Promise<EnvModel> => {
    const part = () => ({ material: 'env.bark', data: CreateBoxVertexData({ size: 1 }), wind: null, sideOrientation: 0, texture: null });
    return { levels: Array.from({ length: levelsOf(file) }, (_, i) => ({ distance: 900 * i, crossed: false, parts: [part()] })), triangles: [9000], dispose: () => {} } as unknown as EnvModel;
  },
}));

const { EnvironmentVisuals } = await import('../src/environment/environmentVisuals.ts');

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

/** The batches drawing these places' copies of one model. */
async function batches(model: string, places: [number, number][]): Promise<{ meshes: number; copies: number }> {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  const env = new EnvironmentVisuals(scene, 'low');
  await env.setPlacements(places.map(([x, z], i) => ({ id: `p${i}`, kind: 'prop', model, position: [x, 0, z], yaw: 0, scale: 1, solid: true }) as unknown as PropEntity), null);
  env.update(new Vector3(0, 0, 0));
  const drawn = scene.meshes.filter((m) => m.name.startsWith('env_') && !m.name.startsWith('env_tpl') && m.isEnabled());
  return { meshes: drawn.length, copies: drawn.reduce((n, m) => n + (m as unknown as { thinInstanceCount: number }).thinInstanceCount, 0) };
}

describe('hand-set flowers and tufts', () => {
  const beds: [number, number][] = [[10, 10], [100, 20], [30, 130], [200, 200]]; // four squares of 64 m, one of 256 m
  it('are drawn by wide squares, as their one light level is the same from near and far', async () => {
    expect(await batches('env.flower.meadow', beds)).toEqual({ meshes: 1, copies: 4 });
    expect(await batches('env.grass.clump', beds)).toEqual({ meshes: 1, copies: 4 });
  });
  it('leave plants with several levels in the narrow squares near the camera', async () => {
    expect(await batches('env.shrub.broadleaf', beds)).toEqual({ meshes: 4, copies: 4 });
  });
});
