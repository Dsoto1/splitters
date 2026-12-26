import type { Scene } from '@babylonjs/core/scene';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { Material } from '@babylonjs/core/Materials/material';

/**
 * What is new in a scene, told as it is added. Babylon announces a mesh or a material a task later (Scene.addMesh,
 * addMaterial: SetImmediate), so what a frame made and drew was drawn before anyone had heard of it: without shadows and
 * without the clouds' shade, in shaders of its own. On High that was a seventh of all shaders built, some of them in the
 * fight (docs/perf/2026-12-25-shaders-late). Whoever takes one only notes it: it is looked at before the next frame is
 * drawn, once it has its material, its parent and its marks.
 */
interface Takers {
  mesh: Set<(mesh: AbstractMesh) => void>;
  material: Set<(material: Material) => void>;
}
const watched = new WeakMap<Scene, Takers>();

function takersOf(scene: Scene): Takers {
  const known = watched.get(scene);
  if (known) return known;
  const takers: Takers = { mesh: new Set(), material: new Set() };
  watched.set(scene, takers);
  // (While a file loads into a container nothing is added; what hangs from a mesh comes through here by itself.)
  const addMesh = scene.addMesh.bind(scene);
  scene.addMesh = (mesh, recursive) => {
    const at = scene.meshes.length;
    addMesh(mesh, recursive);
    if (scene.meshes[at] === mesh) for (const take of takers.mesh) take(mesh);
  };
  const addMaterial = scene.addMaterial.bind(scene);
  scene.addMaterial = (material) => {
    const at = scene.materials.length;
    addMaterial(material);
    if (scene.materials[at] === material) for (const take of takers.material) take(material);
  };
  return takers;
}

/** `take` gets every mesh added to the scene from now on, until the returned end. */
export function onMeshMade(scene: Scene, take: (mesh: AbstractMesh) => void): () => void {
  const { mesh } = takersOf(scene);
  mesh.add(take);
  return () => void mesh.delete(take);
}

/** `take` gets every material added to the scene from now on, until the returned end. */
export function onMaterialMade(scene: Scene, take: (material: Material) => void): () => void {
  const { material } = takersOf(scene);
  material.add(take);
  return () => void material.delete(take);
}
