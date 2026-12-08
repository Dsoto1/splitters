import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { MultiMaterial } from '@babylonjs/core/Materials/multiMaterial';
import { SubMesh } from '@babylonjs/core/Meshes/subMesh';
import '@babylonjs/core/Meshes/instancedMesh';
import { Constants } from '@babylonjs/core/Engines/constants';
import type { Material } from '@babylonjs/core/Materials/material';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { installMaterialWalk, walks, wholeWalk } from '../src/content/freshMaterials.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

function scene(): Scene {
  installMaterialWalk();
  const engine = new NullEngine();
  engines.push(engine);
  const s = new Scene(engine);
  new FreeCamera('cam', new Vector3(0, 2, -10), s).setTarget(Vector3.Zero());
  new HemisphericLight('sun', new Vector3(0, 1, 0), s);
  return s;
}

/** The defines a dirty mark reaches: through the patched walk, and through Babylon's walk over every mesh. */
function marked(mat: Material): { patched: Set<unknown>; whole: Set<unknown> } {
  const patched = new Set<unknown>();
  const whole = new Set<unknown>();
  (mat as unknown as { _markAllSubMeshesAsDirty(f: (d: unknown) => void): void })._markAllSubMeshesAsDirty((d) => patched.add(d));
  wholeWalk(mat, (d) => whole.add(d));
  return { patched, whole };
}

describe('a material dirty mark walks only its own meshes (big battles step 3)', () => {
  it('marks exactly the submeshes Babylon’s whole-scene walk marks, in every way a material reaches a mesh', () => {
    const s = scene();
    const mats: Material[] = [];
    const std = (n: string): StandardMaterial => {
      const m = new StandardMaterial(n, s);
      mats.push(m);
      return m;
    };
    // Plenty of unrelated meshes (the map), each with its own material.
    for (let i = 0; i < 60; i++) {
      const b = CreateBox(`level${i}`, { size: 1 }, s);
      b.position.set((i % 10) * 1.5 - 7, 0, Math.floor(i / 10) * 1.5);
      b.material = std(`levelMat${i}`);
    }
    // One material on many meshes, some of them clones, with instances (one mirrored: drawn as a mesh of its own).
    const shared = std('shared');
    const src = CreateBox('src', { size: 1 }, s);
    src.material = shared;
    const clone = src.clone('clone') as Mesh;
    clone.position.x = 2;
    const inst = src.createInstance('inst');
    inst.position.x = -2;
    const mirrored = src.createInstance('mirrored');
    mirrored.scaling.x = -1;
    // Moved from one mesh to another (the first mesh's entry is left empty in the map).
    const moving = std('moving');
    const a = CreatePlane('a', { size: 1 }, s);
    const b = CreatePlane('b', { size: 1 }, s);
    a.material = moving;
    // A multi-material and its subs.
    const sub1 = std('sub1');
    const sub2 = new PBRMaterial('sub2', s);
    mats.push(sub2);
    const multi = new MultiMaterial('multi', s);
    multi.subMaterials.push(sub1, sub2);
    mats.push(multi);
    const split = CreateBox('split', { size: 1 }, s);
    split.subMeshes = [];
    const verts = split.getTotalVertices();
    new SubMesh(0, 0, verts, 0, 18, split);
    new SubMesh(1, 0, verts, 18, 18, split);
    split.material = multi;
    // A material for one render pass only.
    const pass = std('passOnly');
    const passMesh = CreateBox('passMesh', { size: 1 }, s);
    passMesh.material = std('passMeshMat');
    // No material: the scene's default.
    CreateBox('bare', { size: 1 }, s);
    // A material on nothing yet.
    const fresh = std('fresh');

    s.render();
    b.material = moving;
    passMesh.setMaterialForRenderPass(s.getEngine().currentRenderPassId, pass);
    s.render();
    // A mesh gone: its entry stays in the material's map, empty.
    clone.dispose();
    s.render();
    mats.push(s.defaultMaterial);

    let reached = 0;
    for (const m of mats) {
      const { patched, whole } = marked(m);
      expect([...patched], m.name).toEqual([...whole]);
      reached += whole.size;
    }
    // (The comparison is not empty: the drawn meshes' defines are reached.)
    expect(reached).toBeGreaterThan(60);
    expect(marked(fresh).whole.size).toBe(0);
    // The disposed clone's empty entry is let go by the walk.
    expect(Object.keys((shared as unknown as { meshMap: object }).meshMap)).not.toContain(String(clone.uniqueId));
    expect(marked(pass).whole.size).toBeGreaterThan(0);
    expect(marked(sub2).whole.size).toBeGreaterThan(0);
    expect(marked(inst.sourceMesh.material!).whole.size).toBeGreaterThanOrEqual(2);
  });

  it('looks at a handful of meshes, not the scene, for a material on a few', () => {
    const s = scene();
    for (let i = 0; i < 200; i++) {
      const b = CreateBox(`level${i}`, { size: 1 }, s);
      b.material = new StandardMaterial(`m${i}`, s);
    }
    const flash = new StandardMaterial('flash', s);
    const plane = CreatePlane('flashPlane', { size: 1 }, s);
    plane.material = flash;
    s.render();
    const before = { ...walks() };
    flash.alphaMode = Constants.ALPHA_ADD;
    flash.backFaceCulling = false;
    flash.emissiveColor = new Color3(1, 0.8, 0.6);
    flash.disableLighting = true;
    const after = walks();
    expect(after.mapped - before.mapped).toBeGreaterThanOrEqual(3);
    expect(after.whole - before.whole).toBe(0);
    // Each mark looked at the plane's entry only, not 200 meshes.
    expect(after.meshes - before.meshes).toBe(after.mapped - before.mapped);
  });

  it('still reaches the drawn mesh: a changed mode is drawn with', () => {
    const s = scene();
    const mat = new StandardMaterial('m', s);
    const box = CreateBox('box', { size: 1 }, s);
    box.material = mat;
    s.render();
    const defines = box.subMeshes[0]!.materialDefines as unknown as { isDirty: boolean };
    expect(defines.isDirty).toBe(false);
    mat.disableLighting = true;
    expect(defines.isDirty).toBe(true);
  });
});
