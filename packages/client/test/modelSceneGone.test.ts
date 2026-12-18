import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { AssetContainer } from '@babylonjs/core/assetContainer';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';

/**
 * A copy asked for while its scene is (or goes) away makes nothing live in the dead scene: what it hands back is already
 * disposed (no rejection for its caller to catch, nothing registered after shutdown); in a live scene it is the model.
 */
let release: (() => void) | null = null;
vi.mock('@babylonjs/core/Loading/sceneLoader', async (orig) => ({
  ...((await orig()) as object),
  LoadAssetContainerAsync: async (_url: string, scene: Scene) => {
    const c = new AssetContainer(scene);
    const box = CreateBox('box', { size: 1 }, scene);
    scene.removeMesh(box);
    c.meshes.push(box);
    await new Promise<void>((r) => (release = r));
    return c;
  },
}));
const { ModelLibrary } = await import('../src/content/models.ts');

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});
function setup() {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  return { scene, models: new ModelLibrary(scene) };
}
const turns = async () => {
  for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0));
};
const live = (scene: Scene, name: string) => scene.transformNodes.filter((n) => n.name.startsWith(name) && !n.isDisposed());

describe('ModelLibrary copies and a scene that went', () => {
  it('in a live scene: the model under its root (the control)', async () => {
    const { scene, models } = setup();
    const p = models.instantiate('props/crate.glb', 'copy');
    await turns();
    release!();
    const node = await p;
    expect(node.isDisposed()).toBe(false);
    expect(node.getChildMeshes().length).toBe(1);
  });

  for (const kind of ['instantiate', 'instantiateStatic', 'instantiateWhole'] as const) {
    it(`${kind}: a file still loading when the scene goes makes nothing live there`, async () => {
      const { scene, models } = setup();
      const p = models[kind]('props/crate.glb', 'copy', ...([] as []));
      await turns();
      scene.dispose();
      release!();
      const node = await p;
      // (Before: a new, live, empty root in the disposed scene.)
      expect(node.isDisposed()).toBe(true);
      expect(live(scene, 'copy')).toEqual([]);
    });
  }

  it('a file already in, copied after the scene went, makes nothing live there', async () => {
    const { scene, models } = setup();
    const first = models.instantiate('props/crate.glb', 'first');
    await turns();
    release!();
    await first;
    scene.dispose();
    const node = await models.instantiate('props/crate.glb', 'copy');
    expect(node.isDisposed()).toBe(true);
    expect(live(scene, 'copy')).toEqual([]);
  });
});
