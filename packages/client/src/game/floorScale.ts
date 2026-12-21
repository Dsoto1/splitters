/**
 * Split screen's last step (docs/SPLIT_SCREEN.md, section 8, "What each view gives up"): with three or four views, if
 * the frame governor already cuts all it can and frames still miss the floor (30 a second), the screen draws one step
 * coarser, at Performance's 75 % render scale, for the rest of the match. Once: a sharpness that came and went with the
 * load would show more than a softer picture that stays. The player's setting is the ceiling: one already at or below
 * 75 % is left as it is. `?perfoff=splitscale` never steps.
 */

/** The floor with three or four views (frames a second). */
export const FLOOR_FPS = 30;
/** The render ratio stepped down to (Performance: graphicsSettings.ts renderRatio). */
export const FLOOR_RATIO = 0.75;
/** A window of frames judged together (ms). */
export const FLOOR_WINDOW_MS = 1000;
/** A frame misses the floor past this share over its budget. */
export const FLOOR_LATE_OVER = 1.1;
/** A window misses when at least this share of its frames do. */
export const FLOOR_SHARE = 0.5;
/** Windows in a row that missed, with the governor at its most, before the step. */
export const FLOOR_WINDOWS = 2;
/** The governor's level that counts as "cutting all it can". */
export const GOVERNOR_MOST = 0.999;
/** Frames longer than this (a hidden tab, a pause, a load) say nothing and are left out (ms). */
const IGNORE_OVER_MS = 250;

export class FloorWatch {
  /** Stepped down (for the rest of the match). */
  stepped = false;
  private windowStart = -1;
  private frames = 0;
  private late = 0;
  private missed = 0;

  /** `views`: the views on the screen; fewer than three never step. */
  constructor(readonly views: number) {}

  /**
   * A frame that took `frameMs`, at `now` (ms), with the governor at `level` (0 to 1). True on the frame it steps
   * down (once).
   */
  frame(now: number, frameMs: number, level: number): boolean {
    if (this.stepped || this.views < 3) return false;
    if (!(frameMs > 0) || frameMs > IGNORE_OVER_MS) return false;
    // (Only while the governor is at its most: before that it has cheaper cuts to make.)
    if (level < GOVERNOR_MOST) {
      this.windowStart = -1;
      this.frames = this.late = this.missed = 0;
      return false;
    }
    if (this.windowStart < 0) this.windowStart = now;
    this.frames++;
    if (frameMs > (1000 / FLOOR_FPS) * FLOOR_LATE_OVER) this.late++;
    if (now - this.windowStart < FLOOR_WINDOW_MS) return false;
    this.missed = this.late / this.frames >= FLOOR_SHARE ? this.missed + 1 : 0;
    this.windowStart = now;
    this.frames = this.late = 0;
    if (this.missed < FLOOR_WINDOWS) return false;
    this.stepped = true;
    return true;
  }
}
