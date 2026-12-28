/**
 * The Exploding Sheep's size: every one of a match is measured alike (content/models.ts, `skinbounds`). Its hidden
 * original once trotted on while it was copied: the first sheep of a match came out 0.44 m tall and the later ones about
 * 0.72 m, each a little different. What it hits and blasts is the simulation's own (content/throwables.json), not this.
 */
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Scene } from '@babylonjs/core/scene';

vi.mock('@babylonjs/core/Loading/sceneLoader', async (orig) => {
  const real = await orig<typeof import('@babylonjs/core/Loading/sceneLoader')>();
  const read = (src: string) => new Uint8Array(readFileSync(new URL(`../public/models/${/guns\/[\w-]+\.glb/.exec(src)![0]}`, import.meta.url)));
  return { ...real, LoadAssetContainerAsync: (src: string, scene: Scene, opts: object) => real.LoadAssetContainerAsync(read(src), scene, opts) };
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

/** Three sheep made one after the other, pictures drawn in between: how much each is scaled and lifted. */
async function sheep(search: string): Promise<string[]> {
  vi.resetModules();
  vi.stubGlobal('location', { search, href: `http://localhost/${search}` });
  await import('../src/content/gltf.ts');
  const { NullEngine } = await import('@babylonjs/core/Engines/nullEngine');
  const { Scene: SceneOf } = await import('@babylonjs/core/scene');
  const { FreeCamera } = await import('@babylonjs/core/Cameras/freeCamera');
  const { Vector3 } = await import('@babylonjs/core/Maths/math.vector');
  await import('@babylonjs/core/Animations/animatable');
  const { ModelLibrary } = await import('../src/content/models.ts');
  const engine = new NullEngine();
  const scene = new SceneOf(engine);
  new FreeCamera('c', new Vector3(0, 0, -5), scene);
  scene.useConstantAnimationDeltaTime = true;
  const models = new ModelLibrary(scene);
  const out: string[] = [];
  for (let i = 0; i < 3; i++) {
    await models.instantiate('guns/sheep.glb', `thrown_${i}`);
    const fit = scene.getTransformNodeByName(`thrown_${i}_fit`)!;
    out.push(`${fit.scaling.x.toFixed(4)} ${fit.position.y.toFixed(5)}`);
    for (let k = 0; k < 7; k++) scene.render();
  }
  engine.dispose();
  return out;
}

describe('the Exploding Sheep', () => {
  it('the first of a match and the ones after it get the same measure', async () => {
    const all = await sheep('');
    expect(new Set(all).size).toBe(1);
  }, 60000);

  it('(without the mend they do not: the case above would show it)', async () => {
    const all = await sheep('?perfoff=skinbounds');
    expect(all[1]).not.toBe(all[0]);
  }, 60000);
});
