import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { EnvScatter, type EnvCopy } from '../src/environment/envScatter.ts';

// The species' files come from public/ on disk (the loader is handed their bytes).
const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
vi.mock('@babylonjs/core/Loading/sceneLoader', async (orig) => {
  const real = (await orig()) as typeof import('@babylonjs/core/Loading/sceneLoader');
  return {
    ...real,
    LoadAssetContainerAsync: async (src: string, scene: Scene, opts: object) =>
      real.LoadAssetContainerAsync(new Uint8Array(readFileSync(PUBLIC + src.replace(/\?.*$/, '').replace(/^\//, ''))), scene, opts),
  };
});

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

const ROCKS: EnvCopy[] = ['env.rock.boulder_round', 'env.rock.slab'].map((model, i) => ({ model, x: i * 12, y: 0, z: 0, yaw: 0, scale: 2 }));

/** The drawn batches of a scatter seen from beside it (the finest level), and whether each says it casts no shadow. */
async function castsNone(options: { shadows?: boolean }): Promise<boolean[]> {
  const engine = new NullEngine();
  engines.push(engine);
  const s = new Scene(engine);
  const sc = new EnvScatter(s, { prefix: 'belt', ...options });
  await sc.set(ROCKS);
  const env = (sc as unknown as { env: { update(at: { x: number; y: number; z: number }): void } }).env;
  env.update({ x: 0, y: 2, z: 5 });
  const drawn = s.meshes.filter((m) => /^env_.*_l0_/.test(m.name));
  return drawn.map((m) => !!(m.metadata as { castsNoShadow?: boolean } | null)?.castsNoShadow);
}

describe('the shadows of scenery past the border', () => {
  it('rocks told to cast none cast none, however near', async () => {
    const got = await castsNone({ shadows: false });
    expect(got.length).toBeGreaterThan(0);
    expect(got.every(Boolean)).toBe(true);
  });

  it('every other scatter casts near the camera as before', async () => {
    const got = await castsNone({});
    expect(got.length).toBeGreaterThan(0);
    expect(got.some(Boolean)).toBe(false);
  });

  it('the backdrop asks for none for its rocks', () => {
    const src = readFileSync(fileURLToPath(new URL('../src/backdrop.ts', import.meta.url)), 'utf8');
    expect(src).toMatch(/this\.scatter\(rocks, false, BLOCK_CELL, false\)/);
  });
});
