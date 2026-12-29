import { attachmentMods, bracedMods, fittedWeapon } from '@tiletrigger/shared/attachments';
import { perfOn } from './perfSwitches.ts';
import { usedPicks } from '../opticPrefs.ts';
import {
  noScopeSpread,
  sprayHold,
  triggerBuffer,
  shotRoll,
  shotSpreadDir,
  SHOT_TRIGGER,
  inHand,
  inTheAir,
  SHIELD_RAISE_MOVE,
  raisableShield,
  CLASS_DEFS,
  CLASS_IDS,
  BUTTON_ALT,
  BUTTON_AUTO_RELOAD,
  BUTTON_CAMERA_ROOM,
  BUTTON_THIRD_PERSON,
  BUTTON_FIRE,
  BUTTON_MELEE,
  BUTTON_RELOAD,
  BUTTON_SPRINT,
  BUTTON_JUMP,
  BUTTON_USE,
  BUTTON_ZOOM,
  RELOAD_KINDS,
  akimboCone,
  akimboKick,
  akimboLoader,
  akimboMove,
  akimboOf,
  akimboRaise,
  canReload,
  pairReloadTurn,
  reloadNow,
  spreadOf,
  type AkimboSpec,
  angleDelta,
  beginReload,
  bulletPhysics,
  counterFrom,
  counterRecoil,
  gunplayOf,
  gunplayWith,
  clampFireMode,
  fireModeCount,
  TICK_RATE,
  firingOf,
  nextFireMode,
  type Firing,
  isTracer,
  newGunState,
  recoilIdle,
  recoilShot,
  roundsReady,
  autoReloadDue,
  shotCone,
  stepAds,
  rollRaise,
  stepReload,
  traceBullet,
  type AmmoBox,
  type GunState,
  type MatchRules,
  type ReloadNow,
  type ReloadRun,
  OIL_TRACTION,
  applyPads,
  applyPortals,
  bodyHeightOf,
  type Portal,
  type JumpPad,
  type Ladder,
  type LiquidBox,
  JET,
  stepJetFuel,
  TICK_DT,
  ZONE_KINDS,
  zoneContains,
  THROWABLES,
  PLAYER,
  eyeHeightOf,
  eyePoint,
  eyeScaleOf,
  PhysicsWorld,
  SPEED_BOOST,
  RAPID_RELOAD,
  fillMagazine,
  noPowers,
  powerMove,
  powersFromWire,
  rapidFireRate,
  rapidSteps,
  tickPowers,
  type PowerTicks,
  WEAPONS_BY_SLOT,
  weaponByCode,
  weaponCode,
  distance,
  stepMovement,
  localMoveOf,
  withLocalMove,
  type LocalMove,
  viewDirection,
  type GravityZone,
  type MoveState,
  type PlayerInput,
  type PlayerSnapshot,
  type PrivateState,
  type Vec3,
  type WeaponDefinition,
  type ZoneSnapshot,
  type Zipline,
  oneHanded,
  stepReach,
  stepShoulder,
  thirdPersonCamera,
  thirdPersonAim,
  STANDARD_COMBAT,
  feedMagazine,
  type CombatPlay,
  locomotionOf,
  FROZEN_HELD_BUTTONS,
  liquidAt,
  stanceOf,
  stepBreath,
} from '@tiletrigger/shared';
import { cameraRoom } from './ownBody.ts';
import type { VehiclePrediction } from './vehiclePrediction.ts';

const MAX_PENDING = 120;

/** One thing an input did to the gun in hand (LocalPlayer.gunLog): a switch to, a reload step, start or stop, rounds spent from an ammo slot, a magazine fed or filled. */
type GunOp = ['held', number] | ['advance'] | ['start'] | ['cancel', 0 | 1 | 2] | ['spend', 0 | 2, number] | ['feed'] | ['fill'];
const ORDER = new Map(WEAPONS_BY_SLOT.map((w) => [w.id, weaponCode(w)]));

export interface PredictedShot {
  def: WeaponDefinition;
  /** Predicted tracer end points (one per pellet; empty for melee/projectiles). */
  ends: Vec3[];
  /** The input that fired it (a hitscan round's: the host's shot event names it as `q`). */
  seq?: number;
  /** The second trigger. */
  alt?: boolean;
  /** Dual wielding: the second gun of a pair fired it. */
  off?: boolean;
  /** Ballistic bullets: muzzle speed (m/s) for the drawn round, flight time to each end (s), and whether this round shows a tracer. */
  speed?: number;
  times?: number[];
  tracer?: boolean;
  /** A charge weapon's shot (the Hyper Lumen): how full the charge was, 0-1 (the host's shot event `c`). */
  charge?: number;
}

/** Crouched and prone steady the aim (the server's STANCE_SPREAD). */
const STANCE_SPREAD = [1, 0.7, 0.5] as const;


/**
 * Client-side prediction for the local player: apply each input immediately
 * with the shared movement code, keep unacknowledged inputs, and on every
 * snapshot rewind to the server state and replay them.
 *
 * Movement (including speed boosts) is predicted exactly. Weapon state is
 * predicted cosmetically, for instant tracers, viewmodel kick and HUD ammo;
 * the server stays authoritative for hits, ammo and reloads.
 */
/** How long (ms) the step back to where the host ended the match is eased over (LocalPlayer.halt). */
export const HALT_EASE_MS = 250;
/**
 * Smooth small prediction corrections (owner, 2026-12-04: "queue the correction smoothing where appropriate"): a
 * mid-match correction (reconcile moving you to the host's answer) under SMOOTH_MAX_M while alive and on foot is drawn
 * eased out over SMOOTH_EASE_MS from where you were drawn, with the halt's ease; bigger ones, respawns, teleports and portals, ladders, ziplines, canopies and vehicles still snap.
 * Only the drawn position (camera and your body) eases: the sim, your aim and your shots use the true position. The
 * threshold from the net report of 2026-12-04 (docs/GUNPLAY_AUDIT.md, G3 "Smoothing small corrections"): corrections
 * come almost all within half a second of being hit (58-74 a minute, p95 7-77 cm from 0 to 250 ms round trips); the
 * others are rare (at most 1 a minute, up to 44 cm). 0.8 m covers the p95 of every condition, well short of 2 m.
 */
export const SMOOTH_EASE_MS = 100;
export const SMOOTH_MAX_M = 0.8;
/**
 * Below this (m) a correction is too small to see and is taken as before, at once, leaving an ease under way alone: a
 * steady train of them (standing pinned, a centimetre's settle each snapshot) would otherwise keep the drawn position
 * easing for ever, never quite where you are.
 */
export const SMOOTH_MIN_M = 0.03;

/**
 * The step-up ease (owner, 2026-12-11, core-feel review M4, the camera part): going up stairs and over steps the feet
 * rise in bursts (a 0.25 m stair at a walk: 0.11 m in one tick, then 0.04, 0.04, 0.03, 0.01, and again), and the
 * camera's height followed each one. Now the drawn height (the camera's and your own body's) follows a rise made on
 * the ground a little behind and evenly: what the feet rose in a tick is taken back out of the drawn height and let in
 * over the next ticks, `keep` of what is held back staying each tick (half of it in 2 ticks, 95 % in 8: 0.14 s), never
 * more than `max` below where you are. Only rises on the ground of `least` to `rise` a tick (not the ground's own
 * millimetres of settling; not a jump, a ladder, water,
 * a mantle's lift, a lift's deck moving you between ticks); going down and everything in the air is drawn as it is.
 * Only the drawn height: the sim, your aim and your shots use the true position, as with SMOOTH_EASE_MS.
 */
export const STEP_EASE = { keep: 0.7, max: 0.3, rise: 0.4, least: 0.015 } as const;

/** The drawn height's offset (m, 0 or below) after a predicted tick that took the body from `before` to `after`, given the offset before it. */
export function stepEase(off: number, before: MoveState, after: MoveState): number {
  let o = off * STEP_EASE.keep;
  if (o > -0.001) o = 0;
  const dy = after.pos.y - before.pos.y;
  if (before.grounded && after.grounded && dy >= STEP_EASE.least && dy <= STEP_EASE.rise && !after.climb && !before.climb && !after.swim && !before.swim) o -= dy;
  return Math.max(-STEP_EASE.max, o);
}

export class LocalPlayer {
  /** This player's optic and attachment picks (opticPrefs.ts; a split-screen seat's: theirs from the roster, optics.ts picksFor). */
  picks: () => Readonly<Record<string, string>> = usedPicks;
  state: MoveState = { pos: { x: 0, y: 0, z: 0 }, velY: 0, grounded: false };
  alive = false;
  /** This life's start as the host sent it (PrivateState `lf`), once the view has taken its facing: sent back with each input (-1 before the first). */
  lifeSeen = -1;
  health = 100;
  armor = 0;
  /** Held weapon code (predicted). */
  held = 0;
  /** Owned weapons: code -> [magazine, reserve, second-trigger rounds, heat %] (server values, adjusted by predicted shots). */
  inventory = new Map<number, [number, number, number, number]>();
  /** The map's jump pads (launches are predicted like the server's). */
  pads: JumpPad[] = [];
  liquids: LiquidBox[] = [];
  ladders: Ladder[] = [];
  /** The map's ziplines (E grabs one; riding is predicted like the server's), and your team for team-only lines. */
  ziplines: Zipline[] = [];
  team: () => string | null = () => null;
  /** The look you play now (its `locomotion`: floaters stay upright, gliders can't crouch; stanceFor), as the server has it. */
  look: () => string | undefined = () => undefined;
  /** Your body size (BODY_SIZES scale), the same the server uses. */
  scale = 1;
  /** Jetpack fuel units (see JET), or null without a jetpack. */
  jetFuel: number | null = null;
  /**
   * Ticks of air you have used with your head under water (sim/liquids.ts stepBreath), as the host counts them (its `br`),
   * counted on for the inputs it hasn't seen. Null until a host says so: an older one never does, and nothing is shown.
   */
  breath: number | null = null;
  /** Whether your eyes are under water, as the host asks it (Match.stepLiquid). */
  under = false;
  /** Carrying a glider (canopies open as gliders, as on the server). */
  glider = false;
  /** Seated in a turret or vehicle: the server moves you, so movement isn't predicted. */
  mounted = false;
  /** Driving a rigid vehicle: it is predicted (vehiclePrediction.ts; the session sets it up from PrivateState.vp). */
  vehicle: VehiclePrediction | null = null;
  /** The seat's gun (set by the session while seated), its heat, and whether the seat can't shoot at all (driving). */
  seatGun: WeaponDefinition | null = null;
  private seatAmmo: [number, number, number, number] = [0, 0, 0, 0];
  /** The seat gun's rounds aboard when limited (the Tank's shells, PrivateState.mo[3]); null: it never runs dry. */
  private seatShells: number | null = null;
  unarmed = false;
  /** Movement multiplier from status effects (server value). */
  statusSpeed = 1;
  /** Held in a freeze blast's block of ice (the snapshot's `ic` lists this player): no movement at all, as the server. */
  iced = false;
  /** A second trigger's own cooldown (AltFire.cooldownTicks), by weapon code: the predicted tick it is ready. */
  private readonly altReady = new Map<number, number>();

  /**
   * The held gun's second trigger now (touch's Alt button): its own rounds (null: it fires from the magazine or the heat),
   * whether a press would fire it, and the seconds its own cooldown still runs. Null for one without, on a mounted gun, and
   * for a melee weapon (the aim button swings that).
   */
  altState(): { left: number | null; ready: boolean; wait: number } | null {
    const def = this.seatGun ? undefined : weaponByCode(this.held);
    const ammo = this.inventory.get(this.held);
    if (!def?.alt || !ammo || def.kind === 'melee') return null;
    const { alt } = def;
    const wait = alt.cooldownTicks ? Math.max(0, (this.altReady.get(this.held) ?? 0) - this.predTick) / TICK_RATE : 0;
    const loaded = alt.ammo === 'heat' ? ammo[3] < 100 : (alt.ammo === 'own' ? ammo[2] : ammo[0]) >= alt.cost;
    return { left: alt.ammo === 'own' ? ammo[2] : null, ready: loaded && wait === 0, wait };
  }

  /** Your body's own speed, jump and stamina (size class and character stats; server values). */
  bodySpeed = 1;
  jump = 1;
  stamina = 1;
  /** Classes: extra jumps in the air your class has (the Runner's double jump). */
  airJumps = 0;
  /** Ground hazards from the latest snapshot (oil makes movement slick). */
  zones: readonly ZoneSnapshot[] = [];
  /**
   * Moving platforms (map movers): put their colliders where they are at a
   * tick and carry feet standing on them, exactly as the server does.
   */
  platforms: { poseAt(tick: number): void; carry(feet: Vec3, tick: number, airborne: boolean): Vec3 | null } | null = null;
  /** The map's portals, and whether one (entity index) is switched on (replicated scenario state): crossings are predicted like the server's. */
  portals: Portal[] = [];
  portalOn: (entity: number) => boolean = () => true;
  /** View turn (radians) from portals walked through in live prediction, for the session to add to your yaw (replays never turn it again). */
  portalTurn = 0;
  /**
   * The shoulder the third-person camera is over (shared/sim/thirdPerson.ts stepShoulder; undefined: first person), stepped
   * once per input as the host does, and what it was a tick before (shoulderAt draws between them).
   */
  shoulder: number | undefined = undefined;
  private shoulderPrev: number | undefined = undefined;
  /** How far out that camera is by now, 0 to 1 (stepReach), stepped as the side is, after the input's move; undefined in first person, seated, down, or for a host that doesn't keep it. */
  cameraReach: number | undefined = undefined;
  private reachPrev: number | undefined = undefined;
  /** The life (the input's `lf`) it belongs to: a new one starts as far out as there is room, on the host from the same input. */
  private reachLife: number | undefined = undefined;
  /** Server tick the latest predicted input will run on (estimate: snapshot tick + inputs not yet acknowledged). */
  predTick = 0;
  /** The last tick what you sit in is off, stopped by an EMP (PrivateState.eo; 0: it runs). */
  private offUntil = 0;
  /** Whether it is off in the tick being predicted. */
  private get mountOff(): boolean {
    return this.predTick + 1 <= this.offUntil;
  }
  /**
   * Gunplay state mirrored exactly from the server (gunplay.ts): the
   * mechanical recoil offset (the camera shows it, and it is where rounds
   * go), spray, sights, and the reload in progress with its stages.
   */
  gun: GunState = newGunState();
  reload: ReloadRun | null = null;
  /** Weapons with a magazine in but no round chambered. */
  private unchambered = new Set<number>();
  /** Rounds fired since drawing the held weapon (tracer intervals). */
  private rounds = 0;
  /** Angles sent with the last input (mouse movement is measured from them to counter recoil). */
  private lastYaw = 0;
  private lastPitch = 0;
  private prevButtons = 0;
  /** Match rules the drawn rounds fly by (ballistics). */
  rules: Pick<MatchRules, 'ballistics'> = {};
  /** The match's combat rules (shared sim/combatRules.ts), so ammo and reloads predict as the host plays them. */
  combat: CombatPlay = STANDARD_COMBAT;
  /**
   * What each input the host hasn't acknowledged did to the gun in hand's reload and ammunition, in order (a switch,
   * a reload step, a reload started or stopped, rounds spent, a magazine fed). Reconciling replays it on the host's
   * reload and magazines, so prediction and match agree on the tick the gun is ready (before 2026-12-05 the host's
   * reload was only moved on by the count of those inputs: one that ended within them never chambered, one they
   * started was dropped, rounds they spent came back, and the gun came up a tick or more apart, after a reload or a
   * switch). Not for pairs (reconcilePair has their own).
   */
  private gunLog = new Map<number, GunOp[]>();
  /** The input being predicted, while its gun ops are logged (0: none, as in a replay). */
  private logSeq = 0;
  /** Trigger state mirrored from the server rules (semi-auto latch, spin-up, burst). */
  private semiLatch = false;
  /** A press of a semi or burst trigger made while the gun cycled, kept this many inputs more (as Combatant.fireBuffer). */
  private fireBuffer = 0;
  private windup = 0;
  private burstLeft = 0;
  private burstTimer = 0;
  private burstEvery = 0;
  /** The fire mode you want for each weapon you hold (by code; sim/fireModes.ts), sent with every input. */
  private readonly wantedModes = new Map<number, number>();
  /** Fire modes as the host applies them (WeaponState.mode): the inputs' values, step for step. */
  private readonly appliedModes = new Map<number, number>();

  /** Switch the held weapon to its next fire mode; returns the new mode, or null when it has only one. */
  cycleFireMode(): Firing | null {
    const def = this.weapon;
    // A pair: the key puts the second gun away and brings it back (a pair has no fire modes).
    if (def && !this.seatGun && this.offs.has(this.held)) {
      this.wantedModes.set(this.held, this.wantedModes.get(this.held) === 1 ? 0 : 1);
      return firingOf(def);
    }
    if (!def || fireModeCount(def) < 2 || this.seatGun) return null;
    const next = nextFireMode(def, this.wantedModes.get(this.held) ?? 0);
    this.wantedModes.set(this.held, next);
    return firingOf(def, next);
  }

  /** The held weapon's fire mode (as wanted: the host takes it with the next input), or null when it has one. */
  fireMode(): Firing | null {
    const def = this.weapon;
    if (!def || fireModeCount(def) < 2) return null;
    return firingOf(def, this.wantedModes.get(this.held) ?? 0);
  }
  /**
   * Dual wielding (docs/GUNPLAY_SPEC.md, "Akimbo / Dual Wield"): the second guns you hold, by weapon code
   * (PrivateState.ow: magazine, no round chambered, put away), predicted like the inventory; and the second gun's own
   * trigger and reload, mirrored from the match (Combatant.fireCooldown2 and the rest).
   */
  offs = new Map<number, { mag: number; unchambered: boolean; away: boolean }>();
  reload2: ReloadRun | null = null;
  reloadTicks2 = 0;
  private fireCooldown2 = 0;
  private semiLatch2 = false;
  /**
   * Rounds a pair fired in inputs the host may not have seen yet ([input seq, weapon code, first gun's, second
   * gun's]): taken off the host's magazines on each snapshot, so the two counts don't jump back up between a shot
   * and its acknowledgement and neither gun fires rounds it doesn't have.
   */
  private pairShots: [number, number, number, number][] = [];

  /** The pair in hand's trade, or null: the weapon `code` has its second gun and it is out. */
  pairOf(code: number = this.held): AkimboSpec | null {
    const o = this.offs.get(code);
    const def = o && !o.away ? weaponByCode(code) : undefined;
    return def ? akimboOf(def) : null;
  }

  /** Whether a pair is in your hands now (not from a seat's gun): the second trigger is the second gun's, and nothing aims. */
  get paired(): boolean {
    return !this.seatGun && this.pairOf() !== null;
  }

  /**
   * Which of a pair's guns a hand is on now, [the gun you held, the second gun]: one reloads at a time, and the other's
   * reload, when asked for, waits its turn (that gun still fires, so it shows its rounds).
   */
  pairReloading(): [boolean, boolean] {
    const first = this.reload && this.reloadTicks > 0 ? this.reload : null;
    const second = this.reload2 && this.reloadTicks2 > 0 ? this.reload2 : null;
    if (!second) return [!!first, false];
    const turn = pairReloadTurn(first, second, this.inventory.get(this.held)?.[0] ?? 0, this.offs.get(this.held)?.mag ?? 0);
    return [turn === 1, turn === 2];
  }

  /**
   * Reloads that ran to their end since you joined, [the gun you held, the second gun]: one broken off, or given up
   * while it waited, never counts (the finish sound plays when one does).
   */
  readonly reloadsDone: [number, number] = [0, 0];

  /** Where the reload under way is (gunplay.ts reloadNow): its hand, stage and how far; null when nobody is reloading. `part`: the share of a tick since the last. */
  reloadNow(part = 0): ReloadNow | null {
    if ((!this.reload && !this.reload2) || !this.alive || this.seatGun) return null;
    const def = this.weapon;
    if (!def) return null;
    return reloadNow(def, { reload: this.reload, reload2: this.reload2, paired: this.pairOf() !== null, mag: this.inventory.get(this.held)?.[0] ?? 0, mag2: this.offs.get(this.held)?.mag ?? 0 }, part);
  }

  private readonly emptyChambers: [boolean, boolean] = [false, false];
  /** Magazine in, nothing chambered (an empty reload broken off, or on its last stage), [the gun you hold, a pair's second]: the count says 30 and the gun is dead. */
  get notChambered(): readonly [boolean, boolean] {
    const own = this.alive && !this.seatGun;
    this.emptyChambers[0] = own && this.unchambered.has(this.held);
    this.emptyChambers[1] = own && this.pairOf() !== null && this.offs.get(this.held)!.unchambered;
    return this.emptyChambers;
  }

  /** Whether the Reload key would load something now, with the gun as it is fitted, in either hand (touch shows its button by this). */
  get canReload(): boolean {
    const def = this.weapon;
    const ammo = this.inventory.get(this.held);
    if (!def || !ammo || !this.alive || this.seatGun || (!this.combat.reloads && def.magazine > 0)) return false;
    const off = this.pairOf() ? this.offs.get(this.held) : undefined;
    return canReload(def, this.box(this.held, ammo)) || (!!off && canReload(def, this.offBox(off, ammo)));
  }

  /** With a second gun of the held weapon: 'pair' (both out, as wanted: the host takes it with the next input) or 'single'; null without one. */
  pairMode(): 'pair' | 'single' | null {
    if (!this.offs.has(this.held) || this.seatGun) return null;
    return this.wantedModes.get(this.held) === 1 ? 'single' : 'pair';
  }

  /** Carried grenades or mines. */
  throwable: { kind: (typeof THROWABLES)[number]; count: number } | null = null;
  reloadTicks = 0;
  raiseTicks = 0;
  speedTicks = 0;
  damageTicks = 0;
  /** The other power-ups' timers (sim/powerups.ts), counted down as the server does (in each move). */
  power: PowerTicks = noPowers();
  /** Whether each input's predicted move ended sprinting (by seq): where a replay starts, for the sprint exit. */
  private readonly sprintAfter = new Map<number, boolean>();
  /**
   * The move state's parts no snapshot carries (shared LOCAL_MOVE_FIELDS: a slide's spent crouch, on a ladder, the
   * jump's buffer, ledge grace and mantle hold), as predicted after
   * each input (by seq; only where any is set): put back on the host's state at a snapshot, before the replay.
   */
  private readonly localMoveAfter = new Map<number, LocalMove>();
  private keepLocalMove(seq: number): void {
    const local = this.mounted ? undefined : localMoveOf(this.state);
    if (local) this.localMoveAfter.set(seq, local);
    else this.localMoveAfter.delete(seq);
    this.localMoveAfter.delete(seq - 600);
  }
  private readonly collider;
  private pending: PlayerInput[] = [];
  private seq = 0;
  /** The last input's sequence number: the game's own clock (one a tick), for readouts timed in game time. */
  get inputSeq(): number {
    return this.seq;
  }
  private fireCooldown = 0;
  corrections = 0;
  lastCorrection = 0;

  constructor(readonly physics: PhysicsWorld) {
    this.collider = physics.createPlayerCollider(perfOn('owncapsule'));
  }

  /** Off this screen for good, the world staying (another player's here): your capsule goes with you. */
  leave(): void {
    this.physics.removePlayerCollider(this.collider);
  }

  /** Gravity multiple in force (match rules over the map's), so prediction falls like the server. */
  gravity = 1;
  /** Lifted by a Gravity Inverter (the snapshot's `fl`, counted on per move): MoveEnv `float`. */
  float: { t: number; total: number; height: number } | undefined = undefined;
  /** The map's low-gravity zones (see mapGravityZones), applied exactly as the server applies them. */
  gravityZones: GravityZone[] = [];

  /** Position at the start of the latest predicted tick (drawing blends from it to `state.pos`). */
  private prevPos: Vec3 | null = null;

  /**
   * Where to draw you between ticks: prediction runs at 60 Hz, screens often refresh faster,
   * so without blending the camera and your third-person body step instead of gliding.
   * `alpha` is how far into the next tick (0..1); big jumps (respawns, teleports) snap.
   */
  renderPos(alpha: number, now = performance.now()): Vec3 {
    const p = this.prevPos;
    const c = this.eased(this.state.pos, now);
    if (!p || Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z) > 2) return c;
    const k = Math.min(1, Math.max(0, alpha));
    // (The height with the step-up ease: from where it was drawn at the tick's start to where it is drawn at its end.)
    const py = p.y + this.stepOffPrev;
    return { x: p.x + (c.x - p.x) * k, y: py + (c.y + this.stepOff - py) * k, z: p.z + (c.z - p.z) * k };
  }

  /** The camera's side to draw between ticks, as renderPos; `left`: the side wanted, where it stands before the first tick in third person. */
  shoulderAt(alpha: number, left: boolean): number {
    if (this.shoulder === undefined) return left ? -1 : 1;
    const from = this.shoulderPrev ?? this.shoulder;
    // (At once: no frame between the two sides.)
    if (Math.abs(this.shoulder - from) > 1) return this.shoulder;
    return from + (this.shoulder - from) * Math.min(1, Math.max(0, alpha));
  }

  /** How far out the camera may be drawn between ticks (thirdPersonCamera's `reach`): in at once, out gliding. */
  reachAt(alpha: number): number {
    const to = this.cameraReach ?? 1;
    const from = this.reachPrev ?? to;
    return to <= from ? to : from + (to - from) * Math.min(1, Math.max(0, alpha));
  }

  /** The camera's way out after this input's move (Match.applyInputs). */
  private stepCameraReach(input: PlayerInput): void {
    this.reachPrev = input.lf === this.reachLife ? this.cameraReach : undefined;
    this.reachLife = input.lf;
    const room = this.alive && !this.mounted && input.buttons & BUTTON_THIRD_PERSON ? cameraRoom(this, (input.buttons & BUTTON_CAMERA_ROOM) !== 0) : undefined;
    this.cameraReach = room && stepReach(this.reachPrev, thirdPersonCamera((o, d, max) => this.physics.raycastWorld(o, d, max), this.eye, input.yaw, input.pitch, this.shoulder, room).share);
  }

  /** The step-up ease (STEP_EASE): how far below your true height you are drawn after the latest predicted tick, and before it. */
  private stepOff = 0;
  private stepOffPrev = 0;
  /** How far below your true height the step-up ease draws you now (m, 0 or more): tests and the readouts. */
  get stepLag(): number {
    return this.stepOff ? -this.stepOff : 0;
  }

  /**
   * The match is over (owner, 2026-11-29: "when the game ends it seems to freeze and stutter… it lags movement but tugs
   * us back in place"). From the end signal (a snapshot in intermission) the host takes no more input, so neither does
   * prediction: no move, no shot, nothing kept to replay; the inputs it predicted past the host's last tick are dropped,
   * and the step back to where the host ended you is eased out over HALT_EASE_MS instead of snapped. `resume` with the
   * next round (or any phase but intermission).
   */
  halt(): void {
    if (this.halted) return;
    this.halted = true;
    this.haltFrom = { ...this.state.pos };
    this.burstLeft = 0;
    this.windup = 0;
  }

  resume(): void {
    this.halted = false;
    this.haltFrom = null;
    this.halt0 = null;
  }

  /** Whether the match's end has stopped prediction (halt). */
  get stopped(): boolean {
    return this.halted;
  }

  private halted = false;
  /** Where prediction had you when it halted, until the first reconcile after it eases from there (`halt0`). */
  private haltFrom: Vec3 | null = null;
  private halt0: { off: Vec3; at: number; ms: number } | null = null;
  /** Small corrections eased (SMOOTH_MAX_M): how many, for tests and the net report. */
  smoothed = 0;

  /** What is left of the ease at `now` (the offset still drawn), or null. */
  private easeLeft(now: number): Vec3 | null {
    const e = this.halt0;
    if (!e) return null;
    const t = (now - e.at) / e.ms;
    if (t >= 1) {
      this.halt0 = null;
      return null;
    }
    const k = 1 - t * t * (3 - 2 * t);
    return { x: e.off.x * k, y: e.off.y * k, z: e.off.z * k };
  }

  /** `pos` plus what is left of the ease (the halt's overshoot, or a small correction's step, fading out). */
  private eased(pos: Vec3, now: number): Vec3 {
    const off = this.easeLeft(now);
    return off ? { x: pos.x + off.x, y: pos.y + off.y, z: pos.z + off.z } : pos;
  }

  /** The drawn offset from the true position now (0 when none): tests and the readouts. */
  drawnOffset(now = performance.now()): number {
    const off = this.easeLeft(now);
    return off ? Math.hypot(off.x, off.y, off.z) : 0;
  }

  /** Where your eyes are (they drop when you crouch or go prone, and lean out with a peek, as the host has them: eyePoint). */
  get eye(): Vec3 {
    // On a mount at full size, as the host has it (eyeScaleOf).
    if (!this.state.lean) return { x: this.state.pos.x, y: this.state.pos.y + eyeHeightOf(this.state, eyeScaleOf(this.scale, this.mounted)), z: this.state.pos.z };
    return eyePoint(this.state.pos, this.lastYaw, this.state.stance ?? 0, this.state.lean, this.scale);
  }

  /** A charge weapon in hand (the Hyper Lumen): how full its charge is (0..1); null for any other gun. */
  get chargeNow(): number | null {
    const c = this.weapon?.charge;
    return c && this.alive ? this.windup / c.maxTicks : null;
  }

  /** A gun with a wind-up or charge sound (WeaponView `wind`) winding in hand: how far (0..1); null for any other gun. */
  get windNow(): number | null {
    const w = this.weapon;
    const top = w?.view.wind ? (w.charge?.maxTicks ?? w.windupTicks ?? 0) : 0;
    return top > 0 && this.alive ? Math.min(1, this.windup / top) : null;
  }

  get weapon(): WeaponDefinition | undefined {
    // As the host fits it: an extended magazine's rounds and reload (sim/attachments.ts fittedWeapon).
    const def = weaponByCode(this.held);
    return def && fittedWeapon(def, attachmentMods(def.id, this.picks()));
  }

  /** Owned weapon codes in slot order (for wheel cycling and number keys). */
  ownedCodes(): number[] {
    return WEAPONS_BY_SLOT.map((w) => ORDER.get(w.id)!).filter((code) => this.inventory.has(code));
  }

  /** Where the camera and the rounds point: the view plus the mechanical recoil offset. */
  aimAngles(yaw: number, pitch: number): { yaw: number; pitch: number } {
    return { yaw: yaw + this.gun.ry, pitch: Math.max(-1.55, Math.min(1.55, pitch + this.gun.rp)) };
  }

  /**
   * Where a round fired with this input goes (Match.aimOf): the view plus the recoil; in third person, first
   * turned from the eye onto what the crosshair is on. (The host works that out against the players as you saw
   * them too; this cosmetic copy only against the level.)
   */
  private shotAim(input: PlayerInput): { yaw: number; pitch: number } {
    if (!(input.buttons & BUTTON_THIRD_PERSON) || this.seatGun) return this.aimAngles(input.yaw, input.pitch);
    const a = thirdPersonAim((o, d, max) => this.physics.raycastWorld(o, d, max), this.eye, input.yaw, input.pitch, undefined, this.shoulder, cameraRoom(this, (input.buttons & BUTTON_CAMERA_ROOM) !== 0), this.cameraReach);
    return this.aimAngles(a.yaw, a.pitch);
  }

  /**
   * Predict one tick. Returns the input to send, any predicted shot, and the
   * part of this tick's mouse movement that went into countering recoil
   * (`absorbed`, pitch and yaw): the caller adds it back to its view angles,
   * because that movement brought the recoil down instead of turning the view.
   */
  tick(sample: { forward: number; right: number; buttons: number; say?: number }, yaw: number, pitch: number, weapon: number, viewTick: number): { input: PlayerInput; shot: PredictedShot | null; shot2: PredictedShot | null; absorbed: [number, number] | null } {
    let absorbed: [number, number] | null = null;
    if (this.alive) {
      // Pulling against the recoil (the server applies the same counter from `rc`).
      const [cp, cy] = counterFrom(this.gun, pitch - this.lastPitch, angleDelta(this.lastYaw, yaw));
      if (cp || cy) {
        counterRecoil(this.gun, cp, cy);
        pitch += cp;
        yaw += cy;
        absorbed = [cp, cy];
      }
    }
    this.lastYaw = yaw;
    this.lastPitch = pitch;
    const input: PlayerInput = { seq: ++this.seq, ...sample, yaw, pitch, weapon, viewTick, lf: this.lifeSeen, ...(absorbed ? { rc: absorbed } : {}) };
    this.shoulderPrev = this.shoulder;
    this.shoulder = stepShoulder(this.shoulder, input.buttons);
    // The fire mode wanted for the gun that will be in hand (the host sets it after any switch, as here).
    const modeCode = weapon && this.inventory.has(weapon) ? weapon : this.held;
    const modeDef = weaponByCode(modeCode);
    if (modeDef?.fireModes) input.fireMode = clampFireMode(modeDef, this.wantedModes.get(modeCode));
    // A pair: 1 puts the second gun away, 0 keeps it out.
    else if (this.offs.has(modeCode)) input.fireMode = this.wantedModes.get(modeCode) === 1 ? 1 : 0;
    this.prevPos = { ...this.state.pos };
    const movedFrom = this.state;
    this.stepOffPrev = this.stepOff;
    let shot: PredictedShot | null = null;
    let shot2: PredictedShot | null = null;
    if (this.halted) {
      // The match is over (halt): the input still goes out (the host's idle rules read it), but nothing moves or
      // fires, and nothing is kept to replay (the host won't apply it).
      this.stepCameraReach(input);
      this.predTick++;
      return { input, shot, shot2, absorbed };
    }
    if (this.alive) {
      this.logSeq = input.seq;
      if (weapon && weapon !== this.held && this.inventory.has(weapon)) {
        this.held = weapon;
        this.logGun(['held', weapon]);
        const pair = this.pairOf();
        this.raiseTicks = pair && this.weapon ? akimboRaise(this.weapon, pair) : (this.weapon?.raiseTicks ?? 0);
        this.cancelReload();
        this.windup = 0;
        this.burstLeft = 0;
        this.gun.shots = 0;
        this.gun.spray = 0;
        this.gun.ads = 0;
        this.rounds = 0;
      }
      // As the host (Match.applyInputs): the input's fire mode puts a pair's second gun away or brings it back; with
      // the pair in hand nothing aims and the second trigger ends a sprint. The input goes out as it was sampled.
      const applied = this.pairInput(input, this.held, this.offs.get(this.held), true);
      const sprinted = !!this.state.sprint;
      // (Rapid Fire as the server reads it: its timer before this input's count down, which the move does here.)
      const rapidLeft = this.power.rapid;
      if (!this.mounted) this.state = this.move(this.state, applied, this.predTick + 1, true);
      else this.vehicle?.step(input, this.mountOff);
      if (this.fireCooldown > 0) this.fireCooldown--;
      if (this.fireCooldown2 > 0) this.fireCooldown2--;
      const rapid = rapidSteps(rapidLeft, rapidFireRate(this.damageTicks > 0));
      if (rapid) {
        this.fireCooldown = Math.max(0, this.fireCooldown - rapid);
        this.fireCooldown2 = Math.max(0, this.fireCooldown2 - rapid);
      }
      if (this.raiseTicks > 0) this.raiseTicks--;
      // As the server: out of a sprint the weapon comes up before it fires (its sprint-exit time, on the raise timer).
      if (!this.mounted && sprinted && !this.state.sprint) this.raiseTicks = Math.max(this.raiseTicks, this.handling(this.held).sprintExit);
      // As the server: a combat roll holds the gun down (sim/moves.ts rollRaise).
      if (!this.mounted && this.state.roll) this.raiseTicks = Math.max(this.raiseTicks, rollRaise(this.state, this.handling(this.held).sprintExit));
      this.sprintAfter.set(input.seq, !!this.state.sprint);
      this.sprintAfter.delete(input.seq - 600);
      this.keepLocalMove(input.seq);
      this.advanceReload();
      if (rapidSteps(rapidLeft, RAPID_RELOAD) && this.reloadTicks > 0) this.advanceReload();
      this.stepCameraReach(input);
      [shot, shot2] = this.predictFire(applied);
      if ((shot || shot2) && this.paired) this.pairShots.push([input.seq, this.held, shot && !shot.alt ? 1 : 0, shot2 ? 1 : 0]);
      this.logSeq = 0;
    } else this.stepCameraReach(input);
    // (On a mount, out of play or halted nothing rises on foot: what is held back just runs out.)
    this.stepOff = stepEase(this.stepOff, movedFrom, this.alive && !this.mounted ? this.state : movedFrom);
    this.predTick++;
    this.pending.push(input);
    if (this.pending.length > MAX_PENDING) this.gunLog.delete(this.pending.shift()!.seq);
    return { input, shot, shot2, absorbed };
  }

  /**
   * One input as the host applies it to someone with a second gun `o` of the held weapon `code` (Match.applyInputs):
   * its fire mode sets the second gun away or out (`live`: with the host's side effects, a toggle beating a reload),
   * and with the pair out the aim button is dropped and the second trigger takes the sprint button with it.
   */
  private pairInput(input: PlayerInput, code: number, o: { away: boolean } | undefined, live: boolean): PlayerInput {
    if (!o || this.seatGun) return input;
    if (input.fireMode !== undefined && o.away !== (input.fireMode === 1)) {
      o.away = input.fireMode === 1;
      if (live) {
        this.cancelReload();
        this.semiLatch2 = false;
        if (!o.away) this.pairOut(code);
      }
    }
    if (o.away) return input;
    const buttons = input.buttons & ~BUTTON_ZOOM & (input.buttons & BUTTON_ALT ? ~BUTTON_SPRINT : ~0);
    return buttons === input.buttons ? input : { ...input, buttons };
  }

  /** The second gun comes out (Match.pairOut): its raise before its first round, and no sights. */
  private pairOut(code: number, since = 0): void {
    const def = weaponByCode(code);
    const pair = def && akimboOf(def);
    if (!def || !pair) return;
    this.fireCooldown2 = Math.max(this.fireCooldown2, akimboRaise(def, pair) - since);
    this.gun.ads = 0;
  }

  /** The second gun's ammunition as the reload code sees it: its magazine over the weapon's one reserve (`storeOff` writes back). */
  private offBox(o: { mag: number; unchambered: boolean }, ammo: [number, number, number, number]): AmmoBox {
    return { mag: o.mag, reserve: ammo[1], unchambered: o.unchambered };
  }

  private storeOff(o: { mag: number; unchambered: boolean }, ammo: [number, number, number, number], b: AmmoBox): void {
    o.mag = b.mag;
    ammo[1] = b.reserve;
    o.unchambered = !!b.unchambered;
  }

  /** The held weapon's ammunition as the reload code sees it (written back with `storeBox`). */
  private box(code: number, ammo: [number, number, number, number]): AmmoBox {
    return { mag: ammo[0], reserve: ammo[1], unchambered: this.unchambered.has(code), alt: ammo[2] };
  }

  private storeBox(code: number, ammo: [number, number, number, number], b: AmmoBox): void {
    ammo[0] = b.mag;
    ammo[1] = b.reserve;
    ammo[2] = b.alt ?? ammo[2];
    if (b.unchambered) this.unchambered.add(code);
    else this.unchambered.delete(code);
  }

  /** An input's gun op, logged while it is predicted (gunLog). */
  private logGun(op: GunOp): void {
    if (!this.logSeq) return;
    const ops = this.gunLog.get(this.logSeq);
    if (ops) ops.push(op);
    else this.gunLog.set(this.logSeq, [op]);
  }

  /**
   * The gun in hand as the host will have it after the inputs it hasn't seen: its reload and magazines from the host's
   * (acknowledged) state, then each pending input's logged ops (gunLog) in the host's order (Match.applyInputs).
   */
  private replayGun(me: PrivateState, serverHeld: number): void {
    this.held = serverHeld;
    this.reloadTicks = me.rl;
    this.reload = me.rd && me.rl > 0 ? { kind: RELOAD_KINDS[me.rd[0]] ?? 'tactical', t: me.rd[1], total: me.rd[2], stage: me.rd[3] } : null;
    for (const input of this.pending) {
      for (const op of this.gunLog.get(input.seq) ?? []) {
        const def = this.weapon;
        const ammo = this.inventory.get(this.held);
        if (op[0] === 'held') {
          if (this.inventory.has(op[1])) this.held = op[1];
        } else if (op[0] === 'advance') this.advanceReload();
        else if (op[0] === 'start') this.startReload();
        else if (op[0] === 'cancel') this.cancelReload(op[1]);
        else if (op[0] === 'spend') {
          if (ammo) ammo[op[1]] = Math.max(0, ammo[op[1]] - op[2]);
        } else if (def && ammo) {
          if (op[0] === 'feed') this.feedHeld(def, ammo, undefined);
          else this.fillHeld(def, ammo, undefined);
        }
      }
    }
  }

  /** The server's reload, step for step: ammunition follows the stages. */
  private advanceReload(): void {
    this.logGun(['advance']);
    const def = this.weapon;
    const ammo = this.inventory.get(this.held);
    const o = this.offs.get(this.held);
    const pair = this.pairOf();
    if (!this.reload2 || this.reloadTicks2 === 0 || !def || !ammo || !o || !pair) {
      this.reload2 = null;
      this.reloadTicks2 = 0;
    }
    if (this.reload && (this.reloadTicks === 0 || !def || !ammo)) this.reload = null;
    if (!this.reload) this.reloadTicks = 0;
    if (!def || !ammo || (!this.reload && !this.reload2)) return;
    // A pair's reloads take its `reload` times as long, one gun at a time (Match.advancePairReload).
    const loader = pair ? akimboLoader(def) : def;
    if (this.reload2 && o && pairReloadTurn(this.reload, this.reload2, ammo[0], o.mag) === 2) {
      const b = this.offBox(o, ammo);
      let run: ReloadRun | null = this.reload2;
      if (run.t === 0) run = beginReload(loader, b);
      if (run) {
        run = stepReload(loader, b, run);
        if (!run && this.logSeq) this.reloadsDone[1]++;
      }
      this.storeOff(o, ammo, b);
      this.reload2 = run;
      this.reloadTicks2 = run ? Math.max(1, run.total - run.t) : 0;
      return;
    }
    const b = this.box(this.held, ammo);
    let run: ReloadRun | null = this.reload!;
    // (A pair's reload that waited for the other gun's starts from the ammunition as it is now.)
    if (pair && run.t === 0) run = beginReload(loader, b);
    if (run) {
      run = stepReload(loader, b, run);
      // (Counted as it is played, not when a snapshot has it played over again.)
      if (!run && this.logSeq) this.reloadsDone[0]++;
    }
    this.reload = run;
    this.storeBox(this.held, ammo, b);
    this.reloadTicks = this.reload ? Math.max(1, this.reload.total - this.reload.t) : 0;
  }

  private startReload(): void {
    this.logGun(['start']);
    const def = this.weapon;
    const ammo = this.inventory.get(this.held);
    if (this.reloadTicks > 0 || !def || !ammo) return;
    if (!this.combat.reloads && def.magazine > 0) return;
    const run = beginReload(this.pairOf() ? akimboLoader(def) : def, this.box(this.held, ammo));
    if (!run) return;
    this.reload = run;
    this.reloadTicks = run.total;
    this.burstLeft = 0;
  }

  /** The second gun's reload (Match.startReloadOff). */
  private startReloadOff(): void {
    const def = this.weapon;
    const ammo = this.inventory.get(this.held);
    const o = this.offs.get(this.held);
    if (this.reloadTicks2 > 0 || !def || !ammo || !o || !this.pairOf() || !this.combat.reloads) return;
    const run = beginReload(akimboLoader(def), this.offBox(o, ammo));
    if (!run) return;
    this.reload2 = run;
    this.reloadTicks2 = run.total;
  }

  /** `which`: 1 the gun's, 2 the second gun's of a pair, 0 both (Match.cancelReload). */
  private cancelReload(which: 0 | 1 | 2 = 0): void {
    this.logGun(['cancel', which]);
    if (which !== 2) {
      this.reload = null;
      this.reloadTicks = 0;
    }
    if (which !== 1) {
      this.reload2 = null;
      this.reloadTicks2 = 0;
    }
  }

  /** A weapon's handling (spec §27): its running speed and sprint-exit time; full speed with nothing in hand. */
  private handling(code: number, pair: AkimboSpec | null = this.pairOf(code)): { move: number; sprintExit: number } {
    const def = weaponByCode(code);
    if (!def) return { move: 1, sprintExit: 0 };
    const h = gunplayOf(def).handling;
    return pair && pair.move !== 0 ? { move: akimboMove(h.move, pair), sprintExit: h.sprintExit } : h;
  }

  /** The shield on your off arm is raised now (the second trigger held: shared sim/offhand.ts), as last predicted. */
  shieldUp = false;

  /** Whether this input raises a shield with `held` in hand (the host's rule: shared sim/offhand.ts raisableShield). */
  private shieldRaised(input: PlayerInput, held: number): boolean {
    if (!(input.buttons & BUTTON_ALT)) return false;
    const def = weaponByCode(held);
    if (!def || (!def.offhand && !def.withShield)) return false;
    return !!raisableShield(def, def.offhand ? [] : [...this.inventory.keys()].map((c) => weaponByCode(c)).filter((d): d is NonNullable<typeof d> => !!d));
  }

  /** Same order as the server: move with the current boost, then count the boost down. `held`: the weapon in hand for it. */
  private move(state: MoveState, input: PlayerInput, tick: number, live = false, held = this.held, pair: AkimboSpec | null = this.pairOf(held)): MoveState {
    if (this.platforms) {
      // The server moves platforms, then riders, then everyone's own movement (Match.step).
      this.platforms.poseAt(tick);
      const ridden = this.platforms.carry(state.pos, tick, inTheAir(state));
      if (ridden) state = { ...state, pos: ridden };
    }
    // Held in ice: still where the block holds them (Match.step).
    if (this.iced) {
      if (this.speedTicks > 0) this.speedTicks--;
      return { ...state, velY: 0, vx: 0, vz: 0 };
    }
    // Frozen solid by chill (the host's status speed 0, not in ice or a seat): no walking, jumping or using (Match.applyInputs).
    if (this.statusSpeed === 0 && !this.mounted) input = { ...input, forward: 0, right: 0, buttons: input.buttons & ~FROZEN_HELD_BUTTONS };
    const jet = this.jetFuel !== null && this.jetFuel >= JET.burn;
    const before = state;
    // A shield raised (as the host: Match.applyInputs): no sprint, a little slower.
    const raised = this.shieldRaised(input, held);
    if (live) this.shieldUp = raised;
    if (raised) input = { ...input, buttons: input.buttons & ~BUTTON_SPRINT };
    // Lifted by a Gravity Inverter (the snapshot's `fl`): no jump or sprint, and the float's rise and hover (Match.applyInputs).
    const float = this.float;
    if (float) input = { ...input, buttons: input.buttons & ~(BUTTON_JUMP | BUTTON_SPRINT) };
    // Overdrive's speed, Moon Boots' gravity and jump (as the server's movement environment).
    const pm = powerMove(this.power);
    let next = applyPads(this.pads, stepMovement(this.physics, this.collider, state, input, (this.speedTicks > 0 ? SPEED_BOOST : 1) * pm.speed * this.bodySpeed * this.statusSpeed, TICK_DT, this.traction(state.pos), { liquids: this.liquids, jet, ladders: this.ladders, scale: this.scale, jump: this.jump * pm.jump, stamina: this.stamina, gravity: this.gravity * pm.gravity, weaponMove: this.handling(held, pair).move * (raised ? SHIELD_RAISE_MOVE : 1), locomotion: locomotionOf(this.look()), ...(this.gravityZones.length ? { gravityZones: this.gravityZones } : {}), ...(this.airJumps ? { airJumps: this.airJumps } : {}), ...(this.jetFuel !== null ? { jetpack: true } : {}), ...(this.glider ? { glider: true } : {}), ...(this.ziplines.length ? { ziplines: this.ziplines, team: this.team() } : {}), ...(float ? { float } : {}) }));
    // Portals, exactly as the server takes them (Match.step).
    const through = this.portals.length && next.zip === undefined ? applyPortals(this.portals, before, next, this.portalOn, this.scale, bodyHeightOf(next, this.scale)) : null;
    if (through) {
      next = through.state;
      if (live) this.portalTurn += through.turn;
    }
    if (this.jetFuel !== null) this.jetFuel = stepJetFuel(this.jetFuel, !!next.jet);
    this.under = this.liquids.length > 0 && !!liquidAt(this.liquids, eyePoint(next.pos, input.yaw, stanceOf(next), next.lean ?? 0, this.scale));
    if (this.breath !== null) this.breath = stepBreath(this.breath, this.under);
    if (this.speedTicks > 0) this.speedTicks--;
    tickPowers(this.power);
    // The float counts on, as the host's (Match.step); a fresh object, so a replay from the snapshot starts clean.
    if (float) this.float = float.t + 1 >= float.total ? undefined : { ...float, t: float.t + 1 };
    return next;
  }

  private traction(pos: Vec3): number {
    for (const z of this.zones) {
      if (ZONE_KINDS[z[0]] === 'oil' && zoneContains('oil', { x: z[1], y: z[2], z: z[3] }, z[4], pos)) return OIL_TRACTION;
    }
    return 1;
  }

  /**
   * Mirrors the server's trigger rules (semi-auto, burst, spin-up, heat,
   * reload interrupts, recoil and spray) so tracers, the HUD and the camera
   * match what will happen. Same order as Match.applyInputs.
   */
  private predictFire(input: PlayerInput): [PredictedShot | null, PredictedShot | null] {
    const def = this.seatGun ?? this.weapon;
    const ammo = this.seatGun ? this.seatAmmo : this.inventory.get(this.held);
    const fireDown = (input.buttons & BUTTON_FIRE) !== 0;
    const pressed = input.buttons & ~this.prevButtons;
    this.prevButtons = input.buttons;
    if (!fireDown) this.semiLatch = false;
    if (!(input.buttons & BUTTON_ALT)) this.semiLatch2 = false;
    if (!def || !ammo) return [null, null];
    const paired = this.seatGun ? null : this.pairOf();
    const off = paired ? this.offs.get(this.held) : undefined;
    if ((this.reload || this.reload2) && ((pressed & BUTTON_SPRINT && input.forward > 0) || pressed & BUTTON_USE)) this.cancelReload();
    if (input.buttons & BUTTON_RELOAD) {
      this.startReload();
      if (paired) this.startReloadOff();
    }
    const gp = gunplayWith(def, bracedMods(attachmentMods(def.id, this.picks()), this.state.stance ?? 0));
    // As the host: the input's fire mode for the gun in hand (absent: the one it has).
    if (!this.seatGun && input.fireMode !== undefined && def.fireModes) this.appliedModes.set(this.held, clampFireMode(def, input.fireMode));
    const firing = firingOf(def, this.seatGun ? 0 : this.appliedModes.get(this.held));
    // Bottomless Mag (as the server): the gun in hand stays full, so nothing reloads.
    const bottomless = this.power.bottomless > 0 && !this.seatGun;
    if (bottomless) {
      this.fillHeld(def, ammo, off);
      this.logGun(['fill']);
      if (this.reload || this.reload2) this.cancelReload();
    } else if (!this.seatGun && this.feedHeld(def, ammo, off) && !this.combat.reloads && (this.reload || this.reload2)) this.cancelReload();
    if (!bottomless && !this.seatGun) this.logGun(['feed']);
    stepAds(this.gun, gp.accuracy, !!(input.buttons & BUTTON_ZOOM) && !this.seatGun && !paired && !(this.state.roll && !this.mounted));
    const ready = (a: [number, number, number, number]) => (this.seatGun ? a[0] : roundsReady(this.box(this.held, a)));
    // As the server: a swing always interrupts a melee weapon's barrel reload; its barrel fires once a load is in.
    if (this.reload && !this.seatGun && this.fireCooldown === 0 && this.raiseTicks === 0) {
      const swing = def.kind === 'melee' && ((fireDown && !this.semiLatch) || (pressed & BUTTON_MELEE) !== 0);
      const shoot = (fireDown && !this.semiLatch && ready(ammo) > 0) || (input.buttons & BUTTON_ALT && !fireDown && def.alt?.reload && ammo[2] >= def.alt.cost);
      if (swing || shoot) this.cancelReload(paired ? 1 : 0);
    }
    // As the server: a press of a semi or burst trigger while the gun cycles is kept and fires once it is ready.
    this.fireBuffer = triggerBuffer(this.fireBuffer, (pressed & BUTTON_FIRE) !== 0, !this.seatGun && !paired && firing.mode !== 'auto' && !def.windupTicks && !def.charge && this.raiseTicks === 0, this.fireCooldown > 0 || this.burstLeft > 0);
    const first = this.trigger(def, ammo, input, fireDown, ready, firing, paired);
    const shot = first.shot;
    let fired = first.fired;
    // As the server: the second gun of a pair on the second trigger, with its own latch, cooldown, magazine and reload.
    let shot2: PredictedShot | null = null;
    if (paired && off) {
      const rounds = off.unchambered ? 0 : off.mag;
      const up = this.fireCooldown2 === 0 && this.raiseTicks === 0 && (input.buttons & BUTTON_ALT) !== 0 && !this.semiLatch2;
      if (this.reload2 && up && rounds > 0) this.cancelReload(2);
      if (up && this.reloadTicks2 === 0 && this.statusSpeed !== 0 && !this.unarmed && this.state.zip === undefined) {
        if (rounds === 0) this.startReloadOff();
        else {
          off.mag--;
          this.fireCooldown2 = firing.interval;
          this.semiLatch2 = firing.mode !== 'auto';
          shot2 = this.primaryShot(def, input, [off.mag, ammo[1], 0, 0], firing, paired, true);
          shot2.off = true;
          fired = true;
        }
      }
    }
    if (!this.seatGun && this.statusSpeed !== 0 && !fired) {
      // As the server: a quick-melee press with a gun in hand breaks a reload (spec §16), struck or not.
      if (pressed & BUTTON_MELEE && !this.mounted && def.kind !== 'melee' && (this.reload || this.reload2)) this.cancelReload();
      // Auto-reload (the option): an empty magazine starts reloading by itself once the gun is ready.
      const armed = !this.unarmed && !(this.state.zip !== undefined && !oneHanded(def));
      const timers = { reloadTicks: this.reloadTicks, fireCooldown: this.fireCooldown, raiseTicks: this.raiseTicks, burstLeft: this.burstLeft };
      if (armed && input.buttons & BUTTON_AUTO_RELOAD && autoReloadDue(def, this.box(this.held, ammo), timers, ((input.buttons & BUTTON_SPRINT) !== 0 && input.forward > 0) || (input.buttons & BUTTON_MELEE) !== 0)) this.startReload();
      if (armed && paired && off && input.buttons & BUTTON_AUTO_RELOAD && autoReloadDue(def, this.offBox(off, ammo), { reloadTicks: this.reloadTicks2, fireCooldown: this.fireCooldown2, raiseTicks: this.raiseTicks, burstLeft: 0 }, ((input.buttons & BUTTON_SPRINT) !== 0 && input.forward > 0) || (input.buttons & BUTTON_MELEE) !== 0)) this.startReloadOff();
    }
    if (!fired) recoilIdle(this.gun, firing.kick, gp.accuracy, sprayHold(firing));
    if (bottomless) {
      this.fillHeld(def, ammo, off);
      this.logGun(['fill']);
    } else if (!this.seatGun) {
      this.feedHeld(def, ammo, off);
      this.logGun(['feed']);
    }
    return [shot, shot2];
  }

  /** Combat rules (as the server, Match: feedMagazine): unlimited ammo keeps the reserve full; reloads off feed the magazine. */
  private feedHeld(def: WeaponDefinition, ammo: [number, number, number, number], off: { mag: number; unchambered: boolean } | undefined): boolean {
    if (this.combat.reloads && this.combat.ammo !== 'unlimited') return false;
    const w = { def, mag: ammo[0], reserve: ammo[1], unchambered: this.unchambered.has(this.held) || undefined, off: off ? { mag: off.mag, unchambered: off.unchambered || undefined } : undefined };
    if (!feedMagazine(w, this.combat)) return false;
    ammo[0] = w.mag;
    ammo[1] = w.reserve;
    if (!w.unchambered) this.unchambered.delete(this.held);
    if (off && w.off) {
      off.mag = w.off.mag;
      off.unchambered = !!w.off.unchambered;
    }
    return true;
  }

  /** Bottomless Mag: the held gun's magazine (and a second gun's) full, a round chambered (sim/powerups.ts fillMagazine). */
  private fillHeld(def: WeaponDefinition, ammo: [number, number, number, number], off: { mag: number; unchambered: boolean } | undefined): void {
    const w = { def, mag: ammo[0], unchambered: this.unchambered.has(this.held) || undefined, off: off ? { mag: off.mag, unchambered: off.unchambered || undefined } : undefined };
    if (!fillMagazine(w)) return;
    ammo[0] = w.mag;
    this.unchambered.delete(this.held);
    if (off && w.off) {
      off.mag = w.off.mag;
      off.unchambered = false;
    }
  }

  /** The trigger itself. `fired`: a primary round (or swing) went off, as the server counts it. */
  private trigger(def: WeaponDefinition, ammo: [number, number, number, number], input: PlayerInput, fireDown: boolean, ready: (a: [number, number, number, number]) => number, firing: Firing = firingOf(def), paired: AkimboSpec | null = null): { shot: PredictedShot | null; fired: boolean } {
    const none = { shot: null, fired: false };
    // As the host: a mounted gun on what an EMP has stopped is dead: no shot, no spin-up, no rest of a burst.
    const dead = !!this.seatGun && this.mountOff;
    if (def.windupTicks) {
      const able = fireDown && !dead && this.raiseTicks === 0 && this.reloadTicks === 0 && ammo[3] < 100 && (def.magazine === 0 || ready(ammo) > 0);
      this.windup = able ? Math.min(def.windupTicks, this.windup + 1) : Math.max(0, this.windup - 2);
    }
    // On a zipline (as the server): one hand on the trolley, so sidearms and blades only.
    if (this.unarmed || (this.state.zip !== undefined && !this.seatGun && !oneHanded(def))) return none;
    if (this.burstLeft > 0) {
      if (--this.burstTimer > 0) return none;
      // (As Match.spendRound: a gun with no magazine runs on heat, each round of the burst adding its own.)
      if (dead || (def.magazine > 0 && ready(ammo) === 0) || (def.heat && ammo[3] >= 100) || this.reloadTicks > 0 || this.statusSpeed === 0) {
        this.burstLeft = 0;
        return none;
      }
      if (def.heat) ammo[3] = Math.min(100, ammo[3] + def.heat.perShot * 100);
      if (def.magazine > 0) {
        ammo[0]--;
        if (!this.seatGun) this.logGun(['spend', 0, 1]);
      }
      this.burstLeft--;
      this.burstTimer = this.burstEvery || (def.burst?.intervalTicks ?? 1);
      return { shot: this.primaryShot(def, input, ammo, firing), fired: true };
    }
    if (def.charge && !this.seatGun) {
      // Charge on release, as the host (Match, `def.charge`): held, it charges; let go, it fires, scaled by the charge.
      const up = this.fireCooldown === 0 && this.raiseTicks === 0 && this.reloadTicks === 0 && this.statusSpeed !== 0 && ammo[3] < 100 && (def.magazine === 0 || ready(ammo) > 0);
      if (fireDown && up && !this.semiLatch) {
        this.windup = Math.min(def.charge.maxTicks, this.windup + 1);
        return none;
      }
      const held = this.windup;
      this.windup = 0;
      if (fireDown || held === 0 || !up) return none;
      if (def.heat) ammo[3] = Math.min(100, ammo[3] + def.heat.perShot * 100);
      if (def.magazine > 0) {
        ammo[0]--;
        this.logGun(['spend', 0, 1]);
      }
      this.fireCooldown = firing.interval;
      const shot = this.primaryShot(def, input, ammo, firing);
      shot.charge = Math.min(1, held / def.charge.maxTicks);
      return { shot, fired: true };
    }
    if (dead || this.fireCooldown > 0 || (this.raiseTicks > 0 && !this.seatGun) || this.reloadTicks > 0 || this.statusSpeed === 0) return none;
    if (fireDown || this.fireBuffer > 0) {
      if (this.semiLatch || (def.windupTicks && this.windup < def.windupTicks)) return none;
      this.fireBuffer = 0;
      if (def.magazine > 0 && ready(ammo) === 0) {
        // As the server: a thrown spear leaves nothing to poke with (and nothing to reload).
        if (inHand(def)) this.semiLatch = true;
        else if (!this.seatGun) this.startReload();
        return none;
      }
      // A seat gun out of shells (as the server's spendRound) doesn't fire.
      if (this.seatGun && this.seatShells !== null) {
        if (this.seatShells <= 0 || (def.heat && ammo[3] >= 100)) return none;
        this.seatShells--;
      }
      if (def.heat) {
        if (ammo[3] >= 100) return none;
        ammo[3] = Math.min(100, ammo[3] + def.heat.perShot * 100);
      }
      // A spear's poke keeps the spear (inHand); a gun spends a round.
      if (def.magazine > 0 && !inHand(def)) {
        ammo[0]--;
        if (!this.seatGun) this.logGun(['spend', 0, 1]);
      }
      this.fireCooldown = firing.interval;
      this.semiLatch = firing.mode !== 'auto';
      if (firing.burst) {
        this.burstLeft = firing.burst.count - 1;
        this.burstTimer = this.burstEvery = firing.burst.intervalTicks;
      }
      if (def.windupResets) this.windup = 0;
      return { shot: this.primaryShot(def, input, ammo, firing, paired), fired: true };
    }
    if (input.buttons & BUTTON_ALT && def.alt) {
      // Mirrors the server: own-ammo triggers spend their own rounds, shared ones the magazine, heat ones the heat bar;
      // a trigger with its own cooldown waits it out.
      const a = def.alt;
      const code = this.held;
      if (a.cooldownTicks && this.predTick < (this.altReady.get(code) ?? 0)) return none;
      if (a.ammo === 'heat') {
        if (ammo[3] >= 100) return none;
        ammo[3] = Math.min(100, ammo[3] + a.cost);
        if (a.cooldownTicks) this.altReady.set(code, this.predTick + a.cooldownTicks);
        this.fireCooldown = a.fireIntervalTicks;
        return { shot: { def, ends: [], alt: true }, fired: false };
      }
      if (a.ammo === 'own' ? ammo[2] < a.cost : ammo[0] < a.cost) {
        if ((a.ammo === 'shared' || a.reload) && !this.seatGun) this.startReload();
        return none;
      }
      if (a.ammo === 'own') ammo[2] -= a.cost;
      else ammo[0] -= a.cost;
      if (!this.seatGun) this.logGun(['spend', a.ammo === 'own' ? 2 : 0, a.cost]);
      if (a.cooldownTicks) this.altReady.set(code, this.predTick + a.cooldownTicks);
      this.fireCooldown = a.fireIntervalTicks;
      // Its own kick after the aim it fired along (Match.fireNow).
      const aim = this.shotAim(input);
      if (a.kick) recoilShot(this.gun, a.kick);
      if (a.kind !== 'hitscan') return { shot: { def, ends: [], alt: true }, fired: false };
      return { shot: this.hitscanShot(def, aim, a.pellets ?? def.pellets, a.spread ?? def.spread, true, input.seq, SHOT_TRIGGER.alt, a.range), fired: false };
    }
    return none;
  }

  /** A primary round: spread from the gunplay model, then the recoil kick (as the server does in Match.fire). */
  private primaryShot(def: WeaponDefinition, input: PlayerInput, ammo: [number, number, number, number], firing?: Firing, paired: AkimboSpec | null = null, off = false): PredictedShot {
    // With your attachments on it, as the host has them (your loadout's picks: sim/attachments.ts).
    const gp = gunplayWith(def, bracedMods(attachmentMods(def.id, this.picks()), this.state.stance ?? 0));
    const aim = this.shotAim(input);
    const run = this.prevPos ? Math.hypot(this.state.pos.x - this.prevPos.x, this.state.pos.z - this.prevPos.z) / TICK_DT / PLAYER.runSpeed : 0;
    const ctx = { run, airborne: !this.state.grounded, stance: STANCE_SPREAD[this.state.stance ?? 0] ?? 1 };
    // One of a pair (Match.fireNow): a wider aim cone and pellet pattern, a harder kick.
    let spread = !gp.accuracy
      ? def.spread * (paired ? (def.pellets > 1 ? paired.pattern : paired.cone) : 1)
      : paired
        ? akimboCone(paired, spreadOf(gp.accuracy, this.gun, ctx), def.pellets > 1 ? def.spread : 0)
        : shotCone(def, gp.accuracy, this.gun, ctx);
    // A scoped rifle from the hip (as the host).
    if (gp.accuracy) spread += noScopeSpread(def.view.zoomFov, this.gun.ads);
    if (paired) recoilShot(this.gun, akimboKick(gp.kick, paired.kick));
    else if (def.kind !== 'melee') recoilShot(this.gun, firing && firing.index > 0 ? firing.kick : gp.kick);
    if (def.kind !== 'hitscan') return { def, ends: [] };
    const shot = this.hitscanShot(def, aim, def.pellets, spread, false, input.seq, off ? SHOT_TRIGGER.off : SHOT_TRIGGER.primary);
    if (gp.ballistic) shot.tracer = isTracer(gp.ballistic, this.rounds, ammo[0]);
    this.rounds++;
    return shot;
  }

  private hitscanShot(def: WeaponDefinition, aim: { yaw: number; pitch: number }, pellets: number, spread: number, alt: boolean, seq: number, trigger: number, reach = def.range): PredictedShot {
    const eye = this.eye;
    const ends: Vec3[] = [];
    const times: number[] = [];
    const bal = alt ? null : gunplayOf(def).ballistic;
    const phys = bal ? bulletPhysics(bal, this.rules) : null;
    const along = viewDirection(aim.yaw, aim.pitch);
    for (let i = 0; i < pellets; i++) {
      // The host's own roll for this round (shotRoll: seeded by the input that fired it), so the round drawn lands
      // where the match says it went (before 2026-12-05 a cosmetic roll here, and a second hole where the match's
      // round went through the wall: the Heavy Revolver's two holes for one shot).
      const dir = shotSpreadDir(along, spread, shotRoll(seq, i, trigger));
      if (phys) {
        // A bullet: it flies (and drops) until it meets the level.
        // Shot rays: bulletproof glass stops them where sight goes on.
        const t = traceBullet(eye, dir, phys, def.range, (o, d, len) => this.physics.raycastHit(o, d, len)?.dist ?? null);
        ends.push(t.end);
        times.push(t.time);
        continue;
      }
      const d = this.physics.raycastHit(eye, dir, reach)?.dist ?? reach;
      ends.push({ x: eye.x + dir.x * d, y: eye.y + dir.y * d, z: eye.z + dir.z * d });
    }
    return { def, ends, seq, ...(alt ? { alt } : {}), ...(phys ? { speed: phys.speed, times } : {}) };
  }

  /** Server reconciliation. */
  reconcile(server: PlayerSnapshot, ack: number, me?: PrivateState, serverTick?: number): void {
    const wasAlive = this.alive;
    this.alive = server.alive === 1;
    this.health = server.hp;
    this.armor = server.ar;
    // (After the match's end the host applies nothing more: nothing is kept to replay, halt.)
    this.pending = this.halted ? [] : this.pending.filter((i) => i.seq > ack);
    this.offUntil = me?.eo ?? 0;
    const from = serverTick ?? this.predTick - this.pending.length;
    if (this.vehicle && me?.vp && me.vp[0] === this.vehicle.mount) this.vehicle.reconcile(me.vp, this.pending, (i) => from + 1 + i <= this.offUntil);
    // The life whose facing the view has taken (the session copies it as the life shows alive, before this runs):
    // echoed in every input from now on (PlayerInput `lf`), so the host takes their facing again.
    if (this.alive && me?.lf !== undefined) this.lifeSeen = me.lf;
    if (me) {
      this.inventory = new Map(me.inv.map(([code, mag, reserve, alt, heat]) => [code, [mag, reserve, alt ?? 0, heat ?? 0]]));
      this.statusSpeed = (me.ms ?? 1000) / 1000;
      [this.bodySpeed, this.jump, this.stamina] = (me.bs ?? [1000, 1000, 1000]).map((v) => v / 1000) as [number, number, number];
      this.mounted = !!me.mo;
      this.seatAmmo = [0, 0, 0, me.mo?.[2] ?? 0];
      this.seatShells = me.mo?.[3] ?? null;
      this.throwable = me.gr ? { kind: THROWABLES[me.gr[0]] ?? 'frag', count: me.gr[1] } : null;
      this.speedTicks = me.sp;
      this.damageTicks = me.dm;
      this.power = powersFromWire(me.px);
      this.float = me.fl ? { t: me.fl[0], total: me.fl[1], height: me.fl[2] / 10 } : undefined;
      this.jetFuel = me.jp ?? null;
      // (None used: it says nothing, as an older host never does.)
      if (me.br !== undefined || this.breath !== null) this.breath = me.br ?? 0;
      if (this.mounted) this.under = false;
      this.airJumps = me.cl ? (CLASS_DEFS[CLASS_IDS[me.cl[0]] ?? 'rocketeer'].airJumps ?? 0) : 0;
      this.glider = me.gl === 1;
      this.reloadTicks = Math.max(0, me.rl - this.pending.length);
      this.raiseTicks = Math.max(0, me.rs - this.pending.length);
      this.unchambered = new Set(me.uc ?? []);
      // The reload as the server has it, moved on by the inputs it hasn't seen yet (their stages land on the next tick).
      this.reload = me.rd && this.reloadTicks > 0 ? { kind: RELOAD_KINDS[me.rd[0]] ?? 'tactical', t: me.rd[1] + this.pending.length, total: me.rd[2], stage: me.rd[3] } : null;
      this.reconcilePair(me, server.w, ack);
      for (const seq of this.gunLog.keys()) if (seq <= ack) this.gunLog.delete(seq);
      if (!this.offs.size && this.alive && !this.mounted) this.replayGun(me, server.w);
    }
    // A fresh life: no recoil left over.
    if (!wasAlive && this.alive) {
      this.gun = newGunState();
      this.rounds = 0;
      this.fireCooldown2 = 0;
      this.semiLatch2 = false;
      this.fireBuffer = 0;
    }
    // Keep a pending weapon switch the server hasn't seen yet.
    const pendingSwitch = [...this.pending].reverse().find((i) => i.weapon && this.inventory.has(i.weapon))?.weapon;
    this.held = pendingSwitch ?? server.w;

    const before = this.state.pos;
    const beforeState = this.state;
    const sta = me?.sta;
    this.state = withLocalMove({
      pos: { x: server.p[0], y: server.p[1], z: server.p[2] },
      velY: server.vy,
      grounded: server.g === 1,
      ...(server.vx || server.vz ? { vx: server.vx ?? 0, vz: server.vz ?? 0 } : {}),
      ...(server.sn ? { stance: server.sn } : {}),
      ...(server.ch ? { chute: server.ch } : {}),
      ...(server.dr ? { drop: true } : {}),
      ...(server.zl ? { zip: server.zl[0], zs: server.zl[1], zv: server.zl[2] } : {}),
      // The sprint (a slide starts from one), a slide under way, the stamina moves' cooldown and the lean (sim/moves.ts).
      ...(server.sr ? { sprint: true } : {}),
      ...(me?.mv?.[0] ? { slide: me.mv[0] } : {}),
      ...(me?.mv?.[1] ? { moveCd: me.mv[1] } : {}),
      ...(me?.mv?.[2] ? { dodge: me.mv[2], ...(me.mv[3] ? { roll: true } : {}) } : {}),
      ...(server.ln ? { lean: server.ln } : {}),
      ...(sta ? { ...(sta[0] < 1000 ? { stamina: sta[0] / 1000 } : {}), ...(sta[1] ? { rest: sta[1] } : {}), ...(sta[2] ? { winded: true } : {}) } : {}),
      // Double jumps already used and whether jump was held, so a replay doesn't jump again.
      ...(me?.cl && me.cl[4] & 3 ? { airJumps: me.cl[4] & 3 } : {}),
      ...(me?.cl && me.cl[4] & 4 ? { jumpHeld: true } : {}),
      // What no snapshot carries (LOCAL_MOVE_FIELDS): as this page had it after the same input.
    }, this.alive && !this.mounted ? this.localMoveAfter.get(ack) : undefined);
    let t = from;
    if (this.alive && !this.mounted) {
      // Replayed as the server will apply them: each input's weapon switch first (its raise), then the move with
      // the weapon then in hand, then the raise timer, then a sprint's exit time (Match.applyInputs).
      let held = server.w;
      let raise = me ? me.rs : this.raiseTicks;
      let sprinted = this.sprintAfter.get(ack) ?? false;
      for (const input of this.pending) {
        if (input.weapon && input.weapon !== held && this.inventory.has(input.weapon)) {
          held = input.weapon;
          const def = weaponByCode(held);
          const pair = this.serverPair(held);
          raise = def && pair ? akimboRaise(def, pair) : (def?.raiseTicks ?? 0);
        }
        // (A pair, as the host takes each input: put away or out by its fire mode, no aim, no sprint on the second trigger.)
        const o = this.replayOffs.get(held);
        const applied = o ? this.pairInput(input, held, o, false) : input;
        this.state = this.move(this.state, applied, ++t, false, held, this.serverPair(held));
        if (raise > 0) raise--;
        if (sprinted && !this.state.sprint) raise = Math.max(raise, this.handling(held).sprintExit);
        if (this.state.roll) raise = Math.max(raise, rollRaise(this.state, this.handling(held).sprintExit));
        sprinted = !!this.state.sprint;
        this.sprintAfter.set(input.seq, sprinted);
        this.keepLocalMove(input.seq);
      }
      if (me) this.raiseTicks = raise;
    } else t += this.pending.length;
    for (const seq of this.sprintAfter.keys()) if (seq < ack) this.sprintAfter.delete(seq);
    for (const seq of this.localMoveAfter.keys()) if (seq < ack) this.localMoveAfter.delete(seq);
    this.predTick = t;
    const err = distance(before, this.state.pos);
    // (A respawn, a teleport, any big step: nothing of the step-up ease is held over it.)
    if (!this.alive || err > SMOOTH_MAX_M) this.stepOff = this.stepOffPrev = 0;
    // Halted: the step back from where prediction had you to where the host ended you, eased out (not counted as a
    // correction); a big one (a respawn, a teleport) snaps.
    if (this.haltFrom) {
      const from = this.haltFrom;
      this.haltFrom = null;
      const off = { x: from.x - this.state.pos.x, y: from.y - this.state.pos.y, z: from.z - this.state.pos.z };
      const far = Math.hypot(off.x, off.y, off.z);
      this.halt0 = this.alive && far > 0.001 && far < 2 ? { off, at: performance.now(), ms: HALT_EASE_MS } : null;
      this.prevPos = null;
      return;
    }
    if (wasAlive && this.alive && err > 0.01) {
      this.corrections++;
      this.lastCorrection = err;
    }
    // A small correction on foot: drawn from where you were (what is left of an ease under way, plus this step), eased
    // out over SMOOTH_EASE_MS; anything else snaps (and ends an ease under way, but the halt's).
    if (err >= SMOOTH_MIN_M) {
      const now = performance.now();
      const left = this.easeLeft(now);
      const off = { x: before.x - this.state.pos.x + (left?.x ?? 0), y: before.y - this.state.pos.y + (left?.y ?? 0), z: before.z - this.state.pos.z + (left?.z ?? 0) };
      if (wasAlive && smoothable(this, beforeState, err, Math.hypot(off.x, off.y, off.z))) {
        this.halt0 = { off, at: now, ms: SMOOTH_EASE_MS };
        this.smoothed++;
      } else if (this.halt0 && this.halt0.ms !== HALT_EASE_MS) this.halt0 = null;
    }
  }

  /** Second guns as the host has them at the acknowledged input (put away or out), stepped through the pending inputs in a replay. */
  private replayOffs = new Map<number, { away: boolean }>();

  private serverPair(code: number): AkimboSpec | null {
    const o = this.replayOffs.get(code);
    const def = o && !o.away ? weaponByCode(code) : undefined;
    return def ? akimboOf(def) : null;
  }

  /**
   * The second guns and the second gun's reload from the host (PrivateState.ow, rl2, rd2). Magazines are the host's,
   * as the inventory's are; a second gun put away or brought out by inputs the host hasn't seen stays as predicted.
   */
  private reconcilePair(me: PrivateState, serverHeld: number, ack: number): void {
    const before = this.offs;
    if (this.pairShots.length) this.pairShots = this.pairShots.filter((p) => p[0] > ack);
    this.offs = new Map();
    this.replayOffs = new Map();
    for (const [code, mag, flags] of me.ow ?? []) {
      const away = ((flags ?? 0) & 2) !== 0;
      this.replayOffs.set(code, { away });
      // The host's, then every pending input's fire mode for the weapon it was held with (the held one's is enough).
      let now = away;
      let held = serverHeld;
      for (const i of this.pending) {
        if (i.weapon && i.weapon !== held && this.inventory.has(i.weapon)) held = i.weapon;
        if (held === code && i.fireMode !== undefined) now = i.fireMode === 1;
      }
      this.offs.set(code, { mag, unchambered: ((flags ?? 0) & 1) !== 0, away: now });
      // A pair just made with the gun in hand: its second gun is coming up (Match.makePair).
      if (!before.has(code) && code === this.held && !now) this.pairOut(code, this.pending.length);
    }
    if (!this.offs.size) {
      this.pairShots.length = 0;
      this.reload2 = null;
      this.reloadTicks2 = 0;
      return;
    }
    // Rounds fired since the acknowledged input come off the host's magazines (not off a gun the host is reloading:
    // its magazine is changing hands there).
    for (const [, code, first, second] of this.pairShots) {
      const ammo = this.inventory.get(code);
      const o = this.offs.get(code);
      if (!ammo || !o || code !== serverHeld) continue;
      if (first && me.rl === 0) ammo[0] = Math.max(0, ammo[0] - first);
      if (second && !me.rl2) o.mag = Math.max(0, o.mag - second);
    }
    // The reloads as the host has them; the inputs it hasn't seen move on the one whose turn it is (pairReloadTurn).
    const rd2 = me.rd2 && (me.rl2 ?? 0) > 0 ? me.rd2 : null;
    const second: ReloadRun | null = rd2 ? { kind: RELOAD_KINDS[rd2[0]] ?? 'tactical', t: rd2[1], total: rd2[2], stage: rd2[3] } : null;
    if (!second) {
      this.reload2 = null;
      this.reloadTicks2 = 0;
      return;
    }
    const first: ReloadRun | null = me.rd && me.rl > 0 ? { kind: RELOAD_KINDS[me.rd[0]] ?? 'tactical', t: me.rd[1], total: me.rd[2], stage: me.rd[3] } : null;
    const main = this.inventory.get(serverHeld)?.[0] ?? 0;
    const turn = pairReloadTurn(first, second, main, this.offs.get(serverHeld)?.mag ?? 0);
    const n = this.pending.length;
    if (turn === 2) {
      second.t += n;
      this.reloadTicks2 = Math.max(0, me.rl2! - n);
      this.reload2 = this.reloadTicks2 > 0 ? second : null;
      // The first gun's waits where it is.
      this.reload = first;
      this.reloadTicks = first ? me.rl : 0;
    } else {
      this.reload2 = second;
      this.reloadTicks2 = me.rl2!;
    }
  }

  get pendingCount(): number {
    return this.pending.length;
  }
}

/**
 * Whether a correction of `err` (m) may be eased (SMOOTH_MAX_M; the drawn step `drawn`, what is left of an ease under
 * way included, under twice that): alive and on foot before and after (no vehicle or seat, ladder, zipline, canopy or
 * drop), not halted. Respawns are the caller's (`wasAlive`); teleports and portals are far beyond the threshold.
 */
export function smoothable(p: { alive: boolean; mounted: boolean; stopped: boolean; vehicle: unknown; state: MoveState }, before: MoveState, err: number, drawn: number): boolean {
  if (!p.alive || p.mounted || p.stopped || p.vehicle) return false;
  if (err >= SMOOTH_MAX_M || drawn >= SMOOTH_MAX_M * 2) return false;
  for (const s of [before, p.state]) if (s.climb || s.zip !== undefined || s.chute || s.drop) return false;
  return true;
}
