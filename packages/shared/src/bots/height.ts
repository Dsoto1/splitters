import type { Vec3 } from '../math.ts';

/**
 * Height over the ground round about (docs/bots/2026-12-11-review.md, fix 6): for a navmesh's sample places, the
 * lowest of the average heights of the 16 m cells within two cells of a point, so an upper floor, a roof or a raised
 * position reads as metres above the street beside it, and a hillside as about level. Built once per places list.
 */
const CELL = 16;
const ck = (x: number, z: number) => (Math.floor(x / CELL) + 4096) * 8192 + (Math.floor(z / CELL) + 4096);

export type GroundNear = (p: Vec3) => number;

const cache = new WeakMap<readonly Vec3[], GroundNear>();

export function groundNear(places: readonly Vec3[]): GroundNear {
  const had = cache.get(places);
  if (had) return had;
  const cellY = new Map<number, { sum: number; n: number }>();
  for (const p of places) {
    const k = ck(p.x, p.z);
    const c = cellY.get(k);
    if (c) {
      c.sum += p.y;
      c.n++;
    } else cellY.set(k, { sum: p.y, n: 1 });
  }
  const fn: GroundNear = (p) => {
    let low = Infinity;
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        const c = cellY.get(ck(p.x + dx * CELL, p.z + dz * CELL));
        if (c) low = Math.min(low, c.sum / c.n);
      }
    }
    return Number.isFinite(low) ? low : p.y;
  };
  cache.set(places, fn);
  return fn;
}

/**
 * A place's height as high ground (m): over the terrain right below it where the map has terrain (an upper floor, a
 * roof, a gantry), plus half of how far that terrain stands over the ground round about (a hilltop, a raised bank: not
 * every slope); on a map without terrain, over the ground round about.
 */
export function heightOver(places: readonly Vec3[], terrain?: ((x: number, z: number) => number | null) | null): (p: Vec3) => number {
  const near = groundNear(places);
  return (p) => {
    const t = terrain ? terrain(p.x, p.z) : null;
    if (t === null || t === undefined) return Math.max(0, p.y - near(p));
    return Math.max(0, p.y - t) + Math.max(0, t - near(p)) * 0.5;
  };
}

/** From this high over the ground round about (m): high ground (an upper floor, a roof, a raised position). */
export const HIGH_GROUND = 3;

/**
 * What high ground is worth to a pick, 0..1: nothing under HIGH_GROUND, then rising to full at 10 m (a 3rd floor, a
 * roof). Higher than that is worth no more: the climb grows, the view doesn't.
 */
export function highValue(height: number): number {
  if (height < HIGH_GROUND) return 0;
  return Math.min(1, 0.4 + ((height - HIGH_GROUND) / 7) * 0.6);
}

/**
 * The cost of getting from `from` to `to` in metres of walking: the level distance, plus each metre of climb as
 * `up` metres (stairs, ladders: slower than walking) and each metre down as `down` (stairs down are quick).
 */
export function climbDistance(level: number, from: Vec3, to: Vec3, up = 2, down = 1): number {
  const dy = to.y - from.y;
  return level + (dy > 0 ? dy * up : -dy * down);
}
