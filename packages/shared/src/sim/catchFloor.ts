/**
 * The way back up from the unseen floor under a map (map/geometry.ts groundBoxes: just under the map's lowest floor, to the
 * edge of the map). The navmesh doesn't have it, so the out-of-play watch can't ask for a route. On a map all on one level it
 * is ground like any other, a step below the tiles; under a yard with a cellar it is metres down, and whoever stepped off the
 * yard's edge never got out (Ravenscroft Hall).
 */
import type { PhysicsWorld } from './physics.ts';
import type { JumpPad, Ladder } from './movement.ts';
import type { Vec3 } from '../math.ts';

/** The search goes in steps this long (m): under a body's width, so no gap a body fits through is missed. */
const STEP = 0.5;
/** A ladder's or a pad's foot this near (m) can be taken. */
const NEAR = 1;
/** Over the feet: a step's height (what is lower is walked up) and the knees. What a body can't pass stops one of them, or a third at the top of the gap it needs. */
const HEIGHTS = [0.35, 0.6] as const;
/** The gap (m) a body on its feet needs, near enough: the waist of someone crouched. For whoever doesn't lie down to get out (bots; floaters can't), and for a jump or a climb. */
export const GAP_ON_FEET = 0.95;
/** ...and one lying down: this much (m) over its height. Every size gets through 7 cm over it and none through 6 (outOfBounds.test.ts). */
export const GAP_OVER_LYING = 0.06;
/** Steps along a block: where nothing at all stands on the floor, the search takes a block as one step (Riot Junction's floor is 45,000 m²). */
const BLOCK = 4;
/** A tick's share of the search, in steps walked. */
const SHARE = 80;

export interface CatchFloorWorld {
  physics: PhysicsWorld;
  /** The floor's height. */
  top: number;
  /** How far up a body gets from standing: a jump and its reach. */
  climb: number;
  inside: (p: Vec3) => boolean;
  /** Whether `p` stands on the main area's ground. */
  main: (p: Vec3) => boolean;
  /** Whether any navmesh lies within `half` of `p`. */
  navNear: (p: Vec3, half: Vec3) => boolean;
  /** Whether the main area has ground between two heights. */
  mainBetween: (low: number, high: number) => boolean;
  ladders: readonly Ladder[];
  pads: readonly JumpPad[];
}

/** What is known for bodies that need one gap: what a small one crawls under stops a large one. By step, and by empty block, whether it leads back. */
interface Ground {
  heights: readonly number[];
  steps: Map<number, boolean>;
  blocks: Map<number, boolean>;
}

const onFoot = (gap: number): readonly number[] => [...HEIGHTS.filter((h) => h < gap), gap];
const UP = onFoot(GAP_ON_FEET);

export class CatchFloor {
  private readonly grounds = new Map<number, Ground>();
  /** By block: whether the floor is empty there. */
  private readonly empties = new Map<number, boolean>();
  private search: Generator<void, void> | null = null;
  /** No ground of the main area, ladder or pad within a climb of the floor anywhere: nothing to look for. Undefined: not asked yet. */
  private hopeless: boolean | undefined;
  private world: CatchFloorWorld;

  constructor(world: CatchFloorWorld) {
    this.world = world;
  }

  /** Whether somebody standing at `p` stands on that floor. */
  under(p: Vec3): boolean {
    return Math.abs(p.y - this.world.top) < 0.15;
  }

  /**
   * Whether a body that gets through a gap `gap` high (m) gets from `p` on that floor back to the main area. Null: still looking (step, once a tick).
   * The same all over ground that joins up.
   */
  leadsBack(p: Vec3, gap: number): boolean | null {
    const { top, climb, ladders, pads, mainBetween } = this.world;
    this.hopeless ??= ![...ladders, ...pads].some((l) => Math.abs(l.pos.y - top) < climb) && !mainBetween(top - 1, top + climb);
    if (this.hopeless) return false;
    let ground = this.grounds.get(gap);
    if (!ground) this.grounds.set(gap, (ground = { heights: onFoot(gap), steps: new Map(), blocks: new Map() }));
    // (All four steps round it: the nearest may lie inside the wall somebody stands against.)
    let out = 0;
    const unknown: [number, number][] = [];
    for (const x of new Set([Math.floor(p.x / STEP), Math.ceil(p.x / STEP)])) {
      for (const z of new Set([Math.floor(p.z / STEP), Math.ceil(p.z / STEP)])) {
        const known = knownAt(ground, x, top, z, top);
        if (known) return true;
        if (known === undefined) unknown.push([x, z]);
        else out++;
      }
    }
    // One not looked at beside one that leads nowhere: it lies in or behind the wall, unless a body gets there from here.
    // (Else somebody walking along a wall stood at a new place each half metre, and was never put back.)
    const next = unknown.find(([x, z]) => !out || this.reaches(ground, p, x * STEP, z * STEP));
    if (!next) return false;
    this.search ??= this.look(ground, ...next);
    return null;
  }

  /** Whether nothing stands between a body at `p` and the step at (x, z). */
  private reaches(ground: Ground, p: Vec3, x: number, z: number): boolean {
    const len = Math.hypot(x - p.x, z - p.z);
    return len < 0.01 || this.free({ ...p, y: this.world.top }, { x: (x - p.x) / len, y: 0, z: (z - p.z) / len }, len + 0.05, 0, ground.heights);
  }

  /** One tick's share of the search under way, counted in steps and not by the clock (matches repeat). */
  step(): void {
    for (let i = 0; this.search && i < SHARE; i++) if (this.search.next().done) this.search = null;
  }

  /** From step to step as a body goes: walking, or up onto what it can jump or climb onto, or down. */
  private *look(ground: Ground, x0: number, z0: number): Generator<void, void> {
    const { physics, top, climb, inside, main } = this.world;
    const seen = new Set<number>([key(x0, top, z0, top)]);
    const blocks = new Set<number>();
    const has = (x: number, y: number, z: number): boolean => seen.has(key(x, y, z, top)) || (this.under({ x, y, z }) && blocks.has(blockKey(x, z)));
    // (`edge`: a step along an empty block's side, looked at for itself.)
    const open: [x: number, y: number, z: number, edge?: boolean][] = [[x0, top, z0]];
    let back = false;
    for (let i = 0; i < open.length && !back; i++) {
      const [x, y, z, edge] = open[i]!;
      if (!edge && this.onEmpty(x, y, z)) {
        // Nothing stands in this block: all of it is reached, and so is whatever borders on it.
        const b = blockKey(x, z);
        if (blocks.has(b)) continue;
        blocks.add(b);
        back = ground.blocks.get(b) === true;
        const [x1, z1] = [Math.floor(x / BLOCK) * BLOCK, Math.floor(z / BLOCK) * BLOCK];
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          // The step on this side nearest the corner, and the one over the border from it.
          const [ex, ez] = [x1 + (dx > 0 ? BLOCK - 1 : 0), z1 + (dz > 0 ? BLOCK - 1 : 0)];
          if (this.onEmpty(ex + dx, top, ez + dz)) open.push([ex + dx, top, ez + dz]);
          else for (let k = 0; k < BLOCK; k++) open.push([ex + (dz ? k : 0), top, ez + (dx ? k : 0), true]);
        }
        yield;
        continue;
      }
      const at = { x: x * STEP, y, z: z * STEP };
      back = main(at) || this.takes(ground, at);
      const roof = physics.moveRay({ ...at, y: y + 0.3 }, { x: 0, y: 1, z: 0 }, climb + 0.7);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const to = { x: at.x + dx * STEP, y, z: at.z + dz * STEP };
        if (!inside(to)) continue;
        // What lies highest there within a climb of here; the same ground again: nothing to look at.
        const reach = roof === null ? climb : Math.min(climb, roof - 0.65);
        const over = physics.moveRay({ ...to, y: y + reach + 0.35 }, { x: 0, y: -1, z: 0 }, y + reach + 0.55 - top);
        if (over === null || has(x + dx, y + reach + 0.35 - over, z + dz)) continue;
        const higher = y + reach + 0.35 - over > y + 0.35;
        // On foot, over what a jump clears, or as high as the headroom here lets a climb go. (On foot under a ledge, and up onto it.)
        for (const up of reach > 1 ? [0, 1, reach] : [0]) {
          if (!this.free(at, { x: dx, y: 0, z: dz }, STEP, up, up ? UP : ground.heights)) continue;
          const from = y + up + 0.35;
          const down = physics.moveRay({ ...to, y: from }, { x: 0, y: -1, z: 0 }, from - top + 0.2);
          // (Zero: inside a wall.)
          if (down) {
            const k = key(x + dx, from - down, z + dz, top);
            if (knownAt(ground, x + dx, from - down, z + dz, top)) back = true;
            if (!has(x + dx, from - down, z + dz)) open.push([x + dx, from - down, z + dz]);
            seen.add(k);
          }
          if (!higher) break;
        }
      }
      yield;
    }
    for (const k of seen) ground.steps.set(k, back);
    for (const b of blocks) ground.blocks.set(b, back);
  }

  /** Whether step (x, z) is on the floor itself, in a block with nothing on it: no wall, slab or roof within a climb, no navmesh, ladder or pad, all inside the bounds. */
  private onEmpty(x: number, y: number, z: number): boolean {
    if (!this.under({ x, y, z })) return false;
    const b = blockKey(x, z);
    const was = this.empties.get(b);
    if (was !== undefined) return was;
    const { physics, top, climb, inside, navNear, ladders, pads } = this.world;
    const [x0, z0] = [Math.floor(x / BLOCK) * BLOCK * STEP, Math.floor(z / BLOCK) * BLOCK * STEP];
    // From its first step to its last, and a step more all round (to the next block's).
    const [min, max] = [{ x: x0 - STEP, y: top + 0.02, z: z0 - STEP }, { x: x0 + BLOCK * STEP, y: top + climb + 1, z: z0 + BLOCK * STEP }];
    const half = (max.x - min.x) / 2;
    const empty =
      [min, max].every((p) => inside(p)) &&
      [[min.x, min.z], [max.x, min.z], [min.x, max.z], [max.x, max.z]].every(([cx, cz]) => physics.moveRay({ x: cx!, y: top + 0.3, z: cz! }, { x: 0, y: -1, z: 0 }, 0.4) !== null) &&
      ![...ladders, ...pads].some(({ pos: p }) => p.x > min.x - NEAR && p.x < max.x + NEAR && p.z > min.z - NEAR && p.z < max.z + NEAR && Math.abs(p.y - top) < climb) &&
      physics.moveClear(min, max) &&
      !navNear({ x: min.x + half, y: top, z: min.z + half }, { x: half, y: 1, z: half });
    this.empties.set(b, empty);
    return empty;
  }

  /** A ladder or a jump pad by `at`, with nothing in between. */
  private takes(ground: Ground, at: Vec3): boolean {
    return [...this.world.ladders, ...this.world.pads].some(({ pos }) => {
      const len = Math.hypot(pos.x - at.x, pos.z - at.z);
      if (len > NEAR || Math.abs(pos.y - at.y) > 1) return false;
      return len < 0.4 || this.free(at, { x: (pos.x - at.x) / len, y: 0, z: (pos.z - at.z) / len }, len - 0.35, 0, ground.heights);
    });
  }

  private free(at: Vec3, dir: Vec3, len: number, up: number, heights: readonly number[]): boolean {
    return heights.every((h) => this.world.physics.moveRay({ x: at.x, y: at.y + up + h, z: at.z }, dir, len) === null);
  }
}

/** The number of the block step (x, z) is in. */
const blockKey = (x: number, z: number): number => (Math.floor(x / BLOCK) + 4096) * 8192 + Math.floor(z / BLOCK) + 4096;
/** A step's number: its place and which metre over the floor (`top`) it is on. */
const key = (x: number, y: number, z: number, top: number): number => ((x + 4096) * 8192 + (z + 4096)) * 256 + Math.max(0, Math.min(255, Math.round(y - top)));
const knownAt = (g: Ground, x: number, y: number, z: number, top: number): boolean | undefined =>
  g.steps.get(key(x, y, z, top)) ?? (Math.abs(y - top) < 0.15 ? g.blocks.get(blockKey(x, z)) : undefined);
