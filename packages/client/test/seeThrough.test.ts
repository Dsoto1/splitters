import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { seeThrough, solidOf } from '../src/game/seeThrough.ts';

/** LOW-GHOST-GUN: the blended copy had a blank reflection of its own, never ready, so on Low the gun wasn't drawn. */
describe('a see-through mesh', () => {
  const engines: NullEngine[] = [];
  afterEach(() => engines.splice(0).forEach((e) => e.dispose()));

  function gun() {
    const engine = new NullEngine();
    engines.push(engine);
    const scene = new Scene(engine);
    const picture = () => RawTexture.CreateRGBATexture(new Uint8Array(4), 1, 1, scene);
    const mat = new PBRMaterial('gun', scene);
    [mat.albedoTexture, mat.bumpTexture, mat.metallicTexture, mat.reflectionTexture] = [picture(), picture(), picture(), picture()];
    mat.transparencyMode = 0;
    const mesh = CreateBox('body', { size: 1 }, scene);
    mesh.material = mat;
    return { scene, mat, mesh };
  }

  it('is drawn with the one reflection all guns share, no blank copy of it', () => {
    const { scene, mat, mesh } = gun();
    const before = new Set(scene.textures);
    seeThrough(mesh, true);
    const ghost = mesh.material as PBRMaterial;
    expect(ghost).not.toBe(mat);
    expect(ghost.transparencyMode).toBe(2);
    expect(ghost.reflectionTexture).toBe(mat.reflectionTexture);
    const held = ghost.getActiveTextures();
    expect(scene.textures.filter((t) => !before.has(t) && !held.includes(t)).length).toBe(0);
  });

  it('keeps its pictures when its own material changes one for a sharper', () => {
    const { mat, mesh } = gun();
    seeThrough(mesh, true);
    const ghost = mesh.material as PBRMaterial, old = mat.albedoTexture!;
    mat.albedoTexture = null;
    old.dispose();
    expect(ghost.albedoTexture!.getInternalTexture()).not.toBeNull();
  });

  it('is its own again once solid, one copy kept however often, and none left when its material goes', () => {
    const { scene, mat, mesh } = gun();
    const [materials, textures] = [scene.materials.length, scene.textures.length];
    for (let i = 0; i < 3; i++) {
      seeThrough(mesh, true);
      expect(solidOf(mesh.material!)).toBe(mat);
      seeThrough(mesh, false);
      expect(mesh.material).toBe(mat);
    }
    expect(scene.materials.length).toBe(materials + 1);
    mat.dispose(false, false);
    expect(scene.materials.length).toBe(materials - 1);
    expect(scene.textures.length).toBe(textures);
  });
});
