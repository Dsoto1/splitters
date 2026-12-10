import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Meshes/thinInstanceMesh';

/**
 * Many small short-lived pieces of one look (a broken pane's shards, ...) drawn as thin instances of one shared mesh
 * (docs/perf/2026-12-08-fewer-meshes.md). Each piece is placed like a mesh (`position`, `rotationQuaternion`,
 * `scaling`, `dispose()`), so the code that moves pieces (physics bodies, a canned arc) is the same as for meshes; the
 * batch writes their matrices once a frame (`flush`). The batch is one entry in Babylon's active-mesh walk and one draw,
 * where every piece was a mesh of its own: a world matrix, a bounds test and a draw each.
 *
 * See-through pieces are written back to front from the eye, the order Babylon's transparent pass gave them as meshes.
 */
export class BatchPiece {
  readonly position = new Vector3();
  rotationQuaternion: Quaternion | null = null;
  /** Its turn (yaw, pitch, roll as a mesh's `rotation`) while it has no `rotationQuaternion`. */
  readonly rotation = new Vector3();
  readonly scaling = new Vector3(1, 1, 1);
  /** Its colour (r, g, b, a), in a batch made with colours: the material's colour times it, as an instance's was. */
  readonly color: [number, number, number, number] = [1, 1, 1, 1];
  /** None of its own: the batch's mesh carries the (shared) material. */
  readonly material = null;
  /** Its place in the batch's list (-1: gone). */
  index = -1;
  /** Its own size, on top of `scaling` (a mesh built at this size is the batch's unit mesh scaled by it). */
  constructor(
    private readonly batch: ThinBatch,
    readonly size: Vector3,
  ) {}

  dispose(): void {
    this.batch.remove(this);
  }

  isDisposed(): boolean {
    return this.index < 0;
  }
}

const scratch = { m: new Matrix(), s: new Vector3(), q: new Quaternion() };

export class ThinBatch {
  readonly pieces: BatchPiece[] = [];
  private matrices = new Float32Array(16 * 16);
  private colors: Float32Array | null = null;
  /** Distances from the eye this flush (back-to-front order), by piece. */
  private readonly dist = new Map<BatchPiece, number>();

  /**
   * `mesh`: the unit piece at the world's origin (its world matrix frozen there), its material shared by every piece.
   * `sorted`: see-through pieces, written back to front from the eye each flush. `colored`: a colour a piece
   * (`BatchPiece.color`), as instances with an instanced `color` buffer had.
   */
  constructor(
    readonly mesh: Mesh,
    private readonly sorted = false,
    colored = false,
  ) {
    mesh.isPickable = false;
    mesh.position.setAll(0);
    mesh.freezeWorldMatrix();
    mesh.thinInstanceSetBuffer('matrix', this.matrices, 16, false);
    if (colored) {
      this.colors = new Float32Array(4 * 16);
      mesh.thinInstanceSetBuffer('color', this.colors, 4, false);
    }
    mesh.thinInstanceCount = 0;
    mesh.setEnabled(false);
  }

  get count(): number {
    return this.pieces.length;
  }

  add(size: Vector3 = new Vector3(1, 1, 1)): BatchPiece {
    const p = new BatchPiece(this, size);
    p.index = this.pieces.length;
    this.pieces.push(p);
    return p;
  }

  remove(p: BatchPiece): void {
    const i = p.index;
    if (i < 0 || this.pieces[i] !== p) return;
    const last = this.pieces.pop()!;
    if (last !== p) {
      this.pieces[i] = last;
      last.index = i;
    }
    p.index = -1;
  }

  /** Write every piece's matrix (scale, then turn, then place, as a mesh's) and draw them; none: the mesh is off. */
  flush(eye?: { x: number; y: number; z: number }): void {
    const n = this.pieces.length;
    this.mesh.setEnabled(n > 0);
    if (!n) return;
    if (this.matrices.length < n * 16) {
      let size = this.matrices.length;
      while (size < n * 16) size *= 2;
      this.matrices = new Float32Array(size);
      this.mesh.thinInstanceSetBuffer('matrix', this.matrices, 16, false);
      if (this.colors) {
        this.colors = new Float32Array(size / 4);
        this.mesh.thinInstanceSetBuffer('color', this.colors, 4, false);
      }
    }
    if (this.sorted && eye && n > 1) {
      const d = this.dist;
      d.clear();
      for (const p of this.pieces) d.set(p, (p.position.x - eye.x) ** 2 + (p.position.y - eye.y) ** 2 + (p.position.z - eye.z) ** 2);
      this.pieces.sort((a, b) => d.get(b)! - d.get(a)!);
      for (let i = 0; i < n; i++) this.pieces[i]!.index = i;
    }
    const { m, s, q } = scratch;
    const colors = this.colors;
    for (let i = 0; i < n; i++) {
      const p = this.pieces[i]!;
      s.copyFromFloats(p.scaling.x * p.size.x, p.scaling.y * p.size.y, p.scaling.z * p.size.z);
      Matrix.ComposeToRef(s, p.rotationQuaternion ?? Quaternion.RotationYawPitchRollToRef(p.rotation.y, p.rotation.x, p.rotation.z, q), p.position, m);
      m.copyToArray(this.matrices, i * 16);
      if (colors) colors.set(p.color, i * 4);
    }
    this.mesh.thinInstanceCount = n;
    this.mesh.thinInstanceBufferUpdated('matrix');
    if (colors) this.mesh.thinInstanceBufferUpdated('color');
    // Its bounds round the pieces now: the batch is culled, and sorted against other see-through meshes, where they are.
    this.mesh.thinInstanceRefreshBoundingInfo(false);
  }

  dispose(): void {
    for (const p of this.pieces) p.index = -1;
    this.pieces.length = 0;
    this.mesh.dispose();
  }
}
