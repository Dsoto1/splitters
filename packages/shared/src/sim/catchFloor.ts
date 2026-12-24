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
/** Over the feet: a step's height (what is lower is walked up), the knees, the waist of someone crouched. What a body can't pass stops one of them. */
const HEIGHTS = [0.35, 0.6, 0.95] as const;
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
  /** Whether the main area has ground between two heights. */
  mainBetween: (low: number, high: number) => boolean;
  ladders: readonly Ladder[];
  pads: readonly JumpPad[];
}

export class CatchFloor {
  private readonly known = new Map<number, boolean>();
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

  /** Whether a body gets from `p` on that floor back to the main area. Null: still looking (step, once a tick). The same all over ground that joins up. */
  leadsBack(p: Vec3): boolean | null {
    const { top, climb, ladders, pads, mainBetween } = this.world;
    this.hopeless ??= ![...ladders, ...pads].some((l) => Math.abs(l.pos.y - top) < climb) && !mainBetween(top - 1, top + climb);
    if (this.hopeless) return false;
    // (All four steps round it: the nearest may lie inside the wall somebody stands against.)
    let out = 0;
    for (const x of [Math.floor(p.x / STEP), Math.ceil(p.x / STEP)]) {
      for (const z of [Math.floor(p.z / STEP), Math.ceil(p.z / STEP)]) {
        const known = this.known.get(this.key(x, top, z));
        if (known) return true;
        if (known === undefined) this.search ??= this.look(x, z);
        else out++;
      }
    }
    return out === 4 ? false : null;
  }

  /** One tick's share of the search under way, counted in steps and not by the clock (matches repeat). */
  step(): void {
    for (let i = 0; this.search && i < SHARE; i++) if (this.search.next().done) this.search = null;
  }

  /** From step to step as a body goes: walking, or up onto what it can jump or climb onto, or down. */
  private *look(x0: number, z0: number): Generator<void, void> {
    const { physics, top, climb, inside, main } = this.world;
    const seen = new Set<number>([this.key(x0, top, z0)]);
    const open: [number, number, number][] = [[x0, top, z0]];
    let back = false;
    for (let i = 0; i < open.length && !back; i++) {
      const [x, y, z] = open[i]!;
      const at = { x: x * STEP, y, z: z * STEP };
      back = main(at) || this.takes(at);
      const roof = physics.moveRay({ ...at, y: y + 0.3 }, { x: 0, y: 1, z: 0 }, climb + 0.7);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const to = { x: at.x + dx * STEP, y, z: at.z + dz * STEP };
        if (!inside(to)) continue;
        // What lies highest there within a climb of here; the same ground again: nothing to look at.
        const reach = roof === null ? climb : Math.min(climb, roof - 0.65);
        const over = physics.moveRay({ ...to, y: y + reach + 0.35 }, { x: 0, y: -1, z: 0 }, y + reach + 0.55 - top);
        if (over === null || seen.has(this.key(x + dx, y + reach + 0.35 - over, z + dz))) continue;
        const higher = y + reach + 0.35 - over > y + 0.35;
        // On foot, over what a jump clears, or as high as the headroom here lets a climb go. (On foot under a ledge, and up onto it.)
        for (const up of reach > 1 ? [0, 1, reach] : [0]) {
          if (!this.free(at, { x: dx, y: 0, z: dz }, STEP, up)) continue;
          const from = y + up + 0.35;
          const down = physics.moveRay({ ...to, y: from }, { x: 0, y: -1, z: 0 }, from - top + 0.2);
          // (Zero: inside a wall.)
          if (down) {
            const k = this.key(x + dx, from - down, z + dz);
            if (this.known.get(k)) back = true;
            if (!seen.has(k)) open.push([x + dx, from - down, z + dz]);
            seen.add(k);
          }
          if (!higher) break;
        }
      }
      yield;
    }
    for (const k of seen) this.known.set(k, back);
  }

  /** A ladder or a jump pad by `at`, with nothing in between. */
  private takes(at: Vec3): boolean {
    return [...this.world.ladders, ...this.world.pads].some(({ pos }) => {
      const len = Math.hypot(pos.x - at.x, pos.z - at.z);
      if (len > NEAR || Math.abs(pos.y - at.y) > 1) return false;
      return len < 0.4 || this.free(at, { x: (pos.x - at.x) / len, y: 0, z: (pos.z - at.z) / len }, len - 0.35, 0);
    });
  }

  private free(at: Vec3, dir: Vec3, len: number, up: number): boolean {
    return HEIGHTS.every((h) => this.world.physics.moveRay({ x: at.x, y: at.y + up + h, z: at.z }, dir, len) === null);
  }

  /** A step's number: its place and which metre over the floor it is on. */
  private key(x: number, y: number, z: number): number {
    return ((x + 4096) * 8192 + (z + 4096)) * 256 + Math.max(0, Math.min(255, Math.round(y - this.world.top)));
  }
}
