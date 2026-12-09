import { perfOn } from './perfSwitches.ts';

/**
 * What a match message's events start on screen, run on the frame's own time (big battles step 3,
 * docs/perf/2026-12-07-big-battles.md "Net in").
 *
 * A snapshot's events used to start their visuals inside the message handler: a remote shot's flash and tracer, a
 * round's hole, a kill's blood pool, a blast's scorch, glass and debris. As a fight comes into view that is dozens at
 * once, and the handler ran 55-91 ms (the owner's St. Jasper's recording) before the frame could start. Now the handler
 * does what the game needs from an event at once (scores, the feed, hit markers, damage, sounds, prediction, a body's
 * shove and flinch) and hands each visual here; the next frame runs them before it draws, so with time to spare they
 * show on the same frame as before. When a burst is more than the frame's share (FX_BUDGET_MS, less while the frame
 * governor cuts), the rest wait a frame or two, oldest first:
 *
 * - near the camera (GOVERN_NEAR) or yours: always run in the first frame, whatever the budget (combat feedback);
 * - at least one waiting visual runs every frame, so a queue always empties;
 * - a passing one (a flash, a tracer, sparks) further off that was already put off a frame and has waited over
 *   FX_STALE_MS is let go: it would show late, after the moment it belonged to (as a hidden tab's or a backlog's visual events already are). A lasting one
 *   (a hole, a blood pool, a scorch, glass, debris) always runs.
 *
 * Nothing about the match waits here: this is only what is drawn. Browser tests and pages a script drives run every
 * visual each frame (no budget) unless the address says `?fxbudget=<ms>` or `?fxbudget=auto`; `?perfoff=eventfx` runs
 * each visual inside the handler, as before.
 */

export interface FxPoint {
  x: number;
  y: number;
  z: number;
}

/** A frame's share for message visuals (ms), with nothing cut. */
export const FX_BUDGET_MS = 4;
/** The share at the governor's full level (ms). */
export const FX_BUDGET_CUT_MS = 2;
/** A passing visual further off than GOVERN_NEAR that has waited longer than this (ms) is let go. */
export const FX_STALE_MS = 400;

interface Job {
  run: (() => void) | null;
  /** Where it shows (any of them near the camera makes it near); none (null or empty): it runs as near. */
  at: FxPoint | readonly FxPoint[] | null;
  transient: boolean;
  /** Queued before drain number `frame`. */
  frame: number;
  queuedAt: number;
}

export interface EventFxStats {
  /** Visuals handed in. */
  queued: number;
  /** Run in the first frame after their message. */
  onTime: number;
  /** Run a frame or more later (a burst over the frame's share). */
  late: number;
  /** Let go: passing, far, waited too long. */
  dropped: number;
  /** Most waiting at a frame's start. */
  most: number;
  /** Most ms one frame spent on them. */
  longestMs: number;
}

export class EventFx {
  readonly stats: EventFxStats = { queued: 0, onTime: 0, late: 0, dropped: 0, most: 0, longestMs: 0 };
  /** Off: every visual runs when handed in (`?perfoff=eventfx`). */
  readonly immediate: boolean;
  /** Fixed budget (ms; Infinity: no budget), or null for the governed one. */
  budgetMs: number | null;
  private queue: Job[] = [];
  /** The far ones of a drain, and finished jobs kept for the next visuals (a fight hands in hundreds a second). */
  private rest: Job[] = [];
  private spare: Job[] = [];
  private drains = 0;

  /** While this says so (a hidden tab: no frames come to run them), visuals run when handed in. */
  private readonly passThrough: () => boolean;

  constructor(opts: { immediate?: boolean; budgetMs?: number | null; near?: number; passThrough?: () => boolean } = {}) {
    this.immediate = opts.immediate ?? !perfOn('eventfx');
    this.passThrough = opts.passThrough ?? (() => false);
    this.budgetMs = opts.budgetMs ?? null;
    this.near2 = (opts.near ?? 15) ** 2;
  }

  private readonly near2: number;

  /** Visuals waiting. */
  get waiting(): number {
    return this.queue.length;
  }

  /**
   * Hand in a visual: `run` draws it, `at` is where (none: treated as near). `transient`: a passing visual that may be let
   * go if it has to wait (flashes, tracers, sparks); otherwise it always runs.
   */
  add(run: () => void, at: FxPoint | readonly FxPoint[] | null, transient: boolean, now = performance.now()): void {
    this.stats.queued++;
    if (this.immediate || this.passThrough()) {
      this.stats.onTime++;
      run();
      return;
    }
    const j = this.spare.pop() ?? { run: null, at: null, transient: false, frame: 0, queuedAt: 0 };
    j.run = run;
    j.at = at;
    j.transient = transient;
    j.frame = this.drains;
    j.queuedAt = now;
    this.queue.push(j);
  }

  /** Whether a job shows near `eye`. */
  private nearTo(job: Job, eye: FxPoint): boolean {
    const at = job.at;
    if (at === null) return true;
    if (!Array.isArray(at)) return this.nearPoint(at as FxPoint, eye);
    const list = at as readonly FxPoint[];
    if (!list.length) return true;
    for (let i = 0; i < list.length; i++) if (this.nearPoint(list[i]!, eye)) return true;
    return false;
  }

  private nearPoint(p: FxPoint, eye: FxPoint): boolean {
    return (p.x - eye.x) ** 2 + (p.y - eye.y) ** 2 + (p.z - eye.z) ** 2 < this.near2;
  }

  /** A job done (run or let go): kept for the next visual, holding nothing. */
  private retire(j: Job): void {
    j.run = null;
    j.at = null;
    if (this.spare.length < 512) this.spare.push(j);
  }

  /**
   * At a frame's start: run what is waiting, near ones first, then oldest first until `budgetMs` is spent (at least one).
   * `clock` is for tests.
   */
  drain(eye: FxPoint, level: number, now = performance.now(), clock: () => number = () => performance.now()): void {
    const frame = this.drains++;
    const q = this.queue;
    if (!q.length) return;
    this.stats.most = Math.max(this.stats.most, q.length);
    const budget = this.budgetMs ?? FX_BUDGET_MS - (FX_BUDGET_MS - FX_BUDGET_CUT_MS) * Math.max(0, Math.min(1, level));
    const t0 = clock();
    // The two lists swap roles each drain (no new arrays): `q` is drained into `rest`, the queue starts empty again.
    const rest = this.rest;
    rest.length = 0;
    this.queue = this.spareQueue;
    this.queue.length = 0;
    // Near or with no place: this frame, whatever it costs.
    for (let i = 0; i < q.length; i++) {
      const j = q[i]!;
      if (this.nearTo(j, eye)) this.runJob(j, frame);
      else rest.push(j);
    }
    q.length = 0;
    this.spareQueue = q;
    let ran = 0;
    for (let i = 0; i < rest.length; i++) {
      const j = rest[i]!;
      if (j.transient && j.frame < frame && now - j.queuedAt > FX_STALE_MS) {
        this.stats.dropped++;
        this.retire(j);
        continue;
      }
      if (ran > 0 && clock() - t0 >= budget) {
        // Over the share: the rest wait for the next frame (still in order; any a run handed in go after them).
        const added = this.queue;
        const next = this.spareQueue;
        next.length = 0;
        for (let k = i; k < rest.length; k++) next.push(rest[k]!);
        for (let k = 0; k < added.length; k++) next.push(added[k]!);
        added.length = 0;
        this.spareQueue = added;
        this.queue = next;
        break;
      }
      this.runJob(j, frame);
      ran++;
    }
    rest.length = 0;
    this.stats.longestMs = Math.max(this.stats.longestMs, clock() - t0);
  }

  /** Run one job (counted on time or late) and keep its record. */
  private runJob(j: Job, frame: number): void {
    if (j.frame < frame) this.stats.late++;
    else this.stats.onTime++;
    const run = j.run;
    this.retire(j);
    try {
      run?.();
    } catch (e) {
      // One visual failing (a body gone meanwhile) doesn't take the others with it.
      console.error(e);
    }
  }

  /** The queue's other list (drain swaps them). */
  private spareQueue: Job[] = [];

  /** Run everything waiting now (the match is ending, the page is hidden: nothing should be left half-shown). */
  flushAll(): void {
    const q = this.queue;
    this.queue = [];
    for (const j of q) {
      this.stats.onTime++;
      const run = j.run;
      this.retire(j);
      try {
        run?.();
      } catch (e) {
        console.error(e);
      }
    }
  }

  /** Drop everything waiting (a new round, leaving the match). */
  clear(): void {
    for (const j of this.queue) this.retire(j);
    this.queue = [];
  }
}

/**
 * The budget from the page's address: `?fxbudget=<ms>` a fixed one, `?fxbudget=auto` the governed one; otherwise the
 * governed one, but none (every visual each frame) in a browser test's match or a page a script drives (`automated`).
 */
export function fxBudgetFrom(search: string, automated: boolean): number | null {
  const q = new URLSearchParams(search).get('fxbudget');
  if (q === 'auto') return null;
  const n = q === null || q === '' ? NaN : Number(q);
  if (Number.isFinite(n) && n >= 0) return n;
  return automated ? Infinity : null;
}
