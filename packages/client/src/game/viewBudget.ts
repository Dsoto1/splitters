/**
 * Split screen's view budget (docs/SPLIT_SCREEN.md, section 8, "What each view gives up"): with more views on one
 * screen each view draws less, so the frame holds. The player's graphics tier (Low, Medium, High) stays the ceiling;
 * this is a multiplier table per view count on top of it, not a fourth tier. One view is the game as it always was.
 *
 * `?perfoff=viewbudget` draws every view at one view's budget, to measure what the table saves.
 */

export interface ViewBudget {
  /** Bloom's strength, times the tier's (0: off). */
  bloom: number;
  /** High's heat haze (and the other screen-wide distortion passes). */
  haze: boolean;
  /** Sky reflections on water and glass (the reflection probe). */
  reflections: boolean;
  /** How far props are drawn and change their level of detail, times the tier's. */
  propReach: number;
  /** How far a view draws glass (m): past it a view leaves out the panes' 32 m chunks (owner, 2026-12-15: "glass only"). */
  glassReach: number;
  /**
   * A terrain finer than 2 m drawn at every this-th vertex (Low's step, 2: a quarter of its triangles), the whole terrain:
   * the views can't each have their own while the level is merged into 128 m chunks (docs/SPLIT_SCREEN.md). 1: the tier's.
   */
  terrainStep: number;
  /** Characters casting shadows, per view (the tier's 12 with one view). */
  castersPerView: number;
  /** High's cascaded shadow map size for a further seat's view (px). */
  seatShadowSize: number;
  /** First person shows the whole body (false: arms only). */
  firstPersonBody: boolean;
  /** Splats and small effects, times the governor's caps, per view. */
  effects: number;
}

const ONE: ViewBudget = { bloom: 1, haze: true, reflections: true, propReach: 1, glassReach: Infinity, terrainStep: 1, castersPerView: 12, seatShadowSize: 2048, firstPersonBody: true, effects: 1 };
const TWO: ViewBudget = { bloom: 0.5, haze: false, reflections: true, propReach: 0.75, glassReach: 150, terrainStep: 1, castersPerView: 6, seatShadowSize: 2048, firstPersonBody: false, effects: 0.5 };
const FOUR: ViewBudget = { bloom: 0, haze: false, reflections: false, propReach: 0.5, glassReach: 100, terrainStep: 2, castersPerView: 4, seatShadowSize: 1024, firstPersonBody: false, effects: 0.25 };

/** The budget for `views` views on one screen (1 to 4); `on`: false draws every view at one view's (`?perfoff=viewbudget`). */
export function viewBudget(views: number, on = true): ViewBudget {
  if (!on || views <= 1) return ONE;
  return views === 2 ? TWO : FOUR;
}

/** Whether any of the square from (`x0`, `z0`), `size` wide, is within `reach` of (`x`, `z`) (the glass's chunks: view.ts). */
export function squareWithin(x0: number, z0: number, size: number, x: number, z: number, reach: number): boolean {
  const dx = Math.max(x0 - x, 0, x - (x0 + size));
  const dz = Math.max(z0 - z, 0, z - (z0 + size));
  return dx * dx + dz * dz <= reach * reach;
}
