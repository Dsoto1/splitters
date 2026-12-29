import type { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { SkirtArrays } from '../levelDrawing.ts';
import { shadowProxyMaterial } from './shadowProxy.ts';

/** A level's skirts (sunSkirts.ts) as a mesh only the shadow map draws (atmosphere.ts sorts it in with the level); null when there are none. `like`: a level mesh, for which winding is its front. */
export function sunSkirtMesh(scene: Scene, s: SkirtArrays, name: string, like: Mesh): Mesh | null {
  if (!s.indices.length) return null;
  const mesh = new Mesh(name, scene);
  const vd = new VertexData();
  vd.positions = s.positions;
  vd.normals = s.normals;
  vd.indices = s.indices;
  vd.applyToMesh(mesh);
  const front = (like.material as { _getEffectiveOrientation?: (mesh: Mesh) => number } | null)?._getEffectiveOrientation?.(like) ?? 0;
  mesh.material = shadowProxyMaterial(scene, 'cull', front);
  mesh.isPickable = false;
  mesh.layerMask = 0;
  mesh.freezeWorldMatrix();
  mesh.metadata = { shadowOnly: true };
  return mesh;
}
