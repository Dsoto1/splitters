import { angleDelta, clamp } from '../math.ts';
import { TICK_DT } from '../sim/constants.ts';

/**
 * How a bot turns its view (docs/BOTS.md, "Moving like people"; BOT_AI_PLAN.md "Human-like movement" step 1): a
 * spring-damper on the yaw and the pitch, with a peak speed and an acceleration, rather than a constant-rate clamp.
 * A look starts slowly, speeds up and eases in; a big flick lands a little past and comes back; small tracking moves
 * follow a moving aim point without lag (the spring is fed the target's own turn rate). Pitch is slower than yaw, as
 * a wrist is. Each bot's own peak and acceleration vary a little, and a little motor noise rides on a fast turn.
 */
export interface TurnSkill {
  /** Peak yaw speed (rad/s) and acceleration (rad/s²). */
  peak: number;
  accel: number;
  /** Spring stiffness as its natural frequency (rad/s), and its damping ratio (1: no overshoot). */
  omega: number;
  zeta: number;
  /** Damping on a big flick (under 1: lands a little past the target, then comes back). */
  flickZeta: number;
  /** Pitch's share of the yaw's speed, acceleration and stiffness. */
  pitchScale: number;
  /** Per-bot spread of peak and acceleration (± share), and motor noise on a fast turn (share of the speed). */
  spread: number;
  noise: number;
}

/** How quickly the fed target turn rate follows a change (share per tick). */
const FF_K = 0.6;

/** The most ticks one turn covers (a bot thinking every few ticks), and so the longest gap it keeps its speed over is twice that. */
const MAX_STEPS = 4;

/** A turn bigger than this (rad) at the start is a flick. */
export const FLICK_RAD = 0.5;

/** The tier's turn skill, from its `turn` or from its nominal turn rate. */
export function turnSkillFrom(turn: Partial<TurnSkill> | undefined, rate: number): TurnSkill {
  return {
    peak: turn?.peak ?? rate * 1.5,
    accel: turn?.accel ?? rate * 16,
    omega: turn?.omega ?? 12 + rate * 1.4,
    zeta: turn?.zeta ?? 0.95,
    flickZeta: turn?.flickZeta ?? 0.72,
    pitchScale: turn?.pitchScale ?? 0.65,
    spread: turn?.spread ?? 0.1,
    noise: turn?.noise ?? 0.04,
  };
}

/**
 * One axis's step: from angle `x` at speed `v` toward `target` (moving at `ff` rad/s), over `dt`. Writes the new
 * angle and speed into `out` (no allocation).
 */
export function springStep(out: { x: number; v: number }, x: number, v: number, err: number, ff: number, omega: number, zeta: number, peak: number, accel: number, dt: number): void {
  let a = omega * omega * err + 2 * zeta * omega * (ff - v);
  a = clamp(a, -accel, accel);
  let nv = clamp(v + a * dt, -peak, peak);
  // Close enough and slow: settled (no endless creep).
  if (Math.abs(err) < 2e-4 && Math.abs(nv - ff) < 0.01) nv = ff;
  out.x = x + nv * dt;
  out.v = nv;
}

/**
 * The turn controller. Called any number of times in a tick (the brain asks to look one way, then another, when a
 * later choice overrides an earlier one): each call starts again from where the tick began, so the last ask wins and a
 * tick never turns twice.
 */
export class TurnController {
  yaw = 0;
  pitch = 0;
  /** Current turn speeds (rad/s). */
  vYaw = 0;
  vPitch = 0;
  private readonly skill: TurnSkill;
  /** This bot's own peak and acceleration scale. */
  private readonly own: number;
  private tick = -1;
  private y0 = 0;
  private p0 = 0;
  private vy0 = 0;
  private vp0 = 0;
  /** The target the last call of the previous tick asked for (its turn rate feeds the spring). */
  private lastYaw = NaN;
  private lastPitch = NaN;
  private prevYaw = NaN;
  private prevPitch = NaN;
  private ffYaw = 0;
  private ffPitch = 0;
  private ffy0 = 0;
  private ffp0 = 0;
  /** What the controller last wrote (anything else that set the view since is taken as a jump: speed gone). */
  private outYaw = NaN;
  private outPitch = NaN;
  private flick = false;
  private flick0 = false;
  /** Ticks this tick's turn covers (1, or up to MAX_STEPS for a bot thinking every few ticks). */
  private steps = 1;
  /** This tick's motor noise draw (-1..1). */
  private wobble = 0;
  private readonly scratch = { x: 0, v: 0 };

  constructor(
    skill: TurnSkill,
    private readonly rng: () => number,
  ) {
    this.skill = skill;
    this.own = 1 + (rng() * 2 - 1) * skill.spread;
  }

  /** Set the view outright (spawn, a seat, a parkour run): standing still from there. */
  reset(yaw: number, pitch: number): void {
    this.yaw = this.outYaw = yaw;
    this.pitch = this.outPitch = pitch;
    this.vYaw = this.vPitch = 0;
    this.lastYaw = this.lastPitch = this.prevYaw = this.prevPitch = NaN;
    this.ffYaw = this.ffPitch = 0;
    this.flick = false;
    this.tick = -1;
  }

  /** Turn toward `yaw`/`pitch` this tick, from where the view is (`curYaw`/`curPitch`). */
  step(tick: number, curYaw: number, curPitch: number, yaw: number, pitch: number): void {
    const s = this.skill;
    if (tick !== this.tick) {
      // A new tick: start from where the view is now.
      if (curYaw !== this.outYaw || curPitch !== this.outPitch) {
        // Something else turned it (a parkour run faces its way, a seat): no speed carried over.
        this.vYaw = this.vPitch = 0;
        this.ffYaw = this.ffPitch = 0;
        this.lastYaw = this.lastPitch = NaN;
      } else if (this.tick >= 0 && tick - this.tick > MAX_STEPS * 2) {
        // Not turned for a while: it came to rest.
        this.vYaw = this.vPitch = 0;
        this.ffYaw = this.ffPitch = 0;
      }
      this.y0 = curYaw;
      this.p0 = curPitch;
      this.vy0 = this.vYaw;
      this.vp0 = this.vPitch;
      this.prevYaw = this.lastYaw;
      this.prevPitch = this.lastPitch;
      this.ffy0 = this.ffYaw;
      this.ffp0 = this.ffPitch;
      this.flick0 = this.flick;
      this.wobble = this.rng() + this.rng() - 1;
      // A bot that thinks every few ticks (big matches coast the ones out of a fight) turns for the ticks since.
      this.steps = this.tick >= 0 ? clamp(tick - this.tick, 1, MAX_STEPS) : 1;
      this.tick = tick;
    }
    const n = this.steps;
    const dt = TICK_DT;
    const peak = s.peak * this.own;
    const accel = s.accel * this.own;
    const errY = angleDelta(this.y0, yaw);
    // The target's own turn rate (the spring's error leaves out this tick's share of it, which the speed covers: a tracked enemy crossing the view), smoothed; a jump (a new target) feeds nothing.
    let ffY = 0;
    let ffP = 0;
    if (this.prevYaw === this.prevYaw) {
      const rawY = angleDelta(this.prevYaw, yaw) / (dt * n);
      const rawP = (pitch - this.prevPitch) / (dt * n);
      if (Math.abs(rawY) < peak * 0.6 && Math.abs(rawP) < peak * 0.6) {
        ffY = this.ffy0 + (rawY - this.ffy0) * FF_K;
        ffP = this.ffp0 + (rawP - this.ffp0) * FF_K;
      }
    }
    this.ffYaw = ffY;
    this.ffPitch = ffP;
    // A big turn is a flick (a little overshoot), until it has all but landed.
    let flick = this.flick0;
    if (!flick && Math.abs(errY) > FLICK_RAD && Math.abs(this.vy0) < peak * 0.5) flick = true;
    else if (flick && Math.abs(errY) < 0.06 && Math.abs(this.vy0) < 1) flick = false;
    this.flick = flick;
    const zeta = flick ? s.flickZeta : s.zeta;
    const o = this.scratch;
    // (The target moved over the n ticks; the speed fed covers that, so the spring works on the rest.)
    let x = this.y0;
    let vy = this.vy0;
    for (let i = 0; i < n; i++) {
      springStep(o, x, vy, angleDelta(x, yaw) - ffY * dt * (n - i), ffY, s.omega, zeta, peak, accel, dt);
      x = o.x;
      vy = o.v;
    }
    // Motor noise: a fast turn wavers a little (none at rest or while tracking slowly); one draw a tick.
    if (s.noise > 0) {
      const fast = Math.max(0, Math.abs(vy) - Math.abs(ffY)) / peak;
      if (fast > 0.05) vy += this.wobble * s.noise * fast * peak;
    }
    this.vYaw = vy;
    this.yaw = x - o.v * dt + vy * dt;
    const ps = s.pitchScale;
    let px = this.p0;
    let vp = this.vp0;
    for (let i = 0; i < n; i++) {
      springStep(o, px, vp, pitch - px - ffP * dt * (n - i), ffP, s.omega * (0.5 + ps * 0.5), s.zeta, peak * ps, accel * ps, dt);
      px = o.x;
      vp = o.v;
    }
    this.vPitch = vp;
    this.pitch = clamp(px, -1.5, 1.5);
    this.outYaw = this.yaw;
    this.outPitch = this.pitch;
    this.lastYaw = yaw;
    this.lastPitch = pitch;
  }
}
