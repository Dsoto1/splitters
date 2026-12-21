import { ANIM_SHARE_FINE } from './animLod.ts';
import { perfOn } from './perfSwitches.ts';

/**
 * The frame governor (docs/perf/2026-12-07-big-battles.md): big fights hold their frame rate on any map, ours or one
 * made in MapMaker that nobody tuned, by cutting optional work the player can't see while frames run late, and giving
 * it back once they don't.
 *
 * It watches the frames' intervals against the frame budget (the frame cap, at most 60 fps: 16.7 ms; 33.3 ms with a 30
 * cap) in half-second windows. When most of a window's frames are late two windows running, the load level steps up a
 * quarter; after a calm spell (every frame of a few seconds on time) it steps down a quarter. A step down that brings
 * the lateness back doubles the next calm spell (up to half a minute), so a machine on the edge doesn't swing. The
 * level the knobs read eases toward the stepped one (half a level a second), so nothing changes at once.
 *
 * Every knob cuts only what the player can't notice (docs/perf/2026-12-07-big-battles.md lists them): far
 * characters animated a rung slower, fewer far characters casting shadows, fewer minor effects and far splats; near
 * combat feedback (your hits, blasts near you, the characters near you) is never cut. No knob flashes or flickers
 * (Reduce flashing, docs/LOOK.md): a level changes slowly, and each knob changes what starts from then on or moves a
 * distance band a little at a time.
 *
 * `?govern=0.5` holds the level (tests, measuring a knob), `?govern=auto` lets it run in a driven page; `?perfoff=govern`
 * keeps it at 0. Browser tests' matches
 * (`?test=1`) and any page a script drives (`navigator.webdriver`: the e2e flows, the perf budgets of tools/perf) hold it
 * at 0 unless `?govern=` says otherwise: their pictures stay the same on a slow machine, and the perf budgets keep
 * measuring the whole cost (software rendering runs every frame late, so the governor would always be at its most).
 */

/** A window's frames are judged together (ms). */
export const GOVERN_WINDOW_MS = 500;
/** A frame is late past this share over the budget (vsync jitter and a missed refresh tell apart well before it). */
export const LATE_OVER = 1.2;
/** A window is slow when at least this share of its frames are late. */
export const SLOW_SHARE = 0.4;
/** A window is calm when at most this share of its frames are late. */
export const CALM_SHARE = 0.05;
/** Slow windows in a row that step the level up. */
export const RAISE_WINDOWS = 2;
/** A step of the level. */
export const LEVEL_STEP = 0.25;
/** Calm before a step down (ms); doubled after a step down that went late again, to CALM_MAX_MS. */
export const CALM_MS = 4000;
export const CALM_MAX_MS = 32000;
/** A step down that stays calm this long resets the calm spell to CALM_MS. */
const SETTLED_MS = 60000;
/** How fast the level the knobs read follows the stepped one (levels a second). */
export const EASE_PER_S = 0.5;
/** Frames longer than this (a hidden tab, a pause, a load) are left out: they say nothing about a fight. */
export const IGNORE_OVER_MS = 250;
/** The fastest rate the governor asks for (fps): a 120 Hz screen without a cap is judged at 60. */
export const TARGET_FPS = 60;

/** The frame budget (ms) for a frame cap (0: none). */
export function frameBudgetMs(cap: number): number {
  return 1000 / Math.min(cap > 0 ? cap : TARGET_FPS, TARGET_FPS);
}

export class FrameGovernor {
  /** The level the knobs read, 0 (nothing cut) to 1 (every knob at its most), eased. */
  level = 0;
  /** The stepped level `level` eases toward. */
  target = 0;
  /** A held level (`?govern=`), or null. */
  held: number | null = null;
  /** Level steps taken (up, down), for the performance overlay and recordings. */
  ups = 0;
  downs = 0;

  private windowStart = -1;
  private frames = 0;
  private late = 0;
  private slowRun = 0;
  private calmSince = -1;
  private calmNeed = CALM_MS;
  /** When the last step down was taken (-1: none since the last settle). */
  private downAt = -1;
  private lastAt = -1;

  /** A frame that started `frameMs` after the one before it, at `now` (ms); `budgetMs` the frame budget. */
  frame(now: number, frameMs: number, budgetMs: number): void {
    if (this.held !== null) {
      this.level = this.target = this.held;
      return;
    }
    const since = this.lastAt < 0 ? 0 : Math.min(1, (now - this.lastAt) / 1000);
    this.lastAt = now;
    if (this.level !== this.target) {
      const d = EASE_PER_S * since;
      this.level = this.level < this.target ? Math.min(this.target, this.level + d) : Math.max(this.target, this.level - d);
    }
    if (!(frameMs > 0) || frameMs > IGNORE_OVER_MS || !(budgetMs > 0)) return;
    if (this.windowStart < 0) this.windowStart = now;
    this.frames++;
    if (frameMs > budgetMs * LATE_OVER) this.late++;
    if (now - this.windowStart < GOVERN_WINDOW_MS) return;
    this.judge(now, this.late / this.frames);
    this.windowStart = now;
    this.frames = this.late = 0;
  }

  private judge(now: number, lateShare: number): void {
    if (lateShare >= SLOW_SHARE) {
      this.calmSince = -1;
      // A step down that brought the lateness back: the next calm spell is longer.
      if (this.downAt >= 0 && now - this.downAt < SETTLED_MS) {
        this.calmNeed = Math.min(CALM_MAX_MS, this.calmNeed * 2);
        this.downAt = -1;
      }
      if (++this.slowRun >= RAISE_WINDOWS) {
        this.slowRun = 0;
        if (this.target < 1) {
          this.target = Math.min(1, this.target + LEVEL_STEP);
          this.ups++;
        }
      }
      return;
    }
    this.slowRun = 0;
    if (lateShare > CALM_SHARE) {
      this.calmSince = -1;
      return;
    }
    if (this.downAt >= 0 && now - this.downAt >= SETTLED_MS) {
      this.downAt = -1;
      this.calmNeed = CALM_MS;
    }
    if (this.calmSince < 0) this.calmSince = now;
    if (this.target > 0 && now - this.calmSince >= this.calmNeed) {
      this.target = Math.max(0, this.target - LEVEL_STEP);
      this.downs++;
      this.downAt = now;
      this.calmSince = now;
    }
  }

  /**
   * The screen is split into `views` (docs/SPLIT_SCREEN.md, section 8, "Using what exists"): a split match starts at
   * a quarter (three or four views at a half) instead of 0, so its first seconds don't run late while the level climbs;
   * a machine with room eases back down after its calm spell, as from any level. Only raises the stepped level (it
   * eases there, nothing changes at once); one view, a held level or a level already higher: unchanged.
   */
  startAt(views: number): void {
    const start = splitStartLevel(views);
    if (this.held !== null || start <= this.target) return;
    this.target = start;
    this.calmSince = -1;
  }

  /** A new match: nothing cut, nothing remembered. */
  reset(): void {
    const held = this.held;
    Object.assign(this, new FrameGovernor());
    this.held = held;
    if (held !== null) this.level = this.target = held;
  }
}

/** The level a match on a screen split `views` ways starts at (FrameGovernor.startAt; `?perfoff=splitgovern`: 0). */
export function splitStartLevel(views: number): number {
  if (views <= 1 || !perfOn('splitgovern')) return 0;
  return views === 2 ? LEVEL_STEP : 2 * LEVEL_STEP;
}

/** The game's one governor (session.ts feeds it a frame at a time; the knobs read `governed`). */
export const governor = new FrameGovernor();
// (For the measuring tools: tools/perf/crowd-cost.mjs CROWD_GOVERN_AB holds its level by turns.)
(globalThis as unknown as { __governor: FrameGovernor }).__governor = governor;

/**
 * Set up from the page's address: `?govern=<0..1>` holds a level, `?govern=auto` lets it run; `?perfoff=govern`, or (without `?govern=`) a browser
 * test's match or a page a script drives (`automated`), holds 0.
 */
export function configureGovernor(search: string, automated: boolean): void {
  const q = new URLSearchParams(search).get('govern');
  const n = q === null || q === '' ? NaN : Number(q);
  governor.held = Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : q === 'auto' ? null : !perfOn('govern') || automated ? 0 : null;
  governor.reset();
}

/** `base` with `cut` of it taken off at the governor's full level (and that share of it at a part level). */
export function governed(base: number, cut: number, level = governor.level): number {
  return base * (1 - cut * level);
}

/** At the full level a character counts as this share smaller on screen (animLod.ts bands: a rung or so slower). */
export const SHARE_CUT = 0.45;

/**
 * A character's share of the view's height as the animation bands read it (animLod.ts animStepByShare): unchanged near
 * (bigger than ANIM_SHARE_FINE, within about 8 m: full detail every frame, always), smaller further off while the
 * governor cuts, so a far character steps a rung slower (each rate stays smoothed between evaluations).
 */
export function governedShare(share: number, level = governor.level): number {
  return share >= ANIM_SHARE_FINE ? share : Math.min(ANIM_SHARE_FINE, share * (1 - SHARE_CUT * level));
}

/** The nearest characters in view that cast shadows (view.ts SHADOW_CHARACTERS): half as many at the full level, never under 4. */
export function governedShadowCharacters(base: number, level = governor.level): number {
  return Math.max(Math.min(base, 4), Math.round(governed(base, 0.5, level)));
}

/** Within this of the camera (m) nothing a fight throws is cut, whatever the level (your hits, blasts beside you). */
export const GOVERN_NEAR = 15;

/**
 * The share of a hit's sparks and chips thrown at `at`, seen from `eye`: all of them within GOVERN_NEAR or with nothing
 * cut, down to 40 % at the full level (a bit or two of a far hit is a pixel).
 */
export function governedBits(eye: { x: number; y: number; z: number } | undefined, at: { x: number; y: number; z: number }, level = governor.level): number {
  if (level <= 0 || !eye) return 1;
  const d2 = (eye.x - at.x) ** 2 + (eye.y - at.y) ** 2 + (eye.z - at.z) ** 2;
  return d2 < GOVERN_NEAR * GOVERN_NEAR ? 1 : 1 - 0.6 * level;
}

/** Past this (m), an effect in view may step every third frame once the governor is at half its level or more. */
export const GOVERN_FAR = 40;

/**
 * How often an effect seen from `eye` steps, in frames (1: every frame), while the governor cuts (docs/perf/
 * 2026-12-07-big-battles.md, step 5): every frame with nothing cut or within GOVERN_NEAR (near ones look the same);
 * every second frame further off in view; every third past GOVERN_FAR, or anywhere off screen, from half the level. A
 * skipped frame's time is summed into the next step, so a far effect keeps its timing (no slow motion, no early or
 * late end); only its pieces move in bigger steps.
 */
export function governedStride(d2: number, onScreen: boolean, level = governor.level, blastAge = -1): number {
  if (level <= 0) return 1;
  if (!onScreen) return level >= 0.5 ? 3 : 2;
  if (d2 < GOVERN_NEAR * GOVERN_NEAR) return 1;
  // An explosion in view (VfxOptions.blast; `blastAge` its time in seconds) steps every frame at any distance while it
  // bursts, then every second frame (owner, 2026-12-11: far blasts stuttered); farBlastShare pays for it.
  if (blastAge >= 0) return blastAge < FAR_BLAST_BURST_S ? 1 : 2;
  return level >= 0.5 && d2 >= GOVERN_FAR * GOVERN_FAR ? 3 : 2;
}

/**
 * An explosion's burst (s of its own time): its fireball, flash, rings and shrapnel flying out fast, where a step every
 * third frame read as a stutter far off. After it, its smoke rises and thins slowly (a far blast's smoke moves under a
 * pixel a frame), stepped every second frame in view while the governor cuts.
 */
export const FAR_BLAST_BURST_S = 0.8;

/** Far explosions' thinning (farBlastShare) starts at this distance (m) ... */
export const FAR_BLAST_FROM = 25;
/** ... and is whole from this one (m). */
export const FAR_BLAST_TO = 60;
/** The share of an explosion's particles left at FAR_BLAST_TO and beyond, at the governor's half level or more. */
export const FAR_BLAST_SHARE = 0.5;
/**
 * A far explosion's particles are drawn (amount / count) to this power larger (farBlastAmount): half as many, each
 * 2^0.25 = 1.19 times as large. (√, the same area per particle, swelled a blast's outline by a fifth in the pictures:
 * its puffs overlap in a dense cloud, so the larger cards grew the cloud rather than filling gaps;
 * docs/pictures/far-blast-look.jpg.)
 */
export const FAR_BLAST_GROW = 0.25;
/** Emitters of fewer particles than this keep all of them (an explosion's core, its rings, a single flash). */
export const FAR_BLAST_MIN = 4;

/**
 * Far explosions, one rule (owner, 2026-12-11: "explosions far away stutter"): an explosion (VfxOptions.blast) in view
 * steps every frame through its burst at any distance and every second frame after (governedStride's `blastAge`), and
 * pays for it as it starts with fewer, larger particles far off. The share of each emitter's particles it puts out, seen
 * `d` m away: all within FAR_BLAST_FROM or with nothing cut; down to FAR_BLAST_SHARE at FAR_BLAST_TO and beyond (a
 * smooth ramp between), times the governor's level up to half (the level from which far effects stepped every third
 * frame). Far off, a blast's smoke puffs and sparks are a few pixels each: half as many, each a little larger
 * (farBlastAmount, FAR_BLAST_GROW), keep its outline and nearly all its cover, so it reads the same at that distance and
 * costs no more than its skipped frames saved (docs/perf/2026-12-07-big-battles.md, step 6). Colours, timing and fades
 * are the pack's.
 */
export function farBlastShare(d: number, level = governor.level): number {
  if (level <= 0 || d <= FAR_BLAST_FROM) return 1;
  const x = Math.min(1, (d - FAR_BLAST_FROM) / (FAR_BLAST_TO - FAR_BLAST_FROM));
  const ramp = x * x * (3 - 2 * x);
  return 1 - (1 - FAR_BLAST_SHARE) * ramp * Math.min(1, level * 2);
}

/**
 * An explosion emitter's particles at `share` (farBlastShare): its count, at least 2 (one of fewer than FAR_BLAST_MIN
 * keeps them all), and the size each is drawn at (times the pack's): (amount / count) ** FAR_BLAST_GROW.
 */
export function farBlastAmount(amount: number, share: number): { amount: number; size: number } {
  if (share >= 1 || amount < FAR_BLAST_MIN) return { amount, size: 1 };
  const n = Math.max(2, Math.round(amount * share));
  return { amount: n, size: (amount / n) ** FAR_BLAST_GROW };
}

/**
 * Debris thrown at `at` seen from `eye` (big battles step 5: each chunk is a physics body, the largest physics cost of a
 * busy map's fight): within GOVERN_NEAR or with nothing cut, every chunk for its whole time; further off, down to half
 * the chunks lying half as long at the full level (they still shrink away as ever, never popping). Decided as they are
 * thrown: a level change later leaves the chunks already lying alone.
 */
export function governedDebris(eye: { x: number; y: number; z: number } | undefined, at: { x: number; y: number; z: number }, level = governor.level): number {
  if (level <= 0 || !eye) return 1;
  const d2 = (eye.x - at.x) ** 2 + (eye.y - at.y) ** 2 + (eye.z - at.z) ** 2;
  return d2 < GOVERN_NEAR * GOVERN_NEAR ? 1 : 1 - 0.5 * level;
}
