import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { FINISH_GUNS, GUN_GLASS } from '@tiletrigger/shared/gunPieceSeats';
import { attachPieces } from '../src/game/gunPieces.ts';

/** A painted gun shares its own gun's pictures: the paint's material brings none that stay when it goes (lane A's find, 28 December). */
describe("a painted gun's pictures", () => {
  const engines: NullEngine[] = [];
  afterEach(() => engines.splice(0).forEach((e) => e.dispose()));

  function gun(weapon = Object.keys(FINISH_GUNS)[0]!) {
    const engine = new NullEngine();
    engines.push(engine);
    const scene = new Scene(engine);
    const picture = () => RawTexture.CreateRGBATexture(new Uint8Array(4), 1, 1, scene);
    const mat = new PBRMaterial('gun', scene);
    mat.albedoTexture = picture();
    mat.bumpTexture = picture();
    mat.metallicTexture = picture();
    const root = new TransformNode('gun', scene);
    const mesh = CreateBox('body', { size: 1 }, scene);
    mesh.parent = root;
    mesh.material = mat;
    const paint = (finish: string) => attachPieces(root, weapon, true, { finish }, () => Promise.reject(new Error('no model needed')));
    return { scene, mat, mesh, paint };
  }

  it('are the gun\'s own, and none is left when the gun goes', async () => {
    const { scene, mat, paint } = gun();
    await paint('sand'); // (The shared pattern and the engine's own light table come with the first finish and stay.)
    const before = scene.textures.length;
    await paint('forest');
    const painted = scene.materials.find((m) => m.name === 'gun_forest') as PBRMaterial;
    expect(painted.albedoTexture).toBe(mat.albedoTexture);
    expect(painted.bumpTexture).toBe(mat.bumpTexture);
    expect(painted.metallicTexture).toBe(mat.metallicTexture);
    expect(scene.textures.length).toBe(before);
    mat.dispose(true, true);
    expect(scene.materials.filter((m) => m.name.startsWith('gun'))).toEqual([]);
    expect(scene.textures.length).toBe(before - 3);
  });

  it("leave the gun's own lenses alone, on the mirrored and scaled mesh the loader makes", async () => {
    const weapon = 'core.blaster_x42';
    const { scene, mesh, paint } = gun(weapon);
    mesh.scaling.set(-0.36, 0.36, 0.36);
    await paint('sand');
    const plugin = scene.materials.find((m) => m.name === 'gun_sand')!.pluginManager!.getPlugin('GunFinish') as unknown as { glass: { at: number[]; half: number[]; round?: boolean }[] };
    const lens = GUN_GLASS[weapon]!;
    expect(plugin.glass.length).toBe(lens.length);
    lens.forEach((g, i) => {
      const own = plugin.glass[i]!;
      expect(own.round).toBe(true);
      [-1, 1, 1].forEach((sign, k) => {
        expect(own.at[k]).toBeCloseTo((sign * g.at[k]!) / 0.36, 5);
        expect(own.half[k]).toBeCloseTo(g.half[k]! / 0.36, 5);
      });
    });
  });
});
