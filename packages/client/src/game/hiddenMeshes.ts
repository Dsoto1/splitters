import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { BEHIND, BehindWalls, BESIDE, findPieces, HIDING_WIDTH, SHOWS, wallSquares, type FlatPiece, type LevelFaces, type WallSquare } from './behindWalls.ts';
import { copiesOf, type SideCopies } from './sideCopies.ts';

/**
 * The meshes a camera needn't draw because nothing of them can show in its picture (`?perfoff=behindwalls`): all they draw stands
 * beside the view (a batch's copies lie here and there, its bounds are wide) or behind the level's walls (behindWalls.ts).
 *
 * Asked are the meshes that say where their copies stand (sideCopies.ts: trees, plants, props in squares, roads, fronts, light
 * fittings, the land past the border) and those that never move, by their bounds; everything else is drawn as before. Only a
 * camera's own pick is meant: shadows, the water's mirror and the sun's shafts keep their own lists. What showed is kept for
 * HOLD pictures, so nothing flickers in a gap finer than the depth picture's points.
 *
 * A player's body is asked more strictly: a gap finer than the points could show it some pictures late. It is left out only while
 * one wall alone hides all of it (behindWalls.ts `covering`: worked out, not by points), and drawn again in the same picture.
 */

/** Pictures a mesh is kept after something of it last showed: the depth picture's points come round again in as many. */
export const HOLD = 8;
/** Copies are asked by squares of this size (m) once there are more than a few of them. */
const COPY_SQUARE = 8;
const FEW = 6;
/** A mesh nobody told of and that could move is looked at again after this many pictures. */
const ASK_AGAIN = 30;

/** What is known of one mesh for one camera. */
interface Known {
  copies: SideCopies | undefined;
  version: number;
  /** Its boxes, six numbers each; none: it isn't asked (yet: `again`). */
  boxes: Float32Array | null;
  /** Its one box is its own bounds, read anew each time (it stands still, but may be moved and frozen again). */
  own: boolean;
  again: number;
  /** The box that showed last (asked first the next time), and in which picture. */
  last: number;
  shown: number;
}

/** One camera: its depth picture, what is known of the meshes, the wall that hid each body last, and how many pictures it drew. */
interface Eye {
  picture: BehindWalls;
  known: WeakMap<AbstractMesh, Known>;
  bodies: WeakMap<object, FlatPiece>;
  n: number;
}

/** Boxes near one another joined: one for each square of the map they lie in. */
export function joinBoxes(boxes: Float32Array, size = COPY_SQUARE): Float32Array {
  const n = boxes.length / 6;
  if (n <= FEW) return boxes;
  const squares = new Map<number, number[]>();
  for (let i = 0; i < boxes.length; i += 6) {
    const k = Math.floor((boxes[i]! + boxes[i + 3]!) / 2 / size) * 65536 + Math.floor((boxes[i + 2]! + boxes[i + 5]!) / 2 / size);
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

export class HiddenMeshes {
  private work: Generator<void, FlatPiece[]> | null;
  private squares: WallSquare[] = [];
  private readonly eyes = new WeakMap<object, Eye>();
  private eye: Eye | null = null;
  private readonly box = new Float64Array(6);
  /** Meshes left out of the last camera's picture (perf tools). */
  left = 0;

  /** `faces`: the level's walls, floors and roofs, opaque and never changing (MapStyler.wallFaces). */
  constructor(faces: readonly LevelFaces[]) {
    this.work = findPieces(faces);
  }

  /** The walls are gathered (nothing is hidden before). */
  get ready(): boolean {
    return !this.work;
  }

  /** Go on gathering the walls for about `ms`. */
  gather(ms: number, now: () => number = () => performance.now()): void {
    const end = now() + ms;
    while (this.work && now() < end) {
      const step = this.work.next();
      if (!step.done) continue;
      this.squares = wallSquares(step.value);
      this.work = null;
    }
  }

  /** A camera begins to pick what it draws. `width`: of its depth picture, a multiple of 16. */
  look(camera: { minZ: number }, transform: ArrayLike<number>, width = HIDING_WIDTH): void {
    this.left = 0;
    let eye = this.eyes.get(camera);
    if (!eye || eye.picture.width !== width) this.eyes.set(camera, (eye = { picture: new BehindWalls(this.squares, width, width / 2), known: new WeakMap(), bodies: new WeakMap(), n: HOLD }));
    this.eye = eye;
    eye.n++;
    eye.picture.look(transform, camera.minZ);
  }

  /** Whether nothing of `mesh` can show in the picture of the camera that looked last. */
  leaves(mesh: AbstractMesh): boolean {
    const eye = this.eye;
    if (!eye) return false;
    let k = eye.known.get(mesh);
    if (!k) eye.known.set(mesh, (k = { copies: undefined, version: -1, boxes: null, own: false, again: 0, last: 0, shown: 0 }));
    if (k.own && !bounds(mesh, k.boxes!)) (k.own = false), (k.boxes = null);
    const copies = copiesOf(mesh);
    if (copies ? copies !== k.copies || copies.version !== k.version : k.copies || (!k.boxes && eye.n >= k.again)) this.learn(mesh, k, copies, eye.n);
    const boxes = k.boxes;
    if (!boxes?.length) return false;
    const { picture, n } = eye;
    let behind = false;
    // The box that showed last first: mostly it shows again, and one question will do.
    for (let i = 0, at = k.last < boxes.length ? k.last : 0; i < boxes.length; i += 6, at = at + 6 === boxes.length ? 0 : at + 6) {
      const seen = picture.sees(boxes, at);
      if (seen === SHOWS) {
        k.last = at;
        k.shown = n;
        return false;
      }
      if (seen !== BESIDE) behind = true;
    }
    if (behind && n - k.shown < HOLD) return false;
    this.left++;
    return true;
  }

  /** Whether the level hides a body (its box round where it stands, meshSelection.ts BodyCull) from that camera. */
  leavesBody(root: object, b: { x: number; y: number; z: number; half: number; up: number; down: number }): boolean {
    const eye = this.eye;
    if (!eye) return false;
    const { box } = this;
    box[0] = b.x - b.half;
    box[1] = b.y - b.down;
    box[2] = b.z - b.half;
    box[3] = b.x + b.half;
    box[4] = b.y + b.up;
    box[5] = b.z + b.half;
    if (eye.picture.sees(box) !== BEHIND) return false;
    const last = eye.bodies.get(root) ?? null;
    const wall = eye.picture.covering(box, 0, last);
    if (wall && wall !== last) eye.bodies.set(root, wall);
    return wall !== null;
  }

  private learn(mesh: AbstractMesh, k: Known, copies: SideCopies | undefined, n: number): void {
    k.copies = copies;
    k.last = 0;
    k.own = false;
    k.boxes = null;
    if (copies) {
      k.version = copies.version;
      k.boxes = joinBoxes(copies.now);
      return;
    }
    // One that stands still, by its bounds: not one that says it must always be drawn, nor copies nobody told of.
    const thin = (mesh as AbstractMesh & { hasThinInstances?: boolean }).hasThinInstances;
    const box = new Float32Array(6);
    if (!mesh.alwaysSelectAsActiveMesh && !mesh.skeleton && !mesh.infiniteDistance && !thin && !mesh.parent && mesh.getTotalVertices() > 0 && bounds(mesh, box)) {
      k.boxes = box;
      k.own = true;
    } else k.again = n + ASK_AGAIN;
  }
}

/** Write a still mesh's bounds into `box`; false if it can move. */
function bounds(mesh: AbstractMesh, box: Float32Array): boolean {
  if (!mesh.isWorldMatrixFrozen) return false;
  const { minimumWorld: lo, maximumWorld: hi } = mesh.getBoundingInfo().boundingBox;
  box[0] = lo.x - 0.01;
  box[1] = lo.y - 0.01;
  box[2] = lo.z - 0.01;
  box[3] = hi.x + 0.01;
  box[4] = hi.y + 0.01;
  box[5] = hi.z + 0.01;
  return true;
}
