import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { EnvScatter, type EnvCopy } from '../src/environment/envScatter.ts';

// The species' files come from public/ on disk (the loader is handed their bytes).
let refused = false;
const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
vi.mock('@babylonjs/core/Loading/sceneLoader', async (orig) => {
  const real = (await orig()) as typeof import('@babylonjs/core/Loading/sceneLoader');
  return {
    ...real,
    LoadAssetContainerAsync: async (src: string, scene: Scene, opts: object) => {
      if (refused) throw new Error('refused');
      return real.LoadAssetContainerAsync(new Uint8Array(readFileSync(PUBLIC + src.replace(/\?.*$/, '').replace(/^\//, ''))), scene, opts);
    },
  };
});

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

const COPIES: EnvCopy[] = ['env.conifer.spruce', 'env.broadleaf.oak', 'env.shrub.laurel'].map((model, i) => ({ model, x: i * 12, y: 0, z: 0, yaw: 0, scale: 1 }));

const settle = () => new Promise((r) => setTimeout(r, 20));

/** What a scene still holds: its per-frame ticks, its end-of-scene handles, the materials that follow its grade, the pictures loaded. */
function held(s: Scene): Record<string, number> {
  return {
    ticks: s.onBeforeRenderObservable.observers.length,
    ends: s.onDisposeObservable.observers.length,
    grade: s.imageProcessingConfiguration.onUpdateParameters.observers.length,
    // (Still in use: the headless engine never takes a released one off its list.)
    pictures: s.getEngine().getLoadedTexturesCache().filter((t) => (t as unknown as { _references: number })._references > 0).length,
    meshes: s.meshes.length,
    materials: s.materials.length,
  };
}

/** A scene that has had one scatter already: what is made once a scene (the grass's bend field) is there. */
async function used(): Promise<Scene> {
  const engine = new NullEngine();
  engines.push(engine);
  const s = new Scene(engine);
  const first = new EnvScatter(s, { prefix: 'first' });
  await first.set(COPIES.slice(0, 1));
  first.dispose();
  // (Babylon lets observers go a moment after they are removed.)
  await settle();
  return s;
}

/** MapMaker's scene never ends: every edge stroke or undo by a forest makes its scatter anew. */
describe('a scatter of trees taken down', () => {
  it('leaves nothing behind in its scene', async () => {
    const s = await used();
    const before = held(s);
    for (let i = 0; i < 3; i++) {
      const sc = new EnvScatter(s, { prefix: 'again' });
      await sc.set(COPIES);
      expect(sc.stats()!.copies).toBe(COPIES.length);
      sc.dispose();
    }
    await settle();
    expect(held(s)).toEqual(before);
  });

  it('says so when none of its files could be loaded', async () => {
    const s = await used();
    const sc = new EnvScatter(s, { prefix: 'again' });
    expect(sc.bare).toBe(false);
    refused = true;
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await sc.set(COPIES).finally(() => (refused = false));
    expect(sc.bare).toBe(true);
    const next = new EnvScatter(s, { prefix: 'next' });
    await next.set(COPIES);
    expect(next.bare).toBe(false);
  });

  it('leaves nothing behind when it goes while its files still load', async () => {
    const s = await used();
    const before = held(s);
    const sc = new EnvScatter(s, { prefix: 'early' });
    const loading = sc.set(COPIES);
    // (Its code is a lazy import: gone only once the files are asked for.)
    await vi.waitFor(() => expect((sc as unknown as { env: unknown }).env).not.toBeNull());
    sc.dispose();
    await loading;
    // The files themselves come in after it went.
    await vi.waitFor(() => expect(held(s)).toEqual(before), { timeout: 4000 });
  });

  it('keeps its far stand-ins\' pictures while it stands', async () => {
    const s = await used();
    const before = held(s).pictures!;
    const sc = new EnvScatter(s, { prefix: 'far', farOnly: true });
    await sc.set(COPIES);
    expect(held(s).pictures!).toBeGreaterThan(before);
    const own = s.materials.filter((m) => m.name.startsWith('env_env.impostor')).map((m) => (m as unknown as { albedoTexture: { getInternalTexture(): unknown } | null }).albedoTexture);
    expect(own.length).toBeGreaterThan(0);
    for (const t of own) expect(t?.getInternalTexture()).toBeTruthy();
    sc.dispose();
  });
});
