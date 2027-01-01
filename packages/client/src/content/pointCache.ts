import { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { Mesh } from '@babylonjs/core/Meshes/mesh';

/**
 * Babylon keeps, on a mesh whose bounds it worked out through its skeleton (every clone of a skinned mesh: a body's
 * parts as the character library instances them), one Vector3 per vertex: the cache its CPU picking and collisions read
 * (`_internalAbstractMeshDataInfo._positions`). A body is never picked or collided that way (`isPickable` is off; hits
 * are the host's hitboxes), and a dense character keeps tens of thousands of them: about 230 MB of objects across a
 * 65-player Flavius Rule match, for the garbage collector to walk on every full collection
 * (docs/PERF_FLAVIUS_MEMORY_2026-11-16.md). Dropped here; a pick that ever wants it builds it again from the geometry.
 * Returns how many points were dropped.
 */
export function dropPointCaches(meshes: Iterable<AbstractMesh>): number {
  let n = 0;
  for (const m of meshes) {
    const info = (m as unknown as { _internalAbstractMeshDataInfo?: { _positions: unknown[] | null } })._internalAbstractMeshDataInfo;
    if (!info?._positions) continue;
    n += info._positions.length;
    info._positions = null;
  }
  return n;
}

let quiet = 0;
/** Skinned meshes' bounds left for the caller (withoutBounds). */
let unmeasured = 0;
/** Still copies take their original's bounds (withSourceBounds). */
let asSource = 0;
let patched = false;

/**
 * Run `fn` (instancing a character's files) with Babylon's bounds refreshes making no picking points: a clone of a
 * skinned mesh refreshes its bounds through the skeleton with `refreshBoundingInfo(true, true)`, which also builds the
 * per-vertex Vector3 cache that dropPointCaches throws away again, some 10 MB of short-lived objects a body (most of a
 * body's build garbage, docs/PERF_FLAVIUS_MEMORY_2026-11-16.md). The bounds come out the same; only the cache is left out.
 */
export function withoutPointCaches<T>(fn: () => T): T {
  patch();
  quiet++;
  try {
    return fn();
  } finally {
    quiet--;
  }
}

/** Run `fn` with the skinned meshes it clones not measured at all: for a caller who poses each copy and measures it then (`measureSkinned`). */
export function withoutBounds<T>(fn: () => T): T {
  patch();
  unmeasured++;
  try {
    return fn();
  } finally {
    unmeasured--;
  }
}

/**
 * Run `fn` (copying a model) with each still mesh it clones taking its original's bounds, which are the same numbers: a
 * clone shares the geometry. Babylon reads every point again (a gun or vehicle has up to 87,000), in the one picture the
 * copy is made in. A mesh with a skeleton or morphs, or in several parts with bounds of their own, is measured as before.
 */
export function withSourceBounds<T>(fn: () => T): T {
  patch();
  asSource++;
  try {
    return fn();
  } finally {
    asSource--;
  }
}

function takeSourceBounds(mesh: AbstractMesh): boolean {
  if (!(mesh instanceof Mesh) || mesh.skeleton || mesh.morphTargetManager || mesh.bakedVertexAnimationManager) return false;
  const source = mesh.source;
  if (!source || source.skeleton || !mesh.geometry || source.geometry !== mesh.geometry || !source.hasBoundingInfo) return false;
  if (mesh.subMeshes?.length !== 1 || !mesh.subMeshes[0]!.IsGlobal) return false;
  const { minimum, maximum } = source.getBoundingInfo();
  // (Clones: a mesh's bounds are changed in place.)
  (mesh as unknown as { _refreshBoundingInfoDirect(extend: object): void })._refreshBoundingInfoDirect({ minimum: minimum.clone(), maximum: maximum.clone() });
  return true;
}

function patch(): void {
  if (!patched) {
    patched = true;
    // Mesh has its own (the clones'); AbstractMesh's serves the rest.
    for (const cls of [AbstractMesh, Mesh]) {
      if (!Object.prototype.hasOwnProperty.call(cls.prototype, 'refreshBoundingInfo')) continue;
      const proto = cls.prototype as unknown as { refreshBoundingInfo(a?: boolean | object, b?: boolean): AbstractMesh };
      const refresh = proto.refreshBoundingInfo;
      proto.refreshBoundingInfo = function (this: AbstractMesh, a: boolean | object = false, b = false): AbstractMesh {
        if (unmeasured && a === true && this.skeleton) return this;
        if (asSource && a === true && takeSourceBounds(this)) return this;
        if (quiet && typeof a !== 'object') {
          if (a === true && reuseSkinnedBounds(this, b)) return this;
          return refresh.call(this, { applySkeleton: a, applyMorph: b, updatePositionsArray: false });
        }
        return refresh.call(this, a, b);
      };
    }
  }
}

interface SkinnedBounds {
  /** The positions skinned (and morphed) as Babylon's refresh computed them. */
  data: Float32Array;
  /** The bone matrices and morph influences they were skinned with. */
  bones: Float32Array;
  influences: Float32Array | null;
}
type Skinned = AbstractMesh & {
  geometry?: object | null;
  skeleton: { getTransformMatrices(mesh: AbstractMesh): Float32Array } | null;
  morphTargetManager: { influences?: Float32Array } | null;
  _getData(options: object, data: null, kind: string): Float32Array | null;
  _refreshBoundingInfo(data: Float32Array, bias: unknown): void;
};
/** By geometry, then skeleton (a clone shares both with the mesh it was cloned from). */
const skinnedBounds = new WeakMap<object, WeakMap<object, SkinnedBounds>>();
/** Bounds refreshes answered from what an earlier clone of the same mesh computed (tests and the perf tools read it). */
export const skinnedBoundsStats = { reused: 0, computed: 0 };

const sameNumbers = (x: Float32Array | null | undefined, y: Float32Array | null): boolean => {
  if (!x || !y) return !x && !y;
  if (x.length !== y.length) return false;
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
  return true;
};

/**
 * A clone of a skinned mesh refreshes its bounds through its skeleton: Babylon copies every vertex, skins it on the CPU
 * and walks it (a new array of the body part's positions, and its bone weights read out again, for every part of
 * every body built: 4-6 MB of garbage a second in a 51-player St. Jasper's fight, big battles step 4). A clone shares
 * its source's geometry and, while it is built, its skeleton in the same pose, so the skinned positions are the same
 * each time: kept from the first and handed to Babylon's own bounds code (the mesh's and its submeshes' bounds come out
 * exactly as before). Only while instancing (`withoutPointCaches`), and only when the bones and morph influences are
 * the same numbers as when they were kept. True: done.
 */
function reuseSkinnedBounds(mesh: AbstractMesh, morph: boolean, by?: object): boolean {
  const m = mesh as Skinned;
  const geometry = m.geometry;
  const skeleton = m.skeleton;
  if (!geometry || !skeleton || typeof m._getData !== 'function' || typeof m._refreshBoundingInfo !== 'function') return false;
  if (m.hasBoundingInfo && m.getBoundingInfo().isLocked) return true;
  const bones = skeleton.getTransformMatrices(mesh);
  const influences = morph ? (m.morphTargetManager?.influences ?? null) : null;
  let bySkeleton = skinnedBounds.get(geometry);
  const kept = bySkeleton?.get(by ?? skeleton);
  const bias = (geometry as { boundingBias?: unknown }).boundingBias ?? null;
  if (kept && sameNumbers(kept.bones, bones) && sameNumbers(kept.influences, influences)) {
    skinnedBoundsStats.reused++;
    m._refreshBoundingInfo(kept.data, bias);
    return true;
  }
  const data = m._getData({ applySkeleton: true, applyMorph: morph, updatePositionsArray: false }, null, 'position');
  if (!data) return false;
  skinnedBoundsStats.computed++;
  if (!bySkeleton) skinnedBounds.set(geometry, (bySkeleton = new WeakMap()));
  bySkeleton.set(by ?? skeleton, { data: data instanceof Float32Array ? data : new Float32Array(data), bones: new Float32Array(bones), influences: influences ? new Float32Array(influences) : null });
  m._refreshBoundingInfo(data, bias);
  return true;
}

/**
 * A copy's bounds as its own skeleton stands, morphs left out (`refreshBoundingInfo({ applySkeleton: true })`, the same
 * numbers): copies whose bones stand alike share what the first one computed, whichever skeleton each has. Every
 * Exploding Sheep thrown read and skinned its 21,000 vertices anew (STJ-PEAKS, docs/perf/2026-12-28-stj-peaks).
 */
export function measureSkinned(mesh: AbstractMesh): void {
  const geometry = (mesh as Skinned).geometry;
  if (!geometry || !reuseSkinnedBounds(mesh, false, geometry)) mesh.refreshBoundingInfo({ applySkeleton: true, applyMorph: false });
}
