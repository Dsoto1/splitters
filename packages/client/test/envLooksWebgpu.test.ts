import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Scene } from '@babylonjs/core/scene';
import { CreateBoxVertexData } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import type { PropEntity } from '@tiletrigger/shared';
import type { EnvModel } from '../src/environment/envModels.ts';

// Every look is one shape in its own colours, so all of a species' looks can share a mesh.
vi.mock('../src/environment/envModels.ts', async (real) => ({
  ...(await real<typeof import('../src/environment/envModels.ts')>()),
  loadEnvModel: async (): Promise<EnvModel> => {
    const data = CreateBoxVertexData({ size: 1 });
    const verts = data.positions!.length / 3;
    data.uvs2 = new Array<number>(verts * 2).fill(0);
    data.colors = new Array<number>(verts * 4).fill(1);
    const part = { material: 'env.leaf', data, wind: new Float32Array(verts * 2), sideOrientation: 0, texture: null };
    return { levels: [{ distance: 0, crossed: false, parts: [part] }], triangles: [12], dispose: () => {} } as unknown as EnvModel;
  },
}));

const { EnvironmentVisuals } = await import('../src/environment/environmentVisuals.ts');

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

/** The vertex buffers of each mesh drawn for one oak of each look (a copy's place is four attributes in one buffer). */
async function buffers(webgpu: boolean) {
  const engine = new NullEngine();
  engines.push(engine);
  if (webgpu) Object.defineProperty(engine, 'isWebGPU', { value: true });
  const scene = new Scene(engine);
  const env = new EnvironmentVisuals(scene, 'high');
  const oaks = [0, 1].map((variant, i) => ({ id: `p${i}`, kind: 'prop', model: 'env.broadleaf.oak', variant, position: [5 + i * 4, 0, 5], yaw: 0, scale: 1, solid: true }) as unknown as PropEntity);
  await env.setPlacements(oaks, null as never);
  env.update(new Vector3(0, 2, 0));
  const meshes = scene.meshes.filter((m): m is Mesh => m instanceof Mesh && m.name.startsWith('env_') && !m.name.startsWith('env_tpl') && m.isEnabled());
  const copies = meshes.reduce((n, m) => n + m.thinInstanceCount, 0);
  return { copies, each: meshes.map((m) => new Set(m.getVerticesDataKinds().map((k) => (k.startsWith('world') ? 'matrix' : k))).size) };
}

describe('looks that share a mesh', () => {
  it('share one on WebGL, with a second look’s colours and each copy’s look on it', async () => {
    expect(await buffers(false)).toEqual({ copies: 2, each: [9] });
  });
  it('keep a mesh each on WebGPU, where a mesh may have eight vertex buffers', async () => {
    const { copies, each } = await buffers(true);
    expect(copies).toBe(2);
    expect(each.length).toBe(2);
    expect(Math.max(...each)).toBeLessThanOrEqual(8);
  });
});
