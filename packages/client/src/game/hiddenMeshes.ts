import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { BehindWalls, BEHIND, HIDING_HEIGHT, HIDING_WIDTH, SHOWS } from './behindWalls.ts';
import type { OneWall } from './oneWall.ts';
import { copiesOf, type SideCopies } from './sideCopies.ts';

/**
 * The meshes a camera needn't draw because the level's walls stand before all they draw (behindWalls.ts; `?perfoff=behindwalls`),
 * or because all their copies lie beside the view. In a crowded view of St. Jasper's two draws of three show nothing
 * (docs/perf/2027-01-01-stj-crowded).
 *
 * Asked is whatever Babylon itself leaves out by its bounds: what stands still and what moves, effects, doors, turrets, pickups;
 * and batches by the boxes of their copies (sideCopies.ts). Not asked: what says it must always be drawn, what is drawn over
 * everything, and fighters with all they wear and hold: nobody may come late round a corner, they have a rule of their own (oneWall.ts).
 *
 * Only a camera's own pick is meant: shadows, the water's mirror and the sun's shafts keep their own lists. What showed, and what
 * was switched on just now, is drawn for HOLD pictures: the depth picture's points come round again in as many.
 */
export const HOLD = 8;
/** Copies are asked by squares of this size (m) once there are more than a few of them. */
const COPY_SQUARE = 8;
const FEW = 6;
/** Something that moves is asked with this much room round it (m): a vertex shader may lean it a little. */
const ROOM = 0.05;

/** What is known of one mesh for one camera. */
interface Known {
  copies: SideCopies | undefined;
  version: number;
  /** A batch's boxes, six numbers each. */
  boxes: Float32Array | null;
  /** The box that showed last (asked first the next time), in which picture, and in which it was asked last. */
  last: number;
  shown: number;
  asked: number;
}

/** One camera: its depth picture, what is known of the meshes, and how many pictures it drew. */
interface Eye {
  picture: BehindWalls;
  known: WeakMap<AbstractMesh, Known>;
  n: number;
}

/** Boxes near one another joined: one for each square of the map they lie in (and each storey). */
export function joinBoxes(boxes: Float32Array, size = COPY_SQUARE): Float32Array {
  const n = boxes.length / 6;
  if (n <= FEW) return boxes;
  const squares = new Map<number, number[]>();
  for (let i = 0; i < boxes.length; i += 6) {
    const at = (a: number, by: number) => Math.floor((boxes[i + a]! + boxes[i + 3 + a]!) / 2 / by);
    const k = (at(0, size) * 65536 + at(2, size)) * 256 + at(1, 4);
    const b = squares.get(k);
    if (!b) squares.set(k, [...boxes.subarray(i, i + 6)]);
    else
      for (let a = 0; a < 3; a++) {
        b[a] = Math.min(b[a]!, boxes[i + a]!);
        b[3 + a] = Math.max(b[3 + a]!, boxes[i + 3 + a]!);
      }
  }
  const out = new Float32Array(squares.size * 6);
  let k = 0;
  for (const b of squares.values()) {
    out.set(b, k);
    k += 6;
  }
  return out;
}

/** Whether a mesh may be left out at all: not what Babylon may not leave out either, nor what shows through walls. */
function may(mesh: AbstractMesh): boolean {
  if (mesh.alwaysSelectAsActiveMesh || mesh.skeleton || mesh.infiniteDistance || mesh.renderingGroupId !== 0) return false;
  // (A depth test of its own: markers that show through walls.)
  const own = mesh.material?.depthFunction;
  return !own;
}

export class HiddenMeshes {
  private readonly eyes = new WeakMap<object, Eye>();
  private eye: Eye | null = null;
  private readonly box = new Float64Array(6);
  /** Meshes left out of the last camera's picture (perf tools). */
  left = 0;

  /** `walls`: the level's walls, floors and roofs, gathered by who hides the fighters (nothing is hidden before they are). */
  constructor(private readonly walls: OneWall) {}

  /** A camera begins to pick what it draws; false: nothing is hidden yet. */
  look(camera: { minZ: number }, transform: ArrayLike<number>): boolean {
    this.left = 0;
    if (!this.walls.ready) return false;
    let eye = this.eyes.get(camera);
    if (!eye) this.eyes.set(camera, (eye = { picture: new BehindWalls(this.walls.squares, HIDING_WIDTH, HIDING_HEIGHT), known: new WeakMap(), n: 0 }));
    this.eye = eye;
    eye.n++;
    eye.picture.look(transform, camera.minZ);
    return true;
  }

  /** Whether nothing of `mesh` can show in the picture of the camera that looked last. */
  leaves(mesh: AbstractMesh): boolean {
    const { eye } = this;
    if (!eye || !may(mesh)) return false;
    const copies = copiesOf(mesh);
    // (A batch nobody told of: its bounds may not follow its copies.)
    if (!copies && (mesh as AbstractMesh & { hasThinInstances?: boolean }).hasThinInstances) return false;
    const { picture, n } = eye;
    let k = eye.known.get(mesh);
    if (!k) eye.known.set(mesh, (k = { copies: undefined, version: -1, boxes: null, last: 0, shown: n, asked: n }));
    // Switched off until now: as new.
    if (n - k.asked > 1) k.shown = n;
    k.asked = n;
    let boxes: ArrayLike<number> = this.box;
    if (copies) {
      mesh.computeWorldMatrix();
      if (copies !== k.copies || copies.version !== k.version) {
        k.copies = copies;
        k.boxes = joinBoxes(copies.now);
        k.version = copies.version;
        k.last = 0;
      }
      boxes = k.boxes!;
      if (!boxes.length) return false;
    } else bounds(mesh, this.box);
    let behind = false;
    // The box that showed last first: mostly it shows again, and one question will do.
    for (let i = 0, at = k.last < boxes.length ? k.last : 0; i < boxes.length; i += 6, at = at + 6 === boxes.length ? 0 : at + 6) {
      const seen = picture.sees(boxes, at);
      if (seen === SHOWS) {
        k.last = at;
        k.shown = n;
        return false;
      }
      if (seen === BEHIND) behind = true;
    }
    if (behind && n - k.shown < HOLD) return false;
    this.left++;
    return true;
  }
}

/**
 * Write a mesh's bounds into `box`, as this picture has them. Babylon places a mesh only as it walks the picked ones: what is left
 * out must be placed here, or it would stay where it was last drawn and never show again (a second call in a picture does nothing).
 */
function bounds(mesh: AbstractMesh, box: Float64Array): void {
  mesh.computeWorldMatrix();
  const { minimumWorld: lo, maximumWorld: hi } = mesh.getBoundingInfo().boundingBox;
  const room = mesh.isWorldMatrixFrozen ? 0.01 : ROOM;
  box[0] = lo.x - room;
  box[1] = lo.y - room;
  box[2] = lo.z - room;
  box[3] = hi.x + room;
  box[4] = hi.y + room;
  box[5] = hi.z + room;
}
