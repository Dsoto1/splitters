import type { Matrix } from '@babylonjs/core/Maths/math.vector';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Meshes/thinInstanceMesh';

/**
 * Draw a model file's mesh at each of `places`: thin copies, one draw however many, the mesh's own transform (`base`)
 * first and then each place's. The copies' buffer lives on the geometry, so a mesh whose geometry others draw too needs
 * `makeGeometryUnique` before.
 *
 * A model file's transform mirrors the mesh (glTF's axes run the other way). The engine turns the faces of a mirrored
 * mesh, but it looks at the mesh's own transform alone, never at its copies', and that is cleared here. So the mesh's
 * side is turned with it; else every copy shows its back: no sun on a two-sided face, pitch black under the ambient
 * shading (High), and only the insides of one-sided ones. Returns the copies' matrices, as the mesh holds them.
 */
export function thinCopies(mesh: Mesh, places: readonly Matrix[], base: Matrix = mesh.computeWorldMatrix(true).clone()): Float32Array {
  mesh.parent = null;
  mesh.position.setAll(0);
  mesh.rotationQuaternion = null;
  mesh.rotation.setAll(0);
  mesh.scaling.setAll(1);
  if (base.determinant() < 0) mesh.sideOrientation = mesh.sideOrientation === 0 ? 1 : 0;
  const buf = new Float32Array(places.length * 16);
  places.forEach((at, i) => base.multiply(at).copyToArray(buf, i * 16));
  mesh.thinInstanceSetBuffer('matrix', buf, 16, true);
  mesh.thinInstanceRefreshBoundingInfo(false);
  mesh.isPickable = false;
  return buf;
}
