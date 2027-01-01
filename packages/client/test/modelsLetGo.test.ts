import { afterEach, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { AssetContainer } from '@babylonjs/core/assetContainer';
import { Scene } from '@babylonjs/core/scene';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { ModelLibrary } from '../src/content/models.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

/** A library whose files are made here: each a box of two materials with a picture of its own. `asked`: the files loaded. */
function library() {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  // (A scene's first such material brings the light table all of them share, which stays.)
  new PBRMaterial('first', scene).dispose();
  const models = new ModelLibrary(scene);
  const asked: string[] = [];
  (models as unknown as { own: (path: string) => Promise<AssetContainer> }).own = async (path) => {
    asked.push(path);
    const c = new AssetContainer(scene);
    for (const part of ['wood', 'metal']) {
      const m = CreateBox(`${path}_${part}`, { size: 1 }, scene);
      const mat = new PBRMaterial(`${path}_${part}`, scene);
      const picture = RawTexture.CreateRGBATexture(new Uint8Array(16), 2, 2, scene);
      mat.albedoTexture = picture;
      m.material = mat;
      c.meshes.push(m);
      c.materials.push(mat);
      c.geometries.push(m.geometry!);
      c.textures.push(picture);
    }
    c.removeAllFromScene();
    return c;
  };
  const held = () => ({ meshes: scene.meshes.length, materials: scene.materials.length, textures: scene.textures.length, geometries: scene.geometries.length, nodes: scene.transformNodes.length });
  return { models, asked, held };
}

it('lets every loaded model go, pictures and merged copies included, and loads one again when it is asked for', async () => {
  const { models, asked, held } = library();
  const before = held();
  const copies = [await models.instantiate('props/a.glb', 'one'), await models.instantiateStatic('props/a.glb', 'two'), await models.instantiateWhole('props/b.glb', 'three')];
  expect(asked).toEqual(['props/a.glb', 'props/b.glb']);
  expect(held().meshes).toBeGreaterThan(before.meshes + 4);
  for (const c of copies) c.dispose();
  // The copies are gone, what they were made from isn't.
  expect(held().meshes).toBeGreaterThan(before.meshes);

  const container = await models.load('props/a.glb');
  models.clear();
  await new Promise((r) => setTimeout(r, 0));
  expect(held()).toEqual(before);
  expect([container.meshes.length, container.materials.length, container.textures.length]).toEqual([0, 0, 0]);

  const again = await models.instantiateStatic('props/a.glb', 'again');
  expect(asked).toEqual(['props/a.glb', 'props/b.glb', 'props/a.glb']);
  expect(again.getChildMeshes().length).toBe(2);
});

it('a model still coming in when all are let go is let go when it is there', async () => {
  const { models, held } = library();
  const before = held();
  const late = models.load('props/late.glb');
  models.clear();
  const c = await late;
  await new Promise((r) => setTimeout(r, 0));
  expect(c.meshes.length).toBe(0);
  expect(held()).toEqual(before);
});
