import type { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import type { AssetContainer } from '@babylonjs/core/assetContainer';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { otherLoad } from '../content/loadOrder.ts';
import { freeIfSceneGone } from '../content/sceneGone.ts';
import '../content/gltf.ts';
import { GLB, versioned } from '../assetUrl.ts';
import { ENV_LOOK_KIND, ENV_WIND_KIND, rockMaterial, type EnvMaterials } from './envMaterials.ts';

/** One part of a level of detail: its geometry in the species' own (game) space, wind weights and material. */
export interface EnvPart {
  material: string;
  data: VertexData;
  wind: Float32Array | null;
  sideOrientation: number;
  /** The GLB's own picture (the crossed-card stand-in's). */
  texture: BaseTexture | null;
}

/** A species variant's levels of detail, nearest first: where each starts (m) and its parts. */
export interface EnvModel {
  levels: { distance: number; crossed: boolean; parts: EnvPart[] }[];
  triangles: number[];
  /** Frees what is left of the file, its stand-in's picture, once nothing draws it (else it goes with the scene). */
  dispose(): void;
}

/**
 * Read a generated environment model (tools/content/environment.mjs): level 0 is the plain node, lighter levels
 * carry glTF extras { lod, distance } and the far stand-in { crossed }. Geometry is taken out in the model's space
 * (the importer's mirror baked in, so it is game space: what the collision shapes use).
 */
export async function loadEnvModel(scene: Scene, file: string): Promise<EnvModel> {
  // (Waiting behind the characters' files: one whose turn comes after the scene went loads nothing and never settles.)
  const container: AssetContainer = await otherLoad(scene, () => (scene.isDisposed ? new Promise<AssetContainer>(() => {}) : LoadAssetContainerAsync(versioned(`${import.meta.env.BASE_URL}${file}`), scene, GLB)), 0).then(freeIfSceneGone(scene));
  const byLevel = new Map<number, { distance: number; crossed: boolean; parts: EnvPart[] }>();
  for (const m of container.meshes) {
    if (!(m instanceof Mesh) || !m.getTotalVertices()) continue;
    const extras = (m.metadata?.gltf?.extras ?? m.parent?.metadata?.gltf?.extras) as { lod?: number; distance?: number; crossed?: boolean } | undefined;
    const lod = extras?.lod ?? 0;
    let level = byLevel.get(lod);
    if (!level) byLevel.set(lod, (level = { distance: extras?.distance ?? 0, crossed: !!extras?.crossed, parts: [] }));
    m.computeWorldMatrix(true);
    const data = VertexData.ExtractFromMesh(m, true, true);
    data.transform(m.getWorldMatrix());
    const uv2 = m.getVerticesData(VertexBuffer.UV2Kind);
    const material = m.material?.name ?? 'env.bark';
    const tex = (m.material as { albedoTexture?: BaseTexture | null } | null)?.albedoTexture ?? null;
    level.parts.push({ material, data, wind: uv2 ? Float32Array.from(uv2) : null, sideOrientation: m.sideOrientation, texture: tex });
  }
  // The container's own meshes and materials are no longer needed (its textures are, for the stand-in). The materials
  // follow the scene's grade: left alone they would hold the whole file for as long as the scene lives.
  for (const m of container.meshes.splice(0)) m.dispose(false, false);
  for (const m of container.materials.splice(0)) m.dispose(false, false);
  const levels = [...byLevel.entries()].sort((a, b) => a[0] - b[0]).map(([, l]) => l);
  return { levels, triangles: levels.map((l) => l.parts.reduce((n, p) => n + (p.data.indices?.length ?? 0) / 3, 0)), dispose: () => container.dispose() };
}

/**
 * A hidden template mesh for one part, with its material and wind weights, ready to clone per batch. `looks`: the
 * same part of the species' other looks of this shape (environment/envLooks.ts), their colours carried as
 * `envLook1`… for the looks material. `fade`: drawn with the fading material (the ground's plants, foliage.ts), its
 * copies carrying `envFade`.
 */
export function partMesh(scene: Scene, name: string, part: EnvPart, materials: EnvMaterials, looks: readonly EnvPart[] = [], fade = false): Mesh {
  const mesh = new Mesh(name, scene);
  part.data.applyToMesh(mesh, false);
  if (part.wind) mesh.setVerticesData(ENV_WIND_KIND, part.wind, false, 2);
  const verts = (part.data.positions?.length ?? 0) / 3;
  // Colours come as 3 or 4 numbers a vertex (the shader reads a vec4; a missing alpha is 1).
  looks.forEach((l, i) => mesh.setVerticesData(`${ENV_LOOK_KIND}${i + 1}`, Float32Array.from(l.data.colors!), false, verts ? l.data.colors!.length / verts : 4));
  mesh.sideOrientation = part.sideOrientation;
  mesh.material = materials.get(rockMaterial(part.material, part.data.positions), part.texture, looks.length, fade);
  mesh.isPickable = false;
  mesh.setEnabled(false);
  // Never drawn (only cloned): not a shadow caster either (the shadow list and its count leave it out).
  mesh.metadata = { castsNoShadow: true, envTemplate: true };
  return mesh;
}
