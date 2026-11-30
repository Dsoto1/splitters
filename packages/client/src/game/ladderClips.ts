/**
 * Which ladder clip a climbing body plays, and how fast (the shared clip set's five ladder clips: getting on at the
 * foot, the loop, slow and fast climbs, stepping off at the top; docs/CHARACTERS.md, "Ladder clips"). Pure, no Babylon:
 * the animator (CharacterAnimator.driveClimb) asks it each update and crossfades to what it says.
 *
 * - Getting on at the foot going up plays the start; reaching the top going up plays the finish. Both are one-shots
 *   squeezed into START_SECONDS / FINISH_SECONDS (the clips are 2 s and 4 s; the climb moves at 3.2 m/s) and run to
 *   their end even once the body has left the ladder (it steps off at the top while the sim already walks it).
 * - Between them: the fast climb while sprinting, the slow one below SLOW_BELOW, the loop otherwise, each at the rate
 *   that keeps its rise with the body's (up to MAX_RATE times its own pace), held still when the body is.
 * - Climbing down plays the same backwards: the finish backwards getting on at the top, the loop (slow, fast) backwards
 *   on the way, the start backwards stepping off at the foot.
 * Bodies that float or glide (hover, roll) climb without clips (the animator leaves them out).
 */

export const CLIMB_CLIPS = ['clip_climb_start', 'clip_climb_loop', 'clip_climb_slow', 'clip_climb_fast', 'clip_climb_finish'] as const;
export type ClimbClip = (typeof CLIMB_CLIPS)[number];

/** A ladder clip as measured (tools/content/clip-set.mjs): its length (s) and how fast it climbs (m/s at the rig's size). */
export interface ClimbClipInfo {
  seconds: number;
  rise: number;
}

/** Where a body is on a ladder this frame (null: not climbing one). */
export interface ClimbInput {
  ladder: {
    /** Vertical speed, m/s (+ up). */
    vy: number;
    /** Metres from the feet up to the ladder's top, and down to its foot. */
    toTop: number;
    toBottom: number;
  } | null;
  sprinting: boolean;
}

export interface ClimbState {
  /** The clip playing, or null (not climbing). */
  clip: ClimbClip | null;
  /** Its playback rate (speedRatio; negative: backwards, 0: held). */
  rate: number;
  /** Seconds left of a one-shot (start or finish); 0 for the loops. */
  left: number;
  /** The way the body last climbed: 1 up, -1 down. */
  dir: 1 | -1;
  /** On a ladder last update. */
  on: boolean;
  /** This trip's finish already played (the body stays near the top a moment after). */
  finished: boolean;
}

export const CLIMB_IDLE: Readonly<ClimbState> = { clip: null, rate: 0, left: 0, dir: 1, on: false, finished: false };

/** Below this vertical speed (m/s) the body is holding on, not climbing. */
export const CLIMB_MOVING = 0.25;
/** Climbing slower than this (m/s at a 1.8 m body) plays the slow climb. */
export const SLOW_BELOW = 1.6;
/** Getting on counts as at the foot within this (m at a 1.8 m body) of it; the finish starts within FINISH_AT of the top. */
export const START_WITHIN = 0.6;
export const FINISH_AT = 0.9;
/** Climbing down, the start plays backwards from this close to the foot (m at a 1.8 m body). */
export const STEP_OFF_AT = 0.35;
/** The one-shots' lengths in game (s): the start, the finish. */
export const START_SECONDS = 0.7;
export const FINISH_SECONDS = 0.9;
/** The loops' rates stay within these (times the clip's own pace). */
export const MIN_RATE = 0.5;
export const MAX_RATE = 3;

const oneShot = (clip: 'clip_climb_start' | 'clip_climb_finish', dir: 1 | -1, info: ClimbClipInfo | undefined): { clip: ClimbClip; rate: number; left: number } | null => {
  if (!info) return null;
  const seconds = clip === 'clip_climb_start' ? START_SECONDS : FINISH_SECONDS;
  return { clip, rate: (info.seconds / seconds) * dir, left: seconds };
};

/**
 * The next climb state from the last one: `clips` the body's ladder clips (absent ones are skipped: a set without the
 * one-shots climbs on the loop alone), `scale` its size against a 1.8 m body.
 */
export function stepClimb(s: Readonly<ClimbState>, input: ClimbInput, dt: number, clips: Partial<Record<ClimbClip, ClimbClipInfo>>, scale = 1): ClimbState {
  const k = Math.max(0.2, scale);
  const l = input.ladder;
  // Off the ladder: a one-shot under way plays to its end (stepping off at the top or the foot), then nothing.
  if (!l) {
    const left = s.left - dt;
    if (s.clip && s.left > 0 && left > 0) return { ...s, left, on: false };
    return { ...CLIMB_IDLE, dir: s.dir };
  }
  const moving = Math.abs(l.vy) > CLIMB_MOVING;
  const dir: 1 | -1 = moving ? (l.vy > 0 ? 1 : -1) : s.dir;
  const finished = s.on && s.finished && l.toTop < FINISH_AT * k * 2;
  // A one-shot under way plays on unless the climb turned round.
  if (s.on && s.left > 0 && s.clip && Math.sign(s.rate) === dir) {
    const left = s.left - dt;
    if (left > 0) return { ...s, left, dir, finished: finished || s.clip === 'clip_climb_finish' };
  }
  const shot = (clip: 'clip_climb_start' | 'clip_climb_finish', d: 1 | -1) => {
    const o = oneShot(clip, d, clips[clip]);
    return o ? { ...o, dir, on: true, finished: finished || (clip === 'clip_climb_finish' && d > 0) } : null;
  };
  if (!s.on) {
    // Getting on: at the foot going up, or at the top going down.
    const on = dir > 0 && l.toBottom < START_WITHIN * k ? shot('clip_climb_start', 1) : dir < 0 && l.toTop < FINISH_AT * k ? shot('clip_climb_finish', -1) : null;
    if (on) return on;
  } else if (moving && dir > 0 && l.toTop < FINISH_AT * k && !finished) {
    const off = shot('clip_climb_finish', 1);
    if (off) return off;
  } else if (moving && dir < 0 && l.toBottom < STEP_OFF_AT * k && !(s.clip === 'clip_climb_start' && s.rate < 0)) {
    const off = shot('clip_climb_start', -1);
    if (off) return off;
  }
  // The loops: fast while sprinting, slow when slow, the loop otherwise (whichever the set has).
  const speed = Math.abs(l.vy) / k;
  const want: ClimbClip[] = input.sprinting && moving ? ['clip_climb_fast', 'clip_climb_loop'] : moving && speed < SLOW_BELOW ? ['clip_climb_slow', 'clip_climb_loop'] : ['clip_climb_loop', 'clip_climb_slow'];
  // Held on (not moving): the clip already playing stays, still.
  const keep = !moving && s.on && s.clip && s.clip !== 'clip_climb_start' && s.clip !== 'clip_climb_finish' ? s.clip : null;
  const clip = keep ?? want.find((c) => clips[c]) ?? null;
  if (!clip) return { ...CLIMB_IDLE, dir, on: true, finished };
  const info = clips[clip]!;
  const rate = moving && info.rise > 0 ? Math.max(MIN_RATE, Math.min(MAX_RATE, speed / info.rise)) * dir : 0;
  return { clip, rate, left: 0, dir, on: true, finished };
}

/**
 * Where a climbing body stands off a ladder, so its hands meet the rungs: `reach` (the clip set's hands ahead of the
 * hips, m at the rig's size) times its size, out from the rungs' face. The ladder's rungs are drawn RUNG_OUT in front of
 * its position (scenarioVisuals.ts ladder()); the body faces into the ladder.
 */
export const RUNG_OUT = 0.1;
/** The ladder loop's hands ahead of the hips (m at the rig's size; measured on the owner's download, 0.35-0.50 over its loop). */
export const CLIMB_REACH = 0.42;
export function climbStance(ladder: { pos: { x: number; z: number }; yaw: number }, at: { x: number; z: number }, reach: number, scale = 1): { x: number; z: number; yaw: number } {
  const fx = Math.sin(ladder.yaw);
  const fz = Math.cos(ladder.yaw);
  // Along the ladder (sideways) the body stays where it is; out from it, at its reach.
  const side = (at.x - ladder.pos.x) * fz - (at.z - ladder.pos.z) * fx;
  const out = RUNG_OUT + reach * scale;
  return { x: ladder.pos.x + fx * out + fz * side, z: ladder.pos.z + fz * out - fx * side, yaw: ladder.yaw + Math.PI };
}
