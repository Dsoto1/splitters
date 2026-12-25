/**
 * Drawing behind the loading screen (VEIL-DRAWS, `?perfoff=veildraws`). Nobody sees those frames; they are drawn because
 * drawing is what readies the first ones of play. But while files are still coming in, a frame is also what holds them up:
 * a picture is unpacked in a worker and has to come back to the page between two frames, two to four at a time, and on a
 * slow machine a frame behind the loading screen takes half a second. So as long as something is on its way, drawing gets
 * a quarter of the time.
 */

/** Drawing's share of the time while files are coming in behind the loading screen. */
export const VEIL_SHARE = 0.25;
/** No frame is put off longer than this (ms). */
export const VEIL_GAP_MS = 1500;

export class VeilDraws {
  private from = 0;

  /** Whether the frame at `now` (ms) is drawn: always, but for one behind the loading screen (`up`) with files on their way (`waiting`). */
  due(now: number, up: boolean, waiting: number): boolean {
    return !up || waiting === 0 || now >= this.from;
  }

  /** A frame was drawn from `start` to `end` (ms): the next one waits until drawing is down to its share again. */
  drew(start: number, end: number): void {
    this.from = end + Math.min(VEIL_GAP_MS, (end - start) * (1 / VEIL_SHARE - 1));
  }
}
