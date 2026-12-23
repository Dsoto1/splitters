import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { CreateBoxVertexData } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import type { EnvModel } from '../src/environment/envModels.ts';

// The model loads, held open by the test: a load can finish after its EnvironmentVisuals was disposed.
const pending: { file: string; resolve: (m: EnvModel) => void }[] = [];
vi.mock('../src/environment/envModels.ts', async (real) => ({
  ...(await real<typeof import('../src/environment/envModels.ts')>()),
  loadEnvModel: (_scene: Scene, file: string) => new Promise<EnvModel>((resolve) => pending.push({ file, resolve })),
}));

const { EnvironmentVisuals } = await import('../src/environment/environmentVisuals.ts');

const engines: NullEngine[] = [];
afterEach(() => {
  pending.length = 0;
  for (const e of engines.splice(0)) e.dispose();
});

function scene(): Scene {
  const engine = new NullEngine();
  engines.push(engine);
  return new Scene(engine);
}

/** One level, one part: a box in bark. */
function model(): EnvModel {
  const data = CreateBoxVertexData({ size: 1 });
  return { levels: [{ distance: 0, crossed: false, parts: [{ material: 'env.bark', data, wind: null, sideOrientation: 0, texture: null }] }], triangles: [12], dispose: () => {} };
}

const templates = (s: Scene) => s.meshes.filter((m) => (m.metadata as { envTemplate?: boolean } | null)?.envTemplate);
const settle = () => new Promise((r) => setTimeout(r, 0));
type Loads = { model(file: string): Promise<EnvModel | null> };

describe('environment model templates (QUEUE: "Environment model templates leak after a dispose")', () => {
  it('a load that finishes after dispose builds no templates and no materials', async () => {
    const s = scene();
    const env = new EnvironmentVisuals(s, 'medium');
    const loading = (env as unknown as Loads).model('env/tree.glb');
    expect(pending).toHaveLength(1);
    env.dispose();
    const materials = s.materials.length;
    pending[0]!.resolve(model());
    const loaded = await loading;
    await settle();
    expect(templates(s)).toHaveLength(0);
    expect(s.materials.length).toBe(materials);
    expect(loaded).toBeNull();
  });

  it('a load shared by a newer build still makes its templates (the build counter moving is not a dispose)', async () => {
    const s = scene();
    const env = new EnvironmentVisuals(s, 'medium');
    const first = (env as unknown as Loads).model('env/tree.glb');
    // A newer build bumps the counter and waits on the same load.
    await env.setPlacements([], null);
    const second = (env as unknown as Loads).model('env/tree.glb');
    expect(pending).toHaveLength(1);
    pending[0]!.resolve(model());
    expect(await first).not.toBeNull();
    expect(await second).not.toBeNull();
    expect(templates(s)).toHaveLength(1);
    env.dispose();
    expect(templates(s)).toHaveLength(0);
  });
});
