import type { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Geometry } from '@babylonjs/core/Meshes/geometry';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import type { Plane } from '@babylonjs/core/Maths/math.plane';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { perfOn } from './perfSwitches.ts';
import { pickPropLevel, reachDistance, viewZoom } from './propLod.ts';
import { smallCasts } from './shadowCasters.ts';
import { copiesChanged, placedBox, tellCopies } from './sideCopies.ts';
import { PICKUP_BOB } from './pickupVisuals.ts';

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
 *
 * What a view draws (docs/perf/2026-12-28-lying-about; `drawFor`, asked by each camera just before it draws): the batch was one mesh at the
 * model's full detail, every copy on the map in it, wherever it lay: 138k triangles of medkits, ammo boxes and guns in St. Jasper's
 * mean picture. Now a far copy draws its model's lighter level (`?perfoff=pickuplod`), through a second mesh, chosen as the guns in
 * others' hands choose theirs (propLod.ts: the model's own distance, 12 m, a band of 15 % so that nothing flickers at the line,
 * farther through a scope). And a copy the camera can't see isn't in the buffer at all (`?perfoff=pickupview`), nor in the passes beside
 * the picture, the sun's shafts and the water's depth map, unless it stands before the sun or in water (sideCopies.ts): they went by
 * the batch's bounds, which reach over the whole map. The box told for a copy holds it at every turn and all the way up and down its
 * bob (`hold`), so it stands still while the pickup turns and nobody who goes by it can lose an end that swings out. Until its shader is in, and once more after that, a batch is drawn whole
 * whichever way one looks: the match warms it before the start, not at the first look at a medkit.
 */
/** Within this of a camera a pickup's place is copied every frame (m, at no zoom). */
export const FULL_RATE_M = 40;
/** Out to this every 3rd frame, past it every 8th. */
export const SLOW_RATE_M = 120;
/** Frames between measurements of a batch's bounds while its copies only spin and bob. */
const BOUNDS_EVERY = 30;
/** A copy this near (m) outside a camera's view is drawn all the same: a step of its bob, and the camera's own shake. */
const VIEW_MARGIN = 0.3;
const LOW = new Vector3();
const HIGH = new Vector3();
const CORNER = new Vector3();
const AT = new Matrix();
const BOX = new Float32Array(6);
/** A copy's box for the passes beside the picture is this much (m) wider than its turns and its bob ask for: numbers of 32 bits. */
const HOLD_PAD = 0.01;
/** Whether two places (16 numbers) are the same. */
function same(a: Float32Array, i: number, b: Float32Array, j: number): boolean {
  for (let k = 0; k < 16; k++) if (a[i + k] !== b[j + k]) return false;
  return true;
}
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

  private readonly stop: () => void;

  constructor(private readonly scene: Scene) {
    const drawn = scene.onBeforeCameraRenderObservable.add((cam) => this.drawFor(cam, scene.frustumPlanes));
    this.stop = () => void scene.onBeforeCameraRenderObservable.remove(drawn);
  }

  private readonly waiting: TransformNode[] = [];

  /**
   * Swap every GPU instance under `node` (its own children's too) for a slot in its source's batch, at the next
   * `update`: a model's loader callback measures and places it first (a pickup gun's size is read from its meshes).
   */
  adopt(node: TransformNode): void {
    if (!this.disposed) this.waiting.push(node);
  }

  /** The models under pickups that move on a skeleton (the sheep grenade): copies of their own, not in the batch (fallenBodies.ts layThing). */
  readonly skinned = new Set<TransformNode>();

  private take(node: TransformNode): void {
    for (const m of node.getChildMeshes(false)) {
      if (m.skeleton) this.skinned.add(node);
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
      const caster = this.casterOf(source, mesh);
      b = { mesh, slots: [], matrices: new Float32Array(16), on: new Uint8Array(4), held: new Float32Array(6), moved: 0, dirty: true, caster, picks: this.picksOf(source, mesh, !!caster) };
      this.batches.set(source, b);
    }
    return b;
  }

  /** What each view picks out of a batch (null: every view draws every copy at full detail, straight from its places). */
  private picksOf(source: Mesh, mesh: Mesh, castsApart: boolean): Picks | null {
    // (Babylon keeps a mesh's levels farthest first. Picture cards, plants', are never pickups'.)
    const levels = perfOn('pickuplod') ? [...source.getLODLevels()].reverse().filter((l) => l.mesh && !l.mesh.billboardMode) : [];
    // (A batch that casts its own shadow must hold the copies behind you too.)
    const byView = perfOn('pickupview') && (castsApart || !!(mesh.metadata as { castsNoShadow?: boolean } | null)?.castsNoShadow);
    if (!levels.length && !byView) return null;
    const draws = [mesh, ...levels.map((l, i) => {
      const far = l.mesh!.clone(`${mesh.name}_lod${i + 1}`, null, true, false)!;
      far.parent = null;
      far.position.setAll(0);
      far.rotationQuaternion = null;
      far.rotation.setAll(0);
      far.scaling.setAll(1);
      far.unfreezeWorldMatrix();
      far.computeWorldMatrix(true);
      far.freezeWorldMatrix();
      far.isPickable = false;
      far.layerMask = mesh.layerMask;
      // (Its shadow is the full model's, whichever level is drawn.)
      far.metadata = { ...(mesh.metadata as object | null), pickupBatch: true, castsNoShadow: true };
      far.thinInstanceSetBuffer('matrix', new Float32Array(16), 16, false);
      far.setEnabled(true);
      far.isVisible = false;
      return far;
    })].map((m) => ({ mesh: m, matrices: new Float32Array(16), slots: new Int32Array(1), count: 0, shown: 0, dirty: true, changed: false, told: -1 }));
    const s = source.getRawBoundingInfo().boundingSphere;
    const box = source.getRawBoundingInfo().boundingBox;
    const p: Picks = { draws, edges: [0, ...levels.map((l) => l.distanceOrScreenCoverage)], byView, middle: s.center.clone(), radius: s.radius, corners: box.vectors.map((v) => v.clone()), low: box.minimum.asArray(), high: box.maximum.asArray(), was: new WeakMap(), asked: false, warm: 2 };
    // Where each copy it draws stands, for the passes beside the picture.
    if (byView) {
      for (const d of draws) {
        tellCopies(d.mesh, () => {
          const held = this.batches.get(source)!.held;
          const boxes = new Float32Array(d.count * 6);
          for (let i = 0; i < d.count; i++) for (let k = 0, at = 6 * d.slots[i]!; k < 6; k++) boxes[6 * i + k] = held[at + k]!;
          return boxes;
        });
      }
    }
    return p;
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

  /** A batch's shadow and its lighter levels go with its mesh, whose buffers they draw from. */
  private dropCaster(b: Batch): void {
    b.caster?.mesh.dispose(false, false);
    b.caster = null;
    for (const d of b.picks?.draws.slice(1) ?? []) d.mesh.dispose(false, false);
    b.picks = null;
  }

  /** The frame a camera last asked for its copies (drawFor), so `update` knows whether one will. */
  private askedIn = -2;

  /** What `cam` draws, just before it does (every camera asks for itself: scene.onBeforeCameraRenderObservable): each copy it can see, at the level it is far enough off for. `planes`: its frustum. */
  drawFor(cam: Camera, planes: readonly Plane[]): void {
    this.askedIn = this.frame;
    const zoom = viewZoom(cam);
    for (const b of this.batches.values()) if (b.picks && !b.mesh.isDisposed()) this.pick(b, b.picks, cam, zoom, planes);
  }

  private pick(b: Batch, p: Picks, cam: Camera, zoom: number, planes: readonly Plane[]): void {
    const eye = cam.globalPosition;
    const n = b.slots.length;
    let measure = !p.asked;
    p.asked = true;
    if (p.warm > 0 && b.mesh.isReady(true)) p.warm--;
    const seen = p.byView && !p.warm ? planes : null;
    let was = p.was.get(cam);
    // (The copies moved up in the list: the plain choice, once.)
    if (!was || was.length !== n) p.was.set(cam, (was = new Int8Array(n).fill(-1)));
    for (const d of p.draws) {
      d.count = 0;
      if (d.slots.length < n) d.slots = new Int32Array(n * 2).fill(-1);
      if (d.matrices.length < Math.max(1, n) * 16) {
        d.matrices = new Float32Array(Math.max(4, n * 2) * 16);
        d.dirty = true;
      }
    }
    const m = b.matrices;
    for (let i = 0; i < n; i++) {
      if (!b.on[i]) {
        was[i] = -1;
        continue;
      }
      const o = i * 16;
      // The middle of the copy, and how far it reaches from there.
      const { x: cx, y: cy, z: cz } = p.middle;
      const x = m[o]! * cx + m[o + 4]! * cy + m[o + 8]! * cz + m[o + 12]!;
      const y = m[o + 1]! * cx + m[o + 5]! * cy + m[o + 9]! * cz + m[o + 13]!;
      const z = m[o + 2]! * cx + m[o + 6]! * cy + m[o + 10]! * cz + m[o + 14]!;
      if (seen) {
        const size = Math.max(Math.hypot(m[o]!, m[o + 1]!, m[o + 2]!), Math.hypot(m[o + 4]!, m[o + 5]!, m[o + 6]!), Math.hypot(m[o + 8]!, m[o + 9]!, m[o + 10]!));
        const reach = -(p.radius * size + VIEW_MARGIN);
        let out = false;
        for (const q of seen) if (q.normal.x * x + q.normal.y * y + q.normal.z * z + q.d < reach) out = true;
        if (out) continue;
      }
      const level = p.draws.length > 1 ? pickPropLevel(reachDistance(Math.hypot(x - eye.x, y - eye.y, z - eye.z), zoom), p.edges, was[i]!) : 0;
      was[i] = level;
      const d = p.draws[level]!;
      if (d.slots[d.count] !== i) {
        d.slots[d.count] = i;
        d.told = -1;
      }
      const to = d.count++ * 16;
      if (!d.changed && !same(d.matrices, to, m, o)) d.changed = true;
      if (d.changed) for (let k = 0; k < 16; k++) d.matrices[to + k] = m[o + k]!;
    }
    for (const d of p.draws) {
      // (Kept at its last count while hidden: an empty thin-instanced mesh would check its shaders as a plain one. Not switched
      // off: a match looks up once a picture what is on, for every camera, and the next one may see some: meshSelection.ts.)
      d.mesh.isVisible = d.count > 0;
      // (Not as they turn: the boxes hold that.)
      if (p.byView && (d.told !== b.moved || d.count !== d.shown)) {
        copiesChanged(d.mesh);
        d.told = b.moved;
      }
      if (!d.count) {
        d.shown = 0;
        continue;
      }
      if (d.dirty) {
        d.mesh.thinInstanceSetBuffer('matrix', d.matrices, 16, false);
        measure = true;
      } else if (d.changed || d.count > d.shown) d.mesh.thinInstanceBufferUpdated('matrix');
      d.mesh.thinInstanceCount = d.count;
      d.shown = d.count;
      d.dirty = d.changed = false;
    }
    // (A buffer set anew measures its own copies alone.)
    if (measure) this.boundsOf(b, p);
  }

  /**
   * See that the box kept for a copy still holds it, and make it anew if not (it was put somewhere else): the box holds the copy at every
   * turn about its pickup's upright axis, and at every height of its bob, wherever in it the pickup is now.
   */
  private hold(b: Batch, p: Picks, i: number, node: TransformNode): void {
    const { held } = b;
    const at = 6 * i;
    placedBox(b.matrices, 16 * i, p.low, p.high, 0, BOX, 0);
    // (Asked this way round, one never made, NaN, holds nothing.)
    let holds = true;
    for (let a = 0; a < 3; a++) if (!(BOX[a]! >= held[at + a]! && BOX[3 + a]! <= held[at + 3 + a]!)) holds = false;
    if (holds) return;
    let root = node;
    while (root.parent) root = root.parent as TransformNode;
    const { x, z } = root.absolutePosition;
    Matrix.FromArrayToRef(b.matrices, i * 16, AT);
    let reach = 0;
    for (const c of p.corners) {
      Vector3.TransformCoordinatesToRef(c, AT, CORNER);
      reach = Math.max(reach, Math.hypot(CORNER.x - x, CORNER.z - z));
    }
    reach += HOLD_PAD;
    const bob = 2 * PICKUP_BOB + HOLD_PAD;
    held[at] = x - reach;
    held[at + 1] = BOX[1]! - bob;
    held[at + 2] = z - reach;
    held[at + 3] = x + reach;
    held[at + 4] = BOX[4]! + bob;
    held[at + 5] = z + reach;
    b.moved++;
  }

  /** The bounds of every copy on every mesh that draws some of them: which lamps reach a batch goes by them, as ever. */
  private boundsOf(b: Batch, p: Picks): void {
    LOW.setAll(Infinity);
    HIGH.setAll(-Infinity);
    let any = false;
    for (let i = 0; i < b.slots.length; i++) {
      if (!b.on[i]) continue;
      any = true;
      Matrix.FromArrayToRef(b.matrices, i * 16, AT);
      for (const c of p.corners) {
        Vector3.TransformCoordinatesToRef(c, AT, CORNER);
        LOW.minimizeInPlace(CORNER);
        HIGH.maximizeInPlace(CORNER);
      }
    }
    if (any) for (const d of p.draws) d.mesh.setBoundingInfo(new BoundingInfo(LOW, HIGH));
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
      const hold = b.picks?.byView ? b.picks : null;
      if (hold && (b.dirty || n !== before || b.held.length < 6 * n)) {
        // (The copies moved up in the list: every box anew.)
        if (b.held.length < 6 * n) b.held = new Float32Array(12 * n);
        b.held.fill(NaN);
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
        if (on) {
          node.computeWorldMatrix(true).copyToArray(b.matrices, o);
          if (hold) this.hold(b, hold, i, node);
        } else b.matrices.fill(0, o, o + 16);
        copied++;
      }
      const measure = all || switched || frame % BOUNDS_EVERY === 0;
      const p = b.picks;
      if (p) for (const d of p.draws) if (d.mesh.isEnabled(false) !== n > 0) d.mesh.setEnabled(n > 0);
      if (p && this.askedIn >= frame - 1) {
        // Each camera fills the meshes as it draws (drawFor).
        b.dirty = false;
        if (n && measure) this.boundsOf(b, p);
        if (b.caster) this.fillCaster(b, eyes);
        continue;
      }
      // (No camera has drawn since: every copy, whole, straight from its place.)
      if (p) {
        if (p.asked) b.dirty = true;
        p.asked = false;
        p.draws[0]!.dirty = true;
        p.draws[0]!.mesh.isVisible = true;
        for (const d of p.draws.slice(1)) d.mesh.isVisible = false;
      }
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
    this.stop();
    this.waiting.length = 0;
    this.skinned.clear();
    for (const b of this.batches.values()) {
      b.mesh.dispose(false, false);
      this.dropCaster(b);
    }
    this.batches.clear();
  }
}

/** What a view draws of a batch: a mesh a level of detail (the first is the batch's own), each with the copies it draws. */
interface Picks {
  draws: {
    mesh: Mesh;
    matrices: Float32Array;
    /** Which copies those are. */
    slots: Int32Array;
    count: number;
    shown: number;
    dirty: boolean;
    changed: boolean;
    /** The batch's `moved` when the passes beside the picture were last told where they stand (-1: tell them). */
    told: number;
  }[];
  /** From how far (m) each level is drawn. */
  edges: number[];
  /** Whether copies out of a camera's view are left out. */
  byView: boolean;
  /** The model's middle, how far it reaches from there and its box's corners (m, at its own size). */
  middle: Vector3;
  radius: number;
  corners: Vector3[];
  low: number[];
  high: number[];
  /** Views it is still to be drawn whole in, once its shader is in. */
  warm: number;
  /** Whether its meshes hold what the cameras picked (else every copy, straight from its place). */
  asked: boolean;
  /** Each copy's level as each camera last drew it (no flicker at the line). */
  was: WeakMap<object, Int8Array>;
}

interface Batch {
  mesh: Mesh;
  /** Its lighter levels and what a view sees of it; null: one mesh, every copy, straight from `matrices`. */
  picks: Picks | null;
  /** The nodes standing where each copy draws. */
  slots: TransformNode[];
  matrices: Float32Array;
  /** Each slot as last copied: 1 drawn, 0 switched off. */
  on: Uint8Array;
  /** A box a slot that holds it at every turn and height of its bob (six numbers: `hold`), and how many were made. */
  held: Float32Array;
  moved: number;
  /** The buffer must be set again (its size or the copies changed). */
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
