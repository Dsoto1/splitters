import type RAPIER from '@dimforge/rapier3d-compat';
import type { Vec3 } from '../math.ts';
import { PLAYER, SPRINT, STANCES, TICK_DT, quantize, stanceFor, type Locomotion, type Stance } from './constants.ts';
import type { GroundHeight, PhysicsWorld } from './physics.ts';
import { JET, LIQUID_SPECS, SWIM_DEPTH, liquidAt, type LiquidBox } from './liquids.ts';
import { mapPortals, portalLinks } from './portals.ts';
import { passageLinks } from './passages.ts';
import { CHUTE_GLIDER, CHUTE_PARACHUTE, chuteVelY, chuteWish, wantsChute, type ChuteKind } from './parachute.ts';
import { grabZipline, rideZipline, startRide, ziplineLinks, mapZiplines, type Zipline } from './zipline.ts';
import { hypot } from '../math.ts';
import { JUMP_FEEL, MANTLE, MOVE_CARRY, SLIDE, canStartMove, stepLean, dodgeDirection, dodgeMove, dodgeTicks, mantleLedge } from './moves.ts';

// The buttons, the input and the quick messages live in inputs.ts (the menu reads them without the movement code).
import { PRESS_BUTTONS, STATE_BUTTONS, OPTION_BUTTONS, BUTTON_CAMERA_ROOM, BUTTON_JUMP, BUTTON_FIRE, BUTTON_RELOAD, BUTTON_ZOOM, BUTTON_USE, BUTTON_ALT, BUTTON_THROW, BUTTON_SPRINT, BUTTON_CROUCH, BUTTON_PRONE, ADS_SPEED, BUTTON_RESPAWN, BUTTON_MELEE, BUTTON_STEER_LOOK, BUTTON_THIRD_PERSON, BUTTON_SHOULDER_LEFT, BUTTON_SHOULDER_CUT, BUTTON_AUTO_RELOAD, BUTTON_USE_HOLD, BUTTON_LEAN_LEFT, BUTTON_LEAN_RIGHT, BUTTON_DODGE, QUICK_MESSAGES, QUICK_MESSAGE_KEYS, SAY_FOLLOW, SAY_HOLD, PING, PING_KINDS, PING_KIND_BASE, pingKindOf, EMOTE_DANCE, ALL_BUTTONS, type PlayerInput, type PingKind } from './inputs.ts';
export { PRESS_BUTTONS, STATE_BUTTONS, OPTION_BUTTONS, BUTTON_CAMERA_ROOM, BUTTON_JUMP, BUTTON_FIRE, BUTTON_RELOAD, BUTTON_ZOOM, BUTTON_USE, BUTTON_ALT, BUTTON_THROW, BUTTON_SPRINT, BUTTON_CROUCH, BUTTON_PRONE, ADS_SPEED, BUTTON_RESPAWN, BUTTON_MELEE, BUTTON_STEER_LOOK, BUTTON_THIRD_PERSON, BUTTON_SHOULDER_LEFT, BUTTON_SHOULDER_CUT, BUTTON_AUTO_RELOAD, BUTTON_USE_HOLD, BUTTON_LEAN_LEFT, BUTTON_LEAN_RIGHT, BUTTON_DODGE, QUICK_MESSAGES, QUICK_MESSAGE_KEYS, SAY_FOLLOW, SAY_HOLD, PING, PING_KINDS, PING_KIND_BASE, pingKindOf, EMOTE_DANCE, type PlayerInput, type PingKind };

/** Room over the head (m) that tells a wall that leans out from a ceiling, on the way up a ledge. */
const CLIMB_ROOM = 0.1;

export interface MoveState {
  /** Feet position. */
  pos: Vec3;
  velY: number;
  grounded: boolean;
  /**
   * Push velocity on top of running (m/s): knockback, jump pads and sliding
   * on oil. It dies away quickly on the ground and slowly in the air.
   */
  vx?: number;
  vz?: number;
  /** The jetpack fired this tick (for fuel and the flame). */
  jet?: boolean;
  /** Swimming this tick. */
  swim?: boolean;
  /** Crouching (1) or prone (2); absent when standing. */
  stance?: 1 | 2;
  /** Stamina 0..1 (absent = full), ticks left before it starts recovering, and whether you're sprinting. */
  stamina?: number;
  rest?: number;
  sprint?: boolean;
  /** Ran dry: no sprinting until stamina is back to SPRINT.restart. */
  winded?: boolean;
  /** On a ladder this tick. (Not in the snapshot; the next tick reads it: LOCAL_MOVE_FIELDS.) */
  climb?: boolean;
  /** Double jumps (MoveEnv.airJumps): jumps made since leaving the ground, and whether jump was held last tick. */
  airJumps?: number;
  jumpHeld?: boolean;
  /** Under an open canopy: parachute (1) or glider (2); see parachute.ts. */
  chute?: ChuteKind;
  /** Jumped out of something high (the plane, a flyer): the automatic opener is armed until you land. */
  drop?: boolean;
  /**
   * Riding a zipline (zipline.ts): the line (index in mapZiplines), how far
   * along it from its start (m) and the signed speed along it (m/s, + toward
   * its end). All three or none.
   */
  zip?: number;
  zs?: number;
  zv?: number;
  /**
   * Sliding (sim/moves.ts SLIDE): ticks since it started (absent when not). The slide's momentum is the push velocity
   * (`vx`, `vz`), which the slide slows itself instead of the ground's quick decay.
   */
  slide?: number;
  /** Ticks left before another stamina move (slide, dodge-step, roll) may start. */
  moveCd?: number;
  /**
   * A dodge-step or combat roll under way (sim/moves.ts DODGE, ROLL): ticks since it started (absent when not), and
   * `roll` for a roll. Its momentum is the push velocity (`vx`, `vz`), held for the move's time instead of decaying.
   */
  dodge?: number;
  roll?: boolean;
  /**
   * A slide ended at a sprint (sprint and forward held): you are up and running, and the crouch that slid is spent, so
   * crouch counts for nothing until it is let go (crouch is a toggle on the keyboard: it would otherwise leave you
   * crouch-walking with sprint held). Not in the snapshot: the client keeps its own (LOCAL_MOVE_FIELDS).
   */
  up?: boolean;
  /**
   * Jump forgiveness (sim/moves.ts JUMP_FEEL; none of it in the snapshot: LOCAL_MOVE_FIELDS). `jd`: jump was down last
   * tick (a press is down now and not then). `jb`: ticks left in which a press made in the air still jumps on landing.
   * `coy`: ticks of grace left after walking off a ledge, in which jump still jumps. `mh`: jump has been held since a
   * mantle or vault, so landing with it still down doesn't hop.
   */
  jd?: boolean;
  jb?: number;
  coy?: number;
  mh?: boolean;
  /** Hopped out of the water (people) and not on your feet since: no faster through the air than you swim. Not in the snapshot. */
  wh?: boolean;
  /** Leaning (peek): steps, -LEAN.steps (full left) .. LEAN.steps (full right); absent upright (sim/moves.ts). */
  lean?: number;
}

/** Current stance of a move state. */
export const stanceOf = (s: MoveState): Stance => s.stance ?? 0;
/** Eye height above the feet in this state. */
export const eyeHeightOf = (s: MoveState, scale = 1): number => STANCES[stanceOf(s)].eye * scale;
/** Body (capsule) height in this state. */
export const bodyHeightOf = (s: MoveState, scale = 1): number => STANCES[stanceOf(s)].height * scale;

/** What else shapes a step: liquids to swim or wade in, and whether a jetpack has fuel. */
export interface MoveEnv {
  liquids?: readonly LiquidBox[];
  jet?: boolean;
  ladders?: readonly Ladder[];
  /** Body size (BODY_SIZES scale): heights, width and eyes scale with it. */
  scale?: number;
  /** Gravity multiple (map / match setting); 1 = normal. */
  gravity?: number;
  /** Low-gravity zones (map zones with `gravity`): inside one, gravity is further multiplied by its factor. */
  gravityZones?: readonly GravityZone[];
  /** Extra jumps in the air (a fresh press of jump each), e.g. 1 for a double jump (Classes). */
  airJumps?: number;
  /** Wearing a jetpack (fuel or not): jump is its thrust, so it never pulls the parachute's cord. */
  jetpack?: boolean;
  /** Carrying a glider: the canopy that opens is a glider instead of a parachute. */
  glider?: boolean;
  /** Always open a canopy before a long fall, and never cut it away (bots). */
  autoChute?: boolean;
  /** Coarse move over the terrain (bots no player is near): see PhysicsWorld.moveCharacter. */
  ground?: GroundHeight;
  /** The map's ziplines (mapZiplines): E grabs one within reach. */
  ziplines?: readonly Zipline[];
  /** Your team or faction (team-only ziplines). */
  team?: string | null;
  /** Character stats (sim/characterStats.ts): jump speed and how long stamina lasts, multiples of everyone's. */
  jump?: number;
  /**
   * The held weapon's running speed (gunplayOf(def).handling.move; spec §27): a multiple of walking and running, not
   * of sprinting (a sprint is as fast with every weapon). Absent: 1.
   */
  weaponMove?: number;
  stamina?: number;
  /** How the body gets about (its look's `locomotion`): floaters stay upright, gliders can't crouch (stanceFor). Absent: walks. */
  locomotion?: Locomotion | undefined;
  /**
   * Lifted by a Gravity Inverter (its throwable's `float`): `t` ticks of `total` gone, up to `height` m. Floating takes
   * the place of gravity, a canopy, a ladder and swimming until it ends (floatVelY); jump and sprint are masked by the caller.
   */
  float?: { t: number; total: number; height: number } | undefined;
  /**
   * People in water (the host and prediction alike): nothing held, they lie still near the surface; crouch held dives; jump
   * hops out once a press. Deeper down it is as without: you sink slowly, and jump held swims up. Absent (bots): a held
   * jump bobs at the surface, and let go you sink. Swamp, acid and lava are the same for everybody.
   */
  floats?: boolean | undefined;
}

/** Share of a float spent rising (the rest hovers, sinking slowly, before gravity takes over again). */
export const FLOAT_RISE = 0.45;
/** How fast a hover sinks (m/s): a slow settle, so the drop at the end is from a little under the top. */
export const FLOAT_SINK = 0.35;

/**
 * Vertical speed while floating, `t` ticks into a float of `total` up to `height` m: easing out of a rise (the
 * whole height over the first FLOAT_RISE of it), then a slow sink. A ceiling stops the rise (stepMovement's bump).
 */
export function floatVelY(t: number, total: number, height: number): number {
  const rise = Math.max(1, Math.round(total * FLOAT_RISE));
  if (t >= rise) return -FLOAT_SINK;
  // velY falls linearly from 2h/T to 0 over the rise: its integral is the height.
  const v0 = (2 * height) / (rise * TICK_DT);
  return v0 * (1 - (t + 0.5) / rise);
}

/** A zone that changes gravity inside it (an axis-aligned box from `min` to `max`), as movement sees it. */
export interface GravityZone {
  min: Vec3;
  max: Vec3;
  /** Multiplies the map's gravity inside (0.35: floaty; 2: heavy). */
  factor: number;
}

/** The gravity zones of a map (shared by the server and client prediction): zones with a `gravity` factor. */
export function mapGravityZones(entities: readonly { kind: string; position: [number, number, number]; size?: unknown; gravity?: number }[]): GravityZone[] {
  const out: GravityZone[] = [];
  for (const e of entities) {
    if (e.kind !== 'zone' || e.gravity === undefined || e.gravity === 1 || !Array.isArray(e.size)) continue;
    const [x, y, z] = e.position;
    const [w, h, d] = e.size as [number, number, number];
    out.push({ min: { x: x - w / 2, y, z: z - d / 2 }, max: { x: x + w / 2, y: y + h, z: z + d / 2 }, factor: e.gravity });
  }
  return out;
}

/**
 * Gravity multiple at a point (feet position): the factor of the gravity zone
 * the body is in (its middle, so stepping in from below or above counts), or
 * 1. Where zones overlap the weakest gravity wins.
 */
export function gravityAt(zones: readonly GravityZone[] | undefined, feet: Vec3): number {
  if (!zones?.length) return 1;
  const y = feet.y + 0.9;
  let g = 1;
  let found = false;
  for (const z of zones) {
    if (feet.x < z.min.x || feet.x > z.max.x || feet.z < z.min.z || feet.z > z.max.z || y < z.min.y || y > z.max.y) continue;
    g = found ? Math.min(g, z.factor) : z.factor;
    found = true;
  }
  return g;
}

/** A ladder as movement sees it: its foot against the wall, facing out from the wall, how tall and wide. */
export interface Ladder {
  pos: Vec3;
  yaw: number;
  height: number;
  width: number;
}

/** Climbing speed on a ladder (m/s). */
export const CLIMB_SPEED = 3.2;

/**
 * From the ground a ladder takes you only when you walk into it facing it: the look within 60° of straight at it (this
 * is the cosine). Walking along its wall past it, or backing or strafing across it, is plain walking (it lifted you
 * 1.8 m and cost a quarter of a second: core-feel review 2026-12-11, M5). On the rungs the old rule stands: forward
 * climbs unless you look well down or away.
 */
export const LADDER_FACING = 0.5;
/** On its rungs a ladder holds you this much further out from its face and to its sides than it takes you from (m). */
export const LADDER_HOLD = 0.12;
/**
 * How far under its foot a ladder still takes a body (m): one steps up onto the first rung. More than LADDER_LEVEL under
 * it, only a body that walks into it facing it (LADDER_FACING), in the air too: a bump on the way past it is no climb.
 */
export const LADDER_FOOT = 0.75;
/** Feet this near its foot's height (m) are at the ladder, not under it. */
const LADDER_LEVEL = 0.2;
/** How fast a jump pushes you off the bottom of deep water (m/s); from there you swim up at your own pace. */
const SWIM_PUSH_OFF = 1;
/** People's swimming (MoveEnv.floats), m and m/s: how near the surface the chest is to hop out; to float; where it floats; how high over the water a bank may be to hop at it with jump still held; the dive's speed. */
const SWIM_HOP = 0.35;
const SWIM_FLOAT = 1;
const SWIM_LIE = 0.08;
const SWIM_BANK = 1.5;
const SWIM_DIVE = 2;
/** A hop's speed up (m/s), and how near land or a hull ahead (m) makes it one to climb out with, at a jump's full pace. */
const SWIM_HOP_SPEED = 4.6;
const SWIM_ASHORE = 2.5;

/** The ladders of a map (shared by the server and client prediction). */
export function mapLadders(entities: readonly { kind: string; position: [number, number, number]; yaw?: number; height?: number; width?: number }[]): Ladder[] {
  return entities.filter((e) => e.kind === 'ladder').map((e) => ({ pos: { x: e.position[0], y: e.position[1], z: e.position[2] }, yaw: e.yaw ?? 0, height: e.height ?? 4, width: e.width ?? 0.9 }));
}

/**
 * The ladder a player standing at `feet` is on (within reach of its face), if any: one whose rungs they are at before
 * one whose foot is over them (LADDER_FOOT; a shaft's next ladder). `on`: already on a ladder, which holds a little
 * further out and to the sides (LADDER_HOLD), so a body hanging at the very edge of its reach doesn't drop off and catch
 * it again as it drifts.
 */
export function ladderAt(ladders: readonly Ladder[], feet: Vec3, on = false): Ladder | null {
  const hold = on ? LADDER_HOLD : 0;
  let over: Ladder | null = null;
  for (const l of ladders) {
    const fx = Math.sin(l.yaw);
    const fz = Math.cos(l.yaw);
    const dx = feet.x - l.pos.x;
    const dz = feet.z - l.pos.z;
    const out = dx * fx + dz * fz;
    const side = dx * fz - dz * fx;
    if (out < -0.3 || out > 0.75 + hold || Math.abs(side) > l.width / 2 + 0.2 + hold) continue;
    if (feet.y < l.pos.y - LADDER_FOOT || feet.y > l.pos.y + l.height + 0.5) continue;
    if (feet.y >= l.pos.y - LADDER_LEVEL) return l;
    over ??= l;
  }
  return over;
}

/**
 * Navmesh links up and down each ladder (for bots): from just in front of
 * its foot to the floor at its top, and back.
 */
export function ladderLinks(ladders: readonly Ladder[]): { start: Vec3; end: Vec3; ladder: true }[] {
  return ladders.flatMap((l) => {
    const fx = Math.sin(l.yaw);
    const fz = Math.cos(l.yaw);
    const bottom = { x: l.pos.x + fx * 0.7, y: l.pos.y, z: l.pos.z + fz * 0.7 };
    const top = { x: l.pos.x - fx * 0.9, y: l.pos.y + l.height, z: l.pos.z - fz * 0.9 };
    return [{ start: bottom, end: top, ladder: true }, { start: top, end: bottom, ladder: true }];
  });
}

export const emptyInput = (seq = 0): PlayerInput => ({ seq, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 });

/** Clamp untrusted input to legal ranges. */
export function sanitizeInput(i: PlayerInput): PlayerInput {
  const finite = (v: number, d = 0) => (Number.isFinite(v) ? v : d);
  const clamp1 = (v: number) => Math.max(-1, Math.min(1, finite(v)));
  return {
    seq: Math.trunc(finite(i.seq)),
    forward: clamp1(i.forward),
    right: clamp1(i.right),
    yaw: finite(i.yaw) % (Math.PI * 2),
    pitch: Math.max(-1.55, Math.min(1.55, finite(i.pitch))),
    buttons: Math.trunc(finite(i.buttons)) & ALL_BUTTONS,
    weapon: Math.max(0, Math.min(255, Math.trunc(finite(i.weapon ?? 0)))),
    ...(i.say ? { say: Math.max(0, Math.min(255, Math.trunc(finite(i.say)))) } : {}),
    viewTick: Math.max(0, Math.trunc(finite(i.viewTick ?? 0))),
    ...(i.lf !== undefined ? { lf: Math.max(-1, Math.trunc(finite(i.lf, -1))) } : {}),
    ...(i.fireMode !== undefined ? { fireMode: Math.max(0, Math.min(3, Math.trunc(finite(i.fireMode)))) } : {}),
    ...(i.build ? { build: Math.max(0, Math.min(63, Math.trunc(finite(i.build)))) } : {}),
    ...(Array.isArray(i.rc) ? { rc: [Math.max(-0.5, Math.min(0.5, finite(i.rc[0]))), Math.max(-0.5, Math.min(0.5, finite(i.rc[1])))] as [number, number] } : {}),
  };
}

/**
 * Advance one player by one fixed tick. Pure apart from moving the collider;
 * output is quantised so a client replaying the same inputs from a server
 * snapshot reproduces the server result exactly.
 */
export function stepMovement(physics: PhysicsWorld, collider: RAPIER.Collider, state: MoveState, input: PlayerInput, speedScale = 1, dt: number = TICK_DT, traction = 1, env: MoveEnv = {}): MoveState {
  // On a zipline: the line carries you; jump or E lets go (zipline.ts). E within reach of one grabs it.
  if (state.zip !== undefined) return rideZipline(physics, env.ziplines ?? [], state, (input.buttons & (BUTTON_JUMP | BUTTON_USE)) !== 0, (input.buttons & BUTTON_JUMP) !== 0, dt, env.scale ?? 1, env.gravity ?? 1);
  if (input.buttons & BUTTON_USE && env.ziplines?.length) {
    const grab = grabZipline(env.ziplines, state.pos, input.yaw, env.team);
    if (grab) return rideZipline(physics, env.ziplines, startRide(env.ziplines, state, grab), false, false, dt, env.scale ?? 1, env.gravity ?? 1);
  }
  const baseSpeed = speedScale;
  // Stance: what you ask for, unless there's no room to stand (or crouch) up. Jumping gets you up first.
  const jumpDown = (input.buttons & BUTTON_JUMP) !== 0;
  let jumpPressed = jumpDown;
  // Mid-roll, jump does nothing (the roll runs its course).
  if (state.dodge && state.roll) jumpPressed = false;
  const k = env.scale ?? 1;
  const g = (env.gravity ?? 1) * gravityAt(env.gravityZones, state.pos);
  const radius = PLAYER.radius * k;
  const was = stanceOf(state);
  const loco = env.locomotion;
  // (A crouch spent on a slide that ended at a sprint counts for nothing until it is let go: MoveState.up.)
  let up = !!state.up && (input.buttons & BUTTON_CROUCH) !== 0 && (input.buttons & BUTTON_PRONE) === 0;
  let want: Stance = stanceFor(loco, input.buttons & BUTTON_PRONE ? 2 : input.buttons & BUTTON_CROUCH && !up ? 1 : 0);
  if (jumpPressed && was > 0) {
    want = 0;
    jumpPressed = false;
  }
  if (want === 2 && !state.grounded) want = was === 2 ? 2 : stanceFor(loco, 1);
  // People in water, off its bed, stay stretched out: crouch is the dive there (MoveEnv.floats), and legs tucked up would
  // lift the chest out of the water at the surface.
  if (want && !state.grounded && env.floats && env.liquids?.length && liquidAt(env.liquids, { x: state.pos.x, y: state.pos.y + SWIM_DEPTH, z: state.pos.z })?.liquid === 'water') want = 0;
  let stance: Stance = was;
  if (want > was) {
    stance = want;
    // Crouching in the air tucks your legs up (your head stays where it was): jump, then
    // crouch, and you clear a window sill or a crate you couldn't jump onto standing.
    if (!state.grounded && was === 0 && want === 1) {
      const tucked = { ...state.pos, y: state.pos.y + (STANCES[0].height - STANCES[1].height) * k };
      if (physics.headroom(tucked, STANCES[1].height * k, radius)) state = { ...state, pos: tucked };
    }
  } else if (want < was) {
    // Rise as far as the headroom allows; in the air, standing up drops your legs back down.
    for (let s = want; s < was; s++) {
      if (stanceFor(loco, s as Stance) !== s) continue;
      const drop = !state.grounded && was === 1 && s === 0 ? (STANCES[0].height - STANCES[1].height) * k : 0;
      const feet = drop ? { ...state.pos, y: state.pos.y - drop } : state.pos;
      if (physics.headroom(feet, STANCES[s].height * k, radius)) {
        stance = s as Stance;
        if (drop) state = { ...state, pos: feet };
        break;
      }
    }
  }
  // Sprint: forward, standing, not shooting, while stamina lasts.
  let stamina = state.stamina ?? 1;
  let rest = state.rest ?? 0;
  let winded = state.winded ?? false;
  // In liquid: swimming once it's up to your chest, wading before that. On a ladder: climbing, out of deep water too (a
  // pool's ladder stands on the pool's floor: swimming took it away, so a body at its foot, bots above all, stayed in
  // the water; St. Jasper's pool, 2026-12-12).
  let chest = env.liquids?.length ? liquidAt(env.liquids, { x: state.pos.x, y: state.pos.y + SWIM_DEPTH, z: state.pos.z }) : null;
  let ladder = env.ladders?.length ? ladderAt(env.ladders, state.pos, !!state.climb) : null;
  // Standing on the ground at one, under its foot, or swimming by one, it is only yours by going into it facing it
  // (LADDER_FACING): otherwise you walk, or swim, on. (Just off its rungs, a foot on the ground at its foot or its top's
  // lip, you are still on it until you walk on; in deep water, until you head away from it or down.)
  const under = !!ladder && !state.climb && state.pos.y < ladder.pos.y - LADDER_LEVEL;
  if (ladder && (state.grounded || chest || under)) {
    const facing = -(Math.sin(input.yaw) * Math.sin(ladder.yaw) + Math.cos(input.yaw) * Math.cos(ladder.yaw));
    const climbsUp = input.forward > 0.3 && input.pitch > -0.6 && facing > -0.2;
    const off = chest !== null && Math.abs(input.forward) > 0.3;
    if (climbsUp ? facing <= LADDER_FACING : !state.climb || off) ladder = null;
  }
  if (ladder) chest = null;
  // The slide (sim/moves.ts): from a sprint, a fresh crouch on the ground starts it, if the stamina is there; it goes
  // on while crouch is held and you stay on the ground, and ends crouched.
  let moveCd = state.moveCd ?? 0;
  if (moveCd > 0) moveCd--;
  let slide = state.slide ?? 0;
  const footing = state.grounded && !chest && !ladder && !state.chute;
  const slideStart = !slide && !!state.sprint && was === 0 && want === 1 && stance === 1 && footing && canStartMove(SLIDE, stamina, winded, moveCd, env.stamina ?? 1);
  // A slide let go of early (crouch released, a jump, no footing): its momentum is handed over below, once the legs' own
  // speed this tick is known.
  let slideCut = false;
  if (slide && !(want === 1 && stance === 1 && footing)) {
    slideCut = true;
    slide = 0;
    moveCd = Math.round(SLIDE.cooldown / dt);
  } else if (slideStart || slide) slide++;
  // The dodge-step and combat roll (sim/moves.ts DODGE, ROLL): a press of Dodge on the ground, not prone or sliding. A
  // roll when crouched or sprinting (it takes the crouch's height for its time), a dodge-step otherwise.
  let dodge = state.dodge ?? 0;
  let roll = !!state.roll;
  let dodgeStart: 0 | 1 | 2 = 0;
  if (!dodge && !slide && (input.buttons & BUTTON_DODGE) !== 0 && footing && was < 2) {
    // A body that can't crouch (stanceFor) dodge-steps instead of rolling (the roll takes the crouch's height).
    const kind = (was === 1 || state.sprint) && stanceFor(loco, 1) === 1 ? 2 : 1;
    if (canStartMove(dodgeMove(kind), stamina, winded, moveCd, env.stamina ?? 1)) dodgeStart = kind;
  }
  if (dodgeStart) {
    dodge = 1;
    roll = dodgeStart === 2;
    stamina = quantize(Math.max(0, stamina - dodgeMove(dodgeStart).cost / (env.stamina ?? 1)));
    if (stamina === 0) winded = true;
  } else if (dodge) dodge++;
  if (dodge && roll) stance = 1;
  // Aiming down the sights (or through a scope): no sprinting, and you walk at 75%.
  const aiming = (input.buttons & BUTTON_ZOOM) !== 0;
  const sprint = !aiming && (input.buttons & BUTTON_SPRINT) !== 0 && (input.buttons & BUTTON_FIRE) === 0 && input.forward > 0.3 && stance === 0 && !winded && stamina > 0;
  if (slideStart) {
    stamina = quantize(Math.max(0, stamina - SLIDE.cost / (env.stamina ?? 1)));
    if (stamina === 0) winded = true;
  }
  if (sprint || slide || dodge) {
    // Quantised here (not just on output) so running dry is seen the same on server and client.
    if (sprint) stamina = quantize(Math.max(0, stamina - (SPRINT.drain / (env.stamina ?? 1)) * dt));
    rest = Math.round(SPRINT.rest / dt);
    if (stamina === 0) winded = true;
  } else if (rest > 0) rest--;
  else stamina = quantize(Math.min(1, stamina + SPRINT.regen * dt));
  if (winded && stamina >= SPRINT.restart) winded = false;
  speedScale *= STANCES[stance].speed * (sprint ? SPRINT.speed : (env.weaponMove ?? 1)) * (aiming ? ADS_SPEED : 1);
  // The lean (peek): on the ground, standing or crouched, not sprinting or sliding; never into a wall (sim/moves.ts).
  const lean = stepLean(physics, state.pos, input.yaw, stance, state.lean ?? 0, input.buttons, footing && stance < 2 && !sprint && !slide && !dodge, k);

  // Horizontal wish velocity in the yaw frame (see viewDirection for axes).
  const sin = Math.sin(input.yaw);
  const cos = Math.cos(input.yaw);
  let wx = sin * input.forward + cos * input.right;
  let wz = cos * input.forward - sin * input.right;
  const wl = hypot(wx, wz);
  if (wl > 1) {
    wx /= wl;
    wz /= wl;
  }
  const feet = chest ?? (env.liquids?.length ? liquidAt(env.liquids, { x: state.pos.x, y: state.pos.y + 0.1, z: state.pos.z }) : null);
  // (A hop out of the water keeps the swim's pace until there is footing: hopping along was faster than swimming.)
  const overWater = !!state.wh && !state.grounded && !chest && !ladder && !state.chute && Math.abs(state.velY) <= SWIM_HOP_SPEED + 0.5;
  const wet = overWater ? LIQUID_SPECS.water.swim : chest ? LIQUID_SPECS[chest.liquid].swim : feet ? LIQUID_SPECS[feet.liquid].wade : 1;
  // The way the legs go (a unit vector at full input) for a move's hand-over (carriedPush).
  const ux = wx;
  const uz = wz;
  wx *= PLAYER.runSpeed * speedScale * wet;
  wz *= PLAYER.runSpeed * speedScale * wet;
  // What the legs will run at once a move is over, in stance `st`, with this input: a sprint if one is asked for and can
  // be had, else the weapon's pace.
  const legsAfter = (st: Stance): number => {
    const sprints = !aiming && (input.buttons & BUTTON_SPRINT) !== 0 && (input.buttons & BUTTON_FIRE) === 0 && input.forward > 0.3 && st === 0 && !winded && stamina > 0;
    return PLAYER.runSpeed * baseSpeed * STANCES[st].speed * (sprints ? SPRINT.speed : (env.weaponMove ?? 1)) * (aiming ? ADS_SPEED : 1) * wet;
  };
  /**
   * The share of a move's push (`vx`, `vz`, total speed `v`: a slide, a dodge-step, a roll) kept when the legs take over
   * at `legs` m/s: only what is over the legs' own speed the way the push goes, and never more than brings legs and
   * push together to MOVE_CARRY x a sprint. So a move never hands over more speed than it had, and a slide (or
   * dodge-step) into a jump is a little faster than a sprint, not twice as fast (it stacked on the sprint, 2026-12-11).
   */
  const carried = (v: number, legs: number): number => {
    const p = hypot(vx, vz);
    if (p < 1e-6) return 0;
    const along = Math.max(0, (ux * vx + uz * vz) / p) * legs;
    const cap = PLAYER.runSpeed * baseSpeed * SPRINT.speed * MOVE_CARRY * wet;
    return Math.max(0, Math.min(v, cap) - along) / p;
  };

  // Push velocity. On a slick surface (traction < 1) running feeds momentum instead of moving you directly, so you slide.
  let vx = state.vx ?? 0;
  let vz = state.vz ?? 0;
  // Sliding: the momentum is the push; the legs only steer a little. It starts from the sprint's speed, the way you
  // were running (or facing).
  const slideFrom = slideStart ? PLAYER.runSpeed * baseSpeed * SPRINT.speed * SLIDE.boost * wet : 0;
  if (slideStart) {
    const l = hypot(wx, wz);
    vx += l > 1e-6 ? (wx / l) * slideFrom : sin * slideFrom;
    vz += l > 1e-6 ? (wz / l) * slideFrom : cos * slideFrom;
  }
  if (slideCut) {
    // The slide's speed was its push and its share of the crouch walk's steering.
    const keep = carried(hypot(vx, vz) + PLAYER.runSpeed * baseSpeed * STANCES[1].speed * SLIDE.control * wet, hypot(wx, wz));
    vx *= keep;
    vz *= keep;
  }
  if (slide) {
    wx *= SLIDE.control;
    wz *= SLIDE.control;
  }
  // A dodge's burst replaces the push the way it goes; the legs only steer a little while it lasts.
  const dodgeSpeed = dodge ? PLAYER.runSpeed * baseSpeed * dodgeMove(roll ? 2 : 1).speed * wet : 0;
  if (dodgeStart) {
    const d = dodgeDirection(input.forward, input.right, input.yaw, dodgeStart);
    vx = d.x * dodgeSpeed;
    vz = d.z * dodgeSpeed;
  }
  if (dodge) {
    const c = dodgeMove(roll ? 2 : 1).control;
    wx *= c;
    wz *= c;
  }
  if (traction < 1 && state.grounded) {
    vx += wx * (1 - traction) * 0.07;
    vz += wz * (1 - traction) * 0.07;
    wx *= traction;
    wz *= traction;
  }

  let velY = state.velY;
  const jump = jumpPressed;
  let airJumped = 0;
  let jet = false;
  // Canopy: packs up on the ground, in water or on a ladder; crouch cuts it away. Opens on jump
  // (not with a jetpack, which jump fires) or by itself when the automatic opener is armed.
  // A double jump still in hand takes a fresh press before the cord does.
  const canAirJump = !!env.airJumps && !state.jumpHeld && (state.airJumps ?? 0) < env.airJumps;
  // Jump forgiveness (JUMP_FEEL): the grace left after walking off a ledge, a press buffered in the air, and a jump
  // held since a mantle (which doesn't hop again where it lands).
  const coyote = state.grounded ? 0 : (state.coy ?? 0);
  const buffer = state.jb ?? 0;
  const mantleHeld = !!state.mh && jumpDown;
  let mantled = false;
  // Jump still held from the water (people): no second hop there, and none where it gets ashore...
  let swumHeld = false;
  let waterHop = overWater;
  // ...but up a bank's steep side it hops on while the feet are wet (else they crawl up it).
  const wadesOut = !!env.floats && feet?.liquid === 'water' && input.forward > 0.3;
  let hopped = false;
  let chute: ChuteKind | undefined = state.chute;
  let drop = !!state.drop;
  const float = env.float;
  if (state.grounded || chest || ladder || float) {
    chute = undefined;
    drop = false;
  } else if (chute && input.buttons & BUTTON_CROUCH && !env.autoChute) chute = undefined;
  else if (!chute && !overWater && wantsChute(physics, state.pos, velY, jump && !env.jet && !env.jetpack && !canAirJump && coyote <= 0, drop || !!env.autoChute)) chute = env.glider ? CHUTE_GLIDER : CHUTE_PARACHUTE;
  if (chute) drop = false;
  if (float) {
    // Lifted by a Gravity Inverter: up, a hover, then down (floatVelY); walking still steers.
    velY = floatVelY(float.t, float.total, float.height);
  } else if (ladder) {
    // On a ladder: walking into it climbs (looking well down, or backing off, climbs down), no gravity,
    // a little sideways movement, and jump lets go, pushing you off it.
    const fx = Math.sin(ladder.yaw);
    const fz = Math.cos(ladder.yaw);
    const facing = -(sin * fx + cos * fz);
    const top = ladder.pos.y + ladder.height;
    let climb = 0;
    if (input.forward > 0.3) climb = facing > -0.2 && input.pitch > -0.6 ? 1 : -1;
    else if (input.forward < -0.3) climb = -1;
    if (jump) {
      velY = 4.5;
      vx = quantize(fx * 3);
      vz = quantize(fz * 3);
    } else {
      velY = climb * CLIMB_SPEED;
      if (state.grounded && climb < 0) velY = 0;
      // Only sideways movement on the rungs, unless stepping off at the top or the bottom.
      const lateral = (wx * fz - wz * fx) * 0.5;
      const atTop = state.pos.y > top - 0.15 && climb > 0;
      const offBottom = state.grounded && climb < 0;
      if (!offBottom) {
        wx = lateral * fz + (atTop ? -fx * 2 : 0);
        wz = -lateral * fx + (atTop ? -fz * 2 : 0);
      }
    }
  } else if (chest) {
    // Swimming: you sink slowly, water drags, jump swims up; near the surface it hops you out.
    const was = velY;
    velY -= PLAYER.gravity * g * 0.15 * dt;
    velY *= Math.pow(0.9, dt * 60);
    if (env.floats && chest.liquid === 'water') {
      // How deep the chest is. A hop is a press begun in the water (falling in with jump held isn't one); under way, faster
      // than a swim up, it goes on until the chest is out.
      const depth = chest.max.y - (state.pos.y + SWIM_DEPTH);
      const nearTop = depth < SWIM_HOP;
      let hop = nearTop && jump && ((!!state.swim && !state.mh) || was > 4);
      if (nearTop && jump && !hop && input.forward > 0.3) {
        // Still held: again only at a bank, a deck or a step to stand on right ahead.
        const reach = radius + 0.6;
        const d = physics.raycastWorld({ x: state.pos.x + sin * reach, y: chest.max.y + SWIM_BANK, z: state.pos.z + cos * reach }, { x: 0, y: -1, z: 0 }, SWIM_BANK + 0.25);
        hop = d !== null && d > 0;
      }
      swumHeld = jumpDown;
      // (Not with land, a wall or a hull close ahead: that hop climbs out, as quick as ever.)
      if (hop && velY <= SWIM_HOP_SPEED) waterHop = physics.raycastWorld({ x: state.pos.x, y: chest.max.y - 0.1, z: state.pos.z }, { x: sin, y: 0, z: cos }, SWIM_ASHORE) === null;
      else waterHop = !!state.wh && was > 0;
      if (hop) velY = Math.max(velY, SWIM_HOP_SPEED);
      else if (input.buttons & BUTTON_CROUCH) {
        if (velY > -SWIM_DIVE) velY = Math.max(velY - 14 * dt, -SWIM_DIVE);
      } else if (jump && !nearTop) velY = Math.min(velY + 14 * dt, 3.2);
      else if (depth < SWIM_FLOAT && was < 2) {
        velY = was + (Math.max(-1, Math.min(1, (depth - SWIM_LIE) * 3)) - was) * Math.min(1, 10 * dt);
        // Standing on the bed out of its depth: off it (SWIM_PUSH_OFF, below).
        if (state.grounded && depth > 0.2) velY = Math.max(velY, SWIM_PUSH_OFF);
      }
    } else if (jump) velY = state.pos.y + SWIM_DEPTH + 0.35 > chest.max.y ? Math.max(velY, 4.6) : Math.min(velY + 14 * dt, 3.2);
    // Off the bottom: a move starts 1 cm up (physics.ts START_LIFT), so a first push of less than that a tick counts as
    // going down, and the controller snaps the body back to the floor: it never left it.
    if (jump && state.grounded) velY = Math.max(velY, SWIM_PUSH_OFF);
  } else if (chute) {
    // Under a canopy: a slow, steady sink and steering of its own (see parachute.ts).
    velY = chuteVelY(velY, chute, dt);
    const glide = chuteWish(chute, input.yaw, input.forward, input.right);
    wx = glide.x;
    wz = glide.z;
  } else {
    // Mantle and vault (sim/moves.ts MANTLE): jump moving into a wall with a top in reach. The lift clears its lip
    // (never less than a plain jump from the ground) and a push carries you onto it, or over low cover at a run.
    const mantle = jump && input.forward > MANTLE.forward && stance < 2 && !state.dodge && (state.grounded || (velY < MANTLE.airVelY && !env.jet)) ? mantleLedge(physics, state.pos, input.yaw, state.grounded, radius, STANCES[stance].height * k, k) : null;
    if (mantle) {
      const lift = Math.sqrt(2 * PLAYER.gravity * g * (mantle.rise + MANTLE.clear * k));
      velY = state.grounded ? Math.max(lift, PLAYER.jumpSpeed * (env.jump ?? 1)) : Math.max(velY, lift);
      const push = (mantle.vault && (state.sprint || hypot(wx, wz) > PLAYER.runSpeed * 0.8) ? MANTLE.vaultPush : MANTLE.push) * Math.min(1, speedScale + 0.25);
      const along = vx * sin + vz * cos;
      if (along < push) {
        vx = quantize(vx + sin * (push - along));
        vz = quantize(vz + cos * (push - along));
      }
      mantled = true;
    } else if ((state.grounded || coyote > 0) && ((jump && (!mantleHeld || wadesOut)) || (buffer > 0 && state.grounded && stance === 0 && !state.dodge))) {
      // A jump: from the ground, or within the grace after walking off a ledge; pressed now, or a moment before landing.
      velY = PLAYER.jumpSpeed * (env.jump ?? 1);
      hopped = true;
    } else if (jump && env.airJumps && !state.grounded && !state.jumpHeld && (state.airJumps ?? 0) < env.airJumps) {
      // Double jump: a fresh press in the air kicks you up again.
      velY = PLAYER.jumpSpeed * 0.9 * (env.jump ?? 1);
      airJumped = 1;
    } else if (jump && env.jet && !state.grounded) {
      // Jetpack: thrust while jump is held in the air.
      velY = Math.min(velY + (JET.accel + PLAYER.gravity * g) * dt, Math.max(velY, JET.maxUp));
      jet = true;
    }
    velY -= PLAYER.gravity * g * dt;
  }

  const desiredY = velY * dt;
  // On the way up a mantle (rising, a ledge in reach ahead): nothing into the wall until the feet clear its lip (the
  // character controller would turn that into sliding on a too-steep slope and stop the climb). The push is kept for
  // the tick they do.
  let climbing = mantled || mantleHeld;
  let mx = wx + vx;
  let mz = wz + vz;
  // A river's current (map/rivers.ts) carries whoever wades or swims in it.
  const stream = ladder || chute ? undefined : (chest ?? feet)?.flow;
  if (stream) {
    mx += stream.x;
    mz += stream.z;
  }
  if (!state.grounded && velY > 0 && input.forward > MANTLE.forward && !ladder && !chest && !chute) {
    const into = mx * sin + mz * cos;
    if (into > 0 && mantleLedge(physics, state.pos, input.yaw, true, radius, STANCES[stance].height * k, k)) {
      mx -= sin * into;
      mz -= cos * into;
      climbing = true;
    }
  }
  let moved = physics.moveCharacter(collider, state.pos, { x: mx * dt, y: desiredY, z: mz * dt }, STANCES[stance].height * k, radius, env.ground);
  // Past a ladder's top with a roof's edge over the head: in over the floor, level, or where the edge is in the way of that
  // too, down from it. (Its last half metre of rungs needs room a large body may not have: it hung there, its head against
  // the edge. Told by where it is, not by movedY: a move the mover takes back whole still counts as risen there.) Only where
  // it brings the body further in: with nothing to step onto it hangs still.
  if (ladder && !jump && velY > 0 && state.pos.y >= ladder.pos.y + ladder.height && moved.feet.y - state.pos.y < desiredY - 1e-4) {
    for (const y of [0, -desiredY]) {
      const next = physics.moveCharacter(collider, state.pos, { x: mx * dt, y, z: mz * dt }, STANCES[stance].height * k, radius, env.ground);
      const further = (moved.feet.x - next.feet.x) * Math.sin(ladder.yaw) + (moved.feet.z - next.feet.z) * Math.cos(ladder.yaw);
      if (further <= 1e-3) continue;
      moved = next;
      break;
    }
  }
  let grounded = moved.grounded;
  if (grounded && velY < 0) velY = 0;
  // Bumped a ceiling while rising. (Climbing onto a ledge, a wall that leans out makes the body slide along it and rise a
  // little short of its step: with room over the head that is no ceiling, and the climb goes on.)
  if (velY > 0 && moved.movedY < desiredY - 1e-4) {
    const height = STANCES[stance].height * k;
    if (!climbing || !physics.headroom({ x: moved.feet.x, y: moved.feet.y + CLIMB_ROOM, z: moved.feet.z }, height, radius)) velY = 0;
  }
  if (velY > 0) grounded = false;

  if (slide) {
    // The slide slows itself: steadily on the flat, less downhill and more uphill (by the grade it just slid over), never
    // past its starting speed; it ends slow, after SLIDE.maxSeconds, against a wall, or off the ground.
    const v = hypot(vx, vz);
    const dx = moved.feet.x - state.pos.x;
    const dz = moved.feet.z - state.pos.z;
    const run = hypot(dx, dz);

    const grade = run > 1e-3 ? Math.max(-SLIDE.maxGrade, Math.min(SLIDE.maxGrade, -(moved.feet.y - state.pos.y) / run)) : 0;
    const top = slideStart ? slideFrom : Math.max(v, PLAYER.runSpeed * SLIDE.endSpeed);
    const next = Math.min(top, v + (PLAYER.gravity * g * SLIDE.slope * grade - SLIDE.decel) * dt);
    const blocked = run < v * dt * SLIDE.blocked;
    if (next <= PLAYER.runSpeed * SLIDE.endSpeed * baseSpeed || slide >= Math.round(SLIDE.maxSeconds / dt) || blocked || !grounded) {
      slide = 0;
      moveCd = Math.round(SLIDE.cooldown / dt);
      // With sprint and forward still held it ends up and running (the crouch is spent: MoveState.up); otherwise in a
      // crouch. Either way without a lurch: the legs take back their full share of the speed, so the push keeps only
      // what is over theirs (and none against a wall).
      up = (input.buttons & BUTTON_SPRINT) !== 0 && input.forward > 0.3;
      const keep = blocked || v < 1e-6 ? 0 : carried(v, legsAfter(up ? 0 : 1));
      vx *= keep;
      vz *= keep;
    } else if (v > 1e-6) {
      vx *= next / v;
      vz *= next / v;
    }
  }
  if (dodge) {
    // The burst holds its speed for the move's time, then ends: early against a wall or off the ground. A step hands its
    // momentum to the ground's usual fade; a roll keeps only what is over a crouch walk, as a slide does; off the ground
    // (a jump out of a step, a ledge) only its `air` share goes on, so a dodge-jump carries no further than a sprint's.
    const kind = roll ? 2 : 1;
    const run = hypot(moved.feet.x - state.pos.x, moved.feet.z - state.pos.z);
    const blocked = run < dodgeSpeed * dt * dodgeMove(kind).blocked;
    if (dodge >= dodgeTicks(kind, dt) || blocked || !grounded) {
      dodge = 0;
      moveCd = Math.round(dodgeMove(kind).cooldown / dt);
      const v = hypot(vx, vz);
      // What the legs do next: after a roll, crouched if crouch is still on (or there is no room to stand).
      const after: Stance = roll ? (want >= 1 ? 1 : 0) : stance;
      const keep = blocked || v < 1e-6 ? 0 : !grounded ? Math.min(dodgeMove(kind).air, carried(v, legsAfter(after))) : carried(v, legsAfter(after));
      vx *= keep;
      vz *= keep;
    }
  }
  // Jump forgiveness, for the next tick. The grace starts when the ground goes from under you (not a jump, a mantle, a
  // launch: those leave it going up) and runs down in the air. A press in the air that did nothing (no double jump, jet,
  // mantle; not on a ladder, swimming, under a canopy or mid-roll) is kept JUMP_FEEL.buffer ticks.
  let coy = 0;
  let jb = 0;
  if (!ladder && !chest && !chute) {
    if (!grounded) {
      if (state.grounded) coy = velY <= 0 && !hopped && !mantled ? JUMP_FEEL.coyote : 0;
      else coy = hopped || mantled || airJumped ? 0 : Math.max(0, coyote - 1);
    }
    // (Kept through the tick that lands; used, or dropped, on the first tick that starts on the ground.)
    const spare = jumpDown && !state.jd && !state.grounded && !hopped && !mantled && !airJumped && !jet && !(state.dodge && state.roll);
    jb = spare ? JUMP_FEEL.buffer : hopped || state.grounded ? 0 : Math.max(0, buffer - 1);
  }
  const decay = slide || dodge ? 1 : grounded ? (traction < 1 ? 0.975 : 0.86) : chute ? CHUTE_PUSH_DECAY : AIR_PUSH_DECAY;
  vx = Math.abs(vx * decay) < 0.02 ? 0 : quantize(vx * decay);
  vz = Math.abs(vz * decay) < 0.02 ? 0 : quantize(vz * decay);
  // Built field by field in the same order the optional ones always had (no temporary object per optional
  // field: this runs for every body every tick, and the spread version was a hot spot for garbage). Every field is
  // there from the start, undefined when it doesn't apply, so every body's state has one shape: added as they came
  // up, each mix (crouched and winded, sliding with a cooldown) was a hidden class of its own, and the code reading
  // states every tick kept deoptimizing on new ones, most in a crowded fight (clumpPerf.test.ts).
  const out: MoveState = {
    pos: { x: quantize(moved.feet.x), y: quantize(moved.feet.y), z: quantize(moved.feet.z) },
    velY: quantize(velY),
    grounded,
    vx: undefined,
    vz: undefined,
    jet: undefined,
    swim: undefined,
    stance: undefined,
    stamina: undefined,
    rest: undefined,
    sprint: undefined,
    winded: undefined,
    climb: undefined,
    airJumps: undefined,
    jumpHeld: undefined,
    chute: undefined,
    drop: undefined,
    slide: undefined,
    moveCd: undefined,
    dodge: undefined,
    roll: undefined,
    up: undefined,
    jd: undefined,
    jb: undefined,
    coy: undefined,
    mh: undefined,
    wh: undefined,
    lean: undefined,
  };
  if (vx || vz) {
    out.vx = vx;
    out.vz = vz;
  }
  if (jet) out.jet = jet;
  if (chest) out.swim = true;
  if (stance) out.stance = stance;
  if (stamina < 1) out.stamina = quantize(stamina);
  if (rest) out.rest = rest;
  if (sprint) out.sprint = sprint;
  if (winded) out.winded = winded;
  if (ladder && !jump) out.climb = true;
  if (env.airJumps && !grounded && (state.airJumps ?? 0) + airJumped) out.airJumps = (state.airJumps ?? 0) + airJumped;
  if (env.airJumps && jump) out.jumpHeld = true;
  if (chute && !grounded) out.chute = chute;
  if (drop && !grounded) out.drop = drop;
  if (slide) out.slide = slide;
  if (moveCd) out.moveCd = moveCd;
  if (dodge) {
    out.dodge = dodge;
    if (roll) out.roll = true;
  }
  if (up) out.up = true;
  if (jumpDown) out.jd = true;
  if (jb) out.jb = jb;
  if (coy) out.coy = coy;
  if (mantled || mantleHeld || swumHeld) out.mh = true;
  if (waterHop && !grounded && !mantled && !jet && !chute && !float) out.wh = true;
  if (lean) out.lean = lean;
  return out;
}

/**
 * The parts of a move state a snapshot doesn't carry (short-lived, and only their own player's prediction needs them):
 * client prediction keeps its own, as it stood after each input, and puts it back on the state a snapshot gives it
 * before replaying the inputs the host hasn't seen (withLocalMove). So they need nothing on the wire.
 */
export const LOCAL_MOVE_FIELDS = ['up', 'climb', 'jd', 'jb', 'coy', 'mh', 'wh', 'swim'] as const;
export type LocalMove = Pick<MoveState, (typeof LOCAL_MOVE_FIELDS)[number]>;

/** A state's local fields (LOCAL_MOVE_FIELDS), or undefined when it has none set. */
export function localMoveOf(s: MoveState): LocalMove | undefined {
  let out: LocalMove | undefined;
  for (const k of LOCAL_MOVE_FIELDS) if (s[k]) (out ??= {})[k] = s[k] as never;
  return out;
}

/** A state from a snapshot with the local fields the client had after the same input. */
export function withLocalMove(s: MoveState, local: LocalMove | undefined): MoveState {
  return local ? { ...s, ...local } : s;
}

/** Under a canopy, momentum (a jump out of a moving plane) bleeds off faster than in free fall. */
const CHUTE_PUSH_DECAY = 0.97;

/** How much of a push (pads, knockback) is left after each tick in the air. */
export const AIR_PUSH_DECAY = 0.99;

/** A jump pad as movement sees it. */
export interface JumpPad {
  pos: Vec3;
  /** Launch velocity: up, and along the pad's facing. */
  vy: number;
  vx: number;
  vz: number;
}

export const PAD_RADIUS = 1.1;

/** Lunar (MatchRules.lunar): jump pads launch this much harder. */
export const LUNAR_PAD_BOOST = 1.3;

/** The jump pads of a map (shared by the server and client prediction so both launch the same); `boost` scales their launch (Lunar). */
export function mapPads(entities: readonly { kind: string; position: [number, number, number]; yaw?: number; power?: number; push?: number }[], boost = 1): JumpPad[] {
  return entities
    .filter((e) => e.kind === 'pad')
    .map((e) => ({ pos: { x: e.position[0], y: e.position[1], z: e.position[2] }, vy: (e.power ?? 14) * boost, vx: Math.sin(e.yaw ?? 0) * (e.push ?? 6) * boost, vz: Math.cos(e.yaw ?? 0) * (e.push ?? 6) * boost }));
}

/** Launch off a pad you are standing on (after moving). */
export function applyPads(pads: readonly JumpPad[], state: MoveState): MoveState {
  if (!pads.length || !state.grounded) return state;
  for (const p of pads) {
    if (hypot(state.pos.x - p.pos.x, state.pos.z - p.pos.z) > PAD_RADIUS || Math.abs(state.pos.y - p.pos.y) > 0.6) continue;
    return { ...state, velY: p.vy, grounded: false, ...(p.vx || p.vz ? { vx: quantize(p.vx), vz: quantize(p.vz) } : {}) };
  }
  return state;
}

/**
 * Where each pad's launch comes down (for bots: the navmesh gets a one-way
 * link from the pad to its landing). Traces the flight with gravity and
 * returns the first floor hit on the way down; pads that never land are left out.
 */
/**
 * Something else a body comes down on, besides `physics`: the distance down a ray to it, or null (the scenario's solids
 * when the navmesh is built: sim/mapNav.ts). Kept a callback so movement, which the menu loads, needn't import the map
 * geometry code.
 */
export type ExtraRay = (origin: Vec3, dir: Vec3, maxDist: number) => number | null;

export function padLandings(pads: readonly JumpPad[], physics: PhysicsWorld, gravity = 1, zones: readonly GravityZone[] = [], extra?: ExtraRay): { start: Vec3; end: Vec3 }[] {
  const out: { start: Vec3; end: Vec3 }[] = [];
  for (const p of pads) {
    let pos = { x: p.pos.x, y: p.pos.y + 0.9, z: p.pos.z };
    let vy = p.vy;
    let vx = p.vx;
    let vz = p.vz;
    for (let t = 0; t < 6; t += TICK_DT) {
      const next = { x: pos.x + vx * TICK_DT, y: pos.y + vy * TICK_DT, z: pos.z + vz * TICK_DT };
      vy -= PLAYER.gravity * gravity * gravityAt(zones, { x: pos.x, y: pos.y - 0.9, z: pos.z }) * TICK_DT;
      // The push fades in the air as it does in movement (AIR_PUSH_DECAY), so the landing is where you really come down.
      vx *= AIR_PUSH_DECAY;
      vz *= AIR_PUSH_DECAY;
      if (vy < 0) {
        const reach = 1.0 + Math.abs(vy * TICK_DT);
        const world = physics.raycastWorld({ x: next.x, y: next.y, z: next.z }, { x: 0, y: -1, z: 0 }, reach);
        // The scenario's solids too (crumbling and breakable blocks, breakable props): they are there when the match
        // starts, and the navmesh is built with them (Erosion's corner pads throw you back up onto its crumbling decks).
        const more = extra ? extra(next, { x: 0, y: -1, z: 0 }, world ?? reach) : null;
        const down = more !== null && (world === null || more < world) ? more : world;
        if (down !== null) {
          out.push({ start: { ...p.pos }, end: { x: next.x, y: next.y - down, z: next.z } });
          break;
        }
      }
      pos = next;
    }
  }
  return out;
}

/** Every one-way navmesh link a map needs for bots: jump pad flights, ladders up and down, portal pairs both ways and zipline rides. */
export function navLinks(entities: Parameters<typeof mapPads>[0] & Parameters<typeof mapLadders>[0] & Parameters<typeof mapGravityZones>[0] & Parameters<typeof mapPortals>[0] & Parameters<typeof mapZiplines>[0] & Parameters<typeof passageLinks>[0], physics: PhysicsWorld, gravity = 1, extra?: ExtraRay): { start: Vec3; end: Vec3; reach?: Vec3; ladder?: true }[] {
  return [...padLandings(mapPads(entities), physics, gravity, mapGravityZones(entities), extra), ...ladderLinks(mapLadders(entities)), ...portalLinks(mapPortals(entities)), ...ziplineLinks(mapZiplines(entities), physics), ...passageLinks(entities)];
}
