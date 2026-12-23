import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { EnvScatter } from '../src/environment/envScatter.ts';

// The species' files come from public/ on disk (the loader is handed their bytes).
const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
vi.mock('@babylonjs/core/Loading/sceneLoader', async (orig) => {
  const real = (await orig()) as typeof import('@babylonjs/core/Loading/sceneLoader');
  return {
    ...real,
    LoadAssetContainerAsync: async (src: string, scene: Scene, opts: object) => real.LoadAssetContainerAsync(new Uint8Array(readFileSync(PUBLIC + src.replace(/\?.*$/, '').replace(/^\//, ''))), scene, opts),
  };
});

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

/** Trees 300 m from the first player, and the views there are. */
async function forest(views: number) {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  const eyes = Array.from({ length: views }, (_, i) => new FreeCamera(`eye${i}`, new Vector3(0, 2, 0), scene));
  scene.activeCamera = eyes[0]!;
  scene.activeCameras = views > 1 ? eyes : [];
  const trees = new EnvScatter(scene, { prefix: 'border_tree' });
  await trees.set([0, 1, 2].map((i) => ({ model: 'env.broadleaf.oak', x: 300 + i * 6, y: 0, z: 0, yaw: 0, scale: 1 })));
  const frame = () => {
    for (const e of eyes) e.computeWorldMatrix(true);
    // (A camera's place in the world is taken when its view is worked out.)
    for (const e of eyes) e.getViewMatrix(true);
    scene.onBeforeRenderObservable.notifyObservers(scene);
  };
  /** The levels of detail drawn now, and whether any of them casts a shadow. */
  const drawn = () => {
    const on = scene.meshes.filter((m) => /^env_broadleaf\.oak.*_l\d/.test(m.name) && m.isEnabled());
    return { levels: [...new Set(on.map((m) => Number(/_l(\d)/.exec(m.name)![1])))].sort(), casts: on.some((m) => !(m.metadata as { castsNoShadow?: boolean } | null)?.castsNoShadow) };
  };
  return { eyes, frame, drawn };
}

describe('the trees outside a map in split screen', () => {
  it('are drawn in full, with their shadows, for a second player who stands by them', async () => {
    const f = await forest(2);
    f.frame();
    const far = f.drawn();
    expect(far.casts).toBe(false);
    f.eyes[1]!.position.set(300, 2, 5);
    f.frame();
    expect(f.drawn()).toEqual({ levels: [0], casts: true });
    // Gone again: the far stand-ins are back.
    f.eyes[1]!.position.set(0, 2, 0);
    f.frame();
    expect(f.drawn()).toEqual(far);
  });

  it('follow the one player there is', async () => {
    const f = await forest(1);
    f.frame();
    expect(f.drawn().casts).toBe(false);
    f.eyes[0]!.position.set(300, 2, 5);
    f.frame();
    expect(f.drawn()).toEqual({ levels: [0], casts: true });
  });
});
