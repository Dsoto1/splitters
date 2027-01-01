import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';

/**
 * Small chunks of debris far off fly along a worked-out arc and lie where one ray finds the ground, with no body in the
 * physics (docs/perf/2026-12-29-bodies, "far chunks"; `?perfoff=farchunks`: a body each). They are thrown, seen, counted
 * and gone as ever; what they lack is bouncing, and walls in their way.
 */

/** A chunk smaller than this many pixels in every view as it is thrown flies along an arc. */
export const FAR_CHUNK_PIXELS = 3;
/** Rays for landings a picture: the oldest first, more only while more than RAY_SHARE pictures' worth wait. */
const RAYS = 3;
const RAY_SHARE = 6;

/** One view: its eye, its height in pixels and its field of view now (vertical, radians). */
export interface ChunkView {
  x: number;
  y: number;
  z: number;
  height: number;
  fov: number;
}

/** How many pixels a chunk `size` m across fills in the view that shows it largest, wherever that view looks. */
export function chunkPixels(at: { x: number; y: number; z: number }, size: number, views: readonly ChunkView[]): number {
  let most = 0;
  for (const v of views) {
    const d = Math.max(0.1, Math.sqrt((at.x - v.x) ** 2 + (at.y - v.y) ** 2 + (at.z - v.z) ** 2));
    most = Math.max(most, (size * v.height) / (2 * d * Math.tan(v.fov / 2)));
  }
  return most;
}

/** What it asks of the world: the first still surface straight down from a point, null for none within `max` m. */
export type FloorRay = (x: number, y: number, z: number, max: number) => number | null;

/** How far down a landing is looked for (m): off a high wall's edge. */
const DEEPEST = 60;

/** One chunk on its arc, or lying. */
export class ChunkArc {
  /** Seconds since it was thrown, or since the floor under it went. */
  t = 0;
  lying = false;
  /** The ray has been cast for where it comes down. */
  sure = false;
  constructor(
    private x: number,
    private y: number,
    private z: number,
    private vx: number,
    private vy: number,
    private vz: number,
    private readonly spin: { x: number; y: number; z: number },
    readonly half: number,
    private floor: number,
  ) {}

  /** Seconds till its middle is `half` above `floor`. */
  private landsAt(g: number): number {
    const h = this.y - this.floor - this.half;
    if (h <= 0 && this.vy <= 0) return 0;
    return (this.vy + Math.sqrt(Math.max(0, this.vy * this.vy + 2 * g * h))) / g;
  }

  /** Where it comes down is looked up: under where it lands by what is known so far. */
  look(g: number, ray: FloorRay): void {
    this.sure = true;
    const at = this.lying ? 0 : this.landsAt(g);
    const top = this.lying ? this.y : Math.max(this.y, this.floor + this.half) + (this.vy > 0 ? (this.vy * this.vy) / (2 * g) : 0);
    const down = ray(this.x + this.vx * at, top + 0.05, this.z + this.vz * at, DEEPEST);
    const floor = down ?? this.floor - DEEPEST;
    if (this.lying) {
      if (floor > this.y - this.half - 0.05) return;
      // The floor has gone from under it: it falls on from here.
      this.lying = false;
      this.t = 0;
      this.vx = this.vy = this.vz = 0;
    }
    this.floor = floor;
  }

  /** `dt` seconds on: its place and turn into `position` and `turn`. False when it lay there already (nothing written). */
  step(dt: number, g: number, position: Vector3, turn: Quaternion): boolean {
    if (this.lying) return false;
    this.t += dt;
    const end = this.landsAt(g);
    // (Never down before its ray has said where.)
    const t = this.sure ? Math.min(this.t, end) : Math.min(this.t, end * 0.999);
    const [x, y, z] = [this.x + this.vx * t, this.y + this.vy * t - (g * t * t) / 2, this.z + this.vz * t];
    position.set(x, y, z);
    if (this.sure && this.t >= end) {
      this.lying = true;
      this.x = x;
      this.y = this.floor + this.half;
      this.z = z;
      position.y = this.y;
      Quaternion.RotationYawPitchRollToRef(this.spin.y * t, 0, 0, turn);
    } else Quaternion.RotationYawPitchRollToRef(this.spin.y * t, this.spin.x * t, this.spin.z * t, turn);
    return true;
  }
}

/** What the chunks ask of the effects world (shared sim/effectsPhysics.ts EffectsWorld). */
export interface ChunkGround {
  readonly gravity: number;
  /** Steps taken, and how often what stands still has changed. */
  readonly steps: number;
  readonly changes: number;
  raycast(from: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }, max: number): { dist: number } | null;
}

/** The rays still to be cast, a few a picture. */
export class ChunkRays {
  private waiting: ChunkArc[] = [];
  private changes = 0;
  /** The step at which a change was seen (-1: none open): rays know of it once another has been taken. */
  private changedAt = -1;

  add(a: ChunkArc): void {
    this.waiting.push(a);
  }

  get size(): number {
    return this.waiting.length;
  }

  /**
   * This picture's rays, at least a sixth of those waiting. When a wall has gone (or stands again), all that lie are
   * asked once more, as Rapier wakes the bodies that lay on it.
   */
  update(ground: ChunkGround, chunks: readonly { arc?: ChunkArc }[]): void {
    if (this.changes !== ground.changes) {
      this.changes = ground.changes;
      this.changedAt = ground.steps;
    }
    if (this.changedAt >= 0 && ground.steps > this.changedAt) {
      this.changedAt = -1;
      const already = new Set(this.waiting);
      for (const c of chunks) if (c.arc?.lying && !already.has(c.arc)) this.waiting.push(c.arc);
    }
    if (!this.waiting.length) return;
    const ray: FloorRay = (x, y, z, max) => {
      const hit = ground.raycast({ x, y, z }, { x: 0, y: -1, z: 0 }, max);
      return hit ? y - hit.dist : null;
    };
    const n = Math.min(this.waiting.length, Math.max(RAYS, Math.ceil(this.waiting.length / RAY_SHARE)));
    for (let i = 0; i < n; i++) this.waiting[i]!.look(ground.gravity, ray);
    this.waiting.splice(0, n);
  }
}
