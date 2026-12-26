/**
 * Drawing behind the loading screen (VEIL-DRAWS, `?perfoff=veildraws`). Nobody sees those frames; they are drawn because
 * drawing is what readies the first ones of play. But while files are still coming in, a frame is also what holds them up:
 * a picture is unpacked in a worker and has to come back to the page between two frames, two to four at a time, and on a
 * slow machine a frame behind the loading screen takes half a second. So there, as long as something is on its way,
 * drawing gets a quarter of the time. Where frames are quick nothing is put off: they hold nothing up.
 */

/** Drawing's share of the time while files are coming in behind the loading screen. */
export const VEIL_SHARE = 0.25;
/** Frames that take less than this (ms) put none off. */
export const VEIL_SLOW_MS = 100;
/** No frame is put off longer than this (ms). */
export const VEIL_GAP_MS = 1500;

export class VeilDraws {
  private from = 0;
  private drawnAt: number | null = null;

  /**
   * Whether the frame at `now` (ms) is drawn: always, but for one behind the loading screen (`up`) with files on their way
   * (`waiting`). Asked every time the browser gives the page a frame: that it does so again is how we know the last one
   * is done. What the page itself spends on drawing says little: the graphics process does the work, and the page got 2
   * frames a second while each took it a few milliseconds.
   */
  due(now: number, up: boolean, waiting: number): boolean {
    if (this.drawnAt !== null) {
      const took = now - this.drawnAt;
      this.from = took < VEIL_SLOW_MS ? now : now + Math.min(VEIL_GAP_MS, took * (1 / VEIL_SHARE - 1));
      this.drawnAt = null;
    }
    return !up || waiting === 0 || now >= this.from;
  }

  /** A frame is being drawn, begun at `now` (ms): the next one waits until drawing is down to its share again. */
  draws(now: number): void {
    this.drawnAt = now;
  }
}
