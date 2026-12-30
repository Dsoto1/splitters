import { perfOn } from './perfSwitches.ts';
import { screenShare } from './ragdollBudget.ts';
/**
 * Character animation LOD (docs/PERF_96.md, "Market Town on an M1 Pro", "Performance round 4"): how often a character
 * in view is animated (its clips sampled, bones, aim and grip worked out), how much of the after-clip work it gets,
 * and whether the frames between evaluations are smoothed. Pure, so it is tested on its own (client/test/animLod.test.ts).
 *
 * Round 4 judges by **size on screen**, a standing character's height as a share of the view's (ragdollBudget's
 * screenShare: the distance and the field of view, so a scope brings far characters back to a full rate), and smooths
 * every reduced rate: between evaluations the skin is drawn part way from the one before the last evaluated pose to the
 * last (CharacterAnimator's pose blend), so a far character's run is fluid instead of stepping 8-20 times a second. At
 * the usual field of view: every frame to about 15 m (the fingers kept from 8 m), then 30 Hz to 25 m, 20 Hz to 40 m,
 * 15 Hz to 80 m, 10 Hz to 150 m and 5 Hz past it, each smoothed: at every distance to 150 m at least round 2's rate,
 * reduced rates pushed out (20 Hz from 35 to 40 m, 12 Hz from 70 to 80 m, 8 Hz now 10 Hz to 150 m), and none of them
 * stepping. It pays with the coarse after-clip detail from 25 m (round 2: 35 m), where the arm IK and hand turns were
 * most of a crowd's animation time; on the character bench (56 running, 5-60 m) a frame's animation is about a fifth
 * cheaper than round 2's while evaluating a tenth more often.
 *
 * The rate is the slower of two rules: a time step and a frame step (every 2nd, 4th, 6th, 12th frame). On a slow frame
 * (25-40 fps, a busy fight on a laptop) the time step alone was due every frame, so the LOD saved nothing just when it
 * was needed most, and the frame step keeps the saving.
 * Round 2 (docs/PERF_96.md, "Performance round 2") stepped by distance, unsmoothed (20 Hz at 15-35 m, 12 Hz at 35-70 m,
 * 8 Hz beyond; `?perfoff=animlod4` brings it back for measuring against), and round 1 more often still
 * (`?perfoff=animlod2`: 30 / 15 / 10 Hz).
 */

/** Round 2's distance bands (m): nearer than ANIM_LOD_FULL every frame; 12 Hz and the coarse detail past ANIM_LOD_NEAR; 8 Hz past ANIM_LOD_FAR. */
export const ANIM_LOD_FULL = 15;
export const ANIM_LOD_NEAR = 35;
export const ANIM_LOD_FAR = 70;

/**
 * Round 4's bands: the share of the view's height a standing character (1.8 m) fills. With the game's field of view
 * (1.35 rad vertical) a share is 1.125 / distance: 0.14 at 8 m, 0.075 at 15 m, 0.045 at 25 m, 0.028 at 40 m, 0.014 at
 * 80 m, 0.0075 at 150 m. On a 1080p screen a character at 0.028 is about 30 pixels tall.
 */
/** Bigger than this (nearer than about 8 m): every frame with the full after-clip detail. */
export const ANIM_SHARE_FINE = 0.14;
/** Bigger than this (8-15 m): every frame, the fingers kept from their last full close. */
export const ANIM_SHARE_FULL = 0.075;
/** Bigger than this (15-25 m): 30 Hz, smoothed. */
export const ANIM_SHARE_MID = 0.045;
/** Bigger than this (25-40 m): 20 Hz smoothed, and the coarse after-clip detail from here on. */
export const ANIM_SHARE_NEAR = 0.028;
/** Bigger than this (40-80 m): 15 Hz; smaller (80-150 m), 10 Hz. */
export const ANIM_SHARE_FAR = 0.014;
/** Smaller than this (a figure a dozen pixels tall, past 150 m): 5 Hz, smoothed. */
export const ANIM_SHARE_TINY = 0.0075;

export interface AnimStep {
  /** Least time between evaluations (ms); 0 every frame. */
  ms: number;
  /** Least frames between evaluations; 1 every frame. */
  frames: number;
  /**
   * After-clip detail: `full` closes each hand's fingers on the gun afresh every evaluation; `cached` puts back the
   * finger pose of the last full close of the same grip (the fingers barely move on a held gun, and past the full band
   * a finger is a pixel or two), and leaves the clips' finger tracks of a hand so posed unsampled; the aim, arm IK and
   * the gun in the hands are worked out as near. `coarse` (past the near band, where a character is some 30 pixels
   * tall) keeps the aim pitch on the spine but leaves out the refinement: no arm IK or measured hand turns, no stock
   * fitting against the chest or head, no stride warp; the gun rides in the right hand as the last full grip held it,
   * and the fingers keep their last full close.
   */
  detail: 'full' | 'cached' | 'coarse';
  /** Smooth the frames between evaluations: the skin and the held gun drawn between the last two evaluated poses. */
  smooth: boolean;
}

/** Every frame, full detail (near characters, your own body, a death). */
export const EVERY_FRAME: AnimStep = { ms: 0, frames: 1, detail: 'full', smooth: false };
/** Every frame, the fingers kept from their last full close (8-20 m: a finger is a few pixels). */
const NEAR: AnimStep = { ms: 0, frames: 1, detail: 'cached', smooth: false };
const MID: AnimStep = { ms: 1000 / 30, frames: 2, detail: 'cached', smooth: true };
const OUTER: AnimStep = { ms: 1000 / 20, frames: 3, detail: 'coarse', smooth: true };
const FAR: AnimStep = { ms: 1000 / 15, frames: 4, detail: 'coarse', smooth: true };
const FARTHEST: AnimStep = { ms: 100, frames: 6, detail: 'coarse', smooth: true };
const TINY: AnimStep = { ms: 200, frames: 12, detail: 'coarse', smooth: true };
/** Round 2's steps (`?perfoff=animlod4`). */
const MID_2: AnimStep = { ms: 1000 / 20, frames: 3, detail: 'cached', smooth: false };
const FAR_2: AnimStep = { ms: 1000 / 12, frames: 4, detail: 'coarse', smooth: false };
const FARTHEST_2: AnimStep = { ms: 125, frames: 5, detail: 'coarse', smooth: false };
/** Round 1's steps (`?perfoff=animlod2`). */
const MID_1: AnimStep = { ms: 1000 / 30, frames: 2, detail: 'cached', smooth: false };
const FAR_1: AnimStep = { ms: 1000 / 15, frames: 3, detail: 'cached', smooth: false };
const FARTHEST_1: AnimStep = { ms: 100, frames: 4, detail: 'cached', smooth: false };

/**
 * Split screen (docs/perf/2026-12-15-real-hardware.md, plan step 3): the bands are sizes on the whole screen (their
 * pixels on a 1080p screen), but a split view is part of it, so a body filling a share of its view fills that share
 * times the view's height on the screen. Two seats stack, each half the screen's height: without this, every body in
 * a split view was animated as if its view filled the screen (the narrower field of view of a wide view makes it
 * about 1.5 times larger in its view; on the screen it is about 0.76 of the size one player would see). Opt-in
 * (`?splitanim=1`) until the lead and the owner have seen it.
 */
/**
 * `?skinonce=1`: a skeleton's bone matrices worked out once a frame instead of again for each camera and the shadow
 * pass (characterAnimator.ts). Opt-in (2026-12-15): on by default it made flashing5's lootlight moment read its rings
 * off a view that hadn't settled (CI train run 49560779988; docs/perf/2026-12-15-skinonce-lootlight.md), cause not yet
 * named. Off, characters are skinned as on main.
 */
export function skinOnceOn(): boolean {
  try {
    return typeof location !== 'undefined' && new URLSearchParams(location.search).get('skinonce') === '1';
  } catch {
    return false;
  }
}

export function splitAnimOn(): boolean {
  try {
    return typeof location !== 'undefined' && new URLSearchParams(location.search).get('splitanim') === '1';
  } catch {
    return false;
  }
}

/** A body's share of the screen's height from its `share` of its view's, the view being `viewHeight` of the screen's. */
export function onScreenShare(share: number, viewHeight: number): number {
  return share * Math.min(1, Math.max(0.05, viewHeight));
}

/** One seat's view, for `seatsShare`: where its camera stands (x, z), its vertical field of view and its view's height. */
export interface SeatEye {
  x: number;
  z: number;
  fov: number;
  viewHeight: number;
}

/**
 * The largest share of the screen a body at (x, z) fills in any seat's view (GPT audit A05): each seat by its own
 * distance, field of view and view height. Taking the nearest seat's distance with the narrowest seat's field of view
 * (as without `?splitanim=1`) can give a size neither seat sees: a body 20 m from a wide view and 100 m from a
 * scoped one counted as 20 m through the scope.
 */
export function seatsShare(seats: readonly SeatEye[], x: number, z: number): number {
  let most = 0;
  for (const s of seats) {
    const share = onScreenShare(screenShare(Math.hypot(x - s.x, z - s.z), s.fov), s.viewHeight);
    if (share > most) most = share;
  }
  return most;
}

/** How a character filling `share` of the view's height is animated (round 4). */
export function animStepByShare(share: number): AnimStep {
  if (share >= ANIM_SHARE_FULL) return share >= ANIM_SHARE_FINE ? EVERY_FRAME : NEAR;
  return share >= ANIM_SHARE_MID ? MID : share >= ANIM_SHARE_NEAR ? OUTER : share >= ANIM_SHARE_FAR ? FAR : share >= ANIM_SHARE_TINY ? FARTHEST : TINY;
}

/**
 * Crowds (docs/PERF_FLAVIUS_MEMORY_2026-11-16.md, "Animation by distance"): the bands above give every character in
 * view its rate by its own size on screen, however many there are, so an arena with 60 in view (Flavius Rule: nearly
 * the whole match in sight from the stands) paid for 60. With more than CROWD_KEEP in view, the nearest CROWD_KEEP keep
 * their bands; the rest are one rung slower on the rate ladder (every frame, 30, 20, 15, 10, 5 Hz), and from the
 * CROWD_FAR_RANK-th nearest two rungs, each smoothed and with its band's own after-clip detail (never coarser up close).
 * Anyone nearer than about 8 m (ANIM_SHARE_FINE) is never slowed. `?perfoff=animcrowd` turns it off.
 */
export const CROWD_KEEP = 8;
export const CROWD_FAR_RANK = 24;

/** The rate ladder's rungs: [ms, frames] from every frame to 5 Hz (the bands' own rates). */
const RUNGS: readonly [number, number][] = [
  [0, 1],
  [1000 / 30, 2],
  [1000 / 20, 3],
  [1000 / 15, 4],
  [100, 6],
  [200, 12],
];
/** Steps made once (a crowd's per-frame choice makes no garbage): by detail, then rung. */
const LADDER = new Map<AnimStep['detail'], AnimStep[]>(
  (['full', 'cached', 'coarse'] as const).map((d) => [d, RUNGS.map(([ms, frames], i) => ({ ms, frames, detail: d, smooth: i > 0 }))]),
);

/** The rung of a step's rate (the first rung at least as slow). */
function rungOf(step: AnimStep): number {
  for (let i = RUNGS.length - 1; i >= 0; i--) if (step.frames >= RUNGS[i]![1] && step.ms >= RUNGS[i]![0] - 0.5) return i;
  return 0;
}

/**
 * The step of a character whose band says `step`, at `rank` among the characters in view (0 the nearest), filling
 * `share` of the view's height, with `inView` characters in view.
 */
export function crowdStep(step: AnimStep, rank: number, share: number, inView: number): AnimStep {
  if (inView <= CROWD_KEEP || rank < CROWD_KEEP || share >= ANIM_SHARE_FINE) return step;
  const down = rank >= CROWD_FAR_RANK ? 2 : 1;
  const rung = Math.min(RUNGS.length - 1, rungOf(step) + down);
  return LADDER.get(step.detail)![rung]!;
}

/** The rung (10 Hz) of a character that a wall hides in every view. */
const HIDDEN_RUNG = 4;

/**
 * The step of a character that the level's walls hid from every view the picture before (oneWall.ts): 10 Hz at most, still
 * smoothed, for its shadow may show. The room that has to be hidden is larger than the body, so it is posed afresh before
 * any of it comes past the wall.
 */
export function hiddenStep(step: AnimStep): AnimStep {
  return LADDER.get(step.detail)![Math.max(HIDDEN_RUNG, rungOf(step))]!;
}

/**
 * The step of a character just out from behind a wall and neither near nor aimed at: posed at once, the fingers as they last
 * closed. Never `coarse`, however far off: that keeps the arms of the last full grip, which may be a second old, and the gun
 * would point where it aimed then (up to 30 cm out at 40 m, a hand off it).
 */
const OUT_FAR: AnimStep = { ms: 0, frames: 1, detail: 'cached', smooth: false };

/** The step of a character just out from behind a wall: near or aimed at (`close`), in full. */
export function outStep(close: boolean): AnimStep {
  return close ? EVERY_FRAME : OUT_FAR;
}

/** Ascending numbers (a sort's compare, made once). */
export const byNumber = (a: number, b: number): number => a - b;

/** How many of `sorted` (ascending) are less than `x`: a character's rank among those in view, by squared distance. */
export function rankIn(sorted: readonly number[], x: number): number {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (sorted[mid]! < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/**
 * How a character in view at `dist` m (from the camera, across the ground) was animated by distance alone: round 2
 * (`round2` true) or round 1. Kept for the switches that measure against them.
 */
export function animStep(dist: number, round2 = true): AnimStep {
  if (!round2) return dist > ANIM_LOD_FAR ? FARTHEST_1 : dist > ANIM_LOD_NEAR ? FAR_1 : dist > ANIM_LOD_FULL ? MID_1 : EVERY_FRAME;
  return dist > ANIM_LOD_FAR ? FARTHEST_2 : dist > ANIM_LOD_NEAR ? FAR_2 : dist > ANIM_LOD_FULL ? MID_2 : EVERY_FRAME;
}

/** Remote shooting overlays (the recoil twitch of a shot) are left out past this (m): a pixel or two of movement. */
export const SHOT_OVERLAY_REACH = ANIM_LOD_NEAR;

/**
 * Where between the last two evaluated poses (0: the one before, 1: the last) a smoothed character is drawn at `now`:
 * as far past the last evaluation as the gap between the two, so the pose it shows runs one step behind the clips and
 * arrives at the last evaluation just as the next one is due. A gap longer than `maxGapMs` (a character just come
 * into a smoothed band, or back in view) shows the last pose as it is.
 */
export function blendAt(now: number, prev: number, last: number, maxGapMs = 400): number {
  const gap = last - prev;
  if (!(gap > 0) || gap > maxGapMs) return 1;
  return Math.max(0, Math.min(1, (now - last) / gap));
}

/** At most this many turns at being posed in one picture (PoseTurns), one a character; those over it come first in the next. */
export const POSES_A_PICTURE = 12;
/** Hands put on a gun for the first time (a new life, a change of weapon) are worked out whole: that counts as this many. */
export const FIRST_GRIP_TURNS = 4;
/** Nobody waits longer than this many pictures: then they are posed whatever the cap says. */
export const POSE_WAIT_MAX = 10;
/** Those left waiting get at least this many turns a picture, however many must go in it (or all would be overdue together). */
const POSES_FOR_WAITING = 4;

/** Whose turn it is in a crowd: what `PoseTurns` keeps on each character's clock. */
interface Waits {
  /** The picture it first asked in vain (-1: not waiting), and the last it asked in. */
  since: number;
  asked: number;
  /** The picture it has a turn kept in. */
  kept: number;
  turns: number;
  d2: number;
  every: number;
  /** How late it is for its size on the screen (set when a picture begins). */
  late: number;
}

/**
 * At most `max` characters posed in one picture (`?perfoff=posecap`; docs/perf/2026-12-29-pose-cap). A crowd's steps are
 * spread over pictures by phase, but a crowd seen again after a while (a new life, the view swung round, a corner turned)
 * was due all at once: every clock's time had long run out; and phases meet now and then. Up to 35 were posed in one
 * picture where 6 are usual. GameView asks for a turn before each character in view steps; one that gets none stays due.
 * Hands closing on a gun for the first time cost about four times a character's other poses, so they take four turns.
 *
 * Whoever must be posed (`first`: near, aimed at, dying) is, and counts. Then those left over from the picture before,
 * whoever is latest for its size on the screen first (one posed every second picture before one posed every twelfth),
 * and of two as late the nearer. One never posed (hidden until it is) or with a gun not yet in its hands (hidden too)
 * counts as posed every second picture (GameView). What is left goes to newcomers as
 * they come. No turn asked for: no cap (your own body, the dead).
 */
export class PoseTurns {
  readonly stats = { most: 0, longest: 0 };
  max = POSES_A_PICTURE;
  private picture = -1;
  private used = 0;
  private must = 0;
  private mustBefore = 0;
  private kept = 0;
  private left: Waits[] = [];
  private before: Waits[] = [];
  private asking = false;
  private first = false;
  private d2 = 0;
  private every = 1;
  private turns = 1;

  constructor(public on: boolean) {}

  /** The next step asked of a clock is this character's: must it go now, how far off is it (squared), every how many pictures
   *  is it posed at its size on the screen, how many turns does it take? */
  ask(first: boolean, d2: number, every: number, turns = 1): void {
    this.asking = this.on;
    this.first = first;
    this.d2 = d2;
    this.every = every;
    this.turns = turns;
  }

  /** Its step was asked. */
  done(): void {
    this.asking = false;
  }

  /** Whether the character due now, with the clock's `w`, is posed in picture `picture`. */
  take(w: Waits, picture: number): boolean {
    if (!this.asking) return true;
    if (picture !== this.picture) this.begin(picture);
    // (One that didn't ask the picture before has been out of view, or was not due: its wait is over.)
    if (w.asked !== picture - 1) w.since = -1;
    w.asked = picture;
    const own = w.kept === picture;
    if (own) this.kept -= w.turns;
    const waited = w.since < 0 ? 0 : picture - w.since;
    if (this.first) this.must += this.turns;
    const free = this.max - this.used - this.kept - Math.max(0, this.mustBefore - this.must);
    if (this.first || own || waited >= POSE_WAIT_MAX || free >= this.turns) {
      this.used += this.turns;
      w.since = -1;
      if (this.used > this.stats.most) this.stats.most = this.used;
      if (waited > this.stats.longest) this.stats.longest = waited;
      return true;
    }
    if (w.since < 0) w.since = picture;
    w.d2 = this.d2;
    w.every = this.every;
    w.turns = this.turns;
    this.left.push(w);
    return false;
  }

  /** A new picture: turns are kept for those the last one left over, but for as many as had to go in it. */
  private begin(picture: number): void {
    const waiting = this.left;
    this.left = this.before;
    this.before = waiting;
    this.left.length = 0;
    this.mustBefore = this.must;
    this.must = 0;
    this.used = 0;
    this.kept = 0;
    if (waiting.length && picture === this.picture + 1) {
      for (const w of waiting) w.late = (picture - w.since) / w.every;
      waiting.sort(byLate);
      // A long queue goes evenly, more a picture than the cap if need be, or all left of it would be overdue together.
      let all = 0;
      let since = picture;
      for (const w of waiting) {
        all += w.turns;
        since = Math.min(since, w.since);
      }
      const even = FIRST_GRIP_TURNS * Math.ceil(all / FIRST_GRIP_TURNS / Math.max(1, POSE_WAIT_MAX - (picture - since)));
      const room = Math.max(POSES_FOR_WAITING, this.max - this.mustBefore, even);
      for (const w of waiting) {
        if (this.kept + w.turns > room) break;
        this.kept += w.turns;
        w.kept = picture;
      }
    }
    this.picture = picture;
  }
}

const byLate = (a: Waits, b: Waits): number => b.late - a.late || a.d2 - b.d2;

/** The game's own turns: one cap for the whole picture, however many views it has. */
export const poseTurns = new PoseTurns(perfOn('posecap'));

/** A view's eye and the way it looks (a unit vector). */
export interface AimEye {
  x: number;
  y: number;
  z: number;
  fx: number;
  fy: number;
  fz: number;
}
/** Within this many metres of the line of sight a character counts as aimed at. */
const AIM_LINE = 1.2;

/** Is the body whose middle is at (x, y, z) on some view's line of sight? */
export function onAimLine(eyes: readonly AimEye[], x: number, y: number, z: number): boolean {
  for (const e of eyes) {
    const dx = x - e.x;
    const dy = y - e.y;
    const dz = z - e.z;
    const along = dx * e.fx + dy * e.fy + dz * e.fz;
    if (along > 0 && dx * dx + dy * dy + dz * dz - along * along < AIM_LINE * AIM_LINE) return true;
  }
  return false;
}

/**
 * The step gate of one character: due when both its time and its frame step have passed since its last evaluation.
 * `phase` (ms, and as a whole number of frames) spreads a crowd's steps over frames. With `spread`, the first
 * evaluation in a stepped band (after a reset: near before, or out of view) waits for the character's own frame of the
 * band's frame grid (now, or up to frames-1 frames away), so a crowd that comes into view together (the camera cut at a
 * match's start, a respawn, turning round) is spread over the band's frames instead of all evaluated in one
 * (docs/PERF_STJOHNS_2026-11-14.md, the match-start spike); without it, at once.
 */
export class StepClock {
  private nextMs = 0;
  private nextFrame = 0;
  private readonly waits: Waits = { since: -1, asked: -1, kept: -1, turns: 1, d2: 0, every: 1, late: 0 };

  constructor(private readonly turns: PoseTurns = poseTurns) {}

  /** Whether frame `frame` at `now` (ms) evaluates under `step`; resets to every frame for a 1-frame step. */
  due(now: number, frame: number, step: AnimStep, phase = 0, spread = false): boolean {
    if (step.ms <= 0 && step.frames <= 1) {
      if (!this.turns.take(this.waits, frame)) return false;
      this.nextMs = 0;
      this.nextFrame = 0;
      return true;
    }
    if (spread && this.nextMs === 0 && this.nextFrame === 0) {
      const f = Math.max(1, step.frames);
      this.nextFrame = frame + ((f - (((frame + Math.round(phase)) % f) + f) % f) % f);
    }
    if (now < this.nextMs || frame < this.nextFrame) return false;
    // (No turn in a full picture: its times stay as they are, so it is due in the next.)
    if (!this.turns.take(this.waits, frame)) return false;
    // On the character's own phase (in time and in frames), so a crowd's evaluations spread over frames.
    // The next point of its time grid after now (a little slack: frame times land on the grid give or take rounding).
    this.nextMs = step.ms > 0 ? phase + (Math.floor((now - phase) / step.ms + 1e-6) + 1) * step.ms - 0.5 : 0;
    const f = Math.max(1, step.frames);
    this.nextFrame = frame + f - ((((frame + Math.round(phase)) % f) + f) % f);
    return true;
  }
}

/**
 * A per-frame allowance shared by every character: at most `max` takes in one frame (by the scene's frame id), the
 * rest wait for the next frames. For first-time work that costs whole milliseconds a character (TorsoSurface.measure
 * skins every torso vertex on the CPU, 3-30 ms), which a crowd otherwise does in the same frame when everyone
 * settles into the aim together at a match's start (docs/PERF_STJOHNS_2026-11-14.md: 157 ms in one frame).
 */
export class FrameCap {
  private frame = Number.NaN;
  private used = 0;

  constructor(readonly max: number) {}

  /** Whether one more may go in frame `frame` (counted when it may). */
  take(frame: number): boolean {
    if (frame !== this.frame) {
      this.frame = frame;
      this.used = 0;
    }
    if (this.used >= this.max) return false;
    this.used++;
    return true;
  }
}

/** Torso measurements (a character's first settled long-gun pose) a frame, across all characters. */
export const TORSO_MEASURES_PER_FRAME = 1;
export const torsoMeasures = new FrameCap(TORSO_MEASURES_PER_FRAME);
