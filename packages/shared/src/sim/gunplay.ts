/**
 * Gunplay foundation (docs/GUNPLAY_SPEC.md, phases G0 and G1): ballistic
 * bullets, split mechanical recoil with predictable recovery, the spread
 * model, staged and per-shell reloads, damage falloff, ballistic materials
 * and the creator's lethality / ballistics rules.
 *
 * Everything here is pure data and arithmetic so the server (Match), the
 * client's prediction (LocalPlayer) and tests run the same code. Behaviour is
 * driven by WeaponDefinition data (spec §35): a weapon's `family` supplies
 * defaults and the weapon's own `ballistic` / `accuracy` / `kick` / `reload`
 * / `falloff` fields override them. No function here names a weapon.
 */
import { TICK_DT } from './constants.ts';
import { CORE_MATERIALS } from '../map/materials.ts';
import type { MapEntity } from '../map/schema.ts';
import { waterSpan, type LiquidBox } from './liquids.ts';
import type { MatchRules } from './rules.ts';
import type { WeaponDefinition } from './weapons.ts';
import { hypot } from '../math.ts';
import { WEAPON_FAMILIES } from '../content/weapons.generated.ts';
import { AKIMBO_BASE, FAMILY_DEFAULTS } from '../content/weaponFamilies.generated.ts';
import { SURFACE_TYPES, materialBallisticOf, propSurfaceOf } from './surfaceTypes.ts';

// ---------------------------------------------------------------- families

/** Weapon families (spec §34): they carry the defaults below (content/weapons/families.json). */
export { WEAPON_FAMILIES };
export type WeaponFamily = (typeof WEAPON_FAMILIES)[number];

/** Gravity bullets fall with (m/s²) before a weapon's own `gravityScale` and the ballistics rule. */
export const BULLET_GRAVITY = 9.81;
/**
 * Near range (spec §4): the first this-many metres of a conventional bullet's
 * flight are resolved as a ray in the tick it was fired, so close-range
 * shooting is instant, with no visible delay.
 */
export const NEAR_INSTANT_M = 8;
/** Integration sub-steps per server tick for bullets in flight. */
export const BULLET_SUBSTEPS = 2;
/** Longest a bullet stays in the air (s), whatever its range. */
export const BULLET_LIFETIME = 3;

/**
 * Projectile physics for a conventional bullet (spec §3.2). Present on a
 * weapon = it fires ballistic bullets instead of hitscan rays.
 */
export interface BallisticSpec {
  /** Muzzle velocity (m/s), see the family table in spec §4. */
  velocity: number;
  /** Multiple of BULLET_GRAVITY. */
  gravityScale: number;
  /** Share of speed lost per second (0 = none). */
  drag?: number;
  /** Penetration energy (arbitrary units, see BALLISTIC_MATERIALS resistances). */
  energy: number;
  /** Draw a tracer every Nth round (1 every shot, 0 never), plus the magazine's last `tracerFinal` rounds. */
  tracerEvery: number;
  tracerFinal?: number;
}

/** Spread model (spec §14). Angles are cone half-angles in radians. */
export interface AccuracySpec {
  /** Settled, standing, hip spread. 0 = the first shot goes exactly where the reticle is. */
  base: number;
  /** Added at full running speed. */
  move: number;
  /** Added while airborne. */
  air: number;
  /** Sustained-fire growth per round after the first `tight` rounds of a spray. */
  perShot: number;
  tight: number;
  /** Ceiling of the whole cone (before stance and ADS). */
  max: number;
  /** Spray rounds forgotten per second once the trigger is released. */
  recovery: number;
  /** Cone multiple when fully aimed down the sights (hip-fire specialists stay near 1). */
  ads: number;
  /** Ticks to come fully up to the sights (accuracy blends in; firing is never blocked). */
  adsTicks: number;
}

/**
 * Mechanical recoil (spec §12, §29): moves the real aim. Deterministic per
 * shot index of the current spray, with a bounded, deterministic horizontal
 * wobble on top. Visual recoil (`visual`) is camera and viewmodel kick only.
 */
export interface KickSpec {
  /** Upward kick per round (radians) by round index; the last value repeats. */
  pitch: readonly number[];
  /** Sideways kick per round (radians, + = right) by round index; the pattern repeats. */
  yaw: readonly number[];
  /** Bounded deterministic sideways wobble added per round (radians). */
  variance: number;
  /** Ticks after the last round before aim starts to settle back. */
  delay: number;
  /** Recovery: share of the remaining offset recovered per second (exponential)... */
  settle: number;
  /** ...plus a constant rad/s, so it always arrives. */
  rate: number;
  /** Camera / viewmodel kick strength (presentation only, 0..1.5). */
  visual: number;
}

/** Reloads (spec §16-18): staged magazines or round-by-round. Durations in ticks. */
export type ReloadSpec =
  | {
      type: 'magazine';
      /** Rounds left in the gun: the magazine comes out, a new one goes in. */
      tactical: number;
      /** Empty: also chamber a round at the end. */
      empty: number;
      /** When the old magazine is out and the new one in, as shares of the duration. */
      out: number;
      in: number;
    }
  | {
      type: 'shell';
      /** Open up / lift the gun, then each round, then close (cosmetic, interruptible). */
      start: number;
      each: number;
      end: number;
    };

/** Damage over distance (spec §37): full to `start`, down to `min` at `end`. */
export interface FalloffSpec {
  start: number;
  end: number;
  min: number;
  curve: 'linear' | 'smooth' | 'steep';
}

/**
 * Handling (spec §27, §35; GAPS G2): how a weapon carries. `move`: running speed holding it, a share of everyone's
 * (sprinting is the same with every weapon, so getting about a map never depends on what you hold); `sprintExit`:
 * ticks from leaving a sprint to the first round (Match and client prediction hold the trigger with the raise timer).
 * Mild on purpose (GUNPLAY_DIRECTION.md: no severe movement penalties, no slow sprint-to-fire).
 */
export interface HandlingSpec {
  move: number;
  sprintExit: number;
}

/**
 * Dual wielding ("akimbo"; docs/GUNPLAY_SPEC.md, "Akimbo / Dual Wield"): what holding a pair of the same gun costs.
 * `cone` multiplies the aim cone, `pattern` a shotgun's pellet spread, `kick` the recoil, `reload` and `raise` those
 * times; `move` is added to handling.move.
 */
export interface AkimboSpec {
  cone: number;
  pattern: number;
  kick: number;
  reload: number;
  raise: number;
  move: number;
}

/** A family's defaults (content/weapons/families.json `families`). */
export interface FamilyDefaults {
  ballistic: BallisticSpec | null;
  accuracy: AccuracySpec;
  kick: KickSpec;
  falloff: FalloffSpec;
  handling: HandlingSpec;
  /** The family's dual-wielding trade, over AKIMBO_BASE; a weapon is eligible only by its own `akimbo`. */
  akimbo?: Partial<AkimboSpec>;
  head: number;
  legs: number;
  arms: number;
}

const acc = (base: number, move: number, air: number, perShot: number, tight: number, max: number, recovery: number, ads: number, adsTicks = 12): AccuracySpec => ({ base, move, air, perShot, tight, max, recovery, ads, adsTicks });
const kick = (pitch: number[], yaw: number[], variance: number, delay: number, settle: number, rate: number, visual: number): KickSpec => ({ pitch, yaw, variance, delay, settle, rate, visual });

/** Family baselines (spec §4 velocities, §11 body multipliers, §37 falloff): content/weapons/families.json, with named fields. */
export { AKIMBO_BASE, FAMILY_DEFAULTS };

/** Everything gunplay needs to know about one weapon, defaults filled in. */
export interface Gunplay {
  family: WeaponFamily | null;
  ballistic: BallisticSpec | null;
  accuracy: AccuracySpec | null;
  kick: KickSpec | null;
  reload: ReloadSpec;
  falloff: FalloffSpec | null;
  handling: HandlingSpec;
  head: number;
  legs: number;
  arms: number;
}

/** Handling of a weapon without a family: full speed; melee straight out of a sprint, anything else after 0.1 s. */
export const DEFAULT_MOVE = 1;
const DEFAULT_SPRINT_EXIT = 6;

/** Head / leg multipliers for weapons without a family (unchanged from before the gunplay pass; weapons.ts exports them). */
const DEFAULT_HEAD = 2;
const DEFAULT_LEGS = 0.75;
/** Arms (GUNPLAY_SPEC §11, 0.8-1.0): weapons.ts ARM_MULTIPLIER. */
const DEFAULT_ARMS = 0.9;

const cache = new WeakMap<WeaponDefinition, Gunplay>();

/** A weapon's gunplay data: its own fields over its family's defaults (cached). */
export function gunplayOf(def: WeaponDefinition): Gunplay {
  let g = cache.get(def);
  if (g) return g;
  const fam = def.family ? FAMILY_DEFAULTS[def.family] : null;
  const ballistic = def.ballistic === null ? null : def.ballistic ? { ...(fam?.ballistic ?? {}), ...def.ballistic } as BallisticSpec : (fam?.ballistic ?? null);
  g = {
    family: def.family ?? null,
    // Hitscan weapons with a bullet family fly; projectiles, beams and melee never do.
    ballistic: def.kind === 'hitscan' && !def.view.beam ? ballistic : null,
    accuracy: def.accuracy ? { ...(fam?.accuracy ?? acc(def.spread, 0.014, 0.035, 0, 0, 0.1, 6, 0.55)), ...def.accuracy } : (fam?.accuracy ?? null),
    // Weapons without a family kick only by their own `kick` (the exotic arsenal's old camera kick, folded in).
    // A melee weapon never kicks; its second trigger's kick (the Battle Axe's blunderbuss) settles by its own curve.
    kick: def.kick ? { ...(fam?.kick ?? kick([0], [0], 0, 4, 8, 0.1, 0.5)), ...def.kick } : (fam?.kick ?? (def.kind === 'melee' ? (def.alt?.kick ?? null) : null)),
    reload: def.reload ?? { type: 'magazine', tactical: def.reloadTicks, empty: def.reloadTicks, out: 0.35, in: 1 },
    falloff: def.falloff ?? fam?.falloff ?? null,
    handling: { move: def.handling?.move ?? fam?.handling.move ?? DEFAULT_MOVE, sprintExit: def.handling?.sprintExit ?? fam?.handling.sprintExit ?? (def.kind === 'melee' ? 0 : DEFAULT_SPRINT_EXIT) },
    head: def.headshot ?? fam?.head ?? DEFAULT_HEAD,
    legs: def.legshot ?? fam?.legs ?? DEFAULT_LEGS,
    arms: def.armshot ?? fam?.arms ?? DEFAULT_ARMS,
  };
  cache.set(def, g);
  return g;
}

/** What attachments change in a gun's gunplay (sim/attachments.ts AttachmentMods: multiples, 1 when absent). */
export interface GunplayMods {
  climb?: number;
  sway?: number;
  ads?: number;
  range?: number;
  /** The spread from the hip (and on the move) times it: a laser's tighter hip-fire. */
  hip?: number;
}

const modded = new WeakMap<WeaponDefinition, Map<string, Gunplay>>();

/**
 * A weapon's gunplay with its attachments' mods (sim/attachments.ts; content/attachments.json): the kick's upward
 * pitch times `climb` and its sideways yaw and wobble times `sway`, the ticks to aim times `ads`, the falloff distances
 * times `range`. The gun's own (gunplayOf) when nothing changes. Cached per weapon and set of mods.
 */
export function gunplayWith(def: WeaponDefinition, m?: GunplayMods): Gunplay {
  const g = gunplayOf(def);
  if (!m || ((m.climb ?? 1) === 1 && (m.sway ?? 1) === 1 && (m.ads ?? 1) === 1 && (m.range ?? 1) === 1 && (m.hip ?? 1) === 1)) return g;
  const key = `${m.climb ?? 1}/${m.sway ?? 1}/${m.ads ?? 1}/${m.range ?? 1}/${m.hip ?? 1}`;
  let byKey = modded.get(def);
  if (!byKey) modded.set(def, (byKey = new Map()));
  let out = byKey.get(key);
  if (out) return out;
  const climb = m.climb ?? 1;
  const sway = m.sway ?? 1;
  out = {
    ...g,
    kick: g.kick ? { ...g.kick, pitch: g.kick.pitch.map((v) => v * climb), yaw: g.kick.yaw.map((v) => v * sway), variance: g.kick.variance * sway } : null,
    accuracy: g.accuracy ? { ...g.accuracy, base: g.accuracy.base * (m.hip ?? 1), move: g.accuracy.move * (m.hip ?? 1), adsTicks: Math.max(1, Math.round((g.accuracy.adsTicks ?? 12) * (m.ads ?? 1))) } : null,
    falloff: g.falloff ? { ...g.falloff, start: g.falloff.start * (m.range ?? 1), end: g.falloff.end * (m.range ?? 1) } : null,
  };
  byKey.set(key, out);
  return out;
}

const akimboCache = new WeakMap<WeaponDefinition, AkimboSpec | null>();

/**
 * A weapon's dual-wielding numbers, or null when it can't be paired: the base block (families.json `akimbo`), then
 * its family's (or the family its `akimbo.as` names), then its own (cached). The match and client prediction apply it
 * while a pair is in hand (akimboKick, akimboLoader, akimboCone, akimboMove, akimboRaise below).
 */
export function akimboOf(def: WeaponDefinition): AkimboSpec | null {
  let a = akimboCache.get(def);
  if (a !== undefined) return a;
  if (!def.akimbo) a = null;
  else {
    const { as, ...own } = def.akimbo === true ? ({} as Exclude<WeaponDefinition['akimbo'], true | undefined>) : def.akimbo;
    const from = as ?? def.family;
    a = { ...AKIMBO_BASE, ...(from ? FAMILY_DEFAULTS[from].akimbo : undefined), ...own };
  }
  akimboCache.set(def, a);
  return a;
}

const pairKicks = new WeakMap<KickSpec, Map<number, KickSpec>>();

/** A gun's recoil while it is one of a pair: every round's kick and its variance × `mult`; the settling is the gun's own (cached). */
export function akimboKick(k: KickSpec | null, mult: number): KickSpec | null {
  if (!k || mult === 1) return k;
  let by = pairKicks.get(k);
  if (!by) pairKicks.set(k, (by = new Map()));
  let scaled = by.get(mult);
  if (!scaled) by.set(mult, (scaled = { ...k, pitch: k.pitch.map((v) => v * mult), yaw: k.yaw.map((v) => v * mult), variance: k.variance * mult }));
  return scaled;
}

const pairLoaders = new WeakMap<WeaponDefinition, WeaponDefinition>();

/**
 * The weapon as its reloads run while it is one of a pair: every reload time × the pair's `reload` (one hand does the
 * work), the stages at the same shares. A definition to hand to beginReload / stepReload in place of the weapon's
 * own (cached, like barrelLoader); the weapon's own when it can't be paired.
 */
export function akimboLoader(def: WeaponDefinition): WeaponDefinition {
  const a = akimboOf(def);
  if (!a || a.reload === 1) return def;
  let l = pairLoaders.get(def);
  if (!l) {
    const r = gunplayOf(def).reload;
    const t = (ticks: number) => Math.max(1, Math.round(ticks * a.reload));
    l = { ...def, reload: r.type === 'shell' ? { type: 'shell', start: t(r.start), each: t(r.each), end: t(r.end) } : { ...r, tactical: t(r.tactical), empty: t(r.empty) } };
    pairLoaders.set(def, l);
  }
  return l;
}

/**
 * A round's cone while paired: the aim cone (`aim`: everything but a shotgun's pellet pattern) × the pair's `cone`,
 * the pellet pattern (`pattern`: the weapon's own `spread` for a multi-pellet gun, else 0) × its `pattern`.
 */
export const akimboCone = (a: AkimboSpec, aim: number, pattern: number): number => aim * a.cone + pattern * a.pattern;

/** Ticks a pair takes to come up (the weapon's raise × the pair's `raise`). */
export const akimboRaise = (def: WeaponDefinition, a: AkimboSpec): number => Math.round(def.raiseTicks * a.raise);

/** Running speed holding a pair: the weapon's `handling.move` and the pair's `move`, never under the content check's floor. */
export const akimboMove = (move: number, a: AkimboSpec): number => Math.max(0.85, move + a.move);

/**
 * Whose reload acts this input when the second gun of a pair has one (1 the first gun's, 2 the second's): one hand
 * reloads at a time, so the one under way goes on and the other waits at its start; when both wait, the emptier gun
 * goes first. The match and client prediction both ask this.
 */
export const pairReloadTurn = (main: ReloadRun | null, off: ReloadRun, mainMag: number, offMag: number): 1 | 2 => (!main || (main.t === 0 && (off.t > 0 || offMag < mainMag)) ? 2 : 1);

/** The second gun of a pair as the reload code sees it: its own magazine over the pair's one reserve (write back with storeOff). */
export const offBox = (w: { reserve: number; off?: { mag: number; unchambered?: boolean } }): AmmoBox => ({ mag: w.off?.mag ?? 0, reserve: w.reserve, ...(w.off?.unchambered ? { unchambered: true } : {}) });

export function storeOff(w: { reserve: number; off?: { mag: number; unchambered?: boolean } }, b: AmmoBox): void {
  if (!w.off) return;
  w.off.mag = b.mag;
  w.reserve = b.reserve;
  if (b.unchambered) w.off.unchambered = true;
  else delete w.off.unchambered;
}

// ---------------------------------------------------------------- creator rules (spec §10, §5, §43)

export const LETHALITY_LEVELS = ['arcade', 'standard', 'tactical'] as const;
export type Lethality = (typeof LETHALITY_LEVELS)[number];
/**
 * Effective health per lethality level; applied as one systemic damage
 * multiple (1 / health) so every weapon keeps its identity (spec §10).
 */
export const LETHALITY_HEALTH: Readonly<Record<Lethality, number>> = { arcade: 1.4, standard: 1, tactical: 0.72 };

export const BALLISTICS_LEVELS = ['arcade', 'standard', 'advanced'] as const;
export type Ballistics = (typeof BALLISTICS_LEVELS)[number];
/** Projectile physics emphasis (spec §5): muzzle velocity, gravity and drag multiples. */
export const BALLISTICS_SCALE: Readonly<Record<Ballistics, { velocity: number; gravity: number; drag: number }>> = {
  arcade: { velocity: 1.6, gravity: 0.25, drag: 0.5 },
  standard: { velocity: 1, gravity: 1, drag: 1 },
  advanced: { velocity: 0.8, gravity: 1.75, drag: 1.5 },
};

/** Damage multiple a match's lethality rule applies to everything. */
export function lethalityScale(rules: Pick<MatchRules, 'lethality'>): number {
  return 1 / (LETHALITY_HEALTH[rules.lethality ?? 'standard'] ?? 1);
}

/** Launch speed, gravity (m/s², positive down) and drag of a weapon's bullets under a match's ballistics rule. */
export function bulletPhysics(b: BallisticSpec, rules: Pick<MatchRules, 'ballistics'> = {}): { speed: number; gravity: number; drag: number } {
  const s = BALLISTICS_SCALE[rules.ballistics ?? 'standard'] ?? BALLISTICS_SCALE.standard;
  return { speed: b.velocity * s.velocity, gravity: BULLET_GRAVITY * b.gravityScale * s.gravity, drag: (b.drag ?? 0) * s.drag };
}

// ---------------------------------------------------------------- falloff & body zones

/** Damage multiple at `dist` metres (1 for weapons without falloff). */
export function falloffAt(f: FalloffSpec | null, dist: number): number {
  if (!f || dist <= f.start) return 1;
  if (dist >= f.end) return f.min;
  const u = (dist - f.start) / (f.end - f.start);
  const k = f.curve === 'smooth' ? u * u * (3 - 2 * u) : f.curve === 'steep' ? 1 - (1 - u) * (1 - u) : u;
  return 1 - (1 - f.min) * k;
}

// ---------------------------------------------------------------- damage by impact speed (owner, 2026-11-16)

/**
 * Damage by impact speed (spec §37, "Damage by impact speed"). Under Standard and Advanced ballistics a bullet's
 * damage (and so its shove) follows its speed when it strikes over its muzzle speed, not the distance it flew. Each
 * gun's curve comes from its own falloff and drag: the speed ratio its round has at Standard at the falloff's start
 * is full damage, the ratio at the end is the floor. So at Standard every gun keeps its tuned kill distances exactly,
 * while Advanced (slower, draggier rounds) loses damage sooner, and a round slowed by anything else on the way
 * (drag only: penetration and water take their own share already) hits softer. Arcade keeps the distance falloff.
 *
 * Speed falls linearly with distance under the sim's drag (semi-implicit Euler, BULLET_SUBSTEPS a tick, the first
 * NEAR_INSTANT_M metres a ray): at distance x a round has v/v0 = 1 - drag (x - NEAR_INSTANT_M) / (v0 q), q = 1 - drag dt.
 * `speedDistance` turns a ratio back into the Standard distance it means.
 */
export function speedDistance(b: Pick<BallisticSpec, 'velocity' | 'drag'>, ratio: number): number | null {
  const drag = b.drag ?? 0;
  if (drag <= 0 || b.velocity <= 0) return null;
  const q = Math.max(0, 1 - (drag * TICK_DT) / BULLET_SUBSTEPS);
  return NEAR_INSTANT_M + (b.velocity * q * (1 - Math.min(1, Math.max(0, ratio)))) / drag;
}

/** The speed ratio (impact / muzzle) a weapon's round has at Standard after `dist` metres (1 without drag). */
export function speedRatioAt(b: Pick<BallisticSpec, 'velocity' | 'drag'>, dist: number): number {
  const drag = b.drag ?? 0;
  if (drag <= 0 || b.velocity <= 0 || dist <= NEAR_INSTANT_M) return 1;
  const q = Math.max(0, 1 - (drag * TICK_DT) / BULLET_SUBSTEPS);
  return Math.max(0, 1 - (drag * (dist - NEAR_INSTANT_M)) / (b.velocity * q));
}

/** A gun's damage-by-speed curve: full damage at or above `full` (impact / muzzle speed), `min` at or below `floor`. Null: no drag or no falloff (distance falloff, or none, stays). */
export function speedCurve(gp: Pick<Gunplay, 'ballistic' | 'falloff'>): { full: number; floor: number; min: number; curve: FalloffSpec['curve'] } | null {
  const b = gp.ballistic;
  const f = gp.falloff;
  if (!b || !f || !(b.drag && b.drag > 0)) return null;
  return { full: speedRatioAt(b, f.start), floor: speedRatioAt(b, f.end), min: f.min, curve: f.curve };
}

/**
 * Damage multiple of a bullet that strikes after `dist` metres at `ratio` of its muzzle speed (both under the
 * match's ballistics rule). Arcade, and guns without a speed curve: the distance falloff.
 */
export function impactFalloff(gp: Pick<Gunplay, 'ballistic' | 'falloff'>, rules: Pick<MatchRules, 'ballistics'>, dist: number, ratio: number): number {
  const b = gp.ballistic;
  if (!b || (rules.ballistics ?? 'standard') === 'arcade') return falloffAt(gp.falloff, dist);
  const d = speedDistance(b, ratio);
  return falloffAt(gp.falloff, d ?? dist);
}

// ---------------------------------------------------------------- recoil & spread state

/**
 * Per-player recoil and spray state. Counted in applied inputs, exactly like
 * the other weapon timers, so client prediction reproduces it bit for bit.
 */
export interface GunState {
  /** Mechanical recoil offset added to the aim (radians; pitch up, yaw right). */
  rp: number;
  ry: number;
  /** Rounds in the current recoil pattern (resets once aim has settled). */
  shots: number;
  /** Inputs since the last round. */
  idle: number;
  /** Sustained-fire spray (rounds, recovering once the trigger is released). */
  spray: number;
  /** Aim-down-sights blend 0..1. */
  ads: number;
}

export const newGunState = (): GunState => ({ rp: 0, ry: 0, shots: 0, idle: 1000, spray: 0, ads: 0 });

/** A bounded, deterministic wobble in [-1, 1] for round `i` (no RNG: client and server agree). */
export function wobble(i: number): number {
  let h = (i + 1) * 0x9e3779b1;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return ((h >>> 0) / 0xffffffff) * 2 - 1;
}

/** The kick of round `i` of a spray. */
export function kickOf(k: KickSpec, i: number): { pitch: number; yaw: number } {
  const pitch = k.pitch[Math.min(i, k.pitch.length - 1)] ?? 0;
  const yaw = (k.yaw.length ? k.yaw[i % k.yaw.length]! : 0) + k.variance * wobble(i);
  return { pitch, yaw };
}

/** A round was fired: kick the aim and grow the spray. */
export function recoilShot(g: GunState, k: KickSpec | null): void {
  if (k) {
    const r = kickOf(k, g.shots);
    g.rp += r.pitch;
    g.ry += r.yaw;
  }
  g.shots++;
  g.spray++;
  g.idle = 0;
}

/**
 * The player pulled against the recoil (spec §12: input can counter it).
 * `pitch` / `yaw` are the counter movements the client reports (radians, in
 * the direction that undoes the kick); only what is still there is taken.
 */
export function counterRecoil(g: GunState, pitch: number, yaw: number): void {
  if (pitch > 0 && g.rp > 0) g.rp -= Math.min(g.rp, pitch);
  if (yaw !== 0 && g.ry !== 0 && Math.sign(yaw) === Math.sign(g.ry)) g.ry -= Math.sign(g.ry) * Math.min(Math.abs(g.ry), Math.abs(yaw));
}

/**
 * How much of a mouse movement counters the current recoil (the client works
 * this out per input and sends it; the server applies it with counterRecoil).
 * `dPitch` / `dYaw` are the mouse movement since the last input.
 */
export function counterFrom(g: GunState, dPitch: number, dYaw: number): [number, number] {
  const p = dPitch < 0 && g.rp > 0 ? Math.min(g.rp, -dPitch) : 0;
  let y = 0;
  if (g.ry > 0 && dYaw < 0) y = Math.min(g.ry, -dYaw);
  else if (g.ry < 0 && dYaw > 0) y = -Math.min(-g.ry, dYaw);
  return [p, y];
}

/**
 * Inputs after a round before a semi-automatic's or a burst trigger's spray starts to recover (0.1 s; owner,
 * 2026-12-11). Each pull of such a trigger is a release of its own, so its bloom needn't wait a whole fire interval as
 * an automatic's does (where anything shorter is still the same spray): a paced shot is a true one.
 */
export const SEMI_RECOVERY_DELAY_TICKS = 6;

/**
 * How long a trigger's spray is held before it recovers (recoilIdle's `interval`; the match, the prediction and the
 * tuning tool all pass this): an automatic's fire interval (recovery starts once the trigger has really been let go),
 * a semi-automatic's or a burst trigger's SEMI_RECOVERY_DELAY_TICKS, or its interval when that is shorter.
 */
export function sprayHold(firing: { mode: string; interval: number }): number {
  return firing.mode === 'auto' ? firing.interval : Math.min(firing.interval, SEMI_RECOVERY_DELAY_TICKS);
}

/**
 * One applied input with no round fired: after the weapon's delay, aim
 * settles back toward where it was before the spray along a fixed curve
 * (exponential plus a constant rate), and the spray recovers.
 * `interval` is how long the spray is held first (sprayHold): an automatic's
 * fire interval, so spray only starts recovering once the trigger has really
 * been let go; a semi-automatic's 0.1 s.
 */
export function recoilIdle(g: GunState, k: KickSpec | null, a: AccuracySpec | null, interval: number, dt: number = TICK_DT): void {
  g.idle++;
  if (a && g.idle > interval && g.spray > 0) g.spray = Math.max(0, g.spray - a.recovery * dt);
  const delay = k?.delay ?? 4;
  if (g.idle <= delay) return;
  const settle = k ? 1 - Math.exp(-k.settle * dt) : 1;
  const rate = (k?.rate ?? 1) * dt;
  const back = (v: number) => {
    const s = Math.abs(v) * settle + rate;
    return Math.abs(v) <= s ? 0 : v - Math.sign(v) * s;
  };
  g.rp = back(g.rp);
  g.ry = back(g.ry);
  if (g.rp === 0 && g.ry === 0) g.shots = 0;
}

/** Inputs until the aim is back where it started (the delay included) after a spray that left offset `rp` (for tests and tuning UIs). */
export function settleTicks(k: KickSpec, rp: number): number {
  const g = { ...newGunState(), rp, idle: 0 };
  let n = 0;
  while (g.rp > 0 && n < 10_000) {
    recoilIdle(g, k, null, 0);
    n++;
  }
  return n;
}

/** Bring the sights up (or down) one input. */
export function stepAds(g: GunState, a: AccuracySpec | null, aiming: boolean): void {
  const step = 1 / Math.max(1, a?.adsTicks ?? 12);
  g.ads = aiming ? Math.min(1, g.ads + step) : Math.max(0, g.ads - step * 2);
}

/** What the shooter is doing when a round leaves the barrel. */
export interface SpreadContext {
  /** Horizontal speed as a share of running speed. */
  run: number;
  airborne: boolean;
  /** Stance multiple (crouched and prone are steadier). */
  stance: number;
}

/** Cone half-angle for the next round (spec §14). */
export function spreadOf(a: AccuracySpec, g: GunState, ctx: SpreadContext): number {
  const sustained = Math.max(0, g.spray - a.tight) * a.perShot;
  const moving = ctx.run > 0.25 ? a.move * Math.min(1, ctx.run) : 0;
  const cone = Math.min(a.max, a.base + moving + (ctx.airborne ? a.air : 0) + sustained);
  return cone * (1 + (a.ads - 1) * g.ads) * ctx.stance;
}

/**
 * Cone for a weapon's primary trigger: the gunplay spread, plus the pellet
 * pattern (the weapon's own `spread`) for multi-pellet weapons. The pattern
 * is fixed, so a shotgun's reach is learnable: the sights and stance tighten
 * your aim, not the pattern.
 */
export function shotCone(def: Pick<WeaponDefinition, 'pellets' | 'spread'>, a: AccuracySpec, g: GunState, ctx: SpreadContext): number {
  return spreadOf(a, g, ctx) + (def.pellets > 1 ? def.spread : 0);
}

/** Extra cone (radians) of a scoped rifle fired before the scope is half up: 30 cm at 10 m. */
export const NO_SCOPE_SPREAD = 0.03;
/** GunState.ads from which a scoped weapon's shot counts as scoped (below it: the no-scope penalty), and PlayerSnapshot.zm is set. */
export const SCOPE_UP_ADS = 0.5;

/** A scoped rifle fired from the hip is a gamble (Match.fireNow and the prediction alike): its extra cone at `ads`. */
export function noScopeSpread(zoomFov: number | undefined, ads: number): number {
  if (!zoomFov || ads >= SCOPE_UP_ADS) return 0;
  return zoomFov < 0.5 ? NO_SCOPE_SPREAD : 0.012;
}

/**
 * No dropped clicks (owner, 2026-12-11; spec §2.1, §36): how long a press of a semi-automatic or burst trigger made
 * while the gun is still cycling is kept, in applied inputs (8 ticks, 133 ms). A press that came and went inside the
 * cooldown used to be forgotten (mashing a Pistol faster than it cycles fired fewer rounds than clicking in time).
 */
export const TRIGGER_BUFFER_TICKS = 8;

/**
 * The kept press, one applied input on (Match.applyInputs and the prediction's predictFire run this same step, so
 * they fire on the same input). `left`: inputs the kept press still has (0: none). A fresh press (`pressed`: the
 * trigger went down with this input) on a trigger that takes one (`takes`: semi or burst, the gun up, no spin-up)
 * while the gun cycles (`cycling`: its cooldown or a burst still running) is kept for TRIGGER_BUFFER_TICKS more
 * inputs; a gun that isn't up (a switch, a sprint's exit) forgets it. The trigger fires on a kept press as on a held
 * one, once the gun is ready, and the caller clears it with the round (one press, one round: holding still doesn't
 * fire a semi-automatic twice).
 */
export function triggerBuffer(left: number, pressed: boolean, takes: boolean, cycling: boolean): number {
  if (!takes) return 0;
  if (pressed && cycling) return TRIGGER_BUFFER_TICKS + 1;
  return left > 0 ? left - 1 : 0;
}

/** Which trigger fired a round, for its seeded spread (shotRoll): the first, the second gun of a pair, the second trigger. */
export const SHOT_TRIGGER = { primary: 0, off: 1, alt: 2 } as const;

/**
 * A person's round's roll within its cone (spec §14), seeded by the input that fired it (its `seq`), the pellet and
 * the trigger (SHOT_TRIGGER), not drawn from the match's random stream: the host (Match) and the shooter's own
 * prediction (LocalPlayer) roll the same, so the round you see land is where the match says it went (owner,
 * 2026-12-05: the Heavy Revolver's two holes for one shot, a predicted one and the match's a few centimetres apart).
 * Two numbers in [0, 1): the angle round the aim and the share of the cone (shotSpreadDir).
 */
export function shotRoll(seq: number, pellet: number, trigger: number): [number, number] {
  let h = Math.imul((seq | 0) ^ 0x2545f491, 0x9e3779b1) ^ Math.imul(pellet + 1, 0x85ebca6b) ^ Math.imul(trigger + 1, 0xc2b2ae35);
  const next = (): number => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return [next(), next()];
}

/**
 * A direction within `spread` radians of `dir` (unit), uniform over the cone's disc, from a roll's two numbers (the
 * host's spreadDir and the prediction alike, so they agree to the bit on the same roll).
 */
export function shotSpreadDir(dir: { x: number; y: number; z: number }, spread: number, roll: readonly [number, number]): { x: number; y: number; z: number } {
  if (spread <= 0) return dir;
  const a = roll[0] * Math.PI * 2;
  const r = Math.sqrt(roll[1]) * spread;
  // A basis round dir.
  const up = Math.abs(dir.y) < 0.99 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
  let rx = up.y * dir.z - up.z * dir.y;
  let ry = up.z * dir.x - up.x * dir.z;
  let rz = up.x * dir.y - up.y * dir.x;
  const rl = hypot(rx, ry, rz) || 1;
  rx /= rl;
  ry /= rl;
  rz /= rl;
  const ux = dir.y * rz - dir.z * ry;
  const uy = dir.z * rx - dir.x * rz;
  const uz = dir.x * ry - dir.y * rx;
  const c = Math.cos(a) * r;
  const s = Math.sin(a) * r;
  const x = dir.x + rx * c + ux * s;
  const y = dir.y + ry * c + uy * s;
  const z = dir.z + rz * c + uz * s;
  const l = hypot(x, y, z) || 1;
  return { x: x / l, y: y / l, z: z / l };
}

// ---------------------------------------------------------------- reloads

/** The ammunition a reload works on (server WeaponState or the client's predicted copy). */
export interface AmmoBox {
  mag: number;
  reserve: number;
  /** A magazine is in but no round chambered yet (an empty reload interrupted before the bolt). */
  unchambered?: boolean;
  /** Rounds of a second trigger with its own ammo (a barrel loaded from `reserve`: see barrelLoader). */
  alt?: number;
}

const loaders = new WeakMap<WeaponDefinition, WeaponDefinition>();

/**
 * A weapon without a magazine whose second trigger is loaded by hand from its
 * reserve (AltFire.reload: the Battle Axe's blunderbuss): it reloads like a
 * shell-by-shell magazine of `alt.max` rounds, the barrel standing in for the
 * magazine. Null for every other weapon. Cached, so gunplayOf caches it too.
 */
export function barrelLoader(def: WeaponDefinition): WeaponDefinition | null {
  const a = def.alt;
  if (def.magazine > 0 || !a?.reload || a.ammo !== 'own') return null;
  let l = loaders.get(def);
  if (!l) {
    l = { ...def, magazine: a.max ?? 1, reload: { type: 'shell', ...a.reload } };
    loaders.set(def, l);
  }
  return l;
}

/** Reload kinds by index (PrivateState `rd`). */
export const RELOAD_KINDS = ['tactical', 'empty', 'chamber', 'shell'] as const;

/** A reload in progress. `t` counts applied inputs. */
export interface ReloadRun {
  kind: (typeof RELOAD_KINDS)[number];
  t: number;
  total: number;
  /** Magazine: 1 old magazine out, 2 new one in. Shell: rounds loaded so far. */
  stage: number;
}

/** Whether a reload makes sense now. */
export function canReload(def: WeaponDefinition, w: AmmoBox): boolean {
  const barrel = barrelLoader(def);
  if (barrel) return canReload(barrel, { mag: w.alt ?? 0, reserve: w.reserve });
  if (def.magazine === 0 || def.heat) return false;
  if (w.unchambered) return true;
  return w.mag < def.magazine && w.reserve > 0;
}

/** Start a reload (null when there is nothing to do). */
export function beginReload(def: WeaponDefinition, w: AmmoBox): ReloadRun | null {
  const barrel = barrelLoader(def);
  if (barrel) return beginReload(barrel, { mag: w.alt ?? 0, reserve: w.reserve });
  if (!canReload(def, w)) return null;
  const r = gunplayOf(def).reload;
  if (r.type === 'shell') {
    const missing = Math.min(def.magazine - w.mag, w.reserve);
    return { kind: 'shell', t: 0, total: r.start + r.each * missing + r.end, stage: 0 };
  }
  if (w.unchambered) return { kind: 'chamber', t: 0, total: Math.max(1, Math.round(r.empty * (1 - r.in))), stage: 2 };
  const kind = w.mag > 0 ? 'tactical' : 'empty';
  return { kind, t: 0, total: kind === 'tactical' ? r.tactical : r.empty, stage: 0 };
}

/**
 * Advance a reload by one applied input. Ammunition follows the mechanical
 * stage reached, not the animation's end (spec §16): the old magazine's
 * rounds go back to reserve when it comes out (one stays chambered on a
 * tactical reload), the new one is usable once in (an empty reload also has
 * to chamber), and each shell or cartridge exists the moment it is loaded.
 * Returns the run, or null when it is finished.
 */
export function stepReload(def: WeaponDefinition, w: AmmoBox, run: ReloadRun): ReloadRun | null {
  const barrel = barrelLoader(def);
  if (barrel) {
    const b = { mag: w.alt ?? 0, reserve: w.reserve };
    const next = stepReload(barrel, b, run);
    w.alt = b.mag;
    w.reserve = b.reserve;
    return next;
  }
  const r = gunplayOf(def).reload;
  run.t++;
  if (r.type === 'shell') {
    // One round in at the end of each `each` ticks after the opening.
    if (run.t >= r.start + r.each * (run.stage + 1) && w.mag < def.magazine && w.reserve > 0) {
      w.mag++;
      w.reserve--;
      run.stage++;
    }
    // Full (or out of reserve): only the closing motion is left.
    if (w.mag >= def.magazine || w.reserve === 0) run.total = Math.min(run.total, Math.max(run.t, r.start + r.each * run.stage) + r.end);
    return run.t >= run.total ? null : run;
  }
  if (run.kind === 'chamber') {
    if (run.t >= run.total) {
      w.unchambered = false;
      return null;
    }
    return run;
  }
  const outAt = magazineOut(run.total, r.out);
  const inAt = magazineIn(run.total, r.out, r.in);
  if (run.stage === 0 && run.t >= outAt) {
    // Magazine out: its rounds go back to reserve; a tactical reload keeps one in the chamber.
    const keep = run.kind === 'tactical' ? Math.min(1, w.mag) : 0;
    w.reserve += w.mag - keep;
    w.mag = keep;
    run.stage = 1;
  }
  if (run.stage === 1 && run.t >= inAt) {
    // New magazine in.
    const take = Math.min(def.magazine - w.mag, w.reserve);
    w.mag += take;
    w.reserve -= take;
    if (run.kind === 'empty' && w.mag > 0) w.unchambered = true;
    run.stage = 2;
  }
  if (run.t >= run.total) {
    if (run.kind === 'empty') w.unchambered = false;
    return null;
  }
  return run;
}

/** The input of a magazine reload of `total` with which the old magazine is out, and the one with which the new one is in (stepReload, reloadNow). */
const magazineOut = (total: number, out: number): number => Math.max(1, Math.round(total * out));
const magazineIn = (total: number, out: number, into: number): number => Math.max(magazineOut(total, out), Math.round(total * into));

/** How far through an empty reload its chambering begins (0..1; 1: it has none of its own, the gun is ready with its magazine). `paired`: at a pair's pace. */
export function chamberFrom(def: WeaponDefinition, paired = false): number {
  const r = gunplayOf(paired ? akimboLoader(def) : def).reload;
  return r.type === 'shell' ? 1 : Math.min(1, magazineIn(r.empty, r.out, r.in) / Math.max(1, r.empty));
}

/** Where a reload is, for what shows and sounds it (reloadNow). */
export interface ReloadNow {
  /** The gun a hand is on: the one you held, or a pair's second. The gun that waits its turn is never reported. */
  hand: 'main' | 'off';
  kind: ReloadRun['kind'];
  /**
   * A magazine: `out` until the old one is out, `in` until the new one is in, then `chamber` (an empty reload, or one
   * taken up again with only that left) or `settle` (a tactical one). Round by round: `open`, `shell` for each, `close`.
   */
  stage: 'out' | 'in' | 'settle' | 'chamber' | 'open' | 'shell' | 'close';
  /** How far through the stage (0..1; each shell starts again at 0). */
  at: number;
  /** How far through the whole reload (0..1). */
  done: number;
  /** Rounds loaded one by one so far, and to be loaded altogether (0 with a magazine). */
  loaded: number;
  toLoad: number;
}

/** The reloads a player has under way, as the match and the prediction keep them (`mag`, `mag2`: the two guns' magazines, for a pair's turn). */
export interface ReloadsHeld {
  reload: ReloadRun | null;
  reload2?: ReloadRun | null;
  paired?: boolean;
  mag?: number;
  mag2?: number;
}

/**
 * Where the reload under way is: the hand, the stage and how far (docs/GUNPLAY_SPEC.md, "Reload stages"); null when
 * nobody is reloading. Read from the reload state there is, with the boundaries stepReload moves the ammunition by,
 * so what is shown and heard can't part from what happens. `def`: the weapon as it is fitted; `part`: the share of an
 * input's time since the last one, for a motion that runs smoothly between them.
 */
export function reloadNow(def: WeaponDefinition, held: ReloadsHeld, part = 0): ReloadNow | null {
  const second = held.paired ? (held.reload2 ?? null) : null;
  const off = second !== null && pairReloadTurn(held.reload, second, held.mag ?? 0, held.mag2 ?? 0) === 2;
  const run = off ? second : held.reload;
  // (A weapon that isn't reloaded, the Spear, has a reload of no time.)
  if (!run || run.total <= 0) return null;
  const loader = barrelLoader(def) ?? (held.paired ? akimboLoader(def) : def);
  const r = gunplayOf(loader).reload;
  const t = Math.min(run.total, run.t + part);
  const out: ReloadNow = { hand: off ? 'off' : 'main', kind: run.kind, stage: 'chamber', at: 0, done: t / run.total, loaded: 0, toLoad: 0 };
  let from = 0;
  let to = run.total;
  if (r.type === 'shell') {
    out.loaded = run.stage;
    out.toLoad = Math.max(run.stage, Math.round((run.total - r.start - r.end) / r.each));
    const next = r.start + r.each * run.stage;
    if (run.stage >= out.toLoad) {
      out.stage = 'close';
      from = run.total - r.end;
    } else if (run.t < r.start) {
      out.stage = 'open';
      to = r.start;
    } else {
      out.stage = 'shell';
      from = next;
      to = next + r.each;
    }
  } else if (run.kind !== 'chamber') {
    const outAt = magazineOut(run.total, r.out);
    const inAt = magazineIn(run.total, r.out, r.in);
    if (run.stage === 0) {
      out.stage = 'out';
      to = outAt;
    } else if (run.stage === 1) {
      out.stage = 'in';
      from = outAt;
      to = inAt;
    } else {
      out.stage = run.kind === 'empty' ? 'chamber' : 'settle';
      from = inAt;
    }
  }
  out.at = to > from ? Math.max(0, Math.min(1, (t - from) / (to - from))) : 1;
  return out;
}

/** Rounds that can be fired right now (an unchambered magazine can't). */
export const roundsReady = (w: AmmoBox): number => (w.unchambered ? 0 : w.mag);

/**
 * Auto-reload (movement.ts BUTTON_AUTO_RELOAD): an empty magazine with rounds in reserve, or a full one still to be
 * chambered (a reload broken off after its magazine went in), the gun up and between
 * rounds, nothing else under way, and not `busy`: sprinting forward or holding quick melee (both break a reload,
 * so they must not start it again; it starts once they stop, from the stage reached). The host (Match) and client
 * prediction both ask this, so the reload starts on the same input.
 */
export function autoReloadDue(
  def: WeaponDefinition,
  box: AmmoBox,
  t: { reloadTicks: number; fireCooldown: number; raiseTicks: number; burstLeft: number },
  busy: boolean,
): boolean {
  if (def.magazine <= 0 || def.kind === 'melee' || def.heat || roundsReady(box) > 0) return false;
  // (With the magazine in and only the chambering left, it needs nothing from the reserve.)
  if (box.reserve <= 0 && !box.unchambered) return false;
  if (t.reloadTicks > 0 || t.fireCooldown > 0 || t.raiseTicks > 0 || t.burstLeft > 0) return false;
  return !busy;
}

// ---------------------------------------------------------------- ballistic flight

export interface BulletState {
  pos: { x: number; y: number; z: number };
  vel: { x: number; y: number; z: number };
}

/**
 * Advance a bullet by `dt` seconds (semi-implicit Euler: gravity and drag
 * change the velocity, then it moves). Returns the straight segment flown.
 */
export function flyBullet(b: BulletState, gravity: number, drag: number, dt: number): { from: { x: number; y: number; z: number }; to: { x: number; y: number; z: number } } {
  const from = { ...b.pos };
  if (drag > 0) {
    const k = Math.max(0, 1 - drag * dt);
    b.vel = { x: b.vel.x * k, y: b.vel.y * k, z: b.vel.z * k };
  }
  b.vel = { x: b.vel.x, y: b.vel.y - gravity * dt, z: b.vel.z };
  b.pos = { x: b.pos.x + b.vel.x * dt, y: b.pos.y + b.vel.y * dt, z: b.pos.z + b.vel.z * dt };
  return { from, to: { ...b.pos } };
}

/**
 * Where a bullet fired from `origin` along `dir` lands, ignoring targets:
 * near range as a ray, then sub-stepped flight until `raycast` hits or
 * `maxDist` / BULLET_LIFETIME runs out. Client tracers and the training
 * range's drop readout use it; the server runs the same steps in Match.
 * `water`: the map's liquids and the round's energy. Water takes of it as Match.bulletSegment has it: the round slows,
 * and stops in open water once it is spent (`hit` false: nothing was struck).
 */
export function traceBullet(
  origin: { x: number; y: number; z: number },
  dir: { x: number; y: number; z: number },
  phys: { speed: number; gravity: number; drag: number },
  maxDist: number,
  raycast: (o: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }, len: number) => number | null,
  water?: { liquids: readonly LiquidBox[]; energy: number },
): { end: { x: number; y: number; z: number }; time: number; hit: boolean } {
  const near = Math.min(NEAR_INSTANT_M, maxDist);
  let energy = water?.energy ?? 0;
  const b: BulletState = { pos: { ...origin }, vel: { x: dir.x * phys.speed, y: dir.y * phys.speed, z: dir.z * phys.speed } };
  /** How far along this piece of its way the water stops it, or null: it goes on, slower for what it swam through. */
  const spent = (from: BulletState['pos'], u: BulletState['pos'], len: number): number | null => {
    const wet = water?.liquids.length ? waterSpan(water.liquids, from, u, len) : null;
    if (!wet) return null;
    const left = penetrate(energy, 'water', wet.length);
    if (left === null) return wet.enter + Math.max(0, energy - PENETRATION_MIN_ENERGY) / MATERIAL_BALLISTICS.water.resist;
    const k = Math.sqrt(left / energy);
    energy = left;
    b.vel = { x: b.vel.x * k, y: b.vel.y * k, z: b.vel.z * k };
    return null;
  };
  const first = raycast(origin, dir, near);
  const sunk = spent(origin, dir, first ?? near);
  if (sunk !== null) return { end: { x: origin.x + dir.x * sunk, y: origin.y + dir.y * sunk, z: origin.z + dir.z * sunk }, time: 0, hit: false };
  if (first !== null) return { end: { x: origin.x + dir.x * first, y: origin.y + dir.y * first, z: origin.z + dir.z * first }, time: 0, hit: true };
  b.pos = { x: origin.x + dir.x * near, y: origin.y + dir.y * near, z: origin.z + dir.z * near };
  let travelled = near;
  let time = 0;
  const dt = TICK_DT / BULLET_SUBSTEPS;
  while (time < BULLET_LIFETIME && travelled < maxDist) {
    const seg = flyBullet(b, phys.gravity, phys.drag, dt);
    time += dt;
    const d = { x: seg.to.x - seg.from.x, y: seg.to.y - seg.from.y, z: seg.to.z - seg.from.z };
    const len = hypot(d.x, d.y, d.z);
    if (len < 1e-9) break;
    const u = { x: d.x / len, y: d.y / len, z: d.z / len };
    const hit = raycast(seg.from, u, len);
    const stop = spent(seg.from, u, hit ?? len);
    if (stop !== null) return { end: { x: seg.from.x + u.x * stop, y: seg.from.y + u.y * stop, z: seg.from.z + u.z * stop }, time: time - dt + (stop / len) * dt, hit: false };
    if (hit !== null) return { end: { x: seg.from.x + u.x * hit, y: seg.from.y + u.y * hit, z: seg.from.z + u.z * hit }, time: time - dt + (hit / len) * dt, hit: true };
    travelled += len;
  }
  return { end: b.pos, time, hit: false };
}

/** Flight time (s) and drop (m) of a weapon's bullet to `dist` metres on a flat shot, under a ballistics rule (drag slows it: the time grows, drop with it). */
export function flightTo(b: BallisticSpec, dist: number, rules: Pick<MatchRules, 'ballistics'> = {}): { time: number; drop: number } {
  const p = bulletPhysics(b, rules);
  const x = Math.max(0, dist - NEAR_INSTANT_M);
  const slow = p.drag > 0 ? (p.drag * x) / p.speed : 0;
  if (!(p.drag > 0) || slow >= 0.999) {
    const time = x / p.speed;
    return { time, drop: 0.5 * p.gravity * time * time };
  }
  // Drag slows the fall too: v_y = g (1 - e^(-kt)) / k.
  const time = -Math.log(1 - slow) / p.drag;
  return { time, drop: (p.gravity / p.drag) * (time - (1 - Math.exp(-p.drag * time)) / p.drag) };
}

/**
 * Scope holdover marks (spec §5: "Scopes may provide optional markings that correspond to useful holdover
 * distances"): for each distance, the angle (radians) below the aim a target there has to sit for a level shot to
 * land on it, under the match's ballistics rule. Rounds leave from the eye along the aim (Match.fire), so the marks
 * are the drop itself: no zero distance, nothing to compensate automatically.
 */
export function holdoverMarks(b: BallisticSpec, rules: Pick<MatchRules, 'ballistics'>, distances: readonly number[]): { dist: number; angle: number }[] {
  return distances.map((dist) => ({ dist, angle: Math.atan2(flightTo(b, dist, rules).drop, Math.max(1, dist)) }));
}

/** Whether round number `n` (0-based, of the trigger pulls since the weapon was drawn) is drawn as a tracer, with `left` rounds remaining in the magazine after it. */
export function isTracer(b: BallisticSpec | null, n: number, left: number): boolean {
  if (!b) return true;
  if (b.tracerFinal && left < b.tracerFinal) return true;
  return b.tracerEvery > 0 && n % b.tracerEvery === 0;
}

// ---------------------------------------------------------------- materials (spec §8, G1)

export const BALLISTIC_MATERIALS = ['flesh', 'glass', 'thin_wood', 'wood', 'drywall', 'stone', 'brick', 'concrete', 'thin_metal', 'metal', 'armor', 'water', 'soil', 'energy', 'heavy_wood', 'foliage'] as const;
export type BallisticMaterial = (typeof BALLISTIC_MATERIALS)[number];

export interface MaterialBallistics {
  /** Energy lost per metre of material crossed. */
  resist: number;
  /** Ricochet chance at a grazing hit (0 never). */
  ricochet: number;
  /** Damage multiple for destructibles of this material. */
  destruction: number;
}

export const MATERIAL_BALLISTICS: Readonly<Record<BallisticMaterial, MaterialBallistics>> = {
  flesh: { resist: 2500, ricochet: 0, destruction: 1 },
  glass: { resist: 150, ricochet: 0, destruction: 3 },
  thin_wood: { resist: 600, ricochet: 0, destruction: 1.5 },
  wood: { resist: 1000, ricochet: 0, destruction: 1.2 },
  drywall: { resist: 500, ricochet: 0, destruction: 1.5 },
  stone: { resist: 6000, ricochet: 0.1, destruction: 0.4 },
  brick: { resist: 5000, ricochet: 0.05, destruction: 0.6 },
  concrete: { resist: 7000, ricochet: 0.1, destruction: 0.4 },
  thin_metal: { resist: 4500, ricochet: 0.45, destruction: 0.8 },
  metal: { resist: 16000, ricochet: 0.5, destruction: 0.5 },
  armor: { resist: 40000, ricochet: 0.6, destruction: 0.2 },
  water: { resist: 400, ricochet: 0.2, destruction: 0 },
  soil: { resist: 5000, ricochet: 0, destruction: 0 },
  energy: { resist: 1e9, ricochet: 0, destruction: 0 },
  // Tree trunks, stumps and logs (surface type `bark`, owner decision Q3 of PROCEDURAL_ENVIRONMENT_AUDIT.md): full
  // cover, a 0.5 m trunk stops even a precision round (3000 energy), but no ricochet off bark, unlike concrete.
  heavy_wood: { resist: 6000, ricochet: 0, destruction: 0.3 },
  // Bushes and crowns (surface type `foliage`): rounds pass through, barely slowed (they have no collider today).
  foliage: { resist: 30, ricochet: 0, destruction: 0 },
};

/** A bullet goes on through a surface only with this much energy left. */
export const PENETRATION_MIN_ENERGY = 60;
/** At most this many surfaces passed through per bullet. */
export const MAX_PENETRATIONS = 3;
/** Grazing hits (closer to the surface than this many radians) may ricochet off metal and stone. */
export const RICOCHET_MAX_ANGLE = 0.35;
/** At most one ricochet per bullet. */
export const MAX_RICOCHETS = 1;

/** What a library surface material (map/materials.ts id) or a model name is made of, ballistically. */
export function materialClass(id: string | null | undefined, category?: string | null): BallisticMaterial {
  const s = (id ?? '').toLowerCase();
  if (/glass|window|pane/.test(s)) return 'glass';
  if (/drywall|plaster|paint|canvas|carpet|fabric|tent/.test(s)) return 'drywall';
  if (/board|crate|plank|fence|barricade|pallet|shelf|table|chair|door|box|siding|walnut|wood|barrel_wood|keg/.test(s)) return /plank|board|crate|fence|pallet|siding|barricade/.test(s) ? 'thin_wood' : 'wood';
  if (/armor|vault|blast/.test(s)) return 'armor';
  if (/sheet|corrugated|panel_metal|locker|cabinet|vending|car|van|bus|truck|container|grate|walkway|barrel|gas|generator|tank/.test(s)) return 'thin_metal';
  if (/steel|metal|iron|plate|brass|rust|pipe|machine/.test(s)) return 'metal';
  if (/brick/.test(s)) return 'brick';
  if (/sand|soil|dirt|mud|grass|sandbag|rock|terrain/.test(s)) return /rock/.test(s) ? 'stone' : 'soil';
  if (/stone|cobble|marble|travertine|onyx|flagstone|tile|terrazzo|paving/.test(s)) return 'stone';
  if (/concrete/.test(s)) return 'concrete';
  if (/energy|field|neon|glow|light/.test(s)) return 'energy';
  switch (category) {
    case 'Wood':
      return 'wood';
    case 'Metal':
      return 'metal';
    case 'Brick':
      return 'brick';
    case 'Stone':
    case 'Tile':
      return 'stone';
    case 'Fabric':
    case 'Paint':
      return 'drywall';
    case 'Ground':
      return 'soil';
    default:
      return 'concrete';
  }
}

/** Energy a bullet loses crossing `thickness` metres of a material. */
export const penetrationLoss = (m: BallisticMaterial, thickness: number): number => MATERIAL_BALLISTICS[m].resist * Math.max(0, thickness);

/**
 * Passing through (spec §8): energy-based, not binary. Returns the energy
 * left after the surface, or null when the bullet stops in it.
 */
export function penetrate(energy: number, m: BallisticMaterial, thickness: number): number | null {
  const left = energy - penetrationLoss(m, thickness);
  return left >= PENETRATION_MIN_ENERGY ? left : null;
}

/**
 * Water on the way of a shot that hits at once (WeaponDefinition.waterEnergy), by the sum a flying round's is
 * (Match.bulletSegment): `stop`, how far along `dir` it is spent in the water, or null: it gets through `len`, with
 * `keep` of its damage. The match and the shooter's own page ask the same.
 */
export function waterTakes(liquids: readonly LiquidBox[], energy: number | undefined, from: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }, len: number): { stop: number | null; keep: number } {
  const wet = energy !== undefined && liquids.length ? waterSpan(liquids, from, dir, len) : null;
  if (!wet) return NO_WATER;
  const left = penetrate(energy!, 'water', wet.length);
  if (left === null) return { stop: wet.enter + Math.max(0, energy! - PENETRATION_MIN_ENERGY) / MATERIAL_BALLISTICS.water.resist, keep: 0 };
  return { stop: null, keep: left / energy! };
}
const NO_WATER = { stop: null, keep: 1 };

/**
 * Whether a hit at `grazing` radians from the surface (0 = skimming along it)
 * ricochets, given a 0..1 roll: rare, bounded, only on hard materials.
 */
export function ricochets(m: BallisticMaterial, grazing: number, roll: number): boolean {
  const chance = MATERIAL_BALLISTICS[m].ricochet;
  if (chance <= 0 || grazing >= RICOCHET_MAX_ANGLE) return false;
  return roll < chance * (1 - grazing / RICOCHET_MAX_ANGLE);
}

const MATERIAL_CATEGORY = new Map(CORE_MATERIALS.map((m) => [m.id, m.category]));

/**
 * Ballistic class of a library surface material (free blocks, Style Pack pieces): the class content/materials.json
 * sets (`ballistic`, else its `surface` type's: surfaceTypes.ts), else the guess from its id and category.
 */
export const surfaceMaterial = (id: string | null | undefined): BallisticMaterial => (id ? (materialBallisticOf(id) ?? materialClass(id, MATERIAL_CATEGORY.get(id) ?? null)) : 'concrete');

/** Ballistic class of a prop model (`prop.<id>`): its surface type's (content/props/<pack>.json `surface`), else the guess from its id. */
export function propMaterial(model: string): BallisticMaterial {
  const s = propSurfaceOf(model);
  return s ? SURFACE_TYPES[s].ballistic : materialClass(model);
}

const DESTRUCTIBLE_MATERIAL: Readonly<Record<string, BallisticMaterial>> = { crate: 'thin_wood', barrel: 'thin_metal', wall: 'brick', glass: 'glass', boards: 'thin_wood', gas: 'thin_metal', generator: 'metal' };

/**
 * What a map entity's collider is made of. Tile structure (walls and floors
 * from the theme) counts as structural concrete so existing maps keep their
 * cover; materials come from free blocks, props, doors and destructibles.
 */
export function entityMaterial(e: MapEntity): BallisticMaterial {
  switch (e.kind) {
    case 'destructible':
      return DESTRUCTIBLE_MATERIAL[e.model] ?? 'wood';
    case 'door':
      return 'wood';
    // A Practice Target is hardened steel: rounds stop on it.
    case 'target':
      return 'armor';
    case 'block':
      return surfaceMaterial(e.material);
    case 'prop':
      return propMaterial(e.model);
    default:
      return 'concrete';
  }
}
