/**
 * Characters are built one a frame (GameView): the host adding a dozen bots, or a full match's first wave, built them
 * all in one long frame, a stall on every computer. A build (10-25 ms) runs just after the frame, outside its measured
 * spans (the "outside" time of a recording's hitches), so a slow frame no longer lets two or three through at once
 * (one per 16 ms it took, before); only a CPU-rendered page's very long frames (tests) still catch up that way.
 *
 * `turn()` waits for a build's turn; `frame(now)` (each frame, before it renders) lets the next ones go.
 *
 * GPT audit A04 (docs/audits/gpt/HITCHES.md): the catch-up follows the page's usual frame time (smoothed over the
 * frames before), not one frame's: a single stall in play (a 250 ms frame let 15 go, Jasper's 1.45 s one 90) now lets
 * one go, while a page that is always slow (CPU-rendered) still catches up after a few frames. A request whose body went
 * before its turn (`alive` false) is answered `false` there and doesn't take a permit (15 retired requests took all 15
 * and built 15 bodies only to dispose them, while the live one waited).
 */

/** Frames longer than this (ms: a CPU-rendered page) let more than one character be built after them (one per 16 ms). */
export const BUILD_CATCH_UP_MS = 250;

/** How fast the usual frame time follows the frames (a weight a frame). */
const SMOOTHING = 0.25;
/** The usual frame time to start from (ms): a page at 60 a second. */
const USUAL_START_MS = 1000 / 60;

interface Waiter {
  go: (built: boolean) => void;
  alive?: () => boolean;
}

export class BuildTurns {
  private readonly waiting: Waiter[] = [];
  private last: number;
  /** The page's usual frame time (ms), smoothed over the frames so far. */
  private usual = USUAL_START_MS;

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

  /** Resolves `true` on its turn, or `false` once it is found that `alive()` went false first (build nothing then). */
  turn(alive?: () => boolean): Promise<boolean> {
    return new Promise((go) => this.waiting.push({ go, alive }));
  }

  /**
   * One frame: lets one build go, or, on a page whose usual frame (before this one) is BUILD_CATCH_UP_MS or more, one
   * per 16 ms of this frame. Requests already retired are answered on the way without a permit. Returns how many built.
   */
  frame(now = performance.now()): number {
    const dt = now - this.last;
    const built = this.let(this.usual < BUILD_CATCH_UP_MS ? 1 : Math.max(1, Math.floor(dt / 16)));
    this.usual += (dt - this.usual) * SMOOTHING;
    this.last = now;
    return built;
  }

  /** A moment in which the page draws no frame (behind the loading screen, veilDraws.ts): one build goes. No frame, so the usual frame time stays. */
  between(): number {
    return this.let(1);
  }

  /** The next builds go, `permits` of them at most; how many there were. */
  private let(permits: number): number {
    let built = 0;
    while (permits > 0 && this.waiting.length) {
      const w = this.waiting.shift()!;
      if (w.alive && !w.alive()) {
        w.go(false);
        continue;
      }
      w.go(true);
      this.released();
      built++;
      permits--;
    }
    return built;
  }
}
