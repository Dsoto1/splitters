import type { Scene } from '@babylonjs/core/scene';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { Mesh } from '@babylonjs/core/Meshes/mesh';

/**
 * While a match loads, the scene asks every mesh whether its shaders are built (scene.isReady), and being asked is what
 * builds them. Babylon asks each mesh as it stands at that moment. An effect with no particle out yet, a batch of trees
 * with none at that distance, the hidden template it is copied from and a shape that only casts a shadow then got a
 * shader nobody ever sees, a quarter of all the loading screen built, and the one play needs came when it was first
 * drawn, in the fight (docs/perf/2026-12-25-shaders-late).
 *
 * From here on this scene asks each mesh as play draws it:
 * - one drawn by thin instances, or a template such ones are copied from, with none out: as if one were;
 * - a shape no camera draws, there for a light's shadows: for its shadow's shader alone;
 * - what play draws in two ways, for both (`Asking`).
 * Everything else as before, hidden plain meshes too (a muzzle flash is shown from one frame to the next).
 */
export function askAsDrawn(scene: Scene, o: Asking = {}): void {
  const ask = scene.isReady.bind(scene);
  scene.isReady = (checkRenderTargets?: boolean): boolean => {
    o.dress?.();
    const all = scene.meshes;
    const asked: AbstractMesh[] = [];
    const lent: Mesh[] = [];
    let before: AbstractMesh[] = asked;
    let shadows = true;
    try {
      for (const mesh of all) {
        // (Lent for the whole asking, not mesh by mesh: the depth map's own question comes after the mesh's.)
        if (waitsForInstances(mesh)) {
          mesh.forcedInstanceCount = 1;
          lent.push(mesh);
        }
        const cast = mesh.layerMask === 0 && mesh instanceof Mesh ? shadowReady(mesh) : null;
        if (cast === null) asked.push(mesh);
        else shadows &&= cast;
      }
      before = asked.slice();
      scene.meshes = asked;
      const ready = ask(checkRenderTargets) && shadows;
      const batched = batchedReady(o.batched);
      return otherWayReady(o.stretched, o.sharper) && batched && ready;
    } finally {
      for (const mesh of lent) mesh.forcedInstanceCount = 0;
      scene.meshes = all;
      cameAndWent(all, before, asked);
    }
  };
}

/** What the scene's owner adds to the asking. */
export interface Asking {
  /** First, what the next frame would do with meshes that have only just come in (a body catches shadows: another shader). */
  dress?: () => void;
  /** Meshes drawn as they stand now, and one of a batch later (a gun in a hand lies there as a pickup): asked for both. */
  batched?: ReadonlySet<Mesh>;
  /**
   * Meshes stretched as they stand now, and not later (your gun, at the hip and at full aim): asked for both. One set
   * `true` is stretched in play even if it isn't now (nothing in your hands yet, so no lens: a match that starts in the
   * plane), and is asked for both then too.
   */
  stretched?: ReadonlyMap<Mesh, boolean>;
  /**
   * Those of them whose sharper copy (Medium, High: your own hands') may have more points than 16 bits count: Babylon
   * writes that into its shader, though only WebGPU reads it, so the copy needs one of its own. Asked for that way too.
   */
  sharper?: ReadonlySet<Mesh>;
}

/**
 * A mesh's answer after something about it was changed for the question: a material that was ready in this frame
 * answers from memory, so it forgets that first.
 */
function askAfresh(mesh: Mesh): boolean {
  for (const sub of mesh.subMeshes) if (sub.materialDefines) sub.materialDefines._renderId = -1;
  return mesh.isReady(true);
}

function batchedReady(meshes: ReadonlySet<Mesh> | undefined): boolean {
  let ready = true;
  for (const mesh of meshes ?? []) {
    if (mesh.isDisposed() || mesh.hasThinInstances) continue;
    mesh.forcedInstanceCount = 1;
    try {
      ready = askAfresh(mesh) && ready;
    } finally {
      mesh.forcedInstanceCount = 0;
    }
  }
  return ready;
}

/** (Whether it is stretched, wider than high, is a line of its shader: the light's directions are worked out another way.) */
function otherWayReady(meshes: ReadonlyMap<Mesh, boolean> | undefined, sharper: ReadonlySet<Mesh> | undefined): boolean {
  let ready = true;
  for (const [mesh, inPlay] of meshes ?? []) {
    if (mesh.isDisposed()) continue;
    const now = mesh.nonUniformScaling;
    const both = now || inPlay;
    const other = () => {
      mesh._updateNonUniformScalingState(!now);
      try {
        return askAfresh(mesh);
      } finally {
        mesh._updateNonUniformScalingState(now);
      }
    };
    if (both) ready = other() && ready;
    const index = sharper?.has(mesh) ? mesh.geometry?.getIndexBuffer() : null;
    if (!index || index.is32Bits) continue;
    // (Only asked, never drawn so: the buffer is what it says it is again before anything draws.)
    index.is32Bits = true;
    mesh._markSubMeshesAsMiscDirty();
    try {
      ready = askAfresh(mesh) && ready;
      if (both) ready = other() && ready;
    } finally {
      index.is32Bits = false;
      mesh._markSubMeshesAsMiscDirty();
    }
  }
  return ready;
}

/**
 * Drawn by thin instances, none of them out at the moment: their matrices are among its buffers, or it is a template of
 * the woods or the ground's plants, whose batches are made as they are needed (environment/envModels.ts, foliage.ts).
 */
function waitsForInstances(mesh: AbstractMesh): mesh is Mesh {
  if (!(mesh instanceof Mesh) || mesh.hasThinInstances || mesh.instances.length) return false;
  return !!mesh.getVertexBuffer('world0') || !!(mesh.metadata as { envTemplate?: boolean } | null)?.envTemplate;
}

/** Whether the shadow's shaders of a mesh are built, as Mesh.isReady asks it; null if no light has it in its shadows. */
function shadowReady(mesh: Mesh): boolean | null {
  const engine = mesh.getEngine();
  const pass = engine.currentRenderPassId;
  const instanced = mesh.hasThinInstances || mesh.instances.length > 0;
  let ready: boolean | null = null;
  for (const light of mesh.lightSources)
    for (const generator of light.getShadowGenerators()?.values() ?? []) {
      const map = generator.getShadowMap();
      if (!map?.renderList?.includes(mesh)) continue;
      ready ??= true;
      for (const id of map.renderPassIds ?? [pass]) {
        engine.currentRenderPassId = id;
        for (const sub of mesh.subMeshes) if (!generator.isReady(sub, instanced, sub.getMaterial()?.needAlphaBlendingForMesh(mesh) ?? false)) ready = false;
      }
      engine.currentRenderPassId = pass;
    }
  return ready;
}

/** A mesh made or taken away while the scene was asked (nothing does that today) is made or taken away in its own list. */
function cameAndWent(all: AbstractMesh[], before: readonly AbstractMesh[], after: readonly AbstractMesh[]): void {
  if (before === after || (before.length === after.length && before.every((m, i) => m === after[i]))) return;
  const had = new Set(before);
  const has = new Set(after);
  for (const m of before) if (!has.has(m)) all.splice(all.indexOf(m), 1);
  for (const m of after) if (!had.has(m)) all.push(m);
}
