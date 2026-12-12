import type { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import '@babylonjs/core/Meshes/thinInstanceMesh';

/**
 * The game's pickups as thin instances (docs/PERF_96.md, "Performance round 3", next; done 2026-11-18): every pickup's
 * shapes (rings, boxes, discs) and models (the guns, the medkit, the ammo box) were a GPU instance each, so one draw
 * per shape and material but a mesh per part for the scene to look at every frame (frustum, its matrix copied into the
 * instance buffer): 35-55 meshes a map. Here each shape or model is one mesh whose thin instances are the pickups'
 * parts: one mesh to look at and one draw per shape (and material) for every pickup on the map.
 *
 * A pickup keeps its node tree (its root spins and bobs, a taken one is switched off): `adopt` swaps every GPU
 * instance under a node for a plain node in the same place and a slot in its source's batch, and `update` (once a
 * frame, after the pickups have moved) copies each slot's node's world matrix into its batch's buffer; a node that is
 * switched off (or under one that is) draws as nothing, a disposed one leaves its batch. MapMaker keeps its own meshes.
 */
/** Within this of a camera a pickup's place is copied every frame (m, at no zoom). */
export const FULL_RATE_M = 40;
/** Out to this every 3rd frame, past it every 8th. */
export const SLOW_RATE_M = 120;
/** Frames between measurements of a batch's bounds while its copies only spin and bob. */
const BOUNDS_EVERY = 30;

export class PickupBatch {
  private readonly batches = new Map<Mesh, Batch>();
  private disposed = false;

  constructor(private readonly scene: Scene) {}

  private readonly waiting: TransformNode[] = [];

  /**
   * Swap every GPU instance under `node` (its own children's too) for a slot in its source's batch, at the next
   * `update`: a model's loader callback measures and places it first (a pickup gun's size is read from its meshes).
   */
  adopt(node: TransformNode): void {
    if (!this.disposed) this.waiting.push(node);
  }

  private take(node: TransformNode): void {
    for (const m of node.getChildMeshes(false)) {
      if (!(m instanceof InstancedMesh)) continue;
      const stand = new TransformNode(m.name, this.scene);
      stand.parent = m.parent;
      stand.position.copyFrom(m.position);
      if (m.rotationQuaternion) stand.rotationQuaternion = m.rotationQuaternion.clone();
      else stand.rotation.copyFrom(m.rotation);
      stand.scaling.copyFrom(m.scaling);
      const b = this.batchOf(m.sourceMesh);
      b.slots.push(stand);
      b.dirty = true;
      m.dispose(false, false);
    }
  }

  private batchOf(source: Mesh): Batch {
    let b = this.batches.get(source);
    if (!b || b.mesh.isDisposed()) {
      // Its own copy of the source (the same geometry and material): the source stays parked for its GPU instances
      // elsewhere (a crowd's held guns share the merged gun), and a thin-instanced mesh draws at its own world matrix.
      const mesh = source.clone(`pickupBatch_${this.batches.size}_${source.name}`, null, true, false)!;
      mesh.parent = null;
      mesh.position.setAll(0);
      mesh.rotationQuaternion = null;
      mesh.rotation.setAll(0);
      mesh.scaling.setAll(1);
      mesh.unfreezeWorldMatrix();
      mesh.computeWorldMatrix(true);
      mesh.freezeWorldMatrix();
      mesh.isPickable = false;
      mesh.setEnabled(true);
      // Small and floating: its shadow counts as small clutter's (only near the camera: Atmosphere).
      mesh.metadata = { ...(mesh.metadata as object | null), smallCaster: true, pickupBatch: true };
      mesh.thinInstanceSetBuffer('matrix', new Float32Array(16), 16, false);
      mesh.thinInstanceCount = 0;
      b = { mesh, slots: [], matrices: new Float32Array(16), on: new Uint8Array(4), dirty: true };
      this.batches.set(source, b);
    }
    return b;
  }

  private frame = 0;

  /**
   * Copy every slot's place into its batch (once a frame, after the pickups have moved).
   *
   * With `eyes` (the cameras' positions; `zoom` is how much a scope enlarges the view) a far pickup's spin and bob are
   * copied less often: every frame within FULL_RATE_M of an eye, every 3rd frame out to SLOW_RATE_M, every 8th past
   * that (each slot on its own frame of the cycle), since at those distances a step of its slow spin is a pixel or
   * less. A slot switched on or off, a new one and a changed count are always copied at once, so a pickup taken or
   * back never lags. A batch with nothing copied this frame uploads nothing, and the bounds over every copy are
   * measured again only when the copies change or twice a second (a bob is 8 cm). Before, every pickup on the map was
   * placed, uploaded and measured every frame: 2 % of a St. Jasper's frame's script
   * (docs/core-feel/2026-12-11-review.md, section 7).
   */
  update(eyes?: readonly { x: number; y: number; z: number }[], zoom = 1): void {
    for (const node of this.waiting.splice(0)) if (!node.isDisposed()) this.take(node);
    const frame = this.frame++;
    const full2 = (FULL_RATE_M * zoom) ** 2;
    const slow2 = (SLOW_RATE_M * zoom) ** 2;
    for (const b of this.batches.values()) {
      if (b.mesh.isDisposed()) continue;
      const before = b.slots.length;
      b.slots = b.slots.filter((n) => !n.isDisposed());
      const n = b.slots.length;
      // A slot gone, come or moved in the list: every slot is copied again.
      let all = !eyes?.length || b.dirty || n !== before;
      if (b.matrices.length < Math.max(1, n) * 16) {
        b.matrices = new Float32Array(Math.max(4, n * 2) * 16);
        b.dirty = true;
        all = true;
      }
      if (b.on.length < n) {
        b.on = new Uint8Array(Math.max(4, n * 2));
        all = true;
      }
      let copied = 0;
      let switched = false;
      for (let i = 0; i < n; i++) {
        const node = b.slots[i]!;
        const on = node.isEnabled() ? 1 : 0;
        const o = i * 16;
        if (!all && on === b.on[i]) {
          if (!on) continue;
          // How far its last copied place is from the nearest eye decides how often it is copied.
          const x = b.matrices[o + 12]!;
          const y = b.matrices[o + 13]!;
          const z = b.matrices[o + 14]!;
          let d2 = Infinity;
          for (const e of eyes!) d2 = Math.min(d2, (x - e.x) ** 2 + (y - e.y) ** 2 + (z - e.z) ** 2);
          const every = d2 < full2 ? 1 : d2 < slow2 ? 3 : 8;
          if (every > 1 && (frame + i) % every !== 0) continue;
        }
        if (on !== b.on[i]) switched = true;
        b.on[i] = on;
        if (on) node.computeWorldMatrix(true).copyToArray(b.matrices, o);
        else b.matrices.fill(0, o, o + 16);
        copied++;
      }
      const measure = all || switched || frame % BOUNDS_EVERY === 0;
      if (b.dirty) {
        b.mesh.thinInstanceSetBuffer('matrix', b.matrices, 16, false);
        b.dirty = false;
      } else if (copied) b.mesh.thinInstanceBufferUpdated('matrix');
      b.mesh.thinInstanceCount = n;
      b.mesh.setEnabled(n > 0);
      // Bounds over every copy (its shadow's reach is tested against them); a few dozen matrices.
      if (n && measure) b.mesh.thinInstanceRefreshBoundingInfo(false);
    }
  }

  /** Batch meshes and the pickup parts they draw (tests and the perf probe). */
  stats(): { meshes: number; parts: number } {
    let meshes = 0;
    let parts = 0;
    for (const b of this.batches.values()) {
      if (b.mesh.isDisposed()) continue;
      meshes++;
      parts += b.slots.filter((s) => !s.isDisposed()).length;
    }
    return { meshes, parts };
  }

  /** Whether a node under `root` is a slot drawn now (tests: a pickup's gun has arrived). */
  draws(root: TransformNode, part = ''): boolean {
    for (const b of this.batches.values()) {
      if (b.mesh.isDisposed() || !b.mesh.getTotalVertices()) continue;
      for (const s of b.slots) if (!s.isDisposed() && s.name.startsWith(`${root.name}${part}`) && s.isDescendantOf(root) && s.isEnabled()) return true;
    }
    return false;
  }

  dispose(): void {
    this.disposed = true;
    this.waiting.length = 0;
    for (const b of this.batches.values()) b.mesh.dispose(false, false);
    this.batches.clear();
  }
}

interface Batch {
  mesh: Mesh;
  /** The nodes standing where each copy draws. */
  slots: TransformNode[];
  matrices: Float32Array;
  /** The buffer must be set again (its size or the copies changed). */
  /** Each slot as last copied: 1 drawn, 0 switched off. */
  on: Uint8Array;
  dirty: boolean;
}
