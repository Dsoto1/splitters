import type { AssetContainer } from '@babylonjs/core/assetContainer';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { flameMaterials } from '@tiletrigger/shared';
import { offerPropMesh } from './propShotMeshes.ts';
import type { ModelLibrary } from '../content/models.ts';

/**
 * Bullets' shot shapes take each prop and kit model the match's renderer loads, from that load (no fetch of their
 * own): the session taps its ModelLibrary's `load` here, so the menu's bundle carries none of this. The model is
 * offered once its load is done (its lighter levels already taken out by takeLods), before any copy is made of it.
 */
export function tapPropModels(models: ModelLibrary): void {
  const load = models.load.bind(models);
  const seen = new Set<string>();
  models.load = (path: string, soon = false) => {
    const p = load(path, soon);
    if (!seen.has(path) && /^(props|kit)\//.test(path)) {
      seen.add(path);
      // (A failed load is forgotten, as ModelLibrary forgets it: the next ask's load is tapped again.)
      p.then((c) => offerPropModel(path, c), () => seen.delete(path));
    }
    return p;
  };
}

/**
 * A prop or kit model the renderer loaded (`path` relative to the public folder): its level-0 triangles in its frame
 * as drawn (Babylon's import mirrors glTF, as the game draws it), for bullets' shot shapes (game/propShotMeshes.ts), without its
 * open flame, as a server reads it (shared `flameMaterials`).
 */
function offerPropModel(path: string, container: AssetContainer): void {
  if (!/^(props|kit)\//.test(path)) return;
  const positions: number[] = [];
  const indices: number[] = [];
  const flame = flameMaterials(path);
  try {
    for (const m of container.meshes) {
      if (!(m instanceof Mesh) || !m.getTotalVertices() || !m.getIndices()) continue;
      if (m.material && flame.includes(m.material.name)) continue;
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
