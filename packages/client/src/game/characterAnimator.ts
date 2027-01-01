import type { Scene } from '@babylonjs/core/scene';
import type { Observer } from '@babylonjs/core/Misc/observable';
import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import { AnimationGroupMask, AnimationGroupMaskMode } from '@babylonjs/core/Animations/animationGroupMask';
import { Animatable } from '@babylonjs/core/Animations/animatable';
import { RuntimeAnimation } from '@babylonjs/core/Animations/runtimeAnimation';
import type { Skeleton } from '@babylonjs/core/Bones/skeleton';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { GripTune, ModelPoint, Foregrip, WeaponHold } from '@tiletrigger/shared';
import type { CharacterInstance, Clip } from '../content/characters.ts';
import { gripReport, handMarks, markAt, MARK, skinHandFrame, type PalmCues } from './handProbe.ts';
import { haftFist, meleeFist } from './meleeFist.ts';
import { pairHold3p } from './pairView.ts';
import { EVERY_FRAME, StepClock, blendAt, skinOnceOn, torsoMeasures, type AnimStep } from './animLod.ts';
import { perfOn } from './perfSwitches.ts';
import { SYS, perfProbe } from './perfProbe.ts';
import { palettePlausible, rigidAlike } from './poseCheck.ts';
import { TorsoSurface, armReach, reachAlong } from './torsoSurface.ts';
import { guardOf } from './guardUnderside.ts';
import { SHOT_KICK_3P, ShotKick, shotKickFor, type ShotKickSize } from './shotKick3p.ts';
import { freshWorld, gripFitOn, settledUnder } from './freshWorld.ts';
import { chainName, easeChains, handMesh, handSeams, skinPoints, skinReach, turnsOf } from './skinGuard.ts';
import { GAIT, GAIT_CLIPS, clipCycleRate, clipGaitWeights, clipUpperWeights, gaitCycleRate, gaitWeights, matchClipPhase, matchPhase, strideWarp, type ClipLoop, type GaitClip } from './gait.ts';

/** What the animator needs to know each frame (from interpolated snapshots). */
export interface MotionState {
  /** Horizontal speed, m/s. */
  speed: number;
  /** Direction of travel relative to facing (radians, 0 = forward). */
  moveAngle: number;
  airborne: boolean;
  /** Off the bottom in water up to the chest: the legs tread, or kick on the move, in place of the jump's pose (SWIM_LEGS). */
  swim?: boolean;
  alive: boolean;
  /** Aim pitch (radians, positive = up). */
  pitch: number;
  /**
   * The gun's turn from the body's facing toward what it aims at (radians, + to the right; your own body in third
   * person, whose rounds go where the over-the-shoulder crosshair is: shared/sim/thirdPerson.ts). The shoulders turn
   * with it. Absent: straight ahead.
   */
  aimYaw?: number;
  /** Victory dance (intermission). */
  celebrate: boolean;
  /** Crouching (1) or prone (2). */
  stance?: number;
  /** Sprinting (plays the sprint even at the edge of its speed). */
  sprinting?: boolean;
  /** Sitting in a vehicle seat (SeatDef.seated): the feet point is the cushion, the legs bend over it. */
  seated?: boolean;
  /** Seated: how far below the cushion the floor is (m); the shins reach down to it (SeatDef.legDrop). */
  legDrop?: number;
  /** Seated astride a saddle: each thigh's turn out from straight ahead (rad; SeatDef.straddle). */
  straddle?: number;
  /** Seated: which way the seat faces, relative to the body's facing (radians, like moveAngle); the hips turn toward it. */
  seatFacing?: number;
  /** Sliding (sprint, then crouch): crouched, leaning back on the move (shared sim/moves.ts SLIDE). */
  sliding?: boolean;
  /** Leaning (peek), in steps (+ right; LEAN_STEPS full): the spine rolls out to that side, the legs stay. */
  lean?: number;
  /** A dodge-step (1) or combat roll (2) under way (shared sim/moves.ts DODGE, ROLL), and how far into it (0..1). */
  dodge?: 1 | 2;
  dodgePhase?: number;
  /** On a ladder's rungs: that ladder (the clip set's ladder clips, the hands and feet on its rungs: ladderClips.ts). */
  climb?: ClimbPlace;
  /** The way the body faces in the world (rad; with `climb`, which turns it to the ladder). */
  yaw?: number;
}

/** A full lean in steps (shared sim/moves.ts LEAN.steps). */
const LEAN_STEPS = 10;
/**
 * The spine's roll at a full lean (rad). More than the hit shapes' own roll (sim/moves.ts LEAN.angle, 0.3, with a 12 cm
 * shift at the hips that a skinned body can't make), so the drawn head ends where the hit head is: about 0.33 m out.
 */
const LEAN_SPINE_ROLL = 0.65;
/** Sliding: the whole body tipped back (rad, negative is back), over the feet. */
const SLIDE_TIP = -0.42;
/**
 * The combat roll, drawn: the crouch pose turns a full turn about the body's middle (model m over the feet) toward the
 * way it rolls, done by ROLL_DONE of the roll so a snapshot's lag never leaves it part way round. Not on your own body
 * in first person (the camera stays level: session.ts).
 */
const ROLL_PIVOT = 0.55;
const ROLL_DONE = 0.85;
/** The dodge-step, drawn: the body leans into the step (rad) and hops a little (model m), most at its middle. */
const STEP_LEAN = 0.16;
const STEP_HOP = 0.05;

/**
 * Your own whole body seen from its eyes (full-body first person): the view
 * sets this on your character's animator. The camera is where the eyes are;
 * the head and neck are shrunk away (the camera is inside them), the spine
 * follows the aim only a little (so looking down shows your chest and feet,
 * not the inside of your shoulders), and the hands grip the viewmodel, which
 * keeps its own first-person placement (bob, recoil, reload dip).
 */
export interface FirstPersonBody {
  /** Called after the clips and the spine's aim, before the grip: puts the body under the camera (FirstPersonBodyRig). */
  place?: () => void;
  /** Shrink the neck (and the head, hair and hat with it) away: for a body whose head couldn't be cut off its meshes. */
  shrinkHead?: boolean;
}

export type OneShot = 'shoot' | 'melee' | 'melee_heavy' | 'reload' | 'hit' | 'hit_head' | 'throw' | 'interact' | 'jab' | 'kick';

/**
 * States crossfaded over time. 'run' stands for the whole upright gait: walk,
 * run and sprint blended by speed and kept in step (see gait.ts and driveGait).
 */
const LOOPS: readonly Clip[] = ['idle', 'aim_idle', 'run', 'jump_air', 'dance', 'crouch_idle', 'crouch_walk', 'prone_idle', 'prone_crawl'];
/** Natural ground speed of the low locomotion clips (m/s), used to match foot speed. */
const CLIP_SPEED: Partial<Record<Clip, number>> = { crouch_walk: 1.5, prone_crawl: 0.9 };
/** Moving faster than this starts the gait; it stops below the lower figure (no flicker at the edge). */
const MOVE_START = 0.6;
const MOVE_STOP = 0.45;
/** Sprinting shows from this speed even without the flag (speed boosts). */
const SPRINT_SPEED = 7.4;
/** speedRatio changes smaller than this are not applied (each change walks every animatable in the group). */
const RATIO_EPSILON = 0.004;
/**
 * Strafing: the hips turn toward the direction of travel by up to this much (radians), and the
 * spine turns back by the same. Without strafe clips, legs running straight ahead while the body
 * goes sideways slid the planted foot at the full ground speed.
 */
import { HIP_TURN_MAX } from './riderPlacement.ts';
import type { Leg } from './standLegs.ts';
import { CLIMB_CLIPS, CLIMB_IDLE, RUNG_OUT, climbReach, stepClimb, type ClimbClip, type ClimbPlace, type ClimbReach, type ClimbState } from './ladderClips.ts';
import type { ClimbParts } from './ladderPose.ts';
/**
 * The standing legs and the support wrist's twist (standLegs.ts), loaded after the first animator is built rather than
 * with the menu (the first visit's JS budget, docs/LOADING.md): until it is in, the clips' pose is drawn as it is.
 */
let limbPass: typeof import('./standLegs.ts') | null = null;
let limbPassLoading: Promise<boolean> | null = null;
/** When the last load of the limb pass failed (performance.now() ms), or null. */
let limbPassFailedAt: number | null = null;
/** A failed load is tried again after this long (ms), by the next pose that would have used it. */
export const LIMB_PASS_RETRY_MS = 3000;
/**
 * The limb pass loaded (resolves true; false if its chunk didn't load). Animators start it themselves. A failed load
 * isn't kept: a dropped connection or a site update under an open tab (the chunk's fetch failing once) left the
 * session on the clips' bowed legs for good, on Character Select too (owner's photo, 2026-11-28); the next animator
 * built, or a standing pose LIMB_PASS_RETRY_MS later (limbPassWanted), loads it again.
 */
export function loadLimbPass(load: () => Promise<typeof import('./standLegs.ts')> = () => import('./standLegs.ts')): Promise<boolean> {
  return (limbPassLoading ??= load().then(
    (m) => ((limbPass = m), (limbPassFailedAt = null), true),
    () => ((limbPassLoading = null), (limbPassFailedAt = performance.now()), false),
  ));
}
/** A standing pose wants the limb pass and it isn't in: load it (again, once a failed load is LIMB_PASS_RETRY_MS old). */
export function limbPassWanted(now = performance.now()): void {
  if (limbPass || limbPassLoading) return;
  if (limbPassFailedAt !== null && now - limbPassFailedAt < LIMB_PASS_RETRY_MS) return;
  void loadLimbPass();
}
/** Whether the limb pass is in (tests). */
export function limbPassLoaded(): boolean {
  return !!limbPass;
}
/** Tests: forget the limb pass, as before its first load. */
export function resetLimbPassForTest(): void {
  limbPass = null;
  limbPassLoading = null;
  limbPassFailedAt = null;
}
/** Moving more than this share of a half turn away from facing plays the gait backwards (and stops below the second). */
const BACK_START = 0.6;
const BACK_STAY = 0.52;
/** Lying prone: the body tips forward onto its front around the hips (radians, metres). */
const PRONE_TILT = 1.45;
const HIP_HEIGHT = 0.95;
/**
 * Sitting: the thighs swing forward to level (radians, after the standing clip) and the body drops so the hip
 * joints rest SIT_CLEAR (model m) above the cushion, the thighs lying on it. The knees bend so the soles reach
 * the floor (MotionState.legDrop under the cushion; the ankle SIT_ANKLE above the sole), between the limits.
 */
const SIT_THIGH = 1.5;
const SIT_CLEAR = 0.09;
/** Seated, a hip height this far (model m) from the one the drop was worked out with is taken (applySit). */
const HIP_REMEASURE = 0.004;
const SIT_ANKLE = 0.08;
const SIT_KNEE_MIN = 0.3;
const SIT_KNEE_MAX = 1.5;
const SIT_SHIN = 0.45;
const FADE_PER_SEC = 8;
/** On and off a ladder, and the gun from the hands to the back and up again: so much a second. */
const CLIMB_FADE_PER_SEC = 9;
/** On a ladder the hands stay on the gun so long (ms) after the last shot, reload or throw. */
const CLIMB_GUN_MS = 900;
/** A climb's clip hardly runs by itself: driveClimb puts it where the height has it (at none at all Babylon can't jump it). */
const CLIMB_STILL = 1e-3;
/** How far the back is straightened on a ladder (0: the clips' own). */
const CLIMB_UPRIGHT = 0.75;
/** On a ladder the drawn head's middle is this near (m) to the middle of the host's hit sphere for it, whatever the hands reach. */
const CLIMB_HEAD = 0.12;
/** ...the back tipping away at most this far for it (the sine), the whole body going the rest. */
const CLIMB_HEAD_TIP = 0.3;
/** The arms' joints, which go from the rungs to the gun and back. */
const CLIMB_ARMS = ['r', 'l'].flatMap((s) => ['clavicle', 'upperarm', 'lowerarm', 'hand'].map((n) => `${n}_${s}`));
/** On a ladder the neck goes back this far at most (rad) to keep the head where the body stands. */
const CLIMB_NECK = 0.5;
/**
 * A loop faded out of the blend stays started at weight 0 this long (ms) before it stops (docs/PERF_96.md, "Performance
 * round 4"): a strafing, backpedalling crowd crossfaded its walk, run and backward clips in and out every second or so,
 * and each start made an animation per joint (some 35-55) that the stop then freed: a tenth of a crowd's frame went on
 * starting and stopping clips. At weight 0 Babylon leaves a clip out of the blend; one taken back is put in step again.
 */
const LOOP_LINGER_MS = 3000;
/**
 * And then it isn't thrown away: a body keeps the clips it used last whole, off the scene's list (`shelf`), and takes one
 * back as if it had just been started. Starting one anew made two objects with some fifty fields and three lists for each
 * of its 70 joints, long-lived enough to fill the memory's old part: a quarter of all that lasts in a Chaos fight of 64
 * (docs/perf/2026-12-28-lasting-count, docs/perf/2026-12-29-clips-kept). This many a body: the aim pose, its upper body's
 * copy, a clip set's walk and run with their upper bodies' copies, the walk back and one more.
 */
const CLIPS_KEPT = 8;
/**
 * Rolling (a look with `locomotion: 'roll'`: no legs, a ball or a wheel under it). No walk cycle: the body glides,
 * tipped about its ground contact toward where it is going (ROLL_LEAN_SPEED radians per m/s) and into its turns and
 * speed changes (ROLL_LEAN_ACCEL per m/s², the centripetal pull of a turn included), at most ROLL_LEAN_MAX; the spine
 * takes the forward tip back so the gun stays on the aim. Crouched it hunches over its ball (ROLL_HUNCH, prone
 * ROLL_HUNCH_PRONE) instead of folding legs it hasn't got.
 */
const ROLL_LEAN_SPEED = 0.035;
const ROLL_LEAN_ACCEL = 0.025;
const ROLL_LEAN_MAX = 0.32;
const ROLL_HUNCH = 0.18;
const ROLL_HUNCH_PRONE = 0.32;
/** How fast the measured velocity and the lean settle (per second), and a jump further than this in a frame is a teleport. */
const ROLL_SMOOTH = 10;
const ROLL_LEAN_EASE = 6;
const ROLL_TELEPORT = 3;
/**
 * Hovering (a look with `locomotion: 'hover'`, owner 2026-11-27: The Veiled Vanguard, Mujina): glides as a rolling body
 * does, floating its `hover` height (m at 1.8 m, times its size) clear of the ground with a calm bob, HOVER_BOB m up and
 * down over HOVER_BOB_SECONDS (no flicker: a slow sine, the same under Reduce flashing). Seated, dead or seen from its own
 * eyes it comes down (HOVER_EASE per second); the hit shapes are measured lifted as much (tools/content/hitboxes.mjs).
 */
const HOVER_BOB = 0.025;
const HOVER_BOB_SECONDS = 3.2;
const HOVER_EASE = 3;
/**
 * How a hovering body's legs hang off the ground (owner, 2026-11-28: "it looks odd when she's floating and has feet as
 * if they are planted"), the look's `hoverPose`, set whatever the clips do (their stance splays a standing body's knees)
 * in as far as the body is lifted (seated, dead or in full-body first person it is down, and so are they): [thigh ahead
 * of straight down, shin back from straight down, toes down past a flat sole, sway with the bob (each leg half a bob apart), thighs
 * turned in toward each other] (rad). `dangle` (left out): knees soft, toes pointed down. `thrusters` (jets under the
 * feet, Botboy: "like an iron man"): legs nearly straight and together, soles level under him (owner, 2026-12-01: "bot
 * boys feet are pointed upwards, we just need to level them back out": his thruster boots' soles rise toward the toes
 * some 25 degrees past the ankle-to-ball line of a flat foot, standing too, so the toes go down that much more). Its
 * thighs turn out 0.16 rad (negative: out), a stance wider than his hips with a clear gap between his boots
 * (owner, 2026-12-03: "his stance should technically be wider"; turned in 0.05, his wide boots had crossed).
 * `clips` keeps the clips' legs.
 */
export const HOVER_POSES: Readonly<Record<'dangle' | 'thrusters', readonly [number, number, number, number, number]>> = { dangle: [0.1, 0.35, 0.85, 0.06, 0], thrusters: [0, 0.06, 0.42, 0, -0.16] };
/**
 * A swimmer's legs (owner, 2027-01-01; before, a jump held for as long as the water was deep): treading water at rest,
 * knees up and circling; on the move long kicks from the hip, toes back. Upright either way, as the hit shapes are, the
 * shoulders and the gun on the aim. [thigh ahead of straight down, its swing, shin back from straight down, its swing,
 * toes down past a flat sole] (rad; each leg half a stroke apart) and strokes a second.
 */
const SWIM_LEGS = { tread: [0.6, 0.22, 0.55, 0.3, 0.5], kick: [0.04, 0.46, 0.38, 0.32, 1], treadRate: 0.6, kickRate: 1.3 } as const;
/** Per second: into and out of the stroke, and from treading to kicking. */
const SWIM_EASE = 5;
/** How fast the gun follows a third-person aim point's turn (MotionState.aimYaw), per second. */
const AIM_YAW_EASE = 18;
/** Overlays outweigh locomotion on the upper body. */
const OVERLAY_WEIGHT = 4;

const UPPER_BODY = [
  'spine_02',
  'spine_03',
  'neck_01',
  'Head',
  ...['l', 'r'].flatMap((s) => [
    `clavicle_${s}`,
    `upperarm_${s}`,
    `lowerarm_${s}`,
    `hand_${s}`,
    ...['index', 'middle', 'pinky', 'ring', 'thumb'].flatMap((f) => [1, 2, 3].map((j) => `${f}_0${j}_${s}`)),
  ]),
];
/** Actions during which the hands leave the grip (the weapon goes with the right hand). */
const HANDS_OFF: ReadonlySet<OneShot> = new Set(['reload', 'melee', 'melee_heavy', 'throw', 'interact', 'hit', 'hit_head', 'jab']);
/** Overlays a fight plays again and again: their clips stay started between plays (see trigger). */
const KEPT_OVERLAYS: ReadonlySet<OneShot> = new Set(['shoot', 'hit', 'hit_head']);
/** At the coarse detail (far off), every this many evaluations the grip is worked out in full (stance and pitch change it). */
const COARSE_FULL_EVERY = 4;
/** A two-handed pistol held fully in third person: its fingers closed afresh every this many evaluations, else kept (closeKept). */
const FINGERS_FULL_EVERY = 8;
/** Limb joints (arms, hands, legs, feet): a cheap ragdoll leaves them to a limp pose. */
const LIMB = /^(clavicle|upperarm|lowerarm|hand|index|middle|ring|pinky|thumb|thigh|calf|foot|ball)_/;
/** A hit flinch: how long it lasts (s), how fast it peaks (s), and how far each body part goes at full strength (radians). */
// Punchier (owner, 2026-11-16): bigger and a little longer (0.42 s, head 0.55, twist 0.38, buckle 0.22 before).
const FLINCH_SECONDS = 0.5;
const FLINCH_PEAK = 0.05;
/** Reduce flashing: the flinch eases in over this long instead of snapping (no rapid jolt). */
const FLINCH_CALM_PEAK = 0.1;
const FLINCH_SETTLE = 0.13;
const FLINCH_HEAD = 0.7;
const FLINCH_TWIST = 0.5;
const FLINCH_BUCKLE = 0.3;
/** The procedural kick (the library has no kick clip): length (s), thigh raise and lean back at its height (radians). */
const KICK_SECONDS = 0.5;
const KICK_THIGH = 1.35;
const KICK_LEAN = 0.22;
/**
 * Upper-body turn (radians) that brings the left shoulder forward onto a long gun (0.45 until 2026-11-03: see POCKET_IN;
 * 0.22 until 2026-11-20, when the support hand came up short of the handguard on most bodies).
 */
const LONG_GUN_BLADE = 0.3;
/**
 * A long gun whose support point is further than LONG_BLADE_FROM (model m) ahead of its grip (a shotgun's pump, a
 * sniper's forend) turns the body further, by LONG_BLADE_PER radians a metre, up to LONG_BLADE_MOST more: the support
 * shoulder comes forward and the shooting one back, so the support hand reaches the handguard instead of sliding back
 * off it.
 */
const LONG_BLADE_FROM = 0.32;
const LONG_BLADE_PER = 2.5;
const LONG_BLADE_MOST = 0.3;

/** How far (radians) the upper body turns into a long gun's stock (LONG_GUN_BLADE and the long-reach turn). */
export function longGunBlade(grip: WeaponHold): number {
  const span = grip.support ? grip.support[2] - grip.grip[2] : 0;
  return LONG_GUN_BLADE + Math.min(LONG_BLADE_MOST, Math.max(0, (span - LONG_BLADE_FROM) * LONG_BLADE_PER));
}
/**
 * Long gun: how far (model m) the stock's pocket sits inside the shooting shoulder's joint, and where that arm's
 * elbow bends toward (out from the shoulder and down, m). With the body bladed 0.45 rad, a stock 7 cm in and the
 * elbow aimed 0.3 m down, the shooting shoulder sat far back and the upper arm ran forward along the chest: "his
 * right shoulder is tucked too far in" (owner, 2026-11-03, Santa and Zombie Soldier A; most looks did it).
 */
const POCKET_IN = 0.04;
const ELBOW_POLE_OUT = 0.45;
/**
 * (0.18 until 2026-11-27: the shooting elbow held high and out, nearly level, on every body. Lowered a little, its
 * reach out kept: the pole moved up and in tucked Grandpa Chains' elbow "way too in", owner 2026-11-27.)
 */
const ELBOW_POLE_DOWN = 0.3;
/** The limb audit's before/after (`__grips.limbFix(false)`): the pole's old drop and no forearm twist share. */
const ELBOW_POLE_DOWN_BEFORE = 0.18;
/** Half the width of a rifle stock (m): torso skin within this of the barrel line is in its way. */
const STOCK_RADIUS = 0.035;
/** Short arms slide the support hand back along the handguard, but keep it this far ahead of the grip (model m). */
const SUPPORT_MIN_AHEAD = 0.12;
/**
 * Third-person long gun (owner, 2026-11-20, "ok fix them all": the support hand sat behind the magazine, the gun out
 * in front of the chest): how far (model m) the stock's butt may sink into the body's surface in front of the shooting
 * shoulder (clothes and flesh give, a chest plate's edge passes beside it), measured as the torso's clearance less this.
 */
const STOCK_SINK = 0.06;
/**
 * Third-person long gun: how far (model m) the support shoulder comes forward toward the handguard (its collarbone
 * rolled, as a shooter's shoulder does) before the hand slides back along the handguard, the furthest that roll goes
 * (radians), and the share of the arm's full reach the hand is held at (a little bend left in the elbow).
 */
const SUPPORT_SHOULDER_REACH = 0.1;
/** ...and toward a front handle (WeaponHold.foregrip: the Swarm Launcher's stands nearly half a metre ahead of its grip). */
const SUPPORT_HANDLE_REACH = 0.14;
const SUPPORT_CLAVICLE_MAX = 0.6;
const SUPPORT_BEND = 0.96;
/** Third-person long gun: the furthest (model m) the stock comes back into the shoulder for a support hand still short of the handguard. */
const STOCK_PULL_MOST = 0.08;
/** ...and with a front handle to hold (WeaponHold.foregrip), which the hand can't slide back from. */
const STOCK_PULL_HANDLE = 0.18;
/** ...and the share of its bones' length that arm straightens to. */
const HANDLE_STRAIGHT = 0.99;
/** ...how much of that may go across the body to a handle beside it, and the furthest (model m) the stock comes in along the chest for the rest. */
const HANDLE_BESIDE = 0.97;
const STOCK_IN_HANDLE = 0.1;
/**
 * First person: where each shoulder sits in the view's space (m: beside, below and a little behind the eye; x is
 * the right shoulder's, the left mirrors it), how far it may come forward toward a point on the gun the arm can't
 * otherwise reach, and the share of the arm's full reach it is held at (a natural bend, not a locked elbow).
 */
const FP_SHOULDER: readonly [number, number, number] = [0.19, -0.26, 0.03];
/** First person: how low (m) the left shoulder sits when that hand holds nothing, so it stays out of view. */
const FP_SHOULDER_IDLE = -0.62;
const FP_SHOULDER_REACH = 0.4;
/** First person: how far (m) a shoulder comes forward before the support hand slides back along the handguard instead. */
const FP_SHOULDER_EASY = 0.12;
/** First person: how far (model m) that hand slides back on a gun with a magazine behind its handguard: seen from the eye, a hand close before the magazine looks to hold it. */
const FP_SLIDE_MOST = 0.045;
const FP_BEND = 0.9;
/** ...and the share an arm may straighten to where the gun is still out of reach. */
const FP_STRAIGHT = 0.96;
/** Full-body first person: the share of the aim pitch the spine bends by (the rest is the view's own). */
const FP_BODY_PITCH = 0.25;
/** Full-body first person: furthest (radians) a collarbone rolls to bring its shoulder toward the gun. */
const FP_CLAVICLE_MAX = 0.8;
/** Full-body first person: your own hands' size (the arms-only view's hands are made smaller the same way). */
const FP_HAND_SCALE = 0.85;
/**
 * Full-body first person: the longest your own hand is drawn, wrist joint to knuckles (m, a real adult hand's 0.10-0.11).
 * A big-handed character's hands (gauntlets, paws, a gorilla's: 0.15 m) come down to it, so they hold a real-size gun
 * without swallowing the lower screen (owner, 2026-11-29: the Gilded Pistol tiny between two huge gloved hands).
 */
export const FP_HAND_MOST = 0.105;

/** Your own hand's first-person scale: FP_HAND_SCALE, or less for a hand longer than FP_HAND_MOST at it (`length`: at scale 1, m). */
export function fpHandScale(length: number): number {
  return length > 0 ? Math.min(FP_HAND_SCALE, FP_HAND_MOST / length) : FP_HAND_SCALE;
}
/** Full-body first person: the scale the neck (and with it the head, hair and hat) is shrunk to. */
const FP_HIDDEN = 1e-4;
/** Least distance (model m) from the head's joint to a long gun's barrel line, and the furthest the stock drops to keep it. */
const HEAD_CLEAR = 0.15;
const HEAD_CLEAR_MOST = 0.05;
/** Furthest (model m) a stock the arms can't hold clear of the chest tucks out past the shoulder. */
const TUCK_MAX = 0.12;
const TUCK_FROM = 0.04;

/** A look's authored clip set as the animator drives it (CharacterAnimator.setUpClipGait). */
interface ClipGait {
  walk: { g: AnimationGroup; loop: ClipLoop };
  run: { g: AnimationGroup; loop: ClipLoop };
  /** The forward shooting walk, on the upper body (a masked copy). */
  fwd: { g: AnimationGroup; loop: ClipLoop } | null;
  fwdUpper: AnimationGroup | null;
  /** Running while shooting, on the upper body (a masked copy): takes over from the shooting walk as the legs run. */
  runShoot: { g: AnimationGroup; loop: ClipLoop } | null;
  runUpper: AnimationGroup | null;
  /** The backward shooting walk, on the whole body. */
  back: { g: AnimationGroup; loop: ClipLoop } | null;
  /** The backward clip's middle pose of each thigh and knee (stride warping). */
  neutral: Map<TransformNode, Quaternion>;
}

/** `q`'s turn away from `mid`, scaled by `k` (k 2: twice as far the same way). */
export function scaleTurn(mid: Quaternion, q: Quaternion, k: number): Quaternion {
  let d = Quaternion.Inverse(mid).multiply(q);
  if (d.w < 0) d = d.scale(-1);
  const half = Math.acos(Math.min(1, d.w));
  const s = Math.sin(half);
  if (s < 1e-6) return q;
  const a = half * k;
  const f = Math.sin(a) / s;
  return mid.multiply(new Quaternion(d.x * f, d.y * f, d.z * f, Math.cos(a)));
}

/** An arm for the IK solver. */
export interface Arm {
  upper: TransformNode;
  lower: TransformNode;
  hand: TransformNode;
  /** Palm centre in the hand's local space (where a grip sits). */
  palm: Vector3;
  /** How far the palm's centre rests from the grip's centre line (model m): half the grip and half the hand. */
  gripOffset: number;
  /** How far the fingers close on a grip (1: the full curl; 0: a rigid or already closed hand). */
  curl: number;
  /** The share of the fingers' spread they close as the hand closes (a measured hand's `together`; none: 0). */
  together?: number;
  /** The hand's length, wrist to fingertips (model m). */
  span: number;
  /** Finger chains (index, middle, ring, pinky), knuckle first, for closing the hand. */
  fingers: TransformNode[][];
  /**
   * A measured hand's own frame in the hand joint's space (Meshy characters): which way its fingers run and
   * which way its palm faces. A Meshy hand needn't sit on its joint as the rig's hand does (the dapper's palm
   * faced away from the grip in the clips' hold), so it is turned onto the grip by this frame (gripHand).
   */
  frame?: { along: Vector3; palm: Vector3; centre?: Vector3 } & Partial<PalmCues>;
  /** Knuckles used to build the hand's frame. */
  index: TransformNode;
  pinky: TransformNode;
  knuckle: TransformNode;
  thumb: TransformNode;
  /** The thumb's chain, base first, to its end marker where there is one (a pistol's hold lays it along the frame). */
  thumbs: TransformNode[];
  /** The hand joint's rest rotation (as the body was built): its twist on the forearm is measured from it (shareTwist). */
  handRest?: Quaternion;
  /** Its fist's turn on a front handle, kept from pose to pose (fistArm). */
  fist?: FistHeld;
}

/** A character's animation gate: while `skip` is set its clips are not evaluated (see CharacterAnimator.stepAt). */
export interface AnimGate {
  skip: boolean;
}

let gatePatched = false;
/**
 * Babylon evaluates every playing clip on every frame. Animation targets that
 * carry a gate (a crowd's far characters, see stepAt) skip evaluation while it
 * is shut: their bones hold the last pose, and the next evaluation samples the
 * clip at the current time, so nothing falls behind.
 */
const turnInv = new Matrix();
const turnAxis = new Vector3();

/**
 * A rotation by `angle` about `axisWorld` (a world direction through the joint), as a local rotation for a child
 * of `parent`: `worldTurn(parent, up, a).multiply(child.rotationQuaternion)` turns the child about the world's up.
 * Read through the parent's full inverse: the glTF import mirrors the skeleton (its world matrices have a negative
 * determinant), which turns the rotation's sense round too; a rotation-only inverse (getRotationMatrix) gets the
 * axis right in some joint frames and reversed in others (the spine's: a twist about up went the wrong way).
 */
export function worldTurn(parent: TransformNode, axisWorld: Vector3, angle: number): Quaternion {
  return worldTurnToRef(parent, axisWorld, angle, new Quaternion());
}

/** worldTurn into `out` (returned), making nothing new. */
function worldTurnToRef(parent: TransformNode, axisWorld: Vector3, angle: number, out: Quaternion): Quaternion {
  freshWorld(parent);
  const m = parent.getWorldMatrix();
  m.invertToRef(turnInv);
  Vector3.TransformNormalToRef(axisWorld, turnInv, turnAxis);
  turnAxis.normalize();
  return Quaternion.RotationAxisToRef(turnAxis, m.determinant() < 0 ? -angle : angle, out);
}

/** A shot kick's scratch (one placeWeapon at a time): the muzzle's rise about the aim's right, the pivot before and after, the barrel. */
const KICK_RIGHT = new Vector3(1, 0, 0);
const kickRise = new Quaternion();
const kickInv = new Quaternion();
const kickPivot = new Vector3();
const kickWas = new Vector3();
const kickNowAt = new Vector3();
const kickBarrel = new Vector3();
const stockFrom = new Vector3();
const stockInv = new Quaternion();

/**
 * A kept rotation put back on a joint: copied into the joint's own quaternion (a fresh one only if it has none). A
 * copy a joint held until its next evaluation, 50-200 ms away for a stepped crowd, outlived the young collections and
 * filled the old generation (performance round 4's garbage pass).
 */
function putRot(joint: TransformNode, q: Quaternion): void {
  if (joint.rotationQuaternion) joint.rotationQuaternion.copyFrom(q);
  else joint.rotationQuaternion = q.clone();
}

/** CharacterAnimator.closeKept: a finger on its way. */
const WAY_TURN = new Quaternion();
/** Each hand's fingers on a two-handed handgun held fully, by the character's hand (its skin's geometry) and the gun's hold (heldFingers). */
const HELD_FINGERS = { l: new WeakMap<object, WeakMap<WeaponHold, readonly Quaternion[]>>(), r: new WeakMap<object, WeakMap<WeaponHold, readonly Quaternion[]>>() };

/** A rotation that is numbers throughout (absent counts as fine). */
function finiteQuat(q: Quaternion | null | undefined): boolean {
  return !q || (Number.isFinite(q.x) && Number.isFinite(q.y) && Number.isFinite(q.z) && Number.isFinite(q.w));
}

/** What patchAnimatables reads of Babylon's Animatable for a quiet jump. */
interface Jumper {
  goToFrame(frame: number, useWeight?: boolean): void;
  quietJump?: boolean;
  speedRatio: number;
  _runtimeAnimations: { currentFrame: number; _currentFrame: number; animation: { framePerSecond: number; getKeys(): { frame: number }[] } }[];
  _frameToSyncFromJump: number | null;
  _manualJumpDelay: number | null;
  _goToFrame: number | null;
}

/**
 * A clip goes on from `frame` at its next step (`goToFrame`), its joints left alone until then. Babylon's jump works out
 * and writes every joint's value at once, past the animation gate and the clip's weight and mask, and does it again at
 * every change of speed until the clip's next step; the joints a mask keeps out of a clip (a walk's upper body while
 * another clip holds it) never take that step, so theirs were worked out at each change of a runner's speed. In a
 * Chaos fight of 64 that was half a millisecond of each picture (docs/perf/2026-12-28-clip-jumps).
 */
function jumpTo(g: AnimationGroup, frame: number): void {
  for (const a of g.animatables as unknown as Jumper[]) a.quietJump = true;
  g.goToFrame(frame);
}

/** What a clip taken off the shelf resets of a joint's playback (afresh): Babylon's own names. */
interface Playback {
  _localDelayOffset: number | null;
  _pausedDelay: number | null;
  _manualJumpDelay: number | null;
  _frameToSyncFromJump: number | null;
  _goToFrame: number | null;
  _previousWeight: number;
  animationStarted: boolean;
  _runtimeAnimations: {
    _currentFrame: number;
    _previousElapsedTime: number;
    _previousAbsoluteFrame: number;
    _absoluteFrameOffset: number;
    _blendingFactor: number;
    _animationState: { key: number; repeatCount: number };
    _directTarget: Record<string, unknown>;
    _targetPath: string;
    _originalValue: unknown[];
  }[];
}

/** A joint's playback as Babylon makes one: at its start, what the joint holds now taken as what it is blended with. */
function afresh(a: Playback): void {
  a._localDelayOffset = a._pausedDelay = a._manualJumpDelay = a._frameToSyncFromJump = a._goToFrame = null;
  a._previousWeight = -1;
  a.animationStarted = false;
  for (const r of a._runtimeAnimations) {
    r._currentFrame = r._previousElapsedTime = r._previousAbsoluteFrame = r._absoluteFrameOffset = r._blendingFactor = 0;
    r._animationState.key = r._animationState.repeatCount = 0;
    const now = r._directTarget[r._targetPath];
    const kept = r._originalValue[0] as { copyFrom?(v: unknown): void } | undefined;
    if (now && kept?.copyFrom) kept.copyFrom(now);
    else r._originalValue[0] = now;
  }
}

export function patchAnimatables(): void {
  if (gatePatched) return;
  gatePatched = true;
  const proto = Animatable.prototype as unknown as { _animate(delay: number): boolean; target: { _animGate?: AnimGate } | null };
  const animate = proto._animate;
  proto._animate = function (this: typeof proto, delay: number): boolean {
    if (this.target?._animGate?.skip) return true;
    return animate.call(this, delay);
  };
  // A quiet jump (jumpTo): Babylon's own keeps the books (where the clip goes on from at its next step) and then works
  // out every joint's value at that frame and writes it, though the step that follows writes them all afresh.
  const jumping = Animatable.prototype as unknown as Jumper;
  const jump = jumping.goToFrame;
  jumping.goToFrame = function (this: Jumper, frame: number, useWeight?: boolean): void {
    const all = this._runtimeAnimations;
    if (!this.quietJump || !all[0]) return jump.call(this, frame, useWeight);
    this._frameToSyncFromJump ??= all[0].currentFrame;
    this._manualJumpDelay = this.speedRatio === 0 ? 0 : -(((frame - this._frameToSyncFromJump) / all[0].animation.framePerSecond) * 1000) / this.speedRatio;
    for (const r of all) {
      const keys = r.animation.getKeys();
      r._currentFrame = Math.max(keys[0]!.frame, Math.min(keys[keys.length - 1]!.frame, frame));
    }
    this._goToFrame = frame;
  };
  // Weighted clips on a joint are blended in the order they started, pairwise from the first two: its first step is a
  // slerp by w2 / (w1 + w2). Babylon leaves a clip at weight 0 out from its second frame at 0 ("actively paused"), but
  // on its first frame it still joins the blend. Two such clips first in the order (a fight's kept shot and hit
  // clips, paused at weight 0 and restarted as a crowd's character comes back into view or a kept body stands again)
  // made that 0 / 0: a NaN rotation on every upper-body joint, so far enemies were drawn as legs only (owner,
  // 2026-11-06). A clip at weight 0 adds nothing to the blend: it is left out on that first frame too.
  const runtime = RuntimeAnimation.prototype as unknown as { _registerTargetForLateAnimationBinding(r: RuntimeAnimation, original: unknown): void };
  const register = runtime._registerTargetForLateAnimationBinding;
  runtime._registerTargetForLateAnimationBinding = function (this: RuntimeAnimation, r: RuntimeAnimation, original: unknown): void {
    if (r.weight === 0 && !r.isAdditive) return;
    register.call(this, r, original);
  };
}

/**
 * The scene frame being rendered (-1 outside a render): from the scene's before-render to its after-render, which bracket
 * the shadow maps and every camera. One watcher a scene, shared by its characters (`skinonce`).
 */
const renderFrames = new WeakMap<Scene, { frame: number }>();
function renderingFrame(scene: Scene): { frame: number } {
  let r = renderFrames.get(scene);
  if (!r) {
    const rr = { frame: -1 };
    r = rr;
    renderFrames.set(scene, rr);
    scene.onBeforeRenderObservable.add(() => void (rr.frame = scene.getFrameId()));
    scene.onAfterRenderObservable.add(() => void (rr.frame = -1));
  }
  return r;
}

/**
 * Drives one character: crossfaded locomotion loops chosen from speed and
 * airtime, upper-body one-shots (shooting, melee, reloads) over the legs, a
 * held death pose, aim pitch and a strafing twist applied to the spine after
 * the clips, and the weapon carried in the right hand.
 */
export class CharacterAnimator {
  /**
   * While the performance probe runs (the game's GameView sets it): called after each skeleton's bone matrices
   * with when they began. Kept as a hook so the menu's characters don't load the probe.
   */
  static skinProbe: ((t0: number) => void) | null = null;
  private readonly weights = new Map<Clip, number>();
  private current: Clip = 'aim_idle';
  private overlay: { clip: AnimationGroup; until: number; kept: boolean } | null = null;
  private dead = false;
  /** The after-animation callback, on the scene only while the body is alive and awake (syncListen). */
  private observer: Observer<Scene> | null;
  private pitch = 0;
  /** MotionState.aimYaw, eased (radians, + right). */
  private aimYaw = 0;
  private twist = 0;
  /** Moving backwards (the gait plays in reverse); kept with a margin so it doesn't flicker at a sideways strafe. */
  private backing = false;
  private readonly pelvis?: TransformNode;
  private readonly spine: TransformNode[];
  private readonly hand?: TransformNode;
  private weapon: TransformNode | null = null;
  private grip: WeaponHold | null = null;
  /**
   * Dual wielding: the pair's second gun, in the left hand (holdPair; null with one gun). Owned as `weapon` is, held
   * by the same `grip` one-handed; hidden until first placed.
   */
  private weapon2: TransformNode | null = null;
  /** The shield arm (docs/ARSENAL.md, "The shield arm"): a shield on the left arm and how it is held (holdShield). */
  private shield: { node: TransformNode; hold: WeaponHold } | null = null;
  /** How far the shield is raised in front (0 at the side .. 1 up over chest and face; shieldPose), from the view. */
  private shieldUp = 0;
  private unplaced2 = false;
  /** The pair's second gun's rise (0 down .. 1 up) and each gun's reload dip (0..1), from the view (pairPose). */
  private readonly pair = { up: 1, dipR: 0, dipL: 0 };
  /** Each gun of a pair relative to its hand, from the last frame both were gripped (as `inHand` for one gun). */
  private readonly inHands = { r: { pos: Vector3.Zero(), rot: Quaternion.Identity(), valid: false }, l: { pos: Vector3.Zero(), rot: Quaternion.Identity(), valid: false } };
  /** The weapon was just put in hand and not yet placed there: hidden until it is (see hold). */
  private unplaced = false;
  private readonly arms: { r: Arm; l: Arm } | null;
  /** The skeleton's root joint: IK works in its space (the glTF import mirrors everything above it). */
  private readonly skelRoot?: TransformNode;
  /** 1 while the hands are on the weapon, 0 while an action has them elsewhere (blended). */
  private ik = 1;
  private handsOff = false;
  /** When a two-handed haft's swing began (ms; null: none): both hands stay on it, swung along haftSwing3p. */
  private haftSwingAt: number | null = null;
  private blade = 0;
  /** The weapon relative to the right hand, from the last frame it was gripped. */
  private readonly inHand = { pos: Vector3.Zero(), rot: Quaternion.Identity(), valid: false };
  /** Where the torso's front is, for setting a stock on it (measured on the first long-gun frame). */
  private torso: TorsoSurface | null | undefined;
  /** The avatar's look (its spec), when bodies of one look share a torso measurement (TorsoSurface.measure). */
  torsoLook: string | undefined;
  private readonly mask = new AnimationGroupMask(UPPER_BODY, AnimationGroupMaskMode.Include);
  /** Legs-only locomotion, so the arms stay on the weapon while running. */
  private readonly legs = new AnimationGroupMask(UPPER_BODY, AnimationGroupMaskMode.Exclude);
  /** The aim pose held on the upper body under every locomotion loop except the dance. */
  private readonly aimUpper: AnimationGroup | null;

  constructor(
    private readonly scene: Scene,
    readonly ch: CharacterInstance,
  ) {
    this.spine = ['spine_01', 'spine_02', 'spine_03'].map((n) => ch.joints.get(n)).filter((n): n is TransformNode => !!n);
    this.hand = ch.joints.get('hand_r');
    const arm = (side: 'l' | 'r'): Arm | null => {
      const [upper, lower, hand, knuckle, index, pinky, thumb] = ['upperarm', 'lowerarm', 'hand', 'middle_01', 'index_01', 'pinky_01', 'thumb_02'].map((n) => ch.joints.get(`${n}_${side}`));
      if (!upper || !lower || !hand || !knuckle || !index || !pinky || !thumb) return null;
      const fingers = ['index', 'middle', 'ring', 'pinky'].map((f) => [1, 2, 3].map((j) => ch.joints.get(`${f}_0${j}_${side}`)).filter((n): n is TransformNode => !!n));
      const thumbs = ['thumb_01', 'thumb_02', 'thumb_03', 'thumb_04_leaf'].map((j) => ch.joints.get(`${j}_${side}`)).filter((n): n is TransformNode => !!n);
      // A hand measured at import (Meshy characters): its own palm centre, and its thickness sets how far
      // that centre rests from the grip, so a big hand wraps the grip instead of sinking into it.
      const measured = ch.hands[side];
      if (measured) {
        const gripOffset = Math.max(MIN_GRIP_OFFSET, GRIP_RADIUS_MEASURED + (measured.thickness - REF_HAND_THICKNESS) / 2);
        // The hand's own frame, read off its skin (its measured palm side is the rig's, which a Meshy hand needn't match).
        const frame = skinHandFrame(ch.meshes, (n) => ch.joints.get(n), side, measured.palmSide) ?? undefined;
        return { upper, lower, hand, palm: new Vector3(...measured.palm), gripOffset, curl: measured.curl, ...(measured.together ? { together: measured.together } : {}), span: measured.length, fingers, thumbs, index, pinky, knuckle, thumb, ...(frame ? { frame } : {}) };
      }
      // The rig's own hands: the palm sits a little over halfway from the wrist to the middle knuckle.
      return { upper, lower, hand, palm: knuckle.position.scale(0.6), gripOffset: GRIP_RADIUS, curl: 1, span: knuckle.position.length() * RIG_SPAN, fingers, thumbs, index, pinky, knuckle, thumb };
    };
    const [r, l] = [arm('r'), arm('l')];
    for (const a of [r, l]) if (a?.hand.rotationQuaternion) a.handRest = a.hand.rotationQuaternion.clone();
    this.arms = r && l ? { r, l } : null;
    this.skelRoot = ch.joints.get('root');
    this.rootHome = this.skelRoot?.position.clone() ?? null;
    this.pelvis = ch.joints.get('pelvis');
    const leg = (side: 'l' | 'r'): Leg | null => {
      const [thigh, calf, foot, ball] = ['thigh', 'calf', 'foot', 'ball'].map((n) => ch.joints.get(`${n}_${side}`));
      if (!thigh || !calf || !foot || !ball) return null;
      // The bind pose's knee and ankle turns (the pass takes the clips' twists there out: standLegs.ts); a floater's
      // legs are its hoverPose's, left as they were.
      if (ch.locomotion === 'hover') return { thigh, calf, foot, ball };
      return { thigh, calf, foot, ball, calfRest: calf.rotationQuaternion?.clone(), footRest: foot.rotationQuaternion?.clone() };
    };
    const [ll, lr] = [leg('l'), leg('r')];
    this.standing = ll && lr ? { l: ll, r: lr } : null;
    if (this.pelvis) this.hipsHome.copyFrom(this.pelvis.position);
    this.backHome = [this.pelvis, ...this.spine, ch.joints.get('neck_01'), ch.joints.get('Head')].flatMap((j) => (j?.rotationQuaternion ? [[j, j.rotationQuaternion.clone()] as const] : []));
    this.standAt = this.standing && this.arms ? { shoulder: this.overFeet(this.arms.r.upper), hip: this.overFeet(this.standing.r.thigh), ankle: this.overFeet(this.standing.r.foot) } : null;
    void loadLimbPass();
    for (const c of LOOPS) this.weights.set(c, 0);
    for (const c of ['walk', 'run', 'sprint', 'jump_air'] as const) {
      const g = ch.clips.get(c);
      if (g) g.mask = this.legs;
    }
    const aim = ch.clips.get('aim_idle');
    this.aimUpper = aim ? aim.clone(`${aim.name}_upper`) : null;
    this.aimHips = (aim?.targetedAnimations ?? []).flatMap((t) => {
      const joint = t.target as TransformNode;
      const turn = t.animation.targetProperty === 'rotationQuaternion' && (joint === this.pelvis || this.spine.includes(joint)) && this.legs.retainsTarget(joint.name) ? (t.animation.getKeys()[0]?.value as Quaternion) : null;
      return turn ? [[joint, turn.clone()] as const] : [];
    });
    if (this.aimUpper) {
      this.aimUpper.mask = this.mask;
      this.aimUpper.start(true);
    }
    this.clipGait = this.setUpClipGait();
    if (ch.locomotion === 'hover') this.hoverScale = hoverScaleOf(ch);
    this.play('aim_idle', 1);
    this.observer = scene.onAfterAnimationsObservable.add(this.onAfter);
    // The gate on every animated node, and the skeleton's matrices held while it is shut.
    patchAnimatables();
    for (const g of this.groups()) for (const t of g.targetedAnimations) if (t.target) (t.target as { _animGate?: AnimGate })._animGate = this.gate;
    const skeletons = new Set<Skeleton>();
    for (const m of ch.meshes) if (m.skeleton) skeletons.add(m.skeleton);
    // Once a frame with `?skinonce=1` (opt-in; animLod.ts skinOnceOn): Babylon's own check compares its render id, which moves on for each
    // camera and after the shadow maps, so every skeleton in view had its bone matrices worked out again for each view
    // and the shadow pass (split screen: the M1 Pro's 44 skinnings a frame for 54 bodies drawn), and the smoothed skin
    // blended again with them. Nothing moves the bones between those passes: the clips, the aim and the grip run once,
    // before the first camera. A forced read (`prepare(true)`: a measure mid-pose) still works them out.
    const once = skinOnceOn();
    for (const sk of skeletons) {
      const prepare = sk.prepare.bind(sk);
      let preparedFrame = -1;
      const rendering = once ? renderingFrame(this.scene) : null;
      sk.prepare = (dontCheckFrameId?: boolean) => {
        // (Only inside the scene's render, where the shadow pass and every camera ask: a call outside one, a tool's or a
        // test's, works it out as before.)
        if (rendering && !dontCheckFrameId && rendering.frame >= 0) {
          if (preparedFrame === rendering.frame) return;
          preparedFrame = rendering.frame;
        }
        if (this.gate.skip) {
          // Between evaluations (animation LOD): the skin drawn part way between the last two evaluated poses.
          if (this.blend.on) this.blendSkin(sk, prepare, false);
          return;
        }
        const probe = CharacterAnimator.skinProbe;
        const t = probe ? performance.now() : 0;
        prepare(dontCheckFrameId);
        // Only the frame's own skinning (the scene's, once a frame) records the evaluated pose. A read in the middle
        // of the after-clip work (prepare(true): TorsoSurface.measure on a first long-gun grip, before the arms and
        // the gun are placed) recorded that half-done pose as the evaluation's, and the drawn skin was put back to it:
        // a far character's first evaluation drew its hands 10-25 cm off the gun until the next one (seconds on a
        // slow page; characters3, CI runs 42563794663 and 42567649540).
        if (this.blend.on && !dontCheckFrameId) this.blendSkin(sk, prepare, true);
        // The performance split: skinning (bone matrices) on its own, and how many skeletons it posed.
        probe?.(t);
      };
      this.prepareSkins.push(() => prepare(true));
    }
  }

  private readonly gate: AnimGate = { skip: false };
  private posedOnce = false;
  /** Evaluated awake at least once, or due to be this frame: its bones hold a real pose, not the bind pose. */
  get posed(): boolean {
    return this.posedOnce;
  }
  private set posed(on: boolean) {
    this.posedOnce = on;
  }
  /** Animation LOD: when the clips are next evaluated (animLod.ts). */
  private readonly clock = new StepClock();
  /** Animation LOD's after-clip detail for the evaluations from now on (animLod.ts AnimStep.detail). */
  private detail: AnimStep['detail'] = 'full';

  /**
   * Animation LOD (far characters, animLod.ts): evaluate the clips, bones and
   * aim only as often as `step` says (EVERY_FRAME: every frame), on frame
   * `frame`, from `phase` so a crowd's evaluations spread over frames. Returns
   * whether this frame evaluates (the state machine should update then, with
   * the time saved up). Clips are sampled at the current time when they do,
   * so motion keeps its speed.
   */
  stepAt(now: number, step: AnimStep = EVERY_FRAME, frame = 0, phase = 0): boolean {
    this.detail = this.dead || this.fp || this.external ? 'full' : step.detail;
    const b = this.blend;
    b.now = now;
    if (this.dead) {
      this.gate.skip = false;
      this.posed = true;
      b.on = false;
      this.clock.due(now, frame, EVERY_FRAME);
      return true;
    }
    // Fresh in a stepped band (come into view, or from near), it waits for its own frame of the band (a crowd coming
    // into view together is spread over frames); GameView keeps one never posed hidden until then (`posed`).
    // A gun new in the hands is hidden until they take it (hold): they do on the next frame, not at the band's next turn
    // (4 to 12 frames for one of many in view: empty hands after every change of weapon).
    const run = this.clock.due(now, frame, this.unplaced || this.unplaced2 ? EVERY_FRAME : step, phase, true);
    // (Posed, and an evaluation counted for the smoothing, only once the scene has played the clips: afterAnimations.)
    this.gate.skip = !run;
    b.on = step.smooth && !this.fp && !this.external;
    return run;
  }

  /**
   * Smoothing between evaluations (animation LOD's `smooth` steps): whether it is on, the frame's time, and the
   * evaluations so far (a skin or the gun records each evaluated pose once, by this count).
   */
  private readonly blend = { on: false, now: 0, evals: 0 };
  /** Each skeleton's skin matrices at its last two recorded evaluations, when they were (ms), and the frame last drawn. */
  private readonly skinPoses = new Map<Skeleton, { prev: Float32Array; last: Float32Array; prevAt: number; at: number; eval: number; shown: number }>();
  /**
   * The held gun's place in the root at its last two recorded evaluations; `eval` is the pose (poseCount) last recorded,
   * so a pose applied without smoothing (nearer, every frame) is known as unrecorded (blendNode).
   */
  private readonly gunPose = { node: null as TransformNode | null, prevPos: new Vector3(), prevRot: new Quaternion(), lastPos: new Vector3(), lastRot: new Quaternion(), prevAt: -1e9, at: -1e9, eval: -1 };
  /** The pair's second gun's, likewise. */
  private readonly gunPose2 = { node: null as TransformNode | null, prevPos: new Vector3(), prevRot: new Quaternion(), lastPos: new Vector3(), lastRot: new Quaternion(), prevAt: -1e9, at: -1e9, eval: -1 };

  /**
   * Smoothing off and its recorded poses dropped: on every path that stops stepAt being called (a death, a ragdoll, a
   * body laid down or frozen, a body kept for reuse) and on revival. Only stepAt turns it on, and GameView stops
   * stepping a character the moment it dies, so a body that died in a smoothed band (some 15 m and more away) kept
   * it on: every frame its skin was overwritten with its last two living poses, and the ragdoll under it was drawn as
   * a figure standing mid-stride where it died, in the air if it died there (frozen characters, owner, 2026-11-07).
   * A respawn (into the same body or a kept one) starts afresh rather than blending from a pose from before the death.
   */
  private endSmoothing(): void {
    this.blend.on = false;
    this.skinPoses.clear();
    this.gunPose.node = null;
    this.gunPose2.node = null;
  }

  /** Whether the frames between evaluations are smoothed now (tests). */
  get smoothing(): boolean {
    return this.blend.on;
  }

  /**
   * A smoothed skeleton's skin this frame: on an evaluated frame its new matrices are recorded (the last two kept), and
   * every frame it is drawn `blendAt` of the way from the one before to the last, one step behind the clips, so a
   * character stepped at 10-30 Hz moves on every frame instead of jumping from pose to pose. The bones themselves keep
   * the evaluated pose (the aim, the grip and the next evaluation build on it); only what is drawn is blended.
   */
  private blendSkin(sk: Skeleton, prepare: (dont?: boolean) => void, evaluated: boolean): void {
    if (sk.needInitialSkinMatrix) return;
    const raw = sk as unknown as { _transformMatrices: Float32Array | null; _transformMatrixTexture: { update(m: Float32Array): void } | null };
    const id = this.scene.getRenderId();
    let rec = this.skinPoses.get(sk);
    const b = this.blend;
    if (!evaluated && rec?.shown === id) return;
    if (!evaluated && rec?.eval !== b.evals) {
      // Not drawn when it was last evaluated (out of view then): its matrices from the bones, which hold that pose.
      prepare(true);
      evaluated = true;
    }
    const m = raw._transformMatrices;
    if (!m) return;
    if (!rec || rec.last.length !== m.length) {
      rec = { prev: new Float32Array(m.length), last: new Float32Array(m.length), prevAt: -1e9, at: -1e9, eval: -1, shown: -1 };
      this.skinPoses.set(sk, rec);
    }
    if (evaluated && rec.eval !== b.evals) {
      const t = rec.prev;
      rec.prev = rec.last;
      rec.last = t;
      rec.last.set(m);
      rec.prevAt = rec.at;
      rec.at = b.now;
      rec.eval = b.evals;
    }
    rec.shown = id;
    const a = blendAt(b.now, rec.prevAt, rec.at);
    const { prev, last } = rec;
    if (a >= 1) m.set(last);
    else for (let i = 0; i < m.length; i++) m[i] = prev[i]! + (last[i]! - prev[i]!) * a;
    if (sk.isUsingTextureForMatrices) raw._transformMatrixTexture?.update(m);
  }

  /** The held gun with the skin (blendSkin): recorded after an evaluation's grip, drawn between its last two places. */
  private blendGun(evaluated: boolean): void {
    this.blendNode(this.weapon, this.unplaced, this.gunPose, evaluated);
    this.blendNode(this.weapon2, this.unplaced2, this.gunPose2, evaluated);
  }

  private blendNode(w: TransformNode | null, unplaced: boolean, g: typeof this.gunPose, evaluated: boolean): void {
    if (!w || unplaced || !w.rotationQuaternion) {
      g.node = null;
      return;
    }
    if (g.node !== w) {
      if (!evaluated) return;
      g.node = w;
      g.at = -1e9;
    }
    const b = this.blend;
    // Recorded once per pose applied. Between evaluations, a pose applied since the last record means evaluations ran
    // without smoothing (nearer, every frame): the gun is still where that newest pose put it (nothing blends it then),
    // and the skin shows that pose (blendSkin takes its matrices from the bones in the same case), so its place now is
    // recorded rather than the older record drawn. Drawn from the older one, a bot back in a smoothed band (stepping
    // back past 15 m, the view's zoom coming off) held its gun where it was evaluations ago, the hands 15-45 cm off it
    // until its next evaluation (characters3, "bots' hands are drawn on their guns near and far"; docs/FLAKES.md).
    if (g.eval !== this.poseCount) {
      g.prevPos.copyFrom(g.lastPos);
      g.prevRot.copyFrom(g.lastRot);
      g.lastPos.copyFrom(w.position);
      g.lastRot.copyFrom(w.rotationQuaternion);
      g.prevAt = g.at;
      g.at = b.now;
      g.eval = this.poseCount;
    }
    const a = blendAt(b.now, g.prevAt, g.at);
    if (a >= 1) {
      w.position.copyFrom(g.lastPos);
      w.rotationQuaternion.copyFrom(g.lastRot);
    } else {
      Vector3.LerpToRef(g.prevPos, g.lastPos, a, w.position);
      Quaternion.SlerpToRef(g.prevRot, g.lastRot, a, w.rotationQuaternion);
    }
  }

  /** Carry a weapon model, held as `grip` describes (null to empty the hands). */
  hold(weapon: TransformNode | null, grip: WeaponHold | null = null): void {
    this.weapon?.dispose();
    // (A new weapon in hand: a pair's second gun goes with the first; the view gives a new pair its own.)
    this.holdPair(null);
    this.weapon = weapon;
    this.grip = weapon ? grip : null;
    this.external = null;
    this.stowFreeArm(false);
    this.inHand.valid = false;
    this.armPose = null;
    this.unplaced = false;
    if (weapon) {
      weapon.parent = this.ch.root;
      weapon.rotationQuaternion ??= Quaternion.Identity();
      growHeld(weapon, grip);
      // It starts at the character's feet (the root's origin) until the hands next take it, after the animations:
      // for a far character whose clips step at 10-15 Hz that can be several frames. Hidden until then.
      this.unplaced = !!(grip && this.arms && this.skelRoot && this.spine.length);
      if (this.unplaced) weapon.setEnabled(false);
    }
  }

  /**
   * The same weapon from another file (the right model, in after its stand-in: ModelLibrary.whenRight), in place of
   * `old` in whichever hand has it: put exactly where `old` is, shown or hidden as it is, the pose of the hands kept.
   * False, and nothing done, when neither hand nor the shield arm has `old`.
   */
  swapHeld(old: TransformNode, copy: TransformNode): boolean {
    const held = old === this.weapon, second = old === this.weapon2, worn = old === this.shield?.node;
    if (!held && !second && !worn) return false;
    copy.parent = old.parent;
    copy.position.copyFrom(old.position);
    copy.rotationQuaternion = (old.rotationQuaternion ?? Quaternion.Identity()).clone();
    if (!worn) growHeld(copy, this.grip);
    copy.setEnabled(old.isEnabled(false));
    if (held) this.weapon = copy;
    else if (second) this.weapon2 = copy;
    else this.shield = { node: copy, hold: this.shield!.hold };
    for (const g of [this.gunPose, this.gunPose2]) if (g.node === old) g.node = copy;
    old.dispose();
    return true;
  }

  /**
   * Dual wielding in third person (docs/GUNPLAY_SPEC.md, "Akimbo / Dual Wield", step 4): the second gun of a pair of
   * the weapon in hand (`hold`'s), in the left hand; null puts it away (both hands back on the one gun). Each gun is
   * then held in one hand, out in front at arm's length (pairView.ts pairHold3p); the animator owns the node.
   */
  holdPair(weapon: TransformNode | null): void {
    if (weapon === this.weapon2) return;
    this.weapon2?.dispose();
    this.weapon2 = weapon;
    this.inHands.r.valid = this.inHands.l.valid = false;
    this.inHand.valid = false;
    this.armPose = null;
    this.gunPose2.node = null;
    this.unplaced2 = false;
    if (!weapon) return;
    weapon.parent = this.ch.root;
    weapon.rotationQuaternion ??= Quaternion.Identity();
    growHeld(weapon, this.grip);
    this.unplaced2 = true;
    weapon.setEnabled(false);
  }

  /**
   * The shield arm in third person (docs/ARSENAL.md, "The shield arm"): a shield on the left forearm, out to the side
   * and a little forward, its face to the front (placeShield), whatever the right hand holds; null takes it off. The
   * animator owns the node.
   */
  holdShield(node: TransformNode | null, hold: WeaponHold | null): void {
    if (node === (this.shield?.node ?? null)) return;
    this.shield?.node.dispose();
    this.shield = node && hold ? { node, hold } : null;
    if (!node) return;
    node.parent = this.ch.root;
    node.rotationQuaternion ??= Quaternion.Identity();
    node.setEnabled(false);
  }

  /** How far the shield on the left arm is raised in front this frame (0..1: the snapshot's `sb`, eased by the view). */
  shieldPose(up: number): void {
    this.shieldUp = up;
  }

  /** The shield on the left arm as held now (tests). */
  get shieldNode(): TransformNode | null {
    return this.shield?.node ?? null;
  }

  /** The pair's second gun as held now (tests, the view's muzzle and flash). */
  get pairWeapon(): TransformNode | null {
    return this.weapon2;
  }

  /** A pair's pose this frame: the second gun's rise (0..1) and each gun's reload dip (0..1; pairView.ts reloadDipAmount). */
  pairPose(up: number, dipR: number, dipL: number): void {
    this.pair.up = up;
    this.pair.dipR = dipR;
    this.pair.dipL = dipL;
  }

  /**
   * Put the hands on a weapon that is positioned by someone else (the
   * first-person viewmodel): the weapon is not moved or owned, only gripped.
   */
  gripExternal(weapon: TransformNode | null, grip: WeaponHold | null, solo = false): void {
    this.weapon?.dispose();
    this.weapon = null;
    this.holdPair(null);
    if (weapon && grip && this.external?.node === weapon && this.external.from === grip && this.external.solo === solo) return;
    // `solo` (one gun of a pair, dual wielding): the shooting hand alone, as it holds the gun two-handed; the other
    // hand has its own gun.
    this.external = weapon && grip ? { node: weapon, grip: solo && grip.support ? { ...grip, support: undefined } : grip, from: grip, solo } : null;
    if (!this.external?.solo) this.stowFreeArm(false);
  }

  /**
   * Full body first person with one gun of a pair in the shooting hand: this body's own left arm is shrunk away at
   * the shoulder (as the head is), because the second gun's arm is drawn by the view (a mirrored arm, view.ts
   * `fpArms2`) and two left arms would show when you look down. Put back when the pair ends.
   */
  private stowFreeArm(on: boolean): void {
    if (!on && !this.freeArmStowed) return;
    this.freeArmStowed = on;
    this.arms?.l.upper.scaling.setAll(on ? 0.001 : 1);
  }

  private freeArmStowed = false;

  /**
   * The off hand away from its place on a gun placed elsewhere (a reload, reloadView.ts): `away` of the way to `hand`
   * (right, up, ahead of the gun's grip, model m). Null: on the gun.
   */
  offHand(to: { away: number; hand: readonly [number, number, number] } | null): void {
    this.offHandTo = to;
  }

  private offHandTo: { away: number; hand: readonly [number, number, number] } | null = null;

  private external: { node: TransformNode; grip: WeaponHold; from: WeaponHold; solo: boolean } | null = null;
  private fp: FirstPersonBody | null = null;
  /** Each hand's first-person scale (fpHandScale), measured the first time. */
  private readonly fpHands = new Map<Arm, number>();

  private fpHandScaleOf(arm: Arm): number {
    let s = this.fpHands.get(arm);
    if (s === undefined) {
      arm.hand.scaling.setAll(1);
      arm.hand.computeWorldMatrix(true);
      s = fpHandScale(handLength(arm));
      this.fpHands.set(arm, s);
    }
    return s;
  }

  /**
   * Show this body from its own eyes (full-body first person), or null to draw
   * it as everyone else is drawn (the head comes back). See FirstPersonBody.
   */
  setFirstPerson(fp: FirstPersonBody | null): void {
    if (fp === this.fp) return;
    this.fp = fp;
    if (!fp) {
      const neck = this.ch.joints.get('neck_01') ?? this.ch.joints.get('Head');
      neck?.scaling.setAll(1);
      for (const arm of this.arms ? [this.arms.r, this.arms.l] : []) {
        this.restoreShoulder(arm);
        arm.hand.scaling.setAll(1);
      }
      this.stowFreeArm(false);
    }
  }

  get firstPerson(): FirstPersonBody | null {
    return this.fp;
  }

  /** The shoulder joints' own places (gripPlaced moves them toward the gun), to put back when leaving first person. */
  private readonly shoulderHome = new Map<TransformNode, Vector3>();

  private restoreShoulder(arm: Arm): void {
    const home = this.shoulderHome.get(arm.upper);
    if (home) arm.upper.position.copyFrom(home);
  }

  /** Anything in the hands? Unarmed (hostages), the arms swing with the walk instead of holding the aim pose. */
  private get armed(): boolean {
    return !!this.weapon || !!this.external;
  }

  private legsOnly = true;

  private maskLegs(on: boolean): void {
    if (on === this.legsOnly) return;
    this.legsOnly = on;
    for (const c of ['walk', 'run', 'sprint', 'jump_air'] as const) {
      const g = this.ch.clips.get(c);
      if (g) g.mask = on ? this.legs : null;
    }
  }

  update(dt: number, s: MotionState): void {
    if (!s.alive) {
      if (!this.dead) this.die();
      if (this.rolls && (this.rollLean.fwd || this.rollLean.side)) {
        // Down: upright again for the death pose, measured afresh after.
        this.rollLean.fwd = this.rollLean.side = this.rollLean.hunch = 0;
        this.rollState.at = null;
        this.ch.root.rotation.z = 0;
        this.ch.root.rotation.x = this.prone;
      }
      return;
    }
    if (this.dead) this.revive();
    this.maskLegs(this.armed);
    // On a ladder: its clips and how far the hands are on the rungs; no aim while they are.
    const climbing = this.driveClimb(dt, s);
    const onRungs = this.climbHands();
    this.pitch = this.armed ? s.pitch * (1 - onRungs) : 0;
    // Quick (it follows the crosshair), but not a jump when the crosshair crosses from a near wall to the far distance.
    this.aimYaw += ((this.armed && !this.fp ? (s.aimYaw ?? 0) * (1 - onRungs) : 0) - this.aimYaw) * Math.min(1, dt * AIM_YAW_EASE);

    // Backpedal by playing the gait in reverse; strafe by turning the hips (and so the legs) toward
    // the motion while the spine turns back, so the shoulders and the gun stay on the aim. Moving
    // mostly backwards, the hips turn toward the opposite of the motion and the gait runs backwards.
    const moving = s.speed > 0.5;
    this.backing = moving && Math.abs(s.moveAngle) > Math.PI * (this.backing ? BACK_STAY : BACK_START);
    const back = this.backing;
    const legs = back ? s.moveAngle - Math.PI * Math.sign(s.moveAngle) : s.moveAngle;
    // Seated, the hips and legs stay toward the seat's facing as far as the waist turns; the shoulders follow the aim.
    const seatTurn = s.seated ? (s.seatFacing ?? 0) : null;
    // (On a ladder with the gun up they stay toward the rungs the same way.)
    const toward = seatTurn ?? (climbing ? this.climbAway : null);
    const side = toward !== null ? Math.max(-HIP_TURN_MAX, Math.min(HIP_TURN_MAX, toward)) : moving ? Math.max(-HIP_TURN_MAX, Math.min(HIP_TURN_MAX, legs)) : 0;
    // Eased: bots dodging left and right while they shoot would otherwise swing their hips back and forth.
    this.twist += (side - this.twist) * Math.min(1, dt * 6);

    let want: Clip;
    const low = (s.stance ?? 0) > 0;
    // Real prone clips when the rig has them; otherwise the body is tipped over (below).
    const proneClips = s.stance === 2 && !this.rolls && this.ch.clips.has('prone_idle');
    if (s.seated) want = this.armed || !this.ch.clips.has('idle') ? 'aim_idle' : 'idle';
    else if (s.celebrate) want = 'dance';
    else if (s.airborne && !s.swim) want = 'jump_air';
    else if (s.airborne) want = this.armed || !this.ch.clips.has('idle') ? 'aim_idle' : 'idle';
    else if (this.rolls) want = this.armed || !this.ch.clips.has('idle') ? 'aim_idle' : 'idle';
    else if (proneClips) want = s.speed < 0.3 ? 'prone_idle' : 'prone_crawl';
    else if (s.sliding || s.dodge === 2) want = 'crouch_idle';
    else if (low) want = s.speed < 0.4 ? 'crouch_idle' : 'crouch_walk';
    else if (s.speed < (this.current === 'run' ? MOVE_STOP : MOVE_START)) want = this.armed || !this.ch.clips.has('idle') ? 'aim_idle' : 'idle';
    else want = 'run';
    // Sprinting fades in over the run (both loops in step) rather than switching.
    const sprintTarget = s.sprinting || s.speed >= SPRINT_SPEED ? 1 : 0;
    this.sprintMix += Math.sign(sprintTarget - this.sprintMix) * Math.min(Math.abs(sprintTarget - this.sprintMix), dt * FADE_PER_SEC);
    // Prone: tip the whole body forward onto its front, pivoting at the hips over the feet.
    const tilt = s.stance === 2 && !s.celebrate && !proneClips && !s.seated && !this.rolls ? PRONE_TILT : 0;
    // Lying down, the standing aim pose would pull the arms upright: leave the arms to the clip and the grip.
    this.lying = proneClips;
    this.prone += (tilt - this.prone) * Math.min(1, dt * 8);
    if (Math.abs(this.prone - tilt) < 1e-3) this.prone = tilt;
    // Sliding: tipped back over the feet (quickly in, a little slower out); the spine brings the shoulders and the gun
    // back onto the aim (pose()). Leaning: the spine rolls, eased.
    const slideTarget = s.sliding && s.alive && !s.seated ? SLIDE_TIP : 0;
    this.slideTip += (slideTarget - this.slideTip) * Math.min(1, dt * (slideTarget ? 14 : 8));
    if (Math.abs(this.slideTip - slideTarget) < 1e-3) this.slideTip = slideTarget;
    const leanTarget = s.alive && !s.seated && !s.celebrate ? Math.max(-1, Math.min(1, (s.lean ?? 0) / LEAN_STEPS)) : 0;
    this.leanNow += (leanTarget - this.leanNow) * Math.min(1, dt * 16);
    if (Math.abs(this.leanNow - leanTarget) < 1e-3) this.leanNow = leanTarget;
    // A dodge-step or roll: which way (captured as it starts, the body's frame) and how far round the roll is.
    const dodging = s.dodge && !s.seated && !s.celebrate ? s.dodge : 0;
    if (dodging && dodging !== this.dodgeKind) this.dodgeDir = s.speed > 0.3 ? s.moveAngle : dodging === 2 ? 0 : Math.PI;
    this.dodgeKind = dodging;
    const phase = Math.max(0, Math.min(1, s.dodgePhase ?? 0));
    const smooth = (x: number) => x * x * (3 - 2 * x);
    this.tumble = dodging === 2 && !this.fp ? Math.PI * 2 * smooth(Math.min(1, phase / ROLL_DONE)) : 0;
    this.stepTip = dodging === 1 && !this.fp ? Math.sin(Math.PI * phase) : 0;
    // Into and out of a seat quickly (getting in is instant in the sim).
    const sitTarget = s.seated ? 1 : 0;
    if (s.seated && s.legDrop !== undefined) this.legDrop = s.legDrop;
    if (s.seated) this.straddle = s.straddle ?? 0;
    this.sit += Math.sign(sitTarget - this.sit) * Math.min(Math.abs(sitTarget - this.sit), dt * 6);
    if (this.hoverScale) this.hover(dt, s);
    this.stroke(dt, s);
    this.applyProne();
    if (this.rolls) this.roll(dt, s);
    if (want !== this.current) {
      this.current = want;
      if (want !== 'run') this.play(want, this.weights.get(want) ?? 0);
    }
    for (const c of LOOPS) {
      const target = c === this.current && !climbing ? 1 : 0;
      let w = this.weights.get(c)!;
      w += Math.sign(target - w) * Math.min(Math.abs(target - w), dt * FADE_PER_SEC);
      this.weights.set(c, w);
      if (c === 'run') {
        // A look with an authored clip set walks and runs with it while it holds a gun (the rig's gait otherwise).
        const clips = !!this.clipGait && this.armed;
        this.driveClipGait(clips ? w : 0, s.speed, back, dt);
        this.driveGait(clips ? 0 : w, s.speed, back, clips);
        continue;
      }
      const g = this.ch.clips.get(c);
      if (!g) continue;
      if (w <= 0.001 && c !== this.current) {
        if (g.isPlaying) this.fadeOut(g);
        else if (this.slept.delete(g)) {
          // Faded out while asleep (paused, so fadeOut, which takes playing loops, passed it by): out of the blend
          // now, not played again on waking at the weight it was last given. A long step (an out-of-view avatar is
          // evaluated every 8th frame) takes a loop from 1 to 0 at once, so that was its full weight: a character that
          // stood up out of view woke crouched (Hyena Warrior, characters3).
          this.putAway(g);
        }
        continue;
      }
      g.weight = w;
      const natural = CLIP_SPEED[c];
      if (natural) g.speedRatio = Math.max(0.5, Math.min(2, s.speed / natural)) * (back ? -1 : 1);
    }

    // Walking with an authored clip set, its shooting clips hold the upper body instead.
    if (this.aimUpper) this.aimUpper.weight = this.lying || !this.armed ? 0 : Math.max(0, 1 - (this.weights.get('dance') ?? 0) - this.clipUpper - (climbing && !this.climbUp ? this.climbHold : 0));

    if (this.overlay && performance.now() > this.overlay.until) {
      this.endOverlay();
      this.handsOff = false;
    }
    // Hands on the weapon unless an action needs them; long guns turn the shoulders into the stock.
    // (A melee weapon is held in its guard by the hand once the melee holds are loaded (shieldArm3p: a match, and
    // Character Select with a melee hero). A swing lets it go.)
    const ikTarget = this.handsOff || (climbing && this.climbGun < 1) || (this.grip?.style === 'melee' && !this.external && !shieldArm3p) ? 0 : 1;
    this.ik += Math.sign(ikTarget - this.ik) * Math.min(Math.abs(ikTarget - this.ik), dt * 6);
    // (A pair, a gun in each hand, is held square to the aim: no stock to turn into.)
    const bladeTarget = this.grip?.style === 'long' && !this.weapon2 && !s.celebrate ? longGunBlade(this.grip) * this.ik : 0;
    this.blade += (bladeTarget - this.blade) * Math.min(1, dt * 8);
    // Clips the state machine started while asleep wait too.
    if (this.dormant) {
      for (const g of this.groups()) this.sleep(g);
      this.park();
    }
  }

  /** The climb this body is in (ladderClips.ts), and the ladder it is on (the last one it was, stepping off). */
  private climbState: ClimbState = { ...CLIMB_IDLE };
  private climbPlace: ClimbPlace | null = null;
  /** The ladder clips' share of the body, each one's share of that, and how far the hands and feet hold the rungs (all eased). */
  private climbW = 0;
  private readonly climbMix = new Map<ClimbClip, number>();
  private climbHold = 0;
  /** How far the gun is up in the hands on a ladder (0: on the back, both hands on the rungs), and when it was last used (ms). */
  private climbGun = 0;
  private gunAt = -1e9;
  private fired = false;
  /**
   * Whether the gun is on its way up (the arms are the aim's then, the ladder clip has the rest), and the arms as they were drawn when that
   * changed: they go over from there (climbUpright). Both clips on the arms at once, half and half, threw a hand behind the back.
   */
  private climbUp = false;
  private climbArmsWere: (readonly [TransformNode, Quaternion])[] = [];
  /** The body's turn from its aim to the ladder now (rad), and what is left of it for the hips. */
  private climbTurn = 0;
  private climbAway = 0;
  /** The hips' own place in the skeleton (the bind pose). */
  private readonly hipsHome = new Vector3();

  /** The shoulders', hips' and ankles' heights over the feet in the bind pose (of the root's own size), and what the body reaches from them. */
  private readonly standAt: { shoulder: number; hip: number; ankle: number } | null;
  private reach: { scale: number; out: number; of: ClimbReach } | null = null;

  private overFeet(n: TransformNode): number {
    freshWorld(this.ch.root);
    freshWorld(n);
    return Vector3.TransformCoordinates(n.getAbsolutePosition(), Matrix.Invert(this.ch.root.getWorldMatrix())).y;
  }

  /** What this body reaches on the ladder it is on, from where it hangs there (kept while it stays as far out: a new reach is other rungs). */
  get climbReach(): ClimbReach {
    const k = this.ch.root.absoluteScaling.y || 1;
    const l = this.climbPlace;
    const out = l ? (l.feet.x - l.pos.x) * Math.sin(l.yaw) + (l.feet.z - l.pos.z) * Math.cos(l.yaw) - RUNG_OUT : 0.3;
    if (this.reach?.scale !== k || Math.abs(this.reach.out - out) > 0.08) {
      const [a, l, at] = [this.arms?.r, this.standing?.r, this.standAt];
      // (The bones' lengths in the root's size: joints may sit under a scaled holder.)
      const long = (...chain: TransformNode[]) => {
        let sum = 0;
        for (let i = 1; i < chain.length; i++) {
          freshWorld(chain[i - 1]!);
          freshWorld(chain[i]!);
          sum += Vector3.Distance(chain[i - 1]!.getAbsolutePosition(), chain[i]!.getAbsolutePosition());
        }
        return sum;
      };
      const of = a && l && at ? climbReach({ shoulder: at.shoulder * k, hip: at.hip * k, ankle: at.ankle * k, arm: long(a.upper, a.lower, a.hand) + Vector3.Distance(palmWorld(a), a.hand.getAbsolutePosition()), leg: long(l.thigh, l.calf, l.foot) }, out, k) : climbReach({ shoulder: 1.42 * k, arm: 0.58 * k, hip: 0.93 * k, leg: 0.82 * k, ankle: 0.09 * k }, out, k);
      this.reach = { scale: k, out, of };
    }
    return this.reach!.of;
  }

  /** How far the hands are on a ladder's rungs (0..1). */
  private climbHands(): number {
    return this.climbHold * (1 - this.climbGun);
  }

  /** The climb this body is in (tests, the pictures). */
  get climb(): Readonly<ClimbState> & { hands: number; gun: number } {
    return { ...this.climbState, hands: this.climbHands(), gun: this.climbGun };
  }

  /**
   * On a ladder (or stepping off one at its top): the ladder clip where the height climbed has it, crossfaded into the next; true while
   * it holds the body. Everything else a body does goes before it, and one that floats or rolls has none.
   */
  private driveClimb(dt: number, s: MotionState): boolean {
    const l = s.climb && !this.ch.locomotion && !this.fp && !this.external && !s.seated && !s.celebrate && !s.sliding && !s.dodge && !s.stance ? s.climb : null;
    const fired = this.fired;
    this.fired = false;
    if (!l && !this.climbState.clip && this.climbW <= 0) return false;
    if (l) {
      if (this.ch.climbClips && !this.ch.clips.has('clip_climb_loop')) this.ch.climbClips();
      this.climbPlace = l;
    }
    const at = this.climbPlace!;
    const scale = this.ch.root.absoluteScaling.y || 1;
    const next = stepClimb(this.climbState, l ? { height: l.feet.y - l.pos.y, tall: l.height, vy: l.vy, sprinting: !!s.sprinting } : null, dt, (c) => this.ch.clips.has(c), this.climbReach, scale);
    this.climbState = next;
    const toward = (v: number, to: number, rate = CLIMB_FADE_PER_SEC) => v + Math.sign(to - v) * Math.min(Math.abs(to - v), dt * rate);
    // (Off the ladder it comes up as well, while the legs step onto the floor.)
    const gun = this.armed && (!l || !!l.aiming || performance.now() - this.gunAt < CLIMB_GUN_MS || this.handsOff);
    if (gun !== this.climbUp) {
      this.climbUp = gun;
      this.climbArmsWere = CLIMB_ARMS.flatMap((n) => {
        const joint = this.ch.joints.get(n);
        return joint?.rotationQuaternion ? [[joint, joint.rotationQuaternion.clone()] as const] : [];
      });
    }
    // (Come onto the ladder with it in use, or fired on it, the gun is up at once: the flash and the round leave it where it is drawn.)
    this.climbGun = gun && (this.climbW <= 0 || fired) ? 1 : toward(this.climbGun, gun ? 1 : 0);
    this.climbHold = toward(this.climbHold, l ? 1 : 0);
    this.climbW = toward(this.climbW, next.clip ? 1 : 0);
    // The body to the ladder while the hands are on it; to its aim with the gun up, the hips to the ladder as far as they turn.
    const facing = s.yaw ?? at.yaw + Math.PI;
    const away = Math.atan2(Math.sin(at.yaw + Math.PI - facing), Math.cos(at.yaw + Math.PI - facing));
    this.climbTurn = away * this.climbHands();
    this.climbAway = (away - this.climbTurn) * this.climbHold;
    this.ch.root.rotation.y = this.climbTurn;
    this.climbDraw(at, facing, this.climbReach.nearer * this.climbHold);
    const mask = this.climbUp ? this.legs : null;
    for (const c of CLIMB_CLIPS) {
      const g = this.ch.clips.get(c);
      if (!g) continue;
      const mix = toward(this.climbMix.get(c) ?? 0, c === next.clip ? 1 : 0);
      this.climbMix.set(c, mix);
      const w = this.climbW * mix;
      if (w <= 0.001 && c !== next.clip) {
        this.fadeOut(g);
        continue;
      }
      if (!this.live(g) && !this.unfade(g)) this.begin(g, CLIMB_STILL);
      if (g.mask !== mask) g.mask = mask;
      g.weight = w;
      // (Where the height has it, not where time would: held still between.)
      if (c === next.clip) jumpTo(g, g.from + next.at * (g.to - g.from));
    }
    if (!next.clip && this.climbW <= 0) this.endClimb();
    return !!next.clip;
  }

  /** The body drawn `by` metres nearer to the ladder than it is (climbReach), in the frame of what holds it, which faces `facing`. */
  private climbDraw(l: ClimbPlace, facing: number, by: number): void {
    const k = (this.ch.root.parent as TransformNode | null)?.absoluteScaling.x || 1;
    const turn = l.yaw + Math.PI - facing;
    this.climbX = (Math.sin(turn) * by) / k;
    this.climbZ = (Math.cos(turn) * by) / k;
  }
  /** That way, which applyProne puts on the root with everything else that moves it. */
  private climbX = 0;
  private climbZ = 0;

  /** Off the ladder for good, or down: nothing of the climb left. */
  private endClimb(): void {
    if (!this.climbPlace) return;
    this.climbPlace = null;
    this.climbState = { ...CLIMB_IDLE };
    this.climbMix.clear();
    this.climbW = this.climbHold = this.climbGun = 0;
    this.climbUp = false;
    this.ch.root.rotation.y = this.climbTurn = this.climbAway = 0;
    this.climbX = this.climbZ = 0;
  }

  /**
   * The hips at the height they stand at and the back all but upright: the ladder clips crouch, bob by up to 40 cm and put the head a hand
   * and a half ahead, and a shot is tested where the host has a body standing.
   */
  private climbUpright(): void {
    if (this.climbW <= 0) return;
    const [pelvis, l] = [this.pelvis, this.climbPlace];
    if (pelvis) {
      Vector3.LerpToRef(pelvis.position, this.hipsHome, this.climbW * 0.9, pelvis.position);
      const by = this.climbReach.hips * this.climbHold * this.climbW;
      const parent = pelvis.parent as TransformNode | null;
      if (l && parent && by > 0) {
        freshWorld(parent);
        pelvis.position.addInPlace(Vector3.TransformNormal(new Vector3(-Math.sin(l.yaw) * by, 0, -Math.cos(l.yaw) * by), Matrix.Invert(parent.getWorldMatrix())));
      }
    }
    const hands = this.climbHands();
    const over = this.climbUp ? this.climbGun : 1 - this.climbGun;
    if (over < 1) for (const [joint, was] of this.climbArmsWere) if (joint.rotationQuaternion) Quaternion.SlerpToRef(was, joint.rotationQuaternion, over, joint.rotationQuaternion);
    for (const [joint, rest] of this.backHome) if (joint.rotationQuaternion) Quaternion.SlerpToRef(joint.rotationQuaternion, rest, this.climbW * CLIMB_UPRIGHT * hands, joint.rotationQuaternion);
    // With the gun up the back is the aim's, and so is what is under it, which the clip has: on the clip's the aim bowed to the floor.
    if (hands < 1) for (const [joint, turn] of this.aimHips) if (joint.rotationQuaternion) Quaternion.SlerpToRef(joint.rotationQuaternion, turn, this.climbW * (1 - hands), joint.rotationQuaternion);
  }
  /** How far the back tips to the rungs now (rad): back over the hips as long as they are in, forward only while the hands reach. */
  private climbTip(): number {
    const { tip } = this.climbReach;
    return tip < 0 ? tip * this.climbHold * this.climbW : tip * this.climbHands();
  }

  /** The neck back by what the spine tips forward and by CLIMB_NECK of how much nearer the body is drawn, the head level again but for a look up. */
  private climbNeck(right: Vector3, tip: number): void {
    const by = Math.min(CLIMB_NECK, (this.climbReach.nearer + Math.max(0, tip) * 0.3) * 4) * this.climbW * this.climbHands();
    for (const [name, turn] of [['neck_01', -(tip + by)], ['Head', by * 0.6]] as const) {
      const joint = this.ch.joints.get(name);
      const parent = joint?.parent as TransformNode | null | undefined;
      if (!joint?.rotationQuaternion || !parent) continue;
      freshWorld(parent);
      worldTurn(parent, right, turn).multiplyToRef(joint.rotationQuaternion, joint.rotationQuaternion);
    }
  }
  /**
   * Hits come before hands: however short the arms, the drawn head stays within CLIMB_HEAD of where the host tests a shot at it (its hit
   * sphere, which stands with the body and turns with the aim). What is over that the back takes, tipping away, and the body
   * going back; the hands fall short then.
   */
  private climbHeadIn(up: Vector3): void {
    const head = this.ch.joints.get('Head');
    const neck = this.ch.joints.get('neck_01');
    const low = this.spine[0];
    const holder = this.ch.root.parent as TransformNode | null;
    const shape = climbParts?.head(this.ch, this.ch.clips.get('aim_idle'), this.rootBase ?? this.ch.root.position);
    if (!shape || !head || !neck?.rotationQuaternion || !low?.rotationQuaternion || !holder) return;
    freshWorld(holder);
    const place = Vector3.TransformCoordinates(shape.place, holder.getWorldMatrix());
    const off = () => {
      freshWorld(head);
      return Vector3.TransformCoordinates(shape.inJoint, head.getWorldMatrix()).subtractInPlace(place);
    };
    const first = off();
    const far = Math.hypot(first.x, first.z);
    if (first.length() <= CLIMB_HEAD || far < 1e-3) return;
    const level = Math.sqrt(Math.max(0, CLIMB_HEAD * CLIMB_HEAD - first.y * first.y));
    const tall = neck.getAbsolutePosition().y - low.getAbsolutePosition().y;
    const by = Math.asin(Math.min(CLIMB_HEAD_TIP, Math.max(0, far - level) / Math.max(0.1, tall)));
    const axis = Vector3.Cross(up, new Vector3(-first.x / far, 0, -first.z / far));
    // The face stays as it was.
    for (const [joint, turn] of [[low, by], [neck, -by]] as const) worldTurn(joint.parent as TransformNode, axis, turn).multiplyToRef(joint.rotationQuaternion!, joint.rotationQuaternion!);
    // What is left (a hunched body's head goes down as its back tips) the whole body goes.
    const left = off();
    const over = 1 - CLIMB_HEAD / Math.max(1e-6, left.length());
    const parent = this.pelvis?.parent as TransformNode | null | undefined;
    if (over <= 0 || !this.pelvis || !parent) return;
    freshWorld(parent);
    this.pelvis.position.subtractInPlace(Vector3.TransformNormal(left.scaleInPlace(over), Matrix.Invert(parent.getWorldMatrix())));
  }

  /** The turns of the hips and of what of the back goes with the legs (the legs' mask), standing with a gun up (the aim clip's). */
  private readonly aimHips: (readonly [TransformNode, Quaternion])[];
  /** The back's joints as they are in the bind pose, from the hips to the head. */
  private readonly backHome: (readonly [TransformNode, Quaternion])[];

  /** The hands and feet on the rungs, the gun on the back (after the clips and the aim). */
  private climbLimbs(root: TransformNode): void {
    const l = this.climbPlace;
    if (!l || !climbParts || this.climbHold <= 0.001 || !this.skelRoot || this.detail === 'coarse') return;
    const space = new SkeletonSpace(this.skelRoot);
    const hands = this.climbHands() * this.climbW;
    climbParts.pose({ space, ladder: l, arms: this.arms, legs: this.standing, scale: root.absoluteScaling.y, reach: this.climbReach, hands, steps: this.climbHold * this.climbW, ankle: this.standAt?.ankle ?? 0.09 });
    if (this.arms && hands > 0.5) for (const arm of [this.arms.r, this.arms.l]) this.curl(space, arm, 1);
  }

  /** The gun on the back, `share` of the way there from where the hands have it. */
  private climbSling(root: TransformNode, rootRot: Quaternion, weapon: TransformNode | null, share: number, side: 1 | -1): void {
    if (!weapon || !climbParts || share <= 0 || !this.ch.joints.has('spine_03')) return;
    const k = root.absoluteScaling.x;
    const to = climbParts.sling(this.ch, this.grip?.grip ?? [0, 0, 0], k * heldScaleOf(weapon), k, side);
    const t = share * share * (3 - 2 * share);
    Vector3.LerpToRef(weapon.position, Vector3.TransformCoordinates(to.pos, Matrix.Invert(root.getWorldMatrix())), t, weapon.position);
    putRot(weapon, Quaternion.Slerp(weapon.rotationQuaternion ?? Quaternion.Identity(), Quaternion.Inverse(rootRot).multiply(to.rot), t));
  }

  /** 0..1: how far the gait has faded from the run into the sprint. */
  private sprintMix = 0;
  /** Gait cycles per second last applied to the loops (negative backwards). */
  private gaitRate = 0;

  /**
   * The upright gait: walk, run and sprint weighted by speed (gaitWeights),
   * all at the one cycle rate that keeps the planted foot still for this
   * speed and body size, and phase-locked: a loop joining the blend starts
   * where the one already playing is in its stride, so feet never swap or
   * skip as the speed crosses from walk to run or into a sprint.
   */
  private driveGait(weight: number, speed: number, back: boolean, off = false): void {
    const loops: [GaitClip, AnimationGroup][] = [];
    for (const c of GAIT_CLIPS) {
      const g = this.ch.clips.get(c);
      if (g) loops.push([c, g]);
    }
    if (!loops.length) return;
    // isStarted, not isPlaying: a sleeping crowd member's loops are paused, not stopped.
    if (weight <= 0.001 && (this.current !== 'run' || off)) {
      for (const [, g] of loops) this.fadeOut(g);
      this.gaitRate = 0;
      return;
    }
    const mix = gaitWeights(speed, this.sprintMix);
    // A rig without one of the loops: the run (or whatever there is) takes its share.
    for (const c of GAIT_CLIPS) {
      if (this.ch.clips.has(c) || !mix[c]) continue;
      const to = this.ch.clips.has('run') ? 'run' : loops[0]![0];
      mix[to] += mix[c];
      mix[c] = 0;
    }
    const seconds: Record<GaitClip, number> = { walk: 0, run: 0, sprint: 0 };
    for (const [c, g] of loops) seconds[c] = (g.to - g.from) / (g.targetedAnimations[0]?.animation.framePerSecond || 60);
    const scale = Math.abs(this.ch.root.scaling.y) || 1;
    const rate = gaitCycleRate(speed, mix, seconds, scale) * (back ? -1 : 1);
    // The heaviest loop already playing sets the stride the others join at.
    let lead: { clip: GaitClip; phase: number } | null = null;
    for (const [c, g] of loops) {
      const frame = g.animatables[0]?.masterFrame;
      if (!this.live(g) || frame === undefined || (lead && mix[c] <= mix[lead.clip])) continue;
      const p = (frame - g.from) / (g.to - g.from || 1);
      lead = { clip: c, phase: p - Math.floor(p) };
    }
    let joined = false;
    for (const [c, g] of loops) {
      const w = weight * mix[c];
      if (w <= 0.001) {
        this.fadeOut(g);
        continue;
      }
      if (!this.live(g)) {
        joined = true;
        if (!this.unfade(g)) this.begin(g);
        // In step with the loop already playing, or from a left footfall.
        const phase = lead ? matchPhase(lead.clip, lead.phase, c) : GAIT[c].footDown;
        jumpTo(g, g.from + phase * (g.to - g.from));
      }
      g.weight = w;
    }
    // One cycle rate for every loop, changed on all of them together so they stay in step.
    if (joined || Math.abs(rate - this.gaitRate) > RATIO_EPSILON * Math.max(1, Math.abs(rate))) {
      this.gaitRate = rate;
      for (const [c, g] of loops) if (g.isStarted) g.speedRatio = rate * seconds[c];
    }
  }

  /**
   * A look's authored clip set (CharacterInstance.clipLoops: walk and run legs, walking forward and back while
   * shooting), set up when the body has one: the walk and run play on the legs, the forward shooting walk on the
   * upper body (a copy masked to it), the backward one on the whole body. Null: the rig's gait.
   */
  private readonly clipGait: ClipGait | null;
  /** Share of the upper body the clip set's shooting clips hold now (the aim pose takes the rest). */
  private clipUpper = 0;
  /** The clip set's blend now: each loop's share, eased (a turn from forward to backward crossfades). */
  private readonly clipMix = { walk: 0, run: 0, fwd: 0, shootRun: 0, back: 0 };
  /** Stride warping on the backward clip now (gait.ts strideWarp; 1: none). */
  private strideGain = 1;

  private setUpClipGait(): ClipGait | null {
    const loops = this.ch.clipLoops;
    const walk = this.ch.clips.get('clip_walk');
    const run = this.ch.clips.get('clip_run');
    if (!loops?.clip_walk || !loops.clip_run || !walk || !run) return null;
    walk.mask = this.legs;
    run.mask = this.legs;
    const fwd = this.ch.clips.get('clip_shoot_fwd');
    const fwdUpper = fwd && loops.clip_shoot_fwd ? fwd.clone(`${fwd.name}_upper`) : null;
    if (fwdUpper) fwdUpper.mask = this.mask;
    const shootRun = this.ch.clips.get('clip_shoot_run');
    const runUpper = shootRun && loops.clip_shoot_run ? shootRun.clone(`${shootRun.name}_upper`) : null;
    if (runUpper) runUpper.mask = this.mask;
    const back = this.ch.clips.get('clip_shoot_back');
    // The backward clip's middle leg pose (its keys averaged), which stride warping swings the legs further about.
    const neutral = new Map<TransformNode, Quaternion>();
    for (const ta of back?.targetedAnimations ?? []) {
      const t = ta.target as TransformNode;
      if (ta.animation.targetProperty !== 'rotationQuaternion' || !/^(thigh|calf)_[lr]$/.test(t.name)) continue;
      const keys = ta.animation.getKeys();
      const sum = new Quaternion(0, 0, 0, 0);
      const first = keys[0]?.value as Quaternion | undefined;
      for (const k of keys) {
        const q = k.value as Quaternion;
        // Every key on the first one's side, so the average is a pose and not a cancellation.
        const sign = first && Quaternion.Dot(q, first) < 0 ? -1 : 1;
        sum.addInPlace(q.scale(sign));
      }
      if (keys.length) neutral.set(t, sum.normalize());
    }
    return {
      walk: { g: walk, loop: loops.clip_walk },
      run: { g: run, loop: loops.clip_run },
      fwd: fwdUpper && loops.clip_shoot_fwd ? { g: fwdUpper, loop: loops.clip_shoot_fwd } : null,
      fwdUpper,
      runShoot: runUpper && loops.clip_shoot_run ? { g: runUpper, loop: loops.clip_shoot_run } : null,
      runUpper,
      back: back && loops.clip_shoot_back ? { g: back, loop: loops.clip_shoot_back } : null,
      neutral,
    };
  }

  /**
   * The clip set's gait (weight 0: fade it out). Forward and strafing (the hips turned toward the motion as with the
   * rig's gait), the walk and run legs blend by speed at the one cycle rate that keeps the planted foot still, with the
   * shooting walk and the running shot on the upper body in step (each with its legs' share, clipUpperWeights); backing up, the backward shooting walk plays on the whole body,
   * its stride warped once it would have to step faster than STRIDE_MAX_RATE times its own pace.
   */
  private driveClipGait(weight: number, speed: number, back: boolean, dt: number): void {
    const cs = this.clipGait;
    if (!cs) return;
    const scale = Math.abs(this.ch.root.scaling.y) || 1;
    const want = { walk: 0, run: 0, fwd: 0, shootRun: 0, back: 0 };
    if (weight > 0.001) {
      if (back && cs.back) want.back = 1;
      else {
        const m = clipGaitWeights(speed, cs.walk.loop.speed * scale, cs.run.loop.speed * scale);
        want.walk = m.walk;
        want.run = m.run;
        const up = clipUpperWeights(m, { fwd: !!cs.fwd, run: !!cs.runShoot });
        want.fwd = up.fwd;
        want.shootRun = up.run;
      }
    }
    const mix = this.clipMix;
    // The walk/run split follows the speed at once (the two are in step); a change of direction crossfades.
    const step = dt * FADE_PER_SEC;
    const toward = (v: number, to: number) => v + Math.sign(to - v) * Math.min(Math.abs(to - v), step);
    const total = toward(mix.walk + mix.run, want.walk + want.run);
    const split = want.walk + want.run > 0 ? want.run : mix.walk + mix.run > 0 ? mix.run / (mix.walk + mix.run) : 0;
    mix.walk = total * (1 - split);
    mix.run = total * split;
    // The upper body likewise: its walk/run split with the legs', a change of direction crossfading.
    const upper = toward(mix.fwd + mix.shootRun, want.fwd + want.shootRun);
    const upSplit = want.fwd + want.shootRun > 0 ? want.shootRun / (want.fwd + want.shootRun) : mix.fwd + mix.shootRun > 0 ? mix.shootRun / (mix.fwd + mix.shootRun) : 0;
    mix.fwd = upper * (1 - upSplit);
    mix.shootRun = upper * upSplit;
    mix.back = toward(mix.back, want.back);
    // Forward: one cycle rate for the walk, the run and the shooting upper bodies, phase-locked on the left foot.
    const rate = clipCycleRate(speed, [{ loop: cs.walk.loop, weight: mix.walk }, { loop: cs.run.loop, weight: mix.run }], scale);
    const fwdLoops: { g: AnimationGroup; loop: ClipLoop; w: number }[] = [
      { ...cs.walk, w: weight * mix.walk },
      { ...cs.run, w: weight * mix.run },
      ...(cs.fwd ? [{ ...cs.fwd, w: weight * mix.fwd }] : []),
      ...(cs.runShoot ? [{ ...cs.runShoot, w: weight * mix.shootRun }] : []),
    ];
    let lead: { loop: ClipLoop; phase: number; w: number } | null = null;
    for (const l of fwdLoops) {
      const frame = l.g.animatables[0]?.masterFrame;
      if (!this.live(l.g) || frame === undefined || (lead && l.w <= lead.w)) continue;
      const p = (frame - l.g.from) / (l.g.to - l.g.from || 1);
      lead = { loop: l.loop, phase: p - Math.floor(p), w: l.w };
    }
    for (const l of fwdLoops) {
      if (l.w <= 0.001) {
        this.fadeOut(l.g);
        continue;
      }
      if (!this.live(l.g)) {
        if (!this.unfade(l.g)) this.begin(l.g);
        const phase = lead ? matchClipPhase(lead.loop, lead.phase, l.loop) : l.loop.footDown;
        jumpTo(l.g, l.g.from + phase * (l.g.to - l.g.from));
      }
      l.g.weight = l.w;
      const ratio = Math.max(0.05, rate * l.loop.seconds);
      if (Math.abs(l.g.speedRatio - ratio) > RATIO_EPSILON * ratio) l.g.speedRatio = ratio;
    }
    // Backward: the whole body, stride warped past its own pace.
    if (cs.back) {
      const w = weight * mix.back;
      const g = cs.back.g;
      if (w <= 0.001) {
        this.fadeOut(g);
        this.strideGain = 1;
      } else {
        if (!this.live(g)) {
          g.mask = null;
          if (!this.unfade(g)) this.begin(g);
          jumpTo(g, g.from + cs.back.loop.footDown * (g.to - g.from));
        }
        g.weight = w;
        const warp = strideWarp(speed, cs.back.loop.speed, scale);
        const ratio = Math.max(0.05, warp.rate);
        if (Math.abs(g.speedRatio - ratio) > RATIO_EPSILON * ratio) g.speedRatio = ratio;
        this.strideGain = 1 + (warp.gain - 1) * Math.min(1, w);
      }
    }
    this.clipUpper = weight * Math.min(1, (cs.fwd ? mix.fwd : 0) + (cs.runShoot ? mix.shootRun : 0) + (cs.back ? mix.back : 0));
  }

  /** Down (death, ragdoll): what plays is over. */
  private stopLoops(): void {
    for (const g of this.ch.clips.values()) if (g.isPlaying) this.putAway(g);
    if (this.aimUpper) this.putAway(this.aimUpper);
  }

  /** Down (death, ragdoll): the clip set's loops stop and its blend starts afresh. */
  private stopClipGait(): void {
    if (this.clipGait?.fwdUpper) this.putAway(this.clipGait.fwdUpper);
    if (this.clipGait?.runUpper) this.putAway(this.clipGait.runUpper);
    Object.assign(this.clipMix, { walk: 0, run: 0, fwd: 0, shootRun: 0, back: 0 });
    this.clipUpper = 0;
    this.strideGain = 1;
  }

  /** The aim pose's shoulder line (radians from the body's facing), measured standing in it; null until then. */
  private aimShoulders: number | null = null;

  /** The shoulder line's yaw relative to the body's facing (radians; 0 square to it), as the bones are now. */
  private shoulderYaw(rootRot: Quaternion): number | null {
    const [l, r] = [this.arms?.l.upper, this.arms?.r.upper];
    if (!l || !r) return null;
    freshWorld(l);
    freshWorld(r);
    const d = r.getAbsolutePosition().subtract(l.getAbsolutePosition());
    const local = d.applyRotationQuaternion(Quaternion.Inverse(rootRot));
    return Math.atan2(local.x, local.z) - Math.PI / 2;
  }

  /**
   * How far (radians, + right) the spine turns to bring a clip-held upper body's shoulders onto the aim pose's line,
   * after the hips' turn: the clip's own torso turn taken out by as much as the clip holds the upper body. The aim
   * pose's line is measured whenever the body stands in it.
   */
  private chestFix(rootRot: Quaternion, hipTurn: number): number {
    if (!this.clipGait) return 0;
    if (this.clipUpper <= 0.001) {
      if (this.current === 'aim_idle' && (this.weights.get('aim_idle') ?? 0) > 0.99 && Math.abs(hipTurn) < 1e-3 && !this.overlay) {
        const y = this.shoulderYaw(rootRot);
        // Kept for the clip-held upper body from now on: only a measurement that is a number.
        if (y !== null && Number.isFinite(y)) this.aimShoulders = y;
      }
      return 0;
    }
    if (this.aimShoulders === null) return 0;
    const now = this.shoulderYaw(rootRot);
    if (now === null) return 0;
    const off = now - hipTurn - this.aimShoulders;
    return -Math.atan2(Math.sin(off), Math.cos(off)) * Math.min(1, this.clipUpper);
  }

  /** Stride warping (after the clips): the thighs and knees swing `strideGain` times as far about the backward clip's middle pose. */
  private warpStride(): void {
    const cs = this.clipGait;
    if (!cs || this.strideGain <= 1.001) return;
    for (const [joint, mid] of cs.neutral) {
      if (joint.rotationQuaternion) giveTurn(joint, scaleTurn(mid, joint.rotationQuaternion, this.strideGain));
    }
  }

  /** Out of view in a crowd: clips paused where they are and no aiming or gripping until it is seen again. */
  private dormant = false;

  private disposed = false;
  /** One callback for every add (a body at the edge of the cull can sleep and wake often). */
  private readonly onAfter = (): void => this.afterAnimations();

  /**
   * The after-animation callback (aim, grip, smoothing) only on the scene while the body is alive and awake: a corpse or
   * a sleeping body (out of view, pooled) returned from it at once, every frame (+68 calls a frame at St. Jasper's 63,
   * ~0.4 ms; R03 item 1, docs/perf/2026-12-21-r03-sustain.md).
   */
  private syncListen(): void {
    const want = !this.dead && !this.dormant && !this.disposed;
    if (want && !this.observer) this.observer = this.scene.onAfterAnimationsObservable.add(this.onAfter);
    else if (!want && this.observer) {
      this.scene.onAfterAnimationsObservable.remove(this.observer);
      this.observer = null;
    }
  }

  /**
   * Put the character to sleep while nobody can see it (a crowd's characters
   * behind the camera): its clips pause, so the bones cost nothing, and the
   * after-animation aim and grip are skipped. Waking resumes the clips where
   * they were; the state machine (update) keeps running all along.
   */
  setDormant(on: boolean): void {
    if (on === this.dormant) return;
    this.dormant = on;
    // Waking counts as an evaluation (the skin smoothing reads the bones again on the next draw), as the callback's own
    // count did on every frame it ran asleep.
    if (!on) this.blend.evals++;
    this.syncListen();
    if (on) {
      for (const g of this.groups()) this.sleep(g);
      this.park();
      return;
    }
    this.unpark();
    // Only what sleep paused plays on: the shot and hit clips a fight keeps paused at weight 0 (trigger) stay paused
    // until their next play (restarted at weight 0 they joined the blend and broke it: see patchAnimatables).
    for (const g of this.slept) if (g.isStarted && !g.isPlaying) g.restart();
    this.slept.clear();
  }

  /**
   * The sleeping clips' animations, taken off the scene's list of running ones until it wakes. Paused, they do
   * nothing there, but the list is walked by every clip that starts or stops and for every animated node disposed:
   * a 100-player match's hidden characters (out of view, spare bodies) kept some 30,000 on it (St. Jasper's, 2026-11-10).
   */
  private readonly parked = new Set<Animatable>();

  private park(): void {
    let fresh: Set<Animatable> | null = null;
    for (const g of this.slept) for (const a of g.animatables) if (!this.parked.has(a)) (fresh ??= new Set()).add(a);
    if (!fresh) return;
    // One sweep of the list for all of them.
    const running = (this.scene as unknown as { _activeAnimatables: Animatable[] })._activeAnimatables;
    let kept = 0;
    for (let i = 0; i < running.length; i++) {
      const a = running[i]!;
      if (fresh.has(a)) this.parked.add(a);
      else running[kept++] = a;
    }
    running.length = kept;
    // (One not on the list: ended or stopped. Nothing to bring back.)
  }

  /** Waking: the parked animations of clips still started go back on the list (a clip stopped meanwhile dropped its own). */
  private unpark(): void {
    if (!this.parked.size) return;
    const running = (this.scene as unknown as { _activeAnimatables: Animatable[] })._activeAnimatables;
    for (const g of this.slept) for (const a of g.animatables) if (this.parked.delete(a)) running.push(a);
    this.parked.clear();
  }

  /** The clips asleep (setDormant) paused, to play on when it wakes. */
  private readonly slept = new Set<AnimationGroup>();

  private sleep(g: AnimationGroup): void {
    if (!g.isPlaying) return;
    g.pause();
    this.slept.add(g);
  }

  private groups(): Set<AnimationGroup> {
    const all = new Set(this.ch.clips.values());
    if (this.aimUpper) all.add(this.aimUpper);
    if (this.clipGait?.fwdUpper) all.add(this.clipGait.fwdUpper);
    if (this.clipGait?.runUpper) all.add(this.clipGait.runUpper);
    return all;
  }

  /** Body part hit (0 torso, 1 head, 2 legs), which way the round went (world), how hard (0..1), and when (ms). */
  private flinchState: { zone: number; dir: Vector3; amount: number; t0: number; peak: number } | null = null;
  private kickAt = -1e9;

  /**
   * A shot's kick (CQ01-RECOIL R2, shotKick3p.ts; cosmetic): its spring, its size for the gun in hand (at the last
   * shot), and how far into it this evaluation is (0: none). Started by every `trigger('shoot')`, whoever's.
   */
  private readonly shotKick = new ShotKick();
  private shotKickSize: ShotKickSize | null = null;
  private kickNow = 0;
  /** The gun's kicked turn this evaluation (placeWeapon; the gun and the hands' turn onto it). */
  private readonly kickAim = new Quaternion();
  /**
   * The kick's turns on the upper spine and the right collarbone (a slot each): the joint, its value as the kick left
   * it and the turn. A joint no clip has written since gets the turn taken back before the next evaluation's (unkick),
   * so nothing builds up frame on frame where a clip doesn't drive it.
   */
  private readonly kickWrote: ({ joint: TransformNode; wrote: Quaternion; turn: Quaternion; on: boolean } | undefined)[] = [];
  /** The right collarbone's length (at the body's size), measured on its first kick. */
  private clavicleSpan = 0;
  /** A long gun's support hand's slide along the handguard (placeWeapon), as last worked out outside a kick, and its grip. */
  private readonly slideKept: { grip: WeaponHold | null; shift: number } = { grip: null, shift: 0 };
  /** The stock's fit onto the body (its push out onto the chest and its tuck, in the aim's frame), kept through a kick. */
  private readonly stockKept: { grip: WeaponHold | null; by: Vector3 } = { grip: null, by: new Vector3() };

  /**
   * A hit flinch at the body part hit, added over whatever the clips do: the
   * head snaps back, the shoulders twist away from the round, a leg hit
   * buckles the body a little. Arcade-light: a fraction of a second, no
   * lockout (docs/GUNPLAY_SPEC.md, "Stopping power").
   */
  flinch(zone: number, dir: { x: number; y: number; z: number }, strength: number, calm = false): void {
    if (this.dead || this.dormant) return;
    const now = performance.now();
    const left = this.flinchState ? this.flinchAmount(now) : 0;
    this.flinchState = { zone, dir: new Vector3(dir.x, 0, dir.z).normalize(), amount: Math.min(1, Math.max(left, strength)), t0: now, peak: calm ? FLINCH_CALM_PEAK : FLINCH_PEAK };
  }

  private flinchAmount(now: number): number {
    const f = this.flinchState;
    if (!f) return 0;
    const t = (now - f.t0) / 1000;
    if (t >= FLINCH_SECONDS) return 0;
    if (t < f.peak) {
      const u = t / f.peak;
      return f.amount * (f.peak > FLINCH_PEAK ? u * u * (3 - 2 * u) : u);
    }
    return f.amount * Math.exp(-(t - f.peak) / FLINCH_SETTLE);
  }

  /** Rotate a joint about a world axis by `angle` (after the clips). */
  private turnJoint(bone: TransformNode | undefined, axisWorld: Vector3, angle: number): void {
    const parent = bone?.parent as TransformNode | null | undefined;
    if (!bone?.rotationQuaternion || !parent || Math.abs(angle) < 1e-4) return;
    worldTurn(parent, axisWorld, angle).multiplyToRef(bone.rotationQuaternion, bone.rotationQuaternion);
  }

  /** The flinch and the kick, on top of the pose (afterAnimations). */
  private applyReactions(right: Vector3, up: Vector3, rootRot: Quaternion): void {
    const now = performance.now();
    const e = this.flinchAmount(now);
    const f = this.flinchState;
    if (f && e > 0.001) {
      const head = this.ch.joints.get('neck_01');
      const chest = this.spine[this.spine.length - 1];
      if (f.zone === 1) {
        // Head snaps back, the neck and head sharing it.
        this.turnJoint(head, right, -FLINCH_HEAD * e * 0.5);
        this.turnJoint(this.ch.joints.get('Head'), right, -FLINCH_HEAD * e * 0.5);
      } else if (f.zone === 2) {
        // A leg hit buckles the body forward a little.
        this.turnJoint(this.spine[0], right, FLINCH_BUCKLE * e);
      } else {
        // The shoulders twist away from the round (the side it came in on goes back), and lean back a touch.
        const forward = new Vector3(0, 0, 1).applyRotationQuaternion(rootRot);
        const side = Math.sign(Vector3.Dot(f.dir, right)) || 1;
        const facing = Vector3.Dot(f.dir, forward) < 0 ? 1 : -1;
        this.turnJoint(chest, up, -FLINCH_TWIST * e * side * facing);
        this.turnJoint(chest, right, -FLINCH_TWIST * 0.4 * e);
      }
    } else if (f) this.flinchState = null;
    const k = (now - this.kickAt) / 1000 / KICK_SECONDS;
    if (k >= 0 && k < 1) {
      // Up fast, down slower: the thigh swings forward and the body leans back to balance it.
      const env = k < 0.35 ? Math.sin((k / 0.35) * (Math.PI / 2)) : Math.cos(((k - 0.35) / 0.65) * (Math.PI / 2));
      this.turnJoint(this.spine[0], right, -KICK_LEAN * env);
      this.turnJoint(this.ch.joints.get('thigh_r'), right, -KICK_THIGH * env);
      // Chambered on the way up, straight at full reach.
      this.turnJoint(this.ch.joints.get('calf_r'), right, 0.9 * env * (1 - Math.min(1, k / 0.35)));
    }
  }

  /**
   * A shot (`trigger('shoot')`): the kick starts, sized by the gun in hand (shotKick3p.ts: its recoil numbers, read
   * only). Not on your own body seen from its eyes, whose gun is the view's (its own kick); a melee hold doesn't kick.
   */
  private shotKicked(): void {
    if (this.fp || !this.weapon) return;
    this.shotKickSize = shotKickFor(this.grip);
    if (this.shotKickSize) this.shotKick.fire(performance.now());
  }

  /**
   * The kick on the body (pose, after the clips, the aim's spine and the reactions; before the gun is placed): the
   * upper spine leans back a little (spine_02 and spine_03) and the right collarbone rolls the shoulder back, so the
   * stock's pocket at the shoulder goes back with the gun. A pair squares its shoulders on spine_03 afterwards
   * (squareShoulders) and holds a gun in each hand: the lean goes on spine_02 alone, the collarbone left be.
   */
  private kickBody(right: Vector3, up: Vector3, scale: number): void {
    const size = this.shotKickSize!;
    const k = SHOT_KICK_3P;
    const x = this.kickNow;
    const n = this.spine.length;
    const lean = -(k.spineRise * size.rise + k.spineBack * size.back) * x;
    if (this.weapon2) this.kickTurn(0, this.spine[n - 2], right, lean);
    else {
      this.kickTurn(0, this.spine[n - 2], right, lean / 2);
      this.kickTurn(1, this.spine[n - 1], right, lean / 2);
    }
    const arm = this.arms?.r;
    const clav = arm?.upper.parent as TransformNode | null | undefined;
    if (this.weapon2 || !arm || !clav || scale <= 0) return;
    if (!this.clavicleSpan) {
      freshWorld(arm.upper);
      this.clavicleSpan = Math.max(0.05, Vector3.Distance(clav.getAbsolutePosition(), arm.upper.getAbsolutePosition()) / scale);
    }
    // About the world's up a positive turn takes what is on the body's right toward its back (worldTurn).
    this.kickTurn(2, clav, up, Math.min(k.clavicleMost, (k.shoulder * size.back) / this.clavicleSpan) * x);
  }

  /** One of the kick's turns on a joint, about a world axis, kept in its slot (kickWrote) to be taken back. */
  private kickTurn(slot: number, joint: TransformNode | undefined, axisWorld: Vector3, angle: number): void {
    const parent = joint?.parent as TransformNode | null | undefined;
    const q = joint?.rotationQuaternion;
    if (!joint || !q || !parent || Math.abs(angle) < 1e-6) return;
    const k = (this.kickWrote[slot] ??= { joint, wrote: new Quaternion(), turn: new Quaternion(), on: false });
    k.joint = joint;
    worldTurnToRef(parent, axisWorld, angle, k.turn).multiplyToRef(q, q);
    k.wrote.copyFrom(q);
    k.on = true;
  }

  /** The last evaluation's kick turns taken back off any joint no clip has written since (before this one's). */
  private unkick(): void {
    for (const k of this.kickWrote) {
      if (!k?.on) continue;
      k.on = false;
      const q = k.joint.rotationQuaternion;
      if (q && q.equalsWithEpsilon(k.wrote, 1e-9)) Quaternion.InverseToRef(k.turn, kickInv).multiplyToRef(q, q);
    }
  }

  /**
   * The kick on the gun as placed (`gripped`, world): turned to `kicked` about its model point `pivot` (the stock's
   * shoulder point, or a handgun's palm point), then back along the aim's barrel by `back` (world m). The hands are
   * solved onto it after this, so they go with it.
   */
  private kickGun(gripped: { pos: Vector3; rot: Quaternion }, pivot: readonly number[], gs: number, kicked: Quaternion, back: number): void {
    kickPivot.set(pivot[0]! * gs, pivot[1]! * gs, pivot[2]! * gs);
    kickPivot.applyRotationQuaternionToRef(gripped.rot, kickWas);
    kickPivot.applyRotationQuaternionToRef(kicked, kickNowAt);
    kickBarrel.set(0, 0, 1).applyRotationQuaternionInPlace(gripped.rot).scaleInPlace(back);
    gripped.pos.addInPlace(kickWas).subtractInPlace(kickNowAt).subtractInPlace(kickBarrel);
    gripped.rot = kicked;
  }

  /** Play an upper-body action once, over whatever the legs are doing. */
  trigger(action: OneShot): void {
    if (action !== 'hit' && action !== 'hit_head') this.gunAt = performance.now();
    if (action === 'shoot') this.fired = true;
    if (this.dead || this.dormant) return;
    if (action === 'kick') {
      // A procedural kick on the legs (no clip); the hands come off the gun for it.
      this.kickAt = performance.now();
      return;
    }
    // A shot kicks the gun back and up (CQ01-RECOIL R2), whether or not this body has a shot clip, on every shot.
    if (action === 'shoot') this.shotKicked();
    const g = this.ch.clips.get(action === 'hit_head' && !this.ch.clips.has('hit_head') ? 'hit' : action === 'jab' && !this.ch.clips.has('jab') ? 'melee' : (action as Clip));
    if (!g) return;
    const speed = action === 'shoot' ? 1.6 : 1.2;
    if (this.overlay && this.overlay.clip !== g) this.endOverlay();
    // Shots and hits (a firefight's many overlays) keep their clip started, paused at weight 0 between plays: starting
    // a group makes an animation per joint (some 70) and stopping it frees them, the biggest cost of a fight's events.
    const kept = KEPT_OVERLAYS.has(action);
    if (kept && g.isStarted) {
      g.speedRatio = speed;
      this.restartKept(g);
      if (!g.isPlaying) g.play(true);
    } else {
      if (g.isStarted) g.stop();
      g.mask = this.mask;
      g.start(kept, speed);
    }
    g.weight = OVERLAY_WEIGHT;
    const seconds = (g.to - g.from) / 60 / speed;
    this.overlay = { clip: g, until: performance.now() + Math.max(0.15, seconds) * 1000, kept };
    // From your own eyes a hit keeps your hands on the gun (the view's gun doesn't flinch with your body: taken off
    // for the hit clip, the hands hung 20-50 cm off it for half a second each time you were shot).
    this.handsOff = HANDS_OFF.has(action) && !(this.fp && (action === 'hit' || action === 'hit_head'));
    // (An axe is swung in both hands: the clip turns the body, the haft goes its own way with the fists on it.)
    if (action === 'melee' && this.grip?.haft && !this.shield && !this.external && shieldArm3p) {
      this.haftSwingAt = performance.now();
      this.handsOff = false;
    }
  }

  /**
   * A kept overlay back to its first frame, its joints left as they are until the next evaluation (jumpTo): Babylon's own
   * jump left a far bot's arms in the shot clip's first frame (no aim, arm IK or grip) between evaluations (animation
   * LOD), and whatever read the bones before the next one read that: its skin taken from them as it came into view or
   * back into a smoothed band (blendSkin), the hands drawn 15-35 cm off the gun for the frames to its next evaluation
   * (characters3's far bots, docs/FLAKES.md).
   */
  private restartKept(g: AnimationGroup): void {
    jumpTo(g, g.from);
  }

  /** The overlay is done: a kept clip pauses at weight 0 (ready for the next shot), others stop. */
  private endOverlay(): void {
    const o = this.overlay;
    this.overlay = null;
    if (!o) return;
    if (o.kept) {
      o.clip.weight = 0;
      o.clip.pause();
    } else o.clip.stop();
  }

  private play(clip: Clip, weight: number): void {
    const g = this.ch.clips.get(clip);
    if (!g) return;
    g.weight = weight;
    if (this.unfade(g)) return;
    if (!g.isPlaying) this.begin(g);
  }

  /** Loops faded out of the blend, kept started at weight 0 (LOOP_LINGER_MS), and since when (ms). */
  private readonly faded = new Map<AnimationGroup, number>();

  /** A loop out of the blend: kept started at weight 0 a while (it may well come back), then stopped. */
  private fadeOut(g: AnimationGroup): void {
    if (!g.isStarted || this.shelf.has(g)) {
      this.faded.delete(g);
      return;
    }
    if (!perfOn('animlinger')) {
      g.stop();
      return;
    }
    const now = performance.now();
    const since = this.faded.get(g);
    if (since === undefined) {
      g.weight = 0;
      this.faded.set(g, now);
    } else if (now - since > LOOP_LINGER_MS) {
      this.putAway(g);
    }
  }

  /** The clips this body used last, whole: started, paused at weight 0, off the scene's list (CLIPS_KEPT); the oldest first. */
  private readonly shelf = new Set<AnimationGroup>();

  /** A loop done with for now: kept on the shelf (`clipshelf`), or stopped. */
  private putAway(g: AnimationGroup): void {
    this.faded.delete(g);
    this.slept.delete(g);
    if (!g.isStarted || this.shelf.has(g)) return;
    g.weight = 0;
    // (A shot's or a hit's clip is kept by its own rule: endOverlay.)
    if (!perfOn('clipshelf') || !g.loopAnimation || this.overlay?.clip === g) {
      this.halt(g);
      return;
    }
    if (!g.isPlaying) for (const a of g.animatables) this.parked.delete(a);
    g.pause();
    const its = new Set<Animatable>(g.animatables);
    const running = (this.scene as unknown as { _activeAnimatables: Animatable[] })._activeAnimatables;
    let kept = 0;
    for (const a of running) if (!its.has(a)) running[kept++] = a;
    running.length = kept;
    this.shelf.add(g);
    if (this.shelf.size > CLIPS_KEPT) for (const old of this.shelf) return this.halt(old);
  }

  /**
   * A loop stopped for good. Babylon frees only what is on the scene's list: a clip stopped while it was off it (asleep,
   * or on the shelf) kept its 70 joints' playbacks, was given 70 more at its next start, and the clip's own file held on
   * to them, and by them to the body, after the body was gone.
   */
  private halt(g: AnimationGroup): void {
    const running = (this.scene as unknown as { _activeAnimatables: Animatable[] })._activeAnimatables;
    const shelved = this.shelf.delete(g);
    for (const a of g.animatables) if (this.parked.delete(a) || shelved) running.push(a);
    g.stop();
  }

  /** A loop into the blend from its start: from the shelf if it is there. */
  private begin(g: AnimationGroup, speed = 1): void {
    if (!this.shelf.delete(g)) {
      g.start(true, speed);
      return;
    }
    // (Last on the list, as one just started: clips blend in that order.)
    const running = (this.scene as unknown as { _activeAnimatables: Animatable[] })._activeAnimatables;
    for (const a of g.animatables) {
      afresh(a as unknown as Playback);
      running.push(a);
    }
    g.speedRatio = speed;
    g.restart();
  }

  /** Whether a loop is in the blend: started and not faded out. */
  private live(g: AnimationGroup): boolean {
    return g.isStarted && !this.faded.has(g) && !this.shelf.has(g);
  }

  /** A faded loop taken back into the blend (true; the caller sets its weight and phase), or false if it isn't one. */
  private unfade(g: AnimationGroup): boolean {
    return this.faded.delete(g) && g.isStarted;
  }

  /** The skeleton's root joint (ragdolls work in its space). */
  get skeletonRoot(): TransformNode | undefined {
    return this.skelRoot;
  }

  /**
   * Hand the body to a ragdoll: every animation stops where it is and the
   * weapon drops away; physics poses the bones until the next spawn.
   */
  ragdoll(limbs: 'stop' | 'limp' = 'stop'): void {
    this.dead = true;
    this.shotKick.reset();
    this.kickNow = 0;
    for (const k of this.kickWrote) if (k) k.on = false;
    this.syncListen();
    this.endSmoothing();
    // Physics poses the bones from now on: they must be drawn every frame.
    this.gate.skip = false;
    this.stopLoops();
    this.stopClipGait();
    this.overlay = null;
    this.handsOff = false;
    this.weapon?.setEnabled(false);
    this.weapon2?.setEnabled(false);
    this.shield?.node.setEnabled(false);
    // A cheap ragdoll moves only the pelvis, chest and head: the limbs take the death's final, limp pose.
    if (limbs === 'limp') this.holdDeathPose([...this.ch.joints.keys()].filter((n) => LIMB.test(n)));
  }

  /**
   * Lie down at once, no physics (a death out of view): the whole body takes
   * the death's final pose. The caller lays the root on the ground along the hit.
   */
  lieDown(): void {
    this.dead = true;
    this.syncListen();
    this.endSmoothing();
    this.gate.skip = false;
    this.prone = 0;
    this.sit = 0;
    this.hoverY = this.hoverBase = 0;
    this.applyProne();
    this.stopLoops();
    this.stopClipGait();
    this.overlay = null;
    this.handsOff = false;
    this.weapon?.setEnabled(false);
    this.weapon2?.setEnabled(false);
    this.shield?.node.setEnabled(false);
    this.holdDeathPose(null);
  }

  /** The death clip's last frame, on these joints (null: all), held. */
  private holdDeathPose(joints: string[] | null): void {
    const d = this.ch.clips.get('death');
    if (!d) return;
    d.mask = joints ? new AnimationGroupMask(joints, AnimationGroupMaskMode.Include) : null;
    d.weight = 1;
    // One frame before the end, played out: the last frame stays.
    d.start(false, 1, Math.max(d.from, d.to - 1), d.to);
    this.deathHold = d;
  }

  /** The death clip holding its last frame (holdDeathPose) since the body went down; null while alive. */
  private deathHold: AnimationGroup | null = null;

  /**
   * The held death pose written to its joints now, not on the scene's next animation step. A body frozen before that
   * step (a cheap ragdoll a crowd's budget drops in the frame it started: GameView.dropTier) kept the joints as they
   * were: a far body that died in the frame after it was built (never evaluated, so in its bind pose) lay frozen in a
   * T for good (characters3's pose check, CI runs 46104515126 and 46141903583), and one evaluated before lay with
   * its limbs in their last living pose.
   */
  private applyDeathHold(): void {
    const d = this.deathHold;
    if (!d?.isStarted) return;
    for (const a of d.animatables) {
      const target = a.target as { name?: string } | null;
      if (d.mask && !d.mask.disabled && !d.mask.retainsTarget(target?.name ?? '')) continue;
      a.goToFrame(d.to);
    }
  }

  /** The pose is final (a frozen ragdoll, a body laid down): skip the skeleton and joint updates until thawed. */
  private frozenPose = false;

  freezePose(): void {
    if (this.frozenPose) return;
    this.frozenPose = true;
    this.endSmoothing();
    this.applyDeathHold();
    for (const j of this.ch.joints.values()) j.freezeWorldMatrix();
    // Every skin takes the final pose now: a skin is only updated while its mesh is drawn, so the near-detail
    // mesh of a body that died far away (its low-detail mesh drawn) kept the last pose it was drawn in, or the
    // rest pose, a T, and showed it once you came close.
    for (const prepare of this.prepareSkins) prepare();
    this.gate.skip = true;
  }

  /** Each skeleton's own update, past the gate (freezePose). */
  private readonly prepareSkins: (() => void)[] = [];

  /** The skeleton root joint's own place (a ragdoll moves it with the pelvis). */
  private readonly rootHome: Vector3 | null;

  /**
   * Ready to stand again in another avatar (GameView keeps bodies for reuse): the pose thawed, the skeleton root
   * back where it belongs, the hands empty and the clips asleep until it is shown. It revives on its first update.
   */
  standBy(): void {
    this.endSmoothing();
    this.hold(null);
    this.thawPose();
    if (this.rootHome) this.skelRoot?.position.copyFrom(this.rootHome);
    this.setDormant(true);
    for (const m of this.ch.meshes) m.visibility = 1;
  }

  thawPose(): void {
    if (!this.frozenPose) return;
    this.frozenPose = false;
    this.gate.skip = false;
    for (const j of this.ch.joints.values()) j.unfreezeWorldMatrix();
  }

  /** A rolling or hovering body (the look's `locomotion`): glides, no walk cycle (see ROLL_LEAN_SPEED). */
  private get rolls(): boolean {
    return !!this.ch.locomotion;
  }

  /** Hovering: metres of lift per metre of `hover` (the body's drawn size over 1.8 m; 0 when it doesn't hover), the bob's time, the eased height and the lift drawn (parent m). */
  private hoverScale = 0;
  private hoverT = 0;
  private hoverBase = 0;
  private hoverY = 0;
  private appliedHover = 0;

  /** Hovering: ease toward the look's height (down when seated or seen from its own eyes) and bob slowly about it. */
  private hover(dt: number, s: MotionState): void {
    this.hoverT = (this.hoverT + dt) % HOVER_BOB_SECONDS;
    const up = s.seated || this.fp ? 0 : this.hoverScale;
    this.hoverBase += ((this.ch.hover ?? 0) * up - this.hoverBase) * Math.min(1, dt * HOVER_EASE);
    this.hoverY = this.hoverBase + HOVER_BOB * up * Math.sin((this.hoverT / HOVER_BOB_SECONDS) * Math.PI * 2);
  }
  /** How far a body swims (0..1, eased), how far of that is the kick, and where in its stroke it is (turns). */
  private swimW = 0;
  private swimKick = 0;
  private swimT = 0;
  private stroke(dt: number, s: MotionState): void {
    const to = s.swim && s.airborne && !s.seated && !s.climb && !s.celebrate && !this.ch.locomotion ? 1 : 0;
    this.swimW += Math.sign(to - this.swimW) * Math.min(Math.abs(to - this.swimW), dt * SWIM_EASE);
    if (!this.swimW) return;
    this.swimKick += ((s.speed > 0.5 ? 1 : 0) - this.swimKick) * Math.min(1, dt * SWIM_EASE);
    this.swimT = (this.swimT + dt * (SWIM_LEGS.treadRate + (SWIM_LEGS.kickRate - SWIM_LEGS.treadRate) * this.swimKick)) % 1;
  }
  /** A swimmer's legs (SWIM_LEGS), over whatever the clips do with them. */
  private swimFeet(up: Vector3, forward: Vector3): void {
    if (!this.swimW) return;
    const [thighAt, thighSwing, shinAt, shinSwing, toes] = SWIM_LEGS.tread.map((v, i) => v + (SWIM_LEGS.kick[i]! - v) * this.swimKick) as [number, number, number, number, number];
    const dir = (a: number) => up.scale(-Math.cos(a)).addInPlace(forward.scale(Math.sin(a)));
    for (const [side, at] of [['l', 0], ['r', Math.PI]] as const) {
      const [thigh, calf, foot, ball] = ['thigh', 'calf', 'foot', 'ball'].map((n) => this.ch.joints.get(`${n}_${side}`));
      if (!thigh || !calf || !foot) continue;
      const t = this.swimT * Math.PI * 2 + at;
      const ahead = thighAt + thighSwing * Math.sin(t);
      this.aimJoint(thigh, calf, dir(ahead), this.swimW);
      // The shin trails the thigh by a quarter stroke: bent as the knee comes forward, straight as it goes back.
      const back = Math.max(0.05, shinAt + shinSwing * Math.cos(t));
      this.aimJoint(calf, foot, dir(-back), this.swimW);
      if (ball) this.aimJoint(foot, ball, dir(Math.PI / 2 - Math.min(1.45, this.soleSlope(foot, ball) + toes)), this.swimW);
    }
  }
  /** A hovering body's legs hang (`hoverPose`, HOVER_POSES) as far as it is lifted. */
  private hoverFeet(right: Vector3, up: Vector3, forward: Vector3): void {
    const full = (this.ch.hover ?? 0) * this.hoverScale;
    const pose = this.ch.hoverPose === 'clips' ? null : HOVER_POSES[this.ch.hoverPose ?? 'dangle'];
    const lift = full > 0 && pose ? Math.min(1, this.hoverBase / full) : 0;
    if (lift < 0.001 || !pose) return;
    const [thighAhead, shinBack, toesDown, sway, inward] = pose;
    const t = (this.hoverT / HOVER_BOB_SECONDS) * Math.PI * 2;
    const mid = this.pelvis?.getAbsolutePosition();
    const dir = (along: Vector3, a: number) => up.scale(-Math.cos(a)).addInPlace(along.scale(Math.sin(a)));
    for (const [side, at] of [['l', 0], ['r', Math.PI]] as const) {
      const [thigh, calf, foot, ball] = ['thigh', 'calf', 'foot', 'ball'].map((n) => this.ch.joints.get(`${n}_${side}`));
      if (!thigh || !calf || !foot) continue;
      const out = mid ? Math.sign(Vector3.Dot(thigh.getAbsolutePosition().subtract(mid), right)) : 0;
      this.aimJoint(thigh, calf, dir(forward, thighAhead).addInPlace(right.scale(-out * inward)), lift);
      this.aimJoint(calf, foot, dir(forward, -shinBack - sway * Math.sin(t + at)), lift);
      if (!ball) continue;
      freshWorld(foot);
      freshWorld(ball);
      // The toes keep the way they face (their heading), pitched down that far past a flat sole: the ankle-to-ball line
      // of a foot standing flat already slopes down (some 30–45° on the Meshy rigs, soleSlope), so a level line tipped the
      // toes up and 1 rad below level pointed them only a little.
      const toe = ball.getAbsolutePosition().subtract(foot.getAbsolutePosition());
      const heading = toe.subtract(up.scale(Vector3.Dot(toe, up))).normalize();
      const pitch = Math.min(1.45, this.soleSlope(foot, ball) + toesDown);
      this.aimJoint(foot, ball, up.scale(-Math.sin(pitch)).addInPlace(heading.scale(Math.cos(pitch))), lift);
    }
  }

  private readonly soleSlopes = new Map<TransformNode, number>();
  /**
   * How far below level the ankle-to-ball line lies with the sole flat (rad): as the body was bound (its rest stance
   * stands flat-footed), read off the skeleton's bind pose; 0 for a body without one.
   */
  private soleSlope(foot: TransformNode, ball: TransformNode): number {
    let slope = this.soleSlopes.get(foot);
    if (slope !== undefined) return slope;
    slope = 0;
    const bones = this.ch.meshes.find((m) => m.skeleton)?.skeleton?.bones ?? [];
    const [f, b] = [foot, ball].map((n) => bones.find((x) => x.getTransformNode() === n));
    if (f && b) {
      const d = b.getAbsoluteInverseBindMatrix().clone().invert().getTranslation().subtract(f.getAbsoluteInverseBindMatrix().clone().invert().getTranslation());
      const along = Math.hypot(d.x, d.z);
      if (along > 1e-6) slope = Math.max(0, Math.min(1, Math.atan2(-d.y, along)));
    }
    this.soleSlopes.set(foot, slope);
    return slope;
  }

  /** Turn a joint (by `weight`) so its child lies along `want` (world) from it. */
  private aimJoint(joint: TransformNode, child: TransformNode, want: Vector3, weight: number): void {
    freshWorld(joint);
    freshWorld(child);
    const cur = child.getAbsolutePosition().subtract(joint.getAbsolutePosition()).normalize();
    const axis = Vector3.Cross(cur, want.normalize());
    const sin = axis.length();
    if (sin < 1e-4) return;
    this.turnJoint(joint, axis.scaleInPlace(1 / sin), Math.atan2(sin, Vector3.Dot(cur, want)) * weight);
    freshWorld(joint);
  }

  /** The lift a hovering body is drawn at now (parent m): 0 for every other body. */
  get hoverLift(): number {
    return this.hoverY;
  }

  /** Rolling: where the body was (world), its eased velocity and acceleration (m/s, m/s²), and the lean now (radians). */
  private readonly rollState = { at: null as Vector3 | null, vel: Vector3.Zero(), acc: Vector3.Zero() };
  private readonly rollLean = { fwd: 0, side: 0, hunch: 0 };

  /**
   * Rolling: the body's own motion measured from where it is drawn (players, bots and the menu alike), eased, then
   * the root tipped about the ground contact (its origin, under the ball) toward the velocity and the acceleration
   * (a turn pulls it inward), in the body's own frame. Crouching hunches the spine over the ball.
   */
  private roll(dt: number, s: MotionState): void {
    const root = this.ch.root;
    const mover = (root.parent as TransformNode | null) ?? root;
    freshWorld(mover);
    const at = mover.getAbsolutePosition().clone();
    const st = this.rollState;
    if (dt > 0 && st.at && Vector3.Distance(at, st.at) < ROLL_TELEPORT) {
      const raw = at.subtract(st.at).scaleInPlace(1 / dt);
      raw.y = 0;
      const k = Math.min(1, dt * ROLL_SMOOTH);
      const vel = st.vel.add(raw.subtract(st.vel).scaleInPlace(k));
      st.acc.addInPlace(vel.subtract(st.vel).scaleInPlace(1 / dt).subtractInPlace(st.acc).scaleInPlace(k));
      st.vel.copyFrom(vel);
    } else {
      st.vel.setAll(0);
      st.acc.setAll(0);
    }
    st.at = at;
    const still = !s.alive || s.seated || s.celebrate;
    const world = still ? Vector3.Zero() : st.vel.scale(ROLL_LEAN_SPEED).addInPlace(st.acc.scale(ROLL_LEAN_ACCEL));
    world.y = 0;
    const size = world.length();
    if (size > ROLL_LEAN_MAX) world.scaleInPlace(ROLL_LEAN_MAX / size);
    // Into the body's frame (the model faces +Z): +x on the root tips the top forward, +z tips it toward -x.
    const inv = mover.getWorldMatrix().clone().invert();
    const local = Vector3.TransformNormal(world, inv);
    const scale = Math.hypot(local.x, local.z) || 1;
    local.scaleInPlace(Math.min(size, ROLL_LEAN_MAX) / scale);
    const e = Math.min(1, dt * ROLL_LEAN_EASE);
    const L = this.rollLean;
    L.fwd += (local.z - L.fwd) * e;
    L.side += (-local.x - L.side) * e;
    const hunch = !s.alive || s.seated ? 0 : s.stance === 2 ? ROLL_HUNCH_PRONE : (s.stance ?? 0) > 0 ? ROLL_HUNCH : 0;
    L.hunch += (hunch - L.hunch) * e;
    root.rotation.x = this.prone + L.fwd;
    root.rotation.z = L.side;
  }

  /**
   * Straight into (or out of) the seated pose, no easing: a body that was hidden while its rider sat down (your own,
   * shown as the view goes from the cockpit to the chase camera) appears already sitting.
   */
  settleSeat(seated: boolean): void {
    this.sit = seated ? 1 : 0;
  }

  /** Current forward tip of the body (0 standing, PRONE_TILT lying down). */
  private prone = 0;
  /** The slide's backward tip (0 .. SLIDE_TIP) and the lean (-1 .. 1), eased. */
  private slideTip = 0;
  private leanNow = 0;
  private appliedSlide = 0;
  /** A dodge under way (MotionState.dodge), its way in the body's frame (rad, like moveAngle), the roll's turn so far (rad) and the step's lean (0..1). */
  private dodgeKind = 0;
  private dodgeDir = 0;
  private tumble = 0;
  private stepTip = 0;
  /** The legs the standing pass squares (standLegs.ts), when the rig has them all. */
  private standing: { l: Leg; r: Leg } | null = null;
  /**
   * How far the standing pass squares the legs (0..1): the standing loops' weight (aim_idle, idle), so it eases in as
   * the feet plant and out as a walk, run, crouch, jump or dance takes over; none seated, rolling, dodging or lying.
   */
  private standWeight(): number {
    if (!this.standing || this.rolls || this.lying || this.tumble || this.stepTip || this.prone || this.slideTip) return 0;
    const w = (this.weights.get('aim_idle') ?? 0) + (this.weights.get('idle') ?? 0);
    return Math.max(0, Math.min(1, w)) * (1 - this.sit);
  }
  private appliedTumble = 0;
  private appliedStep = 0;
  private lying = false;
  /** 0..1: how far into the seated pose (MotionState.seated). */
  private sit = 0;
  /** The hip joints' height over the feet standing (model m, measured from the rig; HIP_HEIGHT until then). */
  private hipHeight: number | null = null;
  /** Knee to ankle (model m, measured from the rig; SIT_SHIN until then). */
  private shin: number | null = null;
  /** The seat's floor under the cushion (MotionState.legDrop). */
  private legDrop = 0.45;
  /** Astride a saddle: each thigh turned out this far (MotionState.straddle). */
  private straddle = 0;
  private appliedSit = 0;

  /** Where the body sits before any prone offset (first-person arms are placed under the camera). */
  private rootBase: Vector3 | null = null;
  private applied = 0;
  private appliedClimbX = 0;
  private appliedClimbZ = 0;

  private applyProne(): void {
    if (this.prone === this.applied && this.sit === this.appliedSit && this.slideTip === this.appliedSlide && this.tumble === this.appliedTumble && this.stepTip === this.appliedStep && this.hoverY === this.appliedHover && this.climbX === this.appliedClimbX && this.climbZ === this.appliedClimbZ) return;
    this.applied = this.prone;
    this.appliedHover = this.hoverY;
    this.appliedSit = this.sit;
    this.appliedSlide = this.slideTip;
    this.appliedTumble = this.tumble;
    this.appliedStep = this.stepTip;
    this.appliedClimbX = this.climbX;
    this.appliedClimbZ = this.climbZ;
    const root = this.ch.root;
    this.rootBase ??= root.position.clone();
    root.rotation.x = this.prone + this.slideTip;
    // Rotating about the feet would throw the body a metre forward; keep the hips over the feet and lay it on the ground.
    // Lifted a little so the chest rests on the floor instead of sinking into it.
    // Seated, the body drops onto the cushion (the feet point), the thighs over it and the shins hanging in front.
    const drop = ((this.hipHeight ?? HIP_HEIGHT) - SIT_CLEAR) * this.sit;
    // Sliding, the hips drop toward the ground as the body tips back over the feet.
    const slid = this.slideTip / SLIDE_TIP;
    root.position.set(this.rootBase.x + this.climbX, this.rootBase.y + 0.12 * (this.prone / PRONE_TILT) - drop - 0.12 * slid + this.hoverY, this.rootBase.z + this.climbZ - HIP_HEIGHT * Math.sin(this.prone + this.slideTip));
    // A roll turns the body about its middle toward the way it goes (a step leans it into the step and lifts it a
    // little); the axis lies across that way: rolling ahead (+Z) turns about +X, which tips the top forward.
    const turn = this.tumble + this.stepTip * STEP_LEAN;
    if (turn) {
      const axis = new Vector3(Math.cos(this.dodgeDir), 0, -Math.sin(this.dodgeDir));
      const q = Quaternion.RotationAxis(axis, turn).multiply(Quaternion.FromEulerAngles(root.rotation.x, root.rotation.y, root.rotation.z));
      if (root.rotationQuaternion) root.rotationQuaternion.copyFrom(q);
      else root.rotationQuaternion = q;
      // About the middle, not the feet: the pivot stays where it was.
      const pivot = new Vector3(0, this.tumble ? ROLL_PIVOT : 0, 0);
      const moved = pivot.subtract(pivot.applyRotationQuaternion(Quaternion.RotationAxis(axis, turn)));
      root.position.addInPlace(moved);
      root.position.y += this.stepTip * STEP_HOP;
    } else if (root.rotationQuaternion) root.rotationQuaternion = null;
  }

  /** Bend the legs over the seat (after the clips); measures the hip height first, while it can (not lying down). */
  private applySit(right: Vector3, up: Vector3): void {
    const thigh = this.ch.joints.get('thigh_l');
    const calf = this.ch.joints.get('calf_l');
    const foot = this.ch.joints.get('foot_l');
    const root = this.ch.root;
    const parentScale = (root.parent as TransformNode | null)?.absoluteScaling.y || 1;
    // Measured standing (once), and again seated, from the pose it sits in: the seat only lowers the root and turns
    // the thighs about their own joints, so the hip joint's height over the root there is the sitting clip's own. Kept
    // from whatever pose it was first measured in, a body measured mid-stride sat 5-7 cm low; one whose first evaluation
    // came already seated (a bot far off, its animation asleep, put straight into a seat) kept HIP_HEIGHT, so a shorter
    // rig sank into the cushion and a taller one floated over it (e2e vehicles, "riders are drawn sitting on their
    // seats": hips 0 to -0.31 m on CI; docs/FLAKES.md).
    if ((this.hipHeight === null || this.sit >= 1) && this.prone === 0 && !this.lying && !this.tumble && !this.slideTip && thigh) {
      freshWorld(root);
      freshWorld(thigh);
      const h = (thigh.getAbsolutePosition().y - root.getAbsolutePosition().y) / parentScale;
      if (h > 0.2 && h < 3 && (this.hipHeight === null || Math.abs(h - this.hipHeight) > HIP_REMEASURE)) {
        this.hipHeight = h;
        // The seat's drop worked out again with it (applyProne), from the next frame.
        if (this.sit > 0) this.appliedSit = -1;
      }
    }
    if (this.shin === null && calf && foot) {
      freshWorld(calf);
      freshWorld(foot);
      const l = Vector3.Distance(calf.getAbsolutePosition(), foot.getAbsolutePosition()) / parentScale;
      if (l > 0.1 && l < 2) this.shin = l;
    }
    if (this.sit <= 0.001) return;
    // The shin's angle from straight down that puts the ankle over the floor (the thigh is level at the hip).
    const reach = (SIT_CLEAR + this.legDrop / parentScale - SIT_ANKLE) / (this.shin ?? SIT_SHIN);
    const shinAngle = Math.acos(Math.max(0, Math.min(1, reach)));
    const knee = Math.max(SIT_KNEE_MIN, Math.min(SIT_KNEE_MAX, SIT_THIGH - shinAngle));
    for (const side of ['l', 'r'] as const) {
      this.turnJoint(this.ch.joints.get(`thigh_${side}`), right, -SIT_THIGH * this.sit);
      // Astride: the raised thigh swings out about the upright, knee to its own side of the saddle.
      this.turnJoint(this.ch.joints.get(`thigh_${side}`), up, (side === 'l' ? -1 : 1) * this.straddle * this.sit);
      this.turnJoint(this.ch.joints.get(`calf_${side}`), right, knee * this.sit);
    }
  }

  private die(): void {
    this.dead = true;
    this.syncListen();
    this.endSmoothing();
    this.gate.skip = false;
    // The ragdoll takes over from wherever the body is (a hovering one drops to the ground).
    this.prone = 0;
    this.hoverY = this.hoverBase = 0;
    this.endClimb();
    this.applyProne();
    this.stopLoops();
    this.stopClipGait();
    this.overlay = null;
    this.handsOff = false;
    const d = this.ch.clips.get('death');
    if (d) {
      d.mask = null;
      d.weight = 1;
      // Hold the final frame: the body stays down until respawn.
      d.start(false, 1.1);
    }
    this.weapon?.setEnabled(false);
    this.weapon2?.setEnabled(false);
    this.shield?.node.setEnabled(false);
  }

  private revive(): void {
    this.dead = false;
    this.syncListen();
    this.deathHold = null;
    this.endSmoothing();
    this.thawPose();
    const d = this.ch.clips.get('death');
    if (d) d.mask = null;
    this.ch.clips.get('death')?.stop();
    for (const c of LOOPS) this.weights.set(c, 0);
    this.current = 'aim_idle';
    this.weights.set('aim_idle', 1);
    this.play('aim_idle', 1);
    if (this.aimUpper) this.begin(this.aimUpper);
    this.weapon?.setEnabled(!this.unplaced);
    this.weapon2?.setEnabled(!this.unplaced2);
  }

  /** Bend the spine for aim pitch and counter-twist the hip turn, then put the weapon in the hands. */
  private afterAnimations(): void {
    if (this.dead) return;
    // Only a frame the scene played the clips on is an evaluation (GPT audit A01): one it skipped (its animation clock
    // not started) left the bones in the bind pose, and counting it showed that pose (GameView keeps a body hidden until
    // `posed`) and put the bind pose into the smoothing's history as the first evaluated one.
    const played = !this.gate.skip && (this.scene as unknown as { _animationStepEvaluated?: boolean })._animationStepEvaluated !== false;
    if (played) {
      this.blend.evals++;
      if (!this.dormant) this.posed = true;
    }
    if (this.dormant) return;
    if (!this.gate.skip && !played) return;
    // Not evaluated this frame (animation LOD): the bones still hold last evaluation's aim and grip (the gun drawn
    // between its last two places while smoothed).
    if (this.gate.skip) {
      if (this.blend.on && this.spine.length) this.blendGun(false);
      return;
    }
    this.poseCount++;
    if (!this.spine.length) return;
    this.fromClips();
    this.pose();
    this.leftByPose();
    if (this.blend.on) this.blendGun(true);
  }

  /**
   * The joints the after-clip work turns in place (multiplying onto what the clips wrote: the hips, spine, neck and
   * head, the legs), each with the clip pose it found and the turn it left. Each evaluation starts from the clips' pose:
   * a joint still holding the turn it was left with (no clip wrote it since: its clips not evaluated that frame, or at
   * weight 0, or a clip set without that joint) goes back to the clip pose it had, so the turns are not stacked again
   * on last frame's. Stacked, the aim's and the third-person shoulder turn's few degrees built up frame on frame: the
   * top half spun round and the back bent over (owner, 2026-11-27).
   */
  private inPlace: { joint: TransformNode; clip: Quaternion; left: Quaternion; kept: boolean }[] | null = null;

  /** Before the after-clip work: each in-place joint back to its clip pose if no clip wrote it since (see inPlace). */
  private fromClips(): void {
    this.inPlace ??= [...new Set([this.pelvis, ...this.spine, ...['neck_01', 'Head', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r', 'foot_l', 'foot_r'].map((n) => this.ch.joints.get(n))])]
      .filter((j): j is TransformNode => !!j)
      .map((joint) => ({ joint, clip: new Quaternion(), left: new Quaternion(), kept: false }));
    for (const r of this.inPlace) {
      const q = r.joint.rotationQuaternion;
      if (!q) continue;
      if (r.kept && q.equalsWithEpsilon(r.left, 1e-7)) {
        q.copyFrom(r.clip);
        this.undriven++;
      } else r.clip.copyFrom(q);
    }
  }

  /** After it: the turn each in-place joint was left with. */
  private leftByPose(): void {
    for (const r of this.inPlace ?? []) {
      const q = r.joint.rotationQuaternion;
      r.kept = !!q;
      if (q) r.left.copyFrom(q);
    }
  }

  /** In-place joints found still holding last evaluation's turn and put back to their clip pose (tests, the pose check). */
  undriven = 0;

  /** Evaluated poses applied so far (the after-clip work of an awake, living evaluation): the pose check (poseCheck.ts). */
  private poseCount = 0;
  get poses(): number {
    return this.poseCount;
  }

  /** How many avatars this body has stood in (1: built for this one; more: taken back from the body pool). */
  lives = 1;

  /** The pose check's bones, per skeleton: their places in its skin matrices, chest first (found on first use). */
  private bindProbe: { sk: Skeleton; arms: number[]; legs: number[] }[] | null = null;

  /**
   * Frames this body was really drawn in a view (one of its skinned meshes rendered by a camera's main pass: Babylon's
   * mesh `onAfterRenderObservable`, which a shadow map doesn't fire), and the last such draw: its scene frame, the
   * camera (the seat) and the mesh. The pose check counts a hold only over these frames (GPT audit A02: a body masked
   * from the camera, drawn in 0 of 41 frames, was reported held in its bind pose for 30). Watched from the check's
   * first look at the body; nothing is added before.
   */
  private submit: { frames: number; frame: number; camera: string | null; mesh: string | null; watching: boolean } = { frames: 0, frame: -1, camera: null, mesh: null, watching: false };

  /** Frames drawn in a view so far (the pose check takes the difference between its looks), and the last draw. */
  submissions(): { frames: number; frame: number; camera: string | null; mesh: string | null } {
    if (!this.submit.watching) {
      this.submit.watching = true;
      const sub = this.submit;
      for (const m of this.ch.meshes) {
        // (Meshes that render themselves: Babylon's Mesh, not an instance or a bare AbstractMesh.)
        const own = m as unknown as { skeleton?: unknown; onAfterRenderObservable?: { add(f: () => void): unknown } };
        if (!own.skeleton || !own.onAfterRenderObservable) continue;
        own.onAfterRenderObservable.add(() => {
          const f = this.scene.getFrameId();
          if (sub.frame === f) return;
          sub.frame = f;
          sub.frames++;
          sub.camera = this.scene.activeCamera?.name ?? null;
          sub.mesh = m.name;
        });
      }
    }
    const { frames, frame, camera, mesh } = this.submit;
    return { frames, frame, camera, mesh };
  }

  /**
   * Whether the skin as last drawn is the bind pose (the T-pose), from its skin matrices: the upper and lower arms
   * turned as the chest is (and, for `legs`, the thighs and calves as the pelvis), which no clip's pose does. Null:
   * no skeleton or no matrices yet. A few matrix entries per call; the pose check calls it a few times a second.
   */
  drawnBindPose(): { arms: boolean; legs: boolean; invalid?: boolean } | null {
    if (!this.bindProbe) {
      this.bindProbe = [];
      const sks = new Set<Skeleton>();
      for (const m of this.ch.meshes) if (m.skeleton) sks.add(m.skeleton);
      for (const sk of sks) {
        const slot = (name: string): number => {
          const j = this.ch.joints.get(name);
          if (!j) return -1;
          const i = sk.bones.findIndex((b) => b.getTransformNode() === j);
          if (i < 0) return -1;
          const own = (sk.bones[i] as unknown as { _index: number | null })._index;
          return own === null || own === undefined ? i : own;
        };
        const arms = ['spine_03', 'upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r'].map(slot);
        const legs = ['pelvis', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r'].map(slot);
        if (arms[0]! >= 0 && arms.filter((x) => x >= 0).length >= 3) this.bindProbe.push({ sk, arms, legs });
      }
    }
    let out: { arms: boolean; legs: boolean; invalid?: boolean } | null = null;
    for (const p of this.bindProbe) {
      const raw = p.sk as unknown as { _transformMatrices: Float32Array | null; needInitialSkinMatrix: boolean };
      let m: Float32Array | null = raw._transformMatrices;
      if (raw.needInitialSkinMatrix) m = (this.ch.meshes.find((x) => x.skeleton === p.sk) as unknown as { _bonesTransformMatrices?: Float32Array } | undefined)?._bonesTransformMatrices ?? null;
      if (!m) continue;
      // A palette that isn't a pose at all (zero or not-a-number matrices: a skin not yet worked out, a broken one) is
      // told apart from the bind pose: both look "rigid" to the comparison (A02).
      if (!palettePlausible(m, p.arms)) {
        out ??= { arms: false, legs: false, invalid: true };
        continue;
      }
      const arms = rigidAlike(m, p.arms);
      if (arms === null) continue;
      const legs = rigidAlike(m, p.legs) ?? false;
      // Any skeleton of the body drawn so is enough to show (its parts and gear share one, as a rule).
      if (!out || out.invalid || (arms && !out.arms)) out = { arms, legs };
    }
    return out;
  }

  /**
   * Each skeleton of the body for a pose check report: its bones, frames since it was last skinned, and its meshes (shown,
   * their low-detail copies' skeletons the same or not), and whether its drawn matrices are the bind pose.
   */
  skinState(): Record<string, unknown>[] {
    const rid = this.scene.getRenderId();
    const sks = new Set<Skeleton>();
    for (const m of this.ch.meshes) if (m.skeleton) sks.add(m.skeleton);
    return [...sks].map((sk) => {
      const probe = this.bindProbe?.find((p) => p.sk === sk);
      const raw = sk as unknown as { _currentRenderId: number; _transformMatrices: Float32Array | null };
      return {
        name: sk.name,
        bones: sk.bones.length,
        skinnedAgo: rid - raw._currentRenderId,
        bind: probe && raw._transformMatrices ? rigidAlike(raw._transformMatrices, probe.arms) : null,
        meshes: this.ch.meshes
          .filter((m) => m.skeleton === sk)
          .map((m) => ({ name: m.name, on: m.isEnabled() && m.isVisible, lods: ((m as { getLODLevels?: () => { mesh: AbstractMesh | null }[] }).getLODLevels?.() ?? []).map((l) => (l.mesh ? (l.mesh.skeleton === sk ? 'same' : 'other') : 'none')) })),
      };
    });
  }

  /** The animator's state for a pose check report (poseCheck.ts): plain values only. */
  poseState(): Record<string, unknown> {
    const playing: string[] = [];
    for (const [c, g] of this.ch.clips) if (g.isPlaying) playing.push(`${c}:${g.weight.toFixed(2)}`);
    if (this.aimUpper?.isPlaying) playing.push(`aim_upper:${this.aimUpper.weight.toFixed(2)}`);
    return {
      clip: this.current,
      playing,
      dead: this.dead,
      dormant: this.dormant,
      frozen: this.frozenPose,
      gateShut: this.gate.skip,
      smoothing: this.blend.on,
      posed: this.posedOnce,
      poses: this.poseCount,
      armed: this.armed,
      gunShown: !!this.weapon && this.weapon.isEnabled(),
      slept: this.slept.size,
      parked: this.parked.size,
      shelf: this.shelf.size,
      firstPerson: !!this.fp,
    };
  }

  /** The after-clip work of an evaluation: aim pitch and twist on the spine, the reactions, the weapon in the hands. */
  private pose(): void {
    this.unkick();
    const root = this.ch.root;
    freshWorld(root);
    const rootRot = Quaternion.FromRotationMatrix(root.getWorldMatrix().getRotationMatrix());
    const right = Vector3.TransformNormal(Vector3.Right(), Matrix.FromQuaternionToRef(rootRot, new Matrix()));
    const up = Vector3.Up();
    const forward = Vector3.Cross(right, up).normalize();
    // The hips (and with them the legs) turn toward the motion; the spine above turns back by as
    // much (less the long gun's blade), so the shoulders stay square to the aim. Turns are about world axes (worldTurn).
    // Far off (animation LOD's coarse detail) the stride isn't warped: a few pixels of leg.
    if (this.detail !== 'coarse') this.warpStride();
    this.climbUpright();
    const hipTurn = this.twist;
    const hips = this.pelvis;
    const hipsParent = hips?.parent as TransformNode | null | undefined;
    if (hips?.rotationQuaternion && hipsParent && Math.abs(hipTurn) > 1e-4) {
      worldTurn(hipsParent, up, hipTurn).multiplyToRef(hips.rotationQuaternion, hips.rotationQuaternion);
    }
    // Standing still: the clips' bowed knees and splayed feet squared (standLegs.ts; far off, coarse detail, left be).
    const stand = this.detail === 'coarse' || !this.skelRoot ? 0 : this.standWeight() * standShare;
    if (stand > 0.001 && this.standing && !limbPass) limbPassWanted();
    if (stand > 0.001 && this.standing && limbPass) limbPass.standLegs(new SkeletonSpace(this.skelRoot!), this.standing, up, forward, stand);
    // An authored clip holding the upper body (a clip set's shooting walks) has its own torso turn, which isn't the aim
    // pose's: the shoulders are brought back to the aim pose's line (measured from it) by as much as the clip holds.
    const chest = this.chestFix(rootRot, hipTurn);
    // The shoulders also turn toward a third-person aim point off to the side (aimYaw).
    const twist = hipTurn - this.blade - this.aimYaw - chest;
    const tipIn = this.climbW > 0 ? this.climbTip() : 0;
    for (const [i, bone] of this.spine.entries()) {
      const parent = bone.parent as TransformNode | null;
      if (!parent || !bone.rotationQuaternion) continue;
      const share = 1 / this.spine.length;
      // A rolling body tipped forward (roll): the spine takes the tip back, so the shoulders and the gun keep the aim;
      // hunched (crouching on its ball), the low spine bends forward and the chest takes it back (the aim is kept).
      const hunch = i === 0 ? -this.rollLean.hunch : i === this.spine.length - 1 ? this.rollLean.hunch : 0;
      // About the world's right a positive turn tips the top forward: aiming up (and a roll's forward tip) leans back.
      // (A slide's backward tip is taken back the same way, so the gun stays on the aim.)
      const pitch = -((this.pitch * (this.fp ? FP_BODY_PITCH : 1) + this.rollLean.fwd + this.slideTip - tipIn) * share + hunch);
      // Both about world axes (worldTurn): the spine's joint frames are mirrored by the glTF import, and turning
      // about the up axis read through a rotation-only inverse wound the shoulders the same way as the hips (a
      // strafe turned the chest 140 degrees off the aim instead of keeping it square to the gun).
      let q = worldTurn(parent, right, pitch).multiply(worldTurn(parent, up, -twist * share));
      // The lean (peek): the spine rolls about the way the body faces, the top out to that side.
      if (this.leanNow) q = worldTurn(parent, forward, -this.leanNow * LEAN_SPINE_ROLL * share).multiply(q);
      // In place (the joint keeps its own quaternion: see putRot).
      q.multiplyToRef(bone.rotationQuaternion, bone.rotationQuaternion);
    }
    // (On a ladder the neck takes a tipped back back, and more: the face looks up along the rungs, the head stays over the feet.)
    if (this.climbW > 0) {
      this.climbNeck(right, tipIn);
      this.climbHeadIn(up);
    }
    this.applySit(right, up);
    this.hoverFeet(right, up, forward);
    this.swimFeet(up, forward);
    this.applyReactions(right, up, rootRot);
    // A shot's kick (CQ01-RECOIL R2): the upper spine and the right shoulder go back with the gun; the gun's own part is
    // put on it as it is placed (placeWeapon). Not from your own eyes (the view's gun kicks there), not on a gun
    // mounted elsewhere (`external`), not far off (animation LOD's coarse detail: a pixel or two).
    this.kickNow = this.shotKickSize && !this.fp && !this.external && this.detail !== 'coarse' ? this.shotKick.at(performance.now()) : 0;
    if (this.kickNow > 0) this.kickBody(right, up, root.absoluteScaling.x);
    if (this.fp) {
      // Your own body seen from its eyes: the head shrunk away, then the body (bent for the aim) moved under the
      // camera, before the hands go to the gun.
      if (this.fp.shrinkHead) (this.ch.joints.get('neck_01') ?? this.ch.joints.get('Head'))?.scaling.setAll(FP_HIDDEN);
      // Hands a little smaller than life from your own eyes (a life-size hand a forearm from the eye filled the lower right).
      // (A big hand smaller still: fpHandScale, measured once per hand at its own size.)
      for (const arm of this.arms ? [this.arms.r, this.arms.l] : []) arm.hand.scaling.setAll(this.fpHandScaleOf(arm));
      this.fp.place?.();
    }
    // (The perf overlay's `hands`: the rest of the pose is the aim's spine and the reactions.)
    const t0 = perfProbe.on ? performance.now() : 0;
    if (this.climbW > 0) this.climbLimbs(root);
    // (The chest is done and stays: but for a pair of guns, whose shoulders are squared as they are placed.)
    const chestTop = this.weapon2 ? undefined : this.spine[this.spine.length - 1];
    if (chestTop) settledUnder(chestTop, () => this.placeHands(root, rootRot));
    else this.placeHands(root, rootRot);
    if (this.climbW > 0) {
      const slung = this.climbHands();
      this.climbSling(root, rootRot, this.weapon, slung, 1);
      this.climbSling(root, rootRot, this.weapon2, slung, -1);
    }
    if (t0) perfProbe.add(SYS.hands, t0);
  }

  /** The gun placed and the hands closed on it (pose, after the spine's aim). */
  private placeHands(root: TransformNode, rootRot: Quaternion): void {
    if (this.weapon && this.weapon2 && this.grip && this.grip.style !== 'melee' && this.arms && this.skelRoot) this.placePair(root, rootRot, this.weapon, this.weapon2, this.grip, this.arms, new SkeletonSpace(this.skelRoot));
    else if (this.weapon && this.grip && this.arms && this.skelRoot) this.placeWeapon(root, rootRot, this.weapon, this.grip, this.arms, new SkeletonSpace(this.skelRoot));
    else if (this.external && this.arms && this.skelRoot && !this.external.node.isDisposed()) {
      // (The left arm of a pair is this body in a mirror, view.ts `pairRoot`: the gun's right side is then the world's left.)
      viewMirrored = this.external.solo && ((root.parent as TransformNode | null)?.getWorldMatrix().determinant() ?? 1) < 0;
      try {
        this.gripPlaced(this.external.node, this.external.grip, this.arms, new SkeletonSpace(this.skelRoot), root.absoluteScaling.x, this.external.solo);
      } finally {
        viewMirrored = false;
      }
    }
    if (this.shield && this.arms && this.skelRoot && !this.shield.node.isDisposed()) this.placeShield(root, rootRot, this.shield, this.arms.l, new SkeletonSpace(this.skelRoot));
  }

  /**
   * The shield on the left arm (holdShield): held out from the left shoulder, forward and down (SHIELD_HOLD_3P, of the
   * arm's reach), turned a little outward, the face to the aim's front; the left hand solved onto its grip as one gun
   * of a pair is (gripOne, mirrored), the elbow out to the side.
   */
  private placeShield(root: TransformNode, rootRot: Quaternion, shield: { node: TransformNode; hold: WeaponHold }, arm: Arm, space: SkeletonSpace): void {
    this.settleHand(arm);
    const scale = root.absoluteScaling.x;
    // The body's facing with only a little of the aim's pitch: a shield is carried, not aimed.
    const aim = rootRot.multiply(Quaternion.RotationAxis(Vector3.Up(), this.aimYaw)).multiply(Quaternion.RotationAxis(Vector3.Right(), -this.pitch * 0.3));
    freshWorld(arm.upper);
    const shoulder = arm.upper.getAbsolutePosition().clone();
    const reach = armReach(arm.upper, arm.lower, arm.hand, arm.palm);
    const ahead = new Vector3(0, 0, 1).applyRotationQuaternion(aim);
    const up = new Vector3(0, 1, 0).applyRotationQuaternion(aim);
    const right = new Vector3(1, 0, 0).applyRotationQuaternion(aim);
    // Raised (the second trigger, in a match): up and across in front of the chest and face (shieldArm3p).
    const h = this.shieldUp > 0 && shieldArm3p ? shieldArm3p.raised(this.shieldUp) : SHIELD_HOLD_3P;
    const at = shoulder.add(ahead.scale(h.ahead * reach)).add(up.scale(-h.down * reach)).add(right.scale(-h.out * reach));
    const rot = aim.multiply(Quaternion.RotationAxis(Vector3.Up(), -h.turn));
    const g = shield.hold.grip;
    const pos = at.subtract(new Vector3(g[0], g[1], g[2]).scale(scale).applyRotationQuaternion(rot));
    const node = shield.node;
    node.position.copyFrom(Vector3.TransformCoordinates(pos, root.getWorldMatrix().clone().invert()));
    putRot(node, Quaternion.Inverse(rootRot).multiply(rot));
    freshWorld(node);
    const pole = shoulder.add(right.scale(-0.4 * scale)).add(new Vector3(0, -0.3 * scale, 0));
    viewMirrored = true;
    try {
      this.gripOne(space, arm, node, shield.hold, scale, 1, pole);
    } finally {
      viewMirrored = false;
    }
    node.setEnabled(true);
  }

  /**
   * Third-person long gun: where the support hand went on the last full grip (model m): how far it slid back from the
   * support point, how far back the handguard runs (null: the gun's model wasn't measured), the handguard's underside
   * there (model y) and how far it was still out of the arm's reach (the grip page's `__grips.support()`; e2e). In first
   * person `back` is how far it may slide clear of the magazine, the rest not told. A
   * spear's front hand on its shaft too (`back` and `under` null).
   */
  supportHold: { slid: number; back: number | null; under: number | null; short: number } | null = null;

  /** A collarbone's roll this animator last wrote (reachShoulder), and the joint's turn before it. */
  private readonly clavicleRoll = new Map<TransformNode, { wrote: Quaternion; before: Quaternion }>();

  /**
   * Third person: bring a shoulder forward toward `target` (world) by rolling its collarbone, as far as the arm needs
   * to hold it at `reach` and no further than `most` (world m) or SUPPORT_CLAVICLE_MAX, blended by `weight`. A
   * collarbone no clip drives is put back first (the roll would otherwise build up frame on frame).
   */
  private reachShoulder(arm: Arm, target: Vector3, reach: number, most: number, weight: number): void {
    const clav = arm.upper.parent as TransformNode | null;
    const q = clav?.rotationQuaternion;
    if (!clav || !q) return;
    const last = this.clavicleRoll.get(clav);
    if (last && q.equalsWithEpsilon(last.wrote, 1e-6)) q.copyFrom(last.before);
    const before = q.clone();
    const pos = (n: TransformNode) => {
      freshWorld(n);
      return n.getAbsolutePosition().clone();
    };
    const s0 = pos(arm.upper);
    const d = Vector3.Distance(s0, target);
    if (d <= reach || weight <= 0) {
      this.clavicleRoll.delete(clav);
      return;
    }
    const desired = s0.add(target.subtract(s0).normalize().scale(Math.min(d - reach, most)));
    const c = pos(clav);
    const v0 = s0.subtract(c);
    const v1 = desired.subtract(c);
    const axis = Vector3.Cross(v0, v1);
    if (axis.lengthSquared() < 1e-12) return;
    axis.normalize();
    const angle = weight * Math.min(SUPPORT_CLAVICLE_MAX, Math.acos(Math.max(-1, Math.min(1, Vector3.Dot(v0.normalizeToNew(), v1.normalizeToNew())))));
    const turn = (a: number) => {
      this.turnJoint(clav, axis, a);
      freshWorld(clav);
      refreshArm(arm);
    };
    turn(angle);
    // (Joint space is mirrored from the world: when the turn went the wrong way, turn back past the start.)
    if (Vector3.Distance(pos(arm.upper), desired) > Vector3.Distance(s0, desired)) turn(-2 * angle);
    this.clavicleRoll.set(clav, { wrote: q.clone(), before });
  }

  /**
   * Aim the weapon and close the hands on it: the gun points along the aim
   * (from the right palm for pistols, from the shoulder pocket for long guns),
   * two-bone IK brings the palms to the grip and support points, the hands
   * keep their animated orientation and the fingers close. While an action has
   * the hands elsewhere, the weapon rides in the right hand.
   */
  /**
   * The aim's frame for the hands and the gun: the body's, turned by the aim's yaw and pitch. A slide's backward tip
   * (the root tipped back over the feet, SLIDE_TIP) is taken out first, as the spine takes it back: the gun stays on
   * the aim instead of pointing up by the tip.
   */
  private aimFrame(rootRot: Quaternion): Quaternion {
    const base = this.slideTip ? rootRot.multiply(Quaternion.RotationAxis(Vector3.Right(), -this.slideTip)) : rootRot;
    return base.multiply(Quaternion.RotationAxis(Vector3.Up(), this.aimYaw)).multiply(Quaternion.RotationAxis(Vector3.Right(), -this.pitch));
  }

  private placeWeapon(root: TransformNode, rootRot: Quaternion, weapon: TransformNode, grip: WeaponHold, arms: { r: Arm; l: Arm }, space: SkeletonSpace): void {
    // Far off (animation LOD's coarse detail, past ANIM_LOD_NEAR): no arm IK, hand turns or stock fitting. The arms take
    // back the pose of the last full grip relative to the shoulders (which the spine has already bent for the aim), the
    // gun rides in the right hand as that grip held it and the fingers keep their last close. A full grip is worked out
    // when there is none of this weapon yet, and every COARSE_FULL_EVERY evaluations to follow stance and pitch.
    const armsKept = this.armPose;
    if (
      this.detail === 'coarse' &&
      armsKept?.grip === grip &&
      this.inHand.valid &&
      this.ik >= 0.999 &&
      grip.style !== 'melee' &&
      ++this.coarseRun % COARSE_FULL_EVERY !== 0
    ) {
      armsKept.joints.forEach((j, i) => {
        const q = armsKept.rots[i];
        if (q) putRot(j, q);
      });
      this.keepFingers(arms.r);
      if (grip.support) this.keepFingers(arms.l);
      const hand = handFrame(arms.r);
      const scaleC = root.absoluteScaling.x;
      const rotC = hand.rot.multiply(this.inHand.rot);
      const atC = hand.pos.add(this.inHand.pos.scale(scaleC).applyRotationQuaternion(hand.rot));
      weapon.position.copyFrom(Vector3.TransformCoordinates(atC, root.getWorldMatrix().clone().invert()));
      putRot(weapon, Quaternion.Inverse(rootRot).multiply(rotC));
      if (this.unplaced) {
        this.unplaced = false;
        weapon.setEnabled(true);
      }
      return;
    }
    const scale = root.absoluteScaling.x;
    // The gun's own points at its drawn size (HELD_GUN_3P: a held gun drawn a little bigger than its model in third person).
    const gs = scale * heldScaleOf(weapon);
    const aim = this.aimFrame(rootRot);
    const point = (origin: Vector3, rot: Quaternion, p: ModelPoint) => origin.add(new Vector3(p[0], p[1], p[2]).scale(gs).applyRotationQuaternion(rot));
    const pos = (n: TransformNode) => {
      freshWorld(n);
      return n.getAbsolutePosition().clone();
    };

    // A two-handed pistol or revolver in third person is held as first person holds it (holdPistol3p): the grip seated
    // in the shooting palm, the fingers round it, a trigger finger, the support hand round the shooting hand.
    const pistol2 = grip.style === 'pistol' && !!grip.support;
    // A shot's kick (CQ01-RECOIL R2, shotKick3p.ts) on a gun the hands are solved onto (a long gun at the shoulder, a
    // two-handed handgun): its muzzle's rise (the gun's turn, which the hands are also turned onto) and its slide back
    // against the shoulder (world m); kickGun puts them on the gun once it is placed. The aim itself isn't touched.
    const kickSize = this.kickNow > 0 && (pistol2 || (grip.style === 'long' && !!grip.shoulder)) ? this.shotKickSize : null;
    const kicked = kickSize ? aim.multiplyToRef(Quaternion.RotationAxisToRef(KICK_RIGHT, -kickSize.rise * this.kickNow, kickRise), this.kickAim) : aim;
    const kickBack = kickSize ? kickSize.back * SHOT_KICK_3P.slide * this.kickNow * scale : 0;
    // A measured (Meshy) hand turned onto the gun first: where its palm then is places a pistol.
    if (grip.style !== 'melee' && !pistol2 && this.ik > 0) {
      const aimM = Matrix.FromQuaternionToRef(kicked, new Matrix());
      gripHand(space, arms.r, aimM, 'grip', this.ik);
      if (grip.support && arms.l.frame) {
        if (grip.style === 'long' && !grip.foregrip) cupHand(space, arms.l, aimM, this.ik);
        else if (!grip.foregrip) gripHand(space, arms.l, aimM, 'support', this.ik);
      }
      // This look's own turn of each hand about its fingers (the look's `whole.grip`): a hand whose measured frame
      // leaves it standing on its edge on the gun.
      const tune = this.ch.grip;
      if (tune?.rollR) rollHand(space, arms.r, tune.rollR, this.ik);
      if (tune?.rollL && grip.support && !grip.foregrip) rollHand(space, arms.l, tune.rollL, this.ik);
      if (grip.foregrip) fistHand(space, arms.l, aimM, grip.foregrip, this.ik);
    }
    // Where the weapon goes when gripped (world space).
    let gripped: { pos: Vector3; rot: Quaternion } | null = null;
    let support = grip.support;
    /** A one-handed blade's thumb (shieldArm3p.melee), pointed once the fingers have curled. */
    let thumb: Vector3 | undefined;
    // A long gun's handguard underside under the support hand (model y), when the gun's model was measured.
    let guardY: number | null = null;
    /** The hands already on the gun (holdPistol3p). */
    let held3p = false;
    if (grip.style === 'pistol') {
      // The grip point goes to the middle of the hand's width, as in first person (gripPlaced).
      // (This look's own `gripPistol`, GripTune: the gun moved in the shooting hand by this much, third person only.)
      const by = this.ch.grip?.gripPistol;
      const at = by ? [grip.grip[0] + by[0], grip.grip[1] + by[1], grip.grip[2] + by[2]] : grip.grip;
      // This body's own pistol hold (the look's `whole.holdPistol`): the shooting hand moved from where the clips put
      // it, along the aim, lower and out (negative: in toward the middle), for a build too wide for its support hand
      // to reach across to the gun (Puddles Ironbill's round mech). The elbow keeps the clip's bend plane.
      const ownP = this.ch.holdPistol;
      if (ownP && this.ik > 0) {
        const barrel = new Vector3(0, 0, 1).applyRotationQuaternion(aim);
        const side = Vector3.Cross(new Vector3(0, 1, 0), barrel);
        if (Vector3.Dot(side, pos(arms.r.upper).subtract(pos(arms.l.upper))) < 0) side.scaleInPlace(-1);
        if (side.lengthSquared() > 1e-8) side.normalize();
        const palm = palmWorld(arms.r);
        const shoulder = pos(arms.r.upper);
        const elbow = pos(arms.r.lower);
        const pole = elbow.add(elbow.subtract(shoulder.add(palm).scale(0.5)));
        const target = palm
          .add(barrel.scale((ownP.forward ?? 0) * scale))
          .add(new Vector3(0, -1, 0).applyRotationQuaternion(aim).scale((ownP.down ?? 0) * scale))
          .add(side.scale((ownP.out ?? 0) * scale));
        solveArm(space, arms.r, target, pole, this.ik);
      }
      // (A two-handed hold's grip goes where the clip's palm is, the hand not yet turned onto it: holdPistol3p seats it.)
      // (Its hands are set by their own measured knuckles, as in first person: the look's fitted `gripPistol` and
      // `supportPistol` (content/grip-fit.json) moved the hands toward the clips' old hold, so they are not read there.)
      let from = pistol2 ? palmWorld(arms.r) : palmWorld(arms.r).add(knuckleLine(arms.r));
      if (pistol2 && this.ik > 0 && PISTOL.armsHang) from = this.handsLowered(arms.r, from, aim);
      const pt = pistol2 ? palmAnchor(grip) : at;
      gripped = { rot: aim, pos: from.subtract(new Vector3(pt[0]!, pt[1]!, pt[2]!).scale(gs).applyRotationQuaternion(aim)) };
      // (A two-handed handgun flips about the shooting palm.)
      if (kickSize) this.kickGun(gripped, pt, gs, kicked, kickBack);
      if (pistol2 && this.ik > 0) {
        this.holdPistol3p(space, arms, grip, gripped, palmAnchor(grip), grip.support!, gs, this.ik, scale);
        held3p = true;
      }
    } else if (grip.style === 'melee' && !this.weapon2 && shieldArm3p) {
      // A melee weapon in its guard (shieldArm3p; owner 2026-11-30, "Melee weapons held like guns"): a one-handed blade
      // or axe in the right hand at the side, blade up; a spear (a hold with a `support`) two-handed and low, the left
      // hand forward on the shaft. Beside a shield the shield arm is the left: the blade lower, the spear one-handed.
      // Carried, not aimed: the body's facing with only a little of the aim's pitch.
      const facing = rootRot.multiply(Quaternion.RotationAxis(Vector3.Up(), this.aimYaw)).multiply(Quaternion.RotationAxis(Vector3.Right(), -this.pitch * 0.3));
      // (The hold itself in shieldArm3p, loaded with the holds: kept out of the menu's first JS, docs/LOADING.md.)
      const held = shieldArm3p.melee(space, arms.r, arms.l, pos(arms.r.upper), pos(arms.l.upper), grip, facing, scale, this.ik, !!this.shield, this.weapon, this.ch.look, this.haftSwing());
      ({ gripped, thumb } = held);
      if (!held.support) support = undefined;
      else if (held.slides) {
        // A spear's front hand takes the shaft as it takes a long gun's handguard: its shoulder comes forward, then the
        // hand slides back along the shaft as far as the arm still needs.
        const at = point(gripped.pos, gripped.rot, grip.support!);
        const reachL = armReach(arms.l.upper, arms.l.lower, arms.l.hand, arms.l.palm) * SUPPORT_BEND;
        this.reachShoulder(arms.l, at, reachL, SUPPORT_SHOULDER_REACH * scale, this.ik);
        const shoulderL = pos(arms.l.upper);
        const room = Math.max(0, grip.support![2] - grip.grip[2] - SUPPORT_MIN_AHEAD);
        const slid = shieldArm3p.slideBack(shoulderL, at, new Vector3(0, 0, 1).applyRotationQuaternion(gripped.rot), reachL, room, scale);
        support = [grip.support![0], grip.support![1], grip.support![2] - slid];
        this.supportHold = { slid, back: null, under: null, short: Math.max(0, Vector3.Distance(shoulderL, point(gripped.pos, gripped.rot, support)) - reachL) / scale };
        // (Turned once the shoulder is where it stays.)
        if (grip.haft) this.haftHand(space, arms.l, Matrix.FromQuaternionToRef(gripped.rot, new Matrix()), 'l', this.ik);
      }
    } else if (grip.style === 'long' && grip.shoulder) {
      const shoulder = pos(arms.r.upper);
      const inward = pos(this.spine[this.spine.length - 1]!).subtract(shoulder);
      inward.y = 0;
      // The stock sits just inside the shoulder joint, a little in front and below.
      const pocket = shoulder.add(inward.normalize().scale(POCKET_IN * scale)).add(new Vector3(0, -0.03, 0.05).scale(scale).applyRotationQuaternion(aim));
      // Out along the barrel onto the body's own surface: armour or a big chest stands well in front of the joint.
      // Measured once the body is fully in its aim (the chest turned across the gun), so the surface ahead of the shoulder is the one the barrel crosses.
      // One character's measurement a frame (animLod.ts torsoMeasures): a crowd settles into its aim together at a match's
      // start, and each measurement skins the torso on the CPU; the others wait a frame or two with the stock unfitted.
      if (this.torso === undefined && this.ik >= 0.999 && Math.abs(this.blade - longGunBlade(grip)) < 0.01 && torsoMeasures.take(this.scene.getFrameId())) this.torso = TorsoSurface.measure(this.ch, this.torsoLook);
      const barrel = new Vector3(0, 0, 1).applyRotationQuaternion(aim);
      const on = (p: ModelPoint) => point(pocket, aim, [p[0] - grip.shoulder![0], p[1] - grip.shoulder![1], p[2] - grip.shoulder![2]]);
      // Short arms (an otter's) hold the handguard nearer the grip rather than pull the gun back into the body.
      const slid = (shift: number): ModelPoint => [grip.support![0], grip.support![1], grip.support![2] - shift];
      const room = grip.support ? Math.max(0, grip.support[2] - grip.grip[2] - SUPPORT_MIN_AHEAD) : 0;
      const reach = (arm: Arm, p: ModelPoint) => reachAlong(pos(arm.upper), on(p), barrel, armReach(arm.upper, arm.lower, arm.hand, arm.palm));
      // ...but no further than the hands still reach their points on the gun (the support hand slid back as far as it goes).
      const clearOut = () => {
        const clear = Math.max(0, (this.torso?.clearance(pocket, barrel, STOCK_RADIUS * scale, 0.01 * scale) ?? 0) - STOCK_SINK * scale);
        const push = clear > 0 ? Math.min(clear, reach(arms.r, grip.grip), grip.support ? reach(arms.l, slid(room)) : clear) : 0;
        pocket.addInPlace(barrel.scale(push));
        return clear - push;
      };
      // (Through a shot's kick the stock keeps its fit against the body and goes back with the shoulder: the chest's
      // clearance goes in steps as the skin's vertices come into the stock's line, and the kick's shoulder roll stepped
      // the gun 1-2 cm out and back again, forward of where it was at the kick's peak.)
      const fit = this.stockKept;
      const fitKept = !!kickSize && fit.grip === grip;
      if (fitKept) pocket.addInPlace(fit.by.applyRotationQuaternionToRef(aim, stockFrom));
      else stockFrom.copyFrom(pocket);
      const buried = fitKept ? 0 : clearOut();
      if (buried > TUCK_FROM * scale) {
        // Arms too short to hold it clear of a deep chest: the stock tucks out past the shoulder and a little lower,
        // by as much as it was still in (past a few centimetres a cheek weld hides), then out along the barrel again.
        const out = pos(arms.r.upper).subtract(pos(arms.l.upper));
        out.y = 0;
        const tuck = Math.min(buried - TUCK_FROM * scale, TUCK_MAX * scale);
        pocket.addInPlace(out.normalize().scale(tuck)).addInPlace(new Vector3(0, -0.4 * tuck, 0));
        clearOut();
      }
      if (!fitKept) {
        fit.grip = grip;
        pocket.subtractToRef(stockFrom, fit.by).applyRotationQuaternionInPlace(Quaternion.InverseToRef(aim, stockInv));
      }
      // The barrel's line clears the head: a big helmet or a short neck (Capt. Nova's) put the head's joint within a
      // few centimetres of it, the gun at the face from the side. The stock drops (away from the head, square to the
      // barrel) until it clears; a centimetre or two at the shoulder doesn't show.
      const head = this.ch.joints.get('Head');
      if (head) {
        const rel = pos(head).subtract(pocket);
        const off = rel.subtract(barrel.scale(Vector3.Dot(rel, barrel)));
        const short = HEAD_CLEAR * scale - off.length();
        if (short > 0 && off.lengthSquared() > 1e-10) pocket.subtractInPlace(off.normalize().scale(Math.min(short, HEAD_CLEAR_MOST * scale)));
      }
      // This body's own hold (the look's `whole.hold`): along the barrel, lower and out to the side, for a build whose
      // head sits where everyone's stock goes (Bandit's, low between broad shoulders, his snout over the gun).
      const own = this.ch.hold;
      if (own) {
        // Out: level and square to the barrel, toward the gun shoulder's side (beside a long snout rather than under it).
        const side = Vector3.Cross(new Vector3(0, 1, 0), barrel);
        if (Vector3.Dot(side, pos(arms.r.upper).subtract(pos(arms.l.upper))) < 0) side.scaleInPlace(-1);
        if (side.lengthSquared() > 1e-8) side.normalize();
        pocket
          .addInPlace(barrel.scale((own.forward ?? 0) * scale))
          .addInPlace(new Vector3(0, -1, 0).applyRotationQuaternion(aim).scale((own.down ?? 0) * scale))
          .addInPlace(side.scale((own.out ?? 0) * scale));
      }
      if (grip.support) {
        // The support shoulder comes forward toward the handguard first (its collarbone rolled), then the hand slides
        // back along the handguard only as far as the arm still needs (short arms), never behind SUPPORT_MIN_AHEAD.
        // The slide stays on the handguard (as far back as its underside runs on at its height, measured off the gun);
        // a gun still out of reach there comes back into the shoulder, the stock deeper, by up to STOCK_PULL_MOST.
        const reachL = armReach(arms.l.upper, arms.l.lower, arms.l.hand, arms.l.palm) * SUPPORT_BEND;
        const pull = grip.foregrip ? STOCK_PULL_HANDLE : STOCK_PULL_MOST;
        this.reachShoulder(arms.l, on(grip.support), reachL, (grip.foregrip ? SUPPORT_HANDLE_REACH : SUPPORT_SHOULDER_REACH) * scale, this.ik);
        // (A front handle is held where it is: the hand doesn't slide off it, the gun comes back into the shoulder.)
        const guard = grip.foregrip ? null : guardOf(weapon, grip, grip.grip[2] + SUPPORT_MIN_AHEAD);
        const most = grip.foregrip ? 0 : guard ? Math.min(room, guard.back) : room;
        const shoulderL = pos(arms.l.upper);
        let shift = Math.min(most, guard?.from ?? 0);
        // (Through a shot's kick the hand stays where it was on the handguard: the slide goes in centimetre steps, and
        // the kick's few centimetres of shoulder and gun stepped it a centimetre along the gun and back each shot.)
        const kept = this.slideKept;
        if (kickSize && kept.grip === grip) shift = Math.max(shift, Math.min(most, kept.shift));
        else {
          // (First only as far as the whole hand stays clear of the magazine; on toward it when the gun, pulled back
          // into the shoulder as far as it goes, would still be out of reach.)
          const clear = guard ? Math.min(most, Math.max(shift, guard.clear)) : most;
          const away = () => Vector3.Distance(shoulderL, on(slid(shift)));
          while (shift < clear && away() > reachL) shift = Math.min(clear, shift + 0.01);
          while (shift < most && away() > reachL + pull * scale) shift = Math.min(most, shift + 0.01);
          kept.grip = grip;
          kept.shift = shift;
        }
        const short = Vector3.Distance(shoulderL, on(slid(shift))) - reachL;
        // (A fist on a handle stands the hand square to the arm, so its wrist is what has to get there: an arm whose palm
        // seemed to reach left the Axolotl's fist 6 cm beside the Submachine Gun's handle; lane B, 2026-12-30. The hand is
        // turned again first: the collarbone's roll carried it off.)
        const post = grip.foregrip;
        let drawn = Math.max(0, short);
        if (post) {
          const kickM = Matrix.FromQuaternionToRef(kicked, new Matrix());
          fistHand(space, arms.l, kickM, post, this.ik);
          const by = gunAxes(kickM);
          const palmTo = fistPalm(arms.l, post, (d) => on(grip.support!).add(by.right.scale(d[0]! * gs)).add(by.up.scale(d[1]! * gs)).add(by.ahead.scale(d[2]! * gs)), scale);
          const wristTo = palmTo.subtract(palmWorld(arms.l).subtract(pos(arms.l.hand)));
          const lower = pos(arms.l.lower);
          const reach = (Vector3.Distance(shoulderL, lower) + Vector3.Distance(lower, pos(arms.l.hand))) * HANDLE_STRAIGHT;
          // (Arms shorter than the chest is wide don't get there however far back the gun comes: it comes in toward them.)
          const to = wristTo.subtract(shoulderL);
          const beside = to.subtract(barrel.scale(Vector3.Dot(to, barrel)));
          const inBy = Math.min(beside.length() - reach * HANDLE_BESIDE, STOCK_IN_HANDLE * scale);
          if (inBy > 0) {
            const by = beside.normalize().scale(-inBy);
            pocket.addInPlace(by);
            wristTo.addInPlace(by);
          }
          drawn = Math.max(0, Vector3.Distance(shoulderL, on(slid(shift))) - reachL, backToReach(shoulderL, wristTo, barrel, reach));
        }
        if (drawn > 0) pocket.subtractInPlace(barrel.scale(Math.min(drawn, pull * scale)));
        support = slid(shift);
        if (guard) guardY = guard.at(shift);
        this.supportHold = { slid: shift, back: guard?.back ?? null, under: guardY, short: Math.max(0, drawn - pull * scale) / scale };
      }
      gripped = { rot: aim, pos: pocket.subtract(new Vector3(...grip.shoulder).scale(gs).applyRotationQuaternion(aim)) };
      // (A long gun's muzzle rises about the stock in the shoulder's pocket.)
      if (kickSize) this.kickGun(gripped, grip.shoulder, gs, kicked, kickBack);
    }

    const w = gripped ? this.ik : 0;
    if (gripped && w > 0 && !held3p) {
      const outward = pos(arms.r.upper).subtract(pos(arms.l.upper)).normalize();
      const down = new Vector3(0, -1, 0);
      // This look's own hands and arms (the look's `whole.grip`, GripTune); nothing moves for a look without one.
      const tune = this.ch.grip;
      const shift = (p: ModelPoint, by: readonly [number, number, number] | undefined): ModelPoint => (by ? [p[0] + by[0], p[1] + by[1], p[2] + by[2]] : p);
      const gripAt = grip.style === 'long' ? shift(grip.grip, tune?.gripLong) : grip.grip;
      if (support && !grip.foregrip) support = shift(support, grip.style === 'long' ? tune?.supportLong : tune?.supportPistol);
      if (grip.style === 'long') {
        const pole = pos(arms.r.upper)
          .add(outward.scale(ELBOW_POLE_OUT + (tune?.elbowOut ?? 0) * scale))
          .add(down.scale((standShare > 0 ? ELBOW_POLE_DOWN : ELBOW_POLE_DOWN_BEFORE) + (tune?.elbowDown ?? 0) * scale));
        solveArm(space, arms.r, palmOnGrip(arms.r, point(gripped.pos, gripped.rot, gripAt), scale), pole, w);
      }
      this.curl(space, arms.r, w * (tune?.curlR ?? 1), () => point(gripped!.pos, gripped!.rot, gripAt));
      // A long gun's shooting thumb over the grip and along its far side (the clips stood it up off the hand: a
      // thumbs-up beside the gun).
      if (grip.style === 'long') pointThumb(space, arms.r, gunDir(gunAxes(Matrix.FromQuaternionToRef(gripped.rot, new Matrix())), LONG_THUMB), w);
      // A one-handed blade's fist: the thumb over the front of the fingers (meleeFist), as in first person.
      else if (thumb) pointThumb(space, arms.r, thumb, w);
      if (support) {
        // A long gun's support palm lies on the handguard's underside (measured off the gun below its support point),
        // the hand half its thickness below it, fingers up round the guard.
        // (This look's own `supportLong` still moves it: its height corrects how the hand's model was measured.)
        const post = grip.foregrip;
        const by = gunAxes(Matrix.FromQuaternionToRef(gripped.rot, new Matrix()));
        const offGun = (d: readonly number[]) =>
          point(gripped!.pos, gripped!.rot, support!).add(by.right.scale(d[0]! * gs)).add(by.up.scale(d[1]! * gs)).add(by.ahead.scale(d[2]! * gs));
        const supportPalm = post
          ? fistPalm(arms.l, post, offGun, scale)
          : guardY === null
            ? palmOnGrip(arms.l, point(gripped.pos, gripped.rot, support), scale, grip.style === 'long')
            : palmUnder(arms.l, point(gripped.pos, gripped.rot, [support[0], guardY + (tune?.supportLong?.[1] ?? 0), support[2]]), scale);
        const elbowL = pos(arms.l.upper).subtract(outward.scale(0.1)).add(down.scale(0.4));
        const eased = post ? fistArm(space, arms.l, by, post, offGun, scale, supportPalm, elbowL, w) : FIST_SQUARE;
        if (!post) solveArm(space, arms.l, supportPalm, elbowL, w);
        if (grip.style === 'long') shareTwist(arms.l, w);
        const at = support;
        if (post) {
          this.curl(space, arms.l, w * (tune?.curlL ?? 1), () => point(gripped!.pos, gripped!.rot, at), () => fistWrap(post, by, offGun, eased));
          pointThumb(space, arms.l, gunDir(by, spun(FIST.thumb, eased.spin)), w);
        } else {
          this.curl(space, arms.l, w * supportCurl(grip) * (tune?.curlL ?? 1), () => point(gripped!.pos, gripped!.rot, at));
          if (grip.haft) pointThumb(space, arms.l, haftFist(by, 'l').thumb, w);
        }
      }
    }

    // The weapon follows the right hand while the hands are off it.
    const hand = handFrame(arms.r);
    if (gripped && w >= 0.999) {
      const inv = Quaternion.Inverse(hand.rot);
      this.inHand.rot = inv.multiply(gripped.rot);
      this.inHand.pos = gripped.pos.subtract(hand.pos).scale(1 / scale).applyRotationQuaternion(inv);
      this.inHand.valid = true;
    } else if (!this.inHand.valid) {
      // Never gripped yet (a knife, or an action from the start): at the palm, pointing along the aim.
      const inv = Quaternion.Inverse(hand.rot);
      this.inHand.rot = inv.multiply(aim);
      this.inHand.pos = palmWorld(arms.r).subtract(hand.pos).scale(1 / scale).applyRotationQuaternion(inv).subtract(new Vector3(...grip.grip).scale(gs / scale).applyRotationQuaternion(this.inHand.rot));
      this.inHand.valid = true;
    }
    if (!gripped) this.curl(space, arms.r, 1);
    // The arms' pose of this full grip, for the coarse detail far off (never a pose that isn't numbers: it is put back
    // on every coarse evaluation after).
    const clavL = support && (grip.style === 'long' || held3p) ? (arms.l.upper.parent as TransformNode | null) : null;
    const armJoints = [arms.r.upper, arms.r.lower, arms.r.hand, ...(support ? [arms.l.upper, arms.l.lower, arms.l.hand] : []), ...(clavL?.rotationQuaternion ? [clavL] : [])];
    // (Not a pose in the middle of a shot's kick while there is one of this grip to keep.)
    if (gripped && w >= 0.999 && armJoints.every((j) => finiteQuat(j.rotationQuaternion)) && !(kickSize && this.armPose?.grip === grip)) {
      const joints = armJoints;
      const kept = this.armPose?.joints.length === joints.length ? this.armPose : { grip, joints, rots: joints.map(() => new Quaternion()) };
      kept.grip = grip;
      kept.joints = joints;
      joints.forEach((j, i) => kept.rots[i]!.copyFrom(j.rotationQuaternion ?? Quaternion.Identity()));
      this.armPose = kept;
    }
    const carried = { rot: hand.rot.multiply(this.inHand.rot), pos: hand.pos.add(this.inHand.pos.scale(scale).applyRotationQuaternion(hand.rot)) };
    const at = gripped ? Vector3.Lerp(carried.pos, gripped.pos, w) : carried.pos;
    const rot = gripped ? Quaternion.Slerp(carried.rot, gripped.rot, w) : carried.rot;

    // Into the root's space.
    weapon.position.copyFrom(Vector3.TransformCoordinates(at, root.getWorldMatrix().clone().invert()));
    putRot(weapon, Quaternion.Inverse(rootRot).multiply(rot));
    if (this.unplaced) {
      this.unplaced = false;
      weapon.setEnabled(true);
    }
  }

  /**
   * A pair in third person (dual wielding, step 4): each gun held in one hand out in front at the aim, the right gun
   * by the right hand and the second by the left, each the mirror of the other (pairView.ts pairHold3p: where a grip
   * goes from its shoulder, by the arm's reach). Both arms are solved onto their grips and the hands closed on them
   * as first person's one-gun-a-hand hold does (gripOne), the left hand worked out in a mirror (`viewMirrored`: the
   * gun's right side is the hand's far side). The second gun comes up from its lowered place as `pair.up` rises, and
   * a gun being reloaded dips toward the chest, tipped up (`pair.dipR`, `pair.dipL`). While an action has the hands
   * elsewhere (`ik` < 1) each gun rides in its hand.
   */
  private placePair(root: TransformNode, rootRot: Quaternion, weapon: TransformNode, weapon2: TransformNode, grip: WeaponHold, arms: { r: Arm; l: Arm }, space: SkeletonSpace): void {
    this.settleHand(arms.r);
    this.settleHand(arms.l);
    const scale = root.absoluteScaling.x;
    const aim = this.aimFrame(rootRot);
    const pos = (n: TransformNode) => {
      freshWorld(n);
      return n.getAbsolutePosition().clone();
    };
    const toRoot = root.getWorldMatrix().clone().invert();
    const invRoot = Quaternion.Inverse(rootRot);
    const ahead = new Vector3(0, 0, 1).applyRotationQuaternion(aim);
    const upA = new Vector3(0, 1, 0).applyRotationQuaternion(aim);
    const rightA = new Vector3(1, 0, 0).applyRotationQuaternion(aim);
    // Square the shoulders to the aim: the aim clip (a long gun's pose) holds the chest turned, the left shoulder
    // forward; with a gun in each hand that put the left gun ahead of the right and both off to one side.
    this.squareShoulders(arms, rightA);
    const outward = pos(arms.r.upper).subtract(pos(arms.l.upper)).normalize();
    const w = this.ik;
    const sides = [
      { arm: arms.r, gun: weapon, side: 1 as const, dip: this.pair.dipR, kept: this.inHands.r },
      { arm: arms.l, gun: weapon2, side: -1 as const, dip: Math.max(this.pair.dipL, 1 - this.pair.up), kept: this.inHands.l },
    ];
    for (const { arm, gun, side, dip, kept } of sides) {
      const shoulder = pos(arm.upper);
      const reach = armReach(arm.upper, arm.lower, arm.hand, arm.palm);
      const h = pairHold3p(dip);
      // Where the grip goes (world), and the gun turned with the aim (tipped up and rolled outward by a dip).
      const at = shoulder.add(ahead.scale(h.ahead * reach)).add(upA.scale(-h.down * reach)).add(rightA.scale(side * h.out * reach));
      const rot = aim.multiply(Quaternion.RotationAxis(Vector3.Forward(), -side * h.roll)).multiply(Quaternion.RotationAxis(Vector3.Right(), -h.pitch));
      const gripped = { rot, pos: at.subtract(new Vector3(grip.grip[0], grip.grip[1], grip.grip[2]).scale(scale * heldScaleOf(gun)).applyRotationQuaternion(rot)) };
      gun.position.copyFrom(Vector3.TransformCoordinates(gripped.pos, toRoot));
      putRot(gun, invRoot.multiply(gripped.rot));
      freshWorld(gun);
      if (w > 0) {
        const pole = shoulder.add(outward.scale(side * 0.35 * scale)).add(new Vector3(0, -0.3 * scale, 0));
        viewMirrored = side < 0;
        try {
          this.gripOne(space, arm, gun, grip, scale, w, pole);
        } finally {
          viewMirrored = false;
        }
      }
      // The gun rides in its hand while the hands are off (an action), from where the last full grip had it.
      const hand = handFrame(arm);
      if (w >= 0.999) {
        const inv = Quaternion.Inverse(hand.rot);
        kept.rot = inv.multiply(gripped.rot);
        kept.pos = gripped.pos.subtract(hand.pos).scale(1 / scale).applyRotationQuaternion(inv);
        kept.valid = true;
      }
      if (w < 0.999 && kept.valid) {
        const carried = { rot: hand.rot.multiply(kept.rot), pos: hand.pos.add(kept.pos.scale(scale).applyRotationQuaternion(hand.rot)) };
        gun.position.copyFrom(Vector3.TransformCoordinates(Vector3.Lerp(carried.pos, gripped.pos, w), toRoot));
        putRot(gun, invRoot.multiply(Quaternion.Slerp(carried.rot, gripped.rot, w)));
      }
    }
    if (this.unplaced) {
      this.unplaced = false;
      weapon.setEnabled(true);
    }
    if (this.unplaced2) {
      this.unplaced2 = false;
      weapon2.setEnabled(true);
    }
  }

  /**
   * Turn the chest (the top of the spine, about the up axis) until the shoulder line runs square to the aim (`right`:
   * the aim's right in the world), for a pair. The turn's sense is checked against the result (the joints' frames are
   * mirrored by the import), as the first-person collarbones are.
   */
  private squareShoulders(arms: { r: Arm; l: Arm }, right: Vector3): void {
    const top = this.spine[this.spine.length - 1];
    const parent = top?.parent as TransformNode | null | undefined;
    if (!top?.rotationQuaternion || !parent) return;
    const flatRight = new Vector3(right.x, 0, right.z);
    if (flatRight.lengthSquared() < 1e-8) return;
    flatRight.normalize();
    const refresh = () => {
      freshWorld(top);
      for (const arm of [arms.r, arms.l]) {
        const clav = arm.upper.parent as TransformNode | null;
        if (clav) freshWorld(clav);
        refreshArm(arm);
      }
    };
    const off = () => {
      const line = arms.r.upper.getAbsolutePosition().subtract(arms.l.upper.getAbsolutePosition());
      line.y = 0;
      if (line.lengthSquared() < 1e-8) return 0;
      line.normalize();
      return Math.atan2(Vector3.Cross(line, flatRight).y, Vector3.Dot(line, flatRight));
    };
    refresh();
    const before = off();
    if (Math.abs(before) < 0.01) return;
    worldTurn(parent, Vector3.Up(), before).multiplyToRef(top.rotationQuaternion, top.rotationQuaternion);
    refresh();
    if (Math.abs(off()) > Math.abs(before)) {
      worldTurn(parent, Vector3.Up(), -2 * before).multiplyToRef(top.rotationQuaternion, top.rotationQuaternion);
      refresh();
    }
  }

  /**
   * One hand onto one gun of a pair (as gripPlaced holds a gun in first person, `solo`): the hand turned onto the
   * grip, a pistol's knuckles down its raked grip, the arm solved so the palm is there (the elbow toward `pole`), the
   * fingers closed round it and the thumb laid along the frame. The caller sets `viewMirrored` for the left hand.
   */
  private gripOne(space: SkeletonSpace, arm: Arm, weapon: TransformNode, grip: WeaponHold, scale: number, w: number, pole: Vector3): void {
    const world = weapon.getWorldMatrix();
    const point = (p: ModelPoint) => Vector3.TransformCoordinates(new Vector3(p[0], p[1], p[2]), world);
    gripHand(space, arm, world, 'grip', w, true);
    const pistol = grip.style === 'pistol';
    const gun = gunAxes(world);
    if (pistol) alignKnuckles(space, arm, rakedLine(gun, grip.rake ?? PISTOL.rake), w);
    const unit = Vector3.TransformNormal(new Vector3(0, 0, 1), world).length();
    const off = (p: ModelPoint, by: readonly number[]) =>
      point(p).add(gun.right.scale(by[0]! * unit)).add(gun.up.scale(by[1]! * unit)).add(gun.ahead.scale(by[2]! * unit));
    let gripAt = palmOnGrip(arm, point(grip.grip), scale);
    if (pistol) {
      const lead = Math.max(0, handLength(arm) / unit - PISTOL.handRef) * PISTOL.handLead;
      gripAt = seated(arm, gripAt, off(grip.grip, [PISTOL.knuckles[0]!, PISTOL.knuckles[1]!, PISTOL.knuckles[2]! + lead]));
    }
    solveArm(space, arm, gripAt, pole, w);
    const side = arm === this.arms?.l ? 'l' : 'r';
    this.unTorn(pistol, arm, side, () => {
      closeHand(space, arm, w, point(grip.grip), pistol ? { at: off(grip.grip, PISTOL.wrap), out: gun.right.scale(-1), front: { at: off(grip.grip, PISTOL.wrapFront), dir: gun.ahead } } : undefined);
      if (pistol) pointThumb(space, arm, gunDir(gun, PISTOL.thumbR), w);
    });
    if (pistol && grip.support && arm.fingers[0]) this.unTorn(true, arm, side, () => layChain(space, arm.fingers[0]!, gunDir(gun, PISTOL.triggerFinger), w), this.withMiddle(arm));
  }

  /**
   * A two-handed pistol or revolver in third person and on Character Select, held as first person holds it (gripPlaced,
   * PISTOL): the gun is placed where the clip's shooting palm is, then each hand is turned onto it (the shooting palm
   * in against the grip, the support hand round it from the left), its knuckle line down the raked grip, set by its
   * knuckles at the front strap and brought there by the arm IK; the fingers close round the grip's far side, the
   * index lies along the frame as a trigger finger, the thumbs along the frame, and the support fingers close round
   * the shooting hand's. Until 2026-12-09 third person kept the clips' hold: the shooting hand turned with its fingers
   * straight ahead along the barrel and the gun set on its palm, the fingers a share of the way closed, so the grip
   * stood on a flat hand ahead of the fingers, both hands clasped under the gun (owner, 2026-12-08: Patton's Heavy
   * Revolver, the pirate's pistol on Character Select). The skin guard (skinGuard.ts) runs only on a body shown close
   * (`closeUp`: Character Select, the grip page). The fingers are closed afresh every FINGERS_FULL_EVERY-th evaluation
   * and kept between (closeKept), so a crowd's hands cost what the clips' hold did. The look's fitted `gripPistol` and
   * `supportPistol` and its hand rolls are not read: the hands are set by their own measured knuckles, as in first person.
   */
  private holdPistol3p(space: SkeletonSpace, arms: { r: Arm; l: Arm }, grip: WeaponHold, gripped: { pos: Vector3; rot: Quaternion }, at: ModelPoint, support: ModelPoint, scale: number, w: number, body = scale): void {
    this.settleHand(arms.r);
    this.settleHand(arms.l);
    const world = Matrix.Compose(new Vector3(scale, scale, scale), gripped.rot, gripped.pos);
    const point = (p: ModelPoint) => Vector3.TransformCoordinates(new Vector3(p[0], p[1], p[2]), world);
    const gun = gunAxes(world);
    const off = (p: ModelPoint, by: readonly number[]) =>
      point(p).add(gun.right.scale(by[0]! * scale)).add(gun.up.scale(by[1]! * scale)).add(gun.ahead.scale(by[2]! * scale));
    const pos = (n: TransformNode) => {
      freshWorld(n);
      return n.getAbsolutePosition().clone();
    };
    gripHand(space, arms.r, world, 'grip', w, true);
    gripHand(space, arms.l, world, 'cup', w, true);
    const rake = grip.rake ?? PISTOL.rake;
    const strap = grip.strap;
    const trigger = grip.trigger;
    // The shooting hand's marks on its skin (handProbe.handMarks), or its joints where it has no skin to read.
    const marks = strap && trigger ? handMarks(this.ch.meshes, (n) => this.ch.joints.get(n), 'r') : null;
    const mark = (i: number) => (marks ? markAt(marks, i) : jointMark(arms.r, i));
    if (strap && trigger) alignLine(space, arms.r, mark(MARK.littleRoot).subtract(mark(MARK.indexRoot)), rakedLine(gun, rake), w);
    else alignKnuckles(space, arms.r, rakedLine(gun, rake), w);
    // (By the gun's points the support knuckles run with the grip's front strap, `strapCant`: canted 18° further, the
    // index knuckle stood ahead of the trigger guard and the fingers ran out ahead under it.)
    alignKnuckles(space, arms.l, rakedLine(gun, rake + (strap && trigger && PISTOL.strapSupport ? PISTOL.strapCant : PISTOL.supportCant)), w);
    let gripAt = palmOnGrip(arms.r, point(at), scale);
    if (strap && trigger) {
      // By the gun's own points (2026-12-09): the index finger's knuckle (its skin's root mark, handProbe.handMarks) on the frame's
      // right just under the trigger's height, up the grip's raked front strap from under the guard, so the middle,
      // ring and little fingers wrap the strap below the guard and the index reaches the trigger. Seated by the
      // joints' knuckles round the grip's middle point instead, a hand whose skinned fingers lie off its joints
      // (George S. Patton's, the pirate's) hung its fingers under the grip, the guard a hand ahead (owner, 2026-12-09).
      const a = (rake * Math.PI) / 180;
      const k = (trigger[1] - PISTOL.indexBelow - strap[1]) / Math.cos(a);
      const knuckleAt: ModelPoint = [strap[0], strap[1] + k * Math.cos(a), strap[2] + k * Math.sin(a)];
      // ...and its web toward the backstrap's top (`web`): the hand moved by the two's mean miss (`webShare` of it the web's).
      const web = grip.web;
      // (Not a hand whose skinned index finger closes with the others, Patton's: it reaches the trigger only from the strap.)
      const share = web && (!marks || marks.indexOwn) ? PISTOL.webShare : 0;
      const ref = () => Vector3.Lerp(mark(MARK.indexRoot), mark(MARK.web), share);
      const goal = (by: number) => Vector3.Lerp(off(knuckleAt, [by, 0, PISTOL.strapAhead]), web ? off(web, [by, 0, 0]) : Vector3.Zero(), share);
      gripAt = seated(arms.r, gripAt, goal(0), false, ref);
      gripAt = seated(arms.r, gripAt, goal(PISTOL.knucklesOut), true, ref);
    } else {
      const lead = Math.max(0, handLength(arms.r) / body - PISTOL.handRef) * PISTOL.handLead;
      gripAt = seated(arms.r, gripAt, off(at, [PISTOL.knuckles[0]!, PISTOL.knuckles[1]!, PISTOL.knuckles[2]! + lead]));
      gripAt = seated(arms.r, gripAt, off(at, [PISTOL.knucklesOut, PISTOL.knuckles[1]!, PISTOL.knuckles[2]! + lead]), true);
    }
    const supportPoint: ModelPoint = strap ? [strap[0] + PISTOL.supportFromStrap[0]!, strap[1] + PISTOL.supportFromStrap[1]!, strap[2] + PISTOL.supportFromStrap[2]!] : support;
    let supportAt = palmOnGrip(arms.l, off(supportPoint, PISTOL.supportShift), scale);
    // The support hand's marks on its skin, as the shooting hand's (or its joints where it has no skin to read).
    const byStrap = !!(strap && trigger && PISTOL.strapSupport);
    if (byStrap) {
      // By the gun's points (owner, 2026-12-09): the support hand's index knuckle at the front left of the shooting
      // fingers, under the guard (`strapKnuckles` from the front strap), so its fingers wrap round the front of the
      // shooting hand's to the grip's right (wrapSupport). Seated round the support point, its knuckles stood 2-4 cm
      // ahead of the strap and the fingers ran out ahead under the guard, past the frame. (Moved there whole, out of
      // its palm's plane too; its highest knuckle at that height, whichever finger's it is: the pirate's glove's middle
      // knuckle stands above its index's.)
      const roots = arms.l.fingers.filter((c) => c.length).map((c) => pos(c[0]!));
      const indexRoot = roots[0] ?? pos(arms.l.index);
      const top = Math.max(0, ...roots.map((r) => Vector3.Dot(r.subtract(indexRoot), gun.up)));
      supportAt = supportAt.add(off(strap, PISTOL.strapKnuckles).subtract(indexRoot.add(gun.up.scale(top)).add(supportAt.subtract(palmWorld(arms.l)))));
    } else supportAt = seated(arms.l, supportAt, off(supportPoint, PISTOL.supportKnuckles));
    // A broad build's support shoulder comes forward toward the gun first (its collarbone rolled, as a long gun's
    // support arm does): its hand fell short of the shooting hand by up to 20 cm (Axolotl, Magma Juggernaut).
    this.reachShoulder(arms.l, supportAt, armReach(arms.l.upper, arms.l.lower, arms.l.hand, arms.l.palm) * SUPPORT_BEND, SUPPORT_SHOULDER_REACH * body, w);
    const outward = pos(arms.r.upper).subtract(pos(arms.l.upper)).normalize();
    const down = gun.up.scale(-1);
    solveArm(space, arms.r, gripAt, pos(arms.r.upper).add(outward.scale(0.35 * scale)).add(down.scale(0.3 * scale)), w);
    const guard = this.closeUp;
    // (Held fully, the fingers' pose on the hand doesn't change: the hand is turned onto the gun the same way each
    // frame. So they are closed afresh only every FINGERS_FULL_EVERY-th evaluation, and kept between: closeKept.)
    const keep = w >= 0.999 && ++this.fingerRun % FINGERS_FULL_EVERY !== 0;
    const fresh = this.closeKept(arms.r, w, keep, () => {
      this.unTorn(guard, arms.r, 'r', () => {
        if (strap && trigger) closeOnSkin(space, arms.r, mark, w, { at: off(at, PISTOL.wrap), out: gun.right.scale(-1) }, { at: off(strap, PISTOL.strapFront), dir: gun.ahead });
        else closeHand(space, arms.r, w, point(at), { at: off(at, PISTOL.wrap), out: gun.right.scale(-1), front: { at: off(at, PISTOL.wrapFront), dir: gun.ahead } });
        // By the gun's points, the thumb toward the frame's left side over the trigger (it was laid along the gun from
        // where the clip left it: a thumb standing up off the hand ran along the top of the slide, Dale's 10 cm high).
        pointThumb(space, arms.r, trigger ? towardPoint(arms.r.thumbs, off(trigger, PISTOL.thumbAtR)) : gunDir(gun, PISTOL.thumbR), w);
      }, this.withMiddle(arms.r));
      // The index finger along the frame where the gun has no trigger point; with one, it closes with the others,
      // its pad on the trigger (the knuckle seated for it). Laid straight toward the trigger it reached 4 cm past it.
      const index = arms.r.fingers[0];
      if (index && !trigger) this.unTorn(guard, arms.r, 'r', () => layChain(space, index, gunDir(gun, PISTOL.triggerFinger), w), this.withMiddle(arms.r));
      // ...then opened or closed on its own till its pad is nearest the trigger (where its skin is its own: not Patton's).
      if (index && trigger && (!marks || marks.indexOwn)) this.unTorn(guard, arms.r, 'r', () => padOnTrigger(space, arms.r, index, () => mark(MARK.indexTip), point(trigger), w));
    });
    const elbowL = pos(arms.l.upper).subtract(outward.scale(0.1 * scale)).add(down.scale(0.4 * scale));
    solveArm(space, arms.l, supportAt, elbowL, w);
    if (guard) {
      // (Measured on the skin when the fingers were closed afresh, kept between.)
      if (fresh) this.tipsBy = this.palmOnTips(gun.right, point(at), PISTOL.supportOnTips * scale);
      const by = this.tipsBy;
      if (by) {
        supportAt = supportAt.add(gun.right.scale(by));
        solveArm(space, arms.l, supportAt, elbowL, w);
        // Wrapped by the gun's points, the hand turned about the gun's up at its wrist so its knuckles come back round
        // the front of the shooting fingers, its heel left on their tips, as far as its fingers fall short of the
        // grip's right (by their length: `strapReach` of it across from the knuckle) and no further than that push:
        // pushed out whole, a short-fingered hand's fingers ended round the front of the grip, short of its right
        // (Patton's, Lincoln's), and a long one's (Ziggy's, Rex's) needs no turn (owner, 2026-12-09).
        const chains = arms.l.fingers.filter((c) => c.length >= 2);
        const wrap = chains.length > 2 ? chains.slice(1, 3) : chains;
        const short = byStrap && strap && wrap.length
          ? wrap.reduce((sum, c) => sum + PISTOL.strapTip[0]! * scale - Vector3.Dot(pos(c[0]!).subtract(point(strap)), gun.right) - PISTOL.strapReach * fingerLength(c), 0) / wrap.length
          : 0;
        const turnBy = Math.min(-by, short) * PISTOL.strapTurn;
        if (byStrap && turnBy > 0) {
          const roots = arms.l.fingers.filter((c) => c.length).map((c) => pos(c[0]!));
          if (roots.length) {
            const wrist = pos(arms.l.hand);
            const mid = roots.reduce((a, b) => a.add(b), Vector3.Zero()).scale(1 / roots.length);
            const flat = (v: Vector3) => v.subtract(gun.up.scale(Vector3.Dot(v, gun.up)));
            const from = flat(mid.subtract(wrist));
            const to = flat(from.add(gun.right.scale(turnBy)));
            if (from.lengthSquared() > 1e-10 && to.lengthSquared() > 1e-10) {
              const toSpace = (v: Vector3) => space.point(wrist.add(v)).subtract(space.point(wrist));
              space.setRot(arms.l.hand, turn(toSpace(from), toSpace(to)).multiply(space.rot(arms.l.hand)), w);
            }
          }
        }
      }
    }
    const cupAt = { at: off(supportPoint, PISTOL.supportWrap), out: gun.right, front: { at: off(supportPoint, PISTOL.supportFront), dir: gun.ahead } };
    const palmAt = supportAt;
    this.closeKept(arms.l, w, keep, () =>
      this.unTorn(guard, arms.l, 'l', () => {
        const open = guard && trigger ? arms.l.fingers.map((c) => turnsOf(c)) : null;
        if (byStrap && strap) {
          // Each finger round the front of the shooting fingers to the grip's right (wrapSupport). Closed by closeHand
          // round the support point, the fingers stayed straight out ahead under the guard, past the frame (owner,
          // 2026-12-09: Patton's and Dale's pictures).
          wrapSupport(space, arms.l, point(strap), gun, rakedLine(gun, rake), scale, w);
        } else {
          closeHand(space, arms.l, w, palmAt.add(palmSideWorld(arms.l).scale(arms.l.gripOffset * scale)), cupAt);
          // Its long fingers' tips brought in round the shooting fingers' front (bendTipsIn), not standing out past them.
          if (trigger) bendTipsIn(space, arms.l.fingers, acrossOf(space, arms.l), [{ at: cupAt.at, out: cupAt.out }, { at: cupAt.front.at, out: cupAt.front.dir }], w);
        }
        // (On a body shown close, its fingertips no further round than the shooting fingers' outside: a glove's pointed
        // fingers stood out past them under the guard as spikes, the pirate's.)
        if (open && PISTOL.supportTipsIn) this.tipsWithin(arms.l, open, [gun.right, gun.ahead], point(at));
        // ...and its thumb along the frame's left side ahead of the guard (laid along the gun, a long one ran into the guard).
        pointThumb(space, arms.l, trigger ? towardPoint(arms.l.thumbs, off(trigger, PISTOL.thumbAtL)) : gunDir(gun, PISTOL.thumbL), w);
      }),
    );
  }

  /**
   * Third person, a two-handed pistol (owner, 2026-12-09: "some characters hold their arms raised up unnaturally"):
   * where the shooting palm goes instead of the clip's palm `palm` (world). The clips' aim put the hands at or above the
   * shoulders, 5-13 cm over them, with the arms near straight (Ziggy's gun before his face, Patton's and Cai's elbows
   * level with their shoulders). The palm is lowered (along the aim's down, so the barrel keeps the aim's line) to
   * `handDrop` of the arm's reach under the shoulder joint, then brought back along the aim till it is no further
   * from the shoulder than `armStretch` of that reach, so the elbows bend and hang.
   */
  private handsLowered(arm: Arm, palm: Vector3, aim: Quaternion): Vector3 {
    freshWorld(arm.upper);
    const shoulder = arm.upper.getAbsolutePosition().clone();
    const reach = armReach(arm.upper, arm.lower, arm.hand, arm.palm);
    const up = new Vector3(0, 1, 0).applyRotationQuaternion(aim);
    const barrel = new Vector3(0, 0, 1).applyRotationQuaternion(aim);
    let at = palm.clone();
    const over = Vector3.Dot(at.subtract(shoulder), up) + PISTOL.handDrop * reach;
    if (over > 0) at = at.subtract(up.scale(over));
    // Back along the barrel to `armStretch` of the reach (never past the shoulder's own line across the barrel).
    const most = PISTOL.armStretch * reach;
    const d = at.subtract(shoulder);
    const along = Vector3.Dot(d, barrel);
    const square = d.subtract(barrel.scale(along)).length();
    if (d.length() > most && along > 0 && square < most) at = at.subtract(barrel.scale(along - Math.sqrt(most * most - square * square)));
    return at;
  }

  /**
   * A body shown close, alone (Character Select, the grip page): its third-person pistol hold runs the skin guard
   * between the fingers (skinGuard.ts), as first person does. A match's crowd doesn't (its cost a body a frame).
   */
  closeUp = false;
  /** The support palm's last move onto the shooting fingertips (holdPistol3p, a body shown close; m along the gun's right). */
  private tipsBy = 0;
  /** Full-detail holds of a pistol so far (every FINGERS_FULL_EVERY-th closes the fingers afresh: closeKept). */
  private fingerRun = 0;

  /**
   * A hand's fingers and thumb posed by `pose`, or, with `keep` or away from the full detail (animation LOD's `cached`
   * and `coarse`), put back as the last full pose of the same grip and weight left them (as `curl` keeps a closed
   * hand's fingers). Returns whether they were posed afresh.
   *
   * On the hands' way to the gun or off it the weight differs at every evaluation, and each closed both hands' fingers
   * afresh, 1.4 ms a hand, at every detail (lane B, docs/coordination/2026-12-29-slow-hands). A body in a match goes from
   * the clip's fingers to the held gun's by the weight instead: the held pose is found once. A body that has not held this
   * gun yet takes what the first of its character found (heldFingers). `?perfoff=handway`: as before.
   */
  private closeKept(arm: Arm, weight: number, keep: boolean, pose: () => void): boolean {
    let kept = this.fingerPose.get(arm);
    let n = arm.thumbs.length;
    for (const chain of arm.fingers) n += chain.length;
    // (Each joint in turn, the fingers then the thumb: the order keepFingers reads them in.)
    const each = (f: (j: TransformNode, i: number) => void) => {
      let i = 0;
      for (const chain of arm.fingers) for (const j of chain) f(j, i++);
      for (const j of arm.thumbs) f(j, i++);
    };
    const held = weight >= 0.999;
    const share = !this.closeUp && perfOn('handway');
    if (share && (kept?.grip !== this.grip || kept.weight < 0.999)) {
      const found = this.heldFingers(arm);
      if (found?.length === n) this.fingerPose.set(arm, (kept = { grip: this.grip, weight: 1, rots: found.map((q) => q.clone()) }));
    }
    const own = kept && kept.grip === this.grip && kept.rots.length === n ? kept : null;
    if (own && (keep || this.detail !== 'full') && Math.abs(own.weight - weight) < 1e-3) {
      each((j, i) => putRot(j, own.rots[i]!));
      return false;
    }
    if (own && share && !held && own.weight >= 0.999) {
      each((j, i) => {
        Quaternion.SlerpToRef(j.rotationQuaternion ?? NO_TURN, own.rots[i]!, weight, WAY_TURN);
        putRot(j, WAY_TURN);
      });
      return false;
    }
    pose();
    const rots = kept?.rots ?? [];
    rots.length = n;
    each((j, i) => (rots[i] ??= new Quaternion()).copyFrom(j.rotationQuaternion ?? Quaternion.Identity()));
    this.fingerPose.set(arm, { grip: this.grip, weight, rots });
    if (share && held) this.heldFingers(arm, rots);
    return true;
  }

  /**
   * The fingers the first body of this character found on this gun, held fully (or, with `rots`, these kept if there are
   * none yet): the hand is turned onto the gun the same way on every body of a character, so they fit the next one too.
   * Null where the body has no skinned hand to know its character by.
   */
  private heldFingers(arm: Arm, rots?: readonly Quaternion[]): readonly Quaternion[] | null {
    const side = arm === this.arms?.l ? 'l' : 'r';
    const geometry = (handMesh(this.ch.meshes, side) as (AbstractMesh & { geometry?: object | null }) | null)?.geometry;
    if (!geometry || !this.grip) return null;
    let guns = HELD_FINGERS[side].get(geometry);
    if (!guns) HELD_FINGERS[side].set(geometry, (guns = new WeakMap()));
    const found = guns.get(this.grip);
    if (found || !rots) return found ?? null;
    guns.set(this.grip, rots.map((q) => q.clone()));
    return null;
  }

  /**
   * Pose a hand's fingers and thumb (`pose`), then, when `on`, ease back any of them whose pose tore the skin between
   * the fingers into needles (skinGuard.ts: a Meshy hand's fingertips are often one surface), as little as mends it.
   */
  private unTorn(on: boolean, arm: Arm, side: 'l' | 'r', pose: () => void, toward?: (joints: TransformNode[]) => Quaternion[] | null): void {
    const mesh = on ? handMesh(this.ch.meshes, side) : null;
    const seams = mesh ? handSeams(mesh, side) : null;
    if (!seams) return pose();
    const chains = [...arm.fingers, arm.thumbs].filter((j) => j.length).map((joints) => ({ name: chainName(joints[0]!), joints, before: turnsOf(joints) }));
    pose();
    // `toward`: where a chain eases back to instead of where it was (a trigger finger the clips already hold apart).
    if (toward) for (const c of chains) c.before = toward(c.joints) ?? c.before;
    easeChains(seams, chains);
  }

  /**
   * First-person pistol: how far to move the support hand along `right` (world) so its palm's skin lies on the
   * shooting hand's closed fingers' skin (middle to little: the index is the trigger finger), at most `most` either
   * way; 0 when it can't tell. Measured on the skin as drawn (skinGuard.ts), so every hand's size and thickness counts.
   */
  private palmOnTips(right: Vector3, from: Vector3, most: number): number {
    const mesh = handMesh(this.ch.meshes, 'r');
    if (!mesh) return 0;
    const tips = skinReach(skinPoints(mesh, /^(middle|ring|pinky)_0[23]_r$/), from, right, false);
    const palm = skinReach(skinPoints(mesh, /^hand_l$/), from, right, true);
    if (tips === null || palm === null) return 0;
    return Math.max(-most, Math.min(most, tips - palm));
  }

  /**
   * Third-person pistol, a body shown close: the support hand's fingers (closed from `open`, their turns before) eased
   * back toward `open` as little as keeps their skin's furthest reach along each of `ways` (world: the gun's right and
   * ahead) within the shooting hand's middle to little fingers' (measured from `from`); found by halving.
   */
  private tipsWithin(arm: Arm, open: Quaternion[][], ways: readonly Vector3[], from: Vector3): void {
    const meshL = handMesh(this.ch.meshes, 'l');
    const meshR = handMesh(this.ch.meshes, 'r');
    if (!meshL || !meshR) return;
    const tips = skinPoints(meshL, /^(index|middle|ring|pinky)_0[123]_l$/);
    const shooting = skinPoints(meshR, /^(middle|ring|pinky)_0[123]_r$/);
    const limits = ways.map((d) => skinReach(shooting, from, d, true));
    if (!tips.count || limits.some((x) => x === null)) return;
    const chains = arm.fingers;
    const closed = chains.map((c) => turnsOf(c));
    const set = (t: number) =>
      chains.forEach((c, i) =>
        c.forEach((j, k) => {
          giveTurn(j, Quaternion.Slerp(open[i]![k]!, closed[i]![k]!, t));
          j.markAsDirty();
        }),
      );
    const within = () => ways.every((d, i) => (skinReach(tips, from, d, true) ?? -Infinity) <= limits[i]! + TIPS_OUT);
    if (within()) return;
    let lo = 0;
    let hi = 1;
    for (let step = 0; step < 5; step++) {
      const t = (lo + hi) / 2;
      set(t);
      if (within()) lo = t;
      else hi = t;
    }
    set(lo);
  }

  /**
   * The trigger finger, as easeChains' way back: the index turned as the middle finger is, joint for joint (closed
   * with the others). The clips' pistol hold already holds the index apart, which tore a fused fingertip by itself.
   */
  private withMiddle(arm: Arm): (joints: TransformNode[]) => Quaternion[] | null {
    const index = arm.fingers[0];
    const middle = arm.fingers[1];
    return (joints) => (joints === index && middle && middle.length >= joints.length ? turnsOf(middle.slice(0, joints.length)) : null);
  }

  /** The arms' joints as the last full grip left them (animation LOD's `coarse` detail), for this grip. */
  private armPose: { grip: WeaponHold; joints: TransformNode[]; rots: Quaternion[] } | null = null;
  /** Coarse evaluations so far (every COARSE_FULL_EVERY-th works the grip out in full). */
  private coarseRun = 0;

  /** Each hand's fingers as the last full close left them (animation LOD's `cached` detail), for this grip and weight. */
  private readonly fingerPose = new Map<Arm, { grip: WeaponHold | null; weight: number; rots: Quaternion[] }>();

  /**
   * Close a hand's fingers on the gun (closeHand), or, at the animation LOD's `cached` detail, put back the pose the
   * last full close of the same grip and weight gave them: about 40 joint matrices and decompositions a hand saved,
   * for a finger pose that doesn't change on a held gun.
   */
  /** Coarse detail: the fingers' last full close of this grip put back (whatever its weight), if there is one. */
  private keepFingers(arm: Arm): void {
    const kept = this.fingerPose.get(arm);
    if (!kept || kept.grip !== this.grip) return;
    let i = 0;
    for (const chain of arm.fingers) {
      for (const joint of chain) {
        const q = kept.rots[i++];
        if (q) putRot(joint, q);
      }
    }
  }

  private curl(space: SkeletonSpace, arm: Arm, weight: number, onto?: () => Vector3, wrap?: () => HandWrap): void {
    const kept = this.fingerPose.get(arm);
    if (this.detail !== 'full' && kept && kept.grip === this.grip && Math.abs(kept.weight - weight) < 1e-3) {
      let i = 0;
      for (const chain of arm.fingers) {
        for (const joint of chain) {
          const q = kept.rots[i++];
          // A copy (the clips write into the joint's quaternion at their next evaluation; the cache stays apart).
          if (q) putRot(joint, q);
        }
      }
      return;
    }
    closeHand(space, arm, weight, onto?.(), wrap?.());
    const rots = kept?.rots ?? [];
    let i = 0;
    for (const chain of arm.fingers) for (const joint of chain) (rots[i++] ??= new Quaternion()).copyFrom(joint.rotationQuaternion ?? Quaternion.Identity());
    this.fingerPose.set(arm, { grip: this.grip, weight, rots });
  }

  /** Each finger and thumb joint's rotation as a clip last left it (settleHand). */
  private readonly handRest = new Map<TransformNode, Quaternion>();
  /** The joints each clip drives, worked out once a clip. */
  private readonly clipJoints = new WeakMap<AnimationGroup, Set<unknown>>();

  /**
   * A hand's finger and thumb joints put back as a clip last left them, when no clip playing now drives them. The
   * hold clips (aim_idle, shoot, reload) pose every finger each frame; the gaits (walk, run, sprint, the jumps)
   * drive the wrist and a few knuckles only, and from your own eyes they play alone. The grip then read the pose it
   * had itself written the frame before (a pistol is set on its grip by the knuckle line and the thumb), so the
   * hand's place crept and snapped back every five or six frames: the owner's "grips flicker when moving"
   * (2026-11-11; measured at 60 frames a second, the shooting hand 10 cm off for a frame, eleven times a second).
   */
  private settleHand(arm: Arm): void {
    const live: Set<unknown>[] = [];
    const add = (g: AnimationGroup | null | undefined): void => {
      if (!g || !g.isPlaying || g.weight === 0) return;
      let joints = this.clipJoints.get(g);
      if (!joints) this.clipJoints.set(g, (joints = new Set(g.targetedAnimations.map((t) => t.target as unknown))));
      live.push(joints);
    };
    for (const g of this.ch.clips.values()) add(g);
    add(this.aimUpper);
    const settle = (joint: TransformNode): void => {
      const q = joint.rotationQuaternion;
      if (!q) return;
      const rest = this.handRest.get(joint);
      if (live.some((set) => set.has(joint)) || !rest) {
        if (rest) rest.copyFrom(q);
        else this.handRest.set(joint, q.clone());
      } else q.copyFrom(rest);
    };
    for (const chain of arm.fingers) for (const joint of chain) settle(joint);
    for (const joint of arm.thumbs) settle(joint);
  }

  /**
   * Hands onto a weapon placed elsewhere (the first-person viewmodel): palms to its grip and support points,
   * fingers closed. The shoulders are set from the view, not from the character's own build (a hunched cat's
   * would sit in front of the eyes, a big knight's out of reach): each sits at FP_SHOULDER below and beside the
   * eye, so the forearms rise from the bottom of the screen, and comes forward toward its point on the gun as far
   * as the arm needs to keep a natural bend (only the shoulder region, off screen, stretches). A support point
   * still out of reach then slides back along the handguard toward the grip.
   */
  private gripPlaced(weapon: TransformNode, grip: WeaponHold, arms: { r: Arm; l: Arm }, space: SkeletonSpace, scale: number, solo = false): void {
    this.settleHand(arms.r);
    this.settleHand(arms.l);
    freshWorld(weapon);
    const world = weapon.getWorldMatrix();
    const point = (p: ModelPoint) => Vector3.TransformCoordinates(new Vector3(p[0], p[1], p[2]), world);
    const pos = (n: TransformNode) => {
      freshWorld(n);
      return n.getAbsolutePosition().clone();
    };
    const w = this.ik;
    // A long gun's handguard rests in the support hand palm up, fingers round its far side (the clip's hand points at the sky).
    // (Round a front handle, a foregrip's or the gun's own, it is a fist: fistHand.)
    const post = grip.style === 'long' && grip.support ? grip.foregrip : undefined;
    if (post) fistHand(space, arms.l, world, post, w);
    else if (grip.style === 'long' && grip.support) cupHand(space, arms.l, world, w);
    // In first person the shooting hand is turned onto the grip whatever its rig: the clips' hold is made for a
    // body aiming level, and the view's gun points where you look (a rig's hand looking down lay across the grip).
    gripHand(space, arms.r, world, 'grip', w, true);
    // A one-handed melee hold (a blade, a bat, a shield's grip bar) is a fist round its handle: the knuckle line along
    // the handle, not along it as on a gun's (meleeFist).
    const fist = grip.style === 'melee' && !grip.support;
    if (fist) {
      const f = meleeFist(gunAxes(world), grip);
      turnHand(space, arms.r, f.fingers, f.palm, w);
    }
    // (A two-handed haft: a fist of each.)
    if (grip.haft) for (const side of ['r', 'l'] as const) this.haftHand(space, arms[side], world, side, w);
    // ...and a pistol's support hand, whatever its rig: it wraps the shooting hand. (The pistol hold below is a
    // two-handed one, for a gun's pistol grip: a one-handed hold, the Spear's shaft or the Medkit's handle, keeps the
    // close it had before it; turned and closed as a raked grip, their fingers stood straight off the shaft and the
    // handle, 2026-11-06.)
    // (One gun of a pair, `solo`: the shooting hand holds a pistol's grip as it does two-handed, without the other.)
    const pistol = grip.style === 'pistol' && (!!grip.support || solo);
    if (pistol && grip.support) gripHand(space, arms.l, world, 'cup', w, true);
    const gun = gunAxes(world);
    // A pistol's hands are turned about their palms so their knuckle lines run down the grip, raked as it is (the
    // fingers close square to it, round the grip instead of up across it); the support hand's a little more, canted
    // forward round the shooting hand's.
    if (pistol) {
      alignKnuckles(space, arms.r, rakedLine(gun, grip.rake ?? PISTOL.rake), w);
      if (grip.support) alignKnuckles(space, arms.l, rakedLine(gun, (grip.rake ?? PISTOL.rake) + PISTOL.supportCant), w);
    }
    // The hands' turn on the gun, kept while the shoulders move below (a collarbone's roll would carry it off).
    const handsOn = { r: space.rot(arms.r.hand), l: space.rot(arms.l.hand) };
    const unit = Vector3.TransformNormal(new Vector3(0, 0, 1), world).length();
    /** A point `by` (model m: right, up, ahead) from the model point `p`, in the world. */
    const off = (p: ModelPoint, by: readonly number[]) =>
      point(p).add(gun.right.scale(by[0]! * unit)).add(gun.up.scale(by[1]! * unit)).add(gun.ahead.scale(by[2]! * unit));
    // A pistol's grip sits deep in the hand: the hand is set on it by its knuckles, which go to the grip's front strap
    // so the fingers bend there and wrap round it (set by its palm point, the knuckles stood 2-3 cm ahead of the strap
    // and the fingers closed round the trigger guard: the owner's "pinch"), its palm still off the grip's middle by
    // half the grip and half the hand.
    let gripAt = palmOnGrip(arms.r, point(grip.grip), scale);
    // (A big hand's knuckles go further round the grip, so its palm stays on the backstrap rather than behind the gun.)
    if (pistol) {
      const lead = Math.max(0, handLength(arms.r) / unit - PISTOL.handRef) * PISTOL.handLead;
      gripAt = seated(arms.r, gripAt, off(grip.grip, [PISTOL.knuckles[0]!, PISTOL.knuckles[1]!, PISTOL.knuckles[2]! + lead]));
      // No further out from the grip's middle than PISTOL.knucklesOut (a two-handed hold's hand, round its grip).
      if (grip.support) gripAt = seated(arms.r, gripAt, off(grip.grip, [PISTOL.knucklesOut, PISTOL.knuckles[1]!, PISTOL.knuckles[2]! + lead]), true);
    }
    // A support hand round the shooting hand presses on its fingers from the grip's left (PISTOL.supportShift: the
    // support point is third person's too) and is set by its knuckles, at the front of the grip below the shooting
    // hand's.
    const cups = pistol && !!grip.support;
    let supportAt = grip.support ? palmOnGrip(arms.l, cups ? off(grip.support, PISTOL.supportShift) : point(grip.support), scale, grip.style === 'long') : null;
    if (cups && supportAt && grip.support) supportAt = seated(arms.l, supportAt, off(grip.support, PISTOL.supportKnuckles));
    const offPost = (d: readonly number[]) => off(grip.support!, d);
    if (post) supportAt = fistPalm(arms.l, post, offPost, scale);
    const off2 = this.offHandTo;
    /** The off hand's point, on its way off the gun (offHand). */
    const working = (on: Vector3): Vector3 => (off2 ? Vector3.Lerp(on, off(grip.grip, off2.hand), off2.away) : on);
    const view = this.ch.root.parent as TransformNode | null;
    /** How much further (world) than FP_SHOULDER_REACH the support shoulder comes, for an arm still short of the handguard (slide). */
    let further = 0;
    /** The support palm slid back along the handguard for a short arm, never onto the magazine (owner, 2026-12-30: full body, it held the Assault Rifle's). */
    const slide = (at: Vector3, shoulder: Vector3, reach: number): Vector3 => {
      const guard = grip.style === 'long' ? guardOf(weapon, grip, grip.grip[2] + SUPPORT_MIN_AHEAD) : null;
      const most = guard ? Math.max(0, guard.clear < guard.back ? Math.min(guard.clear, FP_SLIDE_MOST) : guard.clear) : Infinity;
      let to = slideSupport(arms.l, grip, grip.support!, at, shoulder, reach, point, scale, most);
      // (Further than FP_SLIDE_MOST only when the straight arm, its shoulder as far forward as it goes, still falls short; and
      // where a magazine is behind the handguard the hand stops before it all the same, the shoulder making up the rest:
      // Axolotl's, Space Marine's, Octobuddy's and Croakley's still lay on it, full body; lane B, 2026-12-30.)
      const furthest = armReach(arms.l.upper, arms.l.lower, arms.l.hand, arms.l.palm) * FP_STRAIGHT + FP_SHOULDER_REACH * (this.fp ? 1 : (view?.absoluteScaling.x ?? 1));
      if (Vector3.Distance(shoulder, to) > furthest) to = slideSupport(arms.l, grip, grip.support!, at, shoulder, furthest, point, scale, guard && guard.clear < guard.back ? Math.max(0, guard.clear) : Infinity);
      further = Math.max(0, Vector3.Distance(shoulder, to) - furthest);
      this.supportHold = { slid: Vector3.Dot(at.subtract(to), gun.ahead) / unit, back: guard ? most : null, under: null, short: 0 };
      return to;
    };
    if (this.fp) {
      // Full body: each shoulder starts from its own place on the body and comes forward toward the gun only as
      // far as the arm needs (the arms-only view sets them beside the eye instead, its body being out of view).
      for (const arm of [arms.r, arms.l]) {
        if (!this.shoulderHome.has(arm.upper)) this.shoulderHome.set(arm.upper, arm.upper.position.clone());
        this.restoreShoulder(arm);
        refreshArm(arm);
      }
      const shift = FP_SHOULDER_REACH;
      if (grip.support && supportAt) {
        const s = pos(arms.l.upper);
        const reachL = armReach(arms.l.upper, arms.l.lower, arms.l.hand, arms.l.palm) * FP_BEND + FP_SHOULDER_EASY;
        supportAt = working(post ? supportAt : slide(supportAt, s, reachL));
      }
      // Shoulders come forward by rolling the collarbone first (a shrug toward the gun bends the skin as a body
      // does); only what is still out of reach moves the shoulder joint, which stretches the skin round it, and
      // that is in view when you look down.
      for (const [arm, target] of [[arms.r, gripAt], [arms.l, supportAt]] as const) {
        if (!target) continue;
        const clav = arm.upper.parent as TransformNode | null;
        const s0 = pos(arm.upper);
        const d = Vector3.Distance(s0, target);
        const want = armReach(arm.upper, arm.lower, arm.hand, arm.palm) * FP_BEND;
        if (!clav || d <= want) continue;
        const desired = s0.add(target.subtract(s0).normalize().scale(Math.min(d - want, arm === arms.l ? shift + further : shift)));
        const c = pos(clav);
        const v0 = s0.subtract(c);
        const v1 = desired.subtract(c);
        const axis = Vector3.Cross(v0, v1);
        if (axis.lengthSquared() < 1e-10) continue;
        axis.normalize();
        const angle = Math.min(FP_CLAVICLE_MAX, Math.acos(Math.max(-1, Math.min(1, Vector3.Dot(v0.normalizeToNew(), v1.normalizeToNew())))));
        const turn = (a: number) => {
          this.turnJoint(clav, axis, a);
          freshWorld(clav);
          refreshArm(arm);
        };
        turn(angle);
        // (Joint space is mirrored from the world: when the turn went the wrong way, turn back past the start.)
        if (Vector3.Distance(pos(arm.upper), desired) > Vector3.Distance(s0, desired)) turn(-2 * angle);
      }
      placeShoulder(arms.r, pos(arms.r.upper), gripAt, shift);
      if (supportAt) placeShoulder(arms.l, pos(arms.l.upper), supportAt, shift + further);
    } else if (view) {
      freshWorld(view);
      const vm = view.getWorldMatrix();
      // A free left hand (a knife) hangs out of view.
      const anchor = (side: 1 | -1) => Vector3.TransformCoordinates(new Vector3(side * FP_SHOULDER[0], side < 0 && !grip.support ? FP_SHOULDER_IDLE : FP_SHOULDER[1], FP_SHOULDER[2]), vm);
      const shift = FP_SHOULDER_REACH * view.absoluteScaling.x;
      if (grip.support && supportAt) {
        // Out of the arm's reach: the support hand slides back along the handguard toward the grip first (the
        // shoulder only comes forward a little, so the upper arm stays out of view), then the shoulder comes further.
        const s = anchor(-1);
        const reachL = armReach(arms.l.upper, arms.l.lower, arms.l.hand, arms.l.palm) * FP_BEND + FP_SHOULDER_EASY * view.absoluteScaling.x;
        supportAt = working(post ? supportAt : slide(supportAt, s, reachL));
      }
      placeShoulder(arms.r, anchor(1), gripAt, shift);
      placeShoulder(arms.l, anchor(-1), supportAt, shift + further);
    }
    space.setRot(arms.r.hand, handsOn.r, 1);
    if (grip.support) space.setRot(arms.l.hand, handsOn.l, 1);
    const outward = pos(arms.r.upper).subtract(pos(arms.l.upper)).normalize();
    const down = Vector3.TransformNormal(new Vector3(0, -1, 0), world).normalize();
    solveArm(space, arms.r, gripAt, pos(arms.r.upper).add(outward.scale(0.35 * scale)).add(down.scale(0.3 * scale)), w);
    // A pistol's fingers close round its grip to its far side, no further; the thumb lies along the frame. (Each step
    // eased back where it would tear the skin between the fingers into needles: skinGuard.ts.)
    this.unTorn(pistol, arms.r, 'r', () => {
      closeHand(space, arms.r, w, point(grip.grip), pistol ? { at: off(grip.grip, PISTOL.wrap), out: gun.right.scale(-1), front: { at: off(grip.grip, PISTOL.wrapFront), dir: gun.ahead } } : undefined);
      if (pistol) pointThumb(space, arms.r, gunDir(gun, PISTOL.thumbR), w);
    });
    // The trigger finger: the index laid along the frame over the trigger guard, not closed round the grip with the
    // others (owner, 2026-12-05: "no trigger finger"). Two-handed pistol holds only (as the rest of PISTOL). On a
    // hand whose fingertips are one surface it goes only as far from the middle finger as their skin allows.
    if (pistol && grip.support && arms.r.fingers[0]) this.unTorn(true, arms.r, 'r', () => layChain(space, arms.r.fingers[0]!, gunDir(gun, PISTOL.triggerFinger), w), this.withMiddle(arms.r));
    if (fist) pointThumb(space, arms.r, meleeFist(gun, grip).thumb, w);
    else if (grip.haft) pointThumb(space, arms.r, haftFist(gun, 'r').thumb, w);
    if (supportAt && grip.support) {
      const elbowL = pos(arms.l.upper).subtract(outward.scale(0.1 * scale)).add(down.scale(0.4 * scale));
      const eased = post ? fistArm(space, arms.l, gun, post, offPost, scale, supportAt, elbowL, w, working) : null;
      if (eased) supportAt = eased.at;
      if (!post) solveArm(space, arms.l, supportAt, elbowL, w);
      // The support palm's skin on the shooting fingers' tips, wherever that hand's size closed them round the grip:
      // left short of them, they poked out between the palm and the grip as jagged shards (owner, 2026-12-06).
      if (cups && (off2?.away ?? 0) < 1) {
        const by = this.palmOnTips(gun.right, point(grip.grip), PISTOL.supportOnTips * unit);
        if (by) {
          supportAt = supportAt.add(gun.right.scale(by * (1 - (off2?.away ?? 0))));
          solveArm(space, arms.l, supportAt, elbowL, w);
        }
      }
      if (grip.style === 'long') shareTwist(arms.l, w, this.ch.grip?.forearmL);
      // A pistol's support fingers close round the front of the shooting hand's, no further, its thumb forward along
      // the frame.
      const cupAt = pistol ? { at: off(grip.support, PISTOL.supportWrap), out: gun.right, front: { at: off(grip.support, PISTOL.supportFront), dir: gun.ahead } } : post ? fistWrap(post, gun, offPost, eased ?? FIST_SQUARE) : undefined;
      const palmAt = supportAt;
      this.unTorn(pistol, arms.l, 'l', () => {
        closeHand(space, arms.l, cupAt ? w : w * supportCurl(grip), palmAt.add(palmSideWorld(arms.l).scale(arms.l.gripOffset * scale)), cupAt);
        if (pistol) pointThumb(space, arms.l, gunDir(gun, PISTOL.thumbL), w);
        else if (post) pointThumb(space, arms.l, gunDir(gun, spun(FIST.thumb, eased?.spin ?? 0)), w);
        else if (grip.haft) pointThumb(space, arms.l, haftFist(gun, 'l').thumb, w);
      });
    } else if (this.fp && solo) {
      // Full body, one gun of a pair: the other hand's gun and arm are the view's.
      this.stowFreeArm(true);
    } else if (this.fp) {
      // Full body, one-handed (a knife, an axe): the free arm hangs at your side instead of holding the aim pose up in view.
      const s = pos(arms.l.upper);
      const fwd = Vector3.Cross(outward, Vector3.Up()).normalize();
      const reach = armReach(arms.l.upper, arms.l.lower, arms.l.hand, arms.l.palm);
      const hang = s.add(new Vector3(0, -reach * 0.92, 0)).add(fwd.scale(reach * 0.12)).subtract(outward.scale(reach * 0.08));
      solveArm(space, arms.l, hang, s.add(new Vector3(0, -reach * 0.5, 0)).subtract(fwd.scale(reach * 0.5)), w);
    }
    this.gripMiss ={ r: Vector3.Distance(palmWorld(arms.r), gripAt) / scale, l: supportAt ? Vector3.Distance(palmWorld(arms.l), supportAt) / scale : 0 };
  }

  /** How far (0..1) a two-handed haft's swing is; null: none. */
  private haftSwing(): number | null {
    if (this.haftSwingAt === null) return null;
    const u = (performance.now() - this.haftSwingAt) / 1000 / HAFT_SWING_SECONDS;
    if (u >= 1) this.haftSwingAt = null;
    return u < 1 ? u : null;
  }

  /** One fist turned onto a two-handed haft (haftFist). `weapon`: its world matrix. */
  private haftHand(space: SkeletonSpace, arm: Arm, weapon: Matrix, side: 'l' | 'r', weight: number): void {
    const f = haftFist(gunAxes(weapon), side);
    turnHand(space, arm, f.fingers, f.palm, weight);
  }

  /** How far (model m) each palm ended up from where it was sent on the last external grip (tests and the grip tool). */
  gripMiss: { r: number; l: number } | null = null;

  /**
   * Where the hands are drawn on the held gun (tests and the grip tool): for each hand with a point on it, how far
   * (model m) its skin's centre is from that point (handProbe.ts). `meshes`: what is drawn of this body (default its own).
   */
  drawnGrip(meshes: readonly AbstractMesh[] = this.ch.meshes): ReturnType<typeof gripReport> | null {
    const node = this.weapon ?? this.external?.node;
    const hold = this.weapon ? this.grip : this.external?.grip;
    if (!node || !hold || !this.arms || node.isDisposed() || !node.isEnabled() || this.dead) return null;
    return gripReport(meshes, this.arms, node, hold, this.ch.root.absoluteScaling.x);
  }

  dispose(): void {
    if (this.observer) this.scene.onAfterAnimationsObservable.remove(this.observer);
    this.observer = null;
    this.disposed = true;
    for (const g of [...this.shelf, ...this.slept]) this.halt(g);
    this.aimUpper?.dispose();
    this.clipGait?.fwdUpper?.dispose();
    this.clipGait?.runUpper?.dispose();
    this.weapon?.dispose();
    this.weapon2?.dispose();
    this.shield?.node.dispose();
    this.ch.dispose();
  }
}


/** What a turn is worked out in, written over each time: a pose reads some hundred of them, and each was a matrix and turns thrown away. */
const IN_SPACE = new Matrix();
const TURN = new Quaternion();
const NO_TURN = Quaternion.Identity();

/** The object in which each joint keeps the turn a pose gives it. */
const OWN_TURN = new WeakMap<TransformNode, Quaternion>();

/**
 * Turn a joint, in an object of its own that is used again each time: a new one for every joint of every pose lives just long
 * enough to end up in the memory's old part. (Not written into the object found there: that one may be a clip's.)
 */
function giveTurn(n: TransformNode, q: Quaternion): void {
  let own = OWN_TURN.get(n);
  if (!own) OWN_TURN.set(n, (own = new Quaternion()));
  own.copyFrom(q);
  if (n.rotationQuaternion !== own) n.rotationQuaternion = own;
}

/**
 * The skeleton's own space (its root joint's). The glTF import mirrors the
 * scene above the skeleton, so world matrices of joints are not pure rotations;
 * relative to the root joint the mirror cancels and rotations compose normally.
 */
export class SkeletonSpace {
  private readonly toSpace: Matrix;

  constructor(private readonly rootJoint: TransformNode) {
    freshWorld(rootJoint);
    this.toSpace = rootJoint.getWorldMatrix().clone().invert();
  }

  point(world: Vector3): Vector3 {
    return Vector3.TransformCoordinates(world, this.toSpace);
  }

  pos(n: TransformNode): Vector3 {
    freshWorld(n);
    return this.point(n.getAbsolutePosition());
  }

  /** A joint's turn in this space (in `to`, or in an object of the caller's own). */
  rot(n: TransformNode, to = new Quaternion()): Quaternion {
    if (n === this.rootJoint) return to.copyFromFloats(0, 0, 0, 1);
    freshWorld(n);
    n.getWorldMatrix().multiplyToRef(this.toSpace, IN_SPACE).decompose(undefined, to);
    return to;
  }

  /** A world direction in this space (unit), written into `to`. */
  way(world: Vector3, to: Vector3): Vector3 {
    return Vector3.TransformNormalToRef(world, this.toSpace, to).normalize();
  }

  /** Set a joint's rotation in this space (blended by `weight` from its current pose). */
  setRot(n: TransformNode, rot: Quaternion, weight: number): void {
    this.rot(n.parent as TransformNode, TURN);
    Quaternion.InverseToRef(TURN, TURN).multiplyToRef(rot, TURN);
    if (weight < 1) Quaternion.SlerpToRef(n.rotationQuaternion ?? NO_TURN, TURN, weight, TURN);
    giveTurn(n, TURN);
    freshWorld(n);
  }
}

export const refreshArm = (arm: Arm) => {
  freshWorld(arm.upper);
  freshWorld(arm.lower);
  freshWorld(arm.hand);
};

/** Half the thickness of a gun's grip (m): the palm rests this far from the grip's centre line, so closed fingers wrap round it. */
const GRIP_RADIUS = 0.034;
/**
 * The same for a measured palm (its centre is the middle of the hand's thickness, about 1.2 cm nearer
 * the palm side than the rig's palm point): the offset that puts the rig's own mannequin hand where
 * GRIP_RADIUS does, for a hand REF_HAND_THICKNESS thick (the mannequin's, measured the same way).
 */
const GRIP_RADIUS_MEASURED = 0.022;
const REF_HAND_THICKNESS = 0.026;
/** A thin hand's palm still rests this far out (m), so the grip never ends up behind it. */
const MIN_GRIP_OFFSET = 0.012;

/** A rig hand's length against its wrist-to-middle-knuckle distance. */
const RIG_SPAN = 1.9;
/**
 * A support hand cupping a long gun's handguard holds it over the base of its fingers, not the heel of its palm:
 * its palm centre sits back from the handguard by this share of the hand's length (toward the wrist), so the
 * fingers reach across under it and close up its far side instead of standing out past it.
 */
const CUP_BACK = 0.22;
/**
 * The first-person pistol hold (model m, the gun's axes). The grip page changes it live (`__grips.pistol`) to tune it.
 */
export const PISTOL = {
  /** Where the middle of the shooting hand's knuckle line goes from the grip point (on the front strap: right, up, ahead). */
  knuckles: [0, 0.014, 0.02] as number[],
  /** ...and its knuckles no further out than this from the grip's middle (m, toward the gun's right: half a grip and a finger's half thickness). */
  knucklesOut: 0.024,
  /** A hand longer than this from its wrist to its knuckles (as drawn)... */
  handRef: 0.09,
  /** ...has its knuckles this share of the difference further ahead (round the grip). */
  handLead: 0.6,
  /** A grip's rake (degrees back from upright, its foot further back) where the gun's hold gives none. */
  rake: 12,
  /** Third person, by the gun's points: the index knuckle this far (m) under the trigger's height... */
  indexBelow: -0.004,
  /** ...and the hand's web drawn toward the backstrap's top by this share (the index knuckle's place the rest). */
  webShare: 0.5,
  /** ...and this far ahead of the front strap's raked line (m: the knuckles at the strap's front corner, so the fingers wrap it). */
  strapAhead: 0.004,
  /** ...the shooting fingers no further ahead than this from the front strap (right, up, ahead; m)... */
  strapFront: [0, 0, 0.02] as number[],
  /** ...and the support point (its palm) this far off the front strap (cupped round the shooting fingers, under the guard). */
  supportFromStrap: [-0.02, -0.022, 0.012] as number[],
  /** The support hand's knuckle line leans this much (degrees) further than the grip (its fingers run down and forward round the shooting hand's). */
  supportCant: 18,
  /** The shooting fingers close round the grip until the middle fingertip is past this far side (from the grip point; a plane square to the gun's right), no further. */
  wrap: [-0.022, 0, 0] as number[],
  /** ...and is no further ahead than this (from the grip point: the front strap, about 3 cm ahead of it): round the grip, not across ahead of it. */
  wrapFront: [0, 0, 0.03] as number[],
  /** The trigger finger's way (gun axes; [] closes it with the others): along the frame's right side, a little down, over the trigger guard. */
  triggerFinger: [-0.12, -0.18, 1] as number[],
  /** The shooting thumb's way (gun axes; [] leaves it as the clip has it). */
  thumbR: [0, -0.1, 1] as number[],
  /** The support hand's fingers' and palm's ways (gun axes). */
  supportFingers: [0.1, 0.25, 0.8] as number[],
  supportPalm: [1, 0.15, 0] as number[],
  /** The support point moved by this in first person (the content's is third person's too). */
  supportShift: [0.006, 0, 0] as number[],
  /** In first person the support palm is moved across (the gun's right), at most this far either way (m), to lie on the shooting fingers' skin. */
  supportOnTips: 0.02,
  /** Where the middle of the support hand's knuckle line goes from the support point. */
  supportKnuckles: [0, 0.006, 0.012] as number[],
  /** The support fingers close round the front of the shooting hand's until the middle fingertip is past this (from the support point; a plane square to the gun's right). */
  supportWrap: [0.035, 0, 0] as number[],
  /** ...and no further ahead than this (from the support point): round the shooting hand's fingers, not out ahead of them. */
  supportFront: [0, 0, 0.035] as number[],
  /** How far a laid thumb's joints are straightened (1: straight on from the joint before). */
  thumbStraight: 0.8,
  /** The support thumb's way (gun axes; [] leaves it as the clip has it). */
  thumbL: [0.2, 0, 1] as number[],
  /** Third person, by the gun's points: the shooting thumb laid toward this point from the trigger (right, up, ahead; m): the frame's left side... */
  thumbAtR: [-0.022, 0.01, 0.01] as number[],
  /** ...and the support thumb toward this one, under it and ahead of the guard. */
  thumbAtL: [-0.03, -0.004, 0.05] as number[],
  /** Third person, a two-handed pistol: the shooting palm no higher than this share of the arm's reach under the shoulder (handsLowered)... */
  handDrop: 0.1,
  /** ...and no further from it than this share of the reach (the elbows bent a little)... */
  armStretch: 0.9,
  /** ...(false: the clips' height, as before 2026-12-09; the grip page's before). */
  armsHang: true,
  /** Third person, by the gun's points: the support hand set and wrapped by them (false: as before 2026-12-09, the grip page's before)... */
  strapSupport: true,
  /** ...its knuckles' lean past the grip's rake (degrees)... */
  strapCant: 0,
  /** ...the index finger's skin root this far from the front strap point (right, up, ahead; m): front left of the shooting fingers, under the guard... */
  strapKnuckles: [-0.04, -0.012, 0.025] as number[],
  /** ...each of its fingertips brought toward this spot from the strap (right, up from its own knuckle's height, ahead; m): on the shooting fingers at the grip's right... */
  strapTip: [0.025, 0, 0.02] as number[],
  /** ...no higher than this from the strap (m; under the trigger guard). */
  strapTipBelow: -0.006,
  /** ...and pushed out off the shooting fingertips (palmOnTips), its knuckles turned back round the front by this share of what its fingers fall short (0: not)... */
  strapTurn: 1,
  /** ...a finger reaching this share of its length across from its knuckle, wrapped (measured: 0.9-1). */
  strapReach: 0.9,
  supportTipsIn: 0,
};

/** A support fingertip may stand out past the shooting fingers' outside by this much (m, world). */
const TIPS_OUT = 0.004;

/**
 * A held gun is drawn this much bigger than its model in third person (owner, 2026-12-09: the guns read small in the
 * characters' hands), its hold's points with it so the hands land as before; first person, pickups, hit shapes and
 * every gameplay value keep the model's size. Melee weapons and shields keep theirs, and so do long guns: a long
 * gun's size is set by the body holding it (its stock at the shoulder, the support hand on its handguard), and drawn
 * bigger its handguard went 5-7 cm further out, past shorter arms' reach (the shotgun on 11 looks; CI, 2026-12-09).
 * A pistol is held wholly in the hands, so only its size against the hand shows.
 */
export const HELD_GUN_3P = 1.15;

/** Draw a pistol put in a third-person hand at HELD_GUN_3P (once per node; not a long gun or a melee weapon). */
function growHeld(weapon: TransformNode, grip: WeaponHold | null): void {
  if (!grip || grip.style !== 'pistol' || weapon.metadata?.heldScale) return;
  weapon.scaling.scaleInPlace(HELD_GUN_3P);
  weapon.metadata = { ...(weapon.metadata ?? {}), heldScale: HELD_GUN_3P };
}

/** How much bigger than its model a held gun is drawn (growHeld; 1 for one not grown). */
function heldScaleOf(weapon: TransformNode | null | undefined): number {
  const k = (weapon?.metadata as { heldScale?: number } | null | undefined)?.heldScale;
  return typeof k === 'number' && k > 0 ? k : 1;
}

/** A hand's across (world, unit: index knuckle side from the little finger's), as closeHand reads it. */
function acrossOf(space: SkeletonSpace, arm: Arm): Vector3 {
  const a = space.pos(arm.index).subtract(space.pos(arm.pinky));
  return a.lengthSquared() > 1e-12 ? a.normalize() : a;
}

/** The way (world, unit) from a chain's base joint to `target` (world). */
function towardPoint(chain: readonly TransformNode[], target: Vector3): Vector3 {
  const base = chain[0];
  if (!base) return Vector3.Zero();
  freshWorld(base);
  const d = target.subtract(base.getAbsolutePosition());
  return d.lengthSquared() > 1e-12 ? d.normalize() : d;
}

/** Down a grip raked back `degrees` from upright (its foot further back), in the world: a hand's knuckle line, index to little finger. */
/**
 * A hovering body's lift per metre of its look's `hover` (its parent's metres): the body as fitted and sized (view.ts
 * fitCharacter, menuScene) stands its size times 1.8 m, so its lift scales with it as its hit shapes do.
 */
export function hoverScaleOf(ch: Pick<CharacterInstance, 'root'>): number {
  const root = ch.root;
  freshWorld(root);
  const { min, max } = root.getHierarchyBoundingVectors(true);
  const parentScale = (root.parent as TransformNode | null)?.absoluteScaling.y || 1;
  const tall = (max.y - min.y) / parentScale;
  return tall > 0.3 && Number.isFinite(tall) ? tall / HOVER_STAND : 1;
}
/** The standing height every character is fitted to (PLAYER.height). */
const HOVER_STAND = 1.8;

function rakedLine(gun: { up: Vector3; ahead: Vector3; right: Vector3 }, degrees: number): Vector3 {
  const a = (degrees * Math.PI) / 180;
  return gun.up.scale(-Math.cos(a)).subtract(gun.ahead.scale(Math.sin(a))).normalize();
}

/** A way in the gun's axes (right, up, ahead) in the world, unit; zero for `[]`. */
function gunDir(gun: { up: Vector3; ahead: Vector3; right: Vector3 }, v: readonly number[]): Vector3 {
  if (v.length < 3) return Vector3.Zero();
  const d = gun.right.scale(v[0]!).add(gun.up.scale(v[1]!)).add(gun.ahead.scale(v[2]!));
  return d.lengthSquared() > 1e-12 ? d.normalize() : d;
}

/**
 * Lay a thumb along `dir` (world, unit): its base joint turned so the thumb runs from it to its tip that way (the
 * clips leave a thumb standing up off the hand, made for a handguard). Blended by `weight`; zero `dir` leaves it.
 */
function pointThumb(space: SkeletonSpace, arm: Arm, dir: Vector3, weight: number): void {
  layChain(space, arm.thumbs, dir, weight);
}

/** Lay a finger's or thumb's chain (base first) along `dir` (world, unit), its joints straightened most of the way first (pointThumb). */
function layChain(space: SkeletonSpace, chain: readonly TransformNode[], dir: Vector3, weight: number): void {
  if (chain.length < 2 || weight <= 0 || dir.lengthSquared() < 1e-8) return;
  // Its joints straightened first (most of the way: the clips bend a thumb round a handguard, its tip down).
  for (let i = 1; i < chain.length - 1; i++) {
    const before = space.pos(chain[i]!).subtract(space.pos(chain[i - 1]!));
    const now = space.pos(chain[i + 1]!).subtract(space.pos(chain[i]!));
    if (before.lengthSquared() < 1e-12 || now.lengthSquared() < 1e-12) continue;
    const want = Vector3.Lerp(now.normalizeToNew(), before.normalizeToNew(), PISTOL.thumbStraight);
    if (want.lengthSquared() > 1e-8) space.setRot(chain[i]!, turn(now, want).multiply(space.rot(chain[i]!)), weight);
  }
  const base = chain[0]!;
  const now = space.pos(chain[chain.length - 1]!).subtract(space.pos(base));
  freshWorld(base);
  const p = base.getAbsolutePosition();
  const want = space.point(p.add(dir)).subtract(space.point(p));
  if (now.lengthSquared() < 1e-12 || want.lengthSquared() < 1e-12) return;
  space.setRot(base, turn(now, want).multiply(space.rot(base)), weight);
}

/** Third-person long gun: the way the shooting thumb lies (the gun's right, up, ahead): over the grip, forward along its far side. */
const LONG_THUMB = [-0.6, -0.1, 0.8] as const;

/** The grip page's live tune of the first-person pistol hold (`__grips.pistol`). */
export function setPistolTune(tune: Partial<typeof PISTOL>): typeof PISTOL {
  return Object.assign(PISTOL, tune);
}

/** How far (world) a hand's knuckle line is from its wrist joint, as posed (0 without fingers). */
function handLength(arm: Arm): number {
  const k = knuckleCentre(arm);
  if (!k) return 0;
  freshWorld(arm.hand);
  return Vector3.Distance(k, arm.hand.getAbsolutePosition());
}

/** A hand mark (handProbe.MARK) from its joints, for a hand without skin to read (a test's rig): its fingers' first and last joints. */
function jointMark(arm: Arm, mark: number): Vector3 {
  const chains = arm.fingers.filter((c) => c.length);
  const at = (j: TransformNode | undefined) => {
    if (!j) return Vector3.Zero();
    freshWorld(j);
    return j.getAbsolutePosition().clone();
  };
  const first = chains[0];
  const mid = chains[1] ?? first;
  const last = chains[chains.length - 1];
  switch (mark) {
    case MARK.indexRoot:
      return at(first?.[0]);
    case MARK.indexTip: {
      // The last joint is the end phalanx's root: its pad lies on along it (about half the segment before it).
      const n = first?.length ?? 0;
      const end = at(first?.[n - 1]);
      if (n < 2) return end;
      const prev = at(first![n - 2]);
      return end.add(end.subtract(prev).scale(0.5));
    }
    case MARK.middleRoot:
      return at(mid?.[0]);
    case MARK.middleTip:
      return at(mid?.[mid.length - 1]);
    case MARK.littleRoot:
      return at(last?.[0]);
    case MARK.littleTip:
      return at(last?.[last.length - 1]);
    default:
      return Vector3.Lerp(at(arm.thumbs[0] ?? arm.thumb), at(first?.[0]), 0.5);
  }
}

/**
 * Close a hand's fingers round a grip by their skin as drawn (`mark`): each finger joint turned about the knuckle
 * line, as closeHand's wrap does, as far as it takes the middle fingertip past the grip's far side (the plane `wrap`)
 * and no further ahead than `front`, found by halving (or all the way where it never gets there). Blended by `weight`.
 */
function closeOnSkin(space: SkeletonSpace, arm: Arm, mark: (i: number) => Vector3, weight: number, wrap: { at: Vector3; out: Vector3 }, front: { at: Vector3; dir: Vector3 }): void {
  weight *= arm.curl * curlShare;
  const chains = arm.fingers.filter((c) => c.length);
  if (weight <= 0 || !chains.length) return;
  const across = space.pos(arm.index).subtract(space.pos(arm.pinky));
  if (across.lengthSquared() < 1e-12) return;
  across.normalize();
  const base = chains.map((c) => c.map((j) => space.rot(j)));
  const curl = [0.9, 1.1, 0.7];
  const apply = (turn: number) =>
    chains.forEach((c, ci) => c.forEach((j, i) => space.setRot(j, Quaternion.RotationAxis(across, turn * (curl[i] ?? 0.7)).multiply(base[ci]![i]!), 1)));
  const past = () => Vector3.Dot(mark(MARK.middleTip).subtract(wrap.at), wrap.out);
  const ahead = () => Vector3.Dot(mark(MARK.middleTip).subtract(front.at), front.dir);
  // Which way closes: the way that takes the middle fingertip further round toward the far side.
  apply(0.6);
  const plus = past();
  apply(-0.6);
  const sign = past() > plus ? -1 : 1;
  const ok = (t: number) => {
    apply(sign * t);
    return past() >= 0 && ahead() <= 0;
  };
  let t = 1;
  if (ok(1)) {
    let lo = 0;
    let hi = 1;
    for (let k = 0; k < 6; k++) {
      const m = (lo + hi) / 2;
      if (ok(m)) hi = m;
      else lo = m;
    }
    t = hi;
  }
  apply(sign * t * weight);
  // Then each of the middle, ring and little fingers bent further at its outer joints till its tip lies on the far side
  // (bendTipsIn): closed at the knuckle alone, a long finger round a small grip stood straight out past its far side,
  // the pirate's glove's fingers spikes beside the grip (owner, 2026-12-09).
  bendTipsIn(space, chains.slice(1), across, wrap, weight);
}

/**
 * Third person, a pistol by its points (owner, 2026-12-09): the support hand's fingers wrapped round the front of the
 * shooting hand's. Each finger is first laid straight from its knuckle, square to the grip's raked `line` (world), then
 * closed about that line (padOnTrigger's search: the knuckle's turn, the outer joints' bend, the spread) till its tip
 * (by its joints) is as near as it gets to a spot on the grip's right (`PISTOL.strapTip` from the front strap `strap`,
 * world) at its own knuckle's height, never above `strapTipBelow` (a tip higher is costed: the trigger guard).
 * (A clip's curl about the hand's own knuckle line, which needn't run with the grip's, turned the tips up into the
 * trigger guard as they closed: the pirate's glove.)
 */
function wrapSupport(space: SkeletonSpace, arm: Arm, strap: Vector3, gun: { up: Vector3; ahead: Vector3; right: Vector3 }, line: Vector3, scale: number, weight: number): void {
  const chains = arm.fingers.filter((c) => c.length);
  if (weight <= 0 || !chains.length) return;
  const at = (j: TransformNode) => {
    freshWorld(j);
    return j.getAbsolutePosition().clone();
  };
  // The end of a chain's last joint (its leaf, or on along it), and its pad most of the way there (world).
  const end = (c: readonly TransformNode[]) => {
    const last = c[c.length - 1]!;
    const leaf = last.getChildTransformNodes(true)[0];
    if (leaf) return at(leaf);
    return c.length >= 2 ? at(last).add(at(last).subtract(at(c[c.length - 2]!)).scale(0.7)) : null;
  };
  const pad = (c: readonly TransformNode[]) => () => {
    const e = end(c);
    return e ? Vector3.Lerp(at(c[c.length - 1]!), e, 0.8) : at(c[c.length - 1]!);
  };
  const o = at(chains[0]![0]!);
  const axis = space.point(o.add(line)).subtract(space.point(o)).normalize();
  const straighten = (c: readonly TransformNode[]) => {
    for (let i = 0; i < c.length; i++) {
      const e = i + 1 < c.length ? space.pos(c[i + 1]!) : (() => {
        const w = end(c);
        return w ? space.point(w) : null;
      })();
      if (!e) return;
      const d = e.subtract(space.pos(c[i]!));
      const want = i === 0 ? d.subtract(axis.scale(Vector3.Dot(d, axis))) : space.pos(c[i]!).subtract(space.pos(c[i - 1]!));
      if (d.lengthSquared() < 1e-12 || want.lengthSquared() < 1e-12) continue;
      space.setRot(c[i]!, turn(d, want).multiply(space.rot(c[i]!)), weight);
    }
  };
  const below = strap.add(gun.up.scale(PISTOL.strapTipBelow * scale));
  const over = (t: Vector3) => 4 * Math.max(0, Vector3.Dot(t.subtract(below), gun.up));
  for (const c of chains) {
    straighten(c);
    const height = Math.min(Vector3.Dot(at(c[0]!).subtract(strap), gun.up), PISTOL.strapTipBelow * scale);
    const target = strap
      .add(gun.right.scale(PISTOL.strapTip[0]! * scale))
      .add(gun.up.scale(height + PISTOL.strapTip[1]! * scale))
      .add(gun.ahead.scale(PISTOL.strapTip[2]! * scale));
    padOnTrigger(space, arm, c, pad(c), target, weight, { bend: 1.2, spread: 0.6, from: 0.6, rounds: 3 }, line, over);
  }
}

/** A finger chain's length (world, as drawn): knuckle to its last joint's end (its leaf, or the last bone again on along it). */
function fingerLength(chain: readonly TransformNode[]): number {
  const at = (j: TransformNode) => {
    freshWorld(j);
    return j.getAbsolutePosition().clone();
  };
  let length = 0;
  for (let i = 1; i < chain.length; i++) length += Vector3.Distance(at(chain[i]!), at(chain[i - 1]!));
  const last = chain[chain.length - 1]!;
  const leaf = last.getChildTransformNodes(true)[0];
  return length + (leaf ? Vector3.Distance(at(leaf), at(last)) : chain.length >= 2 ? 0.7 * Vector3.Distance(at(last), at(chain[chain.length - 2]!)) : 0);
}

/**
 * Each of `chains` (finger chains, knuckle first) bent further at its outer joints about `across` (world), the way
 * that brings its tip in, till its tip is no more than FAR_TIP out past the plane `wrap` (through `at`, facing `out`; or each of several),
 * at most FAR_BEND more a joint; found by halving. Blended by `weight`.
 */
function bendTipsIn(space: SkeletonSpace, chains: readonly (readonly TransformNode[])[], across: Vector3, wrap: { at: Vector3; out: Vector3 } | readonly { at: Vector3; out: Vector3 }[], weight: number): void {
  const planes = Array.isArray(wrap) ? wrap : [wrap as { at: Vector3; out: Vector3 }];
  if (weight <= 0) return;
  const outer = (c: readonly TransformNode[]) => {
    const n = c.length;
    const end = space.pos(c[n - 1]!);
    return n >= 2 ? end.add(end.subtract(space.pos(c[n - 2]!)).scale(0.6)) : end;
  };
  for (const c of chains) {
    if (c.length < 3) continue;
    const kept = c.map((j) => space.rot(j));
    let sign = 1;
    const bend = (e: number) => c.forEach((j, i) => i > 0 && space.setRot(j, Quaternion.RotationAxis(across, sign * e * weight).multiply(kept[i]!), 1));
    const out = () => {
      const tip = outer(c);
      return Math.max(...planes.map((p) => Vector3.Dot(tip.subtract(p.at), p.out)));
    };
    const was = out();
    if (was <= FAR_TIP) continue;
    // (The way that brings the tip in: toward the palm.)
    bend(FAR_BEND / 2);
    const plus = out();
    sign = -1;
    bend(FAR_BEND / 2);
    if (plus < out()) sign = 1;
    let lo = 0;
    let hi = FAR_BEND;
    bend(hi);
    // (Where the most bend can't bring it in, the most if that's nearer, else none.)
    if (out() > FAR_TIP) {
      if (out() > was) bend(0);
      continue;
    }
    for (let k = 0; k < 5; k++) {
      const m = (lo + hi) / 2;
      bend(m);
      if (out() <= FAR_TIP) hi = m;
      else lo = m;
    }
    bend(hi);
  }
}

/** A closed finger's tip may lie this far out past the grip's far side (m, world)... */
const FAR_TIP = 0.012;
/** ...its outer joints bent at most this much more each (radians) to bring it in. */
const FAR_BEND = 0.9;

/**
 * A trigger finger's pad onto the trigger: its chain turned about the knuckle line (the knuckle, and the outer joints'
 * bend) and spread about the palm's normal, from where it is, to where its tip (`tip`, as drawn) comes nearest
 * `trigger` (world). Found by golden-section searches, one turn at a time; blended by `weight`.
 */
function padOnTrigger(space: SkeletonSpace, arm: Arm, chain: readonly TransformNode[], tip: () => Vector3, trigger: Vector3, weight: number, most: { bend: number; spread: number; from?: number; rounds?: number } = { bend: 1.2, spread: 0.6 }, axis?: Vector3, over?: (tip: Vector3) => number): void {
  if (weight <= 0 || !chain.length) return;
  // (`axis`, world: the line it closes about instead of its knuckles', a support finger's round the grip.)
  const root = axis ? (freshWorld(chain[0]!), chain[0]!.getAbsolutePosition().clone()) : null;
  const across = root && axis ? space.point(root.add(axis)).subtract(space.point(root)) : space.pos(arm.index).subtract(space.pos(arm.pinky));
  const along = space.pos(chain[Math.min(1, chain.length - 1)]!).subtract(space.pos(chain[0]!));
  if (across.lengthSquared() < 1e-12 || along.lengthSquared() < 1e-12) return;
  across.normalize();
  // Its spread: the whole finger swung about the palm's normal at its knuckle (toward the little finger, or away).
  const spreadAxis = Vector3.Cross(across, along).normalize();
  const base = chain.map((j) => space.rot(j));
  // Its knuckle's turn (`knuckle`), and its two outer joints' further bend (`bend`, the end one a little less: as a
  // finger bends); world turns, each joint's the sum of those before it.
  let knuckle = 0;
  let bend = most.from ?? 0;
  let spread = 0;
  const apply = (k: number, b: number, sp: number) => {
    const swing = Quaternion.RotationAxis(spreadAxis, sp);
    chain.forEach((j, i) => space.setRot(j, swing.multiply(Quaternion.RotationAxis(across, k + b * Math.min(i, 1.7))).multiply(base[i]!), 1));
  };
  const golden = (f: (x: number) => number, lo: number, hi: number) => {
    const g = (Math.sqrt(5) - 1) / 2;
    let a = hi - g * (hi - lo);
    let b = lo + g * (hi - lo);
    let fa = f(a);
    let fb = f(b);
    for (let k = 0; k < 8; k++) {
      if (fa < fb) {
        hi = b;
        b = a;
        fb = fa;
        a = hi - g * (hi - lo);
        fa = f(a);
      } else {
        lo = a;
        a = b;
        fa = fb;
        b = lo + g * (hi - lo);
        fb = f(b);
      }
    }
    return (lo + hi) / 2;
  };
  const miss = (k: number, b: number, sp: number) => {
    apply(k, b, sp);
    // (`over`: a cost added for where the tip may not go, a support fingertip up into the trigger guard.)
    const t = tip();
    return Vector3.Distance(t, trigger) + (over ? over(t) : 0);
  };
  // Knuckle, spread, bend, twice over (each a 1-D search: about 60 small poses, on the evaluations that pose the hand).
  for (let round = 0; round < (most.rounds ?? 2); round++) {
    knuckle = golden((k) => miss(k, bend, spread), -1, 1);
    spread = golden((sp) => miss(knuckle, bend, sp), -most.spread, most.spread);
    bend = golden((b) => miss(knuckle, b, spread), -0.3, most.bend);
  }
  apply(knuckle * weight, bend * weight, spread * weight);
}

/** alignKnuckles by a given line on the hand (world): turned about the palm's normal till `now` runs along `line`. */
function alignLine(space: SkeletonSpace, arm: Arm, now: Vector3, line: Vector3, weight: number): void {
  const n = palmNormal(arm);
  if (!n || weight <= 0 || line.lengthSquared() < 1e-8 || now.lengthSquared() < 1e-8) return;
  freshWorld(arm.hand);
  const o = arm.hand.getAbsolutePosition().clone();
  const toSpace = (v: Vector3) => space.point(o.add(v)).subtract(space.point(o));
  const ns = toSpace(n).normalize();
  const flat = (v: Vector3) => v.subtract(ns.scale(Vector3.Dot(v, ns)));
  const a = flat(toSpace(now));
  const b = flat(toSpace(line));
  if (a.lengthSquared() < 1e-12 || b.lengthSquared() < 1e-12) return;
  space.setRot(arm.hand, turn(a, b).multiply(space.rot(arm.hand)), weight);
}

/**
 * A two-handed pistol's point that third person sets in the clip's palm (the gun placed by it before the hands are
 * seated): the grip's middle under its strap and web where the gun has them (a flintlock's `grip` is its butt's,
 * first person's), else its grip point.
 */
export function palmAnchor(grip: WeaponHold): ModelPoint {
  const { strap, web } = grip;
  if (!strap || !web) return grip.grip;
  return [0, (strap[1] + web[1]) / 2 - PALM_ANCHOR_DOWN, (strap[2] + web[2]) / 2 - PALM_ANCHOR_BACK];
}
const PALM_ANCHOR_DOWN = 0.01;
const PALM_ANCHOR_BACK = 0.015;

/** The middle of a hand's knuckle line (world): its finger chains' first joints, averaged. Null without fingers. */
function knuckleCentre(arm: Arm): Vector3 | null {
  const sum = Vector3.Zero();
  let n = 0;
  for (const chain of arm.fingers) {
    const root = chain[0];
    if (!root) continue;
    freshWorld(root);
    sum.addInPlace(root.getAbsolutePosition());
    n++;
  }
  return n ? sum.scale(1 / n) : null;
}

/**
 * A hand set on a grip by its knuckles: `palmAt` (where palmOnGrip puts its palm, the right way off the grip's centre
 * line) moved in the palm's own plane until the middle of its knuckle line is at `knuckles` (or as near as that plane
 * allows). The fingers bend at their knuckles, so this is what decides where they wrap.
 */
function seated(arm: Arm, palmAt: Vector3, knuckles: Vector3, inward = false, ref: () => Vector3 | null = () => knuckleCentre(arm)): Vector3 {
  const k = ref();
  const n = palmNormal(arm);
  if (!k || !n) return palmAt;
  const d = knuckles.subtract(k.add(palmAt.subtract(palmWorld(arm))));
  const across = Vector3.Dot(d, n);
  // `inward`: also toward the grip (along the palm's normal, never away from it) where the knuckles stand further out
  // than `knuckles`: a thick hand's palm offset (half its measured thickness) left them too far from a pistol's grip
  // for the fingers to reach round it (George S. Patton's, 2 cm off the grip's side: owner, 2026-12-05).
  return palmAt.add(d.subtract(n.scale(inward ? Math.min(0, across) : across)));
}

/**
 * Out of a hand's palm, square to its fingers (world, unit; null when it can't tell). A rig hand's palm side is
 * read from its thumb, which needn't lie square to the fingers.
 */
function palmNormal(arm: Arm): Vector3 | null {
  const { along, palm } = handAxes(arm);
  const n = palm.subtract(along.scale(Vector3.Dot(palm, along)));
  return n.lengthSquared() > 1e-8 ? n.normalize() : null;
}

/**
 * Turn a hand about its palm's normal until its knuckle line (index to little finger) runs along `line` (world): the
 * fingers close square to that line (closeHand), so round a grip that runs that way. The knuckles needn't stand
 * square to a hand's length (an index knuckle sits ahead of the little finger's), so the hand's length won't do.
 */
function alignKnuckles(space: SkeletonSpace, arm: Arm, line: Vector3, weight: number): void {
  const chains = arm.fingers.filter((c) => c.length > 0);
  const n = palmNormal(arm);
  if (chains.length < 2 || !n || weight <= 0 || line.lengthSquared() < 1e-8) return;
  freshWorld(arm.hand);
  const o = arm.hand.getAbsolutePosition().clone();
  const toSpace = (v: Vector3) => space.point(o.add(v)).subtract(space.point(o));
  const ns = toSpace(n).normalize();
  const flat = (v: Vector3) => v.subtract(ns.scale(Vector3.Dot(v, ns)));
  const now = flat(space.pos(chains[chains.length - 1]![0]!).subtract(space.pos(chains[0]![0]!)));
  const want = flat(toSpace(line));
  if (now.lengthSquared() < 1e-12 || want.lengthSquared() < 1e-12) return;
  space.setRot(arm.hand, turn(now, want).multiply(space.rot(arm.hand)), weight);
}

/** Where to put a palm so the grip point sits inside the closed hand rather than in the palm itself (`cup`: a support hand under a handguard). */
export function palmOnGrip(arm: Arm, gripPoint: Vector3, scale: number, cup = false): Vector3 {
  return palmOnGripBy(arm, scale, cup)(gripPoint);
}

/**
 * palmOnGrip for many grip points on one hand that doesn't move between them: the hand's offsets read once (each read
 * forces the hand's world matrices: the support hand's slide along a handguard tried up to forty points a frame, and
 * read them afresh for every one, 2026-11-23). The same numbers as palmOnGrip, point for point.
 */
function palmOnGripBy(arm: Arm, scale: number, cup = false): (gripPoint: Vector3) => Vector3 {
  const side = palmSideWorld(arm).scale(arm.gripOffset * scale);
  const back = cup ? handAxes(arm).along.scale(CUP_BACK * arm.span * scale) : null;
  return (gripPoint) => {
    const at = gripPoint.subtract(side);
    return back ? at.subtract(back) : at;
  };
}

/**
 * First person: a support point out of the arm's reach (from the shoulder at `shoulder`) slides back along the handguard
 * toward the grip, a centimetre at a time, until the arm reaches it or it is SUPPORT_MIN_AHEAD ahead of the grip, or
 * `most` (model m) back: the whole hand stays clear of the magazine (Guard.clear; the shoulder comes further instead).
 * `at`: the palm's place for the support point itself; `point`: model to world. Returns the palm's place.
 */
export function slideSupport(arm: Arm, grip: WeaponHold, support: ModelPoint, at: Vector3, shoulder: Vector3, reach: number, point: (p: ModelPoint) => Vector3, scale: number, most = Infinity): Vector3 {
  const room = Math.min(most, Math.max(0, support[2] - grip.grip[2] - SUPPORT_MIN_AHEAD));
  const cup = grip.style === 'long';
  // (Nothing moves while it slides: the hand's offsets are read once, at its first step.)
  // (`?perfoff=gripfit`: read afresh at every step, as before 2026-11-23.)
  const fast = gripFitOn();
  let palmAt: ((p: Vector3) => Vector3) | null = null;
  let back = 0;
  while (back < room && Vector3.Distance(shoulder, at) > reach) {
    back = Math.min(room, back + 0.01);
    const p = point([support[0], support[1], support[2] - back]);
    at = fast ? (palmAt ??= palmOnGripBy(arm, scale, cup))(p) : palmOnGrip(arm, p, scale, cup);
  }
  return at;
}

/**
 * Where to put a support palm cupping a handguard from below with the guard's underside at `under` (world): half the
 * hand's thickness below it, and back along the fingers as palmOnGrip's cup (so the fingers reach round the guard).
 */
function palmUnder(arm: Arm, under: Vector3, scale: number): Vector3 {
  const rest = Math.max(MIN_GRIP_OFFSET, arm.gripOffset - (GRIP_RADIUS_MEASURED - REF_HAND_THICKNESS / 2));
  return under.subtract(palmSideWorld(arm).scale(rest * scale)).subtract(handAxes(arm).along.scale(CUP_BACK * arm.span * scale));
}

/** Unit vector out of the palm (the side the fingers close toward), in world space. */
function palmSideWorld(arm: Arm): Vector3 {
  if (arm.frame) return handAxes(arm).palm;
  for (const n of [arm.hand, arm.knuckle, arm.index, arm.pinky, arm.thumb]) freshWorld(n);
  const wrist = arm.hand.getAbsolutePosition();
  const forward = arm.knuckle.getAbsolutePosition().subtract(wrist).normalize();
  const across = arm.index.getAbsolutePosition().subtract(arm.pinky.getAbsolutePosition()).normalize();
  const towardThumb = arm.thumb.getAbsolutePosition().subtract(wrist);
  const side = towardThumb.subtract(forward.scale(Vector3.Dot(towardThumb, forward))).subtract(across.scale(Vector3.Dot(towardThumb, across)));
  return side.lengthSquared() > 1e-10 ? side.normalize() : Vector3.Zero();
}

/**
 * How far (world) the middle of the hand's width sits from its palm point, across the fingers: a hand on a pistol's
 * grip is set by it (see gripPlaced). A measured hand's middle is its skin's (skinHandFrame `centre`: its finger
 * joints needn't lie where its skin does), the rig's its middle knuckle.
 */
export function knuckleLine(arm: Arm): Vector3 {
  const { along, palm } = handAxes(arm);
  const across = Vector3.Cross(palm, along);
  if (across.lengthSquared() < 1e-10) return Vector3.Zero();
  across.normalize();
  freshWorld(arm.hand);
  freshWorld(arm.knuckle);
  const middle = arm.frame?.centre ? Vector3.TransformCoordinates(arm.frame.centre, arm.hand.getWorldMatrix()) : arm.knuckle.getAbsolutePosition();
  return across.scale(Vector3.Dot(middle.subtract(palmWorld(arm)), across));
}

/** World directions of a hand's fingers (wrist to tips) and palm: the measured frame, or the rig's knuckles. */
function handAxes(arm: Arm): { along: Vector3; palm: Vector3 } {
  freshWorld(arm.hand);
  if (arm.frame) {
    const m = arm.hand.getWorldMatrix();
    return { along: Vector3.TransformNormal(arm.frame.along, m).normalize(), palm: Vector3.TransformNormal(arm.frame.palm, m).normalize() };
  }
  freshWorld(arm.knuckle);
  const along = arm.knuckle.getAbsolutePosition().subtract(arm.hand.getAbsolutePosition()).normalize();
  for (const n of [arm.index, arm.pinky, arm.thumb]) freshWorld(n);
  const wrist = arm.hand.getAbsolutePosition();
  const across = arm.index.getAbsolutePosition().subtract(arm.pinky.getAbsolutePosition()).normalize();
  const towardThumb = arm.thumb.getAbsolutePosition().subtract(wrist);
  const side = towardThumb.subtract(along.scale(Vector3.Dot(towardThumb, along))).subtract(across.scale(Vector3.Dot(towardThumb, across)));
  return { along, palm: side.lengthSquared() > 1e-10 ? side.normalize() : Vector3.Zero() };
}

/**
 * The hands being placed belong to a body drawn in a mirror (the left arm of a pair, gripPlaced's caller): a gun's
 * right side, worked out as a cross product, is then the other way in the world.
 */
let viewMirrored = false;

/**
 * The shield arm in third person (CharacterAnimator.placeShield): where the shield's grip goes from the left shoulder,
 * in the arm's reaches (ahead, down, out to the left), and how far it is turned outward (rad).
 */
export const SHIELD_HOLD_3P = { ahead: 0.55, down: 0.45, out: 0.18, turn: 0.3 } as const;
/**
 * The match's parts of the shield arm in third person (game/shieldArm3p.ts, installed by the match's view with
 * useShieldArm3p, so the menu's first load stays in its budget: docs/LOADING.md): the shield raised on the second
 * trigger, and the melee weapons' guards (Character Select loads them too when its hero holds a melee weapon).
 */
export interface ShieldArm3p {
  /** The shield's hold raised `up` (0..1) of the way, as SHIELD_HOLD_3P's numbers. */
  raised(up: number): { ahead: number; down: number; out: number; turn: number };
  /**
   * Puts the right hand in a melee weapon's guard (from its `shoulder`; `facing`: the body's turn to the aim) and says
   * where the weapon goes: a one-handed `blade` (or axe), alone or beside a shield, or a `spear` (two-handed low; one
   * hand beside a shield).
   */
  guard(space: SkeletonSpace, arm: Arm, shoulder: Vector3, grip: ModelPoint, facing: Quaternion, scale: number, ik: number, kind: MeleeGuardKind, edgeY?: boolean, swing?: number | null): { pos: Vector3; rot: Quaternion };
  /** The free left arm beside a one-handed blade with no shield: down by the side (from its `shoulder`). */
  rest(space: SkeletonSpace, arm: Arm, shoulder: Vector3, facing: Quaternion, scale: number, ik: number): void;
  /** A one-handed blade's fist round its handle (meleeFist) for the weapon's world matrix; `edgeY`: its edge along y. */
  fist(weapon: Matrix, edgeY: boolean): { fingers: Vector3; palm: Vector3; thumb: Vector3 };
  /** Whether a held blade's edge runs along its model's y (meleeView edgeAlongY: wider in y than in x, in its own frame). */
  edgeY(weapon: TransformNode): boolean;
  /**
   * A melee weapon held in its guard (owner 2026-11-30, "Melee weapons held like guns"): the right arm `r` posed to it
   * (and, for a blade with no shield, the free left arm `l` at rest), from the shoulders `rAt` and `lAt`; `shield`: one
   * worn; `weapon`: the model held (which way a blade's edge runs: edgeY, measured once); `look`: the character (some keep
   * the spear's older guard: SPEAR_KEPT). Returns where the weapon goes, whether the hold keeps its support hand (a
   * spear's, with no shield), whether that hand slides back along the shaft to where its arm reaches (slideBack), and a
   * blade's thumb (meleeFist: over the front of the fingers).
   */
  melee(space: SkeletonSpace, r: Arm, l: Arm, rAt: Vector3, lAt: Vector3, grip: WeaponHold, facing: Quaternion, scale: number, ik: number, shield: boolean, weapon: TransformNode | null, look: string | undefined, swing?: number | null): { gripped: { pos: Vector3; rot: Quaternion }; support: boolean; slides: boolean; thumb?: Vector3 };
  /** How far (model m, at most `most`) a spear's front hand slides back along the shaft (`along`) from `at` for an arm held at `reach` from `shoulder`. */
  slideBack(shoulder: Vector3, at: Vector3, along: Vector3, reach: number, most: number, scale: number): number;
}
/** Which melee guard (ShieldArm3p.guard). */
export type MeleeGuardKind = 'haft' | 'blade' | 'bladeShield' | 'spear' | 'spearKept' | 'spearShield';
let shieldArm3p: ShieldArm3p | null = null;
/** The hands and feet on a ladder's rungs (ladderPose.ts), installed by the match's view: out of the menu's first load. */
let climbParts: ClimbParts | null = null;
export function useClimbPose(parts: ClimbParts): void {
  climbParts = parts;
}
export function useShieldArm3p(parts: ShieldArm3p): void {
  shieldArm3p = parts;
}

/** A gun's axes in the world (left-handed): up, ahead along the barrel, and its right, whether or not its node is mirrored. */
export function gunAxes(weapon: Matrix): { up: Vector3; ahead: Vector3; right: Vector3 } {
  const up = Vector3.TransformNormal(new Vector3(0, 1, 0), weapon).normalize();
  const ahead = Vector3.TransformNormal(new Vector3(0, 0, 1), weapon).normalize();
  const right = Vector3.Cross(up, ahead).normalize();
  return { up, ahead, right: viewMirrored ? right.scaleInPlace(-1) : right };
}

/** Turn a hand (in the skeleton's space, blended by `weight`) so its fingers run along `fingers` and its palm faces `palm` (world). */
export function turnHand(space: SkeletonSpace, arm: Arm, fingers: Vector3, palm: Vector3, weight: number): void {
  const now = handAxes(arm);
  if (now.palm.lengthSquared() < 1e-8) return;
  freshWorld(arm.hand);
  const wrist = arm.hand.getAbsolutePosition().clone();
  const dir = (world: Vector3) => space.point(wrist.add(world)).subtract(space.point(wrist));
  const frame = (f: Vector3, p: Vector3) => {
    const z = f.normalizeToNew();
    const y = p.subtract(z.scale(Vector3.Dot(p, z))).normalize();
    return Quaternion.RotationQuaternionFromAxis(Vector3.Cross(y, z), y, z);
  };
  const turnBy = frame(dir(fingers), dir(palm)).multiply(Quaternion.Inverse(frame(dir(now.along), dir(now.palm))));
  space.setRot(arm.hand, turnBy.multiply(space.rot(arm.hand)), weight);
}

/**
 * A measured (Meshy) hand turned onto a gun as a hand holds one, whatever way the clips left it: the shooting
 * hand's palm against the grip's right side, fingers forward along the frame (a measured hand often can't curl); a pistol's support hand
 * under and to the left of it, palm up and in, fingers round the front of the shooting hand. A rig's own hand
 * keeps the clip's hold, which was made for it, unless `rigHands` (first person). `weapon`: the gun's world matrix.
 */
export function gripHand(space: SkeletonSpace, arm: Arm, weapon: Matrix, role: 'grip' | 'support' | 'cup', weight: number, rigHands = false): void {
  if ((!arm.frame && !rigHands) || weight <= 0) return;
  const { up, ahead, right } = gunAxes(weapon);
  if (role === 'grip') turnHand(space, arm, ahead.scale(0.9).subtract(up.scale(0.35)), right.scale(-1), weight);
  // First person (`cup`): round the shooting hand from the grip's left (PISTOL: palm in toward the grip, fingers
  // forward to close round the front of the shooting hand's; palm up with the fingers straight out ahead, they stood
  // in front of the grip: the owner's "pinch").
  else if (role === 'cup') turnHand(space, arm, gunDir({ up, ahead, right }, PISTOL.supportFingers), gunDir({ up, ahead, right }, PISTOL.supportPalm), weight);
  else turnHand(space, arm, ahead.scale(0.7).add(right.scale(0.6)).subtract(up.scale(0.1)), right.scale(0.3).add(up.scale(0.95)), weight);
}

/** Turn a hand about its own finger axis by `angle` (radians; + turns the palm toward the thumb side), blended by `weight`. */
function rollHand(space: SkeletonSpace, arm: Arm, angle: number, weight: number): void {
  const along = handAxes(arm).along;
  if (along.lengthSquared() < 1e-8 || weight <= 0) return;
  freshWorld(arm.hand);
  const wrist = arm.hand.getAbsolutePosition().clone();
  const axis = space.point(wrist.add(along)).subtract(space.point(wrist)).normalize();
  space.setRot(arm.hand, Quaternion.RotationAxis(axis, angle).multiply(space.rot(arm.hand)), weight);
}

/** World position of a hand's palm centre. */
export function palmWorld(arm: Arm): Vector3 {
  freshWorld(arm.hand);
  return Vector3.TransformCoordinates(arm.palm, arm.hand.getWorldMatrix());
}

/**
 * Put an arm's shoulder joint at `at` (world), brought toward `target` (where its palm goes) by as much as the
 * arm needs to reach it with a natural bend, up to `most` (world m).
 */
function placeShoulder(arm: Arm, at: Vector3, target: Vector3 | null, most: number): void {
  let s = at;
  if (target) {
    const want = armReach(arm.upper, arm.lower, arm.hand, arm.palm) * FP_BEND;
    const d = Vector3.Distance(at, target);
    if (d > want) s = at.add(target.subtract(at).normalize().scale(Math.min(d - want, most)));
  }
  const parent = arm.upper.parent as TransformNode | null;
  if (!parent) return;
  freshWorld(parent);
  arm.upper.position.copyFrom(Vector3.TransformCoordinates(s, parent.getWorldMatrix().clone().invert()));
  refreshArm(arm);
}

/**
 * Turn a support hand to cup a long gun's handguard from below: palm up and toward the gun, fingers across
 * its underside and a little forward (`weapon`: the gun's world matrix; blended by `weight`).
 */
function cupHand(space: SkeletonSpace, arm: Arm, weapon: Matrix, weight: number): void {
  for (const n of [arm.hand, arm.knuckle]) freshWorld(n);
  const wrist = arm.hand.getAbsolutePosition().clone();
  const dir = (world: Vector3) => space.point(wrist.add(world)).subtract(space.point(wrist));
  const axis = (x: number, y: number, z: number) => Vector3.TransformNormal(new Vector3(x, y, z), weapon).normalize();
  const frame = (fingers: Vector3, palm: Vector3) => {
    const z = fingers.normalizeToNew();
    const y = palm.subtract(z.scale(Vector3.Dot(palm, z))).normalize();
    return Quaternion.RotationQuaternionFromAxis(Vector3.Cross(y, z), y, z);
  };
  const axes = handAxes(arm);
  if (axes.palm.lengthSquared() < 1e-8) return;
  const now = frame(dir(axes.along), dir(axes.palm));
  const up = axis(0, 1, 0);
  const ahead = axis(0, 0, 1);
  // The gun's right in the world (left-handed), whether or not the model's node is mirrored.
  const right = Vector3.Cross(up, ahead).normalize();
  const want = frame(dir(right.scale(0.8).add(ahead.scale(0.55)).add(up.scale(0.15))), dir(up.scale(0.8).add(right.scale(0.45))));
  const turnBy = want.multiply(Quaternion.Inverse(now));
  space.setRot(arm.hand, turnBy.multiply(space.rot(arm.hand)), weight);
}

/** How long (s) an axe's swing takes in both hands, third person (first person's: meleeView SWING_SECONDS). */
export const HAFT_SWING_SECONDS = 0.5;

/** What a hand closes round (closeHand): until the middle fingertip is past the plane through `at` facing `out`, and no further ahead than `front`; the fingers no further off square to `line` than FIST_HANG. */
type HandWrap = { at: Vector3; out: Vector3; front?: { at: Vector3; dir: Vector3 }; line?: Vector3 };

/**
 * A support hand round a long gun's front handle (WeaponHold.foregrip; owner, 2026-12-30: the hand cupped the handguard
 * behind a fitted foregrip, by the magazine, and hung under the Submachine Gun's own): a fist from the gun's left, as
 * the shooting hand holds its grip. Numbers in the gun's axes (right, up, ahead), m.
 */
const FIST = {
  fingers: [0.1, 0.1, 0.95] as readonly number[],
  palm: [1, 0, 0.1] as readonly number[],
  /** The knuckles at the handle's front left corner: this share of its half thickness ahead of its middle. */
  ahead: 0.6,
  /** A finger's half thickness: how far off the handle's side the knuckles and the wrapped fingertips stand. */
  finger: 0.009,
  thumb: [0.6, 0.1, 0.8] as readonly number[],
};

/** How far (world) a point at `to` has to come back along `barrel` to be within `reach` of `from` (as near as it gets, where it never is). */
export function backToReach(from: Vector3, to: Vector3, barrel: Vector3, reach: number): number {
  const d = to.subtract(from);
  const along = Vector3.Dot(d, barrel);
  const beside = d.lengthSquared() - along * along;
  return Math.max(0, along - Math.sqrt(Math.max(0, reach * reach - beside)));
}

/** A fist on a front handle turned toward its forearm: round the handle, and tipped in the palm's plane (radians). */
interface FistTurn {
  spin: number;
  tip: number;
}
const FIST_SQUARE: FistTurn = { spin: 0, tip: 0 };
/** The turn a fist has (`next`: the one its forearm asks for, `then`: when it was last turned, ms), the handle it is for, and where its palm went. */
interface FistHeld extends FistTurn {
  post: Foregrip;
  next: FistTurn;
  then: number;
  at: Vector3;
}
/**
 * Its wrist bends this far off the forearm (radians) before the fist turns, and how far it turns at most: round the
 * handle either way (a fist holds a post from any side), and tipped up or down on it.
 */
const FIST_EASY = 0.85;
const FIST_SPIN = [-0.35, 1.05] as const;
const FIST_TIP = [-0.4, 0.5] as const;

/** A direction or offset in the gun's axes, turned `spin` round its up. */
function spun(v: readonly number[], spin: number): readonly number[] {
  if (!spin) return v;
  const c = Math.cos(spin);
  const s = Math.sin(spin);
  return [v[0]! * c + v[2]! * s, v[1]!, v[2]! * c - v[0]! * s];
}

/** The handle's half thickness across and along a fist turned `spin` round it. */
const fistHalf = (post: Foregrip, spin: number): [number, number] => [
  Math.hypot(post.half[0] * Math.cos(spin), post.half[1] * Math.sin(spin)),
  Math.hypot(post.half[1] * Math.cos(spin), post.half[0] * Math.sin(spin)),
];

/** Turn a support hand onto a front handle: palm in from the gun's left, the knuckle line down the handle's lean. */
function fistHand(space: SkeletonSpace, arm: Arm, weapon: Matrix, post: Foregrip, weight: number): void {
  const gun = gunAxes(weapon);
  turnHand(space, arm, gunDir(gun, FIST.fingers), gunDir(gun, FIST.palm), weight);
  alignKnuckles(space, arm, rakedLine(gun, post.lean), weight);
}

const NO_OFF: readonly number[] = [0, 0, 0];
/** Where its palm goes: off the handle's middle by the hand's thickness, its knuckles at the front left corner. `off`: a point (right, up, ahead; m) from the handle's middle. */
function fistPalm(arm: Arm, post: Foregrip, off: (by: readonly number[]) => Vector3, scale: number, by: FistTurn = FIST_SQUARE): Vector3 {
  const half = fistHalf(post, by.spin);
  const knuckles = off(spun([-half[0] - FIST.finger, 0, half[1] * FIST.ahead], by.spin));
  return seated(arm, palmOnGrip(arm, off(NO_OFF), scale), knuckles, true);
}

/** ...and what its fingers close round: the handle's front, to its right side. */
function fistWrap(post: Foregrip, gun: { right: Vector3; up: Vector3; ahead: Vector3 }, off: (by: readonly number[]) => Vector3, by: FistTurn = FIST_SQUARE): HandWrap {
  const half = fistHalf(post, by.spin);
  return {
    at: off(spun([half[0], 0, 0], by.spin)),
    out: gunDir(gun, spun([1, 0, 0], by.spin)),
    front: { at: off(spun([0, 0, half[1] + FIST.finger], by.spin)), dir: gunDir(gun, spun([0, 0, 1], by.spin)) },
    line: rakedLine(gun, post.lean),
  };
}

/**
 * How far a fist on a handle turns toward its forearm: a wrist bent past FIST_EASY gives up the rest. Held square to
 * the gun whatever way the arm came, a short, thick or low arm's wrist broke over it: bent past 70 degrees on 56 of 246
 * looks with the Submachine Gun, 110 on the worst (docs/verify/2026-12-31-grips-roster). `along`: the hand's line, held
 * square. Written into `to`.
 */
export function fistToward(along: Vector3, forearm: Vector3, gun: { right: Vector3; up: Vector3; ahead: Vector3 }, to: FistTurn = { spin: 0, tip: 0 }): FistTurn {
  to.spin = to.tip = 0;
  const la = along.length();
  const lf = forearm.length();
  if (la < 1e-6 || lf < 1e-6) return to;
  const bent = Math.acos(Math.max(-1, Math.min(1, Vector3.Dot(along, forearm) / (la * lf))));
  if (bent <= FIST_EASY) return to;
  const a = Math.sin(FIST_EASY) / la;
  const f = Math.sin(bent - FIST_EASY) / lf;
  const [ax, ay, az] = [Vector3.Dot(along, gun.right), Vector3.Dot(along, gun.up), Vector3.Dot(along, gun.ahead)];
  const x = ax * a + Vector3.Dot(forearm, gun.right) * f;
  const y = ay * a + Vector3.Dot(forearm, gun.up) * f;
  const z = az * a + Vector3.Dot(forearm, gun.ahead) * f;
  to.spin = Math.max(FIST_SPIN[0], Math.min(FIST_SPIN[1], Math.atan2(x, z) - Math.atan2(ax, az)));
  to.tip = Math.max(FIST_TIP[0], Math.min(FIST_TIP[1], Math.atan2(y, Math.hypot(x, z)) - Math.atan2(ay, Math.hypot(ax, az))));
  return to;
}

/** A fist's frame turned `by` (palm, fingers), in the skeleton's space. */
function fistFrame(space: SkeletonSpace, gun: { right: Vector3; up: Vector3; ahead: Vector3 }, by: FistTurn, to: Quaternion): Quaternion {
  const c = Math.cos(by.spin);
  const s = Math.sin(by.spin);
  const ct = Math.cos(by.tip);
  const y = gun.right.scaleToRef(c, FIST_V[0]!);
  gun.ahead.scaleAndAddToRef(-s, y);
  const z = gun.up.scaleToRef(Math.sin(by.tip), FIST_V[1]!);
  gun.right.scaleAndAddToRef(ct * s, z);
  gun.ahead.scaleAndAddToRef(ct * c, z);
  space.way(y, y);
  space.way(z, z);
  return Quaternion.RotationQuaternionFromAxisToRef(Vector3.CrossToRef(y, z, FIST_V[2]!), y, z, to);
}
/** What a fist's turn is worked out in, written over each time (as TURN). */
const FIST_V = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
const FIST_Q = [new Quaternion(), new Quaternion(), new Quaternion(), new Quaternion(), new Quaternion()];

/**
 * An arm whose hand is a fist for a front handle (fistHand) brought to it (`palmAt`, by fistPalm; the elbow toward
 * `pole`), the fist turned on it as far as its wrist needs (fistToward). The turn is the arm's own, kept from pose to
 * pose: each pose eases it toward the one the last pose's forearm asked for (easeTurn), and solves the arm once, as a
 * hand that needs none does. Only a handle just taken hold of is solved a few times over, till the turn and the forearm agree (the wrist
 * goes round the handle with the fist). `moved`: where a hand on its way off the gun is, for its place on it.
 */
function fistArm(
  space: SkeletonSpace,
  arm: Arm,
  gun: { right: Vector3; up: Vector3; ahead: Vector3 },
  post: Foregrip,
  off: (by: readonly number[]) => Vector3,
  scale: number,
  palmAt: Vector3,
  pole: Vector3,
  weight: number,
  moved?: (on: Vector3) => Vector3,
): FistHeld {
  const fresh = arm.fist?.post !== post;
  const held = fresh ? (arm.fist = { post, spin: 0, tip: 0, next: { spin: 0, tip: 0 }, then: 0, at: palmAt }) : arm.fist!;
  const along = FIST_V[3]!.copyFrom(handAxes(arm).along);
  const [upper, lower, square, turned, back] = FIST_Q as [Quaternion, Quaternion, Quaternion, Quaternion, Quaternion];
  if (fresh) {
    space.rot(arm.upper, upper);
    space.rot(arm.lower, lower);
  }
  space.rot(arm.hand, square);
  const now = performance.now();
  const dt = Math.max(0, Math.min(0.1, (now - held.then) / 1000));
  held.then = now;
  for (let k = fresh ? 0 : FIST_ROUNDS; k <= FIST_ROUNDS; k++) {
    if (fresh && k > 0) {
      if (!held.next.spin && !held.next.tip && !held.spin && !held.tip) break;
      space.setRot(arm.upper, upper, 1);
      space.setRot(arm.lower, lower, 1);
      space.setRot(arm.hand, square, 1);
    }
    held.spin = fresh ? held.next.spin : easeTurn(held.spin, held.next.spin, dt);
    held.tip = fresh ? held.next.tip : easeTurn(held.tip, held.next.tip, dt);
    held.at = palmAt;
    if (held.spin || held.tip) {
      fistFrame(space, gun, held, turned).multiplyToRef(Quaternion.InverseToRef(fistFrame(space, gun, FIST_SQUARE, back), back), turned);
      // (Sooner gone than the hand leaves the gun: its way off it, a reload's, is no quicker than a square fist's.)
      if (weight < 1) Quaternion.SlerpToRef(NO_TURN, turned, weight * weight * weight, turned);
      space.setRot(arm.hand, turned.multiplyToRef(square, turned), 1);
      held.at = fistPalm(arm, post, off, scale, held);
      if (moved) held.at = moved(held.at);
    }
    solveArm(space, arm, held.at, pole, weight);
    // (A hand let go of the gun, a reload's, keeps its fist's turn for when it comes back.)
    if (weight < 0.5 && !fresh) break;
    freshWorld(arm.lower);
    freshWorld(arm.hand);
    fistToward(along, arm.hand.getAbsolutePosition().subtractToRef(arm.lower.getAbsolutePosition(), FIST_V[0]!), gun, held.next);
  }
  return held;
}
/**
 * A fist's turn eased toward `to`: the forearm swings with every step, crouch and shot, and a fist that followed it at
 * once twitched on the handle, up to 17 degrees in a frame.
 */
function easeTurn(from: number, to: number, dt: number): number {
  const by = (to - from) * (1 - Math.exp(-dt * FIST_EASE));
  const most = FIST_RATE * dt;
  return Math.abs(to - from) < 1e-3 ? to : from + Math.max(-most, Math.min(most, by));
}
/** How quickly it eases (per second), and the fastest it turns (radians a second). */
const FIST_EASE = 10;
const FIST_RATE = 1.2;
/** How often a fist's turn and its arm are worked out over again when it takes hold of a handle. */
const FIST_ROUNDS = 4;

/** The furthest a finger round a handle hangs down (or stands up) it (radians)... */
const FIST_HANG = 0.35;
/** ...a closed finger past that levelled at its knuckle: some rigs' ring and little fingers bend sideways, and hung open beside the handle. */
function levelFingers(space: SkeletonSpace, arm: Arm, line: Vector3, weight: number): void {
  const way = FIST_V[0]!;
  let down: Vector3 | null = null;
  for (const c of arm.fingers) {
    if (c.length < 2) continue;
    // (Most hang square enough: seen in the world, without anything made.)
    freshWorld(c[0]!);
    freshWorld(c[c.length - 1]!);
    c[c.length - 1]!.getAbsolutePosition().subtractToRef(c[0]!.getAbsolutePosition(), way);
    if (Math.abs(Vector3.Dot(way, line)) <= Math.sin(FIST_HANG) * way.length() * line.length()) continue;
    down ??= space.way(line, new Vector3());
    const d = space.pos(c[c.length - 1]!).subtract(space.pos(c[0]!));
    if (d.lengthSquared() < 1e-12) continue;
    d.normalize();
    const hang = Math.asin(Math.max(-1, Math.min(1, Vector3.Dot(d, down))));
    const flat = d.subtract(down.scale(Vector3.Dot(d, down)));
    if (Math.abs(hang) <= FIST_HANG || flat.lengthSquared() < 1e-6) continue;
    const to = flat.normalize().scale(Math.cos(FIST_HANG)).add(down.scale(Math.sin(FIST_HANG) * Math.sign(hang)));
    space.setRot(c[0]!, turn(d, to).multiply(space.rot(c[0]!)), weight);
  }
}

/** A proper (unmirrored) world frame for a hand, from its knuckles: +Z along the fingers. */
function handFrame(arm: Arm): { pos: Vector3; rot: Quaternion } {
  for (const n of [arm.hand, arm.knuckle, arm.index, arm.pinky]) freshWorld(n);
  const wrist = arm.hand.getAbsolutePosition().clone();
  const forward = arm.knuckle.getAbsolutePosition().subtract(wrist).normalize();
  const across = arm.index.getAbsolutePosition().subtract(arm.pinky.getAbsolutePosition());
  const up = Vector3.Cross(forward, across).normalize();
  const rot = new Quaternion();
  Quaternion.FromLookDirectionLHToRef(forward, up, rot);
  return { pos: wrist, rot };
}

/**
 * Two-bone IK: turn the upper and lower arm so the palm reaches `palmTarget`
 * (world), with the elbow bending toward `pole` (world), keeping the hand's
 * orientation. `weight` blends from the animated pose (0) to the solved one (1).
 */
export function solveArm(space: SkeletonSpace, arm: Arm, palmTarget: Vector3, pole: Vector3, weight: number): void {
  refreshArm(arm);
  const handRot = space.rot(arm.hand);
  const a = space.pos(arm.upper);
  const b = space.pos(arm.lower);
  const c = space.pos(arm.hand);
  // The wrist goes where the palm must be, given the hand keeps its orientation.
  const palmOffset = space.point(palmWorld(arm)).subtract(c);
  const target = space.point(palmTarget).subtract(palmOffset);
  const l1 = Vector3.Distance(a, b);
  const l2 = Vector3.Distance(b, c);
  const toTarget = target.subtract(a);
  const d = Math.min(Math.max(toTarget.length(), Math.abs(l1 - l2) + 1e-4), (l1 + l2) * 0.999);
  const dir = toTarget.normalize();
  const toPole = space.point(pole).subtract(a);
  const bend = toPole.subtract(dir.scale(Vector3.Dot(toPole, dir))).normalize();
  const cosA = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
  const elbow = a.add(dir.scale(l1 * cosA)).add(bend.scale(l1 * Math.sqrt(Math.max(0, 1 - cosA * cosA))));

  space.setRot(arm.upper, turn(b.subtract(a), elbow.subtract(a)).multiply(space.rot(arm.upper)), weight);
  refreshArm(arm);
  const b2 = space.pos(arm.lower);
  const c2 = space.pos(arm.hand);
  space.setRot(arm.lower, turn(c2.subtract(b2), a.add(dir.scale(d)).subtract(b2)).multiply(space.rot(arm.lower)), weight);
  refreshArm(arm);
  space.setRot(arm.hand, handRot, weight);
}

/**
 * How far a support hand closes: round a long gun's handguard all the way (closed part way, the fingers stood out
 * from under the handguard, open: King Aldric's, Dusty Colt's, the Dapper's); under a pistol's grip, part way
 * (its fingers wrap the shooting hand). Since 2026-11-20 a hand closes TO its curl rather than by it (closeHand): a
 * handguard's share is LONG_SUPPORT_CURL, the fingers up round its side from a palm on its underside (the full close,
 * counted from straight, made a fist under it).
 */
const LONG_SUPPORT_CURL = 0.6;
function supportCurl(grip: WeaponHold): number {
  return grip.style === 'long' ? LONG_SUPPORT_CURL : grip.haft ? 1 : 0.7;
}

/** The standing pass's share (1; the limb audit's before/after sets 0: `__grips.standLegs`). */
let standShare = 1;
export function setStandShare(share: number): void {
  standShare = share;
}

/** How far every hand closes, as a share of its own curl (1; the grip audit's curl test sets 0 to compare). */
let curlShare = 1;
/** The grip audit's curl test (tools/gripSheet.ts `__grips.curl`): close every hand by this share of its curl. */
export function setCurlShare(share: number): void {
  curlShare = share;
}

/**
 * Curl the fingers toward the palm (the side the thumb is on), as if round a grip. `onto` (world): the point on
 * the gun the hand holds; the fingers then close whichever way brings their tips toward it. A Meshy hand's palm
 * side is read off its model and can come out the wrong way round (Big Bogdan's, Shade's, Sir Galloway's
 * shooting hands curled their fingers up off the grip: an open palm on the gun); closing onto the gun is right
 * either way.
 */
function closeHand(space: SkeletonSpace, arm: Arm, weight: number, onto?: Vector3, wrap?: HandWrap): void {
  // A measured hand closes as far as it was found able to (not at all if it is rigid or already a fist).
  weight *= arm.curl * curlShare;
  if (weight <= 0) return;
  const asked = Math.min(1, weight);
  const wrist = space.pos(arm.hand);
  const forward = space.pos(arm.knuckle).subtract(wrist).normalize();
  const across = space.pos(arm.index).subtract(space.pos(arm.pinky)).normalize();
  const towardThumb = space.pos(arm.thumb).subtract(wrist);
  const palmSide = towardThumb.subtract(forward.scale(Vector3.Dot(towardThumb, forward))).subtract(across.scale(Vector3.Dot(towardThumb, across)));
  // A fanned hand's fingers come in toward its middle finger as it closes (`together`, its own share).
  if (arm.together) gather(space, arm, forward, across, arm.together * Math.min(1, weight));
  // Rotating about `across` by +angle must move the fingers toward the palm side...
  let sign = Vector3.Dot(forward.applyRotationQuaternion(Quaternion.RotationAxis(across, 0.5)), palmSide) > 0 ? 1 : -1;
  // ...or toward the gun: the middle finger's tip swung both ways about its knuckle, the nearer to the point wins.
  const middle = arm.fingers[1] ?? arm.fingers[0];
  const curl = [0.9, 1.1, 0.7];
  if (wrap && middle && middle.length >= 2) {
    // Round a thin grip (a pistol's, first person): close only until the middle fingertip is round on the grip's far
    // side (past the plane `wrap`: through `at`, facing `out`), whichever way, or as near as it gets. The clips' hold
    // already bends the fingers, and the full close on top folded them past a pistol's grip back into the palm (the
    // fingertips on the near side again: a pinch); closing toward a point instead left the tips inside the grip, the
    // fingers rising as they close round it.
    const at = space.point(wrap.at);
    const out = space.point(wrap.at.add(wrap.out)).subtract(at).normalize();
    // ...and, with `front` (a point on the grip and the gun's ahead), no further ahead than it: round the grip, not
    // reaching across ahead of it. A big or thick hand (George S. Patton's) sits further out from the grip, and its
    // fingers stood straight out past the far side ahead of the grip, a hair closed: flat under the gun (owner,
    // 2026-12-05). The universal arms' fingers, bent by the clip, did the same: "past the far side" already, not round it.
    const front = wrap.front ? { at: space.point(wrap.front.at), dir: space.point(wrap.front.at.add(wrap.front.dir)).subtract(space.point(wrap.front.at)).normalize() } : null;
    const best = wrapClose(middle.map((j) => space.pos(j)), across, curl, { at, out, front }, sign, weight);
    sign = best.s;
    weight = best.t;
    if (weight <= 0) {
      if (wrap.line) levelFingers(space, arm, wrap.line, asked);
      return;
    }
  } else if (onto && middle && middle.length) {
    const target = space.point(onto);
    const knuckle = space.pos(middle[0]!);
    const tip = space.pos(middle[middle.length - 1]!).subtract(knuckle).add(forward.scale(0.02));
    const swung = (s: number) => Vector3.Distance(knuckle.add(tip.applyRotationQuaternion(Quaternion.RotationAxis(across, s * 1.2))), target);
    sign = swung(1) <= swung(-1) ? 1 : -1;
  }
  if (wrap) {
    for (const chain of arm.fingers) {
      chain.forEach((joint, i) => {
        const q = Quaternion.RotationAxis(across, sign * curl[i]! * weight);
        space.setRot(joint, q.multiply(space.rot(joint)), 1);
      });
    }
    if (wrap.line) levelFingers(space, arm, wrap.line, asked);
    return;
  }
  // Round a handguard or a long gun's grip: each joint closes TO its share of the curl, counted from straight, not by
  // it on top of the clip's own bend. Closed by it, a finger the hold clip had already bent folded past a fist into
  // the palm, its skin turned through itself at the knuckles (the grip audit's flipped triangles, three to five times
  // an open hand's), while one the clip left straight stayed loose (owner, 2026-11-20).
  const bendOf = (from: Vector3, to: Vector3) => {
    const a = from.subtract(across.scale(Vector3.Dot(from, across)));
    const b = to.subtract(across.scale(Vector3.Dot(to, across)));
    if (a.lengthSquared() < 1e-12 || b.lengthSquared() < 1e-12) return 0;
    return Math.atan2(Vector3.Dot(Vector3.Cross(a, b), across), Vector3.Dot(a, b)) * bendSign;
  };
  // Which way a turn about `across` counts in bendOf (the cross product's handedness), toward the palm positive.
  const bendSign = (() => {
    const t = forward.applyRotationQuaternion(Quaternion.RotationAxis(across, 0.3));
    return (Math.atan2(Vector3.Dot(Vector3.Cross(forward, t), across), Vector3.Dot(forward, t)) > 0 ? 1 : -1) * sign;
  })();
  for (const chain of arm.fingers) {
    const p = chain.map((j) => space.pos(j));
    let had = 0;
    chain.forEach((joint, i) => {
      const want = curl[i]! * weight;
      const from = i === 0 ? forward : p[i]!.subtract(p[i - 1]!);
      const to = i + 1 < p.length ? p[i + 1]!.subtract(p[i]!) : null;
      // (The last joint has no segment past it to measure: it takes the share of its curl the joint before it had.)
      const have = to ? bendOf(from, to) : had * want;
      had = want > 0 ? Math.max(0, Math.min(1, have / want)) : 1;
      const by = Math.max(0, Math.min(want, want - have));
      if (by <= 0) return;
      space.setRot(joint, Quaternion.RotationAxis(across, sign * by).multiply(space.rot(joint)), 1);
    });
  }
}

/**
 * How far a finger closes round a pistol's grip (closeHand's `wrap`): `joints` its chain (knuckle first), turned about
 * `across` by `curl` per joint times t (either way, `sign` first). The least close (t up to `weight`, in twentieths)
 * that brings its tip round to the grip's far side (past the plane through `at` facing `out`) and, with `front`, no
 * further ahead than `front.at` along `front.dir` (round the grip, not out ahead of it); else the one that comes nearest.
 * A big or thick hand (George S. Patton's) sits further out from the grip, and its fingers reached past the far side
 * ahead of the grip with a hair of close: flat under the gun from the eye (owner, 2026-12-05).
 */
export function wrapClose(joints: readonly Vector3[], across: Vector3, curl: readonly number[], wrap: { at: Vector3; out: Vector3; front: { at: Vector3; dir: Vector3 } | null }, sign: number, weight: number): { s: number; t: number; e: number } {
  const last = joints[joints.length - 1]!.subtract(joints[joints.length - 2]!);
  const chain = [...joints, joints[joints.length - 1]!.add(last.scale(0.8))];
  const tipAt = (s: number, t: number) => {
    const p = chain.map((v) => v.clone());
    for (let i = 0; i < Math.min(curl.length, p.length - 1); i++) {
      const q = Quaternion.RotationAxis(across, s * curl[i]! * t);
      for (let k = i + 1; k < p.length; k++) p[k] = p[i]!.add(p[k]!.subtract(p[i]!).applyRotationQuaternion(q));
    }
    return p[p.length - 1]!;
  };
  // How far short of round the grip the tip is (0: there): short of the far side, and ahead of the front.
  const short = (s: number, t: number) => {
    const tip = tipAt(s, t);
    const d = Vector3.Dot(tip.subtract(wrap.at), wrap.out);
    const ahead = wrap.front ? Vector3.Dot(tip.subtract(wrap.front.at), wrap.front.dir) : 0;
    return Math.max(0, -d) + Math.max(0, ahead);
  };
  let best = { e: short(sign, 0), s: sign, t: 0 };
  if (best.e > 0) {
    for (const s of [1, -1]) {
      for (let step = 1; step <= 20; step++) {
        const t = (weight * step) / 20;
        const e = short(s, t);
        if (e <= 0) {
          if (best.e > 0 || t < best.t) best = { e, s, t };
          break;
        }
        if (best.e > 0 && e < best.e - 1e-4) best = { e, s, t };
      }
    }
  }
  return best;
}

/**
 * Turn a hand's fingers in toward its middle finger, about the palm's normal, by `share` of each one's spread (in the
 * palm's plane): a download's own fingers can be fanned wide (Frost Viking's), and closed as they lie they stood apart
 * round the grip like a claw. `forward` and `across` (skeleton space) are the hand's (closeHand's).
 */
function gather(space: SkeletonSpace, arm: Arm, forward: Vector3, across: Vector3, share: number): void {
  const middle = arm.fingers[1];
  if (!middle || middle.length < 2 || share <= 0) return;
  const n = Vector3.Cross(forward, across);
  if (n.lengthSquared() < 1e-10) return;
  n.normalize();
  const inPlane = (v: Vector3) => v.subtract(n.scale(Vector3.Dot(v, n)));
  const way = (chain: TransformNode[]) => inPlane(space.pos(chain[1]!).subtract(space.pos(chain[0]!)));
  const m = way(middle);
  if (m.lengthSquared() < 1e-12) return;
  m.normalize();
  for (const chain of arm.fingers) {
    if (chain === middle || chain.length < 2) continue;
    const d = way(chain);
    if (d.lengthSquared() < 1e-12) continue;
    d.normalize();
    // The signed angle from this finger to the middle one about the palm's normal.
    const angle = Math.atan2(Vector3.Dot(Vector3.Cross(d, m), n), Vector3.Dot(d, m));
    space.setRot(chain[0]!, Quaternion.RotationAxis(n, angle * share).multiply(space.rot(chain[0]!)), 1);
  }
}

/** Two arms the grip solver can move (a creature's, built by `armsFrom`). */
export type HoldingArms = { r: Arm; l: Arm };

/**
 * Arms for the grip solver from any skeleton with our rig's arm and hand joints (a creature retargeted onto the
 * rig: no pinky or third finger joints needed). Each hand's frame is read off its skin (handProbe.skinHandFrame).
 */
export function armsFrom(joints: Map<string, TransformNode>, meshes: readonly AbstractMesh[]): HoldingArms | null {
  const arm = (side: 'l' | 'r'): Arm | null => {
    const get = (n: string) => joints.get(`${n}_${side}`);
    const [upper, lower, hand, knuckle, index, thumb] = [get('upperarm'), get('lowerarm'), get('hand'), get('middle_01') ?? get('index_01'), get('index_01'), get('thumb_02') ?? get('thumb_01')];
    if (!upper || !lower || !hand || !knuckle || !index || !thumb) return null;
    const pinky = get('pinky_01') ?? get('ring_01') ?? knuckle;
    const fingers = ['index', 'middle', 'ring', 'pinky'].map((f) => [1, 2, 3].map((j) => joints.get(`${f}_0${j}_${side}`)).filter((n): n is TransformNode => !!n)).filter((c) => c.length > 0);
    const thumbs = ['thumb_01', 'thumb_02', 'thumb_03', 'thumb_04_leaf'].map((j) => joints.get(`${j}_${side}`)).filter((n): n is TransformNode => !!n);
    const frame = skinHandFrame(meshes, (n) => joints.get(n), side) ?? undefined;
    return { upper, lower, hand, palm: knuckle.position.scale(0.6), gripOffset: GRIP_RADIUS, curl: 1, span: knuckle.position.length() * RIG_SPAN, fingers, thumbs, index, pinky, knuckle, thumb, ...(frame ? { frame } : {}) };
  };
  const [r, l] = [arm('r'), arm('l')];
  for (const a of [r, l]) if (a?.hand.rotationQuaternion) a.handRest = a.hand.rotationQuaternion.clone();
  return r && l ? { r, l } : null;
}

/**
 * Close the hands on a gun placed by the caller (a creature's held gun): the shooting hand turned onto the grip,
 * the support hand cupping a long gun's handguard or under a pistol's, both palms brought there by the arm IK and
 * the fingers closed. `scale`: the body's size against the model's (points on the gun are model metres). `tune`:
 * this creature's own hands and arms (CreatureSpec `grip`, as a look's `whole.grip`); none: as every creature's.
 */
export function holdWith(space: SkeletonSpace, arms: HoldingArms, weapon: TransformNode, grip: WeaponHold, scale: number, weight: number, tune?: GripTune): void {
  if (grip.style === 'melee' || weight <= 0) return;
  freshWorld(weapon);
  const world = weapon.getWorldMatrix();
  const point = (p: ModelPoint) => Vector3.TransformCoordinates(new Vector3(p[0], p[1], p[2]), world);
  const shift = (p: ModelPoint, by: readonly [number, number, number] | undefined): ModelPoint => (by ? [p[0] + by[0], p[1] + by[1], p[2] + by[2]] : p);
  const gripPoint = grip.style === 'long' ? shift(grip.grip, tune?.gripLong) : grip.grip;
  const supportPoint = grip.support ? shift(grip.support, grip.style === 'long' ? tune?.supportLong : tune?.supportPistol) : undefined;
  gripHand(space, arms.r, world, 'grip', weight, true);
  const post = grip.style === 'long' && supportPoint ? grip.foregrip : undefined;
  if (post) fistHand(space, arms.l, world, post, weight);
  else if (grip.support && grip.style === 'long') cupHand(space, arms.l, world, weight);
  else if (grip.support) gripHand(space, arms.l, world, 'support', weight, true);
  if (tune?.rollR) rollHand(space, arms.r, tune.rollR, weight);
  if (tune?.rollL && grip.support && !post) rollHand(space, arms.l, tune.rollL, weight);
  const gripAt = palmOnGrip(arms.r, point(gripPoint), scale);
  const gun = gunAxes(world);
  const unit = Vector3.TransformNormal(new Vector3(0, 0, 1), world).length();
  const offPost = (d: readonly number[]) => point(grip.support!).add(gun.right.scale(d[0]! * unit)).add(gun.up.scale(d[1]! * unit)).add(gun.ahead.scale(d[2]! * unit));
  const supportAt = post ? fistPalm(arms.l, post, offPost, scale) : supportPoint ? palmOnGrip(arms.l, point(supportPoint), scale, grip.style === 'long') : null;
  refreshArm(arms.r);
  refreshArm(arms.l);
  const outward = arms.r.upper.getAbsolutePosition().subtract(arms.l.upper.getAbsolutePosition()).normalize();
  const down = Vector3.TransformNormal(new Vector3(0, -1, 0), world).normalize();
  const out = grip.style === 'long' ? (tune?.elbowOut ?? 0) : 0;
  const drop = grip.style === 'long' ? (tune?.elbowDown ?? 0) : 0;
  solveArm(space, arms.r, gripAt, arms.r.upper.getAbsolutePosition().add(outward.scale((0.35 + out) * scale)).add(down.scale((0.3 + drop) * scale)), weight);
  closeHand(space, arms.r, weight * (tune?.curlR ?? 1), point(gripPoint));
  if (supportAt && supportPoint) {
    const elbowL = arms.l.upper.getAbsolutePosition().subtract(outward.scale(0.1 * scale)).add(down.scale(0.4 * scale));
    const eased = post ? fistArm(space, arms.l, gun, post, offPost, scale, supportAt, elbowL, weight) : FIST_SQUARE;
    if (!post) solveArm(space, arms.l, supportAt, elbowL, weight);
    if (grip.style === 'long') shareTwist(arms.l, weight);
    if (post) {
      closeHand(space, arms.l, weight * (tune?.curlL ?? 1), point(supportPoint), fistWrap(post, gun, offPost, eased));
      pointThumb(space, arms.l, gunDir(gun, spun(FIST.thumb, eased.spin)), weight);
    } else closeHand(space, arms.l, weight * supportCurl(grip) * (tune?.curlL ?? 1), point(supportPoint));
  }
}

/**
 * A support hand cupping a long gun's handguard from underneath is turned palm up, nearly a half turn about its
 * forearm from the clips' hold: all of it at the wrist twisted the wrist's skin round like a wrung cloth and bent it
 * back (owner, 2026-11-27, Grandpa Chains in first person: "any weapon where the left hand supports under it"). A
 * forearm turns the hand mostly along its length (the two bones roll round each other), so the forearm takes this
 * share of the hand's twist off its rest, turned about its own line; the hand is then set back as it was (on the gun).
 */
const FOREARM_TWIST_SHARE = 0.4;
function shareTwist(arm: Arm, weight: number, share = FOREARM_TWIST_SHARE): void {
  if (standShare <= 0 || !limbPass) return;
  limbPass.shareWristTwist(arm.lower, arm.hand, arm.handRest, share * weight);
  refreshArm(arm);
}

/** The rotation taking direction `from` to direction `to`. */
function turn(from: Vector3, to: Vector3): Quaternion {
  const q = new Quaternion();
  Quaternion.FromUnitVectorsToRef(from.normalizeToNew(), to.normalizeToNew(), q);
  return q;
}

