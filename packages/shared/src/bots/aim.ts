import { bodyToWorld, headPoint, shapesFor, type HitBody, type LookHitbox } from '../sim/hitbox.ts';
import { angleDelta, clamp, lookAngles, type Vec3, hypot } from '../math.ts';
import { PLAYER, STANCES, TICK_DT, TICK_RATE, type Stance } from '../sim/constants.ts';
import { inHand, type WeaponDefinition } from '../sim/weapons.ts';
import { BULLET_GRAVITY, NEAR_INSTANT_M, gunplayOf } from '../sim/gunplay.ts';
import type { BotDifficulty, BotProfile } from './profile.ts';

/** How long (ticks) a bot holds a charged shot past what it wanted for its aim to come back on (the Hyper Lumen). */
const CHARGE_HOLD_TICKS = TICK_RATE;

/**
 * Human-like aiming for Player Bots and NPCs. Nobody gets a perfect shot:
 *
 * - The crosshair wanders around where the bot means to aim (a smooth random
 *   walk, not per-shot jitter). On first sight the error is large and it
 *   settles over time while the bot keeps tracking the same target.
 * - How far it wanders depends on distance, the shooter's own movement and
 *   stance (holding still and crouching steady it), how fast the target
 *   moves across the view, and the profile's accuracy.
 * - Tracking lags: the bot aims where the target was a moment ago and leads
 *   it by only part of that, so strafing targets (and direction changes)
 *   are genuinely harder to hit.
 * - Trigger discipline: controlled bursts with automatics at range, tapping
 *   semi-autos, waiting for a settled aim before a slow single shot.
 * - Mostly centre mass; skilled bots now and then go for the head.
 *
 * Deterministic: all randomness comes from the bot's seeded RNG.
 */

/** What a bot can see of its own situation when shooting. */
/** A shove that kills (AimContext.shove): the Repulsion Cannon is fired out to this share of its reach (else 0.75). */
export const SHOVE_REACH = 0.95;

export interface AimContext {
  tick: number;
  /** Shooter's eye. */
  eye: Vec3;
  /** Shooter's horizontal speed (m/s) and whether it is in the air. */
  speed: number;
  airborne: boolean;
  stance: Stance;
  /** Looking down a scope (or a mounted gun). */
  steady: boolean;
  weapon: WeaponDefinition | undefined;
  /**
   * Long shots (weaponBands.ts fireReach): how far (m) it fires this gun freely, and how far at all. Absent or null:
   * no limit (mounted guns, launchers, melee). `pressed`: it is being shot at or was just hit (it answers past `far`).
   */
  reach?: readonly [number, number] | null;
  pressed?: boolean;
  /**
   * A blast of force (the Repulsion Cannon) now would put the target over an edge or into a hazard (shoveOutcome): it
   * fires from further out (docs/BOTS.md, "The Repulsion Cannon").
   */
  shove?: boolean;
}

/** A target as the bot perceives it. */
export interface AimTarget {
  slot: number;
  pos: Vec3;
  stance?: Stance;
  /** Body size (BODY_SIZES scale, absent = 1): the aim point scales with it. */
  size?: number;
  /**
   * Its measured hit shapes (sim/hitbox.ts), facing `yaw`, at `hitScale` before `size`, in `bodyStance` (its real
   * stance; `stance` is where to aim, which explosives lower): the head and chest are where the model's are.
   */
  box?: LookHitbox | null;
  yaw?: number;
  hitScale?: number;
  bodyStance?: Stance;
  /** Leaning (peek), in steps (sim/moves.ts): its head and chest are out to that side. */
  lean?: number;
}

/** Scratch body for aim points (at the origin: offsets from the feet). */
const aimBody: HitBody = { feet: { x: 0, y: 0, z: 0 }, yaw: 0, stance: 0, scale: 1, box: null as unknown as LookHitbox };

export interface AimSolution {
  yaw: number;
  pitch: number;
  /** Distance to the aim point. */
  dist: number;
  /** Angular half-width of the target body at this distance (radians). */
  halfAngle: number;
  /** Covering fire at a spot (BotBrain.suppress): sprayed whatever the range (no long-shot discipline). */
  spray?: boolean;
}

/** History length (ticks) for the tracking-lag model. */
const HISTORY = 32;
/** Forget the target's track (and lose the settled aim) after this long without sight. */
const REACQUIRE_TICKS = Math.round(TICK_RATE * 0.8);
/**
 * Long shots (docs/BOTS.md, "Long shots"): past its gun's reach a bot fires single shots, each when its aim has
 * settled to within `settled` times the target's half-width (or it has tracked them `tracked` times its settling
 * time), `gap` seconds (plus its tier's tap time) apart.
 */
export const LONG_SHOTS = { settled: 2.5, tracked: 1.5, gap: [0.1, 0.35] } as const;

export class AimModel {
  /** Current aim wander (radians). */
  errYaw = 0;
  errPitch = 0;
  /** What is left of the flick's miss (two-phase aim), held until `flickUntil`, then corrected away. */
  flickYaw = 0;
  flickPitch = 0;
  private flickUntil = 0;
  /** Tracking lost to the target's last reversal (yaw, radians), and the crossing speed and side it last had. */
  private revYaw = 0;
  private lastOmega = 0;
  private sameSince = 0;
  /** Where on the hit shape it aims (each -1..1: across, up), drawn with each aim point pick. */
  private pointU = 0;
  private pointV = 0;
  private trackSlot: number | null = null;
  /** Tick the current target was acquired (aim starts unsettled). */
  acquiredTick = 0;
  private lastSeenTick = -Infinity;
  private readonly hist = new Float64Array(HISTORY * 3);
  private histCount = 0;
  private histHead = 0;
  private spareGauss: number | null = null;
  // Trigger state.
  private burstLeft = 0;
  private pauseUntil = 0;
  private nextTap = 0;
  private held = false;
  /** A charge weapon: ticks the trigger has been held for the shot being charged. */
  private charged = 0;
  /** The charge (ticks) the hold under way is for (botChargeTicks at the target's distance when last in sight). */
  private chargeWant = 0;
  private head = false;
  private nextPointPick = 0;
  /** Aim at the upper body until this tick (the chest is behind something low). */
  private highUntil = -Infinity;

  /** Draws for the two-phase aim and the aim point (its own stream: the main one's draws stay as they were). */
  private readonly rng2: () => number;

  constructor(
    private readonly rng: () => number,
    private readonly difficulty: BotDifficulty,
    private readonly profile: BotProfile,
    rng2?: () => number,
  ) {
    this.rng2 = rng2 ?? rng;
  }

  /** The whole aim error now (wander, the flick's miss and a reversal's), yaw and pitch. */
  get totalYaw(): number {
    return this.errYaw + this.flickYaw + this.revYaw;
  }
  get totalPitch(): number {
    return this.errPitch + this.flickPitch;
  }

  /** Accuracy multiplier from the profile: 50 → 1, 80 → 0.64, 30 → 1.24. */
  private get accuracyScale(): number {
    return 1.6 - (clamp(this.profile.accuracy, 0, 100) / 100) * 1.2;
  }

  private gauss(): number {
    if (this.spareGauss !== null) {
      const g = this.spareGauss;
      this.spareGauss = null;
      return g;
    }
    const u = Math.max(1e-9, this.rng());
    const v = this.rng();
    const r = Math.sqrt(-2 * Math.log(u));
    this.spareGauss = r * Math.sin(2 * Math.PI * v);
    return r * Math.cos(2 * Math.PI * v);
  }

  /** Reset on respawn. */
  reset(): void {
    this.trackSlot = null;
    this.histCount = 0;
    this.errYaw = this.errPitch = 0;
    this.flickYaw = this.flickPitch = this.revYaw = 0;
    this.lastOmega = 0;
    this.burstLeft = 0;
    this.held = false;
    this.highUntil = -Infinity;
  }

  /**
   * The crosshair is on something in the way while the target stands clear
   * beside it: a person sees that and brings it back onto them. (The bot
   * can't otherwise see its own error.) Halves the wander.
   */
  correct(): void {
    this.errYaw *= 0.5;
    this.errPitch *= 0.5;
    this.flickYaw *= 0.5;
    this.flickPitch *= 0.5;
  }

  /** Only their upper body shows over cover: aim there (not at the chest) until `until`. */
  raise(until: number): void {
    this.highUntil = until;
  }

  /** The target's speed across the view from `eye` (m/s), as the bot has seen it move. */
  speedAcross(eye: Vec3, target: Vec3): number {
    const v = this.velocity(0);
    const dx = target.x - eye.x;
    const dz = target.z - eye.z;
    return Math.abs(v.x * dz - v.z * dx) / Math.max(1, hypot(dx, dz));
  }

  /** The aim's wander is within about the target's width: a shot a careful person would take. */
  settledOn(sol: AimSolution): boolean {
    return hypot(this.totalYaw, this.totalPitch) < sol.halfAngle * 1.2;
  }

  /** Ticks since the current target was acquired. */
  trackedTicks(tick: number): number {
    return this.trackSlot === null ? 0 : tick - this.acquiredTick;
  }

  /**
   * Every tick while the bot sees `target` (or null): record where the target
   * is (for the lag model) and evolve the aim error.
   */
  track(ctx: AimContext, target: AimTarget | null): void {
    if (!target) {
      if (this.trackSlot !== null && ctx.tick - this.lastSeenTick > REACQUIRE_TICKS) this.trackSlot = null;
      return;
    }
    const skill = this.difficulty.aim;
    if (this.trackSlot !== target.slot || ctx.tick - this.lastSeenTick > REACQUIRE_TICKS) {
      // New target (or found again after a while): start unsettled.
      this.trackSlot = target.slot;
      this.acquiredTick = ctx.tick;
      this.histCount = 0;
      // Two-phase aim: the flick lands off by its skill (held a moment), then a correction takes that out; the
      // wander starts where a settled aim's would be.
      const e = skill.acquireRad * this.accuracyScale * (0.7 + 0.6 * this.rng());
      const a = this.rng() * Math.PI * 2;
      this.flickYaw = Math.cos(a) * e;
      this.flickPitch = Math.sin(a) * e * 0.5;
      const flick = skill.flickSeconds ?? 0.1;
      this.flickUntil = ctx.tick + Math.round(TICK_RATE * flick * (0.6 + 0.8 * this.rng2()));
      const s0 = this.sigma(ctx, target);
      this.errYaw = (this.rng2() * 2 - 1) * s0;
      this.errPitch = (this.rng2() * 2 - 1) * s0 * 0.55;
      this.revYaw = 0;
      this.lastOmega = 0;
      this.sameSince = ctx.tick;
      this.burstLeft = 0;
      this.pauseUntil = ctx.tick + Math.round(TICK_RATE * 0.05);
      this.head = false;
      this.nextPointPick = 0;
    }
    this.lastSeenTick = ctx.tick;
    // Record the target's position.
    const i = this.histHead * 3;
    this.hist[i] = target.pos.x;
    this.hist[i + 1] = target.pos.y;
    this.hist[i + 2] = target.pos.z;
    this.histHead = (this.histHead + 1) % HISTORY;
    this.histCount = Math.min(HISTORY, this.histCount + 1);

    // Error wanders around zero with a spread set by the situation (Ornstein-Uhlenbeck).
    const sigma = this.sigma(ctx, target);
    const k = Math.exp(-TICK_DT / Math.max(0.05, skill.settleSeconds));
    const n = Math.sqrt(1 - k * k) * sigma;
    this.errYaw = this.errYaw * k + n * this.gauss();
    this.errPitch = this.errPitch * k + n * 0.55 * this.gauss();
    // The flick's miss: held until the flick has landed, then corrected out.
    if (ctx.tick >= this.flickUntil) {
      const kc = Math.exp(-TICK_DT / Math.max(0.03, skill.correctSeconds ?? skill.settleSeconds / 3));
      this.flickYaw *= kc;
      this.flickPitch *= kc;
    }
    // A reversal: the target's crossing speed changes side after a steady run; tracking carries on the old way a moment.
    const loss = skill.reversalLoss ?? 0;
    if (loss > 0) {
      const dx = target.pos.x - ctx.eye.x;
      const dz = target.pos.z - ctx.eye.z;
      const d2 = Math.max(1, dx * dx + dz * dz);
      const v = this.velocity(0);
      // Angular speed across the view (rad/s).
      const omega = (v.x * dz - v.z * dx) / d2;
      if (Math.abs(omega) > 0.05 && Math.abs(this.lastOmega) > 0.05 && Math.sign(omega) !== Math.sign(this.lastOmega)) {
        if (ctx.tick - this.sameSince > TICK_RATE * 0.25) this.revYaw += this.lastOmega * loss * (0.6 + 0.8 * this.rng2());
        this.sameSince = ctx.tick;
      }
      if (Math.abs(omega) > 0.05) this.lastOmega = omega;
      this.revYaw *= Math.exp(-TICK_DT / 0.15);
    }
  }

  /** Target position `ago` ticks back (clamped to the history we have). */
  private past(ago: number): Vec3 | null {
    if (this.histCount === 0) return null;
    const back = Math.min(ago, this.histCount - 1);
    const i = ((this.histHead - 1 - back + HISTORY * 2) % HISTORY) * 3;
    return { x: this.hist[i]!, y: this.hist[i + 1]!, z: this.hist[i + 2]! };
  }

  /** The target's velocity as the bot has seen it (m/s), `ago` ticks back. */
  private velocity(ago: number): Vec3 {
    const span = 6;
    const a = this.past(ago);
    const b = this.past(ago + span);
    if (!a || !b || this.histCount < 3) return { x: 0, y: 0, z: 0 };
    const ticks = Math.max(1, Math.min(span, this.histCount - 1 - Math.min(ago, this.histCount - 1)));
    return { x: (a.x - b.x) / (ticks * TICK_DT), y: 0, z: (a.z - b.z) / (ticks * TICK_DT) };
  }

  /** Current error spread (1σ, radians). */
  private sigma(ctx: AimContext, target: AimTarget): number {
    const skill = this.difficulty.aim;
    const dx = target.pos.x - ctx.eye.x;
    const dz = target.pos.z - ctx.eye.z;
    const dist = Math.max(1, hypot(dx, dz));
    // Angular speed of the target across the view.
    const v = this.velocity(0);
    const lateral = Math.abs(v.x * dz - v.z * dx) / dist;
    const omega = lateral / dist;
    const distF = 0.85 + dist / 80;
    const moveF = 1 + 0.9 * Math.min(1.5, ctx.speed / PLAYER.runSpeed) + (ctx.airborne ? 0.8 : 0);
    const stanceF = ctx.stance === 2 ? 0.62 : ctx.stance === 1 ? 0.8 : 1;
    const targetF = 1 + Math.min(2, omega * 1.6);
    const steadyF = ctx.steady ? 0.75 : 1;
    return skill.settledRad * this.accuracyScale * distF * moveF * stanceF * targetF * steadyF;
  }

  /**
   * Where to point: the target as seen a moment ago, led by part of that lag
   * (and by the flight time for projectiles), at chest or head height, plus
   * the current error.
   */
  solve(ctx: AimContext, target: AimTarget): AimSolution {
    const skill = this.difficulty.aim;
    const lagTicks = Math.round(skill.lagSeconds * TICK_RATE);
    const seen = this.past(lagTicks) ?? target.pos;
    const v = this.velocity(lagTicks);
    const size = target.size ?? 1;
    const height = STANCES[target.stance ?? 0].height * size;
    // Pick chest or head now and then (per burst), not every tick.
    if (ctx.tick >= this.nextPointPick) {
      const dist0 = hypot(target.pos.x - ctx.eye.x, target.pos.z - ctx.eye.z);
      const settled = this.trackedTicks(ctx.tick) > skill.settleSeconds * TICK_RATE;
      this.head = settled && dist0 < 40 && this.rng() < skill.headChance * (this.profile.accuracy / 50);
      this.nextPointPick = ctx.tick + Math.round(TICK_RATE * (0.6 + this.rng() * 0.8));
      // Somewhere on the shape, not its dead centre (more often near the middle).
      this.pointU = this.rng2() + this.rng2() - 1;
      this.pointV = this.rng2() + this.rng2() - 1;
    }
    let up = this.head ? height - 0.15 * size : ctx.tick < this.highUntil ? height - 0.3 * size : height * 0.6;
    let ox = 0;
    let oz = 0;
    const box = target.box;
    if (box && (target.stance ?? 0) === (target.bodyStance ?? 0)) {
      // The real head (the head sphere's centre), the top of the chest (only head and shoulders over cover), or the
      // middle of the chest, as this body is measured: a hunched creature's head is low and ahead of its feet.
      aimBody.yaw = target.yaw ?? 0;
      aimBody.stance = target.bodyStance ?? 0;
      aimBody.scale = (target.hitScale ?? 1) * size;
      aimBody.box = box;
      aimBody.lean = target.lean ?? 0;
      const s = shapesFor(box, aimBody.stance);
      // Over low cover only the head and shoulders show: the bottom of the head, where they meet.
      const high = ctx.tick < this.highUntil;
      const p = this.head || high || !s.torso ? headPoint(aimBody) : bodyToWorld(aimBody, s.torso.x, (s.torso.a[0] + s.torso.b[0]) / 2, (s.torso.a[1] + s.torso.b[1]) / 2, true);
      if (high && !this.head && s.head) p.y -= s.head.r * 0.5 * aimBody.scale;
      ox = p.x;
      up = p.y;
      oz = p.z;
    }
    // The aim point's stray over the shape: across the line of sight by part of the body's half-width, up and down by
    // part of the torso's (the head's, aiming at it).
    const spread = skill.pointSpread ?? 0;
    if (spread > 0) {
      const sdx = target.pos.x - ctx.eye.x;
      const sdz = target.pos.z - ctx.eye.z;
      const sd = Math.max(0.5, hypot(sdx, sdz));
      const across = this.pointU * spread * PLAYER.radius * size * (this.head ? 0.5 : 0.8);
      ox += (sdz / sd) * across;
      oz += (-sdx / sd) * across;
      up += this.pointV * spread * size * (this.head ? 0.06 : 0.16);
    }
    let lead = skill.lagSeconds * skill.prediction;
    // A spear's throw (its second trigger: inHand) flies like any projectile; its poke is at arm's length.
    const proj = ctx.weapon ? (inHand(ctx.weapon) ? ctx.weapon.alt?.projectile : ctx.weapon.projectile) : undefined;
    const dist = hypot(seen.x - ctx.eye.x, seen.y + up - ctx.eye.y, seen.z - ctx.eye.z);
    // Projectiles: lead a moving target a little (never the full flight time).
    if (proj && proj.speed > 0) lead += (dist / proj.speed) * (0.35 + 0.5 * skill.prediction);
    // Bullets travel too (GUNPLAY_SPEC §40): skilled bots lead by most of the flight time and hold over
    // for the drop; weak ones barely do, so long shots at moving targets genuinely miss.
    const bal = ctx.weapon ? gunplayOf(ctx.weapon).ballistic : null;
    const flight = bal ? Math.max(0, dist - NEAR_INSTANT_M) / bal.velocity : 0;
    if (bal) lead += flight * (skill.leadSkill ?? 0.5);
    const point = { x: seen.x + ox + v.x * lead, y: seen.y + up, z: seen.z + oz + v.z * lead };
    const want = lookAngles(ctx.eye, point);
    if (proj && proj.gravity > 0) {
      const t = dist / proj.speed;
      want.pitch += Math.atan2(0.5 * proj.gravity * t * t, dist);
    }
    if (bal) want.pitch += Math.atan2(0.5 * BULLET_GRAVITY * bal.gravityScale * flight * flight, dist) * (skill.dropComp ?? 0.5);
    return { yaw: want.yaw + this.totalYaw, pitch: want.pitch + this.totalPitch, dist, halfAngle: Math.atan2(PLAYER.radius, Math.max(1, dist)) };
  }

  /**
   * Trigger discipline. Given whether the shot is lined up (the bot's own
   * view; it can't see its error), decide whether to hold fire this tick.
   * `clear`, asked only when a round would otherwise go, can still hold it
   * (BotBrain: the line from the eye is blocked short of the target).
   */
  trigger(ctx: AimContext, sol: AimSolution, yaw: number, pitch: number, reacted: boolean, clear?: () => boolean): boolean {
    const def = ctx.weapon;
    const skill = this.difficulty.aim;
    const tol = sol.halfAngle + 0.012;
    const lined = Math.abs(angleDelta(yaw, sol.yaw)) < tol && Math.abs(pitch - sol.pitch) < tol * 1.6;
    let pull = false;
    if (def?.charge) {
      // Charge on release (the Hyper Lumen): hold while lined up (or while bringing the aim back to them, once
      // started), and let go once charged enough: a quick shot up close, more further out, a full charge far off.
      // Charged enough, it lets go only lined up with a clear line to them (letting go fires: before, the line was
      // asked only as it started, and most charged shots went into cover they had stepped behind: bots hit 4 of 113),
      // holding on at most a second past that for the aim or the line to come back.
      const max = def.charge.maxTicks;
      // The charge it wants, from the last real solution: a tick it isn't firing on purpose comes with a stand-in
      // solution 1 m off (BotBrain.keepCharge), whose up-close fifth of a charge cut the hold short (QA48 P2).
      if (reacted || this.charged === 0) this.chargeWant = botChargeTicks(max, sol.dist);
      const want = this.chargeWant;
      if (this.charged > 0 && this.charged >= want && ((lined && (!clear || clear())) || this.charged >= want + CHARGE_HOLD_TICKS)) {
        this.charged = 0;
        this.nextTap = ctx.tick + def.fireIntervalTicks + 1;
      } else if (reacted && (this.charged > 0 || (lined && ctx.tick >= this.nextTap && (!clear || clear())))) {
        pull = true;
        this.charged++;
      } else if (this.charged > 0 && this.charged < max + CHARGE_HOLD_TICKS) {
        // Lost them a moment (behind cover, its fire held): the charge is kept for when they come back, not let go
        // into the wall (a third of its charged shots, before).
        pull = true;
        this.charged++;
      } else this.charged = 0;
      this.held = pull;
      return pull;
    }
    if (def?.cone) {
      // A blast of force (the Repulsion Cannon): wind it up only with them close (three quarters of its reach) and
      // in front, and keep the trigger down through the wind-up (letting go starts it again).
      const near = sol.dist < def.cone.range * (ctx.shove ? SHOVE_REACH : 0.75);
      pull = reacted && near && (this.held || (Math.abs(angleDelta(yaw, sol.yaw)) < 0.3 && (!clear || clear())));
      this.held = pull;
      return pull;
    }
    // Long shots: past the gun's reach single aimed shots, past its far end none unless it is being shot at.
    const reach = sol.spray ? null : ctx.reach;
    const long = !!reach && sol.dist > reach[0];
    if (long && def && reacted && lined) {
      if ((sol.dist <= reach![1] || ctx.pressed) && !this.held && ctx.tick >= this.nextTap && ctx.tick >= this.pauseUntil) {
        // Settled on them (its wander within about their width), or tracked a good while: a shot worth taking.
        const settled = hypot(this.totalYaw, this.totalPitch) < sol.halfAngle * LONG_SHOTS.settled || this.trackedTicks(ctx.tick) > skill.settleSeconds * TICK_RATE * LONG_SHOTS.tracked;
        if (settled && (!clear || clear())) {
          pull = true;
          const [lo, hi] = LONG_SHOTS.gap;
          this.nextTap = ctx.tick + Math.max(def.fireIntervalTicks + 1, Math.round(TICK_RATE * (skill.tapSeconds + lo + this.rng() * (hi - lo))));
          this.burstLeft = 0;
        }
      }
    } else if (def && reacted && lined && (def.kind !== 'melee' || sol.dist < def.range + 0.6)) {
      const mode = def.fireMode ?? 'auto';
      if (def.windupTicks) pull = true; // spin-up and charge weapons: keep the trigger down
      else if (def.kind === 'melee') pull = true;
      else if (mode === 'auto' && def.fireIntervalTicks <= 12 && !def.projectile?.splashRadius) {
        // (Asked only when a round would go: a pause between bursts costs no sight line.)
        if ((sol.dist < 9 || ctx.tick >= this.pauseUntil) && (!clear || clear())) pull = this.autoBurst(ctx, sol, def);
      }
      else {
        // Taps: semi-autos, burst rifles and slow single shots.
        const slow = def.fireIntervalTicks >= 30 || def.damage >= 50;
        const settledEnough = !slow || hypot(this.totalYaw, this.totalPitch) < sol.halfAngle * 1.3 || this.trackedTicks(ctx.tick) > skill.settleSeconds * TICK_RATE * 2.5;
        if (!this.held && ctx.tick >= this.nextTap && settledEnough && (!clear || clear())) {
          pull = true;
          const gap = Math.max(def.fireIntervalTicks + 1, Math.round(skill.tapSeconds * TICK_RATE * (0.8 + this.rng() * 0.5)));
          this.nextTap = ctx.tick + gap;
        }
      }
    }
    this.held = pull;
    return pull;
  }

  /** Automatic fire: spray up close, short controlled bursts further out. */
  private autoBurst(ctx: AimContext, sol: AimSolution, def: WeaponDefinition): boolean {
    if (sol.dist < 9) return true;
    if (ctx.tick < this.pauseUntil) return false;
    if (this.burstLeft <= 0) {
      const [lo, hi] = this.difficulty.aim.burst;
      // Wider guns and longer range: shorter bursts.
      const spreadRatio = (def.spread + (def.recoil?.maxBloom ?? 0) * 0.5) / Math.max(0.005, sol.halfAngle);
      const shrink = sol.dist > 30 || spreadRatio > 1.5 ? 1 : 0;
      let shots = Math.max(2, Math.round(lo + this.rng() * (hi - lo)) - shrink);
      // Burst discipline: disciplined bots let go once the spray starts to widen, sloppy ones hold on well past it.
      const tight = gunplayOf(def).accuracy?.tight;
      if (tight !== undefined) {
        const discipline = this.difficulty.aim.discipline ?? 0.5;
        shots = discipline >= 0.5 ? Math.min(shots, tight + 1) : shots + Math.round((1 - discipline) * 6);
      }
      this.burstLeft = shots * def.fireIntervalTicks;
    }
    this.burstLeft--;
    if (this.burstLeft <= 0) {
      // Let the spread recover before the next burst.
      this.pauseUntil = ctx.tick + Math.round(TICK_RATE * (0.18 + 0.004 * sol.dist + this.rng() * 0.18));
    }
    return true;
  }
}

/**
 * How long (ticks) a bot charges a charge-on-release gun (the Hyper Lumen) before it lets go, at a target `dist` m
 * off: a quick shot up close, more further out, a full charge far off. AimModel.trigger fires by it, and gun-report's
 * bot sweep measures the gun the same way (weaponBands.generated.ts).
 */
export function botChargeTicks(maxTicks: number, dist: number): number {
  return Math.round(dist < 20 ? maxTicks * 0.2 : dist < 45 ? maxTicks * 0.6 : maxTicks);
}
