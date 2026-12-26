import type { GraphicsQuality } from './game/graphicsSettings.ts';
import { perfOn } from './game/perfSwitches.ts';

/**
 * Still things are drawn by squares, so that what lies out of view isn't drawn. For a kind there is little of that costs
 * more than it saves: a few hundred triangles in four squares are four draws, and four more in every pass drawn beside the
 * picture (docs/perf/2026-12-26-coi01-draws; `?perfoff=lightsquares`). A kind is light when all of it on the map comes to no
 * more triangles than this, and no more copies: its buffer is written again whenever one of them changes its detail.
 */
export const LIGHT_TRIANGLES = 20_000;
/** On Low, where triangles behind you weigh more than a draw saved. */
export const LIGHT_TRIANGLES_LOW = 5_000;
export const LIGHT_COPIES = 500;

/** The most triangles a light kind has on this setting; 0: no kind is light. */
export function lightLimit(quality: GraphicsQuality | string): number {
  if (!perfOn('lightsquares')) return 0;
  return quality === 'low' ? LIGHT_TRIANGLES_LOW : LIGHT_TRIANGLES;
}

/** Whether a kind with `triangles` in all and `copies` is drawn whole, in one square. */
export const isLight = (triangles: number, copies: number, limit: number): boolean => limit > 0 && triangles <= limit && copies <= LIGHT_COPIES;
