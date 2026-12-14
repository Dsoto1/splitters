import type { Scene } from '@babylonjs/core/scene';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { isParked } from '../content/parked.ts';
import { perfOn } from './perfSwitches.ts';

/**
 * Active-mesh candidates (docs/PERF_96.md, "Performance round 2"). Babylon walks every mesh in the scene twice a
 * frame (once for world matrices, once to pick what the camera draws), and a 48-player match has some 3,300: pooled
 * effect instances (sparks, chips, dust, blood drops, kept hidden for reuse), parked effect sources, characters out of
 * view or kept for reuse, and the shadow proxies only the shadow map draws. About half are switched off at any moment.
 * Each frame, once, the candidates are the meshes that are switched on (the same test Babylon makes first, read
 * straight off the node), less the frozen ones no camera draws (layer mask 0: the shadow proxies). Both walks then
 * skip the rest; what they do with each candidate is unchanged. With `skipParked` (`?perfoff=parkedsel` turns it off), the
 * parked instance sources too (content/parked.ts): a static model's merged meshes and levels, only ever drawn through
 * their instances, which activate them themselves.
 */

/** Babylon 9 keeps a node's own and its parents' enabled state here (Node.isEnabled reads the same two). */
interface NodeFlags {
  _nodeDataStorage?: { _isEnabled: boolean; _isParentEnabled: boolean };
}

export function selectLiveCandidates(scene: Scene, skipParked = false): () => void {
  const list: AbstractMesh[] = [];
  const view = { data: list, length: 0 };
  let frame = -1;
  const original = scene.getActiveMeshCandidates;
  scene.getActiveMeshCandidates = () => {
    const f = scene.getFrameId();
    if (f !== frame) {
      frame = f;
      const all = scene.meshes;
      let n = 0;
      for (let i = 0; i < all.length; i++) {
        const m = all[i]!;
        const flags = (m as unknown as NodeFlags)._nodeDataStorage;
        if (flags ? !flags._isEnabled || !flags._isParentEnabled : !m.isEnabled()) continue;
        if (m.layerMask === 0 && m.isWorldMatrixFrozen) continue;
        // Parked instance sources (content/parked.ts): their instances activate them; the walk only found them out of view.
        if (skipParked && isParked(m)) continue;
        list[n++] = m;
      }
      list.length = n;
      view.length = n;
    }
    return view as unknown as ReturnType<Scene['getActiveMeshCandidates']>;
  };
  return () => {
    scene.getActiveMeshCandidates = original;
  };
}

/**
 * A mesh whose material never changes once it is built, for freezeStaticMaterials (the root's name says what it is):
 * - the level and the props (`map_`, `prop_`, `static_`), with a frozen world matrix;
 * - (core-feel pass, speed, 2026-12-12; `tools/perf/frozen-census.mjs`) trees and shrubs (`env_`, their hidden templates
 *   `env_tpl_` and their shadow-only stand-ins `envshadow_` too: all three share the bark and leaf materials), grass and flowers (`foliage_`), paths (`path_`) and the backdrop's props (`backdrop_merged_`,
 *   `backdrop_batch_`, `backdrop_shadow_`, `backdrop_fade_`: propBatches.ts makes them exactly as it makes the level's
 *   `static_` ones, and they share materials such as `kit_stone` with those).
 *   Wind, fading at range and the grass bending are their plugins' uniforms and per-copy buffers, bound on every draw
 *   whether the material is frozen or not; nothing sets their colours, textures or alpha after they are made.
 * Not: anything skinned; the sky box and the clouds (the day cycle and smoke change them); characters and held guns
 * (hit flashes, fades, finishes); set pieces' fixtures; glass; effects.
 */
export function neverChangesMaterial(m: AbstractMesh): boolean {
  if (m.skeleton || m.infiniteDistance) return false;
  let root: { name: string; parent: unknown } = m;
  while (root.parent) root = root.parent as typeof root;
  if (/^(env_|envshadow_|foliage_|path_|backdrop_(merged|batch|shadow|fade)_)/.test(root.name)) return true;
  return m.isWorldMatrixFrozen && /^(map_|prop_|static_)/.test(root.name);
}

/** Frames a static mesh's material waits after the mesh comes (shadows and the like are set on it in its first frames). */
const SETTLE_FRAMES = 120;
/** Materials are looked at for freezing this often (frames). */
const FREEZE_EVERY = 60;

interface Freezable {
  isFrozen: boolean;
  freeze(): void;
  unfreeze(): void;
  getClassName(): string;
}

/**
 * Static materials frozen (docs/PERF_96.md, "Performance round 2"): a frozen material skips working out its shader
 * defines and most of its uniforms on every draw. Frozen are the materials that only static meshes (`isStatic`: the
 * level and the props) use, once those have been in the scene SETTLE_FRAMES; nothing changes those materials after
 * they are made, and every map light is in the clustered container, so each mesh sees the same lights. A new mesh
 * drawn with a frozen material thaws it; it freezes again once that mesh has settled.
 */
export function freezeStaticMaterials(scene: Scene, isStatic: (m: AbstractMesh) => boolean): () => void {
  const born = new WeakMap<AbstractMesh, number>();
  const frozen = new Set<Freezable>();
  const added = scene.onNewMeshAddedObservable.add((m) => {
    born.set(m, scene.getFrameId());
    const mat = m.material as Freezable | null;
    if (mat && frozen.has(mat)) {
      mat.unfreeze();
      frozen.delete(mat);
    }
  });
  const tick = scene.onAfterRenderObservable.add(() => {
    const frame = scene.getFrameId();
    if (frame % FREEZE_EVERY !== 0) return;
    const ok = new Map<Freezable, boolean>();
    for (const m of scene.meshes) {
      const mat = m.material as Freezable | null;
      if (!mat || mat.isFrozen) continue;
      const kind = mat.getClassName();
      const fine = (kind === 'StandardMaterial' || kind === 'PBRMaterial') && isStatic(m) && frame - (born.get(m) ?? -Infinity) > SETTLE_FRAMES;
      ok.set(mat, (ok.get(mat) ?? true) && fine);
    }
    for (const [mat, fine] of ok) {
      if (!fine) continue;
      mat.freeze();
      frozen.add(mat);
    }
  });
  return () => {
    added.remove();
    tick.remove();
    for (const m of frozen) m.unfreeze();
    frozen.clear();
  };
}

/**
 * Things placed once and never moved, frozen where they are (docs/perf/2026-12-13-split-baseline.md, "the still
 * meshes nobody froze"): each node of `nodes` and everything under it, its world matrix worked out now and kept. A
 * mesh whose matrix is frozen is skipped by Babylon's per-frame matrix work, counts as still for the shadow caches,
 * and costs every camera's walk less. For pieces whose look moves only through their thin-instance buffers (those keep
 * working) or that are made anew when they change (a rebuild places new nodes, which are frozen in turn). Parents come
 * before their children, so each is frozen from its parent's final place. `?perfoff=placedfreeze`: left unfrozen.
 */
export function freezePlaced(nodes: readonly (TransformNode | null | undefined)[], on = perfOn('placedfreeze')): void {
  if (!on) return;
  for (const n of nodes) {
    if (!n || n.isDisposed()) continue;
    n.computeWorldMatrix(true);
    n.freezeWorldMatrix();
    // (Babylon lists descendants parents first.)
    for (const d of n.getDescendants(false)) (d as TransformNode).freezeWorldMatrix?.();
  }
}

