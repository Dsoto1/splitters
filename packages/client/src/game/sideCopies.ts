import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';

/**
 * Where the copies stand that one mesh draws (thin instances, or still props merged in a square), for the passes that need
 * only a few of them (docs/perf/2026-12-26-coi01-draws; `?perfoff=sidecopies`): the sun's shafts (skyEffects.ts) take what
 * stands before the sun, the water's depth map (waterVisuals.ts) what stands in or beside water. Both went by a mesh's
 * bounds, and a batch a hundred metres wide nearly always reaches the sun's line and the water's box, though none of its
 * copies does: over half of those draws.
 *
 * Whoever fills a batch says so (`copiesChanged`); the boxes are worked out again only when a pass next asks. A mesh nobody
 * told of (a door, a body, a copy halfway through its fade, a pickup turning) has no entry, and the passes go by its bounds
 * as they did. The boxes are plain numbers: a lost graphics context or WebGPU changes nothing about them, and a mesh made
 * anew is told of anew.
 */
export class SideCopies {
  /** Counts the changes of what the mesh draws: an answer given for another number is void. */
  version = 0;
  private made = -1;
  private boxes: Float32Array = new Float32Array(0);

  constructor(private readonly work: () => Float32Array) {}

  /** A box a copy drawn now, six numbers each: its least x, y, z, then its greatest. */
  get now(): Float32Array {
    if (this.made !== this.version) {
      this.made = this.version;
      this.boxes = this.work();
    }
    return this.boxes;
  }
}

const known = new WeakMap<AbstractMesh, SideCopies>();

/** The copies `mesh` draws, or undefined: it is one thing, or nobody said. */
export const copiesOf = (mesh: AbstractMesh): SideCopies | undefined => known.get(mesh);

/** `mesh` draws copies; `work` gives a box for each it draws now (SideCopies.now). */
export function tellCopies(mesh: AbstractMesh, work: () => Float32Array): void {
  known.set(mesh, new SideCopies(work));
}

/** What `mesh` draws changed: a copy joined, left, broke, or changed its level of detail. */
export function copiesChanged(mesh: AbstractMesh): void {
  const c = known.get(mesh);
  if (c) c.version++;
}

/**
 * The world box of the model box `lo`..`hi` under the matrix at `at` in `m` (Babylon's layout), `pad` wider all round,
 * written into `out` at `to`.
 */
export function placedBox(m: ArrayLike<number>, at: number, lo: ArrayLike<number>, hi: ArrayLike<number>, pad: number, out: Float32Array, to: number): void {
  for (let a = 0; a < 3; a++) {
    let mid = m[at + 12 + a]!;
    let half = pad;
    for (let k = 0; k < 3; k++) {
      const v = m[at + 4 * k + a]!;
      mid += (v * (lo[k]! + hi[k]!)) / 2;
      half += (Math.abs(v) * (hi[k]! - lo[k]!)) / 2;
    }
    out[to + a] = mid - half;
    out[to + 3 + a] = mid + half;
  }
}

/** Wind moves a plant's tips by up to about this far (m; envMaterials.ts EnvWindPlugin): its box holds them. */
export const WIND_PAD = 0.4;

/** `mesh` draws thin instances placed by `matrices`, as many as its `thinInstanceCount` says (none while it is off). */
export function tellThinCopies(mesh: AbstractMesh & { thinInstanceCount: number; geometry: { extend: { minimum: { asArray(): number[] }; maximum: { asArray(): number[] } } } | null }, matrices: Float32Array, pad = 0): void {
  const extend = mesh.geometry?.extend;
  if (!extend) return;
  const lo = extend.minimum.asArray();
  const hi = extend.maximum.asArray();
  tellCopies(mesh, () => {
    const n = mesh.isEnabled(false) ? Math.min(mesh.thinInstanceCount, matrices.length / 16) : 0;
    const out = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) placedBox(matrices, 16 * i, lo, hi, pad, out, 6 * i);
    return out;
  });
}
