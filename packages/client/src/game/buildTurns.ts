/**
 * Characters are built one a frame (GameView): the host adding a dozen bots, or a full match's first wave, built them
 * all in one long frame, a stall on every computer. A build (10-25 ms) runs just after the frame, outside its measured
 * spans (the "outside" time of a recording's hitches), so a slow frame no longer lets two or three through at once
 * (one per 16 ms it took, before); only a CPU-rendered page's very long frames (tests) still catch up that way.
 *
 * `turn()` waits for a build's turn; `frame(now)` (each frame, before it renders) lets the next ones go.
 */

/** Frames longer than this (ms: a CPU-rendered page) let more than one character be built after them (one per 16 ms). */
export const BUILD_CATCH_UP_MS = 250;

export class BuildTurns {
  private readonly waiting: (() => void)[] = [];
  private last: number;

  constructor(
    now = performance.now(),
    /** Each build let go (the performance probe's count). */
    private readonly released: () => void = () => {},
  ) {
    this.last = now;
  }

  /** Builds waiting for their turn. */
  get size(): number {
    return this.waiting.length;
  }

  turn(): Promise<void> {
    return new Promise((go) => this.waiting.push(go));
  }

  /** One frame: lets one build go, or one per 16 ms after a frame of BUILD_CATCH_UP_MS or more. Returns how many. */
  frame(now = performance.now()): number {
    const dt = now - this.last;
    let let_ = 0;
    for (let n = dt < BUILD_CATCH_UP_MS ? 1 : Math.floor(dt / 16); n > 0 && this.waiting.length; n--) {
      this.waiting.shift()!();
      this.released();
      let_++;
    }
    this.last = now;
    return let_;
  }
}
