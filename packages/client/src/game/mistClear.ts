/**
 * Mist burns off glowing liquids (fix batch 2026-12-08; docs/LOOK.md, "Lava and acid on High"): High's height fog
 * (skyEffects.ts) pools on the low ground, and on a map whose lowest ground is its lava (Cinder Foundry's pits) it laid
 * a pale haze over the whole pool, so the lava read near-white. The fog pass is told where the glowing pools' surfaces
 * are and leaves their own pixels nearly clear. Pure (map data in, numbers out), so tests read it.
 */
import type { MapEntity } from '@tiletrigger/shared';

/** Liquids that glow (waterVisuals.ts EMISSIVE). */
const GLOWING = new Set(['lava', 'acid']);
/** At most this many pools are passed to the fog pass (the biggest first). */
export const MIST_CLEAR_MAX = 8;
/** How far round a pool's edge and above or below its surface its pixels count as the pool (m). */
export const MIST_CLEAR_PAD = 0.6;

/**
 * The glowing pools' surfaces for the fog pass: `rects` four numbers a pool (x0, z0, x1, z1, padded by
 * MIST_CLEAR_PAD), `tops` its surface height, `count` how many (at most MIST_CLEAR_MAX; the largest kept).
 */
export function mistClearPools(entities: readonly MapEntity[]): { rects: Float32Array; tops: Float32Array; count: number } {
  const pools = entities
    .filter((e): e is Extract<MapEntity, { kind: 'water' }> => e.kind === 'water' && GLOWING.has((e as { liquid?: string }).liquid ?? 'water'))
    .map((e) => ({ x: e.position[0], z: e.position[2], top: e.position[1] + e.size[1], w: e.size[0], d: e.size[2] }))
    .sort((a, b) => b.w * b.d - a.w * a.d)
    .slice(0, MIST_CLEAR_MAX);
  const rects = new Float32Array(MIST_CLEAR_MAX * 4);
  const tops = new Float32Array(MIST_CLEAR_MAX);
  pools.forEach((p, i) => {
    rects.set([p.x - p.w / 2 - MIST_CLEAR_PAD, p.z - p.d / 2 - MIST_CLEAR_PAD, p.x + p.w / 2 + MIST_CLEAR_PAD, p.z + p.d / 2 + MIST_CLEAR_PAD], i * 4);
    tops[i] = p.top;
  });
  return { rects, tops, count: pools.length };
}

/** How clear of mist a point is (0 none .. 1 on a pool's surface), as the fog pass works it out (tests). */
export function mistClearAt(pools: ReturnType<typeof mistClearPools>, x: number, y: number, z: number): number {
  for (let i = 0; i < pools.count; i++) {
    const r = pools.rects.subarray(i * 4, i * 4 + 4);
    if (x >= r[0]! && x <= r[2]! && z >= r[1]! && z <= r[3]! && Math.abs(y - pools.tops[i]!) <= MIST_CLEAR_PAD) return 1;
  }
  return 0;
}
