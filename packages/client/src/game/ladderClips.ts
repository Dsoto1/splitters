import { LADDER_FACING } from '@tiletrigger/shared';

/**
 * Climbing a ladder, as a rule (docs/CHARACTERS.md, "Ladder clips"): which of the clip set's five ladder clips a body is in, how far
 * into it, and which rung each hand and foot is on. Pure, no Babylon: the animator asks it each update (CharacterAnimator.driveClimb)
 * and ladderPose.ts puts the limbs where it says.
 *
 * Everything follows the height climbed, not the time: the game climbs at 3.2 m/s for everybody, five times as fast as the clips
 * do, and played by time the hands slid over the rungs. So a body that stops holds on, one that turns round climbs the same steps back,
 * and what a hand holds doesn't move while it holds it, whatever the frame rate.
 */

export const CLIMB_CLIPS = ['clip_climb_start', 'clip_climb_loop', 'clip_climb_slow', 'clip_climb_fast', 'clip_climb_finish'] as const;
export type ClimbClip = (typeof CLIMB_CLIPS)[number];

/** Where a body is on a ladder this frame. */
export interface ClimbInput {
  /** Its feet over the ladder's foot (m; under 0: stepping up onto the first rung). */
  height: number;
  /** How tall the ladder is (m). */
  tall: number;
  /** Up or down (m/s). */
  vy: number;
  sprinting: boolean;
}

export interface ClimbState {
  /** The clip in, or null (not climbing). */
  clip: ClimbClip | null;
  /** How far into it (0..1 of its length). */
  at: number;
  /** The way the body last climbed: 1 up, -1 down. */
  dir: 1 | -1;
  /** Seconds since it left the ladder (stepping off at the top plays out); 0 on it. */
  off: number;
}

export const CLIMB_IDLE: Readonly<ClimbState> = { clip: null, at: 0, dir: 1, off: 0 };

/** The rungs, as drawn (scenarioVisuals.ts ladder): one every so high (m) from the foot, this far out from the ladder's place, this thick. */
export const RUNG_EVERY = 0.3;
export const RUNG_OUT = 0.1;
export const RUNG_THICK = 0.05;
/** The rails and their rungs go on this far over a ladder's top (m). */
export const RUNGS_OVER = 0.8;

/** Below this vertical speed (m/s) a body is holding on, not climbing. */
export const CLIMB_MOVING = 0.25;
/** The height one round of the climb takes (m): each hand and foot goes up four rungs, one after the other. */
export const CLIMB_ROUND = 4 * RUNG_EVERY;
/** The getting-on clip is over this high up (m at a 1.8 m body), the stepping-off one begins this far under the top. */
export const START_OVER = 0.6;
export const FINISH_UNDER = 0.9;
/** Stepping off plays out in so long (s) after the body has left the ladder. */
export const OFF_SECONDS = 0.35;

/**
 * Where the stepping-off clip is over the top (share of its length): the rest is the step onto the floor. (The set keeps only what is
 * climbing of the two one-shots: content/clip-sets/shooter.json, `cut`.)
 */
const FINISH_ON = 0.56;
/** Each loop's share when the round begins: their right hands take hold at different places in them. */
const LOOP_FROM: Readonly<Record<'clip_climb_loop' | 'clip_climb_slow' | 'clip_climb_fast', number>> = { clip_climb_loop: 0, clip_climb_slow: 0, clip_climb_fast: 0.25 };

export type Limb = 'hand_r' | 'hand_l' | 'foot_r' | 'foot_l';
/** Where in a round each limb takes hold (0..1). */
const HOLDS: Readonly<Record<Limb, number>> = { hand_r: 0.25, hand_l: 0.75, foot_r: 0.15, foot_l: 0.65 };

/** A body's own build for climbReach (m). */
export interface ClimbBuild {
  shoulder: number;
  arm: number;
  hip: number;
  leg: number;
  ankle: number;
}
/** The ankle is this far back from the rung its foot is on (m at a 1.8 m body). */
export const FOOT_BACK = 0.09;

/** What a body reaches on a ladder: how high over its feet a hand and a foot take hold (m), and how far it goes up before they let go (m). */
export interface ClimbReach {
  handUp: number;
  handKeep: number;
  footUp: number;
  footKeep: number;
  /** How much nearer to the rungs than the host has it the body is drawn (m). */
  nearer: number;
  /** How much nearer still its hips are (m), so that the legs hang down to their rungs rather than out to them. */
  hips: number;
  /** How far its back tips forward to the rungs besides (rad; back under 0): short arms forward, the hips in back. */
  tip: number;
}
/** A hand and a foot hold on this long at most (m climbed): then the other one of the two has long taken hold. */
const KEEP = 0.65;
/** ...and this long at least, however short the limb (it slides off its rung before that). */
const KEEP_LEAST = 0.48;
/** What a limb is stretched to at most; the rest is the body's own sway. */
const STRETCH = 0.95;
/** The shoulders are this far ahead of the body's middle in the ladder clips (m at a 1.8 m body). */
const SHOULDERS_AHEAD = 0.03;
/** A body further out than its arms need is drawn this much nearer to the rungs at most (m): within what the host allows round a body (HITBOX_MARGIN). */
export const DRAW_IN = 0.12;
/** ...and short arms bring the shoulders this much further forward at most, by the back's tip. */
const LEAN_IN = 0.16;
/** The hips are this far from the rungs (m at a 1.8 m body), as far as so much nearer than the host has them brings them (m). */
const HIPS_OUT = 0.38;
const HIPS_IN = 0.17;
/** A hand reaching out brings its shoulder this much along first (m at a 1.8 m body): the collarbone, not the back, so the head stays. */
export const SHOULDER_ALONG = 0.1;
/** What of that counts for the reach (straight ahead; up and down it goes along as well). */
const SHOULDER_AHEAD = 0.05;

/**
 * A body's reach from its own build: the height of its shoulders and hips over its feet, how long its arms (to the palm) and legs (to the
 * ankle) are, and the ankle's height over the sole (all m, as big as it is). `out`: how far the rungs are from its middle. A ladder takes a
 * body 75 cm off its wall and holds it there (sim/movement.ts ladderAt), further than most arms reach: it is drawn up to DRAW_IN nearer
 * (`nearer`), a short-armed one leaning in as well (`tip`). A hand holds from as far over the shoulder as the arm then goes, at most 42 cm, to as far under it; a foot from where the leg is
 * all but straight up to below the hip.
 */
export function climbReach(b: ClimbBuild, out: number, scale = 1): ClimbReach {
  const rise = (long: number, ahead: number) => Math.sqrt(Math.max(0.01, (long * STRETCH) ** 2 - ahead * ahead));
  const ahead = Math.max(0.05, out - (SHOULDERS_AHEAD + SHOULDER_AHEAD) * scale);
  // As near as gives the hands a quarter of a metre up and down, no nearer.
  const wants = Math.sqrt(Math.max(0.01, (b.arm * STRETCH) ** 2 - 0.25 ** 2));
  const nearer = Math.max(0, Math.min(DRAW_IN, ahead - wants));
  const lean = Math.max(0, Math.min(LEAN_IN, ahead - nearer - wants));
  const arm = rise(b.arm, ahead - nearer - lean);
  const over = Math.min(0.42, arm);
  const handKeep = Math.max(KEEP_LEAST, Math.min(KEEP, over + arm));
  const hips = Math.max(0, Math.min(HIPS_IN * scale - nearer, out - nearer - HIPS_OUT * scale));
  const low = Math.max(0, b.hip - b.ankle - rise(b.leg, Math.max(0.05, out - nearer - hips - FOOT_BACK)));
  const footKeep = Math.max(KEEP_LEAST, Math.min(KEEP, b.hip * 0.86 - low));
  // (The tip is shared by the spine's three joints, so the shoulders go forward by what they are over the middle of them.)
  const back = Math.max(0.1, b.shoulder - b.hip) * 0.6;
  const tip = Math.asin(Math.min(0.7, lean / back)) - Math.asin(Math.min(0.7, hips / back));
  return { handUp: b.shoulder - back * (1 - Math.cos(tip)) + over, handKeep, footUp: low + footKeep, footKeep, nearer, hips, tip };
}
/** On its way a hand goes out from the rungs this far, a foot this far (m at a 1.8 m body). */
const HAND_AWAY = 0.09;
const FOOT_AWAY = 0.12;

const share = (v: number) => v - Math.floor(v);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Where the round begins for the hands, and for the feet (m over the ladder's foot): so that they come to a rung as they take hold. */
function roundFrom(hand: boolean, reach: ClimbReach): number {
  const lands = HOLDS[hand ? 'hand_r' : 'foot_r'] * CLIMB_ROUND + (hand ? reach.handUp : reach.footUp);
  return -(share(lands / RUNG_EVERY) * RUNG_EVERY);
}

/** How far through a round a body is at a height (0..1), by its hands. */
export const roundAt = (height: number, reach: ClimbReach): number => share((height - roundFrom(true, reach)) / CLIMB_ROUND);

/** What one hand or foot does at a height: the rung it is on, or between two of them. */
export interface LimbAt {
  /** Height over the ladder's foot (m): the middle of the rung for a hand, its top for a sole. */
  y: number;
  /** How far out from the rungs it is on its way (m; 0 on one). */
  away: number;
  /** On its rung. */
  holds: boolean;
}

/**
 * Where one hand or foot is with the feet's point at `height` on a ladder `tall` high: on a rung, the same one until the body is past
 * it, then up four. A hand takes no rung over the last one, a foot none under the floor.
 */
export function limbAt(limb: Limb, height: number, tall: number, reach: ClimbReach, scale = 1): LimbAt {
  const holds = HOLDS[limb];
  const hand = limb === 'hand_r' || limb === 'hand_l';
  const from = roundFrom(hand, reach);
  const keep = (hand ? reach.handKeep : reach.footKeep) / CLIMB_ROUND;
  const rounds = (height - from) / CLIMB_ROUND - holds;
  // The hold it is on, or left last.
  const n = Math.floor(rounds);
  const on = rounds - n;
  const last = Math.floor((tall + RUNGS_OVER - 1e-6) / RUNG_EVERY);
  const rung = (k: number) => {
    const taken = from + (k + holds) * CLIMB_ROUND;
    const i = Math.round((taken + (hand ? reach.handUp : reach.footUp)) / RUNG_EVERY);
    return clamp(i, hand ? 1 : 0, last);
  };
  const height0 = (i: number) => (hand ? i * RUNG_EVERY : i > 0 ? i * RUNG_EVERY + RUNG_THICK / 2 : 0);
  const [here, next] = [rung(n), rung(n + 1)];
  if (on < keep || here === next) return { y: height0(here), away: 0, holds: true };
  const t = (on - keep) / (1 - keep);
  const eased = t * t * (3 - 2 * t);
  return { y: height0(here) + (height0(next) - height0(here)) * eased, away: Math.sin(Math.PI * t) * (hand ? HAND_AWAY : FOOT_AWAY) * scale, holds: false };
}

/**
 * The next state from the last one. `on`: where the body is on a ladder, null off it. Up it is on the loop, on the fast clip sprinting;
 * down on the slow one, backwards; near the foot and the top on the two that get on and step off, the same steps back going
 * down. A clip the set hasn't got is the loop's. `reach`: the body's; `scale`: it against a 1.8 m one.
 */
export function stepClimb(s: Readonly<ClimbState>, on: ClimbInput | null, dt: number, has: (c: ClimbClip) => boolean, reach: ClimbReach, scale = 1): ClimbState {
  if (!on) {
    // Off at the top: the step onto the floor plays out. Anywhere else (a jump off, the floor at the foot) it is over.
    const off = s.off + dt;
    if (s.clip !== 'clip_climb_finish' || s.at < FINISH_ON - 0.26 || s.dir < 0 || off >= OFF_SECONDS) return { ...CLIMB_IDLE, dir: s.dir };
    return { ...s, at: Math.max(s.at, FINISH_ON + (1 - FINISH_ON) * (off / OFF_SECONDS)), off };
  }
  const dir = Math.abs(on.vy) > CLIMB_MOVING ? (on.vy > 0 ? 1 : -1) : s.dir;
  const k = Math.max(0.2, scale);
  // (A ladder shorter than the two together is shared between them.)
  const fit = Math.min(1, on.tall / ((START_OVER + FINISH_UNDER) * k));
  const under = on.tall - on.height;
  if (under < FINISH_UNDER * k * fit && has('clip_climb_finish')) return { clip: 'clip_climb_finish', at: FINISH_ON * clamp(1 - under / (FINISH_UNDER * k * fit), 0, 1), dir, off: 0 };
  if (on.height < START_OVER * k * fit && has('clip_climb_start')) return { clip: 'clip_climb_start', at: clamp(on.height / (START_OVER * k * fit), 0, 1), dir, off: 0 };
  const want: ClimbClip = dir < 0 ? 'clip_climb_slow' : on.sprinting ? 'clip_climb_fast' : 'clip_climb_loop';
  const clip = has(want) ? want : has('clip_climb_loop') ? 'clip_climb_loop' : null;
  return clip ? { clip, at: share(roundAt(on.height, reach) + LOOP_FROM[clip as keyof typeof LOOP_FROM]), dir, off: 0 } : { ...CLIMB_IDLE, dir };
}

/** As near its foot's height as this (m) a body is at a ladder, not under it (sim/movement.ts LADDER_LEVEL). */
const AT_FOOT = 0.2;
/**
 * Whether a body off the ground by ladder `l` (shared ladderAt) is on it, as the host has it (sim/movement.ts): in the air any is; swimming,
 * or from under the ladder's foot, only one going up it with its face to it, until (swimming) it goes down. `was`: it was on it already.
 */
export function onLadder(l: { pos: { y: number }; yaw: number }, p: { y: number; yaw: number }, vy: number, swims: boolean, was: boolean): boolean {
  if (!swims && (was || p.y >= l.pos.y - AT_FOOT)) return true;
  if (was) return vy > -CLIMB_MOVING;
  return vy > CLIMB_MOVING && -Math.cos(p.yaw - l.yaw) > LADDER_FACING;
}

/** The ladder a body is on, for its animator (MotionState.climb): where it stands, and the body on it. */
export interface ClimbPlace {
  /** Its foot in the world, and the way it faces (rad): out from the wall, toward the climber. */
  pos: { x: number; y: number; z: number };
  yaw: number;
  width: number;
  /** How tall it is (m). */
  height: number;
  /** The body's feet in the world, and how fast it goes up or down (m/s). */
  feet: { x: number; y: number; z: number };
  vy: number;
  /** Aiming down a sight: the hands stay on the gun. */
  aiming?: boolean;
}
