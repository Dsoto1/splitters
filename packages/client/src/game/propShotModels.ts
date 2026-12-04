import type { AssetContainer } from '@babylonjs/core/assetContainer';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { offerPropMesh } from './propShotMeshes.ts';

/**
 * A prop or kit model the renderer just loaded (content/models.ts setModelLoadedHook; `path` relative to the public
 * folder): its level-0 triangles in its frame as drawn (Babylon's import mirrors glTF, as the game draws it; the
 * lighter levels already taken out), for bullets' shot shapes (game/propShotMeshes.ts). The match installs it
 * (session.ts), so the menu's bundle carries none of this.
 */
export function offerPropModel(path: string, container: AssetContainer): void {
  if (!/^(props|kit)\//.test(path)) return;
  const positions: number[] = [];
  const indices: number[] = [];
  try {
    for (const m of container.meshes) {
      if (!(m instanceof Mesh) || !m.getTotalVertices() || !m.getIndices()) continue;
      m.computeWorldMatrix(true);
      const d = VertexData.ExtractFromMesh(m, true, true);
      d.transform(m.getWorldMatrix());
      if (!d.positions || !d.indices) continue;
      const first = positions.length / 3;
      for (const p of d.positions) positions.push(p);
      for (const i of d.indices) indices.push(first + i);
    }
  } catch {
    return;
  }
  if (indices.length >= 3) offerPropMesh(path, { positions: new Float32Array(positions), indices: new Uint32Array(indices) });
}
