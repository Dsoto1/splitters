/**
 * Movement moves on top of running (docs/GUNPLAY_SPEC.md section 27, "Slide and peek"): the slide, which costs stamina
 * the way sprinting does, and the lean (peek), which doesn't. Shared by the host and client prediction, so both step
 * them alike; plain arithmetic and the level's own rays, quantised like the rest of a move.
 *
 * Stamina moves (the slide, the dodge-step and the combat roll) are rows of STAMINA_MOVES: a lump of stamina to start,
 * and one cooldown they share (MoveState.moveCd), so they can't be chained back to back.
 */
import type { Vec3 } from '../math.ts';
import { STANCES, type Stance } from './constants.ts';
import type { PhysicsWorld } from './physics.ts';
import { BUTTON_LEAN_LEFT, BUTTON_LEAN_RIGHT } from './inputs.ts';

/** A move that costs stamina: what it takes to start (1 = a full bar) and the shared cooldown after it (s). */
export interface StaminaMove {
  readonly cost: number;
  readonly cooldown: number;
}

/**
 * The slide: sprint, then crouch. It starts a little faster than the sprint, keeps that momentum (steering only a
 * little), slows a little over its 0.75 s and covers a little more ground than sprinting would (6.0 m against 5.85 m:
 * owner, 2026-12-11, core-feel review M2; it was 8 m/s² and 4.6 m, a metre less than the sprint). It ends up and
 * sprinting if sprint and forward are still held, crouched otherwise.
 */
export const SLIDE = {
  /** Stamina to start: 1.6 s of sprinting (SPRINT.drain 0.125/s). */
  cost: 0.2,
  /** Seconds after a slide before another stamina move. */
  cooldown: 0.5,
  /** Starting speed, × the sprint. */
  boost: 1.1,
  /** Slowing on the flat (m/s²): 8.6 → 6.3 m/s in 0.75 s. */
  decel: 3,
  /** The share of gravity along a slope that speeds it up (downhill) or slows it (uphill). */
  slope: 0.5,
  /** Steepest grade (rise over run) the slope term takes. */
  maxGrade: 0.6,
  /** Ends below this speed (× walking pace)... */
  endSpeed: 0.5,
  /** ...or after this many seconds, downhill included. */
  maxSeconds: 0.75,
  /** How much of the crouch walk's own steering is kept while sliding. */
  control: 0.25,
  /** Moving less than this share of the slide's speed (a wall in the way) ends it. */
  blocked: 0.35,
} as const;

/**
 * The dodge-step (owner, 2026-11-18; docs/GUNPLAY_SPEC.md section 27, "Dodge-step and combat roll"): a press of Dodge
 * standing or walking. A quick burst the way you are moving (straight back with no direction held), about 2 m in
 * 0.4 s; the gun stays up and can fire (hip fire's moving spread applies). No invulnerability.
 */
export const DODGE = {
  /** Stamina to start: less than a slide. */
  cost: 0.15,
  /** Seconds after it before another stamina move. */
  cooldown: 0.4,
  /** The burst's speed, × running pace (a sprint's speed: 7.8 m/s). */
  speed: 1.5,
  /** How long the burst is held (s); then it fades as a knockback does on the ground (another 0.8 m or so). */
  seconds: 0.15,
  /** How much of the legs' own steering is kept during it. */
  control: 0.3,
  /** Moving less than this share of its speed (a wall in the way) ends it. */
  blocked: 0.35,
  /** Off the ground (a jump out of it, a ledge), the share of its momentum that goes on: a dodge-jump is a sprint jump's length. */
  air: 0.35,
} as const;

/**
 * The combat roll: a press of Dodge while crouched or sprinting. A tucked roll the way you are moving (forward with no
 * direction held), about 3.3 m in 0.4 s at crouch height (the crouch's hit shapes; it passes under what a crouch does).
 * The gun is lowered for it and comes up after it in the weapon's sprint-exit time. It ends crouched if crouch is still
 * on, standing otherwise. No invulnerability.
 *
 * Faster and shorter since 2026-12-11 (owner, core-feel review M8): it was 1.15 × running pace for 0.55 s, 6.5 m/s
 * with its steering, so out of a sprint (7.8 m/s) it lost ground: 3.4 m where sprinting on covered 4.3 m. Now it is a
 * sprint's pace and a little more for 0.4 s: 3.3 m where sprinting on covers 3.1 m, and the gun is down a quarter less.
 */
export const ROLL = {
  cost: 0.3,
  cooldown: 0.6,
  /** × running pace (a sprint's 7.8 m/s; with its steering 8.3 m/s). */
  speed: 1.5,
  seconds: 0.4,
  control: 0.2,
  blocked: 0.35,
  air: 0.35,
} as const;

/**
 * The most a stamina move hands on when the legs take over (a slide let go of into a jump, a dodge-step or roll that
 * ends at a run): legs and what is left of the move's push together are at most this × a sprint (about 9 m/s). A small
 * bonus for the timing (owner, 2026-12-11), not a second sprint on top of the first: a slide-jump took off at 14.4 m/s.
 */
export const MOVE_CARRY = 1.15;

/** Every stamina move. */
export const STAMINA_MOVES: { readonly slide: StaminaMove; readonly dodge: StaminaMove; readonly roll: StaminaMove } = { slide: SLIDE, dodge: DODGE, roll: ROLL };

/** A dodge under way: 1 a dodge-step, 2 a combat roll, 0 none. */
export type DodgeKind = 0 | 1 | 2;
export const dodgeKindOf = (s: { dodge?: number; roll?: boolean }): DodgeKind => (s.dodge ? (s.roll ? 2 : 1) : 0);

/** The move's table row for a kind. */
export const dodgeMove = (kind: 1 | 2): typeof DODGE | typeof ROLL => (kind === 2 ? ROLL : DODGE);

/** Ticks a dodge of `kind` holds its burst at `dt`. */
export const dodgeTicks = (kind: 1 | 2, dt: number): number => Math.max(1, Math.round(dodgeMove(kind).seconds / dt));

/**
 * The way a dodge goes (a unit vector on the ground): the way the move keys point in the view's frame, or, with none
 * held, straight back (a dodge-step) or straight ahead (a roll).
 */
export function dodgeDirection(forward: number, right: number, yaw: number, kind: 1 | 2): { x: number; z: number } {
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  let f = forward;
  let r = right;
  if (Math.abs(f) < 0.2 && Math.abs(r) < 0.2) {
    f = kind === 2 ? 1 : -1;
    r = 0;
  }
  const x = sin * f + cos * r;
  const z = cos * f - sin * r;
  const l = Math.hypot(x, z);
  return { x: x / l, z: z / l };
}

/**
 * The raise timer a roll holds the gun at (the host's Match and client prediction both apply it after a move): lowered
 * for the whole roll, so it comes up afterwards in the weapon's sprint-exit time, as out of a sprint (at least a tick, so
 * nothing fires mid-roll).
 */
export const rollRaise = (s: { dodge?: number; roll?: boolean }, sprintExit: number): number => (s.dodge && s.roll ? Math.max(1, sprintExit) : 0);

/** Can a stamina move start: enough stamina (character stats `staminaScale` stretch it as they stretch a sprint), not winded, no cooldown left? */
export function canStartMove(move: StaminaMove, stamina: number, winded: boolean, cooldown: number, staminaScale = 1): boolean {
  return !winded && cooldown <= 0 && stamina >= move.cost / staminaScale;
}

/**
 * The lean (peek): Q/E-style, held. `steps` ticks to lean all the way (0.17 s); the upper body rolls about the hips by
 * up to `angle` and shifts by `shift` at the hips, so the eye moves about 0.33 m out standing (0.24 m crouched). Never
 * into a wall: the lean stops `margin` short of one.
 */
export const LEAN = {
  steps: 10,
  /** Roll of the upper body at a full lean (rad, about 17°). */
  angle: 0.3,
  /** Sideways shift of the whole upper body at a full lean (m at a 1.8 m body). */
  shift: 0.12,
  /** The head keeps this far from a wall (m). */
  margin: 0.2,
} as const;

/** Which way the lean buttons ask for: -1 left, 1 right, 0 neither (or both). */
export function leanWanted(buttons: number): -1 | 0 | 1 {
  const l = (buttons & BUTTON_LEAN_LEFT) !== 0;
  const r = (buttons & BUTTON_LEAN_RIGHT) !== 0;
  return l === r ? 0 : l ? -1 : 1;
}

/** The hips' height, the pivot the upper body rolls about (unscaled metres at a 1.8 m body): half the stance's height. */
export const leanPivot = (stance: Stance): number => STANCES[stance].height * 0.5;

/**
 * How a lean of `lean` steps (-LEAN.steps..LEAN.steps, + right) moves a point `height` metres up the body (unscaled,
 * above the feet) in a body of size `scale`: `side` along the body's right and `down`, in world metres. Points below
 * the hips don't move (the legs stay put).
 */
export function leanShift(lean: number, stance: Stance, height: number, scale = 1): { side: number; down: number } {
  if (!lean) return { side: 0, down: 0 };
  const f = Math.max(-1, Math.min(1, lean / LEAN.steps));
  const arm = Math.max(0, height - leanPivot(stance));
  const a = LEAN.angle * f;
  return { side: (LEAN.shift * f + arm * Math.sin(a)) * scale, down: arm * (1 - Math.cos(a)) * scale };
}

/**
 * The body scale an eye stands at: a combatant's own size on foot, full size on a mount. Seats and guns are built at a
 * full-size body's height (a turret's tripod gun, a vehicle's gunner ring), so a small rider sees and fires from where
 * a full-size one would; at its own height a small gunner's sight lines met its own turret (a small bot on a turret never
 * fired, 2026-11-24).
 */
export const eyeScaleOf = (size: number, mounted: boolean): number => (mounted ? 1 : size);

/** The eye of a body standing at `feet`, facing `yaw`, in `stance`, leaning `lean` steps. */
export function eyePoint(feet: Vec3, yaw: number, stance: Stance, lean: number, scale = 1): Vec3 {
  const eye = STANCES[stance].eye;
  if (!lean) return { x: feet.x, y: feet.y + eye * scale, z: feet.z };
  const s = leanShift(lean, stance, eye, scale);
  // The body's right: (cos yaw, 0, -sin yaw) (forward is (sin yaw, 0, cos yaw)).
  return { x: feet.x + Math.cos(yaw) * s.side, y: feet.y + eye * scale - s.down, z: feet.z - Math.sin(yaw) * s.side };
}

/**
 * One tick of the lean: toward what the buttons ask (`allowed` false: back upright), a step a tick, never so far that
 * the head would pass within LEAN.margin of a wall (a ray from the upright eye out to that side; a wall that comes
 * closer pulls the lean in at once). Rays only while leaning or asked to.
 */
export function stepLean(physics: PhysicsWorld, feet: Vec3, yaw: number, stance: Stance, lean: number, buttons: number, allowed: boolean, scale = 1): number {
  const want = allowed ? leanWanted(buttons) : 0;
  if (!want && !lean) return 0;
  let reach: number = LEAN.steps;
  const side = want || Math.sign(lean);
  const full = leanShift(LEAN.steps, stance, STANCES[stance].eye, scale).side;
  if (full > 0) {
    const eye = { x: feet.x, y: feet.y + STANCES[stance].eye * scale, z: feet.z };
    const dir = { x: Math.cos(yaw) * side, y: 0, z: -Math.sin(yaw) * side };
    const margin = LEAN.margin * scale;
    const hit = physics.moveRay(eye, dir, full + margin);
    if (hit !== null) reach = Math.max(0, Math.floor((LEAN.steps * (hit - margin)) / full));
  }
  const target = want * reach;
  // Pulled in at once when a wall leaves less room than the lean has; otherwise a step a tick.
  if (Math.sign(lean) === side && Math.abs(lean) > reach) return side * reach;
  return lean + Math.sign(target - lean);
}

/**
 * Jump forgiveness (owner, 2026-12-11, core-feel review M6; docs/GUNPLAY_SPEC.md section 27, "Jump forgiveness"). A
 * jump pressed up to `buffer` ticks before landing jumps as you land; for `coyote` ticks after walking off a ledge jump
 * still jumps as from the ground; and a jump held through a mantle or vault doesn't hop again where it lands (holding
 * jump on flat ground still hops each landing, as it always did). Its state is in MoveState (jd, jb, coy, mh), stepped
 * by the host and client prediction alike; none of it is on the wire.
 */
export const JUMP_FEEL = {
  /** Ticks a press in the air is kept for the landing (0.1 s). */
  buffer: 6,
  /** Ticks after the ground goes from under you in which jump still jumps (0.08 s). */
  coyote: 5,
} as const;

/**
 * Mantle and vault (owner's request, 2026-11-29; docs/GUNPLAY_SPEC.md section 27, "Mantle and vault"): jump moving into
 * a wall whose top is within reach and has room to stand, and the move gives you the lift to clear its lip and a push
 * onto it; low cover at a run sails you over it. Nothing is locked: you keep your gun and your aim (GUNPLAY_DIRECTION:
 * responsiveness first). Plain rays into the level, so the host, client prediction and bots step it alike.
 */
export const MANTLE = {
  /** Highest ledge top (m above your feet) a jump from the ground reaches... */
  reachGround: 2.1,
  /** ...and in the air (jump held near the top of a jump or falling: hands over your head). */
  reachAir: 1.3,
  /** Lowest: anything lower than this is a step or a plain jump. */
  min: 0.55,
  /** Rising faster than this (m/s), the air mantle waits (it is the top of a jump or a fall that grabs). */
  airVelY: 2,
  /** How far ahead of your body (m) a wall counts. */
  ahead: 0.45,
  /** How far onto the top (m past the wall's face) there must be room to stand. */
  onto: 0.45,
  /** Height over the lip the lift carries your feet (m). */
  clear: 0.3,
  /** Push onto the top (m/s), and over low cover at a run. */
  push: 2.6,
  vaultPush: 4.2,
  /** Cover this low (m) or lower, at a run, is vaulted rather than climbed onto. */
  vaultMax: 1.15,
  /** Input: moving forward at least this much. */
  forward: 0.3,
} as const;

/**
 * A ledge to mantle or cover to vault, straight ahead (`yaw`) of a body standing (or in the air) at `feet`, or null:
 * the top's height over the feet and whether it's a vault (low, nothing to stand on just past it at its height).
 */
export function mantleLedge(physics: PhysicsWorld, feet: Vec3, yaw: number, grounded: boolean, radius: number, height: number, k = 1): { rise: number; vault: boolean } | null {
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const reach = (grounded ? MANTLE.reachGround : MANTLE.reachAir) * k;
  // A wall ahead at knee height (low cover) or chest height (a ledge).
  let face: number | null = null;
  for (const y of [MANTLE.min * k, 1.0 * k]) {
    const hit = physics.raycastWorld({ x: feet.x, y: feet.y + y, z: feet.z }, { x: fx, y: 0, z: fz }, radius + MANTLE.ahead * k);
    if (hit !== null && (face === null || hit < face)) face = hit;
  }
  if (face === null) return null;
  // Its top: straight down onto it from over your reach, just past the face.
  const over = { x: feet.x + fx * (face + MANTLE.onto * k * 0.5), y: feet.y + reach + 0.05, z: feet.z + fz * (face + MANTLE.onto * k * 0.5) };
  const down = physics.raycastWorld(over, { x: 0, y: -1, z: 0 }, reach + 0.05 - MANTLE.min * k * 0.5);
  if (down === null || down < 0.02) return null;
  const rise = reach + 0.05 - down;
  if (rise < MANTLE.min * k || rise > reach) return null;
  // Room on top (or, for low cover, room to pass over it): a body standing just past the lip.
  const top = { x: feet.x + fx * (face + radius + 0.05), y: feet.y + rise + 0.02, z: feet.z + fz * (face + radius + 0.05) };
  const room = physics.headroom(top, height, radius);
  // A vault: low cover with the ground falling away (or open) a body's width beyond it.
  let vault = false;
  if (rise <= MANTLE.vaultMax * k) {
    const past = { x: feet.x + fx * (face + radius * 2 + 0.5 * k), y: feet.y + rise + 0.05, z: feet.z + fz * (face + radius * 2 + 0.5 * k) };
    const beyond = physics.raycastWorld(past, { x: 0, y: -1, z: 0 }, rise + 0.05);
    vault = beyond === null || beyond > 0.25 * k;
  }
  if (!room && !vault) return null;
  // Room overhead on the way up (a low ceiling over the wall: no climbing into it).
  if (!physics.headroom({ x: feet.x, y: feet.y + rise + MANTLE.clear * k, z: feet.z }, height * 0.5, radius)) return null;
  return { rise, vault };
}
