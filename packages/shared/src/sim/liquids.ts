import { LAKE_UNDER, lakeFlood, lakeLevel, lakeRects } from '../map/lakes.ts';
import { riverBoxes, riverLines } from '../map/rivers.ts';
import type { Liquid, MapEntity, MapPath } from '../map/schema.ts';
import type { TerrainData } from '../map/terrain.ts';
import type { Vec3 } from '../math.ts';
import { TICK_RATE } from './constants.ts';

/** A body of liquid as movement and damage see it (axis-aligned). */
export interface LiquidBox {
  min: Vec3;
  max: Vec3;
  liquid: Liquid;
  /** A river's current here (m/s along x and z): it carries whoever is in it (movement.ts). */
  flow?: { x: number; z: number };
}

/**
 * The map's water, lava, acid and swamp (shared by the server and client prediction so both swim the same). A lake
 * (map/lakes.ts) is the cells its flood reaches on `terrain`, the ground as played, as a few boxes from under its bed
 * to its level; a dry lake, or one on a map with no terrain, is nothing. With `paths`, the map's rivers too.
 */
export function mapLiquids(entities: readonly MapEntity[], terrain?: TerrainData | null, paths?: readonly MapPath[] | null): LiquidBox[] {
  const out: LiquidBox[] = [];
  // Rivers (map/rivers.ts): the water over each river path's bed, as boxes over the terrain's cells.
  for (const r of riverLines(terrain, paths)) for (const b of riverBoxes(terrain!, r)) out.push({ min: { x: b.min[0], y: b.min[1], z: b.min[2] }, max: { x: b.max[0], y: b.max[1], z: b.max[2] }, liquid: b.liquid, ...(b.flow ? { flow: { x: b.flow[0], z: b.flow[1] } } : {}) });
  for (const e of entities) {
    if (e.kind !== 'water') continue;
    if (e.lake) {
      const f = terrain ? lakeFlood(terrain, e.position[0], e.position[2], lakeLevel(e)) : null;
      if (!f || !terrain) continue;
      const s = terrain.spacing;
      for (const r of lakeRects(terrain, f)) {
        out.push({ min: { x: terrain.origin[0] + r.c0 * s, y: f.lowest - LAKE_UNDER, z: terrain.origin[1] + r.r0 * s }, max: { x: terrain.origin[0] + (r.c1 + 1) * s, y: f.level, z: terrain.origin[1] + (r.r1 + 1) * s }, liquid: e.liquid });
      }
      continue;
    }
    const [x, y, z] = e.position;
    const [w, h, d] = e.size;
    out.push({ min: { x: x - w / 2, y, z: z - d / 2 }, max: { x: x + w / 2, y: y + h, z: z + d / 2 }, liquid: e.liquid });
  }
  return out;
}

/** The liquid a point is in, if any. */
export function liquidAt(liquids: readonly LiquidBox[], p: Vec3): LiquidBox | null {
  for (const l of liquids) if (p.x >= l.min.x && p.x <= l.max.x && p.z >= l.min.z && p.z <= l.max.z && p.y >= l.min.y && p.y <= l.max.y) return l;
  return null;
}

/**
 * The surface a floating vehicle rides on at `p` (see FLOAT in mounts.ts):
 * the top of the water or swamp whose column holds it, from the bottom of
 * the pool up to `above` m over the surface, or null. Lava and acid carry
 * nothing.
 */
export function floatSurface(liquids: readonly LiquidBox[], p: Vec3, above = 3): number | null {
  let top: number | null = null;
  for (const l of liquids) {
    if (l.liquid !== 'water' && l.liquid !== 'swamp') continue;
    if (p.x < l.min.x || p.x > l.max.x || p.z < l.min.z || p.z > l.max.z || p.y < l.min.y - 0.5 || p.y > l.max.y + above) continue;
    if (top === null || l.max.y > top) top = l.max.y;
  }
  return top;
}

/** How each liquid treats you: speed swimming and wading, and damage per second while your feet are in it. */
export const LIQUID_SPECS: Record<Liquid, { swim: number; wade: number; dps: number; label: string }> = {
  water: { swim: 0.7, wade: 0.85, dps: 0, label: 'Water' },
  swamp: { swim: 0.45, wade: 0.6, dps: 0, label: 'Swamp' },
  acid: { swim: 0.6, wade: 0.8, dps: 15, label: 'Acid' },
  lava: { swim: 0.5, wade: 0.7, dps: 45, label: 'Lava' },
};

/** Chest height above the feet: deeper than this you swim. */
export const SWIM_DEPTH = 1.0;
/** Seconds you can stay under water before drowning starts (then 10 damage a second). */
export const BREATH_SECONDS = 15;
/** Air comes back this many times as fast as it goes, with your eyes out of the water: all of it in under 4 s. (Until 2026-12-27 one gulp at the surface gave it all back.) */
export const BREATH_BACK = 4;

/**
 * One tick of air, counted in ticks of it used up (0: lungs full), so the match and the player's own page count it alike.
 * It stops where drowning starts: a long time under is no longer to get back than a whole breath.
 */
export const stepBreath = (used: number, under: boolean): number => (under ? Math.min(BREATH_SECONDS * TICK_RATE + 1, used + 1) : Math.max(0, used - BREATH_BACK));
/** Out of air: under water, this hurts. */
export const outOfAir = (used: number): boolean => used > BREATH_SECONDS * TICK_RATE;

/**
 * Jetpack fuel in whole units so the server and client prediction count it
 * identically: thrusting costs JET.burn a tick, resting recovers JET.regen.
 */
export const JET = {
  burn: 3,
  /** Recovered per tick while not thrusting: a full tank in 6 s. */
  regen: 2,
  max: 4 * TICK_RATE * 3,
  /** Upward acceleration while thrusting (m/s², net of gravity) and top climbing speed. */
  accel: 22,
  maxUp: 6.5,
};

/** One tick of fuel: thrusting burns it, otherwise it trickles back. */
export const stepJetFuel = (fuel: number, thrusting: boolean): number => (thrusting ? Math.max(0, fuel - JET.burn) : Math.min(JET.max, fuel + JET.regen));

/**
 * Where a straight path from `a` along unit `u` for `len` m runs through
 * water or swamp (spec §8: water soaks up a bullet's energy): the first
 * entry along the path and the total length under water, or null.
 */
export function waterSpan(liquids: readonly LiquidBox[], a: Vec3, u: Vec3, len: number): { enter: number; length: number } | null {
  let enter = Infinity;
  let length = 0;
  for (const l of liquids) {
    if (l.liquid !== 'water' && l.liquid !== 'swamp') continue;
    let t0 = 0;
    let t1 = len;
    for (const k of ['x', 'y', 'z'] as const) {
      const d = u[k];
      if (Math.abs(d) < 1e-12) {
        if (a[k] < l.min[k] || a[k] > l.max[k]) t1 = -1;
        continue;
      }
      const ta = (l.min[k] - a[k]) / d;
      const tb = (l.max[k] - a[k]) / d;
      t0 = Math.max(t0, Math.min(ta, tb));
      t1 = Math.min(t1, Math.max(ta, tb));
    }
    if (t1 > t0) {
      enter = Math.min(enter, t0);
      length += t1 - t0;
    }
  }
  return length > 0 ? { enter, length } : null;
}
