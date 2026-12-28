import type { GraphicsQuality } from './game/graphicsSettings.ts';
import { perfOn } from './game/perfSwitches.ts';

/**
 * Still things are drawn by squares, so that what lies out of view isn't drawn. For a kind there is little of that costs
 * more than it saves: a few hundred triangles in four squares are four draws, and four more in every pass drawn beside the
 * picture (docs/perf/2026-12-26-coi01-draws; `?perfoff=lightsquares`). A kind is light when all of it on the map comes to no
 * more triangles than this, and no more copies: its buffer is written again whenever one of them changes its detail. And only
 * when it lies in LIGHT_SQUARES squares or more: from most places one sees more than one of them then, where all of a kind
 * in two is often out of view, and drawn whole it never is.
 */
export const LIGHT_TRIANGLES = 20_000;
/** On Low, where triangles behind you weigh more than a draw saved. */
export const LIGHT_TRIANGLES_LOW = 5_000;
export const LIGHT_COPIES = 500;
export const LIGHT_SQUARES = 3;

/** The most triangles a light kind has on this setting; 0: no kind is light. */
export function lightLimit(quality: GraphicsQuality | string): number {
  if (!perfOn('lightsquares')) return 0;
  return quality === 'low' ? LIGHT_TRIANGLES_LOW : LIGHT_TRIANGLES;
}

/** Whether a kind with `triangles` in all and `copies`, lying in `squares`, is drawn whole. */
export const isLight = (triangles: number, copies: number, squares: number, limit: number): boolean => limit > 0 && triangles <= limit && copies <= LIGHT_COPIES && squares >= LIGHT_SQUARES;

/** How many squares the things lie in (`at`: the square of each), counted no further than it matters. */
export function squaresOf<T>(things: Iterable<T>, at: (t: T) => string): number {
  const seen = new Set<string>();
  for (const t of things) if (seen.add(at(t)).size >= LIGHT_SQUARES) break;
  return seen.size;
}
