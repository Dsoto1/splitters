import type { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Geometry } from '@babylonjs/core/Meshes/geometry';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { perfOn } from './perfSwitches.ts';
import { smallCasts } from './shadowCasters.ts';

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
 *
 * Shadows: a batch's copies lie all over the map, so as one caster it was always near the camera and drew every copy into
 * every cascade. It casts through a second mesh instead, seen by no camera, that holds the copies near a player only (the
 * band small clutter casts in: shadowCasters.ts smallCasts); `?perfoff=pickupshadows`: the batch casts whole, as before.
 */
/** Within this of a camera a pickup's place is copied every frame (m, at no zoom). */
export const FULL_RATE_M = 40;
/** Out to this every 3rd frame, past it every 8th. */
export const SLOW_RATE_M = 120;
/** Frames between measurements of a batch's bounds while its copies only spin and bob. */
const BOUNDS_EVERY = 30;
/** What the depth needs of a model: where it is, which way it faces (the normal bias) and its picture's cut-outs. */
const CASTER_KINDS = [VertexBuffer.PositionKind, VertexBuffer.NormalKind, VertexBuffer.UVKind];

/**
 * Give `mesh` a geometry of its own that stands on `source`'s buffers, so its copies are its own and its shape costs no
 * memory. False when there is nothing to share (no index buffer yet). The source's geometry must outlive the mesh.
 */
function shareShape(source: Mesh, mesh: Mesh): boolean {
  const from = source.geometry;
  const index = from?.getIndexBuffer();
  if (!from || !index || !from.getVertexBuffer(VertexBuffer.PositionKind)) return false;
  const engine = source.getEngine();
  const shape = new Geometry(`${mesh.name}_shape`, source.getScene());
  for (const kind of CASTER_KINDS) {
    const b = from.getVertexBuffer(kind);
    if (b) shape.setVerticesBuffer(new VertexBuffer(engine, b.getWrapperBuffer(), kind, { updatable: false, stride: b.byteStride, offset: b.byteOffset, size: b.getSize(), type: b.type, normalized: b.normalized, useBytes: true, takeBufferOwnership: false }));
  }
  // Each geometry releases its index buffer once.
  index.references++;
  shape.setIndexBuffer(index, from.getTotalVertices(), from.getTotalIndices(), index.is32Bits);
  // After a lost context the engine makes it again from these; setIndexBuffer leaves none.
  (shape as unknown as { _indices: unknown })._indices = from.getIndices();
  shape.applyToMesh(mesh);
  return true;
}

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
      if (b) this.dropCaster(b);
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
      b = { mesh, slots: [], matrices: new Float32Array(16), on: new Uint8Array(4), dirty: true, caster: this.casterOf(source, mesh) };
      this.batches.set(source, b);
    }
    return b;
  }

  /** A batch's shadow-only mesh (null: it casts nothing, or whole). Its own geometry: a mesh's copies are kept with it. */
  private casterOf(source: Mesh, mesh: Mesh): Caster | null {
    const meta = mesh.metadata as { castsNoShadow?: boolean } | null;
    if (meta?.castsNoShadow || !perfOn('pickupshadows')) return null;
    const caster = mesh.clone(`${mesh.name}_shadow`, null, true, false)!;
    if (!shareShape(source, caster)) caster.makeGeometryUnique();
    const matrices = new Float32Array(16);
    // One (empty) copy from the start, so its shaders are the thin-instanced ones from the first check on.
    caster.thinInstanceSetBuffer('matrix', matrices, 16, false);
    caster.layerMask = 0;
    caster.isPickable = false;
    caster.freezeWorldMatrix();
    caster.setEnabled(false);
    caster.metadata = { ...(mesh.metadata as object | null), nearCaster: true };
    mesh.metadata = { ...(mesh.metadata as object | null), castsNoShadow: true };
    // (The source's: a batch without copies yet has no bounds.)
    const s = source.getRawBoundingInfo().boundingSphere;
    return { mesh: caster, matrices, near: new Set(), radius: s.center.length() + s.radius, shown: 0, measured: 0 };
  }

  /** A batch's shadow goes with its mesh, whose buffers it draws from. */
  private dropCaster(b: Batch): void {
    b.caster?.mesh.dispose(false, false);
    b.caster = null;
  }

  /** The copies near a player into the batch's shadow-only mesh (their matrices as `update` last copied them). */
  private fillCaster(b: Batch, eyes: readonly { x: number; y: number; z: number }[] | undefined): void {
    const c = b.caster!;
    if (c.matrices.length < b.slots.length * 16) {
      c.matrices = new Float32Array(Math.max(4, b.slots.length * 2) * 16);
      c.mesh.thinInstanceSetBuffer('matrix', c.matrices, 16, false);
    }
    let count = 0;
    let changed = false;
    for (let i = 0; i < b.slots.length; i++) {
      const o = i * 16;
      const node = b.slots[i]!;
      let d = eyes?.length ? Infinity : 0;
      for (const e of eyes ?? []) d = Math.min(d, Math.hypot(b.matrices[o + 12]! - e.x, b.matrices[o + 13]! - e.y, b.matrices[o + 14]! - e.z));
      const was = c.near.has(node);
      const casts = !!b.on[i] && smallCasts(d - c.radius, was);
      if (casts !== was) {
        changed = true;
        if (casts) c.near.add(node);
        else c.near.delete(node);
      }
      if (casts) c.matrices.set(b.matrices.subarray(o, o + 16), 16 * count++);
    }
    // Kept at its last count while hidden: an empty thin-instanced mesh would check its shaders as a plain one.
    if (!count && !c.shown) return;
    if (count !== c.shown) changed = true;
    c.shown = count;
    c.mesh.setEnabled(count > 0);
    if (!count) return;
    c.mesh.thinInstanceCount = count;
    c.mesh.thinInstanceBufferUpdated('matrix');
    // (A bob is 8 cm: measured again when the copies change, and twice a second.)
    if (changed || this.frame - c.measured >= BOUNDS_EVERY) {
      c.measured = this.frame;
      c.mesh.thinInstanceRefreshBoundingInfo(false);
    }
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
      if (b.mesh.isDisposed()) {
        this.dropCaster(b);
        continue;
      }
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
      if (b.caster) this.fillCaster(b, eyes);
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
    for (const b of this.batches.values()) {
      b.mesh.dispose(false, false);
      this.dropCaster(b);
    }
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
  caster: Caster | null;
}

/** A batch's shadow-only mesh. */
interface Caster {
  mesh: Mesh;
  matrices: Float32Array;
  /** The slots casting now (the band's memory). */
  near: Set<TransformNode>;
  /** How far a copy reaches from its node (m, at the model's own size). */
  radius: number;
  shown: number;
  measured: number;
}
